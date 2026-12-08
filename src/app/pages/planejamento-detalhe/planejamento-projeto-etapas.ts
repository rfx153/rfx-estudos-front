import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { NzMessageService } from 'ng-zorro-antd/message';
import {
  PlanejamentoProjetoEtapa,
  PlanejamentoProjetoEtapaStatus,
  PlanejamentoProjetoTarefa,
  PlanejamentoService,
} from '../../services/planejamento.service';

@Component({
  selector: 'app-planejamento-projeto-etapas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './planejamento-projeto-etapas.html',
  styleUrl: './planejamento-projeto-etapas.css',
})
export class PlanejamentoProjetoEtapasComponent implements OnInit {
  @Input({ required: true }) planejamentoId!: number;
  @Input({ required: true }) projetoNome!: string;

  private readonly service = inject(PlanejamentoService);
  private readonly message = inject(NzMessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  etapas: PlanejamentoProjetoEtapa[] = [];
  carregando = true;
  salvandoEtapa = false;
  etapaEditandoId?: number;
  etapaForm: { nome: string; descricao: string; dataFim: string; status: PlanejamentoProjetoEtapaStatus } = this.etapaVazia();
  tarefasNovas: Record<number, string> = {};
  salvandoTarefaId?: number;

  ngOnInit(): void { this.carregar(); }

  carregar(): void {
    this.carregando = true;
    this.service.listarEtapasProjeto(this.planejamentoId).pipe(finalize(() => {
      this.carregando = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: etapas => this.etapas = etapas,
      error: () => this.message.error('Não foi possível carregar as etapas do projeto.'),
    });
  }

  salvarEtapa(): void {
    if (!this.etapaForm.nome.trim()) {
      this.message.warning('Informe o nome da etapa.');
      return;
    }
    this.salvandoEtapa = true;
    const dados = {
      nome: this.etapaForm.nome.trim(),
      descricao: this.etapaForm.descricao.trim() || null,
      dataFim: this.etapaForm.dataFim || null,
      status: this.etapaForm.status,
    };
    const requisicao = this.etapaEditandoId
      ? this.service.atualizarEtapaProjeto(this.planejamentoId, this.etapaEditandoId, dados)
      : this.service.adicionarEtapaProjeto(this.planejamentoId, dados);
    requisicao.pipe(finalize(() => {
      this.salvandoEtapa = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: etapa => {
        this.substituirEtapa(etapa);
        this.cancelarEdicaoEtapa();
      },
      error: () => this.message.error('Não foi possível salvar a etapa.'),
    });
  }

  editarEtapa(etapa: PlanejamentoProjetoEtapa): void {
    this.etapaEditandoId = etapa.id;
    this.etapaForm = {
      nome: etapa.nome,
      descricao: etapa.descricao || '',
      dataFim: etapa.dataFim || '',
      status: etapa.status,
    };
  }

  cancelarEdicaoEtapa(): void {
    this.etapaEditandoId = undefined;
    this.etapaForm = this.etapaVazia();
  }

  excluirEtapa(etapa: PlanejamentoProjetoEtapa): void {
    if (!confirm(`Excluir a etapa "${etapa.nome}" e todas as tarefas?`)) return;
    this.service.excluirEtapaProjeto(this.planejamentoId, etapa.id).subscribe({
      next: () => {
        this.etapas = this.etapas.filter(item => item.id !== etapa.id);
        this.cdr.markForCheck();
      },
      error: () => this.message.error('Não foi possível excluir a etapa.'),
    });
  }

  adicionarTarefa(etapa: PlanejamentoProjetoEtapa): void {
    const titulo = this.tarefasNovas[etapa.id]?.trim();
    if (!titulo) return;
    this.salvandoTarefaId = etapa.id;
    this.service.adicionarTarefaProjeto(this.planejamentoId, etapa.id, { titulo, concluida: false })
      .pipe(finalize(() => {
        this.salvandoTarefaId = undefined;
        this.cdr.markForCheck();
      })).subscribe({
        next: atualizada => {
          this.substituirEtapa(atualizada);
          this.tarefasNovas[etapa.id] = '';
        },
        error: () => this.message.error('Não foi possível adicionar a tarefa.'),
      });
  }

  alternarTarefa(etapa: PlanejamentoProjetoEtapa, tarefa: PlanejamentoProjetoTarefa): void {
    this.service.atualizarTarefaProjeto(this.planejamentoId, etapa.id, tarefa.id, {
      titulo: tarefa.titulo,
      descricao: tarefa.descricao,
      dataFim: tarefa.dataFim,
      concluida: !tarefa.concluida,
    }).subscribe({
      next: atualizada => {
        this.substituirEtapa(atualizada);
        this.cdr.markForCheck();
      },
      error: () => this.message.error('Não foi possível atualizar a tarefa.'),
    });
  }

  excluirTarefa(etapa: PlanejamentoProjetoEtapa, tarefa: PlanejamentoProjetoTarefa): void {
    this.service.excluirTarefaProjeto(this.planejamentoId, etapa.id, tarefa.id).subscribe({
      next: atualizada => {
        this.substituirEtapa(atualizada);
        this.cdr.markForCheck();
      },
      error: () => this.message.error('Não foi possível excluir a tarefa.'),
    });
  }

  progressoEtapa(etapa: PlanejamentoProjetoEtapa): number {
    if (!etapa.tarefas.length) return 0;
    return Math.round(etapa.tarefas.filter(item => item.concluida).length * 100 / etapa.tarefas.length);
  }

  numeroEtapa(indice: number): string { return String(indice + 1).padStart(2, '0'); }

  get progressoGeral(): number {
    const tarefas = this.etapas.flatMap(etapa => etapa.tarefas);
    return tarefas.length ? Math.round(tarefas.filter(item => item.concluida).length * 100 / tarefas.length) : 0;
  }

  private substituirEtapa(etapa: PlanejamentoProjetoEtapa): void {
    const indice = this.etapas.findIndex(item => item.id === etapa.id);
    this.etapas = indice < 0
      ? [...this.etapas, etapa].sort((a, b) => a.ordem - b.ordem)
      : this.etapas.map(item => item.id === etapa.id ? etapa : item);
  }

  private etapaVazia() {
    return { nome: '', descricao: '', dataFim: '', status: 'NAO_INICIADA' as PlanejamentoProjetoEtapaStatus };
  }
}
