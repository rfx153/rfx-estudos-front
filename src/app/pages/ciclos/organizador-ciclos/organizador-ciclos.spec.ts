import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { OrganizadorCiclosComponent } from './organizador-ciclos';

describe('OrganizadorCiclosComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [OrganizadorCiclosComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  function iniciar() {
    const fixture = TestBed.createComponent(OrganizadorCiclosComponent); fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(req => req.url.endsWith('/organizadores-ciclos')).flush([]);
    const requisicao = http.expectOne(req => req.url.endsWith('/ciclos'));
    expect(requisicao.request.params.get('mostrarTodas')).toBe('true');
    requisicao.flush([
      { id: 1, nome: 'Base', ativo: true, categoria: { id: 1, nome: 'Concurso' } },
      { id: 2, nome: 'TI', ativo: true, categoria: { id: 2, nome: 'Tecnologia' } },
    ]);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, http };
  }
  it('cria sequência com repetições e reordena antes de salvar', () => {
    const { component, http } = iniciar();
    component.abrir(); component.nome = 'Base e TI';
    component.cicloSelecionado = 1; component.adicionar(); component.adicionar();
    component.cicloSelecionado = 2; component.adicionar(); component.adicionar();
    component.mover(2, -1);
    component.salvar();
    const criar = http.expectOne(req => req.method === 'POST');
    expect(criar.request.body).toEqual({ nome: 'Base e TI', itens: [1, 2, 1, 2].map(cicloId => ({ cicloId, concluido: false })) });
    criar.flush({ id: 10, nome: 'Base e TI', itens: component.itens });
    expect(component.organizadores[0].itens).toHaveLength(4);
  });
  it('mostra a matéria atual e mantém a próxima posição retornada pelo servidor', () => {
    const { component, fixture, http } = iniciar();
    component.carregar();
    http.expectOne(req => req.url.endsWith('/organizadores-ciclos')).flush([{ id: 10, nome: 'Base e TI', itens: [
      { cicloId: 1, cicloNome: 'Base', categoriaNome: 'Concurso', cicloAtivo: true, concluido: true },
      { cicloId: 2, cicloNome: 'TI', categoriaNome: 'Concurso', cicloAtivo: true, concluido: false, materiaNome: 'DES', cicloItemId: 21 },
      { cicloId: 2, cicloNome: 'TI', categoriaNome: 'Concurso', cicloAtivo: true, concluido: false, materiaNome: 'Banco de dados', cicloItemId: 22 },
    ] }]);
    http.expectOne(req => req.url.endsWith('/ciclos')).flush([]);
    fixture.detectChanges();
    expect(component.proximaEtapa(component.organizadores[0])).toBe(1);
    expect(fixture.nativeElement.querySelector('.proximo').textContent).toContain('DES');
    expect(fixture.nativeElement.textContent).toContain('Banco de dados');
    expect(fixture.nativeElement.textContent).toContain('Sessão concluída');
    expect(fixture.nativeElement.querySelector('input[type="checkbox"]')).toBeNull();
  });
});
