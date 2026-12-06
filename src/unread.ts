// How many of the teacher's replies the student has not seen yet, for the
// small number next to コメント in the menu.
import { useEffect, useState } from 'preact/hooks';
import { get } from './api';

let count = 0;
const listeners = new Set<(n: number) => void>();

export function refreshUnread(): void {
  get<{ count: number }>('/replies/unread')
    .then((r) => {
      count = r.count;
      listeners.forEach((l) => l(count));
    })
    .catch(() => {});
}

/** The current count; refreshed whenever `key` changes (e.g. the page path). */
export function useUnreadReplies(key: string, enabled: boolean): number {
  const [n, setN] = useState(count);
  useEffect(() => {
    listeners.add(setN);
    return () => {
      listeners.delete(setN);
    };
  }, []);
  useEffect(() => {
    if (enabled) refreshUnread();
  }, [key, enabled]);
  return n;
}
