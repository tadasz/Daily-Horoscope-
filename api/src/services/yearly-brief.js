/**
 * Yearly brief — turns raw astro data into plain-language facts BEFORE the model sees them.
 * (eval/gold/lt-style-notes.md, eval/research/advisor-review*.md)
 *
 * Principles
 * - Code computes every fact; the model only writes. Ages, weekdays, holidays, "firsts", best/worst
 *   months, which day is a good day — all decided here, never inferred by the model.
 * - Astrology is translated into themes ("kantrybės ir jėgų išbandymas") with an optional one-line
 *   plain "why" for the few months where it adds authority. No aspect names, houses or degrees.
 * - Events that are the same for everyone (generic retrogrades, sign ingresses) are flagged `shared`
 *   and kept out of personal readings (they go to the family piece, once per bundle).
 * - Without a birth time there is no Moon sign, Ascendant or houses.
 *
 *   buildBrief(person, astroP, { year })   → brief (pure, JSON)
 *   holidays(year)                         → [{date, lt, en}]
 *   ageInfo(birth_date, year)              → {age, birthday, round, band}
 *   appendix(brief, lang)                  → code-rendered day table + numbers (markdown)
 */
import { MONTHS_LT, MONTHS_EN, formatDate, formatRange, sign } from '../i18n/astro-lt.js';
import { lifePathNumber, personalYear } from './numerology.js';

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const addDays = (isoDate, n) => {
  const t = new Date(`${isoDate}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 86400000);
export const weekday = (isoDate) => new Date(`${isoDate}T12:00:00Z`).getUTCDay(); // 0 = Sunday
export const isWeekend = (isoDate) => [0, 6].includes(weekday(isoDate));
const WEEKDAYS_LT = ['sekmadienis', 'pirmadienis', 'antradienis', 'trečiadienis', 'ketvirtadienis', 'penktadienis', 'šeštadienis'];
const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Gregorian Easter (Anonymous Gregorian algorithm). */
export function easter(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(year, month, day);
}

function firstSunday(year, month) {
  for (let d = 1; d <= 7; d++) if (weekday(iso(year, month, d)) === 0) return iso(year, month, d);
  return null;
}

/** Country of a person from explicit `country` or the birth/home time zone (LT default). */
export function countryOf(person) {
  if (person?.country) return String(person.country).toUpperCase();
  const tz = person?.tz || '';
  if (tz === 'Europe/London') return 'GB';
  if (tz === 'Europe/Dublin') return 'IE';
  return 'LT';
}

function nthSunday(year, month, n) {
  const first = firstSunday(year, month);
  return first ? addDays(first, 7 * (n - 1)) : null;
}

const SOLEMN = new Set(['Visų šventųjų diena', 'Vėlinės']);
// Official public holidays (LT Labour Code art. 123); the rest are cultural hooks (Užgavėnės, Valentino diena…).
const OFFICIAL_LT = new Set(['Naujieji metai', 'Vasario 16-oji', 'Kovo 11-oji', 'Velykos', 'Antroji Velykų diena', 'Gegužės 1-oji',
  'Motinos diena', 'Tėvo diena', 'Joninės', 'Valstybės diena', 'Žolinė', 'Visų šventųjų diena', 'Vėlinės', 'Kūčios', 'Kalėdos',
  'Antroji Kalėdų diena']);
const OFFICIAL_UKIE = new Set(['New Year’s Day', 'St Patrick’s Day', 'Christmas Day', 'Boxing Day', 'St Stephen’s Day']);

/** Calendar hooks for the year (fixed and movable) for a country: 'LT' (default), 'GB', 'IE'. */
export function holidays(year, country = 'LT') {
  const e = easter(year);
  if (country === 'GB' || country === 'IE') {
    const list = [
      [iso(year, 1, 1), 'Naujieji metai', 'Naujuosius metus', 'New Year’s Day'],
      [iso(year, 2, 14), 'Valentino diena', 'Valentino dieną', 'Valentine’s Day'],
      ...(country === 'IE' ? [[iso(year, 3, 17), 'Šv. Patriko diena', 'Šv. Patriko dieną', 'St Patrick’s Day']] : []),
      [addDays(e, -21), 'Motinos diena', 'Motinos dieną', 'Mother’s Day (Mothering Sunday)'],
      [e, 'Velykos', 'Velykas', 'Easter'],
      [nthSunday(year, 6, 3), 'Tėvo diena', 'Tėvo dieną', 'Father’s Day'],
      [iso(year, 10, 31), 'Helovinas', 'Heloviną', 'Halloween'],
      ...(country === 'GB' ? [[iso(year, 11, 5), 'Laužų naktis', 'Laužų naktį', 'Bonfire Night']] : []),
      [iso(year, 12, 24), 'Kūčios', 'Kūčias', 'Christmas Eve'],
      [iso(year, 12, 25), 'Kalėdos', 'Kalėdas', 'Christmas Day'],
      [iso(year, 12, 26), country === 'IE' ? 'Šv. Stepono diena' : 'Antroji Kalėdų diena', country === 'IE' ? 'Šv. Stepono dieną' : 'antrąją Kalėdų dieną', country === 'IE' ? 'St Stephen’s Day' : 'Boxing Day'],
      [iso(year, 12, 31), 'Senųjų metų vakaras', 'Senųjų metų vakarą', 'New Year’s Eve'],
    ];
    return list.map(([date, lt, ltPer, en]) => ({ date, lt, ltPer, en, solemn: false, official: OFFICIAL_UKIE.has(en) }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  const list = [
    // [date, LT name, LT form after "per …", EN]
    [iso(year, 1, 1), 'Naujieji metai', 'Naujuosius metus', 'New Year’s Day'],
    [addDays(e, -47), 'Užgavėnės', 'Užgavėnes', 'Shrove Tuesday (Užgavėnės)'],
    [iso(year, 2, 14), 'Valentino diena', 'Valentino dieną', 'Valentine’s Day'],
    [iso(year, 2, 16), 'Vasario 16-oji', 'Vasario 16-ąją', 'Lithuanian State Day (Feb 16)'],
    [iso(year, 3, 11), 'Kovo 11-oji', 'Kovo 11-ąją', 'Independence Restoration Day (Mar 11)'],
    [e, 'Velykos', 'Velykas', 'Easter'],
    [addDays(e, 1), 'Antroji Velykų diena', 'antrąją Velykų dieną', 'Easter Monday'],
    [iso(year, 5, 1), 'Gegužės 1-oji', 'Gegužės 1-ąją', 'Labour Day (May 1)'],
    [firstSunday(year, 5), 'Motinos diena', 'Motinos dieną', 'Mother’s Day (LT)'],
    [firstSunday(year, 6), 'Tėvo diena', 'Tėvo dieną', 'Father’s Day (LT)'],
    [iso(year, 6, 1), 'Vaikų gynimo diena', 'Vaikų gynimo dieną', 'Children’s Day (LT)'],
    [iso(year, 6, 24), 'Joninės', 'Jonines', 'Midsummer (Joninės)'],
    [iso(year, 7, 6), 'Valstybės diena', 'Valstybės dieną', 'Statehood Day (Jul 6)'],
    [iso(year, 8, 15), 'Žolinė', 'Žolinę', 'Assumption Day (Žolinė)'],
    [iso(year, 11, 1), 'Visų šventųjų diena', 'Visų šventųjų dieną', 'All Saints’ Day'],
    [iso(year, 11, 2), 'Vėlinės', 'Vėlines', 'All Souls’ Day'],
    [iso(year, 12, 24), 'Kūčios', 'Kūčias', 'Christmas Eve (Kūčios)'],
    [iso(year, 12, 25), 'Kalėdos', 'Kalėdas', 'Christmas'],
    [iso(year, 12, 26), 'Antroji Kalėdų diena', 'antrąją Kalėdų dieną', 'Second Day of Christmas'],
    [iso(year, 12, 31), 'Senųjų metų vakaras', 'Senųjų metų vakarą', 'New Year’s Eve'],
  ];
  // living elsewhere (no country table yet): only the days shared everywhere, no Lithuanian state or folk holidays
  const UNIVERSAL = new Set(['Naujieji metai', 'Valentino diena', 'Velykos', 'Kūčios', 'Kalėdos', 'Senųjų metų vakaras']);
  return list.filter(([, lt]) => country === 'LT' || UNIVERSAL.has(lt))
    .map(([date, lt, ltPer, en]) => ({ date, lt, ltPer, en, solemn: SOLEMN.has(lt), official: country === 'LT' && OFFICIAL_LT.has(lt) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ---------------------------------------------------------------------------
// Age (computed here, never by the model)
// ---------------------------------------------------------------------------
/**
 * @returns {{age:number, birthday:string, round:boolean, band:'infant'|'child'|'teen'|'adult'|'senior', firstBirthday:boolean}}
 *   age = the age reached on the birthday in `year`.
 */
export function ageInfo(birthDate, year) {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const age = year - by;
  // Feb 29 birthdays fall on Feb 28 in non-leap years
  const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const birthday = bm === 2 && bd === 29 && !leap(year) ? iso(year, 2, 28) : iso(year, bm, bd);
  const band = age <= 3 ? 'infant' : age <= 12 ? 'child' : age <= 17 ? 'teen' : age >= 65 ? 'senior' : 'adult';
  const round = age === 18 || (age >= 20 && age % 10 === 0) || (age >= 25 && age % 25 === 0);
  return { age, birthday, round, band, firstBirthday: age === 1 };
}

/** LT age phrase for "sulauksite ..." (genitive of the cardinal/collective). */
export function ageGenitiveLT(n) {
  const ones = ['', 'vienerių', 'dvejų', 'trejų', 'ketverių', 'penkerių', 'šešerių', 'septynerių', 'aštuonerių', 'devynerių'];
  const teens = ['dešimties', 'vienuolikos', 'dvylikos', 'trylikos', 'keturiolikos', 'penkiolikos', 'šešiolikos', 'septyniolikos', 'aštuoniolikos', 'devyniolikos'];
  const tensNom = ['', '', 'dvidešimt', 'trisdešimt', 'keturiasdešimt', 'penkiasdešimt', 'šešiasdešimt', 'septyniasdešimt', 'aštuoniasdešimt', 'devyniasdešimt'];
  const tensGen = ['', '', 'dvidešimties', 'trisdešimties', 'keturiasdešimties', 'penkiasdešimties', 'šešiasdešimties', 'septyniasdešimties', 'aštuoniasdešimties', 'devyniasdešimties'];
  if (n < 10) return ones[n];
  if (n < 20) return teens[n - 10];
  if (n === 100) return 'šimto';
  if (n > 100) return String(n);
  const t = Math.floor(n / 10), o = n % 10;
  return o === 0 ? tensGen[t] : `${tensNom[t]} ${ones[o]}`;
}

// ---------------------------------------------------------------------------
// Astro → plain themes
// ---------------------------------------------------------------------------
const SLOW = new Set(['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
const family = (aspect) => (['trine', 'sextile'].includes(aspect) ? 'soft'
  : ['square', 'opposition'].includes(aspect) ? 'hard' : aspect === 'conjunction' ? 'conj' : null);

const THEME = {
  Jupiter: {
    soft: { lt: 'augimas ir palankios progos', en: 'growth and good openings', nature: 'palanku' },
    hard: { lt: 'visko per daug – planų, pažadų, išlaidų', en: 'too much of everything – plans, promises, spending', nature: 'saikas' },
    conj: { lt: 'didelė sėkmės ir augimo banga', en: 'a big wave of luck and growth', nature: 'palanku' },
  },
  Saturn: {
    soft: { lt: 'tvirtumas: susitarimai ir pastangos ilgam', en: 'solid ground: agreements and efforts that last', nature: 'palanku' },
    hard: { lt: 'kantrybės ir jėgų išbandymas', en: 'a test of patience and stamina', nature: 'išbandymas' },
    conj: { lt: 'brandos egzaminas ir didesnė atsakomybė', en: 'a maturity exam and more responsibility', nature: 'išbandymas' },
  },
  Uranus: {
    soft: { lt: 'malonūs netikėtumai ir nauji potyriai', en: 'pleasant surprises and new experiences', nature: 'palanku' },
    hard: { lt: 'staigūs pokyčiai ir noras išsilaisvinti', en: 'sudden changes and an urge to break free', nature: 'lūžis' },
    conj: { lt: 'netikėtas posūkis', en: 'an unexpected turn', nature: 'lūžis' },
  },
  Neptune: {
    soft: { lt: 'įkvėpimas ir svajonės', en: 'inspiration and dreams', nature: 'palanku' },
    hard: { lt: 'rūkas: neaiškumas, nuovargis, sunku apsispręsti', en: 'fog: uncertainty, tiredness, hard to decide', nature: 'rūkas' },
    conj: { lt: 'svajonės ir neaiškumas vienu metu', en: 'dreams and uncertainty at once', nature: 'rūkas' },
  },
  Pluto: {
    soft: { lt: 'gilūs, bet sklandūs pokyčiai', en: 'deep but smooth change', nature: 'palanku' },
    hard: { lt: 'spaudimas keistis, net jei nenorite', en: 'pressure to change, wanted or not', nature: 'išbandymas' },
    conj: { lt: 'gilus virsmas', en: 'a deep transformation', nature: 'lūžis' },
  },
};

const AREA_OF_POINT = {
  Sun: { lt: 'gyvenimo kryptis ir savivertė', en: 'life direction and self-worth' },
  Moon: { lt: 'jausmai, namai ir šeima', en: 'feelings, home and family' },
  Mercury: { lt: 'mintys, žodžiai, sutartys ir dokumentai', en: 'thinking, words, contracts and paperwork' },
  Venus: { lt: 'meilė, vertybės ir pinigai', en: 'love, values and money' },
  Mars: { lt: 'energija, veiksmai ir drąsa', en: 'energy, action and drive' },
  Jupiter: { lt: 'tikėjimas, mokslai ir kelionės', en: 'faith, learning and travel' },
  Saturn: { lt: 'pareigos ir ilgalaikiai planai', en: 'duties and long-term plans' },
  Ascendant: { lt: 'kaip jus mato kiti', en: 'how others see you' },
  Midheaven: { lt: 'karjera ir vardas', en: 'career and reputation' },
  MC: { lt: 'karjera ir vardas', en: 'career and reputation' },
};
const TIME_DEPENDENT = new Set(['Moon', 'Ascendant', 'Midheaven', 'MC', 'Descendant', 'IC']);

const WHY_PLANET = {
  Jupiter: { lt: 'Jupiteris, sėkmės ir augimo planeta', en: 'Jupiter, the planet of luck and growth' },
  Saturn: { lt: 'Saturnas, kantrybės ir ribų planeta', en: 'Saturn, the planet of patience and limits' },
  Uranus: { lt: 'Uranas, netikėtumų planeta', en: 'Uranus, the planet of surprises' },
  Neptune: { lt: 'Neptūnas, svajonių ir rūko planeta', en: 'Neptune, the planet of dreams and fog' },
  Pluto: { lt: 'Plutonas, gilių pokyčių planeta', en: 'Pluto, the planet of deep change' },
};

function cycleFact(planet, fam, { eclipseExact = false } = {}) {
  if (eclipseExact) return { lt: 'taip nutinka retai', en: 'this is rare' };
  // facts are about this planet touching the same birth point (conjunction / 2 hard / 4 soft contacts per cycle)
  if (planet === 'Saturn') return fam === 'conj'
    ? { lt: 'taip nutinka maždaug kartą per dvidešimt devynerius metus', en: 'about once every 29 years' }
    : fam === 'hard' ? { lt: 'panašūs išbandymai grįžta maždaug kas septynerius metus', en: 'similar tests come round about every 7 years' }
      : { lt: 'tokia atrama ateina maždaug kas septynerius metus', en: 'this kind of support comes about every 7 years' };
  if (planet === 'Jupiter') return fam === 'conj'
    ? { lt: 'taip nutinka maždaug kartą per dvylika metų', en: 'about once every 12 years' }
    : fam === 'hard' ? { lt: 'toks laikotarpis pasikartoja kas trejus ar ketverius metus', en: 'this comes round every three or four years' }
      : { lt: 'panaši proga pasitaiko maždaug kas trejus metus', en: 'a chance like this comes about every three years' };
  if (planet === 'Uranus') return fam === 'soft'
    ? { lt: 'toks netikėtumų laikotarpis pasitaiko maždaug kas dvidešimt metų', en: 'about every 20 years' }
    : { lt: 'panašus laikotarpis pasitaiko maždaug kas dvidešimt metų', en: 'about every 20 years' };
  if (['Neptune', 'Pluto'].includes(planet) && fam !== 'soft') return { lt: 'tai nutinka kartą ar du per gyvenimą', en: 'once or twice in a lifetime' };
  return null;
}

const inYearRange = (s, e, year) => (s || '') <= `${year}-12-31` && (e || s || '') >= `${year}-01-01`;

/** Raw events → periods (passes of the same planet/aspect/point merged). */
export function buildPeriods(events, { year, hasTime }) {
  const groups = new Map();
  for (const e of events || []) {
    if (!inYearRange(e.start, e.end, year) && !(e.exact || []).some((d) => d.startsWith(String(year)))) continue;
    let key, theme, area, why, shared = false, planet = e.transit_planet, fam = family(e.aspect);
    const point = e.natal_point;
    if (point && TIME_DEPENDENT.has(point) && !hasTime) continue;

    if (e.type === 'transit_aspect') {
      if (!SLOW.has(planet) || !fam || !THEME[planet]?.[fam]) continue;
      if ((e.weight ?? 0) < 2) continue;
      key = `${planet}|${e.aspect}|${point}`;
      theme = THEME[planet][fam];
      area = AREA_OF_POINT[point];
      why = WHY_PLANET[planet];
    } else if (e.type === 'eclipse') {
      if (e.eclipse_subtype === 'penumbral' || (e.orb ?? 9) > 3) continue;
      key = `eclipse|${e.exact?.[0]}|${point}`;
      planet = 'eclipse';
      fam = 'eclipse';
      const solar = e.eclipse_kind === 'solar';
      theme = { lt: 'posūkis', en: 'a turning point', nature: 'lūžis' };
      area = AREA_OF_POINT[point];
      why = {
        lt: `${formatDate(e.exact?.[0], 'lt')} įvyks ${e.eclipse_subtype === 'total' ? 'visiškas ' : ''}${solar ? 'Saulės' : 'Mėnulio'} užtemimas`,
        en: `on ${formatDate(e.exact?.[0], 'en')} there is a ${e.eclipse_subtype === 'total' ? 'total ' : ''}${solar ? 'solar' : 'lunar'} eclipse`,
      };
    } else if (e.type === 'retrograde') {
      const touched = e.natal_points_touched || [];
      shared = true; // same for everyone: family piece / one practical note, never a personal theme
      key = `retro|${planet}|${e.start}`;
      if (planet === 'Mercury') theme = { lt: 'laikas viską tikrinti dukart: dokumentai, žinutės, technika, kelionės', en: 'time to double-check: paperwork, messages, gadgets, travel', nature: 'sulėtėjimas' };
      else if (planet === 'Mars') theme = { lt: 'didesni darbai ir sumanymai sulėtės, kai ką teks taisyti iš naujo', en: 'bigger projects slow down and some need redoing', nature: 'sulėtėjimas' };
      else if (planet === 'Venus') theme = { lt: 'grįžta seni jausmai ir senos išlaidos', en: 'old feelings and old expenses return', nature: 'sulėtėjimas' };
      else continue;
      area = touched.length ? AREA_OF_POINT[touched[0]] : null;
      why = null;
    } else if (e.type === 'ingress') {
      shared = true;
      key = `ingress|${planet}|${e.start}`;
      theme = { lt: `${planet === 'Jupiter' ? 'naujas augimo ciklas' : 'naujas etapas'}`, en: 'a new phase', nature: 'pradžia' };
      area = null;
      why = null;
    } else continue;

    const g = groups.get(key) || {
      key, planet, aspect: e.aspect || null, point: point || null, family: fam, shared,
      theme, area, why, passes: [], weight: 0, orb: e.orb ?? null, eclipse: e.type === 'eclipse' ? { kind: e.eclipse_kind, subtype: e.eclipse_subtype } : null,
    };
    g.passes.push({ start: e.start, end: e.end, peaks: e.type === 'retrograde' || e.type === 'ingress' ? [] : (e.exact || []).filter(Boolean) });
    g.weight = Math.max(g.weight, e.weight ?? 0);
    groups.set(key, g);
  }

  const periods = [...groups.values()].map((g) => {
    g.passes.sort((a, b) => a.start.localeCompare(b.start));
    const start = g.passes[0].start, end = g.passes[g.passes.length - 1].end;
    const peaks = g.passes.flatMap((p) => p.peaks).filter((d) => d.startsWith(String(year)));
    const cyc = g.planet === 'eclipse' ? cycleFact(null, null, { eclipseExact: (g.orb ?? 9) < 1 }) : cycleFact(g.planet, g.family);
    return {
      key: g.key, shared: g.shared, planet: g.planet, family: g.family,
      theme_lt: g.theme.lt, theme_en: g.theme.en, nature: g.theme.nature,
      area_lt: g.area?.lt || null, area_en: g.area?.en || null,
      start, end, peaks,
      passes: g.passes.map(({ start: s, end: e }) => ({ start: s, end: e })),
      started_before_year: start < `${year}-01-01`,
      continues_after_year: end > `${year}-12-31`,
      long: daysBetween(start, end) >= 28,
      why_lt: g.why ? `${g.why.lt}${cyc ? ` – ${cyc.lt}` : ''}` : null,
      why_en: g.why ? `${g.why.en}${cyc ? ` – ${cyc.en}` : ''}` : null,
      weight: g.weight,
    };
  });
  const MIN_DAYS = 21, MAX_THEMES = 6;
  const dur = (p) => Math.max(...p.passes.map((x) => daysBetween(x.start, x.end)));
  // merge same planet + same kind when their windows overlap or nearly touch (one theme, several life areas)
  const merged = [];
  for (const p of periods.filter((x) => !x.shared && x.planet !== 'eclipse').sort((a, b) => a.start.localeCompare(b.start))) {
    const m = merged.find((q) => q.planet === p.planet && q.family === p.family
      && daysBetween(q.end, p.start) <= 14 && daysBetween(p.end, q.start) <= 14);
    if (!m) { merged.push({ ...p, passes: [...p.passes], peaks: [...p.peaks] }); continue; }
    if (p.area_lt && m.area_lt && !m.area_lt.includes(p.area_lt)) { m.area_lt = `${m.area_lt}; ${p.area_lt}`; m.area_en = `${m.area_en}; ${p.area_en}`; }
    m.passes = [...m.passes, ...p.passes].sort((a, b) => a.start.localeCompare(b.start))
      .reduce((acc, x) => { const l = acc[acc.length - 1]; if (l && daysBetween(l.end, x.start) <= 14) { if (x.end > l.end) l.end = x.end; } else acc.push({ ...x }); return acc; }, []);
    m.peaks = [...new Set([...m.peaks, ...p.peaks])].sort();
    m.start = m.passes[0].start; m.end = m.passes[m.passes.length - 1].end;
    m.continues_after_year = m.end > `${year}-12-31`;
    m.weight = Math.max(m.weight, p.weight);
    m.key = `${m.key}+${p.key}`;
  }
  const personal = [...merged, ...periods.filter((x) => x.planet === 'eclipse')]
    .filter((p) => p.planet === 'eclipse' || dur(p) >= MIN_DAYS)
    .sort((a, b) => b.weight - a.weight).slice(0, MAX_THEMES);
  return [...personal, ...periods.filter((p) => p.shared)].sort((a, b) => a.start.localeCompare(b.start));
}

// ---------------------------------------------------------------------------
// Months
// ---------------------------------------------------------------------------
const VERDICT_LT = { favorable: 'palankus', tense: 'įtemptas', fateful: 'lemtingas', calm: 'ramus, lygus' };
const VERDICT_EN = { favorable: 'favourable', tense: 'demanding', fateful: 'pivotal', calm: 'calm, even' };

const AREA_BY_BAND = {
  adult: { love: ['meilė ir artimieji', 'love and family'], work: ['darbas', 'work'], money: ['pinigai', 'money'], health: ['sveikata ir energija', 'health and energy'] },
  senior: { love: ['artimieji', 'family and friends'], work: ['namai ir sumanymai', 'home and projects'], money: ['pinigai', 'money'], health: ['sveikata ir energija', 'health and energy'] },
  teen: { love: ['draugai', 'friends'], work: ['mokslai', 'school'], money: ['pomėgiai', 'hobbies'], health: ['savijauta ir energija', 'well-being and energy'] },
  child: { love: ['draugai ir žaidimai', 'friends and play'], work: ['mokykla ir pomėgiai', 'school and hobbies'], money: ['pomėgiai', 'hobbies'], health: ['savijauta', 'well-being'] },
};
const WEEKDAY_AREAS = new Set(['work', 'money']);

function pickBestDay(m, area, superl, solemn = new Set()) {
  const lucky = (m.lucky_days || []).filter((d) => !solemn.has(d));
  if (!lucky.length) return null;
  const yearBest = Object.entries(superl || {}).filter(([k, d]) => k.startsWith('best_') && lucky.includes(d)).map(([k, d]) => ({ k, d }));
  // a "best of the year" day in this month always wins, its use follows its kind and weekday
  if (yearBest.length) {
    const { k, d } = yearBest[0];
    const use = k === 'best_day' ? (isWeekend(d) ? 'rest' : area) : k.replace(/^best_|_day$/g, '');
    return { date: d, use: WEEKDAY_AREAS.has(use) && isWeekend(d) ? 'rest' : use, year_best: k };
  }
  if (WEEKDAY_AREAS.has(area)) {
    const wd = lucky.find((d) => !isWeekend(d));
    if (wd) return { date: wd, use: area };
  }
  const d = lucky[0];
  return { date: d, use: isWeekend(d) && WEEKDAY_AREAS.has(area) ? 'rest' : area };
}

// Warning pool by age band and area: each warning is offered at most once a year (rulebook: no repeated tics).
const WARNINGS = {
  adult: {
    health: ['nugara ir sąnariai: nekelkite sunkių daiktų', 'nevairuokite pavargę ir neskubėkite kelyje', 'peršalimas: šilčiau rengtis, daugiau miegoti', 'nepersitempkite sportuodami', 'akys ir ekranai: daugiau pertraukų', 'miegas: eiti gulti anksčiau'],
    money: ['impulsyvūs pirkiniai', 'paskolos artimiesiems', 'smulkus sutarčių šriftas', 'nuolaidų ir akcijų spąstai'],
    work: ['skuboti pažadai', 'ginčai laiškais ir žinutėmis', 'per daug darbų vienu metu'],
    love: ['neišsakyti lūkesčiai', 'aštrus žodis, kurio vėliau gailėsitės'],
  },
  senior: {
    health: ['slidūs laiptai ir kopėčios', 'peršalimas: šilčiau rengtis', 'nepersitempkite sode ar namų darbuose', 'vaistus ir gydytojo patarimus vertinkite rimtai', 'nevairuokite pavargę'],
    money: ['telefoniniai sukčiai ir „skubūs“ prašymai', 'impulsyvūs pirkiniai'],
    work: ['per daug svetimų rūpesčių', 'remontas vienam – geriau su pagalba'],
    love: ['neišsakytos nuoskaudos', 'per didelis rūpestis kitais savo sąskaita'],
  },
  teen: {
    health: ['miegas ir ekranai vakare', 'traumos sporte – apšilkite', 'nuovargis prieš atsiskaitymus'],
    money: ['kišenpinigiai išleisti per vieną dieną'],
    work: ['atidėliojami namų darbai', 'per daug būrelių vienu metu'],
    love: ['gandai ir žinutės, kurių vėliau gailėsitės', 'nesutarimai su draugais'],
  },
  child: { health: ['miegas ir ekranai', 'atsargiai žaidžiant lauke'], money: [], work: ['nuovargis po mokyklos'], love: ['susipykimai su draugais'] },
  infant: { health: [], money: [], work: [], love: [] },
};

function warningPicker(band) {
  const pool = WARNINGS[band] || WARNINGS.adult;
  const used = new Set();
  return (area) => {
    const list = pool[area]?.length ? pool[area] : pool.health;
    const w = (list || []).find((x) => !used.has(x));
    if (w) used.add(w);
    return w || null;
  };
}

/**
 * Build the brief for one person.
 * @param {{name:string, birth_date:string, birth_time?:string, gender?:'m'|'f'}} person
 * @param {object} astroP   astro.people[id] from fetchAstro()
 */
/**
 * Idioms the writer may use: code assigns ONE per reading (different within a family), so the same saying
 * does not appear in every reading (advisor review 4: "pinigai mėgsta tylą" in 6 of 8). [text, check regex source]
 */
export const IDIOMS_LT = [
  ['apsišarvuoti kantrybe', 'apsišarvu\\p{L}* kantryb\\p{L}*'],
  ['pinigai mėgsta tylą', 'pinigai mėgsta tyl\\p{L}*'],
  ['iš mažų upelių didelės upės', 'iš mažų upelių'],
  ['rytas už vakarą protingesnis', 'rytas už vakarą'],
  ['gera pradžia – pusė darbo', 'gera pradžia\\s*[–-]?\\s*pusė darbo'],
  ['žodis – ne žvirblis', 'ne žvirbl\\p{L}*'],
  ['ne dievai puodus lipdo', 'ne dievai puodus lipd\\p{L}*'],
  ['kas lėtai, tas tikrai', 'kas lėtai,? tas tikrai'],
  ['kas ieško, tas randa', 'kas ieško,? tas rand\\p{L}*'],
  ['ne viskas auksas, kas auksu žiba', 'auksu žib\\p{L}*'],
  ['visur gerai, bet namie geriausia', 'namie geriausia'],
  ['geriau vėliau negu niekada', 'geriau vėliau ne(?:gu|i) niekada'],
  ['kuo toliau į mišką, tuo daugiau medžių', 'tuo daugiau medžių'],
];
/** Overview opener and closing frame, rotated by the idiom index so a family does not get identical frames. */
export const OPENERS_LT = ['pradėkite ryškiu vaizdu iš kasdienybės', 'pradėkite trumpu teiginiu apie metų esmę', 'pradėkite vienu klausimu skaitytojui',
  'pradėkite metų laiko ar šventės vaizdu', 'pradėkite trumpu teiginiu apie metų esmę'];
export const CLOSINGS_LT = ['pradėkite „2028-uosius pasitiksite…“', 'pradėkite „Metus baigsite…“', 'pradėkite „Kitąmet…“',
  'pradėkite „Į 2028-uosius įžengsite…“', 'pradėkite tuo, ką verta pasiimti iš šių metų'];
/** Stable default idiom for a person id. */
export function defaultIdiom(id) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h % IDIOMS_LT.length;
}

export function buildBrief(person, astroP, { year = 2027, standalone = false, idiom = null } = {}) {
  const hasTime = !!person.birth_time && astroP.chart.birth_time_known !== false;
  const age = ageInfo(person.birth_date, year);
  const infant = age.band === 'infant';
  const ds = astroP.day_scores || {};
  const superl = ds.superlatives || {};
  const allPeriods = buildPeriods(astroP.transits?.events, { year, hasTime });
  const periods = infant ? [] : allPeriods.filter((p) => !p.shared);
  const shared = allPeriods.filter((p) => p.shared);
  const country = countryOf(person);
  const hol = holidays(year, country);
  const solemnDays = new Set(hol.filter((h) => h.solemn).map((h) => h.date));
  const warnings = warningPicker(age.band);
  const [, bm, bd] = person.birth_date.split('-').map(Number);

  const months = (ds.months || []).map((m) => {
    const mm = pad(m.month);
    const inMonth = (d) => d && d.slice(5, 7) === mm && d.startsWith(String(year));
    const calm = Math.abs(m.mean_score ?? 0) < 0.3;
    const verdict = calm ? 'calm' : m.verdict;
    const band = AREA_BY_BAND[age.band] || AREA_BY_BAND.adult;
    const areaEntries = Object.entries(m.area_means || {}).sort((a, b) => b[1] - a[1]);
    const strongest = m.strongest_area || areaEntries[0]?.[0];
    const weakest = areaEntries.length ? areaEntries[areaEntries.length - 1] : null;
    const best = pickBestDay(m, strongest, superl, solemnDays);
    const starting = periods.filter((p) => inMonth(p.start) || (m.month === 1 && p.started_before_year));
    const returning = periods.filter((p) => p.passes.slice(1).some((x) => inMonth(x.start)));
    const peaking = periods.filter((p) => p.peaks.some(inMonth));
    const ending = periods.filter((p) => inMonth(p.end) && !p.continues_after_year);
    const active = periods.filter((p) => p.passes.some((x) => x.start <= `${year}-${mm}-31` && x.end >= `${year}-${mm}-01`));
    // caution day: only in demanding months or when a hard period peaks; prefer the day nearest a peak
    let caution = null;
    const hardPeak = peaking.find((p) => ['išbandymas', 'rūkas', 'lūžis'].includes(p.nature));
    if ((m.difficult_days || []).length && (verdict === 'tense' || verdict === 'fateful' || hardPeak)) {
      const peak = hardPeak?.peaks.find(inMonth);
      caution = peak
        ? [...m.difficult_days].sort((a, b) => Math.abs(daysBetween(a, peak)) - Math.abs(daysBetween(b, peak)))[0]
        : m.difficult_days[0];
    }
    if (superl.hardest_day && inMonth(superl.hardest_day)) caution = superl.hardest_day;
    if (caution && solemnDays.has(caution)) caution = (m.difficult_days || []).find((d) => !solemnDays.has(d)) || null;
    const warnArea = weakest && weakest[1] < 0 ? weakest[0] : 'health';
    const warning = !infant && caution ? warnings(warnArea) : null;
    return {
      month: m.month,
      verdict,
      score: Math.round((m.mean_score ?? 0) * 100) / 100,
      strongest: infant ? null : strongest,
      strongest_label: infant ? null : (band[strongest] || [strongest, strongest]),
      weakest: infant || !weakest || weakest[1] >= 0 ? null : weakest[0],
      weakest_label: infant || !weakest || weakest[1] >= 0 ? null : (band[weakest[0]] || [weakest[0], weakest[0]]),
      best_day: best && { ...best, weekday: weekday(best.date) },
      caution_day: caution && { date: caution, weekday: weekday(caution), year_hardest: caution === superl.hardest_day },
      lucky_days: m.lucky_days || [],
      difficult_days: m.difficult_days || [],
      fonas: starting.map((p) => p.key),
      returns: returning.map((p) => p.key),
      warning,
      starts: starting.map((p) => p.key),
      peaks: peaking.map((p) => ({ key: p.key, dates: p.peaks.filter(inMonth) })),
      ends: ending.map((p) => p.key),
      active: active.map((p) => p.key),
      holidays: hol.filter((h) => inMonth(h.date)),
      birthday: bm === m.month ? { date: age.birthday, age: age.age, round: age.round, weekday: weekday(age.birthday),
        holiday: hol.find((h) => h.date === age.birthday)?.ltPer || null } : null,
      shared: shared.filter((p) => p.passes.some((x) => x.start <= `${year}-${mm}-31` && x.end >= `${year}-${mm}-01`)).map((p) => p.key),
    };
  });

  // ranked months (by mean score)
  const ranked = [...(ds.months || [])].sort((a, b) => (b.mean_score ?? 0) - (a.mean_score ?? 0)).map((m) => m.month);
  const seasonMean = (ms) => {
    const xs = (ds.months || []).filter((m) => ms.includes(m.month)).map((m) => m.mean_score ?? 0);
    return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : 0;
  };
  const [y, mo, d] = person.birth_date.split('-').map(Number);
  const lp = lifePathNumber(y, mo, d);
  const py = personalYear(mo, d, year);

  return {
    year,
    standalone,
    idiom: infant ? null : (idiom ?? defaultIdiom(person.id)),
    country,
    name: person.name,
    gender: person.gender || null,
    has_birth_time: hasTime,
    sun_sign: astroP.chart.sun_sign,
    moon_sign: hasTime ? astroP.chart.moon_sign : null,
    rising_sign: hasTime ? astroP.chart.rising_sign : null,
    age,
    periods,
    shared_periods: shared,
    months,
    ranking: {
      best_months: ranked.slice(0, 3),
      worst_months: ranked.slice(-2).reverse(),
      seasons: { winter: seasonMean([1, 2, 12]), spring: seasonMean([3, 4, 5]), summer: seasonMean([6, 7, 8]), autumn: seasonMean([9, 10, 11]) },
      season_order: Object.entries({ winter: seasonMean([1, 2, 12]), spring: seasonMean([3, 4, 5]), summer: seasonMean([6, 7, 8]), autumn: seasonMean([9, 10, 11]) })
        .sort((a, b) => b[1] - a[1]).map(([k]) => k),
      year_days: superl,
    },
    numbers: infant ? null : {
      personal_year: py, life_path: lp,
      lucky_numbers: [...new Set([py, lp, lp + py, d])].filter((n) => n > 0 && n <= 50).sort((a, b) => a - b),
    },
  };
}

// ---------------------------------------------------------------------------
// Brief → prompt text (LT / EN)
// ---------------------------------------------------------------------------
const USE_LT_BY_BAND = {
  adult: { work: 'darbui', money: 'pinigų reikalams', love: 'širdžiai ir artimiesiems', health: 'sveikatai ir judėjimui', rest: 'poilsiui, šeimai ar planams' },
  senior: { work: 'namų darbams ir sumanymams', money: 'pinigų reikalams', love: 'artimiesiems ir svečiams', health: 'sveikatai ir pasivaikščiojimams', rest: 'poilsiui ir artimiesiems' },
  teen: { work: 'mokslams ir atsiskaitymams', money: 'pomėgiams', love: 'draugams', health: 'sportui ir judėjimui', rest: 'poilsiui ir draugams' },
  child: { work: 'mokyklai ir būreliams', money: 'pomėgiams', love: 'draugams ir žaidimams', health: 'judėjimui lauke', rest: 'šeimos išvykai' },
};
const USE_EN_BY_BAND = {
  adult: { work: 'work', money: 'money matters', love: 'love and family', health: 'health and exercise', rest: 'rest, family or planning' },
  senior: { work: 'jobs around the house and projects', money: 'money matters', love: 'family and visitors', health: 'health and walks', rest: 'rest and family' },
  teen: { work: 'school and tests', money: 'hobbies', love: 'friends', health: 'sport and exercise', rest: 'rest and friends' },
  child: { work: 'school and clubs', money: 'hobbies', love: 'friends and play', health: 'playing outdoors', rest: 'a family outing' },
};
const SEASON_LT = { winter: 'žiema', spring: 'pavasaris', summer: 'vasara', autumn: 'ruduo' };
const BAND_LT = {
  infant: 'kūdikis ar mažylis (iki 3 m.): skaitinys skirtas TĖVAMS; tik nuotaika, miegas, žaidimai, atradimai, dienos ritmas. Jokių pinigų, darbo, meilės, numerologijos; jokių spėjimų apie pirmus žodžius ar žingsnius; „pirmas/pirmoji“ – tik jei pažymėta duomenyse.',
  child: 'vaikas (4–12 m.): draugai, žaidimai, mokykla, pomėgiai, savijauta. Jokių pinigų, darbo, meilės.',
  teen: 'paauglys (13–17 m.): draugai, mokslai, pomėgiai, savijauta. Jokių meilės, sutarčių, atlyginimų.',
  adult: 'suaugęs: meilė ir artimieji, darbas ir pinigai, sveikata.',
  senior: 'vyresnio amžiaus (65+): artimieji, namai ir sumanymai, sveikata ir energija. Jokio karjeros kopimo ar pažinčių klišių.',
};
const BAND_EN = {
  infant: 'baby/toddler (under 3): the reading is for the PARENTS; only mood, sleep, play, discoveries, routine. No money, work, love or numerology; no predictions of first words or steps; "first" only when flagged in the data.',
  child: 'child (4–12): friends, play, school, hobbies, well-being. No money, work or love.',
  teen: 'teenager (13–17): friends, school, hobbies, well-being. No love, contracts or pay.',
  adult: 'adult: love and family, work and money, health.',
  senior: 'older adult (65+): family and friends, home and projects, health and energy. No career climbing, no dating clichés.',
};

function fmtDay(d, lang) {
  if (!d) return null;
  const wd = lang === 'lt' ? WEEKDAYS_LT[weekday(d)] : WEEKDAYS_EN[weekday(d)];
  return `${formatDate(d, lang)} (${wd})`;
}

/** Plain-language brief for the prompt. */
export function briefText(b, lang = 'lt') {
  const lt = lang === 'lt';
  const L = [];
  const mName = (m) => (lt ? MONTHS_LT.nom[m - 1] : MONTHS_EN[m - 1]);
  const pById = new Map([...b.periods, ...b.shared_periods].map((p, i) => [p.key, p]));
  const q = (t) => (lt ? `„${t}“` : `"${t}"`);
  const pid = (key) => { const p = b.periods.find((x) => x.key === key); return p ? q(lt ? p.theme_lt : p.theme_en) + (p.area_lt ? ` (${lt ? p.area_lt : p.area_en})` : '') : ''; };
  const USE = (lt ? USE_LT_BY_BAND : USE_EN_BY_BAND)[b.age.band] || (lt ? USE_LT_BY_BAND : USE_EN_BY_BAND).adult;
  const infant = b.age.band === 'infant';

  if (lt) {
    L.push(`VARDAS: ${b.name}`);
    L.push(b.gender === 'f' ? 'Lytis: moteris (derinkite žodžius moteriškąja gimine: pavargusi, atsargi).'
      : b.gender === 'm' ? 'Lytis: vyras (derinkite žodžius vyriškąja gimine: pavargęs, atsargus).'
        : 'Lytis nežinoma: rinkitės formuluotes, kurios nuo lyties nepriklauso.');
    L.push(`Amžius: ${b.year} m. ${formatDate(b.age.birthday, 'lt')} sueis ${b.age.age} (rašykite „${infant ? 'sulauks' : 'sulauksite'} ${ageGenitiveLT(b.age.age)}“)${b.age.firstBirthday ? ' – PIRMASIS GIMTADIENIS' : b.age.round ? ' – APVALI SUKAKTIS' : ' – ne jubiliejus, nesureikšminkite'}.`);
    L.push(`Amžiaus grupė: ${BAND_LT[b.age.band]}`);
    if (!infant) {
      const k = b.idiom ?? 0;
      L.push(`PRADŽIA (overview): ${OPENERS_LT[k % OPENERS_LT.length]}. PABAIGA (closing): ${CLOSINGS_LT[k % CLOSINGS_LT.length]}.`);
    }
    if (b.idiom != null) L.push(`POSAKIS (vienintelis leidžiamas, ne daugiau kaip kartą, tik ten, kur tinka): „${IDIOMS_LT[b.idiom][0]}“.`);
    L.push(`Saulės ženklas: ${sign(b.sun_sign, 'lt') || '–'}${b.has_birth_time ? '' : ' (gimimo laikas nežinomas: Mėnulio ženklo, Ascendento ir namų nėra – apie juos nerašykite)'}.`);
  } else {
    L.push(`NAME: ${b.name}`);
    L.push(`Age: turns ${b.age.age} on ${formatDate(b.age.birthday, 'en')}${b.age.round ? ' – A ROUND BIRTHDAY' : ' – not a milestone, do not make it one'}.`);
    L.push(`Age band: ${BAND_EN[b.age.band]}`);
    L.push(`Sun sign: ${sign(b.sun_sign, 'en') || '–'}${b.has_birth_time ? '' : ' (birth time unknown: no Moon sign, Ascendant or houses – do not mention them)'}.`);
  }

  if (!infant) {
    const r = b.ranking;
    L.push(lt
      ? `\nMETŲ EIGA: geriausi mėnesiai – ${r.best_months.map(mName).join(', ')}; sunkiausi – ${r.worst_months.map(mName).join(', ')}. Metų laikai nuo palankiausio: ${r.season_order.map((k) => SEASON_LT[k]).join(', ')}. Teiginius „geriausias / sunkiausias“ rašykite tik pagal tai; skaičių ir „vidurkių“ neminėkite.`
      : `\nSHAPE OF THE YEAR: best months – ${r.best_months.map(mName).join(', ')}; hardest – ${r.worst_months.map(mName).join(', ')}. Seasons from best to hardest: ${r.season_order.join(', ')}. Make "best/hardest" claims only from this; never mention numbers or "averages".`);
    const yd = r.year_days || {};
    const ydl = [['best_day', 'geriausia metų diena', 'best day of the year'], ['hardest_day', 'sunkiausia metų diena', 'hardest day of the year'],
      ['best_work_day', 'geriausia darbo diena', 'best work day'], ['best_love_day', 'geriausia diena širdžiai', 'best day for love'],
      ['best_money_day', 'geriausia pinigų diena', 'best money day'], ['best_health_day', 'geriausia sveikatos diena', 'best health day']]
      .filter(([k]) => yd[k] && !(k === 'best_work_day' && ['senior', 'teen', 'child'].includes(b.age.band)))
      .map(([k, l, e]) => `${lt ? l : e}: ${fmtDay(yd[k], lang)}`);
    if (ydl.length) L.push(`${lt ? 'Metų dienos' : 'Days of the year'}: ${ydl.join('; ')}.`);

    if (b.periods.length) {
      L.push(lt ? '\nILGESNI LAIKOTARPIAI (temos; astrologija skliaustuose – tik eilutėms „Kodėl“; temų pavadinimus perpasakokite savais žodžiais):' : '\nLONGER PERIODS (themes; astrology in brackets – only for "Why" lines; retell theme names in your own words):');
      b.periods.forEach((p, i) => {
        const passes = p.passes.map((x) => formatRange(x.start, x.end, lang, { year: 'auto' })).join(lt ? ' ir vėl ' : ' and again ');
        const flags = [p.started_before_year && (lt ? 'prasidėjo dar praėjusiais metais' : 'started last year'),
          p.continues_after_year && (lt ? 'tęsis ir kitais metais' : 'continues into next year'),
          p.passes.length > 1 && (lt ? 'grįš antrą kartą' : 'returns a second time')].filter(Boolean);
        L.push(`- ${q(lt ? p.theme_lt : p.theme_en)}${p.area_lt ? ` – ${lt ? p.area_lt : p.area_en}` : ''}. ${lt ? 'Kada' : 'When'}: ${passes}${p.peaks.length ? `; ${lt ? 'stipriausia' : 'peak'} ${p.peaks.map((d) => formatDate(d, lang)).join(', ')}` : ''}.${flags.length ? ` (${flags.join('; ')})` : ''}${p.why_lt ? ` [${lt ? 'Kodėl' : 'Why'}: ${lt ? p.why_lt : p.why_en}]` : ''}`);
      });
    }
    const sharedPractical = b.shared_periods.filter((p) => p.planet === 'Mercury' || p.planet === 'Mars');
    if (b.standalone && sharedPractical.length) {
      L.push(lt ? '\nBENDRI VISIEMS (ne asmeniniai; jei norite, praktiškai paminėkite ne daugiau kaip vieną per metus):' : '\nSHARED BY EVERYONE (not personal; mention at most one per year, practically):');
      sharedPractical.forEach((p) => L.push(`- ${lt ? p.theme_lt : p.theme_en}: ${formatRange(p.start, p.end, lang)}`));
    }
    if (b.numbers) {
      L.push(lt
        ? `\nNUMEROLOGIJA: asmeniniai metai ${b.numbers.personal_year}. Sakykite „pagal numerologiją…“, ne „skaičiai sako“.`
        : `\nNUMEROLOGY: Personal Year ${b.numbers.personal_year}.`);
    }
  } else {
    L.push(lt ? '\nMažylio skaitinys: jokių planetų, laikotarpių ir numerologijos. Platesnis kontekstas – raidos tarpsnis kaip intervalas, ne spėjimas („šiuo metu daugelis mažylių…“).'
      : '\nBaby reading: no planets, periods or numerology. The longer background is a developmental stage described as a range, not a prediction.');
  }

  L.push(lt ? '\nMĖNESIAI:' : '\nMONTHS:');
  for (const m of b.months) {
    const parts = [];
    const v = lt ? VERDICT_LT[m.verdict] : VERDICT_EN[m.verdict];
    parts.push(`${mName(m.month).toUpperCase()} – ${v}`);
    if (infant) {
      parts.push(lt ? `ramesnės dienos: ${m.lucky_days.map((d) => +d.slice(8)).join(', ')}; irzlesnės: ${m.difficult_days.map((d) => +d.slice(8)).join(', ')}`
        : `calmer days: ${m.lucky_days.map((d) => +d.slice(8)).join(', ')}; fussier: ${m.difficult_days.map((d) => +d.slice(8)).join(', ')}`);
    } else {
      if (m.strongest_label) parts.push(`${lt ? 'stipriausia sritis' : 'strongest area'}: ${m.strongest_label[lt ? 0 : 1]}`);
      if (m.weakest_label) parts.push(`${lt ? 'silpniausia' : 'weakest'}: ${m.weakest_label[lt ? 0 : 1]}`);
    }
    if (m.fonas.length) parts.push(`${lt ? 'platesnis kontekstas prasideda' : 'longer background starts'}: ${m.fonas.map(pid).join(', ')}`);
    const act = m.active.filter((k) => !m.fonas.includes(k) && !(m.returns || []).includes(k));
    if (act.length) parts.push(`${lt ? 'tęsiasi' : 'ongoing'}: ${act.map(pid).join(', ')}`);
    if (m.peaks.length) parts.push(`${lt ? 'stipriausia' : 'peaks'}: ${m.peaks.map((x) => `${pid(x.key)} ${x.dates.map((d) => formatDate(d, lang)).join(', ')}`).join('; ')}`);
    if (m.returns?.length) parts.push(`${lt ? 'GRĮŽTA (vėl prasideda)' : 'RETURNS'}: ${m.returns.map(pid).join(', ')}`);
    if (m.ends.length) parts.push(`${lt ? 'baigiasi' : 'ends'}: ${m.ends.map(pid).join(', ')}`);
    if (m.best_day) parts.push(`${lt ? 'GERIAUSIA DIENA' : 'BEST DAY'}: ${fmtDay(m.best_day.date, lang)} – ${infant ? (lt ? 'išvykai, svečiams ar naujai patirčiai' : 'an outing, visitors or something new') : USE[m.best_day.use] || m.best_day.use}${m.best_day.year_best ? (lt ? ' (metų geriausia)' : ' (best of the year)') : ''}`);
    if (m.caution_day) parts.push(`${lt ? 'atsargiau' : 'careful'}: ${fmtDay(m.caution_day.date, lang)}${m.caution_day.year_hardest ? (lt ? ' (sunkiausia metų diena)' : ' (hardest day of the year)') : ''}`);
    if (m.warning) parts.push(`${lt ? 'įspėjimo tema (naudokite šią, ne kitą; perpasakokite savais žodžiais)' : 'warning topic (use this one)'}: ${m.warning}`);
    if (m.birthday) {
      parts.push(lt
        ? `GIMTADIENIS ${fmtDay(m.birthday.date, lang)}${m.birthday.holiday ? `, per ${m.birthday.holiday}` : ''}: sulauks ${ageGenitiveLT(m.birthday.age)}${m.birthday.age === 1 ? ' – pirmasis gimtadienis' : m.birthday.round ? ' (jubiliejus)' : ''}`
        : `BIRTHDAY ${fmtDay(m.birthday.date, lang)}: turns ${m.birthday.age}${m.birthday.round ? ' (milestone)' : ''}`);
    }
    if (m.holidays.length) parts.push(`${lt ? 'šventės (minėkite tik jei tinka patarimui)' : 'holidays (mention only if it fits the advice)'}: ${m.holidays.map((h) => `${lt ? h.lt : h.en} (${formatDate(h.date, lang)})${h.solemn ? (lt ? ' – rimties diena, ne šventimui' : ' – a solemn day') : ''}`).join(', ')}`);
    L.push(`- ${parts.join('. ')}.`);
  }
  return L.join('\n').replace(/\.\.(?=\s|$|\))/g, '.').replace(/\.\. /g, '. ');
}

/** Every date the model may use for this person. */
export function briefDates(b) {
  const out = new Set();
  for (const p of b.periods) { out.add(p.start); out.add(p.end); p.peaks.forEach((d) => out.add(d)); p.passes.forEach((x) => { out.add(x.start); out.add(x.end); }); }
  for (const m of b.months) {
    if (m.best_day) out.add(m.best_day.date);
    if (m.caution_day) out.add(m.caution_day.date);
    m.lucky_days.forEach((d) => out.add(d));
    m.difficult_days.forEach((d) => out.add(d));
    m.holidays.forEach((h) => out.add(h.date));
    if (m.birthday) out.add(m.birthday.date);
  }
  Object.values(b.ranking?.year_days || {}).forEach((d) => d && out.add(d));
  return [...out].filter(Boolean).sort();
}

// ---------------------------------------------------------------------------
// Appendix (code-rendered, never by the model)
// ---------------------------------------------------------------------------
export function appendix(b, lang = 'lt') {
  const lt = lang === 'lt';
  const rows = b.months.map((m) => `| ${lt ? MONTHS_LT.nom[m.month - 1].replace(/^./, (c) => c.toUpperCase()) : MONTHS_EN[m.month - 1]} | ${m.lucky_days.map((d) => +d.slice(8)).join(', ')} | ${m.difficult_days.map((d) => +d.slice(8)).join(', ')} |`);
  const head = lt
    ? [`**Palankios ir nepalankios ${b.year} m. dienos**`, '', '| Mėnuo | Palankios | Nepalankios |', '|---|---|---|']
    : [`**Good and difficult days of ${b.year}**`, '', '| Month | Good | Difficult |', '|---|---|---|'];
  const nums = b.numbers
    ? (lt ? `\n**Asmeniniai metai:** ${b.numbers.personal_year} · **Gyvenimo kelio skaičius:** ${b.numbers.life_path} · **Laimingi skaičiai:** ${b.numbers.lucky_numbers.join(', ')}`
      : `\n**Personal Year:** ${b.numbers.personal_year} · **Life Path:** ${b.numbers.life_path} · **Lucky numbers:** ${b.numbers.lucky_numbers.join(', ')}`)
    : '';
  return [...head, ...rows].join('\n') + nums;
}

export { WEEKDAYS_LT, WEEKDAYS_EN, VERDICT_LT, VERDICT_EN };
