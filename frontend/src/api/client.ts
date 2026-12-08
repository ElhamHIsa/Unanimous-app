// Fetch wrapper: base URL, JSON, auth header, errors.
import { API_URL } from '@/config';
import { sessionRequest } from './session-client';

// Every failed request (real or mock) throws this, so screens handle errors one way.
export class ApiError extends Error {
  readonly status: number; // HTTP status; 0 = couldn't reach the server

  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

export async function apiFetch<T>(path: string, { method = 'GET', body }: RequestOptions = {}): Promise<T> {
  const session = await sessionRequest();
  const headers = new Headers(session.headers);
  headers.set('Accept', 'application/json');
  if (body !== undefined) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...session,
      redirect: 'error',
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }

  const text = await response.text();
  const data: unknown = text ? parseJson(text) : null;

  if (!response.ok) {
    // The backend sends errors as { "error": "..." }
    const message =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Request failed (${response.status})`;
    throw new ApiError(response.status, message);
  }
  if (data === null) throw new ApiError(response.status, 'The server returned an invalid response.');
  return data as T;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// A sentence a screen can show for any error.
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return 'Something went wrong. Please try again.';
}