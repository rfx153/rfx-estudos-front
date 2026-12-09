import { CommonModule, formatDate } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, forkJoin, timeout } from 'rxjs';

import { Materia, MateriaService } from '../../../services/materia.service';
import { Material, MaterialService } from '../../../services/material.service';
import { ProjetoOpcao, ProjetoService } from '../../../services/projeto.service';
import { PerfilService } from '../../../services/perfil.service';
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
  protected readonly perfil = inject(PerfilService);

  dataSelecionada = formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
  readonly resumo = signal<TarefasDiariasResumo>(this.resumoVazio(this.dataSelecionada));
  materias: Materia[] = [];
  projetos: ProjetoOpcao[] = [];
  materiais: Material[] = [];
  blocos: TarefaDiariaBlocoOpcao[] = [];
  readonly carregando = signal(false);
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
  } = this.formularioVazio();

  ngOnInit(): void {
    this.carregar();
    forkJoin({
      materias: this.materiaService.listarTodas(),
      projetos: this.projetoService.listarOpcoes(),
      materiais: this.materialService.listar(),
      blocos: this.tarefaService.listarBlocos(this.perfil.categoriaId),
    }).subscribe({
      next: ({ materias, projetos, materiais, blocos }) => {
        this.materias = materias;
        this.projetos = projetos;
        this.materiais = materiais;
        this.blocos = blocos;
      },
      error: () => this.erro = 'Não foi possível carregar as opções de tarefas.',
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

  carregar(): void {
    this.carregando.set(true);
    this.erro = '';
    this.tarefaService.resumir(this.dataSelecionada, this.perfil.categoriaId).pipe(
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

  abrirCriacao(): void {
    this.tarefaEmEdicao = null;
    this.formulario = {
      categoriaId: this.perfil.categoriaId,
      data: this.dataSelecionada,
      horarioPrevisto: '',
      tipo: null,
      entidadeId: null,
    };
    this.erro = '';
    this.modalAberto = true;
  }

  editar(tarefa: TarefaDiaria): void {
    this.tarefaEmEdicao = tarefa;
    this.formulario = {
      categoriaId: tarefa.categoria.id,
      data: tarefa.data,
      horarioPrevisto: tarefa.horarioPrevisto?.slice(0, 5) ?? '',
      tipo: tarefa.tipo,
      entidadeId: tarefa.entidadeId,
    };
    this.erro = '';
    this.modalAberto = true;
  }

  cancelar(): void {
    this.modalAberto = false;
    this.tarefaEmEdicao = null;
    this.formulario = this.formularioVazio();
  }

  alterarTipo(): void {
    this.formulario.entidadeId = null;
  }

  alterarCategoria(): void {
    this.formulario.tipo = null;
    this.formulario.entidadeId = null;
  }

  salvar(): void {
    if (this.formulario.categoriaId == null || !this.formulario.data
        || !this.formulario.tipo || this.formulario.entidadeId == null) {
      this.erro = 'Informe a categoria, a data, o tipo e o item da tarefa.';
      return;
    }
    const dados: TarefaDiariaRequest = {
      categoriaId: this.formulario.categoriaId,
      data: this.formulario.data,
      horarioPrevisto: this.formulario.horarioPrevisto || null,
      tipo: this.formulario.tipo,
      entidadeId: this.formulario.entidadeId,
    };
    const requisicao = this.tarefaEmEdicao
      ? this.tarefaService.atualizar(this.tarefaEmEdicao.id, dados)
      : this.tarefaService.criar(dados);
    this.salvando = true;
    this.erro = '';
    requisicao.subscribe({
      next: () => {
        const dataSalva = dados.data;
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
    }[tipo];
  }

  identificarTarefa(_: number, tarefa: TarefaDiaria): number {
    return tarefa.id;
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
