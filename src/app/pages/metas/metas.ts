import { CommonModule, formatDate } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, map, of, timeout } from 'rxjs';
import { Materia, MateriaService } from '../../services/materia.service';
import {
  MetaDiaria,
  MetaDiariaResumo,
  MetaDiariaService,
} from '../../services/meta-diaria.service';
import {
  MetaMateria,
  MetaMateriaResumo,
  MetaMateriaService,
  PeriodoMeta,
} from '../../services/meta-materia.service';
import {
  MetaSemanal,
  MetaSemanalResumo,
  MetaSemanalService,
} from '../../services/meta-semanal.service';
import {
  MetaMensal,
  MetaMensalResumo,
  MetaMensalService,
} from '../../services/meta-mensal.service';
import { PerfilService } from '../../services/perfil.service';
import { TarefasDiariasComponent } from '../inicio/tarefas-diarias/tarefas-diarias';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header';
import { MetaProgressCardComponent } from './meta-progress-card/meta-progress-card';
import { MetasConclusaoComponent } from './metas-conclusao/metas-conclusao';
import { MetasEstrategicasComponent } from './metas-estrategicas/metas-estrategicas';
import { PeriodicidadeEstrategica } from '../../services/meta-estrategica.service';
import { MetasPessoaisComponent } from './metas-pessoais/metas-pessoais';

type TipoPeriodoTela = 'DIARIA' | 'SEMANAL' | 'MENSAL' | 'TRIMESTRAL' | 'SEMESTRAL' | 'ANUAL' | 'SEM_PRAZO' | 'POR_MATERIA';

interface MetasPorCategoria<T> {
  categoriaId: number;
  categoriaNome: string;
  categoriaCor: string;
  itens: T[];
}

interface MetaResumoGeral {
  categoriaId: number;
  categoriaNome: string;
  categoriaCor: string;
  metaMinutos: number | null;
  tempoRealizadoMinutos: number;
  metaQuestoes?: number | null;
  metaPercentualAcertos?: number | null;
  questoesRealizadas?: number;
  questoesAcertadas?: number;
  percentualAcertosRealizado?: number | null;
}

interface DiaSelecaoMetaDiaria {
  data: string;
  diaSemana: string;
  diaMes: string;
  selecionado: boolean;
  possuiMeta: boolean;
}

interface AvisoMetaSemanal {
  totalMinutos: number | null;
  metaMinutos: number | null;
  totalQuestoes: number | null;
  metaQuestoes: number | null;
}

@Component({
  selector: 'app-metas',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PageHeaderComponent,
    MetaProgressCardComponent,
    TarefasDiariasComponent,
    MetasConclusaoComponent,
    MetasEstrategicasComponent,
    MetasPessoaisComponent,
  ],
  templateUrl: './metas.html',
  styleUrl: './metas.css',
})
export class MetasComponent implements OnInit {
  private metaService = inject(MetaMateriaService);
  private metaDiariaService = inject(MetaDiariaService);
  private metaSemanalService = inject(MetaSemanalService);
  private metaMensalService = inject(MetaMensalService);
  private materiaService = inject(MateriaService);
  protected readonly perfil = inject(PerfilService);
  private cdr = inject(ChangeDetectorRef);

  periodo: PeriodoMeta = 'SEMANAL';
  @ViewChild(MetasConclusaoComponent) metasConclusao?: MetasConclusaoComponent;
  @ViewChild(MetasEstrategicasComponent) metasEstrategicas?: MetasEstrategicasComponent;
  @ViewChild(MetasPessoaisComponent) metasPessoais?: MetasPessoaisComponent;
  modalTipoMetaAberto = false;
  referenciaLonga = new Date();
  referencia = new Date();
  referenciaDiaria = new Date();
  referenciaSemanal = new Date();
  inicio = '';
  fim = '';
  resumo: MetaMateriaResumo[] = [];
  materias: Materia[] = [];
  carregando = false;
  salvando = false;
  erro = '';
  metaEmEdicao: MetaMateria | null = null;
  modalAberto = false;
  formulario = { materiaId: null as number | null, horas: 1, minutos: 0 };
  tipoMeta: TipoPeriodoTela = 'DIARIA';
  inicioDiarias = '';
  fimDiarias = '';
  metasDiarias: MetaDiariaResumo[] = [];
  carregandoDiarias = false;
  salvandoDiaria = false;
  modalDiariaAberto = false;
  metaDiariaEmEdicao: MetaDiaria | null = null;
  datasDiariasSelecionadas: string[] = [];
  metaSemanalDasDiarias: MetaSemanalResumo | null = null;
  erroDiariaModal = '';
  formularioDiario = {
    data: '',
    horas: null as number | null,
    questoes: null as number | null,
    percentualAcertos: null as number | null,
  };
  inicioSemanal = '';
  fimSemanal = '';
  metaSemanal: MetaSemanalResumo | null = null;
  metasSemanais: MetaSemanalResumo[] = [];
  carregandoSemanal = false;
  salvandoSemanal = false;
  modalSemanalAberto = false;
  metaSemanalEmEdicao: MetaSemanal | null = null;
  horasMetaSemanal: number | null = null;
  questoesMetaSemanal: number | null = null;
  percentualAcertosMetaSemanal: number | null = null;
  referenciaMensal = new Date();
  mesReferencia = '';
  metasMensais: MetaMensalResumo[] = [];
  carregandoMensal = false;
  salvandoMensal = false;
  modalMensalAberto = false;
  metaMensalEmEdicao: MetaMensal | null = null;
  horasMetaMensal: number | null = null;
  questoesMetaMensal: number | null = null;
  percentualAcertosMetaMensal: number | null = null;
  categoriaCriacaoId: number | null = null;

  ngOnInit(): void {
    this.materiaService.listarTodas().subscribe({
      next: materias => {
        this.materias = materias;
        this.cdr.detectChanges();
      },
      error: () => {
        this.erro = 'Não foi possível carregar as matérias.';
        this.cdr.detectChanges();
      },
    });
    this.atualizarPeriodo();
    this.atualizarPeriodoDiario();
    this.atualizarPeriodoSemanal();
    this.atualizarPeriodoMensal();
  }

  get perfilGeral(): boolean {
    return this.perfil.geral;
  }

  get periodoEstrategico(): PeriodicidadeEstrategica {
    return this.tipoMeta === 'TRIMESTRAL' || this.tipoMeta === 'SEMESTRAL' || this.tipoMeta === 'ANUAL' ? this.tipoMeta : 'MENSAL';
  }

  get referenciaPeriodo(): Date {
    if (this.tipoMeta === 'DIARIA') return this.referenciaDiaria;
    if (this.tipoMeta === 'SEMANAL') return this.referenciaSemanal;
    if (this.tipoMeta === 'MENSAL') return this.referenciaMensal;
    return this.referenciaLonga;
  }

  get inicioConclusoes(): string {
    if (this.tipoMeta === 'DIARIA') return this.inicioDiarias;
    if (this.tipoMeta === 'SEMANAL') return this.inicioSemanal;
    const data = this.referenciaPeriodo;
    const meses = this.tipoMeta === 'TRIMESTRAL' ? 3 : this.tipoMeta === 'SEMESTRAL' ? 6 : this.tipoMeta === 'ANUAL' ? 12 : 1;
    return formatDate(new Date(data.getFullYear(), Math.floor(data.getMonth() / meses) * meses, 1), 'yyyy-MM-dd', 'en-US');
  }

  get fimConclusoes(): string {
    if (this.tipoMeta === 'DIARIA') return this.fimDiarias;
    if (this.tipoMeta === 'SEMANAL') return this.fimSemanal;
    const data = this.referenciaPeriodo;
    const meses = this.tipoMeta === 'TRIMESTRAL' ? 3 : this.tipoMeta === 'SEMESTRAL' ? 6 : this.tipoMeta === 'ANUAL' ? 12 : 1;
    return formatDate(new Date(data.getFullYear(), Math.floor(data.getMonth() / meses) * meses + meses, 0), 'yyyy-MM-dd', 'en-US');
  }

  get dataInicialMetaPessoal(): string {
    return this.tipoMeta === 'DIARIA'
      ? formatDate(this.referenciaDiaria, 'yyyy-MM-dd', 'en-US')
      : this.fimConclusoes;
  }

  get tituloPeriodoLongo(): string {
    const data = this.referenciaLonga;
    if (this.tipoMeta === 'ANUAL') return `Ano de ${data.getFullYear()}`;
    const meses = this.tipoMeta === 'TRIMESTRAL' ? 3 : 6;
    return `${Math.floor(data.getMonth() / meses) + 1}º ${meses === 3 ? 'trimestre' : 'semestre'} de ${data.getFullYear()}`;
  }

  navegarLongo(direcao: number): void {
    const meses = this.tipoMeta === 'TRIMESTRAL' ? 3 : this.tipoMeta === 'SEMESTRAL' ? 6 : 12;
    this.referenciaLonga = new Date(this.referenciaLonga.getFullYear(), this.referenciaLonga.getMonth() + direcao * meses, 1);
  }

  escolherTipoCriacao(tipo: 'QUANTITATIVA' | 'CONCLUSAO' | 'ESTRATEGICA' | 'MATERIA' | 'PESSOAL'): void {
    this.modalTipoMetaAberto = false;
    if (tipo === 'PESSOAL') this.metasPessoais?.abrir();
    else if (tipo === 'CONCLUSAO') this.metasConclusao?.abrirFormulario();
    else if (tipo === 'ESTRATEGICA') this.metasEstrategicas?.abrir();
    else if (tipo === 'MATERIA') this.abrirCriacao();
    else if (this.tipoMeta === 'DIARIA') this.abrirCriacaoDiaria();
    else if (this.tipoMeta === 'SEMANAL') this.abrirCriacaoSemanal();
    else if (this.tipoMeta === 'MENSAL') this.abrirCriacaoMensal();
  }

  get carregandoGeral(): boolean {
    if (this.tipoMeta === 'DIARIA') return this.carregandoDiarias;
    if (this.tipoMeta === 'SEMANAL') return this.carregandoSemanal;
    if (this.tipoMeta === 'MENSAL') return this.carregandoMensal;
    return this.carregando;
  }

  get metasResumoGeral(): MetaResumoGeral[] {
    if (this.tipoMeta === 'DIARIA') {
      const dataReferencia = formatDate(this.referenciaDiaria, 'yyyy-MM-dd', 'en-US');
      return this.metasDiarias.filter(meta => meta.data === dataReferencia);
    }
    if (this.tipoMeta === 'SEMANAL') return this.metasSemanais;
    if (this.tipoMeta === 'MENSAL') return this.metasMensais;
    return [];
  }

  get tituloResumoGeral(): string {
    if (this.tipoMeta === 'DIARIA') {
      return this.referenciaDiaria.toLocaleDateString('pt-BR', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
      });
    }
    if (this.tipoMeta === 'SEMANAL') return `Semana de ${this.tituloPeriodoSemanal}`;
    return this.tituloMesReferencia;
  }

  get rotuloMetaGlobal(): string {
    return this.tipoMeta === 'DIARIA'
      ? 'Meta global do dia'
      : this.tipoMeta === 'SEMANAL'
        ? 'Meta global da semana'
        : 'Meta global do mês';
  }

  get realizadoGeral(): number {
    return this.metasResumoGeral.reduce(
      (total, meta) => total + meta.tempoRealizadoMinutos,
      0,
    );
  }

  get metaGeral(): number {
    return this.metasResumoGeral.reduce((total, meta) => total + (meta.metaMinutos ?? 0), 0);
  }

  get restanteGeral(): number {
    return Math.max(0, this.metaGeral - this.realizadoGeral);
  }

  get porcentagemGeral(): number {
    return this.metaGeral ? Math.min(100, (this.realizadoGeral / this.metaGeral) * 100) : 0;
  }

  get questoesMetaGeral(): number {
    return this.metasResumoGeral.reduce((total, meta) => total + (meta.metaQuestoes ?? 0), 0);
  }

  get questoesRealizadasGeral(): number {
    return this.metasResumoGeral.reduce((total, meta) => total + (meta.questoesRealizadas ?? 0), 0);
  }

  get porcentagemQuestoesGeral(): number {
    return this.questoesMetaGeral
      ? Math.min(100, (this.questoesRealizadasGeral / this.questoesMetaGeral) * 100)
      : 0;
  }

  porcentagemResumoGeral(meta: MetaResumoGeral): number {
    return meta.metaMinutos
      ? Math.min(100, (meta.tempoRealizadoMinutos / meta.metaMinutos) * 100)
      : 0;
  }

  porcentagemQuestoesResumo(meta: MetaResumoGeral): number {
    if (!meta.metaQuestoes) return 0;
    return Math.min(100, ((meta.questoesRealizadas ?? 0) / meta.metaQuestoes) * 100);
  }

  porcentagemAcertosResumo(meta: MetaResumoGeral): number {
    if (!meta.metaPercentualAcertos || meta.percentualAcertosRealizado == null) return 0;
    return Math.min(100, (meta.percentualAcertosRealizado / meta.metaPercentualAcertos) * 100);
  }

  get categoriaCriacaoNome(): string {
    return this.perfil.categorias()
      .find(categoria => categoria.id === this.categoriaCriacaoId)?.nome ?? '';
  }

  get metasDiariasPorCategoria(): MetasPorCategoria<MetaDiariaResumo>[] {
    return this.agruparMetas(this.metasDiarias);
  }

  get metasSemanaisPorCategoria(): MetasPorCategoria<MetaSemanalResumo>[] {
    return this.agruparMetas(this.metasSemanais);
  }

  get metasMensaisPorCategoria(): MetasPorCategoria<MetaMensalResumo>[] {
    return this.agruparMetas(this.metasMensais);
  }

  get metasMateriaPorCategoria(): MetasPorCategoria<MetaMateriaResumo>[] {
    return this.agruparMetas(this.resumo);
  }

  get tituloMesReferencia(): string {
    return this.dataLocal(this.mesReferencia).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
  }

  get tituloPeriodoDiario(): string {
    const inicio = this.dataLocal(this.inicioDiarias);
    const fim = this.dataLocal(this.fimDiarias);
    return `${inicio.toLocaleDateString('pt-BR')} a ${fim.toLocaleDateString('pt-BR')}`;
  }

  get diasSelecaoMetaDiaria(): DiaSelecaoMetaDiaria[] {
    const inicio = this.dataLocal(this.inicioDiarias);
    const datasComMeta = new Set(this.metasDiarias.map(meta => meta.data));
    return Array.from({ length: 7 }, (_, indice) => {
      const data = new Date(inicio);
      data.setDate(inicio.getDate() + indice);
      const dataFormatada = formatDate(data, 'yyyy-MM-dd', 'en-US');
      return {
        data: dataFormatada,
        diaSemana: data.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''),
        diaMes: data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        selecionado: this.datasDiariasSelecionadas.includes(dataFormatada),
        possuiMeta: datasComMeta.has(dataFormatada),
      };
    });
  }

  get avisoMetaSemanalDiaria(): AvisoMetaSemanal | null {
    const metaSemanal = this.metaSemanalDasDiarias;
    if (!metaSemanal) return null;

    const metasExistentes = this.metasDiarias.filter(meta => meta.id !== this.metaDiariaEmEdicao?.id);
    const quantidadeNovasMetas = this.metaDiariaEmEdicao ? 1 : this.datasDiariasSelecionadas.length;
    const horas = this.formularioDiario.horas == null ? null : Number(this.formularioDiario.horas);
    const questoes = this.formularioDiario.questoes == null ? null : Number(this.formularioDiario.questoes);
    const minutosPorDia = horas != null && Number.isFinite(horas) && horas > 0
      ? Math.round(horas * 60)
      : 0;
    const questoesPorDia = questoes != null && Number.isFinite(questoes) && questoes > 0
      ? questoes
      : 0;
    const totalMinutos = metasExistentes.reduce((total, meta) => total + (meta.metaMinutos ?? 0), 0)
      + (minutosPorDia * quantidadeNovasMetas);
    const totalQuestoes = metasExistentes.reduce((total, meta) => total + (meta.metaQuestoes ?? 0), 0)
      + (questoesPorDia * quantidadeNovasMetas);
    const excedeMinutos = metaSemanal.metaMinutos != null && totalMinutos > metaSemanal.metaMinutos;
    const excedeQuestoes = metaSemanal.metaQuestoes != null && totalQuestoes > metaSemanal.metaQuestoes;

    if (!excedeMinutos && !excedeQuestoes) return null;
    return {
      totalMinutos: excedeMinutos ? totalMinutos : null,
      metaMinutos: excedeMinutos ? metaSemanal.metaMinutos : null,
      totalQuestoes: excedeQuestoes ? totalQuestoes : null,
      metaQuestoes: excedeQuestoes ? metaSemanal.metaQuestoes : null,
    };
  }

  get tituloPeriodoSemanal(): string {
    const inicio = this.dataLocal(this.inicioSemanal);
    const fim = this.dataLocal(this.fimSemanal);
    return `${inicio.toLocaleDateString('pt-BR')} a ${fim.toLocaleDateString('pt-BR')}`;
  }

  get tituloPeriodo(): string {
    const inicio = this.dataLocal(this.inicio);
    const fim = this.dataLocal(this.fim);
    if (this.periodo === 'MENSAL') {
      return inicio.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    }
    return `${inicio.toLocaleDateString('pt-BR')} a ${fim.toLocaleDateString('pt-BR')}`;
  }

  get materiasSemMeta(): Materia[] {
    const categoriaId = this.metaEmEdicao?.categoria?.id
      ?? this.categoriaCriacaoId
      ?? this.perfil.categoriaId;
    const idsComMeta = new Set(
      this.resumo
        .filter(meta => categoriaId == null || meta.categoriaId === categoriaId)
        .map(meta => meta.materiaId),
    );
    const materiaAtual = this.metaEmEdicao?.materia.id;
    return this.materias.filter(materia => {
      const pertenceCategoria = categoriaId == null
        || materia.categorias?.some(categoria => categoria.id === categoriaId);
      return pertenceCategoria
        && (materia.id === materiaAtual || !idsComMeta.has(materia.id!));
    });
  }

  mudarPeriodo(periodo: PeriodoMeta): void {
    this.periodo = periodo;
    this.atualizarPeriodo();
  }

  mudarTipoMeta(tipo: TipoPeriodoTela): void {
    this.tipoMeta = tipo;
    this.erro = '';
    if (tipo === 'DIARIA') this.carregarMetaSemanalDasDiarias();
  }

  navegarSemanal(direcao: number): void {
    const referencia = new Date(this.referenciaSemanal);
    referencia.setDate(referencia.getDate() + (direcao * 7));
    this.referenciaSemanal = referencia;
    this.atualizarPeriodoSemanal();
    this.referencia = new Date(referencia);
    this.periodo = 'SEMANAL';
    this.atualizarPeriodo();
  }

  abrirCriacaoSemanal(): void {
    this.metaSemanalEmEdicao = null;
    this.horasMetaSemanal = null;
    this.questoesMetaSemanal = null;
    this.percentualAcertosMetaSemanal = null;
    this.erro = '';
    this.categoriaCriacaoId = this.perfil.categoriaId;
    this.modalSemanalAberto = true;
  }

  editarSemanal(meta: MetaSemanalResumo): void {
    this.metaSemanalEmEdicao = {
      id: meta.id,
      categoriaId: meta.categoriaId,
      categoriaNome: meta.categoriaNome,
      inicioSemana: meta.inicioSemana,
      metaMinutos: meta.metaMinutos,
      metaQuestoes: meta.metaQuestoes,
      metaPercentualAcertos: meta.metaPercentualAcertos,
    };
    this.horasMetaSemanal = meta.metaMinutos == null ? null : meta.metaMinutos / 60;
    this.questoesMetaSemanal = meta.metaQuestoes;
    this.percentualAcertosMetaSemanal = meta.metaPercentualAcertos;
    this.erro = '';
    this.modalSemanalAberto = true;
  }

  cancelarEdicaoSemanal(): void {
    this.metaSemanalEmEdicao = null;
    this.modalSemanalAberto = false;
    this.horasMetaSemanal = null;
    this.questoesMetaSemanal = null;
    this.percentualAcertosMetaSemanal = null;
    this.categoriaCriacaoId = null;
  }

  salvarSemanal(): void {
    const categoriaId = this.categoriaDaMeta(this.metaSemanalEmEdicao?.categoriaId);
    if (!this.metaSemanalEmEdicao && categoriaId == null) {
      this.erro = 'Escolha em qual categoria a meta será salva.';
      return;
    }
    const valoresMeta = this.validarValoresMetaPeriodo(
      this.horasMetaSemanal,
      this.questoesMetaSemanal,
      this.percentualAcertosMetaSemanal,
    );
    if (!valoresMeta) {
      this.erro = 'Informe pelo menos uma meta válida: horas, questões ou percentual entre 1% e 100%.';
      return;
    }

    const payload = {
      categoriaId: categoriaId ?? undefined,
      inicioSemana: this.metaSemanalEmEdicao?.inicioSemana ?? this.inicioSemanal,
      ...valoresMeta,
    };
    const requisicao = this.metaSemanalEmEdicao
      ? this.metaSemanalService.atualizar(this.metaSemanalEmEdicao.id, payload)
      : this.metaSemanalService.criar(payload);

    this.salvandoSemanal = true;
    this.erro = '';
    requisicao.subscribe({
      next: () => {
        this.salvandoSemanal = false;
        this.cancelarEdicaoSemanal();
        this.carregarMetaSemanal();
      },
      error: () => {
        this.salvandoSemanal = false;
        this.erro = 'Não foi possível salvar a meta. Essa semana pode já possuir uma meta.';
      },
    });
  }

  excluirSemanal(meta: MetaSemanalResumo): void {
    if (!confirm(`Remover a meta da semana de ${this.tituloPeriodoSemanal}?`)) return;
    this.metaSemanalService.excluir(meta.id).subscribe({
      next: () => this.carregarMetaSemanal(),
      error: () => this.erro = 'Não foi possível remover a meta semanal.',
    });
  }

  porcentagemSemanal(meta: MetaSemanalResumo): number {
    if (!meta.metaMinutos) return 0;
    return Math.min(100, (meta.tempoRealizadoMinutos / meta.metaMinutos) * 100);
  }

  restanteSemanal(meta: MetaSemanalResumo): number {
    return Math.max(0, (meta.metaMinutos ?? 0) - meta.tempoRealizadoMinutos);
  }

  navegarDiarias(direcao: number): void {
    const referencia = new Date(this.referenciaDiaria);
    referencia.setDate(referencia.getDate() + (direcao * 7));
    this.referenciaDiaria = referencia;
    this.atualizarPeriodoDiario();
  }

  abrirCriacaoDiaria(): void {
    this.metaDiariaEmEdicao = null;
    const hoje = formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
    const datasDisponiveis = this.diasSelecaoMetaDiaria
      .filter(dia => !dia.possuiMeta)
      .map(dia => dia.data);
    const dataInicial = datasDisponiveis.includes(hoje) ? hoje : datasDisponiveis[0] ?? '';
    this.datasDiariasSelecionadas = dataInicial ? [dataInicial] : [];
    this.formularioDiario = {
      data: dataInicial,
      horas: null,
      questoes: null,
      percentualAcertos: null,
    };
    this.erro = '';
    this.erroDiariaModal = '';
    this.categoriaCriacaoId = this.perfil.categoriaId;
    this.modalDiariaAberto = true;
  }

  alternarDataDiaria(data: string): void {
    if (this.metasDiarias.some(meta => meta.data === data)) return;
    this.erroDiariaModal = '';
    this.datasDiariasSelecionadas = this.datasDiariasSelecionadas.includes(data)
      ? this.datasDiariasSelecionadas.filter(dataSelecionada => dataSelecionada !== data)
      : [...this.datasDiariasSelecionadas, data].sort();
    this.formularioDiario.data = this.datasDiariasSelecionadas[0] ?? '';
  }

  editarDiaria(meta: MetaDiariaResumo): void {
    this.metaDiariaEmEdicao = {
      id: meta.id,
      categoriaId: meta.categoriaId,
      categoriaNome: meta.categoriaNome,
      data: meta.data,
      metaMinutos: meta.metaMinutos,
      metaQuestoes: meta.metaQuestoes,
      metaPercentualAcertos: meta.metaPercentualAcertos,
    };
    this.formularioDiario = {
      data: meta.data,
      horas: meta.metaMinutos == null ? null : meta.metaMinutos / 60,
      questoes: meta.metaQuestoes,
      percentualAcertos: meta.metaPercentualAcertos,
    };
    this.datasDiariasSelecionadas = [meta.data];
    this.erro = '';
    this.erroDiariaModal = '';
    this.modalDiariaAberto = true;
  }

  cancelarEdicaoDiaria(): void {
    this.metaDiariaEmEdicao = null;
    this.modalDiariaAberto = false;
    this.datasDiariasSelecionadas = [];
    this.erroDiariaModal = '';
    this.formularioDiario = { data: '', horas: null, questoes: null, percentualAcertos: null };
    this.categoriaCriacaoId = null;
  }

  salvarDiaria(): void {
    const categoriaId = this.categoriaDaMeta(this.metaDiariaEmEdicao?.categoriaId);
    if (!this.metaDiariaEmEdicao && categoriaId == null) {
      this.erroDiariaModal = 'Escolha em qual categoria a meta será salva.';
      return;
    }
    const horas = this.formularioDiario.horas == null ? null : Number(this.formularioDiario.horas);
    const metaMinutos = horas == null ? null : Math.round(horas * 60);
    const metaQuestoes = this.formularioDiario.questoes == null ? null : Number(this.formularioDiario.questoes);
    const metaPercentualAcertos = this.formularioDiario.percentualAcertos == null
      ? null
      : Number(this.formularioDiario.percentualAcertos);
    const valoresInvalidos = (metaMinutos !== null && (!Number.isFinite(metaMinutos) || metaMinutos <= 0))
      || (metaQuestoes !== null && (!Number.isInteger(metaQuestoes) || metaQuestoes <= 0))
      || (metaPercentualAcertos !== null && (!Number.isInteger(metaPercentualAcertos) || metaPercentualAcertos < 1 || metaPercentualAcertos > 100));
    const datas = this.metaDiariaEmEdicao
      ? [this.formularioDiario.data]
      : this.datasDiariasSelecionadas;
    if (!datas.length || datas.some(data => !data) || valoresInvalidos || (metaMinutos === null && metaQuestoes === null && metaPercentualAcertos === null)) {
      this.erroDiariaModal = 'Selecione pelo menos um dia e informe uma meta válida: horas, questões ou percentual entre 1% e 100%.';
      return;
    }

    this.salvandoDiaria = true;
    this.erro = '';
    this.erroDiariaModal = '';

    if (this.metaDiariaEmEdicao) {
      const payload = {
        categoriaId: categoriaId ?? undefined,
        data: datas[0],
        metaMinutos,
        metaQuestoes,
        metaPercentualAcertos,
      };
      this.metaDiariaService.atualizar(this.metaDiariaEmEdicao.id, payload).subscribe({
        next: () => {
          this.salvandoDiaria = false;
          this.cancelarEdicaoDiaria();
          this.carregarMetasDiarias();
        },
        error: () => {
          this.salvandoDiaria = false;
          this.erroDiariaModal = 'Não foi possível salvar a meta. Essa data pode já possuir uma meta.';
        },
      });
      return;
    }

    const requisicoes = datas.map(data => this.metaDiariaService.criar({
      categoriaId: categoriaId ?? undefined,
      data,
      metaMinutos,
      metaQuestoes,
      metaPercentualAcertos,
    }).pipe(
      map(() => ({ data, sucesso: true })),
      catchError(() => of({ data, sucesso: false })),
    ));

    forkJoin(requisicoes).subscribe({
      next: resultados => {
        const datasComErro = resultados
          .filter(resultado => !resultado.sucesso)
          .map(resultado => resultado.data);
        this.salvandoDiaria = false;
        if (!datasComErro.length) {
          this.cancelarEdicaoDiaria();
          this.carregarMetasDiarias();
          return;
        }
        const quantidadeSalva = resultados.length - datasComErro.length;
        this.datasDiariasSelecionadas = datasComErro;
        this.formularioDiario.data = datasComErro[0] ?? '';
        this.erroDiariaModal = quantidadeSalva
          ? `${quantidadeSalva} meta(s) foram salvas, mas ${datasComErro.length} não puderam ser criadas. Revise os dias ainda selecionados.`
          : 'Não foi possível criar as metas. Os dias selecionados podem já possuir uma meta.';
        this.carregarMetasDiarias();
      },
      error: () => {
        this.salvandoDiaria = false;
        this.erroDiariaModal = 'Não foi possível criar as metas diárias.';
      },
    });
  }

  excluirDiaria(meta: MetaDiariaResumo): void {
    if (!confirm(`Remover a meta de ${this.formatarData(meta.data)}?`)) return;
    this.metaDiariaService.excluir(meta.id).subscribe({
      next: () => this.carregarMetasDiarias(),
      error: () => this.erro = 'Não foi possível remover a meta diária.',
    });
  }

  porcentagemDiaria(meta: MetaDiariaResumo): number {
    if (!meta.metaMinutos) return 0;
    return Math.min(100, (meta.tempoRealizadoMinutos / meta.metaMinutos) * 100);
  }

  restanteDiaria(meta: MetaDiariaResumo): number {
    return Math.max(0, (meta.metaMinutos ?? 0) - meta.tempoRealizadoMinutos);
  }

  porcentagemQuestoesDiaria(meta: MetaDiariaResumo): number {
    if (!meta.metaQuestoes) return 0;
    return Math.min(100, (meta.questoesRealizadas / meta.metaQuestoes) * 100);
  }

  porcentagemAcertosDiaria(meta: MetaDiariaResumo): number {
    if (!meta.metaPercentualAcertos || meta.percentualAcertosRealizado == null) return 0;
    return Math.min(100, (meta.percentualAcertosRealizado / meta.metaPercentualAcertos) * 100);
  }

  formatarData(data: string): string {
    return this.dataLocal(data).toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  formatarMes(data: string): string {
    return this.dataLocal(data).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
  }

  navegar(direcao: number): void {
    const novaReferencia = new Date(this.referencia);
    if (this.periodo === 'SEMANAL') novaReferencia.setDate(novaReferencia.getDate() + (direcao * 7));
    else novaReferencia.setMonth(novaReferencia.getMonth() + direcao);
    this.referencia = novaReferencia;
    this.atualizarPeriodo();
  }

  salvar(): void {
    const categoriaId = this.categoriaDaMeta(this.metaEmEdicao?.categoria?.id);
    if (!this.metaEmEdicao && categoriaId == null) {
      this.erro = 'Escolha em qual categoria a meta será salva.';
      return;
    }
    if (!this.formulario.materiaId) {
      this.erro = 'Selecione uma matéria.';
      return;
    }
    const totalMinutos = (Number(this.formulario.horas) * 60) + Number(this.formulario.minutos);
    if (!Number.isInteger(totalMinutos) || totalMinutos <= 0) {
      this.erro = 'Informe uma meta semanal maior que zero.';
      return;
    }

    this.salvando = true;
    this.erro = '';
    const payload = {
      categoriaId: categoriaId ?? undefined,
      materiaId: this.formulario.materiaId,
      metaSemanalMinutos: totalMinutos,
    };
    const requisicao = this.metaEmEdicao
      ? this.metaService.atualizar(this.metaEmEdicao.id, payload)
      : this.metaService.criar(payload);

    requisicao.subscribe({
      next: () => {
        this.salvando = false;
        this.cancelarEdicao();
        this.carregarResumo();
      },
      error: () => {
        this.salvando = false;
        this.erro = 'Não foi possível salvar a meta. Verifique se a matéria já possui uma meta.';
      },
    });
  }

  editar(meta: MetaMateriaResumo): void {
    this.metaEmEdicao = {
      id: meta.id,
      categoria: { id: meta.categoriaId, nome: meta.categoriaNome },
      materia: { id: meta.materiaId, nome: meta.materiaNome },
      metaSemanalMinutos: meta.metaSemanalMinutos,
    };
    this.formulario = {
      materiaId: meta.materiaId,
      horas: Math.floor(meta.metaSemanalMinutos / 60),
      minutos: meta.metaSemanalMinutos % 60,
    };
    this.erro = '';
    this.modalAberto = true;
  }

  cancelarEdicao(): void {
    this.metaEmEdicao = null;
    this.formulario = { materiaId: null, horas: 1, minutos: 0 };
    this.modalAberto = false;
    this.categoriaCriacaoId = null;
  }

  abrirCriacao(): void {
    this.metaEmEdicao = null;
    this.formulario = { materiaId: null, horas: 1, minutos: 0 };
    this.erro = '';
    this.categoriaCriacaoId = this.perfil.categoriaId;
    this.modalAberto = true;
  }

  excluir(meta: MetaMateriaResumo): void {
    if (!confirm(`Remover a meta de ${meta.materiaNome}?`)) return;
    this.metaService.excluir(meta.id).subscribe({
      next: () => this.carregarResumo(),
      error: () => this.erro = 'Não foi possível remover a meta.',
    });
  }

  porcentagem(meta: MetaMateriaResumo): number {
    if (!meta.metaPeriodoMinutos) return 0;
    return Math.min(100, (meta.tempoRealizadoMinutos / meta.metaPeriodoMinutos) * 100);
  }

  restante(meta: MetaMateriaResumo): number {
    return Math.max(0, meta.metaPeriodoMinutos - meta.tempoRealizadoMinutos);
  }

  formatarDuracao(minutos: number): string {
    const horas = Math.floor(minutos / 60);
    const minutosRestantes = minutos % 60;
    if (!horas) return `${minutosRestantes}min`;
    if (!minutosRestantes) return `${horas}h`;
    return `${horas}h ${minutosRestantes}min`;
  }

  private atualizarPeriodo(): void {
    const referencia = new Date(this.referencia);
    let inicio: Date;
    let fim: Date;
    if (this.periodo === 'SEMANAL') {
      inicio = this.inicioDaSemana(referencia);
      fim = new Date(inicio);
      fim.setDate(inicio.getDate() + 6);
    } else {
      inicio = new Date(referencia.getFullYear(), referencia.getMonth(), 1);
      fim = new Date(referencia.getFullYear(), referencia.getMonth() + 1, 0);
    }
    this.inicio = formatDate(inicio, 'yyyy-MM-dd', 'en-US');
    this.fim = formatDate(fim, 'yyyy-MM-dd', 'en-US');
    this.carregarResumo();
  }

  private atualizarPeriodoDiario(): void {
    const referencia = new Date(this.referenciaDiaria);
    const inicio = this.inicioDaSemana(referencia);
    const fim = new Date(inicio);
    fim.setDate(inicio.getDate() + 6);
    this.inicioDiarias = formatDate(inicio, 'yyyy-MM-dd', 'en-US');
    this.fimDiarias = formatDate(fim, 'yyyy-MM-dd', 'en-US');
    this.carregarMetasDiarias();
    this.carregarMetaSemanalDasDiarias();
  }

  private atualizarPeriodoSemanal(): void {
    const referencia = new Date(this.referenciaSemanal);
    const inicio = this.inicioDaSemana(referencia);
    const fim = new Date(inicio);
    fim.setDate(inicio.getDate() + 6);
    this.inicioSemanal = formatDate(inicio, 'yyyy-MM-dd', 'en-US');
    this.fimSemanal = formatDate(fim, 'yyyy-MM-dd', 'en-US');
    this.carregarMetaSemanal();
  }

  navegarMensal(direcao: number): void {
    const referencia = new Date(this.referenciaMensal);
    referencia.setMonth(referencia.getMonth() + direcao);
    this.referenciaMensal = referencia;
    this.atualizarPeriodoMensal();
  }

  abrirCriacaoMensal(): void {
    this.metaMensalEmEdicao = null;
    this.horasMetaMensal = null;
    this.questoesMetaMensal = null;
    this.percentualAcertosMetaMensal = null;
    this.erro = '';
    this.categoriaCriacaoId = this.perfil.categoriaId;
    this.modalMensalAberto = true;
  }

  editarMensal(meta: MetaMensalResumo): void {
    this.metaMensalEmEdicao = {
      id: meta.id,
      categoriaId: meta.categoriaId,
      categoriaNome: meta.categoriaNome,
      mesReferencia: meta.mesReferencia,
      metaMinutos: meta.metaMinutos,
      metaQuestoes: meta.metaQuestoes,
      metaPercentualAcertos: meta.metaPercentualAcertos,
    };
    this.horasMetaMensal = meta.metaMinutos == null ? null : meta.metaMinutos / 60;
    this.questoesMetaMensal = meta.metaQuestoes;
    this.percentualAcertosMetaMensal = meta.metaPercentualAcertos;
    this.erro = '';
    this.modalMensalAberto = true;
  }

  cancelarEdicaoMensal(): void {
    this.metaMensalEmEdicao = null;
    this.modalMensalAberto = false;
    this.horasMetaMensal = null;
    this.questoesMetaMensal = null;
    this.percentualAcertosMetaMensal = null;
    this.categoriaCriacaoId = null;
  }

  salvarMensal(): void {
    const categoriaId = this.categoriaDaMeta(this.metaMensalEmEdicao?.categoriaId);
    if (!this.metaMensalEmEdicao && categoriaId == null) {
      this.erro = 'Escolha em qual categoria a meta será salva.';
      return;
    }
    const valoresMeta = this.validarValoresMetaPeriodo(
      this.horasMetaMensal,
      this.questoesMetaMensal,
      this.percentualAcertosMetaMensal,
    );
    if (!valoresMeta) {
      this.erro = 'Informe pelo menos uma meta válida: horas, questões ou percentual entre 1% e 100%.';
      return;
    }

    const payload = {
      categoriaId: categoriaId ?? undefined,
      mesReferencia: this.metaMensalEmEdicao?.mesReferencia ?? this.mesReferencia,
      ...valoresMeta,
    };
    const requisicao = this.metaMensalEmEdicao
      ? this.metaMensalService.atualizar(this.metaMensalEmEdicao.id, payload)
      : this.metaMensalService.criar(payload);

    this.salvandoMensal = true;
    this.erro = '';
    requisicao.subscribe({
      next: () => {
        this.salvandoMensal = false;
        this.cancelarEdicaoMensal();
        this.carregarMetasMensais();
      },
      error: () => {
        this.salvandoMensal = false;
        this.erro = 'Não foi possível salvar a meta mensal.';
      },
    });
  }

  excluirMensal(meta: MetaMensalResumo): void {
    if (!confirm(`Remover a meta mensal de ${meta.categoriaNome}?`)) return;
    this.metaMensalService.excluir(meta.id).subscribe({
      next: () => this.carregarMetasMensais(),
      error: () => this.erro = 'Não foi possível remover a meta mensal.',
    });
  }

  porcentagemMensal(meta: MetaMensalResumo): number {
    if (!meta.metaMinutos) return 0;
    return Math.min(100, (meta.tempoRealizadoMinutos / meta.metaMinutos) * 100);
  }

  restanteMensal(meta: MetaMensalResumo): number {
    return Math.max(0, (meta.metaMinutos ?? 0) - meta.tempoRealizadoMinutos);
  }

  private validarValoresMetaPeriodo(
    horas: number | null,
    questoes: number | null,
    percentualAcertos: number | null,
  ): { metaMinutos: number | null; metaQuestoes: number | null; metaPercentualAcertos: number | null } | null {
    const metaMinutos = horas == null ? null : Math.round(Number(horas) * 60);
    const metaQuestoes = questoes == null ? null : Number(questoes);
    const metaPercentualAcertos = percentualAcertos == null ? null : Number(percentualAcertos);
    const valoresInvalidos = (metaMinutos !== null && (!Number.isFinite(metaMinutos) || metaMinutos <= 0))
      || (metaQuestoes !== null && (!Number.isInteger(metaQuestoes) || metaQuestoes <= 0))
      || (metaPercentualAcertos !== null && (!Number.isInteger(metaPercentualAcertos) || metaPercentualAcertos < 1 || metaPercentualAcertos > 100));
    if (valoresInvalidos || (metaMinutos === null && metaQuestoes === null && metaPercentualAcertos === null)) {
      return null;
    }
    return { metaMinutos, metaQuestoes, metaPercentualAcertos };
  }

  private atualizarPeriodoMensal(): void {
    const inicio = new Date(
      this.referenciaMensal.getFullYear(),
      this.referenciaMensal.getMonth(),
      1,
    );
    this.mesReferencia = formatDate(inicio, 'yyyy-MM-dd', 'en-US');
    this.carregarMetasMensais();
  }

  private inicioDaSemana(referencia: Date): Date {
    const inicio = new Date(referencia);
    const diasDesdeSegunda = (referencia.getDay() + 6) % 7;
    inicio.setDate(referencia.getDate() - diasDesdeSegunda);
    return inicio;
  }

  private carregarMetaSemanal(): void {
    this.carregandoSemanal = true;
    this.erro = '';
    this.metaSemanalService.resumir(this.inicioSemanal).pipe(timeout(15000)).subscribe({
      next: metas => {
        this.metasSemanais = metas;
        this.metaSemanal = this.perfilGeral ? null : metas[0] ?? null;
        this.carregandoSemanal = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.erro = 'Não foi possível carregar a meta semanal. Verifique se a migration foi executada.';
        this.carregandoSemanal = false;
        this.cdr.detectChanges();
      },
    });
  }

  private carregarMetaSemanalDasDiarias(): void {
    if (!this.inicioDiarias || this.perfilGeral) {
      this.metaSemanalDasDiarias = null;
      return;
    }
    this.metaSemanalService.resumir(this.inicioDiarias).pipe(timeout(15000)).subscribe({
      next: metas => {
        this.metaSemanalDasDiarias = metas[0] ?? null;
        this.cdr.detectChanges();
      },
      error: () => {
        this.metaSemanalDasDiarias = null;
        this.cdr.detectChanges();
      },
    });
  }

  private carregarMetasMensais(): void {
    this.carregandoMensal = true;
    this.erro = '';
    this.metaMensalService.resumir(this.mesReferencia).pipe(timeout(15000)).subscribe({
      next: metas => {
        this.metasMensais = metas;
        this.carregandoMensal = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.erro = 'Não foi possível carregar as metas mensais.';
        this.carregandoMensal = false;
        this.cdr.detectChanges();
      },
    });
  }

  private carregarMetasDiarias(): void {
    this.carregandoDiarias = true;
    this.erro = '';
    this.metaDiariaService.resumir(this.inicioDiarias, this.fimDiarias).pipe(timeout(15000)).subscribe({
      next: metas => {
        this.metasDiarias = metas;
        this.carregandoDiarias = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.erro = 'Não foi possível carregar as metas diárias. Verifique se a migration foi executada.';
        this.carregandoDiarias = false;
        this.cdr.detectChanges();
      },
    });
  }

  private carregarResumo(): void {
    this.carregando = true;
    this.erro = '';
    this.metaService.resumir(this.inicio, this.fim, this.periodo).pipe(timeout(15000)).subscribe({
      next: resumo => {
        this.resumo = resumo;
        this.carregando = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.erro = 'Não foi possível carregar as metas para este período. Verifique se a migration foi executada e se a API está disponível.';
        this.carregando = false;
        this.cdr.detectChanges();
      },
    });
  }

  private dataLocal(data: string): Date {
    const [ano, mes, dia] = data.split('-').map(Number);
    return new Date(ano, mes - 1, dia);
  }

  private categoriaDaMeta(categoriaEdicao?: number): number | null {
    return categoriaEdicao ?? this.categoriaCriacaoId ?? this.perfil.categoriaId;
  }

  private agruparMetas<T extends {
    categoriaId: number;
    categoriaNome: string;
    categoriaCor: string;
  }>(
    metas: T[],
  ): MetasPorCategoria<T>[] {
    const grupos = new Map<number, MetasPorCategoria<T>>();
    for (const meta of metas) {
      const grupo = grupos.get(meta.categoriaId) ?? {
        categoriaId: meta.categoriaId,
        categoriaNome: meta.categoriaNome,
        categoriaCor: meta.categoriaCor,
        itens: [],
      };
      grupo.itens.push(meta);
      grupos.set(meta.categoriaId, grupo);
    }
    return [...grupos.values()].sort((a, b) =>
      a.categoriaNome.localeCompare(b.categoriaNome, 'pt-BR'));
  }
}
