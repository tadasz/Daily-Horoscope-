// Who gets Premium: only a webhook signed by Creem turns it on. Also the upgrade link in the email.
// No network, no Postgres, no Creem key: the database and the email service are test doubles.
import { test, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import config from '../src/config.js';
import pool from '../src/db.js';
import { creemWebhook, validSignature } from '../src/routes/creem-webhook.js';
import checkoutRouter from '../src/routes/checkout.js';
import { sendPaywallReply } from '../src/services/email.js';

// Emoji in log lines can break the test runner's own stdout protocol
for (const m of ['log', 'warn', 'error']) mock.method(console, m, () => {});

const SECRET = 'test-webhook-secret';
const TOKEN = '11111111-1111-4111-8111-111111111111';
const realFetch = globalThis.fetch;
const servers = [];
after(() => servers.forEach((s) => s.close()));

/** In-memory `users` that understands the four statements the webhook sends. */
function fakeDb(users) {
  const q = async (sql, p) => {
    const rows = (f) => ({ rows: users.filter(f) });
    if (/^SELECT id FROM users WHERE unsub_token/.test(sql)) return rows((u) => u.unsub_token === p[0]);
    if (/^SELECT id FROM users WHERE creem_subscription_id/.test(sql)) return rows((u) => u.creem_subscription_id === p[0]);
    if (/^SELECT id FROM users WHERE LOWER\(email\)/.test(sql)) return rows((u) => u.email.toLowerCase() === p[0].toLowerCase());
    if (/SET premium = TRUE/.test(sql)) {
      const hit = users.filter((u) => u.id === p[0]);
      hit.forEach((u) => Object.assign(u, { premium: true, creem_customer_id: p[1] ?? u.creem_customer_id, creem_subscription_id: p[2] ?? u.creem_subscription_id }));
      return { rows: hit };
    }
    if (/SET premium = FALSE/.test(sql)) {
      const hit = users.filter((u) => u.creem_subscription_id === p[0]
        || (u.creem_subscription_id === null && ((p[1] && u.unsub_token === p[1]) || (p[2] && u.creem_customer_id === p[2]))));
      hit.forEach((u) => { u.premium = false; });
      return { rows: hit };
    }
    throw new Error(`Unexpected SQL: ${sql}`);
  };
  return q;
}
const person = (o = {}) => ({ id: 'u1', email: 'rasa@example.com', unsub_token: TOKEN, premium: false, creem_customer_id: null, creem_subscription_id: null, ...o });

async function serve(mount) {
  const app = express();
  mount(app);
  const server = app.listen(0);
  servers.push(server);
  await new Promise((r) => server.once('listening', r));
  return `http://localhost:${server.address().port}`;
}

const sign = (body, secret = SECRET) => crypto.createHmac('sha256', secret).update(body).digest('hex');
/** Same order as index.js: the webhook first, then express.json(). */
async function webhook(users, { secret = SECRET, q = fakeDb(users) } = {}) {
  const url = await serve((app) => { app.use('/webhook/creem', creemWebhook({ secret, q, productId: 'prod_1' })); app.use(express.json()); });
  return async (event, signature = sign(JSON.stringify(event, null, 1))) => {
    const headers = { 'Content-Type': 'application/json', ...(signature === null ? {} : { 'creem-signature': signature }) };
    return (await realFetch(`${url}/webhook/creem`, { method: 'POST', headers, body: JSON.stringify(event, null, 1) })).status;
  };
}

// Shapes from https://docs.creem.io/code/webhooks
const CUSTOMER = { id: 'cust_1', object: 'customer', email: 'payer@example.com' };
const PRODUCT = { id: 'prod_1', object: 'product' };
const event = (eventType, object) => ({ id: 'evt_1', eventType, created_at: 1728734325927, object });
const completed = (o = {}) => event('checkout.completed', {
  id: 'ch_1', object: 'checkout', status: 'completed', order: { id: 'ord_1', status: 'paid', type: 'recurring' }, product: PRODUCT, customer: CUSTOMER,
  subscription: { id: 'sub_1', object: 'subscription', status: 'active' }, metadata: { user_id: 'u1', unsub_token: TOKEN }, ...o,
});
const subscription = (type, o = {}) => event(`subscription.${type}`, { id: 'sub_1', object: 'subscription', product: PRODUCT, customer: CUSTOMER, status: 'active', ...o });

// ---------------------------------------------------------------- signature
test('webhook: a signed payment turns Premium on and stores the subscription', async () => {
  const u = person();
  const post = await webhook([u]);
  assert.equal(await post(completed()), 200);
  assert.deepEqual([u.premium, u.creem_customer_id, u.creem_subscription_id], [true, 'cust_1', 'sub_1']);
});

test('webhook: missing, forged and malformed signatures change nothing', async () => {
  const u = person();
  const post = await webhook([u]);
  const body = JSON.stringify(completed(), null, 1);
  for (const bad of [null, '', 'x', 'é'.repeat(64), '0'.repeat(64), sign(body, 'other secret'), sign(`${body} `), sign(body).slice(0, 63)]) {
    if (bad?.startsWith('é')) assert.equal(validSignature(Buffer.from(body), bad, SECRET), false); // not sendable as a header
    else assert.equal(await post(completed(), bad), 401, String(bad));
  }
  assert.equal(u.premium, false);
});

test('webhook: without a configured secret everything is refused, even a body signed with an empty key', async () => {
  const u = person();
  const post = await webhook([u], { secret: '' });
  assert.equal(await post(completed(), sign(JSON.stringify(completed(), null, 1), '')), 503);
  assert.equal(await post(completed(), null), 503);
  assert.equal(u.premium, false);
});

test('webhook: a body that was already parsed is refused, not trusted', async () => {
  const u = person();
  const url = await serve((app) => { app.use(express.json()); app.use('/webhook/creem', creemWebhook({ secret: SECRET, q: fakeDb([u]) })); });
  const body = JSON.stringify(completed());
  const res = await realFetch(`${url}/webhook/creem`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'creem-signature': sign(body) }, body });
  assert.equal(res.status, 401);
  assert.equal(u.premium, false);
});

test('webhook: a database failure is not a 2xx, so Creem sends the event again', async () => {
  const post = await webhook([], { q: async () => { throw new Error('db down'); } });
  assert.equal(await post(completed()), 500);
});

// ---------------------------------------------------------------- events
test('events: subscription.paid is enough on its own; unpaid and "active" are not', async () => {
  const u = person();
  const post = await webhook([u]);
  await post(completed({ order: { id: 'ord_1', status: 'pending' } }));
  await post(subscription('active', { metadata: { unsub_token: TOKEN } }));
  assert.equal(u.premium, false);
  await post(subscription('paid', { metadata: { unsub_token: TOKEN } }));
  assert.deepEqual([u.premium, u.creem_subscription_id], [true, 'sub_1']);
});

test('events: without our metadata the email counts, but only for the Premium product', async () => {
  const u = person({ email: 'Payer@example.com' });
  const post = await webhook([u]);
  await post(completed({ metadata: undefined, product: { id: 'prod_other' } }));
  assert.equal(u.premium, false);
  await post(completed({ metadata: undefined }));
  assert.equal(u.premium, true);
});

test('events: Premium ends when the subscription is canceled, not while it is scheduled or being retried', async () => {
  const u = person();
  const post = await webhook([u]);
  await post(completed());
  for (const e of [subscription('scheduled_cancel', { status: 'scheduled_cancel' }), subscription('past_due', { status: 'past_due' }), subscription('expired')]) {
    await post(e);
    assert.equal(u.premium, true, e.eventType);
  }
  await post(subscription('canceled', { status: 'canceled' }));
  assert.equal(u.premium, false);
});

test('events: cancelling finds people whose subscription id was never stored, and nobody else', async () => {
  const old = person({ premium: true, creem_customer_id: 'cust_1' });
  const renewed = person({ id: 'u2', unsub_token: 't2', premium: true, creem_customer_id: 'cust_1', creem_subscription_id: 'sub_2' });
  const gifted = person({ id: 'u3', unsub_token: 't3', premium: true });
  const post = await webhook([old, renewed, gifted]);
  await post(subscription('canceled', { status: 'canceled' }));
  assert.deepEqual([old.premium, renewed.premium, gifted.premium], [false, true, true]);
});

// ---------------------------------------------------------------- redirect, checkout, email
test('redirect after payment: sends people to the waiting page and never touches the database', async (t) => {
  const db = t.mock.method(pool, 'query', async () => ({ rows: [], rowCount: 0 }));
  const url = await serve((app) => app.use('/checkout', checkoutRouter));
  const get = async (qs) => (await realFetch(`${url}/checkout/success?${qs}`, { redirect: 'manual' })).headers.get('location');
  assert.equal(await get(`token=${TOKEN}&checkout_id=ch_1&subscription_id=sub_1&customer_id=cust_1`), `/premium/welcome?token=${TOKEN}`);
  assert.equal(await get('token=a%26lang%3Dlt'), '/premium/welcome?token=a%26lang%3Dlt');
  assert.equal(await get('token=a&token=b'), '/premium/welcome?token=');
  assert.equal(db.mock.callCount(), 0);
});

test('checkout: does not take money while payments could not be confirmed', async (t) => {
  t.mock.method(pool, 'query', async () => ({ rows: [person()] }));
  const creem = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'ch_1', checkout_url: 'https://creem.example/ch_1' }));
  const url = await serve((app) => { app.use(express.json()); app.use('/checkout', checkoutRouter); });
  const buy = () => realFetch(`${url}/checkout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: TOKEN }) });
  const before = config.creem.webhookSecret;
  t.after(() => { config.creem.webhookSecret = before; });

  config.creem.webhookSecret = '';
  assert.equal((await buy()).status, 500);
  assert.equal(creem.mock.callCount(), 0);

  config.creem.webhookSecret = SECRET;
  assert.equal((await (await buy()).json()).checkout_url, 'https://creem.example/ch_1');
  assert.equal(JSON.parse(creem.mock.calls[0].arguments[1].body).metadata.unsub_token, TOKEN);
});

test('email: the upgrade link opens the chat page of that person', async (t) => {
  const before = config.sweego.apiKey;
  t.after(() => { config.sweego.apiKey = before; });
  config.sweego.apiKey = 'test';
  const send = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  await sendPaywallReply(person({ name: 'Rasa' }));
  const mail = JSON.parse(send.mock.calls[0].arguments[1].body);
  const link = `${config.appUrl}/chat/${TOKEN}`;
  assert.ok(mail['message-html'].includes(`href="${link}"`));
  assert.ok(mail['message-txt'].includes(link));
  assert.ok(!mail['message-html'].includes('/premium"'));
});
