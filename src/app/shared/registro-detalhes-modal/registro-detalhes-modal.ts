import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { Registro } from '../../services/registro.service';
import { classeDesempenho } from '../desempenho';
import {
  formatarAproveitamento,
  percentualAproveitamento,
  rotuloTipoDiscursiva,
} from '../registro-formatters';

@Component({
  selector: 'app-registro-detalhes-modal',
  standalone: true,
  imports: [CommonModule, NzModalModule, NzTagModule, NzButtonModule],
  templateUrl: './registro-detalhes-modal.html',
  styleUrl: './registro-detalhes-modal.css'
})
export class RegistroDetalhesModalComponent {
  readonly classeDesempenho = classeDesempenho;
  readonly aproveitamento = formatarAproveitamento;
  readonly percentualAproveitamento = percentualAproveitamento;
  readonly rotuloTipoDiscursiva = rotuloTipoDiscursiva;
  @Input() visivel = false;
  @Input() titulo = 'Detalhes do estudo';
  @Input() registros: Registro[] = [];
  @Output() visivelChange = new EventEmitter<boolean>();
  @Output() editar = new EventEmitter<Registro>();

  fechar(): void {
    this.visivel = false;
    this.visivelChange.emit(false);
  }

  editarRegistro(registro: Registro): void {
    this.editar.emit(registro);
  }
}
