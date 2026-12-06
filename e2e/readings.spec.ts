import { expect, test } from '@playwright/test';
import { loginStudent, loginTeacher, state } from './helpers';

const READER = state.students[4];

test.describe('my readings', () => {
  test('a student adds a reading by pasting, reads it, then edits and deletes it', async ({ page }) => {
    await loginStudent(page, READER);
    await page.getByRole('link', { name: /文章を追加/ }).click();
    await page.waitForURL('/readings/new');
    await page.fill('#reading-body', 'Mia planted a tree in the garden.\n\nIt grew tall in the summer.');
    await page.getByRole('button', { name: /保存して読む/ }).click();
    await page.waitForURL(/\/read\/\d+$/);
    await page.waitForSelector('.text .w');
    const skip = page.locator('.tour .btn-quiet');
    if (await skip.count()) await skip.click();
    // the title was made from the first line
    await expect(page.locator('.reader-title')).toHaveText('Mia planted a tree in the garden');
    await expect(page.locator('.text .w', { hasText: /^planted$/ })).toBeVisible();

    // it is listed on Home under My readings, with an edit link
    await page.goto('/');
    const row = page.locator('.my-readings .text-row', { hasText: 'Mia planted a tree' });
    await expect(row).toBeVisible();
    await row.getByRole('link', { name: /編集/ }).click();
    await page.waitForURL(/\/readings\/\d+$/);
    await expect(page.locator('#reading-body')).toHaveValue(/Mia planted a tree/);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: /この文章を削除/ }).click();
    await page.waitForURL('/');
    await expect(page.locator('.my-readings .text-row', { hasText: 'Mia planted a tree' })).toHaveCount(0);
  });

  test('scanning a photo of a page fills in the text', async ({ page, browser, isMobile }) => {
    test.skip(isMobile, 'the OCR engine is the same on every screen size; run it once');
    test.setTimeout(120_000);
    // make a "photo" of a printed page: a screenshot of some text
    const paper = await browser.newPage({ viewport: { width: 1000, height: 500 } });
    await paper.setContent(
      `<div id="p" style="font: 30px Georgia, serif; line-height: 1.5; padding: 40px; width: 900px; background: #fff; color: #111">
         The little fox jumped over the quiet river and ran into the green forest.<br>
         It was a sunny morning, and the birds were singing.
       </div>`,
    );
    const photo = await paper.locator('#p').screenshot();
    await paper.close();

    await loginStudent(page, READER);
    await page.goto('/readings/new');
    await page.locator('input[type=file][accept="image/*"]').setInputFiles({ name: 'page.png', mimeType: 'image/png', buffer: photo });
    await expect(page.locator('.scan-box .notice')).toBeVisible({ timeout: 90_000 });
    const text = await page.locator('#reading-body').inputValue();
    // the printed lines come back as one paragraph
    expect(text).toMatch(/little fox jumped over the quiet river and ran into the green forest\. It was a sunny morning, and the birds were singing\./);
    await expect(page.locator('input[name=title]')).not.toHaveValue('');
    await page.getByRole('button', { name: /保存して読む/ }).click();
    await page.waitForURL(/\/read\/\d+$/);
    await expect(page.locator('.text .w', { hasText: /^fox$/ })).toBeVisible();
    const skip = page.locator('.tour .btn-quiet');
    if (await skip.count()) await skip.click();
    // clean up
    await page.getByRole('link', { name: /編集/ }).click();
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: /この文章を削除/ }).click();
    await page.waitForURL('/');
  });
});

test.describe('student mode', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only');

  test('the teacher switches to exactly the student view and back', async ({ page }) => {
    await loginTeacher(page);
    await page.getByRole('button', { name: 'Student mode' }).click();
    await page.waitForURL('/');
    await expect(page.locator('.student-mode-bar')).toBeVisible();
    await expect(page.locator('.topnav a')).toHaveCount(5); // the student menu
    await expect(page.locator('.text-item-title', { hasText: 'A Rainy Saturday' })).toBeVisible();
    await expect(page.getByRole('link', { name: /文章を追加/ })).toBeVisible();

    await page.locator('.student-mode-bar select').selectOption({ label: 'E2E class' });
    await expect(page.locator('.text-item-title', { hasText: 'A Rainy Saturday' })).toBeVisible();

    // the reader looks like a student's: no instructor banner, "back" goes home
    await page.locator('.text-item', { hasText: 'A Rainy Saturday' }).click();
    await page.waitForSelector('.text .w');
    await expect(page.locator('.preview-banner')).toHaveCount(0);
    await expect(page.locator('.reader-toolbar a').first()).toHaveAttribute('href', '/');

    // it stays on across pages and reloads, until switched off
    await page.goto('/words');
    await expect(page.locator('.student-mode-bar')).toBeVisible();
    await page.getByRole('button', { name: 'Back to teacher view' }).click();
    await page.waitForURL('/admin');
    await page.goto('/');
    await page.waitForURL('/admin');
  });
});
