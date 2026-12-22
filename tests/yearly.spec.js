// @ts-check
// The 2027 sharing loop in a real browser: shared reading → signup with the invite code → order page → share buttons.
import { test, expect } from '@playwright/test';

const ORDER = {
  id: '11111111-2222-4333-8444-555555555555', status: 'sent', group_kind: 'family', progress: { ready: 17, total: 17 },
  group: { url: '/2027/g/abc', text: 'Mūsų šeimos 2027-ieji' },
  people: [{ name: 'Rasa', url: '/2027/r/r1', text: 'Rasa, štai' }, { name: '<b>Tomas</b>', url: null, text: 'Tomai, štai' }],
  invite: { url: '/2027?ref=abc1234567', text: 'Pabandyk' },
};

async function fill(row, name, gender, date) {
  await row.locator('[data-k="name"]').fill(name);
  await row.locator('[data-k="gender"]').selectOption(gender);
  await row.locator('[data-k="birth_date"]').fill(date);
}

test('home page opens the 2027 signup and keeps campaign tags', async ({ page }) => {
  await page.goto('/?utm_source=fb');
  await expect(page).toHaveURL(/\/2027\?utm_source=fb$/);
  await expect(page.locator('#yearly-form')).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^https?:\/\/.+\/og-2027\.png$/);
});

test('a shared reading leads to a family signup that carries the invite code', async ({ page }) => {
  let body;
  await page.route('**/api/yearly', (r) => { body = r.request().postDataJSON(); return r.fulfill({ status: 201, json: { id: ORDER.id, status: 'generating' } }); });
  await page.route(`**/api/yearly/${ORDER.id}`, (r) => r.fulfill({ json: { ...ORDER, status: 'in_progress', group: null, progress: { ready: 4, total: 17 } } }));
  await page.goto('/2027?ref=abc1234567&kind=family');
  await expect(page.locator('#invited')).toBeVisible();
  await expect(page.locator('.person')).toHaveCount(2);

  await page.locator('button[type="submit"]').click();
  await expect(page.locator('#errors')).toContainText('sutikimą');

  await fill(page.locator('.person').nth(0), 'Rasa', 'f', '12.03.1990');
  await fill(page.locator('.person').nth(1), 'Tomas', 'm', '02.01.1985');
  await page.fill('#email', 'rasa@example.test');
  await page.check('#consent');
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(new RegExp(`/2027/o/${ORDER.id}$`));
  expect(body.ref).toBe('abc1234567');
  expect(body.group_kind).toBe('family');
  expect(body.people.map((p) => p.birth_date)).toEqual(['1990-03-12', '1985-01-02']);
  await expect(page.locator('#count')).toContainText('4 iš 17');
  await expect(page.locator('#invite')).toBeVisible();
});

test('order page: share buttons copy the right link; names are not treated as markup', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.route('**/api/yearly/*', (r) => r.fulfill({ json: ORDER }));
  await page.goto(`/2027/o/${ORDER.id}`);
  await expect(page.locator('#title')).toContainText('paruošti');
  await page.locator('#group-share').click();
  await expect(page.locator('#group-share')).toHaveText('Nuoroda nukopijuota');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Mūsų šeimos 2027-ieji https?:\/\/.+\/2027\/g\/abc$/);
  await expect(page.locator('#group-share')).toHaveText('Siųsti šeimai', { timeout: 4000 });
  await expect(page.locator('#people .name').nth(1)).toHaveText('<b>Tomas</b>');
  await expect(page.locator('#people li').nth(1)).toContainText('dar rašome');
});

test('a wrong reading link explains itself and offers a new one', async ({ page }) => {
  const res = await page.goto('/2027/r/00000000-0000-4000-8000-000000000000');
  expect(res?.status()).toBe(404);
  await expect(page.locator('main a.btn')).toHaveAttribute('href', '/2027');
});

test('someone who leaves and comes back keeps the invite code and finds their order', async ({ page }) => {
  await page.route('**/api/yearly/*', (r) => r.fulfill({ json: ORDER }));
  await page.goto('/2027?ref=abc1234567&kind=family');
  await expect(page.locator('#my-order')).toBeHidden();
  await page.goto(`/2027/o/${ORDER.id}`);
  await expect(page.locator('#title')).toContainText('paruošti');

  let body;
  await page.route('**/api/yearly', (r) => { body = r.request().postDataJSON(); return r.fulfill({ status: 429, json: { error: 'limit', fields: ['limit'] } }); });
  await page.goto('/2027');
  await expect(page.locator('#my-order a')).toHaveAttribute('href', `/2027/o/${ORDER.id}`);
  await fill(page.locator('.person').first(), 'Rasa', 'f', '12.03.1990');
  await page.fill('#email', 'rasa@example.test');
  await page.locator('button[type="submit"]').click();
  await expect(page.locator('#errors')).toContainText('Pabandykite rytoj');
  expect(body.ref).toBe('abc1234567');
  await expect(page.locator('button[type="submit"]')).toBeEnabled();
});
