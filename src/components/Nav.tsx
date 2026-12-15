import { useEffect, useState } from 'preact/hooks';
import { L } from './Bi';
import { get } from '../api';
import { useSession } from '../session';
import { navigate } from '../router';
import { setStudentMode, setStudentModeClass, useStudentMode } from '../studentMode';
import { useUnreadReplies } from '../unread';
import { T, type Key } from '../i18n';
import { Icon, type IconName } from './Icon';

const STUDENT_LINKS: { href: string; k: Key; icon: IconName }[] = [
  { href: '/', k: 'home', icon: 'home' },
  { href: '/review', k: 'review', icon: 'review' },
  { href: '/words', k: 'words', icon: 'words' },
  { href: '/comments', k: 'comments', icon: 'comments' },
  { href: '/settings', k: 'settings', icon: 'settings' },
  { href: '/help', k: 'help', icon: 'help' },
];

/** On phones these five sit in a tab bar at the bottom; Help and Log out stay at the top. */
const TAB_BAR = STUDENT_LINKS.slice(0, 5);

function isActive(href: string, path: string): boolean {
  return href === '/' ? path === '/' || path.startsWith('/readings') : path.startsWith(href);
}

/** The app's mark: a small dark tile like the dictionary popup. */
export function Brand({ href, sub }: { href: string; sub?: string }) {
  return (
    <a class="brand" href={href}>
      <span class="brand-mark" aria-hidden="true">
        Bb
      </span>
      <span class="brand-name">Biku Biku Learn</span>
      {sub && <span class="brand-sub">{sub}</span>}
    </a>
  );
}

export function StudentNav({ path }: { path: string }) {
  const { me, logout } = useSession();
  const mode = useStudentMode();
  const instructor = me?.role === 'instructor';
  const unread = useUnreadReplies(path, !!me);
  // while reading, the words panel uses the bottom of the screen instead
  const tabBar = !path.startsWith('/read/');
  useEffect(() => {
    document.body.classList.toggle('has-tabbar', tabBar);
    return () => document.body.classList.remove('has-tabbar');
  }, [tabBar]);

  const badge = (k: Key) =>
    k === 'comments' && unread > 0 ? (
      <span class="nav-badge" title="先生から新しい返信があります / New replies from your teacher">
        {unread}
      </span>
    ) : null;

  return (
    <>
      <header class="topbar topbar-student">
        <Brand href="/" />
        <nav class="topnav" aria-label="メニュー / Menu">
          {STUDENT_LINKS.map((l) => (
            <a href={l.href} class={isActive(l.href, path) ? 'active' : ''} aria-current={isActive(l.href, path) ? 'page' : undefined}>
              <Icon name={l.icon} size={18} />
              <L k={l.k} />
              {badge(l.k)}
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
            {me?.display_name || me?.username}
          </span>
          <a class="icon-link phone-only" href="/help" aria-label="使い方 / Help" title="使い方 / Help">
            <Icon name="help" size={22} />
          </a>
          <button type="button" class="btn btn-quiet logout-btn" onClick={() => logout()} title="ログアウト / Log out">
            <Icon name="logout" size={18} />
            <L k="logout" />
          </button>
        </div>
      </header>
      {instructor && mode.on && <StudentModeBar />}
      {tabBar && (
        <nav class="tabbar" aria-label="メニュー / Menu">
          {TAB_BAR.map((l) => (
            <a href={l.href} class={isActive(l.href, path) ? 'active' : ''} aria-current={isActive(l.href, path) ? 'page' : undefined}>
              <span class="tabbar-icon">
                <Icon name={l.icon} size={22} />
                {badge(l.k)}
              </span>
              <span class="tabbar-label" lang="ja">
                {T[l.k].ja}
              </span>
            </a>
          ))}
        </nav>
      )}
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

const ADMIN_LINKS: { href: string; label: string; icon?: IconName }[] = [
  { href: '/admin', label: 'Classes & texts', icon: 'classes' },
  { href: '/admin/reports', label: 'Reports', icon: 'reports' },
  { href: '/credits', label: 'Credits' },
];

export function AdminNav({ path }: { path: string }) {
  const { logout } = useSession();
  const active = (href: string) =>
    href === '/admin'
      ? path === '/admin' || path.startsWith('/admin/classes') || path.startsWith('/admin/texts') || path.startsWith('/admin/students')
      : path.startsWith(href);
  return (
    <header class="topbar topbar-admin">
      <Brand href="/admin" sub="Instructor" />
      <nav class="topnav" aria-label="Menu">
        {ADMIN_LINKS.map((l) => (
          <a href={l.href} class={active(l.href) ? 'active' : ''} aria-current={active(l.href) ? 'page' : undefined}>
            {l.icon && <Icon name={l.icon} size={18} />}
            <span>{l.label}</span>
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
          <Icon name="eye" size={16} />
          Student mode
        </button>
        <button type="button" class="btn btn-quiet btn-small" onClick={() => logout()}>
          Log out
        </button>
      </div>
    </header>
  );
}
