/**
 * Public sign horoscopes: write, check, store and keep up to date.
 *
 *   writeEdition   one call writes all 12 signs → LT editor pass → checks per sign; only failed signs are written again
 *   sweep          fills every edition that should exist now (wantedEditions) – runs at start and every 20 minutes
 *   loadView       what a page shows: the current text per sign, and the next period when it is ready
 *
 * A sign's text is published only when it has no 'error' findings. Failed texts stay in `held` for a human.
 *
 *   SIGN_HOROSCOPES=off   stop writing new ones (pages keep working)
 *   SIGN_LANGS=lt,en      languages to write and serve
 *   SIGN_SETUP_LT=opus56  who writes and edits each language, see SETUPS ("today" = the setup used until the switch)
 *   SIGN_SETUP_EN=sonnet56
 */
import Anthropic from '@anthropic-ai/sdk';
import config from '../config.js';
import { query as dbQuery } from '../db.js';
import { generateJSON } from '../llm.js';
import { checkContent, checkStyle, checkGrammarLT, checkGenderLT } from '../prompts/rules.js';
import { editorPass } from '../prompts/yearly.js';
import { signsPrompt, signsBrief, correctionsPass, applyCorrections, WORDS, FIELDS, SIGN_DAT_LT } from '../prompts/signs.js';
import { MONTHS_LT, MONTHS_EN } from '../i18n/astro-lt.js';
import { SIGN_KEYS, LANG_TZ, weekday, wantedEditions, periodOf, nextPeriod, localDay, addDays, notableEvents, periodHolidays } from './sign-brief.js';
import { getSkyPeriod } from './astrology.js';

export const MAX_ATTEMPTS = 3;
const PROSE = FIELDS.filter((f) => f !== 'why');

export const signLangs = () => (process.env.SIGN_LANGS || 'lt,en').split(',').map((s) => s.trim()).filter((l) => LANG_TZ[l]);
const enabled = () => (process.env.SIGN_HOROSCOPES || 'on') !== 'off' && !!config.anthropicApiKey;

// ---------------------------------------------------------------- who writes
const CORRECTIONS = { model: 'claude-opus-5-5', effort: 'medium', full: false };
/** Writer and Lithuanian editor. Only for the sign horoscopes: the MODEL_* settings of personal and yearly readings don't apply. */
export const SETUPS = {
  today: { model: 'claude-opus-5-5', effort: 'medium', editor: { model: 'claude-opus-5-5', effort: 'low', full: true } },
  opus55: { model: 'claude-opus-5-5', effort: 'low', editor: CORRECTIONS },
  opus56: { model: 'claude-opus-5-6', effort: 'low', editor: CORRECTIONS },
  sonnet56: { model: 'claude-sonnet-5-6', effort: 'medium', editor: CORRECTIONS },
  haiku55: { model: 'claude-haiku-5-5', effort: 'low', editor: CORRECTIONS },
};
const DEFAULT_SETUP = { lt: 'opus56', en: 'sonnet56' };
export function setupFor(lang) {
  const name = process.env[`SIGN_SETUP_${lang.toUpperCase()}`] || DEFAULT_SETUP[lang];
  if (!Object.hasOwn(SETUPS, name)) throw new Error(`SIGN_SETUP_${lang.toUpperCase()}=${name} is unknown, use one of: ${Object.keys(SETUPS).join(', ')}`);
  return SETUPS[name];
}

// ---------------------------------------------------------------- checks
// Texts are published ahead of time and stay up under "tomorrow", so "today" would be wrong half of the time.
const RELATIVE_DAY = {
  lt: /(?<![\p{L}])(šiandien\p{L}*|rytoj\p{L}*|vakar|poryt|užvakar)(?![\p{L}])/iu,
  en: /\b(today|tomorrow|yesterday|tonight)\b/i,
};
const PLANET_RE = {
  lt: { Sun: 'saul', Moon: 'mėnul|jaunat|pilnat|delči|priešpiln', Mercury: 'merkurij', Venus: 'vener', Mars: 'mars', Jupiter: 'jupiter', Saturn: 'saturn', Uranus: 'uran', Neptune: 'neptūn', Pluto: 'pluton' },
  en: { Sun: 'sun\\b', Moon: 'moon', Mercury: 'mercury', Venus: 'venus', Mars: 'mars\\b', Jupiter: 'jupiter', Saturn: 'saturn', Uranus: 'uranus', Neptune: 'neptune', Pluto: 'pluto' },
};
// Taurus needs whole word forms: „jautresni“ and „jaučiami“ are everyday words in these texts.
const SIGN_RE = {
  lt: { aries: 'avin', taurus: 'jau(?:tis|čio|čiui|tį|čiu|tyje|čiai|čių|čiams|čius|čiais|čiuose)(?![\\p{L}])', gemini: 'dvyni', cancer: 'vėž', leo: 'liūt', virgo: 'mergel', libra: 'svarstykl', scorpio: 'skorpion', sagittarius: 'šaul', capricorn: 'ožiarag', aquarius: 'vanden', pisces: 'žuv' },
  en: Object.fromEntries(SIGN_KEYS.map((k) => [k, k])),
};
const mentions = (map, text) => Object.keys(map).filter((k) => new RegExp(`(?<![\\p{L}])(?:${map[k]})`, 'iu').test(text));

/** The reason line may only name planets and signs that go together in this period's sky. */
function checkReason(why, { sky, key, cadence, lang }) {
  const where = {}; // planet → signs it is in during the period
  const put = (p, s) => (where[p] ||= new Set()).add(String(s).toLowerCase());
  for (const p of sky.planets) put(p.planet, p.sign);
  for (const d of sky.days) { put('Moon', d.moon_sign); if (d.moon_enters) put('Moon', d.moon_enters.sign); }
  for (const e of notableEvents(sky, cadence)) if (e.sign) put(e.planet || (e.type === 'eclipse' && e.kind === 'solar' ? 'Sun' : 'Moon'), e.sign);
  const planets = mentions(PLANET_RE[lang], why);
  const out = [];
  if (!planets.length) out.push({ rule: 'reason_without_planet', severity: 'warning', match: '', detail: 'the "why" line names no sky event' });
  for (const s of mentions(SIGN_RE[lang], why)) {
    if (s === key || planets.some((p) => where[p]?.has(s))) continue;
    out.push({ rule: 'reason_not_in_sky', severity: 'error', match: s, detail: `none of ${planets.join(', ') || 'the planets named'} is in ${s} in this period`, sentence: why });
  }
  return out;
}

const WEEKDAY_RE = {
  lt: '(pirmadien|antradien|trečiadien|ketvirtadien|penktadien|šeštadien|sekmadien)\\p{L}*',
  en: '(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)',
};
/** "trečiadienį, gruodžio 23 d." / "January 24 (Sunday)": the weekday must be the real one. */
function checkWeekdays(text, { lang, sky }) {
  const month = lang === 'lt' ? MONTHS_LT.gen : MONTHS_EN;
  const date = `(${month.join('|')})\\s+(\\d{1,2})(?!\\d)(?:\\s*d\\.)?`;
  const found = [
    ...[...text.matchAll(new RegExp(`${WEEKDAY_RE[lang]},?\\s+${date}`, 'giu'))].map((m) => [m[0], m[1], m[2], m[3]]),
    ...[...text.matchAll(new RegExp(`${date},?\\s*[–(]?\\s*(?:\\p{L}+\\s+)?${WEEKDAY_RE[lang]}`, 'giu'))].map((m) => [m[0], m[3], m[1], m[2]]),
  ];
  return found.flatMap(([match, day, m, d]) => {
    const md = `-${String(month.indexOf(m.toLowerCase()) + 1 || month.indexOf(m) + 1).padStart(2, '0')}-${d.padStart(2, '0')}`;
    const real = sky.days.find((x) => x.date.endsWith(md)); // other dates are reported by checkContent
    if (!real || weekday(real.date, lang).toLowerCase().startsWith(day.toLowerCase())) return [];
    return [{ rule: 'wrong_weekday', severity: 'error', match, detail: `${real.date} is ${weekday(real.date, lang)}` }];
  });
}

/**
 * "may leave you tired" and "break up long sitting" are not about separation. They are taken out before the topic check.
 * Only these exact shapes count as harmless: English has no editor, so an unknown one must cost a rewrite, not be published.
 */
const HARMLESS_EN = [
  new RegExp(`\\bleave you (?:feeling )?(?:(?:a little|a bit|more|less|quite|very|rather|slightly|pleasantly) )?(?:${[
    'tired', 'sleepy', 'sluggish', 'slow', 'drained', 'weary', 'worn out', 'wrung out', 'exhausted', 'tense', 'restless', 'stiff', 'heavy', 'foggy', 'distracted',
    'calm', 'calmer', 'lighter', 'refreshed', 'rested', 'relaxed', 'energi[sz]ed', 'recharged', 'steadier', 'clearer', 'inspired', 'satisfied', 'proud',
  ].join('|')})(?=\\s*[.,;:!?]|\\s+(?:even|after|by)\\b)(?![^.!?]*\\balone\\b)`, 'gi'),
  /\bbreak up (?=long (?:sitting|hours|days|stretches|periods|spells|drives|meetings|sessions|afternoons)\b|(?:the|your) (?:day|afternoon|morning|routine)\s*(?:[.,;!?]|with (?:a|an|short|some)\b))/gi,
];
/** Topics that prompts/rules.js misses or only warns about. Kept here because rules.js also serves the yearly and personal readings. */
const MORE_BANNED = {
  en: [
    /(?<!\bby )\baccidents?\b/i, /\b(?:car|plane|road) crash\b/i, /\bbetray\w*/i,
    /\b(?:relationship|marriage|romance|partnership) (?:\w+ )?(?:end|ends|ending|be over|is over|fall apart|falls apart|collapse)\b/i,
    /\b(?:partner|spouse|husband|wife|boyfriend|girlfriend|loved one) (?:may |might |could |will |can )?(?:leaves?|walks? out|walks? away)(?=\s*[.,;!?]|\s+you\b)/i,
    /\bheartbroken\b/i, /\blos(?:e|es|ing) (?:a |your )?(?:loved one|partner|parent|spouse)\b/i,
  ],
  lt: [
    /(?<!\p{L})avarij\p{L}*/iu, /(?<!\p{L})nelaiming\p{L}* (?:atsitikim|nutikim)\p{L}*/iu,
    /(?<!\p{L})(?:palik(?:s|ti|o|tų)|išeis|išeiti) (?:partner(?:is|ė)|vyras|žmona|antroji pusė|mylimas\p{L}*|mylimoji)(?!\p{L})/iu,
    /(?<!\p{L})(?:partner(?:is|ė)|vyras|žmona|antroji pusė|mylimasis|mylimoji) (?:\p{L}+ ){0,2}palik(?:s|ti|tų)(?!\p{L}| (?:jums|jus ramyb|ramyb|laiko|vietos|erdvės|daugiau))/iu,
    /(?<!\p{L})(?:santykiai|santuoka|draugystė|ryšys) (?:\p{L}+ ){0,2}(?:baigsis|baigtis|nutrūks|nutrūkti|iširs|iširti|žlugs|žlugti)(?!\p{L})/iu,
    /(?<!\p{L})netek\p{L}* (?:artim|brang|mylim|partner)\p{L}*/iu,
  ],
};
/** A label is a style slip: a warning, so the Lithuanian editor removes it. An alternative left in brackets is an unfinished text: an error. */
const LEFTOVER = {
  lt: [[/(?:Patarimas|Pavyzdys|Situacija|Idėja)\s*:/u, 'warning', 'etiketė tekste'], [/\((?:arba|ar) „/u, 'error', 'neišrinktas variantas']],
  en: [[/\b(?:Tip|Example|Advice|Situation)\s*:/, 'warning', 'a label in the text'], [/\(or "/, 'error', 'an alternative left in the text']],
};

/** checkContent with the sign pages' own additions. */
function checkTopics(text, { lang, allowedDates }) {
  const v = checkContent(lang === 'en' ? HARMLESS_EN.reduce((t, re) => t.replace(re, ' '), text) : text, { lang, allowedDates });
  for (const re of MORE_BANNED[lang]) {
    const m = text.match(re);
    if (m) v.push({ rule: 'banned_topic', severity: 'error', match: m[0], detail: 'separation, accident or loss' });
  }
  for (const [re, severity, detail] of LEFTOVER[lang]) {
    const m = text.match(re);
    if (m) v.push({ rule: 'leftover', severity, match: m[0], detail });
  }
  return v;
}

/** The first sentence is quoted alone by search engines, so it should say when. A warning: the editor adds it. */
function namesPeriod(summary, { lang, cadence, sky }) {
  const s = String(summary || '');
  const months = (lang === 'lt' ? MONTHS_LT.gen.map((m, i) => `${m}|${MONTHS_LT.nom[i]}`) : MONTHS_EN).join('|');
  const re = {
    lt: { daily: `${WEEKDAY_RE.lt}|Kūč|Kalėd|Velyk|Jonin|Nauj\\p{L}+ met|(?:${months})\\p{L}*\\s+\\d`, weekly: `savait|(?:${months})\\p{L}*\\s+\\d`, monthly: `mėnes|${months.replace(/(?:is|ė|as)(?=\||$)/g, '')}` },
    en: { daily: `${WEEKDAY_RE.en}|Christmas|New Year|Easter|(?:${months}) \\d`, weekly: `week|(?:${months}) \\d`, monthly: `month|${months}` },
  }[lang][cadence];
  return new RegExp(re, 'iu').test(s) || periodHolidays(sky, lang).some((h) => s.includes(h.name));
}

const words = (s) => (String(s ?? '').match(/[\p{L}\d]+/gu) || []).length;

/** Findings for one sign's text. 'error' = not published. */
export function checkSign(d, { lang, cadence, sky, key }) {
  const v = [];
  const allowedDates = sky.days.map((x) => x.date);
  const W = WORDS[cadence];
  for (const f of FIELDS) {
    const [min, max] = W[f] || W.area;
    const n = words(d?.[f]);
    if (n < min * 0.6) v.push({ rule: 'too_short', severity: 'error', match: f, detail: `${n} words, at least ${min} needed` });
    else if (n > max * 1.4) v.push({ rule: 'too_long', severity: 'warning', match: f, detail: `${n} words, at most ${max}` });
  }
  const prose = PROSE.map((f) => d?.[f] || '').join('\n');
  const all = `${prose}\n${d?.why || ''}`;
  // Ambiguous banned words are only warnings; the LT editor settles those. English has no editor, so there they block.
  v.push(...checkTopics(all, { lang, allowedDates }).map((x) => (lang === 'en' && x.rule === 'banned_topic' ? { ...x, severity: 'error' } : x)));
  v.push(...checkStyle(prose, { lang }), ...checkReason(d?.why || '', { sky, key, cadence, lang }));
  v.push(...checkWeekdays(all, { lang, sky }));
  if (!namesPeriod(d?.summary, { lang, cadence, sky })) v.push({ rule: 'no_period', severity: 'warning', match: 'summary', detail: 'the summary does not say which day, week or month it is about', sentence: d?.summary });
  const rel = all.match(RELATIVE_DAY[lang]);
  if (rel) v.push({ rule: 'relative_day', severity: 'error', match: rel[1], detail: 'published ahead of time: name the day instead' });
  if (lang === 'lt') {
    v.push(...checkGrammarLT(all), ...checkGenderLT(prose));
    // seen: „Jautams“, „Vandenims“. Search engines quote this sentence alone, so the name must be there and be right.
    if (!new RegExp(`(?<![\\p{L}])${SIGN_DAT_LT[key]}(?![\\p{L}])`, 'iu').test(d?.summary || '')) {
      v.push({ rule: 'sign_name', severity: 'error', match: 'summary', detail: `summary must name the sign as „${SIGN_DAT_LT[key]}“`, sentence: d?.summary });
    }
  }
  return v;
}

/** The intro is about everyone: planets and "retrograde" (the prompt gives it as a sky event) are welcome, the other rules stay. */
export function checkIntro(intro, { lang, cadence, sky }) {
  const v = [...checkTopics(intro, { lang, allowedDates: sky.days.map((x) => x.date) }), ...checkWeekdays(intro, { lang, sky }),
    ...checkStyle(intro, { lang, allowPlanets: true }).filter((x) => !(x.rule === 'jargon' && /^retrograd/i.test(x.match)))];
  if (words(intro) < WORDS[cadence].intro[0] * 0.6) v.push({ rule: 'too_short', severity: 'error', match: 'intro', detail: `${words(intro)} words` });
  const rel = intro.match(RELATIVE_DAY[lang]);
  if (rel) v.push({ rule: 'relative_day', severity: 'error', match: rel[1], detail: 'published ahead of time' });
  return v;
}

/** Phrases used for more than one sign: 12 texts that read alike are the main risk of a page like this. */
const crossSign = (signs, lang) => checkStyle(Object.values(signs).map((d) => PROSE.map((f) => d[f]).join('\n')).join('\n'), { lang })
  .filter((x) => ['repetition', 'overused', 'tic_ne_o'].includes(x.rule));

// ---------------------------------------------------------------- writing
/** List price per million tokens, in / out. An estimate for the admin page, not an invoice. */
const PRICE = [[/haiku/, 0.1, 0.5], [/sonnet/, 2, 10], [/./, 4, 20]];
const usdOf = ({ usage: u, model = '' }, asked) => {
  const [, input, output] = PRICE.find(([re]) => re.test(model || asked));
  return ((u?.input_tokens || 0) * input + (u?.output_tokens || 0) * output) / 1e6;
};

const bySign = (data) => Object.fromEntries((data.signs || []).map(({ sign, ...d }) => [sign, d]));

/**
 * Write the texts for `keys`. Signs with errors get one more try with the errors named.
 * If the editor fails, nobody has settled the ambiguous topics, so texts with such a warning are held, not published.
 * @returns {{intro:string, signs:object, held:object, usd:number, problems:string[]}}  an error carries `usd` spent so far
 */
export async function writeEdition({ lang, cadence, sky, keys = SIGN_KEYS, previous = {}, withIntro = true, generate = generateJSON, rounds = 2, setup = setupFor(lang) }) {
  const out = { intro: '', signs: {}, held: {}, usd: 0, problems: [] };
  let todo = [...keys];
  let notes = {};
  for (let round = 0; round < rounds && todo.length; round++) {
    const needIntro = withIntro && !out.intro;
    const p = signsPrompt({ lang, cadence, sky, keys: todo, previous, notes, withIntro: needIntro });
    let draft;
    try {
      draft = await generate({ role: `${lang}_writer`, ...p, model: setup.model, effort: setup.effort, maxTokens: 64000 });
    } catch (err) {
      out.usd += usdOf(err, setup.model);
      if (!round) throw Object.assign(err, { usd: out.usd });
      out.problems.push(`second try failed: ${err.message}`);
      console.warn(`signs: second try failed, keeping the first: ${err.message}`);
      break;
    }
    out.usd += usdOf(draft, setup.model);
    let data = draft.data;
    let unedited = false;

    if (lang === 'lt') {
      const texts = bySign(data);
      const findings = todo.flatMap((key) => checkSign(texts[key], { lang, cadence, sky, key }).map((x) => ({ ...x, detail: `[${key}] ${x.detail}` })));
      if (needIntro) findings.push(...checkIntro(data.intro, { lang, cadence, sky }).map((x) => ({ ...x, detail: `[intro] ${x.detail}` })));
      try {
        const { model, effort, full } = setup.editor;
        const ask = { data, findings: [...findings, ...crossSign(texts, lang)], brief: signsBrief({ lang, cadence, sky, keys: [] }) };
        const e = full ? editorPass({ lang, ...ask, schema: p.schema }) : correctionsPass(ask);
        const edited = await generate({ role: 'lt_editor', ...e, model, effort, maxTokens: 64000 });
        out.usd += usdOf(edited, model);
        if (full) data = edited.data;
        else {
          const r = applyCorrections(data, edited.data.changes);
          if (r.skipped) console.warn(`signs: ${r.skipped} of ${edited.data.changes.length} corrections did not match the text`);
          data = r.data;
        }
      } catch (err) {
        out.usd += usdOf(err, setup.editor.model);
        unedited = true;
        console.warn(`signs: editor pass failed: ${err.message}`);
        out.problems.push(`editor failed (${err.message}), not edited: ${todo.join(', ')}`);
      }
    }

    const blocks = (x) => x.severity === 'error' || (unedited && x.rule === 'banned_topic');
    if (needIntro && !checkIntro(data.intro, { lang, cadence, sky }).some(blocks)) out.intro = data.intro.trim();
    notes = {};
    const texts = bySign(data);
    for (const key of todo) {
      const d = texts[key];
      const findings = checkSign(d, { lang, cadence, sky, key });
      const errors = findings.filter(blocks);
      if (!errors.length) {
        out.signs[key] = Object.fromEntries(FIELDS.map((f) => [f, d[f].trim()]));
        delete out.held[key];
      } else {
        out.held[key] = { ...d, findings: errors };
        notes[key] = errors.map((x) => `${x.match} (${x.detail})`);
      }
    }
    todo = todo.filter((k) => out.held[k]);
  }
  return out;
}

// ---------------------------------------------------------------- storage
const REMEMBER = { daily: 4, weekly: 2, monthly: 1 };
/** Earlier summaries per sign, newest first, so the writer does not repeat itself. */
async function earlier({ lang, cadence, start }, query) {
  const rows = (await query(`SELECT data->'signs' AS signs FROM sign_editions WHERE lang = $1 AND cadence = $2 AND period_start < $3
    ORDER BY period_start DESC LIMIT $4`, [lang, cadence, start, REMEMBER[cadence]])).rows;
  return Object.fromEntries(SIGN_KEYS.map((k) => [k, rows.map((r) => r.signs?.[k]?.summary).filter(Boolean)]));
}

const missingSigns = (row) => SIGN_KEYS.filter((k) => !row?.data?.signs?.[k]);

/** Write what is missing from one edition and save it. Returns null when there is nothing to do. */
export async function fillEdition(want, { query = dbQuery, getSky = getSkyPeriod, generate = generateJSON } = {}) {
  const { lang, cadence, start, end } = want;
  const row = (await query('SELECT * FROM sign_editions WHERE lang = $1 AND cadence = $2 AND period_start = $3', [lang, cadence, start])).rows[0];
  const keys = missingSigns(row);
  if (!keys.length || (row?.attempts || 0) >= MAX_ATTEMPTS) return null;

  const setup = setupFor(lang); // a typo in the settings must stop here, before an attempt is counted
  const sky = row?.sky || await getSky({ start, end, tz: LANG_TZ[lang] });
  // The attempt is counted before the call, so a crash in the middle cannot turn into an endless paid loop.
  await query(`INSERT INTO sign_editions (lang, cadence, period_start, period_end, sky, attempts) VALUES ($1, $2, $3, $4, $5, 1)
    ON CONFLICT (lang, cadence, period_start) DO UPDATE SET attempts = sign_editions.attempts + 1`, [lang, cadence, start, end, JSON.stringify(sky)]);
  const save = ({ intro = '', signs = {}, held = row?.held || {}, usd = 0, problems = [] }) => {
    const data = { intro: row?.data?.intro || intro, signs: { ...row?.data?.signs, ...signs } };
    const log = [...(row?.data?.problems || []), ...problems.map((p) => `${new Date().toISOString().slice(0, 16)} ${p}`)].slice(-6);
    if (log.length) data.problems = log; // shown on /admin/signs
    return query(`UPDATE sign_editions SET data = $4, held = $5, usd = usd + $6, updated_at = NOW()
      WHERE lang = $1 AND cadence = $2 AND period_start = $3`, [lang, cadence, start, JSON.stringify(data), JSON.stringify(held), usd.toFixed(4)]);
  };
  let res;
  try {
    res = await writeEdition({ lang, cadence, sky, keys, previous: await earlier(want, query), withIntro: !row?.data?.intro, generate, setup });
  } catch (e) {
    // The API was unreachable or refused the call: nothing was paid for, so this attempt doesn't count. An answer that broke off
    // was paid for (`usage`): it counts, or it could repeat every 20 minutes without end.
    if (e instanceof Anthropic.APIError && !e.usage) {
      await query('UPDATE sign_editions SET attempts = attempts - 1 WHERE lang = $1 AND cadence = $2 AND period_start = $3', [lang, cadence, start]);
    } else await save({ usd: e.usd, problems: [`writing failed: ${e.message}`] });
    throw e;
  }
  await save(res);
  return { written: Object.keys(res.signs).length, held: Object.keys(res.held), usd: res.usd };
}

let sweeping = false;
export async function sweep({ now = new Date(), ...deps } = {}) {
  if (sweeping) return;
  sweeping = true;
  try {
    for (const want of wantedEditions(now, signLangs())) {
      const name = `${want.lang} ${want.cadence} ${want.start}`;
      try {
        const r = await fillEdition(want, deps);
        if (r) console.log(`♈ signs ${name}: ${r.written} written${r.held.length ? `, held: ${r.held.join(', ')}` : ''} ($${r.usd.toFixed(2)})`);
      } catch (e) {
        console.error(`♈ signs ${name} failed: ${e.message}`);
      }
    }
  } finally {
    sweeping = false;
  }
}

export function startSignSweep() {
  if (!enabled()) return console.log('♈ Sign horoscopes: writing is off (SIGN_HOROSCOPES=off or no API key)');
  console.log(`♈ Sign horoscopes: ${signLangs().join(', ')}, checked every 20 minutes`);
  setTimeout(sweep, 60 * 1000).unref(); // a deploy starts the API first and runs the migrations after it
  setInterval(sweep, 20 * 60 * 1000).unref();
}

// ---------------------------------------------------------------- reading
const period = (r) => ({ start: r.period_start, end: r.period_end });
const entry = (r, key) => ({ ...r.data.signs[key], period: period(r), sky: r.sky, updated: r.updated_at });

/**
 * What the pages of one cadence show today.
 * @returns {{period, next, sky, intro, signs: Object<string, entry>, nextSigns: Object<string, entry>}|null}
 *   A sign whose current text is missing keeps its latest earlier one, with that text's own dates.
 */
export async function loadView(lang, cadence, { now = new Date(), query = dbQuery } = {}) {
  const current = periodOf(cadence, localDay(LANG_TZ[lang], now));
  const next = nextPeriod(cadence, current);
  const rows = (await query(`SELECT * FROM sign_editions WHERE lang = $1 AND cadence = $2 AND period_start BETWEEN $3 AND $4
    ORDER BY period_start DESC`, [lang, cadence, addDays(current.start, cadence === 'monthly' ? -62 : -14), next.start])).rows;
  const upToNow = rows.filter((r) => r.period_start <= current.start);
  const cur = upToNow.find((r) => r.period_start === current.start);
  const nxt = rows.find((r) => r.period_start === next.start);
  const signs = {}; const nextSigns = {};
  for (const k of SIGN_KEYS) {
    const r = upToNow.find((x) => x.data?.signs?.[k]);
    if (r) signs[k] = entry(r, k);
    if (nxt?.data?.signs?.[k]) nextSigns[k] = entry(nxt, k);
  }
  if (!Object.keys(signs).length) return null;
  return { lang, cadence, period: current, next, sky: cur?.sky || null, intro: cur?.data?.intro || '', updated: cur?.updated_at || null, signs, nextSigns };
}
