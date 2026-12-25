/**
 * Public pages for the sign horoscopes, made to be found and quoted:
 *   - one permanent address per sign and period type; the text on it changes, the address never does
 *   - the answer comes first, as one self-contained sentence; the exact period is always written out
 *   - computed sky facts next to the text, structured data, and a Markdown twin of every page (same address + ".md")
 * Model-written text is always escaped. Pure functions: data in, string out.
 */
import { SIGNS, sign, formatDate, formatDateList } from '../i18n/astro-lt.js';
import { SIGN_KEYS, CADENCES, LANG_TZ, periodLabel, skyFacts, signDays, dayStart } from './sign-brief.js';
import { BRAND } from './yearly-email.js';
import { esc } from './yearly-pages.js';

// ---------------------------------------------------------------- addresses
const ascii = (s) => s.toLocaleLowerCase('lt').normalize('NFD').replace(/[̀-ͯ]/g, '');
const ROOT = { lt: '/horoskopai', en: '/horoscopes' };
const CADENCE_SLUG = { lt: { daily: 'dienos', weekly: 'savaites', monthly: 'menesio' }, en: { daily: 'daily', weekly: 'weekly', monthly: 'monthly' } };
const SIGN_SLUG = { lt: Object.fromEntries(SIGN_KEYS.map((k) => [k, ascii(SIGNS[k].lt.nom)])), en: Object.fromEntries(SIGN_KEYS.map((k) => [k, k])) };

export const signPath = (lang, cadence, key) => [ROOT[lang], cadence && CADENCE_SLUG[lang][cadence], key && SIGN_SLUG[lang][key]].filter(Boolean).join('/');
const find = (map, slug) => Object.keys(map).find((k) => map[k] === slug);
export const cadenceOf = (lang, slug) => find(CADENCE_SLUG[lang], slug);
export const signOf = (lang, slug) => find(SIGN_SLUG[lang], slug);

// ---------------------------------------------------------------- words
const GLYPH = Object.fromEntries(SIGN_KEYS.map((k, i) => [k, `${String.fromCodePoint(0x2648 + i)}︎`]));
/** Usual dates, element and ruling planet. The Sun changes sign up to a day earlier or later from year to year. */
const ABOUT = {
  aries: ['03-21', '04-19', 0, 'Mars'], taurus: ['04-20', '05-20', 1, 'Venus'], gemini: ['05-21', '06-20', 2, 'Mercury'],
  cancer: ['06-21', '07-22', 3, 'Moon'], leo: ['07-23', '08-22', 0, 'Sun'], virgo: ['08-23', '09-22', 1, 'Mercury'],
  libra: ['09-23', '10-22', 2, 'Venus'], scorpio: ['10-23', '11-21', 3, 'Pluto'], sagittarius: ['11-22', '12-21', 0, 'Jupiter'],
  capricorn: ['12-22', '01-19', 1, 'Saturn'], aquarius: ['01-20', '02-18', 2, 'Uranus'], pisces: ['02-19', '03-20', 3, 'Neptune'],
};
const PLANET_LT = { Mars: 'Marsas', Venus: 'Venera', Mercury: 'Merkurijus', Moon: 'Mėnulis', Sun: 'Saulė', Pluto: 'Plutonas', Jupiter: 'Jupiteris', Saturn: 'Saturnas', Uranus: 'Uranas', Neptune: 'Neptūnas' };

const T = {
  lt: {
    cadence: { daily: 'Dienos horoskopas', weekly: 'Savaitės horoskopas', monthly: 'Mėnesio horoskopas' },
    tab: { daily: 'Diena', weekly: 'Savaitė', monthly: 'Mėnuo' },
    now: { daily: 'Šiandien', weekly: 'Ši savaitė', monthly: 'Šis mėnuo' },
    next: { daily: 'Rytoj', weekly: 'Kita savaitė', monthly: 'Kitas mėnuo' },
    all: 'Horoskopai', love: 'Meilė ir santykiai', work: 'Darbas ir pinigai', energy: 'Savijauta', why: 'Kodėl tokia prognozė',
    good: 'Palankios dienos', hard: 'Įtemptesnės dienos', sky: 'Ką rodo dangus', others: 'Kiti ženklai', read: 'Skaityti visą', updated: 'Atnaujinta',
    dates: 'Gimusieji', element: 'Stichija', ruler: 'Valdanti planeta', elements: ['ugnis', 'žemė', 'oras', 'vanduo'],
    stale: 'Naujas tekstas dar ruošiamas. Kol kas rodome ankstesnį', signs: 'Horoskopai pagal zodiako ženklą',
    note: 'Datos ir planetų padėtys apskaičiuotos, tekstą pagal jas rašo dirbtinis intelektas. Skirta pramogai ir apmąstymams.', how: 'Kaip sudaromi horoskopai',
    ctaH: 'Norite tikslesnio horoskopo?', ctaP: 'Šis tekstas skirtas visam ženklui. Pagal jūsų gimimo datą nemokamai parengsime asmeninį 2027-ųjų skaitinį: visi metai mėnuo po mėnesio.',
    ctaB: 'Gauti savo 2027-uosius', ctaHref: '/2027', privacy: 'Privatumas ir sąlygos', other: 'English',
    hubTitle: 'Horoskopai pagal zodiako ženklą: dienos, savaitės ir mėnesio',
    hubLead: 'Nemokami horoskopai visiems 12 zodiako ženklų. Dienos horoskopas keičiasi kasdien, savaitės – pirmadieniais, mėnesio – pirmąją mėnesio dieną.',
  },
  en: {
    cadence: { daily: 'Daily Horoscope', weekly: 'Weekly Horoscope', monthly: 'Monthly Horoscope' },
    tab: { daily: 'Day', weekly: 'Week', monthly: 'Month' },
    now: { daily: 'Today', weekly: 'This week', monthly: 'This month' },
    next: { daily: 'Tomorrow', weekly: 'Next week', monthly: 'Next month' },
    all: 'Horoscopes', love: 'Love and relationships', work: 'Work and money', energy: 'Energy', why: 'Why this forecast',
    good: 'Good days', hard: 'Harder days', sky: 'What the sky shows', others: 'Other signs', read: 'Read the full text', updated: 'Updated',
    dates: 'Birthdays', element: 'Element', ruler: 'Ruling planet', elements: ['fire', 'earth', 'air', 'water'],
    stale: 'The new text is still being prepared. For now, here is the earlier one', signs: 'Horoscopes by zodiac sign',
    note: 'Dates and planet positions are computed; the text is written from them by AI. For entertainment and reflection.', how: 'How these horoscopes are made',
    ctaH: 'Want a more precise horoscope?', ctaP: 'This text is for everyone with the sign. For one based on your own birth chart, get a free personal horoscope by email every morning.',
    ctaB: 'Get my personal horoscope', ctaHref: '/?lang=en', privacy: 'Privacy and terms (in Lithuanian)', other: 'Lietuviškai',
    hubTitle: 'Horoscopes by Zodiac Sign: Daily, Weekly and Monthly',
    hubLead: 'Free horoscopes for all 12 zodiac signs. The daily horoscope changes every day, the weekly one on Mondays and the monthly one on the first of the month.',
  },
};

const METHOD = {
  lt: [
    ['Kaip sudaromi horoskopai', 'Pirmiausia pagal astronominius duomenis („Swiss Ephemeris“) apskaičiuojame, kuriame ženkle yra Mėnulis, Saulė ir planetos ir kurią dieną vyksta svarbiausi įvykiai: jaunatis, pilnatis, užtemimai, planetų perėjimai į kitą ženklą. Tada nustatome, kurią gyvenimo sritį jie paliečia kiekvienam ženklui. Pagal šiuos duomenis tekstą rašo dirbtinis intelektas, o automatinės patikros atmeta tekstus su neteisingomis datomis ar gąsdinančiomis prognozėmis.'],
    ['Kaip parenkamos palankios dienos', 'Palankesnės dienos – tos, kai Mėnulis yra jūsų ženkle arba su juo sutariančiuose ženkluose, o planetos sudaro darnius derinius. Įtemptesnės – kai Mėnulis yra priešingame ar įtampą keliančiame ženkle.'],
    ['Kada atnaujinama', 'Dienos horoskopas keičiasi vidurnaktį Lietuvos laiku, savaitės – pirmadienį, mėnesio – pirmąją mėnesio dieną. Kito laikotarpio tekstą paskelbiame iš anksto.'],
    ['Kuo tai skiriasi nuo asmeninio horoskopo', 'Ženklo horoskopas remiasi tik Saulės ženklu, todėl yra bendras maždaug kas dvyliktam žmogui. Asmeninis horoskopas remiasi tikslia gimimo data, o jei žinote laiką ir vietą – ir jais.'],
  ],
  en: [
    ['How these horoscopes are made', 'First we compute, from astronomical data (Swiss Ephemeris), which sign the Moon, the Sun and the planets are in and when the main events happen: new and full moons, eclipses, planets changing signs. Then we work out which area of life they touch for each sign. AI writes the text from these facts, and automatic checks reject texts with wrong dates or frightening predictions.'],
    ['How good days are chosen', 'Good days are those when the Moon is in your sign or in a sign that gets along with it, and the planets form easy combinations. Harder days are those when the Moon is in the opposite sign or in one that creates tension.'],
    ['When they are updated', 'The daily horoscope changes at midnight UTC, the weekly one on Monday and the monthly one on the first of the month. The text for the next period is published ahead of time.'],
    ['How this differs from a personal horoscope', 'A sign horoscope uses only your Sun sign, so it is shared by about one person in twelve. A personal horoscope uses your exact birth date and, if you know them, your birth time and place.'],
  ],
};

const name = (key, lang) => sign(key, lang);
function birthdays(key, lang) {
  const [a, b] = ABOUT[key].map((x) => (typeof x === 'string' ? formatDate(`2001-${x}`, lang, { year: 'never' }) : x));
  return lang === 'lt' ? `${a.replace(/ d\.$/, '')} – ${b.replace(/ d\.$/, '\u00a0d.')}` : `${a} – ${b}`; // "kovo 21 – balandžio 19 d."
}
const when = (cadence, period, lang) => periodLabel(cadence, period, lang);

/** "Avino dienos horoskopas šiandien – 2026 m. gruodžio 24 d." / "Aries Weekly Horoscope – December 21–27, 2026" */
function signTitle(view, key) {
  const e = view.signs[key];
  const { lang, cadence } = view;
  const today = cadence === 'daily' && e.period.start === view.period.start;
  const what = lang === 'lt' ? `${sign(key, 'lt', 'gen')} ${T.lt.cadence[cadence].toLocaleLowerCase('lt')}${today ? ' šiandien' : ''}`
    : `${name(key, 'en')} ${today ? 'Horoscope Today' : T.en.cadence[cadence]}`;
  return `${what} – ${when(cadence, e.period, lang)}`;
}
function cadenceTitle({ lang, cadence, period }) {
  const daily = cadence === 'daily';
  return `${lang === 'lt' ? `${T.lt.cadence[cadence]}${daily ? ' šiandien' : ''} visiems ženklams` : `${daily ? 'Horoscope Today' : T.en.cadence[cadence]} for All Signs`} – ${when(cadence, period, lang)}`;
}

/** When the page last changed: the text was written, or the period began, whichever is later. */
export const modified = (lang, e) => new Date(Math.max(new Date(e.updated), dayStart(e.period.start, LANG_TZ[lang])));

// ---------------------------------------------------------------- html shell
const json = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const link = (href, label, cls = '') => `<a href="${esc(href)}"${cls ? ` class="${cls}"` : ''}>${esc(label)}</a>`;

function shell({ lang, langs, base, path, alt, title, description, body, ld = [], index = true, date = null }) {
  const t = T[lang];
  const other = langs.find((l) => l !== lang);
  const hreflang = langs.length > 1 ? langs.map((l) => `<link rel="alternate" hreflang="${l}" href="${esc(base + alt(l))}">`).join('')
    + `<link rel="alternate" hreflang="x-default" href="${esc(base + alt('en'))}">` : '';
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | ${BRAND}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${index ? 'index,follow,max-snippet:-1,max-image-preview:large' : 'noindex,follow'}">
<link rel="canonical" href="${esc(base + path)}">${hreflang}
<link rel="alternate" type="text/markdown" href="${esc(`${base}${path}.md`)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="${BRAND}"><meta property="og:url" content="${esc(base + path)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(base)}/og-horoscopes.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">${date ? `<meta property="article:modified_time" content="${date.toISOString()}">` : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/reading.css"><link rel="stylesheet" href="/signs.css">
${ld.map(json).join('\n')}
</head>
<body>
<header class="bar">${link(ROOT[lang], `✦ ${BRAND}`, 'brand')}</header>
<main class="signs">${body}
<section class="cta"><h2>${esc(t.ctaH)}</h2><p>${esc(t.ctaP)}</p>${link(t.ctaHref, t.ctaB, 'btn')}</section>
</main>
<footer><p>${esc(t.note)} ${link(`${ROOT[lang]}#method`, t.how)}</p>
<p>${CADENCES.map((c) => link(signPath(lang, c), t.cadence[c])).join(' · ')}</p>
<p>${other ? `<a href="${esc(alt(other))}" hreflang="${other}" lang="${other}">${esc(t.other)}</a> · ` : ''}${link('/privatumas', t.privacy)}</p></footer>
</body></html>`;
}

const crumbs = (lang, items) => ({
  html: `<nav class="crumbs">${items.map(([label, path], i) => (i < items.length - 1 ? link(path, label) : `<span aria-current="page">${esc(label)}</span>`)).join(' › ')}</nav>`,
  ld: (base) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map(([label, path], i) => ({ '@type': 'ListItem', position: i + 1, name: label, item: base + path })) }),
});
const tabs = (lang, cadence, key) => `<nav class="tabs">${CADENCES.map((c) => (c === cadence ? `<span aria-current="page">${esc(T[lang].tab[c])}</span>` : link(signPath(lang, c, key), T[lang].tab[c]))).join('')}</nav>`;
const signGrid = (lang, cadence, except) => `<ul class="grid">${SIGN_KEYS.filter((k) => k !== except)
  .map((k) => `<li><a href="${signPath(lang, cadence, k)}"><span class="glyph" aria-hidden="true">${GLYPH[k]}</span>${esc(name(k, lang))}</a></li>`).join('')}</ul>`;
const paras = (text) => String(text).split(/\n+/).filter((p) => p.trim()).map((p) => `<p>${esc(p.trim())}</p>`).join('');
const list = (items) => `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;

function daysOf(e, key, cadence, lang) {
  const d = signDays(e.sky, key, cadence);
  const f = (xs) => formatDateList(xs, lang, { year: 'never' });
  return [[T[lang].good, f(d.good)], [T[lang].hard, f(d.hard)]].filter(([, v]) => v);
}

function article({ lang, base, path, title, description, e }) {
  return { '@context': 'https://schema.org', '@type': 'Article', headline: title, description, inLanguage: lang, url: base + path, mainEntityOfPage: base + path,
    datePublished: new Date(e.updated).toISOString(), dateModified: modified(lang, e).toISOString(), image: `${base}/og-horoscopes.png`,
    temporalCoverage: e.period.start === e.period.end ? e.period.start : `${e.period.start}/${e.period.end}`,
    author: { '@type': 'Organization', name: BRAND, url: base + ROOT[lang] }, publisher: { '@type': 'Organization', name: BRAND, url: base + ROOT[lang] } };
}

// ---------------------------------------------------------------- pages
/** One sign, one cadence. `view` comes from loadView (services/sign-horoscopes.js). */
export function signPage({ view, key, base, langs }) {
  const { lang, cadence } = view;
  const t = T[lang];
  const e = view.signs[key];
  const next = view.nextSigns[key];
  const stale = e.period.start !== view.period.start;
  const path = signPath(lang, cadence, key);
  const title = signTitle(view, key);
  const [, , element, ruler] = ABOUT[key];
  const c = crumbs(lang, [[t.all, ROOT[lang]], [t.cadence[cadence], signPath(lang, cadence)], [name(key, lang), path]]);
  const mod = modified(lang, e);
  const body = `${c.html}
<h1><span class="glyph" aria-hidden="true">${GLYPH[key]}</span> ${esc(title)}</h1>
${tabs(lang, cadence, key)}
${stale ? `<p class="note">${esc(t.stale)} (${esc(when(cadence, e.period, lang))}).</p>` : ''}
<article>
<p class="lead">${esc(e.summary)}</p>
${paras(e.text)}
${daysOf(e, key, cadence, lang).map(([k, v]) => `<p class="days"><strong>${esc(k)}:</strong> ${esc(v)}</p>`).join('')}
<h2>${esc(t.love)}</h2>${paras(e.love)}
<h2>${esc(t.work)}</h2>${paras(e.work)}
<h2>${esc(t.energy)}</h2>${paras(e.energy)}
<h2>${esc(t.why)}</h2>${paras(e.why)}
<h3>${esc(t.sky)}</h3>${list(skyFacts(e.sky, cadence, lang))}
<p class="small">${esc(t.updated)}: <time datetime="${mod.toISOString()}">${esc(formatDate(mod.toLocaleDateString('en-CA', { timeZone: LANG_TZ[lang] }), lang, { year: 'always' }))}</time></p>
</article>
${next ? `<section class="next"><h2>${esc(t.next[cadence])}: ${esc(when(cadence, next.period, lang))}</h2><p class="lead">${esc(next.summary)}</p>${paras(next.text)}
${daysOf(next, key, cadence, lang).map(([k, v]) => `<p class="days"><strong>${esc(k)}:</strong> ${esc(v)}</p>`).join('')}</section>` : ''}
<dl class="about"><div><dt>${esc(t.dates)}</dt><dd>${esc(birthdays(key, lang))}</dd></div><div><dt>${esc(t.element)}</dt><dd>${esc(t.elements[element])}</dd></div>
<div><dt>${esc(t.ruler)}</dt><dd>${esc(lang === 'lt' ? PLANET_LT[ruler] : ruler)}</dd></div></dl>
<section><h2>${esc(t.others)}</h2>${signGrid(lang, cadence, key)}</section>`;
  return shell({ lang, langs, base, path, alt: (l) => signPath(l, cadence, key), title, description: e.summary, body, index: !stale, date: mod,
    ld: [article({ lang, base, path, title, description: e.summary, e }), c.ld(base)] });
}

/** All 12 signs for one cadence: one sentence each, with a link to the full text. */
export function cadencePage({ view, base, langs }) {
  const { lang, cadence } = view;
  const t = T[lang];
  const path = signPath(lang, cadence);
  const title = cadenceTitle(view);
  const keys = SIGN_KEYS.filter((k) => view.signs[k]?.period.start === view.period.start);
  const c = crumbs(lang, [[t.all, ROOT[lang]], [t.cadence[cadence], path]]);
  const description = view.intro || t.hubLead;
  const mod = view.updated ? modified(lang, { updated: view.updated, period: view.period }) : null;
  const itemList = { '@context': 'https://schema.org', '@type': 'ItemList', name: title,
    itemListElement: keys.map((k, i) => ({ '@type': 'ListItem', position: i + 1, name: name(k, lang), url: base + signPath(lang, cadence, k) })) };
  const body = `${c.html}
<h1>${esc(title)}</h1>
${tabs(lang, cadence)}
${view.intro ? `<p class="lead">${esc(view.intro)}</p>` : ''}
${keys.length ? '' : `<p class="note">${esc(t.stale)}.</p>`}
${(keys.length ? keys : SIGN_KEYS.filter((k) => view.signs[k])).map((k) => `<section class="sign"><h2><a href="${signPath(lang, cadence, k)}"><span class="glyph" aria-hidden="true">${GLYPH[k]}</span> ${esc(name(k, lang))}</a> <small>${esc(birthdays(k, lang))}</small></h2>
<p>${esc(view.signs[k].summary)} ${link(signPath(lang, cadence, k), `${t.read} →`, 'more')}</p></section>`).join('\n')}
${view.sky ? `<section><h2>${esc(t.sky)}</h2>${list(skyFacts(view.sky, cadence, lang))}</section>` : ''}`;
  return shell({ lang, langs, base, path, alt: (l) => signPath(l, cadence), title, description: clip(description), body, index: keys.length > 0, date: mod, ld: [itemList, c.ld(base)] });
}

/** The root page: every sign × day, week, month, and how the horoscopes are made. */
export function rootPage({ lang, base, langs }) {
  const t = T[lang];
  const path = ROOT[lang];
  const body = `<h1>${esc(t.hubTitle)}</h1><p class="lead">${esc(t.hubLead)}</p>
<nav class="tabs">${CADENCES.map((c) => link(signPath(lang, c), t.cadence[c])).join('')}</nav>
<section><h2>${esc(t.signs)}</h2><ul class="matrix">${SIGN_KEYS.map((k) => `<li><span class="glyph" aria-hidden="true">${GLYPH[k]}</span><div><strong>${esc(name(k, lang))}</strong> <small>${esc(birthdays(k, lang))}</small><br>
${CADENCES.map((c) => link(signPath(lang, c, k), t.tab[c])).join(' · ')}</div></li>`).join('')}</ul></section>
<section id="method">${METHOD[lang].map(([h, p]) => `<h2>${esc(h)}</h2><p>${esc(p)}</p>`).join('')}</section>`;
  return shell({ lang, langs, base, path, alt: (l) => ROOT[l], title: t.hubTitle, description: t.hubLead, body,
    ld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: BRAND, url: base + path, inLanguage: lang, description: t.hubLead }] });
}

/** Cut at a sentence end where possible: descriptions over ~160 characters are cut anyway. */
function clip(s, max = 200) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const dot = cut.lastIndexOf('. ');
  return dot > 60 ? cut.slice(0, dot + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

// ---------------------------------------------------------------- markdown twins, sitemap, llms.txt
function signMd(e, key, cadence, lang, level = 2) {
  const t = T[lang];
  const h = '#'.repeat(level);
  return [`**${e.summary}**`, e.text, ...daysOf(e, key, cadence, lang).map(([k, v]) => `${k}: ${v}`),
    `${h} ${t.love}\n\n${e.love}`, `${h} ${t.work}\n\n${e.work}`, `${h} ${t.energy}\n\n${e.energy}`, `${h} ${t.why}\n\n${e.why}`].join('\n\n');
}

export function signMarkdown({ view, key, base }) {
  const { lang, cadence } = view;
  const t = T[lang];
  const e = view.signs[key];
  const next = view.nextSigns[key];
  return `${[`# ${signTitle(view, key)}`, `${name(key, lang)} (${birthdays(key, lang)}). ${t.updated}: ${modified(lang, e).toISOString()}. ${base}${signPath(lang, cadence, key)}`,
    signMd(e, key, cadence, lang), `## ${t.sky}`, skyFacts(e.sky, cadence, lang).map((x) => `- ${x}`).join('\n'),
    ...(next ? [`## ${t.next[cadence]}: ${when(cadence, next.period, lang)}`, `**${next.summary}**`, next.text] : []), `---\n${t.note}`].join('\n\n')}\n`;
}

/** All 12 full texts in one file. */
export function cadenceMarkdown({ view, base }) {
  const { lang, cadence } = view;
  const t = T[lang];
  return `${[`# ${cadenceTitle(view)}`, `${base}${signPath(lang, cadence)}`, ...(view.intro ? [view.intro] : []),
    ...(view.sky ? [`## ${t.sky}`, skyFacts(view.sky, cadence, lang).map((x) => `- ${x}`).join('\n')] : []),
    ...SIGN_KEYS.filter((k) => view.signs[k]).map((k) => `## ${signTitle(view, k)}\n\n${signMd(view.signs[k], k, cadence, lang, 3)}`),
    `---\n${t.note}`].join('\n\n')}\n`;
}

export function rootMarkdown({ lang, base }) {
  const t = T[lang];
  return `${[`# ${t.hubTitle}`, t.hubLead, CADENCES.map((c) => `- [${t.cadence[c]}](${base}${signPath(lang, c)}.md)`).join('\n'),
    ...METHOD[lang].map(([h, p]) => `## ${h}\n\n${p}`)].join('\n\n')}\n`;
}

/** @param {Object<string, Object<string, object|null>>} views  views[lang][cadence] */
export function sitemap({ base, langs, views }) {
  const url = (path, alts, date) => `<url><loc>${esc(base + path)}</loc>${date ? `<lastmod>${date.toISOString()}</lastmod>` : ''}${
    alts ? alts.map(([l, p]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(base + p)}"/>`).join('') : ''}</url>`;
  const alts = (f) => (langs.length > 1 ? langs.map((l) => [l, f(l)]) : null);
  const out = [url('/2027')];
  for (const lang of langs) {
    out.push(url(ROOT[lang], alts((l) => ROOT[l])));
    for (const c of CADENCES) {
      const v = views[lang][c];
      if (!v?.updated) continue;
      out.push(url(signPath(lang, c), alts((l) => signPath(l, c)), modified(lang, { updated: v.updated, period: v.period })));
      for (const k of SIGN_KEYS) {
        const e = v.signs[k];
        if (e?.period.start === v.period.start) out.push(url(signPath(lang, c, k), alts((l) => signPath(l, c, k)), modified(lang, e)));
      }
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${out.join('\n')}\n</urlset>\n`;
}

/** Search engines and AI assistants are all welcome; private and technical addresses are not for crawling. */
export const robots = (base) => `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Disallow: /chat/
Disallow: /checkout
Disallow: /feedback/
Disallow: /settings/
Disallow: /unsubscribe/
Disallow: /webhook
Disallow: /welcome/

Sitemap: ${base}/sitemap.xml
`;

export function llmsTxt({ base, langs }) {
  const all = (lang) => CADENCES.map((c) => `- [${T[lang].cadence[c]}](${base}${signPath(lang, c)}.md): ${lang === 'lt' ? 'visi 12 ženklų viename faile' : 'all 12 signs in one file'}`).join('\n');
  return `# ${BRAND}

> Free horoscopes for all 12 zodiac signs, updated every day, week and month, in ${langs.map((l) => ({ lt: 'Lithuanian', en: 'English' }[l])).join(' and ')}. Planet positions and dates are computed with Swiss Ephemeris; the texts are written from them by AI. For entertainment and reflection.

Every page has a Markdown version at the same address plus ".md". Addresses never change; the text on them does. Each page states the exact dates it covers, so please quote them together with the text and link to the page.

${langs.map((l) => `## ${{ lt: 'Lietuviškai', en: 'English' }[l]}\n\n- [${T[l].all}](${base}${ROOT[l]}.md): ${T[l].how.toLocaleLowerCase(l)}\n${all(l)}
- ${l === 'lt' ? 'Vienas ženklas' : 'One sign'}: \`${base}${ROOT[l]}/{${Object.values(CADENCE_SLUG[l]).join('|')}}/{${Object.values(SIGN_SLUG[l]).join('|')}}.md\``).join('\n\n')}

## Personal horoscopes

- [2027](${base}/2027): a free personal reading for 2027 based on the exact birth date, in Lithuanian
`;
}
