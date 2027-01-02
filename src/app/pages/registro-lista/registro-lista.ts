import { Component, OnDestroy, OnInit, inject, ChangeDetectorRef, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  RegistroService,
  Registro,
  Assunto,
  TipoRegistro,
  CorrecaoDiscursiva,
} from '../../services/registro.service';
import { MateriaService, Materia } from '../../services/materia.service';
import {
  PlanejamentoDestinoRegistro,
  PlanejamentoAssuntoOpcao,
  PlanejamentoMateria,
  PlanejamentoService,
  Planejamento,
  PlanejamentoProjetoEtapa,
  PlanejamentoProjetoTarefa,
  PlanejamentoMaterialEtapa,
  PlanejamentoMaterialVinculo,
  QuestaoDiscursiva,
  QuestaoDiscursivaDTO,
  TipoDiscursiva,
} from '../../services/planejamento.service';
import {
  Material,
  MaterialItem,
  MaterialRequest,
  MaterialService,
  TipoMaterial,
} from '../../services/material.service';
import { RegistroDetalhesModalComponent } from '../../shared/registro-detalhes-modal/registro-detalhes-modal';
import { classeDesempenho } from '../../shared/desempenho';
import { PerfilService } from '../../services/perfil.service';
import { Projeto, ProjetoEtapa, ProjetoService, ProjetoTarefa } from '../../services/projeto.service';
import { FormActionsComponent } from '../../shared/ui/form-actions/form-actions';
import { MaterialFieldsComponent } from '../../shared/forms/material-fields/material-fields';
import { PlanejamentoMateriaisModalComponent } from '../../shared/planejamento-materiais-modal/planejamento-materiais-modal';
import { TarefasDiariasComponent } from '../inicio/tarefas-diarias/tarefas-diarias';
import { CicloVisualizacaoComponent } from '../ciclo-visualizacao/ciclo-visualizacao';
import { OrganizadorCiclosComponent } from '../ciclos/organizador-ciclos/organizador-ciclos';
import {
  formatarAproveitamento,
  percentualAproveitamento,
} from '../../shared/registro-formatters';

// Módulos do NG-ZORRO necessários para o formulário denso de registros
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzDatePickerModule } from 'ng-zorro-antd/date-picker';
import { NzTimePickerModule } from 'ng-zorro-antd/time-picker';
import { NzInputNumberModule } from 'ng-zorro-antd/input-number';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule, NzIconService } from 'ng-zorro-antd/icon';
import {
  BellOutline,
  PlusOutline,
  DeleteOutline,
  EyeInvisibleOutline,
  EyeOutline,
  LinkOutline,
  PauseCircleOutline,
  PlayCircleOutline,
  ReloadOutline,
  StopOutline,
  SyncOutline,
  UnorderedListOutline,
} from '@ant-design/icons-angular/icons';
import { NzCardModule } from 'ng-zorro-antd/card'; // <-- INSTALE ESTE IMPORT
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalModule, NzModalService } from 'ng-zorro-antd/modal';
import { finalize, forkJoin, map, of, switchMap } from 'rxjs';

interface QuestaoTemporaria {
  correta: boolean;
}

interface ListaCorrecaoRapida {
  id: number;
  nome: string;
  questoes: QuestaoTemporaria[];
}

type EscopoBibliotecaContextual = 'PLANEJAMENTO' | 'PROJETO';
type ReferenciaPlanejamento = 'ASSUNTO' | 'MATERIAL';

interface EstadoCronometro {
  acumuladoMs: number;
  inicioMs: number | null;
  rodando: boolean;
  horarioInicioMs: number | null;
  visivel?: boolean;
  alarmeMetaSegundos?: number | null;
}

interface RascunhoNovoRegistro {
  valores: Record<string, unknown>;
  material?: Record<string, unknown>;
  discursiva?: Record<string, unknown>;
  questoes: QuestaoTemporaria[];
  listasCorrecoesRapidas?: ListaCorrecaoRapida[];
  nomeNovaListaCorrecao?: string;
  correcoesDiscursiva: CorrecaoDiscursiva[];
  questoesAbaAberta: boolean;
  modalMaterialAberto: boolean;
  modalNovaDiscursivaAberto: boolean;
  escopoNovoMaterial: 'PLANEJAMENTO' | 'MATERIA' | 'ASSUNTO';
  modoTarefaProjetoLegado: boolean;
}

@Component({
  selector: 'app-registro-lista',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    NzFormModule,
    NzInputModule,
    NzSelectModule,
    NzDatePickerModule,
    NzTimePickerModule,
    NzInputNumberModule,
    NzButtonModule,
    NzIconModule,
    NzCardModule,
    NzModalModule,
    RegistroDetalhesModalComponent,
    FormActionsComponent,
    MaterialFieldsComponent,
    PlanejamentoMateriaisModalComponent,
    TarefasDiariasComponent,
    CicloVisualizacaoComponent,
    OrganizadorCiclosComponent,
  ],
  templateUrl: 'registro-lista.html',
  styleUrl: 'registro-lista.css',
})
export class RegistroListaComponent implements OnInit, OnDestroy {
  private registroService = inject(RegistroService);
  private materiaService = inject(MateriaService);
  private planejamentoService = inject(PlanejamentoService);
  private materialService = inject(MaterialService);
  private projetoService = inject(ProjetoService);
  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);
  private iconService = inject(NzIconService);
  private message = inject(NzMessageService);
  private modal = inject(NzModalService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private platformId = inject(PLATFORM_ID);
  protected readonly perfil = inject(PerfilService);
  readonly classeDesempenho = classeDesempenho;
  readonly calcularAproveitamento = formatarAproveitamento;
  readonly percentualAproveitamento = percentualAproveitamento;

  listaMaterias: Materia[] = [];
  listaPlanejamentos: Planejamento[] = [];
  listaMateriasPlanejadas: PlanejamentoMateria[] = [];
  listaAssuntosPlanejamento: PlanejamentoAssuntoOpcao[] = [];
  listaMateriais: Material[] = [];
  listaVinculosMateriaisPlanejamento: PlanejamentoMaterialVinculo[] = [];
  listaTiposMaterial: TipoMaterial[] = [];
  listaProjetos: Projeto[] = [];
  ciclosModalAberto = false;
  tarefasModalAberto = false;
  sessaoEstudoSegundos = 0;
  sessaoEstudoRodando = false;
  sessaoEstudoIniciada = false;
  sessaoEstudoFinalizada = false;
  sessaoEstudoVisivel = true;
  sessaoAlarmeMetaSegundos: number | null = null;
  alarmeSessaoEmConfiguracao = false;
  alarmePorMeta = false;
  registrosAgrupadosNaSessao: Array<{ nome: string; tempoEstudado: string }> = [];
  private bibliotecaMateriais: Material[] = [];

  // Listas fictícias iniciais (ajuste conforme criar os services delas depois)
  listaAssuntos: Assunto[] = [];
  listaTiposRegistro: TipoRegistro[] = [];
  listaDiscursivasPlanejamento: QuestaoDiscursiva[] = [];
  carregandoDiscursivasPlanejamento = false;
  carregandoMateriasPlanejadas = false;
  modoDiscursiva = false;
  modoTarefaProjeto = false;
  modoTarefaProjetoLegado = false;
  etapasPlanejamentoProjeto: PlanejamentoProjetoEtapa[] = [];
  carregandoEtapasPlanejamentoProjeto = false;
  readonly novaTarefaProjetoId = -1;
  private readonly projetoInicialId = Number(this.route.snapshot.queryParamMap.get('projetoId')) || null;
  readonly discursivaAvulsaId = -1;
  modalNovaDiscursivaAberto = false;
  salvandoNovaDiscursiva = false;

  salvando = false;
  criandoMateria = false;
  criandoAssunto = false;
  modalMateriaPlanejamentoAberto = false;
  modalAssuntoPlanejamentoAberto = false;
  carregandoMateriasGlobais = false;
  carregandoAssuntosGlobais = false;
  materiaGlobalSelecionadaId?: number;
  assuntoGlobalSelecionadoId?: number;
  modalMaterialAberto = false;
  escopoNovoMaterial: 'PLANEJAMENTO' | 'MATERIA' | 'ASSUNTO' = 'ASSUNTO';
  modalBibliotecaContextualAberto = false;
  modalMateriaisPlanejamentoAberto = false;
  carregandoBibliotecaContextual = false;
  escopoBibliotecaContextual: EscopoBibliotecaContextual = 'PLANEJAMENTO';
  vinculosBibliotecaContextual: PlanejamentoMaterialVinculo[] = [];
  salvandoMaterial = false;
  salvandoEtapaMaterial = false;
  novoMaterialItemId: number | null = null;
  estruturaMaterialSelecionado: MaterialItem[] = [];
  questoesAbaAberta = false;
  modoEdicao = false;
  registroEditandoId: number | null = null;
  validateForm!: FormGroup;
  novoMaterialForm!: FormGroup;
  novaDiscursivaForm!: FormGroup;
  listasCorrecoesRapidas: ListaCorrecaoRapida[] = [];
  nomeNovaListaCorrecao = '';
  correcaoEditadaInicializada = false;
  listaCriadaDosTotais = false;
  buscandoAtividadesRecentes = false;
  modalDestinoAberto = false;
  destinosRegistro: PlanejamentoDestinoRegistro[] = [];
  destinoSelecionadoId?: number;
  atividadesRecentesVisiveis = false;
  atividadesRecentes: Registro[] = [];
  correcoesDiscursiva: CorrecaoDiscursiva[] = [];
  rascunhoRecuperado = false;
  tituloAtividadesRecentes = 'Últimas atividades';
  cronometroSegundos = 0;
  cronometroRodando = false;
  cronometroVisivel = true;
  modalAdicionarTempoAberto = false;
  adicionandoTempoSessao = false;
  tempoAdicionarHoras: number | null = 0;
  tempoAdicionarMinutos: number | null = 0;
  tempoAdicionarSegundos: number | null = 0;
  temposRecentes: Registro[] = [];
  carregandoTemposRecentes = false;
  erroTemposRecentes = false;
  tempoRegistroEditadoSegundos = 0;
  tempoRegistroCarregadoNoCronometro = false;
  modalAlarmeAberto = false;
  alarmeHoras: number | null = 0;
  alarmeMinutos: number | null = 25;
  alarmeMetaSegundos: number | null = null;
  private cronometroIntervalo: ReturnType<typeof setInterval> | null = null;
  private sessaoEstudoIntervalo: ReturnType<typeof setInterval> | null = null;
  private sessaoEstudoInicioMs: number | null = null;
  private sessaoEstudoAcumuladoMs = 0;
  private cronometroInicioMs: number | null = null;
  private cronometroAcumuladoMs = 0;
  private audioContext: AudioContext | null = null;
  private alarmeSomIntervalo: ReturnType<typeof setInterval> | null = null;
  private alarmeSomTimeout: ReturnType<typeof setTimeout> | null = null;
  private readonly cronometroStorageKey = 'rfx-estudos:cronometro';
  private readonly rascunhoStorageKey = 'rfx-estudos:rascunho-novo-registro';
  private suspenderPersistenciaRascunho = false;
  private metaQuestoesAtingidaAvisada = false;
  private tituloOriginal = 'RFX Estudos';
  private payloadDestinoPendente?: Partial<Registro>;
  private assuntoDestinoPendente?: number;
  private tipoRegistroDestinoPendente?: number;
  private planejamentoDestinoPendente?: number;
  private discursivaPlanejadaInicial?: QuestaoDiscursiva;

  constructor() {
    this.iconService.addIcon(
      BellOutline,
      PlusOutline,
      DeleteOutline,
      EyeInvisibleOutline,
      EyeOutline,
      LinkOutline,
      PauseCircleOutline,
      PlayCircleOutline,
      ReloadOutline,
      StopOutline,
      SyncOutline,
      UnorderedListOutline,
    );
  }

  get questoes(): QuestaoTemporaria[] {
    return this.listasCorrecoesRapidas.flatMap(lista => lista.questoes);
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.tituloOriginal = document.title;
    }
    this.inicializarFormulario();
    this.restaurarEstadoCronometro();
    this.carregarDadosIniciais();
    this.escutarMudancaDeMateria();
    this.escutarMudancaDeTipoRegistro();
    this.escutarMudancaDePlanejamento();
    this.escutarMudancaDeProjeto();
    this.escutarMudancaDeEtapaDiretaProjeto();
    this.escutarMudancaDeTarefaDiretaProjeto();
    this.escutarMudancaDeEtapaProjeto();
    this.escutarMudancaDeTarefaProjeto();
    this.escutarMudancaDePlanejamentoMateria();
    this.escutarMudancaDeAssuntoPlanejado();
    this.escutarMudancaDeReferenciaPlanejamento();
    this.escutarMudancaDeMaterialPlanejado();
    this.escutarMudancaDeQuestaoDiscursiva();
    this.escutarMetaQuestoes();
    this.prepararEdicaoSeNecessario();
    if (!this.modoEdicao && !this.discursivaPlanejadaInicial && !this.projetoInicialId) {
      this.restaurarRascunhoNovoRegistro();
    }
    this.validateForm.valueChanges.subscribe(() => this.salvarRascunhoNovoRegistro());
    this.novoMaterialForm.valueChanges.subscribe(() => this.salvarRascunhoNovoRegistro());
    this.novaDiscursivaForm.valueChanges.subscribe(() => this.salvarRascunhoNovoRegistro());
  }

  ngOnDestroy(): void {
    this.salvarEstadoCronometro();
    this.pararIntervaloCronometro();
    if (this.sessaoEstudoRodando) this.pausarSessaoEstudo();
    else this.pararIntervaloSessaoEstudo();
    this.pararSomAlarme();
    this.restaurarTituloNavegador();
    if (this.audioContext && this.audioContext.state !== 'closed') {
      void this.audioContext.close();
    }
  }

  get cronometroFormatado(): string {
    return this.formatarSegundos(this.cronometroSegundos);
  }

  get tempoAdicionarValido(): boolean {
    const valores = [this.tempoAdicionarHoras, this.tempoAdicionarMinutos, this.tempoAdicionarSegundos];
    return valores.every(valor => valor !== null && Number.isInteger(valor) && valor >= 0)
      && this.tempoAdicionarHoras! <= 23 && this.tempoAdicionarMinutos! <= 59
      && this.tempoAdicionarSegundos! <= 59
      && valores.reduce<number>((total, valor) => total + (valor ?? 0), 0) > 0
      && (this.adicionandoTempoSessao || this.cronometroSegundos + this.segundosParaAdicionar() <= 86399);
  }

  abrirAdicionarTempo(sessao = false): void {
    if (sessao ? this.sessaoEstudoRodando || this.sessaoEstudoFinalizada : this.cronometroRodando) return;
    this.adicionandoTempoSessao = sessao;
    this.tempoAdicionarHoras = 0;
    this.tempoAdicionarMinutos = 0;
    this.tempoAdicionarSegundos = 0;
    this.temposRecentes = [];
    this.erroTemposRecentes = false;
    this.carregandoTemposRecentes = true;
    this.modalAdicionarTempoAberto = true;
    this.registroService.listarRecentes(10).subscribe({
      next: registros => {
        this.temposRecentes = registros.slice(0, 10);
        this.carregandoTemposRecentes = false;
      },
      error: () => {
        this.erroTemposRecentes = true;
        this.carregandoTemposRecentes = false;
      },
    });
  }

  selecionarTempoRecente(registro: Registro): void {
    const segundos = this.horaEmSegundos(registro.tempoEstudado);
    this.tempoAdicionarHoras = Math.floor(segundos / 3600);
    this.tempoAdicionarMinutos = Math.floor((segundos % 3600) / 60);
    this.tempoAdicionarSegundos = segundos % 60;
  }

  adicionarTempoAoCronometro(): void {
    if (!this.tempoAdicionarValido) return;
    if (this.adicionandoTempoSessao) {
      if (this.sessaoEstudoRodando || this.sessaoEstudoFinalizada) return;
      this.sessaoEstudoAcumuladoMs += this.segundosParaAdicionar() * 1000;
      this.sessaoEstudoSegundos = Math.floor(this.sessaoEstudoAcumuladoMs / 1000);
      this.sessaoEstudoIniciada = true;
    } else {
      if (this.cronometroRodando) return;
      this.definirTempoEstudado(this.cronometroSegundos + this.segundosParaAdicionar());
    }
    this.modalAdicionarTempoAberto = false;
  }

  private segundosParaAdicionar(): number {
    return (this.tempoAdicionarHoras ?? 0) * 3600
      + (this.tempoAdicionarMinutos ?? 0) * 60 + (this.tempoAdicionarSegundos ?? 0);
  }

  get horasTempoEstudado(): number {
    return this.tempoEstudadoAtual()?.getHours() ?? 0;
  }

  get minutosTempoEstudado(): number {
    return this.tempoEstudadoAtual()?.getMinutes() ?? 0;
  }

  get tempoEstudadoResumo(): string {
    const tempo = this.tempoEstudadoAtual();
    if (!tempo) return '';
    const horas = tempo.getHours();
    const minutos = tempo.getMinutes();
    if (!horas && !minutos) return '0 min';
    return [horas ? `${horas} h` : '', minutos ? `${minutos} min` : '']
      .filter(Boolean)
      .join(' ');
  }

  get metaQuestoes(): number {
    const valor = Number(this.validateForm?.get('metaQuestoes')?.value);
    return Number.isFinite(valor) && valor > 0 ? Math.trunc(valor) : 0;
  }

  get questoesFeitasAtual(): number {
    const valor = Number(this.validateForm?.get('questoesFeitas')?.value);
    return Number.isFinite(valor) && valor > 0 ? Math.trunc(valor) : 0;
  }

  get metaPercentualAcertos(): number {
    const valor = Number(this.validateForm?.get('metaPercentualAcertos')?.value);
    return Number.isInteger(valor) && valor >= 1 && valor <= 100 ? valor : 0;
  }

  get percentualAcertosAtual(): number {
    if (!this.questoesFeitasAtual) return 0;
    const acertos = Math.max(0, Math.min(this.questoesFeitasAtual,
      Math.trunc(Number(this.validateForm?.get('questoesAcertadas')?.value) || 0)));
    return this.percentualAproveitamento(this.questoesFeitasAtual, acertos);
  }

  get metaPercentualAcertosAtingida(): boolean {
    return this.metaPercentualAcertos > 0 && this.questoesFeitasAtual > 0
      && this.percentualAcertosAtual >= this.metaPercentualAcertos;
  }

  get questoesFaltantesParaMeta(): number {
    return Math.max(0, this.metaQuestoes - this.questoesFeitasAtual);
  }

  get percentualMetaQuestoes(): number {
    if (!this.metaQuestoes) return 0;
    return Math.min(100, (this.questoesFeitasAtual / this.metaQuestoes) * 100);
  }

  get metaQuestoesAtingida(): boolean {
    return this.metaQuestoes > 0 && this.questoesFeitasAtual >= this.metaQuestoes;
  }

  atualizarDuracaoManual(campo: 'horas' | 'minutos', valor: number | string | null): void {
    if (this.cronometroRodando) return;
    const atual = this.tempoEstudadoAtual();
    const horas = campo === 'horas'
      ? this.limitarNumero(valor, 0, 23)
      : atual?.getHours() ?? 0;
    const minutos = campo === 'minutos'
      ? this.limitarNumero(valor, 0, 59)
      : atual?.getMinutes() ?? 0;
    const segundos = atual?.getSeconds() ?? 0;
    this.definirTempoEstudado(horas * 3600 + minutos * 60 + segundos);
  }

  adicionarTempoEstudado(minutos: number): void {
    if (this.cronometroRodando || minutos <= 0) return;
    const atual = this.tempoEstudadoAtual();
    const segundosAtuais = atual
      ? atual.getHours() * 3600 + atual.getMinutes() * 60 + atual.getSeconds()
      : 0;
    const limiteSegundos = 23 * 3600 + 59 * 60 + 59;
    this.definirTempoEstudado(Math.min(segundosAtuais + minutos * 60, limiteSegundos));
  }

  abrirCiclos(): void {
    this.ciclosModalAberto = true;
  }

  abrirTarefas(): void {
    this.tarefasModalAberto = true;
  }

  fecharCiclos(): void {
    this.ciclosModalAberto = false;
  }

  get tempoRegistroEditadoFormatado(): string {
    return this.formatarSegundos(this.tempoRegistroEditadoSegundos);
  }

  get sessaoEstudoFormatada(): string {
    return this.formatarSegundos(this.sessaoEstudoSegundos);
  }

  formatarTempoRegistroDaSessao(tempo: string): string {
    return this.formatarSegundos(this.horaEmSegundos(tempo));
  }

  iniciarSessaoEstudo(): void {
    if (this.sessaoEstudoRodando) return;
    if (!this.sessaoEstudoIniciada || this.sessaoEstudoFinalizada) {
      this.sessaoEstudoSegundos = 0;
      this.sessaoEstudoAcumuladoMs = 0;
      this.registrosAgrupadosNaSessao = [];
    }
    this.sessaoEstudoInicioMs = Date.now();
    this.sessaoEstudoIniciada = true;
    this.sessaoEstudoFinalizada = false;
    this.sessaoEstudoRodando = true;
    this.iniciarIntervaloSessaoEstudo();
  }

  pausarSessaoEstudo(): void {
    if (!this.sessaoEstudoRodando || this.sessaoEstudoInicioMs === null) return;
    this.sessaoEstudoAcumuladoMs += Date.now() - this.sessaoEstudoInicioMs;
    this.sessaoEstudoInicioMs = null;
    this.sessaoEstudoSegundos = Math.floor(this.sessaoEstudoAcumuladoMs / 1000);
    this.sessaoEstudoRodando = false;
    this.pararIntervaloSessaoEstudo();
  }

  zerarSessaoEstudo(): void {
    this.modal.confirm({
      nzTitle: 'Zerar sessão de estudo?',
      nzContent: 'O tempo e os registros agrupados nesta sessão serão apagados.',
      nzOkText: 'Zerar sessão',
      nzOkDanger: true,
      nzCancelText: 'Cancelar',
      nzOnOk: () => {
        this.pararIntervaloSessaoEstudo();
        this.sessaoEstudoSegundos = 0;
        this.sessaoEstudoAcumuladoMs = 0;
        this.sessaoEstudoInicioMs = null;
        this.sessaoEstudoRodando = false;
        this.sessaoEstudoIniciada = false;
        this.sessaoEstudoFinalizada = false;
        this.sessaoAlarmeMetaSegundos = null;
        this.registrosAgrupadosNaSessao = [];
      },
    });
  }

  alternarVisibilidadeSessaoEstudo(): void {
    this.sessaoEstudoVisivel = !this.sessaoEstudoVisivel;
  }

  encerrarSessaoEstudo(): void {
    if (!this.sessaoEstudoIniciada || this.sessaoEstudoFinalizada) return;
    if (this.sessaoEstudoRodando) this.pausarSessaoEstudo();
    this.sessaoEstudoFinalizada = true;
    this.sessaoAlarmeMetaSegundos = null;
  }

  private iniciarIntervaloSessaoEstudo(): void {
    this.pararIntervaloSessaoEstudo();
    this.sessaoEstudoIntervalo = setInterval(() => {
      if (!this.sessaoEstudoRodando || this.sessaoEstudoInicioMs === null) return;
      const tempoAtual = this.sessaoEstudoAcumuladoMs + Date.now() - this.sessaoEstudoInicioMs;
      this.sessaoEstudoSegundos = Math.floor(tempoAtual / 1000);
      this.verificarAlarmeSessaoEstudo();
      this.cdr.detectChanges();
    }, 1000);
  }

  private pararIntervaloSessaoEstudo(): void {
    if (this.sessaoEstudoIntervalo) clearInterval(this.sessaoEstudoIntervalo);
    this.sessaoEstudoIntervalo = null;
  }

  private incluirRegistroNaSessao(registro: Registro): void {
    if (!this.sessaoEstudoIniciada || this.sessaoEstudoFinalizada) return;
    const nome = registro.materia?.nome
      ?? registro.projeto?.nome
      ?? registro.assunto?.nome
      ?? registro.tipoRegistro?.nome
      ?? 'Registro de estudo';
    this.registrosAgrupadosNaSessao.push({
      nome,
      tempoEstudado: registro.tempoEstudado ?? '00:00:00',
    });
  }

  get materiaObrigatoria(): boolean {
    return this.perfil.geral || this.perfil.categoriaAtiva()?.nome === 'CONCURSO';
  }

  get alarmeDuracaoValida(): boolean {
    const horas = Number(this.alarmeHoras ?? 0);
    const minutos = Number(this.alarmeMinutos ?? 0);
    return Number.isInteger(horas)
      && Number.isInteger(minutos)
      && horas >= 0
      && minutos >= 0
      && minutos <= 59
      && horas * 60 + minutos > 0
      && (!this.alarmePorMeta || (horas * 60 + minutos) * 60 > (this.alarmeSessaoEmConfiguracao
        ? (this.sessaoEstudoFinalizada ? 0 : this.sessaoEstudoSegundos) : this.cronometroSegundos));
  }

  get alarmeRestanteFormatado(): string {
    if (this.alarmeMetaSegundos === null) return '';
    const segundosRestantes = Math.max(0, this.alarmeMetaSegundos - this.cronometroSegundos);
    const horas = Math.floor(segundosRestantes / 3600);
    const minutos = Math.floor((segundosRestantes % 3600) / 60);
    const segundos = segundosRestantes % 60;
    return [horas, minutos, segundos].map(valor => String(valor).padStart(2, '0')).join(':');
  }

  get sessaoAlarmeRestanteFormatado(): string {
    if (this.sessaoAlarmeMetaSegundos === null) return '';
    return this.formatarSegundos(Math.max(0, this.sessaoAlarmeMetaSegundos - (this.sessaoEstudoFinalizada ? 0 : this.sessaoEstudoSegundos)));
  }

  get alarmeMetaEmConfiguracao(): number | null {
    return this.alarmeSessaoEmConfiguracao ? this.sessaoAlarmeMetaSegundos : this.alarmeMetaSegundos;
  }

  get alarmeRestanteEmConfiguracao(): string {
    return this.alarmeSessaoEmConfiguracao ? this.sessaoAlarmeRestanteFormatado : this.alarmeRestanteFormatado;
  }

  alternarVisibilidadeCronometro(): void {
    this.cronometroVisivel = !this.cronometroVisivel;
    if (this.cronometroVisivel) {
      this.atualizarTituloNavegador();
    } else {
      this.restaurarTituloNavegador();
    }
    this.salvarEstadoCronometro();
  }

  abrirModalAlarme(sessao = false): void {
    this.alarmeSessaoEmConfiguracao = sessao;
    this.alarmePorMeta = false;
    const meta = sessao ? this.sessaoAlarmeMetaSegundos : this.alarmeMetaSegundos;
    if (meta !== null) {
      const decorrido = sessao ? (this.sessaoEstudoFinalizada ? 0 : this.sessaoEstudoSegundos) : this.cronometroSegundos;
      const restante = Math.max(0, meta - decorrido);
      this.alarmeHoras = Math.floor(restante / 3600);
      this.alarmeMinutos = Math.floor((restante % 3600) / 60);
    } else {
      this.alarmeHoras = 0;
      this.alarmeMinutos = 25;
    }
    this.modalAlarmeAberto = true;
  }

  definirAlarme(): void {
    if (!this.alarmeDuracaoValida) {
      this.message.warning('Informe um tempo maior que zero para o alarme.');
      return;
    }

    const duracaoSegundos = ((this.alarmeHoras ?? 0) * 60 + (this.alarmeMinutos ?? 0)) * 60;
    if (this.alarmeSessaoEmConfiguracao) {
      this.sessaoAlarmeMetaSegundos = this.alarmePorMeta ? duracaoSegundos : (this.sessaoEstudoFinalizada ? 0 : this.sessaoEstudoSegundos) + duracaoSegundos;
    } else {
      this.alarmeMetaSegundos = this.alarmePorMeta ? duracaoSegundos : this.cronometroSegundos + duracaoSegundos;
    }
    this.prepararAudioAlarme();
    this.salvarEstadoCronometro();
    this.modalAlarmeAberto = false;
    this.message.success(this.alarmePorMeta
      ? `Alarme definido para ${this.formatarSegundos(duracaoSegundos)} ${this.alarmeSessaoEmConfiguracao ? 'na sessão' : 'no cronômetro'}.`
      : `Alarme ${this.alarmeSessaoEmConfiguracao ? 'da sessão ' : ''}definido para daqui a ${this.formatarDuracaoAlarme(duracaoSegundos)}.`);
  }

  cancelarAlarme(): void {
    if (this.alarmeSessaoEmConfiguracao) {
      this.sessaoAlarmeMetaSegundos = null;
    } else {
      this.alarmeMetaSegundos = null;
      this.salvarEstadoCronometro();
    }
    this.modalAlarmeAberto = false;
    this.message.info('Alarme cancelado.');
  }

  iniciarCronometro(): void {
    if (this.cronometroRodando || !isPlatformBrowser(this.platformId)) return;
    this.iniciarContagemCronometro();
  }

  continuarCronometroDoRegistro(): void {
    if (!this.modoEdicao || this.tempoRegistroEditadoSegundos <= 0) return;

    const carregarEContinuar = () => {
      this.pararIntervaloCronometro();
      this.cronometroRodando = false;
      this.cronometroInicioMs = null;
      this.cronometroAcumuladoMs = this.tempoRegistroEditadoSegundos * 1000;
      this.cronometroSegundos = this.tempoRegistroEditadoSegundos;
      this.alarmeMetaSegundos = null;
      this.cronometroVisivel = true;
      this.tempoRegistroCarregadoNoCronometro = true;
      this.atualizarTempoEstudado();
      this.iniciarContagemCronometro();
      this.salvarEstadoCronometro();
      this.cdr.detectChanges();
    };

    if (this.cronometroRodando || this.cronometroSegundos > 0) {
      this.modal.confirm({
        nzTitle: 'Continuar do tempo salvo?',
        nzContent: `O cronômetro atual (${this.cronometroFormatado}) será substituído por ${this.tempoRegistroEditadoFormatado}.`,
        nzOkText: 'Substituir e continuar',
        nzCancelText: 'Cancelar',
        nzOnOk: carregarEContinuar,
      });
      return;
    }

    carregarEContinuar();
  }

  private iniciarContagemCronometro(): void {
    if (!this.sessaoEstudoFinalizada) this.iniciarSessaoEstudo();
    if (this.cronometroSegundos === 0) {
      this.validateForm.patchValue({ horarioInicio: new Date() });
    }

    this.cronometroInicioMs = Date.now();
    this.cronometroRodando = true;
    this.atualizarCronometro();
    this.cronometroIntervalo = setInterval(() => this.atualizarCronometro(), 1000);
  }

  pausarCronometro(): void {
    if (!this.cronometroRodando) return;

    this.acumularTempoCronometro();
    this.cronometroRodando = false;
    this.pararIntervaloCronometro();
    this.pausarSessaoEstudo();
    this.atualizarTempoEstudado();
    this.atualizarTituloNavegador();
    this.salvarEstadoCronometro();
  }

  zerarCronometro(): void {
    if (!this.cronometroSegundos) return;

    this.modal.confirm({
      nzTitle: 'Zerar cronômetro?',
      nzContent: `O tempo registrado de ${this.cronometroFormatado} será apagado.`,
      nzOkText: 'Zerar',
      nzOkDanger: true,
      nzCancelText: 'Cancelar',
      nzOnOk: () => {
        this.pausarSessaoEstudo();
        this.limparCronometro();
      },
    });
  }

  private limparCronometro(): void {
    this.pararIntervaloCronometro();
    this.cronometroRodando = false;
    this.cronometroInicioMs = null;
    this.cronometroAcumuladoMs = 0;
    this.cronometroSegundos = 0;
    this.alarmeMetaSegundos = null;
    this.validateForm.patchValue({ tempoEstudado: null });
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem(this.cronometroStorageKey);
    }
    this.restaurarTituloNavegador();
  }

  confirmarLimpezaFormulario(): void {
    if (this.modoEdicao || this.salvando) return;
    this.modal.confirm({
      nzTitle: 'Limpar todo o formulário?',
      nzContent: 'Os valores preenchidos, questões e o rascunho deste novo registro serão apagados.',
      nzOkText: 'Limpar tudo',
      nzOkDanger: true,
      nzCancelText: 'Manter dados',
      nzOnOk: () => this.limparFormularioRegistro(),
    });
  }

  private limparFormularioRegistro(): void {
    this.suspenderPersistenciaRascunho = true;
    this.removerRascunhoNovoRegistro();
    this.limparCronometro();
    this.validateForm.reset({
      dataEstudo: new Date(),
      horarioInicio: new Date(),
      questoesFeitas: 0,
      questoesAcertadas: 0,
      metaQuestoes: null,
      metaPercentualAcertos: null,
      concluido: false,
    });
    this.novoMaterialForm.reset({ tipoMaterialId: null, nome: '', link: '', descricao: '' });
    this.novaDiscursivaForm.reset({ tipo: 'REDACAO', tema: '', enunciado: '', notaMaxima: null });
    this.modoDiscursiva = false;
    this.modoTarefaProjeto = false;
    this.modoTarefaProjetoLegado = false;
    this.etapasPlanejamentoProjeto = [];
    this.listaMateriasPlanejadas = [];
    this.listaAssuntosPlanejamento = [];
    this.listaDiscursivasPlanejamento = [];
    this.listaVinculosMateriaisPlanejamento = [];
    this.listaAssuntos = [];
    this.listaMateriais = this.bibliotecaMateriais;
    this.listasCorrecoesRapidas = [];
    this.nomeNovaListaCorrecao = '';
    this.correcoesDiscursiva = [];
    this.questoesAbaAberta = false;
    this.modalNovaDiscursivaAberto = false;
    this.modalMaterialAberto = false;
    this.modalBibliotecaContextualAberto = false;
    this.modalMateriaPlanejamentoAberto = false;
    this.modalAssuntoPlanejamentoAberto = false;
    this.modalDestinoAberto = false;
    this.novoMaterialItemId = null;
    this.estruturaMaterialSelecionado = [];
    this.escopoNovoMaterial = 'ASSUNTO';
    this.destinosRegistro = [];
    this.destinoSelecionadoId = undefined;
    this.tipoRegistroDestinoPendente = undefined;
    this.assuntoDestinoPendente = undefined;
    this.planejamentoDestinoPendente = undefined;
    this.payloadDestinoPendente = undefined;
    this.atualizarModoRegistro();
    this.validateForm.markAsPristine();
    this.validateForm.markAsUntouched();
    this.novoMaterialForm.markAsPristine();
    this.novoMaterialForm.markAsUntouched();
    this.novaDiscursivaForm.markAsPristine();
    this.novaDiscursivaForm.markAsUntouched();
    this.suspenderPersistenciaRascunho = false;
    this.message.success('Formulário limpo.');
    this.cdr.detectChanges();
  }

  inicializarFormulario(): void {
    const validadoresConteudo = this.materiaObrigatoria ? [Validators.required] : [];
    this.validateForm = this.fb.group({
      materia: [null, validadoresConteudo],
      assunto: [null, validadoresConteudo],
      planejamento: [null],
      planejamentoProjetoEtapa: [null],
      planejamentoTarefa: [null],
      novaTarefaProjeto: [null as string | null],
      projeto: [null],
      projetoEtapa: [null],
      projetoTarefa: [null],
      planejamentoMateria: [null],
      planejamentoGrupoAssuntoItem: [null],
      referenciaPlanejamento: ['ASSUNTO' as ReferenciaPlanejamento],
      planejamentoMaterialEstudo: [null],
      planejamentoMaterialEtapa: [null],
      material: [null],
      tipoRegistro: [null, [Validators.required]],
      concluido: [false],
      questoesFeitas: [0],
      questoesAcertadas: [0],
      metaQuestoes: [null, [Validators.min(1)]],
      metaPercentualAcertos: [null, [Validators.min(1), Validators.max(100)]],
      dataEstudo: [new Date(), [Validators.required]],
      horarioInicio: [new Date(), [Validators.required]],
      tempoEstudado: [null, [Validators.required]],
      observacoes: [null],
      questaoDiscursiva: [null as number | null],
      tipoDiscursiva: [null as TipoDiscursiva | null],
      temaDiscursiva: [null as string | null],
      notaObtidaDiscursiva: [null as number | null, Validators.min(0)],
      notaMaximaDiscursiva: [null as number | null, Validators.min(0.01)],
      feedbackCorrecao: [null as string | null],
    });

    this.novoMaterialForm = this.fb.group({
      tipoMaterialId: [null as number | null, Validators.required],
      nome: ['', [Validators.required, Validators.maxLength(255)]],
      link: ['', Validators.pattern(/^https?:\/\/.+/i)],
      descricao: [''],
    });

    this.novaDiscursivaForm = this.fb.group({
      tipo: ['REDACAO' as TipoDiscursiva, Validators.required],
      tema: ['', [Validators.required, Validators.maxLength(200)]],
      enunciado: [''],
      notaMaxima: [null as number | null, Validators.min(0.01)],
    });
  }

  carregarDadosIniciais(): void {
    // Busca as listas necessárias para preencher o formulário.
    this.materiaService.listarTodas(true).subscribe((materias) => {
      this.mesclarMaterias(materias);
      this.cdr.detectChanges();
    });
    this.planejamentoService.listarTodos().subscribe({
      next: (planejamentos) => {
        this.listaPlanejamentos = planejamentos;
        if (this.modoEdicao) this.atualizarModoRegistro();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar planejamentos:', err);
      },
    });
    this.projetoService.listar().subscribe({
      next: projetos => {
        this.listaProjetos = projetos;
        this.aplicarProjetoInicialSePossivel();
        this.cdr.detectChanges();
      },
      error: err => console.error('Erro ao carregar projetos:', err),
    });
    this.materialService.listar().subscribe({
      next: (materiais) => {
        this.bibliotecaMateriais = materiais;
        this.listaMateriais = materiais;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Erro ao carregar materiais:', err),
    });
    this.materialService.listarTipos().subscribe({
      next: tipos => {
        this.listaTiposMaterial = tipos;
        this.cdr.detectChanges();
      },
      error: err => console.error('Erro ao carregar tipos de material:', err),
    });
    this.registroService.listarTiposRegistro().subscribe({
      next: (tipos) => {
        this.listaTiposRegistro = tipos;
        if (this.discursivaPlanejadaInicial) {
          this.selecionarTipoRegistroDiscursiva();
        }
        this.aplicarProjetoInicialSePossivel();
        this.atualizarModoRegistro();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar tipos de registro:', err);
      },
    });

  }

  get tituloFormulario(): string {
    if (this.modoEdicao) {
      if (this.ehRegistroDiscursivo) return 'Editar registro de discursiva';
      if (this.ehRegistroTarefaProjeto) return 'Editar execução de tarefa';
      return 'Editar registro de estudo';
    }
    if (this.ehRegistroDiscursivo) return 'Nova discursiva';
    if (this.ehRegistroTarefaProjeto) return 'Nova execução de tarefa';
    return 'Novo registro de estudo';
  }

  get textoBotaoSalvar(): string {
    if (this.modoEdicao) return 'Salvar alterações';
    if (this.ehRegistroDiscursivo) return 'Salvar discursiva';
    if (this.ehRegistroTarefaProjeto) return 'Registrar execução';
    return 'Salvar Sessão de Estudo';
  }

  get materiasGlobaisDisponiveis(): Materia[] {
    const vinculadas = new Set(
      this.listaMateriasPlanejadas.map(item => item.materia.id),
    );
    return this.listaMaterias.filter(materia => !vinculadas.has(materia.id));
  }

  get assuntosGlobaisDisponiveis(): Assunto[] {
    const vinculados = new Set(
      this.listaAssuntosPlanejamento.map(item => item.assuntoId),
    );
    return this.listaAssuntos.filter(assunto => !vinculados.has(assunto.id));
  }

  get materialSelecionado(): Material | undefined {
    const materialId = Number(this.validateForm.get('material')?.value);
    return materialId
      ? this.listaMateriais.find(material => material.id === materialId)
      : undefined;
  }

  get projetoSelecionado(): Projeto | undefined {
    const projetoId = Number(this.validateForm.get('projeto')?.value)
      || this.planejamentoProjetoSelecionado?.projeto?.id;
    if (!projetoId) return undefined;
    return this.listaProjetos.find(item => item.id === projetoId)
      ?? this.planejamentoProjetoSelecionado?.projeto
      ?? undefined;
  }

  get etapasProjetoSelecionado(): ProjetoEtapa[] {
    return this.projetoSelecionado?.etapas || [];
  }

  get etapaDiretaProjetoSelecionada(): ProjetoEtapa | undefined {
    const etapaId = Number(this.validateForm.get('projetoEtapa')?.value);
    return this.etapasProjetoSelecionado.find(item => item.id === etapaId);
  }

  get tarefasProjetoSelecionadas(): ProjetoTarefa[] {
    return this.etapaDiretaProjetoSelecionada?.tarefas || [];
  }

  get projetoSelecionadoTemDocumentos(): boolean {
    const projeto = this.projetoSelecionado;
    return !!(projeto?.materiais?.length || projeto?.links?.length);
  }

  get tituloBibliotecaContextual(): string {
    if (this.escopoBibliotecaContextual === 'PROJETO') {
      return `Biblioteca · ${this.projetoSelecionado?.nome || 'Projeto'}`;
    }
    const materia = this.listaMateriasPlanejadas.find(
      item => item.id === Number(this.validateForm.get('planejamentoMateria')?.value),
    );
    const assunto = this.listaAssuntosPlanejamento.find(
      item => item.itemId === Number(this.validateForm.get('planejamentoGrupoAssuntoItem')?.value),
    );
    return `Biblioteca · ${assunto?.assuntoNome || materia?.materia.nome || 'Planejamento'}`;
  }

  get planejamentosDisponiveis(): Planejamento[] {
    return this.listaPlanejamentos;
  }

  get planejamentoSelecionadoAtual(): Planejamento | undefined {
    const id = Number(this.validateForm.get('planejamento')?.value);
    return id ? this.listaPlanejamentos.find(item => item.id === id) : undefined;
  }

  get planejamentoHibrido(): boolean {
    return this.planejamentoSelecionadoAtual?.modoAcompanhamento === 'HIBRIDO';
  }

  get materiaPlanejamentoSelecionada(): PlanejamentoMateria | undefined {
    const id = Number(this.validateForm.get('planejamentoMateria')?.value);
    return id ? this.listaMateriasPlanejadas.find(item => item.id === id) : undefined;
  }

  get assuntoPlanejamentoSelecionadoId(): number | undefined {
    const id = Number(this.validateForm.get('planejamentoGrupoAssuntoItem')?.value);
    return id || undefined;
  }

  get assuntoPlanejamentoSelecionadoNome(): string {
    const id = this.assuntoPlanejamentoSelecionadoId;
    return this.listaAssuntosPlanejamento.find(item => item.itemId === id)?.assuntoNome || '';
  }

  get registroDirecionadoAMaterial(): boolean {
    const modo = this.planejamentoSelecionadoAtual?.modoAcompanhamento;
    return modo === 'MATERIAIS'
      || (modo === 'HIBRIDO'
        && this.validateForm.get('referenciaPlanejamento')?.value === 'MATERIAL');
  }

  get vinculosMateriaisDisponiveis(): PlanejamentoMaterialVinculo[] {
    const materiaId = Number(this.validateForm.get('planejamentoMateria')?.value);
    if (!materiaId) return [];
    return this.listaVinculosMateriaisPlanejamento.filter(vinculo =>
      (vinculo.nivel === 'PLANEJAMENTO' || vinculo.planejamentoMateriaId === materiaId)
      && (vinculo.acompanhamentoPorEtapas
        || (this.planejamentoSelecionadoAtual?.modoAcompanhamento === 'HIBRIDO'
          && vinculo.modo === 'DIRECIONADO')),
    );
  }

  get vinculoMaterialSelecionado(): PlanejamentoMaterialVinculo | undefined {
    const vinculoId = Number(this.validateForm.get('planejamentoMaterialEstudo')?.value);
    return vinculoId
      ? this.listaVinculosMateriaisPlanejamento.find(item => item.vinculoId === vinculoId)
      : undefined;
  }

  get etapasMaterialSelecionado(): PlanejamentoMaterialEtapa[] {
    return this.vinculoMaterialSelecionado?.etapas || [];
  }

  get itensEstruturaMaterialDisponiveis(): Array<{ item: MaterialItem; nivel: number }> {
    const vinculados = new Set(this.etapasMaterialSelecionado.map(etapa => etapa.materialItemId));
    return this.achatarEstruturaMaterial(this.estruturaMaterialSelecionado)
      .filter(opcao => !vinculados.has(opcao.item.id));
  }

  get materiaisGlobaisBibliotecaContextual(): PlanejamentoMaterialVinculo[] {
    return this.vinculosBibliotecaContextual.filter(item => item.nivel === 'PLANEJAMENTO');
  }

  get materiaisDaMateriaBibliotecaContextual(): PlanejamentoMaterialVinculo[] {
    return this.vinculosBibliotecaContextual.filter(item => item.nivel === 'MATERIA');
  }

  get materiaisDoAssuntoBibliotecaContextual(): PlanejamentoMaterialVinculo[] {
    return this.vinculosBibliotecaContextual.filter(item => item.nivel === 'ASSUNTO');
  }

  get ehRegistroDiscursivo(): boolean {
    return this.modoDiscursiva;
  }

  get ehRegistroTarefaProjeto(): boolean {
    return this.modoTarefaProjeto;
  }

  get planejamentosOrientadosAProjeto(): Planejamento[] {
    return this.listaPlanejamentos.filter(item =>
      item.modoAcompanhamento === 'PROJETO' && !!item.projeto,
    );
  }

  get planejamentoProjetoSelecionado(): Planejamento | undefined {
    const id = Number(this.validateForm.get('planejamento')?.value);
    return this.listaPlanejamentos.find(item => item.id === id);
  }

  abrirBibliotecaContextual(escopo: EscopoBibliotecaContextual): void {
    this.escopoBibliotecaContextual = escopo;
    this.vinculosBibliotecaContextual = [];

    if (escopo === 'PROJETO') {
      if (!this.projetoSelecionadoTemDocumentos) return;
      this.modalBibliotecaContextualAberto = true;
      return;
    }

    if (!this.validateForm.get('planejamento')?.value || !this.materiaPlanejamentoSelecionada) {
      this.message.warning('Selecione a matéria do planejamento para abrir a biblioteca.');
      return;
    }
    this.modalMateriaisPlanejamentoAberto = true;
  }

  usarVinculoMaterialNoRegistro(vinculo: PlanejamentoMaterialVinculo): void {
    if (this.registroDirecionadoAMaterial) {
      if (!this.vinculosMateriaisDisponiveis.some(item => item.vinculoId === vinculo.vinculoId)) {
        this.message.warning('Este material não está configurado para acompanhamento por etapas.');
        return;
      }
      this.validateForm.get('planejamentoMaterialEstudo')?.setValue(vinculo.vinculoId);
      this.modalMateriaisPlanejamentoAberto = false;
      this.message.success('Material selecionado para este registro.');
      return;
    }
    this.usarMaterialContextual(vinculo.material);
    this.modalMateriaisPlanejamentoAberto = false;
  }

  usarMaterialContextual(material: Material): void {
    if (!this.listaMateriais.some(item => item.id === material.id)) {
      this.listaMateriais = [...this.listaMateriais, material];
    }
    this.validateForm.get('material')?.setValue(material.id);
    this.modalBibliotecaContextualAberto = false;
    this.message.success('Material selecionado para este registro.');
  }

  cadastrarEtapaNoMaterial(): void {
    const planejamentoId = Number(this.validateForm.get('planejamento')?.value);
    const vinculo = this.vinculoMaterialSelecionado;
    const materialItemId = this.novoMaterialItemId;
    if (!planejamentoId || !vinculo || !materialItemId) {
      this.message.warning('Selecione o material e um item da estrutura.');
      return;
    }

    this.salvandoEtapaMaterial = true;
    this.planejamentoService.criarEtapaMaterial(
      planejamentoId,
      vinculo.vinculoId,
      {
        materialItemId,
        concluida: false,
      },
    ).pipe(finalize(() => {
      this.salvandoEtapaMaterial = false;
      this.cdr.detectChanges();
    })).subscribe({
      next: etapa => {
        vinculo.etapas = [...vinculo.etapas, etapa];
        this.novoMaterialItemId = null;
        this.validateForm.get('planejamentoMaterialEtapa')?.setValue(etapa.id);
        this.message.success('Etapa cadastrada e selecionada.');
      },
      error: () => this.message.error('Não foi possível cadastrar a etapa do material.'),
    });
  }

  get etapaPlanejamentoProjetoSelecionada(): PlanejamentoProjetoEtapa | undefined {
    const id = Number(this.validateForm.get('planejamentoProjetoEtapa')?.value);
    return this.etapasPlanejamentoProjeto.find(item => item.id === id);
  }

  get discursivaPlanejadaSelecionada(): QuestaoDiscursiva | undefined {
    const id = Number(this.validateForm.get('questaoDiscursiva')?.value);
    return id ? this.listaDiscursivasPlanejamento.find(item => item.id === id) : undefined;
  }

  get discursivasDaMateriaSelecionada(): QuestaoDiscursiva[] {
    const planejamentoMateriaId = Number(
      this.validateForm.get('planejamentoMateria')?.value,
    );
    return planejamentoMateriaId
      ? this.listaDiscursivasPlanejamento.filter(
          item => item.planejamentoMateria?.id === planejamentoMateriaId,
        )
      : this.listaDiscursivasPlanejamento;
  }

  adicionarCorrecaoDiscursiva(): void {
    const notaMaxima = this.discursivaPlanejadaSelecionada?.notaMaxima
      ?? this.validateForm.get('notaMaximaDiscursiva')?.value
      ?? null;
    this.correcoesDiscursiva = [
      ...this.correcoesDiscursiva,
      {
        nomeCorretor: '',
        notaObtida: null,
        notaMaxima,
        feedback: null,
        ordem: this.correcoesDiscursiva.length + 1,
      },
    ];
    this.salvarRascunhoNovoRegistro();
  }

  removerCorrecaoDiscursiva(indice: number): void {
    this.correcoesDiscursiva = this.correcoesDiscursiva
      .filter((_, posicao) => posicao !== indice)
      .map((correcao, posicao) => ({ ...correcao, ordem: posicao + 1 }));
    this.salvarRascunhoNovoRegistro();
  }

  persistirRascunho(): void {
    this.salvarRascunhoNovoRegistro();
  }

  mediaCorrecoesDiscursiva(): number | null {
    const notas = this.correcoesDiscursiva
      .filter(correcao => correcao.notaObtida != null)
      .map(correcao => Number(correcao.notaObtida))
      .filter(nota => Number.isFinite(nota));
    return notas.length ? notas.reduce((total, nota) => total + nota, 0) / notas.length : null;
  }

  abrirModalNovaDiscursiva(): void {
    if (
      this.validateForm.get('planejamento')?.value
      && !this.validateForm.get('planejamentoMateria')?.value
    ) {
      this.message.warning('Selecione a matéria antes de cadastrar a discursiva.');
      return;
    }
    const editandoAvulsa = Number(this.validateForm.get('questaoDiscursiva')?.value)
      === this.discursivaAvulsaId;
    this.novaDiscursivaForm.reset({
      tipo: editandoAvulsa
        ? this.validateForm.get('tipoDiscursiva')?.value ?? 'REDACAO'
        : 'REDACAO',
      tema: editandoAvulsa ? this.validateForm.get('temaDiscursiva')?.value ?? '' : '',
      enunciado: '',
      notaMaxima: editandoAvulsa
        ? this.validateForm.get('notaMaximaDiscursiva')?.value ?? null
        : null,
    });
    this.modalNovaDiscursivaAberto = true;
  }

  fecharModalNovaDiscursiva(): void {
    if (this.salvandoNovaDiscursiva) return;
    this.modalNovaDiscursivaAberto = false;
  }

  salvarNovaDiscursiva(): void {
    if (this.novaDiscursivaForm.invalid) {
      this.novaDiscursivaForm.markAllAsTouched();
      return;
    }

    const valor = this.novaDiscursivaForm.getRawValue();
    const planejamentoId = Number(this.validateForm.get('planejamento')?.value);
    const planejamentoMateriaId = Number(
      this.validateForm.get('planejamentoMateria')?.value,
    );
    const dados: Omit<QuestaoDiscursivaDTO, 'planejamentoMateriaId'> = {
      tipo: valor.tipo!,
      tema: valor.tema!.trim(),
      enunciado: planejamentoId ? valor.enunciado?.trim() || null : null,
      notaMaxima: valor.notaMaxima,
      ordem: null,
      observacoes: null,
    };

    if (planejamentoId) {
      if (!planejamentoMateriaId) {
        this.message.warning('Selecione a matéria antes de cadastrar a discursiva.');
        return;
      }
      this.salvandoNovaDiscursiva = true;
      this.planejamentoService
        .criarDiscursiva(planejamentoId, { ...dados, planejamentoMateriaId })
        .pipe(finalize(() => {
          this.salvandoNovaDiscursiva = false;
          this.cdr.detectChanges();
        }))
        .subscribe({
          next: discursiva => {
            this.listaDiscursivasPlanejamento = [
              ...this.listaDiscursivasPlanejamento.filter(item => item.id !== discursiva.id),
              discursiva,
            ];
            this.modalNovaDiscursivaAberto = false;
            this.validateForm.patchValue({ questaoDiscursiva: discursiva.id });
            this.message.success('Discursiva cadastrada e selecionada.');
          },
          error: erro => {
            console.error('Erro ao cadastrar discursiva:', erro);
            this.message.error('Não foi possível cadastrar a discursiva.');
          },
        });
      return;
    }

    this.validateForm.patchValue(
      {
        questaoDiscursiva: this.discursivaAvulsaId,
        tipoDiscursiva: dados.tipo,
        temaDiscursiva: dados.tema,
        notaMaximaDiscursiva: dados.notaMaxima,
      },
      { emitEvent: false },
    );
    this.modalNovaDiscursivaAberto = false;
    this.atualizarModoRegistro();
  }

  voltarParaSelecaoTipoRegistro(): void {
    const eraTarefaProjeto = this.modoTarefaProjeto;
    this.modoDiscursiva = false;
    this.modoTarefaProjeto = false;
    this.modoTarefaProjetoLegado = false;
    this.validateForm.patchValue({
      tipoRegistro: null,
      ...(eraTarefaProjeto ? {
        planejamento: null,
        planejamentoProjetoEtapa: null,
        planejamentoTarefa: null,
        novaTarefaProjeto: null,
        projeto: null,
        projetoEtapa: null,
        projetoTarefa: null,
      } : {}),
    });
  }

  submitForm(): void {
    if (this.perfilGeralSemEdicao()) {
      this.message.warning('Selecione uma categoria no cabeçalho antes de criar um registro.');
      return;
    }
    if (this.validateForm.valid) {
      this.salvando = true;
      const formValue = this.validateForm.getRawValue();

      if (this.ehRegistroDiscursivo && !this.notaDiscursivaValida(formValue)) {
        this.salvando = false;
        return;
      }

      // Converte os IDs numéricos em objetos com a chave { id: X } para o Jackson/Spring aceitar
      const payloadBruto: any = {
        ...formValue,
        materia: formValue.materia ? ({ id: formValue.materia } as any) : null,
        assunto: formValue.assunto ? ({ id: formValue.assunto } as any) : null,
        planejamento: formValue.planejamento ? ({ id: formValue.planejamento } as any) : null,
        planejamentoProjetoEtapa: formValue.planejamentoProjetoEtapa
          ? ({ id: formValue.planejamentoProjetoEtapa } as any)
          : null,
        planejamentoTarefa: Number(formValue.planejamentoTarefa) > 0
          ? ({ id: formValue.planejamentoTarefa } as any)
          : null,
        projeto: formValue.projeto ? ({ id: formValue.projeto } as any) : null,
        projetoEtapa: formValue.projetoEtapa ? ({ id: formValue.projetoEtapa } as any) : null,
        projetoTarefa: formValue.projetoTarefa ? ({ id: formValue.projetoTarefa } as any) : null,
        planejamentoMateria: formValue.planejamentoMateria
          ? ({ id: formValue.planejamentoMateria } as any)
          : null,
        planejamentoGrupoAssuntoItem: formValue.planejamentoGrupoAssuntoItem
          ? ({ id: formValue.planejamentoGrupoAssuntoItem } as any)
          : null,
        planejamentoMaterialEstudo: formValue.planejamentoMaterialEstudo
          ? ({ id: formValue.planejamentoMaterialEstudo } as any)
          : null,
        planejamentoMaterialEtapa: formValue.planejamentoMaterialEtapa
          ? ({ id: formValue.planejamentoMaterialEtapa } as any)
          : null,
        material: formValue.material ? ({ id: formValue.material } as any) : null,
        tipoRegistro: formValue.tipoRegistro ? ({ id: formValue.tipoRegistro } as any) : null,
        // Formatação de datas e horas
        // `toISOString()` converte para UTC e pode mudar o dia no fuso de Brasília.
        // Como o backend espera um LocalDate, envie a data usando os campos locais.
        dataEstudo: formValue.dataEstudo ? this.formatarDataLocal(formValue.dataEstudo) : null,
        horarioInicio: formValue.horarioInicio
          ? formValue.horarioInicio.toTimeString().split(' ')[0]
          : null,
        tempoEstudado: formValue.tempoEstudado
          ? formValue.tempoEstudado.toTimeString().split(' ')[0]
          : null,
        discursiva: this.ehRegistroDiscursivo
          ? {
              questaoDiscursiva: Number(formValue.questaoDiscursiva) > 0
                ? { id: formValue.questaoDiscursiva }
                : null,
              tipo: formValue.tipoDiscursiva,
              tema: formValue.temaDiscursiva?.trim() || null,
              notaObtida: null,
              notaMaxima: formValue.notaMaximaDiscursiva,
              feedbackCorrecao: null,
              correcoes: this.correcoesDiscursiva.map((correcao, indice) => ({
                nomeCorretor: correcao.nomeCorretor.trim(),
                notaObtida: correcao.notaObtida,
                notaMaxima: correcao.notaMaxima,
                feedback: correcao.feedback?.trim() || null,
                ordem: indice + 1,
              })),
            }
          : null,
      };
      [
        'novaTarefaProjeto',
        'referenciaPlanejamento',
        'questaoDiscursiva',
        'tipoDiscursiva',
        'temaDiscursiva',
        'notaObtidaDiscursiva',
        'notaMaximaDiscursiva',
        'feedbackCorrecao',
        'metaQuestoes',
        'metaPercentualAcertos',
      ].forEach(campo => delete payloadBruto[campo]);
      const payload = payloadBruto as Partial<Registro>;

      if (this.ehRegistroTarefaProjeto) {
        payload.materia = null;
        payload.assunto = null;
        payload.material = null;
        payload.planejamentoMateria = undefined;
        payload.planejamentoGrupoAssuntoItem = undefined;
        payload.planejamentoEtapa = undefined;
        if (this.modoTarefaProjetoLegado) {
          const planejamento = this.planejamentoProjetoSelecionado;
          payload.projetoEtapa = null;
          payload.projetoTarefa = null;
          payload.projeto = planejamento?.projeto?.id ? { id: planejamento.projeto.id } as Projeto : null;
          if (Number(formValue.planejamentoTarefa) === this.novaTarefaProjetoId) {
            this.criarTarefaProjetoESalvar(payload, formValue);
          } else {
            this.salvarRegistro(payload);
          }
        } else {
          payload.planejamento = undefined;
          payload.planejamentoProjetoEtapa = null;
          payload.planejamentoTarefa = null;
          if (Number(formValue.projetoTarefa) === this.novaTarefaProjetoId) {
            this.criarTarefaDiretaProjetoESalvar(payload, formValue);
          } else {
            this.salvarRegistro(payload);
          }
        }
        return;
      }

      if (this.ehRegistroDiscursivo) {
        this.salvarRegistro(payload);
        return;
      }

      if (this.registroDirecionadoAMaterial) {
        payload.assunto = this.vinculoMaterialSelecionado?.assuntoId
          ? { id: this.vinculoMaterialSelecionado.assuntoId } as any
          : null;
        payload.planejamentoGrupoAssuntoItem = this.vinculoMaterialSelecionado?.itemId
          ? { id: this.vinculoMaterialSelecionado.itemId } as any
          : undefined;
        payload.planejamentoEtapa = undefined;
        this.salvarRegistro(payload);
        return;
      }

      if (formValue.planejamento && formValue.planejamentoMateria && formValue.planejamentoGrupoAssuntoItem) {
        this.planejamentoService
          .adicionarEtapaPorAssunto(
            formValue.planejamento,
            formValue.assunto,
            formValue.tipoRegistro,
            formValue.planejamentoMateria,
            formValue.planejamentoGrupoAssuntoItem,
          )
          .subscribe({
            next: etapa => {
              payload.planejamentoEtapa = { id: etapa.id };
              this.salvarRegistro(payload);
            },
            error: () => {
              this.salvando = false;
              this.message.error('Não foi possível preparar a etapa do planejamento.');
              this.cdr.detectChanges();
            },
          });
        return;
      }

      if (formValue.planejamento) {
        this.planejamentoService
          .listarDestinosRegistro(
            formValue.planejamento,
            formValue.assunto,
            formValue.tipoRegistro,
          )
          .subscribe({
            next: (destinos) => {
              if (!destinos.length) {
                this.salvando = false;
                this.message.error('A matéria precisa existir no planejamento selecionado.');
                this.cdr.detectChanges();
                return;
              }

              if (destinos.length === 1) {
                const destino = destinos[0];
                if (destino.etapaId) {
                  this.salvarRegistroNoDestino(
                    payload,
                    formValue.planejamento,
                    formValue.assunto,
                    formValue.tipoRegistro,
                    destino,
                  );
                  return;
                }

                this.salvando = false;
                this.cdr.detectChanges();
                this.modal.confirm({
                  nzTitle: 'Etapa não configurada',
                  nzContent:
                    'Este assunto ainda não está configurado nesta matéria do planejamento. Deseja criar a etapa agora?',
                  nzOkText: 'Adicionar assunto',
                  nzCancelText: 'Salvar sem etapa',
                  nzOnOk: () => {
                    this.salvando = true;
                    this.salvarRegistroNoDestino(
                      payload,
                      formValue.planejamento,
                      formValue.assunto,
                      formValue.tipoRegistro,
                      destino,
                    );
                  },
                  nzOnCancel: () => this.salvarRegistro(payload),
                });
                return;
              }

              this.salvando = false;
              this.destinosRegistro = destinos;
              this.destinoSelecionadoId = destinos[0].planejamentoMateriaId;
              this.payloadDestinoPendente = payload;
              this.planejamentoDestinoPendente = formValue.planejamento;
              this.assuntoDestinoPendente = formValue.assunto;
              this.tipoRegistroDestinoPendente = formValue.tipoRegistro;
              this.modalDestinoAberto = true;
              this.cdr.detectChanges();
            },
            error: () => {
              this.salvando = false;
              this.message.error('Não foi possível verificar a etapa do planejamento.');
              this.cdr.detectChanges();
            },
          });
        return;
      }

      this.salvarRegistro(payload);
    } else {
      Object.values(this.validateForm.controls).forEach((control) => {
        if (control.invalid) {
          control.markAsDirty();
          control.updateValueAndValidity({ onlySelf: true });
        }
      });
      this.message.warning('Preencha os campos obrigatórios antes de salvar.');
    }
  }

  private perfilGeralSemEdicao(): boolean {
    return this.perfil.pronto() && this.perfil.geral && !this.modoEdicao
      && !this.validateForm.get('projeto')?.value;
  }

  confirmarDestinoRegistro(): void {
    const destino = this.destinosRegistro.find(
      (item) => item.planejamentoMateriaId === this.destinoSelecionadoId,
    );
    if (
      !destino ||
      !this.payloadDestinoPendente ||
      !this.planejamentoDestinoPendente ||
      !this.assuntoDestinoPendente ||
      !this.tipoRegistroDestinoPendente
    ) {
      return;
    }

    this.modalDestinoAberto = false;
    this.salvando = true;
    this.salvarRegistroNoDestino(
      this.payloadDestinoPendente,
      this.planejamentoDestinoPendente,
      this.assuntoDestinoPendente,
      this.tipoRegistroDestinoPendente,
      destino,
    );
  }

  cancelarDestinoRegistro(): void {
    this.modalDestinoAberto = false;
    this.limparDestinoPendente();
  }

  rotuloDestino(destino: PlanejamentoDestinoRegistro): string {
    const partes = [
      destino.blocoMateriaNome,
      destino.materiaNome,
      destino.materiaOrdem ? `Ordem ${destino.materiaOrdem}` : null,
      destino.grupoAssuntoNome,
    ].filter((parte): parte is string => !!parte);
    return partes.join(' · ');
  }

  destinoSelecionadoPrecisaEtapa(): boolean {
    return !!this.destinosRegistro.find(
      (item) => item.planejamentoMateriaId === this.destinoSelecionadoId && !item.etapaId,
    );
  }

  private salvarRegistroNoDestino(
    payload: Partial<Registro>,
    planejamentoId: number,
    assuntoId: number,
    tipoRegistroId: number,
    destino: PlanejamentoDestinoRegistro,
  ): void {
    if (destino.etapaId) {
      payload.planejamentoEtapa = { id: destino.etapaId };
      this.limparDestinoPendente();
      this.salvarRegistro(payload);
      return;
    }

    this.planejamentoService
      .adicionarEtapaPorAssunto(
        planejamentoId,
        assuntoId,
        tipoRegistroId,
        destino.planejamentoMateriaId,
      )
      .subscribe({
        next: (etapa) => {
          payload.planejamentoEtapa = { id: etapa.id };
          this.limparDestinoPendente();
          this.salvarRegistro(payload);
        },
        error: () => {
          this.salvando = false;
          this.message.error('Não foi possível criar a etapa no destino escolhido.');
          this.cdr.detectChanges();
        },
      });
  }

  private limparDestinoPendente(): void {
    this.destinosRegistro = [];
    this.destinoSelecionadoId = undefined;
    this.payloadDestinoPendente = undefined;
    this.planejamentoDestinoPendente = undefined;
    this.assuntoDestinoPendente = undefined;
    this.tipoRegistroDestinoPendente = undefined;
  }

  private criarTarefaProjetoESalvar(payload: Partial<Registro>, formValue: any): void {
    const planejamentoId = Number(formValue.planejamento);
    const etapaId = Number(formValue.planejamentoProjetoEtapa);
    const titulo = String(formValue.novaTarefaProjeto || '').trim();
    if (!planejamentoId || !etapaId || !titulo) {
      this.salvando = false;
      this.message.warning('Informe o planejamento, a etapa e o nome da nova tarefa.');
      return;
    }

    this.planejamentoService.adicionarTarefaProjeto(
      planejamentoId,
      etapaId,
      { titulo, concluida: false },
    ).subscribe({
      next: etapaAtualizada => {
        this.etapasPlanejamentoProjeto = this.etapasPlanejamentoProjeto.map(etapa =>
          etapa.id === etapaAtualizada.id ? etapaAtualizada : etapa,
        );
        const tarefaCriada = [...etapaAtualizada.tarefas]
          .sort((a, b) => b.id - a.id)[0];
        if (!tarefaCriada) {
          this.salvando = false;
          this.message.error('A tarefa foi criada, mas não foi possível vinculá-la ao registro.');
          this.cdr.detectChanges();
          return;
        }
        payload.planejamentoTarefa = { id: tarefaCriada.id };
        this.salvarRegistro(payload);
      },
      error: erro => {
        console.error('Erro ao cadastrar tarefa durante o registro:', erro);
        this.salvando = false;
        this.message.error('Não foi possível cadastrar a nova tarefa.');
        this.cdr.detectChanges();
      },
    });
  }

  private criarTarefaDiretaProjetoESalvar(payload: Partial<Registro>, formValue: any): void {
    const projetoId = Number(formValue.projeto);
    const etapaId = Number(formValue.projetoEtapa);
    const nome = String(formValue.novaTarefaProjeto || '').trim();
    if (!projetoId || !etapaId || !nome) {
      this.salvando = false;
      this.message.warning('Informe o projeto, a etapa e o nome da nova tarefa.');
      return;
    }

    this.projetoService.adicionarTarefa(
      projetoId,
      etapaId,
      { nome, status: 'NAO_INICIADA' },
    ).subscribe({
      next: projetoAtualizado => {
        this.listaProjetos = this.listaProjetos.map(projeto =>
          projeto.id === projetoAtualizado.id ? projetoAtualizado : projeto,
        );
        const etapaAtualizada = projetoAtualizado.etapas.find(etapa => etapa.id === etapaId);
        const tarefaCriada = [...(etapaAtualizada?.tarefas || [])]
          .sort((a, b) => b.ordem - a.ordem || b.id - a.id)[0];
        if (!tarefaCriada) {
          this.salvando = false;
          this.message.error('A tarefa foi criada, mas não foi possível vinculá-la ao registro.');
          this.cdr.detectChanges();
          return;
        }
        payload.projeto = { id: projetoId } as Projeto;
        payload.projetoEtapa = { id: etapaId } as ProjetoEtapa;
        payload.projetoTarefa = { id: tarefaCriada.id } as ProjetoTarefa;
        this.salvarRegistro(payload);
      },
      error: erro => {
        console.error('Erro ao cadastrar tarefa do projeto durante o registro:', erro);
        this.salvando = false;
        this.message.error('Não foi possível cadastrar a nova tarefa.');
        this.cdr.detectChanges();
      },
    });
  }

  private salvarRegistro(payload: Partial<Registro>): void {
    const request$ =
      this.modoEdicao && this.registroEditandoId
        ? this.registroService.atualizar(this.registroEditandoId, payload)
        : this.registroService.criar(payload);

    request$.subscribe({
      next: (registroSalvo) => {
        this.salvando = false;
        this.limparCronometro();
        if (!this.modoEdicao) this.incluirRegistroNaSessao(registroSalvo);
        this.message.success(
          this.modoEdicao ? 'Registro atualizado com sucesso.' : 'Registro salvo com sucesso.',
        );
        if (this.modoEdicao) {
          this.router.navigate(['/visualizar-registros']);
          return;
        }

        this.removerRascunhoNovoRegistro();
        this.suspenderPersistenciaRascunho = true;
        this.validateForm.reset({
          dataEstudo: new Date(),
          horarioInicio: new Date(),
          questoesFeitas: 0,
          questoesAcertadas: 0,
          metaQuestoes: null,
          metaPercentualAcertos: null,
          concluido: false,
          tipoDiscursiva: null,
        });
        this.novoMaterialForm.reset({ tipoMaterialId: null, nome: '', link: '', descricao: '' });
        this.novaDiscursivaForm.reset({ tipo: 'REDACAO', tema: '', enunciado: '', notaMaxima: null });
        this.modoDiscursiva = false;
        this.modoTarefaProjeto = false;
        this.modoTarefaProjetoLegado = false;
        this.etapasPlanejamentoProjeto = [];
        this.listaDiscursivasPlanejamento = [];
        this.listasCorrecoesRapidas = [];
        this.nomeNovaListaCorrecao = '';
        this.questoesAbaAberta = false;
        this.correcoesDiscursiva = [];
        this.rascunhoRecuperado = false;
        this.suspenderPersistenciaRascunho = false;
        this.carregarDadosIniciais();
      },
      error: (err) => {
        console.error('Erro ao salvar registro:', err);
        this.salvando = false;
        this.message.error(
          this.modoEdicao
            ? 'Não foi possível atualizar o registro.'
            : 'Não foi possível salvar o registro.',
        );
        this.cdr.detectChanges();
      },
    });
  }

  buscarAtividadesRecentes(filtrarPorAssunto = false): void {
    const materiaId = Number(this.validateForm.get('materia')?.value);
    const assuntoId = Number(this.validateForm.get('assunto')?.value);

    if (!materiaId || (filtrarPorAssunto && !assuntoId)) {
      this.message.warning(filtrarPorAssunto
        ? 'Selecione a matéria e o assunto para consultar as atividades.'
        : 'Selecione uma matéria para consultar as atividades.');
      return;
    }

    const materia = this.listaMaterias.find(item => item.id === materiaId);
    const assunto = this.listaAssuntos.find(item => item.id === assuntoId);
    this.buscandoAtividadesRecentes = true;

    this.registroService.listarRecentes(50, materiaId).subscribe({
      next: registros => {
        this.atividadesRecentes = filtrarPorAssunto
          ? registros.filter(registro => registro.assunto?.id === assuntoId)
          : registros;
        this.tituloAtividadesRecentes = `Últimas atividades${materia ? `: ${materia.nome}` : ''}${filtrarPorAssunto && assunto ? ` — ${assunto.nome}` : ''}`;
        this.buscandoAtividadesRecentes = false;
        this.atividadesRecentesVisiveis = true;
        this.cdr.detectChanges();
      },
      error: erro => {
        console.error('Erro ao buscar atividades recentes:', erro);
        this.buscandoAtividadesRecentes = false;
        this.message.error('Não foi possível buscar as últimas atividades.');
        this.cdr.detectChanges();
      }
    });
  }

  editarAtividadeRecente(registro: Registro): void {
    this.atividadesRecentesVisiveis = false;
    this.router.navigate(['/novo-registro'], { state: { registroParaEditar: registro } });
  }

  abrirCorrecaoRapida(): void {
    if (this.modoEdicao && !this.correcaoEditadaInicializada) {
      const feitas = Math.max(0, Math.trunc(Number(this.validateForm.get('questoesFeitas')?.value) || 0));
      const acertos = Math.min(feitas, Math.max(0, Math.trunc(Number(this.validateForm.get('questoesAcertadas')?.value) || 0)));
      this.listasCorrecoesRapidas = [{
        id: 1,
        nome: 'Questões do registro',
        questoes: [
          ...Array.from({ length: acertos }, () => ({ correta: true })),
          ...Array.from({ length: feitas - acertos }, () => ({ correta: false })),
        ],
      }];
      this.correcaoEditadaInicializada = true;
      this.listaCriadaDosTotais = true;
    }
    this.questoesAbaAberta = true;
    this.persistirRascunho();
  }

  adicionarQuestao(correta: boolean): void {
    let lista = this.correcaoSemLista;
    if (!lista) {
      lista = { id: 0, nome: 'Sem lista', questoes: [] };
      this.listasCorrecoesRapidas = [lista, ...this.listasCorrecoesRapidas];
    }
    lista.questoes.push({ correta });
    this.atualizarTotaisQuestoes();
  }

  get correcaoSemLista(): ListaCorrecaoRapida | undefined {
    return this.listasCorrecoesRapidas.find(lista => lista.id === 0);
  }

  removerQuestao(index: number): void {
    let indiceRestante = index;
    for (const lista of this.listasCorrecoesRapidas) {
      if (indiceRestante < lista.questoes.length) {
        lista.questoes.splice(indiceRestante, 1);
        break;
      }
      indiceRestante -= lista.questoes.length;
    }
    this.atualizarTotaisQuestoes();
  }

  adicionarListaCorrecaoRapida(): void {
    const nome = this.nomeNovaListaCorrecao.trim();
    if (!nome) {
      this.message.warning('Informe o nome da lista de correção.');
      return;
    }
    const id = Math.max(0, ...this.listasCorrecoesRapidas.map(lista => lista.id)) + 1;
    this.listasCorrecoesRapidas = [...this.listasCorrecoesRapidas, { id, nome, questoes: [] }];
    this.nomeNovaListaCorrecao = '';
    this.atualizarTotaisQuestoes();
  }

  removerListaCorrecaoRapida(listaId: number): void {
    if (listaId === 1) this.listaCriadaDosTotais = false;
    this.listasCorrecoesRapidas = this.listasCorrecoesRapidas.filter(lista => lista.id !== listaId);
    this.atualizarTotaisQuestoes();
  }

  adicionarQuestaoNaLista(listaId: number, correta: boolean): void {
    const lista = this.listasCorrecoesRapidas.find(item => item.id === listaId);
    if (!lista) return;
    lista.questoes.push({ correta });
    this.atualizarTotaisQuestoes();
  }

  removerQuestaoDaLista(listaId: number, index: number): void {
    const lista = this.listasCorrecoesRapidas.find(item => item.id === listaId);
    if (!lista) return;
    lista.questoes.splice(index, 1);
    this.atualizarTotaisQuestoes();
  }

  totalQuestoesDaLista(lista: ListaCorrecaoRapida): number {
    return lista.questoes.length;
  }

  acertosDaLista(lista: ListaCorrecaoRapida): number {
    return lista.questoes.filter(questao => questao.correta).length;
  }

  percentualAcertoDaLista(lista: ListaCorrecaoRapida): number {
    const total = this.totalQuestoesDaLista(lista);
    return total ? Math.round((this.acertosDaLista(lista) / total) * 100) : 0;
  }

  percentualAcertoGeral(): number {
    return this.questoes.length
      ? Math.round((this.totalQuestoesCorretas() / this.questoes.length) * 100)
      : 0;
  }

  totalQuestoesCorretas(): number {
    return this.listasCorrecoesRapidas.reduce((total, lista) => total + this.acertosDaLista(lista), 0);
  }

  private atualizarTotaisQuestoes(): void {
    this.validateForm.patchValue({
      questoesFeitas: this.questoes.length,
      questoesAcertadas: this.totalQuestoesCorretas(),
    }, { emitEvent: false });
    this.salvarRascunhoNovoRegistro();
  }

  escutarMudancaDeMateria(): void {
    this.validateForm.get('materia')?.valueChanges.subscribe((materiaId: number | null) => {
      const campoAssunto = this.validateForm.get('assunto');

      // Reseta os assuntos quando troca a matéria
      campoAssunto?.reset();

      if (materiaId) {
        // 🔥 LIBERA OS CAMPOS IMEDIATAMENTE
        campoAssunto?.enable();

        this.listaAssuntos = [];
        this.cdr.detectChanges();

        this.carregarAssuntosDaMateria(materiaId);
      } else {
        // Se não houver matéria selecionada, bloqueia
        this.listaAssuntos = [];
        campoAssunto?.disable();
        this.cdr.detectChanges();
      }
    });
  }

  private escutarMudancaDeTipoRegistro(): void {
    this.validateForm.get('tipoRegistro')?.valueChanges.subscribe(() => {
      if (!this.modoEdicao) this.modoTarefaProjetoLegado = false;
      this.atualizarModoRegistro();
    });
  }

  private atualizarModoRegistro(): void {
    const tipoId = Number(this.validateForm.get('tipoRegistro')?.value);
    const tipo = this.listaTiposRegistro.find(item => item.id === tipoId);
    this.modoDiscursiva = !!tipo && (tipo.codigo === 'DISCURSIVA'
      || tipo.nome.localeCompare('Discursiva', 'pt-BR', { sensitivity: 'base' }) === 0);
    this.modoTarefaProjeto = !!tipo && (tipo.codigo === 'TAREFA_PROJETO'
      || tipo.nome.localeCompare('Tarefa de projeto', 'pt-BR', { sensitivity: 'base' }) === 0);

    const materia = this.validateForm.get('materia');
    const assunto = this.validateForm.get('assunto');
    const planejamento = this.validateForm.get('planejamento');
    const etapaProjeto = this.validateForm.get('planejamentoProjetoEtapa');
    const tarefaProjeto = this.validateForm.get('planejamentoTarefa');
    const novaTarefaProjeto = this.validateForm.get('novaTarefaProjeto');
    const projeto = this.validateForm.get('projeto');
    const etapaDiretaProjeto = this.validateForm.get('projetoEtapa');
    const tarefaDiretaProjeto = this.validateForm.get('projetoTarefa');
    const planejamentoMateria = this.validateForm.get('planejamentoMateria');
    const itemPlanejamento = this.validateForm.get('planejamentoGrupoAssuntoItem');
    const vinculoMaterial = this.validateForm.get('planejamentoMaterialEstudo');
    const tipoDiscursiva = this.validateForm.get('tipoDiscursiva');
    const temaDiscursiva = this.validateForm.get('temaDiscursiva');
    const questaoDiscursiva = this.validateForm.get('questaoDiscursiva');
    const questaoDiscursivaId = Number(questaoDiscursiva?.value);
    const temQuestaoPlanejada = questaoDiscursivaId > 0;
    const possuiPlanejamento = !!this.validateForm.get('planejamento')?.value;

    planejamento?.clearValidators();
    etapaProjeto?.clearValidators();
    tarefaProjeto?.clearValidators();
    novaTarefaProjeto?.clearValidators();
    projeto?.clearValidators();
    etapaDiretaProjeto?.clearValidators();
    tarefaDiretaProjeto?.clearValidators();

    if (this.modoTarefaProjeto && this.modoTarefaProjetoLegado) {
      const planejamentoSelecionado = this.planejamentoProjetoSelecionado;
      if (this.listaPlanejamentos.length
          && planejamento?.value
          && (planejamentoSelecionado?.modoAcompanhamento !== 'PROJETO'
            || !planejamentoSelecionado.projeto)) {
        planejamento?.setValue(null, { emitEvent: false });
        this.etapasPlanejamentoProjeto = [];
      }
      materia?.clearValidators();
      assunto?.clearValidators();
      planejamentoMateria?.clearValidators();
      itemPlanejamento?.clearValidators();
      vinculoMaterial?.clearValidators();
      questaoDiscursiva?.clearValidators();
      tipoDiscursiva?.clearValidators();
      temaDiscursiva?.clearValidators();
      planejamento?.setValidators(Validators.required);
      etapaProjeto?.setValidators(Validators.required);
      tarefaProjeto?.setValidators(Validators.required);
      if (Number(tarefaProjeto?.value) === this.novaTarefaProjetoId) {
        novaTarefaProjeto?.setValidators([Validators.required, Validators.maxLength(180)]);
      }
      this.validateForm.patchValue(
        {
          materia: null,
          assunto: null,
          planejamentoMateria: null,
          planejamentoGrupoAssuntoItem: null,
          planejamentoMaterialEstudo: null,
          planejamentoMaterialEtapa: null,
          material: null,
          projeto: null,
          projetoEtapa: null,
          questaoDiscursiva: null,
          tipoDiscursiva: null,
          temaDiscursiva: null,
        },
        { emitEvent: false },
      );
      this.listaMateriais = this.bibliotecaMateriais;
      const planejamentoId = Number(planejamento?.value);
      if (planejamentoId && !this.etapasPlanejamentoProjeto.length) {
        this.carregarEtapasPlanejamentoProjeto(planejamentoId);
      }
    } else if (this.modoTarefaProjeto) {
      materia?.clearValidators();
      assunto?.clearValidators();
      planejamentoMateria?.clearValidators();
      itemPlanejamento?.clearValidators();
      vinculoMaterial?.clearValidators();
      questaoDiscursiva?.clearValidators();
      tipoDiscursiva?.clearValidators();
      temaDiscursiva?.clearValidators();
      projeto?.setValidators(Validators.required);
      if (Number(tarefaDiretaProjeto?.value) === this.novaTarefaProjetoId) {
        etapaDiretaProjeto?.setValidators(Validators.required);
        novaTarefaProjeto?.setValidators([Validators.required, Validators.maxLength(180)]);
      }
      this.validateForm.patchValue(
        {
          materia: null,
          assunto: null,
          material: null,
          planejamento: null,
          planejamentoProjetoEtapa: null,
          planejamentoTarefa: null,
          novaTarefaProjeto: null,
          planejamentoMateria: null,
          planejamentoGrupoAssuntoItem: null,
          planejamentoMaterialEstudo: null,
          planejamentoMaterialEtapa: null,
          questaoDiscursiva: null,
          tipoDiscursiva: null,
          temaDiscursiva: null,
        },
        { emitEvent: false },
      );
      this.listaMateriais = this.bibliotecaMateriais;
    } else if (this.modoDiscursiva) {
      materia?.clearValidators();
      assunto?.clearValidators();
      planejamentoMateria?.setValidators(possuiPlanejamento ? Validators.required : null);
      itemPlanejamento?.clearValidators();
      vinculoMaterial?.clearValidators();
      questaoDiscursiva?.setValidators(Validators.required);
      if (temQuestaoPlanejada) {
        tipoDiscursiva?.clearValidators();
        temaDiscursiva?.clearValidators();
      } else {
        tipoDiscursiva?.setValidators(Validators.required);
        temaDiscursiva?.setValidators([Validators.required, Validators.maxLength(200)]);
      }
      this.validateForm.patchValue(
        {
          planejamentoMateria: temQuestaoPlanejada
            ? this.discursivaPlanejadaSelecionada?.planejamentoMateria.id ?? null
            : planejamentoMateria?.value ?? null,
          planejamentoGrupoAssuntoItem: null,
          planejamentoMaterialEstudo: null,
          planejamentoMaterialEtapa: null,
        },
        { emitEvent: false },
      );
      this.listaMateriais = this.bibliotecaMateriais;
      const planejamentoId = Number(this.validateForm.get('planejamento')?.value);
      if (planejamentoId) {
        if (!this.listaMateriasPlanejadas.length) {
          this.carregarMateriasDoPlanejamento(planejamentoId);
        }
        if (!this.listaDiscursivasPlanejamento.length && !this.carregandoDiscursivasPlanejamento) {
          this.carregarDiscursivasPlanejamento(planejamentoId);
        }
      }
    } else {
      const porMaterial = this.registroDirecionadoAMaterial;
      const exigeMateria = this.materiaObrigatoria || possuiPlanejamento;
      materia?.setValidators(exigeMateria ? Validators.required : null);
      assunto?.setValidators(!porMaterial && exigeMateria ? Validators.required : null);
      vinculoMaterial?.setValidators(porMaterial ? Validators.required : null);
      questaoDiscursiva?.clearValidators();
      tipoDiscursiva?.clearValidators();
      temaDiscursiva?.clearValidators();
      this.validateForm.patchValue(
        {
          questaoDiscursiva: null,
          tipoDiscursiva: null,
          temaDiscursiva: null,
          notaObtidaDiscursiva: null,
          notaMaximaDiscursiva: null,
          feedbackCorrecao: null,
        },
        { emitEvent: false },
      );
      this.listaDiscursivasPlanejamento = [];
      this.correcoesDiscursiva = [];
      this.atualizarValidadoresPlanejamentoComum();
      const planejamentoId = Number(this.validateForm.get('planejamento')?.value);
      if (planejamentoId && !this.listaMateriasPlanejadas.length) {
        this.listaMateriais = [];
        this.carregarMateriasDoPlanejamento(planejamentoId);
      }
    }

    [
      materia,
      assunto,
      planejamento,
      etapaProjeto,
      tarefaProjeto,
      novaTarefaProjeto,
      projeto,
      etapaDiretaProjeto,
      tarefaDiretaProjeto,
      planejamentoMateria,
      itemPlanejamento,
      vinculoMaterial,
      questaoDiscursiva,
      tipoDiscursiva,
      temaDiscursiva,
    ]
      .forEach(campo => campo?.updateValueAndValidity({ emitEvent: false }));
    this.cdr.detectChanges();
  }

  private atualizarValidadoresPlanejamentoComum(): void {
    const possuiPlanejamento = !!this.validateForm.get('planejamento')?.value;
    const planejamentoMateria = this.validateForm.get('planejamentoMateria');
    const item = this.validateForm.get('planejamentoGrupoAssuntoItem');
    const vinculoMaterial = this.validateForm.get('planejamentoMaterialEstudo');
    if (possuiPlanejamento && !this.modoDiscursiva && !this.modoTarefaProjeto) {
      planejamentoMateria?.setValidators(Validators.required);
      item?.setValidators(this.registroDirecionadoAMaterial ? null : Validators.required);
      vinculoMaterial?.setValidators(
        this.registroDirecionadoAMaterial ? Validators.required : null,
      );
    } else {
      planejamentoMateria?.clearValidators();
      item?.clearValidators();
      vinculoMaterial?.clearValidators();
    }
    planejamentoMateria?.updateValueAndValidity({ emitEvent: false });
    item?.updateValueAndValidity({ emitEvent: false });
    vinculoMaterial?.updateValueAndValidity({ emitEvent: false });
  }

  private escutarMudancaDeQuestaoDiscursiva(): void {
    this.validateForm.get('questaoDiscursiva')?.valueChanges.subscribe((questaoId: number | null) => {
      if (Number(questaoId) === this.discursivaAvulsaId) {
        this.atualizarModoRegistro();
        return;
      }
      const questao = this.listaDiscursivasPlanejamento.find(item => item.id === questaoId);
      if (questao) {
        this.validateForm.patchValue(
          {
            tipoDiscursiva: questao.tipo,
            temaDiscursiva: questao.tema,
            planejamentoMateria: questao.planejamentoMateria.id,
            materia: questao.planejamentoMateria.materia.id ?? null,
            assunto: null,
            notaMaximaDiscursiva: questao.notaMaxima ?? null,
          },
          { emitEvent: false },
        );
      } else {
        this.validateForm.patchValue(
          {
            tipoDiscursiva: null,
            temaDiscursiva: null,
            notaMaximaDiscursiva: null,
          },
          { emitEvent: false },
        );
      }
      this.atualizarModoRegistro();
    });
  }

  private escutarMudancaDePlanejamento(): void {
    this.validateForm.get('planejamento')?.valueChanges.subscribe((planejamentoId: number | null) => {
      this.validateForm.patchValue(
        {
          planejamentoProjetoEtapa: null,
          planejamentoTarefa: null,
          novaTarefaProjeto: null,
        },
        { emitEvent: false },
      );
      this.etapasPlanejamentoProjeto = [];
      const campoPlanejamentoMateria = this.validateForm.get('planejamentoMateria');
      const campoItem = this.validateForm.get('planejamentoGrupoAssuntoItem');
      this.atualizarValidadoresPlanejamentoComum();
      this.validateForm.patchValue(
        {
          planejamentoMateria: null,
          planejamentoGrupoAssuntoItem: null,
          referenciaPlanejamento: 'ASSUNTO',
          planejamentoMaterialEstudo: null,
          planejamentoMaterialEtapa: null,
          materia: null,
          assunto: null,
          material: null,
          questaoDiscursiva: null,
          tipoDiscursiva: null,
          temaDiscursiva: null,
          notaMaximaDiscursiva: null,
        },
        { emitEvent: false },
      );
      this.listaMateriasPlanejadas = [];
      this.listaAssuntosPlanejamento = [];
      this.listaAssuntos = [];
      this.listaDiscursivasPlanejamento = [];
      this.listaVinculosMateriaisPlanejamento = [];
      this.novoMaterialItemId = null;
      this.estruturaMaterialSelecionado = [];
      this.listaMateriais = planejamentoId && !this.ehRegistroDiscursivo
        ? []
        : this.bibliotecaMateriais;
      this.atualizarModoRegistro();
      if (!planejamentoId) {
        this.cdr.detectChanges();
        return;
      }

      if (this.ehRegistroTarefaProjeto) {
        this.carregarEtapasPlanejamentoProjeto(planejamentoId);
        this.cdr.detectChanges();
        return;
      }

      if (this.ehRegistroDiscursivo) {
        this.cdr.detectChanges();
        return;
      }

      if (this.registroDirecionadoAMaterial) {
        this.carregarVinculosMateriaisDoPlanejamento(planejamentoId);
      }
    });
  }

  private escutarMudancaDeReferenciaPlanejamento(): void {
    this.validateForm.get('referenciaPlanejamento')?.valueChanges.subscribe(() => {
      this.validateForm.patchValue(
        {
          planejamentoGrupoAssuntoItem: null,
          planejamentoMaterialEstudo: null,
          planejamentoMaterialEtapa: null,
          assunto: null,
          material: null,
        },
        { emitEvent: false },
      );
      this.novoMaterialItemId = null;
      this.estruturaMaterialSelecionado = [];
      if (this.registroDirecionadoAMaterial) {
        const planejamentoId = Number(this.validateForm.get('planejamento')?.value);
        if (planejamentoId && !this.listaVinculosMateriaisPlanejamento.length) {
          this.carregarVinculosMateriaisDoPlanejamento(planejamentoId);
        }
      }
      this.atualizarModoRegistro();
    });
  }

  private escutarMudancaDeMaterialPlanejado(): void {
    this.validateForm.get('planejamentoMaterialEstudo')?.valueChanges.subscribe(
      (vinculoId: number | null) => {
        const vinculo = this.listaVinculosMateriaisPlanejamento.find(
          item => item.vinculoId === Number(vinculoId),
        );
        this.validateForm.patchValue(
          {
            planejamentoMaterialEtapa: null,
            material: vinculo?.material.id ?? null,
            assunto: vinculo?.assuntoId ?? null,
            planejamentoGrupoAssuntoItem: vinculo?.itemId ?? null,
            ...(vinculo?.tipoRegistro?.id ? { tipoRegistro: vinculo.tipoRegistro.id } : {}),
          },
          { emitEvent: false },
        );
        this.novoMaterialItemId = null;
        this.estruturaMaterialSelecionado = [];
        if (vinculo?.material.id) {
          this.materialService.listarEstrutura(vinculo.material.id).subscribe({
            next: estrutura => {
              this.estruturaMaterialSelecionado = estrutura;
              this.cdr.detectChanges();
            },
            error: () => this.message.error('Não foi possível carregar a estrutura do material.'),
          });
        }
        this.atualizarModoRegistro();
      },
    );
  }

  private achatarEstruturaMaterial(
    itens: MaterialItem[],
    nivel = 0,
  ): Array<{ item: MaterialItem; nivel: number }> {
    return itens.flatMap(item => [
      { item, nivel },
      ...this.achatarEstruturaMaterial(item.subetapas ?? [], nivel + 1),
    ]);
  }

  private escutarMudancaDeEtapaProjeto(): void {
    this.validateForm.get('planejamentoProjetoEtapa')?.valueChanges.subscribe(() => {
      this.validateForm.patchValue(
        { planejamentoTarefa: null, novaTarefaProjeto: null },
        { emitEvent: false },
      );
      this.atualizarModoRegistro();
    });
  }

  private escutarMudancaDeProjeto(): void {
    this.validateForm.get('projeto')?.valueChanges.subscribe(() => {
      this.validateForm.patchValue(
        { projetoEtapa: null, projetoTarefa: null, novaTarefaProjeto: null },
        { emitEvent: false },
      );
      this.cdr.detectChanges();
    });
  }

  private escutarMudancaDeEtapaDiretaProjeto(): void {
    this.validateForm.get('projetoEtapa')?.valueChanges.subscribe(() => {
      this.validateForm.patchValue(
        { projetoTarefa: null, novaTarefaProjeto: null },
        { emitEvent: false },
      );
      this.atualizarModoRegistro();
      this.cdr.detectChanges();
    });
  }

  private escutarMudancaDeTarefaDiretaProjeto(): void {
    this.validateForm.get('projetoTarefa')?.valueChanges.subscribe(() => {
      this.validateForm.patchValue({ novaTarefaProjeto: null }, { emitEvent: false });
      this.atualizarModoRegistro();
      this.cdr.detectChanges();
    });
  }

  private escutarMudancaDeTarefaProjeto(): void {
    this.validateForm.get('planejamentoTarefa')?.valueChanges.subscribe(() => {
      this.validateForm.patchValue({ novaTarefaProjeto: null }, { emitEvent: false });
      this.atualizarModoRegistro();
    });
  }

  private carregarEtapasPlanejamentoProjeto(planejamentoId: number): void {
    if (this.carregandoEtapasPlanejamentoProjeto) return;
    this.carregandoEtapasPlanejamentoProjeto = true;
    this.planejamentoService.listarEtapasProjeto(planejamentoId)
      .pipe(finalize(() => {
        this.carregandoEtapasPlanejamentoProjeto = false;
        this.cdr.detectChanges();
      }))
      .subscribe({
        next: etapas => {
          this.etapasPlanejamentoProjeto = etapas;
          this.cdr.detectChanges();
        },
        error: erro => {
          console.error('Erro ao carregar etapas do planejamento de projeto:', erro);
          this.message.error('Não foi possível carregar as etapas e tarefas do planejamento.');
        },
      });
  }

  private carregarDiscursivasPlanejamento(planejamentoId: number): void {
    this.carregandoDiscursivasPlanejamento = true;
    this.planejamentoService
      .listarDiscursivas(planejamentoId)
      .pipe(finalize(() => {
        this.carregandoDiscursivasPlanejamento = false;
        this.cdr.detectChanges();
      }))
      .subscribe({
        next: discursivas => {
          this.listaDiscursivasPlanejamento = discursivas;
          this.cdr.detectChanges();
        },
        error: erro => {
          console.error('Erro ao carregar discursivas do planejamento:', erro);
          this.message.error('Não foi possível carregar as discursivas do planejamento.');
        },
      });
  }

  private carregarMateriasDoPlanejamento(planejamentoId: number): void {
    if (this.carregandoMateriasPlanejadas) return;
    this.carregandoMateriasPlanejadas = true;
    this.planejamentoService
      .listarMaterias(planejamentoId)
      .pipe(finalize(() => {
        this.carregandoMateriasPlanejadas = false;
        this.cdr.detectChanges();
      }))
      .subscribe({
        next: materias => {
          this.listaMateriasPlanejadas = materias;
          this.cdr.detectChanges();
        },
        error: erro => console.error('Erro ao carregar matérias do planejamento:', erro),
      });
  }

  private notaDiscursivaValida(formValue: any): boolean {
    const notasMaximas = new Set<number>();
    for (const correcao of this.correcoesDiscursiva) {
      const obtida = Number(correcao.notaObtida);
      const maxima = Number(correcao.notaMaxima);
      if (!correcao.nomeCorretor?.trim() || correcao.nomeCorretor.trim().length > 150) {
        this.message.warning('Informe o nome de quem realizou cada correção.');
        return false;
      }
      if (correcao.notaObtida == null || correcao.notaMaxima == null) {
        this.message.warning('Informe a nota obtida e a nota máxima de cada correção.');
        return false;
      }
      if (obtida < 0 || maxima <= 0 || obtida > maxima) {
        this.message.warning('Confira as notas: a obtida deve estar entre zero e a nota máxima.');
        return false;
      }
      notasMaximas.add(maxima);
    }
    if (notasMaximas.size > 1) {
      this.message.warning('Todas as correções devem usar a mesma nota máxima para calcular a média.');
      return false;
    }
    return true;
  }

  private escutarMudancaDePlanejamentoMateria(): void {
    this.validateForm.get('planejamentoMateria')?.valueChanges.subscribe((planejamentoMateriaId: number | null) => {
      const planejamentoId = Number(this.validateForm.get('planejamento')?.value);
      if (this.ehRegistroDiscursivo) {
        const materiaPlanejada = this.listaMateriasPlanejadas.find(
          item => item.id === planejamentoMateriaId,
        );
        this.validateForm.patchValue(
          {
            materia: materiaPlanejada?.materia.id ?? null,
            questaoDiscursiva: null,
            tipoDiscursiva: null,
            temaDiscursiva: null,
            notaMaximaDiscursiva: null,
          },
          { emitEvent: false },
        );
        this.atualizarModoRegistro();
        return;
      }
      this.validateForm.patchValue(
        {
          planejamentoGrupoAssuntoItem: null,
          planejamentoMaterialEstudo: null,
          planejamentoMaterialEtapa: null,
          assunto: null,
          material: null,
        },
        { emitEvent: false },
      );
      this.listaAssuntosPlanejamento = [];
      this.listaMateriais = [];
      if (!planejamentoId || !planejamentoMateriaId) return;

      const materiaPlanejada = this.listaMateriasPlanejadas.find(item => item.id === planejamentoMateriaId);
      this.validateForm.patchValue({ materia: materiaPlanejada?.materia.id ?? null }, { emitEvent: false });
      if (this.registroDirecionadoAMaterial) {
        if (!this.listaVinculosMateriaisPlanejamento.length) {
          this.carregarVinculosMateriaisDoPlanejamento(planejamentoId);
        }
        this.cdr.detectChanges();
        return;
      }
      if (materiaPlanejada?.materia.id) {
        this.carregarAssuntosDaMateria(materiaPlanejada.materia.id);
      }
      this.planejamentoService.listarAssuntosDaMateria(planejamentoId, planejamentoMateriaId).subscribe({
        next: assuntos => {
          this.listaAssuntosPlanejamento = assuntos;
          this.cdr.detectChanges();
        },
        error: () => this.message.error('Não foi possível carregar os assuntos desta matéria.'),
      });
    });
  }

  private escutarMudancaDeAssuntoPlanejado(): void {
    this.validateForm.get('planejamentoGrupoAssuntoItem')?.valueChanges.subscribe((itemId: number | null) => {
      const planejamentoId = Number(this.validateForm.get('planejamento')?.value);
      const planejamentoMateriaId = Number(this.validateForm.get('planejamentoMateria')?.value);
      this.validateForm.patchValue({ material: null }, { emitEvent: false });
      this.listaMateriais = [];
      if (!planejamentoId || !planejamentoMateriaId || !itemId) return;

      const assunto = this.listaAssuntosPlanejamento.find(item => item.itemId === itemId);
      this.validateForm.patchValue({ assunto: assunto?.assuntoId ?? null }, { emitEvent: false });
      this.planejamentoService
        .listarMateriaisDisponiveis(planejamentoId, planejamentoMateriaId, itemId)
        .subscribe({
          next: materiais => {
            this.listaMateriais = materiais;
            this.cdr.detectChanges();
          },
          error: () => this.message.error('Não foi possível carregar os materiais disponíveis.'),
        });
    });
  }

  private carregarVinculosMateriaisDoPlanejamento(planejamentoId: number): void {
    this.planejamentoService.listarMateriaisDoPlanejamento(planejamentoId).subscribe({
      next: vinculos => {
        this.listaVinculosMateriaisPlanejamento = vinculos;
        this.cdr.detectChanges();
      },
      error: () => this.message.error('Não foi possível carregar os materiais direcionados.'),
    });
  }

  rotuloMateriaPlanejada(item: PlanejamentoMateria): string {
    const partes = [
      item.planejamentoGrupoMateria?.nome,
      item.materia.nome,
      item.ordem ? `Ordem ${item.ordem}` : null,
    ].filter((parte): parte is string => !!parte);
    return partes.join(' · ');
  }

  rotuloAssuntoPlanejado(item: PlanejamentoAssuntoOpcao): string {
    return [item.grupoNome, item.assuntoNome].filter(Boolean).join(' · ');
  }

  private mesclarMaterias(materias: Materia[]): void {
    const materiasPorId = new Map<number, Materia>();

    [...this.listaMaterias, ...materias].forEach((materia) => {
      if (materia.id != null) {
        materiasPorId.set(materia.id, materia);
      }
    });

    this.listaMaterias = Array.from(materiasPorId.values()).sort((a, b) =>
      a.nome.localeCompare(b.nome, 'pt-BR'),
    );
  }

  private prepararEdicaoSeNecessario(): void {
    const navigationState = this.router.getCurrentNavigation()?.extras.state;
    const browserState = isPlatformBrowser(this.platformId) ? history.state : {};
    const registro = (navigationState?.['registroParaEditar'] ??
      browserState?.registroParaEditar) as Registro | undefined;
    const discursivaPlanejada = (navigationState?.['discursivaPlanejada'] ??
      browserState?.discursivaPlanejada) as QuestaoDiscursiva | undefined;

    if (!registro?.id && discursivaPlanejada?.id && discursivaPlanejada.planejamento?.id) {
      this.discursivaPlanejadaInicial = discursivaPlanejada;
      this.modoDiscursiva = true;
      this.listaDiscursivasPlanejamento = [discursivaPlanejada];
      this.validateForm.patchValue(
        {
          planejamento: discursivaPlanejada.planejamento.id,
          questaoDiscursiva: discursivaPlanejada.id,
          tipoDiscursiva: discursivaPlanejada.tipo,
          temaDiscursiva: discursivaPlanejada.tema,
          planejamentoMateria: discursivaPlanejada.planejamentoMateria.id,
          materia: discursivaPlanejada.planejamentoMateria.materia.id ?? null,
          assunto: null,
          notaMaximaDiscursiva: discursivaPlanejada.notaMaxima ?? null,
        },
        { emitEvent: false },
      );
      this.selecionarTipoRegistroDiscursiva();
      this.atualizarModoRegistro();
      this.carregarDiscursivasPlanejamento(discursivaPlanejada.planejamento.id);
      return;
    }

    if (!registro?.id) return;

    this.modoEdicao = true;
    this.registroEditandoId = registro.id;
    this.tempoRegistroEditadoSegundos = this.horaEmSegundos(registro.tempoEstudado);
    this.tempoRegistroCarregadoNoCronometro = false;
    this.modoDiscursiva = !!registro.discursiva;
    this.modoTarefaProjeto = registro.tipoRegistro?.codigo === 'TAREFA_PROJETO';
    this.modoTarefaProjetoLegado = this.modoTarefaProjeto && !!registro.planejamentoTarefa?.id;

    this.validateForm.patchValue(
      {
        materia: registro.materia?.id ?? null,
        assunto: registro.assunto?.id ?? null,
        planejamento: registro.planejamento?.id ?? null,
        planejamentoProjetoEtapa: registro.planejamentoProjetoEtapa?.id ?? null,
        planejamentoTarefa: registro.planejamentoTarefa?.id ?? null,
        novaTarefaProjeto: null,
        projeto: registro.projeto?.id ?? null,
        projetoEtapa: registro.projetoEtapa?.id ?? null,
        projetoTarefa: registro.projetoTarefa?.id ?? null,
        planejamentoMateria: registro.planejamentoMateria?.id ?? null,
        planejamentoGrupoAssuntoItem: registro.planejamentoGrupoAssuntoItem?.id ?? null,
        referenciaPlanejamento: registro.planejamentoMaterialEstudo ? 'MATERIAL' : 'ASSUNTO',
        planejamentoMaterialEstudo: registro.planejamentoMaterialEstudo?.id ?? null,
        planejamentoMaterialEtapa: registro.planejamentoMaterialEtapa?.id ?? null,
        material: registro.material?.id ?? null,
        tipoRegistro: registro.tipoRegistro?.id ?? null,
        concluido: registro.concluido ?? false,
        questoesFeitas: registro.questoesFeitas ?? 0,
        questoesAcertadas: registro.questoesAcertadas ?? 0,
        dataEstudo: this.dataParaFormulario(registro.dataEstudo),
        horarioInicio: this.horaParaFormulario(registro.horarioInicio),
        tempoEstudado: this.horaParaFormulario(registro.tempoEstudado),
        observacoes: registro.observacoes ?? null,
        questaoDiscursiva: registro.discursiva?.questaoDiscursiva?.id
          ?? (registro.discursiva ? this.discursivaAvulsaId : null),
        tipoDiscursiva: registro.discursiva?.tipo ?? null,
        temaDiscursiva: registro.discursiva?.tema ?? null,
        notaObtidaDiscursiva: registro.discursiva?.notaObtida ?? null,
        notaMaximaDiscursiva: registro.discursiva?.notaMaxima ?? null,
        feedbackCorrecao: registro.discursiva?.feedbackCorrecao ?? null,
      },
      { emitEvent: false },
    );
    this.correcoesDiscursiva = registro.discursiva?.correcoes?.length
      ? registro.discursiva.correcoes.map((correcao, indice) => ({
          ...correcao,
          ordem: indice + 1,
        }))
      : registro.discursiva?.notaObtida != null
        ? [{
            notaObtida: registro.discursiva.notaObtida,
            notaMaxima: registro.discursiva.notaMaxima ?? null,
            nomeCorretor: 'Não informado',
            feedback: registro.discursiva.feedbackCorrecao ?? null,
            ordem: 1,
          }]
        : [];
    this.atualizarModoRegistro();
    if (registro.planejamento?.id && registro.planejamentoProjetoEtapa?.id) {
      this.carregarEtapasPlanejamentoProjeto(registro.planejamento.id);
    }
    if (registro.discursiva && registro.planejamento?.id) {
      this.carregarDiscursivasPlanejamento(registro.planejamento.id);
    }

    if (registro.planejamento?.id && registro.planejamentoMaterialEstudo?.id) {
      forkJoin({
        materias: this.planejamentoService.listarMaterias(registro.planejamento.id),
        vinculos: this.planejamentoService.listarMateriaisDoPlanejamento(registro.planejamento.id),
      }).subscribe({
        next: ({ materias, vinculos }) => {
          this.listaMateriasPlanejadas = materias;
          this.listaVinculosMateriaisPlanejamento = vinculos;
          const historico = registro.material;
          this.listaMateriais = historico ? [historico] : [];
          this.cdr.detectChanges();
        },
        error: () => this.message.error('Não foi possível carregar o material deste registro.'),
      });
      return;
    }

    if (
      registro.planejamento?.id &&
      registro.planejamentoMateria?.id &&
      registro.planejamentoGrupoAssuntoItem?.id
    ) {
      this.planejamentoService.listarMaterias(registro.planejamento.id).subscribe(materias => {
        this.listaMateriasPlanejadas = materias;
        this.planejamentoService
          .listarAssuntosDaMateria(registro.planejamento!.id!, registro.planejamentoMateria!.id!)
          .subscribe(assuntos => {
            this.listaAssuntosPlanejamento = assuntos;
            this.planejamentoService
              .listarMateriaisDisponiveis(
                registro.planejamento!.id!,
                registro.planejamentoMateria!.id!,
                registro.planejamentoGrupoAssuntoItem!.id!,
              )
              .subscribe(materiais => {
                const historico = registro.material;
                this.listaMateriais = historico && !materiais.some(item => item.id === historico.id)
                  ? [...materiais, historico]
                  : materiais;
                this.cdr.detectChanges();
              });
          });
      });
      return;
    }

    if (registro.materia?.id) {
      this.validateForm.get('assunto')?.enable();
      this.carregarAssuntosDaMateria(registro.materia.id, () => {
        this.validateForm.patchValue(
          {
            assunto: registro.assunto?.id ?? null,
          },
          { emitEvent: false },
        );
        this.cdr.detectChanges();
      });
    }
  }

  private restaurarRascunhoNovoRegistro(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const salvo = sessionStorage.getItem(this.rascunhoStorageKey);
      if (!salvo) return;
      const rascunho = JSON.parse(salvo) as RascunhoNovoRegistro;
      if (!rascunho?.valores) return;

      const valores = { ...rascunho.valores } as Record<string, any>;
      ['dataEstudo', 'horarioInicio', 'tempoEstudado'].forEach(campo => {
        if (typeof valores[campo] === 'string') valores[campo] = new Date(valores[campo]);
      });
      this.suspenderPersistenciaRascunho = true;
      this.validateForm.patchValue(valores, { emitEvent: false });
      if (rascunho.material) this.novoMaterialForm.patchValue(rascunho.material, { emitEvent: false });
      if (rascunho.discursiva) this.novaDiscursivaForm.patchValue(rascunho.discursiva, { emitEvent: false });
      this.listasCorrecoesRapidas = Array.isArray(rascunho.listasCorrecoesRapidas)
        ? rascunho.listasCorrecoesRapidas
        : Array.isArray(rascunho.questoes) && rascunho.questoes.length
          ? [{ id: 1, nome: 'Correção rápida', questoes: rascunho.questoes }]
          : [];
      this.nomeNovaListaCorrecao = rascunho.nomeNovaListaCorrecao || '';
      this.correcoesDiscursiva = Array.isArray(rascunho.correcoesDiscursiva)
        ? rascunho.correcoesDiscursiva
        : [];
      this.questoesAbaAberta = !!rascunho.questoesAbaAberta;
      this.modalMaterialAberto = !!rascunho.modalMaterialAberto;
      this.modalNovaDiscursivaAberto = !!rascunho.modalNovaDiscursivaAberto;
      this.escopoNovoMaterial = rascunho.escopoNovoMaterial || 'ASSUNTO';
      this.modoTarefaProjetoLegado = !!rascunho.modoTarefaProjetoLegado;
      this.suspenderPersistenciaRascunho = false;
      this.rascunhoRecuperado = true;
      this.hidratarOpcoesRascunho(valores);
      this.cdr.detectChanges();
    } catch (erro) {
      this.suspenderPersistenciaRascunho = false;
      console.warn('Não foi possível restaurar o rascunho do registro:', erro);
    }
  }

  private hidratarOpcoesRascunho(valores: Record<string, unknown>): void {
    const materiaId = Number(valores['materia']);
    const planejamentoId = Number(valores['planejamento']);
    const planejamentoMateriaId = Number(valores['planejamentoMateria']);
    const itemId = Number(valores['planejamentoGrupoAssuntoItem']);

    if (materiaId && !planejamentoId) this.carregarAssuntosDaMateria(materiaId);
    if (!planejamentoId) return;

    this.carregarMateriasDoPlanejamento(planejamentoId);
    this.carregarVinculosMateriaisDoPlanejamento(planejamentoId);
    this.carregarDiscursivasPlanejamento(planejamentoId);
    if (Number(valores['planejamentoProjetoEtapa'])) {
      this.carregarEtapasPlanejamentoProjeto(planejamentoId);
    }
    if (!planejamentoMateriaId) return;

    this.planejamentoService.listarAssuntosDaMateria(planejamentoId, planejamentoMateriaId).subscribe({
      next: assuntos => {
        this.listaAssuntosPlanejamento = assuntos;
        this.cdr.detectChanges();
      },
      error: () => this.message.error('Não foi possível restaurar os assuntos do rascunho.'),
    });
    if (itemId) {
      this.planejamentoService
        .listarMateriaisDisponiveis(planejamentoId, planejamentoMateriaId, itemId)
        .subscribe({
          next: materiais => {
            const materialId = Number(valores['material']);
            this.listaMateriais = materialId && !materiais.some(item => item.id === materialId)
              ? [...materiais, ...this.bibliotecaMateriais.filter(item => item.id === materialId)]
              : materiais;
            this.cdr.detectChanges();
          },
          error: () => this.message.error('Não foi possível restaurar os materiais do rascunho.'),
        });
    }
  }

  private salvarRascunhoNovoRegistro(): void {
    if (!isPlatformBrowser(this.platformId)
      || this.modoEdicao
      || this.suspenderPersistenciaRascunho) return;
    const rascunho: RascunhoNovoRegistro = {
      valores: this.validateForm.getRawValue(),
      material: this.novoMaterialForm.getRawValue(),
      discursiva: this.novaDiscursivaForm.getRawValue(),
      questoes: this.questoes,
      listasCorrecoesRapidas: this.listasCorrecoesRapidas,
      nomeNovaListaCorrecao: this.nomeNovaListaCorrecao,
      correcoesDiscursiva: this.correcoesDiscursiva,
      questoesAbaAberta: this.questoesAbaAberta,
      modalMaterialAberto: this.modalMaterialAberto,
      modalNovaDiscursivaAberto: this.modalNovaDiscursivaAberto,
      escopoNovoMaterial: this.escopoNovoMaterial,
      modoTarefaProjetoLegado: this.modoTarefaProjetoLegado,
    };
    try {
      sessionStorage.setItem(this.rascunhoStorageKey, JSON.stringify(rascunho));
    } catch (erro) {
      console.warn('Não foi possível salvar o rascunho do registro:', erro);
    }
  }

  private removerRascunhoNovoRegistro(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    sessionStorage.removeItem(this.rascunhoStorageKey);
    this.rascunhoRecuperado = false;
  }

  private selecionarTipoRegistroDiscursiva(): void {
    const tipo = this.listaTiposRegistro.find(item =>
      item.codigo === 'DISCURSIVA'
      || item.nome.localeCompare('Discursiva', 'pt-BR', { sensitivity: 'base' }) === 0,
    );
    if (tipo) {
      this.validateForm.patchValue({ tipoRegistro: tipo.id }, { emitEvent: false });
    }
  }

  private aplicarProjetoInicialSePossivel(): void {
    if (!this.projetoInicialId || this.modoEdicao
        || !this.listaProjetos.some(item => item.id === this.projetoInicialId)) return;
    const tipo = this.listaTiposRegistro.find(item =>
      item.codigo === 'TAREFA_PROJETO'
      || item.nome.localeCompare('Tarefa de projeto', 'pt-BR', { sensitivity: 'base' }) === 0,
    );
    if (!tipo) return;
    this.modoTarefaProjetoLegado = false;
    this.validateForm.patchValue(
      { tipoRegistro: tipo.id, projeto: this.projetoInicialId },
      { emitEvent: false },
    );
    this.atualizarModoRegistro();
  }

  private carregarAssuntosDaMateria(materiaId: number, aoCarregar?: () => void): void {
    this.registroService.listarAssuntosPorMateria(materiaId).subscribe({
      next: (assuntos) => {
        this.listaAssuntos = assuntos;
        aoCarregar?.();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao buscar assuntos:', err);
        this.listaAssuntos = [];
        this.cdr.detectChanges();
      },
    });
  }

  private dataParaFormulario(data?: string): Date | null {
    if (!data) return null;

    const [ano, mes, dia] = data.substring(0, 10).split('-').map(Number);
    return new Date(ano, mes - 1, dia);
  }

  private formatarDataLocal(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;
  }

  private horaParaFormulario(hora?: string): Date | null {
    if (!hora) return null;

    const [horas = 0, minutos = 0, segundos = 0] = hora.split(':').map(Number);
    const data = new Date();
    data.setHours(horas, minutos, segundos, 0);
    return data;
  }

  private horaEmSegundos(hora?: string): number {
    if (!hora) return 0;
    const [horas = 0, minutos = 0, segundos = 0] = hora.split(':').map(Number);
    if (![horas, minutos, segundos].every(Number.isFinite)) return 0;
    return Math.max(0, horas * 3600 + minutos * 60 + segundos);
  }

  private formatarSegundos(totalSegundos: number): string {
    const horas = Math.floor(totalSegundos / 3600);
    const minutos = Math.floor((totalSegundos % 3600) / 60);
    const segundos = Math.floor(totalSegundos % 60);
    return [horas, minutos, segundos]
      .map(valor => String(valor).padStart(2, '0'))
      .join(':');
  }

  private tempoEstudadoAtual(): Date | null {
    const valor = this.validateForm?.get('tempoEstudado')?.value;
    return valor instanceof Date && !Number.isNaN(valor.getTime()) ? valor : null;
  }

  private escutarMetaQuestoes(): void {
    const verificar = () => this.verificarMetaQuestoes();
    this.validateForm.get('questoesFeitas')?.valueChanges.subscribe(verificar);
    this.validateForm.get('metaQuestoes')?.valueChanges.subscribe(verificar);
  }

  private verificarMetaQuestoes(): void {
    if (!this.metaQuestoes || !this.metaQuestoesAtingida) {
      this.metaQuestoesAtingidaAvisada = false;
      return;
    }
    if (this.metaQuestoesAtingidaAvisada) return;

    this.metaQuestoesAtingidaAvisada = true;
    this.message.success(
      `Meta de ${this.metaQuestoes} questões atingida! Você pode continuar se quiser.`,
      { nzDuration: 5000 },
    );
  }

  private limitarNumero(valor: number | string | null, minimo: number, maximo: number): number {
    const numero = Number(valor);
    if (!Number.isFinite(numero)) return minimo;
    return Math.min(maximo, Math.max(minimo, Math.trunc(numero)));
  }

  private definirTempoEstudado(totalSegundos: number): void {
    const segundosNormalizados = Math.max(0, Math.min(86399, Math.trunc(totalSegundos)));
    const tempo = new Date();
    tempo.setHours(
      Math.floor(segundosNormalizados / 3600),
      Math.floor((segundosNormalizados % 3600) / 60),
      segundosNormalizados % 60,
      0,
    );

    const controle = this.validateForm.get('tempoEstudado');
    controle?.setValue(tempo);
    controle?.markAsDirty();
    controle?.markAsTouched();

    this.cronometroSegundos = segundosNormalizados;
    this.cronometroAcumuladoMs = segundosNormalizados * 1000;
    this.cronometroInicioMs = null;
    this.atualizarTituloNavegador();
    this.salvarEstadoCronometro();
  }

  private atualizarCronometro(): void {
    const tempoAtualMs = this.cronometroAcumuladoMs
      + (this.cronometroInicioMs === null ? 0 : Date.now() - this.cronometroInicioMs);
    this.cronometroSegundos = Math.floor(tempoAtualMs / 1000);
    this.atualizarTempoEstudado();
    this.atualizarTituloNavegador();
    this.verificarAlarme();
    this.salvarEstadoCronometro();
    this.cdr.detectChanges();
  }

  private salvarEstadoCronometro(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    if (!this.cronometroRodando
      && this.cronometroSegundos === 0
      && this.cronometroVisivel
      && this.alarmeMetaSegundos === null) {
      localStorage.removeItem(this.cronometroStorageKey);
      return;
    }

    const horarioInicio = this.validateForm.get('horarioInicio')?.value;
    const estado: EstadoCronometro = {
      acumuladoMs: this.cronometroAcumuladoMs,
      inicioMs: this.cronometroInicioMs,
      rodando: this.cronometroRodando,
      horarioInicioMs: horarioInicio instanceof Date ? horarioInicio.getTime() : null,
      visivel: this.cronometroVisivel,
      alarmeMetaSegundos: this.alarmeMetaSegundos,
    };
    localStorage.setItem(this.cronometroStorageKey, JSON.stringify(estado));
  }

  private restaurarEstadoCronometro(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const estadoSalvo = localStorage.getItem(this.cronometroStorageKey);
    if (!estadoSalvo) return;

    try {
      const estado = JSON.parse(estadoSalvo) as EstadoCronometro;
      const acumuladoValido = Number.isFinite(estado.acumuladoMs) && estado.acumuladoMs >= 0;
      const inicioValido = estado.inicioMs === null
        || (Number.isFinite(estado.inicioMs) && estado.inicioMs > 0);
      if (!acumuladoValido || !inicioValido || (estado.rodando && estado.inicioMs === null)) {
        throw new Error('Estado inválido do cronômetro');
      }

      this.cronometroAcumuladoMs = estado.acumuladoMs;
      this.cronometroInicioMs = estado.rodando ? estado.inicioMs : null;
      this.cronometroRodando = estado.rodando;
      this.cronometroVisivel = estado.visivel !== false;
      this.alarmeMetaSegundos = Number.isFinite(estado.alarmeMetaSegundos)
        && estado.alarmeMetaSegundos! > 0
        ? estado.alarmeMetaSegundos!
        : null;
      const decorridoMs = this.cronometroInicioMs === null
        ? 0
        : Math.max(0, Date.now() - this.cronometroInicioMs);
      this.cronometroSegundos = Math.floor((this.cronometroAcumuladoMs + decorridoMs) / 1000);

      if (Number.isFinite(estado.horarioInicioMs) && estado.horarioInicioMs! > 0) {
        this.validateForm.patchValue(
          { horarioInicio: new Date(estado.horarioInicioMs!) },
          { emitEvent: false },
        );
      }
      this.atualizarTempoEstudado();
      this.atualizarTituloNavegador();
      this.verificarAlarme();

      if (this.cronometroRodando) {
        this.cronometroIntervalo = setInterval(() => this.atualizarCronometro(), 1000);
      }
    } catch {
      localStorage.removeItem(this.cronometroStorageKey);
    }
  }

  private acumularTempoCronometro(): void {
    if (this.cronometroInicioMs === null) return;
    this.cronometroAcumuladoMs += Date.now() - this.cronometroInicioMs;
    this.cronometroInicioMs = null;
    this.cronometroSegundos = Math.floor(this.cronometroAcumuladoMs / 1000);
  }

  private atualizarTempoEstudado(): void {
    const horas = Math.floor(this.cronometroSegundos / 3600);
    const minutos = Math.floor((this.cronometroSegundos % 3600) / 60);
    const segundos = this.cronometroSegundos % 60;
    const tempo = new Date();
    tempo.setHours(horas, minutos, segundos, 0);
    this.validateForm.patchValue({ tempoEstudado: tempo }, { emitEvent: false });
  }

  private atualizarTituloNavegador(): void {
    if (!isPlatformBrowser(this.platformId) || !this.cronometroVisivel) return;
    const estado = this.cronometroRodando ? '▶' : '⏸';
    document.title = `${estado} ${this.cronometroFormatado} · ${this.tituloOriginal}`;
  }

  private verificarAlarme(): void {
    if (this.alarmeMetaSegundos === null || this.cronometroSegundos < this.alarmeMetaSegundos) return;

    this.alarmeMetaSegundos = null;
    this.soarAlarme();
    this.modal.warning({
      nzTitle: 'Tempo esgotado!',
      nzContent: 'O tempo configurado no cronômetro foi atingido. Clique abaixo para interromper o alarme.',
      nzOkText: 'Parar alarme',
      nzCentered: true,
      nzClosable: false,
      nzMaskClosable: false,
      nzKeyboard: false,
      nzOnOk: () => this.pararSomAlarme(),
    });
  }

  private verificarAlarmeSessaoEstudo(): void {
    if (this.sessaoAlarmeMetaSegundos === null || this.sessaoEstudoSegundos < this.sessaoAlarmeMetaSegundos) return;

    this.sessaoAlarmeMetaSegundos = null;
    this.soarAlarme();
    this.modal.warning({
      nzTitle: 'Tempo da sessão esgotado!',
      nzContent: 'O tempo configurado para a sessão foi atingido. Clique abaixo para interromper o alarme.',
      nzOkText: 'Parar alarme',
      nzCentered: true,
      nzClosable: false,
      nzMaskClosable: false,
      nzKeyboard: false,
      nzOnOk: () => this.pararSomAlarme(),
    });
  }

  private prepararAudioAlarme(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (this.audioContext) {
      if (this.audioContext.state === 'suspended') {
        void this.audioContext.resume();
      }
      return;
    }
    const AudioContextCtor = window.AudioContext
      ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;

    this.audioContext = new AudioContextCtor();
    if (this.audioContext.state === 'suspended') {
      void this.audioContext.resume();
    }
  }

  private soarAlarme(): void {
    this.pararSomAlarme(false);
    this.prepararAudioAlarme();
    if (!this.audioContext) return;

    this.tocarPadraoAlarme();
    this.alarmeSomIntervalo = setInterval(() => this.tocarPadraoAlarme(), 1400);
    this.alarmeSomTimeout = setTimeout(() => this.pararSomAlarme(), 60_000);
  }

  private tocarPadraoAlarme(): void {
    const contexto = this.audioContext;
    if (!contexto) return;

    const tocar = () => {
      const inicio = contexto.currentTime;
      [880, 1175, 880, 1175].forEach((frequencia, indice) => {
        const oscilador = contexto.createOscillator();
        const volume = contexto.createGain();
        const instante = inicio + indice * 0.22;
        oscilador.type = 'square';
        oscilador.frequency.setValueAtTime(frequencia, instante);
        volume.gain.setValueAtTime(0.0001, instante);
        volume.gain.exponentialRampToValueAtTime(0.16, instante + 0.015);
        volume.gain.exponentialRampToValueAtTime(0.0001, instante + 0.17);
        oscilador.connect(volume);
        volume.connect(contexto.destination);
        oscilador.start(instante);
        oscilador.stop(instante + 0.18);
      });
    };

    if (contexto.state === 'suspended') {
      void contexto.resume().then(tocar).catch(() => undefined);
    } else {
      tocar();
    }
  }

  private pararSomAlarme(suspenderAudio = true): void {
    if (this.alarmeSomIntervalo !== null) {
      clearInterval(this.alarmeSomIntervalo);
      this.alarmeSomIntervalo = null;
    }
    if (this.alarmeSomTimeout !== null) {
      clearTimeout(this.alarmeSomTimeout);
      this.alarmeSomTimeout = null;
    }
    if (suspenderAudio && this.audioContext?.state === 'running') {
      void this.audioContext.suspend();
    }
  }

  private formatarDuracaoAlarme(totalSegundos: number): string {
    const totalMinutos = Math.floor(totalSegundos / 60);
    const horas = Math.floor(totalMinutos / 60);
    const minutos = totalMinutos % 60;
    if (!horas) return `${minutos} min`;
    if (!minutos) return `${horas} h`;
    return `${horas} h ${minutos} min`;
  }

  private restaurarTituloNavegador(): void {
    if (isPlatformBrowser(this.platformId)) {
      document.title = this.tituloOriginal;
    }
  }

  private pararIntervaloCronometro(): void {
    if (this.cronometroIntervalo !== null) {
      clearInterval(this.cronometroIntervalo);
      this.cronometroIntervalo = null;
    }
  }

  // Adicione este método dentro da classe RegistroListaComponent
  cadastrarAssuntoRapido(inputElement: HTMLInputElement): void {
    const nomeAssunto = inputElement.value.trim();
    const materiaFormValue = this.validateForm.get('materia')?.value;

    if (!nomeAssunto || this.criandoAssunto) {
      return;
    }

    const materiaId =
      materiaFormValue && typeof materiaFormValue === 'object'
        ? materiaFormValue.id
        : materiaFormValue;

    if (!materiaId) {
      this.message.warning('Selecione uma matéria antes de criar o assunto.');
      return;
    }

    const planejamentoId = Number(this.validateForm.get('planejamento')?.value);
    const planejamentoMateriaId = Number(this.validateForm.get('planejamentoMateria')?.value);
    if (planejamentoId && !planejamentoMateriaId) {
      this.message.warning('Selecione a matéria do planejamento antes de criar o assunto.');
      return;
    }

    this.criandoAssunto = true;
    this.cdr.detectChanges();
    this.registroService.listarAssuntosPorMateria(materiaId).pipe(
      switchMap(assuntosExistentes => {
        this.listaAssuntos = assuntosExistentes;
        const assuntoExistente = assuntosExistentes.find(
          assunto => this.nomeComparavel(assunto.nome) === this.nomeComparavel(nomeAssunto),
        );
        const itemExistente = assuntoExistente && planejamentoId
          ? this.listaAssuntosPlanejamento.find(item => item.assuntoId === assuntoExistente.id)
          : undefined;

        if (assuntoExistente && itemExistente) {
          return of({
            assuntoSalvo: assuntoExistente,
            item: itemExistente,
            jaExistia: true,
            jaVinculado: true,
          });
        }

        const assunto$ = assuntoExistente
          ? of(assuntoExistente)
          : this.registroService.criarAssunto({ nome: nomeAssunto, materiaId });

        return assunto$.pipe(switchMap(assuntoSalvo => {
          if (!planejamentoId) {
            return of({
              assuntoSalvo,
              item: null as PlanejamentoAssuntoOpcao | null,
              jaExistia: !!assuntoExistente,
              jaVinculado: false,
            });
          }

          return this.planejamentoService.adicionarGrupo(
            planejamentoId,
            planejamentoMateriaId,
            { tipo: 'ASSUNTO' },
          ).pipe(
            switchMap(grupo => this.planejamentoService.adicionarItem(
              planejamentoId,
              planejamentoMateriaId,
              grupo.id!,
              { assuntoId: assuntoSalvo.id! },
            ).pipe(map(item => ({
              assuntoSalvo,
              item: {
                itemId: item.id!,
                assuntoId: assuntoSalvo.id!,
                assuntoNome: assuntoSalvo.nome,
                grupoId: grupo.id!,
                grupoNome: grupo.nome,
              } satisfies PlanejamentoAssuntoOpcao,
              jaExistia: !!assuntoExistente,
              jaVinculado: false,
            })))),
          );
        }));
      }),
      finalize(() => {
        this.criandoAssunto = false;
        this.cdr.detectChanges();
      }),
    ).subscribe({
      next: ({ assuntoSalvo, item, jaExistia, jaVinculado }) => {
        if (!this.listaAssuntos.some(assunto => assunto.id === assuntoSalvo.id)) {
          this.listaAssuntos = [...this.listaAssuntos, assuntoSalvo];
        }

        if (item) {
          if (!this.listaAssuntosPlanejamento.some(opcao => opcao.itemId === item.itemId)) {
            this.listaAssuntosPlanejamento = [...this.listaAssuntosPlanejamento, item];
          }
          this.validateForm.get('planejamentoGrupoAssuntoItem')?.setValue(item.itemId);
        } else {
          this.validateForm.get('assunto')?.setValue(assuntoSalvo.id);
        }

        inputElement.value = '';
        const mensagem = jaVinculado
          ? 'Este assunto já estava no planejamento e foi selecionado.'
          : planejamentoId && jaExistia
            ? 'Assunto existente reaproveitado e adicionado ao planejamento.'
            : planejamentoId
              ? 'Assunto criado e adicionado ao planejamento.'
              : jaExistia
                ? 'Assunto existente selecionado.'
                : 'Assunto criado com sucesso.';
        this.message.success(mensagem);
        if (planejamentoId) this.modalAssuntoPlanejamentoAberto = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao cadastrar assunto rápido:', err);
        this.message.error(
          err?.status === 409
            ? 'Já existe um assunto com esse nome nesta matéria.'
            : 'Não foi possível criar o assunto.',
        );
      },
    });
  }

  cadastrarMateriaRapida(inputElement: HTMLInputElement): void {
    const nomeMateria = inputElement.value.trim();

    if (!nomeMateria || this.criandoMateria) {
      return;
    }

    this.criandoMateria = true;
    this.cdr.detectChanges();
    const planejamentoId = Number(this.validateForm.get('planejamento')?.value);
    this.materiaService.listarTodas(true).pipe(
      switchMap(materiasExistentes => {
        this.mesclarMaterias(materiasExistentes);
        const materiaExistente = materiasExistentes.find(
          materia => this.nomeComparavel(materia.nome) === this.nomeComparavel(nomeMateria),
        );
        const materiaPlanejadaExistente = materiaExistente && planejamentoId
          ? this.listaMateriasPlanejadas.find(item => item.materia.id === materiaExistente.id)
          : undefined;

        if (materiaExistente && materiaPlanejadaExistente) {
          return of({
            materiaSalva: materiaExistente,
            materiaPlanejada: materiaPlanejadaExistente,
            jaExistia: true,
            jaVinculada: true,
          });
        }

        const materia$ = materiaExistente
          ? of(materiaExistente)
          : this.materiaService.criar({ nome: nomeMateria });

        return materia$.pipe(switchMap(materiaSalva => {
          if (!planejamentoId) {
            return of({
              materiaSalva,
              materiaPlanejada: null as PlanejamentoMateria | null,
              jaExistia: !!materiaExistente,
              jaVinculada: false,
            });
          }
          return this.planejamentoService.adicionarMateria(
            planejamentoId,
            { materiaId: materiaSalva.id! },
          ).pipe(map(materiaPlanejada => ({
            materiaSalva,
            materiaPlanejada,
            jaExistia: !!materiaExistente,
            jaVinculada: false,
          })));
        }));
      }),
      finalize(() => {
        this.criandoMateria = false;
        this.cdr.detectChanges();
      }),
    ).subscribe({
      next: ({ materiaSalva, materiaPlanejada, jaExistia, jaVinculada }) => {
        this.mesclarMaterias([materiaSalva]);

        if (materiaPlanejada) {
          if (!this.listaMateriasPlanejadas.some(item => item.id === materiaPlanejada.id)) {
            this.listaMateriasPlanejadas = [...this.listaMateriasPlanejadas, materiaPlanejada];
          }
          this.validateForm.get('planejamentoMateria')?.setValue(materiaPlanejada.id);
        } else {
          this.validateForm.get('materia')?.setValue(materiaSalva.id);
        }

        inputElement.value = '';
        const mensagem = jaVinculada
          ? 'Esta matéria já estava no planejamento e foi selecionada.'
          : planejamentoId && jaExistia
            ? 'Matéria existente reaproveitada e adicionada ao planejamento.'
            : planejamentoId
              ? 'Matéria criada e adicionada ao planejamento.'
              : jaExistia
                ? 'Matéria existente selecionada.'
                : 'Matéria criada com sucesso.';
        this.message.success(mensagem);
        if (planejamentoId) this.modalMateriaPlanejamentoAberto = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao cadastrar matéria rápida:', err);
        this.message.error(
          err?.status === 409
            ? 'Já existe uma matéria com esse nome.'
            : 'Não foi possível criar a matéria.',
        );
      },
    });
  }

  abrirModalMateriaPlanejamento(): void {
    this.materiaGlobalSelecionadaId = undefined;
    this.modalMateriaPlanejamentoAberto = true;
    this.carregandoMateriasGlobais = true;
    this.cdr.detectChanges();
    this.materiaService.listarTodas(true).pipe(finalize(() => {
      this.carregandoMateriasGlobais = false;
      this.cdr.markForCheck();
      this.cdr.detectChanges();
    })).subscribe({
      next: materias => {
        this.mesclarMaterias(materias);
        this.cdr.detectChanges();
      },
      error: () => this.message.error('Não foi possível carregar as matérias cadastradas.'),
    });
  }

  adicionarMateriaExistenteAoPlanejamento(): void {
    const planejamentoId = Number(this.validateForm.get('planejamento')?.value);
    const materia = this.listaMaterias.find(
      item => item.id === this.materiaGlobalSelecionadaId,
    );
    if (!planejamentoId || !materia?.id || this.criandoMateria) return;

    this.criandoMateria = true;
    this.planejamentoService.adicionarMateria(
      planejamentoId,
      { materiaId: materia.id },
    ).pipe(finalize(() => {
      this.criandoMateria = false;
      this.cdr.detectChanges();
    })).subscribe({
      next: materiaPlanejada => {
        this.listaMateriasPlanejadas = [...this.listaMateriasPlanejadas, materiaPlanejada];
        this.validateForm.get('planejamentoMateria')?.setValue(materiaPlanejada.id);
        this.modalMateriaPlanejamentoAberto = false;
        this.materiaGlobalSelecionadaId = undefined;
        this.criandoMateria = false;
        this.message.success('Matéria existente adicionada ao planejamento.');
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      },
      error: erro => this.message.error(
        erro?.status === 409
          ? 'Esta matéria já pertence ao planejamento.'
          : 'Não foi possível adicionar a matéria ao planejamento.',
      ),
    });
  }

  abrirModalAssuntoPlanejamento(): void {
    const materiaId = Number(this.validateForm.get('materia')?.value);
    if (!materiaId) {
      this.message.warning('Selecione a matéria do planejamento primeiro.');
      return;
    }

    this.assuntoGlobalSelecionadoId = undefined;
    this.modalAssuntoPlanejamentoAberto = true;
    this.carregandoAssuntosGlobais = true;
    this.cdr.detectChanges();
    this.registroService.listarAssuntosPorMateria(materiaId).pipe(finalize(() => {
      this.carregandoAssuntosGlobais = false;
      this.cdr.markForCheck();
      this.cdr.detectChanges();
    })).subscribe({
      next: assuntos => {
        this.listaAssuntos = assuntos;
        this.cdr.detectChanges();
      },
      error: () => this.message.error('Não foi possível carregar os assuntos cadastrados.'),
    });
  }

  adicionarAssuntoExistenteAoPlanejamento(): void {
    const planejamentoId = Number(this.validateForm.get('planejamento')?.value);
    const planejamentoMateriaId = Number(this.validateForm.get('planejamentoMateria')?.value);
    const assunto = this.listaAssuntos.find(
      item => item.id === this.assuntoGlobalSelecionadoId,
    );
    if (!planejamentoId || !planejamentoMateriaId || !assunto?.id || this.criandoAssunto) return;

    this.criandoAssunto = true;
    this.planejamentoService.adicionarGrupo(
      planejamentoId,
      planejamentoMateriaId,
      { tipo: 'ASSUNTO' },
    ).pipe(
      switchMap(grupo => this.planejamentoService.adicionarItem(
        planejamentoId,
        planejamentoMateriaId,
        grupo.id!,
        { assuntoId: assunto.id! },
      ).pipe(map(item => ({ grupo, item })))),
      finalize(() => {
        this.criandoAssunto = false;
        this.cdr.detectChanges();
      }),
    ).subscribe({
      next: ({ grupo, item }) => {
        const opcao: PlanejamentoAssuntoOpcao = {
          itemId: item.id!,
          assuntoId: assunto.id!,
          assuntoNome: assunto.nome,
          grupoId: grupo.id!,
          grupoNome: grupo.nome,
        };
        this.listaAssuntosPlanejamento = [...this.listaAssuntosPlanejamento, opcao];
        this.validateForm.get('planejamentoGrupoAssuntoItem')?.setValue(opcao.itemId);
        this.modalAssuntoPlanejamentoAberto = false;
        this.assuntoGlobalSelecionadoId = undefined;
        this.criandoAssunto = false;
        this.message.success('Assunto existente adicionado ao planejamento.');
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      },
      error: erro => this.message.error(
        erro?.status === 409
          ? 'Este assunto já pertence à matéria do planejamento.'
          : 'Não foi possível adicionar o assunto ao planejamento.',
      ),
    });
  }

  abrirModalMaterial(): void {
    const itemId = Number(this.validateForm.get('planejamentoGrupoAssuntoItem')?.value);
    const planejamentoMateriaId = Number(this.validateForm.get('planejamentoMateria')?.value);
    this.escopoNovoMaterial = itemId
      ? 'ASSUNTO'
      : planejamentoMateriaId ? 'MATERIA' : 'PLANEJAMENTO';
    this.novoMaterialForm.reset();
    this.modalMaterialAberto = true;
  }

  cadastrarMaterialDoRegistro(): void {
    if (this.novoMaterialForm.invalid || this.salvandoMaterial) {
      this.novoMaterialForm.markAllAsTouched();
      return;
    }

    const valor = this.novoMaterialForm.getRawValue();
    const dados: MaterialRequest = {
      tipoMaterialId: valor.tipoMaterialId!,
      nome: valor.nome!.trim(),
      link: valor.link?.trim() || null,
      descricao: valor.descricao?.trim() || null,
    };
    const planejamentoId = Number(this.validateForm.get('planejamento')?.value);
    const planejamentoMateriaId = Number(this.validateForm.get('planejamentoMateria')?.value);
    const itemId = Number(this.validateForm.get('planejamentoGrupoAssuntoItem')?.value);

    if (planejamentoId && (this.escopoNovoMaterial !== 'PLANEJAMENTO' && !planejamentoMateriaId
      || this.escopoNovoMaterial === 'ASSUNTO' && !itemId)) {
      this.message.warning('Selecione a matéria e o assunto correspondentes à classificação escolhida.');
      return;
    }

    this.salvandoMaterial = true;
    this.materialService.criar(dados).subscribe({
      next: material => {
        if (!planejamentoId) {
          this.finalizarCadastroMaterial(material, 'Material cadastrado e selecionado.');
          return;
        }

        const tipoRegistroId = Number(this.validateForm.get('tipoRegistro')?.value) || null;
        const vinculo$ = this.escopoNovoMaterial === 'PLANEJAMENTO'
          ? this.planejamentoService.vincularMaterialNoPlanejamento(planejamentoId, material.id!, tipoRegistroId)
          : this.escopoNovoMaterial === 'MATERIA'
            ? this.planejamentoService.vincularMaterialNaMateria(planejamentoId, planejamentoMateriaId, material.id!, tipoRegistroId)
            : this.planejamentoService.vincularMaterialNoAssunto(planejamentoId, planejamentoMateriaId, itemId, material.id!, tipoRegistroId);
        vinculo$.subscribe({
          next: () => this.finalizarCadastroMaterial(
            material,
            `Material cadastrado e vinculado a ${this.escopoNovoMaterial === 'PLANEJAMENTO' ? 'Global' : this.escopoNovoMaterial === 'MATERIA' ? 'Matéria' : 'Assunto'}.`,
          ),
          error: () => {
            this.salvandoMaterial = false;
            this.message.error(
              'O material foi cadastrado na biblioteca, mas não pôde ser vinculado ao assunto.',
            );
            this.cdr.detectChanges();
          },
        });
      },
      error: () => {
        this.salvandoMaterial = false;
        this.message.error('Não foi possível cadastrar o material.');
        this.cdr.detectChanges();
      },
    });
  }

  private finalizarCadastroMaterial(material: Material, mensagem: string): void {
    this.bibliotecaMateriais = [...this.bibliotecaMateriais, material];
    this.listaMateriais = [...this.listaMateriais, material];
    this.validateForm.get('material')?.setValue(material.id);
    this.salvandoMaterial = false;
    this.modalMaterialAberto = false;
    this.novoMaterialForm.reset();
    this.message.success(mensagem);
    this.cdr.detectChanges();
  }

  private nomeComparavel(nome: string): string {
    return nome
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLocaleLowerCase('pt-BR');
  }

}
