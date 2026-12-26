import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, Subject, throwError } from 'rxjs';

import { MetaDiariaService } from '../../services/meta-diaria.service';
import { RegistroService } from '../../services/registro.service';
import { PerfilService } from '../../services/perfil.service';
import { AuthService } from '../../services/auth.service';
import { TarefaDiariaService } from '../../services/tarefa-diaria.service';
import { MateriaService } from '../../services/materia.service';
import { MaterialService } from '../../services/material.service';
import { ProjetoService } from '../../services/projeto.service';
import { InicioComponent } from './inicio';
import { CategoriaService } from '../../services/categoria.service';
import { MetaSemanalService } from '../../services/meta-semanal.service';
import { MetaMensalService } from '../../services/meta-mensal.service';

describe('InicioComponent', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 3, 14));

    await TestBed.configureTestingModule({
      imports: [InicioComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        {
          provide: AuthService,
          useValue: {
            sessao: () => ({ username: 'maria', nome: 'Maria Silva', role: 'USER' }),
          },
        },
        {
          provide: PerfilService,
          useValue: {
            geral: false,
            categoriaId: 1,
            categorias: () => [{ id: 1, nome: 'CONCURSO', cor: '#2563EB' }],
            categoriaAtiva: () => ({ id: 1, nome: 'CONCURSO', cor: '#2563EB' }),
          },
        },
        {
          provide: TarefaDiariaService,
          useValue: {
            resumir: () => of({
              data: '2026-12-03', total: 0, concluidas: 0, pendentes: 0, tarefas: [],
            }),
            listarBlocos: () => of([]),
          },
        },
        { provide: MateriaService, useValue: { listarTodas: () => of([]) } },
        { provide: MaterialService, useValue: { listar: () => of([]) } },
        { provide: ProjetoService, useValue: { listarOpcoes: () => of([]) } },
        {
          provide: RegistroService,
          useValue: {
            listarHoje: () => of([
              {
                id: 1,
                materia: { id: 7, nome: 'Direito Administrativo' },
                assunto: { id: 10, nome: 'Licitações' },
                tipoRegistro: { id: 1, nome: 'Questões' },
                questoesFeitas: 10,
                questoesAcertadas: 7,
                dataEstudo: '2026-12-03',
                horarioInicio: '08:18:00',
                tempoEstudado: '00:31:00'
              },
              {
                id: 2,
                materia: { id: 7, nome: 'Direito Administrativo' },
                assunto: { id: 11, nome: 'Atos administrativos' },
                tipoRegistro: { id: 2, nome: 'Teoria' },
                questoesFeitas: 0,
                questoesAcertadas: 0,
                dataEstudo: '2026-12-03',
                horarioInicio: '10:00:00',
                tempoEstudado: '00:45:00'
              }
            ]),
            listarRecentes: () => of([])
          }
        },
        {
          provide: MetaDiariaService,
          useValue: { resumir: () => of([]) }
        }
      ]
    }).compileComponents();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('deve exibir cada registro como uma atividade separada, mesmo sendo da mesma matéria', () => {
    const fixture = TestBed.createComponent(InicioComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.materiasEstudadasHoje).toBe(1);
    expect(component.atividadesHoje).toHaveLength(2);
    expect(component.atividadesHoje.map(atividade => atividade.assunto)).toEqual([
      'Licitações',
      'Atos administrativos'
    ]);
    expect(fixture.nativeElement.querySelectorAll('.studied-item')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Início 08:18');
    expect(fixture.nativeElement.textContent).toContain('31 min');
  });

  it('deve usar os dados do usuário autenticado na saudação e no perfil', () => {
    const fixture = TestBed.createComponent(InicioComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.home-greeting').textContent.trim())
      .toBe('Boa tarde, Maria Silva.');

    fixture.nativeElement.querySelector('.profile-button').click();
    fixture.detectChanges();

    const perfil = fixture.nativeElement.querySelector('.profile-section');
    expect(perfil.textContent).toContain('Maria Silva');
    expect(perfil.textContent).toContain('Usuário: maria');
    expect(perfil.textContent).toContain('Estudante');
    expect(perfil.querySelector('.profile-avatar').textContent.trim()).toBe('MS');
  });

  it('libera tarefas e indicadores prontos sem esperar o restante do painel geral', () => {
    const resumo = new Subject<any[]>();
    const semanal = new Subject<any[]>();
    const historico = vi.fn(() => of([]));
    TestBed.overrideProvider(PerfilService, { useValue: {
      geral: true, categoriaId: null, categorias: () => [{ id: 1, nome: 'CONCURSO', cor: '#2563EB' }],
      categoriaAtiva: () => null,
    } });
    TestBed.overrideProvider(RegistroService, { useValue: {
      listarHoje: () => of([]), listarTodos: historico, resumirPainel: () => resumo,
    } });
    TestBed.overrideProvider(CategoriaService, { useValue: { listarTodas: () => of([{ id: 1, nome: 'CONCURSO', ativo: true, cor: '#2563EB' }]) } });
    TestBed.overrideProvider(MetaSemanalService, { useValue: { resumir: () => semanal } });
    TestBed.overrideProvider(MetaMensalService, { useValue: { resumir: () => of([]) } });
    TestBed.overrideProvider(ProjetoService, { useValue: { listar: () => of([]), listarOpcoes: () => of([]) } });
    const fixture = TestBed.createComponent(InicioComponent);
    fixture.detectChanges();
    const pagina: HTMLElement = fixture.nativeElement;
    expect(pagina.textContent).toContain('Tarefas de hoje');
    expect(pagina.textContent).toContain('Carregando tempo...');
    expect(pagina.textContent).toContain('Sem meta mensal definida');
    expect(pagina.querySelector('.ant-spin-spinning')).toBeNull();
    expect(historico).not.toHaveBeenCalled();
    resumo.next([{ categoriaId: 1, minutosSemana: 60, minutosMes: 120 }]); resumo.complete();
    fixture.detectChanges();
    expect(pagina.textContent).toContain('1h 00min');
    expect(pagina.textContent).toContain('2h 00min');
    expect(pagina.textContent).toContain('Carregando meta semanal...');
    semanal.next([]); semanal.complete(); fixture.detectChanges();
    expect(pagina.textContent).toContain('CONCURSO');
    expect(pagina.textContent).not.toContain('Carregando áreas...');
  });

  it('permite tentar novamente quando o resumo do painel falha', () => {
    const resumo = vi.fn().mockReturnValueOnce(throwError(() => new Error('indisponível')))
      .mockReturnValueOnce(of([{ categoriaId: 1, minutosSemana: 60, minutosMes: 120 }]));
    TestBed.overrideProvider(PerfilService, { useValue: {
      geral: true, categoriaId: null, categorias: () => [{ id: 1, nome: 'CONCURSO' }], categoriaAtiva: () => null,
    } });
    TestBed.overrideProvider(RegistroService, { useValue: { listarHoje: () => of([]), resumirPainel: resumo } });
    TestBed.overrideProvider(CategoriaService, { useValue: { listarTodas: () => of([{ id: 1, nome: 'CONCURSO', ativo: true, cor: '#2563EB' }]) } });
    TestBed.overrideProvider(MetaSemanalService, { useValue: { resumir: () => of([]) } });
    TestBed.overrideProvider(MetaMensalService, { useValue: { resumir: () => of([]) } });
    TestBed.overrideProvider(ProjetoService, { useValue: { listar: () => of([]), listarOpcoes: () => of([]) } });
    const fixture = TestBed.createComponent(InicioComponent); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Alguns dados não puderam ser carregados');
    fixture.componentInstance.tentarNovamentePainel(); fixture.detectChanges();
    expect(resumo).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('1h 00min');
    expect(fixture.nativeElement.textContent).not.toContain('Alguns dados não puderam ser carregados');
  });
});
