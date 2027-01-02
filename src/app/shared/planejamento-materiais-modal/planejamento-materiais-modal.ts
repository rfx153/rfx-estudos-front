import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { catchError, concatMap, finalize, forkJoin, from, map, of, switchMap, toArray } from 'rxjs';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { Material, MaterialItem, MaterialItemTipo, MaterialRequest, MaterialService, TipoMaterial } from '../../services/material.service';
import {
  PlanejamentoMaterialEtapa,
  PlanejamentoMaterialModo,
  PlanejamentoMaterialVinculo,
  PlanejamentoModoAcompanhamento,
  PlanejamentoMateria,
  PlanejamentoService,
} from '../../services/planejamento.service';
import { MaterialFieldsComponent } from '../forms/material-fields/material-fields';
import { RegistroService, TipoRegistro } from '../../services/registro.service';

@Component({
  selector: 'app-planejamento-materiais-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, NzButtonModule, NzFormModule, NzInputModule, NzModalModule, NzSelectModule, MaterialFieldsComponent],
  templateUrl: 'planejamento-materiais-modal.html',
  styleUrl: 'planejamento-materiais-modal.css',
})
export class PlanejamentoMateriaisModalComponent implements OnChanges {
  private readonly planejamentoService = inject(PlanejamentoService);
  private readonly materialService = inject(MaterialService);
  private readonly registroService = inject(RegistroService);
  private readonly message = inject(NzMessageService);
  private readonly fb = inject(FormBuilder);

  @Input() visivel = false;
  @Output() visivelChange = new EventEmitter<boolean>();
  @Output() atualizado = new EventEmitter<void>();
  @Output() usarNoRegistro = new EventEmitter<PlanejamentoMaterialVinculo>();
  @Input() permitirMeta = false;
  @Output() criarMeta = new EventEmitter<PlanejamentoMaterialVinculo>();
  @Input({ required: true }) planejamentoId!: number;
  @Input() planejamentoNome = '';
  @Input() modoAcompanhamento: PlanejamentoModoAcompanhamento = 'ASSUNTOS';
  @Input() globalOnly = false;
  @Input() modoSelecao = false;
  @Input() vinculosSelecionaveis?: number[];
  @Input() materia?: PlanejamentoMateria;
  @Input() itemId?: number;
  @Input() assuntoNome?: string;

  vinculados: PlanejamentoMaterialVinculo[] = [];
  escopoVinculo: 'PLANEJAMENTO' | 'MATERIA' | 'ASSUNTO' = 'MATERIA';
  biblioteca: Material[] = [];
  tipos: TipoMaterial[] = [];
  tiposRegistro: TipoRegistro[] = [];
  materialSelecionadoId?: number;
  tipoRegistroSelecionadoId?: number;
  pesquisa = '';
  carregando = false;
  salvando = false;
  novoAberto = false;
  estruturasPorMaterial: Record<number, MaterialItem[]> = {};
  estruturasCarregadas = new Set<number>();
  estruturasCarregando = new Set<number>();
  novosItensEtapa: Record<number, number[]> = {};
  nomesNovasEtapas: Record<number, string> = {};
  tiposNovasEtapas: Record<number, MaterialItemTipo> = {};
  readonly tiposItem: MaterialItemTipo[] = ['PARTE', 'CAPITULO', 'SECAO', 'AULA', 'VIDEO', 'ATIVIDADE', 'OUTRO'];
  vinculosSendoAlterados = new Set<number>();

  readonly novoForm = this.fb.group({
    tipoMaterialId: [null as number | null, Validators.required],
    nome: ['', [Validators.required, Validators.maxLength(255)]],
    link: ['', Validators.pattern(/^https?:\/\/.+/i)],
    descricao: [''],
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visivel'] && this.visivel) {
      this.escopoVinculo = this.globalOnly ? 'PLANEJAMENTO' : this.itemId ? 'ASSUNTO' : 'MATERIA';
      this.carregar();
    }
  }

  get titulo(): string {
    if (this.modoSelecao) return this.assuntoNome ? `Materiais · ${this.assuntoNome}` : `Materiais · ${this.materia?.materia.nome || ''}`;
    if (this.globalOnly) return 'Materiais · Global';
    return this.assuntoNome ? `Materiais · ${this.assuntoNome}` : `Materiais · ${this.materia?.materia.nome || ''}`;
  }

  podeSelecionar(vinculo: PlanejamentoMaterialVinculo): boolean {
    return !this.vinculosSelecionaveis || this.vinculosSelecionaveis.includes(vinculo.vinculoId);
  }

  selecionarParaRegistro(vinculo: PlanejamentoMaterialVinculo): void {
    if (this.podeSelecionar(vinculo)) this.usarNoRegistro.emit(vinculo);
  }

  get materiaisParaVincular(): Material[] {
    const ids = new Set(this.vinculados.map(item => item.material.id));
    const termo = this.pesquisa.trim().toLocaleLowerCase('pt-BR');
    return this.biblioteca.filter(material =>
      !ids.has(material.id) && (!termo || material.nome.toLocaleLowerCase('pt-BR').includes(termo))
    );
  }

  get materiaisGlobais(): PlanejamentoMaterialVinculo[] {
    return this.vinculados.filter(item => item.nivel === 'PLANEJAMENTO');
  }

  get materiaisDaMateria(): PlanejamentoMaterialVinculo[] {
    return this.vinculados.filter(item => item.nivel === 'MATERIA');
  }

  get materiaisDoAssunto(): PlanejamentoMaterialVinculo[] {
    return this.vinculados.filter(item => item.nivel === 'ASSUNTO');
  }

  carregar(): void {
    if (!this.globalOnly && !this.materia?.id) return;
    this.carregando = true;
    forkJoin({
      vinculados: this.planejamentoService.listarMateriaisDoPlanejamento(this.planejamentoId),
      biblioteca: this.materialService.listar(),
      tipos: this.materialService.listarTipos(),
      tiposRegistro: this.registroService.listarTiposRegistro(),
    })
      .subscribe({
        next: resultado => {
          this.vinculados = resultado.vinculados.filter(vinculo => this.globalOnly
            ? vinculo.nivel === 'PLANEJAMENTO'
            : vinculo.nivel === 'PLANEJAMENTO'
              || (vinculo.nivel === 'MATERIA' && vinculo.planejamentoMateriaId === this.materia?.id)
              || (vinculo.nivel === 'ASSUNTO'
                && vinculo.planejamentoMateriaId === this.materia?.id
                && (!this.itemId || vinculo.itemId === this.itemId)),
          );
          this.biblioteca = resultado.biblioteca;
          this.tipos = resultado.tipos;
          this.tiposRegistro = resultado.tiposRegistro;
          this.carregando = false;
        },
        error: () => {
          this.carregando = false;
          this.message.error('Não foi possível carregar os materiais.');
        },
      });
  }

  vincular(): void {
    if (!this.materialSelecionadoId || (!this.globalOnly && !this.materia?.id)
      || (this.escopoVinculo === 'ASSUNTO' && !this.itemId)) return;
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
    if (this.novoForm.invalid || (!this.globalOnly && !this.materia?.id)
      || (this.escopoVinculo === 'ASSUNTO' && !this.itemId)) {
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
    const materiaId = this.materia?.id;
    if (!this.globalOnly && !materiaId) return;
    const requisicao = vinculo.nivel === 'PLANEJAMENTO'
      ? this.planejamentoService.removerMaterialDoPlanejamento(this.planejamentoId, vinculo.vinculoId)
      : vinculo.nivel === 'ASSUNTO' && vinculo.itemId
        ? this.planejamentoService.removerMaterialDoAssunto(this.planejamentoId, materiaId!, vinculo.itemId, vinculo.vinculoId)
        : this.planejamentoService.removerMaterialDaMateria(this.planejamentoId, materiaId!, vinculo.vinculoId);
    requisicao.subscribe({
      next: () => this.finalizarAlteracao('Vínculo removido. O material continua na biblioteca.'),
      error: () => this.message.error('Não foi possível remover o vínculo.'),
    });
  }

  alterarModo(vinculo: PlanejamentoMaterialVinculo, modo: PlanejamentoMaterialModo): void {
    if (vinculo.modo === modo) return;
    this.vinculosSendoAlterados.add(vinculo.vinculoId);
    this.planejamentoService
      .atualizarModoMaterial(this.planejamentoId, vinculo.vinculoId, modo)
      .subscribe({
        next: atualizado => {
          this.substituirVinculo(atualizado);
          this.vinculosSendoAlterados.delete(vinculo.vinculoId);
          this.atualizado.emit();
          this.message.success(
            modo === 'DIRECIONADO'
              ? 'Material configurado para acompanhamento por etapas.'
              : 'Material mantido somente como apoio.',
          );
        },
        error: () => {
          this.vinculosSendoAlterados.delete(vinculo.vinculoId);
          this.message.error('Não foi possível alterar o modo do material.');
        },
      });
  }

  alterarTipoRegistro(vinculo: PlanejamentoMaterialVinculo, tipoRegistroId: number | null): void {
    this.vinculosSendoAlterados.add(vinculo.vinculoId);
    this.planejamentoService
      .atualizarTipoRegistroMaterial(this.planejamentoId, vinculo.vinculoId, tipoRegistroId)
      .subscribe({
        next: atualizado => {
          this.substituirVinculo(atualizado);
          this.vinculosSendoAlterados.delete(vinculo.vinculoId);
          this.atualizado.emit();
          this.message.success('Tipo de registro do material atualizado.');
        },
        error: () => {
          this.vinculosSendoAlterados.delete(vinculo.vinculoId);
          this.message.error('Não foi possível classificar o material.');
        },
      });
  }

  adicionarEtapa(vinculo: PlanejamentoMaterialVinculo): void {
    const itens = [...(this.novosItensEtapa[vinculo.vinculoId] ?? [])];
    if (!itens.length) {
      this.message.warning('Selecione itens da estrutura do material.');
      return;
    }
    this.vinculosSendoAlterados.add(vinculo.vinculoId);
    from(itens).pipe(
      concatMap(materialItemId => this.planejamentoService.criarEtapaMaterial(
        this.planejamentoId, vinculo.vinculoId, { materialItemId, concluida: false },
      ).pipe(
        map(etapa => ({ materialItemId, etapa })),
        catchError(() => of({ materialItemId, etapa: null })),
      )),
      toArray(),
      finalize(() => this.vinculosSendoAlterados.delete(vinculo.vinculoId)),
    )
      .subscribe({
        next: resultados => {
          const adicionadas = resultados.flatMap(resultado => resultado.etapa ? [resultado.etapa] : []);
          const falhas = resultados.filter(resultado => !resultado.etapa).map(resultado => resultado.materialItemId);
          vinculo.etapas = [...vinculo.etapas, ...adicionadas];
          this.novosItensEtapa[vinculo.vinculoId] = falhas;
          if (adicionadas.length) this.atualizado.emit();
          if (falhas.length) this.message.error(`${falhas.length} etapa(s) não puderam ser adicionadas. Confira a seleção e tente novamente.`);
          else this.message.success(`${adicionadas.length} etapa(s) adicionadas.`);
        },
      });
  }

  criarEtapa(vinculo: PlanejamentoMaterialVinculo): void {
    const materialId = vinculo.material.id;
    const nome = this.nomesNovasEtapas[vinculo.vinculoId]?.trim();
    if (!materialId || !nome || this.vinculosSendoAlterados.has(vinculo.vinculoId)) return;

    this.vinculosSendoAlterados.add(vinculo.vinculoId);
    this.materialService.criarItem(materialId, {
      nome, tipo: this.tiposNovasEtapas[vinculo.vinculoId] || 'OUTRO',
    }).pipe(
      switchMap(item => {
        this.nomesNovasEtapas[vinculo.vinculoId] = '';
        if (this.estruturasCarregadas.has(materialId)) {
          this.estruturasPorMaterial[materialId] = [...(this.estruturasPorMaterial[materialId] ?? []), item];
        }
        return this.planejamentoService.criarEtapaMaterial(this.planejamentoId, vinculo.vinculoId, {
          materialItemId: item.id, concluida: false,
        }).pipe(catchError(() => {
          this.novosItensEtapa[vinculo.vinculoId] = [...new Set([...(this.novosItensEtapa[vinculo.vinculoId] ?? []), item.id])];
          this.carregarEstruturaAoAbrir(vinculo, true);
          this.message.error('A etapa foi criada no material, mas não foi vinculada. Tente adicioná-la pela seleção.');
          return of(null);
        }));
      }),
      finalize(() => this.vinculosSendoAlterados.delete(vinculo.vinculoId)),
    ).subscribe({
      next: etapa => {
        if (!etapa) return;
        vinculo.etapas = [...vinculo.etapas, etapa];
        this.atualizado.emit();
        this.message.success('Etapa criada no material e adicionada ao planejamento.');
      },
      error: () => this.message.error('Não foi possível criar a etapa no material.'),
    });
  }

  alternarEtapa(vinculo: PlanejamentoMaterialVinculo, etapa: PlanejamentoMaterialEtapa): void {
    this.vinculosSendoAlterados.add(vinculo.vinculoId);
    this.planejamentoService
      .atualizarEtapaMaterial(this.planejamentoId, vinculo.vinculoId, etapa.id, {
        materialItemId: etapa.materialItemId,
        concluida: !etapa.concluida,
      })
      .subscribe({
        next: atualizada => {
          vinculo.etapas = vinculo.etapas.map(item =>
            item.id === atualizada.id ? atualizada : item,
          );
          this.vinculosSendoAlterados.delete(vinculo.vinculoId);
          this.atualizado.emit();
        },
        error: () => {
          this.vinculosSendoAlterados.delete(vinculo.vinculoId);
          this.message.error('Não foi possível atualizar a etapa.');
        },
      });
  }

  removerEtapa(vinculo: PlanejamentoMaterialVinculo, etapa: PlanejamentoMaterialEtapa): void {
    this.vinculosSendoAlterados.add(vinculo.vinculoId);
    this.planejamentoService
      .removerEtapaMaterial(this.planejamentoId, vinculo.vinculoId, etapa.id)
      .subscribe({
        next: () => {
          vinculo.etapas = vinculo.etapas.filter(item => item.id !== etapa.id);
          this.vinculosSendoAlterados.delete(vinculo.vinculoId);
          this.atualizado.emit();
        },
        error: () => {
          this.vinculosSendoAlterados.delete(vinculo.vinculoId);
          this.message.error('Não foi possível remover a etapa.');
        },
      });
  }

  progresso(vinculo: PlanejamentoMaterialVinculo): number {
    if (!vinculo.etapas.length) return 0;
    return Math.round(
      vinculo.etapas.filter(etapa => etapa.concluida).length / vinculo.etapas.length * 100,
    );
  }

  acompanhaEtapas(vinculo: PlanejamentoMaterialVinculo): boolean {
    return vinculo.acompanhamentoPorEtapas
      ?? (this.modoAcompanhamento === 'MATERIAIS'
        || (this.modoAcompanhamento === 'HIBRIDO' && vinculo.modo === 'DIRECIONADO'));
  }

  itensDisponiveis(vinculo: PlanejamentoMaterialVinculo): Array<{ item: MaterialItem; nivel: number }> {
    const vinculados = new Set(vinculo.etapas.map(etapa => etapa.materialItemId));
    return this.achatarEstrutura(this.estruturasPorMaterial[vinculo.material.id!] ?? [])
      .filter(opcao => !vinculados.has(opcao.item.id));
  }

  estruturaCarregada(vinculo: PlanejamentoMaterialVinculo): boolean {
    return !!vinculo.material.id && this.estruturasCarregadas.has(vinculo.material.id);
  }

  estruturaCarregando(vinculo: PlanejamentoMaterialVinculo): boolean {
    return !!vinculo.material.id && this.estruturasCarregando.has(vinculo.material.id);
  }

  carregarEstruturaAoAbrir(vinculo: PlanejamentoMaterialVinculo, aberto: boolean): void {
    const materialId = vinculo.material.id;
    if (!aberto || !materialId || this.estruturasCarregadas.has(materialId)
      || this.estruturasCarregando.has(materialId)) return;

    this.estruturasCarregando.add(materialId);
    this.materialService.listarEstrutura(materialId).subscribe({
      next: estrutura => {
        this.estruturasPorMaterial[materialId] = estrutura;
        this.estruturasCarregadas.add(materialId);
        this.estruturasCarregando.delete(materialId);
      },
      error: () => {
        this.estruturasPorMaterial[materialId] = [];
        this.estruturasCarregadas.add(materialId);
        this.estruturasCarregando.delete(materialId);
        this.message.error('Não foi possível carregar a estrutura do material.');
      },
    });
  }

  nomeTipoItem(tipo: MaterialItem['tipo']): string {
    return {
      PARTE: 'Parte',
      CAPITULO: 'Capítulo',
      SECAO: 'Seção',
      AULA: 'Aula',
      VIDEO: 'Vídeo',
      ATIVIDADE: 'Atividade',
      OUTRO: 'Outro',
    }[tipo];
  }

  fechar(): void {
    this.visivel = false;
    this.visivelChange.emit(false);
  }

  private requisicaoVinculo(materialId: number) {
    return this.escopoVinculo === 'PLANEJAMENTO'
      ? this.planejamentoService.vincularMaterialNoPlanejamento(this.planejamentoId, materialId, this.tipoRegistroSelecionadoId)
      : this.escopoVinculo === 'ASSUNTO' && this.itemId
        ? this.planejamentoService.vincularMaterialNoAssunto(this.planejamentoId, this.materia!.id!, this.itemId, materialId, this.tipoRegistroSelecionadoId)
        : this.planejamentoService.vincularMaterialNaMateria(this.planejamentoId, this.materia!.id!, materialId, this.tipoRegistroSelecionadoId);
  }

  private finalizarAlteracao(mensagem: string): void {
    this.salvando = false;
    this.materialSelecionadoId = undefined;
    this.tipoRegistroSelecionadoId = undefined;
    this.message.success(mensagem);
    this.atualizado.emit();
    this.carregar();
  }

  private substituirVinculo(atualizado: PlanejamentoMaterialVinculo): void {
    this.vinculados = this.vinculados.map(vinculo =>
      vinculo.vinculoId === atualizado.vinculoId ? atualizado : vinculo,
    );
  }

  private achatarEstrutura(
    itens: MaterialItem[],
    nivel = 0,
  ): Array<{ item: MaterialItem; nivel: number }> {
    return itens.flatMap(item => [
      { item, nivel },
      ...this.achatarEstrutura(item.subetapas ?? [], nivel + 1),
    ]);
  }
}
