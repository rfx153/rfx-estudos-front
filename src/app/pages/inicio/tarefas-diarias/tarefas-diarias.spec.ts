import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';

import { MateriaService } from '../../../services/materia.service';
import { MaterialService } from '../../../services/material.service';
import { ProjetoService } from '../../../services/projeto.service';
import { PerfilService } from '../../../services/perfil.service';
import { TarefaDiariaService } from '../../../services/tarefa-diaria.service';
import { TarefasDiariasComponent } from './tarefas-diarias';

describe('TarefasDiariasComponent', () => {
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

    await TestBed.configureTestingModule({
      imports: [TarefasDiariasComponent],
      providers: [
        { provide: TarefaDiariaService, useValue: tarefaService },
        { provide: MateriaService, useValue: { listarTodas: () => of([]) } },
        { provide: ProjetoService, useValue: { listarOpcoes: () => of([]) } },
        { provide: MaterialService, useValue: { listar: () => of([]) } },
        {
          provide: PerfilService,
          useValue: {
            geral: true,
            categoriaId: null,
            categorias: () => [{ id: 1, nome: 'CONCURSO', cor: '#2563EB' }],
          },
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

    expect(tarefaService.resumir).toHaveBeenCalledWith('2026-12-08', null);
    expect(fixture.nativeElement.textContent).toContain('Tarefas de hoje — 1/2 concluídas');
    expect(fixture.nativeElement.textContent).toContain('Banco de Dados');
    expect(fixture.nativeElement.textContent).toContain('Projeto Precatórios');
    expect(fixture.nativeElement.textContent).toContain('19:30');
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
});
