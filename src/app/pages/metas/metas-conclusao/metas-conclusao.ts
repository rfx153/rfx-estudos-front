import { CommonModule, formatDate } from '@angular/common';
import { ChangeDetectorRef, Component, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, finalize, timeout } from 'rxjs';
import {
  MetaConclusao,
  MetaConclusaoOpcao,
  MetaConclusaoPayload,
  MetaConclusaoService,
  MetaConclusaoVinculo,
  MetaConclusaoDestino,
  MetaConclusaoPrazo,
} from '../../../services/meta-conclusao.service';
import { PerfilService } from '../../../services/perfil.service';
import { MetaConclusaoArvoreComponent } from './meta-conclusao-arvore';
import { MetasPrazosComponent } from './metas-prazos';

interface FormularioMetaConclusao {
  nome: string;
  categoriaId: number | null;
  descricao: string;
  dataInicio: string;
  dataLimite: string;
  tipoVinculo: MetaConclusaoVinculo;
  vinculoId: number | null;
}

@Component({
  selector: 'app-metas-conclusao',
  standalone: true,
  imports: [CommonModule, FormsModule, MetaConclusaoArvoreComponent, MetasPrazosComponent],
  templateUrl: './metas-conclusao.html',
  styleUrl: './metas-conclusao.css',
})
export class MetasConclusaoComponent implements OnInit, OnDestroy {
  @Input() integrado = false;
  @Input() inicioPeriodo = '';
  @Input() fimPeriodo = '';
  @Input() somenteSemPrazo = false;
  private readonly service = inject(MetaConclusaoService);
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly perfil = inject(PerfilService);
  private readonly requisicoes = new Subscription();
  private opcoesSubscription?: Subscription;
  private conteudosSubscription?: Subscription;
  private prazoSubscription?: Subscription;

  readonly tiposVinculo: { valor: MetaConclusaoVinculo; nome: string }[] = [
    { valor: 'SEM_VINCULO', nome: 'Sem vínculo' },
    { valor: 'PLANEJAMENTO', nome: 'Planejamento' },
    { valor: 'MATERIA', nome: 'Matéria' },
    { valor: 'ASSUNTO', nome: 'Assunto' },
    { valor: 'MATERIAL', nome: 'Material' },
    { valor: 'PROJETO', nome: 'Projeto' },
    { valor: 'ETAPA_PROJETO', nome: 'Etapa de projeto' },
    { valor: 'MATERIA_PLANEJAMENTO', nome: 'Matéria do planejamento' },
    { valor: 'ASSUNTO_PLANEJAMENTO', nome: 'Assunto do planejamento' },
    { valor: 'ITEM_MATERIAL', nome: 'Conteúdo do material' },
    { valor: 'MATERIAL_PLANEJAMENTO', nome: 'Material do planejamento' },
    { valor: 'ETAPA_MATERIAL_PLANEJAMENTO', nome: 'Conteúdo do material no planejamento' },
    { valor: 'BLOCO_ASSUNTOS_PLANEJAMENTO', nome: 'Bloco de assuntos' },
    { valor: 'ETAPA_ASSUNTO_PLANEJAMENTO', nome: 'Etapa de assunto' },
    { valor: 'ETAPA_PLANEJAMENTO', nome: 'Etapa do planejamento' },
    { valor: 'TAREFA_PLANEJAMENTO', nome: 'Tarefa do planejamento' },
    { valor: 'TAREFA_PROJETO', nome: 'Tarefa do projeto' },
  ];
  readonly origensVinculo = this.tiposVinculo.filter((tipo) =>
    ['SEM_VINCULO', 'PLANEJAMENTO', 'MATERIAL', 'PROJETO', 'MATERIA', 'ASSUNTO'].includes(
      tipo.valor,
    ),
  );

  metas: MetaConclusao[] = [];
  visualizacao: 'METAS' | 'PRAZOS' = 'METAS';
  versaoPrazos = 0;
  carregando = false;
  erro = '';
  filtroStatus = 'TODAS';
  filtroPrazoInicio = '';
  filtroPrazoFim = '';
  modalAberto = false;
  salvando = false;
  erroFormulario = '';
  metaEmEdicao: MetaConclusao | null = null;
  formulario = this.formularioVazio();
  opcoesVinculo: MetaConclusaoOpcao[] = [];
  carregandoOpcoes = false;
  erroOpcoes = '';
  origemVinculo: MetaConclusaoVinculo = 'SEM_VINCULO';
  contextoId: number | null = null;
  conteudos: MetaConclusaoDestino[] = [];
  carregandoConteudos = false;
  erroConteudos = '';
  conteudosSolicitados = false;
  carregandoPrazo = false;
  erroPrazo = '';
  prazoExistente = '';
  readonly atualizandoIds = new Set<number>();

  ngOnInit(): void {
    this.carregar();
  }

  ngOnDestroy(): void {
    this.opcoesSubscription?.unsubscribe();
    this.conteudosSubscription?.unsubscribe();
    this.prazoSubscription?.unsubscribe();
    this.requisicoes.unsubscribe();
  }

  get metasFiltradas(): MetaConclusao[] {
    return this.metas
      .filter((meta) => {
        if (this.integrado) {
          if (this.perfil.categoriaId != null && meta.categoriaId !== this.perfil.categoriaId) return false;
          if (this.somenteSemPrazo) return !meta.dataLimite;
          if (!meta.dataLimite || meta.dataLimite < this.inicioPeriodo || meta.dataLimite > this.fimPeriodo) return false;
        }
        const correspondeStatus =
          this.filtroStatus === 'TODAS' ||
          (this.filtroStatus === 'PENDENTES' && !meta.concluida) ||
          (this.filtroStatus === 'CONCLUIDAS' && meta.concluida) ||
          (this.filtroStatus === 'ATRASADAS' && this.atrasada(meta)) ||
          (this.filtroStatus === 'SEM_PRAZO' && !meta.dataLimite);
        const correspondeInicio =
          !this.filtroPrazoInicio ||
          (!!meta.dataLimite && meta.dataLimite >= this.filtroPrazoInicio);
        const correspondeFim =
          !this.filtroPrazoFim || (!!meta.dataLimite && meta.dataLimite <= this.filtroPrazoFim);
        return correspondeStatus && correspondeInicio && correspondeFim;
      })
      .sort(
        (a, b) =>
          Number(a.concluida) - Number(b.concluida) ||
          (a.dataLimite ?? '9999-12-31').localeCompare(b.dataLimite ?? '9999-12-31') ||
          a.nome.localeCompare(b.nome, 'pt-BR') ||
          a.id - b.id,
      );
  }

  get concluidas(): number {
    return this.metas.filter((meta) => meta.concluida).length;
  }

  carregar(): void {
    this.carregando = true;
    this.erro = '';
    this.requisicoes.add(
      this.service
        .listar()
        .pipe(
          timeout(15000),
          finalize(() => {
            this.carregando = false;
            this.cdr.markForCheck();
          }),
        )
        .subscribe({
          next: (metas) => (this.metas = metas),
          error: () => (this.erro = 'Não foi possível carregar as metas de conclusão.'),
        }),
    );
  }

  abrirFormulario(meta?: MetaConclusao): void {
    this.prazoSubscription?.unsubscribe();
    this.carregandoPrazo = false;
    this.erroPrazo = '';
    this.prazoExistente = '';
    this.metaEmEdicao = meta ?? null;
    this.origemVinculo = meta?.contextoTipo ?? meta?.tipoVinculo ?? 'SEM_VINCULO';
    this.contextoId = meta?.contextoId ?? meta?.vinculoId ?? null;
    this.formulario = meta
      ? {
          nome: meta.nome,
          categoriaId: meta.categoriaId,
          descricao: meta.descricao ?? '',
          dataInicio: meta.dataInicio,
          dataLimite: meta.dataLimite ?? '',
          tipoVinculo: meta.tipoVinculo,
          vinculoId: meta.vinculoId,
        }
      : this.formularioVazio();
    this.erroFormulario = '';
    this.modalAberto = true;
    this.carregarVinculos(false);
    this.cdr.markForCheck();
  }

  fecharFormulario(): void {
    if (this.salvando) return;
    this.opcoesSubscription?.unsubscribe();
    this.conteudosSubscription?.unsubscribe();
    this.prazoSubscription?.unsubscribe();
    this.modalAberto = false;
    this.metaEmEdicao = null;
  }

  abrirMetaDoPrazo(prazo: MetaConclusaoPrazo): void {
    this.abrirFormulario();
    this.origemVinculo = prazo.item.contextoTipo ?? prazo.item.tipoVinculo;
    this.contextoId = prazo.item.contextoId ?? prazo.item.id;
    this.formulario.nome = 'Concluir ' + (prazo.item.caminho?.at(-1)?.nome ?? prazo.item.nome);
    this.formulario.categoriaId = prazo.categoriaId;
    this.formulario.tipoVinculo = prazo.item.tipoVinculo;
    this.formulario.vinculoId = prazo.item.id;
    this.formulario.dataLimite = prazo.dataPrevista;
    this.prazoExistente = prazo.dataPrevista;
    if (prazo.dataPrevista < this.formulario.dataInicio)
      this.formulario.dataInicio = prazo.dataPrevista;
    this.carregarVinculos(false);
  }

  carregarVinculos(limparSelecao = true): void {
    this.opcoesSubscription?.unsubscribe();
    this.conteudosSubscription?.unsubscribe();
    this.conteudos = [];
    this.conteudosSolicitados = false;
    this.carregandoConteudos = false;
    this.erroConteudos = '';
    this.carregandoOpcoes = false;
    this.opcoesVinculo = [];
    this.erroOpcoes = '';
    if (limparSelecao) {
      this.prazoSubscription?.unsubscribe();
      this.carregandoPrazo = false;
      this.erroPrazo = '';
      this.prazoExistente = '';
      this.formulario.dataLimite = '';
      this.formulario.tipoVinculo = this.origemVinculo;
      this.formulario.vinculoId = null;
      this.contextoId = null;
    }
    const tipoVinculo = this.origemVinculo;
    const { categoriaId } = this.formulario;
    if (tipoVinculo === 'SEM_VINCULO' || categoriaId == null) return;

    this.carregandoOpcoes = true;
    this.opcoesSubscription = this.service
      .listarOpcoes(tipoVinculo, categoriaId)
      .pipe(
        timeout(15000),
        finalize(() => {
          this.carregandoOpcoes = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (opcoes) => {
          this.opcoesVinculo = opcoes;
          const meta = this.metaEmEdicao;
          if (
            this.contextoId != null &&
            meta &&
            meta.categoriaId === categoriaId &&
            !opcoes.some((opcao) => opcao.id === this.contextoId)
          ) {
            this.opcoesVinculo = [
              ...opcoes,
              { id: this.contextoId, nome: meta.contextoNome ?? meta.vinculoNome ?? meta.nome },
            ];
          }
        },
        error: () => (this.erroOpcoes = 'Não foi possível carregar os vínculos. Tente novamente.'),
      });
  }

  get possuiConteudos(): boolean {
    return ['PLANEJAMENTO', 'MATERIAL', 'PROJETO'].includes(this.origemVinculo);
  }

  get nomeContexto(): string {
    return (
      this.opcoesVinculo.find((opcao) => opcao.id === this.contextoId)?.nome ??
      this.metaEmEdicao?.contextoNome ??
      ''
    );
  }

  get conteudoSelecionado(): string {
    return this.formulario.tipoVinculo === this.origemVinculo
      ? ''
      : `${this.formulario.tipoVinculo}:${this.formulario.vinculoId}`;
  }

  carregarConteudos(limparSelecao = true): void {
    this.conteudosSubscription?.unsubscribe();
    this.conteudos = [];
    this.carregandoConteudos = false;
    this.erroConteudos = '';
    this.conteudosSolicitados = true;
    if (limparSelecao) {
      this.formulario.tipoVinculo = this.origemVinculo;
      this.formulario.vinculoId = this.contextoId;
    }
    const categoriaId = this.formulario.categoriaId;
    if (!this.possuiConteudos || this.contextoId == null || categoriaId == null) return;
    this.carregandoConteudos = true;
    this.conteudosSubscription = this.service
      .listarConteudos(this.origemVinculo, this.contextoId, categoriaId)
      .pipe(
        timeout(15000),
        finalize(() => {
          this.carregandoConteudos = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (conteudos) => {
          this.conteudos = conteudos;
          const meta = this.metaEmEdicao;
          if (
            !limparSelecao &&
            meta?.vinculoId != null &&
            meta.vinculoNome &&
            meta.categoriaId === categoriaId &&
            (meta.contextoTipo ?? meta.tipoVinculo) === this.origemVinculo &&
            (meta.contextoId ?? meta.vinculoId) === this.contextoId &&
            meta.tipoVinculo === this.formulario.tipoVinculo &&
            meta.vinculoId === this.formulario.vinculoId &&
            meta.tipoVinculo !== this.origemVinculo &&
            !conteudos.some(
              (item) => item.tipoVinculo === meta.tipoVinculo && item.id === meta.vinculoId,
            )
          ) {
            this.conteudos = [
              ...conteudos,
              {
                tipoVinculo: meta.tipoVinculo,
                id: meta.vinculoId,
                nome: meta.vinculoNome,
                rotulo: meta.vinculoRotulo ?? this.rotuloVinculo(meta.tipoVinculo),
              },
            ];
          }
        },
        error: () => (this.erroConteudos = 'Não foi possível carregar o conteúdo deste item.'),
      });
  }

  alterarContexto(): void {
    this.conteudosSubscription?.unsubscribe();
    this.conteudos = [];
    this.conteudosSolicitados = false;
    this.carregandoConteudos = false;
    this.erroConteudos = '';
    this.formulario.tipoVinculo = this.origemVinculo;
    this.formulario.vinculoId = this.contextoId;
    this.consultarPrazo();
  }

  selecionarConteudo(chave: string): void {
    if (!chave) {
      this.formulario.tipoVinculo = this.origemVinculo;
      this.formulario.vinculoId = this.contextoId;
      this.consultarPrazo();
      return;
    }
    const item = this.conteudos.find(
      (conteudo) => `${conteudo.tipoVinculo}:${conteudo.id}` === chave,
    );
    if (item) {
      this.formulario.tipoVinculo = item.tipoVinculo;
      this.formulario.vinculoId = item.id;
      this.consultarPrazo();
    }
  }

  consultarPrazo(): void {
    this.prazoSubscription?.unsubscribe();
    this.carregandoPrazo = false;
    this.erroPrazo = '';
    this.prazoExistente = '';
    const { tipoVinculo, vinculoId, categoriaId } = this.formulario;
    if (tipoVinculo === this.metaEmEdicao?.tipoVinculo && vinculoId === this.metaEmEdicao.vinculoId) {
      this.formulario.dataLimite = this.metaEmEdicao.dataLimite ?? '';
      return;
    }
    this.formulario.dataLimite = '';
    if (tipoVinculo === 'SEM_VINCULO' || vinculoId == null || categoriaId == null) return;
    this.carregandoPrazo = true;
    this.prazoSubscription = this.service.consultarPrazoItem(tipoVinculo, vinculoId, categoriaId)
      .pipe(timeout(15000), finalize(() => { this.carregandoPrazo = false; this.cdr.markForCheck(); }))
      .subscribe({
        next: ({ dataPrevista }) => {
          this.prazoExistente = dataPrevista ?? '';
          this.formulario.dataLimite = this.prazoExistente;
        },
        error: () => this.erroPrazo = 'Não foi possível consultar a data prevista.',
      });
  }

  salvar(): void {
    if (this.salvando || this.carregandoOpcoes || this.carregandoConteudos || this.carregandoPrazo || this.erroPrazo) return;
    const dados = this.formulario;
    if (dados.categoriaId == null || !dados.dataLimite) {
      this.erroFormulario = 'Informe a categoria e a data prevista.';
      return;
    }
    if ((dados.tipoVinculo === 'SEM_VINCULO' && !this.metaEmEdicao)
        || (dados.tipoVinculo !== 'SEM_VINCULO' && dados.vinculoId == null)) {
      this.erroFormulario = 'Selecione o vínculo da meta.';
      return;
    }
    const item = this.conteudos.find(conteudo => conteudo.tipoVinculo === dados.tipoVinculo
      && conteudo.id === dados.vinculoId);
    const nomeItem = item?.nome ?? this.opcoesVinculo.find(opcao => opcao.id === this.contextoId)?.nome
      ?? this.metaEmEdicao?.vinculoNome ?? dados.nome;
    const nome = this.metaEmEdicao?.nome ?? `Concluir ${nomeItem}`.slice(0, 180);
    const payload: MetaConclusaoPayload = {
      ...dados,
      nome: nome.trim(),
      categoriaId: dados.categoriaId,
      descricao: dados.descricao.trim() || null,
      dataLimite: dados.dataLimite || null,
      dataInicio: dados.dataLimite < dados.dataInicio ? dados.dataLimite : dados.dataInicio,
      vinculoId: dados.tipoVinculo === 'SEM_VINCULO' ? null : dados.vinculoId,
    };
    const requisicao = this.metaEmEdicao
      ? this.service.atualizar(this.metaEmEdicao.id, payload)
      : this.service.criar(payload);
    this.salvando = true;
    this.erroFormulario = '';
    this.requisicoes.add(
      requisicao
        .pipe(
          finalize(() => {
            this.salvando = false;
            this.cdr.markForCheck();
          }),
        )
        .subscribe({
          next: (meta) => {
            this.metas = [...this.metas.filter((item) => item.id !== meta.id), meta];
            this.versaoPrazos++;
            this.modalAberto = false;
            this.metaEmEdicao = null;
          },
          error: (erro) =>
            (this.erroFormulario = erro.error?.message ?? 'Não foi possível salvar a meta.'),
        }),
    );
  }

  alternarConclusao(meta: MetaConclusao, evento?: Event): void {
    if (evento) (evento.target as HTMLInputElement).checked = meta.concluida;
    if (this.atualizandoIds.has(meta.id)) return;
    this.atualizandoIds.add(meta.id);
    this.erro = '';
    this.requisicoes.add(
      this.service
        .atualizarConclusao(meta.id, !meta.concluida)
        .pipe(
          finalize(() => {
            this.atualizandoIds.delete(meta.id);
            this.cdr.markForCheck();
          }),
        )
        .subscribe({
          next: (atualizada) => {
            this.metas = this.metas.map((item) => (item.id === meta.id ? atualizada : item));
            this.versaoPrazos++;
          },
          error: () => (this.erro = 'Não foi possível atualizar a conclusão da meta.'),
        }),
    );
  }

  excluir(meta: MetaConclusao): void {
    if (this.atualizandoIds.has(meta.id) || !confirm(`Remover a meta “${meta.nome}”?`)) return;
    this.atualizandoIds.add(meta.id);
    this.erro = '';
    this.requisicoes.add(
      this.service
        .excluir(meta.id)
        .pipe(
          finalize(() => {
            this.atualizandoIds.delete(meta.id);
            this.cdr.markForCheck();
          }),
        )
        .subscribe({
          next: () => {
            this.metas = this.metas.filter((item) => item.id !== meta.id);
            this.versaoPrazos++;
          },
          error: () => (this.erro = 'Não foi possível remover a meta.'),
        }),
    );
  }

  atrasada(meta: MetaConclusao): boolean {
    return (
      !meta.concluida &&
      !!meta.dataLimite &&
      meta.dataLimite < formatDate(new Date(), 'yyyy-MM-dd', 'en-US')
    );
  }

  formatarData(data: string): string {
    const [ano, mes, dia] = data.split('-');
    return `${dia}/${mes}/${ano}`;
  }

  rotuloVinculo(tipo: MetaConclusaoVinculo): string {
    return this.tiposVinculo.find((item) => item.valor === tipo)?.nome ?? '';
  }

  private formularioVazio(): FormularioMetaConclusao {
    return {
      nome: '',
      categoriaId: this.perfil.categoriaId,
      descricao: '',
      dataInicio: formatDate(new Date(), 'yyyy-MM-dd', 'en-US'),
      dataLimite: '',
      tipoVinculo: 'SEM_VINCULO',
      vinculoId: null,
    };
  }
}
