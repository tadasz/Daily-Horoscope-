// @ts-check
// The page after payment: honest while Creem's confirmation is on its way. The API is mocked.
import { test, expect } from '@playwright/test';

const PAGE = '/premium/welcome?token=11111111-1111-4111-8111-111111111111';

test('waits, says so honestly after two minutes, then switches on by itself', async ({ page }) => {
  let premium = false;
  await page.clock.install();
  await page.route('**/api/settings/**', (r) => r.fulfill({ json: { language: 'en', premium } }));
  await page.goto(PAGE);
  await expect(page.locator('#subtitle')).toHaveText('We are waiting for the payment confirmation.');
  await expect(page.locator('#chat-link')).toBeHidden();
  await expect(async () => {
    await page.clock.runFor(3000);
    await expect(page.locator('#confirm-text')).toContainText('please do not pay again', { timeout: 50 });
  }).toPass({ intervals: [20] });
  premium = true;
  await page.clock.runFor(60000);
  await expect(page.locator('#subtitle')).toHaveText('Premium is active.');
  await expect(page.locator('#chat-link')).toHaveAttribute('href', /^\/chat\/11111111/);
});

test('speaks the person\'s language; an unknown token never claims Premium', async ({ page }) => {
  await page.route('**/api/settings/**', (r) => r.fulfill({ json: { language: 'lt', premium: true } }));
  await page.goto(PAGE);
  await expect(page.locator('#subtitle')).toHaveText('Premium aktyvuotas.');
  await expect(page.locator('#invite-title')).toContainText('Padovanok draugui');
  await page.unroute('**/api/settings/**');
  await page.route('**/api/settings/**', (r) => r.fulfill({ status: 404, json: { error: 'User not found' } }));
  await page.goto(PAGE);
  await expect(page.locator('#title')).toHaveText('Thank you!');
  await expect(page.locator('body')).not.toContainText('Premium is active');
});
