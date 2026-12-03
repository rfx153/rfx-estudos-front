import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { forkJoin, switchMap } from 'rxjs';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { Material, MaterialRequest, MaterialService, TipoMaterial } from '../../services/material.service';
import { PlanejamentoMaterialVinculo, PlanejamentoMateria, PlanejamentoService } from '../../services/planejamento.service';

@Component({
  selector: 'app-planejamento-materiais-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, NzButtonModule, NzFormModule, NzInputModule, NzModalModule, NzSelectModule],
  templateUrl: 'planejamento-materiais-modal.html',
  styleUrl: 'planejamento-materiais-modal.css',
})
export class PlanejamentoMateriaisModalComponent implements OnChanges {
  private readonly planejamentoService = inject(PlanejamentoService);
  private readonly materialService = inject(MaterialService);
  private readonly message = inject(NzMessageService);
  private readonly fb = inject(FormBuilder);

  @Input() visivel = false;
  @Output() visivelChange = new EventEmitter<boolean>();
  @Output() atualizado = new EventEmitter<void>();
  @Input({ required: true }) planejamentoId!: number;
  @Input() planejamentoNome = '';
  @Input() materia?: PlanejamentoMateria;
  @Input() itemId?: number;
  @Input() assuntoNome?: string;

  vinculados: PlanejamentoMaterialVinculo[] = [];
  biblioteca: Material[] = [];
  tipos: TipoMaterial[] = [];
  materialSelecionadoId?: number;
  pesquisa = '';
  carregando = false;
  salvando = false;
  novoAberto = false;

  readonly novoForm = this.fb.group({
    tipoMaterialId: [null as number | null, Validators.required],
    nome: ['', [Validators.required, Validators.maxLength(255)]],
    link: ['', Validators.pattern(/^https?:\/\/.+/i)],
    descricao: [''],
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visivel'] && this.visivel) this.carregar();
  }

  get titulo(): string {
    return this.assuntoNome ? `Materiais · ${this.assuntoNome}` : `Materiais · ${this.materia?.materia.nome || ''}`;
  }

  get materiaisParaVincular(): Material[] {
    const ids = new Set(this.vinculados.map(item => item.material.id));
    const termo = this.pesquisa.trim().toLocaleLowerCase('pt-BR');
    return this.biblioteca.filter(material =>
      !ids.has(material.id) && (!termo || material.nome.toLocaleLowerCase('pt-BR').includes(termo))
    );
  }

  carregar(): void {
    if (!this.materia?.id) return;
    this.carregando = true;
    const vinculados$ = this.itemId
      ? this.planejamentoService.listarMateriaisDoAssunto(this.planejamentoId, this.materia.id, this.itemId)
      : this.planejamentoService.listarMateriaisDaMateria(this.planejamentoId, this.materia.id);
    forkJoin({ vinculados: vinculados$, biblioteca: this.materialService.listar(), tipos: this.materialService.listarTipos() })
      .subscribe({
        next: resultado => {
          this.vinculados = resultado.vinculados;
          this.biblioteca = resultado.biblioteca;
          this.tipos = resultado.tipos;
          this.carregando = false;
        },
        error: () => {
          this.carregando = false;
          this.message.error('Não foi possível carregar os materiais.');
        },
      });
  }

  vincular(): void {
    if (!this.materialSelecionadoId || !this.materia?.id) return;
    this.salvando = true;
    this.requisicaoVinculo(this.materialSelecionadoId).subscribe({
      next: () => this.finalizarAlteracao('Material vinculado.'),
      error: erro => {
        this.salvando = false;
        this.message.error(erro?.status === 409 ? 'Este material já está vinculado.' : 'Não foi possível vincular o material.');
      },
    });
  }

  cadastrarEVincular(): void {
    if (this.novoForm.invalid || !this.materia?.id) {
      this.novoForm.markAllAsTouched();
      return;
    }
    const valor = this.novoForm.getRawValue();
    const dados: MaterialRequest = {
      tipoMaterialId: valor.tipoMaterialId!, nome: valor.nome!.trim(),
      link: valor.link?.trim() || null, descricao: valor.descricao?.trim() || null,
    };
    this.salvando = true;
    this.materialService.criar(dados).pipe(switchMap(material => this.requisicaoVinculo(material.id!))).subscribe({
      next: () => {
        this.novoForm.reset();
        this.novoAberto = false;
        this.finalizarAlteracao('Material cadastrado e vinculado.');
      },
      error: () => {
        this.salvando = false;
        this.message.error('Não foi possível cadastrar e vincular o material.');
      },
    });
  }

  remover(vinculo: PlanejamentoMaterialVinculo): void {
    if (!this.materia?.id) return;
    const requisicao = this.itemId
      ? this.planejamentoService.removerMaterialDoAssunto(this.planejamentoId, this.materia.id, this.itemId, vinculo.vinculoId)
      : this.planejamentoService.removerMaterialDaMateria(this.planejamentoId, this.materia.id, vinculo.vinculoId);
    requisicao.subscribe({
      next: () => this.finalizarAlteracao('Vínculo removido. O material continua na biblioteca.'),
      error: () => this.message.error('Não foi possível remover o vínculo.'),
    });
  }

  fechar(): void {
    this.visivel = false;
    this.visivelChange.emit(false);
  }

  private requisicaoVinculo(materialId: number) {
    return this.itemId
      ? this.planejamentoService.vincularMaterialNoAssunto(this.planejamentoId, this.materia!.id!, this.itemId, materialId)
      : this.planejamentoService.vincularMaterialNaMateria(this.planejamentoId, this.materia!.id!, materialId);
  }

  private finalizarAlteracao(mensagem: string): void {
    this.salvando = false;
    this.materialSelecionadoId = undefined;
    this.message.success(mensagem);
    this.atualizado.emit();
    this.carregar();
  }
}
