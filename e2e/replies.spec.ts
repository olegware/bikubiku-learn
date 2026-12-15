import { expect, test } from '@playwright/test';
import { dragSelect, loginStudent, loginTeacher, openText, state, word } from './helpers';

const STUDENT = state.students[4];
const QUESTION = 'tiny mice の意味は？';

test.describe('replies and lesson prep', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only');

  test('a student asks, the teacher replies, the student sees the reply; lesson prep shows it all', async ({ page, browser }) => {
    // the student asks a question about a sentence
    await loginStudent(page, STUDENT);
    await openText(page);
    await dragSelect(page, word(page, 'wolves'), word(page, 'mice'));
    await page.locator('.comment-btn').click();
    await page.fill('.comment-draft textarea', QUESTION);
    await page.locator('.comment-draft .tag-choice.tag-question').click();
    await page.locator('.comment-draft .btn-primary').click();
    await page.waitForTimeout(500);

    // the teacher answers from the questions inbox
    const teacherContext = await browser.newContext();
    const teacher = await teacherContext.newPage();
    await loginTeacher(teacher);
    await expect(teacher.locator('.stat-alert')).toContainText('waiting for a reply');
    await teacher.goto('/admin/reports#questions');
    const q = teacher.locator('.question', { hasText: QUESTION });
    await q.getByRole('button', { name: 'Reply' }).click();
    await q.locator('textarea').fill('mice は mouse（ねずみ）の複数形です。');
    await q.getByRole('button', { name: 'Send reply' }).click();
    await expect(q.locator('.reply')).toContainText('ねずみ');
    await expect(q).toContainText('not seen yet');

    // the student sees a badge, then the reply next to their comment
    await page.goto('/');
    await expect(page.locator('.topnav .nav-badge')).toHaveText('1');
    await openText(page);
    const card = page.locator('.comment-card', { hasText: QUESTION });
    await expect(card.locator('.reply')).toContainText('ねずみ');
    await expect(card.locator('.reply-new-tag')).toBeVisible();
    await page.goto('/comments');
    await expect(page.locator('.comment-row', { hasText: QUESTION }).locator('.reply')).toContainText('ねずみ');
    await expect(page.locator('.topnav .nav-badge')).toHaveCount(0);

    // before the next lesson: the student page shows the question with the reply
    await teacher.goto('/admin');
    await teacher.goto(`/admin/classes/${state.classId}`);
    await teacher.getByRole('link', { name: 'Reading student' }).click();
    const prep = teacher.locator('.prep');
    await expect(prep.getByRole('heading', { name: 'Before the lesson' })).toBeVisible();
    await expect(prep.locator('.prep-comment', { hasText: QUESTION })).toContainText('ねずみ');
    await expect(prep.locator('.prep-summary')).toContainText('opened');

    // lesson done: a new, empty period; undo brings it back
    await prep.getByRole('button', { name: /Lesson done/ }).click();
    await expect(prep.locator('.notice')).toContainText('New period started');
    await expect(prep).toContainText('No comments in this period.');
    await prep.getByRole('button', { name: 'Undo' }).click();
    await expect(prep.locator('.prep-comment', { hasText: QUESTION })).toBeVisible();

    // private notes are saved
    await prep.locator('.prep-notes').fill('Plural nouns: mouse/mice, child/children.');
    await prep.getByRole('button', { name: 'Save notes' }).click();
    await expect(prep).toContainText('Saved');
    await teacher.reload();
    await expect(teacher.locator('.prep-notes')).toHaveValue('Plural nouns: mouse/mice, child/children.');
    await teacherContext.close();
  });
});
