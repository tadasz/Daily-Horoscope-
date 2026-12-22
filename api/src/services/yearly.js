/**
 * Yearly (2027) orchestration — PLAN-2027 §2, §5–7, §12.
 *
 *   people → astro service (natal chart, yearly transits, day scores, pair connections)
 *          → plain-language brief (yearly-brief.js: themes, computed ages, weekdays, holidays)
 *          → prompt inputs (personalPage / familyMonth / groupTable / pairConnections / superlatives)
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
  personalPage, groupTable, pairConnections, superlatives, groupLengths, isUnder18, familyMonth, editorPass, vocativeLT,
} from '../prompts/yearly.js';
import { checkContent, checkStyle, checkWhy, nameTypos, extractDates, hasErrors, checkGrammarLT, checkMottoLT, similarMottos, checkGenderLT } from '../prompts/rules.js';
import { buildBrief, ageInfo, holidays, appendix, IDIOMS_LT, defaultIdiom, VERDICT_LT as VERDICT_LT_, VERDICT_EN as VERDICT_EN_ } from './yearly-brief.js';
import { formatDate, formatRange, MONTHS_LT, MONTHS_EN as MONTHS_EN_ } from '../i18n/astro-lt.js';

const MONTHS_LT_NOM = MONTHS_LT.nom;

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

/** Age band of a person (infant / child / teen / adult / senior) in `year`. */
const bandOf = (p, year) => ageInfo(p.birth_date, year).band;
const isChild = (p, year) => ['infant', 'child'].includes(bandOf(p, year));

/** Pick `count` connections (+spare) for a group: strongest first, varied topics and people.
 *  Rules: at most one "conflict" pair; never a conflict pair with a child under 12. */
export function selectConnections(members, astro, { count, spare = 2, year = YEAR } = {}) {
  const nameOf = (id) => members.find((m) => m.id === id)?.name;
  const byId = (id) => members.find((m) => m.id === id);
  const all = [];
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const c = pairConnection(astro.pairs[pairKey(members[i].id, members[j].id)], nameOf, year);
      if (!c) continue;
      if (c.topic === 'conflict' && (isChild(members[i], year) || isChild(members[j], year))) continue;
      all.push(c);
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
      if (c.topic === 'conflict' && (topics.get('conflict') || 0) >= 1) continue;
      const score = c.strength - 5 * (topics.get(c.topic) || 0) - 2 * ((used.get(c.a) || 0) + (used.get(c.b) || 0));
      if (score > bestScore) { best = c; bestScore = score; }
    }
    if (!best) break;
    picked.push(best);
    topics.set(best.topic, (topics.get(best.topic) || 0) + 1);
    used.set(best.a, (used.get(best.a) || 0) + 1);
    used.set(best.b, (used.get(best.b) || 0) + 1);
  }
  void byId;
  return picked;
}

const sum = (xs) => xs.reduce((a, b) => a + b, 0);

/** Superlative candidates (always positive metrics): one per person — everyone gets a title. */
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
    { metric: 'jupiter_boost', score: (id) => evWeight(id, (e) => e.transit_planet === 'Jupiter' && ['trine', 'sextile', 'conjunction'].includes(e.aspect)) },
    { metric: 'strongest_month', score: (id) => bestMonth(id)?.mean_score ?? 0,
      extra: (id) => ({ month: bestMonth(id)?.month, dates: (bestMonth(id)?.lucky_days || []).slice(0, 1) }) },
    { metric: 'money', score: (id) => area(id, 'money'), extra: (id) => ({ dates: [astro.people[id].day_scores.superlatives.best_money_day] }) },
    { metric: 'career', score: (id) => area(id, 'work'), extra: (id) => ({ dates: [astro.people[id].day_scores.superlatives.best_work_day] }) },
    { metric: 'harmony', score: (id) => pairTotals(id, 'harmony') },
    { metric: 'support', score: (id) => pairTotals(id, 'support') },
    { metric: 'most_travel', score: (id) => pairTotals(id, 'travel') },
    { metric: 'most_change', score: (id) => evWeight(id, (e) => e.type === 'eclipse' || ['Uranus', 'Pluto'].includes(e.transit_planet)) },
    { metric: 'energy', score: (id) => area(id, 'health'), extra: (id) => ({ dates: [astro.people[id].day_scores.superlatives.best_health_day] }) },
    { metric: 'love', adultOnly: true, score: (id) => area(id, 'love'), extra: (id) => ({ dates: [astro.people[id].day_scores.superlatives.best_love_day] }) },
  ];

  const out = [];
  const usedMetrics = new Set();
  // babies always get the "smiles" title; everyone else: best still-unused metric for them (greedy by score)
  const rest = [];
  for (const p of members) {
    if (bandOf(p, year) === 'infant') out.push({ name: p.name, metric: 'smiles', under18: true });
    else rest.push(p);
  }
  const pairs = [];
  for (const p of rest) {
    for (const m of metrics) {
      if (m.adultOnly && isUnder18(p.birth_date)) continue;
      // money/career titles are not for children
      if (['money', 'career'].includes(m.metric) && isChild(p, year)) continue;
      pairs.push({ p, m, s: m.score(p.id) });
    }
  }
  pairs.sort((x, y) => y.s - x.s);
  const titled = new Set();
  for (const { p, m, s } of pairs) {
    if (titled.has(p.id) || usedMetrics.has(m.metric) || !(s > 0)) continue;
    const metric = m.metric === 'love' && bandOf(p, year) === 'senior' ? 'family_warmth' : m.metric;
    out.push({ name: p.name, metric, value: Math.round(s * 10) / 10, ...(m.extra ? m.extra(p.id) : {}), under18: isUnder18(p.birth_date) });
    titled.add(p.id);
    usedMetrics.add(m.metric);
  }
  // anyone left without a title gets their strongest month
  for (const p of rest) {
    if (titled.has(p.id)) continue;
    const bm = bestMonth(p.id);
    out.push({ name: p.name, metric: 'strongest_month', month: bm?.month, dates: (bm?.lucky_days || []).slice(0, 1), under18: isUnder18(p.birth_date) });
  }
  const order = new Map(members.map((m, i) => [m.name, i]));
  return out.sort((a, b) => order.get(a.name) - order.get(b.name)).slice(0, Math.max(count, members.length));
}

// ---------------------------------------------------------------------------
// Family month facts (rulebook §6: built from overlaps)
// ---------------------------------------------------------------------------
// "travel" windows are 2–3-day signals that two people enjoy new things together – not a prediction of a trip
const TOPIC_LT = { money: 'bendri pinigai', work: 'bendri darbai', conflict: 'trintis', harmony: 'sutarimas',
  travel: 'nauji įspūdiai kartu (pvz., nauja vieta, paroda, iškyla netoli namų – ne kelionė ir ne išvykimas)', support: 'parama' };
const TOPIC_EN = { money: 'shared money', work: 'shared work', conflict: 'friction', harmony: 'harmony',
  travel: 'new experiences together (an outing near home – not a trip)', support: 'support' };
const HOME_LT = 'laikas kartu namuose (šventės – niekur nevažiuokite)';
const HOME_EN = 'time together at home (holidays – no trips)';

/**
 * Days families spend at home: Kūčios–Christmas, New Year's Eve–New Year, Easter (±1 day).
 * No trip or departure may be suggested on these days.
 */
export function homeHolidayDays(year = YEAR, country = 'LT') {
  const names = new Set(['Kūčios', 'Kalėdos', 'Antroji Kalėdų diena', 'Senųjų metų vakaras', 'Naujieji metai', 'Velykos', 'Antroji Velykų diena']);
  const days = new Set();
  const shift = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
  for (const h of holidays(year, country)) if (names.has(h.lt)) for (const n of [-1, 0, 1]) days.add(shift(h.date, n));
  return days;
}
const TRAVEL_LT = /(?<![\p{L}])(?:iš|nu|pa)?(?:vyk\p{L}*|važiuo\p{L}*|važiav\p{L}*|važiuos\p{L}*)|(?<![\p{L}])kelion\p{L}*|(?<![\p{L}])keliau\p{L}*|(?<![\p{L}])išvyk\p{L}*/giu;
const HOLIDAY_WORDS_LT = /(?<![\p{L}])(?:kūči\p{L}*|kalėd\p{L}*|velyk\p{L}*|naujuos\p{L}* met\p{L}*|naujųjų\p{L}*)/iu;

/** A trip or departure suggested on a home holiday (Tomas and Matas „išvyks“ Dec 22–24). */
export function holidayTrips(text, { year = YEAR, lang = 'lt' } = {}) {
  if (lang !== 'lt') return [];
  const home = homeHolidayDays(year);
  const v = [];
  // do not split after the date abbreviation "d." ("gruodžio 22–24 d. jiedu išvyks")
  for (const snt of String(text ?? '').split(/(?<!(?:\s|^)(?:d|m|g|t|pvz|val|mln|tūkst)\.)(?<=[.!?…])\s+|\n+/u)) {
    const travel = snt.match(TRAVEL_LT);
    if (!travel) continue;
    // "tikrinkite kelionių bilietus" etc. without a date or a holiday is not a trip suggestion;
    // every day the sentence names; a range "gruodžio 22–24 d." counts all days in it
    const found = extractDates(snt, lang);
    const dates = [];
    found.forEach((d, i) => {
      const iso = `${d.year || year}-${d.md}`;
      dates.push(iso);
      const nx = found[i + 1];
      if (nx && nx.raw === d.raw && /[–—-]/.test(d.raw) && nx.md.slice(0, 2) === d.md.slice(0, 2)) {
        for (let k = +d.md.slice(3) + 1; k < +nx.md.slice(3); k++) dates.push(`${d.year || year}-${d.md.slice(0, 3)}${String(k).padStart(2, '0')}`);
      }
    });
    const onHoliday = dates.some((d) => home.has(d)) || HOLIDAY_WORDS_LT.test(snt);
    if (onHoliday && !/(?<![\p{L}])(?:grįž|parvyk|parvažiuo|sugrįž)\p{L}*/iu.test(snt.replace(travel[0], ''))) {
      v.push({ rule: 'holiday_trip', severity: 'error', match: travel[0], sentence: snt, detail: 'a trip or departure suggested on Kūčios/Christmas/New Year/Easter – families are at home; suggest time together at home instead' });
    }
  }
  return v;
}

const clipY = (d, year) => (!d ? d : d < `${year}-01-01` ? `${year}-01-01` : d > `${year}-12-31` ? `${year}-12-31` : d);


/**
 * Pair windows (2–3-day Sun triggers) recur every few months, so the same pair + topic would come back in many
 * family months ("Gintarė su Matu leisis į kelionę" in January, May and July). Each pair + topic is used once a year:
 * windows are taken in date order, a month holds at most `perMonth` of them (strongest first on the same day), and a
 * window that does not fit waits for that pair's next window. A window belongs to the month it starts in.
 * @returns {Map<number, {a,b,topic,start,end,strength,child}[]>} month → links
 */
export function pairWindowsByMonth(members, astro, year = YEAR, { perMonth = 2 } = {}) {
  const all = [];
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const pd = astro.pairs[pairKey(members[i].id, members[j].id)];
      const child = isChild(members[i], year) || isChild(members[j], year);
      for (const e of pd?.events || []) {
        const st = [e.start, e.end].filter((d) => d && d.startsWith(String(year))).sort()[0];
        if (!st) continue;
        const topic = child && e.topic === 'conflict' ? 'support' : e.topic;
        all.push({ a: members[i].name, b: members[j].name, topic, start: e.start, end: e.end, strength: e.strength || 0, child, st, month: +st.slice(5, 7) });
      }
    }
  }
  all.sort((x, y) => x.st.localeCompare(y.st) || y.strength - x.strength);
  const used = new Set();
  const out = new Map();
  for (const x of all) {
    const k = `${x.a}|${x.b}|${x.topic}`;
    if (used.has(k)) continue;
    const list = out.get(x.month) || [];
    if (list.length >= perMonth) continue;
    used.add(k);
    const { st, month, ...link } = x;
    out.set(x.month, [...list, link]);
  }
  return out;
}
export function familyMonthFacts(members, briefs, astro, month, { lang = 'lt', year = YEAR } = {}) {
  const lt = lang === 'lt';
  const mm = String(month).padStart(2, '0');
  const inMonth = (d) => d && d.startsWith(`${year}-${mm}`);
  const L = [];
  const dates = new Set();
  const mName = lt ? MONTHS_LT_NOM[month - 1] : MONTHS_EN_[month - 1];
  L.push(lt ? `NARIAI: ${members.map((m) => m.name).join(', ')}. Mėnuo: ${mName}.` : `MEMBERS: ${members.map((m) => m.name).join(', ')}. Month: ${mName}.`);

  L.push(lt ? '\nNARIAI ŠĮ MĖNESĮ:' : '\nMEMBERS THIS MONTH:');
  const scores = [];
  members.forEach((p, i) => {
    const b = briefs[i];
    const m = b.months.find((x) => x.month === month);
    if (!m) return;
    scores.push({ name: p.name, score: m.score, band: b.age.band });
    const parts = [`${p.name} (${b.age.band}${b.age.band === 'infant' ? (lt ? ', mažylis' : ', baby') : ''})`];
    parts.push(lt ? VERDICT_LT_[m.verdict] : VERDICT_EN_[m.verdict]);
    if (m.strongest_label) parts.push(`${lt ? 'stipriausia' : 'strongest'}: ${m.strongest_label[lt ? 0 : 1]}`);
    const themes = b.periods.filter((x) => m.active.includes(x.key)).slice(0, 2).map((x) => (lt ? x.theme_lt : x.theme_en));
    if (themes.length) parts.push(`${lt ? 'nuotaika' : 'mood'}: ${themes.join('; ')}`);
    if (m.best_day) { parts.push(`${lt ? 'gera diena' : 'good day'} ${formatDate(m.best_day.date, lang)}`); dates.add(m.best_day.date); }
    if (m.birthday) { parts.push(`${lt ? 'GIMTADIENIS' : 'BIRTHDAY'} ${formatDate(m.birthday.date, lang)} (${lt ? `sueis ${m.birthday.age}` : `turns ${m.birthday.age}`})`); dates.add(m.birthday.date); }
    L.push(`- ${parts.join('; ')}`);
  });

  // shared good days: lucky for ≥2 members
  const luckyCount = new Map();
  briefs.forEach((b) => b.months.find((x) => x.month === month)?.lucky_days.forEach((d) => luckyCount.set(d, (luckyCount.get(d) || []).concat(b.name))));
  const sharedLucky = [...luckyCount.entries()].filter(([, ns]) => ns.length >= 2);
  if (sharedLucky.length) {
    L.push(lt ? '\nBENDROS GEROS DIENOS:' : '\nSHARED GOOD DAYS:');
    sharedLucky.forEach(([d, ns]) => { L.push(`- ${formatDate(d, lang)}: ${ns.join(', ')}`); dates.add(d); });
  }

  // events shared by everyone (once per bundle)
  const sharedMap = new Map();
  briefs.forEach((b) => b.shared_periods.forEach((x) => {
    if (x.passes.some((ps) => ps.start <= `${year}-${mm}-31` && ps.end >= `${year}-${mm}-01`)) sharedMap.set(`${x.planet}|${x.start}`, x);
  }));
  if (sharedMap.size) {
    L.push(lt ? '\nBENDRI VISIEMS (paminėkite tik čia, vieną kartą):' : '\nSHARED BY EVERYONE (mention only here, once):');
    [...sharedMap.values()].forEach((x) => { L.push(`- ${lt ? x.theme_lt : x.theme_en}: ${formatRange(clipY(x.start, year), clipY(x.end, year), lang)}`); dates.add(clipY(x.start, year)); dates.add(clipY(x.end, year)); });
  }

  // holidays
  const hol = holidays(year).filter((h) => inMonth(h.date));
  if (hol.length) {
    L.push(`\n${lt ? 'ŠVENTĖS' : 'HOLIDAYS'}: ${hol.map((h) => `${lt ? h.lt : h.en} (${formatDate(h.date, lang)})`).join(', ')}`);
    hol.forEach((h) => dates.add(h.date));
  }

  // pair links this month: each pair + topic once a year, spread over the year (see pairWindowsByMonth)
  const links = pairWindowsByMonth(members, astro, year).get(month) || [];
  links.sort((x, y) => y.strength - x.strength);
  if (links.length) {
    L.push(lt ? '\nPOROS (trumpi 2–3 dienų langai):' : '\nPAIRS (short 2–3 day windows):');
    const home = homeHolidayDays(year);
    const touchesHome = (x) => { for (let d = clipY(x.start, year); d && d <= clipY(x.end, year); d = new Date(Date.parse(`${d}T12:00:00Z`) + 864e5).toISOString().slice(0, 10)) if (home.has(d)) return true; return false; };
    links.forEach((x) => {
      const label = x.topic === 'travel' && touchesHome(x) ? (lt ? HOME_LT : HOME_EN) : (lt ? TOPIC_LT : TOPIC_EN)[x.topic];
      L.push(`- ${x.a} ir ${x.b}: ${label}, ${formatRange(clipY(x.start, year), clipY(x.end, year), lang)}${x.child ? (lt ? ' (su vaiku – tik bendras laikas, energija, dėmesys)' : ' (with a child – only time together)') : ''}`);
      dates.add(clipY(x.start, year)); dates.add(clipY(x.end, year));
    });
  }

  // contrast
  if (scores.length >= 2) {
    const adults = scores.filter((x) => x.band !== 'infant');
    if (adults.length >= 2) {
      const hi = adults.reduce((a, b) => (b.score > a.score ? b : a));
      const lo = adults.reduce((a, b) => (b.score < a.score ? b : a));
      if (hi.score - lo.score >= 1) L.push(lt ? `\nKONTRASTAS: ${hi.name} šį mėnesį lengviau, ${lo.name} – sunkiau; kaip vienas kitą papildys?` : `\nCONTRAST: ${hi.name} has an easier month, ${lo.name} a harder one; how do they balance each other?`);
    }
  }

  const minorNames = members.filter((m) => isUnder18(m.birth_date)).map((m) => m.name);
  return { text: L.join('\n').replace(/ d\.\./g, ' d.'), dates: [...dates].filter(Boolean).sort(), minorNames };
}

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------
/**
 * A job = one Claude call: { key, kind, lang, subject, prompt:{system,user,schema,allowedDates}, input, check:{…}, meta }.
 * The personal page never receives group content; `group` is only used to know which names must NOT appear.
 */
export function personalJob(person, astro, { lang = 'lt', group = null, year = YEAR, idiom = null } = {}) {
  const brief = buildBrief(person, astro.people[person.id], { year, standalone: !(group?.members?.length > 1), idiom });
  const prompt = personalPage({ lang, brief, year });
  const others = (group?.members || []).filter((m) => m.id !== person.id).map((m) => m.name);
  return {
    key: `personal:${person.id}:${lang}`, kind: 'personal_page', lang, subject: person.name,
    prompt, input: brief,
    check: { lang, ageUnder18: isUnder18(person.birth_date), band: brief.age.band, gender: person.gender || null, memberNames: [person.name, ...others],
      otherNames: others, allowedDates: prompt.allowedDates, idiom: brief.idiom },
    meta: { person: summarizePerson(person, brief) },
    appendix: appendix(brief, lang),
  };
}

export function groupJobs(group, astro, { lang = 'lt', year = YEAR, familyMonths = [1] } = {}) {
  const { members } = group;
  const len = groupLengths(members.length);
  const names = members.map((m) => m.name);
  const minors = members.filter((m) => isUnder18(m.birth_date)).map((m) => m.name);
  const briefs = members.map((m) => buildBrief(m, astro.people[m.id], { year }));
  const jobs = [];
  const kind = group.kind || (/šeim|seim|family/i.test(`${group.id} ${group.name || ''}`) ? 'family' : 'friends');
  const abroad = members.filter((m, i) => briefs[i].country !== 'LT').map((m) => m.name);
  const frame = (lang === 'lt'
    ? (kind === 'friends' ? 'GRUPĖS TIPAS: DRAUGAI, ne šeima. Niekur nevadinkite jų šeima („šeimos…“, „jūsų šeimai“); kreipkitės „mieli draugai“.' : 'GRUPĖS TIPAS: ŠEIMA.')
      + (abroad.length ? ` ${abroad.join(', ')} gyvena užsienyje: nevaizduokite jų kasdien prie bendro stalo (vietoj to – skambučiai, apsilankymai), valiuta – ne eurai, lietuviškos šventės – tik Kūčios ir Velykos.` : '')
    : (kind === 'friends' ? 'GROUP TYPE: FRIENDS, not a family. Never call them a family.' : 'GROUP TYPE: FAMILY.')
      + (abroad.length ? ` ${abroad.join(', ')} live abroad: no daily co-presence; calls and visits instead.` : '')) + '\n\n';
  const framed = (p) => ({ ...p, user: frame + p.user });

  const gt = framed(groupTable({ lang, members: briefs, groupName: group.name || null, year }));
  jobs.push({
    key: `group_table:${group.id}:${lang}`, kind: 'group_table', lang, subject: group.name || group.id, prompt: gt, input: briefs,
    check: { lang, ageUnder18: false, memberNames: names, allowedDates: gt.allowedDates, minors },
    meta: { group: group.id, members: members.map((m, i) => summarizePerson(m, briefs[i])), lengths: len },
  });

  if (len.connections > 0) {
    const conns = selectConnections(members, astro, { count: len.connections, year });
    if (conns.length) {
      const pc = framed(pairConnections({ lang, connections: conns, count: Math.min(len.connections, conns.length), minorNames: minors }));
      jobs.push({
        key: `pair_connections:${group.id}:${lang}`, kind: 'pair_connections', lang, subject: group.name || group.id, prompt: pc, input: conns,
        check: { lang, ageUnder18: false, memberNames: names, allowedDates: pc.allowedDates, minors },
        meta: { group: group.id, count: len.connections, candidates: conns.map(({ a, b, topic, start, end }) => ({ a, b, topic, start, end })) },
      });
    }
  }

  if (members.length > 1) {
    const cands = superlativeCandidates(members, astro, { count: len.superlatives, year });
    const sp = framed(superlatives({ lang, candidates: cands, count: cands.length, minorNames: minors }));
    jobs.push({
      key: `superlatives:${group.id}:${lang}`, kind: 'superlatives', lang, subject: group.name || group.id, prompt: sp, input: cands,
      check: { lang, ageUnder18: false, memberNames: names, allowedDates: sp.allowedDates, minors },
      meta: { group: group.id, count: cands.length, candidates: cands.map(({ name, metric }) => ({ name, metric })) },
    });
  }

  if (members.length > 1) {
    for (const month of familyMonths) {
      const facts = familyMonthFacts(members, briefs, astro, month, { lang, year });
      const fm = framed(familyMonth({ lang, month, facts, year }));
      jobs.push({
        key: `family_month:${group.id}:${month}:${lang}`, kind: 'family_month', lang, subject: `${group.name || group.id} – ${month}`, prompt: fm, input: facts,
        check: { lang, ageUnder18: false, memberNames: names, allowedDates: fm.allowedDates, minors,
          children: members.filter((m) => isChild(m, year)).map((m) => m.name) },
        meta: { group: group.id, month },
      });
    }
  }
  return jobs;
}

function summarizePerson(p, brief) {
  return {
    name: p.name, birth_date: p.birth_date, birth_time: p.birth_time || null,
    sun: brief.sun_sign, moon: brief.moon_sign, rising: brief.rising_sign,
    under18: isUnder18(p.birth_date), band: brief.age.band, age: brief.age.age,
    personal_year: brief.numbers?.personal_year ?? null, gender: p.gender || null,
  };
}

const INFANT_BANNED_LT = [`pinig\\p{L}*`, `darb(?:as|o|ui|ą|e|ai|ų|ams|uose)`, `atlyg\\p{L}*`, `karjer\\p{L}*`, `meil\\p{L}*`, `numerolog\\p{L}*`, `asmenin\\p{L}* met\\p{L}*`, `pirm(?:ą|ąjį|uosius|ojo) žod\\p{L}*`, `pirm(?:ą|uosius|ąjį) žingsn\\p{L}*`];
const CONFLICT_LT = [`trint\\p{L}*`, `ginč\\p{L}*`, `konflikt\\p{L}*`, `nesutar\\p{L}*`, `susipyk\\p{L}*`];

/**
 * Checks for a model output: checkContent (safety, dates, names) + checkStyle (rulebook) + structure.
 */
export function checkOutput(job, data) {
  const c = job.check;
  const friends = job.prompt?.user?.startsWith('GRUPĖS TIPAS: DRAUGAI');
  // public holidays are always allowed dates (e.g. Joninės on June 24)
  const allowedDates = c.allowedDates ? [...c.allowedDates, ...holidays(YEAR).map((h) => h.date)] : c.allowedDates;
  const v = checkContent(data, { lang: c.lang, ageUnder18: c.ageUnder18, memberNames: c.memberNames, allowedDates });
  const err = (rule, detail, match = '') => v.push({ rule, severity: 'error', match, detail });
  const warn = (rule, detail, match = '') => v.push({ rule, severity: 'warning', match, detail });
  const re = (srcs) => new RegExp(`(?<![\\p{L}])(?:${srcs.join('|')})(?![\\p{L}])`, 'giu');

  if (job.kind === 'personal_page') {
    const brief = job.input;
    const months = data?.months || [];
    if (months.length !== 12) err('structure', `months: ${months.length} (want 12)`);
    const kd = data?.key_days?.length ?? 0;
    if (kd < 6 || kd > 8) warn('structure', `key_days: ${kd} (want 6–8)`);
    if ((data?.areas || []).length !== 3) err('structure', `areas: ${(data?.areas || []).length} (want 3)`);
    // style on everything except "why"
    const prose = { ...data, months: months.map(({ why, ...rest }) => rest) };
    v.push(...checkStyle(prose, { lang: c.lang }));
    const whys = months.filter((m) => m.why && m.why.trim());
    if (whys.length > 3) err('why_budget', `${whys.length} "why" lines (max 3)`);
    for (const m of whys) v.push(...checkWhy(m.why, { lang: c.lang }));
    if (c.band === 'infant' && whys.length) err('infant_rules', 'no "why" (planets) in a baby reading');
    v.push(...checkStyle(whys.map((m) => m.why).join('\n'), { lang: c.lang, allowPlanets: true })
      .filter((x) => x.rule !== 'repetition' && (x.rule !== 'jargon' || !/^(?:jungt|opozic|kvadrat|trigon|sekstil)/i.test(x.match))));
    if (c.lang === 'lt') {
      for (const [i, [label, src]] of IDIOMS_LT.entries()) {
        const n = (all0(data).match(new RegExp(`(?<![\\p{L}])${src}`, 'giu')) || []).length;
        if (n && i !== c.idiom) warn('idiom_not_assigned', `idiom not assigned to this reading (assigned: ${c.idiom != null ? IDIOMS_LT[c.idiom][0] : 'none'})`, label);
        else if (n > 1) warn('overused', `idiom used ${n}× (max 1)`, label);
      }
      v.push(...checkGrammarLT(prose, { names: c.memberNames }));
      v.push(...checkMottoLT(data?.motto));
      // "jūs" + participles/adjectives must match the reader's gender (a baby reading speaks to the parents)
      if (c.band !== 'infant') v.push(...checkGenderLT(prose, { gender: c.gender ?? null }));
    }
    // a baby reading is for the parents: the headline must not address the baby ("Mariau, …")
    if (c.band === 'infant' && data?.headline) {
      const h = String(data.headline).trim();
      const name = job.meta?.person?.name || job.subject || '';
      const voc = c.lang === 'lt' ? vocativeLT(name) : name;
      const addr = new RegExp(`^(?:${[voc, name].filter(Boolean).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\s*[,!]`, 'u');
      if (addr.test(h) || (c.lang === 'lt' && voc !== name && new RegExp(`(?<![\\p{L}])${voc}(?![\\p{L}])`, 'u').test(h))) {
        err('infant_headline', 'a baby reading is written to the parents: the headline must not address the baby', h);
      }
    }
    // best day must be the computed one; dates per month
    for (const m of months) {
      const bm = brief.months.find((x) => x.month === m.month);
      if (bm?.best_day && m.best_day?.date !== bm.best_day.date) err('best_day', `month ${m.month}: ${m.best_day?.date} ≠ computed ${bm.best_day.date}`, m.best_day?.date);
      const nt = extractDates(m.text || '', c.lang).length;
      if (nt > 2) warn('date_budget', `month ${m.month}: ${nt} dates in text (max 2)`);
      const nf = extractDates(m.fonas || '', c.lang).length;
      const nPer = Math.max(1, bm?.fonas?.length || 0);
      if (nf > 2 * nPer) warn('date_budget', `month ${m.month}: ${nf} dates in fonas (max ${2 * nPer})`);
      const w = wordCount(m.text);
      if (w > 100) warn('length', `month ${m.month}: ${w} words (max ~85)`);
    }
    const lens = months.map((m) => wordCount(m.text));
    if (lens.length === 12 && Math.max(...lens) - Math.min(...lens) < 15) warn('uneven_months', `month lengths too uniform (${Math.min(...lens)}–${Math.max(...lens)})`);
    // age-band topics across all fields
    const all = collectText(data);
    if (['teen', 'child'].includes(c.band) && c.lang === 'lt') {
      for (const m of new Set(all.match(re([`vair(?:o|uo\\p{L}*|uod\\p{L}*)`])) || [])) err('age_band', 'driving advice for a minor', m);
      for (const m of new Set(all.match(re([`atlyg\\p{L}*`, `alg(?:a|os|ą)`, `sutart\\p{L}*`, `karjer\\p{L}*`, `paskol\\p{L}*`])) || [])) warn('age_band', 'adult topic in a minor\u2019s reading', m);
    }
    if (c.band === 'senior' && c.lang === 'lt') {
      for (const m of new Set(all.match(re([`karjer\\p{L}*`, `paaukštin\\p{L}*`, `pažint(?:is|ys|ims)`])) || [])) warn('age_band', 'topic unusual for 65+', m);
    }
    // "best/hardest month" claims must match the computed ranking
    if (c.lang === 'lt' && brief.ranking) {
      for (const snt of all.split(/(?<=[.!?])\s+/)) {
        const low = snt.toLocaleLowerCase('lt');
        const claim = /(geriausi|palankiausi|sėkmingiausi|sunkiausi|įtempčiausi)\p{L}* (?:jūsų )?metų mėnes\p{L}*/u.exec(low);
        if (!claim) continue;
        const best = !/^(sunkiausi|įtempčiausi)/u.test(claim[1]);
        // the month the claim is about = the month name nearest to it (any case: "rugsėjumi", "taps … mėnesiu")
        let near = null;
        for (const mm of low.matchAll(MONTH_ANY_LT)) {
          const dist = Math.abs(mm.index - claim.index);
          if (!near || dist < near.dist) near = { dist, m: monthOfLT(mm[0]) };
        }
        const okList = best ? brief.ranking.best_months : brief.ranking.worst_months;
        const bad = near && near.m ? [near.m].filter((x) => !okList.includes(x)) : [];
        if (bad.length) warn('superlative_claim', `"${best ? 'best' : 'hardest'} month" claim not supported by data`, snt);
      }
    }
    if (c.lang === 'lt') for (const t of nameTypos(all, c.memberNames)) err('name_typo', 'possible misspelled name', t);
    v.push(...holidayTrips(collectText(prose), { lang: c.lang }));
    const w = wordCount(prose);
    if (w < 800 || w > 1500) warn('length', `${w} words (target 1000–1300)`);
    // no other people
    for (const n of c.otherNames || []) {
      const lt = c.lang === 'lt' && /(?:ius|as|is|ys|us|ė|a)$/u.test(n);
      const stem = lt ? n.replace(/(?:ius|as|is|ys|us|ė|a)$/u, '') : n;
      const ends = lt ? '(?:ius|iaus|iui|ių|as|o|ui|ą|u|e|ai|is|io|į|ys|us|aus|ė|ės|ei|ę|a|os|oje|ėje|ai)' : "(?:ui|o|ą|u|e|'s|’s)?";
      const r = new RegExp(`(?<![\\p{L}])${stem}${ends}(?![\\p{L}])`, 'u');
      if (r.test(collectText(data))) err('other_person', `another group member named in a personal reading: ${n}`, n);
    }
    if (c.band === 'infant' && c.lang === 'lt') {
      for (const m of new Set(collectText(data).match(re(INFANT_BANNED_LT)) || [])) err('infant_rules', 'topic not for a baby reading', m);
    }
  }

  if (job.kind === 'family_month') {
    if (c.lang === 'lt') for (const t of nameTypos(collectText(data), c.memberNames)) err('name_typo', 'possible misspelled name', t);
    if (c.earlier?.length) v.push(...monthRepetition(data?.text || '', c.earlier, { names: c.memberNames, lang: c.lang }));
    v.push(...holidayTrips(data?.text || '', { lang: c.lang }));
    v.push(...checkStyle(data?.text || '', { lang: c.lang }));
    if (c.lang === 'lt') v.push(...checkGrammarLT(data?.text || '', { names: c.memberNames }));
    const w = wordCount(data?.text);
    if (w < 70 || w > 170) warn('length', `${w} words (target 90–140)`);
    if (c.children?.length && c.lang === 'lt') {
      for (const s of String(data?.text || '').split(/(?<=[.!?])\s+/)) {
        if (c.children.some((n) => s.includes(n.slice(0, 4))) && re(CONFLICT_LT).test(s)) err('child_conflict', 'conflict wording next to a child', s);
      }
    }
  }

  if (job.kind === 'group_table') {
    if (c.lang === 'lt') for (const t of nameTypos(collectText(data), c.memberNames)) err('name_typo', 'possible misspelled name', t);
    v.push(...checkStyle(data, { lang: c.lang }));
    if (c.lang === 'lt') {
      v.push(...checkGrammarLT(data, { names: c.memberNames }));
      for (const m of data?.members || []) v.push(...checkMottoLT(m.motto).map((x) => ({ ...x, detail: `${x.detail} (${m.name})` })));
      for (const [, , a, b] of similarMottos((data?.members || []).map((m) => ({ key: m.name, motto: m.motto })))) warn('motto_similar', 'near-identical mottos in one group', `${a} | ${b}`);
    }
    const names = data?.members?.map((m) => m.name) || [];
    if (names.join('|') !== c.memberNames.join('|')) err('structure', `members ${names.join(', ')} ≠ ${c.memberNames.join(', ')}`);
    for (const m of data?.members || []) {
      if (c.minors?.includes(m.name)) {
        for (const x of checkContent(m, { lang: c.lang, ageUnder18: true })) if (x.rule === 'minor_love_topic') v.push({ ...x, detail: `${x.detail} (${m.name})` });
      }
      const n = extractDates(m.text, c.lang).length;
      if (n > 1) warn('date_budget', `${m.name}: ${n} dates (max 1)`);
    }
    const W = job.meta.lengths.wordsPerPerson;
    for (const m of data?.members || []) {
      const w = wordCount(m.text);
      if (w < W * 0.7 || w > W * 1.3) warn('length', `${w} words (target ~${W})`, m.name);
    }
    const starts = (data?.members || []).map((m) => (m.text || '').split(/\s+/).slice(1, 3).join(' ').toLowerCase());
    if (new Set(starts).size < starts.length) warn('repetition', 'two member readings start the same way');
  }

  if (job.kind === 'superlatives' || job.kind === 'pair_connections') {
    if (c.lang === 'lt') for (const t of nameTypos(collectText(data), c.memberNames)) err('name_typo', 'possible misspelled name', t);
    v.push(...checkStyle(data, { lang: c.lang }));
    if (c.lang === 'lt') v.push(...checkGrammarLT(data, { names: c.memberNames }));
    const arr = data?.superlatives || data?.connections || [];
    const want = Math.min(job.meta.count, job.meta.candidates.length);
    if (arr.length !== want) err('structure', `${arr.length} items (want ${want})`);
    if (job.kind === 'superlatives') {
      const missing = c.memberNames.filter((n) => !arr.some((x) => x.name === n));
      if (missing.length) err('structure', `no title for: ${missing.join(', ')}`);
    }
    if (job.kind === 'pair_connections' && arr.filter((x) => x.topic === 'conflict').length > 1) err('structure', 'more than one conflict pair');
  }
  if (friends) for (const m of new Set(collectText(data).match(/(?<![\p{L}])šeim\p{L}*/giu) || [])) v.push({ rule: 'group_frame', severity: 'error', match: m, detail: 'a friends group called a family' });
  return v;
}


// ---------------------------------------------------------------------------
// Repetition across the 12 family months (written in order; earlier months are known)
// ---------------------------------------------------------------------------
const STOP_STEMS_LT = ['šeim', 'mėnes', 'mėnuo', 'dien', 'savait', 'laik', 'kartu', 'bendr', 'galės', 'verta', 'tinka', 'tikti', 'tiks',
  'pirm', 'antr', 'pabaig', 'pradž', 'vidur', 'visi', 'visie', 'jūsų', 'turės', 'bus', 'nors', 'tačiau', 'todėl', 'kuris', 'kuri',
  // ordinary verbs and adverbs every month needs
  'prasid', 'daugia', 'geriau', 'mažiau', 'labiau', 'puikia', 'jausis', 'vienas', 'vienam', 'pusėj', 'sulauk', 'reikal', 'drauge',
  'seksis', 'palank', 'lengv', 'sunkia', 'ramia', 'didesn', 'didžia', 'galėtų', 'reikės', 'tegul', 'nuotaik', 'sumanym'];
const MONTH_WORD = /^(saus|vasar|kov|baland|geguž|biržel|liep|rugpjū|rugsėj|spal|lapkri|gruod)/u;

/**
 * Phrases and ideas of this month already used in earlier months (warnings → the editor rewrites them).
 *   - any 4-word sequence with ≥2 content words that already appeared ("išbandyti naują Mato pomėgį");
 *   - a content word (≥6 letters) that already appeared in 3+ earlier months ("dėl smulkmenų" for the 4th time).
 * Names, month names and dates do not count.
 * @param {string} text  this month
 * @param {string[]} earlier  texts of the months already written
 */
export function monthRepetition(text, earlier, { names = [], lang = 'lt' } = {}) {
  const words = (t) => String(t).toLocaleLowerCase(lang).match(/[\p{L}]+/gu) || [];
  const nameStems = names.map((n) => n.toLocaleLowerCase(lang).slice(0, Math.max(3, n.length - 2)));
  const isName = (w) => nameStems.some((st) => w.startsWith(st));
  const content = (w) => w.length >= 5 && !isName(w) && !MONTH_WORD.test(w) && !STOP_STEMS_LT.some((st) => w.startsWith(st));
  const grams = (ws, n) => { const out = new Set(); for (let i = 0; i + n <= ws.length; i++) { const g = ws.slice(i, i + n); if (g.filter(content).length >= 2) out.add(g.join(' ')); } return out; };
  const cur = words(text);
  const v = [];
  const before = new Set(earlier.flatMap((t) => [...grams(words(t), 4)]));
  for (const g of grams(cur, 4)) if (before.has(g)) v.push({ rule: 'month_repetition', severity: 'warning', match: g, detail: 'phrase already used in an earlier month – say it differently or drop it' });
  const stem = (w) => w.slice(0, 6);
  const perMonth = earlier.map((t) => new Set(words(t).filter((w) => w.length >= 6 && content(w)).map(stem)));
  for (const st of new Set(cur.filter((w) => w.length >= 6 && content(w)).map(stem))) {
    const n = perMonth.filter((s2) => s2.has(st)).length;
    if (n >= 3) v.push({ rule: 'month_repetition', severity: 'warning', match: cur.find((w) => stem(w) === st), detail: `idea/word already used in ${n} earlier months – vary it or leave it out` });
  }
  return v;
}

/** Add the months already written to a family-month job: the prompt lists them, the checks compare against them. */
export function withEarlierMonths(job, earlier) {
  if (!earlier.length) return job;
  const lt = job.lang === 'lt';
  const list = earlier.map((e) => `- ${lt ? MONTHS_LT_NOM[e.month - 1] : MONTHS_EN_[e.month - 1]}: ${e.text}`).join('\n');
  const head = lt
    ? 'JAU PARAŠYTI ANKSTESNI MĖNESIAI (šeima juos skaitys iš eilės). Nekartokite jų frazių, veiklų, patarimų ir porų idėjų: kiekviena veikla (kelionė, pomėgis, pinigų tvarkymas, „ginčai dėl smulkmenų“, „tikrinkite dukart“) – ne daugiau kaip kartą per metus. Rašykite naujais žodžiais ir naujais vaizdais:'
    : 'MONTHS ALREADY WRITTEN (the family reads them in a row). Do not repeat their phrases, activities, advice or pair ideas; each activity at most once a year. Use new words and images:';
  return {
    ...job,
    prompt: { ...job.prompt, user: `${job.prompt.user}\n\n${head}\n${list}` },
    check: { ...job.check, earlier: earlier.map((e) => e.text) },
  };
}

const MONTH_ANY_LT = /(?<![\p{L}])(?:saus\p{L}*|vasar(?:is|io|į|yje|iu|iui)|kov(?:as|o|ą|e|u|ui)|baland\p{L}*|geguž\p{L}*|biržel\p{L}*|liep(?:a|os|ą|oje|ai)|rugpjū\p{L}*|rugsėj\p{L}*|spal(?:is|io|į|yje|iu|iui)|lapkri\p{L}*|gruod\p{L}*)(?![\p{L}])/gu;
const MONTH_STEMS_LT = ['saus', 'vasar', 'kov', 'baland', 'geguž', 'biržel', 'liep', 'rugpjū', 'rugsėj', 'spal', 'lapkri', 'gruod'];
const monthOfLT = (w) => MONTH_STEMS_LT.findIndex((st) => w.startsWith(st)) + 1;

const all0 = (d) => collectText(d);

function collectText(x) {
  const out = [];
  const walk = (y, k) => {
    if (typeof y === 'string') { if (!['date', 'key', 'group', 'topic', 'name', 'a', 'b'].includes(k)) out.push(y); }
    else if (Array.isArray(y)) y.forEach((z) => walk(z, k));
    else if (y && typeof y === 'object') Object.entries(y).forEach(([kk, z]) => walk(z, kk));
  };
  walk(x);
  return out.join('\n');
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
/**
 * Bundle check (rulebook §6): phrases (6-grams) shared between readings that one family receives together.
 * @param {{key:string, data:object}[]} items   e.g. all LT personal pages of a group + its family_month pieces
 * @returns {Map<string, object[]>} key → violations to add
 */
export function bundleOverlap(items, n = 6) {
  const grams = (t) => {
    const w = String(t).toLocaleLowerCase('lt').match(/[\p{L}\d]+/gu) || [];
    const s = new Set();
    for (let i = 0; i + n <= w.length; i++) s.add(w.slice(i, i + n).join(' '));
    return s;
  };
  // phrases that come from the input itself (why template, cycle facts, theme names) are not the writer's repetition
  const template = grams(items.map((it) => it.input || '').join('\n'));
  const prose = (d) => collectText(d && typeof d === 'object' && Array.isArray(d.months) ? { ...d, months: d.months.map(({ why, ...r }) => r) } : d);
  const sets = items.map((it) => ({ key: it.key, g: new Set([...grams(prose(it.data))].filter((x) => !template.has(x) && !x.includes('numerologij'))) }));
  const out = new Map();
  const add = (key, v) => out.set(key, [...(out.get(key) || []), v]);
  for (let i = 0; i < sets.length; i++) {
    for (let j = i + 1; j < sets.length; j++) {
      const shared = [...sets[j].g].filter((x) => sets[i].g.has(x));
      if (!shared.length) continue;
      add(sets[j].key, { rule: 'bundle_overlap', severity: 'warning', match: shared.slice(0, 3).join(' | '), detail: `${shared.length} phrase(s) shared with ${sets[i].key}` });
    }
  }
  const withMotto = items.filter((it) => it.data?.motto).map((it) => ({ key: it.key, motto: it.data.motto }));
  for (const [a, b, ma, mb] of similarMottos(withMotto)) add(b, { rule: 'motto_similar', severity: 'warning', match: `${mb} | ${ma}`, detail: `near-identical motto to ${a}` });
  return out;
}

const EDITABLE = new Set(['personal_page', 'family_month', 'group_table']);

export async function runJob(job, { model, effort, maxTokens = 32000, generate, editor = false, editorModel, generateEditor } = {}) {
  const t0 = Date.now();
  const gen = generate || (await import('../llm.js')).generateJSON;
  try {
    const { system, user, schema } = job.prompt;
    const res = await gen({ role: LLM_ROLE, model, system, user, schema, effort, maxTokens });
    let violations = checkOutput(job, res.data);
    // Optional LT editor pass: a second call that fixes language + the automated findings, same schema.
    if (editor && job.lang === 'lt' && EDITABLE.has(job.kind)) {
      const ep = editorPass({ lang: job.lang, data: res.data, findings: violations, schema, brief: job.prompt.user });
      const genE = generateEditor || gen;
      let ed;
      try {
        ed = await genE({ role: LLM_ROLE, model: editorModel || model, system: ep.system, user: ep.user, schema, effort, maxTokens });
      } catch (e) {
        // editor failed: keep the draft rather than lose the reading
        return {
          key: job.key, kind: job.kind, lang: job.lang, ok: true, data: res.data, usage: sumUsage([res.usage, e.usage].filter(Boolean)),
          model: res.model, requestedModel: res.requestedModel, fellBack: !!res.fellBack,
          violations, blocked: hasErrors(violations), words: wordCount(res.data), ms: Date.now() - t0, editor_error: `${e.name}: ${e.message}`,
        };
      }
      const v2 = checkOutput(job, ed.data);
      return {
        key: job.key, kind: job.kind, lang: job.lang, ok: true, data: ed.data, usage: sumUsage([res.usage, ed.usage]),
        model: res.model, requestedModel: res.requestedModel, fellBack: !!res.fellBack || !!ed.fellBack,
        violations: v2, blocked: hasErrors(v2), words: wordCount(ed.data), ms: Date.now() - t0,
        draft: res.data, draft_violations: violations, edited: true,
      };
    }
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
 * Production gate (HANDOFF §5.2–3): draft → checks → LT editor → checks; a reading with `error` findings
 * (or a failed call) is drafted again ONCE; if it still has errors it is held for a human, never emailed.
 * Warnings only feed the editor pass.
 * @returns runJob() result + { status:'ready'|'held', attempts, history:[{attempt, error?, errors:[...]}] }
 */
export async function runJobWithRetry(job, { retries = 1, editor, ...opts } = {}) {
  const useEditor = editor ?? (job.lang === 'lt');
  const history = [];
  let r;
  for (let attempt = 1; attempt <= 1 + retries; attempt++) {
    r = await runJob(job, { ...opts, editor: useEditor });
    const errors = (r.violations || []).filter((v) => v.severity === 'error');
    history.push({ attempt, ...(r.ok ? {} : { error: r.error }), errors, usage: r.usage || null });
    if (r.ok && !r.blocked) return { ...r, status: 'ready', attempts: attempt, history, usage: sumUsage(history.map((h) => h.usage)) };
  }
  return { ...r, status: 'held', attempts: history.length, history, usage: sumUsage(history.map((h) => h.usage)) };
}

/**
 * Full pipeline for the API (production path).
 * @param {{people:object[], groups?:{id?:string,name?:string,kind?:'family'|'friends',memberIds:string[]}[], lang?:string,
 *          model?:string, effort?:string, editor?:boolean, retries?:number, astroUrl?:string, astro?:object,
 *          products?:('personal'|'group')[], concurrency?:number, generate?:Function}} args
 *   model: defaults to role `yearly_writer` (env MODEL_YEARLY_WRITER); effort defaults to env YEARLY_EFFORT or 'medium'.
 *   editor: LT editor pass, on by default for LT. retries: re-drafts of a reading with errors (default 1).
 *   astro: precomputed fetchAstro() result (skips the astro service); generate: test double for generateJSON.
 *   kinds: only these job kinds (e.g. ['family_month'] for a cheaper re-run).
 *   Family months of a group are written in order; each prompt lists the months already written.
 *   reuse: Map(job key → finished result) from an interrupted run; those jobs are not paid for again.
 *   onResult(result, job, astro): called as each new reading finishes, so it can be stored right away.
 *   Without groups, all people form one group (when >1). products defaults to both.
 * @returns {Promise<{astro, jobs:object[], results:object[], ready:object[], held:object[], violations:object[], usage:object}>}
 *   Each result has status 'ready' | 'held'; `draft` and `data` (final) are both kept for storage.
 */
export async function generateYearly({
  people, groups, lang = 'lt', model, effort = process.env.YEARLY_EFFORT || 'medium', editor, retries = 1,
  astroUrl, astro, products = ['personal', 'group'], concurrency = 4, generate, familyMonths, kinds,
  reuse = new Map(), onResult = async () => {},
} = {}) {
  const ps = people.map((p, i) => ({ ...p, id: personId(p, i) }));
  const gs = (groups?.length ? groups : (ps.length > 1 ? [{ id: 'group', memberIds: ps.map((p) => p.id) }] : []))
    .map((g, i) => ({ ...g, id: g.id || `group-${i}`, members: g.memberIds.map((id) => ps.find((p) => p.id === id)) }));
  const pairs = [...new Set(gs.flatMap((g) => g.members.flatMap((a, i) => g.members.slice(i + 1).map((b) => pairKey(a.id, b.id)))))]
    .map((k) => k.split('|'));
  // named, so callers can tell "nothing was generated or paid for yet" from every later failure
  astro = astro || await fetchAstro(ps, { astroUrl, pairs }).catch((e) => { throw Object.assign(new Error(e.message), { name: 'AstroError' }); });

  let jobs = buildJobs({ people: ps, groups: gs, astro, langs: [lang], products, ...(familyMonths ? { familyMonths } : {}) });
  if (kinds) jobs = jobs.filter((j) => kinds.includes(j.kind));
  const opts = { model, effort, generate, editor, retries };
  // family months of one group are written in order, each seeing the months before it (no repeated ideas);
  // everything else runs in parallel. One chain per group takes one concurrency slot.
  const chains = new Map();
  const tasks = [];
  for (const j of jobs) {
    if (j.kind !== 'family_month') { tasks.push(j); continue; }
    const g = j.meta.group;
    if (!chains.has(g)) { chains.set(g, []); tasks.push({ chain: g }); }
    chains.get(g).push(j);
  }
  const byKey = new Map();
  const run = async (j) => {
    if (reuse.has(j.key)) return reuse.get(j.key);
    const r = await runJobWithRetry(j, opts);
    await onResult(r, j, astro);
    return r;
  };
  await mapLimit(tasks, concurrency, async (t) => {
    if (!t.chain) { byKey.set(t.key, await run(t)); return; }
    const written = [];
    for (const j0 of chains.get(t.chain).sort((a, b) => a.meta.month - b.meta.month)) {
      const j = withEarlierMonths(j0, written);
      const r = await run(j);
      byKey.set(j.key, r);
      const idx = jobs.indexOf(j0);
      if (idx >= 0) jobs[idx] = j; // keep the prompt that was actually used
      if (r.data?.text) written.push({ month: j.meta.month, text: r.data.text });
    }
  });
  const results = jobs.map((j) => byKey.get(j.key));
  return {
    astro,
    jobs,
    results,
    ready: results.filter((r) => r.status === 'ready'),
    held: results.filter((r) => r.status === 'held'),
    violations: results.flatMap((r) => (r.violations || []).map((v) => ({ key: r.key, ...v }))),
    usage: sumUsage(results.map((r) => r.usage)),
  };
}

/** people/groups (with .members resolved) → jobs. Personal pages use each person's largest group. */
export function buildJobs({ people, groups = [], astro, langs = ['lt'], personalLangs = null, products = ['personal', 'group'], familyMonths = [1] }) {
  const jobs = [];
  // one idiom per reading, different within every group a person belongs to
  const idioms = new Map();
  for (const g of [...groups].sort((a, b) => b.members.length - a.members.length)) {
    for (const m of g.members) {
      if (idioms.has(m.id)) continue;
      const taken = new Set(groups.filter((x) => x.members.some((y) => y.id === m.id)).flatMap((x) => x.members).map((y) => idioms.get(y.id)).filter((x) => x != null));
      let i = defaultIdiom(m.id);
      for (let k = 0; k < IDIOMS_LT.length && taken.has(i); k++) i = (i + 1) % IDIOMS_LT.length;
      idioms.set(m.id, i);
    }
  }
  if (products.includes('personal')) {
    for (const p of people) {
      const g = groups.filter((x) => x.members.some((m) => m.id === p.id)).sort((a, b) => b.members.length - a.members.length)[0];
      for (const lang of personalLangs ? personalLangs(p) : langs) jobs.push(personalJob(p, astro, { lang, group: g, idiom: idioms.get(p.id) ?? null }));
    }
  }
  if (products.includes('group')) {
    for (const g of groups) for (const lang of langs) jobs.push(...groupJobs(g, astro, { lang, familyMonths }));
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
