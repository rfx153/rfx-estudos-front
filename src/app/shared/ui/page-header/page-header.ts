import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  standalone: true,
  templateUrl: './page-header.html',
  styleUrl: './page-header.css',
})
export class PageHeaderComponent {
  @Input() eyebrow?: string;
  @Input({ required: true }) title = '';
  @Input() description?: string;
  @Input() compact = false;
}
