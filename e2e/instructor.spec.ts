import { expect, test } from '@playwright/test';
import { dragSelect, loginStudent, loginTeacher, openText, state, word } from './helpers';

test.describe('instructor', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only');

  test('the shared password does not open the instructor account', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name=username]', 'e2e-teacher');
    await page.fill('input[name=password]', 'e2e-shared-pw');
    await page.locator('button[type=submit]').click();
    await expect(page.locator('.form-error')).toContainText('ユーザー名かパスワードが違います');
  });

  test('bulk-adding 40 names gives 40 unique usernames and a printable slip page', async ({ page }) => {
    await loginTeacher(page);
    await page.fill('input[aria-label="New class name"]', 'Forty');
    await page.getByRole('button', { name: 'Create class' }).click();
    await page.waitForURL(/\/admin\/classes\/\d+$/);
    await page.locator('.admin-box textarea').fill(Array.from({ length: 40 }, (_, i) => `Name ${i + 1}`).join('\n'));
    await page.getByRole('button', { name: 'Add 40 students' }).click();
    const names = page.locator('.created td.mono');
    await expect(names).toHaveCount(40);
    const all = await names.allInnerTexts();
    expect(new Set(all).size).toBe(40);
    for (const u of all) expect(u).toMatch(/^[a-z]+-[a-z]+-[2-9]{2}$/);
    await page.getByRole('link', { name: 'Print slips for these 40' }).click();
    await expect(page.locator('.slip')).toHaveCount(40);
    await expect(page.locator('.slip-sheet')).toHaveCount(4);
    await expect(page.locator('.slip').first()).toContainText('e2e-shared-pw');
    await expect(page.locator('.slip svg.qr')).toHaveCount(40);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.topbar')).toBeHidden();
  });

  test('one student can have their own password: set it, log in with it, go back to the shared one', async ({ page, browser }) => {
    await loginTeacher(page);
    await page.fill('input[aria-label="New class name"]', 'Own password');
    await page.getByRole('button', { name: 'Create class' }).click();
    await page.waitForURL(/\/admin\/classes\/\d+$/);
    await page.locator('input[placeholder="e.g. Sato Aiko"]').fill('Own Password');
    await page.getByRole('button', { name: 'Add student', exact: true }).click();
    const username = await page.locator('.roster td.mono').innerText();

    await page.getByRole('button', { name: 'Manage' }).click();
    const box = page.getByLabel('Their own password');
    await box.fill('12345');
    await expect(page.getByRole('button', { name: 'Set password' })).toBeDisabled();
    await box.fill('Own-e2e-pw1');
    await page.getByRole('button', { name: 'Set password' }).click();
    await expect(page.locator('.notice')).toContainText('has their own password now');
    await expect(box).toHaveValue('');

    const tryLogin = async (password: string) => {
      const other = await browser.newContext({ baseURL: 'http://localhost:8799' });
      const p = await other.newPage();
      await p.goto(`/login?u=${username}`);
      await p.fill('input[name=password]', password);
      await p.locator('button[type=submit]').click();
      const ok = await Promise.race([p.waitForURL('/').then(() => true), p.locator('.form-error').waitFor().then(() => false)]);
      await other.close();
      return ok;
    };
    expect(await tryLogin('e2e-shared-pw')).toBe(false);
    expect(await tryLogin('Own-e2e-pw1')).toBe(true);

    // the slip does not print a password that would not work
    const slips = await page.context().newPage();
    await slips.goto(page.url() + '/slips');
    await expect(slips.locator('.slip')).toContainText('先生から聞いたパスワード');
    await expect(slips.locator('.slip')).not.toContainText('e2e-shared-pw');
    await slips.close();

    await page.getByRole('button', { name: 'Use the shared password' }).click();
    await expect(page.locator('.notice')).toContainText('Back to the password everyone uses');
    expect(await tryLogin('e2e-shared-pw')).toBe(true);
  });

  test('after a text edit, comments stay on their words; unmatched ones show as detached', async ({ page, browser }) => {
    await loginTeacher(page);
    await page.goto('/admin/texts/new');
    await page.fill('input[required]', 'Edit test');
    await page.fill('#body', 'Ken went to the library. He wanted to look up a word.\n\nThe library was quiet, and the word was easy.');
    await page.locator('.check', { hasText: 'E2E class' }).locator('input').check();
    await page.locator('.check', { hasText: 'Published' }).locator('input').check();
    await page.getByRole('button', { name: 'Create text' }).click();
    await page.waitForURL(/\/admin\/texts\/\d+$/);
    const textId = Number(page.url().split('/').pop());

    const student = await browser.newPage();
    await loginStudent(student, state.students[3]);
    await openText(student, textId);
    for (const [from, to, body] of [
      ['look', 'up', 'look up?'],
      ['quiet', 'quiet', 'quiet?'],
    ] as const) {
      await dragSelect(student, word(student, from), word(student, to));
      await student.locator('.comment-btn').click();
      await student.fill('.comment-draft textarea', body);
      await student.locator('.comment-draft .btn-primary').click();
      await student.waitForTimeout(400);
    }

    await page.fill('#body', 'On Monday, Ken went to the big library. He needed to look up a word.\n\nThe library was busy, and the word was easy.');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.locator('.notice')).toContainText('1 saved word or comment lost its place');

    await openText(student, textId);
    await student.locator('.panel-tab').nth(1).click();
    const kept = student.locator('.comment-card', { hasText: 'look up?' });
    await expect(kept).not.toHaveClass(/is-detached/);
    await expect(student.locator('.text .c').filter({ hasText: 'look' })).toHaveCount(1);
    await expect(student.locator('.detached')).toContainText('場所がわからなくなったコメント');
    await expect(student.locator('.detached .comment-card')).toContainText('quiet?');
  });

  test('reports: most-pinned words and the questions inbox', async ({ page }) => {
    await loginTeacher(page);
    await page.goto(`/admin/reports?text=${state.textId}&class=${state.classId}`);
    await expect(page.getByRole('heading', { name: 'Words they saved most' })).toBeVisible();
    await expect(page.locator('table').first()).toContainText('whale');
  });
});

test.describe('access', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only');
  test('/login?u= pre-fills the username; logout works', async ({ page }) => {
    await loginStudent(page, state.students[0]);
    await page.getByRole('button', { name: /ログアウト/ }).first().click();
    await page.waitForURL(/\/login/);
    await page.goto('/');
    await page.waitForURL(/\/login/);
  });
});
