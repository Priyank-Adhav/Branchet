import { Component, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-workspace-shell',
  standalone: true,
  templateUrl: './workspace-shell.component.html',
  styleUrl: './workspace-shell.component.scss',
})
export class WorkspaceShellComponent {
  protected readonly auth = inject(AuthService);
  protected readonly signingOut = signal(false);
  protected readonly signOutError = signal('');

  protected async signOut(): Promise<void> {
    this.signingOut.set(true);
    this.signOutError.set('');
    try {
      await this.auth.signOut();
    } catch (error) {
      this.signOutError.set(error instanceof Error ? error.message : 'Could not sign out. Please try again.');
    } finally {
      this.signingOut.set(false);
    }
  }
}

