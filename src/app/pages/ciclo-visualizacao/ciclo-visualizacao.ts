import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, map, of, switchMap } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalModule, NzModalService } from 'ng-zorro-antd/modal';
import { Ciclo, CicloItem, CicloService } from '../../services/ciclo.service';
import { PerfilService } from '../../services/perfil.service';

interface CicloQuadro {
  ciclo: Ciclo;
  itens: CicloItem[];
}

interface CiclosPorCategoria {
  categoriaId: number;
  categoriaNome: string;
  categoriaCor: string;
  quadros: CicloQuadro[];
}

@Component({
  selector: 'app-ciclo-visualizacao',
  standalone: true,
  imports: [CommonModule, RouterLink, NzButtonModule, NzIconModule, NzModalModule],
  templateUrl: './ciclo-visualizacao.html',
  styleUrl: './ciclo-visualizacao.css',
})
export class CicloVisualizacaoComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly cicloService = inject(CicloService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly modal = inject(NzModalService);
  private readonly message = inject(NzMessageService);
  protected readonly perfil = inject(PerfilService);

  quadros: CicloQuadro[] = [];
  carregando = true;
  erro = false;
  visualizacaoIndividual = false;
  reiniciandoCicloId: number | null = null;
  concluindoItemId: number | null = null;
  desmarcandoItemId: number | null = null;

  get ciclosPorCategoria(): CiclosPorCategoria[] {
    const grupos = new Map<number, CiclosPorCategoria>();
    for (const quadro of this.quadros) {
      if (this.perfil.geral && !quadro.ciclo.ativo) continue;
      const categoriaId = quadro.ciclo.categoria?.id ?? 0;
      const categoriaNome = quadro.ciclo.categoria?.nome ?? 'SEM CATEGORIA';
      const categoriaCor = quadro.ciclo.categoria?.cor ?? '#64748B';
      const grupo = grupos.get(categoriaId) ?? {
        categoriaId,
        categoriaNome,
        categoriaCor,
        quadros: [],
      };
      grupo.quadros.push(quadro);
      grupos.set(categoriaId, grupo);
    }
    return [...grupos.values()].sort((a, b) =>
      a.categoriaNome.localeCompare(b.categoriaNome, 'pt-BR'));
  }

  ngOnInit(): void {
    const parametroId = this.route.snapshot.paramMap.get('id');
    const id = parametroId ? Number(parametroId) : null;
    this.visualizacaoIndividual = id !== null;

    if (id !== null && (!Number.isInteger(id) || id <= 0)) {
      this.erro = true;
      this.carregando = false;
      return;
    }

    const ciclos$ = id
      ? this.cicloService.buscarPorId(id).pipe(map((ciclo) => [ciclo]))
      : this.cicloService.listarTodos();

    ciclos$
      .pipe(
        switchMap((ciclos) => {
          if (!ciclos.length) return of([] as CicloQuadro[]);

          return forkJoin(
            ciclos.map((ciclo) =>
              this.cicloService.listarItens(ciclo.id!).pipe(
                map((itens) => ({
                  ciclo,
                  itens: [...itens].sort((a, b) => a.ordem - b.ordem),
                })),
              ),
            ),
          );
        }),
        finalize(() => {
          this.carregando = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (quadros) => {
          this.quadros = quadros;
          this.cdr.detectChanges();
        },
        error: (erro) => {
          console.error('Erro ao carregar ciclos:', erro);
          this.erro = true;
          this.cdr.detectChanges();
        },
      });
  }

  nomeItem(item: CicloItem): string {
    return item.materia?.nome ?? item.planejamentoGrupoMateria?.nome ?? 'Item sem nome';
  }

  tipoItem(item: CicloItem): 'Matéria' | 'Bloco' {
    return item.materia ? 'Matéria' : 'Bloco';
  }

  conclusaoItem(item: CicloItem): string {
    if (!item.registroConclusao && item.concluidoEm) {
      return item.concluidoEm
        ? `Feito manualmente em ${this.formatarDataHora(item.concluidoEm)}`
        : 'Feito manualmente';
    }
    const registro = item.registroConclusao;
    if (!registro?.dataEstudo || !registro.tempoEstudado) return '';
    const [ano, mes, dia] = registro.dataEstudo.substring(0, 10).split('-');
    return `Feito em ${dia}/${mes}/${ano} · ${registro.tempoEstudado.substring(0, 5)} de estudo`;
  }

  itemConcluido(item: CicloItem): boolean {
    return !!item.registroConclusao || !!item.concluidoEm;
  }

  itensValidos(quadro: CicloQuadro): CicloItem[] {
    return quadro.itens.filter(item => item.ativo);
  }

  totalConcluido(quadro: CicloQuadro): number {
    return this.itensValidos(quadro).filter(item => this.itemConcluido(item)).length;
  }

  percentualCiclo(quadro: CicloQuadro): number {
    const itens = this.itensValidos(quadro);
    return itens.length ? Math.round((this.totalConcluido(quadro) / itens.length) * 100) : 0;
  }

  proximoItem(quadro: CicloQuadro): CicloItem | null {
    return this.itensValidos(quadro).find(item => !this.itemConcluido(item)) ?? null;
  }

  nomeProximoItem(quadro: CicloQuadro): string {
    const item = this.proximoItem(quadro);
    return item ? this.nomeItem(item) : 'Ciclo concluído';
  }

  ciclosAtivos(grupo: CiclosPorCategoria): number {
    return grupo.quadros.filter(quadro => quadro.ciclo.ativo).length;
  }

  confirmarConclusaoManual(quadro: CicloQuadro, item: CicloItem): void {
    if (!quadro.ciclo.id || !item.id || this.itemConcluido(item) || this.concluindoItemId !== null) return;

    this.modal.confirm({
      nzTitle: `Marcar ${this.tipoItem(item).toLowerCase()} "${this.nomeItem(item)}" como feito?`,
      nzContent: 'Esta ação avançará manualmente este item no ciclo. O item ficará marcado até o ciclo ser reiniciado.',
      nzOkText: 'Marcar como feito',
      nzCancelText: 'Cancelar',
      nzCentered: true,
      nzOnOk: () => this.concluirItemManualmente(quadro, item),
    });
  }

  estaConcluindo(itemId?: number): boolean {
    return !!itemId && this.concluindoItemId === itemId;
  }

  confirmarDesmarcacao(quadro: CicloQuadro, item: CicloItem): void {
    if (!quadro.ciclo.id || !item.id || !this.itemConcluido(item) || this.desmarcandoItemId !== null) return;

    this.modal.confirm({
      nzTitle: `Desmarcar ${this.tipoItem(item).toLowerCase()} "${this.nomeItem(item)}"?`,
      nzContent: 'A conclusão será retirada apenas do ciclo. O histórico da atividade de estudo, se existir, será preservado.',
      nzOkText: 'Desmarcar feito',
      nzOkDanger: true,
      nzCancelText: 'Cancelar',
      nzCentered: true,
      nzOnOk: () => this.desmarcarItem(quadro, item),
    });
  }

  estaDesmarcando(itemId?: number): boolean {
    return !!itemId && this.desmarcandoItemId === itemId;
  }

  confirmarReinicio(quadro: CicloQuadro): void {
    if (!quadro.ciclo.id || !quadro.itens.length || this.reiniciandoCicloId !== null) return;

    this.modal.confirm({
      nzTitle: `Reiniciar o ciclo "${quadro.ciclo.nome}"?`,
      nzContent: 'Todos os itens serão desmarcados para iniciar uma nova rodada. O histórico de estudos será preservado.',
      nzOkText: 'Reiniciar ciclo',
      nzOkDanger: true,
      nzCancelText: 'Cancelar',
      nzCentered: true,
      nzOnOk: () => this.reiniciarCiclo(quadro),
    });
  }

  estaReiniciando(cicloId?: number): boolean {
    return !!cicloId && this.reiniciandoCicloId === cicloId;
  }

  private reiniciarCiclo(quadro: CicloQuadro): void {
    const cicloId = quadro.ciclo.id;
    if (!cicloId) return;

    this.reiniciandoCicloId = cicloId;
    this.cicloService.reiniciar(cicloId).pipe(
      finalize(() => {
        this.reiniciandoCicloId = null;
        this.cdr.detectChanges();
      }),
    ).subscribe({
      next: itens => {
        quadro.itens = [...itens].sort((a, b) => a.ordem - b.ordem);
        this.message.success(`Ciclo "${quadro.ciclo.nome}" reiniciado.`);
      },
      error: erro => {
        console.error('Erro ao reiniciar ciclo:', erro);
        this.message.error('Não foi possível reiniciar o ciclo.');
      },
    });
  }

  private concluirItemManualmente(quadro: CicloQuadro, item: CicloItem): void {
    const cicloId = quadro.ciclo.id;
    const itemId = item.id;
    if (!cicloId || !itemId) return;

    this.concluindoItemId = itemId;
    this.cicloService.concluirItemManualmente(cicloId, itemId).pipe(
      finalize(() => {
        this.concluindoItemId = null;
        this.cdr.detectChanges();
      }),
    ).subscribe({
      next: itemConcluido => {
        quadro.itens = quadro.itens.map(itemAtual =>
          itemAtual.id === itemConcluido.id ? itemConcluido : itemAtual,
        );
        const tipo = this.tipoItem(itemConcluido);
        const conclusao = tipo === 'Matéria' ? 'marcada como feita' : 'marcado como feito';
        this.message.success(`${tipo} "${this.nomeItem(itemConcluido)}" ${conclusao}.`);
      },
      error: erro => {
        console.error('Erro ao concluir item do ciclo manualmente:', erro);
        this.message.error('Não foi possível marcar o item como feito.');
      },
    });
  }

  private desmarcarItem(quadro: CicloQuadro, item: CicloItem): void {
    const cicloId = quadro.ciclo.id;
    const itemId = item.id;
    if (!cicloId || !itemId) return;

    this.desmarcandoItemId = itemId;
    this.cicloService.desmarcarItem(cicloId, itemId).pipe(
      finalize(() => {
        this.desmarcandoItemId = null;
        this.cdr.detectChanges();
      }),
    ).subscribe({
      next: itemDesmarcado => {
        quadro.itens = quadro.itens.map(itemAtual =>
          itemAtual.id === itemDesmarcado.id ? itemDesmarcado : itemAtual,
        );
        const tipo = this.tipoItem(itemDesmarcado);
        const desmarcado = tipo === 'Matéria' ? 'desmarcada' : 'desmarcado';
        this.message.success(`${tipo} "${this.nomeItem(itemDesmarcado)}" ${desmarcado} no ciclo.`);
      },
      error: erro => {
        console.error('Erro ao desmarcar item do ciclo:', erro);
        this.message.error('Não foi possível desmarcar o item.');
      },
    });
  }

  private formatarDataHora(dataHora: string): string {
    const [data, hora = ''] = dataHora.split('T');
    const [ano, mes, dia] = data.split('-');
    return `${dia}/${mes}/${ano}${hora ? ` às ${hora.substring(0, 5)}` : ''}`;
  }
}
