import { Component, inject, OnInit } from '@angular/core';
import { AuthService } from './core/auth/auth.service';
import { ThemeService } from './core/theme/theme.service';
import { SignInScreenComponent } from './features/auth/sign-in-screen.component';
import { WorkspaceShellComponent } from './features/workspace/workspace-shell.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [SignInScreenComponent, WorkspaceShellComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  protected readonly auth = inject(AuthService);

  constructor() {
    inject(ThemeService);
  }

  ngOnInit(): void {
    void this.auth.initialize();
  }

  protected retrySession(): void {
    void this.auth.initialize();
  }
}

