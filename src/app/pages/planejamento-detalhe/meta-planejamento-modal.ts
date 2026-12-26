import { CommonModule, formatDate } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, timeout } from 'rxjs';
import { MetaConclusaoService, MetaConclusaoVinculo } from '../../services/meta-conclusao.service';

export interface AlvoMetaPlanejamento {
  tipo: MetaConclusaoVinculo;
  id: number;
  nome: string;
}

@Component({
  selector: 'app-meta-planejamento-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './meta-planejamento-modal.html',
  styleUrl: './meta-planejamento-modal.css',
})
export class MetaPlanejamentoModalComponent {
  private readonly service = inject(MetaConclusaoService);
  private readonly cdr = inject(ChangeDetectorRef);
  @Input({ required: true }) alvo!: AlvoMetaPlanejamento;
  @Input({ required: true }) categoriaId!: number;
  @Output() fechar = new EventEmitter<void>();
  @Output() salva = new EventEmitter<void>();

  nome = '';
  descricao = '';
  dataInicio = formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
  dataLimite = '';
  carregandoPrazo = true;
  prazoExistente = '';
  salvando = false;
  erro = '';

  ngOnInit(): void {
    this.nome = `Concluir ${this.alvo.nome}`.slice(0, 180);
    this.service.listarPrazos(this.categoriaId).pipe(timeout(15000), finalize(() => {
      this.carregandoPrazo = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: prazos => {
        const prazo = prazos.find(item => item.item.tipoVinculo === this.alvo.tipo
          && item.item.id === this.alvo.id && item.origem !== 'Meta');
        this.prazoExistente = prazo?.dataPrevista ?? '';
        this.dataLimite = this.prazoExistente;
      },
      error: () => this.erro = 'Não foi possível consultar a data prevista. Feche e tente novamente.',
    });
  }

  salvar(): void {
    if (this.salvando || this.carregandoPrazo) return;
    const nome = this.nome.trim();
    if (!nome || !this.categoriaId || !this.dataLimite) {
      this.erro = 'Informe a data prevista.';
      return;
    }
    if (this.dataLimite < this.dataInicio) this.dataInicio = this.dataLimite;
    this.erro = '';
    this.salvando = true;
    this.service.criar({
      nome, categoriaId: this.categoriaId, descricao: this.descricao.trim() || null,
      dataInicio: this.dataInicio, dataLimite: this.dataLimite || null,
      tipoVinculo: this.alvo.tipo, vinculoId: this.alvo.id,
    }).pipe(finalize(() => { this.salvando = false; this.cdr.markForCheck(); })).subscribe({
      next: () => this.salva.emit(),
      error: erro => this.erro = erro.error?.message || 'Não foi possível salvar a meta.',
    });
  }
}
