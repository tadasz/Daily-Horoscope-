#!/usr/bin/env node
/**
 * Yearly (2027) model blind test — generation step. PLAN-2027 §11–12.
 *
 *   node eval/run.js [--models claude-opus-5-5,claude-sonnet-5-5,claude-haiku-5-5] [--lang lt,en]
 *                    [--dry-run] [--confirm] [--concurrency 4] [--effort medium] [--only personal_page,group_table]
 *
 * Without --dry-run or --confirm it only prints the cost estimate.
 * --dry-run: builds every prompt and runs the automated checks on mock output (no network).
 * --confirm: real Claude calls (needs ANTHROPIC_API_KEY or APIKEY).
 * Output: eval/out/<timestamp>/results.json → then `node eval/report.js`.
 *
 * Products per model:
 *   personal page for every fixture person in LT (if lt requested) + EN for people with "en": true (if en requested);
 *   group table + pair connections + superlatives for both fixture groups, in every requested language.
 * Astro data comes from eval/fixtures/astro.json (no astro service needed).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildJobs, runJob, mapLimit, sumUsage, checkOutput, bundleOverlap } from '../api/src/services/yearly.js';
import { formatDate } from '../api/src/i18n/astro-lt.js';

const here = path.dirname(fileURLToPath(import.meta.url));

// $ per 1M tokens (Anthropic first-party, cached 2026-11-03). Thinking tokens bill as output.
export const PRICES = {
  'claude-opus-5-5': { in: 4.0, out: 20.0, cacheRead: 0.2 },
  'claude-sonnet-5-5': { in: 2.0, out: 10.0, cacheRead: 0.1 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, cacheRead: 0.01 },
  'claude-opus-5': { in: 5.0, out: 25.0, cacheRead: 0.5 },
  'claude-sonnet-5': { in: 2.0, out: 10.0, cacheRead: 0.2 },
};

export function costOf(model, usage) {
  const p = PRICES[model];
  if (!p || !usage) return null;
  const cin = (usage.input_tokens || 0) * p.in + (usage.cache_creation_input_tokens || 0) * p.in * 1.25
    + (usage.cache_read_input_tokens || 0) * p.cacheRead;
  return (cin + (usage.output_tokens || 0) * p.out) / 1e6;
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const a = { models: 'claude-opus-5-5,claude-sonnet-5-5,claude-haiku-5-5', lang: 'lt,en', concurrency: 4, effort: 'medium',
    thinkingEst: 2500 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const val = () => argv[++i];
    if (k === '--models') a.models = val();
    else if (k === '--lang') a.lang = val();
    else if (k === '--dry-run') a.dryRun = true;
    else if (k === '--confirm') a.confirm = true;
    else if (k === '--concurrency') a.concurrency = +val();
    else if (k === '--effort') a.effort = val() || undefined;
    else if (k === '--only') a.only = val();
    else if (k === '--keys') a.keys = val();
    else if (k === '--editor') a.editor = true;
    else if (k === '--max-tokens') a.maxTokens = +val();
    else if (k === '--thinking-est') a.thinkingEst = +val();
    else if (k === '--out') a.out = val();
    else if (k === '--recheck') a.recheck = val();
    else if (k === '-h' || k === '--help') a.help = true;
    else throw new Error(`Unknown argument: ${k}`);
  }
  a.models = a.models.split(',').map((s) => s.trim()).filter(Boolean);
  a.langs = a.lang.split(',').map((s) => s.trim()).filter(Boolean);
  if (a.effort === 'default') a.effort = undefined;
  return a;
}

export function loadFixtures() {
  const { people, groups } = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/people.json'), 'utf8'));
  const astro = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/astro.json'), 'utf8'));
  const gs = groups.map((g) => ({ ...g, members: g.memberIds.map((id) => people.find((p) => p.id === id)) }));
  return { people, groups: gs, astro };
}

export function evalJobs({ langs, only, keys }) {
  const { people, groups, astro } = loadFixtures();
  let jobs = buildJobs({
    people, groups, astro, langs,
    personalLangs: (p) => [...(langs.includes('lt') ? ['lt'] : []), ...(langs.includes('en') && p.en ? ['en'] : [])],
  });
  if (only) {
    const set = new Set(only.split(','));
    jobs = jobs.filter((j) => set.has(j.kind));
  }
  if (keys) {
    const set = new Set(keys.split(','));
    jobs = jobs.filter((j) => set.has(j.key));
  }
  return { jobs, astro };
}

// ---------------------------------------------------------------------------
// Cost estimate (rough: chars→tokens; output = visible JSON + thinking allowance)
// ---------------------------------------------------------------------------
const tokensOf = (s, lang) => Math.ceil(String(s).length / (lang === 'lt' ? 3.0 : 3.8));

export function expectedWords(job) {
  switch (job.kind) {
    case 'personal_page': return 1200;
    case 'family_month': return 120;
    case 'group_table': return job.meta.lengths.introWords + job.meta.lengths.wordsPerPerson * job.meta.lengths.N + 15 * job.meta.lengths.N;
    case 'pair_connections': return Math.min(job.meta.count, job.meta.candidates.length) * 40;
    case 'superlatives': return Math.min(job.meta.count, job.meta.candidates.length) * 22;
    default: return 300;
  }
}

export function estimateJob(job, thinkingEst) {
  const input = tokensOf(job.prompt.system, job.lang) + tokensOf(job.prompt.user, job.lang) + tokensOf(JSON.stringify(job.prompt.schema), 'en') + 50;
  const visible = Math.ceil(expectedWords(job) * (job.lang === 'lt' ? 2.4 : 1.4)) + 150;
  return { input, output: visible + thinkingEst };
}

function printEstimate(jobs, models, thinkingEst) {
  const per = jobs.map((j) => estimateJob(j, thinkingEst));
  const tin = per.reduce((a, x) => a + x.input, 0);
  const tout = per.reduce((a, x) => a + x.output, 0);
  const byKind = {};
  for (const j of jobs) byKind[`${j.kind}/${j.lang}`] = (byKind[`${j.kind}/${j.lang}`] || 0) + 1;
  console.log(`\nJobs per model: ${jobs.length}  (${Object.entries(byKind).map(([k, n]) => `${k}×${n}`).join(', ')})`);
  console.log(`Estimated tokens per model: ~${(tin / 1000).toFixed(0)}k input, ~${(tout / 1000).toFixed(0)}k output (incl. ~${thinkingEst} thinking tokens/call)\n`);
  let total = 0;
  const rows = models.map((m) => {
    const c = costOf(m, { input_tokens: tin, output_tokens: tout });
    const hi = costOf(m, { input_tokens: tin, output_tokens: tout * 2 });
    total += c ?? 0;
    return [m, c == null ? 'unknown price' : `$${c.toFixed(2)}`, hi == null ? '' : `(≤ $${hi.toFixed(2)} if output doubles)`];
  });
  for (const r of rows) console.log(`  ${r[0].padEnd(22)} ${r[1].padStart(8)}  ${r[2]}`);
  console.log(`  ${'TOTAL'.padEnd(22)} ${`$${total.toFixed(2)}`.padStart(8)}\n`);
  return { jobsPerModel: jobs.length, inputTokens: tin, outputTokens: tout, usdTotal: +total.toFixed(4) };
}

// ---------------------------------------------------------------------------
// Mock generator for --dry-run: schema-shaped output built from the job's own data
// ---------------------------------------------------------------------------
const LT_SENT = [
  'Šie metai prasidės ramiai, bet greitai įsibėgės.', 'Jūsų drąsa atvers duris, kurias kiti laikė užrakintas.',
  'Nesivelkite į ginčus dėl smulkmenų.', 'Atsiras proga parodyti, ką mokate geriausiai.', 'Išlaidas skaičiuokite, bet nebijokite džiaugtis.',
  'Daugiau poilsio, mažiau skubos.', 'Senas draugas primins apie save.', 'Tai bus laikas planams, kurie seniai laukė eilės.',
];
const EN_SENT = [
  'This year starts quietly, then picks up speed.', 'Your courage opens doors others thought were locked.',
  'Skip the arguments over small stuff.', 'At work, a chance to show what you do best.', 'Count the money, but enjoy it too.',
  'More rest, less rush.', 'An old friend gets back in touch.', 'Time for the plans that have been waiting their turn.',
];

function mockText(words, lang, seed, date) {
  const S = lang === 'lt' ? LT_SENT : EN_SENT;
  const out = [];
  if (date) out.push(lang === 'lt' ? `${cap(formatDate(date, 'lt'))} bus jūsų diena.` : `${formatDate(date, 'en')} is your day.`);
  let i = seed;
  while (out.join(' ').split(/\s+/).length < words) out.push(S[i++ % S.length]);
  return out.join(' ');
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function mockGenerateFor(job, model) {
  return async ({ system, user }) => {
    const L = job.lang;
    const dates = job.prompt.allowedDates.filter((d) => d.startsWith('2027-'));
    const d = (i) => dates.length ? dates[(i * 7) % dates.length] : null;
    let data;
    if (job.kind === 'personal_page') {
      const b = job.input;
      const months = b.months.map((m, i) => ({
        month: m.month, fonas: m.fonas.length ? mockText(20, L, i + 3) : '',
        text: mockText(i % 3 === 0 ? 70 : 35, L, i, m.best_day?.date), why: '',
        best_day: { date: m.best_day?.date || null, text: mockText(5, L, i) },
      }));
      data = {
        headline: `${b.name}, ${mockText(8, L, 1)}`, glance: { word: 'aiškumas', strongest: 'darbas', careful: 'gegužę' },
        overview: mockText(110, L, 2),
        areas: ['love', 'work', 'health'].map((k, i) => ({ key: k, text: mockText(50, L, i + 4) })),
        months,
        key_days: ['work', 'heart', 'self', 'careful', 'work', 'self'].map((g, i) => ({ group: g, date: d(i), text: mockText(5, L, i) })),
        closing: mockText(60, L, 6), motto: mockText(4, L, 5),
      };
    } else if (job.kind === 'family_month') {
      data = { text: mockText(110, L, 1, job.prompt.allowedDates[0]) };
    } else if (job.kind === 'group_table') {
      const W = job.meta.lengths.wordsPerPerson;
      data = { title: mockText(5, L, 0), intro: mockText(48, L, 1),
        members: job.input.map((m, i) => ({ name: m.name, headline: mockText(7, L, i), text: mockText(W, L, i, d(i)), motto: mockText(4, L, i + 2) })) };
    } else if (job.kind === 'pair_connections') {
      data = { connections: job.input.slice(0, job.meta.count).map((c, i) => ({ a: c.a, b: c.b, topic: c.topic, text: mockText(33, L, i, c.start?.startsWith('2027') ? c.start : null) })) };
    } else {
      data = { superlatives: job.input.slice(0, job.meta.count).map((c, i) => ({ name: c.name, title: mockText(3, L, i), text: mockText(14, L, i) })) };
    }
    const outText = JSON.stringify(data);
    const usage = { input_tokens: tokensOf(system, L) + tokensOf(user, L), output_tokens: tokensOf(outText, L) + 1200,
      cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
    return { data, usage, model, requestedModel: model, fellBack: false };
  };
}

/** Bundle check: phrases and mottos shared between readings one family receives together (LT personal pages + family piece). */
export function addBundleChecks(results, jobs, models) {
  const { groups: fxGroups } = loadFixtures();
  for (const m of models) {
    for (const g of fxGroups) {
      const items = results.filter((r) => r.ok && r.model === m && r.key.endsWith(':lt')
        && ((r.key.startsWith('personal:') && g.memberIds.some((id) => r.key === `personal:${id}:lt`)) || (r.key.startsWith('family_month:') && r.key.includes(`:${g.id}:`))))
        .map((r) => ({ key: r.key, data: r.data, input: (() => { const j = jobs.find((x) => x.key === r.key); return j ? `${j.prompt.system}\n${j.prompt.user}` : ''; })() }));
      for (const [key, vs] of bundleOverlap(items)) {
        const r = results.find((x) => x.model === m && x.key === key);
        if (r) for (const v of vs) if (!r.violations.some((x) => x.rule === v.rule && x.match === v.match)) r.violations.push({ ...v, detail: `${v.detail} (group ${g.id})` });
      }
    }
  }
}

/** Re-run today's checks on a saved run (no API calls). Prints rule counts per model; writes results.recheck.json. */
function recheck(dir, args) {
  const saved = JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8'));
  const { jobs } = evalJobs({ langs: ['lt', 'en'] });
  const results = saved.results.map((r) => {
    const job = jobs.find((j) => j.key === r.key);
    return { ...r, violations: r.ok && job ? checkOutput(job, r.data) : r.violations };
  });
  const models = [...new Set(results.map((r) => r.model))];
  addBundleChecks(results, jobs, models);
  for (const m of models) {
    const counts = {};
    for (const r of results.filter((x) => x.model === m)) for (const v of r.violations) counts[`${v.severity === 'error' ? 'E' : 'w'} ${v.rule}`] = (counts[`${v.severity === 'error' ? 'E' : 'w'} ${v.rule}`] || 0) + 1;
    console.log(`\n${m}: ${Object.entries(counts).sort().map(([k, n]) => `${k}×${n}`).join(', ')}`);
  }
  fs.writeFileSync(path.join(dir, 'results.recheck.json'), JSON.stringify({ ...saved, results }, null, 1));
  console.log(`\nWrote ${path.join(dir, 'results.recheck.json')}`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 18).join('\n'));
    return;
  }
  if (args.recheck) return recheck(args.recheck, args);
  const { jobs, astro } = evalJobs(args);
  console.log(`Models: ${args.models.join(', ')} | langs: ${args.langs.join(', ')} | effort: ${args.effort ?? 'model default'} | concurrency: ${args.concurrency}`);
  const estimate = printEstimate(jobs, args.models, args.thinkingEst);

  if (!args.dryRun && !args.confirm) {
    console.log('Estimate only. Re-run with --confirm to make the calls, or --dry-run to test the pipeline offline.');
    return;
  }
  if (!args.dryRun && !(process.env.ANTHROPIC_API_KEY || process.env.APIKEY)) {
    console.error('No ANTHROPIC_API_KEY / APIKEY in the environment — cannot run live. (Use --dry-run to test offline.)');
    process.exit(2);
  }

  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + (args.dryRun ? '-dry' : '');
  const outDir = args.out || path.join(here, 'out', ts);
  fs.mkdirSync(outDir, { recursive: true });

  const tasks = args.models.flatMap((model) => jobs.map((job) => ({ model, job })));
  let done = 0;
  const t0 = Date.now();
  const results = await mapLimit(tasks, args.dryRun ? 8 : args.concurrency, async ({ model, job }) => {
    const r = await runJob(job, { model, effort: args.effort, editor: !!args.editor, maxTokens: args.maxTokens || 32000, generate: args.dryRun ? mockGenerateFor(job, model) : undefined });
    const cost = costOf(model, r.usage);
    done++;
    const vErr = r.violations.filter((v) => v.severity === 'error').length;
    const vWarn = r.violations.length - vErr;
    console.log(`[${String(done).padStart(3)}/${tasks.length}] ${model.padEnd(18)} ${job.key.padEnd(34)} ${r.ok ? 'ok ' : 'ERR'} `
      + `${String(r.words ?? '-').padStart(4)}w  err:${vErr} warn:${vWarn}  ${cost != null ? `$${cost.toFixed(4)}` : ''}${r.error ? `  ${r.error}` : ''}`);
    return { model, ...r, cost, served_model: r.model };
  });

  addBundleChecks(results, jobs, args.models);

  const byModel = {};
  for (const m of args.models) {
    const rs = results.filter((r) => r.model === m);
    const usage = sumUsage(rs.map((r) => r.usage));
    byModel[m] = {
      calls: rs.length, failed: rs.filter((r) => !r.ok).length, blocked: rs.filter((r) => r.blocked).length,
      errors: rs.reduce((a, r) => a + r.violations.filter((v) => v.severity === 'error').length, 0),
      warnings: rs.reduce((a, r) => a + r.violations.filter((v) => v.severity !== 'error').length, 0),
      usage, usd: +(costOf(m, usage) ?? 0).toFixed(4), fellBack: rs.filter((r) => r.fellBack).length,
    };
  }
  const out = {
    run: { id: ts, created_at: new Date().toISOString(), dryRun: !!args.dryRun, models: args.models, langs: args.langs,
      effort: args.effort ?? null, astro_generated_at: astro.generated_at, seconds: Math.round((Date.now() - t0) / 1000), estimate },
    jobs: jobs.map(({ key, kind, lang, subject, prompt, meta }) => ({ key, kind, lang, subject, meta,
      prompt: { system: prompt.system, user: prompt.user }, allowedDates: prompt.allowedDates })),
    results: results.map(({ model, key, ok, data, usage, served_model, requestedModel, fellBack, violations, blocked, words, ms, error, cost, draft, draft_violations, edited }) =>
      ({ model, key, ok, data, usage, served_model, requestedModel, fellBack, violations, blocked, words, ms, error, cost, draft, draft_violations, edited })),
    summary: byModel,
  };
  const file = path.join(outDir, 'results.json');
  fs.writeFileSync(file, JSON.stringify(out, null, 1));

  console.log('\nSummary:');
  for (const [m, s] of Object.entries(byModel)) {
    console.log(`  ${m.padEnd(22)} calls ${s.calls}, failed ${s.failed}, with errors ${s.blocked}, errors ${s.errors}, warnings ${s.warnings}, `
      + `${s.usage.input_tokens} in / ${s.usage.output_tokens} out tok, $${s.usd.toFixed(2)}${args.dryRun ? ' (mock usage)' : ''}`);
  }
  console.log(`\nSaved ${path.relative(process.cwd(), file)}\nNext: node eval/report.js ${path.relative(process.cwd(), outDir)}`);
  if (args.dryRun) {
    // Check the checks: a deliberately bad LT personal page must be flagged.
    const pj = jobs.find((j) => j.kind === 'personal_page' && j.lang === 'lt' && j.check.otherNames?.length > 0);
    if (pj) {
      const a = pj.check.memberNames[0], b = pj.check.otherNames[0];
      const bad = { headline: 'Lapkričio 31 d. tavo lucky day', glance: { word: '', strongest: '', careful: '' },
        overview: `Rugsėjį galima liga. ${a} ir ${b} pajus stiprią trauką. Saturnas trigonuoja jūsų Venerą. Gegužės 3 d. sukaksite daug. Pagal T3 temą. Rūkas praeina – kelias lieka.`,
        areas: [], months: [{ month: 1, fonas: '', text: 'Jus lydi tam tikras rūkas.', why: '', best_day: { date: '2027-01-02', text: '' } }],
        key_days: [], closing: '', motto: '' };
      const rules = new Set(checkOutput(pj, bad).map((v) => v.rule));
      const want = ['invalid_date', 'date_not_in_data', 'english_in_lt', 'banned_topic', 'romance_between_members', 'structure',
        'jargon', 'tu_form', 'calque', 'other_person', 'best_day', 'id_leak', 'copied_example'];
      const missing = want.filter((r) => !rules.has(r));
      console.log(`Checker self-test on a bad sample: ${missing.length ? `MISSING ${missing.join(', ')}` : `all ${want.length} rules fired`}`);
      if (missing.length) process.exit(1);
    }
    const failed = results.filter((r) => !r.ok);
    if (failed.length) { console.error(`Dry run: ${failed.length} job(s) failed`); process.exit(1); }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
