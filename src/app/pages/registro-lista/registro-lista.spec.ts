import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { registerLocaleData } from '@angular/common';
import pt from '@angular/common/locales/pt';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { provideNzI18n, pt_BR } from 'ng-zorro-antd/i18n';
import { provideNzNativeDateAdapter } from 'ng-zorro-antd/core/time';
import { NzModalService } from 'ng-zorro-antd/modal';

import { Material, MaterialService } from '../../services/material.service';
import { Materia, MateriaService } from '../../services/materia.service';
import { ProjetoService } from '../../services/projeto.service';
import {
  PlanejamentoDestinoRegistro,
  PlanejamentoService,
} from '../../services/planejamento.service';
import { Assunto, RegistroService } from '../../services/registro.service';
import { RegistroListaComponent } from './registro-lista';

registerLocaleData(pt);

describe('RegistroListaComponent', () => {
  let destinos$: Subject<PlanejamentoDestinoRegistro[]>;
  let criarMateria$: Subject<Materia>;
  let criarAssunto$: Subject<Assunto>;
  let criarMateria: ReturnType<typeof vi.fn>;
  let criarAssunto: ReturnType<typeof vi.fn>;
  let criarRegistro: ReturnType<typeof vi.fn>;
  let criarMaterial: ReturnType<typeof vi.fn>;
  let adicionarMateriaPlanejamento: ReturnType<typeof vi.fn>;
  let adicionarGrupoPlanejamento: ReturnType<typeof vi.fn>;
  let adicionarItemPlanejamento: ReturnType<typeof vi.fn>;
  let vincularMaterialNoAssunto: ReturnType<typeof vi.fn>;
  let criarDiscursiva: ReturnType<typeof vi.fn>;
  let criarEtapaMaterial: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    localStorage.removeItem('rfx-estudos:cronometro');
    history.replaceState({}, '');
    document.title = 'RFX Estudos';
    destinos$ = new Subject<PlanejamentoDestinoRegistro[]>();
    criarMateria$ = new Subject<Materia>();
    criarAssunto$ = new Subject<Assunto>();
    criarMateria = vi.fn(() => criarMateria$);
    criarAssunto = vi.fn(() => criarAssunto$);
    criarRegistro = vi.fn(payload => of({ id: 1, ...payload }));
    criarMaterial = vi.fn(() => of({
      id: 7,
      nome: 'Curso novo',
      tipoMaterial: { id: 1, nome: 'Curso' },
    } satisfies Material));
    adicionarMateriaPlanejamento = vi.fn((_planejamentoId, dados) => of({
      id: 10,
      materia: { id: dados.materiaId, nome: 'Português' },
    }));
    adicionarGrupoPlanejamento = vi.fn(() => of({ id: 20, tipo: 'ASSUNTO' as const }));
    adicionarItemPlanejamento = vi.fn(() => of({
      id: 30,
      assunto: { id: 2, nome: 'Interpretação' },
    }));
    vincularMaterialNoAssunto = vi.fn(() => of({}));
    criarDiscursiva = vi.fn((_planejamentoId, dados) => of({
      id: 77,
      planejamento: { id: 3, nome: 'Plano' },
      planejamentoMateria: {
        id: 10,
        materia: { id: 1, nome: 'Discursiva' },
      },
      tema: dados.tema,
      tipo: dados.tipo,
      notaMaxima: dados.notaMaxima,
    }));
    criarEtapaMaterial = vi.fn((_planejamentoId, _vinculoId, dados) => of({
      id: 91,
      materialItemId: dados.materialItemId,
      tipo: 'CAPITULO',
      nome: 'Capítulos 1 a 3',
      ordem: 1,
      concluida: false,
    }));
    await TestBed.configureTestingModule({
      imports: [RegistroListaComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        provideNzI18n(pt_BR),
        provideNzNativeDateAdapter({ locale: 'pt-BR', firstDayOfWeek: 1 }),
        NzModalService,
        {
          provide: MateriaService,
          useValue: { listarTodas: () => of([]), criar: criarMateria },
        },
        {
          provide: PlanejamentoService,
          useValue: {
            listarTodos: () => of([]),
            listarMaterias: () => of([]),
            listarAssuntosDaMateria: () => of([]),
            listarMateriaisDisponiveis: () => of([]),
            listarMateriaisDoPlanejamento: () => of([]),
            listarMateriaisDaMateria: () => of([{
              vinculoId: 11,
              material: { id: 5, nome: 'Resumo geral' },
              nivel: 'MATERIA',
              planejamentoMateriaId: 10,
              materiaNome: 'Português',
              tipoRegistro: { id: 4, nome: 'Revisão' },
              modo: 'APOIO',
              etapas: [],
              acompanhamentoPorEtapas: false,
            }]),
            listarMateriaisDoAssunto: () => of([{
              vinculoId: 12,
              material: { id: 6, nome: 'Lista de exercícios' },
              nivel: 'ASSUNTO',
              planejamentoMateriaId: 10,
              materiaNome: 'Português',
              itemId: 20,
              assuntoId: 2,
              assuntoNome: 'Interpretação',
              tipoRegistro: { id: 5, nome: 'Questões' },
              modo: 'APOIO',
              etapas: [],
              acompanhamentoPorEtapas: false,
            }]),
            listarDestinosRegistro: () => destinos$,
            adicionarMateria: adicionarMateriaPlanejamento,
            adicionarGrupo: adicionarGrupoPlanejamento,
            adicionarItem: adicionarItemPlanejamento,
            vincularMaterialNoAssunto,
            listarDiscursivas: () => of([]),
            criarDiscursiva,
            criarEtapaMaterial,
          },
        },
        {
          provide: MaterialService,
          useValue: {
            listar: () => of([]),
            listarTipos: () => of([{ id: 1, nome: 'Curso' }]),
            listarEstrutura: () => of([]),
            criar: criarMaterial,
          },
        },
        {
          provide: ProjetoService,
          useValue: { listar: () => of([]) },
        },
        {
          provide: RegistroService,
          useValue: {
            listarTiposRegistro: () => of([]),
            listarRecentes: () => of([]),
            listarAssuntosPorMateria: () => of([]),
            criarAssunto,
            criar: criarRegistro,
          },
        },
      ],
    }).compileComponents();
  });

  it('deve criar a tela de novo registro', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Novo registro de estudo');
    expect(fixture.nativeElement.textContent).not.toContain('Projeto relacionado');
  });

  it('deve exibir projeto relacionado somente para tarefa de projeto', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.listaTiposRegistro = [{
      id: 8,
      nome: 'Tarefa de projeto',
      codigo: 'TAREFA_PROJETO',
    }];

    component.validateForm.get('tipoRegistro')?.setValue(8);
    fixture.detectChanges();

    expect(component.ehRegistroTarefaProjeto).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Projeto relacionado');
  });

  it('deve iniciar o cronômetro sem pedir confirmação', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const confirmar = vi.spyOn((component as any).modal, 'confirm').mockReturnValue({} as any);

    component.iniciarCronometro();

    expect(confirmar).not.toHaveBeenCalled();
    expect(component.cronometroRodando).toBe(true);
    component.pausarCronometro();
  });

  it('deve restaurar o cronômetro em andamento ao voltar para a tela', () => {
    const agora = Date.now();
    localStorage.setItem('rfx-estudos:cronometro', JSON.stringify({
      acumuladoMs: 5000,
      inicioMs: agora - 3000,
      rodando: true,
      horarioInicioMs: agora - 8000,
    }));

    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.cronometroRodando).toBe(true);
    expect(component.cronometroSegundos).toBeGreaterThanOrEqual(8);
    expect(component.validateForm.get('tempoEstudado')?.value).toBeInstanceOf(Date);
    fixture.destroy();
  });

  it('deve permitir informar a duração em horas e minutos', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.atualizarDuracaoManual('horas', 1);
    component.atualizarDuracaoManual('minutos', 28);
    fixture.detectChanges();

    const tempo = component.validateForm.get('tempoEstudado')?.value as Date;
    expect(tempo.getHours()).toBe(1);
    expect(tempo.getMinutes()).toBe(28);
    expect(component.cronometroSegundos).toBe(5280);
    expect(component.tempoEstudadoResumo).toBe('1 h 28 min');
    expect(fixture.nativeElement.textContent).toContain('Total: 1 h 28 min');
  });

  it('deve somar tempo pelos atalhos rápidos', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.validateForm.patchValue({ tempoEstudado: null });

    component.adicionarTempoEstudado(30);
    component.adicionarTempoEstudado(15);

    expect(component.minutosTempoEstudado).toBe(45);
    expect(component.cronometroFormatado).toBe('00:45:00');
  });

  it('deve somar tempo de uma atividade recente e persistir o resultado', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const registros = Array.from({ length: 11 }, (_, i) => ({
      id: i, tempoEstudado: '00:30:12', dataEstudo: '2027-01-01',
      horarioInicio: '10:00:00', questoesFeitas: 0, questoesAcertadas: 0,
    }));
    const listar = vi.spyOn(TestBed.inject(RegistroService), 'listarRecentes').mockReturnValue(of(registros));
    component.atualizarDuracaoManual('minutos', 24);
    component.abrirAdicionarTempo();
    expect(listar).toHaveBeenCalledWith(10);
    expect(component.temposRecentes).toHaveLength(10);
    component.selecionarTempoRecente(registros[0]);
    component.adicionarTempoAoCronometro();
    expect(component.cronometroFormatado).toBe('00:54:12');
    expect((component.validateForm.get('tempoEstudado')?.value as Date).getSeconds()).toBe(12);
    expect(JSON.parse(localStorage.getItem('rfx-estudos:cronometro')!).acumuladoMs).toBe(3252000);
  });

  it('deve permitir alarme ao atingir um tempo do cronômetro', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.validateForm.get('tempoEstudado')?.setValue(null);
    component.atualizarDuracaoManual('minutos', 54);
    component.abrirModalAlarme();
    component.alarmePorMeta = true;
    component.alarmeHoras = 1;
    component.alarmeMinutos = 0;
    vi.spyOn(component as any, 'prepararAudioAlarme').mockImplementation(() => {});
    component.definirAlarme();
    expect(component.alarmeMetaSegundos).toBe(3600);
    expect(component.alarmeRestanteFormatado).toBe('00:06:00');
  });

  it('deve adicionar tempo recente à sessão e continuar contando a partir dele', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const registro = { tempoEstudado: '00:30:12', dataEstudo: '2027-01-01', horarioInicio: '10:00:00', questoesFeitas: 0, questoesAcertadas: 0 };
    vi.spyOn(TestBed.inject(RegistroService), 'listarRecentes').mockReturnValue(of([registro]));
    component.abrirAdicionarTempo(true);
    component.selecionarTempoRecente(registro);
    component.adicionarTempoAoCronometro();
    expect(component.sessaoEstudoFormatada).toBe('00:30:12');
    expect(component.cronometroSegundos).toBe(0);
    expect(component.sessaoEstudoIniciada).toBe(true);
    component.iniciarSessaoEstudo();
    expect(component.sessaoEstudoFormatada).toBe('00:30:12');
    component.pausarSessaoEstudo();
    component.abrirModalAlarme(true);
    component.alarmePorMeta = true;
    component.alarmeHoras = 1;
    component.alarmeMinutos = 0;
    vi.spyOn(component as any, 'prepararAudioAlarme').mockImplementation(() => {});
    component.definirAlarme();
    expect(component.sessaoAlarmeMetaSegundos).toBe(3600);
    fixture.destroy();
  });

  it('deve avisar uma única vez ao atingir a meta opcional de questões', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.validateForm.patchValue({ metaQuestoes: null, questoesFeitas: 0 }, { emitEvent: false });
    const avisar = vi.spyOn((component as any).message, 'success');

    component.validateForm.get('metaQuestoes')?.setValue(20);
    component.validateForm.get('questoesFeitas')?.setValue(19);
    expect(avisar).not.toHaveBeenCalled();

    component.validateForm.get('questoesFeitas')?.setValue(20);
    component.validateForm.get('questoesFeitas')?.setValue(25);

    expect(avisar).toHaveBeenCalledOnce();
    expect(avisar).toHaveBeenCalledWith(
      'Meta de 20 questões atingida! Você pode continuar se quiser.',
      { nzDuration: 5000 },
    );
    expect(component.metaQuestoesAtingida).toBe(true);
    expect(component.questoesFeitasAtual).toBe(25);
  });

  it('deve acompanhar a meta de acertos nas questões de todas as listas', () => {
    sessionStorage.removeItem('rfx-estudos:rascunho-novo-registro');
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.validateForm.get('metaPercentualAcertos')?.setValue(75);
    expect(component.metaPercentualAcertosAtingida).toBe(false);
    component.adicionarQuestao(true);
    component.adicionarQuestao(false);
    component.nomeNovaListaCorrecao = 'Lista';
    component.adicionarListaCorrecaoRapida();
    component.adicionarQuestaoNaLista(1, true);
    expect(component.percentualAcertosAtual).toBe(67);
    expect(component.metaPercentualAcertosAtingida).toBe(false);
    component.adicionarQuestaoNaLista(1, true);
    expect(component.percentualAcertosAtual).toBe(75);
    expect(component.metaPercentualAcertosAtingida).toBe(true);
    component.adicionarQuestao(false);
    expect(component.metaPercentualAcertosAtingida).toBe(false);
    expect(JSON.parse(sessionStorage.getItem('rfx-estudos:rascunho-novo-registro')!).valores.metaPercentualAcertos).toBe(75);
    fixture.destroy();
    sessionStorage.removeItem('rfx-estudos:rascunho-novo-registro');
  });

  it('deve pedir confirmação antes de zerar o cronômetro', () => {
    const agora = Date.now();
    localStorage.setItem('rfx-estudos:cronometro', JSON.stringify({
      acumuladoMs: 5000,
      inicioMs: null,
      rodando: false,
      horarioInicioMs: agora - 5000,
    }));
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const confirmar = vi.spyOn((component as any).modal, 'confirm').mockReturnValue({} as any);

    component.zerarCronometro();
    expect(confirmar).toHaveBeenCalledOnce();
    expect(component.cronometroSegundos).toBe(5);

    const opcoes = confirmar.mock.calls[0]![0] as any;
    const aoConfirmar = opcoes.nzOnOk as () => void;
    aoConfirmar();
    expect(component.cronometroSegundos).toBe(0);
    expect(localStorage.getItem('rfx-estudos:cronometro')).toBeNull();
  });

  it('deve continuar o cronômetro a partir do tempo salvo ao editar um registro', () => {
    history.replaceState({
      registroParaEditar: {
        id: 42,
        questoesFeitas: 0,
        questoesAcertadas: 0,
        dataEstudo: '2026-12-09',
        horarioInicio: '08:00:00',
        tempoEstudado: '01:02:03',
      },
    }, '');
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.modoEdicao).toBe(true);
    expect(component.tempoRegistroEditadoFormatado).toBe('01:02:03');
    expect(fixture.nativeElement.textContent).toContain('Continuar do tempo salvo (01:02:03)');

    component.continuarCronometroDoRegistro();

    expect(component.cronometroSegundos).toBe(3723);
    expect(component.cronometroRodando).toBe(true);
    expect(component.tempoRegistroCarregadoNoCronometro).toBe(true);
    expect(component.validateForm.get('tempoEstudado')?.value.getHours()).toBe(1);
    expect(component.validateForm.get('tempoEstudado')?.value.getMinutes()).toBe(2);
    fixture.destroy();
  });

  it('deve ocultar o relógio sem pausar e removê-lo do título da guia', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.iniciarCronometro();
    component.alarmeMetaSegundos = 600;
    expect(document.title).toContain('00:00:00');

    component.alternarVisibilidadeCronometro();
    fixture.detectChanges();

    expect(component.cronometroRodando).toBe(true);
    expect(component.cronometroVisivel).toBe(false);
    expect(document.title).toBe('RFX Estudos');
    expect(fixture.nativeElement.textContent).not.toContain('Alarme');
    expect(JSON.parse(localStorage.getItem('rfx-estudos:cronometro')!)).toMatchObject({ visivel: false });
    fixture.destroy();
  });

  it('deve disparar e limpar o alarme ao atingir o tempo configurado', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const abrirAviso = vi.spyOn((component as any).modal, 'warning').mockReturnValue({} as any);
    component.alarmeHoras = 0;
    component.alarmeMinutos = 1;

    component.definirAlarme();

    expect(component.alarmeMetaSegundos).toBe(60);
    component.cronometroSegundos = 60;
    (component as any).verificarAlarme();
    expect(component.alarmeMetaSegundos).toBeNull();
    expect(abrirAviso).toHaveBeenCalledWith(expect.objectContaining({
      nzTitle: 'Tempo esgotado!',
      nzOkText: 'Parar alarme',
      nzClosable: false,
      nzMaskClosable: false,
    }));
    fixture.destroy();
  });

  it('deve manter o alarme configurado antes de iniciar uma nova sessão', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.sessaoEstudoFinalizada = true;
    component.sessaoEstudoSegundos = 1200;
    component.abrirModalAlarme(true);
    component.alarmeHoras = 0;
    component.alarmeMinutos = 5;
    component.definirAlarme();

    expect(component.sessaoAlarmeRestanteFormatado).toBe('00:05:00');
    component.iniciarSessaoEstudo();
    expect(component.sessaoAlarmeMetaSegundos).toBe(300);
    fixture.destroy();
  });

  it('deve salvar um registro sem planejamento', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const agora = new Date();
    component.validateForm.patchValue(
      {
        planejamento: null,
        materia: 1,
        assunto: 2,
        tipoRegistro: 3,
        dataEstudo: agora,
        horarioInicio: agora,
        tempoEstudado: agora,
        metaQuestoes: 20,
        metaPercentualAcertos: 80,
      },
      { emitEvent: false },
    );

    component.submitForm();

    expect(criarRegistro).toHaveBeenCalledOnce();
    expect(criarRegistro.mock.calls[0][0]).toMatchObject({
      planejamento: null,
      materia: { id: 1 },
      assunto: { id: 2 },
    });
    expect(criarRegistro.mock.calls[0][0]).not.toHaveProperty('metaQuestoes');
    expect(criarRegistro.mock.calls[0][0]).not.toHaveProperty('metaPercentualAcertos');
  });

  it('deve configurar uma discursiva avulsa pelo modal sem exibir os detalhes na tela', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.listaTiposRegistro = [{ id: 5, nome: 'Discursiva', codigo: 'DISCURSIVA' }];
    component.validateForm.patchValue({ tipoRegistro: 5 }, { emitEvent: false });
    component.modoDiscursiva = true;
    component.novaDiscursivaForm.setValue({
      tipo: 'REDACAO',
      tema: 'Mobilidade urbana',
      enunciado: '',
      notaMaxima: 10,
    });

    component.salvarNovaDiscursiva();
    fixture.detectChanges();

    expect(component.validateForm.get('questaoDiscursiva')?.value).toBe(component.discursivaAvulsaId);
    expect(component.validateForm.get('temaDiscursiva')?.value).toBe('Mobilidade urbana');
    expect(fixture.nativeElement.textContent).not.toContain('Material utilizado');
    expect(fixture.nativeElement.textContent).not.toContain('Feedback da correção');
  });

  it('deve cadastrar a nova discursiva na matéria do planejamento e selecioná-la', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.listaTiposRegistro = [{ id: 5, nome: 'Discursiva', codigo: 'DISCURSIVA' }];
    component.validateForm.patchValue({ tipoRegistro: 5 }, { emitEvent: false });
    component.modoDiscursiva = true;
    component.listaMateriasPlanejadas = [{
      id: 10,
      materia: { id: 1, nome: 'Discursiva' },
    }];
    component.validateForm.patchValue(
      { planejamento: 3, planejamentoMateria: 10 },
      { emitEvent: false },
    );
    component.novaDiscursivaForm.setValue({
      tipo: 'ESTUDO_DE_CASO',
      tema: 'Responsabilidade civil do Estado',
      enunciado: 'Analise o caso apresentado.',
      notaMaxima: 10,
    });

    component.salvarNovaDiscursiva();

    expect(criarDiscursiva).toHaveBeenCalledWith(3, expect.objectContaining({
      planejamentoMateriaId: 10,
      tema: 'Responsabilidade civil do Estado',
      tipo: 'ESTUDO_DE_CASO',
    }));
    expect(component.validateForm.get('questaoDiscursiva')?.value).toBe(77);
    expect(component.validateForm.get('materia')?.value).toBe(1);
  });

  it('deve adicionar uma questão por vez e salvar os totais calculados', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const agora = new Date();
    component.validateForm.patchValue(
      {
        planejamento: null,
        materia: 1,
        assunto: 2,
        tipoRegistro: 3,
        dataEstudo: agora,
        horarioInicio: agora,
        tempoEstudado: agora,
      },
      { emitEvent: false },
    );

    [true, false, true, true, false].forEach(correta => component.adicionarQuestao(correta));

    expect(component.validateForm.get('questoesFeitas')?.value).toBe(5);
    expect(component.validateForm.get('questoesAcertadas')?.value).toBe(3);
    expect(component.questoes).toHaveLength(5);

    component.submitForm();

    expect(criarRegistro.mock.calls[0][0]).toMatchObject({
      questoesFeitas: 5,
      questoesAcertadas: 3,
    });
    expect(criarRegistro.mock.calls[0][0]).not.toHaveProperty('resultadosQuestoes');
  });

  it('recupera os totais ao abrir a correção de um registro e mantém as alterações ao reabrir', () => {
    history.replaceState({ registroParaEditar: {
      id: 42, questoesFeitas: 5, questoesAcertadas: 3,
      dataEstudo: '2026-12-09', horarioInicio: '08:00:00', tempoEstudado: '01:00:00',
    } }, '');
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.abrirCorrecaoRapida();
    expect(component.listasCorrecoesRapidas).toHaveLength(1);
    expect(component.questoes).toHaveLength(5);
    expect(component.totalQuestoesCorretas()).toBe(3);
    component.adicionarQuestaoNaLista(1, false);
    expect(component.validateForm.get('questoesFeitas')?.value).toBe(6);
    expect(component.validateForm.get('questoesAcertadas')?.value).toBe(3);

    component.questoesAbaAberta = false;
    component.abrirCorrecaoRapida();
    expect(component.questoes).toHaveLength(6);
    component.nomeNovaListaCorrecao = 'Outra lista';
    component.adicionarListaCorrecaoRapida();
    expect(component.validateForm.get('questoesFeitas')?.value).toBe(6);
    fixture.destroy();
  });

  it('registra questões sem lista e mantém os totais separados das listas nomeadas', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.nomeNovaListaCorrecao = 'Capítulo 1';
    component.adicionarListaCorrecaoRapida();
    component.adicionarQuestaoNaLista(1, true);
    component.adicionarQuestao(false);
    component.adicionarQuestao(true);

    expect(component.correcaoSemLista?.questoes).toEqual([{ correta: false }, { correta: true }]);
    expect(component.listasCorrecoesRapidas.find(lista => lista.id === 1)?.questoes).toEqual([{ correta: true }]);
    expect(component.validateForm.get('questoesFeitas')?.value).toBe(3);
    expect(component.validateForm.get('questoesAcertadas')?.value).toBe(2);
    component.removerQuestaoDaLista(0, 0);
    expect(component.validateForm.get('questoesFeitas')?.value).toBe(2);
    expect(component.validateForm.get('questoesAcertadas')?.value).toBe(2);
    fixture.destroy();
    sessionStorage.removeItem('rfx-estudos:rascunho-novo-registro');
  });

  it('deve remover uma questão e recalcular os totais', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.adicionarQuestao(true);
    component.adicionarQuestao(false);
    component.removerQuestao(0);

    expect(component.questoes).toEqual([{ correta: false }]);
    expect(component.validateForm.get('questoesFeitas')?.value).toBe(1);
    expect(component.validateForm.get('questoesAcertadas')?.value).toBe(0);
  });

  it('deve cadastrar e selecionar material em registro sem planejamento', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.novoMaterialForm.setValue({
      tipoMaterialId: 1,
      nome: 'Curso novo',
      link: 'https://example.com/curso',
      descricao: '',
    });

    component.cadastrarMaterialDoRegistro();

    expect(criarMaterial).toHaveBeenCalledOnce();
    expect(component.validateForm.get('material')?.value).toBe(7);
    expect(component.listaMateriais.some(material => material.id === 7)).toBe(true);
  });

  it('deve disponibilizar o link do material selecionado', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.listaMateriais = [{
      id: 9,
      nome: 'Documentação PostgreSQL',
      link: 'https://www.postgresql.org/docs/',
    }];
    component.validateForm.patchValue({ material: 9 });
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('.open-material-link') as HTMLAnchorElement;
    expect(component.materialSelecionado?.id).toBe(9);
    expect(link.href).toBe('https://www.postgresql.org/docs/');
    expect(link.target).toBe('_blank');
  });

  it('deve cadastrar, vincular e selecionar material em registro planejado', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.validateForm.patchValue(
      { planejamento: 3, planejamentoMateria: 10, planejamentoGrupoAssuntoItem: 20 },
      { emitEvent: false },
    );
    component.novoMaterialForm.setValue({
      tipoMaterialId: 1,
      nome: 'Curso novo',
      link: '',
      descricao: '',
    });

    component.cadastrarMaterialDoRegistro();

    expect(vincularMaterialNoAssunto).toHaveBeenCalledWith(3, 10, 20, 7, null);
    expect(component.validateForm.get('material')?.value).toBe(7);
  });

  it('deve abrir a biblioteca da matéria e do assunto com a classificação do vínculo', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.listaMateriasPlanejadas = [{
      id: 10,
      materia: { id: 1, nome: 'Português' },
    } as any];
    component.listaAssuntosPlanejamento = [{
      itemId: 20,
      assuntoId: 2,
      assuntoNome: 'Interpretação',
      grupoId: 30,
    }];
    component.validateForm.patchValue({
      planejamento: 3,
      planejamentoMateria: 10,
      planejamentoGrupoAssuntoItem: 20,
    }, { emitEvent: false });

    component.abrirBibliotecaContextual('PLANEJAMENTO');

    expect(component.modalBibliotecaContextualAberto).toBe(true);
    expect(component.vinculosBibliotecaContextual).toHaveLength(2);
    expect(component.vinculosBibliotecaContextual.map(item => item.tipoRegistro?.nome))
      .toEqual(['Questões', 'Revisão']);
  });

  it('deve salvar planejamento por material sem exigir assunto', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const agora = new Date();
    component.listaPlanejamentos = [{
      id: 3,
      nome: 'Plano por materiais',
      modoAcompanhamento: 'MATERIAIS',
    }];
    component.listaTiposRegistro = [{ id: 4, nome: 'Leitura' }];
    component.listaMateriasPlanejadas = [{
      id: 10,
      materia: { id: 1, nome: 'Português' },
    }];

    component.validateForm.get('planejamento')?.setValue(3);
    component.listaMateriasPlanejadas = [{
      id: 10,
      materia: { id: 1, nome: 'Português' },
    }];
    component.validateForm.get('planejamentoMateria')?.setValue(10);
    component.listaVinculosMateriaisPlanejamento = [{
      vinculoId: 50,
      material: { id: 7, nome: 'Curso completo' },
      nivel: 'MATERIA',
      planejamentoMateriaId: 10,
      materiaNome: 'Português',
      tipoRegistro: { id: 4, nome: 'Leitura' },
      modo: 'DIRECIONADO',
      etapas: [{ id: 60, nome: 'Módulo 1', ordem: 1, concluida: false }],
      acompanhamentoPorEtapas: true,
    }];
    component.validateForm.get('planejamentoMaterialEstudo')?.setValue(50);
    component.validateForm.patchValue({
      planejamentoMaterialEtapa: 60,
      tipoRegistro: 4,
      dataEstudo: agora,
      horarioInicio: agora,
      tempoEstudado: agora,
      concluido: true,
    });

    expect(component.registroDirecionadoAMaterial).toBe(true);
    expect(component.validateForm.get('assunto')?.hasError('required')).toBe(false);
    component.submitForm();

    expect(criarRegistro).toHaveBeenCalledWith(expect.objectContaining({
      planejamento: { id: 3 },
      planejamentoMateria: { id: 10 },
      planejamentoMaterialEstudo: { id: 50 },
      planejamentoMaterialEtapa: { id: 60 },
      material: { id: 7 },
      assunto: null,
      concluido: true,
    }));
  });

  it('deve cadastrar e selecionar uma etapa durante o registro do material', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.listaPlanejamentos = [{
      id: 3,
      nome: 'Plano por materiais',
      modoAcompanhamento: 'MATERIAIS',
    }];
    component.validateForm.patchValue({ planejamento: 3 }, { emitEvent: false });
    component.listaVinculosMateriaisPlanejamento = [{
      vinculoId: 50,
      material: { id: 7, nome: 'Curso completo' },
      nivel: 'MATERIA',
      planejamentoMateriaId: 10,
      materiaNome: 'Português',
      tipoRegistro: null,
      modo: 'DIRECIONADO',
      etapas: [],
      acompanhamentoPorEtapas: true,
    }];
    component.validateForm.patchValue(
      { planejamentoMaterialEstudo: 50 },
      { emitEvent: false },
    );
    component.estruturaMaterialSelecionado = [{
      id: 80,
      itemPaiId: null,
      tipo: 'CAPITULO',
      nome: 'Capítulos 1 a 3',
      ordem: 1,
      subetapas: [],
    }];
    component.novoMaterialItemId = 80;

    component.cadastrarEtapaNoMaterial();

    expect(criarEtapaMaterial).toHaveBeenCalledWith(3, 50, {
      materialItemId: 80,
      concluida: false,
    });
    expect(component.validateForm.get('planejamentoMaterialEtapa')?.value).toBe(91);
    expect(component.etapasMaterialSelecionado.map(etapa => etapa.nome))
      .toEqual(['Capítulos 1 a 3']);
  });

  it('deve exibir imediatamente a escolha quando houver destinos repetidos', async () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const agora = new Date();
    component.validateForm.patchValue(
      {
        materia: 1,
        assunto: 2,
        planejamento: 3,
        tipoRegistro: 4,
        dataEstudo: agora,
        horarioInicio: agora,
        tempoEstudado: agora,
      },
      { emitEvent: false },
    );

    component.submitForm();
    destinos$.next([
      {
        planejamentoMateriaId: 10,
        etapaId: 20,
        planejamentoNome: 'Plano',
        materiaNome: 'Português',
        materiaOrdem: 1,
      },
      {
        planejamentoMateriaId: 11,
        etapaId: 21,
        planejamentoNome: 'Plano',
        materiaNome: 'Português',
        materiaOrdem: 2,
      },
    ]);
    await fixture.whenStable();

    expect(component.modalDestinoAberto).toBe(true);
    expect(document.body.textContent).toContain('Escolha onde salvar no planejamento');
  });

  it('deve bloquear novos cliques enquanto cria uma matéria', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const input = document.createElement('input');
    input.value = 'Português';

    component.cadastrarMateriaRapida(input);
    component.cadastrarMateriaRapida(input);

    expect(component.criandoMateria).toBe(true);
    expect(criarMateria).toHaveBeenCalledOnce();

    criarMateria$.next({ id: 1, nome: 'Português' });
    criarMateria$.complete();
    expect(component.criandoMateria).toBe(false);
  });

  it('deve adicionar a nova matéria ao planejamento selecionado', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.validateForm.patchValue({ planejamento: 3 }, { emitEvent: false });
    const input = document.createElement('input');
    input.value = 'Português';

    component.cadastrarMateriaRapida(input);
    criarMateria$.next({ id: 1, nome: 'Português' });
    criarMateria$.complete();

    expect(adicionarMateriaPlanejamento).toHaveBeenCalledWith(3, { materiaId: 1 });
    expect(component.validateForm.get('planejamentoMateria')?.value).toBe(10);
  });

  it('deve reaproveitar matéria existente fora do planejamento', () => {
    const materiaService = TestBed.inject(MateriaService);
    vi.spyOn(materiaService, 'listarTodas').mockReturnValue(of([
      { id: 5, nome: 'Língua Portuguesa' },
    ]));
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.validateForm.patchValue({ planejamento: 3 }, { emitEvent: false });
    const input = document.createElement('input');
    input.value = ' lingua   portuguesa ';

    component.cadastrarMateriaRapida(input);

    expect(criarMateria).not.toHaveBeenCalled();
    expect(adicionarMateriaPlanejamento).toHaveBeenCalledWith(3, { materiaId: 5 });
    expect(component.validateForm.get('planejamentoMateria')?.value).toBe(10);
  });

  it('deve listar e adicionar matéria global ainda ausente do planejamento', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.listaMaterias = [
      { id: 5, nome: 'Português' },
      { id: 6, nome: 'Matemática' },
    ];
    component.listaMateriasPlanejadas = [
      { id: 50, materia: { id: 5, nome: 'Português' } },
    ];
    component.validateForm.patchValue({ planejamento: 3 }, { emitEvent: false });
    component.materiaGlobalSelecionadaId = 6;

    expect(component.materiasGlobaisDisponiveis.map(item => item.id)).toEqual([6]);
    component.adicionarMateriaExistenteAoPlanejamento();

    expect(adicionarMateriaPlanejamento).toHaveBeenCalledWith(3, { materiaId: 6 });
    expect(component.validateForm.get('planejamentoMateria')?.value).toBe(10);
  });

  it('deve bloquear novos cliques enquanto cria um assunto', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.validateForm.patchValue({ materia: 1 }, { emitEvent: false });
    const input = document.createElement('input');
    input.value = 'Interpretação';

    component.cadastrarAssuntoRapido(input);
    component.cadastrarAssuntoRapido(input);

    expect(component.criandoAssunto).toBe(true);
    expect(criarAssunto).toHaveBeenCalledOnce();

    criarAssunto$.next({ id: 2, nome: 'Interpretação' });
    criarAssunto$.complete();
    expect(component.criandoAssunto).toBe(false);
  });

  it('deve adicionar o novo assunto à matéria do planejamento', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.validateForm.patchValue(
      { planejamento: 3, planejamentoMateria: 10, materia: 1 },
      { emitEvent: false },
    );
    const input = document.createElement('input');
    input.value = 'Interpretação';

    component.cadastrarAssuntoRapido(input);
    criarAssunto$.next({ id: 2, nome: 'Interpretação' });
    criarAssunto$.complete();

    expect(adicionarGrupoPlanejamento).toHaveBeenCalledWith(3, 10, { tipo: 'ASSUNTO' });
    expect(adicionarItemPlanejamento).toHaveBeenCalledWith(3, 10, 20, { assuntoId: 2 });
    expect(component.validateForm.get('planejamentoGrupoAssuntoItem')?.value).toBe(30);
  });

  it('deve reaproveitar assunto existente fora do planejamento', () => {
    const registroService = TestBed.inject(RegistroService);
    vi.spyOn(registroService, 'listarAssuntosPorMateria').mockReturnValue(of([
      { id: 8, nome: 'Interpretação de Texto' },
    ]));
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.validateForm.patchValue(
      { planejamento: 3, planejamentoMateria: 10, materia: 1 },
      { emitEvent: false },
    );
    const input = document.createElement('input');
    input.value = 'interpretacao de texto';

    component.cadastrarAssuntoRapido(input);

    expect(criarAssunto).not.toHaveBeenCalled();
    expect(adicionarItemPlanejamento).toHaveBeenCalledWith(3, 10, 20, { assuntoId: 8 });
    expect(component.validateForm.get('planejamentoGrupoAssuntoItem')?.value).toBe(30);
  });

  it('deve listar e adicionar assunto global ainda ausente do planejamento', () => {
    const fixture = TestBed.createComponent(RegistroListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.listaAssuntos = [
      { id: 8, nome: 'Interpretação' },
      { id: 9, nome: 'Crase' },
    ];
    component.listaAssuntosPlanejamento = [{
      itemId: 80,
      assuntoId: 8,
      assuntoNome: 'Interpretação',
      grupoId: 70,
    }];
    component.validateForm.patchValue(
      { planejamento: 3, planejamentoMateria: 10, materia: 1 },
      { emitEvent: false },
    );
    component.assuntoGlobalSelecionadoId = 9;

    expect(component.assuntosGlobaisDisponiveis.map(item => item.id)).toEqual([9]);
    component.adicionarAssuntoExistenteAoPlanejamento();

    expect(adicionarItemPlanejamento).toHaveBeenCalledWith(3, 10, 20, { assuntoId: 9 });
    expect(component.validateForm.get('planejamentoGrupoAssuntoItem')?.value).toBe(30);
  });
});
