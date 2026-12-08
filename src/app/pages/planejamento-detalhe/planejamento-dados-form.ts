import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { Categoria } from '../../services/categoria.service';
import { ProjetoOpcao } from '../../services/projeto.service';

@Component({
  selector: 'app-planejamento-dados-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    NzButtonModule,
    NzFormModule,
    NzInputModule,
    NzSelectModule,
  ],
  templateUrl: './planejamento-dados-form.html',
  styleUrl: './planejamento-dados-form.css',
})
export class PlanejamentoDadosFormComponent {
  @Input() id?: number;
  @Input({ required: true }) form!: FormGroup;
  @Input() carregando = false;
  @Input() salvando = false;
  @Input() categorias: Categoria[] = [];
  @Input() projetos: ProjetoOpcao[] = [];
  @Input() carregandoProjetos = false;
  @Input() exibirCategoria = false;

  @Output() salvarSolicitado = new EventEmitter<void>();
  @Output() voltarSolicitado = new EventEmitter<void>();
  @Output() abrirProjetosSolicitado = new EventEmitter<void>();
  @Output() categoriaAlterada = new EventEmitter<void>();
  @Output() modoAlterado = new EventEmitter<void>();

  salvar(): void {
    this.salvarSolicitado.emit();
  }

  voltar(): void {
    this.voltarSolicitado.emit();
  }
}
