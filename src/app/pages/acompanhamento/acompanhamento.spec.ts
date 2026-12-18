import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { RegistroService } from '../../services/registro.service';
import { AcompanhamentoComponent } from './acompanhamento';
import { StudyCalendarComponent } from '../../shared/study-calendar/study-calendar';

describe('AcompanhamentoComponent', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 18, 12));
    await TestBed.configureTestingModule({
      imports: [AcompanhamentoComponent],
      providers: [
        provideRouter([]),
        {
          provide: RegistroService,
          useValue: {
            listarRecentes: () => of([
              {
                id: 1,
                materia: { id: 1, nome: 'Português' },
                assunto: { id: 1, nome: 'Interpretação' },
                tipoRegistro: { id: 1, nome: 'Questões' },
                questoesFeitas: 20,
                questoesAcertadas: 15,
                dataEstudo: '2026-11-17',
                horarioInicio: '08:00:00',
                tempoEstudado: '01:30:00'
              },
              {
                id: 2,
                materia: { id: 2, nome: 'Direito' },
                assunto: { id: 2, nome: 'Constitucional' },
                tipoRegistro: { id: 2, nome: 'Teoria' },
                questoesFeitas: 0,
                questoesAcertadas: 0,
                dataEstudo: '2026-10-17',
                horarioInicio: '10:00:00',
                tempoEstudado: '01:00:00'
              }
            ]),
            listarTodos: () => of([])
          }
        }
      ]
    }).compileComponents();
  });

  afterEach(() => vi.useRealTimers());

  it('deve resumir os registros de estudo', () => {
    const fixture = TestBed.createComponent(AcompanhamentoComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.totalMinutos).toBe(90);
    expect(component.totalQuestoes).toBe(20);
    expect(component.percentualAcertos).toBe(75);
    expect(component.totalMaterias).toBe(1);
    expect(component.materias[0].percentualTotal).toBe(100);
    expect(component.dias.flatMap(dia => dia.segmentos).some(segmento => segmento.nome === 'Português')).toBe(true);
    expect(component.rotuloPeriodo).toBe('16/11/2026 a 22/11/2026');
    expect(fixture.nativeElement.textContent).toContain('Desempenho acumulado');
  });

  it('deve exibir e navegar pelo calendário com o resumo diário', async () => {
    const fixture = TestBed.createComponent(AcompanhamentoComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const botoes = fixture.nativeElement.querySelectorAll('.tracking-tabs button') as NodeListOf<HTMLButtonElement>;

    botoes[3].click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.rotuloMesCalendario).toBe('Novembro de 2026');
    expect(component.diasCalendario).toHaveLength(35);
    expect(component.diasCalendario.find(dia => dia.data === '2026-11-17')).toMatchObject({
      quantidade: 1,
      minutos: 90,
      mesAtual: true
    });
    expect(fixture.nativeElement.querySelectorAll('.calendar-day')).toHaveLength(35);
    expect(fixture.nativeElement.textContent).toContain('1 ativ.');

    const diaComEstudo = fixture.nativeElement.querySelector('.calendar-day.has-study') as HTMLElement;
    diaComEstudo.click();
    fixture.detectChanges();
    const calendario = fixture.debugElement.query(By.directive(StudyCalendarComponent)).componentInstance as StudyCalendarComponent;
    expect(calendario.modalAtividadesVisivel).toBe(true);
    expect(calendario.tituloDiaSelecionado).toBe('17/11/2026');
    expect(calendario.diaSelecionado?.registros[0].assunto?.nome).toBe('Interpretação');

    component.navegarMesCalendario(-1);

    expect(component.rotuloMesCalendario).toBe('Outubro de 2026');
    expect(component.diasCalendario.find(dia => dia.data === '2026-10-17')).toMatchObject({
      quantidade: 1,
      minutos: 60,
      mesAtual: true
    });
  });

  it('deve recalcular os indicadores ao trocar o intervalo', () => {
    const fixture = TestBed.createComponent(AcompanhamentoComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.selecionarPeriodo('total');
    expect(component.registros.length).toBe(2);
    expect(component.totalMinutos).toBe(150);

    component.inicioPersonalizado = '2026-10-01';
    component.fimPersonalizado = '2026-10-31';
    component.periodoAtivo = 'personalizado';
    component.aplicarPeriodoPersonalizado();

    expect(component.registros.length).toBe(1);
    expect(component.registros[0].materia?.nome).toBe('Direito');
    expect(component.rotuloPeriodo).toBe('01/10/2026 a 31/10/2026');
  });

  it('deve analisar hoje e apresentar o desempenho dos últimos 12 dias', async () => {
    const fixture = TestBed.createComponent(AcompanhamentoComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance;
    component.todosRegistros = [
      ...component.todosRegistros,
      {
        id: 3,
        materia: { id: 1, nome: 'Português' },
        questoesFeitas: 10,
        questoesAcertadas: 8,
        dataEstudo: '2026-11-18',
        horarioInicio: '12:00:00',
        tempoEstudado: '00:30:00'
      }
    ];

    const botaoHoje = fixture.nativeElement.querySelector('.period-presets button') as HTMLButtonElement;
    botaoHoje.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.rotuloPeriodo).toBe('Hoje, 18/11/2026');
    expect(component.registros).toHaveLength(1);
    expect(component.graficoDesempenhoDiario).toBe(true);
    expect(component.semanasDesempenho).toHaveLength(12);
    expect(component.semanasDesempenho.at(-1)).toMatchObject({ rotulo: '18/11', percentual: 80, questoes: 10 });
    expect(fixture.nativeElement.textContent).toContain('Desempenho por dia');
    expect(fixture.nativeElement.textContent).toContain('incluindo hoje');
  });
});
