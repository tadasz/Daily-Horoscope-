/**
 * Yearly (2027) product path: signup → order → generation (writer + LT editor, retry once) → email or human hold.
 * HANDOFF §5.1–6.
 *
 *   parseSignup(body)            pure: form/JSON → { order, people } or { errors }
 *   toPipeline(order, people)    pure: DB rows → generateYearly() input (explicit family/friends, country, time mode)
 *   createOrder(parsed)          DB insert; returns the order id
 *   processOrder(id)             generate (each reading is stored as it finishes; a re-run reuses them), then deliver
 *   deliverOrder(id)             email what is ready and not sent yet; never calls the model
 *   approveReading(id)           a human released a held reading → email it
 *   estimateUsd / budgetLeft     daily AI budget (YEARLY_DAILY_BUDGET_USD); over it, new orders wait as 'pending'
 *
 * DB, generation and sending are injectable (`deps`) so tests run without Postgres, the API or Sweego.
 */
import { generateYearly, YEAR } from './yearly.js';
import { buildBrief } from './yearly-brief.js';
import { renderYearlyEmail, renderGroupEmail } from './yearly-email.js';
import { GROUP_LIMITS, guessGenderLT } from '../prompts/yearly.js';

/** Birth time options on the form (PLAN-2027 §4). Approximate windows are stored; only 'exact' reaches the chart. */
export const BIRTH_TIME_MODES = {
  exact: { lt: 'Tiksliai', en: 'Exact' },
  night: { lt: 'Naktį (0–6 val.)', en: 'Night (0–6)', from: '00:00', to: '06:00' },
  morning: { lt: 'Ryte (6–12 val.)', en: 'Morning (6–12)', from: '06:00', to: '12:00' },
  afternoon: { lt: 'Po pietų (12–18 val.)', en: 'Afternoon (12–18)', from: '12:00', to: '18:00' },
  evening: { lt: 'Vakare (18–24 val.)', en: 'Evening (18–24)', from: '18:00', to: '24:00' },
  unknown: { lt: 'Nežinau', en: 'I don’t know' },
};
export const GROUP_KINDS = ['self', 'family', 'friends'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Letters, spaces, hyphens, apostrophes, dots: names go into emails and shared pages, so no links or markup. */
const NAME_RE = /^\p{L}[\p{L}\p{M} .'’-]*$/u;
const REF_RE = /^[a-z0-9]{6,32}$/;

/** "1986-06-24" | "24.06.1986" | "1986.06.24" → "1986-06-24" (valid calendar date) or null. */
export function parseBirthDate(s) {
  const t = String(s ?? '').trim();
  let m = /^(\d{4})[-.](\d{1,2})[-.](\d{1,2})$/.exec(t);
  let y; let mo; let d;
  if (m) [, y, mo, d] = m.map(Number);
  else if ((m = /^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/.exec(t))) [, d, mo, y] = m.map(Number);
  else return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

const asArray = (x) => (Array.isArray(x) ? x : x && typeof x === 'object' ? Object.values(x) : []);
const truthy = (x) => x === true || x === 'true' || x === 'on' || x === '1' || x === 1;

/**
 * Validate a signup. Accepts JSON ({email, lang, group_kind, group_name, consent, people:[…]}) or urlencoded
 * form fields (people[0][name] … – express's extended parser turns them into the same shape).
 * person: { name, gender?:'m'|'f', birth_date, birth_time_mode?, birth_time?, birth_place?, country?, email? }
 * @returns {{order?:object, people?:object[], errors:string[]}}
 */
export function parseSignup(body = {}, { today = new Date().toISOString().slice(0, 10) } = {}) {
  const errors = [];
  const lang = body.lang === 'en' ? 'en' : 'lt';
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) errors.push('email');
  const group_kind = GROUP_KINDS.includes(body.group_kind) ? body.group_kind : 'self';
  const raw = asArray(body.people).filter((p) => p && String(p.name ?? '').trim());
  if (!raw.length) errors.push('people');
  if (group_kind === 'self' && raw.length > 1) errors.push('group_kind');
  if (group_kind !== 'self' && raw.length < 2) errors.push('group_size');
  if (raw.length > GROUP_LIMITS.maxGroupSize) errors.push('group_size');
  const consent = truthy(body.consent);
  if (raw.length > 1 && !consent) errors.push('consent');

  const people = raw.map((p, i) => {
    const name = String(p.name).trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!NAME_RE.test(name)) errors.push(`people[${i}].name`);
    const birth_date = parseBirthDate(p.birth_date);
    if (!birth_date || birth_date > today || birth_date < '1900-01-01') errors.push(`people[${i}].birth_date`);
    let mode = BIRTH_TIME_MODES[p.birth_time_mode] ? p.birth_time_mode : (p.birth_time ? 'exact' : 'unknown');
    let birth_time = null;
    if (mode === 'exact') {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(p.birth_time ?? '').trim());
      if (m && +m[1] < 24 && +m[2] < 60) birth_time = `${m[1].padStart(2, '0')}:${m[2]}`;
      else errors.push(`people[${i}].birth_time`);
    }
    const gender = p.gender === 'm' || p.gender === 'f' ? p.gender : guessGenderLT(name);
    const country = /^[A-Za-z]{2}$/.test(String(p.country ?? '').trim()) ? String(p.country).trim().toUpperCase() : 'LT';
    const birth_place = String(p.birth_place ?? p.city ?? '').trim().slice(0, 120) || null;
    const pe = String(p.email ?? '').trim().toLowerCase();
    if (pe && !EMAIL_RE.test(pe)) errors.push(`people[${i}].email`);
    return { position: i, name, gender, birth_date, birth_time_mode: mode, birth_time, birth_place, country, email: pe || null };
  });
  const group_name = String(body.group_name ?? '').trim().replace(/\s+/g, ' ').slice(0, 80) || null;
  if (group_name && /[<>]|:\/\/|www\./i.test(group_name)) errors.push('group_name');
  if (errors.length) return { errors: [...new Set(errors)] };
  const ref = String(body.ref ?? '').trim().toLowerCase();
  return {
    errors: [],
    order: { email, lang, group_kind, group_name, consent, ref: REF_RE.test(ref) ? ref : null },
    people,
  };
}

/**
 * DB rows → generateYearly() input. Person ids are the DB ids; the group id is the order id.
 * Only an exact time reaches the chart. Approximate windows are kept for the planned Moon-sign rule
 * (Moon sign only when it does not change within the window – astro service, not built yet).
 */
export function toPipeline(order, people) {
  const ps = [...people].sort((a, b) => a.position - b.position).map((p) => ({
    id: String(p.id),
    name: p.name,
    gender: p.gender || null,
    birth_date: typeof p.birth_date === 'string' ? p.birth_date.slice(0, 10) : new Date(p.birth_date).toISOString().slice(0, 10),
    birth_time: p.birth_time_mode === 'exact' && p.birth_time ? String(p.birth_time).slice(0, 5) : undefined,
    birth_time_mode: p.birth_time_mode || 'unknown',
    city: p.birth_place || undefined,
    country: p.country || 'LT',
  }));
  const groups = order.group_kind !== 'self' && ps.length > 1
    ? [{ id: String(order.id), name: order.group_name || null, kind: order.group_kind, memberIds: ps.map((p) => p.id) }]
    : [];
  return { people: ps, groups, lang: order.lang || 'lt' };
}

// ---------------------------------------------------------------------------
// DB + side effects (injectable)
// ---------------------------------------------------------------------------
async function defaultDeps() {
  const { query } = await import('../db.js');
  const { sendYearlyEmail } = await import('./email.js');
  return { query, send: sendYearlyEmail };
}

/** Technical appendix: env YEARLY_TECHNICAL_APPENDIX = full | teaser | none (default teaser); premium users get full. */
export function technicalMode({ premium = false } = {}) {
  const mode = process.env.YEARLY_TECHNICAL_APPENDIX || 'teaser';
  if (premium && mode !== 'none') return 'full';
  return ['full', 'teaser', 'none'].includes(mode) ? mode : 'teaser';
}

export async function createOrder(parsed, deps = {}) {
  const { query } = { ...(await defaultDeps()), ...deps };
  const { order, people } = parsed;
  const o = await query(
    `INSERT INTO yearly_orders (email, lang, group_kind, group_name, consent, ref)
     VALUES ($1,$2,$3,$4,$5,(SELECT ref_code FROM yearly_orders WHERE ref_code = $6)) RETURNING id`,
    [order.email, order.lang, order.group_kind, order.group_name, order.consent, order.ref || null],
  );
  const id = o.rows[0].id;
  for (const p of people) {
    await query(
      `INSERT INTO yearly_people (order_id, position, name, gender, birth_date, birth_time_mode, birth_time, birth_place, country, email)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [id, p.position, p.name, p.gender, p.birth_date, p.birth_time_mode, p.birth_time, p.birth_place, p.country, p.email],
    );
  }
  return id;
}

/** Group orders get a family/friends piece for every month of the year (founder decision 2026-12-15). */
export const FAMILY_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const GROUP_KINDS_JOB = new Set(['group_table', 'pair_connections', 'superlatives', 'family_month']);

// ---------------------------------------------------------------------------
// Daily AI budget
// ---------------------------------------------------------------------------
/** Expected model cost, from the live runs of 2026-12-15 (HANDOFF §5a). `shared` = table, connections and titles together. */
const USD = { person: 0.46, shared: 0.4, month: 0.1 };
export function estimateUsd({ people, group }) {
  return people * USD.person + (group ? USD.shared + FAMILY_MONTHS.length * USD.month : 0);
}
/** Expected cost of writing one piece again (shown before the admin confirms it). */
export function pieceUsd(kind) {
  return kind === 'personal_page' ? USD.person : kind === 'family_month' ? USD.month : USD.shared / 3;
}

/** USD left in the rolling 24 h window. Estimates, not invoices: also set a spend limit in the Anthropic Console. */
export async function budgetLeft(query, { limit = Number(process.env.YEARLY_DAILY_BUDGET_USD || 50) } = {}) {
  const r = (await query(
    `SELECT COUNT(*)::int AS people, COUNT(DISTINCT o.id) FILTER (WHERE o.group_kind <> 'self')::int AS groups
     FROM yearly_orders o JOIN yearly_people p ON p.order_id = o.id WHERE o.started_at > NOW() - INTERVAL '24 hours'`,
  )).rows[0];
  const groups = r?.groups || 0;
  return limit - estimateUsd({ people: r?.people || 0 }) - groups * estimateUsd({ people: 0, group: true });
}

// ---------------------------------------------------------------------------
// Generate
// ---------------------------------------------------------------------------
/** Readings a visitor may see: passed the checks, released by a human, or already emailed. */
export const VISIBLE = ['ready', 'approved', 'sent'];
export const DELIVERY_ERROR = 'delivery:';

/**
 * Generate one order and deliver it. Readings are stored as they finish; when a run is interrupted (every
 * deploy restarts the API) the next one reuses them instead of paying for and emailing them twice.
 * @param {string} orderId
 * @param {{query?:Function, send?:Function, generate?:Function, astro?:object, model?:string}} deps
 */
export async function processOrder(orderId, deps = {}) {
  const d = { ...(await defaultDeps()), ...deps };
  const { query } = d;
  const order = (await query('SELECT * FROM yearly_orders WHERE id = $1', [orderId])).rows[0];
  if (!order) throw new Error(`yearly order ${orderId} not found`);
  const people = (await query('SELECT * FROM yearly_people WHERE order_id = $1 ORDER BY position', [orderId])).rows;
  const done = (await query('SELECT * FROM yearly_readings WHERE order_id = $1', [orderId])).rows;
  await query(`UPDATE yearly_orders SET status = 'generating', started_at = COALESCE(started_at, NOW()), error = NULL, updated_at = NOW() WHERE id = $1`, [orderId]);

  let out;
  try {
    out = await generateYearly({
      ...toPipeline(order, people), familyMonths: FAMILY_MONTHS, astro: d.astro, generate: d.generate, model: d.model, kinds: d.kinds,
      reuse: new Map(done.map((r) => [r.job_key, { ...r, key: r.job_key }])),
      onResult: (r, job, astro) => storeReading(query, orderId, r, job, astro),
    });
  } catch (e) {
    await query(`UPDATE yearly_orders SET status = 'failed', error = $2, updated_at = NOW() WHERE id = $1`, [orderId, `${e.name}: ${e.message}`]);
    throw e;
  }
  await query('UPDATE yearly_orders SET usage = $2, updated_at = NOW() WHERE id = $1', [orderId, json(out.usage)]);
  return { ...(await deliverOrder(orderId, d)), usage: out.usage };
}

async function storeReading(query, orderId, r, job, astro) {
  const personId = r.kind === 'personal_page' ? r.key.split(':')[1] : null;
  await query(
    `INSERT INTO yearly_readings (order_id, person_id, job_key, kind, lang, status, attempts, data, draft, violations, draft_violations,
       history, input, astro, error, model, usage)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
     ON CONFLICT (order_id, job_key) DO UPDATE SET status = EXCLUDED.status, attempts = EXCLUDED.attempts, data = EXCLUDED.data,
       draft = EXCLUDED.draft, violations = EXCLUDED.violations, draft_violations = EXCLUDED.draft_violations, history = EXCLUDED.history,
       input = EXCLUDED.input, astro = EXCLUDED.astro, error = EXCLUDED.error, model = EXCLUDED.model, usage = EXCLUDED.usage, updated_at = NOW()
     RETURNING id`,
    [orderId, personId, r.key, r.kind, r.lang, r.status, r.attempts, json(r.data), json(r.draft ?? null), json(r.violations || []),
      json(r.draft_violations || []), json(r.history || []), json(job?.input ?? null),
      json(personId ? astro.people[personId] : null), r.error || r.editor_error || null, r.model || null, json(r.usage)],
  );
}

// ---------------------------------------------------------------------------
// Deliver
// ---------------------------------------------------------------------------
/**
 * Email everything that is ready and not sent yet. Personal readings go to the person's own email (if given) or
 * the order email; the group pieces go together, only when every one of them is ready. Held readings wait in the
 * admin queue. A failed send leaves the reading unsent and the order 'failed' with a `delivery:` error, so it can
 * be sent again later without generating anything.
 */
export async function deliverOrder(orderId, deps = {}) {
  const d = { ...(await defaultDeps()), ...deps };
  const { query } = d;
  const order = (await query('SELECT * FROM yearly_orders WHERE id = $1', [orderId])).rows[0];
  if (!order) throw new Error(`yearly order ${orderId} not found`);
  const people = (await query('SELECT * FROM yearly_people WHERE order_id = $1 ORDER BY position', [orderId])).rows;
  const rows = (await query('SELECT * FROM yearly_readings WHERE order_id = $1', [orderId])).rows;
  const technical = technicalMode({ premium: await isPremium(query, order.email) });
  const errors = [];
  const attempt = async (fn) => { try { await fn(); } catch (e) { errors.push(e.message); console.error(`yearly order ${orderId}: email failed:`, e.message); } };

  const unsent = (r) => r.status === 'ready' || r.status === 'approved';
  for (const p of people) {
    const r = rows.find((x) => x.kind === 'personal_page' && String(x.person_id) === String(p.id));
    if (r && unsent(r)) await attempt(() => deliverPersonal(d, { order, person: p, reading: r, technical }));
  }
  const group = rows.filter((x) => GROUP_KINDS_JOB.has(x.kind));
  if (group.some(unsent) && group.every((x) => VISIBLE.includes(x.status))) await attempt(() => deliverGroup(d, { order, rows: group }));

  const held = rows.filter((x) => x.status === 'held').length;
  const status = errors.length ? 'failed' : held === 0 ? 'sent' : held === rows.length ? 'held' : 'partly_held';
  await query('UPDATE yearly_orders SET status = $2, error = $3, updated_at = NOW() WHERE id = $1',
    [orderId, status, errors.length ? `${DELIVERY_ERROR} ${errors[0]}` : null]);
  return { status, held, total: rows.length };
}

/** A human released a held reading (optionally after editing `data`): email it now. */
export async function approveReading(readingId, { data = null, note = null } = {}, deps = {}) {
  const d = { ...(await defaultDeps()), ...deps };
  const { query } = d;
  const r = (await query('SELECT * FROM yearly_readings WHERE id = $1', [readingId])).rows[0];
  if (!r) throw new Error(`reading ${readingId} not found`);
  if (!['held', 'ready'].includes(r.status)) throw new Error(`reading ${readingId} is ${r.status}`);
  // Pieces are stored as they finish: delivering now would email the family a reading with months missing.
  const order = (await query('SELECT * FROM yearly_orders WHERE id = $1', [r.order_id])).rows[0];
  const stopped = order?.status === 'failed' && !String(order.error || '').startsWith(DELIVERY_ERROR);
  if (stopped || ['pending', 'generating'].includes(order?.status)) throw new Error('the rest of this order is not written yet: release this piece when it is');
  const finalData = data || r.data;
  if (!finalData) throw new Error(`reading ${readingId} has no text (generation failed): retry the order instead`);
  await query(`UPDATE yearly_readings SET status = 'approved', data = $2, reviewer_note = $3, updated_at = NOW() WHERE id = $1`, [readingId, json(finalData), note]);
  return { ok: true, ...(await deliverOrder(r.order_id, d)) };
}

/** Links for emails and pages. APP_URL must be the public address, or every link points to the wrong site. */
export function links(order, appUrl = process.env.APP_URL || '') {
  const base = appUrl.replace(/\/+$/, '');
  return {
    order: `${base}/2027/o/${order.id}`,
    group: `${base}/2027/g/${order.share_code}`,
    personal: (readingId) => `${base}/2027/r/${readingId}`,
    invite: `${base}/2027?ref=${order.ref_code}`,
    privacy: `${base}/privatumas`,
  };
}

/** Group rows → renderGroupEmail() input (also used by the group web page). */
export function groupContent(order, rows) {
  const one = (k) => rows.find((x) => x.kind === k)?.data || null;
  const months = rows.filter((x) => x.kind === 'family_month')
    .map((x) => ({ month: +String(x.job_key).split(':')[2], ...x.data })).sort((a, b) => a.month - b.month);
  return { kind: order.group_kind, name: order.group_name, lang: order.lang,
    table: one('group_table'), connections: one('pair_connections'), superlatives: one('superlatives'), months };
}

async function deliverPersonal(d, { order, person, reading, technical }) {
  const L = links(order);
  const rendered = renderYearlyEmail({ data: reading.data, brief: reading.input || buildBrief(person, reading.astro, { year: YEAR }),
    astroP: reading.astro, lang: order.lang, technical, upgradeUrl: process.env.YEARLY_UPGRADE_URL || '',
    share: { page: L.personal(reading.id), invite: `${L.invite}&kind=family`, solo: order.group_kind === 'self', privacy: L.privacy } });
  await d.send({ email: person?.email || order.email, name: person?.name }, rendered, { lang: order.lang, readingId: String(reading.id) });
  await d.query(`UPDATE yearly_readings SET status = 'sent', sent_at = NOW(), updated_at = NOW() WHERE id = $1`, [reading.id]);
}

async function deliverGroup(d, { order, rows }) {
  const L = links(order);
  const rendered = renderGroupEmail({ ...groupContent(order, rows), share: { page: L.group, invite: L.invite, privacy: L.privacy } });
  await d.send({ email: order.email }, rendered, { lang: order.lang, readingId: String(order.id) });
  for (const x of rows) await d.query(`UPDATE yearly_readings SET status = 'sent', sent_at = NOW(), updated_at = NOW() WHERE id = $1`, [x.id]);
}

async function isPremium(query, email) {
  try {
    return !!(await query('SELECT premium FROM users WHERE email = $1', [email])).rows[0]?.premium;
  } catch {
    return false;
  }
}

const json = (x) => (x === undefined ? null : JSON.stringify(x));
