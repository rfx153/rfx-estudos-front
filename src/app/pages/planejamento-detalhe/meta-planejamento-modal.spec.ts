import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MetaPlanejamentoModalComponent } from './meta-planejamento-modal';

describe('MetaPlanejamentoModalComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [MetaPlanejamentoModalComponent],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  }));

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it.each([
    ['ASSUNTO_PLANEJAMENTO', 31, 'Interpretação'],
    ['MATERIAL_PLANEJAMENTO', 42, 'Livro'],
  ] as const)('salva meta no item selecionado de tipo %s', (tipo, id, nome) => {
    const fixture = TestBed.createComponent(MetaPlanejamentoModalComponent);
    fixture.componentRef.setInput('alvo', { tipo, id, nome });
    fixture.componentRef.setInput('categoriaId', 3);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne(request => request.url.endsWith('/prazo-item')).flush({ dataPrevista: null });
    const emitida = vi.spyOn(fixture.componentInstance.salva, 'emit');
    fixture.componentInstance.dataInicio = '2026-12-01';
    fixture.componentInstance.dataLimite = '2026-12-31';
    fixture.componentInstance.salvar();
    const req = TestBed.inject(HttpTestingController).expectOne(request => request.url.endsWith('/metas-conclusao'));
    expect(req.request.body).toMatchObject({ nome: `Concluir ${nome}`, categoriaId: 3,
      tipoVinculo: tipo, vinculoId: id, dataInicio: '2026-12-01', dataLimite: '2026-12-31' });
    req.flush({ id: 1 });
    expect(emitida).toHaveBeenCalledOnce();
  });

  it('mantém o formulário aberto e informa falha ao salvar', () => {
    const fixture = TestBed.createComponent(MetaPlanejamentoModalComponent);
    fixture.componentRef.setInput('alvo', { tipo: 'ASSUNTO_PLANEJAMENTO', id: 31, nome: 'Interpretação' });
    fixture.componentRef.setInput('categoriaId', 3);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne(request => request.url.endsWith('/prazo-item')).flush({ dataPrevista: null });
    fixture.componentInstance.dataLimite = '2027-12-31';
    const emitida = vi.spyOn(fixture.componentInstance.salva, 'emit');
    fixture.componentInstance.salvar();
    TestBed.inject(HttpTestingController).expectOne(request => request.url.endsWith('/metas-conclusao'))
      .flush({ message: 'Vínculo indisponível' }, { status: 400, statusText: 'Erro' });
    expect(fixture.componentInstance.erro).toBe('Vínculo indisponível');
    expect(emitida).not.toHaveBeenCalled();
    expect(fixture.componentInstance.salvando).toBe(false);
  });

  it('aproveita a data prevista da origem para o item selecionado', () => {
    const fixture = TestBed.createComponent(MetaPlanejamentoModalComponent);
    fixture.componentRef.setInput('alvo', { tipo: 'ASSUNTO_PLANEJAMENTO', id: 31, nome: 'Interpretação' });
    fixture.componentRef.setInput('categoriaId', 3);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const consulta = http.expectOne(request => request.url.endsWith('/prazo-item'));
    expect(consulta.request.params.get('categoriaId')).toBe('3');
    expect(consulta.request.params.get('tipoVinculo')).toBe('ASSUNTO_PLANEJAMENTO');
    expect(consulta.request.params.get('vinculoId')).toBe('31');
    consulta.flush({ dataPrevista: '2027-03-01' });
    fixture.detectChanges();
    expect(fixture.componentInstance.dataLimite).toBe('2027-03-01');
    expect((fixture.nativeElement.querySelector('input[name="limite"]') as HTMLInputElement).readOnly).toBe(true);
  });
});
