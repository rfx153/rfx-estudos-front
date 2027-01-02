import { TestBed } from '@angular/core/testing';
import { formatDate } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PerfilService } from '../../../services/perfil.service';
import { MetaConclusao } from '../../../services/meta-conclusao.service';
import { MetasConclusaoComponent } from './metas-conclusao';

describe('MetasConclusaoComponent', () => {
  const meta: MetaConclusao = {
    id: 1,
    nome: 'Concluir o artigo',
    categoriaId: 3,
    categoriaNome: 'Pesquisa',
    categoriaCor: '#2563eb',
    descricao: null,
    dataInicio: '2026-01-01',
    dataLimite: '2026-01-02',
    concluida: false,
    tipoVinculo: 'SEM_VINCULO',
    vinculoId: null,
    vinculoNome: null,
  };

  beforeEach(() => {
    const categorias = [
      { id: 3, nome: 'Pesquisa' },
      { id: 4, nome: 'Concurso' },
    ];
    TestBed.configureTestingModule({
      imports: [MetasConclusaoComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: PerfilService,
          useValue: {
            categoriaId: 3,
            categorias: () => categorias,
          },
        },
      ],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function abrirTela(metas: MetaConclusao[] = [meta]) {
    const fixture = TestBed.createComponent(MetasConclusaoComponent);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne((req) => req.url.endsWith('/metas-conclusao'))
      .flush(metas);
    fixture.detectChanges();
    return fixture;
  }

  it('na visão por período mostra apenas os prazos e a categoria selecionados, preservando metas sem prazo', () => {
    const fixture = abrirTela([
      meta,
      { ...meta, id: 2, dataLimite: '2026-02-01' },
      { ...meta, id: 3, categoriaId: 4 },
      { ...meta, id: 4, dataLimite: null },
    ]);
    const component = fixture.componentInstance;
    component.integrado = true;
    component.inicioPeriodo = '2026-01-01';
    component.fimPeriodo = '2026-01-31';
    expect(component.metasFiltradas.map(item => item.id)).toEqual([1]);
    component.somenteSemPrazo = true;
    expect(component.metasFiltradas.map(item => item.id)).toEqual([4]);
  });

  it('cria meta com data e item escolhido', async () => {
    const fixture = abrirTela([]);
    const pagina: HTMLElement = fixture.nativeElement;
    (pagina.querySelector('.barra-acoes button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.origemVinculo = 'PROJETO';
    fixture.componentInstance.carregarVinculos();
    TestBed.inject(HttpTestingController).expectOne(req => req.url.endsWith('/opcoes'))
      .flush([{ id: 4, nome: 'Curso' }]);
    fixture.componentInstance.contextoId = 4;
    fixture.componentInstance.alterarContexto();
    TestBed.inject(HttpTestingController).expectOne(req => req.url.endsWith('/prazo-item')).flush({ dataPrevista: null });
    fixture.componentInstance.formulario.dataLimite = '2027-01-10';
    await fixture.whenStable();
    (pagina.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));

    const requisicao = TestBed.inject(HttpTestingController).expectOne(
      (req) => req.method === 'POST',
    );
    expect(requisicao.request.body).toMatchObject({
      nome: 'Concluir Curso',
      categoriaId: 3,
      dataLimite: '2027-01-10',
      tipoVinculo: 'PROJETO',
      vinculoId: 4,
    });
    expect(requisicao.request.body).not.toHaveProperty('modoConclusao');
    requisicao.flush({ ...meta, ...requisicao.request.body, id: 2 });
    fixture.detectChanges();
    expect(pagina.textContent).toContain('Concluir Curso');
    expect(pagina.querySelector('form')).toBeNull();
  });

  it('usa a data já cadastrada no item e permite alterar o prazo ao editar a meta', () => {
    const fixture = abrirTela([]);
    const component = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    component.abrirFormulario();
    component.origemVinculo = 'PROJETO';
    component.carregarVinculos();
    http.expectOne(req => req.url.endsWith('/opcoes')).flush([{ id: 4, nome: 'Projeto' }]);
    component.contextoId = 4;
    component.alterarContexto();
    const consulta = http.expectOne(req => req.url.endsWith('/prazo-item'));
    expect(consulta.request.params.get('vinculoId')).toBe('4');
    consulta.flush({ dataPrevista: '2027-03-01' });
    fixture.detectChanges();
    expect(component.formulario.dataLimite).toBe('2027-03-01');
    expect((fixture.nativeElement.querySelector('input[name="dataLimite"]') as HTMLInputElement).readOnly).toBe(true);
    component.abrirFormulario({ ...meta, tipoVinculo: 'PROJETO', vinculoId: 4, vinculoNome: 'Projeto', dataLimite: '2027-03-01' });
    http.expectOne(req => req.url.endsWith('/opcoes')).flush([{ id: 4, nome: 'Projeto' }]);
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('input[name="dataLimite"]') as HTMLInputElement).readOnly).toBe(false);
  });

  it('restaura a caixa quando a conclusão falha e permite concluir e reabrir', () => {
    const fixture = abrirTela();
    const pagina: HTMLElement = fixture.nativeElement;
    const checkbox = pagina.querySelector('input[type="checkbox"]') as HTMLInputElement;
    checkbox.click();
    const http = TestBed.inject(HttpTestingController);
    http
      .expectOne((req) => req.url.endsWith('/1/conclusao'))
      .flush({}, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(checkbox.checked).toBe(false);
    expect(checkbox.isConnected).toBe(true);
    expect(fixture.componentInstance.metas[0].concluida).toBe(false);

    fixture.componentInstance.alternarConclusao(meta);
    const concluir = http.expectOne((req) => req.url.endsWith('/1/conclusao'));
    expect(concluir.request.body).toEqual({ concluida: true });
    concluir.flush({ ...meta, concluida: true });
    fixture.detectChanges();
    const atualizada = fixture.componentInstance.metas[0];
    expect(atualizada.concluida).toBe(true);
    expect(pagina.querySelector('.meta-card.concluida h3')?.textContent).toBe(meta.nome);
    expect(pagina.querySelector('.meta-status')?.textContent).toContain('Concluída');

    fixture.componentInstance.alternarConclusao(atualizada);
    const reabrir = http.expectOne((req) => req.url.endsWith('/1/conclusao'));
    expect(reabrir.request.body).toEqual({ concluida: false });
    reabrir.flush(meta);
    expect(fixture.componentInstance.metas[0].concluida).toBe(false);
  });

  it('filtra os prazos de forma inclusiva e inclui metas sem prazo na lista geral', () => {
    const fixture = abrirTela([meta, { ...meta, id: 2, dataLimite: null }]);
    const component = fixture.componentInstance;
    expect(component.metasFiltradas).toHaveLength(2);
    component.filtroPrazoInicio = '2026-01-02';
    component.filtroPrazoFim = '2026-01-02';
    expect(component.metasFiltradas.map((item) => item.id)).toEqual([1]);
    component.filtroPrazoInicio = '';
    component.filtroPrazoFim = '';
    component.filtroStatus = 'SEM_PRAZO';
    expect(component.metasFiltradas.map((item) => item.id)).toEqual([2]);
    expect(
      component.atrasada({ ...meta, dataLimite: formatDate(new Date(), 'yyyy-MM-dd', 'en-US') }),
    ).toBe(false);
    expect(component.atrasada({ ...meta, concluida: true })).toBe(false);
  });

  it('descarta opções da categoria anterior ao trocar de categoria', () => {
    const fixture = abrirTela();
    const component = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    component.abrirFormulario();
    component.origemVinculo = 'PROJETO';
    component.carregarVinculos();
    const antiga = http.expectOne((req) => req.params.get('categoriaId') === '3');
    component.formulario.categoriaId = 4;
    component.carregarVinculos();
    expect(antiga.cancelled).toBe(true);
    const atual = http.expectOne((req) => req.params.get('categoriaId') === '4');
    atual.flush([{ id: 20, nome: 'Projeto atual' }]);
    expect(component.opcoesVinculo).toEqual([{ id: 20, nome: 'Projeto atual' }]);
    expect(component.formulario.vinculoId).toBeNull();
  });

  it('seleciona o assunto dentro do planejamento e salva o vínculo específico', async () => {
    const fixture = abrirTela([]);
    const component = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    component.abrirFormulario();
    component.origemVinculo = 'PLANEJAMENTO';
    component.carregarVinculos();
    http.expectOne((req) => req.url.endsWith('/opcoes')).flush([{ id: 10, nome: 'Plano 2027' }]);
    component.contextoId = 10;
    component.carregarConteudos();
    const conteudos = http.expectOne((req) => req.url.endsWith('/conteudos'));
    expect(conteudos.request.params.get('contextoId')).toBe('10');
    conteudos.flush([
      {
        tipoVinculo: 'ASSUNTO_PLANEJAMENTO',
        id: 30,
        nome: 'Plano 2027 › Português › Interpretação',
        rotulo: 'Assunto',
      },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    const selecao = fixture.nativeElement.querySelector(
      'input[name="conteudo"][value="ASSUNTO_PLANEJAMENTO:30"]',
    ) as HTMLInputElement;
    selecao.click();
    http.expectOne((req) => req.url.endsWith('/prazo-item')).flush({ dataPrevista: null });
    component.formulario.nome = 'Finalizar interpretação';
    component.formulario.dataLimite = '2027-02-28';
    component.salvar();

    const salvar = http.expectOne((req) => req.method === 'POST');
    expect(salvar.request.body.tipoVinculo).toBe('ASSUNTO_PLANEJAMENTO');
    expect(salvar.request.body.vinculoId).toBe(30);
    salvar.flush({
      ...meta,
      ...salvar.request.body,
      vinculoNome: 'Plano 2027 › Português › Interpretação',
      vinculoRotulo: 'Assunto',
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Plano 2027 › Português › Interpretação');
  });

  it('reabre edição de capítulo preservando livro, caminho e item selecionado', () => {
    const capitulo: MetaConclusao = {
      ...meta,
      tipoVinculo: 'ITEM_MATERIAL',
      vinculoId: 52,
      vinculoNome: 'Livro de Economia › Parte I › Capítulo 3',
      vinculoRotulo: 'Capítulo',
      contextoTipo: 'MATERIAL',
      contextoId: 50,
      contextoNome: 'Livro de Economia',
    };
    const fixture = abrirTela([capitulo]);
    const component = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    component.abrirFormulario(capitulo);
    http
      .expectOne((req) => req.url.endsWith('/opcoes'))
      .flush([{ id: 50, nome: 'Livro de Economia' }]);
    http.expectNone((req) => req.url.endsWith('/conteudos'));
    component.carregarConteudos(false);
    http
      .expectOne((req) => req.url.endsWith('/conteudos'))
      .flush([
        { tipoVinculo: 'ITEM_MATERIAL', id: 52, nome: capitulo.vinculoNome, rotulo: 'Capítulo' },
      ]);
    expect(component.origemVinculo).toBe('MATERIAL');
    expect(component.contextoId).toBe(50);
    expect(component.conteudoSelecionado).toBe('ITEM_MATERIAL:52');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.meta-detalhes').textContent).toContain('Capítulo');
    expect(fixture.nativeElement.querySelector('.meta-vinculo').textContent).toContain(
      capitulo.vinculoNome,
    );
  });

  it('cancela conteúdo do livro anterior e limpa a seleção ao trocar de livro', () => {
    const fixture = abrirTela();
    const component = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    component.abrirFormulario({
      ...meta,
      tipoVinculo: 'ITEM_MATERIAL',
      vinculoId: 52,
      vinculoNome: 'Livro A › Capítulo 3',
      contextoTipo: 'MATERIAL',
      contextoId: 50,
      contextoNome: 'Livro A',
    });
    http
      .expectOne((req) => req.url.endsWith('/opcoes'))
      .flush([
        { id: 50, nome: 'Livro A' },
        { id: 60, nome: 'Livro B' },
      ]);
    component.carregarConteudos(false);
    const antiga = http.expectOne((req) => req.url.endsWith('/conteudos'));
    component.contextoId = 60;
    component.carregarConteudos();
    expect(antiga.cancelled).toBe(true);
    http
      .expectOne((req) => req.url.endsWith('/conteudos'))
      .flush({}, { status: 500, statusText: 'Erro' });
    component.carregarConteudos(false);
    http.expectOne((req) => req.url.endsWith('/conteudos')).flush([]);
    expect(component.conteudos).toEqual([]);
    expect(component.formulario.tipoVinculo).toBe('MATERIAL');
    expect(component.formulario.vinculoId).toBe(60);
    expect(component.conteudoSelecionado).toBe('');
  });

  it('cria meta pela tabela de prazos com o vínculo e a data da origem', async () => {
    const fixture = abrirTela([]);
    const pagina: HTMLElement = fixture.nativeElement;
    const http = TestBed.inject(HttpTestingController);
    const botoes = pagina.querySelectorAll(
      'nav[aria-label="Visualização das metas de conclusão"] button',
    );
    (botoes[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    http
      .expectOne((req) => req.url.endsWith('/prazos'))
      .flush([
        {
          chave: 'PROJETO:10',
          origem: 'Projeto',
          categoriaId: 3,
          categoriaNome: 'Pesquisa',
          dataPrevista: '2027-02-28',
          concluidoNaOrigem: false,
          item: {
            tipoVinculo: 'PROJETO',
            id: 10,
            nome: 'Artigo',
            rotulo: 'Projeto',
            contextoTipo: 'PROJETO',
            contextoId: 10,
            contextoNome: 'Artigo',
          },
          metas: [],
        },
      ]);
    fixture.detectChanges();
    (pagina.querySelector('tbody button') as HTMLButtonElement).click();
    http.expectOne((req) => req.url.endsWith('/opcoes')).flush([{ id: 10, nome: 'Artigo' }]);
    http.expectNone((req) => req.url.endsWith('/conteudos'));
    fixture.detectChanges();
    await fixture.whenStable();
    (pagina.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    const salvar = http.expectOne((req) => req.method === 'POST');
    expect(salvar.request.body).toMatchObject({
      nome: 'Concluir Artigo',
      categoriaId: 3,
      tipoVinculo: 'PROJETO',
      vinculoId: 10,
      dataLimite: '2027-02-28',
    });
    salvar.flush({ ...meta, ...salvar.request.body, id: 3 });
    fixture.detectChanges();
    http.expectOne((req) => req.url.endsWith('/prazos')).flush([]);
    fixture.detectChanges();
    expect(pagina.querySelector('form')).toBeNull();
  });
});
