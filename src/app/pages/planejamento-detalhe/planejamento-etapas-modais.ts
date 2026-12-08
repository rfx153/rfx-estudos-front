import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import {
  PlanejamentoGrupoAssuntoItem,
  PlanejamentoItemEtapa,
} from '../../services/planejamento.service';
import { TipoRegistro } from '../../services/registro.service';
import { FormActionsComponent } from '../../shared/ui/form-actions/form-actions';

@Component({
  selector: 'app-planejamento-etapas-modais',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    NzButtonModule,
    NzFormModule,
    NzInputModule,
    NzSelectModule,
    FormActionsComponent,
  ],
  templateUrl: './planejamento-etapas-modais.html',
  styleUrl: './planejamento-etapas-modais.css',
})
export class PlanejamentoEtapasModaisComponent {
  @Input() modalEtapasAberto = false;
  @Input() modalEtapaAberto = false;
  @Input() itemSelecionado?: PlanejamentoGrupoAssuntoItem;
  @Input() carregandoEtapas = false;
  @Input() etapas: PlanejamentoItemEtapa[] = [];
  @Input() etapaEditandoId?: number;
  @Input({ required: true }) etapaForm!: FormGroup;
  @Input() tiposRegistro: TipoRegistro[] = [];
  @Input() salvandoEtapa = false;

  @Output() fecharEtapasSolicitado = new EventEmitter<void>();
  @Output() abrirEtapaSolicitado = new EventEmitter<void>();
  @Output() editarEtapaSolicitado = new EventEmitter<PlanejamentoItemEtapa>();
  @Output() excluirEtapaSolicitado = new EventEmitter<PlanejamentoItemEtapa>();
  @Output() fecharEtapaSolicitado = new EventEmitter<void>();
  @Output() salvarEtapaSolicitado = new EventEmitter<void>();

  fecharEtapas(): void {
    this.fecharEtapasSolicitado.emit();
  }

  abrirEtapa(): void {
    this.abrirEtapaSolicitado.emit();
  }

  editarEtapa(etapa: PlanejamentoItemEtapa): void {
    this.editarEtapaSolicitado.emit(etapa);
  }

  excluirEtapa(etapa: PlanejamentoItemEtapa): void {
    this.excluirEtapaSolicitado.emit(etapa);
  }

  fecharEtapa(): void {
    this.fecharEtapaSolicitado.emit();
  }

  salvarEtapa(): void {
    this.salvarEtapaSolicitado.emit();
  }
}
