import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { Materia } from '../../services/materia.service';
import { Assunto } from '../../services/registro.service';
import {
  PlanejamentoGrupoAssunto,
  PlanejamentoGrupoMateria,
  PlanejamentoMateria,
} from '../../services/planejamento.service';
import { FormActionsComponent } from '../../shared/ui/form-actions/form-actions';

@Component({
  selector: 'app-planejamento-cadastro-modais',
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
  templateUrl: './planejamento-cadastro-modais.html',
  styleUrl: './planejamento-cadastro-modais.css',
})
export class PlanejamentoCadastroModaisComponent {
  @Input() modalDiscursivaAberto = false;
  @Input() discursivaEditandoId?: number;
  @Input() discursivaMateriaSelecionada?: PlanejamentoMateria;
  @Input({ required: true }) discursivaForm!: FormGroup;
  @Input() salvandoDiscursiva = false;

  @Input() modalMateriaAberto = false;
  @Input() materiaEditandoId?: number;
  @Input({ required: true }) materiaForm!: FormGroup;
  @Input() materiasDisponiveis: Materia[] = [];
  @Input() gruposMaterias: PlanejamentoGrupoMateria[] = [];
  @Input() criandoMateria = false;
  @Input() salvandoMateria = false;

  @Input() modalGrupoMateriaAberto = false;
  @Input() grupoMateriaEditandoId?: number;
  @Input({ required: true }) grupoMateriaForm!: FormGroup;
  @Input() salvandoGrupoMateria = false;

  @Input() modalGrupoAberto = false;
  @Input() grupoEditandoId?: number;
  @Input() quantidadeItensGrupoEditando = 0;
  @Input({ required: true }) grupoForm!: FormGroup;
  @Input() salvandoGrupo = false;

  @Input() modalItemAberto = false;
  @Input() itemEditandoId?: number;
  @Input() grupoSelecionado?: PlanejamentoGrupoAssunto;
  @Input() materiaSelecionada?: PlanejamentoMateria;
  @Input({ required: true }) itemForm!: FormGroup;
  @Input() assuntosDisponiveis: Assunto[] = [];
  @Input() criandoAssunto = false;
  @Input() salvandoItem = false;

  @Output() fecharDiscursivaSolicitado = new EventEmitter<void>();
  @Output() salvarDiscursivaSolicitado = new EventEmitter<void>();
  @Output() fecharMateriaSolicitado = new EventEmitter<void>();
  @Output() salvarMateriaSolicitado = new EventEmitter<void>();
  @Output() cadastrarMateriaSolicitado = new EventEmitter<HTMLInputElement>();
  @Output() fecharGrupoMateriaSolicitado = new EventEmitter<void>();
  @Output() salvarGrupoMateriaSolicitado = new EventEmitter<void>();
  @Output() fecharGrupoSolicitado = new EventEmitter<void>();
  @Output() salvarGrupoSolicitado = new EventEmitter<void>();
  @Output() fecharItemSolicitado = new EventEmitter<void>();
  @Output() salvarItemSolicitado = new EventEmitter<void>();
  @Output() cadastrarAssuntoSolicitado = new EventEmitter<HTMLInputElement>();

  fecharDiscursiva(): void { this.fecharDiscursivaSolicitado.emit(); }
  salvarDiscursiva(): void { this.salvarDiscursivaSolicitado.emit(); }
  fecharMateria(): void { this.fecharMateriaSolicitado.emit(); }
  salvarMateria(): void { this.salvarMateriaSolicitado.emit(); }
  cadastrarMateriaRapida(input: HTMLInputElement): void {
    this.cadastrarMateriaSolicitado.emit(input);
  }
  fecharGrupoMateria(): void { this.fecharGrupoMateriaSolicitado.emit(); }
  salvarGrupoMateria(): void { this.salvarGrupoMateriaSolicitado.emit(); }
  fecharGrupo(): void { this.fecharGrupoSolicitado.emit(); }
  salvarGrupo(): void { this.salvarGrupoSolicitado.emit(); }
  fecharItem(): void { this.fecharItemSolicitado.emit(); }
  salvarItem(): void { this.salvarItemSolicitado.emit(); }
  cadastrarAssuntoRapido(input: HTMLInputElement): void {
    this.cadastrarAssuntoSolicitado.emit(input);
  }
}
