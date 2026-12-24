import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-sign-in-screen',
  standalone: true,
  templateUrl: './sign-in-screen.component.html',
  styleUrl: './sign-in-screen.component.scss',
})
export class SignInScreenComponent {
  protected readonly auth = inject(AuthService);
  protected retry(): void {
    void this.auth.initialize();
  }
}

