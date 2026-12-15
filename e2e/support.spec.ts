import { expect, test } from '@playwright/test';
import { loginStudent, openText, state, word } from './helpers';

const STUDENT = state.students[6];

test.describe('reading support', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only');

  test('bionic reading, font, spacing, cream and the reading guide; saving words still works', async ({ page }) => {
    await loginStudent(page, STUDENT);
    await openText(page);
    await expect(page.locator('.text .bio')).toHaveCount(0);

    // open the 読みやすさ panel from the reader
    await page.getByRole('button', { name: '読みやすさ' }).click();
    const panel = page.locator('.support-pop');
    await expect(panel).toBeVisible();
    await panel.locator('input[name=bionic]').check();
    await panel.locator('input[name=wideSpacing]').check();
    await panel.locator('input[name=ruler]').check();
    await panel.locator('.seg-opt', { hasText: 'すっきり' }).click();
    await panel.locator('.seg-opt', { hasText: 'クリーム' }).click();
    await panel.getByRole('button', { name: /閉じる/ }).click();

    // bionic: the start of "library" is bold, the word itself is unchanged
    const library = word(page, 'library');
    await expect(library.locator('.bio')).toHaveText('lib');
    await expect(library).toHaveText('library');
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-theme', 'cream');
    await expect(root).toHaveAttribute('data-font', 'sans');
    await expect(root).toHaveClass(/wide-spacing/);
    expect(await page.locator('.text').evaluate((el) => getComputedStyle(el).letterSpacing)).not.toBe('normal');

    // the reading guide follows the pointer
    await word(page, 'quiet').hover();
    await expect(page.locator('.ruler')).toBeVisible();

    // hovering and saving a bolded word still finds the right word
    await word(page, 'whales').hover();
    await expect(page.locator('.popup')).toContainText('whale');
    await expect(page.locator('.popup .popup-sentence')).toBeVisible();
    await word(page, 'whales').dblclick();
    await expect(page.locator('.pin-card', { hasText: 'whale' })).toBeVisible();

    // the choices are saved for the student
    await page.reload();
    await page.waitForSelector('.text .w');
    await expect(word(page, 'library').locator('.bio')).toHaveText('lib');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'cream');

    // and can be switched back on the Settings page
    await page.goto('/settings');
    await page.locator('#reading-support input[name=bionic]').uncheck();
    await page.locator('#reading-support .seg-opt', { hasText: 'ライト' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});
