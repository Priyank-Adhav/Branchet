import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-notification-toasts',
  standalone: true,
  templateUrl: './notification-toasts.component.html',
  styleUrl: './notification-toasts.component.scss',
})
export class NotificationToastsComponent {
  @Input() error = '';
  @Input() success = '';
  @Output() dismissError = new EventEmitter<void>();
  @Output() dismissSuccess = new EventEmitter<void>();
}
