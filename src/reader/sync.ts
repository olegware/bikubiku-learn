// Saves pins and comments immediately; when the network is down the
// operations wait in a queue (kept in localStorage) and are retried.

import { ApiError, api } from '../api';
import type { Comment, Pin } from './types';

type Op =
  | { kind: 'createPin'; tempId: number; textId: number; body: Record<string, unknown> }
  | { kind: 'deletePin'; id: number }
  | { kind: 'createComment'; tempId: number; textId: number; body: Record<string, unknown> }
  | { kind: 'updateComment'; id: number; body: Record<string, unknown> }
  | { kind: 'deleteComment'; id: number };

export interface SyncEvents {
  pinSaved?: (tempId: number, pin: Pin) => void;
  commentSaved?: (tempId: number, comment: Comment) => void;
  failed?: (message: string) => void;
  pending?: (count: number, offline: boolean) => void;
}

const STORE_KEY = 'eigo-lens-queue';
let queue: Op[] = load();
let running = false;
let retryTimer: number | undefined;
let offline = false;
let nextTemp = -Date.now();
const idMap = new Map<number, number>();
let events: SyncEvents = {};

function load(): Op[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as Op[]) : [];
  } catch {
    return [];
  }
}

function persist(): void {
  try {
    if (queue.length) localStorage.setItem(STORE_KEY, JSON.stringify(queue));
    else localStorage.removeItem(STORE_KEY);
  } catch {
    /* storage may be unavailable */
  }
  events.pending?.(queue.length, offline);
}

export function setSyncEvents(e: SyncEvents): void {
  events = e;
}

export function tempId(): number {
  return nextTemp--;
}

/** Real id for a temporary id, if the create has finished. */
export function realId(id: number): number {
  return id < 0 ? (idMap.get(id) ?? id) : id;
}

export function enqueue(op: Op): void {
  // Deleting something that was never saved: just drop both operations.
  if ((op.kind === 'deletePin' || op.kind === 'deleteComment') && realId(op.id) < 0) {
    const createKind = op.kind === 'deletePin' ? 'createPin' : 'createComment';
    const before = queue.length;
    queue = queue.filter((q) => !(q.kind === createKind && q.tempId === op.id) && !('id' in q && q.id === op.id));
    if (queue.length < before) {
      persist();
      return;
    }
  }
  if (op.kind === 'updateComment' && realId(op.id) < 0) {
    const create = queue.find((q) => q.kind === 'createComment' && q.tempId === op.id);
    if (create && create.kind === 'createComment') {
      create.body = { ...create.body, ...op.body };
      persist();
      return;
    }
  }
  queue.push(op);
  persist();
  void flush();
}

export async function flush(): Promise<void> {
  if (running) return;
  running = true;
  clearTimeout(retryTimer);
  try {
    while (queue.length) {
      const op = queue[0];
      try {
        await run(op);
        offline = false;
        queue.shift();
        persist();
      } catch (err) {
        const e = err as ApiError;
        if (e.code === 'offline' || e.status >= 500 || e.status === 0) {
          offline = e.code === 'offline';
          persist();
          retryTimer = window.setTimeout(() => void flush(), e.code === 'db_limit' ? 60_000 : 5000);
          return;
        }
        // The server refused this operation (e.g. already deleted): drop it.
        queue.shift();
        persist();
        if (e.status !== 404) events.failed?.(e.message);
      }
    }
  } finally {
    running = false;
  }
}

async function run(op: Op): Promise<void> {
  switch (op.kind) {
    case 'createPin': {
      const r = await api<{ pin: Pin }>('POST', `/texts/${op.textId}/pins`, op.body);
      idMap.set(op.tempId, r.pin.id);
      fixIds(op.tempId, r.pin.id);
      events.pinSaved?.(op.tempId, r.pin);
      return;
    }
    case 'deletePin':
      await api('DELETE', `/pins/${realId(op.id)}`);
      return;
    case 'createComment': {
      const r = await api<{ comment: Comment }>('POST', `/texts/${op.textId}/comments`, op.body);
      idMap.set(op.tempId, r.comment.id);
      fixIds(op.tempId, r.comment.id);
      events.commentSaved?.(op.tempId, r.comment);
      return;
    }
    case 'updateComment':
      await api('PATCH', `/comments/${realId(op.id)}`, op.body);
      return;
    case 'deleteComment':
      await api('DELETE', `/comments/${realId(op.id)}`);
      return;
  }
}

function fixIds(temp: number, real: number): void {
  for (const q of queue) if ('id' in q && q.id === temp) q.id = real;
}

export function pendingCount(): number {
  return queue.length;
}

window.addEventListener('online', () => void flush());
