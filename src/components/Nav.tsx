import { L } from './Bi';
import { useSession } from '../session';
import type { Key } from '../i18n';

const STUDENT_LINKS: { href: string; k: Key }[] = [
  { href: '/', k: 'home' },
  { href: '/words', k: 'words' },
  { href: '/comments', k: 'comments' },
  { href: '/settings', k: 'settings' },
  { href: '/help', k: 'help' },
];

function isActive(href: string, path: string): boolean {
  return href === '/' ? path === '/' : path.startsWith(href);
}

export function StudentNav({ path }: { path: string }) {
  const { me, logout } = useSession();
  return (
    <header class="topbar">
      <a class="brand" href="/">
        Biku Biku Learn
      </a>
      <nav class="topnav">
        {STUDENT_LINKS.map((l) => (
          <a href={l.href} class={isActive(l.href, path) ? 'active' : ''}>
            <L k={l.k} />
          </a>
        ))}
      </nav>
      <div class="topbar-right">
        {me?.role === 'instructor' && (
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
        <button type="button" class="btn btn-quiet" onClick={() => logout()}>
          Log out
        </button>
      </div>
    </header>
  );
}
