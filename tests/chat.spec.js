// @ts-check
// Decision chat page: asking, the "why" line, errors, Premium offer. The API is mocked, so no AI is called.
import { test, expect } from '@playwright/test';

const PAGE = '/chat/11111111-1111-4111-8111-111111111111';
const EVIL = '<img src=x onerror="window.hacked=1">';
const YES = { lean: 'yes', headline: 'Taip, prašyk antradienį', answer: `Antradienį kalbėtis lengviau. ${EVIL}`, why: [{ label: 'Mėnulis Mergelės ženkle', when: 'antradienis, gruodžio 29 d.' }] };
const me = (o = {}) => ({ name: 'Rasa', language: 'lt', premium: true, max_length: 500, left: 20, reading: { subject: 's', text: 'Namai šiandien svarbiau už planus.' }, turns: [], ...o });

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

/** `post` is the answer to a question: {json} or {status, json}. Returns the bodies sent. */
async function mockApi(page, get, post = { json: { reply: YES, left: 19 } }) {
  const sent = [];
  await page.route('**/api/chat/**', (r) => {
    const method = r.request().method();
    if (method === 'GET') return r.fulfill(get.status ? get : { json: get });
    if (method === 'DELETE') { sent.push('DELETE'); get.turns = []; return r.fulfill({ json: { status: 'ok' } }); }
    sent.push(r.request().postDataJSON());
    return r.fulfill(post);
  });
  return sent;
}

test('ask in Lithuanian: question, verdict, why; model text stays text', async ({ page }) => {
  const sent = await mockApi(page, me());
  await page.goto(PAGE);
  await expect(page.locator('html')).toHaveAttribute('lang', 'lt');
  await expect(page.locator('.reading')).toContainText('Namai šiandien svarbiau už planus.');
  await expect(page.locator('#log')).toContainText('Labas, Rasa! Dėl ko dvejoji?');
  await expect(page.locator('#send')).toBeDisabled();

  await page.locator('#q').fill('Ar prašyti algos?');
  await page.locator('#q').press('Enter');
  await expect(page.locator('.me')).toHaveText('Ar prašyti algos?');
  await expect(page.locator('.bot.yes .headline')).toContainText('Taip, prašyk antradienį');
  await expect(page.locator('.bot.yes .why')).toContainText('Mėnulis Mergelės ženkle · antradienis, gruodžio 29 d.');
  await expect(page.locator('#ideas')).toHaveCount(0);
  await expect(page.locator('#q')).toHaveValue('');
  expect(sent[0].message).toBe('Ar prašyti algos?');
  expect(sent[0].tz).toBeTruthy();
  expect(await page.evaluate(() => [window.hacked, document.querySelectorAll('#log img').length])).toEqual([undefined, 0]);
  // fits a phone; iOS does not zoom into the field; buttons are easy to hit
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(await page.locator('#q').evaluate((n) => parseFloat(getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);
  for (const b of await page.locator('button:visible').all()) expect((await b.boundingBox())?.height).toBeGreaterThanOrEqual(44);
});

test('a suggested question is asked with one tap', async ({ page }) => {
  const sent = await mockApi(page, me({ language: 'en' }), { json: { reply: { ...YES, headline: 'Wait', lean: 'wait' }, left: 19 } });
  await page.goto(PAGE);
  await page.locator('.idea').last().click();
  await expect(page.locator('.bot.wait .headline')).toContainText('Wait');
  expect(sent[0].message).toBe('Buy it now or wait?');
});

test('when the answer fails, the question goes back to the field', async ({ page }) => {
  await mockApi(page, me({ language: 'en' }), { status: 503, json: { error: 'unavailable' } });
  await page.goto(PAGE);
  await page.locator('#q').fill('Should I go?');
  await page.locator('#send').click();
  await expect(page.locator('#error')).toContainText('Please try again');
  await expect(page.locator('#q')).toHaveValue('Should I go?');
  await expect(page.locator('.me')).toHaveCount(0);
  await expect(page.locator('#send')).toBeEnabled();
});

test('without Premium: the offer opens the checkout, there is no question field', async ({ page }) => {
  await mockApi(page, me({ language: 'en', premium: false, left: 0 }));
  let body;
  await page.route('**/checkout', (r) => { body = r.request().postDataJSON(); return r.fulfill({ json: { checkout_url: '/health?paid' } }); });
  await page.goto(PAGE);
  await expect(page.locator('#paywall')).toContainText('part of Premium');
  await expect(page.locator('#form')).toBeHidden();
  await expect(page.locator('#ideas')).toHaveCount(0);
  await page.locator('#buy').click();
  await page.waitForURL('**/health?paid');
  expect(body.token).toBe(PAGE.split('/')[2]);
});

test('limits: a countdown near the end, then "come back tomorrow"', async ({ page }) => {
  await mockApi(page, me({ language: 'en', left: 1 }), { json: { reply: YES, left: 0 } });
  await page.goto(PAGE);
  await expect(page.locator('#note')).toContainText('1 question left today.');
  await page.locator('#q').fill('Last one?');
  await page.locator('#send').click();
  await expect(page.locator('#error')).toContainText('Come back tomorrow');
  await expect(page.locator('#form')).toBeHidden();
  await expect(page.locator('#paywall')).toBeHidden();
});

test('crisis answers carry a call button; clearing empties the chat', async ({ page }) => {
  const sent = await mockApi(page, me({ turns: [{ question: 'Blogai', reply: { lean: 'crisis', headline: '', answer: 'Paskambink 1809.', why: [] } }] }));
  page.on('dialog', (d) => d.accept());
  await page.goto(PAGE);
  await expect(page.locator('a.help')).toHaveAttribute('href', 'tel:1809');
  await page.locator('#clear').click();
  await expect(page.locator('.me')).toHaveCount(0);
  await expect(page.locator('#clear')).toBeHidden();
  expect(sent).toEqual(['DELETE']);
});

test('a dead link says where to find a working one', async ({ page }) => {
  await mockApi(page, { status: 404, json: { error: 'not_found' } });
  await page.goto(PAGE);
  await expect(page.locator('#status')).toContainText('latest horoscope email');
  await expect(page.locator('#dock')).toBeHidden();
});
