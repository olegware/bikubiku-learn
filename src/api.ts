import { english } from './lang';
/** Server messages are "Japanese\nEnglish"; in all-English mode only the English is shown. */
const inLang = (message: string): string => {
  const en = message.split('\n')[1];
  return english() && en ? en : message;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

let onUnauthorized: (() => void) | null = null;
let onLimit: ((message: string) => void) | null = null;

export function setApiHandlers(h: { unauthorized?: () => void; limit?: (message: string) => void }): void {
  if (h.unauthorized) onUnauthorized = h.unauthorized;
  if (h.limit) onLimit = h.limit;
}

export async function api<T = unknown>(method: Method, path: string, body?: unknown, opts: { keepalive?: boolean } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      keepalive: opts.keepalive,
    });
  } catch {
    throw new ApiError(0, 'offline', inLang('インターネットにつながっていないようです。\nYou seem to be offline.'));
  }
  let data: Record<string, unknown> = {};
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) {
    const code = String(data.error ?? 'error');
    const message = inLang(String(data.message ?? res.statusText));
    if (res.status === 401 && code === 'unauthorized' && onUnauthorized) onUnauthorized();
    if (code === 'db_limit' && onLimit) onLimit(message);
    throw new ApiError(res.status, code, message);
  }
  return data as T;
}

export const get = <T>(path: string) => api<T>('GET', path);
export const post = <T>(path: string, body: unknown = {}) => api<T>('POST', path, body);
export const put = <T>(path: string, body: unknown = {}) => api<T>('PUT', path, body);
export const patch = <T>(path: string, body: unknown = {}) => api<T>('PATCH', path, body);
export const del = <T>(path: string) => api<T>('DELETE', path);
