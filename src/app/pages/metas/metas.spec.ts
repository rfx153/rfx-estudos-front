import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { MateriaService } from '../../services/materia.service';
import { MetaDiariaService } from '../../services/meta-diaria.service';
import { MetaMateriaService } from '../../services/meta-materia.service';
import { MetaMensalService } from '../../services/meta-mensal.service';
import { MetaSemanalService } from '../../services/meta-semanal.service';
import { PerfilService } from '../../services/perfil.service';
import { MetasComponent } from './metas';

describe('MetasComponent', () => {
  const criarMetaDiaria = vi.fn((payload: { data: string }) => of({ id: 10, ...payload }));
  const categorias = [{ id: 1, nome: 'Concurso' }];

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 23, 12));
    criarMetaDiaria.mockClear();

    await TestBed.configureTestingModule({
      imports: [MetasComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MateriaService, useValue: { listarTodas: () => of([]) } },
        { provide: MetaMateriaService, useValue: { resumir: () => of([]) } },
        {
          provide: MetaDiariaService,
          useValue: {
            resumir: () => of([]),
            criar: criarMetaDiaria,
            atualizar: () => of({}),
            excluir: () => of(undefined),
          },
        },
        { provide: MetaSemanalService, useValue: { resumir: () => of([]) } },
        { provide: MetaMensalService, useValue: { resumir: () => of([]) } },
        {
          provide: PerfilService,
          useValue: {
            geral: false,
            categoriaId: 1,
            categorias: () => categorias,
            categoriaAtiva: () => ({ id: 1, nome: 'Concurso' }),
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.useRealTimers());

  it('calcula os limites dos períodos longos e navega sem perder o ano', () => {
    const component = TestBed.createComponent(MetasComponent).componentInstance;
    component.referenciaLonga = new Date(2026, 11, 23);
    component.mudarTipoMeta('TRIMESTRAL');
    expect(component.inicioConclusoes).toBe('2026-10-01');
    expect(component.fimConclusoes).toBe('2026-12-31');
    component.navegarLongo(1);
    expect(component.inicioConclusoes).toBe('2027-01-01');
    expect(component.fimConclusoes).toBe('2027-03-31');
    component.mudarTipoMeta('ANUAL');
    expect(component.inicioConclusoes).toBe('2027-01-01');
    expect(component.fimConclusoes).toBe('2027-12-31');
  });

  it('permite escolher o tipo ao criar uma meta mensal', () => {
    vi.useRealTimers();
    const fixture = TestBed.createComponent(MetasComponent);
    fixture.componentInstance.tipoMeta = 'MENSAL';
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.match(req => req.url.endsWith('/metas-conclusao') || req.url.endsWith('/metas-estrategicas') || req.url.endsWith('/metas-pessoais'))
      .forEach(req => req.flush([]));
    fixture.detectChanges();
    const pagina: HTMLElement = fixture.nativeElement;
    (pagina.querySelector('.nova-meta') as HTMLButtonElement).click();
    fixture.detectChanges();
    const botoes = Array.from(pagina.querySelectorAll('[role="dialog"] button'));
    expect(botoes.some(botao => botao.textContent?.includes('Meta quantitativa'))).toBe(true);
    const conclusao = botoes.find(botao => botao.textContent?.includes('Meta de conclusão')) as HTMLButtonElement;
    conclusao.click();
    fixture.detectChanges();
    expect(pagina.querySelector('#titulo-meta-conclusao')?.textContent).toContain('Nova meta de conclusão');
    fixture.componentInstance.metasConclusao?.fecharFormulario();
    fixture.detectChanges();
    (pagina.querySelector('.nova-meta') as HTMLButtonElement).click();
    fixture.detectChanges();
    const estrategica = Array.from(pagina.querySelectorAll('[role="dialog"] button'))
      .find(botao => botao.textContent?.includes('Meta estratégica')) as HTMLButtonElement;
    estrategica.click();
    fixture.detectChanges();
    expect(pagina.querySelector('#titulo-meta-estrategica')?.textContent).toContain('Nova meta estratégica');
    fixture.componentInstance.metasEstrategicas?.fechar();
    fixture.detectChanges();
    (pagina.querySelector('.nova-meta') as HTMLButtonElement).click();
    fixture.detectChanges();
    const pessoal = Array.from(pagina.querySelectorAll('[role="dialog"] button'))
      .find(botao => botao.textContent?.includes('Meta pessoal')) as HTMLButtonElement;
    pessoal.click();
    fixture.detectChanges();
    expect(pagina.querySelector('#titulo-meta-pessoal')?.textContent).toContain('Nova meta pessoal');
    fixture.destroy();
  });

  it('seleciona vários dias, avisa ao exceder a meta semanal e salva uma meta por dia', () => {
    const fixture = TestBed.createComponent(MetasComponent);
    const component = fixture.componentInstance;
    component.inicioDiarias = '2026-12-21';
    component.fimDiarias = '2026-12-27';
    component.metasDiarias = [{
      id: 1,
      categoriaId: 1,
      categoriaNome: 'Concurso',
      categoriaCor: '#2563eb',
      data: '2026-12-22',
      metaMinutos: 60,
      metaQuestoes: 20,
      metaPercentualAcertos: null,
      tempoRealizadoMinutos: 0,
      questoesRealizadas: 0,
      questoesAcertadas: 0,
      percentualAcertosRealizado: null,
    }];
    component.metaSemanalDasDiarias = {
      id: 2,
      categoriaId: 1,
      categoriaNome: 'Concurso',
      categoriaCor: '#2563eb',
      inicioSemana: '2026-12-21',
      metaMinutos: 180,
      metaQuestoes: 50,
      metaPercentualAcertos: null,
      tempoRealizadoMinutos: 0,
      questoesRealizadas: 0,
      questoesAcertadas: 0,
      percentualAcertosRealizado: null,
    };

    component.abrirCriacaoDiaria();
    component.alternarDataDiaria('2026-12-24');
    component.alternarDataDiaria('2026-12-22');
    component.formularioDiario.horas = 1.5;
    component.formularioDiario.questoes = 20;

    expect(component.datasDiariasSelecionadas).toEqual(['2026-12-23', '2026-12-24']);
    expect(component.avisoMetaSemanalDiaria).toEqual({
      totalMinutos: 240,
      metaMinutos: 180,
      totalQuestoes: 60,
      metaQuestoes: 50,
    });

    const componentInterno = component as unknown as { carregarMetasDiarias(): void };
    vi.spyOn(componentInterno, 'carregarMetasDiarias').mockImplementation(() => undefined);
    component.salvarDiaria();

    expect(criarMetaDiaria).toHaveBeenCalledTimes(2);
    expect(criarMetaDiaria.mock.calls.map(([payload]) => payload.data)).toEqual([
      '2026-12-23',
      '2026-12-24',
    ]);
    expect(component.modalDiariaAberto).toBe(false);
  });
});
