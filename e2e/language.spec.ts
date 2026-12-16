import { expect, test, type Page } from '@playwright/test';
import { SHARED, openText, state } from './helpers';

const STUDENT = state.students[7];
const JAPANESE = /[぀-ヿ一-鿿]/;

const loginForm = async (page: Page) => {
  await page.fill('input[name=username]', STUDENT);
  await page.fill('input[name=password]', SHARED);
  await page.locator('button[type=submit]').click();
  await page.waitForURL('/');
};

/** Switch with the link in the top bar and wait until the account has it. */
const switchTo = async (page: Page, name: 'English' | '日本語') => {
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/me/settings') && r.request().method() === 'PUT');
  await page.locator('.lang-link', { hasText: name }).click();
  await saved;
};

test('English can be switched on at the login page and stays on everywhere, also after logging in again', async ({ page, browser }) => {
  await page.goto('/login');
  const submit = page.locator('button[type=submit]');
  await expect(submit).toHaveText('ログイン');
  await page.locator('.lang-switch button', { hasText: 'English' }).click();
  await expect(submit).toHaveText('Log in');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  const saved = page.waitForResponse((r) => r.url().endsWith('/api/me/settings') && r.request().method() === 'PUT');
  await loginForm(page);
  await saved;

  // every page of the site has an English title and English buttons
  for (const [url, title] of [
    ['/words', 'Words'],
    ['/comments', 'Comments'],
    ['/settings', 'Settings'],
    ['/help', 'Help'],
  ] as const) {
    await page.goto(url);
    await expect(page.locator('h1')).toHaveText(title);
    const buttons = await page.locator('main button:visible, main label:visible').allInnerTexts();
    expect(buttons.filter((t) => JAPANESE.test(t) && t.trim() !== '日本語')).toEqual([]);
  }

  // the reader too, while the word meanings stay Japanese
  await openText(page);
  await expect(page.locator('.support-btn')).toHaveText('Reading support');

  // the account remembers it: another browser that has never seen the switch
  const other = await browser.newContext({ baseURL: 'http://localhost:8799' });
  const second = await other.newPage();
  await second.goto('/login');
  await expect(second.locator('button[type=submit]')).toHaveText('ログイン');
  await loginForm(second);
  await expect(second.locator('html')).toHaveAttribute('lang', 'en');

  // and back to Japanese from the top bar, without a reload
  await switchTo(second, '日本語');
  await second.goto('/words');
  await expect(second.locator('h1')).toContainText('単語帳');
  await other.close();
});

test('logging out brings the login page back in Japanese for the next student', async ({ page, isMobile }) => {
  await page.goto('/login');
  await page.locator('.lang-switch button', { hasText: 'English' }).click();
  await loginForm(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  if (isMobile) await page.goto('/settings');
  await page.locator('button:visible', { hasText: 'Log out' }).first().click();
  await page.waitForURL(/\/login/);
  await expect(page.locator('button[type=submit]')).toHaveText('ログイン');
  await loginForm(page);
  await switchTo(page, '日本語');
});
