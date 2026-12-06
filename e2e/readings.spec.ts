import { expect, test } from '@playwright/test';
import { loginStudent, loginTeacher, state } from './helpers';

const READER = state.students[4];

test.describe('my readings', () => {
  test('a student adds a reading by pasting, reads it, then edits and deletes it', async ({ page }) => {
    await loginStudent(page, READER);
    await page.getByRole('link', { name: /文章を追加/ }).click();
    await page.waitForURL('/readings/new');
    await page.fill('#reading-body', 'Mia planted a tree in the garden.\n\nIt grew tall in the summer.');
    // the title is typed by the student; saving needs it
    const save = page.getByRole('button', { name: /保存して読む/ });
    await expect(save).toBeDisabled();
    await page.fill('input[name=title]', 'Garden story');
    await save.click();
    await page.waitForURL(/\/read\/\d+$/);
    await page.waitForSelector('.text .w');
    const skip = page.locator('.tour .btn-quiet');
    if (await skip.count()) await skip.click();
    await expect(page.locator('.reader-title')).toHaveText('Garden story');
    await expect(page.locator('.text .w', { hasText: /^planted$/ })).toBeVisible();

    // it is listed on Home under My readings, with an edit link
    await page.goto('/');
    const row = page.locator('.my-readings .text-row', { hasText: 'Garden story' });
    await expect(row).toBeVisible();
    await row.getByRole('link', { name: /編集/ }).click();
    await page.waitForURL(/\/readings\/\d+$/);
    await expect(page.locator('#reading-body')).toHaveValue(/Mia planted a tree/);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: /この文章を削除/ }).click();
    await page.waitForURL('/');
    await expect(page.locator('.my-readings .text-row', { hasText: 'Garden story' })).toHaveCount(0);
  });

  test('scanning an upside-down photo: rotate it, box only the wanted text, read it', async ({ page, browser, isMobile }) => {
    test.skip(isMobile, 'the OCR engine is the same on every screen size; run it once');
    test.setTimeout(120_000);
    // a "photo" of a printed page taken upside down: a heading we don't want,
    // a gap, then the text we want
    const paper = await browser.newPage({ viewport: { width: 1000, height: 600 } });
    await paper.setContent(
      `<div id="p" style="font: 30px Georgia, serif; line-height: 1.5; padding: 40px; width: 900px; background: #fff; color: #111; transform: rotate(180deg)">
         <div style="margin-bottom: 90px">Unit 3 Page 24 Workbook</div>
         The little fox jumped over the quiet river and ran into the green forest.<br>
         It was a sunny morning, and the birds were singing.
       </div>`,
    );
    const photo = await paper.locator('#p').screenshot();
    await paper.close();

    await loginStudent(page, READER);
    await page.goto('/readings/new');
    await page.fill('input[name=title]', 'Fox page');
    await page.locator('input[type=file][accept="image/*"]').setInputFiles({ name: 'page.png', mimeType: 'image/png', buffer: photo });
    const area = page.locator('.cropper-area');
    await expect(area).toBeVisible();

    // turn it the right way up
    await page.getByRole('button', { name: /右に回す/ }).click();
    await page.getByRole('button', { name: /右に回す/ }).click();
    // draw a box around the lower part only (the story, not the heading)
    const b = (await area.boundingBox())!;
    await page.mouse.move(b.x + 3, b.y + b.height * 0.45);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width - 3, b.y + b.height - 3, { steps: 6 });
    await page.mouse.up();
    const crop = (await page.locator('.crop-box').boundingBox())!;
    expect(crop.height).toBeLessThan(b.height * 0.7);

    await page.getByRole('button', { name: /この部分を読み取る/ }).click();
    await expect(page.locator('.scan-box .notice')).toBeVisible({ timeout: 90_000 });
    const text = await page.locator('#reading-body').inputValue();
    // the printed lines come back as one paragraph, without the heading
    expect(text).toMatch(/little fox jumped over the quiet river and ran into the green forest\. It was a sunny morning, and the birds were singing\./);
    expect(text).not.toMatch(/Workbook|Unit 3/);
    await expect(page.locator('input[name=title]')).toHaveValue('Fox page'); // not overwritten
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
    await expect(page.locator('.topnav a')).toHaveCount(6); // the student menu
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
