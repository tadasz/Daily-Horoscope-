#!/usr/bin/env node
/**
 * What did the editor pass change? Compares each edited result's draft with its final text.
 *
 *   node eval/editor-diff.js eval/out/<run>      → writes <run>/editor-diff.md
 *
 * Per piece: words changed (word-level edit distance), check findings before → after,
 * and every changed sentence as "draft → edited".
 */
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: node eval/editor-diff.js eval/out/<run>'); process.exit(1); }
const { results } = JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8'));

const strings = (x, out = []) => {
  if (typeof x === 'string') out.push(x);
  else if (Array.isArray(x)) x.forEach((y) => strings(y, out));
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (!['date', 'key', 'group', 'month', 'topic', 'name', 'a', 'b'].includes(k)) strings(v, out);
  return out;
};
const words = (t) => t.match(/[\p{L}\d]+/gu) || [];
function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
const sentences = (t) => t.split(/(?<=[.!?…])\s+/).map((s) => s.trim()).filter(Boolean);
const count = (vs) => {
  const c = {};
  for (const v of vs || []) c[`${v.severity === 'error' ? 'E:' : ''}${v.rule}`] = (c[`${v.severity === 'error' ? 'E:' : ''}${v.rule}`] || 0) + 1;
  return Object.entries(c).sort().map(([k, n]) => `${k}×${n}`).join(', ') || '–';
};

const L = ['# What the editor pass changed', '', `Run: \`${path.basename(dir)}\`. Model shown as Y. Word changes = word-level edit distance ÷ draft words.`, ''];
const rows = [];
const details = [];
for (const r of results.filter((x) => x.edited)) {
  const a = strings(r.draft).join('\n');
  const b = strings(r.data).join('\n');
  const wa = words(a);
  const wb = words(b);
  const d = editDistance(wa, wb);
  const pct = Math.round((100 * d) / Math.max(1, wa.length));
  const e0 = (r.draft_violations || []).filter((v) => v.severity === 'error').length;
  const e1 = (r.violations || []).filter((v) => v.severity === 'error').length;
  const w0 = (r.draft_violations || []).length - e0;
  const w1 = (r.violations || []).length - e1;
  rows.push(`| ${r.key} | ${wa.length} → ${wb.length} | ${pct}% | ${e0} → ${e1} | ${w0} → ${w1} |`);
  const sa = new Set(sentences(a));
  const sb = sentences(b);
  const sbSet = new Set(sb);
  const removed = [...sa].filter((s) => !sbSet.has(s));
  const added = sb.filter((s) => !sa.has(s));
  details.push(`## ${r.key}`, '', `Findings before: ${count(r.draft_violations)}`, '', `Findings after: ${count(r.violations)}`, '');
  // pair changed sentences by order (good enough to read side by side)
  const n = Math.max(removed.length, added.length);
  for (let i = 0; i < n; i++) {
    details.push(`- ${removed[i] ? `~~${removed[i]}~~` : '(nauja)'}`, `  → ${added[i] || '(išmesta)'}`);
  }
  details.push('');
}
L.push('| Piece | Words | Words changed | Errors | Warnings |', '|---|---|---|---|---|', ...rows, '', ...details);
fs.writeFileSync(path.join(dir, 'editor-diff.md'), L.join('\n'));
console.log(rows.join('\n'));
console.log(`\nWrote ${path.join(dir, 'editor-diff.md')}`);
