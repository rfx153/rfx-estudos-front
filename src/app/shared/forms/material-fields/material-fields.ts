import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { TipoMaterial } from '../../../services/material.service';

@Component({
  selector: 'app-material-fields',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, NzFormModule, NzInputModule, NzSelectModule],
  templateUrl: './material-fields.html',
  styleUrl: './material-fields.css',
})
export class MaterialFieldsComponent {
  @Input({ required: true }) form!: FormGroup;
  @Input() tipos: TipoMaterial[] = [];
  @Input() descricaoRows = 3;
  @Input() compact = false;
  @Input() nomePlaceholder = 'Ex.: Curso completo, livro ou apostila';
}
