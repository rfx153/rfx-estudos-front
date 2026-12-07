import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { NzMessageService } from 'ng-zorro-antd/message';
import { PlanejamentoService } from '../../services/planejamento.service';
import { RegistroService } from '../../services/registro.service';
import { PlanejamentoVisualizacaoComponent } from './planejamento-visualizacao';
import { PlanejamentoVisualizacaoConteudoComponent } from './planejamento-visualizacao-conteudo';

describe('PlanejamentoVisualizacaoComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlanejamentoVisualizacaoComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => '1' } } },
        },
        {
          provide: PlanejamentoService,
          useValue: {
            buscarPorId: () => of({ id: 1, nome: 'Plano de estudos' }),
            listarGruposMaterias: () => of([]),
            listarMaterias: () =>
              of([
                {
                  id: 10,
                  materia: { id: 20, nome: 'Português' },
                  ordem: 1,
                },
              ]),
            listarAproveitamentos: () => of([]),
            listarDiscursivas: () => of([]),
            listarCorrecoesDiscursivas: () => of([]),
            listarMateriaisDoPlanejamento: () => of([]),
            buscarEstrutura: () =>
              of({
                grupos: [
                  {
                    id: 30,
                    planejamentoMateriaId: 10,
                    tipo: 'ASSUNTO',
                    ordem: 1,
                  },
                ],
                itens: [
                  {
                    id: 40,
                    grupoId: 30,
                    assuntoId: 50,
                    assuntoNome: 'Interpretação de texto',
                    ordem: 1,
                  },
                ],
                etapas: [],
              }),
          },
        },
        {
          provide: RegistroService,
          useValue: {
            listarTiposRegistro: () => of([]),
            listarRecentes: () => of([]),
          },
        },
        {
          provide: NzMessageService,
          useValue: { success: () => undefined, warning: () => undefined, error: () => undefined },
        },
      ],
    }).compileComponents();
  });

  it('mantém o card estável ao expandir uma matéria', () => {
    const fixture = TestBed.createComponent(PlanejamentoVisualizacaoComponent);
    fixture.detectChanges();

    const cardAntes = fixture.nativeElement.querySelector('.materia') as HTMLElement;
    const botao = cardAntes.querySelector('.materia-trigger') as HTMLButtonElement;

    botao.click();
    fixture.detectChanges();

    const cardDepois = fixture.nativeElement.querySelector('.materia') as HTMLElement;
    expect(cardDepois).toBe(cardAntes);
    expect(cardDepois.textContent).toContain('Interpretação de texto');
  });

  it('usa somente etapas dos materiais no acompanhamento por materiais', () => {
    const fixture = TestBed.createComponent(PlanejamentoVisualizacaoComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.planejamento = {
      id: 1,
      nome: 'Plano por livro',
      modoAcompanhamento: 'MATERIAIS',
    };
    component.materias = [{
      id: 10,
      materiaId: 20,
      nome: 'Português',
      aberta: false,
      grupos: [{
        nome: 'Assuntos',
        assuntos: [{
          id: 50,
          nome: 'Interpretação',
          materiaPlanejamentoId: 10,
          grupoId: 30,
          itemId: 40,
          etapas: [{
            id: 60,
            tipoRegistroId: 1,
            nome: 'Resumo',
            iniciada: true,
            concluida: true,
          }],
          questoesFeitas: 0,
          questoesAcertadas: 0,
        }],
      }],
    }];
    component.materiaisPlanejamento = [{
      vinculoId: 70,
      material: { id: 80, nome: 'Livro' },
      nivel: 'MATERIA',
      planejamentoMateriaId: 10,
      materiaNome: 'Português',
      modo: 'APOIO',
      acompanhamentoPorEtapas: true,
      etapas: [{ id: 90, nome: 'Capítulo 1', ordem: 1, concluida: false }],
    }];
    expect(component.totalEtapas).toBe(1);
    expect(component.etapasConcluidas).toBe(0);

    const conteudoFixture = TestBed.createComponent(PlanejamentoVisualizacaoConteudoComponent);
    const conteudo = conteudoFixture.componentInstance;
    conteudo.planejamento = component.planejamento;
    conteudo.materiaisPlanejamento = component.materiaisPlanejamento;
    conteudo.acompanhaAssuntos = false;
    conteudo.acompanhaMateriais = true;
    expect(conteudo.progressoMateria(component.materias[0])).toBe(0);
  });
});
