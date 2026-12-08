import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-meta-progress-card',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './meta-progress-card.html',
  styleUrl: './meta-progress-card.css',
})
export class MetaProgressCardComponent {
  @Input({ required: true }) title = '';
  @Input() remainingMinutes = 0;
  @Input() goalMinutes = 0;
  @Input() goalLabel = 'Meta';
  @Input() progress = 0;
  @Input() studiedMinutes = 0;
  @Input() detailSuffix = 'estudados no período';
  @Input() showActions = true;
  @Input() capitalizeTitle = false;

  @Output() edit = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();

  formatDuration(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    if (!hours) return `${remainingMinutes}min`;
    if (!remainingMinutes) return `${hours}h`;
    return `${hours}h ${remainingMinutes}min`;
  }
}
