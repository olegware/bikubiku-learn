import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
import { expect, type Page } from '@playwright/test';

export const state: { classId: number; textId: number; students: string[] } = JSON.parse(
  readFileSync(path.join(HERE, '.state.json'), 'utf8'),
);
export const SHARED = 'e2e-shared-pw';

export async function loginStudent(page: Page, username: string) {
  await page.goto(`/login?u=${username}`);
  await expect(page.locator('input[name=username]')).toHaveValue(username);
  await page.fill('input[name=password]', SHARED);
  await page.locator('button[type=submit]').click();
  await page.waitForURL('/');
}

export async function loginTeacher(page: Page) {
  await page.goto('/login');
  await page.fill('input[name=username]', 'e2e-teacher');
  await page.fill('input[name=password]', 'e2e-instructor-pw');
  await page.locator('button[type=submit]').click();
  await page.waitForURL('/admin');
}

export async function openText(page: Page, id = state.textId) {
  await page.goto(`/read/${id}`);
  await page.waitForSelector('.text .w');
  const skip = page.locator('.tour .btn-quiet');
  if (await skip.count()) await skip.click();
}

export const word = (page: Page, w: string, nth = 0) => page.locator('.text .w').filter({ hasText: new RegExp(`^${w}$`) }).nth(nth);

/** Select from the start of one word to the end of another with the mouse. */
export async function dragSelect(page: Page, from: ReturnType<typeof word>, to: ReturnType<typeof word>) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + 1, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width - 1, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}
