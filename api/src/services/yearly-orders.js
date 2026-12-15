/**
 * Yearly (2027) product path: signup → order → generation (writer + LT editor, retry once) → email or human hold.
 * HANDOFF §5.1–6.
 *
 *   parseSignup(body)            pure: form/JSON → { order, people } or { errors }
 *   toPipeline(order, people)    pure: DB rows → generateYearly() input (explicit family/friends, country, time mode)
 *   createOrder(parsed)          DB insert; returns the order id
 *   processOrder(id)             generate, store draft + final, email the ready readings, hold the rest
 *   approveReading(id)           a human released a held reading → email it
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
  if (errors.length) return { errors: [...new Set(errors)] };
  return {
    errors: [],
    order: { email, lang, group_kind, group_name: String(body.group_name ?? '').trim().slice(0, 80) || null, consent },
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
    `INSERT INTO yearly_orders (email, lang, group_kind, group_name, consent) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [order.email, order.lang, order.group_kind, order.group_name, order.consent],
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

/**
 * Generate one order and deliver it.
 * Personal readings go to the person's own email (if given) or the order email. The group pieces go to the
 * order email together, only when every group piece is ready. Held readings wait in the admin queue.
 * @param {string} orderId
 * @param {{query?:Function, send?:Function, generate?:Function, astro?:object, model?:string}} deps
 */
export async function processOrder(orderId, deps = {}) {
  const d = { ...(await defaultDeps()), ...deps };
  const { query } = d;
  const order = (await query('SELECT * FROM yearly_orders WHERE id = $1', [orderId])).rows[0];
  if (!order) throw new Error(`yearly order ${orderId} not found`);
  const people = (await query('SELECT * FROM yearly_people WHERE order_id = $1 ORDER BY position', [orderId])).rows;
  await query(`UPDATE yearly_orders SET status = 'generating', updated_at = NOW() WHERE id = $1`, [orderId]);

  let out;
  try {
    const input = toPipeline(order, people);
    out = await generateYearly({ ...input, familyMonths: FAMILY_MONTHS, astro: d.astro, generate: d.generate, model: d.model, kinds: d.kinds });
  } catch (e) {
    await query(`UPDATE yearly_orders SET status = 'failed', error = $2, updated_at = NOW() WHERE id = $1`, [orderId, `${e.name}: ${e.message}`]);
    throw e;
  }

  const jobsByKey = new Map(out.jobs.map((j) => [j.key, j]));
  const rows = [];
  for (const r of out.results) {
    const job = jobsByKey.get(r.key);
    const personId = r.kind === 'personal_page' ? r.key.split(':')[1] : null;
    const row = (await query(
      `INSERT INTO yearly_readings (order_id, person_id, job_key, kind, lang, status, attempts, data, draft, violations, draft_violations,
         history, input, astro, error, model, usage)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       ON CONFLICT (order_id, job_key) DO UPDATE SET status = EXCLUDED.status, attempts = EXCLUDED.attempts, data = EXCLUDED.data,
         draft = EXCLUDED.draft, violations = EXCLUDED.violations, draft_violations = EXCLUDED.draft_violations, history = EXCLUDED.history,
         input = EXCLUDED.input, astro = EXCLUDED.astro, error = EXCLUDED.error, model = EXCLUDED.model, usage = EXCLUDED.usage, updated_at = NOW()
       RETURNING id`,
      [orderId, personId, r.key, r.kind, r.lang, r.status, r.attempts, json(r.data), json(r.draft ?? null), json(r.violations || []),
        json(r.draft_violations || []), json(r.history || []), json(job?.input ?? null),
        json(personId ? out.astro.people[personId] : null), r.error || r.editor_error || null, r.model || null, json(r.usage)],
    )).rows[0];
    rows.push({ id: row.id, ...r, personId });
  }

  // deliver
  const premium = await isPremium(query, order.email);
  const tech = technicalMode({ premium });
  for (const r of rows.filter((x) => x.kind === 'personal_page' && x.status === 'ready')) {
    const p = people.find((x) => String(x.id) === r.personId);
    await deliverPersonal(d, { order, person: p, readingId: r.id, data: r.data, brief: jobsByKey.get(r.key).input, astroP: out.astro.people[r.personId], technical: tech });
  }
  const groupRows = rows.filter((x) => GROUP_KINDS_JOB.has(x.kind));
  if (groupRows.length && groupRows.every((x) => x.status === 'ready')) {
    await deliverGroup(d, { order, rows: groupRows });
  }

  const held = rows.filter((x) => x.status === 'held').length;
  const status = held === 0 ? 'sent' : held === rows.length ? 'held' : 'partly_held';
  await query(`UPDATE yearly_orders SET status = $2, usage = $3, updated_at = NOW() WHERE id = $1`, [orderId, status, json(out.usage)]);
  return { status, held, total: rows.length, usage: out.usage };
}

/** A human released a held reading (optionally after editing `data`): email it now. */
export async function approveReading(readingId, { data = null, note = null } = {}, deps = {}) {
  const d = { ...(await defaultDeps()), ...deps };
  const { query } = d;
  const r = (await query('SELECT * FROM yearly_readings WHERE id = $1', [readingId])).rows[0];
  if (!r) throw new Error(`reading ${readingId} not found`);
  if (!['held', 'ready'].includes(r.status)) throw new Error(`reading ${readingId} is ${r.status}`);
  const finalData = data || r.data;
  await query(`UPDATE yearly_readings SET status = 'approved', data = $2, reviewer_note = $3, updated_at = NOW() WHERE id = $1`, [readingId, json(finalData), note]);
  const order = (await query('SELECT * FROM yearly_orders WHERE id = $1', [r.order_id])).rows[0];
  if (r.kind === 'personal_page') {
    const person = (await query('SELECT * FROM yearly_people WHERE id = $1', [r.person_id])).rows[0];
    await deliverPersonal(d, { order, person, readingId, data: finalData, brief: r.input, astroP: r.astro, technical: technicalMode({ premium: await isPremium(query, order.email) }) });
  } else {
    const rows = (await query('SELECT * FROM yearly_readings WHERE order_id = $1 AND person_id IS NULL', [r.order_id])).rows;
    if (rows.every((x) => ['ready', 'approved'].includes(x.status))) await deliverGroup(d, { order, rows });
  }
  const left = (await query(`SELECT COUNT(*)::int AS n FROM yearly_readings WHERE order_id = $1 AND status = 'held'`, [r.order_id])).rows[0].n;
  if (!left) await query(`UPDATE yearly_orders SET status = 'sent', updated_at = NOW() WHERE id = $1`, [r.order_id]);
  return { ok: true };
}

async function deliverPersonal(d, { order, person, readingId, data, brief, astroP, technical }) {
  const appUrl = process.env.APP_URL || '';
  const rendered = renderYearlyEmail({ data, brief: brief || buildBrief(person, astroP, { year: YEAR }), astroP, lang: order.lang, technical,
    upgradeUrl: appUrl ? `${appUrl}/premium?from=yearly` : '' });
  await d.send({ email: person?.email || order.email, name: person?.name }, rendered, { lang: order.lang, readingId: String(readingId) });
  await d.query(`UPDATE yearly_readings SET status = 'sent', sent_at = NOW(), updated_at = NOW() WHERE id = $1`, [readingId]);
}

async function deliverGroup(d, { order, rows }) {
  const one = (k) => rows.find((x) => x.kind === k)?.data || null;
  const months = rows.filter((x) => x.kind === 'family_month')
    .map((x) => ({ month: +String(x.job_key || x.key).split(':')[2], ...x.data })).sort((a, b) => a.month - b.month);
  const rendered = renderGroupEmail({ kind: order.group_kind, name: order.group_name, lang: order.lang,
    table: one('group_table'), connections: one('pair_connections'), superlatives: one('superlatives'), months });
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
