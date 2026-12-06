import { expect, test } from '@playwright/test';
import { loginStudent, loginTeacher, openText, state, word } from './helpers';

const STUDENT = state.students[5];

test.describe('review (復習)', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only (the phone layout is covered by the card buttons being full width)');

  test('saved words become cards; a student reviews them with the four Anki buttons', async ({ page, browser }) => {
    await loginStudent(page, STUDENT);

    // nothing saved yet: Home explains how review works
    await expect(page.locator('.review-panel-empty')).toContainText('保存すると');

    // save two words
    await openText(page);
    await word(page, 'whales').dblclick();
    await word(page, 'carriage').dblclick();
    await page.waitForTimeout(600);

    // Home: two new words waiting
    await page.goto('/');
    const panel = page.locator('.review-panel');
    await expect(panel).toContainText('今日の復習');
    await expect(panel.locator('.review-panel-counts')).toContainText('2');
    await panel.getByRole('link', { name: /復習する/ }).click();
    await page.waitForURL('/review');

    // first card: the word and the sentence it was saved from
    const card = page.locator('.review-card');
    await expect(card.locator('.review-word')).toHaveText('whale');
    await expect(card.locator('.review-sentence b')).toHaveText('whales');
    await expect(page.locator('.review-count')).toContainText('2');

    // show the answer: meaning and four buttons with when the card comes back
    await card.getByRole('button', { name: /答えを見る/ }).click();
    await expect(card.locator('.review-meaning')).not.toBeEmpty();
    const grades = card.locator('.grade');
    await expect(grades).toHaveCount(4);
    await expect(grades.nth(0)).toContainText('もう一度');
    await expect(grades.nth(0)).toContainText('1分');
    await expect(grades.nth(2)).toContainText('10分');

    // 簡単 (Easy): the card leaves today's session
    await grades.nth(3).click();
    await expect(card.locator('.review-word')).toHaveText('carriage');

    // keyboard: Space shows the answer, 4 = 簡単
    await page.keyboard.press('Space');
    await expect(card.locator('.grade')).toHaveCount(4);
    await page.keyboard.press('4');

    await expect(page.locator('.review-done')).toContainText('今日の復習は終わりました');
    await expect(page.locator('.review-done-stats')).toContainText('2');

    // the teacher sees the review in lesson prep
    const t = await browser.newContext();
    const teacher = await t.newPage();
    await loginTeacher(teacher);
    await teacher.goto(`/admin/classes/${state.classId}`);
    await teacher.getByRole('link', { name: 'Review student' }).click();
    await expect(teacher.locator('.prep-review')).toContainText('2 answers on 1 day');
    await t.close();
  });

  test('もう一度 keeps a card in today’s session; 覚えた removes it with undo', async ({ page }) => {
    await loginStudent(page, STUDENT);
    await openText(page);
    await word(page, 'mice').dblclick();
    await page.waitForTimeout(600);
    await page.goto('/review');
    const card = page.locator('.review-card');
    await expect(card.locator('.review-word')).toHaveText('mouse');
    await card.getByRole('button', { name: /答えを見る/ }).click();
    await card.locator('.grade').nth(0).click(); // もう一度: back in 1 minute, shown again now (nothing else left)
    await expect(card.locator('.review-word')).toHaveText('mouse');
    await card.getByRole('button', { name: /答えを見る/ }).click();
    await card.getByRole('button', { name: /もう覚えた/ }).click();
    await expect(page.locator('.review-undo')).toContainText('mouse');
    await expect(page.locator('.review-done')).toBeVisible();
    await page.locator('.review-undo').getByRole('button', { name: /元に戻す/ }).click();
    await expect(card.locator('.review-word')).toHaveText('mouse');
  });
});
