/**
 * Yearly (2027) reading → email (HTML + plain text). HANDOFF §5.4–5.
 *
 * The email carries the FULL personal reading in the founder-approved order:
 *   headline · Trumpai · Jūsų 2027-ieji · Metų kryptys · 12 months (Platesnis kontekstas, text, Kodėl, Geriausia diena)
 *   · Svarbiausios dienos · Į 2028-uosius · Metų devizas · Priedas (code-generated)
 *
 * Every date is rendered by code ("rugpjūčio 30 d."); a stray ISO date in model prose is converted too.
 * The appendix is never written by the model:
 *   - days table (good / difficult days per month) + numbers – always included;
 *   - technical astrology (signs, transits with exact dates, eclipses) – 'full' | 'teaser' | 'none'
 *     ('teaser' = a short note + link; the founder may put the technical part behind a paywall).
 */
import {
  formatDate, formatRange, formatDateList, MONTHS_LT, MONTHS_EN, PLANETS, ASPECTS, planetKey, aspectKey, sign, house,
} from '../i18n/astro-lt.js';
import { AREAS_BY_BAND } from '../prompts/yearly.js';

const cap = (s) => String(s || '').replace(/^\p{L}/u, (c) => c.toLocaleUpperCase('lt'));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ISO_RE = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
/** Safety net: any ISO date left in prose becomes "rugpjūčio 30 d.". */
export const fixDates = (s, lang) => String(s ?? '').replace(ISO_RE, (m) => formatDate(m, lang) || m);

export const LABELS = {
  lt: {
    glance: 'Trumpai', word: 'Metų žodis', strongest: 'Stipriausia sritis', careful: 'Atsargiau', bestMonths: 'Geriausi mėnesiai',
    overview: (y) => `Jūsų ${y}-ieji`, areas: 'Metų kryptys', months: 'Mėnuo po mėnesio',
    fonas: 'Platesnis kontekstas', why: 'Kodėl', bestDay: 'Geriausia diena', keyDays: 'Svarbiausios dienos',
    keyGroups: { work: 'Darbui', heart: 'Širdžiai', self: 'Sau', careful: 'Atsargiau' },
    closing: (y) => `Į ${y + 1}-uosius`, motto: 'Metų devizas', appendix: 'Priedas',
    days: (y) => `Palankios ir nepalankios ${y} m. dienos`, month: 'Mėnuo', good: 'Palankios', bad: 'Nepalankios',
    numbers: 'Skaičiai', personalYear: 'Asmeniniai metai', lifePath: 'Gyvenimo kelio skaičius', lucky: 'Laimingi skaičiai',
    technical: 'Techninis astrologijos priedas', signs: 'Gimimo horoskopas', sun: 'Saulė', moon: 'Mėnulis', rising: 'Ascendentas',
    unknownTime: 'nežinomas (reikia tikslaus gimimo laiko)', transits: 'Ilgieji tranzitai', peak: 'kulminacija', eclipses: 'Užtemimai',
    retro: 'retrogradinis', solar: 'Saulės užtemimas', lunar: 'Mėnulio užtemimas', sign: 'ženkle',
    teaser: 'Techniniame priede – jūsų gimimo horoskopas, visi ilgieji planetų tranzitai su tiksliomis datomis ir užtemimai.',
    teaserCta: 'Gauti techninį priedą',
    subject: (name, y) => `${name}, jūsų ${y}-ieji metai`,
    preheader: 'Visi metai mėnuo po mėnesio, geriausios dienos ir metų devizas.',
    footer: 'Datos ir skaičiai apskaičiuoti pagal jūsų gimimo duomenis. Tekstas – orientyras, ne likimo nuosprendis.',
    sharePage: 'Skaitinys internete', shareNote: 'Šią asmeninę nuorodą galite išsisaugoti arba persiųsti žmogui, kuriam skaitinys skirtas.',
    inviteSolo: 'Pridėkite savo šeimą', inviteSoloNote: 'Sužinokite, kokie metai laukia jūsų artimųjų ir kada jums kartu seksis geriausiai. Tai nemokama.',
  },
  en: {
    glance: 'At a glance', word: 'Word of the year', strongest: 'Strongest area', careful: 'Take care', bestMonths: 'Best months',
    overview: (y) => `Your ${y}`, areas: 'Directions of the year', months: 'Month by month',
    fonas: 'Wider context', why: 'Why', bestDay: 'Best day', keyDays: 'Key days',
    keyGroups: { work: 'Work', heart: 'Heart', self: 'Yourself', careful: 'Take care' },
    closing: (y) => `Into ${y + 1}`, motto: 'Motto of the year', appendix: 'Appendix',
    days: (y) => `Good and difficult days of ${y}`, month: 'Month', good: 'Good', bad: 'Difficult',
    numbers: 'Numbers', personalYear: 'Personal Year', lifePath: 'Life Path', lucky: 'Lucky numbers',
    technical: 'Technical astrology appendix', signs: 'Birth chart', sun: 'Sun', moon: 'Moon', rising: 'Ascendant',
    unknownTime: 'unknown (needs an exact birth time)', transits: 'Long transits', peak: 'peak', eclipses: 'Eclipses',
    retro: 'retrograde', solar: 'Solar eclipse', lunar: 'Lunar eclipse', sign: '',
    teaser: 'The technical appendix lists your birth chart, every long planetary transit with exact dates, and the eclipses.',
    teaserCta: 'Get the technical appendix',
    subject: (name, y) => `${name}, your ${y}`,
    preheader: 'The whole year month by month, your best days and a motto.',
    footer: 'Dates and numbers are computed from your birth data. The text is a guide, not a verdict.',
    sharePage: 'Read it online', shareNote: 'Keep this personal link, or forward it to the person this reading is for.',
    inviteSolo: 'Add your family', inviteSoloNote: 'See what the year holds for your people and when you do best together. It is free.',
  },
};

/** Call-to-action box used in the emails. Text comes from LABELS, urls from links() – never from the model. */
const ctaBox = ({ url, label, note }) => `<div style="margin:24px 0;padding:18px;background:#f0eafb;border-radius:10px;text-align:center">`
  + `<p style="margin:0 0 12px;line-height:1.5;font-size:15px">${esc(note)}</p>`
  + `<a href="${esc(url)}" style="display:inline-block;background:#5b3f9e;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold">${esc(label)}</a></div>`;
export const BRAND = 'Vakarinė';
const PRIVACY = { lt: 'Privatumas', en: 'Privacy' };
/** Full email document around the reading body. */
const emailDoc = ({ lang, preheader, top = '', body, bottom = '', privacy }) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>`
  + `<body style="margin:0;background:#faf8ff"><div style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</div>`
  + `<div style="max-width:620px;margin:0 auto;padding:24px 16px;font-family:Georgia,'Times New Roman',serif;color:#222;font-size:16px">${top}${body}${bottom}`
  + `<p style="margin:12px 0 0;font-size:12px;color:#888">${BRAND}${privacy ? ` · <a href="${esc(privacy)}" style="color:#888">${PRIVACY[lang] || PRIVACY.lt}</a>` : ''}</p></div></body></html>`;

const monthName = (m, lang) => (lang === 'lt' ? cap(MONTHS_LT.nom[m - 1]) : MONTHS_EN[m - 1]);

// ---------------------------------------------------------------------------
// Appendix data (pure, from the brief / astro data – never from the model)
// ---------------------------------------------------------------------------
/** Good / difficult days per month and the numbers, from the brief. */
export function daysAppendix(brief) {
  return {
    rows: brief.months.map((m) => ({ month: m.month, good: m.lucky_days.map((d) => +d.slice(8)), bad: m.difficult_days.map((d) => +d.slice(8)) })),
    numbers: brief.numbers || null,
  };
}

/**
 * Technical astrology lines ("jūs" form, LT/EN) from one person's astro data (fetchAstro().people[id]).
 * Jargon is allowed here: this part is code, not prose.
 */
export function technicalAppendix(astroP, { lang = 'lt', year = 2027 } = {}) {
  const lt = lang === 'lt';
  const ch = astroP?.chart || {};
  const known = !!ch.birth_time_known;
  const inYear = (e) => (e.end || e.date || '') >= `${year}-01-01` && (e.start || e.date || '') <= `${year}-12-31`;
  const transits = [];
  for (const e of (astroP?.transits?.events || []).filter(inYear)) {
    if (e.type === 'transit_aspect') {
      const tk = planetKey(e.transit_planet); const nk = planetKey(e.natal_point); const ak = aspectKey(e.aspect);
      if (!tk || !nk || !ak) continue;
      const T = PLANETS[tk]; const N = PLANETS[nk]; const A = ASPECTS[ak];
      const what = lt
        ? (A.withSu ? `${T.lt.gen} ${A.lt} su gimimo ${N.lt.ins}` : `${T.lt.gen} ${A.lt} gimimo ${N.lt.dat}`)
        : `${T.en} ${A.en} natal ${N.en}`;
      const h = known && e.natal_house ? house(e.natal_house, lang) : null;
      transits.push({ start: e.start, text: cap(what) + (h ? ` (${h})` : ''), range: formatRange(e.start, e.end, lang), peaks: (e.exact || []).filter((d) => d.startsWith(String(year))) });
    } else if (e.type === 'retrograde') {
      const tk = planetKey(e.planet || e.transit_planet);
      if (!tk) continue;
      const P = PLANETS[tk];
      transits.push({ start: e.start, text: lt ? `${cap(P.lt.g === 'f' ? 'retrogradinė' : 'retrogradinis')} ${P.lt.nom}` : `${P.en} retrograde`, range: formatRange(e.start, e.end, lang), peaks: [] });
    }
  }
  transits.sort((a, b) => String(a.start).localeCompare(String(b.start)));
  const eclipses = (astroP?.transits?.eclipses || []).filter((e) => String(e.date).startsWith(String(year))).map((e) => {
    const kind = e.kind === 'solar' ? LABELS[lang].solar : LABELS[lang].lunar;
    const s = sign(e.sign, lang, lt ? 'gen' : 'nom');
    return { date: e.date, text: `${formatDate(e.date, lang)} – ${kind}${s ? (lt ? ` ${s} ženkle` : ` in ${s}`) : ''}` };
  });
  return {
    signs: { sun: sign(ch.sun_sign, lang), moon: known ? sign(ch.moon_sign, lang) : null, rising: known ? sign(ch.rising_sign, lang) : null, birth_time_known: known },
    transits: transits.map(({ start, ...r }) => r),
    eclipses,
  };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
/**
 * @param {object} args
 * @param {object} args.data       personal_page JSON (model output, after checks)
 * @param {object} args.brief      buildBrief() result (computed facts)
 * @param {object} [args.astroP]   fetchAstro().people[id] – for the technical appendix
 * @param {'lt'|'en'} [args.lang]
 * @param {'full'|'teaser'|'none'} [args.technical]
 * @param {string} [args.upgradeUrl]  link for the teaser; without it the teaser is left out (nothing to offer yet)
 * @param {{page:string, invite:string, solo?:boolean, privacy?:string}} [args.share]  links for the email's share block
 * @returns {{subject:string, preheader:string, html:string, text:string, body:string}}  body = the reading only (web page)
 */
export function renderYearlyEmail({ data, brief, astroP = null, lang = 'lt', technical = 'teaser', upgradeUrl = '', share = null }) {
  const L = LABELS[lang] || LABELS.lt;
  const y = brief.year;
  const d = (iso) => formatDate(iso, lang);
  const t = (s) => fixDates(s, lang);
  const areaLabels = Object.fromEntries((AREAS_BY_BAND[brief.age?.band] || AREAS_BY_BAND.adult).map(([k, l, e]) => [k, lang === 'lt' ? l : e]));
  const bestMonths = (brief.ranking?.best_months || []).slice().sort((a, b) => a - b).map((m) => (lang === 'lt' ? MONTHS_LT.nom[m - 1] : MONTHS_EN[m - 1]));
  const listJoin = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${lang === 'lt' ? 'ir' : 'and'} ${xs[xs.length - 1]}`);
  const overview = String(data.overview || '').replace(/^Jūsų \d{4}-ieji\.?\s*/u, '');

  // ----- one structure, two outputs -----
  const H = []; const T = [];
  const h2 = (s) => { H.push(`<h2 style="font-size:19px;margin:28px 0 8px;color:#3b2a5a">${esc(s)}</h2>`); T.push('', s.toUpperCase(), ''); };
  const p = (html, text) => { H.push(`<p style="margin:0 0 12px;line-height:1.6">${html}</p>`); T.push(text, ''); };
  const b = (s) => `<strong>${esc(s)}</strong>`;
  const i = (s) => `<em>${esc(s)}</em>`;

  H.push(`<h1 style="font-size:24px;line-height:1.3;margin:0 0 16px;color:#2a1d44">${esc(t(data.headline))}</h1>`);
  T.push(t(data.headline), '');

  h2(L.glance);
  const glance = [[L.word, data.glance?.word], [L.strongest, data.glance?.strongest], [L.careful, data.glance?.careful], [L.bestMonths, listJoin(bestMonths)]].filter(([, v]) => v);
  H.push(`<ul style="margin:0 0 12px;padding-left:20px;line-height:1.6">${glance.map(([k, v]) => `<li>${b(k)}: ${esc(t(v))}</li>`).join('')}</ul>`);
  T.push(...glance.map(([k, v]) => `- ${k}: ${t(v)}`), '');

  h2(L.overview(y));
  p(esc(t(overview)), t(overview));

  h2(L.areas);
  for (const a of data.areas || []) p(`${b(areaLabels[a.key] || a.key)}. ${esc(t(a.text))}`, `${areaLabels[a.key] || a.key}. ${t(a.text)}`);

  h2(L.months);
  for (const m of data.months || []) {
    H.push(`<h3 style="font-size:17px;margin:20px 0 6px;color:#3b2a5a">${esc(monthName(m.month, lang))}</h3>`);
    T.push(monthName(m.month, lang).toUpperCase());
    if (m.fonas?.trim()) p(`${i(`${L.fonas}:`)} ${esc(t(m.fonas))}`, `${L.fonas}: ${t(m.fonas)}`);
    p(esc(t(m.text)), t(m.text));
    if (m.why?.trim()) p(`${i(`${L.why}:`)} ${esc(t(m.why))}`, `${L.why}: ${t(m.why)}`);
    if (m.best_day?.date) p(`${b(`${L.bestDay}:`)} ${esc(d(m.best_day.date))} – ${esc(t(m.best_day.text))}`, `${L.bestDay}: ${d(m.best_day.date)} – ${t(m.best_day.text)}`);
  }

  h2(L.keyDays);
  const groups = ['work', 'heart', 'self', 'careful'];
  const kd = (data.key_days || []).slice().sort((a, b2) => groups.indexOf(a.group) - groups.indexOf(b2.group) || a.date.localeCompare(b2.date));
  H.push(`<ul style="margin:0 0 12px;padding-left:20px;line-height:1.6">${kd.map((k) => `<li>${b(L.keyGroups[k.group] || k.group)}: ${esc(d(k.date))} – ${esc(t(k.text))}</li>`).join('')}</ul>`);
  T.push(...kd.map((k) => `- ${L.keyGroups[k.group] || k.group}: ${d(k.date)} – ${t(k.text)}`), '');

  h2(L.closing(y));
  p(esc(t(data.closing)), t(data.closing));

  H.push(`<p style="margin:24px 0;padding:16px;border-left:4px solid #8a6fc4;background:#f6f2fd;font-size:18px">${b(`${L.motto}:`)} ${esc(t(data.motto))}</p>`);
  T.push(`${L.motto}: ${t(data.motto)}`, '');

  // ----- appendix (code) -----
  h2(L.appendix);
  const days = daysAppendix(brief);
  H.push(`<p style="margin:0 0 6px">${b(L.days(y))}</p>`);
  H.push(`<table style="border-collapse:collapse;width:100%;font-size:14px;margin:0 0 12px"><tr>${[L.month, L.good, L.bad].map((x) => `<th style="text-align:left;border-bottom:1px solid #ccc;padding:4px">${esc(x)}</th>`).join('')}</tr>`
    + days.rows.map((r) => `<tr><td style="padding:4px;border-bottom:1px solid #eee">${esc(monthName(r.month, lang))}</td><td style="padding:4px;border-bottom:1px solid #eee">${r.good.join(', ')}</td><td style="padding:4px;border-bottom:1px solid #eee">${r.bad.join(', ')}</td></tr>`).join('')
    + '</table>');
  T.push(L.days(y), ...days.rows.map((r) => `${monthName(r.month, lang)}: ${L.good.toLowerCase()} ${r.good.join(', ') || '–'}; ${L.bad.toLowerCase()} ${r.bad.join(', ') || '–'}`), '');
  if (days.numbers && brief.age?.band !== 'infant') {
    const n = days.numbers;
    const line = `${L.personalYear}: ${n.personal_year} · ${L.lifePath}: ${n.life_path} · ${L.lucky}: ${n.lucky_numbers.join(', ')}`;
    p(`${b(`${L.numbers}.`)} ${esc(line)}`, `${L.numbers}. ${line}`);
  }

  if (technical === 'full' && astroP) {
    const tech = technicalAppendix(astroP, { lang, year: y });
    H.push(`<h3 style="font-size:17px;margin:20px 0 6px;color:#3b2a5a">${esc(L.technical)}</h3>`);
    T.push(L.technical.toUpperCase());
    const s = tech.signs;
    const signLine = `${L.sun}: ${s.sun || '–'} · ${L.moon}: ${s.moon || L.unknownTime} · ${L.rising}: ${s.rising || L.unknownTime}`;
    p(`${b(`${L.signs}.`)} ${esc(signLine)}`, `${L.signs}. ${signLine}`);
    if (tech.transits.length) {
      H.push(`<p style="margin:0 0 6px">${b(L.transits)}</p><ul style="margin:0 0 12px;padding-left:20px;line-height:1.5;font-size:14px">${tech.transits.map((x) => `<li>${esc(x.text)}: ${esc(x.range)}${x.peaks.length ? `, ${L.peak} ${esc(formatDateList(x.peaks, lang))}` : ''}</li>`).join('')}</ul>`);
      T.push(L.transits, ...tech.transits.map((x) => `- ${x.text}: ${x.range}${x.peaks.length ? `, ${L.peak} ${formatDateList(x.peaks, lang)}` : ''}`), '');
    }
    if (tech.eclipses.length) {
      H.push(`<p style="margin:0 0 6px">${b(L.eclipses)}</p><ul style="margin:0 0 12px;padding-left:20px;line-height:1.5;font-size:14px">${tech.eclipses.map((x) => `<li>${esc(x.text)}</li>`).join('')}</ul>`);
      T.push(L.eclipses, ...tech.eclipses.map((x) => `- ${x.text}`), '');
    }
  } else if (technical === 'teaser' && upgradeUrl) {
    p(`${b(`${L.technical}.`)} ${esc(L.teaser)} <a href="${esc(upgradeUrl)}" style="color:#6b4fb0">${esc(L.teaserCta)} →</a>`,
      `${L.technical}. ${L.teaser} ${L.teaserCta}: ${upgradeUrl}`);
  }

  H.push(`<p style="margin:28px 0 0;font-size:12px;color:#888">${esc(L.footer)}</p>`);
  T.push('', L.footer);

  const cta = [];
  if (share) {
    cta.push({ url: share.page, label: L.sharePage, note: L.shareNote });
    if (share.solo) cta.push({ url: share.invite, label: L.inviteSolo, note: L.inviteSoloNote });
    for (const c of cta) T.push('', c.note, `${c.label}: ${c.url}`);
  }
  const body = H.join('\n');
  const html = emailDoc({ lang, preheader: L.preheader, body, bottom: cta.map(ctaBox).join(''), privacy: share?.privacy });
  return { subject: L.subject(brief.name, y), preheader: L.preheader, html, body, text: T.join('\n').replace(/\n{3,}/g, '\n\n').trim() };
}

const GROUP_LABELS = {
  lt: {
    subject: { family: (n) => (n ? `${n}: 2027-ieji` : 'Jūsų šeimos 2027-ieji'), friends: (n) => (n ? `${n}: 2027-ieji` : 'Jūsų draugų 2027-ieji') },
    connections: 'Ryšiai', superlatives: 'Metų titulai', motto: 'Metų devizas', and: 'ir',
    month: { family: 'Šeimos mėnuo', friends: 'Draugų mėnuo' },
    preheader: 'Visas stalas, ryšiai ir metų titulai – skaitykite kartu.',
    footer: 'Datos apskaičiuotos pagal gimimo duomenis. Asmeniniai skaitiniai siunčiami atskirai.',
    share: { family: 'Atverti ir siųsti šeimai', friends: 'Atverti ir siųsti draugams' },
    shareNote: 'Nuorodą įmeskite į bendrą pokalbį – visi galės skaityti kartu, registruotis nereikia.',
  },
  en: {
    subject: { family: (n) => `${n || 'Your family'}: 2027`, friends: (n) => `${n || 'Your friends'}: 2027` },
    connections: 'Connections', superlatives: 'Titles of the year', motto: 'Motto of the year', and: 'and',
    month: { family: 'Family month', friends: 'Friends’ month' },
    preheader: 'The whole table, connections and titles – read them together.',
    footer: 'Dates are computed from birth data. Personal readings are sent separately.',
    share: { family: 'Open and send to the family', friends: 'Open and send to your friends' },
    shareNote: 'Drop the link into your group chat: everyone can read it, no sign-up needed.',
  },
};

/**
 * Group pieces → one email (table, connections, titles, family/friends months).
 * @param {{kind:'family'|'friends', name?:string, lang?:'lt'|'en', table?:object, connections?:object, superlatives?:object, months?:object[]}} args
 */
export function renderGroupEmail({ kind = 'family', name = null, lang = 'lt', table = null, connections = null, superlatives = null, months = [], share = null }) {
  const G = GROUP_LABELS[lang] || GROUP_LABELS.lt;
  const k = kind === 'friends' ? 'friends' : 'family';
  const t = (s) => fixDates(s, lang);
  const H = []; const T = [];
  const h2 = (s) => { H.push(`<h2 style="font-size:19px;margin:28px 0 8px;color:#3b2a5a">${esc(s)}</h2>`); T.push('', s.toUpperCase(), ''); };
  const p = (html, text) => { H.push(`<p style="margin:0 0 12px;line-height:1.6">${html}</p>`); T.push(text, ''); };
  if (table) {
    H.push(`<h1 style="font-size:24px;line-height:1.3;margin:0 0 16px;color:#2a1d44">${esc(t(table.title))}</h1>`);
    T.push(t(table.title), '');
    p(esc(t(table.intro)), t(table.intro));
    for (const m of table.members || []) {
      p(`<strong>${esc(m.name)} – ${esc(t(m.headline))}.</strong> ${esc(t(m.text))} <em>${esc(G.motto)}:</em> ${esc(t(m.motto))}`,
        `${m.name} – ${t(m.headline)}. ${t(m.text)} ${G.motto}: ${t(m.motto)}`);
    }
  }
  if (connections?.connections?.length) {
    h2(G.connections);
    for (const c of connections.connections) p(`<strong>${esc(c.a)} ${G.and} ${esc(c.b)}.</strong> ${esc(t(c.text))}`, `${c.a} ${G.and} ${c.b}. ${t(c.text)}`);
  }
  if (superlatives?.superlatives?.length) {
    h2(G.superlatives);
    for (const s of superlatives.superlatives) p(`<strong>${esc(s.name)} – ${esc(t(s.title))}.</strong> ${esc(t(s.text))}`, `${s.name} – ${t(s.title)}. ${t(s.text)}`);
  }
  for (const m of months || []) {
    h2(`${G.month[k]}: ${monthName(m.month, lang)}`);
    p(esc(t(m.text)), t(m.text));
  }
  H.push(`<p style="margin:28px 0 0;font-size:12px;color:#888">${esc(G.footer)}</p>`);
  T.push('', G.footer);
  // The group link goes first: the reading is long, and sending it to the family chat is the point of this email.
  const box = share ? { url: share.page, label: G.share[k], note: G.shareNote } : null;
  if (box) T.unshift(box.note, `${box.label}: ${box.url}`, '');
  const body = H.join('\n');
  const html = emailDoc({ lang, preheader: G.preheader, top: box ? ctaBox(box) : '', body, bottom: box ? ctaBox(box) : '', privacy: share?.privacy });
  return { subject: G.subject[k](name), preheader: G.preheader, html, body, text: T.join('\n').replace(/\n{3,}/g, '\n\n').trim() };
}
