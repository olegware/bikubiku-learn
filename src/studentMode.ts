// "Student mode" lets the instructor use the student pages exactly as a
// student does (home, reader, my words, my readings, settings, help) and come
// back to the instructor area with one click. It is a per-browser choice.
import { useEffect, useState } from 'preact/hooks';

const KEY = 'bbl-student-mode';
const CLASS_KEY = 'bbl-student-mode-class';

export interface StudentModeState {
  on: boolean;
  /** Which class's texts to show; 0 = all classes. */
  classId: number;
}

const listeners = new Set<() => void>();

function read(): StudentModeState {
  try {
    return { on: localStorage.getItem(KEY) === '1', classId: Number(localStorage.getItem(CLASS_KEY)) || 0 };
  } catch {
    return { on: false, classId: 0 };
  }
}

let state = read();

function write(next: StudentModeState): void {
  state = next;
  try {
    if (next.on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
    if (next.classId) localStorage.setItem(CLASS_KEY, String(next.classId));
    else localStorage.removeItem(CLASS_KEY);
  } catch {
    /* private mode: keep it in memory only */
  }
  listeners.forEach((l) => l());
}

export function studentMode(): StudentModeState {
  return state;
}

export function setStudentMode(on: boolean): void {
  write({ ...state, on });
}

export function setStudentModeClass(classId: number): void {
  write({ ...state, classId });
}

export function useStudentMode(): StudentModeState {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return state;
}
