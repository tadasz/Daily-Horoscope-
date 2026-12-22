#!/usr/bin/env node
/**
 * Live smoke test of the PRODUCT path: one fixture group → processOrder() (writer + LT editor, retry once,
 * hold) → rendered emails written to files. In-memory DB, no Postgres; emails are NOT sent.
 *
 *   node eval/live-order.js --group seima4            # prints the plan and cost estimate only
 *   node eval/live-order.js --group seima4 --confirm  # real model calls → eval/out/<ts>-order-<group>/
 *   node eval/live-order.js --group seima4 --kinds family_month --confirm   # only the 12 group months
 *
 * Output: emails/*.html|txt, readings.json (status, attempts, violations, draft + final), summary.json,
 *         family-months.md (the 12 group months in reader format + phrases repeated between months).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { processOrder, FAMILY_MONTHS } from '../api/src/services/yearly-orders.js';
import { bundleOverlap } from '../api/src/services/yearly.js';
import { costOf } from './run.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const groupId = args[args.indexOf('--group') + 1] || 'seima4';
const confirm = args.includes('--confirm');
const kinds = args.includes('--kinds') ? args[args.indexOf('--kinds') + 1].split(',') : null; // e.g. family_month
const fx = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/people.json'), 'utf8'));
const astro = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/astro.json'), 'utf8'));
const g = fx.groups.find((x) => x.id === groupId);
if (!g) throw new Error(`no fixture group ${groupId}`);
const kind = /šeim|seim/i.test(`${g.id} ${g.name}`) ? 'family' : 'friends';
const members = g.memberIds.map((id) => fx.people.find((p) => p.id === id));

const n = members.length;
// months carry the months already written (more input, also for the editor): ≈ $0.10 each (live 2026-12-15: $1.17 for 12)
const est = kinds ? (kinds.includes('family_month') ? FAMILY_MONTHS.length * 0.10 : 0) + (kinds.includes('personal_page') ? n * 0.46 : 0)
  : n * 0.46 + (kind === 'family' ? 0.22 : 0.40) + FAMILY_MONTHS.length * 0.10;
console.log(`Order: ${g.name} (${kind}), ${n} people, ${FAMILY_MONTHS.length} group months, LT${kinds ? `, only: ${kinds.join(', ')}` : ''}.`);
console.log(`Estimated cost ≈ $${est.toFixed(2)} (a retry can at most double one reading). Emails are written to files, not sent.`);
if (!confirm) { console.log('Add --confirm to run.'); process.exit(0); }

// in-memory tables
const order = { id: `order-${groupId}`, email: 'creator@example.invalid', lang: 'lt', group_kind: kind, group_name: g.name === 'Šeima' ? null : g.name, status: 'pending',
  share_code: 'eval', ref_code: 'eval' };
const people = members.map((p, i) => ({ id: p.id, order_id: order.id, position: i, name: p.name, gender: p.gender, birth_date: p.birth_date,
  birth_time_mode: p.birth_time ? 'exact' : 'unknown', birth_time: p.birth_time || null, birth_place: p.city || null, country: p.country || 'LT', email: null }));
const readings = [];
async function query(sql, params = []) {
  const s = sql.replace(/\s+/g, ' ').trim();
  if (s.startsWith('SELECT * FROM yearly_orders WHERE id')) return { rows: [order] };
  if (s.startsWith('SELECT * FROM yearly_people WHERE order_id')) return { rows: people };
  if (s.startsWith('UPDATE yearly_orders SET status = $2')) { order.status = params[1]; return { rows: [] }; }
  if (s.startsWith('UPDATE yearly_orders SET usage = $2')) { order.usage = JSON.parse(params[1]); return { rows: [] }; }
  if (s.startsWith('SELECT * FROM yearly_readings WHERE order_id')) return { rows: readings.map((r) => ({ ...r })) };
  if (s.startsWith("UPDATE yearly_orders SET status = 'generating'")) { order.status = 'generating'; return { rows: [] }; }
  if (s.startsWith("UPDATE yearly_orders SET status = 'failed'")) { order.status = 'failed'; order.error = params[1]; return { rows: [] }; }
  if (s.startsWith('INSERT INTO yearly_readings')) {
    const [, person_id, job_key, kind_, lang, status, attempts, data, draft, violations, draft_violations, history, input, astroP, error, model, usage] = params;
    const row = { id: `r${readings.length + 1}`, person_id, job_key, kind: kind_, lang, status, attempts, data: JSON.parse(data), draft: JSON.parse(draft),
      violations: JSON.parse(violations), draft_violations: JSON.parse(draft_violations), history: JSON.parse(history), error, model, usage: JSON.parse(usage),
      input: JSON.parse(input), astro: JSON.parse(astroP) };
    readings.push(row);
    return { rows: [row] };
  }
  if (s.startsWith("UPDATE yearly_readings SET status = 'sent'")) { readings.find((r) => r.id === params[0]).status = 'sent'; return { rows: [] }; }
  if (s.startsWith('SELECT premium FROM users')) return { rows: [] };
  throw new Error(`live-order: unexpected SQL ${s.slice(0, 80)}`);
}

const stamp = new Date().toISOString().replace(/:/g, '-').slice(0, 19);
const dir = path.join(here, 'out', `${stamp}-order-${groupId}`);
fs.mkdirSync(path.join(dir, 'emails'), { recursive: true });
let mailNo = 0;
async function send(to, rendered) {
  const base = `${String(++mailNo).padStart(2, '0')}-${rendered.subject.replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '')}`;
  fs.writeFileSync(path.join(dir, 'emails', `${base}.html`), rendered.html);
  fs.writeFileSync(path.join(dir, 'emails', `${base}.txt`), `To: ${to.email}\nSubject: ${rendered.subject}\n\n${rendered.text}\n`);
}

const t0 = Date.now();
process.env.YEARLY_TECHNICAL_APPENDIX ||= 'full';
const res = await processOrder(order.id, { query, send, astro, kinds });
const ms = Date.now() - t0;

const costs = readings.map((r) => ({ key: r.job_key, status: r.status, attempts: r.attempts, usd: costOf(r.model, r.usage) ?? costOf('claude-opus-5-5', r.usage) }));
const total = costs.reduce((s, c) => s + (c.usd || 0), 0);
const months = readings.filter((r) => r.kind === 'family_month').sort((a, b) => +a.job_key.split(':')[2] - +b.job_key.split(':')[2]);
const overlap = bundleOverlap(months.map((r) => ({ key: r.job_key, data: r.data })));
const MON = ['Sausis', 'Vasaris', 'Kovas', 'Balandis', 'Gegužė', 'Birželis', 'Liepa', 'Rugpjūtis', 'Rugsėjis', 'Spalis', 'Lapkritis', 'Gruodis'];
const md = [`# ${g.name}: 12 šeimos mėnesių (gyvas užsakymas ${stamp})`, ''];
for (const r of months) md.push(`## ${MON[+r.job_key.split(':')[2] - 1]}`, '', r.data?.text || '(nėra)', '');
md.push('## Frazės, pasikartojančios tarp mėnesių (6 žodžių sekos)', '');
for (const [k, vs] of overlap) for (const v of vs) md.push(`- ${k.split(':')[2]} mėn.: ${v.detail.replace(/family_month:[^:]+:(\d+):lt/, '$1 mėn.')} – „${v.match}“`);
if (!overlap.size) md.push('- nėra');
fs.writeFileSync(path.join(dir, 'family-months.md'), md.join('\n'));
fs.writeFileSync(path.join(dir, 'readings.json'), JSON.stringify(readings.map(({ input, astro: _a, ...r }) => r), null, 1));
const summary = { group: groupId, kind, order_status: order.status, result: res, seconds: Math.round(ms / 1000), usd: +total.toFixed(4), costs,
  errors: readings.flatMap((r) => r.violations.filter((v) => v.severity === 'error').map((v) => ({ key: r.job_key, ...v }))),
  warnings_by_rule: readings.flatMap((r) => r.violations.filter((v) => v.severity === 'warning')).reduce((m, v) => ({ ...m, [v.rule]: (m[v.rule] || 0) + 1 }), {}),
  month_overlaps: [...overlap.values()].flat().length, emails: mailNo };
fs.writeFileSync(path.join(dir, 'summary.json'), JSON.stringify(summary, null, 1));
console.log(JSON.stringify({ ...summary, costs: undefined }, null, 1));
console.log(`Wrote ${dir}`);
