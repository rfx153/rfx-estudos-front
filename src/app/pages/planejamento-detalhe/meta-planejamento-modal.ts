import { CommonModule, formatDate } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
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
  salvando = false;
  erro = '';

  ngOnInit(): void {
    this.nome = `Concluir ${this.alvo.nome}`.slice(0, 180);
  }

  salvar(): void {
    if (this.salvando) return;
    const nome = this.nome.trim();
    if (!nome || !this.categoriaId || !this.dataInicio) {
      this.erro = 'Informe o nome e a data de início.';
      return;
    }
    if (this.dataLimite && this.dataLimite < this.dataInicio) {
      this.erro = 'A data limite deve ser igual ou posterior ao início.';
      return;
    }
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
