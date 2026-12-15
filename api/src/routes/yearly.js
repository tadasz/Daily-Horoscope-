/**
 * Yearly (2027) routes.
 *   POST /api/yearly                    signup (JSON or form) → order; generation starts in the background
 *   GET  /api/yearly/:id                order status (pending | generating | sent | partly_held | held | failed)
 *   GET  /admin/yearly/held?token=…     readings held for a human (errors after one retry)
 *   POST /admin/yearly/:readingId/approve?token=…   {data?, note?} → email it
 *   POST /admin/yearly/:readingId/reject?token=…    {note?}
 *   POST /admin/yearly/orders/:id/retry?token=…     re-run a failed order
 *
 * YEARLY_GENERATION=off keeps new orders 'pending' (no model cost) until switched on; pending orders are
 * picked up at start-up.
 */
import { Router } from 'express';
import { query } from '../db.js';
import { parseSignup, createOrder, processOrder, approveReading } from '../services/yearly-orders.js';

export const yearlyRouter = Router();
export const yearlyAdminRouter = Router();

const enabled = () => (process.env.YEARLY_GENERATION || 'on') !== 'off';
const MAX_PARALLEL = parseInt(process.env.YEARLY_MAX_PARALLEL_ORDERS || '2', 10);
const queue = [];
let running = 0;

/** In-process queue: at most YEARLY_MAX_PARALLEL_ORDERS orders generate at once. */
export function enqueue(orderId) {
  if (!enabled()) return;
  if (!queue.includes(orderId)) queue.push(orderId);
  pump();
}
function pump() {
  while (running < MAX_PARALLEL && queue.length) {
    const id = queue.shift();
    running++;
    processOrder(id)
      .then((r) => console.log(`🗓️  yearly order ${id}: ${r.status} (${r.total - r.held}/${r.total} ready)`))
      .catch((e) => console.error(`yearly order ${id} failed:`, e.message))
      .finally(() => { running--; pump(); });
  }
}

/** Start-up: resume orders that were pending or interrupted mid-generation. */
export async function resumeYearlyOrders() {
  if (!enabled()) return;
  try {
    const r = await query(`SELECT id FROM yearly_orders WHERE status IN ('pending', 'generating') ORDER BY created_at`);
    r.rows.forEach((x) => enqueue(x.id));
  } catch (e) {
    console.error('yearly resume skipped:', e.message);
  }
}

yearlyRouter.post('/', async (req, res) => {
  const parsed = parseSignup(req.body);
  if (parsed.errors.length) return res.status(400).json({ error: 'invalid', fields: parsed.errors });
  try {
    const id = await createOrder(parsed);
    enqueue(id);
    res.status(201).json({ id, status: enabled() ? 'generating' : 'pending' });
  } catch (e) {
    console.error('yearly signup failed:', e.message);
    res.status(500).json({ error: 'server' });
  }
});

yearlyRouter.get('/:id', async (req, res) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(404).json({ error: 'not found' });
  const r = await query('SELECT id, status, created_at, updated_at FROM yearly_orders WHERE id = $1', [req.params.id]);
  if (!r.rows[0]) return res.status(404).json({ error: 'not found' });
  // the reader sees "sent" or "on its way"; held readings are not exposed as such
  const s = r.rows[0].status;
  res.json({ id: r.rows[0].id, status: ['sent'].includes(s) ? 'sent' : s === 'failed' ? 'delayed' : 'in_progress' });
});

// --- admin (same token as /admin) ---
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'gato-admin-2026';
yearlyAdminRouter.use((req, res, next) => (req.query.token === ADMIN_TOKEN ? next() : res.status(401).json({ error: 'Unauthorized' })));

yearlyAdminRouter.get('/held', async (req, res) => {
  const r = await query(`
    SELECT r.id, r.order_id, r.job_key, r.kind, r.lang, r.attempts, r.violations, r.history, r.error, r.data, r.draft, r.created_at,
           o.email, p.name
    FROM yearly_readings r JOIN yearly_orders o ON o.id = r.order_id LEFT JOIN yearly_people p ON p.id = r.person_id
    WHERE r.status = 'held' ORDER BY r.created_at`);
  res.json(r.rows.map((x) => ({ ...x, errors: (x.violations || []).filter((v) => v.severity === 'error') })));
});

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

yearlyAdminRouter.post('/orders/:id/retry', async (req, res) => {
  await query(`UPDATE yearly_orders SET status = 'pending', error = NULL, updated_at = NOW() WHERE id = $1 AND status = 'failed'`, [req.params.id]);
  enqueue(req.params.id);
  res.json({ ok: true });
});
