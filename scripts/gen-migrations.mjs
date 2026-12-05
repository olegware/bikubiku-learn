// Writes migrations/NNNN_name.sql from server/schema.ts (the source of truth).
// The API applies migrations by itself; these files are for people who
// prefer `wrangler d1 migrations apply`.
import { writeFileSync, mkdirSync } from 'node:fs';
import { MIGRATIONS } from '../server/schema.ts';

mkdirSync(new URL('../migrations/', import.meta.url), { recursive: true });
for (const m of MIGRATIONS) {
  const file = new URL(`../migrations/${String(m.version).padStart(4, '0')}_${m.name}.sql`, import.meta.url);
  const header = `-- Generated from server/schema.ts by \`npm run gen:migrations\`. Do not edit by hand.\n`;
  writeFileSync(file, header + m.sql.trim() + '\n');
  console.log('wrote', file.pathname);
}
