import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from './api-config';

export interface CsrfResponse {
  token: string;
  headerName: string;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly csrf = signal<CsrfResponse | null>(null);

  async get<T>(path: string): Promise<T> {
    return this.request<T>('GET', path);
  }

  async post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', path, body);
  }

  async put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('PUT', path, body);
  }

  async patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('PATCH', path, body);
  }

  async delete(path: string): Promise<void> {
    await this.request<void>('DELETE', path);
  }

  async getBlob(path: string): Promise<Blob | null> {
    try {
      const response = await firstValueFrom(this.http.get(`${API_BASE_URL}${path}`, {
        withCredentials: true,
        observe: 'response',
        responseType: 'blob',
      }));
      return response.status === 204 ? null : response.body;
    } catch (error) {
      throw this.toApiError(error);
    }
  }

  async getText(path: string): Promise<string> {
    try {
      return await firstValueFrom(this.http.get(`${API_BASE_URL}${path}`, {
        withCredentials: true,
        responseType: 'text',
      }));
    } catch (error) {
      throw this.toApiError(error);
    }
  }

  async loadCsrf(): Promise<void> {
    const response = await this.get<CsrfResponse>('/api/auth/csrf');
    this.csrf.set(response);
  }

  clearCsrf(): void {
    this.csrf.set(null);
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const csrf = this.csrf();
    const headers = method === 'GET' || !csrf
      ? new HttpHeaders()
      : new HttpHeaders({ [csrf.headerName]: csrf.token });

    try {
      return await firstValueFrom(this.http.request<T>(method, `${API_BASE_URL}${path}`, {
        body,
        headers,
        withCredentials: true,
      }));
    } catch (error) {
      throw this.toApiError(error);
    }
  }

  private toApiError(error: unknown): Error {
    if (!(error instanceof HttpErrorResponse)) {
      return error instanceof Error ? error : new Error('Could not connect to the workspace.');
    }

    const message = typeof error.error?.detail === 'string'
      ? error.error.detail
      : typeof error.error?.message === 'string'
        ? error.error.message
        : error.status === 0
          ? 'Could not connect to the workspace API.'
          : `Request failed (HTTP ${error.status}).`;
    return new ApiError(message, error.status);
  }
}

