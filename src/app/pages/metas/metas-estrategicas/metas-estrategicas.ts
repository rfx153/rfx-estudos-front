import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, Input, OnChanges, OnDestroy, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, finalize, timeout } from 'rxjs';
import { MetaEstrategica, MetaEstrategicaPayload, MetaEstrategicaService, PeriodicidadeEstrategica, StatusEstrategico } from '../../../services/meta-estrategica.service';
import { PerfilService } from '../../../services/perfil.service';

interface Formulario {
  nome: string; descricao: string; categoriaId: number | null; periodicidade: PeriodicidadeEstrategica;
  mes: string; status: StatusEstrategico; observacoes: string;
}
interface Grupo { id: number; nome: string; cor: string; metas: MetaEstrategica[] }

@Component({
  selector: 'app-metas-estrategicas', standalone: true, imports: [CommonModule, FormsModule],
  templateUrl: './metas-estrategicas.html', styleUrl: './metas-estrategicas.css',
})
export class MetasEstrategicasComponent implements OnChanges, OnDestroy {
  @Input() integrado = false;
  @Input() periodoIntegrado: PeriodicidadeEstrategica = 'MENSAL';
  @Input() referenciaIntegrada = '';
  private readonly service = inject(MetaEstrategicaService);
  protected readonly perfil = inject(PerfilService);
  private readonly cdr = inject(ChangeDetectorRef);
  private consulta?: Subscription;
  private categoriaConsultada: number | null | undefined;
  private readonly acoes = new Subscription();
  readonly periodos: { valor: PeriodicidadeEstrategica; nome: string; meses: number }[] = [
    { valor: 'MENSAL', nome: 'Mensal', meses: 1 }, { valor: 'TRIMESTRAL', nome: 'Trimestral', meses: 3 },
    { valor: 'SEMESTRAL', nome: 'Semestral', meses: 6 }, { valor: 'ANUAL', nome: 'Anual', meses: 12 },
  ];
  readonly statusOpcoes: { valor: StatusEstrategico; nome: string }[] = [
    { valor: 'NAO_INICIADA', nome: 'Não iniciada' }, { valor: 'EM_ANDAMENTO', nome: 'Em andamento' },
    { valor: 'ALCANCADA', nome: 'Alcançada' }, { valor: 'CANCELADA', nome: 'Cancelada' },
  ];
  periodicidade: PeriodicidadeEstrategica = 'MENSAL';
  referencia = inicioPeriodo(new Date(), 'MENSAL');
  metas: MetaEstrategica[] = [];
  carregando = false;
  erro = '';
  modalAberto = false;
  salvando = false;
  erroFormulario = '';
  editando: MetaEstrategica | null = null;
  formulario: Formulario = this.formularioVazio();
  readonly atualizando = new Set<number>();

  constructor() {
    effect(() => {
      const categoriaId = this.perfil.categoriaId;
      if (categoriaId !== this.categoriaConsultada) this.carregar(categoriaId);
    });
  }
  ngOnChanges(): void {
    if (!this.integrado || !this.referenciaIntegrada) return;
    const [ano, mes] = this.referenciaIntegrada.split('-').map(Number);
    this.periodicidade = this.periodoIntegrado;
    this.referencia = inicioPeriodo(dataLocal(ano, mes - 1), this.periodicidade);
    this.carregar();
  }
  ngOnDestroy(): void { this.consulta?.unsubscribe(); this.acoes.unsubscribe(); }
  get tituloPeriodo(): string {
    const ano = this.referencia.getFullYear();
    const mes = this.referencia.getMonth();
    if (this.periodicidade === 'MENSAL') return this.referencia.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    if (this.periodicidade === 'TRIMESTRAL') return `${Math.floor(mes / 3) + 1}º trimestre de ${ano}`;
    if (this.periodicidade === 'SEMESTRAL') return `${Math.floor(mes / 6) + 1}º semestre de ${ano}`;
    return `Ano de ${ano}`;
  }
  get grupos(): Grupo[] {
    const grupos = new Map<number, Grupo>();
    for (const meta of this.metas) {
      if (!grupos.has(meta.categoriaId)) grupos.set(meta.categoriaId, { id: meta.categoriaId, nome: meta.categoriaNome, cor: meta.categoriaCor, metas: [] });
      grupos.get(meta.categoriaId)!.metas.push(meta);
    }
    return [...grupos.values()];
  }
  get categoriaAtualInativa(): boolean {
    return !!this.editando && !this.perfil.categorias().some(categoria => categoria.id === this.editando!.categoriaId);
  }
  mudarPeriodicidade(periodicidade: PeriodicidadeEstrategica): void {
    this.periodicidade = periodicidade;
    this.referencia = inicioPeriodo(this.referencia, periodicidade);
    this.carregar();
  }
  navegar(direcao: number): void {
    const meses = this.periodos.find(p => p.valor === this.periodicidade)!.meses;
    this.referencia = dataLocal(this.referencia.getFullYear(), this.referencia.getMonth() + direcao * meses);
    this.carregar();
  }
  periodoAtual(): void { this.referencia = inicioPeriodo(new Date(), this.periodicidade); this.carregar(); }
  carregar(categoriaId: number | null = this.perfil.categoriaId): void {
    this.categoriaConsultada = categoriaId;
    this.consulta?.unsubscribe(); this.carregando = true; this.erro = '';
    this.consulta = this.service.listar(this.periodicidade, dataISO(this.referencia), categoriaId)
      .pipe(timeout(15000), finalize(() => { this.carregando = false; this.cdr.markForCheck(); }))
      .subscribe({ next: metas => this.metas = metas, error: () => { this.metas = []; this.erro = 'Não foi possível carregar as metas estratégicas.'; } });
  }
  abrir(meta?: MetaEstrategica): void {
    this.editando = meta ?? null;
    this.formulario = meta ? {
      nome: meta.nome, descricao: meta.descricao ?? '', categoriaId: meta.categoriaId,
      periodicidade: meta.periodicidade, mes: meta.periodoReferencia.slice(0, 7),
      status: meta.status, observacoes: meta.observacoes ?? '',
    } : this.formularioVazio();
    this.erroFormulario = ''; this.modalAberto = true; this.cdr.markForCheck();
  }
  fechar(): void { if (!this.salvando) { this.modalAberto = false; this.editando = null; } }
  salvar(): void {
    if (this.salvando) return;
    const f = this.formulario;
    if (!f.nome.trim() || f.nome.trim().length > 180 || f.categoriaId == null || !/^\d{4}-(0[1-9]|1[0-2])$/.test(f.mes)) {
      this.erroFormulario = 'Informe o nome, a categoria e o período.'; return;
    }
    const [ano, mes] = f.mes.split('-').map(Number);
    if (ano < 1) { this.erroFormulario = 'Informe um período válido.'; return; }
    const referencia = inicioPeriodo(dataLocal(ano, mes - 1), f.periodicidade);
    const dados: MetaEstrategicaPayload = { nome: f.nome.trim(), descricao: f.descricao.trim() || null,
      categoriaId: f.categoriaId, periodicidade: f.periodicidade, periodoReferencia: dataISO(referencia),
      status: f.status, observacoes: f.observacoes.trim() || null };
    this.erroFormulario = ''; this.salvando = true;
    const pedido = this.editando ? this.service.atualizar(this.editando.id, dados) : this.service.criar(dados);
    this.acoes.add(pedido.pipe(timeout(15000), finalize(() => { this.salvando = false; this.cdr.markForCheck(); }))
      .subscribe({ next: () => { this.modalAberto = false; this.editando = null; this.carregar(); },
        error: erro => this.erroFormulario = erro.error?.message || 'Não foi possível salvar a meta.' }));
  }
  alterarStatus(meta: MetaEstrategica, evento: Event): void {
    const select = evento.target as HTMLSelectElement;
    const status = select.value as StatusEstrategico;
    select.value = meta.status;
    if (status === meta.status || this.atualizando.has(meta.id)) return;
    this.atualizando.add(meta.id); this.erro = '';
    this.acoes.add(this.service.atualizarStatus(meta.id, status).pipe(timeout(15000),
      finalize(() => { this.atualizando.delete(meta.id); this.cdr.markForCheck(); }))
      .subscribe({ next: atualizada => { this.metas = this.metas.map(item => item.id === atualizada.id ? atualizada : item); },
        error: () => this.erro = 'Não foi possível atualizar o status.' }));
  }
  excluir(meta: MetaEstrategica): void {
    if (this.atualizando.has(meta.id) || !window.confirm(`Excluir a meta “${meta.nome}”?`)) return;
    this.atualizando.add(meta.id); this.erro = '';
    this.acoes.add(this.service.excluir(meta.id).pipe(timeout(15000),
      finalize(() => { this.atualizando.delete(meta.id); this.cdr.markForCheck(); }))
      .subscribe({ next: () => this.metas = this.metas.filter(item => item.id !== meta.id),
        error: () => this.erro = 'Não foi possível excluir a meta.' }));
  }
  private formularioVazio(): Formulario {
    return { nome: '', descricao: '', categoriaId: this.perfil.categoriaId, periodicidade: this.periodicidade,
      mes: dataISO(this.referencia).slice(0, 7), status: 'NAO_INICIADA', observacoes: '' };
  }
}

function inicioPeriodo(data: Date, periodicidade: PeriodicidadeEstrategica): Date {
  const meses = { MENSAL: 1, TRIMESTRAL: 3, SEMESTRAL: 6, ANUAL: 12 }[periodicidade];
  return dataLocal(data.getFullYear(), Math.floor(data.getMonth() / meses) * meses);
}
function dataLocal(ano: number, mes: number): Date {
  const data = new Date(0);
  data.setFullYear(ano, mes, 1);
  data.setHours(12, 0, 0, 0);
  return data;
}
function dataISO(data: Date): string {
  return `${String(data.getFullYear()).padStart(4, '0')}-${String(data.getMonth() + 1).padStart(2, '0')}-01`;
}
