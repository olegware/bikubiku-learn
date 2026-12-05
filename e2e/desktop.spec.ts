import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { dragSelect, loginStudent, openText, state, word } from './helpers';

test.describe('reader on desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only');

  test.beforeEach(async ({ page }) => {
    await loginStudent(page, state.students[0]);
    await openText(page);
  });

  test('hovering "went" shows go, 「go の過去形」 and Japanese meanings fast once cached', async ({ page }) => {
    await word(page, 'went').hover();
    const popup = page.locator('.popup');
    await expect(popup.locator('.hw').first()).toHaveText('go');
    await expect(popup.locator('.form-note').first()).toHaveText('went → go の過去形');
    await expect(popup.locator('.senses').first()).toContainText('行く');
    // move away, then hover again: the shard is cached now
    await page.mouse.move(2, 400);
    await expect(popup).toHaveCount(0, { timeout: 2000 });
    await page.evaluate(() => performance.clearMeasures('eigo-lookup'));
    await word(page, 'went').hover();
    await expect(popup.locator('.hw').first()).toHaveText('go');
    await page.waitForTimeout(100);
    const ms = await page.evaluate(() => performance.getEntriesByName('eigo-lookup').at(-1)?.duration ?? -1);
    console.log(`lookup + render after the 120 ms hover delay: ${ms.toFixed(1)} ms`);
    expect(ms).toBeGreaterThanOrEqual(0);
    expect(ms).toBeLessThan(100);
  });

  test('hovering "look" in "look up the word" shows the phrase "look up"', async ({ page }) => {
    await word(page, 'look').hover();
    await expect(page.locator('.popup .hw').first()).toHaveText('look up');
    // the whole phrase is underlined while the popup is open
    await expect(page.locator('.text .hv')).toHaveCount(3); // "look", " ", "up"
  });

  test('popup closes on Esc and has dictionary links', async ({ page }) => {
    await word(page, 'library').hover();
    const popup = page.locator('.popup');
    await expect(popup.getByRole('link', { name: 'Weblio' })).toHaveAttribute('href', /weblio\.jp\/content\/library/);
    await expect(popup.getByRole('link', { name: '英辞郎 on the WEB' })).toHaveAttribute('target', '_blank');
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0);
  });

  test('proper nouns and numbers', async ({ page }) => {
    await word(page, 'Kenta').hover();
    await expect(page.locator('.popup .popup-hint')).toHaveText('固有名詞（人名・地名など）かもしれません');
  });

  test('double-click pins and highlights without the comment box; both survive reload', async ({ page }) => {
    await word(page, 'whales').dblclick();
    await expect(page.locator('.pin-card', { hasText: 'whale' })).toHaveCount(1);
    await expect(page.locator('.text .pin', { hasText: 'whales' })).toHaveCount(1);
    await expect(page.locator('.comment-btn')).toHaveCount(0);
    await expect(page.locator('.comment-draft')).toHaveCount(0);
    await page.waitForTimeout(500); // let the save finish
    await page.reload();
    await page.waitForSelector('.text .w');
    await expect(page.locator('.text .pin', { hasText: 'whales' })).toHaveCount(1);
    await expect(page.locator('.pin-card', { hasText: 'whale' })).toHaveCount(1);
    // double-clicking a pinned word does not unpin it
    await word(page, 'whales').dblclick();
    await expect(page.locator('.pin-card.active', { hasText: 'whale' })).toHaveCount(1);
  });

  test('selecting a sentence offers コメント; the saved comment is underlined and opens on click', async ({ page }) => {
    const para = page.locator('.blk-p', { hasText: 'At noon' });
    await dragSelect(page, para.locator('.w').first(), para.locator('.w').filter({ hasText: /^hungry$/ }));
    const btn = page.locator('.comment-btn');
    await expect(btn).toContainText('コメント');
    await btn.click();
    await page.fill('.comment-draft textarea', 'お昼の場面');
    await page.locator('.comment-draft .tag-choice.tag-memo').click();
    await expect(page.locator('.comment-draft')).toContainText('コメントは先生も読めます。');
    await page.keyboard.press('Control+Enter');
    await expect(page.locator('.text .c-memo').first()).toBeVisible();
    await page.waitForTimeout(500);
    await page.reload();
    await page.waitForSelector('.text .w');
    await page.mouse.move(2, 400);
    await page.locator('.text .c-memo').first().click();
    await expect(page.locator('.comment-card.active .comment-body')).toHaveText('お昼の場面');
  });

  test('hover toggle and shortcut', async ({ page }) => {
    await page.keyboard.press('h');
    await expect(page.locator('.toggle')).toHaveAttribute('aria-pressed', 'false');
    await word(page, 'library').hover();
    await page.waitForTimeout(400);
    await expect(page.locator('.popup')).toHaveCount(0);
    await page.locator('.toggle').click();
    await expect(page.locator('.toggle')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('pages', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only');

  test('credits page lists every dictionary source', async ({ page }) => {
    await page.goto('/credits');
    const names = page.locator('.credit h2');
    for (const n of ['EJDict-hand', 'JMdict', 'CMU Pronouncing Dictionary', 'CEFR-J Wordlist Version 1.5', 'Octanove', 'WordNet 3.0']) {
      await expect(names.filter({ hasText: n })).toHaveCount(1);
    }
    await expect(page.locator('.credits')).toContainText('Compiled by Yukio Tono, Tokyo University of Foreign Studies');
    await expect(page.locator('.credits')).toContainText('CC BY-SA 4.0');
  });

  test('My words exports CSV (English, Japanese, sentence)', async ({ page }) => {
    await loginStudent(page, state.students[0]);
    await page.goto('/words');
    await expect(page.locator('.word-row').first()).toBeVisible();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /CSVで書き出す/ }).click()]);
    const csv = readFileSync((await dl.path())!, 'utf8');
    expect(csv).toContain('whale');
  });
});
