import type { CsrfResponse } from './types'

export const API = import.meta.env.VITE_API_BASE ?? 'http://localhost:8080'
export const csrfState: CsrfResponse = { token: '', headerName: 'X-CSRF-TOKEN' }

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase()
  const headers = new Headers(init?.headers)
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfState.token) {
    headers.set(csrfState.headerName, csrfState.token)
  }
  const response = await fetch(`${API}${path}`, { ...init, credentials: 'include', headers })
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string; message?: string } | null
    throw new ApiError(body?.detail ?? body?.message ?? `Request failed (${response.status})`, response.status)
  }
  if (response.status === 204) return undefined as T
  return response.json()
}

export async function apiText(path: string): Promise<string> {
  const response = await fetch(`${API}${path}`, { credentials: 'include' })
  if (!response.ok) throw new ApiError(`Request failed (${response.status})`, response.status)
  return response.text()
}

