import { expect, test } from '@playwright/test';
import { loginStudent, openText, state, word } from './helpers';

test.describe('reader on phones and tablets', () => {
  test.skip(({ isMobile }) => !isMobile, 'touch devices only');

  test.beforeEach(async ({ page }, info) => {
    await loginStudent(page, state.students[info.project.name === 'iphone' ? 1 : 2]);
    await openText(page);
  });

  test('tap shows the popup; tapping elsewhere closes it', async ({ page }) => {
    await word(page, 'woke').tap();
    await expect(page.locator('.popup .hw').first()).toHaveText('wake up');
    await expect(page.locator('.popup .form-note').first()).toHaveText('woke → wake の過去形');
    await page.locator('.reader-title').tap();
    await expect(page.locator('.popup')).toHaveCount(0);
  });

  test('double-tap pins the word', async ({ page }) => {
    await word(page, 'mice').evaluate((el) => el.scrollIntoView({ block: 'center' })); // not under the bottom sheet
    const box = (await word(page, 'mice').boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(100);
    await page.touchscreen.tap(x, y);
    await expect(page.locator('.text .pin', { hasText: 'mice' })).toHaveCount(1);
    await expect(page.locator('.panel-tab').first()).toContainText('1');
  });

  test('a long-press selection offers コメント below the selection, clear of the OS menu', async ({ page }) => {
    // Headless Chromium has no OS long-press menu, so after a real touch we
    // set the selection the way the drag handles would.
    await word(page, 'shelf').tap();
    await page.evaluate(() => {
      const p = [...document.querySelectorAll('.blk-p')].find((e) => e.textContent!.includes('look up the word'))!;
      const r = document.createRange();
      r.selectNodeContents(p);
      const s = window.getSelection()!;
      s.removeAllRanges();
      s.addRange(r);
    });
    const btn = page.locator('.comment-btn');
    await expect(btn).toBeVisible();
    const b = (await btn.boundingBox())!;
    const selBottom = await page.evaluate(() => window.getSelection()!.getRangeAt(0).getBoundingClientRect().bottom);
    expect(b.y).toBeGreaterThan(selBottom);
    await btn.tap();
    await page.fill('.comment-draft textarea', 'タッチでコメント');
    await page.locator('.comment-draft .btn-primary').tap();
    await expect(page.locator('.text .c').first()).toBeVisible();
  });

  test('the side panel is a bottom sheet with Words and Comments tabs', async ({ page }) => {
    const sheet = page.locator('.panel');
    await expect(sheet).not.toHaveClass(/panel-open/);
    await page.locator('.panel-tab').nth(1).tap();
    await expect(sheet).toHaveClass(/panel-open/);
    await expect(page.locator('.panel-tab.active')).toContainText('コメント');
  });
});
