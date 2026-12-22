// @ts-check
// Admin page for held 2027 readings, on a phone: flagged words, editing, release, "Write again" with its price first.
import { test, expect } from '@playwright/test';

const TOKEN = process.env.ADMIN_TOKEN || 'gato-admin-2026';
const PAGE = `/admin/yearly/dashboard?token=${TOKEN}`;
const EVIL = '<img src=x onerror="window.hacked=1">';
const ORDER = '11111111-2222-4333-8444-555555555555';
const STATS = {
  launch: { ok: false, app_url: `https://v.test/${EVIL}`, from_email: 'a@v.test', checks: { 'APP_URL is the public https address': true, 'LEGAL_NAME is set (privacy page)': false, 'YEARLY_GENERATION is on': true } },
  your_address: '203.0.113.7', orders: { total: 9, groups: 7, from_invites: 3, own_repeat: 0, sent: 6, waiting: 1, held: 1, failed: 1 },
  loop: { reading_opens: 40, group_opens: 30, personal_opens: 10, signup_visits_from_invites: 12, orders_from_invites: 3, invited_share: 0.33, other_signup_visits: 5, other_orders: 6 },
  budget: { daily_usd: 50, left_usd: 41.2 },
  problems: [{ id: 'f1', status: 'failed', error: `Error: ${EVIL} ${'x'.repeat(200)}`, created_at: '2026-12-22T10:00:00Z', email: 'a@b.lt', group_kind: 'family', people: 4, max_usd: 3.44 }],
};
const base = { order_id: ORDER, lang: 'lt', attempts: 2, history: [], error: null, draft: null, created_at: '2026-12-22T10:00:00Z', email: `${EVIL.replaceAll(' ', '/')}@x.lt`,
  order_status: 'partly_held', group_kind: 'family', group_name: `Petraičiai ${EVIL}`, name: null, people: ['Rasa', 'Tomas'] };
const iso = { rule: 'iso_date', severity: 'error', match: '2027-03-05', detail: `ISO date ${EVIL}`, sentence: `Susitikite 2027-03-05 prie jūros ${EVIL}.` };
const march = () => ({ ...base, id: 'aaaaaaaa-0000-4000-8000-000000000001', job_key: `family_month:${ORDER}:3:lt`, kind: 'family_month', est_usd: 0.1,
  data: { text: `Kovas bus ramus. Susitikite 2027-03-05 prie jūros ${EVIL}.` }, violations: [iso, { rule: 'length', severity: 'warning', match: 'Tomas', detail: '60 words' }] });
const personal = () => ({ ...base, id: 'aaaaaaaa-0000-4000-8000-000000000002', job_key: 'personal:x:lt', kind: 'personal_page', name: 'Tomas', est_usd: 0.46,
  data: null, error: `AnthropicError: ${EVIL}`, violations: [] });

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

/** The API as a list of held readings; returns the POST requests it got. */
async function mockApi(page, rows) {
  const posts = [];
  await page.route('**/admin/yearly/stats?*', (r) => r.fulfill({ json: STATS }));
  await page.route('**/admin/yearly/held?*', (r) => r.fulfill({ json: rows }));
  await page.route('**/admin/yearly/**/{approve,retry}?*', (r) => {
    const { pathname } = new URL(r.request().url());
    posts.push({ path: pathname, body: r.request().postDataJSON() });
    if (pathname.endsWith('retry')) rows.length = 0; else rows.splice(rows.findIndex((x) => pathname.includes(x.id)), 1);
    return r.fulfill({ json: { ok: true, status: rows.length ? 'partly_held' : 'sent', held: rows.length, total: 17 } });
  });
  return posts;
}
const card = (page, row) => page.locator(`#r-${row.id}`);

test('fits a phone, marks the flagged words, and treats all text as text', async ({ page }) => {
  await mockApi(page, [march(), personal()]);
  await page.goto(PAGE);
  await expect(page.locator('#waiting')).toContainText('2 readings wait for you');
  await expect(page.locator('#stats')).toContainText('Not yet: LEGAL_NAME');
  await expect(page.locator('#stats')).toContainText('$41.20');
  await expect(card(page, march())).toContainText('Family month: March');
  await expect(card(page, march()).locator('.flag.error mark')).toHaveText('2027-03-05');
  await expect(card(page, march()).locator('.edit')).toHaveText(march().data.text);
  expect(await page.evaluate(() => [...CSS.highlights.get('flag-error')].map(String))).toEqual(['2027-03-05']);

  for (const d of await page.locator('summary').all()) if (await d.isVisible()) await d.evaluate((s) => { s.parentElement.open = true; });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => [window.hacked, document.querySelectorAll('.container img').length])).toEqual([undefined, 0]);
  // iOS zooms the page into fields with small text; buttons must be easy to hit
  for (const f of await page.locator('.edit').all()) expect(parseFloat(await f.evaluate((n) => getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);
  for (const b of await page.locator('.btn:visible').all()) expect((await b.boundingBox())?.height).toBeGreaterThanOrEqual(44);
});

test('edit and release: the finding closes, the whole reading is sent back, the next piece is named', async ({ page }) => {
  const april = { ...march(), id: 'aaaaaaaa-0000-4000-8000-000000000003', job_key: `family_month:${ORDER}:4:lt` };
  const posts = await mockApi(page, [march(), april]);
  await page.goto(PAGE);
  const c = card(page, march());
  await expect(c).toContainText('The group email waits for this and 1 other piece');
  await card(page, april).locator('.edit').fill('Balandžio tekstas.'); // an edit in another card survives the refresh
  await c.locator('.edit').fill('Kovas bus ramus. Susitikite kovo 5 d. prie jūros.');
  await expect(c.locator('.flag.error')).toContainText('no longer in the text');
  expect(await page.evaluate(() => CSS.highlights.get('flag-error').size)).toBe(0);
  await c.getByRole('button', { name: 'Release' }).click();
  await expect(c).toContainText('still waits for 1 more piece');
  expect(posts).toEqual([{ path: `/admin/yearly/${march().id}/approve`, body: { data: { text: 'Kovas bus ramus. Susitikite kovo 5 d. prie jūros.' } } }]);
  await expect(card(page, april).locator('.edit')).toHaveText('Balandžio tekstas.');
});

test('a long reading: only the flagged text is open, and the folded ones come back exactly as they were', async ({ page }) => {
  const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, fonas: `Fonas ${i + 1}.`, text: `Mėnuo  ${i + 1}.\nAntra eilutė.`, why: `Nes ${i + 1}.`, best_day: { date: `2027-${String(i + 1).padStart(2, '0')}-10`, text: 'Geras.' } }));
  months[4].text = 'Laukia happy savaitė.';
  const data = { headline: 'Tomai, metai', glance: { word: 'a', strongest: 'b', careful: 'c' }, overview: 'O.', areas: [{ key: 'love', text: 'L.' }], months, key_days: [{ group: 'work', date: '2027-01-05', text: 'K.' }], closing: 'C.', motto: 'M.' };
  const row = { ...personal(), data, error: null, violations: [
    { rule: 'english_in_lt', severity: 'error', match: 'happy', detail: 'English word', sentence: 'Laukia happy savaitė.' },
    { rule: 'best_day', severity: 'error', match: '2027-09-10', detail: 'month 9: 2027-09-10 ≠ computed 2027-09-24' }] };
  const posts = await mockApi(page, [row]);
  await page.goto(PAGE);
  const c = card(page, row);
  await expect(c.locator('.edit:visible')).toHaveCount(2);
  await c.locator('.edit[role=textbox]:visible').fill('Laukia smagi savaitė.');
  await c.locator('input[type=date]:visible').fill('2027-09-24');
  // open the rest, change a text and change it back, clear one that may be empty, fold again
  await c.locator('summary').click();
  const motto = c.getByRole('textbox', { name: 'Motto' });
  await motto.fill('X');
  await motto.fill('M.');
  await c.getByRole('textbox', { name: 'January – why' }).fill('');
  await c.locator('summary').click();
  await c.getByRole('button', { name: 'Release' }).click();
  await expect(c).toContainText('Released and emailed');
  const want = structuredClone(data);
  want.months[4].text = 'Laukia smagi savaitė.';
  want.months[8].best_day.date = '2027-09-24';
  want.months[0].why = '';
  expect(posts[0].body).toEqual({ data: want });
});

test('an unfixed text needs a second tap; an emptied one is not released', async ({ page }) => {
  const posts = await mockApi(page, [march()]);
  await page.goto(PAGE);
  const c = card(page, march());
  await c.getByRole('button', { name: 'Release' }).click();
  await expect(c.locator('.confirm')).toContainText('Not fixed yet: “2027-03-05”');
  await c.getByRole('button', { name: 'Cancel' }).click();
  await c.locator('.edit').fill('');
  await c.getByRole('button', { name: 'Release' }).click();
  await expect(c.locator('.message')).toContainText('is empty');
  expect(posts).toEqual([]);
  await c.locator('.edit').fill(march().data.text);
  await c.getByRole('button', { name: 'Release' }).click();
  await c.getByRole('button', { name: 'Release anyway' }).click();
  await expect(c).toContainText('The group email is sent');
  expect(posts[0].body).toEqual({}); // nothing changed, so the stored text is kept as it is
});

test('"Write again" shows the price first; without a text it is the only button', async ({ page }) => {
  const posts = await mockApi(page, [march(), personal()]);
  await page.goto(PAGE);
  const c = card(page, personal());
  await expect(c.getByRole('button')).toHaveText(['Write again (2)']);
  await c.getByRole('button', { name: 'Write again' }).click();
  await expect(c.locator('.confirm')).toContainText('all 2 held pieces of this order');
  await expect(c.locator('.confirm')).toContainText('$0.56');
  await c.getByRole('button', { name: 'Cancel' }).click();
  expect(posts).toEqual([]);
  await c.getByRole('button', { name: 'Write again' }).click();
  await c.getByRole('button', { name: 'Yes, write again' }).click();
  await expect(c).toContainText('Queued to be written again');
  expect(posts.map((p) => p.path)).toEqual([`/admin/yearly/orders/${ORDER}/retry`]);
  await expect(card(page, march())).toHaveCount(0); // the server rewrites it too
});

test('nothing can be released while the rest of the order is still being written', async ({ page }) => {
  await mockApi(page, [{ ...march(), order_status: 'generating' }]);
  await page.goto(PAGE);
  const c = card(page, march());
  await expect(c).toContainText('still being written');
  await expect(c.getByRole('button', { name: 'Release' })).toBeDisabled();
  await expect(c.getByRole('button', { name: 'Write again' })).toBeDisabled();
});

test('a server error is shown and the edit stays', async ({ page }) => {
  await mockApi(page, [march()]);
  await page.route('**/approve?*', (r) => r.fulfill({ status: 400, json: { error: 'reading is sent' } }));
  await page.goto(PAGE);
  const c = card(page, march());
  await c.locator('.edit').fill('Pataisyta.');
  await c.getByRole('button', { name: 'Release' }).click();
  await expect(c.locator('.message')).toHaveText('reading is sent');
  await expect(c.locator('.edit')).toHaveText('Pataisyta.');
  await expect(c.getByRole('button', { name: 'Release' })).toBeEnabled();
});
