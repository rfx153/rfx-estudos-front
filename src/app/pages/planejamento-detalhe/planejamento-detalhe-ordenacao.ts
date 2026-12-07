import { Injectable, inject } from '@angular/core';
import { NzMessageService } from 'ng-zorro-antd/message';
import { Observable, finalize, forkJoin } from 'rxjs';
import {
  PlanejamentoGrupoAssunto,
  PlanejamentoGrupoAssuntoItem,
  PlanejamentoGrupoMateria,
  PlanejamentoMateria,
  PlanejamentoReordenacaoDTO,
  PlanejamentoService,
} from '../../services/planejamento.service';

interface ItemPrincipalPlanejamento {
  tipo: 'grupoMateria' | 'materia';
  id: number;
  ordem?: number | null;
  grupo?: PlanejamentoGrupoMateria;
  materia?: PlanejamentoMateria;
}

export interface PlanejamentoDetalheOrdenavel {
  id?: number;
  gruposMaterias: PlanejamentoGrupoMateria[];
  materiasPlanejadas: PlanejamentoMateria[];
  materiaSelecionada?: PlanejamentoMateria;
  grupoSelecionado?: PlanejamentoGrupoAssunto;
  grupos: PlanejamentoGrupoAssunto[];
  itens: PlanejamentoGrupoAssuntoItem[];
  materiasSemGrupo(): PlanejamentoMateria[];
  atualizarOrdemDaEstrutura(
    tipo: 'grupo' | 'item',
    lista: Array<{ id?: number; ordem?: number | null }>,
  ): void;
  atualizarTela(): void;
}

@Injectable()
export class PlanejamentoDetalheOrdenacao {
  private readonly service = inject(PlanejamentoService);
  private readonly message = inject(NzMessageService);
  private host!: PlanejamentoDetalheOrdenavel;
  private arraste?: {
    tipo: 'principal' | 'grupoMateria' | 'materia' | 'grupo' | 'item';
    id: number;
    contexto: number;
    chave?: string;
  };
  private grupoMateriasPendente?: PlanejamentoGrupoMateria[];
  private readonly materiasPendentes = new Map<number, PlanejamentoMateria[]>();
  private readonly gruposPendentes = new Map<number, PlanejamentoGrupoAssunto[]>();
  private readonly itensPendentes = new Map<
    number,
    { planejamentoMateriaId: number; itens: PlanejamentoGrupoAssuntoItem[] }
  >();

  salvandoOrdem = false;

  conectar(host: PlanejamentoDetalheOrdenavel): void {
    this.host = host;
  }

  reaplicarPendencias(): void {
    this.gruposPendentes.forEach((grupos) =>
      this.host.atualizarOrdemDaEstrutura('grupo', grupos),
    );
    this.itensPendentes.forEach(({ itens }) =>
      this.host.atualizarOrdemDaEstrutura('item', itens),
    );
  }

  get ordemPendente(): boolean {
    return !!(
      this.grupoMateriasPendente ||
      this.materiasPendentes.size ||
      this.gruposPendentes.size ||
      this.itensPendentes.size
    );
  }

  itensPrincipais(): ItemPrincipalPlanejamento[] {
    return [
      ...this.host.gruposMaterias
        .filter((grupo): grupo is PlanejamentoGrupoMateria & { id: number } => !!grupo.id)
        .map((grupo) => ({
          tipo: 'grupoMateria' as const,
          id: grupo.id,
          ordem: grupo.ordem,
          grupo,
        })),
      ...this.host.materiasSemGrupo()
        .filter((materia): materia is PlanejamentoMateria & { id: number } => !!materia.id)
        .map((materia) => ({
          tipo: 'materia' as const,
          id: materia.id,
          ordem: materia.ordem,
          materia,
        })),
    ].sort((a, b) => (a.ordem ?? Number.MAX_SAFE_INTEGER) - (b.ordem ?? Number.MAX_SAFE_INTEGER));
  }

  trackByItemPrincipal(_indice: number, item: ItemPrincipalPlanejamento): string {
    return `${item.tipo}:${item.id}`;
  }

  podeMoverPrincipal(
    tipo: 'grupoMateria' | 'materia',
    id: number,
    direcao: -1 | 1,
  ): boolean {
    const itens = this.itensPrincipais();
    const indice = itens.findIndex((item) => item.tipo === tipo && item.id === id);
    return indice >= 0 && indice + direcao >= 0 && indice + direcao < itens.length;
  }

  moverPrincipal(
    tipo: 'grupoMateria' | 'materia',
    id: number,
    direcao: -1 | 1,
  ): void {
    const itens = this.itensPrincipais();
    const origem = itens.findIndex((item) => item.tipo === tipo && item.id === id);
    const destino = origem + direcao;
    if (origem < 0 || destino < 0 || destino >= itens.length) return;

    this.reordenarItensPrincipais(itens, origem, destino);
  }

  iniciarArrastePrincipal(
    evento: DragEvent,
    tipo: 'grupoMateria' | 'materia',
    id: number,
  ): void {
    if (this.salvandoOrdem) {
      evento.preventDefault();
      return;
    }

    const chave = `${tipo}:${id}`;
    this.arraste = { tipo: 'principal', id, contexto: this.host.id ?? 0, chave };
    if (evento.dataTransfer) {
      evento.dataTransfer.effectAllowed = 'move';
      evento.dataTransfer.setData('text/plain', chave);
    }
  }

  permitirSoltarPrincipal(evento: DragEvent): void {
    if (this.arraste?.tipo !== 'principal' || this.arraste.contexto !== (this.host.id ?? 0)) return;
    evento.preventDefault();
    if (evento.dataTransfer) evento.dataTransfer.dropEffect = 'move';
  }

  soltarPrincipal(
    evento: DragEvent,
    tipoDestino: 'grupoMateria' | 'materia',
    destinoId: number,
  ): void {
    evento.preventDefault();
    if (this.arraste?.tipo !== 'principal') return;

    const origemChave = this.arraste.chave;
    const destinoChave = `${tipoDestino}:${destinoId}`;
    this.arraste = undefined;
    if (!origemChave || origemChave === destinoChave) return;

    const itens = this.itensPrincipais();
    const origem = itens.findIndex((item) => `${item.tipo}:${item.id}` === origemChave);
    const destino = itens.findIndex((item) => `${item.tipo}:${item.id}` === destinoChave);
    if (origem < 0 || destino < 0) return;

    this.reordenarItensPrincipais(itens, origem, destino);
  }

  private reordenarItensPrincipais(
    itens: ItemPrincipalPlanejamento[],
    origem: number,
    destino: number,
  ): void {
    const [movido] = itens.splice(origem, 1);
    itens.splice(destino, 0, movido);
    itens.forEach((item, indice) => {
      const ordem = indice + 1;
      if (item.grupo) item.grupo.ordem = ordem;
      if (item.materia) item.materia.ordem = ordem;
    });

    this.host.gruposMaterias = [...this.host.gruposMaterias].sort(
      (a, b) => (a.ordem ?? Number.MAX_SAFE_INTEGER) - (b.ordem ?? Number.MAX_SAFE_INTEGER),
    );
    const materiasSemGrupo = this.host.materiasSemGrupo().sort(
      (a, b) => (a.ordem ?? Number.MAX_SAFE_INTEGER) - (b.ordem ?? Number.MAX_SAFE_INTEGER),
    );
    this.grupoMateriasPendente = this.host.gruposMaterias;
    this.materiasPendentes.set(0, materiasSemGrupo);
    this.host.atualizarTela();
  }

  iniciarArraste(
    evento: DragEvent,
    tipo: 'grupoMateria' | 'materia' | 'grupo' | 'item',
    id: number,
    contexto: number,
  ): void {
    if (this.salvandoOrdem) {
      evento.preventDefault();
      return;
    }

    this.arraste = { tipo, id, contexto };
    if (evento.dataTransfer) {
      evento.dataTransfer.effectAllowed = 'move';
      evento.dataTransfer.setData('text/plain', `${tipo}:${id}`);
    }
  }

  permitirSoltar(
    evento: DragEvent,
    tipo: 'grupoMateria' | 'materia' | 'grupo' | 'item',
    contexto: number,
  ): void {
    if (this.arraste?.tipo !== tipo || this.arraste.contexto !== contexto) return;
    evento.preventDefault();
    if (evento.dataTransfer) evento.dataTransfer.dropEffect = 'move';
  }

  finalizarArraste(): void {
    this.arraste = undefined;
  }

  soltarGrupoMateria(evento: DragEvent, destino: PlanejamentoGrupoMateria): void {
    if (!this.podeSoltar(evento, 'grupoMateria', this.host.id ?? 0, destino.id)) return;

    const ordenada = this.mover(this.host.gruposMaterias, this.arraste!.id, destino.id!);
    this.arraste = undefined;
    if (!ordenada) return;

    this.host.gruposMaterias = this.definirOrdens(ordenada);
    this.grupoMateriasPendente = this.host.gruposMaterias;
  }

  soltarMateria(evento: DragEvent, destino: PlanejamentoMateria): void {
    const contexto = destino.planejamentoGrupoMateria?.id ?? 0;
    if (!this.podeSoltar(evento, 'materia', contexto, destino.id)) return;

    const lista = contexto
      ? this.host.materiasPlanejadas.filter(
          (item) => item.planejamentoGrupoMateria?.id === contexto,
        )
      : this.host.materiasSemGrupo();
    const ordenada = this.mover(lista, this.arraste!.id, destino.id!);
    this.arraste = undefined;
    if (!ordenada) return;

    const anterior = this.host.materiasPlanejadas;
    const comOrdem = this.definirOrdens(ordenada);
    let indice = 0;
    this.host.materiasPlanejadas = anterior.map((item) =>
      (item.planejamentoGrupoMateria?.id ?? 0) === contexto ? comOrdem[indice++] : item,
    );
    this.materiasPendentes.set(contexto, comOrdem);
  }

  soltarGrupo(evento: DragEvent, destino: PlanejamentoGrupoAssunto): void {
    if (
      !this.host.materiaSelecionada?.id ||
      !this.podeSoltar(evento, 'grupo', this.host.materiaSelecionada.id, destino.id)
    )
      return;

    const ordenada = this.mover(this.host.grupos, this.arraste!.id, destino.id!);
    this.arraste = undefined;
    if (!ordenada) return;

    this.host.grupos = this.definirOrdens(ordenada);
    this.gruposPendentes.set(this.host.materiaSelecionada.id, this.host.grupos);
    this.host.atualizarOrdemDaEstrutura('grupo', this.host.grupos);
  }

  soltarItem(evento: DragEvent, destino: PlanejamentoGrupoAssuntoItem): void {
    if (
      !this.host.grupoSelecionado?.id ||
      !this.podeSoltar(evento, 'item', this.host.grupoSelecionado.id, destino.id)
    )
      return;

    const ordenada = this.mover(this.host.itens, this.arraste!.id, destino.id!);
    this.arraste = undefined;
    if (!ordenada) return;

    this.host.itens = this.definirOrdens(ordenada);
    this.itensPendentes.set(this.host.grupoSelecionado.id, {
      planejamentoMateriaId: this.host.materiaSelecionada!.id!,
      itens: this.host.itens,
    });
    this.host.atualizarOrdemDaEstrutura('item', this.host.itens);
  }

  private podeSoltar(
    evento: DragEvent,
    tipo: 'grupoMateria' | 'materia' | 'grupo' | 'item',
    contexto: number,
    destinoId?: number,
  ): boolean {
    evento.preventDefault();
    return !!(
      destinoId &&
      this.arraste?.tipo === tipo &&
      this.arraste.contexto === contexto &&
      this.arraste.id !== destinoId
    );
  }

  private mover<T extends { id?: number }>(
    lista: T[],
    origemId: number,
    destinoId: number,
  ): T[] | undefined {
    const origem = lista.findIndex((item) => item.id === origemId);
    const destino = lista.findIndex((item) => item.id === destinoId);
    if (origem < 0 || destino < 0 || origem === destino) return undefined;

    const ordenada = [...lista];
    const [movida] = ordenada.splice(origem, 1);
    ordenada.splice(destino, 0, movida);
    return ordenada;
  }

  private definirOrdens<T extends { ordem?: number | null }>(lista: T[]): T[] {
    return lista.map((item, indice) => ({ ...item, ordem: indice + 1 }));
  }

  private dadosDeReordenacao<T extends { id?: number; ordem?: number | null }>(
    lista: T[],
  ): PlanejamentoReordenacaoDTO {
    return {
      itens: lista.map((item) => ({ id: item.id!, ordem: item.ordem! })),
    };
  }

  salvarOrdem(): void {
    if (!this.host.id || !this.ordemPendente || this.salvandoOrdem) return;

    const requisicoes: Observable<void>[] = [];
    if (this.grupoMateriasPendente) {
      requisicoes.push(
        this.service.reordenarGruposMaterias(
          this.host.id,
          this.dadosDeReordenacao(this.grupoMateriasPendente),
        ),
      );
    }
    this.materiasPendentes.forEach((materias) =>
      requisicoes.push(
        this.service.reordenarMaterias(this.host.id!, this.dadosDeReordenacao(materias)),
      ),
    );
    this.gruposPendentes.forEach((grupos, planejamentoMateriaId) =>
      requisicoes.push(
        this.service.reordenarGrupos(
          this.host.id!,
          planejamentoMateriaId,
          this.dadosDeReordenacao(grupos),
        ),
      ),
    );
    this.itensPendentes.forEach(({ planejamentoMateriaId, itens }, grupoId) =>
      requisicoes.push(
        this.service.reordenarItens(
          this.host.id!,
          planejamentoMateriaId,
          grupoId,
          this.dadosDeReordenacao(itens),
        ),
      ),
    );

    this.salvandoOrdem = true;
    forkJoin(requisicoes)
      .pipe(finalize(() => {
        this.salvandoOrdem = false;
        this.host.atualizarTela();
      }))
      .subscribe({
        next: () => {
          this.grupoMateriasPendente = undefined;
          this.materiasPendentes.clear();
          this.gruposPendentes.clear();
          this.itensPendentes.clear();
          this.message.success('Ordem salva com sucesso.');
        },
        error: (erro) => {
          console.error('Erro ao salvar a ordem do planejamento:', erro);
          this.message.error('Não foi possível salvar a ordem. Tente novamente.');
        },
      });
  }
}

