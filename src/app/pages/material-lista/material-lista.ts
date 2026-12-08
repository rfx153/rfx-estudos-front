import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzSelectModule } from 'ng-zorro-antd/select';
import {
  Material,
  MaterialRequest,
  MaterialService,
  TipoMaterial,
} from '../../services/material.service';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header';
import { ContentStateComponent } from '../../shared/ui/content-state/content-state';
import { FormActionsComponent } from '../../shared/ui/form-actions/form-actions';
import { MaterialFieldsComponent } from '../../shared/forms/material-fields/material-fields';

@Component({
  selector: 'app-material-lista',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    NzButtonModule,
    NzCardModule,
    NzFormModule,
    NzInputModule,
    NzSelectModule,
    PageHeaderComponent,
    ContentStateComponent,
    FormActionsComponent,
    MaterialFieldsComponent,
  ],
  templateUrl: 'material-lista.html',
  styleUrl: 'material-lista.css',
})
export class MaterialListaComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(MaterialService);
  private readonly message = inject(NzMessageService);

  readonly form = this.fb.group({
    tipoMaterialId: [null as number | null, Validators.required],
    nome: ['', [Validators.required, Validators.maxLength(255)]],
    link: ['', Validators.pattern(/^https?:\/\/.+/i)],
    descricao: [''],
  });

  materiais: Material[] = [];
  tipos: TipoMaterial[] = [];
  pesquisa = '';
  tipoFiltro: number | null = null;
  incluirInativos = false;
  pesquisaRealizada = false;
  materialEditando?: Material;
  carregando = false;
  salvando = false;

  ngOnInit(): void {
    this.service.listarTipos().subscribe({
      next: tipos => (this.tipos = tipos),
      error: () => this.message.error('Não foi possível carregar os tipos de material.'),
    });
  }

  carregar(): void {
    if (!this.temFiltrosSelecionados) {
      this.limparPesquisa();
      this.message.warning('Informe um nome ou selecione um tipo para consultar a biblioteca.');
      return;
    }

    this.carregando = true;
    this.pesquisaRealizada = true;
    this.service
      .listar(this.pesquisa, this.tipoFiltro, this.incluirInativos)
      .pipe(finalize(() => (this.carregando = false)))
      .subscribe({
        next: materiais => (this.materiais = materiais),
        error: () => this.message.error('Não foi possível carregar a biblioteca.'),
      });
  }

  get temFiltrosSelecionados(): boolean {
    return !!this.pesquisa.trim() || this.tipoFiltro !== null;
  }

  limparFiltros(): void {
    this.pesquisa = '';
    this.tipoFiltro = null;
    this.incluirInativos = false;
    this.limparPesquisa();
  }

  limparPesquisa(): void {
    this.materiais = [];
    this.pesquisaRealizada = false;
    this.carregando = false;
  }

  salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const valor = this.form.getRawValue();
    const dados: MaterialRequest = {
      tipoMaterialId: valor.tipoMaterialId!,
      nome: valor.nome!.trim(),
      link: valor.link?.trim() || null,
      descricao: valor.descricao?.trim() || null,
    };
    const requisicao = this.materialEditando?.id
      ? this.service.atualizar(this.materialEditando.id, dados)
      : this.service.criar(dados);

    this.salvando = true;
    requisicao.pipe(finalize(() => (this.salvando = false))).subscribe({
      next: () => {
        this.message.success(this.materialEditando ? 'Material atualizado.' : 'Material cadastrado.');
        this.cancelarEdicao();
        if (this.pesquisaRealizada && this.temFiltrosSelecionados) {
          this.carregar();
        }
      },
      error: () => this.message.error('Não foi possível salvar o material.'),
    });
  }

  editar(material: Material): void {
    this.materialEditando = material;
    this.form.setValue({
      tipoMaterialId: material.tipoMaterial?.id ?? null,
      nome: material.nome,
      link: material.link ?? '',
      descricao: material.descricao ?? '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelarEdicao(): void {
    this.materialEditando = undefined;
    this.form.reset({ tipoMaterialId: null, nome: '', link: '', descricao: '' });
  }

  inativar(material: Material): void {
    if (!material.id || !window.confirm(`Inativar o material "${material.nome}"?`)) return;
    this.service.inativar(material.id).subscribe({
      next: () => {
        this.message.success('Material inativado. O histórico foi preservado.');
        if (this.pesquisaRealizada && this.temFiltrosSelecionados) {
          this.carregar();
        }
      },
      error: () => this.message.error('Não foi possível inativar o material.'),
    });
  }
}
