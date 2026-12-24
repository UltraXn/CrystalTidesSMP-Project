import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect } from './support/test';

/** The policy visitors get: nginx sends it, and the development server does not. */
const NGINX = readFileSync(new URL('../../../deploy/nginx/nginx.conf', import.meta.url), 'utf8');
const POLICY = /set \$csp_policy "([^"]+)"/.exec(NGINX)![1];

/** What a page of the site hears when Microsoft sends the player back with `query`. */
async function answerFor(page: Page, query: string) {
  const blocked: string[] = [];
  page.context().on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text());
  });
  await page.context().route(/\/ms-callback\.html/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: { ...response.headers(), 'content-security-policy': POLICY },
    });
  });
  await page.goto('/vote');

  const popup = page.waitForEvent('popup');
  const heard = page.evaluate(
    (search) =>
      new Promise((resolve) => {
        addEventListener('message', ({ origin, data }) => {
          if (origin !== location.origin) return;
          if (data?.type?.startsWith('MS_AUTH')) resolve({ origin, data });
        });
        window.open(`/ms-callback.html?${search}`, 'MicrosoftLoginPopup', 'width=520,height=650');
      }),
    query,
  );
  const closed = (await popup).waitForEvent('close');
  return { heard: await heard, closed, blocked };
}

test.describe('The page Microsoft sends players back to', () => {
  test('hands the code over and closes, under the policy of production', async ({
    page,
    baseURL,
  }) => {
    const { heard, closed, blocked } = await answerFor(page, 'code=M.C5_abc&state=ours');

    expect(heard).toEqual({
      origin: new URL(baseURL!).origin,
      data: { type: 'MS_AUTH_CODE', code: 'M.C5_abc', error: null, state: 'ours' },
    });
    await closed;
    expect(blocked).toEqual([]);
  });

  test('says when the player refuses', async ({ page }) => {
    const { heard } = await answerFor(
      page,
      'error=access_denied&error_description=The+user+denied+access&state=ours',
    );

    expect(heard).toMatchObject({
      data: { type: 'MS_AUTH_ERROR', code: null, error: 'The user denied access', state: 'ours' },
    });
  });
});
