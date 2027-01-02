import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MetasPessoaisComponent } from './metas-pessoais';

describe('MetasPessoaisComponent', () => {
  const meta = { id: 1, nome: 'Correr', descricao: null, dataLimite: '2027-01-15', concluida: false };
  beforeEach(() => TestBed.configureTestingModule({ imports: [MetasPessoaisComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  it('filtra prazos e mantém metas sem prazo acessíveis', () => {
    const fixture = TestBed.createComponent(MetasPessoaisComponent);
    fixture.componentRef.setInput('inicioPeriodo', '2027-01-01');
    fixture.componentRef.setInput('fimPeriodo', '2027-01-31');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const req = http.expectOne(request => request.url.endsWith('/metas-pessoais'));
    expect(req.request.params.has('categoriaId')).toBe(false);
    req.flush([meta, { ...meta, id: 2, dataLimite: null }, { ...meta, id: 3, dataLimite: '2027-02-01' }]);
    expect(fixture.componentInstance.metasDoPeriodo.map(item => item.id)).toEqual([1]);
    fixture.componentRef.setInput('somenteSemPrazo', true);
    fixture.detectChanges();
    expect(fixture.componentInstance.metasDoPeriodo.map(item => item.id)).toEqual([2]);
  });
  it('cria e conclui meta sem associar categoria', () => {
    const fixture = TestBed.createComponent(MetasPessoaisComponent);
    fixture.componentRef.setInput('inicioPeriodo', '2027-01-01');
    fixture.componentRef.setInput('fimPeriodo', '2027-01-31');
    fixture.componentRef.setInput('dataInicial', '2027-01-15');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(request => request.method === 'GET').flush([]);
    const component = fixture.componentInstance;
    component.abrir(); component.formulario.nome = ' Correr '; component.salvar();
    const criar = http.expectOne(request => request.method === 'POST');
    expect(criar.request.body).toEqual({ nome: 'Correr', descricao: null, dataLimite: '2027-01-15' });
    criar.flush(meta);
    const checkbox = document.createElement('input');
    component.alternar(meta, { target: checkbox } as unknown as Event);
    const concluir = http.expectOne(request => request.url.endsWith('/1/conclusao'));
    expect(concluir.request.body).toEqual({ concluida: true });
    concluir.flush({ ...meta, concluida: true });
    expect(component.metas[0].concluida).toBe(true);
  });
});
