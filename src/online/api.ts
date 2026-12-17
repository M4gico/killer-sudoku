// Appels à l'API en ligne (routes : voir l'en-tête de server/worker.js).
import { API_URL } from './config';

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export interface ApiOptions { method?: 'GET' | 'POST'; body?: unknown; token?: string | null }

export async function api<T = any>(path: string, o: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (o.body) headers['Content-Type'] = 'application/json';
  if (o.token !== undefined) headers.Authorization = 'Bearer ' + o.token;
  let res: Response;
  try {
    res = await fetch(API_URL.replace(/\/+$/, '') + '/api' + path,
      { method: o.method || 'GET', headers, body: o.body ? JSON.stringify(o.body) : undefined });
  } catch {
    throw new ApiError('Serveur injoignable, vérifie ta connexion.', 0);
  }
  let data: any = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new ApiError(data.error || 'Erreur ' + res.status, res.status);
  return data as T;
}
