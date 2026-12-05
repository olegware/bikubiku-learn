#!/usr/bin/env node
// Seeds a local development database through the real API:
// one class, three students and the sample text. Run while `npm run dev` is running.
//
//   npm run seed                       (uses http://localhost:8788 and .dev.vars)
//   BASE=http://localhost:8788 npm run seed

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.BASE || 'http://localhost:8788';

function devVars() {
  const file = path.join(ROOT, '.dev.vars');
  if (!fs.existsSync(file)) throw new Error('Create .dev.vars first (copy .dev.vars.example).');
  const vars = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m) vars[m[1]] = m[2].replace(/^"|"$/g, '');
  }
  return vars;
}

let cookie = '';
async function call(method, url, body) {
  const res = await fetch(BASE + '/api' + url, {
    method,
    headers: { 'Content-Type': 'application/json', Origin: BASE, Cookie: cookie },
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${data.message ?? ''}`);
  return data;
}

const vars = devVars();
await call('POST', '/auth/login', { username: vars.INSTRUCTOR_USERNAME, password: vars.INSTRUCTOR_PASSWORD });
const { class: cls } = await call('POST', '/admin/classes', { name: 'Sample class 1-A' });
const { students } = await call('POST', `/admin/classes/${cls.id}/students`, { names: ['Aiko Sato', 'Kenji Tanaka', 'Yui Suzuki'] });
const body = fs.readFileSync(path.join(ROOT, 'scripts', 'data', 'sample-text.md'), 'utf8');
const { id } = await call('POST', '/admin/texts', {
  title: 'A Rainy Saturday',
  notes_ja: '雨の土曜日の話です。わからない単語はダブルクリックして保存しましょう。',
  body,
  class_ids: [cls.id],
  published: true,
});
console.log(`Class "${cls.name}" (id ${cls.id}) and text "A Rainy Saturday" (id ${id}) created.`);
console.log(`Students (password: ${vars.SHARED_PASSWORD || 'EngToolTest'}):`);
for (const s of students) console.log(`  ${s.display_name.padEnd(14)} ${s.username}`);
