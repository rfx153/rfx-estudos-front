import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PerfilService } from '../../../services/perfil.service';
import { MetasEstrategicasComponent } from './metas-estrategicas';

describe('MetasEstrategicasComponent', () => {
  const categoria = signal<{ id: number; nome: string } | null>({ id: 3, nome: 'Pesquisa' });
  const meta = { id: 10, nome: 'Aprender francês', descricao: null, categoriaId: 3, categoriaNome: 'Pesquisa',
    categoriaCor: '#2563eb', periodicidade: 'MENSAL', periodoReferencia: '2026-12-01',
    status: 'NAO_INICIADA', observacoes: null };
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 26, 12)); categoria.set({ id: 3, nome: 'Pesquisa' });
    TestBed.configureTestingModule({ imports: [MetasEstrategicasComponent], providers: [provideHttpClient(), provideHttpClientTesting(),
      { provide: PerfilService, useValue: { categoriaAtiva: categoria, categorias: () => [{ id: 3, nome: 'Pesquisa' }],
        get categoriaId() { return categoria()?.id ?? null; } } }] });
  });
  afterEach(() => { TestBed.inject(HttpTestingController).verify(); vi.useRealTimers(); });
  function abrir() {
    const fixture = TestBed.createComponent(MetasEstrategicasComponent); fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const inicial = http.expectOne(r => r.url.endsWith('/metas-estrategicas'));
    expect(inicial.request.params.get('referencia')).toBe('2026-12-01');
    expect(inicial.request.params.get('categoriaId')).toBe('3');
    inicial.flush([meta]); fixture.detectChanges();
    return { fixture, http, component: fixture.componentInstance };
  }
  it('navega por trimestres e consulta períodos anteriores sem alterar as metas', () => {
    const { component, http } = abrir();
    component.mudarPeriodicidade('TRIMESTRAL');
    const trimestre = http.expectOne(r => r.method === 'GET');
    expect(trimestre.request.params.get('referencia')).toBe('2026-10-01'); trimestre.flush([]);
    component.navegar(-1);
    const anterior = http.expectOne(r => r.method === 'GET');
    expect(anterior.request.params.get('referencia')).toBe('2026-07-01'); anterior.flush([]);
    expect(component.tituloPeriodo).toBe('3º trimestre de 2026');
  });
  it('cria meta sem indicador ou vínculo e normaliza o semestre do mês escolhido', () => {
    const { component, http } = abrir();
    component.abrir(); component.formulario.nome = ' Construir base fiscal ';
    component.formulario.periodicidade = 'SEMESTRAL'; component.formulario.mes = '2027-09';
    component.salvar();
    const criar = http.expectOne(r => r.method === 'POST');
    expect(criar.request.body).toMatchObject({ nome: 'Construir base fiscal', categoriaId: 3,
      periodicidade: 'SEMESTRAL', periodoReferencia: '2027-07-01', status: 'NAO_INICIADA' });
    expect(criar.request.body).not.toHaveProperty('metaMinutos');
    criar.flush(meta);
    http.expectOne(r => r.method === 'GET').flush([meta]);
  });
  it('consulta a visão geral sem categoria e mantém o status anterior quando falha', () => {
    const { fixture, http } = abrir();
    categoria.set(null); fixture.detectChanges();
    const geral = http.expectOne(r => r.method === 'GET');
    expect(geral.request.params.has('categoriaId')).toBe(false); geral.flush([meta]); fixture.detectChanges();
    const select = fixture.nativeElement.querySelector('.meta-acoes select') as HTMLSelectElement;
    select.value = 'ALCANCADA'; select.dispatchEvent(new Event('change'));
    http.expectOne(r => r.url.endsWith('/10/status')).flush({}, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(select.value).toBe('NAO_INICIADA');
    expect(fixture.nativeElement.textContent).toContain('Não foi possível atualizar o status');
  });
});
