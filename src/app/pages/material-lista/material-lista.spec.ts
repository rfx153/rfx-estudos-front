import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { provideNzI18n, pt_BR } from 'ng-zorro-antd/i18n';
import { NzMessageService } from 'ng-zorro-antd/message';

import { MaterialService } from '../../services/material.service';
import { PlanejamentoService } from '../../services/planejamento.service';
import { MaterialListaComponent } from './material-lista';

describe('MaterialListaComponent', () => {
  let listar: ReturnType<typeof vi.fn>;
  let listarEstrutura: ReturnType<typeof vi.fn>;
  let listarPlanejamentos: ReturnType<typeof vi.fn>;
  let aviso: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    listar = vi.fn(() => of([]));
    listarPlanejamentos = vi.fn(() => of([
      { id: 2, nome: 'Planejamento ativo', ativo: true },
      { id: 3, nome: 'Planejamento inativo', ativo: false },
    ]));
    listarEstrutura = vi.fn(() => of([{
      id: 10,
      itemPaiId: null,
      tipo: 'PARTE' as const,
      nome: 'Parte 1',
      ordem: 1,
      subetapas: [],
    }]));
    aviso = vi.fn();

    await TestBed.configureTestingModule({
      imports: [MaterialListaComponent],
      providers: [
        provideNoopAnimations(),
        provideNzI18n(pt_BR),
        {
          provide: MaterialService,
          useValue: {
            listarTipos: () => of([]),
            listar,
            listarEstrutura,
          },
        },
        {
          provide: NzMessageService,
          useValue: { warning: aviso, success: vi.fn(), error: vi.fn() },
        },
        {
          provide: PlanejamentoService,
          useValue: { listarTodos: listarPlanejamentos },
        },
      ],
    }).compileComponents();
  });

  it('não deve carregar materiais ao abrir a biblioteca', () => {
    const fixture = TestBed.createComponent(MaterialListaComponent);
    fixture.detectChanges();

    expect(listar).not.toHaveBeenCalled();
    expect(listarPlanejamentos).not.toHaveBeenCalled();
    expect(fixture.componentInstance.pesquisaRealizada).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'Informe um nome ou selecione um tipo para consultar a biblioteca.',
    );
  });

  it('deve carregar planejamentos somente quando um destino vinculado for escolhido', () => {
    const fixture = TestBed.createComponent(MaterialListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.alterarDestino('PLANEJAMENTO');
    component.alterarDestino('MATERIA');

    expect(listarPlanejamentos).toHaveBeenCalledOnce();
    expect(component.planejamentos.map(item => item.nome)).toEqual(['Planejamento ativo']);
  });

  it('deve carregar materiais somente depois de aplicar um filtro', () => {
    const fixture = TestBed.createComponent(MaterialListaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.pesquisa = 'Angular';

    component.carregar();

    expect(listar).toHaveBeenCalledWith('Angular', null, false);
    expect(component.pesquisaRealizada).toBe(true);
  });

  it('não deve consultar toda a biblioteca sem filtro', () => {
    const fixture = TestBed.createComponent(MaterialListaComponent);
    fixture.detectChanges();

    fixture.componentInstance.carregar();

    expect(listar).not.toHaveBeenCalled();
    expect(aviso).toHaveBeenCalledOnce();
  });

  it('deve carregar a estrutura do material ao abrir o painel', () => {
    const fixture = TestBed.createComponent(MaterialListaComponent);
    fixture.detectChanges();
    const material = { id: 7, nome: 'Curso Angular', ativo: true };

    fixture.componentInstance.abrirEstrutura(material);

    expect(listarEstrutura).toHaveBeenCalledWith(7);
    expect(fixture.componentInstance.estrutura.map(item => item.nome)).toEqual(['Parte 1']);
  });
});
