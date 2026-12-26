import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';

import { MateriaService } from '../../../services/materia.service';
import { MaterialService } from '../../../services/material.service';
import { ProjetoService } from '../../../services/projeto.service';
import { PerfilService } from '../../../services/perfil.service';
import { TarefaDiariaService } from '../../../services/tarefa-diaria.service';
import { TarefasDiariasComponent } from './tarefas-diarias';

describe('TarefasDiariasComponent', () => {
  const categorias = [
    { id: 1, nome: 'CONCURSO', cor: '#2563EB' },
    { id: 2, nome: 'TECNOLOGIA', cor: '#16A34A' },
  ];
  const perfil = {
    geral: true,
    categoriaId: null as number | null,
    categorias: () => categorias,
  };
  const tarefaService = {
    resumir: vi.fn(),
    criar: vi.fn(),
    atualizar: vi.fn(),
    atualizarConclusao: vi.fn(),
    excluir: vi.fn(),
    listarBlocos: vi.fn(),
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 10));
    tarefaService.resumir.mockReturnValue(of({
      data: '2026-12-08',
      total: 2,
      concluidas: 1,
      pendentes: 1,
      tarefas: [
        {
          id: 1,
          data: '2026-12-08',
          horarioPrevisto: '19:30:00',
          concluida: false,
          tipo: 'MATERIA',
          entidadeId: 10,
          nome: 'Banco de Dados',
          categoria: { id: 1, nome: 'CONCURSO', cor: '#2563EB' },
        },
        {
          id: 2,
          data: '2026-12-08',
          concluida: true,
          tipo: 'PROJETO',
          entidadeId: 20,
          nome: 'Projeto Precatórios',
          categoria: { id: 1, nome: 'CONCURSO', cor: '#2563EB' },
        },
      ],
    }));
    tarefaService.atualizarConclusao.mockReturnValue(of({}));
    tarefaService.listarBlocos.mockReturnValue(of([]));
    perfil.geral = true;
    perfil.categoriaId = null;

    await TestBed.configureTestingModule({
      imports: [TarefasDiariasComponent],
      providers: [
        { provide: TarefaDiariaService, useValue: tarefaService },
        { provide: MateriaService, useValue: { listarTodasCategorias: () => of([]) } },
        { provide: ProjetoService, useValue: { listarOpcoes: () => of([]) } },
        { provide: MaterialService, useValue: { listar: () => of([]) } },
        {
          provide: PerfilService,
          useValue: perfil,
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it('deve listar as tarefas e o progresso do dia atual', () => {
    const fixture = TestBed.createComponent(TarefasDiariasComponent);
    fixture.detectChanges();

    expect(tarefaService.resumir).toHaveBeenCalledWith('2026-12-08', null, false);
    expect(fixture.nativeElement.textContent).toContain('Tarefas de hoje — 1/2 concluídas');
    expect(fixture.nativeElement.textContent).toContain('Banco de Dados');
    expect(fixture.nativeElement.textContent).toContain('Projeto Precatórios');
    expect(fixture.nativeElement.textContent).toContain('19:30');
  });

  it('carrega opções apenas ao abrir o formulário de tarefa', () => {
    const fixture = TestBed.createComponent(TarefasDiariasComponent);
    fixture.detectChanges();
    expect(tarefaService.listarBlocos).not.toHaveBeenCalled();
    fixture.componentInstance.abrirCriacao();
    expect(tarefaService.listarBlocos).toHaveBeenCalledOnce();
    fixture.componentInstance.cancelar();
    fixture.componentInstance.abrirCriacao();
    expect(tarefaService.listarBlocos).toHaveBeenCalledOnce();
  });

  it('deve concluir uma tarefa pelo checkbox', () => {
    const fixture = TestBed.createComponent(TarefasDiariasComponent);
    fixture.detectChanges();
    const checkbox = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;

    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));

    expect(tarefaService.atualizarConclusao).toHaveBeenCalledWith(1, true);
  });

  it('deve remover o carregamento quando a resposta chegar de forma assíncrona', () => {
    const resposta = new Subject<any>();
    tarefaService.resumir.mockReturnValue(resposta);
    const fixture = TestBed.createComponent(TarefasDiariasComponent);

    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Carregando tarefas...');

    resposta.next({
      data: '2026-12-08',
      total: 1,
      concluidas: 0,
      pendentes: 1,
      tarefas: [{
        id: 3,
        data: '2026-12-08',
        concluida: false,
        tipo: 'MATERIA',
        entidadeId: 10,
        nome: 'Estrutura de Dados',
        categoria: { id: 1, nome: 'CONCURSO', cor: '#2563EB' },
      }],
    });
    resposta.complete();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain('Carregando tarefas...');
    expect(fixture.nativeElement.textContent).toContain('Estrutura de Dados');
  });

  it('deve permitir mostrar tarefas de todas as categorias', () => {
    perfil.geral = false;
    perfil.categoriaId = 1;
    const fixture = TestBed.createComponent(TarefasDiariasComponent);
    fixture.detectChanges();
    tarefaService.resumir.mockClear();

    const botao = [...fixture.nativeElement.querySelectorAll('button')]
      .find((item: HTMLButtonElement) => item.textContent?.trim() === 'Mostrar todas') as HTMLButtonElement;
    botao.click();
    fixture.detectChanges();

    expect(tarefaService.resumir).toHaveBeenCalledWith('2026-12-08', null, true);
    expect(botao.textContent).toContain('Mostrar só esta categoria');
  });

  it('deve permitir escolher outra categoria ao cadastrar uma tarefa', () => {
    perfil.geral = false;
    perfil.categoriaId = 1;
    const fixture = TestBed.createComponent(TarefasDiariasComponent);
    fixture.detectChanges();

    const botaoAdicionar = [...fixture.nativeElement.querySelectorAll('button')]
      .find((item: HTMLButtonElement) => item.textContent?.trim() === 'Adicionar tarefa') as HTMLButtonElement;
    botaoAdicionar.click();
    fixture.detectChanges();
    const seletor = fixture.nativeElement.querySelector('.daily-task-modal select') as HTMLSelectElement;

    expect(seletor).not.toBeNull();
    expect(seletor.options).toHaveLength(3);
  });

  it('deve cadastrar tarefa pessoal com título livre e sem entidade', () => {
    tarefaService.criar.mockReturnValue(of({}));
    const fixture = TestBed.createComponent(TarefasDiariasComponent);
    fixture.detectChanges();
    fixture.componentInstance.formulario = {
      categoriaId: null,
      data: '2026-12-08',
      horarioPrevisto: '07:00',
      tipo: 'AVULSA',
      entidadeId: null,
      titulo: '  Academia  ',
    };

    fixture.componentInstance.salvar();

    expect(tarefaService.criar).toHaveBeenCalledWith({
      categoriaId: null,
      data: '2026-12-08',
      horarioPrevisto: '07:00',
      tipo: 'AVULSA',
      entidadeId: null,
      titulo: 'Academia',
    });
  });

  it('deve exibir tarefas avulsas no quadro de vida e tarefas pessoais', () => {
    tarefaService.resumir.mockReturnValue(of({
      data: '2026-12-08',
      total: 2,
      concluidas: 0,
      pendentes: 2,
      tarefas: [
        {
          id: 3,
          data: '2026-12-08',
          concluida: false,
          tipo: 'MATERIA',
          entidadeId: 10,
          nome: 'Estrutura de Dados',
          categoria: { id: 1, nome: 'CONCURSO', cor: '#2563EB' },
        },
        {
          id: 4,
          data: '2026-12-08',
          concluida: false,
          tipo: 'AVULSA',
          entidadeId: null,
          nome: 'Academia',
          categoria: null,
        },
      ],
    }));
    const fixture = TestBed.createComponent(TarefasDiariasComponent);

    fixture.detectChanges();

    const quadros = fixture.nativeElement.querySelectorAll('.daily-task-board');
    expect(quadros[0].textContent).toContain('Estrutura de Dados');
    expect(quadros[0].textContent).not.toContain('Academia');
    expect(quadros[1].textContent).toContain('Vida e tarefas pessoais');
    expect(quadros[1].textContent).toContain('Academia');
  });

  it('deve permitir ocultar e mostrar as tarefas pessoais', () => {
    tarefaService.resumir.mockReturnValue(of({
      data: '2026-12-08',
      total: 1,
      concluidas: 0,
      pendentes: 1,
      tarefas: [{
        id: 4,
        data: '2026-12-08',
        concluida: false,
        tipo: 'AVULSA',
        entidadeId: null,
        nome: 'Lavar roupa',
        categoria: null,
      }],
    }));
    const fixture = TestBed.createComponent(TarefasDiariasComponent);
    fixture.detectChanges();
    const quadro = fixture.nativeElement.querySelector('.daily-task-board.personal') as HTMLElement;
    const botao = quadro.querySelector('button') as HTMLButtonElement;

    expect(quadro.textContent).toContain('Lavar roupa');
    botao.click();
    fixture.detectChanges();
    expect(quadro.textContent).not.toContain('Lavar roupa');
    expect(botao.textContent).toContain('Mostrar');

    botao.click();
    fixture.detectChanges();
    expect(quadro.textContent).toContain('Lavar roupa');
  });
});
