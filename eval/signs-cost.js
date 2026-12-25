#!/usr/bin/env node
/**
 * Cost and quality test for the public sign horoscopes. Runs the real writeEdition() with other models, efforts and editors.
 * Calls go through the Batch API (half price). Every answer is cached on disk, so a rerun pays only for what is new.
 *
 *   node eval/signs-cost.js <out dir> <edition,...> <arm,...> [--confirm]
 *
 * edition  lt-day | lt-tue | lt-week | lt-month | en-day | en-tue | en-week | en-month
 * arm      <writer>:<effort>[+<editor>:<full|patch>[:<effort>]], e.g. opus-5-5:medium+opus-5-5:full. Editor effort defaults to low.
 *          Arms with the same writer share its first draft, so their editors are compared on the same text.
 * Without --confirm nothing is sent. Costs in the output are list prices for direct calls; batch is half.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { client } from '../api/src/llm.js';
import { writeEdition, checkSign, checkIntro } from '../api/src/services/sign-horoscopes.js';
import { FIELDS } from '../api/src/prompts/signs.js';
import { spellAvailable } from '../api/src/prompts/rules.js';

const PRICE = { 'claude-opus-5-5': [4, 20], 'claude-opus-5-6': [4, 20], 'claude-sonnet-5-6': [2, 10], 'claude-haiku-5-5': [0.1, 0.5] };
const [dir, editionArg, armArg] = process.argv.slice(2);
const confirm = process.argv.includes('--confirm');
fs.mkdirSync(path.join(dir, 'calls'), { recursive: true });

const sky = JSON.parse(fs.readFileSync(new URL('../api/tests/fixtures/sky.json', import.meta.url)));
// an ordinary Tuesday, cut out of the saved week (the Sun entered Capricorn the day before)
const tue = {
  ...sky.week,
  start: '2026-12-22',
  end: '2026-12-22',
  days: sky.week.days.filter((d) => d.date === '2026-12-22'),
  events: sky.week.events.filter((e) => e.date === '2026-12-22'),
  planets: sky.week.planets.map((p) => (p.planet === 'Sun' ? { ...p, sign: 'Capricorn' } : p)),
};
const EDITIONS = Object.fromEntries(['lt', 'en'].flatMap((lang) => [
  [`${lang}-day`, { lang, cadence: 'daily', sky: sky.day }],
  [`${lang}-tue`, { lang, cadence: 'daily', sky: tue }],
  [`${lang}-week`, { lang, cadence: 'weekly', sky: sky.week }],
  [`${lang}-month`, { lang, cadence: 'monthly', sky: sky.month }],
]));

// ---------------------------------------------------------------- batch transport
let queue = [];
let timer;
let sent = 0;
const inFlight = new Map();
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

async function flush() {
  const jobs = queue;
  queue = [];
  try {
    const t0 = Date.now();
    const b = await client.messages.batches.create({ requests: jobs.map((j) => ({ custom_id: j.id, params: j.params })) });
    fs.appendFileSync(path.join(dir, 'batches.log'), `${b.id} ${jobs.map((j) => j.id).join(' ')}\n`);
    console.log(`batch ${b.id}: ${jobs.length} requests`);
    let s = b;
    while (s.processing_status !== 'ended') {
      await sleep(15000);
      s = await client.messages.batches.retrieve(b.id);
    }
    const seconds = Math.round((Date.now() - t0) / 1000);
    console.log(`batch ${b.id} ended after ${seconds} s`);
    for await (const r of await client.messages.batches.results(b.id)) {
      const j = jobs.find((x) => x.id === r.custom_id);
      if (r.result.type !== 'succeeded') {
        j.reject(new Error(`${r.result.type}: ${JSON.stringify(r.result.error || {})}`));
        continue;
      }
      const saved = { seconds, message: r.result.message };
      fs.writeFileSync(j.file, JSON.stringify(saved));
      j.resolve(saved);
    }
  } catch (e) {
    jobs.forEach((j) => j.reject(e));
  }
}

function call(params, tag) {
  const id = crypto.createHash('sha256').update(tag + JSON.stringify(params)).digest('hex').slice(0, 40);
  const file = path.join(dir, 'calls', `${id}.json`);
  if (fs.existsSync(file)) return Promise.resolve(JSON.parse(fs.readFileSync(file, 'utf8')));
  if (!confirm) return Promise.reject(new Error('dry run'));
  if (!inFlight.has(id)) {
    sent++;
    inFlight.set(id, new Promise((resolve, reject) => {
      queue.push({ id, file, params, resolve, reject });
      clearTimeout(timer);
      timer = setTimeout(flush, 3000);
    }));
  }
  return inFlight.get(id);
}

// ---------------------------------------------------------------- editor that returns only the changes
function swap(s, a, b) {
  if (!s.includes(a)) throw new Error(`editor prompt changed: ${a}`);
  return s.replace(a, b);
}
const str = { type: 'string' };
const patchSchema = (keys) => ({
  type: 'object',
  additionalProperties: false,
  required: ['changes'],
  properties: {
    changes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['sign', 'field', 'old', 'new'],
        properties: { sign: { ...str, enum: ['intro', ...keys] }, field: { ...str, enum: ['intro', ...FIELDS] }, old: str, new: str },
      },
    },
  },
});
const patchSystem = (s) => swap(
  swap(s, 'Jūsų darbas – grąžinti TĄ PATĮ JSON, pataisytą:', 'Jūsų darbas – grąžinti TIK PATAISYMUS (sąrašą „changes“), ne visą tekstą:'),
  'Atsakykite tik pataisytu JSON objektu pagal tą pačią schemą.',
  'Atsakykite tik JSON objektu su sąrašu „changes“. Kiekvienas įrašas: „sign“ ir „field“ – kur taisote (įžangai abu „intro“); „old“ – tiksli ištrauka iš to lauko, nukopijuota raidė į raidę, pakankamai ilga, kad lauke būtų vienintelė; „new“ – kuo ją pakeisti. Vienas įrašas – vienas pataisymas; ištraukos nesikerta. Ko taisyti nereikia, to neminėkite.',
);
function applyPatch(data, changes, stats) {
  const out = structuredClone(data);
  for (const c of changes) {
    const at = c.sign === 'intro' ? out : out.signs.find((x) => x.sign === c.sign);
    const f = c.sign === 'intro' ? 'intro' : c.field;
    if (typeof at?.[f] !== 'string' || !c.old || at[f].split(c.old).length !== 2) {
      stats.missed++;
      continue;
    }
    at[f] = at[f].replace(c.old, () => c.new);
    stats.applied++;
  }
  return out;
}

// ---------------------------------------------------------------- one arm on one edition
async function run(name, arm) {
  const ed = EDITIONS[name];
  const [w, e] = arm.split('+').map((x) => x.split(':'));
  const calls = [];
  const stats = { applied: 0, missed: 0 };
  const generate = async ({ role, system, user, schema, effort, maxTokens }) => {
    const editor = role === 'lt_editor';
    const patch = editor && e[1] === 'patch';
    const model = `claude-${editor ? e[0] : w[0]}`;
    const data = patch ? JSON.parse(user.slice(user.indexOf('TEKSTAS (JSON):\n') + 16)) : null;
    const params = {
      model,
      max_tokens: maxTokens,
      system: patch ? patchSystem(system) : system,
      messages: [{ role: 'user', content: user }],
      output_config: { format: { type: 'json_schema', schema: patch ? patchSchema(data.signs.map((x) => x.sign)) : schema }, effort: editor ? e[2] || effort : w[1] },
    };
    const { message: m, seconds } = await call(params, `${name}|${role}`);
    const u = m.usage;
    const [pi, po] = PRICE[model];
    const c = { role, model, in: u.input_tokens, out: u.output_tokens, thinking: u.output_tokens_details?.thinking_tokens ?? null, seconds,
      stop: m.stop_reason, usd: (u.input_tokens * pi + u.output_tokens * po) / 1e6, signs: schema.properties.signs.items.properties.sign.enum.length };
    calls.push(c);
    if (m.stop_reason !== 'end_turn') throw new Error(`stop_reason ${m.stop_reason}`);
    const parsed = JSON.parse(m.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
    if (patch) c.changes = parsed.changes;
    else c.data = parsed;
    return { data: patch ? applyPatch(data, parsed.changes, stats) : parsed, usage: u };
  };
  const total = () => calls.reduce((t, c) => t + c.usd, 0);
  try {
    const res = await writeEdition({ ...ed, generate });
    const warnings = {};
    for (const [key, d] of Object.entries(res.signs)) {
      for (const v of checkSign(d, { ...ed, key })) warnings[v.rule] = (warnings[v.rule] || 0) + 1;
    }
    return { edition: name, arm, usd: total(), calls, stats, held: res.held, warnings,
      introFindings: res.intro ? checkIntro(res.intro, ed).map((x) => x.rule) : ['missing'], intro: res.intro, signs: res.signs };
  } catch (err) {
    return { edition: name, arm, error: err.message, calls, usd: total() };
  }
}

console.log(`spelling dictionary: ${spellAvailable()}`);
const file = path.join(dir, 'results.json');
const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
await Promise.all(editionArg.split(',').flatMap((ed) => armArg.split(',').map(async (arm) => {
  const r = await run(ed, arm);
  if (r.error === 'dry run') {
    console.log(`would run ${ed} ${arm}`);
    return;
  }
  all[`${ed}|${arm}`] = r;
  fs.writeFileSync(file, JSON.stringify(all, null, 1));
  const c = r.calls.map((x) => `${x.role.slice(3)}(${x.signs}) ${x.in}/${x.out} think ${x.thinking}`).join('; ');
  console.log(`${ed} ${arm}: $${r.usd.toFixed(3)} ${r.error || ''} held ${Object.keys(r.held || {}).length} patch ${r.stats?.applied}/${r.stats?.missed} | ${c} | ${JSON.stringify(r.warnings)}`);
})));
const paid = fs.readdirSync(path.join(dir, 'calls')).reduce((t, f) => {
  const { message: m } = JSON.parse(fs.readFileSync(path.join(dir, 'calls', f), 'utf8'));
  const [pi, po] = PRICE[m.model] || [4, 20];
  return t + (m.usage.input_tokens * pi + m.usage.output_tokens * po) / 2e6;
}, 0);
console.log(`${sent} requests sent now; paid so far at batch price: $${paid.toFixed(2)}`);
