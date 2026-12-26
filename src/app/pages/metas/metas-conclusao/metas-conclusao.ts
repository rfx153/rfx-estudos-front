import { CommonModule, formatDate } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, finalize, timeout } from 'rxjs';
import {
  MetaConclusao,
  MetaConclusaoOpcao,
  MetaConclusaoPayload,
  MetaConclusaoService,
  MetaConclusaoVinculo,
} from '../../../services/meta-conclusao.service';
import { PerfilService } from '../../../services/perfil.service';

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
  imports: [CommonModule, FormsModule],
  templateUrl: './metas-conclusao.html',
  styleUrl: './metas-conclusao.css',
})
export class MetasConclusaoComponent implements OnInit, OnDestroy {
  private readonly service = inject(MetaConclusaoService);
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly perfil = inject(PerfilService);
  private readonly requisicoes = new Subscription();
  private opcoesSubscription?: Subscription;

  readonly tiposVinculo: { valor: MetaConclusaoVinculo; nome: string }[] = [
    { valor: 'SEM_VINCULO', nome: 'Sem vínculo' },
    { valor: 'PLANEJAMENTO', nome: 'Planejamento' },
    { valor: 'MATERIA', nome: 'Matéria' },
    { valor: 'ASSUNTO', nome: 'Assunto' },
    { valor: 'MATERIAL', nome: 'Material' },
    { valor: 'PROJETO', nome: 'Projeto' },
    { valor: 'ETAPA_PROJETO', nome: 'Etapa de projeto' },
  ];

  metas: MetaConclusao[] = [];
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
  readonly atualizandoIds = new Set<number>();

  ngOnInit(): void {
    this.carregar();
  }

  ngOnDestroy(): void {
    this.opcoesSubscription?.unsubscribe();
    this.requisicoes.unsubscribe();
  }

  get metasFiltradas(): MetaConclusao[] {
    return this.metas
      .filter((meta) => {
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
    this.metaEmEdicao = meta ?? null;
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
  }

  fecharFormulario(): void {
    if (this.salvando) return;
    this.opcoesSubscription?.unsubscribe();
    this.modalAberto = false;
    this.metaEmEdicao = null;
  }

  carregarVinculos(limparSelecao = true): void {
    this.opcoesSubscription?.unsubscribe();
    this.carregandoOpcoes = false;
    this.opcoesVinculo = [];
    this.erroOpcoes = '';
    if (limparSelecao) this.formulario.vinculoId = null;
    const { tipoVinculo, categoriaId } = this.formulario;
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
            meta?.vinculoId &&
            meta.vinculoNome &&
            meta.categoriaId === categoriaId &&
            meta.tipoVinculo === tipoVinculo &&
            meta.vinculoId === this.formulario.vinculoId &&
            !opcoes.some((opcao) => opcao.id === meta.vinculoId)
          ) {
            this.opcoesVinculo = [...opcoes, { id: meta.vinculoId, nome: meta.vinculoNome }];
          }
        },
        error: () => (this.erroOpcoes = 'Não foi possível carregar os vínculos. Tente novamente.'),
      });
  }

  salvar(): void {
    if (this.salvando) return;
    const dados = this.formulario;
    if (
      !dados.nome.trim() ||
      dados.nome.trim().length > 180 ||
      dados.categoriaId == null ||
      !dados.dataInicio
    ) {
      this.erroFormulario = 'Preencha o nome, a categoria e a data de início.';
      return;
    }
    if (dados.dataLimite && dados.dataLimite < dados.dataInicio) {
      this.erroFormulario = 'A data limite deve ser igual ou posterior ao início.';
      return;
    }
    if (dados.tipoVinculo !== 'SEM_VINCULO' && dados.vinculoId == null) {
      this.erroFormulario = 'Selecione o vínculo da meta.';
      return;
    }
    const payload: MetaConclusaoPayload = {
      ...dados,
      nome: dados.nome.trim(),
      categoriaId: dados.categoriaId,
      descricao: dados.descricao.trim() || null,
      dataLimite: dados.dataLimite || null,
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
          next: (atualizada) =>
            (this.metas = this.metas.map((item) => (item.id === meta.id ? atualizada : item))),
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
          next: () => (this.metas = this.metas.filter((item) => item.id !== meta.id)),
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
