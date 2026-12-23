import { Injectable, inject, signal } from '@angular/core';
import { API_BASE_URL } from '../api/api-config';
import { ApiClient, ApiError } from '../api/api-client.service';

export interface UserProfile {
  email: string | null;
  displayName: string | null;
}

export type AuthStatus = 'loading' | 'signed-out' | 'signed-in' | 'error';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiClient);
  readonly status = signal<AuthStatus>('loading');
  readonly user = signal<UserProfile | null>(null);
  readonly error = signal('');
  readonly signInUrl = `${API_BASE_URL}/oauth2/authorization/google`;

  async initialize(): Promise<void> {
    this.status.set('loading');
    this.error.set('');
    try {
      await this.api.loadCsrf();
      const user = await this.api.get<UserProfile>('/api/auth/me');
      this.user.set(user);
      this.status.set('signed-in');
    } catch (error) {
      this.user.set(null);
      if (error instanceof ApiError && error.status === 401) {
        this.status.set('signed-out');
        return;
      }
      this.error.set(error instanceof Error ? error.message : 'Could not connect to the workspace.');
      this.status.set('error');
    }
  }

  async signOut(): Promise<void> {
    await this.api.post<void>('/api/auth/logout');
    this.api.clearCsrf();
    this.user.set(null);
    this.status.set('signed-out');
  }
}

