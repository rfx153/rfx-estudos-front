import { Component, Input } from '@angular/core';

export type ContentStateKind = 'loading' | 'empty' | 'error';

@Component({
  selector: 'app-content-state',
  standalone: true,
  templateUrl: './content-state.html',
  styleUrl: './content-state.css',
})
export class ContentStateComponent {
  @Input() kind: ContentStateKind = 'empty';
  @Input({ required: true }) title = '';
  @Input() description?: string;
  @Input() compact = false;
}
