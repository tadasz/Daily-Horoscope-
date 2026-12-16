/**
 * Astrology glossary (EN → LT) and fact describers.
 *
 * Purpose (PLAN-2027 §11): computed astro data is translated into natural,
 * correctly inflected Lithuanian BEFORE the model sees it, so the model never
 * has to translate English jargon on the fly ("Marsas trinas" etc.).
 *
 * Every describe* function returns a single-line string (or null when the input
 * cannot be described without leaking English into LT text).
 *
 *   describeEvent(event, lang, opts)            transit_aspect | retrograde | eclipse | ingress | station | new_moon | full_moon
 *   describeMonth(monthData, lang, opts)         { month, lucky_days, difficult_days, verdict, strongest_area }
 *   describePair(conn, nameA, nameB, lang)       { topic, start, end, reason }
 *   describeNumbers(nums, lang)                  { personal_year, life_path, lucky_numbers }
 *   formatDate(iso, lang, opts) / formatRange / formatDateList
 *
 * opts.minor = true → love/romance wording replaced by age-appropriate wording.
 *
 * Self-test: node api/src/i18n/astro-lt.js
 */

export const REF_YEAR = 2027;

// ---------------------------------------------------------------------------
// Planets and points — all six cases used in our sentences.
// nom (kas), gen (ko), dat (kam), acc (ką), ins (kuo), loc (kur)
// g = grammatical gender (m/f) for adjective agreement.
// ---------------------------------------------------------------------------
export const PLANETS = {
  sun: {
    en: 'Sun', natal: true,
    lt: { nom: 'Saulė', gen: 'Saulės', dat: 'Saulei', acc: 'Saulę', ins: 'Saule', loc: 'Saulėje', g: 'f' },
    bringsLT: 'dėmesį, gyvybingumą ir norą pasirodyti',
    bringsEN: 'attention, vitality and the urge to shine',
    themeLT: 'tavo tapatybė ir gyvenimo kryptis',
    themeEN: 'your identity and life direction',
  },
  moon: {
    en: 'Moon', natal: true,
    lt: { nom: 'Mėnulis', gen: 'Mėnulio', dat: 'Mėnuliui', acc: 'Mėnulį', ins: 'Mėnuliu', loc: 'Mėnulyje', g: 'm' },
    bringsLT: 'jausmų bangas ir poreikį jaukumo',
    bringsEN: 'waves of feeling and a need for comfort',
    themeLT: 'tavo jausmai, namai ir šeima',
    themeEN: 'your feelings, home and family',
  },
  mercury: {
    en: 'Mercury', natal: true,
    lt: { nom: 'Merkurijus', gen: 'Merkurijaus', dat: 'Merkurijui', acc: 'Merkurijų', ins: 'Merkurijumi', loc: 'Merkurijuje', g: 'm' },
    bringsLT: 'pokalbius, žinias ir greitus sprendimus',
    bringsEN: 'conversations, news and quick decisions',
    themeLT: 'tavo mintys, žodžiai ir sutartys',
    themeEN: 'your thoughts, words and agreements',
    retroLT: 'bendravimas, sutartys, technika ir kelionės',
    retroEN: 'communication, contracts, gadgets and travel',
  },
  venus: {
    en: 'Venus', natal: true,
    lt: { nom: 'Venera', gen: 'Veneros', dat: 'Venerai', acc: 'Venerą', ins: 'Venera', loc: 'Veneroje', g: 'f' },
    bringsLT: 'meilę, grožį ir malonius pinigus',
    bringsMinorLT: 'draugystę, grožį ir malonumus',
    bringsEN: 'love, beauty and pleasant money',
    bringsMinorEN: 'friendship, beauty and fun',
    themeLT: 'tavo meilė, skonis ir pinigai',
    themeMinorLT: 'tavo draugystės, skonis ir pomėgiai',
    themeEN: 'your love life, taste and money',
    themeMinorEN: 'your friendships, taste and hobbies',
    retroLT: 'seni jausmai, pinigai ir grožio sprendimai',
    retroMinorLT: 'pinigai, pirkiniai ir grožio sprendimai',
    retroEN: 'old feelings, money and beauty decisions',
    retroMinorEN: 'money, purchases and style decisions',
  },
  mars: {
    en: 'Mars', natal: true,
    lt: { nom: 'Marsas', gen: 'Marso', dat: 'Marsui', acc: 'Marsą', ins: 'Marsu', loc: 'Marse', g: 'm' },
    bringsLT: 'energiją, drąsą ir veržlumą',
    bringsEN: 'energy, courage and drive',
    themeLT: 'tavo energija ir veiksmai',
    themeEN: 'your energy and actions',
    retroLT: 'energija, ginčai ir pradėti darbai',
    retroEN: 'energy, arguments and unfinished work',
  },
  jupiter: {
    en: 'Jupiter', natal: true,
    lt: { nom: 'Jupiteris', gen: 'Jupiterio', dat: 'Jupiteriui', acc: 'Jupiterį', ins: 'Jupiteriu', loc: 'Jupiteryje', g: 'm' },
    bringsLT: 'sėkmę, augimą ir naujas galimybes',
    bringsEN: 'luck, growth and new opportunities',
    themeLT: 'tavo optimizmas ir augimas',
    themeEN: 'your optimism and growth',
    retroLT: 'plėtros planai, mokslai ir tikėjimas savimi',
    retroEN: 'growth plans, studies and self-belief',
  },
  saturn: {
    en: 'Saturn', natal: true,
    lt: { nom: 'Saturnas', gen: 'Saturno', dat: 'Saturnui', acc: 'Saturną', ins: 'Saturnu', loc: 'Saturne', g: 'm' },
    bringsLT: 'atsakomybę, discipliną ir brandos egzaminą',
    bringsEN: 'responsibility, discipline and a test of maturity',
    themeLT: 'tavo pareigos, karjera ir ribos',
    themeEN: 'your duties, career and boundaries',
    retroLT: 'pareigos, terminai ir ilgalaikiai planai',
    retroEN: 'duties, deadlines and long-term plans',
  },
  uranus: {
    en: 'Uranus', natal: true,
    lt: { nom: 'Uranas', gen: 'Urano', dat: 'Uranui', acc: 'Uraną', ins: 'Uranu', loc: 'Urane', g: 'm' },
    bringsLT: 'netikėtus posūkius, laisvę ir naujoves',
    bringsEN: 'surprise turns, freedom and innovation',
    themeLT: 'tavo laisvė ir originalumas',
    themeEN: 'your freedom and originality',
    retroLT: 'pokyčiai, kuriems dar trūksta drąsos',
    retroEN: 'changes that still need courage',
  },
  neptune: {
    en: 'Neptune', natal: true,
    lt: { nom: 'Neptūnas', gen: 'Neptūno', dat: 'Neptūnui', acc: 'Neptūną', ins: 'Neptūnu', loc: 'Neptūne', g: 'm' },
    bringsLT: 'svajones, intuiciją ir įkvėpimą, bet ir šiek tiek miglos',
    bringsEN: 'dreams, intuition and inspiration, plus a little fog',
    themeLT: 'tavo svajonės ir nuojauta',
    themeEN: 'your dreams and intuition',
    retroLT: 'iliuzijos, kurios pamažu išsisklaido',
    retroEN: 'illusions that slowly clear',
  },
  pluto: {
    en: 'Pluto', natal: true,
    lt: { nom: 'Plutonas', gen: 'Plutono', dat: 'Plutonui', acc: 'Plutoną', ins: 'Plutonu', loc: 'Plutone', g: 'm' },
    bringsLT: 'gilų virsmą, vidinę jėgą ir atsinaujinimą',
    bringsEN: 'deep transformation, inner power and renewal',
    themeLT: 'tavo vidinė jėga',
    themeEN: 'your inner power',
    retroLT: 'senos įtampos, kurias metas paleisti',
    retroEN: 'old tensions it is time to release',
  },
  chiron: {
    en: 'Chiron', natal: true,
    lt: { nom: 'Chironas', gen: 'Chirono', dat: 'Chironui', acc: 'Chironą', ins: 'Chironu', loc: 'Chirone', g: 'm' },
    bringsLT: 'senų nuoskaudų supratimą ir išmintį',
    bringsEN: 'understanding of old hurts, and wisdom',
    themeLT: 'tavo jautriausios vietos',
    themeEN: 'your most sensitive spots',
  },
  ascendant: {
    en: 'Ascendant', natal: false,
    lt: { nom: 'Ascendentas', gen: 'Ascendento', dat: 'Ascendentui', acc: 'Ascendentą', ins: 'Ascendentu', loc: 'Ascendente', g: 'm' },
    themeLT: 'tavo įvaizdis ir tai, kaip tave mato kiti',
    themeEN: 'your image and how others see you',
  },
  midheaven: {
    en: 'Midheaven', natal: false,
    lt: { nom: 'Dangaus vidurys', gen: 'Dangaus vidurio', dat: 'Dangaus viduriui', acc: 'Dangaus vidurį', ins: 'Dangaus viduriu', loc: 'Dangaus viduryje', g: 'm' },
    themeLT: 'tavo karjera ir reputacija',
    themeEN: 'your career and reputation',
  },
  north_node: {
    en: 'North Node', natal: false,
    lt: { nom: 'Šiaurinis mazgas', gen: 'Šiaurinio mazgo', dat: 'Šiauriniam mazgui', acc: 'Šiaurinį mazgą', ins: 'Šiauriniu mazgu', loc: 'Šiauriniame mazge', g: 'm' },
    themeLT: 'tavo gyvenimo kryptis ir paskirtis',
    themeEN: 'your life direction and purpose',
  },
};

const PLANET_ALIASES = {
  sun: 'sun', saule: 'sun', moon: 'moon', menulis: 'moon', mercury: 'mercury', venus: 'venus', mars: 'mars',
  jupiter: 'jupiter', saturn: 'saturn', uranus: 'uranus', neptune: 'neptune', pluto: 'pluto', chiron: 'chiron',
  ascendant: 'ascendant', asc: 'ascendant', rising: 'ascendant', firsthouse: 'ascendant',
  midheaven: 'midheaven', mc: 'midheaven', mediumcoeli: 'midheaven', tenthhouse: 'midheaven',
  northnode: 'north_node', node: 'north_node', meannode: 'north_node', truenode: 'north_node',
  meannorthlunarnode: 'north_node', truenorthlunarnode: 'north_node',
};

function keyOf(s) {
  return String(s ?? '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
}

export function planetKey(name) {
  return PLANET_ALIASES[keyOf(name)] || null;
}

/** planet('Jupiter', 'lt', 'gen') → 'Jupiterio'; planet('Jupiter', 'en') → 'Jupiter' */
export function planet(name, lang = 'lt', grammaticalCase = 'nom') {
  const p = PLANETS[planetKey(name)];
  if (!p) return null;
  return lang === 'lt' ? p.lt[grammaticalCase] : p.en;
}

// ---------------------------------------------------------------------------
// Aspects — LT astrology uses "X-o <aspektas> Y-ui" (dative), jungtis takes "su" + instrumental.
// ---------------------------------------------------------------------------
export const ASPECTS = {
  conjunction: {
    lt: 'jungtis', en: 'conjunct', g: 'f', withSu: true,
    toneLT: 'stiprus, sutelktas poveikis: viskas susiburia į vieną tašką',
    toneEN: 'intense and concentrated: everything gathers into one point',
    kind: 'intense',
  },
  sextile: {
    lt: 'sekstilis', en: 'sextile', g: 'm',
    toneLT: 'palanki proga, kurią reikia pačiam pagriebti',
    toneEN: 'a friendly opening you have to grab yourself',
    kind: 'soft',
  },
  square: {
    lt: 'kvadratūra', en: 'square', g: 'f',
    toneLT: 'įtampa, kuri verčia veikti ir keistis',
    toneEN: 'tension that pushes you to act and change',
    kind: 'hard',
  },
  trine: {
    lt: 'trigonas', en: 'trine', g: 'm',
    toneLT: 'harmoningas, lengvas srautas: viskas sekasi natūraliau',
    toneEN: 'harmonious, easy flow: things fall into place more naturally',
    kind: 'soft',
  },
  opposition: {
    lt: 'opozicija', en: 'opposition', g: 'f',
    toneLT: 'pusiausvyros išbandymas: tave tempia į dvi puses, dažnai per kitus žmones',
    toneEN: 'a balancing act: you are pulled two ways, often through other people',
    kind: 'hard',
  },
};
const ASPECT_ALIASES = {
  conjunction: 'conjunction', conjunct: 'conjunction', sextile: 'sextile', square: 'square',
  trine: 'trine', opposition: 'opposition', opposite: 'opposition',
};
export function aspectKey(name) {
  return ASPECT_ALIASES[keyOf(name)] || null;
}

// ---------------------------------------------------------------------------
// Signs
// ---------------------------------------------------------------------------
export const SIGNS = {
  aries:       { en: 'Aries',       lt: { nom: 'Avinas',       gen: 'Avino',       acc: 'Aviną',       loc: 'Avine' } },
  taurus:      { en: 'Taurus',      lt: { nom: 'Jautis',       gen: 'Jaučio',      acc: 'Jautį',       loc: 'Jautyje' } },
  gemini:      { en: 'Gemini',      lt: { nom: 'Dvyniai',      gen: 'Dvynių',      acc: 'Dvynius',     loc: 'Dvyniuose' } },
  cancer:      { en: 'Cancer',      lt: { nom: 'Vėžys',        gen: 'Vėžio',       acc: 'Vėžį',        loc: 'Vėžyje' } },
  leo:         { en: 'Leo',         lt: { nom: 'Liūtas',       gen: 'Liūto',       acc: 'Liūtą',       loc: 'Liūte' } },
  virgo:       { en: 'Virgo',       lt: { nom: 'Mergelė',      gen: 'Mergelės',    acc: 'Mergelę',     loc: 'Mergelėje' } },
  libra:       { en: 'Libra',       lt: { nom: 'Svarstyklės',  gen: 'Svarstyklių', acc: 'Svarstykles', loc: 'Svarstyklėse' } },
  scorpio:     { en: 'Scorpio',     lt: { nom: 'Skorpionas',   gen: 'Skorpiono',   acc: 'Skorpioną',   loc: 'Skorpione' } },
  sagittarius: { en: 'Sagittarius', lt: { nom: 'Šaulys',       gen: 'Šaulio',      acc: 'Šaulį',       loc: 'Šaulyje' } },
  capricorn:   { en: 'Capricorn',   lt: { nom: 'Ožiaragis',    gen: 'Ožiaragio',   acc: 'Ožiaragį',    loc: 'Ožiaragyje' } },
  aquarius:    { en: 'Aquarius',    lt: { nom: 'Vandenis',     gen: 'Vandenio',    acc: 'Vandenį',     loc: 'Vandenyje' } },
  pisces:      { en: 'Pisces',      lt: { nom: 'Žuvys',        gen: 'Žuvų',        acc: 'Žuvis',       loc: 'Žuvyse' } },
};
const SIGN_ABBR = { ari: 'aries', tau: 'taurus', gem: 'gemini', can: 'cancer', leo: 'leo', vir: 'virgo',
  lib: 'libra', sco: 'scorpio', sag: 'sagittarius', cap: 'capricorn', aqu: 'aquarius', pis: 'pisces' };
export function signKey(name) {
  const k = keyOf(name);
  return SIGNS[k] ? k : SIGN_ABBR[k.slice(0, 3)] || null;
}
/** sign('Leo','lt','gen') → 'Liūto'. In sentences prefer "Liūto ženkle" (unambiguous; "Vandenyje" reads as "in water"). */
export function sign(name, lang = 'lt', grammaticalCase = 'nom') {
  const s = SIGNS[signKey(name)];
  if (!s) return null;
  return lang === 'lt' ? s.lt[grammaticalCase] : s.en;
}

// ---------------------------------------------------------------------------
// Houses — "namai" (plural noun) → plural definite ordinals.
// ---------------------------------------------------------------------------
const ORD_LT = {
  nom: ['pirmieji', 'antrieji', 'tretieji', 'ketvirtieji', 'penktieji', 'šeštieji', 'septintieji', 'aštuntieji', 'devintieji', 'dešimtieji', 'vienuoliktieji', 'dvyliktieji'],
  gen: ['pirmųjų', 'antrųjų', 'trečiųjų', 'ketvirtųjų', 'penktųjų', 'šeštųjų', 'septintųjų', 'aštuntųjų', 'devintųjų', 'dešimtųjų', 'vienuoliktųjų', 'dvyliktųjų'],
  acc: ['pirmuosius', 'antruosius', 'trečiuosius', 'ketvirtuosius', 'penktuosius', 'šeštuosius', 'septintuosius', 'aštuntuosius', 'devintuosius', 'dešimtuosius', 'vienuoliktuosius', 'dvyliktuosius'],
  loc: ['pirmuosiuose', 'antruosiuose', 'trečiuosiuose', 'ketvirtuosiuose', 'penktuosiuose', 'šeštuosiuose', 'septintuosiuose', 'aštuntuosiuose', 'devintuosiuose', 'dešimtuosiuose', 'vienuoliktuosiuose', 'dvyliktuosiuose'],
};
const NAMAI = { nom: 'namai', gen: 'namų', acc: 'namus', loc: 'namuose' };
const ORD_EN = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th'];

export const HOUSES = [
  null,
  { lt: 'asmenybė, išvaizda ir nauja pradžia', en: 'self, appearance and fresh starts' },
  { lt: 'pinigai, pajamos ir tai, ką vertini', en: 'money, income and what you value' },
  { lt: 'bendravimas, broliai ir seserys, artimos kelionės ir mokslai', en: 'communication, siblings, short trips and learning' },
  { lt: 'namai, šeima ir šaknys', en: 'home, family and roots' },
  { lt: 'meilė, kūryba, vaikai ir malonumai', en: 'romance, creativity, children and fun',
    minorLt: 'kūryba, pomėgiai, žaidimai ir linksmybės', minorEn: 'creativity, hobbies, games and fun' },
  { lt: 'kasdienis darbas, įpročiai ir savijauta', en: 'daily work, habits and well-being' },
  { lt: 'partnerystė, santuoka ir sutartys', en: 'partnership, marriage and agreements',
    minorLt: 'draugai, komandos ir bendri darbai', minorEn: 'close friends, teams and joint work' },
  { lt: 'bendri pinigai, paskolos ir gilūs pokyčiai', en: 'shared money, loans and deep change',
    minorLt: 'paslaptys, atradimai ir gilūs pokyčiai', minorEn: 'secrets, discoveries and deep change' },
  { lt: 'tolimos kelionės, mokslai ir pasaulėžiūra', en: 'long journeys, studies and beliefs' },
  { lt: 'karjera, reputacija ir tikslai', en: 'career, reputation and goals',
    minorLt: 'mokykla, pasiekimai ir tikslai', minorEn: 'school, achievements and goals' },
  { lt: 'draugai, bendruomenė ir svajonės', en: 'friends, community and dreams' },
  { lt: 'poilsis, vidinis pasaulis ir užkulisiai', en: 'rest, inner life and behind-the-scenes matters' },
];

/** house(10,'lt','loc') → 'dešimtuosiuose namuose' */
export function house(n, lang = 'lt', grammaticalCase = 'nom') {
  const i = Number(n);
  if (!(i >= 1 && i <= 12)) return null;
  if (lang === 'lt') return `${ORD_LT[grammaticalCase][i - 1]} ${NAMAI[grammaticalCase]}`;
  return `${ORD_EN[i - 1]} house`;
}
export function houseArea(n, lang = 'lt', { minor = false } = {}) {
  const h = HOUSES[Number(n)];
  if (!h) return null;
  if (minor && h.minorLt) return lang === 'lt' ? h.minorLt : h.minorEn;
  return lang === 'lt' ? h.lt : h.en;
}

// ---------------------------------------------------------------------------
// Months
// ---------------------------------------------------------------------------
export const MONTHS_LT = {
  nom: ['sausis', 'vasaris', 'kovas', 'balandis', 'gegužė', 'birželis', 'liepa', 'rugpjūtis', 'rugsėjis', 'spalis', 'lapkritis', 'gruodis'],
  gen: ['sausio', 'vasario', 'kovo', 'balandžio', 'gegužės', 'birželio', 'liepos', 'rugpjūčio', 'rugsėjo', 'spalio', 'lapkričio', 'gruodžio'],
  // "kada?" — galininkas laiko reikšme: "sausį", "gegužę"
  acc: ['sausį', 'vasarį', 'kovą', 'balandį', 'gegužę', 'birželį', 'liepą', 'rugpjūtį', 'rugsėjį', 'spalį', 'lapkritį', 'gruodį'],
};
export const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const cap = (s) => (s ? s[0].toLocaleUpperCase('lt') + s.slice(1) : s);

/** monthName(1,'lt','gen') → 'sausio' (lowercase, as in running LT text) */
export function monthName(m, lang = 'lt', grammaticalCase = 'nom') {
  const i = Number(m) - 1;
  if (!(i >= 0 && i < 12)) return null;
  return lang === 'lt' ? MONTHS_LT[grammaticalCase][i] : MONTHS_EN[i];
}

// ---------------------------------------------------------------------------
// Verdicts and life areas
// ---------------------------------------------------------------------------
export const VERDICTS = {
  favorable: { lt: 'palanku', ltMonth: 'palankus', en: 'favorable' },
  tense:     { lt: 'įtempta', ltMonth: 'įtemptas', en: 'tense' },
  fateful:   { lt: 'lemtinga', ltMonth: 'lemtingas', en: 'fateful' },
};
export function verdictLabel(v, lang = 'lt', { forMonth = false } = {}) {
  const x = VERDICTS[keyOf(v)];
  if (!x) return null;
  return lang === 'lt' ? (forMonth ? x.ltMonth : x.lt) : x.en;
}

export const AREAS = {
  love:     { lt: 'meilė', en: 'love', minorLt: 'draugystės', minorEn: 'friendships' },
  work:     { lt: 'darbas ir karjera', en: 'work and career', minorLt: 'mokslai ir pasiekimai', minorEn: 'school and achievements' },
  career:   { lt: 'darbas ir karjera', en: 'work and career', minorLt: 'mokslai ir pasiekimai', minorEn: 'school and achievements' },
  money:    { lt: 'pinigai', en: 'money' },
  finance:  { lt: 'pinigai', en: 'money' },
  health:   { lt: 'savijauta ir energija', en: 'well-being and energy' },
  family:   { lt: 'namai ir šeima', en: 'home and family' },
  home:     { lt: 'namai ir šeima', en: 'home and family' },
  travel:   { lt: 'kelionės', en: 'travel' },
  friends:  { lt: 'draugai ir bendruomenė', en: 'friends and community' },
  social:   { lt: 'draugai ir bendruomenė', en: 'friends and community' },
  learning: { lt: 'mokslai', en: 'learning' },
  education:{ lt: 'mokslai', en: 'learning' },
  creativity: { lt: 'kūryba', en: 'creativity' },
  self:     { lt: 'asmeninis augimas', en: 'personal growth' },
};
export function areaLabel(a, lang = 'lt', { minor = false } = {}) {
  const x = AREAS[keyOf(a)];
  if (!x) return null;
  if (minor && x.minorLt) return lang === 'lt' ? x.minorLt : x.minorEn;
  return lang === 'lt' ? x.lt : x.en;
}

// ---------------------------------------------------------------------------
// Dates — LT: "sausio 12 d.", "sausio 12–28 d.", "sausio 25 d. – vasario 3 d."
//         EN: "January 12", "January 12–28", "January 25 – February 3"
// opts.year: 'auto' (show only if ≠ REF_YEAR) | 'always' | 'never'
// ---------------------------------------------------------------------------
export function parseISODate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? '').trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, m: mo, d };
}

function showYear(y, opts) {
  const mode = opts?.year || 'auto';
  return mode === 'always' || (mode === 'auto' && y !== (opts?.refYear || REF_YEAR));
}

export function formatDate(iso, lang = 'lt', opts = {}) {
  const p = parseISODate(iso);
  if (!p) return null;
  const withYear = showYear(p.y, opts);
  if (lang === 'lt') return `${withYear ? `${p.y} m. ` : ''}${MONTHS_LT.gen[p.m - 1]} ${p.d} d.`;
  return `${MONTHS_EN[p.m - 1]} ${p.d}${withYear ? `, ${p.y}` : ''}`;
}

export function formatRange(startIso, endIso, lang = 'lt', opts = {}) {
  const a = parseISODate(startIso), b = parseISODate(endIso);
  if (!a && !b) return null;
  if (!a || !b) return formatDate(a ? startIso : endIso, lang, opts);
  if (a.y === b.y && a.m === b.m && a.d === b.d) return formatDate(startIso, lang, opts);
  const yrs = a.y !== b.y ? { ...opts, year: 'always' } : opts;
  if (a.y === b.y && a.m === b.m) {
    const yr = showYear(a.y, opts);
    if (lang === 'lt') return `${yr ? `${a.y} m. ` : ''}${MONTHS_LT.gen[a.m - 1]} ${a.d}–${b.d} d.`;
    return `${MONTHS_EN[a.m - 1]} ${a.d}–${b.d}${yr ? `, ${a.y}` : ''}`;
  }
  return `${formatDate(startIso, lang, yrs)} – ${formatDate(endIso, lang, yrs)}`;
}

function joinList(items, lang) {
  if (items.length <= 1) return items.join('');
  const and = lang === 'lt' ? ' ir ' : ' and ';
  return items.slice(0, -1).join(', ') + and + items[items.length - 1];
}

/** ['2027-01-07','2027-01-15','2027-01-23'] → 'sausio 7, 15 ir 23 d.' */
export function formatDateList(dates, lang = 'lt', opts = {}) {
  const parsed = (dates || [])
    .map((x) => (typeof x === 'object' && x ? x.date : x))
    .map((iso) => ({ iso, p: parseISODate(iso) }))
    .filter((x) => x.p)
    .sort((x, y) => x.iso.localeCompare(y.iso));
  if (!parsed.length) return null;
  const groups = [];
  for (const x of parsed) {
    const g = groups[groups.length - 1];
    if (g && g.y === x.p.y && g.m === x.p.m) { if (!g.days.includes(x.p.d)) g.days.push(x.p.d); }
    else groups.push({ y: x.p.y, m: x.p.m, days: [x.p.d] });
  }
  const parts = groups.map((g) => {
    const yr = showYear(g.y, opts);
    if (lang === 'lt') return `${yr ? `${g.y} m. ` : ''}${MONTHS_LT.gen[g.m - 1]} ${joinList(g.days.map(String), 'lt')} d.`;
    return `${MONTHS_EN[g.m - 1]} ${joinList(g.days.map(String), 'en')}${yr ? `, ${g.y}` : ''}`;
  });
  // avoid "… ir vasario 2 ir 5 d." — use commas between month groups when any group has several days
  if (groups.some((g) => g.days.length > 1)) return parts.join(', ');
  return joinList(parts, lang);
}

// ---------------------------------------------------------------------------
// Event describers
// ---------------------------------------------------------------------------
const dot = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);
const retroAdj = (g) => (g === 'f' ? 'Retrogradinė' : 'Retrogradinis');

function pick(p, field, lang, minor) {
  const sfx = lang === 'lt' ? 'LT' : 'EN';
  if (minor && p[`${field}Minor${sfx}`]) return p[`${field}Minor${sfx}`];
  return p[`${field}${sfx}`];
}

function houseSentence(n, lang, minor) {
  const h = house(n, lang, 'nom');
  if (!h) return '';
  const area = houseArea(n, lang, { minor });
  return lang === 'lt' ? ` Gyvenimo sritis — ${h}: ${area}.` : ` Life area: ${h} — ${area}.`;
}

function signPhrase(s, lang) {
  const g = sign(s, lang, 'gen');
  if (!g) return '';
  return lang === 'lt' ? `${g} ženkle` : `in ${g}`;
}

function eventDates(e) {
  const exact = Array.isArray(e.exact) ? e.exact : e.exact ? [e.exact] : [];
  return { start: e.start || e.date || exact[0], end: e.end, exact };
}

function describeTransitAspect(e, lang, minor) {
  const tk = planetKey(e.transit_planet), nk = planetKey(e.natal_point), ak = aspectKey(e.aspect);
  if (!tk || !nk || !ak) return null;
  const T = PLANETS[tk], N = PLANETS[nk], A = ASPECTS[ak];
  const { start, end, exact } = eventDates(e);
  const range = formatRange(start, end, lang);
  const exactTxt = exact.length ? formatDateList(exact, lang) : null;
  const isReturn = ak === 'conjunction' && tk === nk && (tk === 'jupiter' || tk === 'saturn');
  let s;
  if (lang === 'lt') {
    const natal = `tavo ${N.natal ? 'gimimo ' : ''}`;
    const head = A.withSu
      ? `${T.lt.gen} ${A.lt} su ${natal}${N.lt.ins}`
      : `${T.lt.gen} ${A.lt} ${natal}${N.lt.dat}`;
    s = cap(head) + (isReturn ? ` (${T.lt.gen} sugrįžimas)` : '');
    if (range) s += `: ${range}`;
    if (exactTxt) s += `${range ? ', ' : ': '}kulminacija ${exactTxt}`;
    s = dot(s) + ` Pobūdis — ${A.toneLT}.`;
    if (T.bringsLT) s += ` ${T.lt.nom} neša ${pick(T, 'brings', lang, minor)}.`;
    s += ` Tema — ${pick(N, 'theme', lang, minor)}.`;
  } else {
    s = `${T.en} ${A.en} your ${N.natal ? 'natal ' : ''}${N.en}` + (isReturn ? ` (${T.en} return)` : '');
    if (range) s += `: ${range}`;
    if (exactTxt) s += `${range ? ', ' : ': '}peak on ${exactTxt}`;
    s = dot(s) + ` Tone: ${A.toneEN}.`;
    if (T.bringsEN) s += ` ${T.en} brings ${pick(T, 'brings', lang, minor)}.`;
    s += ` Theme: ${pick(N, 'theme', lang, minor)}.`;
  }
  return s + houseSentence(e.natal_house ?? e.house, lang, minor);
}

function describeRetrograde(e, lang, minor) {
  const k = planetKey(e.planet || e.transit_planet);
  const P = PLANETS[k];
  if (!P || !P.retroLT) return null;
  const { start, end } = eventDates(e);
  const range = formatRange(start, end, lang);
  const sp = signPhrase(e.sign, lang);
  let s;
  if (lang === 'lt') {
    s = dot(`${retroAdj(P.lt.g)} ${P.lt.nom}${sp ? ` ${sp}` : ''}${range ? `: ${range}` : ''}`);
    s += ` Laikas peržiūrėti, taisyti ir grįžti prie senų reikalų, o ne pradėti naujus; jautriausia — ${pick(P, 'retro', lang, minor)}.`;
  } else {
    s = `${P.en} retrograde${sp ? ` ${sp}` : ''}${range ? `: ${range}` : ''}.`;
    s += ` A time to review, repair and revisit rather than start fresh; most sensitive: ${pick(P, 'retro', lang, minor)}.`;
  }
  return s + houseSentence(e.natal_house ?? e.house, lang, minor);
}

function eclipseKind(e) {
  const raw = keyOf(e.kind || e.eclipse_type || e.subtype || e.variant || '');
  if (raw.includes('solar') || raw.includes('sun')) return 'solar';
  if (raw.includes('lunar') || raw.includes('moon')) return 'lunar';
  return null;
}

function describeEclipse(e, lang, minor) {
  const kind = eclipseKind(e);
  if (!kind) return null;
  const { start, exact } = eventDates(e);
  const when = formatDate(e.date || exact[0] || start, lang);
  const sp = signPhrase(e.sign, lang);
  const nk = planetKey(e.natal_point);
  const N = nk ? PLANETS[nk] : null;
  let s;
  if (lang === 'lt') {
    s = `${kind === 'solar' ? 'Saulės' : 'Mėnulio'} užtemimas${sp ? ` ${sp}` : ''}${when ? `, ${when}` : ''}`;
    s += kind === 'solar'
      ? ' — naujos pradžios ir staigaus posūkio taškas.'
      : ' — kulminacija: kažkas išaiškėja, užsibaigia ar pasiekia viršūnę.';
    if (N) s += ` Užtemimas paliečia tavo ${N.natal ? 'gimimo ' : ''}${N.lt.acc}: ${pick(N, 'theme', lang, minor)}.`;
  } else {
    s = `${kind === 'solar' ? 'Solar' : 'Lunar'} eclipse${sp ? ` ${sp}` : ''}${when ? `, ${when}` : ''}`;
    s += kind === 'solar'
      ? ' — a point of new beginnings and sudden turns.'
      : ' — a culmination: something comes to light, wraps up or peaks.';
    if (N) s += ` It touches your ${N.natal ? 'natal ' : ''}${N.en}: ${pick(N, 'theme', lang, minor)}.`;
  }
  return s + houseSentence(e.natal_house ?? e.house, lang, minor);
}

function describeIngress(e, lang, minor) {
  const P = PLANETS[planetKey(e.planet || e.transit_planet)];
  const sGen = sign(e.sign || e.to_sign, lang, 'gen');
  if (!P || !sGen) return null;
  const { start } = eventDates(e);
  const when = formatDate(start, lang);
  const s = lang === 'lt'
    ? dot(`${P.lt.nom} pereina į ${sGen} ženklą${when ? ` ${when}` : ''}`)
    : `${P.en} enters ${sGen}${when ? ` on ${when}` : ''}.`;
  return s + houseSentence(e.natal_house ?? e.house, lang, minor);
}

function describeStation(e, lang, minor) {
  const P = PLANETS[planetKey(e.planet || e.transit_planet)];
  if (!P) return null;
  const dir = keyOf(e.direction || e.station);
  const when = formatDate(eventDates(e).start, lang);
  let s;
  if (lang === 'lt') {
    s = dir.includes('direct')
      ? `${P.lt.nom} sustoja ir vėl pajuda pirmyn${when ? ` ${when}` : ''}: užstrigę reikalai atsileidžia.`
      : `${P.lt.nom} sustoja ir pasuka atgal${when ? ` ${when}` : ''}: metas sulėtinti tempą.`;
  } else {
    s = dir.includes('direct')
      ? `${P.en} stations direct${when ? ` on ${when}` : ''}: stuck matters start moving.`
      : `${P.en} stations retrograde${when ? ` on ${when}` : ''}: time to slow down.`;
  }
  return s + houseSentence(e.natal_house ?? e.house, lang, minor);
}

function describeLunation(e, lang, minor, full) {
  const when = formatDate(eventDates(e).start, lang);
  const sp = signPhrase(e.sign, lang);
  let s;
  if (lang === 'lt') {
    s = `${full ? 'Pilnatis' : 'Jaunatis'}${sp ? ` ${sp}` : ''}${when ? `, ${when}` : ''}`;
    s += full ? ' — viršūnė ir aiškumas.' : ' — gera diena naujiems sumanymams.';
  } else {
    s = `${full ? 'Full Moon' : 'New Moon'}${sp ? ` ${sp}` : ''}${when ? `, ${when}` : ''}`;
    s += full ? ' — a peak and a moment of clarity.' : ' — a good day for new intentions.';
  }
  return s + houseSentence(e.natal_house ?? e.house, lang, minor);
}

/**
 * One-line fact for a computed event. Returns null for unknown shapes (never English in LT).
 * @param {object} event  e.g. {type:'transit_aspect', transit_planet:'Jupiter', aspect:'trine', natal_point:'Sun', start, end, exact:[...], natal_house:10}
 * @param {'lt'|'en'} lang
 * @param {{minor?:boolean}} opts
 */
export function describeEvent(event, lang = 'lt', opts = {}) {
  if (!event || typeof event !== 'object') return null;
  const minor = !!opts.minor;
  const t = keyOf(event.type);
  switch (t) {
    case 'transitaspect': case 'transit': case 'aspect': return describeTransitAspect(event, lang, minor);
    case 'retrograde': case 'retrogradeperiod': return describeRetrograde(event, lang, minor);
    case 'eclipse': case 'solareclipse': case 'lunareclipse':
      return describeEclipse(t === 'eclipse' ? event : { ...event, kind: t.replace('eclipse', '') }, lang, minor);
    case 'ingress': case 'signchange': return describeIngress(event, lang, minor);
    case 'station': return describeStation(event, lang, minor);
    case 'newmoon': return describeLunation(event, lang, minor, false);
    case 'fullmoon': return describeLunation(event, lang, minor, true);
    default: return null;
  }
}

/**
 * @param {{month:number|string, lucky_days?:string[], difficult_days?:string[], verdict?:string, strongest_area?:string}} md
 */
export function describeMonth(md, lang = 'lt', opts = {}) {
  if (!md) return null;
  const minor = !!opts.minor;
  let m = typeof md.month === 'string' && md.month.includes('-') ? +md.month.split('-')[1] : +md.month;
  if (!(m >= 1 && m <= 12)) {
    const first = parseISODate([...(md.lucky_days || []), ...(md.difficult_days || [])][0]?.date
      ?? [...(md.lucky_days || []), ...(md.difficult_days || [])][0]);
    m = first?.m;
  }
  if (!(m >= 1 && m <= 12)) return null;
  const parts = [];
  const v = verdictLabel(md.verdict, lang, { forMonth: true });
  const lucky = formatDateList(md.lucky_days, lang);
  const hard = formatDateList(md.difficult_days, lang);
  const area = areaLabel(md.strongest_area, lang, { minor });
  if (lang === 'lt') {
    parts.push(`${cap(MONTHS_LT.nom[m - 1])}${v ? ` — ${v} mėnuo` : ''}.`);
    if (lucky) parts.push(`Laimingiausios dienos: ${lucky}`);
    if (hard) parts.push(`Sunkesnės dienos: ${hard}`);
    if (area) parts.push(`Stipriausia sritis — ${area}.`);
  } else {
    parts.push(`${MONTHS_EN[m - 1]}${v ? ` — a ${v} month` : ''}.`);
    if (lucky) parts.push(`Lucky days: ${lucky}.`);
    if (hard) parts.push(`Tricky days: ${hard}.`);
    if (area) parts.push(`Strongest area: ${area}.`);
  }
  // LT date strings already end with "d." — do not add a second period.
  return parts.map((x) => (/[.!?]$/.test(x) ? x : `${x}.`)).join(' ');
}

export const PAIR_TOPICS = {
  money:   { lt: 'bendri pinigai', en: 'shared money',
    hintLT: 'žaismingas patarimas apie skolinimą, pirkinius ar bendrą piniginę',
    hintEN: 'a playful tip about lending, purchases or a shared wallet' },
  work:    { lt: 'bendri darbai ir projektai', en: 'work and projects',
    hintLT: 'projektas, remontas ar darbas, kurį jiems verta daryti kartu',
    hintEN: 'a project, renovation or job worth doing together' },
  conflict:{ lt: 'trintis', en: 'friction',
    hintLT: 'kas kam turėtų nusileisti ir kada geriau patylėti — su humoru, be dramos',
    hintEN: 'who should give way and when to keep quiet — with humour, no drama' },
  harmony: { lt: 'sutarimas', en: 'harmony',
    hintLT: 'kada jiems lengviausia sutarti ir ką tada nuveikti kartu',
    hintEN: 'when they get along best and what to do together then' },
  travel:  { lt: 'nauji įspūdiai kartu', en: 'new experiences together',
    hintLT: 'nauja patirtis kartu: vieta, kurioje dar nebuvo, iškyla netoli namų, bendras pomėgis – ne kelionės pranašystė',
    hintEN: 'something new together: a place they have not been, an outing near home, a shared hobby – not a trip prediction' },
  support: { lt: 'parama', en: 'support',
    hintLT: 'kas kada kam bus atrama',
    hintEN: 'who will be whose rock, and when' },
};

/** Translate a pair "reason" (object or English string) to LT; null if not safely translatable. */
export function translateReason(reason, lang = 'lt') {
  if (!reason) return null;
  let pa, pb, ak, transit;
  if (typeof reason === 'object') {
    pa = planetKey(reason.planet_a || reason.planet1 || reason.transit_planet);
    pb = planetKey(reason.planet_b || reason.planet2 || reason.natal_point);
    ak = aspectKey(reason.aspect);
    transit = !!reason.transit_planet;
  } else {
    if (lang !== 'lt') return String(reason);
    const words = String(reason).split(/[^A-Za-z_]+/).filter(Boolean);
    const planets = words.map(planetKey).filter(Boolean);
    ak = words.map(aspectKey).find(Boolean) || null;
    [pa, pb] = planets;
    transit = /transit/i.test(reason);
  }
  if (!pa) return lang === 'lt' ? null : (typeof reason === 'string' ? reason : null);
  const A = ak ? ASPECTS[ak] : null;
  const P = PLANETS[pa], Q = pb ? PLANETS[pb] : null;
  if (lang === 'lt') {
    if (transit && !Q) return `${P.lt.nom} suaktyvina jų ryšį`;
    if (Q && A) return A.withSu
      ? `${P.lt.gen} ir ${Q.lt.gen} jungtis tarp jų horoskopų`
      : `${P.lt.gen} ir ${Q.lt.gen} ${A.lt} tarp jų horoskopų`;
    if (Q) return `${P.lt.gen} ir ${Q.lt.gen} ryšys jų horoskopuose`;
    return null;
  }
  if (transit && !Q) return `${P.en} activates their bond`;
  if (Q && A) return `${P.en}–${Q.en} ${ASPECTS[ak].en === 'conjunct' ? 'conjunction' : ASPECTS[ak].en} between their charts`;
  return Q ? `a ${P.en}–${Q.en} link between their charts` : null;
}

/**
 * @param {{topic:string,start?:string,end?:string,reason?:string|object}} conn
 * Names stay in the nominative on purpose: the model inflects them in its own sentences.
 */
export function describePair(conn, nameA, nameB, lang = 'lt') {
  const T = PAIR_TOPICS[keyOf(conn?.topic)];
  if (!T) return null;
  const range = formatRange(conn.start, conn.end, lang);
  const reason = translateReason(conn.reason, lang);
  if (lang === 'lt') {
    let s = dot(`${nameA} ir ${nameB} — ${T.lt}${range ? `, ${range}` : ''}`);
    if (reason) s += ` Astrologinis pagrindas: ${reason}.`;
    s += ` Kampas: ${T.hintLT}.`;
    return s;
  }
  let s = `${nameA} and ${nameB} — ${T.en}${range ? `, ${range}` : ''}.`;
  if (reason) s += ` Astrological basis: ${reason}.`;
  s += ` Angle: ${T.hintEN}.`;
  return s;
}

// ---------------------------------------------------------------------------
// Numerology
// ---------------------------------------------------------------------------
export const PERSONAL_YEAR = {
  1: { lt: 'naujų pradžių metai: ką pasėsi dabar, pjausi devynerius metus', en: 'a year of new beginnings: what you plant now you harvest for nine years' },
  2: { lt: 'kantrybės, partnerysčių ir diplomatijos metai', en: 'a year of patience, partnerships and diplomacy' },
  3: { lt: 'kūrybos, bendravimo ir džiaugsmo metai', en: 'a year of creativity, self-expression and joy' },
  4: { lt: 'darbo, tvirtų pamatų ir tvarkos metai', en: 'a year of work, solid foundations and order' },
  5: { lt: 'pokyčių, kelionių ir laisvės metai', en: 'a year of change, travel and freedom' },
  6: { lt: 'namų, šeimos ir rūpesčio kitais metai', en: 'a year of home, family and caring for others' },
  7: { lt: 'apmąstymų, mokslo ir vidinio augimo metai', en: 'a year of reflection, study and inner growth' },
  8: { lt: 'galios, pinigų ir pasiekimų metai', en: 'a year of power, money and achievement' },
  9: { lt: 'užbaigimo ir paleidimo metai: senos durys užsiveria, kad atsivertų naujos', en: 'a year of completion and letting go: old doors close so new ones can open' },
  11: { lt: 'intuicijos ir įkvėpimo metai', en: 'a year of intuition and inspiration' },
  22: { lt: 'didelių statybų metai: svajonės virsta tikrais darbais', en: 'a master-builder year: dreams turn into real work' },
  33: { lt: 'širdies ir mokymo metai: tavo pavyzdys įkvepia kitus', en: 'a year of heart and teaching: your example inspires others' },
};

export function describeNumbers(n, lang = 'lt') {
  if (!n) return null;
  const py = n.personal_year ?? n.personalYear;
  const lp = n.life_path ?? n.lifePath;
  const lucky = n.lucky_numbers ?? n.luckyNumbers;
  const parts = [];
  if (lang === 'lt') {
    if (py != null) parts.push(`Asmeninių metų skaičius ${py}${PERSONAL_YEAR[py] ? ` — ${PERSONAL_YEAR[py].lt}` : ''}.`);
    if (lp != null) parts.push(`Gyvenimo kelio skaičius ${lp}.`);
    if (lucky?.length) parts.push(`Laimingi skaičiai: ${joinList(lucky.map(String), 'lt')}.`);
  } else {
    if (py != null) parts.push(`Personal Year ${py}${PERSONAL_YEAR[py] ? ` — ${PERSONAL_YEAR[py].en}` : ''}.`);
    if (lp != null) parts.push(`Life Path ${lp}.`);
    if (lucky?.length) parts.push(`Lucky numbers: ${joinList(lucky.map(String), 'en')}.`);
  }
  return parts.join(' ') || null;
}

/** Collect every ISO date (YYYY-MM-DD) found anywhere in computed data → for checkContent allowedDates. */
export function collectDates(...sources) {
  const out = new Set();
  const walk = (x) => {
    if (x == null) return;
    if (typeof x === 'string') { const p = /^(\d{4}-\d{2}-\d{2})/.exec(x); if (p) out.add(p[1]); return; }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (typeof x === 'object') Object.values(x).forEach(walk);
  };
  sources.forEach(walk);
  return [...out].sort();
}

/*
 * Examples (LT / EN):
 *
 * describeEvent({type:'transit_aspect', transit_planet:'Jupiter', aspect:'trine', natal_point:'Sun',
 *                start:'2027-03-03', end:'2027-05-20', exact:['2027-03-28'], natal_house:10}, 'lt')
 *   → "Jupiterio trigonas tavo gimimo Saulei: kovo 3 d. – gegužės 20 d., kulminacija kovo 28 d.
 *      Pobūdis — harmoningas, lengvas srautas: viskas sekasi natūraliau. Jupiteris neša sėkmę, augimą
 *      ir naujas galimybes. Tema — tavo tapatybė ir gyvenimo kryptis. Gyvenimo sritis — dešimtieji
 *      namai: karjera, reputacija ir tikslai."
 *   (en) → "Jupiter trine your natal Sun: March 3 – May 20, peak on March 28. Tone: harmonious, ..."
 *
 * describeEvent({type:'transit_aspect', transit_planet:'Saturn', aspect:'conjunction', natal_point:'Venus', ...})
 *   → "Saturno jungtis su tavo gimimo Venera: ..."
 * describeEvent({type:'retrograde', planet:'Venus', start:'2027-10-03', end:'2027-11-14', sign:'Scorpio'})
 *   → "Retrogradinė Venera Skorpiono ženkle: spalio 3 d. – lapkričio 14 d. Laikas peržiūrėti, ..."
 * describeEvent({type:'eclipse', kind:'solar', date:'2027-08-02', sign:'Leo', natal_point:'Moon', natal_house:5}, 'lt', {minor:true})
 *   → "Saulės užtemimas Liūto ženkle, rugpjūčio 2 d. — naujos pradžios ir staigaus posūkio taškas.
 *      Užtemimas paliečia tavo gimimo Mėnulį: tavo jausmai, namai ir šeima. Gyvenimo sritis —
 *      penktieji namai: kūryba, pomėgiai, žaidimai ir linksmybės."
 * describeMonth({month:1, lucky_days:['2027-01-07','2027-01-15','2027-01-23'], difficult_days:['2027-01-11'],
 *                verdict:'fateful', strongest_area:'work'})
 *   → "Sausis — lemtingas mėnuo. Laimingiausios dienos: sausio 7, 15 ir 23 d. Sunkesnės dienos: sausio 11 d.
 *      Stipriausia sritis — darbas ir karjera."
 * describePair({topic:'money', start:'2027-01-05', end:'2027-01-20', reason:'Saturn square Venus'}, 'Tomas', 'Gintarė')
 *   → "Tomas ir Gintarė — bendri pinigai, sausio 5–20 d. Astrologinis pagrindas: Saturno ir Veneros
 *      kvadratūra tarp jų horoskopų. Kampas: žaismingas patarimas apie skolinimą, pirkinius ar bendrą piniginę."
 * formatDate('2027-01-12') → "sausio 12 d."; formatDate('2028-01-03') → "2028 m. sausio 3 d."
 * formatRange('2027-12-20','2028-01-10') → "2027 m. gruodžio 20 d. – 2028 m. sausio 10 d."
 */

// ---------------------------------------------------------------------------
// Self-test: node api/src/i18n/astro-lt.js
// ---------------------------------------------------------------------------
async function selfTest() {
  const assert = (await import('node:assert/strict')).default;
  const ev = { type: 'transit_aspect', transit_planet: 'Jupiter', aspect: 'trine', natal_point: 'Sun',
    start: '2027-03-03', end: '2027-05-20', exact: ['2027-03-28'], natal_house: 10 };
  const cases = [
    [formatDate('2027-01-12'), 'sausio 12 d.'],
    [formatDate('2027-01-12', 'en'), 'January 12'],
    [formatDate('2028-01-03'), '2028 m. sausio 3 d.'],
    [formatRange('2027-01-12', '2027-01-28'), 'sausio 12–28 d.'],
    [formatRange('2027-01-25', '2027-02-03'), 'sausio 25 d. – vasario 3 d.'],
    [formatRange('2027-01-25', '2027-02-03', 'en'), 'January 25 – February 3'],
    [formatRange('2027-12-20', '2028-01-10'), '2027 m. gruodžio 20 d. – 2028 m. sausio 10 d.'],
    [formatDateList(['2027-01-23', '2027-01-07', '2027-01-15']), 'sausio 7, 15 ir 23 d.'],
    [formatDateList(['2027-01-30', '2027-02-02']), 'sausio 30 d. ir vasario 2 d.'],
    [formatDateList(['2027-01-30', '2027-02-02', '2027-02-05']), 'sausio 30 d., vasario 2 ir 5 d.'],
    [house(10, 'lt', 'loc'), 'dešimtuosiuose namuose'],
    [house(3, 'lt', 'nom'), 'tretieji namai'],
    [house(3, 'lt', 'gen'), 'trečiųjų namų'],
    [planet('Mercury', 'lt', 'ins'), 'Merkurijumi'],
    [planet('Mean_Node', 'lt', 'nom'), 'Šiaurinis mazgas'],
    [sign('Aqu', 'lt', 'gen'), 'Vandenio'],
    [monthName(5, 'lt', 'acc'), 'gegužę'],
    [verdictLabel('fateful', 'lt', { forMonth: true }), 'lemtingas'],
    [describeEvent(ev).startsWith('Jupiterio trigonas tavo gimimo Saulei: kovo 3 d. – gegužės 20 d., kulminacija kovo 28 d.'), true],
    [describeEvent(ev).includes('Gyvenimo sritis — dešimtieji namai: karjera, reputacija ir tikslai.'), true],
    [describeEvent(ev, 'en').startsWith('Jupiter trine your natal Sun: March 3 – May 20, peak on March 28.'), true],
    [describeEvent({ ...ev, transit_planet: 'Saturn', aspect: 'conjunction', natal_point: 'Venus' }).startsWith('Saturno jungtis su tavo gimimo Venera'), true],
    [describeEvent({ ...ev, transit_planet: 'Saturn', aspect: 'conjunction', natal_point: 'Saturn' }).includes('(Saturno sugrįžimas)'), true],
    [describeEvent({ ...ev, aspect: 'square', natal_point: 'Ascendant' }).startsWith('Jupiterio kvadratūra tavo Ascendentui'), true],
    [describeEvent({ type: 'retrograde', planet: 'Venus', start: '2027-10-03', end: '2027-11-14', sign: 'Scorpio' })
      .startsWith('Retrogradinė Venera Skorpiono ženkle: spalio 3 d. – lapkričio 14 d.'), true],
    [describeEvent({ type: 'eclipse', kind: 'solar', date: '2027-08-02', sign: 'Leo', natal_point: 'Moon', natal_house: 5 }, 'lt', { minor: true })
      .includes('penktieji namai: kūryba, pomėgiai, žaidimai ir linksmybės'), true],
    [describeEvent({ type: 'something_new', foo: 'bar' }), null],
    [describeMonth({ month: 1, lucky_days: ['2027-01-07', '2027-01-15', '2027-01-23'], difficult_days: ['2027-01-11'], verdict: 'fateful', strongest_area: 'work' }),
      'Sausis — lemtingas mėnuo. Laimingiausios dienos: sausio 7, 15 ir 23 d. Sunkesnės dienos: sausio 11 d. Stipriausia sritis — darbas ir karjera.'],
    [describeMonth({ month: '2027-05', lucky_days: ['2027-05-02'], verdict: 'tense', strongest_area: 'love' }, 'lt', { minor: true }),
      'Gegužė — įtemptas mėnuo. Laimingiausios dienos: gegužės 2 d. Stipriausia sritis — draugystės.'],
    [describeMonth({ month: 1, lucky_days: ['2027-01-07'], verdict: 'favorable', strongest_area: 'money' }, 'en'),
      'January — a favorable month. Lucky days: January 7. Strongest area: money.'],
    [describePair({ topic: 'money', start: '2027-01-05', end: '2027-01-20', reason: 'Saturn square Venus' }, 'Tomas', 'Gintarė'),
      'Tomas ir Gintarė — bendri pinigai, sausio 5–20 d. Astrologinis pagrindas: Saturno ir Veneros kvadratūra tarp jų horoskopų. Kampas: žaismingas patarimas apie skolinimą, pirkinius ar bendrą piniginę.'],
    [describePair({ topic: 'support', start: '2027-06-01', end: '2027-06-01', reason: 'some untranslatable english note' }, 'Ona', 'Jonas'),
      'Ona ir Jonas — parama, birželio 1 d. Kampas: kas kada kam bus atrama.'],
    [describeNumbers({ personal_year: 5, life_path: 7, lucky_numbers: [5, 7, 12] }),
      'Asmeninių metų skaičius 5 — pokyčių, kelionių ir laisvės metai. Gyvenimo kelio skaičius 7. Laimingi skaičiai: 5, 7 ir 12.'],
    [collectDates({ a: '2027-01-02', b: [{ c: '2027-03-04T00:00:00Z' }] }).join(','), '2027-01-02,2027-03-04'],
  ];
  let fail = 0;
  cases.forEach(([got, want], i) => {
    try { assert.equal(got, want); } catch { fail++; console.error(`✗ #${i}\n  got:  ${got}\n  want: ${want}`); }
  });
  console.log('\nSample output:');
  console.log(' ', describeEvent(ev));
  console.log(' ', describeEvent(ev, 'en'));
  console.log(`\n${cases.length - fail}/${cases.length} passed`);
  if (fail) process.exit(1);
}

if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  await selfTest();
}
