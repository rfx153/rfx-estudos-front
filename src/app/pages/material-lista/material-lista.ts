import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { finalize, of, switchMap } from 'rxjs';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzSelectModule } from 'ng-zorro-antd/select';
import {
  Material,
  MaterialItem,
  MaterialItemRequest,
  MaterialItemTipo,
  MaterialRequest,
  MaterialService,
  TipoMaterial,
} from '../../services/material.service';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header';
import { ContentStateComponent } from '../../shared/ui/content-state/content-state';
import { FormActionsComponent } from '../../shared/ui/form-actions/form-actions';
import { MaterialFieldsComponent } from '../../shared/forms/material-fields/material-fields';
import { Planejamento, PlanejamentoAssuntoOpcao, PlanejamentoMateria, PlanejamentoService } from '../../services/planejamento.service';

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
  private readonly planejamentoService = inject(PlanejamentoService);
  private readonly message = inject(NzMessageService);

  readonly form = this.fb.group({
    tipoMaterialId: [null as number | null, Validators.required],
    nome: ['', [Validators.required, Validators.maxLength(255)]],
    link: ['', Validators.pattern(/^https?:\/\/.+/i)],
    descricao: [''],
  });

  readonly itemForm = this.fb.group({
    itemPaiId: [null as number | null],
    tipo: ['CAPITULO' as MaterialItemTipo, Validators.required],
    nome: ['', [Validators.required, Validators.maxLength(150)]],
    ordem: [null as number | null, Validators.min(1)],
    duracaoMinutos: [null as number | null, Validators.min(1)],
    link: ['', Validators.pattern(/^https?:\/\/.+/i)],
    descricao: [''],
  });

  readonly tiposItem: Array<{ valor: MaterialItemTipo; nome: string }> = [
    { valor: 'PARTE', nome: 'Parte' },
    { valor: 'CAPITULO', nome: 'Capítulo' },
    { valor: 'SECAO', nome: 'Seção' },
    { valor: 'AULA', nome: 'Aula' },
    { valor: 'VIDEO', nome: 'Vídeo' },
    { valor: 'ATIVIDADE', nome: 'Atividade' },
    { valor: 'OUTRO', nome: 'Outro' },
  ];

  readonly destinos = ['BIBLIOTECA', 'PLANEJAMENTO', 'MATERIA', 'ASSUNTO'] as const;
  destino: (typeof this.destinos)[number] = 'BIBLIOTECA';
  planejamentos: Planejamento[] = [];
  materiasPlanejadas: PlanejamentoMateria[] = [];
  assuntosPlanejados: PlanejamentoAssuntoOpcao[] = [];
  planejamentoId: number | null = null;
  planejamentoMateriaId: number | null = null;
  itemId: number | null = null;

  materiais: Material[] = [];
  tipos: TipoMaterial[] = [];
  pesquisa = '';
  tipoFiltro: number | null = null;
  incluirInativos = false;
  pesquisaRealizada = false;
  materialEditando?: Material;
  carregando = false;
  salvando = false;
  materialEstrutura?: Material;
  estrutura: MaterialItem[] = [];
  itemEditando?: MaterialItem;
  carregandoEstrutura = false;
  salvandoItem = false;
  carregandoPlanejamentos = false;
  private planejamentosCarregados = false;

  ngOnInit(): void {
    this.service.listarTipos().subscribe({
      next: tipos => (this.tipos = tipos),
      error: () => this.message.error('Não foi possível carregar os tipos de material.'),
    });
  }

  alterarDestino(destino: (typeof this.destinos)[number]): void {
    this.destino = destino;
    if (destino === 'BIBLIOTECA') return;
    this.carregarPlanejamentos();
    if (!this.planejamentoId) {
      this.materiasPlanejadas = [];
      this.assuntosPlanejados = [];
      return;
    }
    if (destino === 'PLANEJAMENTO') return;
    this.carregarMateriasPlanejadas();
  }

  alterarPlanejamento(planejamentoId: number | null): void {
    this.planejamentoId = planejamentoId;
    this.planejamentoMateriaId = null;
    this.itemId = null;
    this.materiasPlanejadas = [];
    this.assuntosPlanejados = [];
    if (planejamentoId && this.destino !== 'PLANEJAMENTO') this.carregarMateriasPlanejadas();
  }

  alterarMateria(planejamentoMateriaId: number | null): void {
    this.planejamentoMateriaId = planejamentoMateriaId;
    this.itemId = null;
    this.assuntosPlanejados = [];
    if (!this.planejamentoId || !planejamentoMateriaId) return;
    this.planejamentoService.listarAssuntosDaMateria(this.planejamentoId, planejamentoMateriaId).subscribe({
      next: assuntos => (this.assuntosPlanejados = assuntos),
      error: () => this.message.error('Não foi possível carregar os assuntos do planejamento.'),
    });
  }

  private carregarMateriasPlanejadas(): void {
    if (!this.planejamentoId) return;
    this.planejamentoService.listarMaterias(this.planejamentoId).subscribe({
      next: materias => (this.materiasPlanejadas = materias),
      error: () => this.message.error('Não foi possível carregar as matérias do planejamento.'),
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
    if (this.destino !== 'BIBLIOTECA'
      && (!this.planejamentoId
        || ((this.destino === 'MATERIA' || this.destino === 'ASSUNTO') && !this.planejamentoMateriaId)
        || (this.destino === 'ASSUNTO' && !this.itemId))) {
      this.message.warning('Selecione o planejamento e o destino do material.');
      return;
    }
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
      : this.service.criar(dados).pipe(switchMap(material => {
          if (this.destino === 'BIBLIOTECA' || !this.planejamentoId) return of(material);
          const tipoRegistroId = null;
          const vinculo$ = this.destino === 'PLANEJAMENTO'
            ? this.planejamentoService.vincularMaterialNoPlanejamento(this.planejamentoId, material.id!, tipoRegistroId)
            : this.destino === 'MATERIA' && this.planejamentoMateriaId
              ? this.planejamentoService.vincularMaterialNaMateria(this.planejamentoId, this.planejamentoMateriaId, material.id!, tipoRegistroId)
              : this.destino === 'ASSUNTO' && this.planejamentoMateriaId && this.itemId
                ? this.planejamentoService.vincularMaterialNoAssunto(this.planejamentoId, this.planejamentoMateriaId, this.itemId, material.id!, tipoRegistroId)
                : null;
          return vinculo$ ? vinculo$.pipe(switchMap(() => of(material))) : of(material);
        }));

    this.salvando = true;
    requisicao.pipe(finalize(() => (this.salvando = false))).subscribe({
      next: () => {
        this.message.success(this.materialEditando ? 'Material atualizado.' : 'Material cadastrado e associado ao destino selecionado.');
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

  abrirEstrutura(material: Material): void {
    if (this.materialEstrutura?.id === material.id) {
      this.fecharEstrutura();
      return;
    }
    this.materialEstrutura = material;
    this.cancelarItem();
    this.carregarEstrutura();
  }

  fecharEstrutura(): void {
    this.materialEstrutura = undefined;
    this.estrutura = [];
    this.cancelarItem();
  }

  novoItem(pai?: MaterialItem): void {
    this.itemEditando = undefined;
    this.itemForm.reset({
      itemPaiId: pai?.id ?? null,
      tipo: pai ? 'CAPITULO' : 'PARTE',
      nome: '',
      ordem: null,
      duracaoMinutos: null,
      link: '',
      descricao: '',
    });
  }

  editarItem(item: MaterialItem): void {
    this.itemEditando = item;
    this.itemForm.reset({
      itemPaiId: item.itemPaiId ?? null,
      tipo: item.tipo,
      nome: item.nome,
      ordem: item.ordem,
      duracaoMinutos: item.duracaoMinutos ?? null,
      link: item.link ?? '',
      descricao: item.descricao ?? '',
    });
  }

  cancelarItem(): void {
    this.itemEditando = undefined;
    this.itemForm.reset({
      itemPaiId: null,
      tipo: 'CAPITULO',
      nome: '',
      ordem: null,
      duracaoMinutos: null,
      link: '',
      descricao: '',
    });
  }

  salvarItem(): void {
    const materialId = this.materialEstrutura?.id;
    if (!materialId || this.itemForm.invalid) {
      this.itemForm.markAllAsTouched();
      return;
    }
    const valor = this.itemForm.getRawValue();
    const dados: MaterialItemRequest = {
      itemPaiId: valor.itemPaiId ?? null,
      tipo: valor.tipo!,
      nome: valor.nome!.trim(),
      ordem: valor.ordem ?? null,
      duracaoMinutos: valor.duracaoMinutos ?? null,
      link: valor.link?.trim() || null,
      descricao: valor.descricao?.trim() || null,
    };
    const requisicao = this.itemEditando
      ? this.service.atualizarItem(materialId, this.itemEditando.id, dados)
      : this.service.criarItem(materialId, dados);

    this.salvandoItem = true;
    requisicao.pipe(finalize(() => (this.salvandoItem = false))).subscribe({
      next: () => {
        this.message.success(this.itemEditando ? 'Item atualizado.' : 'Item adicionado à estrutura.');
        this.cancelarItem();
        this.carregarEstrutura();
      },
      error: () => this.message.error('Não foi possível salvar o item da estrutura.'),
    });
  }

  inativarItem(item: MaterialItem): void {
    const materialId = this.materialEstrutura?.id;
    if (!materialId || !window.confirm(`Remover "${item.nome}" e seus subitens da estrutura?`)) return;
    this.service.inativarItem(materialId, item.id).subscribe({
      next: () => {
        this.message.success('Item removido da estrutura.');
        if (this.itemEditando?.id === item.id) this.cancelarItem();
        this.carregarEstrutura();
      },
      error: () => this.message.error('Não foi possível remover o item da estrutura.'),
    });
  }

  opcoesPai(): Array<{ item: MaterialItem; nivel: number }> {
    const bloqueados = new Set<number>();
    if (this.itemEditando) this.coletarIds(this.itemEditando, bloqueados);
    return this.achatar(this.estrutura).filter(opcao => !bloqueados.has(opcao.item.id));
  }

  nomeTipoItem(tipo: MaterialItemTipo): string {
    return this.tiposItem.find(opcao => opcao.valor === tipo)?.nome ?? tipo;
  }

  identificarPorId(_: number, item: { id?: number }): number | undefined {
    return item.id;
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

  private carregarEstrutura(): void {
    const materialId = this.materialEstrutura?.id;
    if (!materialId) return;
    this.carregandoEstrutura = true;
    this.service.listarEstrutura(materialId)
      .pipe(finalize(() => (this.carregandoEstrutura = false)))
      .subscribe({
        next: estrutura => (this.estrutura = estrutura),
        error: () => this.message.error('Não foi possível carregar a estrutura do material.'),
      });
  }

  private carregarPlanejamentos(): void {
    if (this.planejamentosCarregados || this.carregandoPlanejamentos) return;

    this.carregandoPlanejamentos = true;
    this.planejamentoService.listarTodos()
      .pipe(finalize(() => (this.carregandoPlanejamentos = false)))
      .subscribe({
        next: planejamentos => {
          this.planejamentos = planejamentos.filter(item => item.ativo !== false);
          this.planejamentosCarregados = true;
        },
        error: () => this.message.error('Não foi possível carregar os planejamentos.'),
      });
  }

  private achatar(
    itens: MaterialItem[],
    nivel = 0,
  ): Array<{ item: MaterialItem; nivel: number }> {
    return itens.flatMap(item => [
      { item, nivel },
      ...this.achatar(item.subetapas ?? [], nivel + 1),
    ]);
  }

  private coletarIds(item: MaterialItem, destino: Set<number>): void {
    destino.add(item.id);
    item.subetapas?.forEach(filho => this.coletarIds(filho, destino));
  }
}
