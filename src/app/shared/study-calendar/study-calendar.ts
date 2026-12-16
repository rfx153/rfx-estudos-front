import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { Registro } from '../../services/registro.service';
import { calcularPercentualDesempenho, classeDesempenho } from '../desempenho';

export interface DiaCalendario {
  data: string;
  dia: number;
  mesAtual: boolean;
  hoje: boolean;
  quantidade: number;
  minutos: number;
  questoes: number;
  acertos: number;
  registros: Registro[];
}

@Component({
  selector: 'app-study-calendar',
  standalone: true,
  imports: [CommonModule, NzModalModule],
  templateUrl: './study-calendar.html',
  styleUrl: './study-calendar.css'
})
export class StudyCalendarComponent {
  @Input({ required: true }) rotuloMes = '';
  @Input({ required: true }) dias: DiaCalendario[] = [];
  @Output() navegar = new EventEmitter<-1 | 1>();

  readonly diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  modalAtividadesVisivel = false;
  diaSelecionado: DiaCalendario | null = null;
  private readonly coresMaterias = [
    '#22c55e', '#ff7043', '#8b6dde', '#1677ff', '#14b8a6', '#eab308', '#e11d48'
  ];

  abrirDia(dia: DiaCalendario): void {
    if (!dia.quantidade) return;
    this.diaSelecionado = dia;
    this.modalAtividadesVisivel = true;
  }

  fecharAtividades(): void {
    this.modalAtividadesVisivel = false;
  }

  get tituloDiaSelecionado(): string {
    if (!this.diaSelecionado) return 'Atividades do dia';
    const [ano, mes, dia] = this.diaSelecionado.data.split('-');
    return `${dia}/${mes}/${ano}`;
  }

  formatarTempo(minutos: number): string {
    const horas = Math.floor(minutos / 60);
    const minutosRestantes = minutos % 60;
    if (!horas) return `${minutosRestantes}min`;
    if (!minutosRestantes) return `${horas}h`;
    return `${horas}h ${String(minutosRestantes).padStart(2, '0')}min`;
  }

  trackByDia(_index: number, dia: DiaCalendario): string {
    return dia.data;
  }

  trackByRegistro(index: number, registro: Registro): number {
    return registro.id ?? index;
  }

  formatarDuracao(tempo?: string): string {
    if (!tempo) return '0min';
    const [horas = '0', minutos = '0', segundos = '0'] = tempo.split(':');
    return this.formatarTempo(Number(horas) * 60 + Number(minutos) + (Number(segundos) >= 30 ? 1 : 0));
  }

  percentualQuestoes(registro: Registro): number {
    return calcularPercentualDesempenho(registro.questoesFeitas, registro.questoesAcertadas);
  }

  percentualDesempenhoDia(dia: DiaCalendario): number {
    return calcularPercentualDesempenho(dia.questoes, dia.acertos);
  }

  classeDesempenhoDia(dia: DiaCalendario): string {
    return classeDesempenho(this.percentualDesempenhoDia(dia), dia.questoes > 0);
  }

  descricaoAcessivelDia(dia: DiaCalendario): string {
    const atividade = dia.quantidade
      ? `${dia.quantidade} atividades, ${this.formatarTempo(dia.minutos)}`
      : 'sem atividades';
    const desempenho = dia.questoes
      ? `, ${dia.acertos} acertos em ${dia.questoes} questões (${this.percentualDesempenhoDia(dia)}%)`
      : ', sem questões respondidas';
    return `${dia.data}: ${atividade}${desempenho}`;
  }

  corMateria(nome?: string): string {
    let hash = 0;
    for (const caractere of nome || 'Sem matéria') hash = (hash * 31 + caractere.charCodeAt(0)) | 0;
    return this.coresMaterias[Math.abs(hash) % this.coresMaterias.length];
  }
}
