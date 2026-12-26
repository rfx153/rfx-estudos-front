import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MetasPrazosComponent } from './metas-prazos';
import { MetaConclusaoPrazo } from '../../../services/meta-conclusao.service';

describe('MetasPrazosComponent', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [MetasPrazosComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }),
  );
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('lista prazos sem meta, filtra por origem e emite o item escolhido para criar uma meta', () => {
    const fixture = TestBed.createComponent(MetasPrazosComponent);
    fixture.detectChanges();
    const prazo: MetaConclusaoPrazo = {
      chave: 'PROJETO:1',
      origem: 'Projeto',
      categoriaId: 3,
      categoriaNome: 'Pesquisa',
      dataPrevista: '2027-02-28',
      concluidoNaOrigem: false,
      item: {
        tipoVinculo: 'PROJETO',
        id: 1,
        nome: 'Artigo',
        rotulo: 'Projeto',
        contextoTipo: 'PROJETO',
        contextoId: 1,
      },
      metas: [],
    };
    TestBed.inject(HttpTestingController)
      .expectOne((req) => req.url.endsWith('/prazos'))
      .flush([prazo]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('28/02/2027');
    expect(fixture.nativeElement.textContent).toContain('Sem meta vinculada');
    const emitir = vi.spyOn(fixture.componentInstance.criarMeta, 'emit');
    (fixture.nativeElement.querySelector('tbody button') as HTMLButtonElement).click();
    expect(emitir).toHaveBeenCalledWith(prazo);
    fixture.componentInstance.filtroOrigem = 'Planejamento';
    expect(fixture.componentInstance.prazosFiltrados).toEqual([]);
    fixture.componentInstance.filtroOrigem = 'Projeto';
    fixture.componentInstance.inicio = '2027-02-28';
    fixture.componentInstance.fim = '2027-02-28';
    expect(fixture.componentInstance.prazosFiltrados).toHaveLength(1);
  });
});
