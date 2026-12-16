// The headline of the login page: 「英語、こわい」 in print, corrected by hand in
// red marker to 「英語、こわくない」 (or "English is scary" to "isn't"), the way a
// teacher corrects a worksheet. The correction writes itself once on opening.
import { english } from '../lang';
import { GLYPHS, PRINTED, SIZE } from './headlineLetters';

type Point = [x: number, y: number, width: number];

const W = 692;
const H = 292;

/** Crossing out い, then く, な, い. In writing order. */
const JA: { at: string; strokes: Point[][] }[] = [
  {
    at: '',
    strokes: [
      [[204, 200, 13], [242, 191, 14], [282, 180, 14], [310, 170, 8]],
      [[211, 221, 12], [252, 210, 14], [292, 199, 13], [318, 187, 7]],
    ],
  },
  {
    at: 'translate(310 110) rotate(-5)',
    strokes: [
      [[78, 8, 17], [54, 34, 15], [18, 62, 14], [50, 84, 15], [88, 116, 11]],
      [[106, 44, 15], [132, 38, 15], [162, 28, 10]],
      [[142, 6, 15], [134, 42, 15], [106, 90, 9]],
      [[182, 26, 15], [198, 35, 15], [213, 52, 9]],
      [[176, 54, 15], [174, 82, 15], [169, 106, 15], [148, 121, 14], [126, 112, 12], [131, 96, 12], [154, 94, 14], [180, 106, 15], [208, 124, 9]],
      [[236, 22, 15], [232, 58, 15], [240, 94, 15], [256, 110, 14], [272, 84, 8]],
      [[302, 24, 15], [322, 52, 15], [330, 90, 9]],
    ],
  },
];

/** n ' t, squeezed in after "is". */
const EN: typeof JA = [
  {
    at: 'translate(452 6) rotate(-5) scale(1.26)',
    strokes: [
      [[8, 48, 12], [10, 74, 13], [9, 100, 12]],
      [[10, 64, 11], [24, 48, 12], [40, 50, 13], [44, 74, 13], [45, 102, 10]],
      [[64, 18, 13], [61, 35, 9]],
      [[86, 18, 12], [84, 56, 13], [86, 88, 13], [98, 100, 11], [112, 92, 8]],
      [[68, 46, 11], [90, 42, 12], [114, 38, 8]],
    ],
  },
];

/** Points along a smooth curve through the given ones (Catmull-Rom). */
function curve(points: Point[]): Point[] {
  const p = [points[0], ...points, points[points.length - 1]];
  const out: Point[] = [];
  for (let i = 1; i < p.length - 2; i++) {
    for (let s = 0; s < 18; s++) {
      const t = s / 18;
      const at = (k: 0 | 1 | 2) =>
        0.5 *
        (2 * p[i][k] +
          (-p[i - 1][k] + p[i + 1][k]) * t +
          (2 * p[i - 1][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[i + 2][k]) * t * t +
          (-p[i - 1][k] + 3 * p[i][k] - 3 * p[i + 1][k] + p[i + 2][k]) * t * t * t);
      out.push([at(0), at(1), at(2)]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

const f = (n: number) => n.toFixed(1);

/** The outline of a marker stroke: thick where the pen is pressed, thin where it lifts, never quite even. */
function marker(points: Point[]): { outline: string; middle: string } {
  const c = curve(points);
  const left: string[] = [];
  const right: string[] = [];
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.35;
  let wl = 0;
  let wr = 0;
  c.forEach(([x, y, w], i) => {
    const a = c[Math.max(0, i - 1)];
    const b = c[Math.min(c.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    wl = wl * 0.8 + random();
    wr = wr * 0.8 + random();
    left.push(`${f(x - nx * (w / 2 + wl))} ${f(y + ny * (w / 2 + wl))}`);
    right.unshift(`${f(x + nx * (w / 2 + wr))} ${f(y - ny * (w / 2 + wr))}`);
  });
  const start = f(c[0][2] / 2);
  const end = f(c[c.length - 1][2] / 2);
  return {
    outline: `M${left.join('L')}A${end} ${end} 0 0 0 ${right[0]}L${right.join('L')}A${start} ${start} 0 0 0 ${left[0]}Z`,
    middle: `M${c.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`,
  };
}

export function Headline() {
  const en = english();
  const parts = en ? EN : JA;
  let wait = 0.75; // read the printed words first
  return (
    <svg class="headline" viewBox={`-14 -16 ${W + 30} ${H + 36}`} role="img" aria-label={en ? "English isn't scary." : '英語、こわくない'} key={en ? 'en' : 'ja'}>
      <g transform={`rotate(-2 ${W / 2} ${H / 2})`}>
        <rect class="headline-under" x="5" y="7" width={W} height={H} />
        <rect class="headline-paper" width={W} height={H} />
        <g class="headline-print">
          {PRINTED[en ? 'en' : 'ja'].map(([ch, x, y], i) => (
            <path key={i} transform={`translate(${x} ${y}) scale(${SIZE[en ? 'en' : 'ja'] / 1000})`} d={GLYPHS[ch]} />
          ))}
        </g>
        <g class="headline-pen">
          {parts.map((part, n) => (
            <g key={n} transform={part.at || undefined}>
              {part.strokes.map((points, i) => {
                const { outline, middle } = marker(points);
                const id = `pen-${en ? 'en' : 'ja'}-${n}-${i}`;
                const reach = points.reduce((sum, p, k) => (k ? sum + Math.hypot(p[0] - points[k - 1][0], p[1] - points[k - 1][1]) : 0), 0);
                const time = 0.08 + reach / 900;
                const delay = wait;
                wait += time + (i === part.strokes.length - 1 ? 0.22 : 0.07);
                return (
                  <g key={i}>
                    <mask id={id} maskUnits="userSpaceOnUse" x="-20" y="-20" width={W + 40} height={H + 40}>
                      <path d={middle} pathLength={1} style={{ animationDuration: `${time.toFixed(2)}s`, animationDelay: `${delay.toFixed(2)}s` }} />
                    </mask>
                    <path d={outline} mask={`url(#${id})`} />
                  </g>
                );
              })}
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}
