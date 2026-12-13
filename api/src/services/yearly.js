/**
 * Yearly (2027) orchestration — PLAN-2027 §2, §5–7, §12.
 *
 *   people → astro service (natal chart, yearly transits, day scores, pair connections)
 *          → prompt inputs (personalPage / groupTable / pairConnections / superlatives)
 *          → generateJSON (role `yearly_writer`, model overridable per call)
 *          → checkContent → { data, violations, usage }
 *
 * The pipeline is split so that the eval (eval/run.js) can reuse every step:
 *   fetchAstro()        network: astro service only; result is plain JSON (cacheable as a fixture)
 *   buildJobs()         pure: astro bundle → prompt jobs (no network)
 *   runJob()            network: one Claude call + automated checks (or a mock generator)
 *   generateYearly()    all of the above for the API.
 *
 * Person input: { id?, name, birth_date:'YYYY-MM-DD', birth_time?:'HH:MM', city?, lat?, lng?, tz?,
 *                 gender?:'m'|'f', lang?:'lt'|'en' }
 */
import config from '../config.js';
import {
  personalPage, groupTable, pairConnections, superlatives, groupLengths, isUnder18,
} from '../prompts/yearly.js';
import { checkContent, hasErrors } from '../prompts/rules.js';
import { lifePathNumber, personalYear } from './numerology.js';

export const YEAR = 2027;
const DEFAULT_LOC = { lat: 54.6872, lng: 25.2797, tz: 'Europe/Vilnius' }; // Vilnius
const LLM_ROLE = 'yearly_writer';

// ---------------------------------------------------------------------------
// Astro service
// ---------------------------------------------------------------------------
async function astroPost(astroUrl, path, body) {
  const res = await fetch(`${astroUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Astro service ${path} → ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

const personId = (p, i) => p.id || `${p.name}-${p.birth_date}-${i}`;
export const pairKey = (a, b) => [a, b].sort().join('|');

async function natalChart(astroUrl, p) {
  let { lat, lng, tz } = p;
  if ((lat == null || lng == null) && p.city) {
    const { geocodeCity } = await import('./geocode.js');
    const g = await geocodeCity(p.city).catch(() => null);
    if (g) {
      lat = g.lat;
      lng = g.lng;
      tz = tz || g.timezone;
    }
  }
  const [year, month, day] = p.birth_date.split('-').map(Number);
  const body = { name: p.name, year, month, day, lat: lat ?? DEFAULT_LOC.lat, lng: lng ?? DEFAULT_LOC.lng, tz: tz || DEFAULT_LOC.tz };
  if (p.birth_time) {
    const [h, m] = p.birth_time.split(':').map(Number);
    Object.assign(body, { hour: h, minute: m || 0, birth_time_known: true });
  } else {
    body.birth_time_known = false;
  }
  return (await astroPost(astroUrl, '/natal-chart', body)).chart;
}

/**
 * Compute everything the prompts need. Plain JSON — safe to cache (eval/fixtures/astro.json).
 * @param {object[]} people
 * @param {{astroUrl?:string, year?:number, pairs?:[string,string][]|'all', concurrency?:number}} opts
 *   pairs: list of [idA, idB] to compute ('all' = every pair among `people`).
 */
export async function fetchAstro(people, { astroUrl = config.astroUrl, year = YEAR, pairs = 'all', concurrency = 4 } = {}) {
  const ids = people.map(personId);
  const charts = {};
  const out = { year, generated_at: new Date().toISOString(), people: {}, pairs: {} };

  await mapLimit(people, concurrency, async (p, i) => {
    const id = ids[i];
    const chart = await natalChart(astroUrl, p);
    charts[id] = chart;
    const [tr, ds] = await Promise.all([
      astroPost(astroUrl, '/yearly-transits', { natal_chart: chart, year }),
      astroPost(astroUrl, '/day-scores', { natal_chart: chart, year, include_days: false }),
    ]);
    out.people[id] = {
      chart: {
        sun_sign: chart.sun_sign, moon_sign: chart.moon_sign, rising_sign: chart.rising_sign,
        birth_time_known: chart.birth_time_known,
      },
      transits: { events: tr.events, eclipses: tr.eclipses },
      day_scores: { best_month: ds.best_month, worst_month: ds.worst_month, year_score: ds.year_score,
        superlatives: ds.superlatives, months: ds.months },
    };
  });

  const pairList = pairs === 'all'
    ? ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b]))
    : pairs;
  await mapLimit(pairList, concurrency, async ([a, b]) => {
    const res = await astroPost(astroUrl, '/pair-connections', { chart_a: charts[a], chart_b: charts[b], year });
    out.pairs[pairKey(a, b)] = { a, b, synastry: res.synastry, topic_totals: res.topic_totals, events: res.events };
  });
  return out;
}

// ---------------------------------------------------------------------------
// Astro bundle → prompt inputs (pure)
// ---------------------------------------------------------------------------
function inYear(e, year) {
  const y = String(year);
  return (e.exact || []).some((d) => d.startsWith(y)) || ((e.start || '') <= `${y}-12-31` && (e.end || e.start || '') >= `${y}-01-01`);
}

/** astro event → shape understood by describeEvent (eclipse fields renamed). */
function adaptEvent(e) {
  if (e.type === 'eclipse') return { ...e, kind: e.eclipse_kind, sign: e.transit_sign };
  if (e.type === 'retrograde') return { ...e, sign: e.transit_sign };
  return e;
}

function numbersFor(birthDate, year) {
  const [y, m, d] = birthDate.split('-').map(Number);
  const lp = lifePathNumber(y, m, d);
  const py = personalYear(m, d, year);
  const lucky = [...new Set([py, lp, lp + py, d])].filter((n) => n > 0 && n <= 50).sort((a, b) => a - b);
  return { personal_year: py, life_path: lp, lucky_numbers: lucky };
}

/** Strongest in-year event of a pair, as a connection fact (non-romantic topics only). */
function pairConnection(pairData, nameOf, year) {
  const evs = (pairData?.events || []).filter((e) => inYear(e, year));
  if (!evs.length) return null;
  const e = evs.reduce((best, x) => (x.strength > best.strength ? x : best));
  const syn = (pairData.synastry || []).find((s) => s.tag === e.synastry);
  return {
    a: nameOf(pairData.a), b: nameOf(pairData.b), ids: [pairData.a, pairData.b],
    topic: e.topic, start: e.start, end: e.end, strength: e.strength,
    reason: syn ? { planet_a: syn.a_point, planet_b: syn.b_point, aspect: syn.aspect } : null,
  };
}

/**
 * Person prompt input (see prompts/yearly.js header).
 * @param {{maxEvents?:number, connections?:object[]}} opts  connections in describePair form with `with`.
 */
export function personInput(person, astroP, { year = YEAR, maxEvents = 12, connections = [] } = {}) {
  const hasTime = !!person.birth_time && astroP.chart.birth_time_known !== false;
  const events = (astroP.transits.events || [])
    .filter((e) => inYear(e, year))
    .sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0))
    .slice(0, maxEvents)
    .sort((a, b) => String(a.exact?.[0] || a.start).localeCompare(String(b.exact?.[0] || b.start)))
    .map(adaptEvent);
  return {
    name: person.name,
    birth_date: person.birth_date,
    gender: person.gender,
    has_birth_time: hasTime,
    sun_sign: astroP.chart.sun_sign,
    moon_sign: astroP.chart.moon_sign,
    rising_sign: hasTime ? astroP.chart.rising_sign : undefined,
    under18: isUnder18(person.birth_date),
    events,
    months: (astroP.day_scores.months || []).map(({ month, lucky_days, difficult_days, verdict, strongest_area }) =>
      ({ month, lucky_days, difficult_days, verdict, strongest_area })),
    numbers: numbersFor(person.birth_date, year),
    connections,
  };
}

/** Pick `count` connections (+spare) for a group: strongest first, varied topics and people. */
export function selectConnections(members, astro, { count, spare = 2, year = YEAR } = {}) {
  const nameOf = (id) => members.find((m) => m.id === id)?.name;
  const all = [];
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const c = pairConnection(astro.pairs[pairKey(members[i].id, members[j].id)], nameOf, year);
      if (c) all.push(c);
    }
  }
  all.sort((x, y) => y.strength - x.strength);
  const picked = [];
  const topics = new Map();
  const used = new Map();
  const want = Math.min(all.length, count + spare);
  while (picked.length < want) {
    let best = null, bestScore = -Infinity;
    for (const c of all) {
      if (picked.includes(c)) continue;
      const score = c.strength - 5 * (topics.get(c.topic) || 0) - 2 * ((used.get(c.a) || 0) + (used.get(c.b) || 0));
      if (score > bestScore) { best = c; bestScore = score; }
    }
    picked.push(best);
    topics.set(best.topic, (topics.get(best.topic) || 0) + 1);
    used.set(best.a, (used.get(best.a) || 0) + 1);
    used.set(best.b, (used.get(best.b) || 0) + 1);
  }
  return picked;
}

const sum = (xs) => xs.reduce((a, b) => a + b, 0);

/** Superlative candidates (always positive metrics), at most one per person when possible. */
export function superlativeCandidates(members, astro, { count, year = YEAR } = {}) {
  const pairTotals = (id, topic) => sum(Object.values(astro.pairs)
    .filter((p) => (p.a === id || p.b === id) && members.some((m) => m.id === (p.a === id ? p.b : p.a)))
    .map((p) => p.topic_totals?.[topic] || 0));
  const evWeight = (id, pred) => sum((astro.people[id].transits.events || [])
    .filter((e) => inYear(e, year) && pred(e)).map((e) => e.weight || 0));
  const area = (id, a) => sum(astro.people[id].day_scores.months.map((m) => m.area_means?.[a] || 0));
  const bestMonth = (id) => {
    const ds = astro.people[id].day_scores;
    return ds.months.find((m) => m.month === ds.best_month);
  };

  const metrics = [
    { metric: 'jupiter_boost', score: (id) => evWeight(id, (e) => e.transit_planet === 'Jupiter' && ['trine', 'sextile', 'conjunction'].includes(e.aspect)),
      extra: (id) => ({ dates: (astro.people[id].transits.events || []).filter((e) => e.transit_planet === 'Jupiter' && inYear(e, year) && ['trine', 'sextile', 'conjunction'].includes(e.aspect)).flatMap((e) => e.exact || []).filter((d) => d.startsWith(String(year))).slice(0, 2) }) },
    { metric: 'strongest_month', score: (id) => bestMonth(id)?.mean_score ?? 0,
      extra: (id) => ({ month: bestMonth(id)?.month, dates: (bestMonth(id)?.lucky_days || []).slice(0, 2) }) },
    { metric: 'money', score: (id) => area(id, 'money'), extra: (id) => ({ dates: [astro.people[id].day_scores.superlatives.best_money_day] }) },
    { metric: 'career', score: (id) => area(id, 'work'), extra: (id) => ({ dates: [astro.people[id].day_scores.superlatives.best_work_day] }) },
    { metric: 'harmony', score: (id) => pairTotals(id, 'harmony') },
    { metric: 'support', score: (id) => pairTotals(id, 'support') },
    { metric: 'most_travel', score: (id) => pairTotals(id, 'travel') },
    { metric: 'most_change', score: (id) => evWeight(id, (e) => e.type === 'eclipse' || ['Uranus', 'Pluto'].includes(e.transit_planet)) },
    { metric: 'energy', score: (id) => area(id, 'health'), extra: (id) => ({ dates: [astro.people[id].day_scores.superlatives.best_health_day] }) },
    { metric: 'love', adultOnly: true, score: (id) => area(id, 'love'), extra: (id) => ({ dates: [astro.people[id].day_scores.superlatives.best_love_day] }) },
  ];

  const want = Math.min(Math.max(count + 2, count), Math.max(members.length, count));
  const out = [];
  const usedPeople = new Set();
  const usedMetrics = new Set();
  // Round-robin: each metric's winner among not-yet-titled people; then allow repeats if needed.
  for (const allowRepeat of [false, true]) {
    for (const m of metrics) {
      if (out.length >= want) break;
      if (usedMetrics.has(m.metric)) continue;
      const ranked = members
        .filter((p) => !(m.adultOnly && isUnder18(p.birth_date)))
        .filter((p) => allowRepeat || !usedPeople.has(p.id))
        .map((p) => ({ p, s: m.score(p.id) }))
        .sort((a, b) => b.s - a.s);
      if (!ranked.length || !(ranked[0].s > 0)) continue;
      const { p, s } = ranked[0];
      out.push({ name: p.name, metric: m.metric, value: Math.round(s * 10) / 10, ...(m.extra ? m.extra(p.id) : {}),
        under18: isUnder18(p.birth_date) });
      usedPeople.add(p.id);
      usedMetrics.add(m.metric);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------
/**
 * A job = one Claude call: { key, kind, lang, subject, prompt:{system,user,schema,allowedDates}, input, check:{…}, meta }.
 */
export function personalJob(person, astro, { lang = 'lt', group = null, year = YEAR } = {}) {
  // "Tu ir tavo žmonės": up to 2 strongest connections from the person's group.
  let connections = [];
  let memberNames = [person.name];
  if (group?.members?.length > 1) {
    memberNames = group.members.map((m) => m.name);
    const nameOf = (id) => group.members.find((m) => m.id === id)?.name;
    connections = group.members.filter((m) => m.id !== person.id)
      .map((m) => pairConnection(astro.pairs[pairKey(person.id, m.id)], nameOf, year))
      .filter(Boolean)
      .sort((a, b) => b.strength - a.strength)
      .slice(0, 2)
      .map((c) => ({ ...c, with: c.a === person.name ? c.b : c.a }));
  }
  const input = personInput(person, astro.people[person.id], { year, connections });
  const prompt = personalPage({ lang, person: input, year });
  return {
    key: `personal:${person.id}:${lang}`, kind: 'personal_page', lang, subject: person.name,
    prompt, input,
    check: { lang, ageUnder18: input.under18, memberNames, allowedDates: prompt.allowedDates },
    meta: { person: summarizePerson(person, input), connections: connections.length },
  };
}

export function groupJobs(group, astro, { lang = 'lt', year = YEAR } = {}) {
  const { members } = group;
  const len = groupLengths(members.length);
  const names = members.map((m) => m.name);
  const minors = members.filter((m) => isUnder18(m.birth_date)).map((m) => m.name);
  const inputs = members.map((m) => personInput(m, astro.people[m.id], { year, maxEvents: 6 }));
  const jobs = [];

  const gt = groupTable({ lang, members: inputs, groupName: group.name || null, year });
  jobs.push({
    key: `group_table:${group.id}:${lang}`, kind: 'group_table', lang, subject: group.name || group.id, prompt: gt, input: inputs,
    check: { lang, ageUnder18: false, memberNames: names, allowedDates: gt.allowedDates, minors },
    meta: { group: group.id, members: members.map((m, i) => summarizePerson(m, inputs[i])), lengths: len },
  });

  if (len.connections > 0) {
    const conns = selectConnections(members, astro, { count: len.connections, year });
    const pc = pairConnections({ lang, connections: conns, count: Math.min(len.connections, conns.length), minorNames: minors });
    jobs.push({
      key: `pair_connections:${group.id}:${lang}`, kind: 'pair_connections', lang, subject: group.name || group.id, prompt: pc, input: conns,
      check: { lang, ageUnder18: false, memberNames: names, allowedDates: pc.allowedDates, minors },
      meta: { group: group.id, count: len.connections, candidates: conns.map(({ a, b, topic, start, end }) => ({ a, b, topic, start, end })) },
    });
  }

  if (members.length > 1) {
    const cands = superlativeCandidates(members, astro, { count: len.superlatives, year });
    const sp = superlatives({ lang, candidates: cands, count: Math.min(len.superlatives, cands.length), minorNames: minors });
    jobs.push({
      key: `superlatives:${group.id}:${lang}`, kind: 'superlatives', lang, subject: group.name || group.id, prompt: sp, input: cands,
      check: { lang, ageUnder18: false, memberNames: names, allowedDates: sp.allowedDates, minors },
      meta: { group: group.id, count: len.superlatives, candidates: cands.map(({ name, metric }) => ({ name, metric })) },
    });
  }
  return jobs;
}

function summarizePerson(p, input) {
  return {
    name: p.name, birth_date: p.birth_date, birth_time: p.birth_time || null,
    sun: input.sun_sign, moon: input.has_birth_time ? input.moon_sign : null, rising: input.rising_sign || null,
    under18: input.under18, personal_year: input.numbers.personal_year, gender: p.gender || null,
  };
}

/**
 * Checks for a model output. Adds structural checks on top of checkContent:
 * month count, key date count, member names, per-member minor rule.
 */
export function checkOutput(job, data) {
  const c = job.check;
  const v = checkContent(data, { lang: c.lang, ageUnder18: c.ageUnder18, memberNames: c.memberNames, allowedDates: c.allowedDates });
  const err = (rule, detail) => v.push({ rule, severity: 'error', match: '', detail });
  if (job.kind === 'personal_page') {
    if (data?.months?.length !== 12) err('structure', `months: ${data?.months?.length} (want 12)`);
    const kd = data?.key_dates?.length ?? 0;
    if (kd < 3 || kd > 5) err('structure', `key_dates: ${kd} (want 3–5)`);
    const w = wordCount(data);
    if (w < 300 || w > 520) v.push({ rule: 'length', severity: 'warning', match: '', detail: `${w} words (target 350–450)` });
  }
  if (job.kind === 'group_table') {
    const names = data?.members?.map((m) => m.name) || [];
    if (names.join('|') !== c.memberNames.join('|')) err('structure', `members ${names.join(', ')} ≠ ${c.memberNames.join(', ')}`);
    // minors: love check per member text
    for (const m of data?.members || []) {
      if (c.minors?.includes(m.name)) {
        for (const x of checkContent(m, { lang: c.lang, ageUnder18: true })) if (x.rule === 'minor_love_topic') v.push({ ...x, detail: `${x.detail} (${m.name})` });
      }
    }
    const W = job.meta.lengths.wordsPerPerson;
    for (const m of data?.members || []) {
      const w = wordCount(m.text);
      if (w < W * 0.7 || w > W * 1.3) v.push({ rule: 'length', severity: 'warning', match: m.name, detail: `${w} words (target ~${W})` });
    }
  }
  if (job.kind === 'superlatives' || job.kind === 'pair_connections') {
    const arr = data?.superlatives || data?.connections || [];
    const want = Math.min(job.meta.count, job.meta.candidates.length);
    if (arr.length !== want) err('structure', `${arr.length} items (want ${want})`);
  }
  return v;
}

export function wordCount(x) {
  const strs = [];
  const walk = (y, k) => {
    if (typeof y === 'string') { if (!['verdict', 'topic', 'date', 'name', 'a', 'b'].includes(k)) strs.push(y); }
    else if (Array.isArray(y)) y.forEach((z) => walk(z, k));
    else if (y && typeof y === 'object') Object.entries(y).forEach(([kk, z]) => walk(z, kk));
  };
  walk(x);
  return strs.join(' ').split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;
}

/**
 * Run one job: Claude call (or `generate` mock) + checks. Never throws: errors are returned.
 * @param {object} job
 * @param {{model?:string, effort?:string, maxTokens?:number, generate?:Function}} opts
 */
export async function runJob(job, { model, effort, maxTokens = 16000, generate } = {}) {
  const t0 = Date.now();
  const gen = generate || (await import('../llm.js')).generateJSON;
  try {
    const { system, user, schema } = job.prompt;
    const res = await gen({ role: LLM_ROLE, model, system, user, schema, effort, maxTokens });
    const violations = checkOutput(job, res.data);
    return {
      key: job.key, kind: job.kind, lang: job.lang, ok: true, data: res.data, usage: res.usage,
      model: res.model, requestedModel: res.requestedModel, fellBack: !!res.fellBack,
      violations, blocked: hasErrors(violations), words: wordCount(res.data), ms: Date.now() - t0,
    };
  } catch (e) {
    return {
      key: job.key, kind: job.kind, lang: job.lang, ok: false, error: `${e.name}: ${e.message}`,
      usage: e.usage || null, model: e.model || model || null, requestedModel: model || null,
      violations: [], blocked: true, ms: Date.now() - t0,
    };
  }
}

/**
 * Full pipeline for the API.
 * @param {{people:object[], groups?:{id?:string,name?:string,memberIds:string[]}[], lang?:string,
 *          model?:string, effort?:string, astroUrl?:string, astro?:object,
 *          products?:('personal'|'group')[], concurrency?:number, generate?:Function}} args
 *   astro: precomputed fetchAstro() result (skips the astro service); generate: test double for generateJSON.
 *   Without groups, all people form one group (when >1). products defaults to both.
 * @returns {Promise<{astro, results:object[], violations:object[], usage:object}>}
 */
export async function generateYearly({
  people, groups, lang = 'lt', model, effort, astroUrl, astro, products = ['personal', 'group'], concurrency = 4, generate,
} = {}) {
  const ps = people.map((p, i) => ({ ...p, id: personId(p, i) }));
  const gs = (groups?.length ? groups : (ps.length > 1 ? [{ id: 'group', memberIds: ps.map((p) => p.id) }] : []))
    .map((g, i) => ({ ...g, id: g.id || `group-${i}`, members: g.memberIds.map((id) => ps.find((p) => p.id === id)) }));
  const pairs = [...new Set(gs.flatMap((g) => g.members.flatMap((a, i) => g.members.slice(i + 1).map((b) => pairKey(a.id, b.id)))))]
    .map((k) => k.split('|'));
  astro = astro || await fetchAstro(ps, { astroUrl, pairs });

  const jobs = buildJobs({ people: ps, groups: gs, astro, langs: [lang], products });
  const results = await mapLimit(jobs, concurrency, (j) => runJob(j, { model, effort, generate }));
  return {
    astro,
    results,
    violations: results.flatMap((r) => r.violations.map((v) => ({ key: r.key, ...v }))),
    usage: sumUsage(results.map((r) => r.usage)),
  };
}

/** people/groups (with .members resolved) → jobs. Personal pages use each person's largest group. */
export function buildJobs({ people, groups = [], astro, langs = ['lt'], personalLangs = null, products = ['personal', 'group'] }) {
  const jobs = [];
  if (products.includes('personal')) {
    for (const p of people) {
      const g = groups.filter((x) => x.members.some((m) => m.id === p.id)).sort((a, b) => b.members.length - a.members.length)[0];
      for (const lang of personalLangs ? personalLangs(p) : langs) jobs.push(personalJob(p, astro, { lang, group: g }));
    }
  }
  if (products.includes('group')) {
    for (const g of groups) for (const lang of langs) jobs.push(...groupJobs(g, astro, { lang }));
  }
  return jobs;
}

export function sumUsage(list) {
  const t = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
  for (const u of list) if (u) for (const k of Object.keys(t)) t[k] += u[k] || 0;
  return t;
}

export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}
