import { CommonModule, formatDate } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, forkJoin, timeout } from 'rxjs';

import { Materia, MateriaService } from '../../../services/materia.service';
import { Material, MaterialService } from '../../../services/material.service';
import { ProjetoOpcao, ProjetoService } from '../../../services/projeto.service';
import { PerfilService } from '../../../services/perfil.service';
import { Ciclo, CicloItem, CicloService } from '../../../services/ciclo.service';
import {
  TarefaDiaria,
  TarefaDiariaBlocoOpcao,
  TarefaDiariaRequest,
  TarefaDiariaService,
  TarefaDiariaTipo,
  TarefasDiariasResumo,
} from '../../../services/tarefa-diaria.service';

interface OpcaoTarefa {
  id: number;
  nome: string;
}

@Component({
  selector: 'app-tarefas-diarias',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tarefas-diarias.html',
  styleUrl: './tarefas-diarias.css',
})
export class TarefasDiariasComponent implements OnInit {
  private readonly tarefaService = inject(TarefaDiariaService);
  private readonly materiaService = inject(MateriaService);
  private readonly projetoService = inject(ProjetoService);
  private readonly materialService = inject(MaterialService);
  private readonly cicloService = inject(CicloService);
  protected readonly perfil = inject(PerfilService);

  dataSelecionada = formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
  readonly resumo = signal<TarefasDiariasResumo>(this.resumoVazio(this.dataSelecionada));
  materias: Materia[] = [];
  projetos: ProjetoOpcao[] = [];
  materiais: Material[] = [];
  ciclos: Ciclo[] = [];
  cicloSelecionado: Ciclo | null = null;
  materiasDoCiclo: CicloItem[] = [];
  cicloModalAberto = false;
  carregandoCiclos = false;
  carregandoMateriasCiclo = false;
  erroCiclo = '';
  cicloItemSalvandoId: number | null = null;
  blocos: TarefaDiariaBlocoOpcao[] = [];
  readonly carregando = signal(false);
  carregandoOpcoes = false;
  opcoesCarregadas = false;
  erroOpcoes = '';
  mostrarTodas = false;
  mostrarTarefasPessoais = true;
  salvando = false;
  erro = '';
  modalAberto = false;
  tarefaEmEdicao: TarefaDiaria | null = null;
  formulario: {
    categoriaId: number | null;
    data: string;
    horarioPrevisto: string;
    tipo: TarefaDiariaTipo | null;
    entidadeId: number | null;
    titulo: string;
  } = this.formularioVazio();

  ngOnInit(): void {
    this.carregar();
  }

  carregarOpcoes(): void {
    if (this.carregandoOpcoes || this.opcoesCarregadas) return;
    this.carregandoOpcoes = true;
    this.erroOpcoes = '';
    forkJoin({
      materias: this.materiaService.listarTodasCategorias(),
      projetos: this.projetoService.listarOpcoes(),
      materiais: this.materialService.listar(),
      blocos: this.tarefaService.listarBlocos(null, true),
    }).pipe(timeout(15000), finalize(() => this.carregandoOpcoes = false)).subscribe({
      next: ({ materias, projetos, materiais, blocos }) => {
        this.materias = materias;
        this.projetos = projetos;
        this.materiais = materiais;
        this.blocos = blocos;
        this.opcoesCarregadas = true;
      },
      error: () => this.erroOpcoes = 'Não foi possível carregar as opções de tarefas.',
    });
  }

  get tituloData(): string {
    const hoje = formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
    if (this.dataSelecionada === hoje) return 'Tarefas de hoje';
    return `Tarefas de ${this.dataLocal(this.dataSelecionada).toLocaleDateString('pt-BR')}`;
  }

  get opcoes(): OpcaoTarefa[] {
    const categoriaId = this.formulario.categoriaId;
    if (categoriaId == null) return [];
    if (this.formulario.tipo === 'MATERIA') {
      return this.materias
        .filter(materia => materia.id != null && (
          materia.categorias?.some(categoria => categoria.id === categoriaId)
          || (!materia.categorias?.length && this.categoriaSemCategoria(categoriaId))
        ))
        .map(materia => ({ id: materia.id!, nome: materia.nome }));
    }
    if (this.formulario.tipo === 'PROJETO') {
      return this.projetos
        .filter(projeto => projeto.categoriaId === categoriaId)
        .map(projeto => ({ id: projeto.id, nome: projeto.nome }));
    }
    if (this.formulario.tipo === 'MATERIAL') {
      return this.materiais
        .filter(material => material.id != null)
        .map(material => ({ id: material.id!, nome: material.nome }));
    }
    if (this.formulario.tipo === 'BLOCO_MATERIAS') {
      return this.blocos
        .filter(bloco => bloco.categoriaId === categoriaId)
        .map(bloco => ({
          id: bloco.id,
          nome: `${bloco.planejamentoNome} — ${bloco.nome}`,
        }));
    }
    return [];
  }

  get tarefasPlanejadas(): TarefaDiaria[] {
    return this.resumo().tarefas.filter(tarefa => tarefa.tipo !== 'AVULSA');
  }

  get tarefasPessoais(): TarefaDiaria[] {
    return this.resumo().tarefas.filter(tarefa => tarefa.tipo === 'AVULSA');
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro = '';
    const categoriaId = this.mostrarTodas ? null : this.perfil.categoriaId;
    this.tarefaService.resumir(this.dataSelecionada, categoriaId, this.mostrarTodas).pipe(
      timeout(10000),
      finalize(() => this.carregando.set(false)),
    ).subscribe({
      next: resumo => {
        this.resumo.set(resumo);
      },
      error: () => {
        this.resumo.set(this.resumoVazio(this.dataSelecionada));
        this.erro = 'Não foi possível carregar as tarefas desta data.';
      },
    });
  }

  alterarData(): void {
    if (this.dataSelecionada) this.carregar();
  }

  alternarExibicaoCategorias(): void {
    this.mostrarTodas = !this.mostrarTodas;
    this.carregar();
  }

  alternarTarefasPessoais(): void {
    this.mostrarTarefasPessoais = !this.mostrarTarefasPessoais;
  }

  abrirCriacao(): void {
    this.tarefaEmEdicao = null;
    this.formulario = {
      categoriaId: this.perfil.categoriaId,
      data: this.dataSelecionada,
      horarioPrevisto: '',
      tipo: null,
      entidadeId: null,
      titulo: '',
    };
    this.erro = '';
    this.modalAberto = true;
    this.carregarOpcoes();
  }

  abrirSeletorCiclos(): void {
    this.cicloModalAberto = true;
    this.cicloSelecionado = null;
    this.materiasDoCiclo = [];
    this.erroCiclo = '';
    this.carregandoCiclos = true;
    this.cicloService.listarTodos().subscribe({
      next: ciclos => {
        this.ciclos = ciclos.filter(ciclo => !ciclo.categoria?.id
          || this.formulario.categoriaId == null
          || ciclo.categoria.id === this.formulario.categoriaId)
          .sort((a, b) => a.nome.localeCompare(b.nome));
        this.carregandoCiclos = false;
      },
      error: () => {
        this.carregandoCiclos = false;
        this.erroCiclo = 'Não foi possível carregar os ciclos.';
      },
    });
  }

  selecionarCiclo(ciclo: Ciclo): void {
    if (!ciclo.id) return;
    this.cicloSelecionado = ciclo;
    this.carregandoMateriasCiclo = true;
    this.cicloService.listarItens(ciclo.id).subscribe({
      next: itens => {
        this.materiasDoCiclo = itens
          .filter(item => item.materia?.id != null || item.planejamentoGrupoMateria?.id != null)
          .sort((a, b) => a.ordem - b.ordem);
        this.carregandoMateriasCiclo = false;
      },
      error: () => {
        this.materiasDoCiclo = [];
        this.carregandoMateriasCiclo = false;
        this.erroCiclo = 'Não foi possível carregar as matérias deste ciclo.';
      },
    });
  }

  tipoTarefaDoCiclo(item: CicloItem): 'MATERIA' | 'BLOCO_MATERIAS' | null {
    if (item.materia?.id != null) return 'MATERIA';
    if (item.planejamentoGrupoMateria?.id != null) return 'BLOCO_MATERIAS';
    return null;
  }

  nomeItemDoCiclo(item: CicloItem): string {
    return item.materia?.nome ?? item.planejamentoGrupoMateria?.nome ?? 'Item sem nome';
  }

  itemConcluidoNoCiclo(item: CicloItem): boolean {
    return !!item.registroConclusao || !!item.concluidoEm;
  }

  conclusaoItemDoCiclo(item: CicloItem): string {
    const registro = item.registroConclusao;
    if (!registro?.dataEstudo || !registro.tempoEstudado) return 'Feito';
    const [ano, mes, dia] = registro.dataEstudo.substring(0, 10).split('-');
    return `Feito em ${dia}/${mes}/${ano} · ${registro.tempoEstudado.substring(0, 5)} de estudo`;
  }

  tarefaDoCiclo(item: CicloItem): TarefaDiaria | undefined {
    const tipo = this.tipoTarefaDoCiclo(item);
    const entidadeId = item.materia?.id ?? item.planejamentoGrupoMateria?.id;
    const categoriaId = this.cicloSelecionado?.categoria?.id;
    if (!tipo || entidadeId == null) return undefined;
    return this.resumo().tarefas.find(tarefa => tarefa.tipo === tipo
      && tarefa.entidadeId === entidadeId
      && (categoriaId == null || tarefa.categoria?.id === categoriaId));
  }

  adicionarItemDoCiclo(item: CicloItem): void {
    const tipo = this.tipoTarefaDoCiclo(item);
    const entidadeId = item.materia?.id ?? item.planejamentoGrupoMateria?.id;
    const categoriaId = this.cicloSelecionado?.categoria?.id ?? this.perfil.categoriaId;
    if (!tipo || entidadeId == null || categoriaId == null || !this.cicloSelecionado?.id || !item.id) return;
    if (this.tarefaDoCiclo(item)) return;

    this.cicloItemSalvandoId = item.id;
    this.erroCiclo = '';
    this.tarefaService.criar({
      categoriaId,
      data: this.dataSelecionada,
      horarioPrevisto: null,
      tipo,
      entidadeId,
      titulo: null,
    }).subscribe({
      next: () => {
        this.cicloItemSalvandoId = null;
        this.carregar();
      },
      error: () => {
        this.cicloItemSalvandoId = null;
        this.erroCiclo = 'Não foi possível adicionar este item às tarefas.';
      },
    });
  }

  fecharSeletorCiclos(): void {
    this.cicloModalAberto = false;
    this.cicloSelecionado = null;
    this.materiasDoCiclo = [];
    this.erroCiclo = '';
  }

  editar(tarefa: TarefaDiaria): void {
    this.tarefaEmEdicao = tarefa;
    this.formulario = {
      categoriaId: tarefa.categoria?.id ?? null,
      data: tarefa.data,
      horarioPrevisto: tarefa.horarioPrevisto?.slice(0, 5) ?? '',
      tipo: tarefa.tipo,
      entidadeId: tarefa.entidadeId,
      titulo: tarefa.tipo === 'AVULSA' ? tarefa.nome : '',
    };
    this.erro = '';
    this.modalAberto = true;
    this.carregarOpcoes();
  }

  cancelar(): void {
    this.modalAberto = false;
    this.tarefaEmEdicao = null;
    this.formulario = this.formularioVazio();
  }

  alterarTipo(): void {
    this.formulario.entidadeId = null;
    this.formulario.titulo = '';
    if (this.formulario.tipo === 'AVULSA') {
      this.formulario.categoriaId = null;
    } else if (this.formulario.categoriaId == null) {
      this.formulario.categoriaId = this.perfil.categoriaId;
    }
  }

  alterarCategoria(): void {
    this.formulario.tipo = null;
    this.formulario.entidadeId = null;
    this.formulario.titulo = '';
  }

  salvar(): void {
    const tarefaAvulsa = this.formulario.tipo === 'AVULSA';
    const titulo = this.formulario.titulo.trim();
    if (!this.formulario.data || !this.formulario.tipo
        || (tarefaAvulsa
          ? !titulo
          : this.formulario.categoriaId == null || this.formulario.entidadeId == null)) {
      this.erro = tarefaAvulsa
        ? 'Informe a data e o título da tarefa pessoal.'
        : 'Informe a categoria, a data, o tipo e o item da tarefa.';
      return;
    }
    const dados: TarefaDiariaRequest = {
      categoriaId: tarefaAvulsa ? null : this.formulario.categoriaId,
      data: this.formulario.data,
      horarioPrevisto: this.formulario.horarioPrevisto || null,
      tipo: this.formulario.tipo,
      entidadeId: tarefaAvulsa ? null : this.formulario.entidadeId,
      titulo: tarefaAvulsa ? titulo : null,
    };
    const requisicao = this.tarefaEmEdicao
      ? this.tarefaService.atualizar(this.tarefaEmEdicao.id, dados)
      : this.tarefaService.criar(dados);
    this.salvando = true;
    this.erro = '';
    requisicao.subscribe({
      next: () => {
        const dataSalva = dados.data;
        const categoriaAtivaId = this.perfil.categoriaId;
        if (categoriaAtivaId != null && dados.categoriaId != null
            && dados.categoriaId !== categoriaAtivaId) {
          this.mostrarTodas = true;
        }
        this.salvando = false;
        this.cancelar();
        this.dataSelecionada = dataSalva;
        this.carregar();
      },
      error: () => {
        this.salvando = false;
        this.erro = 'Não foi possível salvar a tarefa.';
      },
    });
  }

  alternarConclusao(tarefa: TarefaDiaria, concluida: boolean): void {
    this.tarefaService.atualizarConclusao(tarefa.id, concluida).subscribe({
      next: () => this.carregar(),
      error: () => {
        this.erro = 'Não foi possível atualizar a tarefa.';
        this.carregar();
      },
    });
  }

  excluir(tarefa: TarefaDiaria): void {
    if (!confirm(`Excluir a tarefa “${tarefa.nome}”?`)) return;
    this.tarefaService.excluir(tarefa.id).subscribe({
      next: () => this.carregar(),
      error: () => this.erro = 'Não foi possível excluir a tarefa.',
    });
  }

  rotuloTipo(tipo: TarefaDiariaTipo): string {
    return {
      MATERIA: 'Matéria',
      PROJETO: 'Projeto',
      MATERIAL: 'Material',
      BLOCO_MATERIAS: 'Bloco de matérias',
      AVULSA: 'Pessoal',
    }[tipo];
  }

  identificarTarefa(_: number, tarefa: TarefaDiaria): number {
    return tarefa.id;
  }

  identificarOpcao(_: number, opcao: OpcaoTarefa): number {
    return opcao.id;
  }

  formatarHorario(horario: string): string {
    return horario.slice(0, 5);
  }

  private formularioVazio() {
    return {
      categoriaId: null as number | null,
      data: '',
      horarioPrevisto: '',
      tipo: null as TarefaDiariaTipo | null,
      entidadeId: null as number | null,
      titulo: '',
    };
  }

  private categoriaSemCategoria(categoriaId: number): boolean {
    return this.perfil.categorias()
      .some(categoria => categoria.id === categoriaId && categoria.nome === 'SEM CATEGORIA');
  }

  private resumoVazio(data: string): TarefasDiariasResumo {
    return { data, total: 0, concluidas: 0, pendentes: 0, tarefas: [] };
  }

  private dataLocal(data: string): Date {
    const [ano, mes, dia] = data.split('-').map(Number);
    return new Date(ano, mes - 1, dia);
  }
}
