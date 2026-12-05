import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { AppEnv } from './env';

export class HttpError extends Error {
  constructor(
    public status: ContentfulStatusCode,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export const bad = (message: string, code = 'bad_request') => new HttpError(400, code, message);
export const notFound = (message = 'Not found') => new HttpError(404, 'not_found', message);
export const forbidden = (message = 'Forbidden') => new HttpError(403, 'forbidden', message);

export async function readJson(c: Context<AppEnv>): Promise<Record<string, unknown>> {
  try {
    const body = await c.req.json();
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    /* fall through */
  }
  throw bad('Invalid JSON body');
}

export function str(v: unknown, field: string, opts: { max: number; min?: number; optional?: boolean } = { max: 1000 }): string {
  if (v === undefined || v === null) {
    if (opts.optional) return '';
    throw bad(`${field} is required`);
  }
  if (typeof v !== 'string') throw bad(`${field} must be text`);
  if (v.length > opts.max) throw bad(`${field} is too long (max ${opts.max})`);
  if (opts.min !== undefined && v.trim().length < opts.min) throw bad(`${field} is required`);
  return v;
}

export function int(v: unknown, field: string, opts: { min?: number; max?: number; optional?: boolean } = {}): number {
  if ((v === undefined || v === null) && opts.optional) return 0;
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isInteger(n)) throw bad(`${field} must be a whole number`);
  if (opts.min !== undefined && n < opts.min) throw bad(`${field} is too small`);
  if (opts.max !== undefined && n > opts.max) throw bad(`${field} is too large`);
  return n;
}

export function bool(v: unknown): boolean {
  return v === true || v === 1 || v === '1' || v === 'true';
}

export function idParam(c: Context<AppEnv>, name = 'id'): number {
  const n = Number(c.req.param(name));
  if (!Number.isInteger(n) || n <= 0) throw notFound();
  return n;
}

export function intArray(v: unknown, field: string, max = 500): number[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > max) throw bad(`${field} must be a list`);
  return [...new Set(v.map((x) => int(x, field, { min: 1 })))];
}
