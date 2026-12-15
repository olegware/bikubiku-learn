// Fills a local test server with realistic demo data: a 1-on-1 class and a
// class of five, three texts, saved words, comments (with a teacher reply),
// a student's own reading and a few reviews. For screenshots and demos only.
//
//   1. Start the "bikubiku-design" server from .claude/launch.json
//      (port 8797, throwaway logins, its own database in .wrangler/design).
//   2. npm run seed:demo
//
// Never point this at the real site.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseText } from '../shared/textformat';
import { sentenceAround } from '../shared/anchor';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.BASE || 'http://localhost:8797';
// the throwaway logins of the "bikubiku-design" launch configuration
const TEACHER = { username: 'design-teacher', password: 'design-teacher-pw' };
const SHARED = 'design-shared-pw';

function client() {
  let cookie = '';
  return async function call(method: string, url: string, body?: unknown): Promise<any> {
    const res = await fetch(BASE + '/api' + url, {
      method,
      headers: { 'Content-Type': 'application/json', Origin: BASE, Cookie: cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${JSON.stringify(data)}`);
    return data;
  };
}

const sleepText = `# Why Do Teenagers Need More Sleep?

Many high school students go to bed late and wake up early for school. Scientists say this is a serious problem. Teenagers need about eight to ten hours of sleep every night, but most of them get much less.

One reason is biology. During the teenage years, the body releases the sleep hormone later in the evening. As a result, teenagers often do not feel sleepy until eleven o'clock or later. This is not laziness; it is a natural change in the body clock.

Lack of sleep affects more than energy. Students who sleep less tend to remember less of what they studied, and they find it harder to control their emotions. Some researchers believe that starting school an hour later could improve both grades and health.

However, changing school hours is not simple. Parents have work schedules, and clubs and buses would need to change too. Until then, experts recommend a simple habit: put your phone away thirty minutes before bed.`;

const trainText = `# The Last Train

Sora ran up the stairs of the station. The clock above the gate said 11:52. The last train home would leave in three minutes.

She had stayed too long at the library, reading a novel she could not put down. Now her legs were heavy and her bag felt twice as full.

On the platform, an old man was sitting on a bench. "You look worried," he said kindly. "Don't be. This train is always a little late."

Sora smiled for the first time that evening. A minute later, the lights of the train appeared at the end of the tunnel, and she realised he was right.`;

const unitText = `# Unit 3 — Volunteering

Last summer, I joined a volunteer group in my town. Every Saturday morning, we cleaned the beach and collected plastic bottles. At first, I thought it was boring. However, after a few weeks I began to enjoy it, because I could see the beach become cleaner.

Volunteering taught me that small actions can make a big difference.`;

function find(plain: string, word: string, nth = 0): [number, number] {
  let from = 0;
  for (let i = 0; i <= nth; i++) {
    const at = plain.indexOf(word, from);
    if (at < 0) throw new Error('not found: ' + word);
    if (i === nth) return [at, at + word.length];
    from = at + 1;
  }
  throw new Error('unreachable');
}

async function main() {
  const teacher = client();
  await teacher('POST', '/auth/login', TEACHER);

  const { class: oneOnOne } = await teacher('POST', '/admin/classes', { name: 'Aiko — 1-on-1' });
  const { class: hs } = await teacher('POST', '/admin/classes', { name: '高2 英語 A' });
  const { students: [aiko] } = await teacher('POST', `/admin/classes/${oneOnOne.id}/students`, { names: ['Aiko Sato'] });
  const { students: hsStudents } = await teacher('POST', `/admin/classes/${hs.id}/students`, {
    names: ['Kenji Tanaka', 'Yui Suzuki', 'Ren Takahashi', 'Mio Ito', 'Haruto Kato'],
  });

  const sample = readFileSync(path.join(ROOT, 'scripts', 'data', 'sample-text.md'), 'utf8');
  const texts: Record<string, { id: number; body: string }> = {};
  for (const [key, title, notes, body, classes] of [
    ['rainy', 'A Rainy Saturday', '雨の土曜日の話です。わからない単語はダブルクリックして保存しましょう。', sample, [oneOnOne.id, hs.id]],
    ['sleep', 'Why Do Teenagers Need More Sleep?', '共通テスト第6問くらいの長さです。段落ごとの要点をメモしてみましょう。', sleepText, [oneOnOne.id, hs.id]],
    ['train', 'The Last Train', '', trainText, [hs.id]],
  ] as const) {
    const { id } = await teacher('POST', '/admin/texts', { title, notes_ja: notes, body, class_ids: classes, published: true });
    texts[key] = { id, body };
  }

  // ---- Aiko works through two texts ----
  const a = client();
  await a('POST', '/auth/login', { username: aiko.username, password: SHARED });
  const pin = async (who: typeof a, key: string, word: string, lemma: string, meaning: string, level: string | null, nth = 0) => {
    const plain = parseText(texts[key].body).plain;
    const [start, end] = find(plain, word, nth);
    await who('POST', `/texts/${texts[key].id}/pins`, {
      start, end, lemma, meaning, level, sentence: sentenceAround(plain, start, end),
    });
  };
  const comment = async (who: typeof a, key: string, quote: string, body: string, tag: string) => {
    const plain = parseText(texts[key].body).plain;
    const [start, end] = find(plain, quote);
    return (await who('POST', `/texts/${texts[key].id}/comments`, { start, end, body, tag })).comment;
  };

  await a('GET', `/texts/${texts.rainy.id}`);
  await pin(a, 'rainy', 'carriage', 'carriage', '客車；馬車', 'B1');
  await pin(a, 'rainy', 'shy', 'shy', '恥ずかしがりの', 'A2');
  await pin(a, 'rainy', 'shiny', 'shiny', '光っている', 'B1');
  await pin(a, 'rainy', 'faraway', 'faraway', '遠く離れた', 'B2');
  await pin(a, 'rainy', 'history', 'history', '歴史', 'A1');
  const q = await comment(a, 'rainy', "You'd better start tonight, then.", "You'd better ってどういう意味ですか？", 'question');
  await comment(a, 'rainy', 'the rain had stopped', 'had stopped の形がよくわからない', 'unclear');
  await comment(a, 'rainy', 'It **wasn', 'ここが一番好き', 'memo').catch(() => {});

  await a('GET', `/texts/${texts.sleep.id}`);
  await pin(a, 'sleep', 'releases', 'release', '放出する；解放する', 'B1');
  await pin(a, 'sleep', 'hormone', 'hormone', 'ホルモン', 'B2');
  await pin(a, 'sleep', 'laziness', 'laziness', '怠惰', null);
  await pin(a, 'sleep', 'affects', 'affect', '影響する', 'B1');
  await pin(a, 'sleep', 'emotions', 'emotion', '感情', 'A2');
  await pin(a, 'sleep', 'recommend', 'recommend', '勧める', 'A2');
  await comment(a, 'sleep', 'This is not laziness; it is a natural change in the body clock.', 'body clock = 体内時計？', 'question');
  await comment(a, 'sleep', 'Some researchers believe that starting school an hour later could improve both grades and health.', 'could の使い方がわからない', 'unclear');

  // her own reading
  await a('POST', '/my-texts', { title: '教科書 Unit 3 p.24', body: unitText });

  // a few reviews
  const queue = await a('GET', '/review/queue');
  const cards = queue.cards ?? queue.queue ?? [];
  for (const [i, card] of cards.slice(0, 4).entries()) {
    await a('POST', `/review/${card.id}/answer`, { rating: [3, 1, 3, 4][i], duration_ms: 4000 });
  }

  // teacher replies to the first question
  await teacher('POST', `/admin/comments/${q.id}/replies`, {
    body: '「〜したほうがいい」という意味です。had better は強めのアドバイスなので、目上の人には使わないようにしましょう。',
  });

  // ---- the high school class ----
  const words = [
    ['hormone', 'hormone', 'ホルモン', 'B2'],
    ['biology', 'biology', '生物学', 'B1'],
    ['laziness', 'laziness', '怠惰', null],
    ['releases', 'release', '放出する', 'B1'],
    ['schedules', 'schedule', '予定', 'A2'],
    ['experts', 'expert', '専門家', 'A2'],
  ] as const;
  for (const [i, s] of hsStudents.entries()) {
    const c = client();
    await c('POST', '/auth/login', { username: s.username, password: SHARED });
    if (i === 4) continue; // one student has not opened anything yet
    await c('GET', `/texts/${texts.sleep.id}`);
    for (const [w, lemma, meaning, level] of words.slice(0, 2 + i)) await pin(c, 'sleep', w, lemma, meaning, level);
    if (i % 2 === 0) {
      await comment(c, 'sleep', 'This is not laziness; it is a natural change in the body clock.', 'body clock がわからない', 'unclear');
    }
    if (i === 1) {
      await comment(c, 'sleep', 'Until then, experts recommend a simple habit: put your phone away thirty minutes before bed.', 'Until then の then は何を指していますか？', 'question');
    }
  }
  console.log('Aiko username:', aiko.username);
  console.log('HS usernames:', hsStudents.map((s: any) => s.username).join(', '));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
