import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-form-actions',
  standalone: true,
  template: '<div class="ui-form-actions" [attr.data-align]="align"><ng-content /></div>',
  styleUrl: './form-actions.css',
})
export class FormActionsComponent {
  @Input() align: 'start' | 'end' | 'between' = 'end';
}
