import { getLanguage } from './i18n';
export class ApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (url.startsWith('/api/patient/')) headers.set('X-Care-AI-Language',getLanguage());
  if (options.method && options.method !== 'GET' && options.method !== 'HEAD') {
    headers.set('X-Requested-With', 'Care-AI');
    if (!headers.has('Content-Type') && options.body) {
      headers.set('Content-Type', 'application/json');
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await response.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = {};
    }
  }

  if (!response.ok) {
    const message =
      typeof json.error === 'string' && json.error.length > 0
        ? json.error
        : `Request failed (${response.status})`;
    throw new ApiError(message, response.status, json);
  }

  return json as T;
}
