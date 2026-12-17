import { useEffect, useState } from 'preact/hooks';
import qrcode from 'qrcode-generator';
import { get } from '../api';
import { ErrorBox, Loading } from '../components/Status';
import { Wordmark } from '../components/Nav';
import { Pic } from '../components/Pic';

interface SlipData {
  class: { id: number; name: string };
  students: { id: number; username: string; display_name: string; own_password: number }[];
  shared_password: string;
}

function Qr({ text, size = 92 }: { text: string; size?: number }) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  }
  return (
    <svg class="qr" width={size} height={size} viewBox={`-2 -2 ${n + 4} ${n + 4}`} shape-rendering="crispEdges" aria-label="QR code">
      <rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}

export function Slips({ id, query }: { id: string; query: URLSearchParams }) {
  const [data, setData] = useState<SlipData | null>(null);
  const [error, setError] = useState('');
  const only = (query.get('ids') ?? '')
    .split(',')
    .map(Number)
    .filter((n) => n > 0);

  useEffect(() => {
    get<SlipData>(`/admin/classes/${id}/slips`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <main class="page"><ErrorBox message={error} /></main>;
  if (!data) return <main class="page"><Loading /></main>;

  const site = location.origin;
  const collator = new Intl.Collator('ja', { numeric: true, sensitivity: 'base' });
  const students = (only.length ? data.students.filter((s) => only.includes(s.id)) : data.students)
    .slice()
    .sort((a, b) => collator.compare(a.display_name, b.display_name));
  const pages: (typeof students)[] = [];
  for (let i = 0; i < students.length; i += 10) pages.push(students.slice(i, i + 10));

  return (
    <main class="slips-page">
      <div class="slips-toolbar no-print">
        <a href={`/admin/classes/${id}`}>{data.class.name}</a>
        <span class="muted">
          {students.length} slip{students.length === 1 ? '' : 's'}, ten to an A4 page. Cut along the dotted lines.
        </span>
        <button class="btn btn-primary" type="button" onClick={() => window.print()} disabled={students.length === 0}>
          Print
        </button>
      </div>
      {students.length === 0 && <p class="page empty">No active students in this class.</p>}
      {pages.map((page, pi) => (
        <section class="slip-sheet" key={pi}>
          {page.map((s) => {
            const url = `${site}/login?u=${encodeURIComponent(s.username)}`;
            return (
              <div class="slip" key={s.id}>
                <div class="slip-main">
                  <Wordmark />
                  <span class="slip-name">{s.display_name}</span>
                  <div class="slip-cred">
                    <span class="slip-label">アドレス</span>
                    <span class="slip-site">{site.replace(/^https?:\/\//, '')}</span>
                  </div>
                  <div class="slip-cred">
                    <span class="slip-label">ユーザー名</span>
                    <span class="slip-value">{s.username}</span>
                  </div>
                  <div class="slip-cred">
                    <span class="slip-label">パスワード</span>
                    {s.own_password ? (
                      <span class="slip-own">先生から聞いたパスワード</span>
                    ) : (
                      <span class="slip-value">{data.shared_password}</span>
                    )}
                  </div>
                </div>
                <div class="slip-side">
                  <Pic name="hamster-happy" h={58} class="slip-ham" />
                  <Qr text={url} />
                  <span class="slip-label">スマホで読み取る</span>
                </div>
              </div>
            );
          })}
        </section>
      ))}
    </main>
  );
}
