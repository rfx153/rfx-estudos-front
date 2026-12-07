import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { NzMessageService } from 'ng-zorro-antd/message';
import { finalize } from 'rxjs/operators';
import {
  CorrecaoDiscursivaResumo,
  Planejamento,
  PlanejamentoItemEtapa,
  PlanejamentoMaterialEtapa,
  PlanejamentoMaterialVinculo,
  PlanejamentoService,
  QuestaoDiscursiva,
  TipoDiscursiva,
} from '../../services/planejamento.service';
import { TipoRegistro } from '../../services/registro.service';
import { calcularPercentualDesempenho, classeDesempenho } from '../../shared/desempenho';
import {
  AssuntoVisualizacao,
  BlocoMateriaVisualizacao,
  EtapaVisualizacao,
  GrupoVisualizacao,
  ItemPrincipalVisualizacao,
  MateriaVisualizacao,
  StatusEtapa,
} from './planejamento-visualizacao.models';

@Component({
  selector: 'app-planejamento-visualizacao-conteudo',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './planejamento-visualizacao-conteudo.html',
  styleUrl: './planejamento-visualizacao-conteudo.css',
})
export class PlanejamentoVisualizacaoConteudoComponent {
  private readonly service = inject(PlanejamentoService);
  private readonly message = inject(NzMessageService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  @Input({ required: true }) planejamento!: Planejamento;
  @Input({ required: true }) itensPrincipais: ItemPrincipalVisualizacao[] = [];
  @Input() discursivas: QuestaoDiscursiva[] = [];
  @Input() materiaisPlanejamento: PlanejamentoMaterialVinculo[] = [];
  @Input() correcoesDiscursivas: CorrecaoDiscursivaResumo[] = [];
  @Input() tiposRegistro: TipoRegistro[] = [];
  @Input() acompanhaAssuntos = true;
  @Input() acompanhaMateriais = false;

  @Output() correcoesSolicitadas = new EventEmitter<QuestaoDiscursiva>();
  @Output() novaCorrecaoSolicitada = new EventEmitter<QuestaoDiscursiva>();
  @Output() recarregar = new EventEmitter<void>();

  etapasMateriaisSendoSalvas = new Set<number>();
  etapasSendoSalvas = new Set<string>();
  materiaEditandoId: number | null = null;
  pesoMateriaEdicao: number | null = null;
  dificuldadeMateriaEdicao: number | null = null;
  salvandoMateria = false;
  assuntosSendoSalvos = new Set<number>();
  grupoMateriaEditandoId: number | null = null;
  pesoGrupoMateriaEdicao: number | null = null;
  dificuldadeGrupoMateriaEdicao: number | null = null;
  salvandoGrupoMateria = false;
  readonly classeDesempenho = classeDesempenho;

  identificarItemPrincipal(_indice: number, item: ItemPrincipalVisualizacao): string {
    return `${item.tipo}-${item.bloco?.id ?? item.materia?.id ?? _indice}`;
  }

  abrirCorrecoesDiscursiva(discursiva: QuestaoDiscursiva): void {
    this.correcoesSolicitadas.emit(discursiva);
  }

  abrirNovaCorrecao(discursiva: QuestaoDiscursiva): void {
    this.novaCorrecaoSolicitada.emit(discursiva);
  }

  rotuloTipoDiscursiva(tipo: TipoDiscursiva): string {
    return {
      REDACAO: 'Redação',
      ESTUDO_DE_CASO: 'Estudo de caso',
      QUESTAO_ABERTA: 'Questão aberta',
      PECA_PRATICA: 'Peça prática',
      OUTRO: 'Outro',
    }[tipo];
  }

  registrarDiscursiva(discursiva: QuestaoDiscursiva): void {
    void this.router.navigate(['/novo-registro'], {
      state: { discursivaPlanejada: discursiva },
    });
  }

  discursivasDaMateria(materia: MateriaVisualizacao): QuestaoDiscursiva[] {
    return this.discursivas.filter(
      discursiva => discursiva.planejamentoMateria?.id === materia.id,
    );
  }

  materiaisDirecionadosDaMateria(
    materia: MateriaVisualizacao,
  ): PlanejamentoMaterialVinculo[] {
    if (!this.acompanhaMateriais) return [];
    return this.materiaisPlanejamento.filter(
      vinculo => vinculo.planejamentoMateriaId === materia.id
        && this.materialAcompanhado(vinculo),
    );
  }

  materialAcompanhado(vinculo: PlanejamentoMaterialVinculo): boolean {
    return vinculo.acompanhamentoPorEtapas
      ?? ((this.planejamento?.modoAcompanhamento === 'MATERIAIS')
        || (this.planejamento?.modoAcompanhamento === 'HIBRIDO'
          && vinculo.modo === 'DIRECIONADO'));
  }

  progressoMaterial(vinculo: PlanejamentoMaterialVinculo): number {
    if (!vinculo.etapas.length) return 0;
    return Math.round(
      vinculo.etapas.filter(etapa => etapa.concluida).length / vinculo.etapas.length * 100,
    );
  }

  alternarEtapaMaterial(
    vinculo: PlanejamentoMaterialVinculo,
    etapa: PlanejamentoMaterialEtapa,
  ): void {
    this.etapasMateriaisSendoSalvas.add(etapa.id);
    this.service.atualizarEtapaMaterial(
      this.planejamento!.id!,
      vinculo.vinculoId,
      etapa.id,
      { nome: etapa.nome, ordem: etapa.ordem, concluida: !etapa.concluida },
    ).pipe(finalize(() => {
      this.etapasMateriaisSendoSalvas.delete(etapa.id);
      this.cdr.detectChanges();
    })).subscribe({
      next: atualizada => {
        vinculo.etapas = vinculo.etapas.map(item =>
          item.id === atualizada.id ? atualizada : item,
        );
      },
      error: () => this.message.error('Não foi possível atualizar a etapa do material.'),
    });
  }

  correcoesDaDiscursiva(discursiva: QuestaoDiscursiva): CorrecaoDiscursivaResumo[] {
    return this.correcoesDiscursivas.filter(
      correcao => correcao.questaoDiscursivaId === discursiva.id,
    );
  }

  mediaDaDiscursiva(discursiva: QuestaoDiscursiva): number | null {
    const correcoes = this.correcoesDaDiscursiva(discursiva);
    return correcoes.length
      ? correcoes.reduce((total, correcao) => total + Number(correcao.notaObtida), 0)
          / correcoes.length
      : null;
  }

  alternarMateria(materia: MateriaVisualizacao): void {
    materia.aberta = !materia.aberta;
  }

  alternarBlocoMateria(bloco: BlocoMateriaVisualizacao): void {
    bloco.aberto = !bloco.aberto;
  }

  quantidadeAssuntos(materia: MateriaVisualizacao): number {
    return materia.grupos.reduce((total, grupo) => total + grupo.assuntos.length, 0);
  }

  progressoMateria(materia: MateriaVisualizacao): number {
    const etapasAssuntos = this.acompanhaAssuntos
      ? materia.grupos.flatMap((grupo) =>
          grupo.assuntos.flatMap((assunto) => assunto.etapas),
        )
      : [];
    const etapasMateriais = this.acompanhaMateriais
      ? this.materiaisDirecionadosDaMateria(materia).flatMap(vinculo => vinculo.etapas)
      : [];
    return this.calcularProgresso([...etapasAssuntos, ...etapasMateriais]);
  }

  progressoBlocoMateria(bloco: BlocoMateriaVisualizacao): number {
    const etapas = bloco.materias.flatMap(materia => {
      const etapasAssuntos = this.acompanhaAssuntos
        ? materia.grupos.flatMap(grupo => grupo.assuntos.flatMap(assunto => assunto.etapas))
        : [];
      const etapasMateriais = this.acompanhaMateriais
        ? this.materiaisDirecionadosDaMateria(materia).flatMap(vinculo => vinculo.etapas)
        : [];
      return [...etapasAssuntos, ...etapasMateriais];
    });
    return this.calcularProgresso(etapas);
  }

  questoesDaMateria(materia: MateriaVisualizacao): number {
    return materia.grupos.reduce(
      (total, grupo) => total + grupo.assuntos.reduce(
        (subtotal, assunto) => subtotal + assunto.questoesFeitas,
        0,
      ),
      0,
    );
  }

  acertosDaMateria(materia: MateriaVisualizacao): number {
    return materia.grupos.reduce(
      (total, grupo) => total + grupo.assuntos.reduce(
        (subtotal, assunto) => subtotal + assunto.questoesAcertadas,
        0,
      ),
      0,
    );
  }

  desempenhoDaMateria(materia: MateriaVisualizacao): number {
    return calcularPercentualDesempenho(
      this.questoesDaMateria(materia),
      this.acertosDaMateria(materia),
    );
  }

  questoesDoBloco(bloco: BlocoMateriaVisualizacao): number {
    return bloco.materias.reduce(
      (total, materia) => total + this.questoesDaMateria(materia),
      0,
    );
  }

  acertosDoBloco(bloco: BlocoMateriaVisualizacao): number {
    return bloco.materias.reduce(
      (total, materia) => total + this.acertosDaMateria(materia),
      0,
    );
  }

  desempenhoDoBloco(bloco: BlocoMateriaVisualizacao): number {
    return calcularPercentualDesempenho(
      this.questoesDoBloco(bloco),
      this.acertosDoBloco(bloco),
    );
  }

  progressoGrupoAssuntos(grupo: GrupoVisualizacao): number {
    if (!this.acompanhaAssuntos) return 0;
    return this.calcularProgresso(grupo.assuntos.flatMap((assunto) => assunto.etapas));
  }

  progressoAssunto(assunto: AssuntoVisualizacao): number {
    if (!this.acompanhaAssuntos) return 0;
    return this.calcularProgresso(assunto.etapas);
  }

  editarGrupoMateria(grupo: BlocoMateriaVisualizacao): void {
    this.grupoMateriaEditandoId = grupo.id;
    this.pesoGrupoMateriaEdicao = grupo.peso ?? null;
    this.dificuldadeGrupoMateriaEdicao = grupo.dificuldade ?? null;
  }

  cancelarEdicaoGrupoMateria(): void {
    this.grupoMateriaEditandoId = null;
    this.pesoGrupoMateriaEdicao = null;
    this.dificuldadeGrupoMateriaEdicao = null;
  }

  salvarGrupoMateria(grupo: BlocoMateriaVisualizacao): void {
    if (!this.planejamento?.id || this.salvandoGrupoMateria) return;
    if (!this.valorDeUmACincoValido(this.pesoGrupoMateriaEdicao)
        || !this.valorDeUmACincoValido(this.dificuldadeGrupoMateriaEdicao)) {
      this.message.warning('Peso e dificuldade devem estar entre 1 e 5.');
      return;
    }

    this.salvandoGrupoMateria = true;
    this.service.atualizarGrupoMateria(this.planejamento.id, grupo.id, {
      nome: grupo.nome,
      peso: this.pesoGrupoMateriaEdicao,
      dificuldade: this.dificuldadeGrupoMateriaEdicao,
      ordem: grupo.ordem,
    }).pipe(finalize(() => {
      this.salvandoGrupoMateria = false;
      this.cdr.detectChanges();
    })).subscribe({
      next: atualizado => {
        grupo.peso = atualizado.peso;
        grupo.dificuldade = atualizado.dificuldade;
        this.cancelarEdicaoGrupoMateria();
        this.message.success('Grupo de matérias atualizado.');
      },
      error: erro => {
        console.error('Erro ao atualizar grupo de matérias:', erro);
        this.message.error('Não foi possível atualizar o grupo de matérias.');
      },
    });
  }

  editarMateria(materia: MateriaVisualizacao): void {
    this.materiaEditandoId = materia.id;
    this.pesoMateriaEdicao = materia.peso ?? null;
    this.dificuldadeMateriaEdicao = materia.dificuldade ?? null;
  }

  cancelarEdicaoMateria(): void {
    this.materiaEditandoId = null;
    this.pesoMateriaEdicao = null;
    this.dificuldadeMateriaEdicao = null;
  }

  salvarMateria(materia: MateriaVisualizacao): void {
    if (!this.planejamento?.id || this.salvandoMateria) return;
    if (!this.valorDeUmACincoValido(this.pesoMateriaEdicao)
        || !this.valorDeUmACincoValido(this.dificuldadeMateriaEdicao)) {
      this.message.warning('Peso e dificuldade devem estar entre 1 e 5.');
      return;
    }

    this.salvandoMateria = true;
    this.service.atualizarMateria(this.planejamento.id, materia.id, {
      materiaId: materia.materiaId,
      planejamentoGrupoMateriaId: materia.grupoMateriaId,
      peso: this.pesoMateriaEdicao,
      dificuldade: this.dificuldadeMateriaEdicao,
      ordem: materia.ordem,
    }).pipe(finalize(() => {
      this.salvandoMateria = false;
      this.cdr.detectChanges();
    })).subscribe({
      next: atualizada => {
        materia.peso = atualizada.peso;
        materia.dificuldade = atualizada.dificuldade;
        this.cancelarEdicaoMateria();
        this.message.success('Peso e dificuldade atualizados.');
      },
      error: erro => {
        console.error('Erro ao atualizar matéria:', erro);
        this.message.error('Não foi possível atualizar a matéria.');
      },
    });
  }

  salvarAssunto(assunto: AssuntoVisualizacao): void {
    if (!this.planejamento?.id || this.assuntosSendoSalvos.has(assunto.itemId)) return;
    if (!this.valorDeUmACincoValido(assunto.peso)
        || !this.valorDeUmACincoValido(assunto.dificuldade)) {
      this.message.warning('Peso e dificuldade devem estar entre 1 e 5.');
      return;
    }

    this.assuntosSendoSalvos.add(assunto.itemId);
    this.service.atualizarItem(
      this.planejamento.id,
      assunto.materiaPlanejamentoId,
      assunto.grupoId,
      assunto.itemId,
      {
        assuntoId: assunto.id,
        peso: assunto.peso,
        dificuldade: assunto.dificuldade,
        ordem: assunto.ordem,
      },
    ).pipe(finalize(() => {
      this.assuntosSendoSalvos.delete(assunto.itemId);
      this.cdr.detectChanges();
    })).subscribe({
      next: atualizado => {
        assunto.peso = atualizado.peso;
        assunto.dificuldade = atualizado.dificuldade;
        this.message.success('Assunto atualizado.');
      },
      error: erro => {
        console.error('Erro ao atualizar assunto:', erro);
        this.message.error('Não foi possível atualizar o assunto.');
        this.recarregar.emit();
      },
    });
  }

  assuntoSendoSalvo(assunto: AssuntoVisualizacao): boolean {
    return this.assuntosSendoSalvos.has(assunto.itemId);
  }

  temEtapa(assunto: AssuntoVisualizacao, tipo: string): boolean {
    return !!this.etapaPorTipo(assunto, tipo);
  }

  etapaEmAndamento(assunto: AssuntoVisualizacao, tipo: string): boolean {
    const etapa = this.etapaPorTipo(assunto, tipo);
    return !!etapa?.iniciada && !etapa.concluida;
  }

  etapaConcluida(assunto: AssuntoVisualizacao, tipo: string): boolean {
    return !!this.etapaPorTipo(assunto, tipo)?.concluida;
  }

  dataConclusaoDaEtapa(assunto: AssuntoVisualizacao, tipo: string): string | null {
    return this.etapaPorTipo(assunto, tipo)?.dataConcluida ?? null;
  }

  alterarStatusEtapa(
    assunto: AssuntoVisualizacao,
    tipo: string,
    novoStatus: StatusEtapa | string,
  ): void {
    if (!this.planejamento?.id || this.etapaSendoSalva(assunto, tipo)) return;
    if (!['NAO_INICIADO', 'EM_ANDAMENTO', 'CONCLUIDO'].includes(novoStatus)) return;

    const etapaAtual = this.etapaPorTipo(assunto, tipo);
    if (!etapaAtual && novoStatus === 'NAO_INICIADO') return;
    const tipoRegistro = etapaAtual
      ? undefined
      : this.tiposRegistro.find((item) =>
          item.nome.toLocaleLowerCase('pt-BR').includes(tipo.toLocaleLowerCase('pt-BR')),
        );

    if (!etapaAtual && !tipoRegistro) {
      this.message.warning('O tipo desta etapa ainda não está cadastrado.');
      return;
    }

    const chave = this.chaveEtapa(assunto, tipo);
    const concluida = novoStatus === 'CONCLUIDO';
    const iniciada = novoStatus !== 'NAO_INICIADO';
    this.etapasSendoSalvas.add(chave);

    const requisicao$ = etapaAtual?.id
      ? this.service.atualizarEtapa(
          this.planejamento.id,
          assunto.materiaPlanejamentoId,
          assunto.grupoId,
          assunto.itemId,
          etapaAtual.id,
          {
            tipoRegistroId: etapaAtual.tipoRegistroId,
            ordem: etapaAtual.ordem,
            iniciada,
            concluida,
            concluidaManualmente: concluida,
          },
        )
      : this.service.adicionarEtapa(
          this.planejamento.id,
          assunto.materiaPlanejamentoId,
          assunto.grupoId,
          assunto.itemId,
          {
            tipoRegistroId: tipoRegistro!.id,
            ordem: assunto.etapas.length + 1,
            iniciada,
            concluida,
            concluidaManualmente: concluida,
          },
        );

    requisicao$
      .pipe(
        finalize(() => {
          this.etapasSendoSalvas.delete(chave);
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (etapaSalva) => {
          const etapaVisualizacao = this.mapearEtapa(etapaSalva);
          const indice = assunto.etapas.findIndex((etapa) => etapa.id === etapaSalva.id);
          if (indice >= 0) assunto.etapas[indice] = etapaVisualizacao;
          else assunto.etapas.push(etapaVisualizacao);
          this.cdr.detectChanges();
        },
        error: (erro) => {
          console.error('Erro ao atualizar etapa:', erro);
          this.message.error('Não foi possível atualizar esta etapa.');
        },
      });
  }

  etapaSendoSalva(assunto: AssuntoVisualizacao, tipo: string): boolean {
    return this.etapasSendoSalvas.has(this.chaveEtapa(assunto, tipo));
  }

  statusEtapa(assunto: AssuntoVisualizacao, tipo: string): StatusEtapa {
    const etapa = this.etapaPorTipo(assunto, tipo);
    if (etapa?.concluida) return 'CONCLUIDO';
    if (etapa?.iniciada) return 'EM_ANDAMENTO';
    return 'NAO_INICIADO';
  }

  aproveitamento(assunto: AssuntoVisualizacao): string {
    if (!assunto.questoesFeitas) return '—';
    return `${this.percentualAproveitamento(assunto)}%`;
  }

  percentualAproveitamento(assunto: AssuntoVisualizacao): number {
    return calcularPercentualDesempenho(assunto.questoesFeitas, assunto.questoesAcertadas);
  }

  detalhesAproveitamento(assunto: AssuntoVisualizacao): string | null {
    if (!assunto.questoesFeitas) return null;
    return `${assunto.questoesAcertadas} acertos de ${assunto.questoesFeitas} questões`;
  }

  ultimoAproveitamento(assunto: AssuntoVisualizacao): string {
    if (!assunto.ultimasQuestoesFeitas) return '—';
    return `${this.percentualUltimoAproveitamento(assunto)}%`;
  }

  percentualUltimoAproveitamento(assunto: AssuntoVisualizacao): number {
    return calcularPercentualDesempenho(
      assunto.ultimasQuestoesFeitas,
      assunto.ultimasQuestoesAcertadas,
    );
  }

  detalhesUltimoAproveitamento(assunto: AssuntoVisualizacao): string | null {
    if (!assunto.ultimasQuestoesFeitas) return null;
    return `${assunto.ultimasQuestoesAcertadas ?? 0} acertos de ${assunto.ultimasQuestoesFeitas} questões`;
  }

  rotuloDificuldade(valor?: number | null): string {
    return ['Não informada', 'Muito fácil', 'Fácil', 'Média', 'Difícil', 'Muito difícil'][
      valor ?? 0
    ] ?? 'Não informada';
  }

  private valorDeUmACincoValido(valor?: number | null): boolean {
    return valor == null || (Number.isInteger(Number(valor)) && Number(valor) >= 1 && Number(valor) <= 5);
  }

  private calcularProgresso(etapas: Array<{ concluida: boolean }>): number {
    if (!etapas.length) return 0;
    return Math.round((etapas.filter((etapa) => etapa.concluida).length / etapas.length) * 100);
  }

  private etapaPorTipo(assunto: AssuntoVisualizacao, tipo: string): EtapaVisualizacao | undefined {
    return assunto.etapas.find((etapa) => etapa.nome.toLocaleLowerCase('pt-BR').includes(tipo));
  }

  private mapearEtapa(etapa: PlanejamentoItemEtapa): EtapaVisualizacao {
    return {
      id: etapa.id,
      tipoRegistroId: etapa.tipoRegistro.id,
      nome: etapa.tipoRegistro.nome,
      ordem: etapa.ordem,
      iniciada: !!etapa.iniciada,
      concluida: !!etapa.concluida,
      dataConcluida: etapa.dataConcluida,
    };
  }

  private chaveEtapa(assunto: AssuntoVisualizacao, tipo: string): string {
    return `${assunto.itemId}:${tipo}`;
  }

}

