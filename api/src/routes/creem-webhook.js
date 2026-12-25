/**
 * POST /webhook/creem – the only place that turns Premium on or off.
 * Creem signs the raw body: header `creem-signature` = hex HMAC-SHA256 with the webhook secret. Any answer other than
 * 2xx makes Creem retry (after 30 s, 5 min, 30 min, 6 h), and the same event can arrive twice.
 * Payload: {id, eventType, created_at, object}. https://docs.creem.io/code/webhooks
 */
import crypto from 'node:crypto';
import express, { Router } from 'express';
import config from '../config.js';
import { query } from '../db.js';

/** `rawBody` must be the bytes as they arrived; parsed and re-serialized JSON does not match the signature. */
export function validSignature(rawBody, signature, secret) {
  if (!secret || !Buffer.isBuffer(rawBody) || typeof signature !== 'string') return false;
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(rawBody).digest('hex'));
  const given = Buffer.from(signature);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

/** Creem sends related objects either whole or as an id. */
const idOf = (x) => (typeof x === 'string' ? x : x?.id) || null;

async function grant(q, { token, subscriptionId, customer, product }, productId) {
  let user;
  if (token) [user] = (await q('SELECT id FROM users WHERE unsub_token = $1', [token])).rows;
  if (!user && subscriptionId) [user] = (await q('SELECT id FROM users WHERE creem_subscription_id = $1', [subscriptionId])).rows;
  // Bought through a plain Creem link, without our metadata: the email decides, but only for the Premium product
  if (!user && customer?.email && productId && idOf(product) === productId) {
    [user] = (await q('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [customer.email])).rows;
  }
  if (!user) return console.warn(`⚠️ Creem payment without a matching user (subscription ${subscriptionId})`);
  await q(
    `UPDATE users SET premium = TRUE,
       premium_since = CASE WHEN premium THEN COALESCE(premium_since, NOW()) ELSE NOW() END,
       creem_customer_id = COALESCE($2, creem_customer_id),
       creem_subscription_id = COALESCE($3, creem_subscription_id)
     WHERE id = $1`,
    [user.id, idOf(customer), subscriptionId],
  );
  console.log(`⭐ Premium on: user ${user.id}`);
}

async function revoke(q, { token, subscriptionId, customer }) {
  if (!subscriptionId) return;
  // Users from before the subscription id was stored are found by our token or the Creem customer. Someone who has
  // since started another subscription has a different id and keeps Premium.
  const { rows } = await q(
    `UPDATE users SET premium = FALSE
     WHERE creem_subscription_id = $1
        OR (creem_subscription_id IS NULL AND (unsub_token::text = $2 OR creem_customer_id = $3))
     RETURNING id`,
    [subscriptionId, token, idOf(customer)],
  );
  rows.forEach((u) => console.log(`📉 Premium off: user ${u.id}`));
}

export async function handleEvent(event, { q = query, productId = config.creem.productId } = {}) {
  const data = event.object || {};
  const token = data.metadata?.unsub_token || data.subscription?.metadata?.unsub_token || null;
  const { customer, product } = data;

  switch (event.eventType) {
    case 'checkout.completed':
      if (data.order?.status && data.order.status !== 'paid') return console.warn(`⚠️ Creem checkout ${data.id} is completed but its order is ${data.order.status}`);
      return grant(q, { token, subscriptionId: idOf(data.subscription), customer, product }, productId);

    // First payment and every renewal. (subscription.active is only for synchronization, says Creem.)
    case 'subscription.paid':
      return grant(q, { token, subscriptionId: idOf(data), customer, product }, productId);

    case 'subscription.canceled':
      return revoke(q, { token, subscriptionId: idOf(data), customer });

    // Creem may still be retrying the card here; it is over only when the status says so
    case 'subscription.expired':
      if (data.status === 'canceled') return revoke(q, { token, subscriptionId: idOf(data), customer });
      return undefined;

    default:
      return undefined;
  }
}

export function creemWebhook({ secret = config.creem.webhookSecret, ...deps } = {}) {
  const router = Router();
  // Mounted before express.json() in index.js, so the raw bytes are still there
  router.post('/', express.raw({ type: () => true, limit: '1mb' }), async (req, res) => {
    if (!secret) {
      console.error('❌ Creem webhook refused: CREEM_WEBHOOK_SECRET is not set, so nobody can get Premium');
      return res.status(503).json({ error: 'Webhook not configured' });
    }
    if (!validSignature(req.body, req.get('creem-signature'), secret)) {
      console.warn('⚠️ Creem webhook refused: missing or wrong signature');
      return res.status(401).json({ error: 'Invalid signature' });
    }
    try {
      const event = JSON.parse(req.body.toString('utf8'));
      console.log(`🔔 Creem webhook: ${event.eventType} ${event.id}`);
      await handleEvent(event, deps);
      res.json({ received: true });
    } catch (err) {
      console.error('Creem webhook error:', err);
      res.status(500).json({ error: 'Processing failed' });
    }
  });
  return router;
}

export default creemWebhook();
