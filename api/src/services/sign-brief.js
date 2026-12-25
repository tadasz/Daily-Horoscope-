/**
 * Facts for the public sign horoscopes (daily, weekly, monthly), all decided by code:
 *   periods      which day / week / month is current in a language's time zone, and which comes next
 *   sky labels   computed events as readable text (used in the prompt and on the page)
 *   sign facts   for one sign: life areas, tone, good and difficult days, the reason behind the text
 *
 * Method (the usual one for sun-sign columns, "solar houses"): the reader's sign counts as the 1st area of life, the
 * next sign as the 2nd, and so on. A planet's sign tells which area it touches; the Moon's distance sets the day's tone.
 */
import { SIGNS, planet, sign, houseArea, ASPECTS, formatDate, formatRange, MONTHS_LT, MONTHS_EN, parseISODate } from '../i18n/astro-lt.js';
import { holidays } from './yearly-brief.js';

export const SIGN_KEYS = Object.keys(SIGNS); // zodiac order
export const CADENCES = ['daily', 'weekly', 'monthly'];
/** The time zone decides when a page turns to the next day. English readers are everywhere, so UTC. */
export const LANG_TZ = { lt: 'Europe/Vilnius', en: 'UTC' };

// ---------------------------------------------------------------- periods
const DAY = 86400000;
const toISO = (d) => d.toISOString().slice(0, 10);
export const addDays = (iso, n) => toISO(new Date(Date.parse(iso) + n * DAY));
export const localDay = (tz, now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(now);
const localHour = (tz, now) => +new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(now);

/** The UTC instant when local day `iso` starts in `tz`. */
export function dayStart(iso, tz) {
  const utc = Date.parse(iso);
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  const p = Object.fromEntries(f.formatToParts(new Date(utc)).map((x) => [x.type, +x.value]));
  return new Date(utc - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - utc));
}

/** The period that contains `day`. Weeks run Monday to Sunday. */
export function periodOf(cadence, day) {
  if (cadence === 'daily') return { start: day, end: day };
  if (cadence === 'weekly') {
    const start = addDays(day, -((new Date(day).getUTCDay() + 6) % 7));
    return { start, end: addDays(start, 6) };
  }
  const [y, m] = day.split('-').map(Number);
  return { start: `${day.slice(0, 7)}-01`, end: toISO(new Date(Date.UTC(y, m, 0))) };
}
export const nextPeriod = (cadence, period) => periodOf(cadence, addDays(period.end, 1));

/**
 * Editions that should exist now, most urgent first: every current one, plus the next one early enough to retry and
 * to be found by people who look ahead (tomorrow from noon, next week from Thursday, next month from the 20th).
 */
export function wantedEditions(now = new Date(), langs = Object.keys(LANG_TZ)) {
  const current = []; const next = [];
  for (const lang of langs) {
    const tz = LANG_TZ[lang];
    const day = localDay(tz, now);
    const ahead = {
      daily: localHour(tz, now) >= 12,
      weekly: [0, 4, 5, 6].includes(new Date(day).getUTCDay()),
      monthly: +day.slice(8) >= 20,
    };
    for (const cadence of CADENCES) {
      const p = periodOf(cadence, day);
      current.push({ lang, cadence, ...p });
      if (ahead[cadence]) next.push({ lang, cadence, ...nextPeriod(cadence, p) });
    }
  }
  return [...current, ...next];
}

const WEEKDAYS = {
  lt: ['sekmadienis', 'pirmadienis', 'antradienis', 'trečiadienis', 'ketvirtadienis', 'penktadienis', 'šeštadienis'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};
export const weekday = (iso, lang) => WEEKDAYS[lang][new Date(iso).getUTCDay()];

/** "2026 m. gruodžio 24 d.", "December 21–27, 2026", "2027 m. sausis" / "January 2027" */
export function periodLabel(cadence, { start, end }, lang, { year = true } = {}) {
  const opts = { year: year ? 'always' : 'never' };
  if (cadence === 'daily') return formatDate(start, lang, opts);
  if (cadence === 'weekly') return formatRange(start, end, lang, opts);
  const { y, m } = parseISODate(start);
  return lang === 'lt' ? `${year ? `${y} m. ` : ''}${MONTHS_LT.nom[m - 1]}` : `${MONTHS_EN[m - 1]}${year ? ` ${y}` : ''}`;
}

// ---------------------------------------------------------------- sky labels
const LUNATION = {
  new_moon: { lt: 'jaunatis', en: 'New Moon' }, first_quarter: { lt: 'priešpilnis', en: 'First Quarter Moon' },
  full_moon: { lt: 'pilnatis', en: 'Full Moon' }, last_quarter: { lt: 'delčia', en: 'Last Quarter Moon' },
};
const ECLIPSE_LT = { total: 'visiškas', annular: 'žiedinis', partial: 'dalinis', penumbral: 'pusšešėlinis', hybrid: 'hibridinis' };
const inSign = (s, lang) => (lang === 'lt' ? `${sign(s, 'lt', 'gen')} ženkle` : `in ${sign(s, 'en')}`);

/** One computed event as text, without the date: "Venera pereina į Šaulio ženklą", "Sun square Neptune". */
export function eventLabel(e, lang) {
  const lt = lang === 'lt';
  if (LUNATION[e.type]) return `${LUNATION[e.type][lang]} ${inSign(e.sign, lang)}`;
  if (e.type === 'eclipse') {
    return lt ? `${ECLIPSE_LT[e.subtype]} ${e.kind === 'solar' ? 'Saulės' : 'Mėnulio'} užtemimas ${inSign(e.sign, 'lt')}`
      : `${e.subtype} ${e.kind} eclipse ${inSign(e.sign, 'en')}`;
  }
  if (e.type === 'ingress') return lt ? `${planet(e.planet)} pereina į ${sign(e.sign, 'lt', 'gen')} ženklą` : `${e.planet} enters ${e.sign}`;
  if (e.type === 'station') {
    const retro = e.direction === 'retrograde';
    return lt ? `${planet(e.planet)} ${retro ? 'pradeda' : 'baigia'} retrogradinį judėjimą ${inSign(e.sign, 'lt')}`
      : `${e.planet} ${retro ? 'turns retrograde' : 'turns direct'} ${inSign(e.sign, 'en')}`;
  }
  const a = ASPECTS[e.aspect];
  return lt ? `${planet(e.planet1, 'lt', 'gen')} ir ${planet(e.planet2, 'lt', 'gen')} ${a.lt}` : `${e.planet1} ${a.en} ${e.planet2}`;
}

const BODY = { Sun: 3, Mercury: 1.5, Venus: 2.5, Mars: 3, Jupiter: 3, Saturn: 3, Uranus: 2.5, Neptune: 2, Pluto: 2.5 };
const ASPECT_MAX = { daily: 3, weekly: 4, monthly: 5 };
/** Every lunation, eclipse, change of sign and turning point, plus the strongest aspects. In date order. */
export function notableEvents(sky, cadence) {
  const top = sky.events.filter((e) => e.type === 'aspect')
    .sort((a, b) => BODY[b.planet1] + BODY[b.planet2] - BODY[a.planet1] - BODY[a.planet2]).slice(0, ASPECT_MAX[cadence]);
  return sky.events.filter((e) => e.type !== 'aspect' || top.includes(e));
}
export const retrogrades = (sky) => sky.planets.filter((p) => p.retrograde).map((p) => p.planet);
/** " (waxing Moon)"; nothing on the day of a full, new or half Moon, which is listed as an event. */
function phase(sky, lang) {
  if (sky.events.some((e) => LUNATION[e.type])) return '';
  const { waxing } = sky.days[0];
  return lang === 'lt' ? ` (${waxing ? 'augantis' : 'dylantis'} Mėnulis)` : ` (${waxing ? 'waxing' : 'waning'} Moon)`;
}

/** The Moon on one day: "Mėnulis – Vėžio ženkle, nuo 12:15 – Liūto ženkle". */
export function moonLabel(d, lang) {
  const lt = lang === 'lt';
  const e = d.moon_enters;
  if (!e) return `${lt ? 'Mėnulis' : 'Moon'} ${inSign(d.moon_sign, lang)}`;
  const from = signBefore(e.sign);
  return lt ? `Mėnulis ${inSign(from, 'lt')}, nuo ${e.time} – ${inSign(e.sign, 'lt')}` : `Moon in ${from}, in ${e.sign} from ${e.time} UTC`;
}
const idx = (s) => SIGN_KEYS.indexOf(String(s).toLowerCase());
const signBefore = (s) => SIGNS[SIGN_KEYS[(idx(s) + 11) % 12]].en;

/** The "what the sky is doing" list on the page: one plain sentence per fact. */
export function skyFacts(sky, cadence, lang) {
  const lt = lang === 'lt';
  const cap = (s) => s[0].toLocaleUpperCase(lang) + s.slice(1);
  const out = [];
  const sun = sky.planets.find((p) => p.planet === 'Sun').sign;
  if (cadence === 'daily') out.push(`${moonLabel(sky.days[0], lang)}${phase(sky, lang)}.`);
  const enters = sky.events.find((e) => e.type === 'ingress' && e.planet === 'Sun');
  if (!enters) out.push(lt ? `Saulė ${inSign(sun, 'lt')}.` : `Sun in ${sun}.`);
  for (const e of notableEvents(sky, cadence)) {
    const when = cadence === 'daily' ? (e.time ? `${e.time}${lt ? '' : ' UTC'} – ` : '') : `${cap(formatDate(e.date, lang, { year: 'never' }))} – `;
    out.push(`${when ? when + eventLabel(e, lang) : cap(eventLabel(e, lang))}.`);
  }
  const r = retrogrades(sky);
  if (r.length) out.push(lt ? `Retrogradiniai: ${r.map((p) => planet(p)).join(', ')}.` : `Retrograde: ${r.join(', ')}.`);
  return out;
}

// ---------------------------------------------------------------- facts for one sign
/** Which area of life (1–12) a planet in `inSignName` touches for the reader's sign. */
export const areaOf = (signKey, inSignName) => ((idx(inSignName) - idx(signKey) + 12) % 12) + 1;

const MOON_TONE = { 1: 2, 5: 2, 9: 2, 3: 1, 11: 1, 2: 0, 6: 0, 8: -0.5, 12: -0.5, 4: -1, 7: -1, 10: -1 };
const KEY_AREAS = [1, 4, 7, 10];
const aspectTone = (a) => ({ soft: 0.5, hard: -0.5 }[ASPECTS[a].kind] || 0);

/** Score per day: the Moon's distance from the sign, plus that day's exact events. Used only to rank days. */
export function dayScores(sky, key) {
  return sky.days.map((d) => {
    let score = MOON_TONE[areaOf(key, d.moon_sign)];
    for (const e of sky.events.filter((x) => x.date === d.date)) {
      if (e.type === 'aspect') score += aspectTone(e.aspect) * ([e.sign1, e.sign2].some((s) => idx(s) === idx(key)) ? 2 : 1);
      if (['new_moon', 'full_moon', 'eclipse'].includes(e.type) && KEY_AREAS.includes(areaOf(key, e.sign))) score -= 0.5;
    }
    return { date: d.date, score };
  });
}

/** Up to `max` days with the best (dir 1) or worst (dir -1) score, not next to each other, in date order. */
function pickDays(scores, dir, max, gap, min) {
  const out = [];
  for (const s of [...scores].sort((a, b) => dir * (b.score - a.score) || a.date.localeCompare(b.date))) {
    if (dir * s.score < min || out.length === max) break;
    if (out.every((x) => Math.abs(Date.parse(x) - Date.parse(s.date)) >= gap * DAY)) out.push(s.date);
  }
  return out.sort();
}

const SLOW_TONE = (key, sky) => sky.planets.reduce((t, { planet: p, sign: s }) => {
  const a = areaOf(key, s);
  if (p === 'Jupiter' || p === 'Venus') return t + ([1, 5, 9].includes(a) ? 0.6 : [3, 11].includes(a) ? 0.3 : 0);
  if (p === 'Saturn' || p === 'Mars') return t - (KEY_AREAS.includes(a) ? 0.6 : 0);
  return t;
}, 0);
const meanScore = (sky, key) => dayScores(sky, key).reduce((t, x) => t + x.score, 0) / sky.days.length + (sky.days.length > 1 ? SLOW_TONE(key, sky) : 0);

/** 'light' | 'steady' | 'demanding'. A day by its own score; a week or month by rank among the 12 signs. */
export function toneOf(sky, key) {
  const v = meanScore(sky, key);
  if (sky.days.length === 1) return v >= 1 ? 'light' : v <= -0.5 ? 'demanding' : 'steady';
  const rank = SIGN_KEYS.map((k) => meanScore(sky, k)).filter((x) => x > v).length;
  return rank < 4 ? 'light' : rank < 8 ? 'steady' : 'demanding';
}

const PICK = { weekly: { good: 2, hard: 1, gap: 2 }, monthly: { good: 4, hard: 2, gap: 4 } };
export function signDays(sky, key, cadence) {
  const p = PICK[cadence];
  if (!p) return { good: [], hard: [] };
  const s = dayScores(sky, key);
  return { good: pickDays(s, 1, p.good, p.gap, 1), hard: pickDays(s, -1, p.hard, p.gap, 1) };
}

/** Everything the writer gets about one sign. Areas are words, never house numbers. */
export function signFacts(sky, key, cadence, lang) {
  // the shared label says „vertini“ (tu); these texts address the reader as „jūs“
  const area = (s) => houseArea(areaOf(key, s), lang).replace('ką vertini', 'kas jums svarbu');
  const at = (p) => sky.planets.find((x) => x.planet === p).sign;
  const own = notableEvents(sky, cadence).filter((e) => e.type !== 'aspect');
  // the reason shown to readers: the event in the most personal area; on a single day, the Moon
  const best = [1, 7, 10, 4, 5].map((a) => own.find((e) => areaOf(key, e.sign) === a)).find(Boolean) || own[0];
  const noon = sky.days[0].moon_sign;
  const reason = cadence === 'daily' || !best
    ? { label: `${lang === 'lt' ? 'Mėnulis' : 'Moon'} ${inSign(noon, lang)}`, area: area(noon) }
    : { label: eventLabel(best, lang), date: best.date, area: area(best.sign) };
  return {
    tone: toneOf(sky, key),
    sunArea: area(at('Sun')),
    moon: cadence === 'monthly' ? [] : sky.days.map((d) => ({ date: d.date, area: area(d.moon_sign), score: MOON_TONE[areaOf(key, d.moon_sign)] })),
    events: own.map((e) => ({ date: e.date, label: eventLabel(e, lang), area: area(e.sign) })),
    background: cadence === 'monthly' ? ['Venus', 'Mars', 'Jupiter', 'Saturn'].map((p) => ({ planet: planet(p, lang), area: area(at(p)) })) : [],
    reason,
    ...signDays(sky, key, cadence),
  };
}

/** Holidays inside the period (Lithuanian calendar for LT; only the days shared everywhere for EN). */
export function periodHolidays(sky, lang) {
  return [...new Set([sky.start.slice(0, 4), sky.end.slice(0, 4)])].flatMap((y) => holidays(+y, lang === 'lt' ? 'LT' : 'XX'))
    .filter((h) => h.date >= sky.start && h.date <= sky.end)
    .map((h) => ({ date: h.date, name: lang === 'lt' ? h.lt : h.en.replace(' (Kūčios)', ''), official: h.official, solemn: h.solemn }));
}
