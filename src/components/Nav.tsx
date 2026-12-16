import { useEffect, useState } from 'preact/hooks';
import { J, L } from './Bi';
import { LangLink } from './LangSwitch';
import { get } from '../api';
import { useSession } from '../session';
import { navigate } from '../router';
import { setStudentMode, setStudentModeClass, useStudentMode } from '../studentMode';
import { useUnreadReplies } from '../unread';
import { t, both, type Key } from '../i18n';
import { Icon, type IconName } from './Icon';
import { Pic } from './Pic';
import { tx } from '../lang';

const STUDENT_LINKS: { href: string; k: Key; icon?: IconName }[] = [
  { href: '/', k: 'home', icon: 'home' },
  { href: '/review', k: 'review', icon: 'review' },
  { href: '/words', k: 'words', icon: 'words' },
  { href: '/comments', k: 'comments', icon: 'comments' },
  { href: '/settings', k: 'settings', icon: 'settings' },
  { href: '/help', k: 'help' },
];

/** On phones these five sit in a tab bar at the bottom; Help stays at the top and Log out is in Settings. */
const TAB_BAR = STUDENT_LINKS.slice(0, 5);

function isActive(href: string, path: string): boolean {
  return href === '/' ? path === '/' || path.startsWith('/readings') : path.startsWith(href);
}

/** The name as a logo: "Biku Biku" (びくびく) shivers, "Learn" stands straight. */
export function Wordmark() {
  return (
    <span class="wordmark" role="img" aria-label="Biku Biku Learn">
      <span class="wm-biku" aria-hidden="true">
        {['Biku', 'Biku'].map((word, w) => (
          <span key={w}>
            {[...word].map((c, i) => (
              <i key={i}>{c}</i>
            ))}
          </span>
        ))}
      </span>
      <span class="wm-learn" aria-hidden="true">
        Learn
      </span>
    </span>
  );
}

function Brand({ href }: { href: string }) {
  return (
    <a class="brand" href={href}>
      <Pic name="face-ok" h={34} class="face" />
      <Wordmark />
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
      <span class="nav-badge" title={both('newReplies')}>
        {unread}
      </span>
    ) : null;

  return (
    <>
      <header class="topbar topbar-student">
        <Brand href="/" />
        <nav class="topnav" aria-label={tx('メニュー', 'Menu')}>
          {STUDENT_LINKS.map((l) => (
            <a href={l.href} class={isActive(l.href, path) ? 'active' : ''} aria-current={isActive(l.href, path) ? 'page' : undefined}>
              <L k={l.k} />
              {badge(l.k)}
            </a>
          ))}
        </nav>
        <div class="topbar-right">
          {instructor && !mode.on && (
            <a class="small" href="/admin">
              Teacher pages
            </a>
          )}
          <span class="whoami" title={me?.username}>
            {me?.display_name || me?.username}
          </span>
          <LangLink />
          <a class="help-link" href="/help">
            <J k="help" />
          </a>
          <button type="button" class="link-btn logout-btn" onClick={() => logout()}>
            <J k="logout" />
          </button>
        </div>
      </header>
      {instructor && mode.on && <StudentModeBar />}
      {tabBar && (
        <nav class="tabbar" aria-label={tx('メニュー', 'Menu')}>
          {TAB_BAR.map((l) => (
            <a href={l.href} class={isActive(l.href, path) ? 'active' : ''} aria-current={isActive(l.href, path) ? 'page' : undefined}>
              <span class="tabbar-icon">
                <Icon name={l.icon!} size={25} />
                {badge(l.k)}
              </span>
              <span class="tabbar-label" lang="ja">
                {t(l.k)}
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
        <strong>Student mode.</strong> You are seeing what your students see.<span class="wide-only"> Only you can see the words and comments you add here.</span>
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
  { href: '/admin', label: 'Classes and texts' },
  { href: '/admin/reports', label: 'Reports' },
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
      <Brand href="/admin" />
      <nav class="topnav" aria-label="Menu">
        {ADMIN_LINKS.map((l) => (
          <a href={l.href} class={active(l.href) ? 'active' : ''} aria-current={active(l.href) ? 'page' : undefined}>
            {l.label}
          </a>
        ))}
      </nav>
      <div class="topbar-right">
        <button
          type="button"
          class="btn btn-small"
          title="Use the site as a student would"
          onClick={() => {
            setStudentMode(true);
            navigate('/');
          }}
        >
          Student mode
        </button>
        <button type="button" class="link-btn logout-btn" onClick={() => logout()}>
          Log out
        </button>
      </div>
    </header>
  );
}
