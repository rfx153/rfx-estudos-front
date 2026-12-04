import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

export interface DiaCalendario {
  data: string;
  dia: number;
  mesAtual: boolean;
  hoje: boolean;
  quantidade: number;
  minutos: number;
}

@Component({
  selector: 'app-study-calendar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './study-calendar.html',
  styleUrl: './study-calendar.css'
})
export class StudyCalendarComponent {
  @Input({ required: true }) rotuloMes = '';
  @Input({ required: true }) dias: DiaCalendario[] = [];
  @Output() navegar = new EventEmitter<-1 | 1>();

  readonly diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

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
}
