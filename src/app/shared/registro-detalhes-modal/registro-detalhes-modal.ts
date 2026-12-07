import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { Registro } from '../../services/registro.service';
import { calcularPercentualDesempenho, classeDesempenho } from '../desempenho';
import { TipoDiscursiva } from '../../services/planejamento.service';

@Component({
  selector: 'app-registro-detalhes-modal',
  standalone: true,
  imports: [CommonModule, NzModalModule, NzTagModule, NzButtonModule],
  templateUrl: './registro-detalhes-modal.html',
  styleUrl: './registro-detalhes-modal.css'
})
export class RegistroDetalhesModalComponent {
  readonly classeDesempenho = classeDesempenho;
  @Input() visivel = false;
  @Input() titulo = 'Detalhes do estudo';
  @Input() registros: Registro[] = [];
  @Output() visivelChange = new EventEmitter<boolean>();
  @Output() editar = new EventEmitter<Registro>();

  fechar(): void {
    this.visivel = false;
    this.visivelChange.emit(false);
  }

  aproveitamento(feitas = 0, acertadas = 0): string {
    if (!feitas) return '0%';
    return `${this.percentualAproveitamento(feitas, acertadas)}%`;
  }

  percentualAproveitamento(feitas = 0, acertadas = 0): number {
    return calcularPercentualDesempenho(feitas, acertadas);
  }

  editarRegistro(registro: Registro): void {
    this.editar.emit(registro);
  }

  rotuloTipoDiscursiva(tipo?: TipoDiscursiva | null): string {
    if (!tipo) return 'Discursiva';
    return {
      REDACAO: 'Redação',
      ESTUDO_DE_CASO: 'Estudo de caso',
      QUESTAO_ABERTA: 'Questão aberta',
      PECA_PRATICA: 'Peça prática',
      OUTRO: 'Outro',
    }[tipo];
  }
}
