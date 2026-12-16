import { writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

const BASE = 'http://localhost:8799';

export const CREDS = { teacher: 'e2e-teacher', teacherPw: 'e2e-instructor-pw', shared: 'e2e-shared-pw' };

export default async function globalSetup() {
  let cookie = '';
  const call = async (method: string, url: string, body?: unknown) => {
    const res = await fetch(BASE + '/api' + url, {
      method,
      headers: { 'Content-Type': 'application/json', Origin: BASE, Cookie: cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const data = await res.json();
    if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${JSON.stringify(data)}`);
    return data;
  };
  await call('POST', '/auth/login', { username: CREDS.teacher, password: CREDS.teacherPw });
  const { class: cls } = await call('POST', '/admin/classes', { name: 'E2E class' });
  const { students } = await call('POST', `/admin/classes/${cls.id}/students`, {
    names: ['Desktop student', 'Phone student', 'Tablet student', 'Edit student', 'Reading student', 'Review student', 'Support student', 'Language student'],
  });
  const body = readFileSync(path.join(HERE, '..', 'scripts', 'data', 'sample-text.md'), 'utf8');
  const { id } = await call('POST', '/admin/texts', {
    title: 'A Rainy Saturday',
    notes_ja: 'テスト用',
    body,
    class_ids: [cls.id],
    published: true,
  });
  writeFileSync(
    path.join(HERE, '.state.json'),
    JSON.stringify({ classId: cls.id, textId: id, students: students.map((s: { username: string }) => s.username) }),
  );
}
