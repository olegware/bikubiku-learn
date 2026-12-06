import { useEffect, useState } from 'preact/hooks';
import { L } from './Bi';
import { get } from '../api';
import { useSession } from '../session';
import { navigate } from '../router';
import { setStudentMode, setStudentModeClass, useStudentMode } from '../studentMode';
import { useUnreadReplies } from '../unread';
import type { Key } from '../i18n';

const STUDENT_LINKS: { href: string; k: Key }[] = [
  { href: '/', k: 'home' },
  { href: '/review', k: 'review' },
  { href: '/words', k: 'words' },
  { href: '/comments', k: 'comments' },
  { href: '/settings', k: 'settings' },
  { href: '/help', k: 'help' },
];

function isActive(href: string, path: string): boolean {
  return href === '/' ? path === '/' || path.startsWith('/readings') : path.startsWith(href);
}

export function StudentNav({ path }: { path: string }) {
  const { me, logout } = useSession();
  const mode = useStudentMode();
  const instructor = me?.role === 'instructor';
  const unread = useUnreadReplies(path, !!me);
  return (
    <>
      <header class="topbar">
        <a class="brand" href="/">
          Biku Biku Learn
        </a>
        <nav class="topnav">
          {STUDENT_LINKS.map((l) => (
            <a href={l.href} class={isActive(l.href, path) ? 'active' : ''}>
              <L k={l.k} />
              {l.k === 'comments' && unread > 0 && (
                <span class="nav-badge" title="先生から新しい返信があります / New replies from your teacher">
                  {unread}
                </span>
              )}
            </a>
          ))}
        </nav>
        <div class="topbar-right">
          {instructor && !mode.on && (
            <a class="small" href="/admin">
              Admin
            </a>
          )}
          <span class="whoami" title={me?.username}>
            {me?.username}
          </span>
          <button type="button" class="btn btn-quiet" onClick={() => logout()}>
            <L k="logout" />
          </button>
        </div>
      </header>
      {instructor && mode.on && <StudentModeBar />}
    </>
  );
}

interface ClassOption {
  id: number;
  name: string;
  archived: number;
}

/** Instructor-only strip shown in student mode: pick a class, or go back. */
function StudentModeBar() {
  const mode = useStudentMode();
  const [classes, setClasses] = useState<ClassOption[]>([]);
  useEffect(() => {
    get<{ classes: ClassOption[] }>('/admin/overview')
      .then((r) => setClasses(r.classes))
      .catch(() => setClasses([]));
  }, []);
  const shown = classes.filter((c) => !c.archived || c.id === mode.classId);
  return (
    <div class="student-mode-bar" role="note">
      <span>
        <strong>Student mode</strong> — this is what your students see. Words and comments you add here are private to you.
      </span>
      <span class="student-mode-actions">
        <label class="student-mode-class">
          Texts of
          <select
            value={String(mode.classId)}
            onChange={(e) => setStudentModeClass(Number((e.target as HTMLSelectElement).value))}
            aria-label="Show the texts of this class"
          >
            <option value="0">all classes</option>
            {shown.map((c) => (
              <option value={String(c.id)} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          class="btn btn-small"
          onClick={() => {
            setStudentMode(false);
            navigate('/admin');
          }}
        >
          Back to teacher view
        </button>
      </span>
    </div>
  );
}

const ADMIN_LINKS = [
  { href: '/admin', label: 'Classes & texts' },
  { href: '/admin/reports', label: 'Reports' },
  { href: '/credits', label: 'Credits' },
];

export function AdminNav({ path }: { path: string }) {
  const { logout } = useSession();
  return (
    <header class="topbar">
      <a class="brand" href="/admin">
        Biku Biku Learn <span class="brand-sub">Instructor</span>
      </a>
      <nav class="topnav">
        {ADMIN_LINKS.map((l) => (
          <a
            href={l.href}
            class={(l.href === '/admin' ? path === '/admin' || path.startsWith('/admin/classes') || path.startsWith('/admin/texts') || path.startsWith('/admin/students') : path.startsWith(l.href)) ? 'active' : ''}
          >
            {l.label}
          </a>
        ))}
      </nav>
      <div class="topbar-right">
        <button
          type="button"
          class="btn btn-small"
          title="See and use the app exactly as a student does"
          onClick={() => {
            setStudentMode(true);
            navigate('/');
          }}
        >
          Student mode
        </button>
        <button type="button" class="btn btn-quiet" onClick={() => logout()}>
          Log out
        </button>
      </div>
    </header>
  );
}
