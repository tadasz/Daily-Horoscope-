/**
 * Yearly (2027) routes.
 *   GET  /2027                          signup page (?ref=<invite code>&kind=family)
 *   GET  /2027/o/:id                    the creator's order page: progress, then links to share
 *   GET  /2027/g/:shareCode             group reading (goes to the family chat)
 *   GET  /2027/r/:readingId             one person's reading
 *   GET  /privatumas                    privacy and terms
 *   POST /api/yearly                    signup (JSON or form) → order; generation starts in the background
 *   GET  /api/yearly/:id                order status and links for the order page
 *   GET  /admin/yearly/dashboard?token=…  the page for all of the below (landing/admin-yearly.html)
 *   GET  /admin/yearly/stats?token=…    share funnel, today's AI budget, held readings, launch checks
 *   GET  /admin/yearly/held?token=…     readings held for a human (errors after one retry)
 *   POST /admin/yearly/:readingId/approve?token=…   {data?, note?} → email it
 *   POST /admin/yearly/:readingId/reject?token=…    {note?}
 *   POST /admin/yearly/orders/:id/retry?token=…     write held/failed readings again, keep the finished ones
 *
 * YEARLY_GENERATION=off keeps new orders 'pending' (no model cost) until switched on. Orders over the daily
 * budget (YEARLY_DAILY_BUDGET_USD) also stay 'pending'. A sweep every 5 minutes picks them up again.
 */
import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import config from '../config.js';
import { query } from '../db.js';
import { rateLimit, clientIp } from '../rate-limit.js';
import {
  parseSignup, createOrder, processOrder, deliverOrder, approveReading, budgetLeft, estimateUsd, pieceUsd, DELIVERY_ERROR, VISIBLE,
} from '../services/yearly-orders.js';
import { personalPage, groupPage, groupRows, privacyPage, notFoundPage, orderView, esc } from '../services/yearly-pages.js';

export const yearlyRouter = Router();
export const yearlyAdminRouter = Router();
export const yearlyPagesRouter = Router();

const enabled = () => (process.env.YEARLY_GENERATION || 'on') !== 'off';
const MAX_PARALLEL = parseInt(process.env.YEARLY_MAX_PARALLEL_ORDERS || '2', 10);
const queue = [];
const active = new Set();
let pumping = false;

/** In-process queue: at most YEARLY_MAX_PARALLEL_ORDERS orders generate at once, within the daily budget. */
export function enqueue(orderId) {
  if (!enabled()) return;
  if (!queue.includes(orderId) && !active.has(orderId)) queue.push(orderId);
  pump();
}

async function pump() {
  if (pumping) return; // one pump at a time, so two orders cannot both pass the same budget check
  pumping = true;
  try {
    while (active.size < MAX_PARALLEL && queue.length) {
      const id = queue[0];
      if (!(await withinBudget(id))) { // everything still queued stays 'pending' in the database
        console.warn(`yearly: daily AI budget reached, ${queue.length} order(s) wait`);
        queue.length = 0;
        break;
      }
      queue.shift();
      active.add(id);
      processOrder(id)
        .then((r) => console.log(`🗓️  yearly order ${id}: ${r.status} (${r.total - r.held}/${r.total} ready)`))
        .catch((e) => console.error(`yearly order ${id} failed:`, e.message))
        .finally(() => { active.delete(id); pump(); });
      // started_at must be in the database before the next budget check
      await query('UPDATE yearly_orders SET started_at = COALESCE(started_at, NOW()) WHERE id = $1', [id]);
    }
  } catch (e) {
    console.error('yearly queue:', e.message); // the sweep tries again
    queue.length = 0;
  } finally {
    pumping = false;
  }
}

/** An order that already started was counted then; it may always finish. */
async function withinBudget(orderId) {
  const o = (await query(
    `SELECT o.group_kind, o.started_at, COUNT(p.id)::int AS people FROM yearly_orders o JOIN yearly_people p ON p.order_id = o.id
     WHERE o.id = $1 GROUP BY o.id`, [orderId])).rows[0];
  if (!o || o.started_at) return true;
  return (await budgetLeft(query)) >= estimateUsd({ people: o.people, group: o.group_kind !== 'self' });
}

/** Start-up and every 5 minutes: pick up waiting or interrupted orders, and send again what could not be emailed. */
export async function resumeYearlyOrders() {
  if (!enabled()) return;
  try {
    // AstroError: the astrology service was unreachable (e.g. mid-deploy). No model was called, so trying again is free.
    const r = await query(
      `SELECT id FROM yearly_orders WHERE status IN ('pending', 'generating')
         OR (status = 'failed' AND error LIKE 'AstroError:%' AND created_at > NOW() - INTERVAL '1 day')
       ORDER BY started_at NULLS LAST, created_at`);
    r.rows.forEach((x) => enqueue(x.id));
    const failed = await query(
      `SELECT id FROM yearly_orders WHERE status = 'failed' AND error LIKE $1 AND created_at > NOW() - INTERVAL '3 days' ORDER BY created_at`,
      [`${DELIVERY_ERROR}%`]);
    for (const x of failed.rows) if (!active.has(x.id)) await deliverOrder(x.id);
  } catch (e) {
    console.error('yearly resume skipped:', e.message);
  }
}
export function startYearlySweep() {
  resumeYearlyOrders();
  setInterval(resumeYearlyOrders, 5 * 60 * 1000).unref();
}

// --- signup and status ---
const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const DAY = 24 * 60 * 60 * 1000;
// Mobile carriers put many phones behind one address, so this limit is loose; the daily budget is the hard stop.
const perIp = rateLimit({ max: parseInt(process.env.YEARLY_MAX_PER_IP || '40', 10), windowMs: DAY });
const perEmail = rateLimit({ max: parseInt(process.env.YEARLY_MAX_PER_EMAIL || '3', 10), windowMs: DAY });

yearlyRouter.post('/', async (req, res) => {
  const parsed = parseSignup(req.body);
  if (parsed.errors.length) return res.status(400).json({ error: 'invalid', fields: parsed.errors });
  // "website" is hidden from people; only bots fill it in
  if (req.body?.website || !perIp(clientIp(req)) || !perEmail(parsed.order.email)) return res.status(429).json({ error: 'limit', fields: ['limit'] });
  try {
    const id = await createOrder(parsed);
    enqueue(id);
    res.status(201).json({ id, status: enabled() ? 'generating' : 'pending' });
  } catch (e) {
    console.error('yearly signup failed:', e.message);
    res.status(500).json({ error: 'server' });
  }
});

yearlyRouter.get('/:id', wrap(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const o = await loadOrder('id', req.params.id);
  if (!o) return res.status(404).json({ error: 'not found' });
  const queued = o.order.status === 'pending' && !queue.includes(o.order.id) && !active.has(o.order.id);
  res.json(orderView(o.order, o.people, o.rows, { queued }));
}));

/** Order + people + readings by 'id' or 'share_code'; null when there is none. */
async function loadOrder(column, value) {
  if (column === 'id' && !UUID_RE.test(value)) return null;
  if (column === 'share_code' && !/^[0-9a-f]{32}$/.test(value)) return null;
  const order = (await query(`SELECT * FROM yearly_orders WHERE ${column === 'id' ? 'id' : 'share_code'} = $1`, [value])).rows[0];
  if (!order) return null;
  const people = (await query('SELECT * FROM yearly_people WHERE order_id = $1 ORDER BY position', [order.id])).rows;
  const rows = (await query('SELECT * FROM yearly_readings WHERE order_id = $1', [order.id])).rows;
  return { order, people, rows };
}

function wrap(fn) {
  return (req, res) => fn(req, res).catch((e) => {
    console.error(`${req.method} ${req.path.replace(/[0-9a-f-]{32,36}/gi, ':id')}:`, e.message);
    if (!res.headersSent) res.status(500).send('Įvyko klaida. Pabandykite po minutės.');
  });
}

// --- public pages ---
const html = (file) => fs.readFileSync(path.join(config.landingDir, 'lt', file), 'utf8').replaceAll('{{APP_URL}}', esc(config.appUrl.replace(/\/+$/, '')));
const SIGNUP_HTML = html('2027.html');
const ORDER_HTML = html('2027-order.html');

/** Reading pages are unlisted: not indexed, not cached by proxies, and the link does not leak through Referer. */
const unlisted = (res) => res.set({ 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'private, no-store' });
// Chat apps fetch a page to draw the link preview; that is not a visit.
const BOT_RE = /bot|crawl|spider|facebookexternalhit|^whatsapp|^viber|curl|wget|python|headless/i;
function count(req, event, ref) {
  if (BOT_RE.test(req.get('user-agent') || 'bot')) return;
  query('INSERT INTO yearly_events (event, ref) VALUES ($1, $2)', [event, ref || null]).catch((e) => console.error('yearly_events:', e.message));
}

yearlyPagesRouter.get('/2027', (req, res) => {
  const ref = String(req.query.ref || '');
  count(req, 'signup_view', /^[a-z0-9]{6,32}$/.test(ref) ? ref : null);
  res.type('html').send(SIGNUP_HTML);
});
yearlyPagesRouter.get('/lt/2027.html', (req, res) => res.redirect(301, '/2027'));
yearlyPagesRouter.get('/2027/o/:id', (req, res) => unlisted(res).type('html').send(ORDER_HTML));
yearlyPagesRouter.get('/2027/g/:code', wrap(async (req, res) => {
  unlisted(res).type('html');
  const o = await loadOrder('share_code', req.params.code);
  const rows = groupRows(o?.rows || []);
  if (!rows) return res.status(404).send(notFoundPage());
  count(req, 'group_view', o.order.ref_code);
  res.send(groupPage({ order: o.order, people: o.people, rows, appUrl: config.appUrl }));
}));
yearlyPagesRouter.get('/2027/r/:id', wrap(async (req, res) => {
  unlisted(res).type('html');
  const reading = UUID_RE.test(req.params.id)
    ? (await query(`SELECT * FROM yearly_readings WHERE id = $1 AND kind = 'personal_page'`, [req.params.id])).rows[0] : null;
  if (!reading || !VISIBLE.includes(reading.status)) return res.status(404).send(notFoundPage());
  const o = await loadOrder('id', reading.order_id);
  count(req, 'personal_view', o.order.ref_code);
  res.send(personalPage({ order: o.order, person: o.people.find((p) => p.id === reading.person_id), reading, appUrl: config.appUrl }));
}));
yearlyPagesRouter.get(['/privatumas', '/privacy'], (req, res) => res.type('html').send(privacyPage()));

// --- admin (same token as /admin) ---
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'gato-admin-2026';
yearlyAdminRouter.use((req, res, next) => (req.query.token === ADMIN_TOKEN ? next() : res.status(401).json({ error: 'Unauthorized' })));

// The token is in the address: keep the page out of caches and search engines, and the address out of Referer.
yearlyAdminRouter.get('/dashboard', (req, res) => res
  .set({ 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'private, no-store' })
  .sendFile('admin-yearly.html', { root: config.landingDir, cacheControl: false }));

/** Settings that break the launch when wrong. Never prints secret values. */
function launchChecks() {
  const checks = {
    'APP_URL is the public https address': /^https:\/\//.test(config.appUrl) && !/gato\.app|localhost|yourdomain/.test(config.appUrl),
    'SWEEGO_API_KEY is set (otherwise no email is sent)': !!config.sweego.apiKey,
    'SWEEGO_FROM_EMAIL is your own address': !/example\.com|yourdomain/.test(config.sweego.fromEmail),
    'ANTHROPIC_API_KEY is set': !!config.anthropicApiKey,
    'LEGAL_NAME is set (privacy page)': !!process.env.LEGAL_NAME,
    'CONTACT_EMAIL is set (privacy page)': !!process.env.CONTACT_EMAIL,
    'YEARLY_GENERATION is on': enabled(),
  };
  return { ok: Object.values(checks).every(Boolean), app_url: config.appUrl, from_email: config.sweego.fromEmail, checks };
}

yearlyAdminRouter.get('/stats', async (req, res) => {
  try {
    const orders = (await query(`
      SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE o.group_kind <> 'self')::int AS groups,
             COUNT(*) FILTER (WHERE r.email <> o.email)::int AS from_invites, COUNT(*) FILTER (WHERE r.email = o.email)::int AS own_repeat,
             COUNT(*) FILTER (WHERE o.status = 'sent')::int AS sent, COUNT(*) FILTER (WHERE o.status IN ('pending', 'generating'))::int AS waiting,
             COUNT(*) FILTER (WHERE o.status IN ('held', 'partly_held'))::int AS held, COUNT(*) FILTER (WHERE o.status = 'failed')::int AS failed
      FROM yearly_orders o LEFT JOIN yearly_orders r ON r.ref_code = o.ref`)).rows[0];
    const ev = Object.fromEntries((await query(`
      SELECT event || CASE WHEN event = 'signup_view' AND ref IS NOT NULL THEN '_from_invite' ELSE '' END AS k, COUNT(*)::int AS n
      FROM yearly_events GROUP BY 1`)).rows.map((r) => [r.k, r.n]));
    const problems = (await query(`
      SELECT o.id, o.status, o.error, o.created_at, o.email, o.group_kind, (SELECT COUNT(*)::int FROM yearly_people p WHERE p.order_id = o.id) AS people
      FROM yearly_orders o WHERE o.status IN ('failed', 'held', 'partly_held') ORDER BY o.created_at DESC LIMIT 20`)).rows
      .map((o) => ({ ...o, max_usd: estimateUsd({ people: o.people, group: o.group_kind !== 'self' }) }));
    res.json({
      launch: launchChecks(),
      // Open this from two networks after a deploy. The same or a private address both times = the proxy hides visitors.
      your_address: clientIp(req),
      orders,
      // invited_share: part of all orders that came from another person's link. 0.5 = every seeded order brought one more.
      loop: {
        reading_opens: (ev.group_view || 0) + (ev.personal_view || 0), group_opens: ev.group_view || 0, personal_opens: ev.personal_view || 0,
        signup_visits_from_invites: ev.signup_view_from_invite || 0, orders_from_invites: orders.from_invites,
        invited_share: orders.total ? +(orders.from_invites / orders.total).toFixed(2) : null,
        other_signup_visits: ev.signup_view || 0, other_orders: orders.total - orders.from_invites,
      },
      budget: { daily_usd: Number(process.env.YEARLY_DAILY_BUDGET_USD || 50), left_usd: +(await budgetLeft(query)).toFixed(2) },
      problems,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

yearlyAdminRouter.get('/held', wrap(async (req, res) => {
  const r = await query(`
    SELECT r.id, r.order_id, r.job_key, r.kind, r.lang, r.attempts, r.violations, r.history, r.error, r.data, r.draft, r.created_at,
           o.email, o.status AS order_status, o.group_kind, o.group_name, p.name,
           ARRAY(SELECT x.name FROM yearly_people x WHERE x.order_id = o.id ORDER BY x.position) AS people
    FROM yearly_readings r JOIN yearly_orders o ON o.id = r.order_id LEFT JOIN yearly_people p ON p.id = r.person_id
    WHERE r.status = 'held' ORDER BY r.created_at`);
  res.json(r.rows.map((x) => ({ ...x, errors: (x.violations || []).filter((v) => v.severity === 'error'), est_usd: pieceUsd(x.kind) })));
}));

yearlyAdminRouter.post('/:readingId/approve', async (req, res) => {
  try {
    res.json(await approveReading(req.params.readingId, { data: req.body?.data || null, note: req.body?.note || null }));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

yearlyAdminRouter.post('/:readingId/reject', async (req, res) => {
  await query(`UPDATE yearly_readings SET status = 'rejected', reviewer_note = $2, updated_at = NOW() WHERE id = $1 AND status = 'held'`,
    [req.params.readingId, req.body?.note || null]);
  res.json({ ok: true });
});

yearlyAdminRouter.post('/orders/:id/retry', wrap(async (req, res) => {
  const { id } = req.params;
  if (active.has(id)) return res.status(409).json({ error: 'already running' });
  const r = await query(`UPDATE yearly_orders SET status = 'pending', started_at = NULL, error = NULL, updated_at = NOW()
    WHERE id = $1 AND status IN ('failed', 'held', 'partly_held') RETURNING id`, [id]);
  if (!r.rows.length) return res.status(404).json({ error: 'nothing to retry' });
  await query(`DELETE FROM yearly_readings WHERE order_id = $1 AND status = 'held'`, [id]);
  enqueue(id);
  res.json({ ok: true });
}));
