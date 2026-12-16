import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { get, post, setApiHandlers } from './api';
import { Session, type Me } from './session';
import { loadSettings, saveSettings, updateSettings } from './settings';
import { applyLang, forgetLang, langAfterLogin, useLang } from './lang';
import { match, navigate, useLocation } from './router';
import { AdminNav, StudentNav } from './components/Nav';
import { Loading } from './components/Status';
import { J, L } from './components/Bi';
import { Pic } from './components/Pic';
import { Login } from './pages/Login';
import { Home } from './pages/Home';
import { Dashboard } from './admin/Dashboard';
import { ClassPage } from './admin/ClassPage';
import { Slips } from './admin/Slips';
import { TextEditor } from './admin/TextEditor';
import { Reports } from './admin/Reports';
import { StudentPage, StudentView } from './admin/StudentPage';
import { ReadPage } from './pages/ReadPage';
import { MyComments } from './pages/MyComments';
import { MyWords } from './pages/MyWords';
import { Settings } from './pages/Settings';
import { Help } from './pages/Help';
import { Credits } from './pages/Credits';
import { ReadingEditor } from './pages/ReadingEditor';
import { Review } from './pages/Review';
import { setStudentMode, useStudentMode } from './studentMode';

type Page = (p: { params: Record<string, string>; query: URLSearchParams }) => ComponentChildren;

const studentRoutes: [string, Page][] = [
  ['/', () => <Home />],
  ['/read/:id', ({ params, query }) => <ReadPage id={params.id} focus={Number(query.get('c')) || undefined} />],
  ['/review', () => <Review />],
  ['/readings/new', () => <ReadingEditor key="new" />],
  ['/readings/:id', ({ params }) => <ReadingEditor key={params.id} id={params.id} />],
  ['/comments', () => <MyComments />],
  ['/words', () => <MyWords />],
  ['/settings', () => <Settings />],
  ['/help', () => <Help />],
];

const adminRoutes: [string, Page][] = [
  ['/admin', () => <Dashboard />],
  ['/admin/classes/:id', ({ params }) => <ClassPage id={params.id} />],
  ['/admin/classes/:id/slips', ({ params, query }) => <Slips id={params.id} query={query} />],
  ['/admin/texts/new', () => <TextEditor key="new" />],
  ['/admin/texts/:id', ({ params }) => <TextEditor key={params.id} id={params.id} />],
  ['/admin/reports', ({ query }) => <Reports query={query} />],
  ['/admin/students/:id', ({ params }) => <StudentPage id={params.id} />],
  ['/admin/view', ({ query }) => <StudentView query={query} />],
];

const publicRoutes: [string, Page][] = [['/credits', () => <Credits />]];

function resolve(routes: [string, Page][], path: string, query: URLSearchParams): ComponentChildren | null {
  for (const [pattern, page] of routes) {
    const params = match(pattern, path);
    if (params) return page({ params, query });
  }
  return null;
}

export function App() {
  const { path, query } = useLocation();
  const studentMode = useStudentMode();
  useLang(); // the whole page is drawn again when the language changes
  const [me, setMe] = useState<Me | null>(null);
  const [checked, setChecked] = useState(false);
  const [limitMessage, setLimitMessage] = useState('');

  useEffect(() => {
    setApiHandlers({
      unauthorized: () => {
        setMe(null);
        const publicPage = publicRoutes.some(([pattern]) => match(pattern, location.pathname));
        if (location.pathname !== '/login' && !publicPage) navigate(`/login?next=${encodeURIComponent(location.pathname)}`, true);
      },
      limit: (m) => setLimitMessage(m),
    });
    get<{ user: Me; settings: Record<string, unknown> }>('/auth/me')
      .then((r) => {
        setMe(r.user);
        loadSettings(r.settings);
        const choice = langAfterLogin(r.settings?.lang);
        applyLang(choice.lang);
        if (choice.save) updateSettings({ lang: choice.lang });
      })
      .catch(() => {
        loadSettings(undefined);
      })
      .finally(() => setChecked(true));
  }, []);

  async function logout() {
    await saveSettings();
    try {
      await post('/auth/logout');
    } catch {
      /* ignore */
    }
    setStudentMode(false);
    forgetLang();
    location.replace('/login');
  }

  if (!checked) return <Loading />;

  const ctx = { me, setMe, logout };
  const banner = limitMessage ? (
    <div class="limit-banner" role="alert">
      {limitMessage}
      <button type="button" class="btn btn-quiet" onClick={() => setLimitMessage('')}>
        ×
      </button>
    </div>
  ) : null;

  const pub = resolve(publicRoutes, path, query);
  if (pub) {
    return (
      <Session.Provider value={ctx}>
        {me && (me.role === 'instructor' ? <AdminNav path={path} /> : <StudentNav path={path} />)}
        {banner}
        {pub}
      </Session.Provider>
    );
  }

  if (path === '/login' || !me) {
    if (path !== '/login') return <Redirect to={`/login?next=${encodeURIComponent(path + location.search)}`} />;
    if (me) return <Redirect to={me.role === 'instructor' ? '/admin' : '/'} />;
    return (
      <Session.Provider value={ctx}>
        <Login query={query} />
      </Session.Provider>
    );
  }

  let content: ComponentChildren | null = null;
  const isAdminPath = path === '/admin' || path.startsWith('/admin/');
  if (me.role === 'instructor') {
    // outside student mode the instructor's home is the instructor area
    if (path === '/' && !studentMode.on) return <Redirect to="/admin" />;
    content = isAdminPath ? resolve(adminRoutes, path, query) : resolve(studentRoutes, path, query);
  } else if (!isAdminPath) {
    content = resolve(studentRoutes, path, query);
  }

  return (
    <Session.Provider value={ctx}>
      {isAdminPath ? <AdminNav path={path} /> : <StudentNav path={path} />}
      {banner}
      {content ?? <NotFound />}
    </Session.Provider>
  );
}

function Redirect({ to }: { to: string }) {
  useEffect(() => navigate(to, true), [to]);
  return null;
}

function NotFound() {
  return (
    <main class="page lost">
      <Pic name="hamster-trouble" h={190} />
      <h1>
        <L k="notFoundPage" />
      </h1>
      <a class="btn btn-primary" href="/">
        <J k="toHome" />
      </a>
    </main>
  );
}
