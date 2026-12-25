#!/usr/bin/env node
/**
 * Summary of the signs-cost.js runs: the first pass of every setup (all 12 signs written once + edited), scored with the current checks.
 *   node eval/signs-cost-report.js <results.json,...> [out.json]
 */
import fs from 'node:fs';
import { checkSign } from '../api/src/services/sign-horoscopes.js';
import { FIELDS } from '../api/src/prompts/signs.js';

const sky = JSON.parse(fs.readFileSync(new URL('../api/tests/fixtures/sky.json', import.meta.url), 'utf8'));
const one = '2026-12-22';
const tue = { ...sky.week, start: one, end: one, days: sky.week.days.filter((d) => d.date === one), events: [], planets: sky.week.planets.map((p) => (p.planet === 'Sun' ? { ...p, sign: 'Capricorn' } : p)) };
const SKY = { day: ['daily', sky.day], tue: ['daily', tue], week: ['weekly', sky.week], month: ['monthly', sky.month] };
const PER_MONTH = { daily: 30.4, weekly: 4.35, monthly: 1 };

const rows = [];
for (const f of process.argv[2].split(',')) {
  for (const r of Object.values(JSON.parse(fs.readFileSync(f, 'utf8')))) {
    const w = r.calls.find((c) => c.role.endsWith('writer'));
    const e = r.calls.find((c) => c.role.endsWith('editor'));
    if (!w?.data) { console.log('no draft:', r.edition, r.arm, r.error); continue; }
    const data = structuredClone(e?.data || w.data);
    for (const c of e?.changes || []) {
      const at = c.sign === 'intro' ? data : data.signs.find((x) => x.sign === c.sign);
      const field = c.sign === 'intro' ? 'intro' : c.field;
      if (at?.[field]?.split(c.old).length === 2) at[field] = at[field].replace(c.old, () => c.new);
    }
    const [lang, p] = r.edition.split('-');
    const [cadence, s] = SKY[p];
    const errors = []; const warnings = {};
    for (const x of data.signs) {
      for (const v of checkSign(x, { lang, cadence, sky: s, key: x.sign })) {
        if (v.severity === 'error') errors.push(`${x.sign}: ${v.rule} ${v.match}`);
        else warnings[v.rule] = (warnings[v.rule] || 0) + 1;
      }
    }
    const edited = e ? w.data.signs.flatMap((x, i) => FIELDS.filter((k) => x[k] !== data.signs[i]?.[k])).length : null;
    const words = Math.round(data.signs.flatMap((x) => FIELDS.map((k) => x[k])).join(' ').split(/\s+/).length / 12);
    const usd = w.usd + (e?.usd || 0);
    rows.push({ edition: r.edition, arm: r.arm, usd, writer: { usd: w.usd, in: w.in, out: w.out, thinking: w.thinking }, editor: e && { usd: e.usd, in: e.in, out: e.out }, perMonth: usd * PER_MONTH[cadence],
      signs: data.signs.length, errors, warnings, edited, words, data, ranUsd: r.usd });
  }
}
rows.sort((a, b) => a.edition.localeCompare(b.edition) || b.usd - a.usd);
for (const r of rows) {
  console.log(`${r.edition.padEnd(9)} ${r.arm.padEnd(34)} $${r.usd.toFixed(3)} (writer ${r.writer.usd.toFixed(3)} out ${r.writer.out} think ${r.writer.thinking}; editor ${r.editor ? `${r.editor.usd.toFixed(3)} out ${r.editor.out}` : '-'}) words/sign ${r.words} fields edited ${r.edited} errors ${JSON.stringify(r.errors)} ${JSON.stringify(r.warnings)}`);
}
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(rows));
