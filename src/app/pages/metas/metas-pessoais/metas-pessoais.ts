import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, finalize, timeout } from 'rxjs';
import { MetaPessoal, MetaPessoalPayload, MetaPessoalService } from '../../../services/meta-pessoal.service';

@Component({
  selector: 'app-metas-pessoais',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './metas-pessoais.html',
  styleUrl: './metas-pessoais.css',
})
export class MetasPessoaisComponent implements OnInit, OnDestroy {
  @Input() inicioPeriodo = '';
  @Input() fimPeriodo = '';
  @Input() dataInicial = '';
  @Input() somenteSemPrazo = false;
  private readonly service = inject(MetaPessoalService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly requisicoes = new Subscription();
  metas: MetaPessoal[] = [];
  carregando = false;
  salvando = false;
  erro = '';
  erroFormulario = '';
  modalAberto = false;
  editando: MetaPessoal | null = null;
  formulario = { nome: '', descricao: '', dataLimite: '' };
  readonly atualizando = new Set<number>();

  ngOnInit(): void { this.carregar(); }
  ngOnDestroy(): void { this.requisicoes.unsubscribe(); }
  get metasDoPeriodo(): MetaPessoal[] {
    return this.metas.filter(meta => this.somenteSemPrazo
      ? !meta.dataLimite
      : !!meta.dataLimite && meta.dataLimite >= this.inicioPeriodo && meta.dataLimite <= this.fimPeriodo);
  }
  carregar(): void {
    this.carregando = true;
    this.erro = '';
    this.requisicoes.add(this.service.listar().pipe(timeout(15000), finalize(() => {
      this.carregando = false; this.cdr.markForCheck();
    })).subscribe({ next: metas => this.metas = metas, error: () => this.erro = 'Não foi possível carregar as metas pessoais.' }));
  }
  abrir(meta?: MetaPessoal): void {
    this.editando = meta ?? null;
    this.formulario = meta
      ? { nome: meta.nome, descricao: meta.descricao ?? '', dataLimite: meta.dataLimite ?? '' }
      : { nome: '', descricao: '', dataLimite: this.somenteSemPrazo ? '' : this.dataInicial };
    this.erroFormulario = '';
    this.modalAberto = true;
    this.cdr.markForCheck();
  }
  fechar(): void { if (!this.salvando) this.modalAberto = false; }
  salvar(): void {
    if (this.salvando) return;
    const nome = this.formulario.nome.trim();
    if (!nome || nome.length > 180) { this.erroFormulario = 'Informe o nome da meta com até 180 caracteres.'; return; }
    const dados: MetaPessoalPayload = { nome, descricao: this.formulario.descricao.trim() || null, dataLimite: this.formulario.dataLimite || null };
    const pedido = this.editando ? this.service.atualizar(this.editando.id, dados) : this.service.criar(dados);
    this.salvando = true;
    this.erroFormulario = '';
    this.requisicoes.add(pedido.pipe(timeout(15000), finalize(() => { this.salvando = false; this.cdr.markForCheck(); }))
      .subscribe({ next: meta => { this.metas = [...this.metas.filter(item => item.id !== meta.id), meta]; this.modalAberto = false; },
        error: () => this.erroFormulario = 'Não foi possível salvar a meta pessoal.' }));
  }
  alternar(meta: MetaPessoal, evento: Event): void {
    (evento.target as HTMLInputElement).checked = meta.concluida;
    if (this.atualizando.has(meta.id)) return;
    this.atualizando.add(meta.id); this.erro = '';
    this.requisicoes.add(this.service.atualizarConclusao(meta.id, !meta.concluida).pipe(timeout(15000), finalize(() => {
      this.atualizando.delete(meta.id); this.cdr.markForCheck();
    })).subscribe({ next: atualizada => this.metas = this.metas.map(item => item.id === meta.id ? atualizada : item),
      error: () => this.erro = 'Não foi possível atualizar a meta pessoal.' }));
  }
  excluir(meta: MetaPessoal): void {
    if (this.atualizando.has(meta.id) || !confirm(`Remover a meta pessoal “${meta.nome}”?`)) return;
    this.atualizando.add(meta.id); this.erro = '';
    this.requisicoes.add(this.service.excluir(meta.id).pipe(timeout(15000), finalize(() => {
      this.atualizando.delete(meta.id); this.cdr.markForCheck();
    })).subscribe({ next: () => this.metas = this.metas.filter(item => item.id !== meta.id),
      error: () => this.erro = 'Não foi possível remover a meta pessoal.' }));
  }
}
