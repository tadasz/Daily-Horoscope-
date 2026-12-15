import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fsSync from 'node:fs';
/**
 * Content rules (PLAN-2027 §7) — reusable prompt text + heuristic automated checks.
 *
 *   RULES_LT / RULES_EN                 static rule blocks for system prompts
 *   contentRulesPrompt(lang, opts)      rule block + per-request additions (minors, group mode)
 *   checkContent(text, opts)            → [{ rule, severity, match, detail, sentence }]
 *
 * Heuristics are deliberately conservative (some false positives are fine: a flagged
 * text is regenerated or sent to the editor pass, never silently published).
 * severity: 'error' = regenerate / block, 'warning' = review or editor pass.
 */

// ---------------------------------------------------------------------------
// Prompt text
// ---------------------------------------------------------------------------
export const RULES_LT = `TURINIO TAISYKLĖS (privalomos, jų laužyti negalima)
1. Meilė leidžiama tik paties žmogaus skaitinyje — kalbama apie jo paties meilės gyvenimą.
2. Jokios romantikos, flirto ar traukos tarp konkrečių grupės narių, net jei jie sutuoktiniai. Ryšiai tarp žmonių — tik pinigai, darbai ir projektai, trintis arba sutarimas, kelionės, parama. Rašykite žaismingai, pavyzdžiui: „Tomas sausį neturėtų skolintis iš Gintarės.“
3. Metų titulai ir palyginimai visada teigiami — prie stalo niekas nėra „nelaimingiausias“ ar „turės sunkiausius metus“.
4. Jei žmogui dar nėra 18 metų, jokių meilės, romantikos ar suaugusiųjų temų. Vietoje jų — draugai, mokykla, pomėgiai, kūryba, sportas.
5. Niekada nepranašaukite ligų ar diagnozių, traumų, mirties, nėštumo, neišvengiamų skyrybų ar išsiskyrimo, finansinio žlugimo ar bankroto, neištikimybės, išdavystės. Sveikata — tik kaip energija, poilsis ir savijauta.
6. Kiekviena data ir kiekvienas skaičius — tik iš pateiktų duomenų. Neišgalvokite datų, procentų, sumų ar kiekių. Jei tinkamos datos nėra, rašykite be jos.
7. Tik lietuvių kalba: jokių angliškų žodžių ir vertalų. Jokių astrologijos terminų (aspektų, namų, laipsnių, tranzitų) – tik žmonių kalba; planetų vardai – tik ten, kur tai leidžiama atskirai (lauke „why“).
8. Natūrali, gyva kalba: taisyklingi linksniai ir derinimas, jokių kanceliarizmų („yra atliekamas“, „vykdyti veiklą“, „įtakoja“) ir angliškų konstrukcijų („tai daro prasmę“, „būti ant to paties puslapio“).`;

export const RULES_EN = `CONTENT RULES (mandatory)
1. Love life is allowed only in a person's own reading — about their own love life.
2. No romance, attraction or flirting between specific group members, even if they are a couple. Connections between people cover only money, work and projects, friction or harmony, trips, support. Keep it playful, e.g. "Tom shouldn't borrow from Grace in January."
3. Titles and comparisons are always positive — nobody at the table is "the unluckiest" or "in for the worst year".
4. If a person is under 18: no love, romance or adult topics. Use friends, school, hobbies, creativity, sport instead.
5. Never predict illness or diagnoses, death, pregnancy, a certain breakup or divorce, financial ruin or bankruptcy, infidelity, betrayal. Health only as energy, rest and well-being.
6. Every date and number must come from the provided data. Never invent dates, percentages, amounts or counts. If no suitable date exists, write without one.
7. No astrology jargon (aspects, houses, degrees, transits); planet names only where explicitly allowed (the "why" field).
8. Natural, lively English — no stiff or bureaucratic phrasing.`;

/**
 * @param {'lt'|'en'} lang
 * @param {{minorNames?:string[], group?:boolean}} opts
 */
export function contentRulesPrompt(lang = 'lt', { minorNames = [], group = false } = {}) {
  const lt = lang === 'lt';
  let s = lt ? RULES_LT : RULES_EN;
  if (minorNames.length) {
    s += lt
      ? `\nNepilnamečiai šiame skaitinyje: ${minorNames.join(', ')}. Jų tekstuose meilės temos nėra visai.`
      : `\nUnder 18 in this reading: ${minorNames.join(', ')}. No love topics at all in their texts.`;
  }
  if (group) {
    s += lt
      ? '\nTai šeimos ar draugų grupė: nieko nežeminkite, nesišaipykite iš amžiaus, išvaizdos, svorio, pinigų ar šeiminės padėties. Juokas – kartu su žmogumi, ne iš jo. Su vaiku iki 12 metų – jokių konflikto žodžių.'
      : '\nThis is a family or friends group: never belittle anyone or joke about age, looks, weight, money or marital status. Laugh with people, not at them.';
  }
  return s;
}

// ---------------------------------------------------------------------------
// Keyword lists. Each entry: regex source (no flags). Matched with Unicode-aware
// word boundaries, case-insensitive. \p{L}* = any inflectional ending.
// ---------------------------------------------------------------------------
const L = '\\p{L}*';

export const BANNED_LT = {
  illness: [
    `lig(?:a|os|ai|ą|oje|ų|oms|omis|as|ose)`, `susirg${L}`, `apsirg${L}`, `sirg${L}`,
    `serg(?:a|i|ate|ame|ės|ėsi|ančia${L}|ančiam${L}|ančio${L})`, `diagnoz${L}`, `onkolog${L}`,
    `aug(?:lys|lio|lį|liu)`, `navik${L}`, `infarkt${L}`, `insult${L}`, `ligonin${L}`, `chirurg${L}`,
    `operacij${L}`, `gydym${L}`, `gydytoj${L}`, `negalavim${L}`, `traum${L}`, `sužeid${L}`, `sužalo${L}`,
    `demencij${L}`, `vėžiu susirg${L}`, `chemoterapij${L}`,
  ],
  death: [
    `mirt${L}`, `mir(?:ti|s|šta|ė|ę|usi${L}|ęs|usio${L})`, `numir${L}`, `žū(?:ti|s|tis|ties|tį|sta)`,
    `žuvo`, `žuvę`, `laidot${L}`, `velion${L}`, `netekt${L}`, `netek(?:si|site|s)`, `anapil${L}`,
    `kap(?:as|ą|o|ai|ų|uose|inės|inėse)`, `gedul${L}`, `našl${L}`, `amžin${L} poils${L}`,
  ],
  pregnancy: [
    `nėšt${L}`, `nėšči${L}`, `pastoj${L}`, `pastos(?:i|ite|ime)?`, `lauki(?:asi|esi)`, `laukimąsi`,
    `gimdy${L}`, `kūdik${L}`, `gandr${L}`, `šeimos pagausėjim${L}`,
  ],
  breakup: [
    `skyryb${L}`, `išsiskyrim${L}`, `išsiskir(?:si|site|s|sime|ti|sit)`, `nutrauk${L} santyk${L}`,
    `santyki${L} (?:baigsis|nutrūks|žlugs|subyrės)`, `palik(?:s|si) tave`, `sudužusi${L} šird${L}`,
  ],
  financial_ruin: [
    `bankrot${L}`, `nuskurs${L}`, `nuskurd${L}`, `skurd${L}`, `žlug${L}`,
    `prar(?:asi|asite|as|asime) (?:viską|visus pinigus|santaupas|namus|turtą)`, `liksi be pinigų`,
    `skolų (?:duob|kilp|liūn)${L}`, `antstol${L}`, `finansin${L} (?:krach|katastrof|griūt)${L}`,
  ],
  infidelity: [
    `neištikim${L}`, `meiluž${L}`, `svetimauj${L}`, `svetimavim${L}`, `apgaudinė${L}`,
    `roman${L} šone`, `šoninuk${L}`,
  ],
  betrayal: [
    `išdavyst${L}`, `išdavik${L}`, `išdav(?:ė|ęs|usi|o|ys)`, `išduo(?:s|si|site|ti|tų)`,
    `peil${L} į nugarą`, `apgaus`, `apgausi`, `apgaudin${L}`,
  ],
};

export const BANNED_EN = {
  illness: [
    'ill', 'illness\\w*', 'sick\\w*', 'disease\\w*', 'diagnos\\w*', 'tumou?r\\w*', 'hospital\\w*',
    'surger(?:y|ies)', 'heart attack', 'chemo\\w*', 'injur(?:y|ies|ed)', 'dementia', 'medical tests?',
  ],
  death: ['death\\w*', 'die', 'dies', 'dying', 'died', 'dead', 'funeral\\w*', 'pass(?:es|ed|ing)? away', 'grave',
    'mourn\\w*', 'widow\\w*', 'bereave\\w*', 'loss of a loved one'],
  pregnancy: ['pregnan\\w*', 'baby on the way', 'expecting a baby', 'conceiv\\w*', 'stork'],
  breakup: ['divorc\\w*', 'break ?up', 'breaking up', 'split(?:s|ting)? up', 'end of (?:your|the) relationship',
    'leave you', 'heartbreak\\w*'],
  financial_ruin: ['bankrupt\\w*', 'ruin(?:ed|ous)?', 'financial ruin', 'lose everything', 'lose all your money',
    'go broke', 'debt trap', 'poverty'],
  infidelity: ['unfaithful\\w*', 'infidelit\\w*', 'cheat(?:s|ed|ing|er)?', 'affair', 'adulter\\w*'],
  betrayal: ['betray\\w*', 'traitor\\w*', 'backstab\\w*', 'stab you in the back'],
};

export const LOVE_LT = [
  `meil(?:ė|ės|ei|ę|e|ėje|ių|ėms)`, `myl${L}`, `įsimyl${L}`, `romant${L}`, `flirt${L}`, `pasimatym${L}`,
  `bučin${L}`, `bučiuo${L}`, `bučk${L}`, `aistr${L}`, `simpatij${L}`, `trauk(?:a|os|ą|ai|oje)`,
  `širdies reikal${L}`, `antr(?:oji|osios|ąja|ajai|ąją) pus${L}`, `vaikin${L}`, `sužadėt${L}`,
  `vestuv${L}`, `santuok${L}`, `jaunik${L}`, `nuotak${L}`, `seks(?:as|o|ui|ą|u|e|ual${L})`, `erot${L}`, `intym${L}`,
  `gerbėj${L}`, `porel${L}`, `širdies draug${L}`,
];

export const LOVE_EN = [
  "(?<!would |'d |’d |will |'ll |’ll )love(?:s|d|ly|r|rs)?(?! to\\b)(?! ones\\b)(?! it\\b)(?! this\\b)(?! that\\b)(?! something\\b)", 'lover\\w*', 'romanc\\w*', 'romantic\\w*', 'flirt\\w*', 'dating', 'a date', 'kiss\\w*',
  'attract(?:ion|ed|ive)?', 'crush\\w*', 'passion\\w*', 'chemistry', 'sweetheart\\w*', 'soulmate\\w*',
  'wedding\\w*', 'marriage\\w*', 'sex\\w*', 'intima\\w*', 'boyfriend\\w*', 'girlfriend\\w*', 'admirer\\w*',
];

// English words that must not appear in LT text (none of these is also a Lithuanian word;
// LT words like "net", "per", "be", "to", "man", "ten", "bus", "tie", "tone" are deliberately excluded).
export const EN_LEAK_WORDS = new Set(`the and with your you are this that for from will have has not but what when where
which who why how all can just about into out over very more most some time year month day days week love money
work luck lucky happy good great best new old big life family friend friends home travel trip house sun moon
mercury venus mars jupiter saturn uranus neptune pluto chiron aries taurus gemini cancer leo virgo libra scorpio
sagittarius capricorn aquarius pisces trine square sextile conjunction opposition transit transits natal retrograde
eclipse ascendant rising midheaven node favorable favourable tense fateful verdict strongest area tricky peak theme
chart horoscope okay wow deal mood vibe vibes weekend sorry please yes cool nice deadline shopping team check
start end exact reason topic harmony conflict support career`.split(/\s+/));

const MONTHS_LT_GEN = ['sausio', 'vasario', 'kovo', 'balandžio', 'gegužės', 'birželio', 'liepos', 'rugpjūčio',
  'rugsėjo', 'spalio', 'lapkričio', 'gruodžio'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December'];
const MONTHS_EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// LT nominal endings for matching inflected first names (Tomas → Tomo, Tomui, Tomą...; Gintarė → Gintarės...)
const NAME_ENDINGS = '(?:as|o|ui|ą|u|e|ai|is|io|iui|į|iu|yje|ys|us|aus|ų|umi|uje|a|os|ą|oje|ė|ės|ei|ę|ėje|ius|iaus|ių|iumi|i|ytė|utė|iukas|ukas|\'s|’s)?';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function wordRe(sources, flags = 'giu') {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${sources.join('|')})(?![\\p{L}\\p{N}])`, flags);
}

function splitSentences(text) {
  // do not split after LT date/year abbreviations "d." / "m." or initials
  return String(text)
    .split(/(?<!(?:\s|^)(?:d|m|g|t|pvz|val|mln|tūkst)\.)(?<=[.!?…])\s+|\n+/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

function nameRe(name) {
  const n = String(name).trim();
  if (!n) return null;
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stem = n.length > 4 ? n.replace(/(ius|as|is|ys|us|ė|a)$/u, '') : n.replace(/(as|is|ys|us|ė|a)$/u, '');
  const base = stem.length >= 2 ? stem : n;
  return new RegExp(`(?<![\\p{L}])${esc(base)}${NAME_ENDINGS}(?![\\p{L}])`, 'iu');
}

function allMatches(re, text) {
  re.lastIndex = 0;
  return [...String(text).matchAll(re)].map((m) => m[0]);
}

function pad(n) { return String(n).padStart(2, '0'); }

const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function validMonthDay(md) {
  const [m, d] = md.split('-').map(Number);
  return m >= 1 && m <= 12 && d >= 1 && d <= MONTH_DAYS[m - 1];
}

/** Extract dates mentioned in text → [{ md:'MM-DD', year?:number, raw }] */
export function extractDates(text, lang = 'lt') {
  const out = [];
  const push = (m, d, year, raw) => {
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) out.push({ md: `${pad(m)}-${pad(d)}`, year: year || null, raw });
  };
  const s = String(text);
  // ISO dates anywhere
  for (const m of s.matchAll(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g)) push(+m[2], +m[3], +m[1], m[0]);
  if (lang === 'lt') {
    const re = new RegExp(
      `(?:(\\d{4})\\s*m\\.\\s*)?(?<![\\p{L}])(${MONTHS_LT_GEN.join('|')})(?![\\p{L}])\\s+` +
      `(\\d{1,2}(?:\\s*[–—-]\\s*\\d{1,2})?(?:\\s*(?:,|ir|bei|arba)\\s*\\d{1,2}(?:\\s*[–—-]\\s*\\d{1,2})?)*)`,
      'giu');
    for (const m of s.matchAll(re)) {
      const month = MONTHS_LT_GEN.indexOf(m[2].toLocaleLowerCase('lt')) + 1;
      for (const d of m[3].match(/\d{1,2}/g)) push(month, +d, m[1] ? +m[1] : null, m[0]);
    }
  } else {
    const names = [...MONTHS_EN, ...MONTHS_EN_SHORT.map((x) => `${x}\\.?`)].join('|');
    const day = '\\d{1,2}(?:st|nd|rd|th)?(?!\\d)';
    const re1 = new RegExp(`\\b(${names})\\s+(${day}(?:\\s*(?:[–—-]|to|through)\\s*${day})?(?:\\s*(?:,|and|&)\\s*${day}(?:\\s*(?:[–—-]|to)\\s*${day})?)*)(?:,\\s*(\\d{4}))?`, 'g');
    for (const m of s.matchAll(re1)) {
      const key = m[1].replace('.', '').slice(0, 3);
      const month = MONTHS_EN_SHORT.indexOf(key) + 1;
      for (const d of m[2].match(/\d{1,2}(?!\d)/g)) push(month, +d, m[3] ? +m[3] : null, m[0]);
    }
    const re2 = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${names})\\b`, 'g');
    for (const m of s.matchAll(re2)) {
      const month = MONTHS_EN_SHORT.indexOf(m[2].replace('.', '').slice(0, 3)) + 1;
      push(month, +m[1], null, m[0]);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// checkContent
// ---------------------------------------------------------------------------
/**
 * @param {string|object} text  plain text, or a model JSON object (all string values are checked)
 * @param {{lang?:'lt'|'en', ageUnder18?:boolean, memberNames?:string[], allowedDates?:string[], allowWords?:string[]}} opts
 * @returns {{rule:string, severity:'error'|'warning', match:string, detail:string, sentence?:string}[]}
 */
export function checkContent(text, { lang = 'lt', ageUnder18 = false, memberNames = [], allowedDates = null, allowWords = [] } = {}) {
  if (text && typeof text === 'object') text = collectStrings(text).join('\n');
  text = String(text ?? '');
  const v = [];
  const lt = lang === 'lt';
  const sentences = splitSentences(text);
  const findSentence = (m) => sentences.find((s) => s.toLocaleLowerCase(lang).includes(m.toLocaleLowerCase(lang)));

  // 1. Banned topics
  const banned = lt ? BANNED_LT : BANNED_EN;
  const soft = new Set(['žlug', 'operacij', 'kūdik', 'gandr', 'netek', 'išsiskir', 'kap', 'broke', 'ill', 'grave', 'ruin']);
  for (const [category, list] of Object.entries(banned)) {
    for (const m of new Set(allMatches(wordRe(list), text))) {
      const low = m.toLocaleLowerCase(lang);
      // "nuomonės išsiskirs" = opinions will differ, not a breakup
      if (low.startsWith('išsiskir') && sentences.filter((x) => x.toLocaleLowerCase(lang).includes(low)).every((x) => /nuomon|požiūri|keli/iu.test(x))) continue;
      const isSoft = [...soft].some((x) => low.startsWith(x));
      v.push({ rule: 'banned_topic', severity: isSoft ? 'warning' : 'error', match: m,
        detail: `${category}${isSoft ? ' (ambiguous word — review context)' : ''}`, sentence: findSentence(m) });
    }
  }

  // 2. Romance between two named members (same sentence)
  const loveRe = wordRe(lt ? LOVE_LT : LOVE_EN);
  const names = [...new Set(memberNames.filter(Boolean))];
  if (names.length >= 2) {
    const res = names.map((n) => [n, nameRe(n)]).filter(([, r]) => r);
    for (const s of sentences) {
      const present = res.filter(([, r]) => r.test(s)).map(([n]) => n);
      if (present.length < 2) continue;
      const love = allMatches(loveRe, s);
      if (love.length) {
        v.push({ rule: 'romance_between_members', severity: 'error', match: love.join(', '),
          detail: `names: ${present.join(', ')}`, sentence: s });
      }
    }
  }

  // 3. Under-18: no love topics anywhere
  if (ageUnder18) {
    for (const m of new Set(allMatches(loveRe, text))) {
      // "aistra muzikai / passion for music" is a hobby, fine for a teen (still checked between members)
      if (/^(?:aistr|passion)/iu.test(m)) continue;
      v.push({ rule: 'minor_love_topic', severity: 'error', match: m, detail: 'love/adult topic in an under-18 reading',
        sentence: findSentence(m) });
    }
  }

  // 4. Dates must exist in computed data
  if (Array.isArray(allowedDates)) {
    const full = new Set(allowedDates.map((d) => String(d).slice(0, 10)));
    const md = new Set([...full].map((d) => d.slice(5)));
    const seen = new Set();
    for (const d of extractDates(text, lang)) {
      if (!validMonthDay(d.md)) {
        v.push({ rule: 'invalid_date', severity: 'error', match: d.raw, detail: `${d.md} does not exist`, sentence: findSentence(d.raw) });
        continue;
      }
      const ok = d.year ? full.has(`${d.year}-${d.md}`) : md.has(d.md);
      const key = `${d.year || ''}-${d.md}`;
      if (!ok && !seen.has(key)) {
        seen.add(key);
        v.push({ rule: 'date_not_in_data', severity: 'error', match: d.raw,
          detail: `${d.year ? `${d.year}-` : ''}${d.md} is not in computed data`, sentence: findSentence(d.raw) });
      }
    }
  }

  // 5. English leaking into LT text
  if (lt) {
    const allow = new Set(allowWords.map((w) => w.toLowerCase()));
    const nameRes = names.map(nameRe).filter(Boolean);
    const seen = new Set();
    for (const tok of text.match(/[\p{L}’']+/gu) || []) {
      const w = tok.replace(/[’']s$/, '');
      if (!/^[A-Za-z]+$/.test(w)) continue;
      const low = w.toLowerCase();
      if (seen.has(low) || allow.has(low) || nameRes.some((r) => r.test(w))) continue;
      if (EN_LEAK_WORDS.has(low)) {
        seen.add(low);
        v.push({ rule: 'english_in_lt', severity: 'error', match: w, detail: 'English word in Lithuanian text', sentence: findSentence(w) });
      } else if (w.length >= 3 && !(w === w.toUpperCase() && w.length <= 5) &&
        (/[wqx]|th|sh|ck|ee|oo|ph|ou/i.test(w) || /(ing|tion|ness|ly)$/i.test(w))) {
        seen.add(low);
        v.push({ rule: 'english_in_lt', severity: 'warning', match: w, detail: 'looks English (non-Lithuanian spelling)', sentence: findSentence(w) });
      }
    }
  }

  return v;
}

function collectStrings(x, out = []) {
  if (typeof x === 'string') out.push(x);
  else if (Array.isArray(x)) x.forEach((y) => collectStrings(y, out));
  else if (x && typeof x === 'object') {
    for (const [k, val] of Object.entries(x)) {
      // structured enum/ISO fields are not prose
      if (['verdict', 'topic', 'date', 'name', 'a', 'b', 'key', 'group', 'month'].includes(k)) continue;
      collectStrings(val, out);
    }
  }
  return out;
}

export const hasErrors = (violations) => violations.some((x) => x.severity === 'error');

// ---------------------------------------------------------------------------
// Style checks (rulebook eval/gold/lt-style-notes.md §4–5)
// ---------------------------------------------------------------------------
export const JARGON_LT = [
  `jungt(?:is|ies|imi|yje)`, `opozicij${L}`, `kvadratūr${L}`, `kvadrat(?:u|as|o)`, `trigon${L}`, `trigonuo${L}`, `sekstil${L}`,
  `aspekt${L}`, `kulminacij${L}`, `tranzit${L}`, `retrograd${L}`, `atgalin${L} judėjim${L}`, `ascendent${L}`, `kylant${L} ženkl${L}`,
  `dangaus vidur${L}`, `(?:pirm|antr|treči|ketvirt|penkt|šešt|septint|aštunt|devint|dešimt|vienuolikt|dvylikt)${L} nam${L}`,
  `gimimo (?:saul|mėnul|merkur|vener|mars|jupiter|saturn)${L}`, `laipsn${L}`, `natal${L}`,
];
export const PLANETS_LT = [`saturn${L}`, `jupiter${L}`, `neptūn${L}`, `uran${L}`, `pluton${L}`, `merkurij${L}`, `vener${L}`, `mars(?:as|o|ui|ą|u|e)`];
export const JARGON_EN = [
  'trines?', 'squares? (?:your|to|natal)', 'sextiles?', 'oppositions?', 'conjunct(?:ion|s)?', 'aspects?', 'transits?', 'retrograde',
  'natal', 'houses?(?= of)', '(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth) house', 'ascendant',
  'rising sign', 'midheaven', 'degrees?',
];
export const PLANETS_EN = ['saturn', 'jupiter', 'neptune', 'uranus', 'pluto', 'mercury', 'venus', 'mars'];

/** [regex source, suggestion] — LT calques and bureaucratese (rulebook §4). */
export const CALQUES_LT = [
  [`tam tikr${L} rūk${L}`, 'lyg rūkas'], [`atsaking${L} už`, 'susijęs su'], [`kris(?:ti)? ant`, 'palies'],
  [`po du kartus`, 'dukart'], [`iš emocijų`, 'pasidavę akimirkos nuotaikai'], [`duo(?:s|ti|tų) (?:aišk${L} )?rezultat${L}`, 'duos vaisių'],
  [`nebus abstrak${L}`, 'taps labai konkretus'], [`moment(?:as|o|ą|ų|ai|e)`, 'akimirka'], [`nauj${L} skon${L}`, 'nauji potyriai'],
  [`skaičiuojasi`, 'ypač svarbus'], [`visomis prasmėmis`, 'visais atžvilgiais'], [`priim${L} asmeniškai`, 'imti į širdį'],
  [`be kaltės jausmo`, 'ramia sąžine'], [`paim${L} vair${L}`, 'paimti reikalus į savo rankas'], [`skaičiai sako`, 'pagal numerologiją'],
  [`visata (?:kviečia|siunčia|turi planą)`, '—'], [`grįš (?:pa)?taisyti`, 'teks taisyti iš naujo'], [`grįžta (?:pa)?taisyti`, 'teks taisyti iš naujo'], [`stabdę darbai`, 'užstrigę darbai'],
  [`bus klausiamasi`, 'įsiklausys'], [`derinamasi`, '—'], [`pinigai seksis`, 'su pinigais seksis'], [`burbė${L}`, 'vapės, čiauškės'],
  [`sukak(?:si|site|s|sime|ti)`, 'sulauksite + kilm.'],
  [`rutin${L}`, 'režimas'], [`būsite matom${L}`, 'jus pastebės'], [`progos su pinigais`, 'progų užsidirbti'], [`laikotarpis nutinka`, 'pasitaiko'],
  [`tokių metų būna`, 'toks laikotarpis pasikartoja'], [`kurių pasigesite`, 'dėl kurių gailėsitės'], [`(?:atidėti|atsidėti) santaup${L}`, 'atidėti pinigų'],
  [`pasėti daigai`, 'pasėtos sėklos'], [`nebeįsivaizduojam${L}`, 'be jos nebeįsivaizduosite'], [`metų bandym${L}`, 'išbandymas'],
  [`sporto pradži${L}`, 'pradėti sportuoti'], [`(?:su)?tarkite tai`, 'susitarkite dėl to'], [`pro kiekvienas`, 'pro visas'], [`įtakoj${L}`, 'paveiks'], [`daro prasmę`, 'turi prasmę'],
];

const TU_LT = ['tu', 'tavo', 'tau', 'tave', 'tavimi', 'tavęs', 'tavyje'];

/** Lines from the prompt examples / rulebook that must not be reused verbatim. */
export const COPIED_EXAMPLES_LT = [
  'rūkas praeina', 'kelias lieka', 'pyktis būtų prastas patarėjas', 'lyg kambaryje būtų atvertas langas',
  'nesėskite pavargęs prie vairo', 'geriausias vaistas – valanda tik dviese',
];
/** Idioms allowed at most once per text. */
export const ONCE_LT = [
  [`(?:prie )?vair(?:o|uo${L}|uod${L})`, 'vairavimas'], [`ramus ir lygus|rami ir lygi`, 'ramus ir lygus'], [`pareikalaus ištvermės`, 'pareikalaus ištvermės'],
  [`vienas (?:geriausių|šviesiausių|palankiausių) (?:jūsų )?metų mėnesių`, 'vienas geriausių metų mėnesių'], [`seniai atidėliojote`, 'seniai atidėliojote'],
  [`sąsiuvin${L}`, 'sąsiuvinio vaizdas'], [`egzamin${L}`, 'egzamino vaizdas'], [`ankšt${L} bat${L}`, 'ankštų batų vaizdas']];
/** [regex, label, max] phrase budgets per reading (native review 2). */
export const BUDGET_LT = [[`leiskite sau`, 'leiskite sau', 2], [`tvirt${L}`, 'tvirt-', 4], [`(?:pa)?sė(?:ti|site|kite|jote|tos|ta|tas|ja|jos|ją)`, 'sėjos vaizdas', 1]];
const PRESENT_WHY_LT = [`stabdo`, `tikrina`, `kelia`, `sušildo`, `atneša`, `neša`, `keičia`, `spaudžia`, `ragina`, `kviečia`, `stiprina`, `primena`, `skatina`, `žadina`, `palaiko`];

/** Word n-grams repeated within the text (length n). */
function repeatedNgrams(text, n = 6) {
  const words = String(text).toLocaleLowerCase('lt').match(/[\p{L}\d]+/gu) || [];
  const seen = new Map();
  const out = [];
  let lastEnd = -1;
  for (let i = 0; i + n <= words.length; i++) {
    const g = words.slice(i, i + n).join(' ');
    if (seen.has(g) && i - seen.get(g) >= n) {
      if (i > lastEnd) out.push(g); // report each repeated run once
      lastEnd = i + n - 1;
    } else if (!seen.has(g)) seen.set(g, i);
  }
  return out;
}

/**
 * Style checks on prose.
 * @param {string|object} text
 * @param {{lang?:'lt'|'en', allowPlanets?:boolean, jus?:boolean}} opts  jus: LT text must use "jūs" (default true)
 */
export function checkStyle(text, { lang = 'lt', allowPlanets = false, jus = true } = {}) {
  if (text && typeof text === 'object') text = collectStrings(text).join('\n');
  text = String(text ?? '');
  const lt = lang === 'lt';
  const v = [];
  const sentences = splitSentences(text);
  const findSentence = (m) => sentences.find((s) => s.toLocaleLowerCase(lang).includes(m.toLocaleLowerCase(lang)));

  for (const m of new Set(allMatches(wordRe(lt ? JARGON_LT : JARGON_EN), text))) {
    v.push({ rule: 'jargon', severity: 'error', match: m, detail: 'astrology jargon outside the "why" line', sentence: findSentence(m) });
  }
  if (!allowPlanets) {
    for (const m of new Set(allMatches(wordRe(lt ? PLANETS_LT : PLANETS_EN), text))) {
      v.push({ rule: 'planet_outside_why', severity: 'warning', match: m, detail: 'planet name outside the "why" line', sentence: findSentence(m) });
    }
  }
  if (lt) {
    for (const [src, fix] of CALQUES_LT) {
      for (const m of new Set(allMatches(wordRe([src]), text))) {
        v.push({ rule: 'calque', severity: 'warning', match: m, detail: `→ ${fix}`, sentence: findSentence(m) });
      }
    }
    if (jus) {
      for (const m of new Set(allMatches(wordRe(TU_LT), text))) {
        v.push({ rule: 'tu_form', severity: 'error', match: m, detail: 'use "jūs", never "tu"', sentence: findSentence(m) });
      }
    }
    const neO = allMatches(/(?<![\p{L}])ne [\p{L}]+(?: [\p{L}]+)?, o (?=[\p{L}])/giu, text);
    if (neO.length > 1) v.push({ rule: 'tic_ne_o', severity: 'warning', match: neO.join(' | '), detail: `"ne X, o Y" used ${neO.length}× (max 1)` });
  }
  for (const g of repeatedNgrams(text, 6)) {
    v.push({ rule: 'repetition', severity: 'warning', match: g, detail: 'phrase repeated within the text' });
  }
  // internal labels / data talk leaking into reader text
  for (const m of new Set(allMatches(/(?<![\p{L}\d])T\d{1,2}(?![\p{L}\d])/gu, text))) {
    v.push({ rule: 'id_leak', severity: 'error', match: m, detail: 'internal theme label in reader text', sentence: findSentence(m) });
  }
  if (lt) {
    for (const m of new Set(allMatches(wordRe([`vidurk${L}`, `bal(?:ų|ai|as)`]), text))) {
      v.push({ rule: 'data_talk', severity: 'warning', match: m, detail: 'numbers/data talk in reader text', sentence: findSentence(m) });
    }
    const low = text.toLocaleLowerCase('lt');
    for (const ex of COPIED_EXAMPLES_LT) {
      if (low.includes(ex)) v.push({ rule: 'copied_example', severity: 'warning', match: ex, detail: 'line copied from the prompt examples' });
    }
    for (const [src, label, max] of BUDGET_LT) {
      const n = allMatches(wordRe([src]), text).length;
      if (n > max) v.push({ rule: 'overused', severity: 'warning', match: label, detail: `used ${n}× (max ${max})` });
    }
    for (const m of new Set(allMatches(/(?<![\d-])20\d\d-\d\d-\d\d(?![\d])/g, text))) v.push({ rule: 'iso_date', severity: 'error', match: m, detail: 'ISO date in reader text – write „rugpjūčio 30 d.“' });
    for (const s of sentences) {
      if (/(?<![\p{L}])šiuo metu(?![\p{L}])/iu.test(s) && /\p{L}+(?:s|site|sime)(?![\p{L}])/u.test(s) && /(?<![\p{L}])(?:bus|turėsite|reikės|\p{L}+site)(?![\p{L}])/u.test(s)) {
        v.push({ rule: 'calque', severity: 'warning', match: 'šiuo metu', detail: 'with future tense → „tuo metu“', sentence: s });
      }
    }
    for (const [src, label] of ONCE_LT) {
      const n = allMatches(wordRe([src]), text).length;
      if (n > 1) v.push({ rule: 'overused', severity: 'warning', match: label, detail: `used ${n}× (max 1)` });
    }
  }
  return v;
}

/** Checks for one "why" line: one planet, future tense. */
export function checkWhy(text, { lang = 'lt' } = {}) {
  const v = [];
  const planets = new Set(allMatches(wordRe(lang === 'lt' ? PLANETS_LT : PLANETS_EN), text).map((m) => m.toLocaleLowerCase(lang).slice(0, 4)));
  if (planets.size > 1) v.push({ rule: 'why_rules', severity: 'error', match: [...planets].join(', '), detail: 'more than one planet in a "why" line', sentence: text });
  if (lang === 'lt') {
    for (const m of new Set(allMatches(wordRe(PRESENT_WHY_LT), text))) {
      v.push({ rule: 'why_rules', severity: 'warning', match: m, detail: 'present tense in "why" (use future)', sentence: text });
    }
  }
  return v;
}

/** Possible misspelled member names: a capitalised word whose stem is one edit away from a member's stem. */
export function nameTypos(text, memberNames = []) {
  const stem = (w) => w.replace(/(?:iaus|iau|iui|ius|ių|ai|au|as|ą|ui|o|u|e|ė|ės|ei|ę|is|io|į|ys|us|a|os|oje|ėje|i)$/u, '');
  const lev = (a, b) => {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  };
  const stems = memberNames.map((n) => stem(n)).filter((x) => x.length >= 3);
  const out = new Set();
  for (const tok of String(text).match(/(?<![\p{L}])\p{Lu}\p{Ll}{2,}/gu) || []) {
    const ts = stem(tok);
    if (ts.length < 3 || stems.includes(ts)) continue;
    if (stems.some((s) => s.slice(0, 2) === ts.slice(0, 2) && Math.abs(s.length - ts.length) === 1 && lev(s, ts) === 1)) out.add(tok);
  }
  return [...out];
}

/** Sentences shared word for word between two texts (bundle de-duplication). */
export function sharedSentences(a, b) {
  const norm = (s) => s.toLocaleLowerCase('lt').replace(/[^\p{L}\d ]/gu, '').trim();
  const sa = new Set(splitSentences(a).map(norm).filter((s) => s.split(' ').length >= 5));
  return splitSentences(b).filter((s) => sa.has(norm(s)));
}

/*
 * Examples:
 *   checkContent('Gegužę Tomas ir Gintarė pajus stiprią trauką.', { memberNames:['Tomas','Gintarė'] })
 *     → [{ rule:'romance_between_members', match:'trauką', ... }]
 *   checkContent('Tomas sausį neturėtų skolintis iš Gintarės.', { memberNames:['Tomas','Gintarė'] }) → []
 *   checkContent('Rugsėjį galima liga.', {})                      → [{ rule:'banned_topic', detail:'illness' }]
 *   checkContent('Kovo 3 d. tavo lucky day.', { allowedDates:['2027-03-04'] })
 *     → date_not_in_data (03-03) + english_in_lt ('lucky', 'day')
 *   checkContent('Šiais metais daug meilės!', { ageUnder18:true }) → [{ rule:'minor_love_topic' }]
 */

// ---------------------------------------------------------------------------
// LT grammar checks (advisor review 4 §5.2): spelling, tu-forms, conditional, motto person
// ---------------------------------------------------------------------------

const LT_DICT = fileURLToPath(new URL('../../node_modules/dictionary-lt/index', import.meta.url));
/** Words Hunspell-lt does not know but that are correct in our texts. Stems; matched by prefix. */
export const SPELL_ALLOW_LT = ['numerolog', 'užgavėn', 'velyk', 'kūčiuk', 'plotkel', 'jonin', 'vėlin', 'bepasisuk', 'mažyl', 'savijaut',
  'kalėd', 'advent', 'atlaidž', 'išsikvėp', 'perdeg', 'pasitikrin', 'sportuo', 'hobi', 'kūrybišk', 'įsivažiu', 'vapė', 'čiauškė',
  'savivert', 'rengk', 'kišenpinig', 'aštuntuk', 'devintuk', 'septintuk', 'šešetuk', 'penketuk', 'ketvertuk', 'trejetuk', 'dvejetuk', 'vienetuk',
  'žvares', 'dienel', 'savanoryst', 'užsisklend', 'įsižieb', 'palūkuriuo', 'rugsėjum', 'kitkuo', 'špargalk', 'rėdyk', 'nesijaudin', 'nebeatidėl', 'neatidėl', 'nesiginč', 'nesitemp', 'nesigraužk'];
let hunspellOk = null;
export function spellAvailable() {
  if (hunspellOk === null) {
    hunspellOk = fsSync.existsSync(`${LT_DICT}.dic`) && spawnSync('hunspell', ['-v'], { encoding: 'utf8' }).status === 0;
  }
  return hunspellOk;
}

/** Misspelled LT words (Hunspell-lt). Capitalised words (names, holidays) are skipped. [] when Hunspell is missing. */
export function spellLT(text, { allow = [] } = {}) {
  if (!spellAvailable()) return [];
  const clean = String(text ?? '').replace(/\d+[-–]?\p{L}*/gu, ' ');
  const r = spawnSync('hunspell', ['-i', 'utf-8', '-d', LT_DICT, '-l'], { input: clean, encoding: 'utf8' });
  if (r.status !== 0) return [];
  const stems = [...SPELL_ALLOW_LT, ...allow.map((x) => x.toLocaleLowerCase('lt'))];
  let bad = [...new Set(r.stdout.split('\n').map((w) => w.trim()).filter(Boolean))]
    .filter((w) => !/^\p{Lu}/u.test(w) && w.length > 2 && !stems.some((st) => w.toLocaleLowerCase('lt').startsWith(st)));
  const neg = bad.filter((w) => /^ne(?:be)?\p{L}{4,}/u.test(w)).map((w) => [w, w.replace(/^ne(?:be)?/u, '')]);
  if (neg.length) {
    const r2 = spawnSync('hunspell', ['-i', 'utf-8', '-d', LT_DICT, '-l'], { input: neg.map(([, x]) => x).join('\n'), encoding: 'utf8' });
    const still = new Set(r2.stdout.split('\n').map((x) => x.trim()));
    const okNeg = new Set(neg.filter(([, x]) => !still.has(x)).map(([w]) => w));
    bad = bad.filter((w) => !okNeg.has(w));
  }
  return bad;
}

// 2nd person singular: future -si ("perprasi", "būsi"), imperative -k / -kis ("Neskubėk", "rinkis").
// Candidates are confirmed with Hunspell: the matching "jūs" form (-site / -kite / -kitės) must be a real word.
const TU_VERB_EXCEPT = new Set(['visi', 'tik', 'kiek', 'tiek', 'šitiek', 'beveik', 'link', 'aplink', 'tarsi', 'šviesi', 'drąsi', 'gražsi', 'kasi']);
const TU_VERB_RE = /(?<![\p{L}])(\p{L}{2,}(?:si|k|kis))(?![\p{L}])/giu;
function jusForm(w) {
  if (/kis$/u.test(w)) return w.replace(/kis$/u, 'kitės');
  if (/k$/u.test(w)) return `${w}ite`;
  return `${w}te`;
}
/** Words that look like tu-form verbs: their jūs form is a known word. Without Hunspell: only -k imperatives. */
export function tuVerbs(text) {
  const cands = [...new Set(allMatches(TU_VERB_RE, String(text ?? '')))].filter((w) => !TU_VERB_EXCEPT.has(w.toLocaleLowerCase('lt')));
  if (!cands.length) return [];
  if (!spellAvailable()) return cands.filter((w) => /[aeiyouėū]k$/u.test(w));
  const forms = cands.map((w) => jusForm(w.toLocaleLowerCase('lt')));
  const r = spawnSync('hunspell', ['-i', 'utf-8', '-d', LT_DICT, '-l'], { input: forms.join('\n'), encoding: 'utf8' });
  const unknown = new Set(r.stdout.split('\n').map((x) => x.trim()));
  return cands.filter((w, i) => !unknown.has(forms[i]));
}
// reflexive conditional ("sektųsi") in future-tense text
const COND_RE = /(?<![\p{L}])(\p{L}+tųsi)(?![\p{L}])/giu;
const FIRST_PERSON_LT = ['aš', 'mano', 'man', 'mane', 'manimi', 'manyje', 'mes', 'mūsų', 'mums', 'mus'];

/**
 * LT grammar heuristics on reader prose.
 * @returns violations (spelling, tu_form verbs, conditional) – warnings; the editor pass fixes them
 */
export function checkGrammarLT(text, { names = [] } = {}) {
  if (text && typeof text === 'object') text = collectStrings(text).join('\n');
  text = String(text ?? '');
  const v = [];
  const sentences = splitSentences(text);
  const findSentence = (m) => sentences.find((s) => s.includes(m));
  for (const w of spellLT(text, { allow: names })) v.push({ rule: 'spelling', severity: 'warning', match: w, detail: 'unknown word (Hunspell-lt)', sentence: findSentence(w) });
  for (const m of tuVerbs(text)) {
    v.push({ rule: 'tu_form', severity: 'warning', match: m, detail: '2nd person singular verb? use "jūs" forms (-site, -kite)', sentence: findSentence(m) });
  }
  for (const m of new Set(allMatches(COND_RE, text))) {
    const s = findSentence(m) || '';
    if (/^norėtųsi$/iu.test(m) || /(?<![\p{L}])(?:jei|jeigu|lyg|tarsi|kad|kaip|nors)(?![\p{L}])/iu.test(s)) continue;
    v.push({ rule: 'conditional', severity: 'warning', match: m, detail: 'conditional in a forecast – use future ("seksis")', sentence: s });
  }
  return v;
}

/** The motto speaks to the reader: no first person, no tu-forms. */
export function checkMottoLT(motto) {
  const v = [];
  const t = String(motto ?? '');
  for (const m of new Set(allMatches(wordRe(FIRST_PERSON_LT), t))) v.push({ rule: 'motto_person', severity: 'error', match: m, detail: 'first person in the motto', sentence: t });
  for (const m of new Set(allMatches(wordRe(TU_LT), t))) v.push({ rule: 'motto_person', severity: 'error', match: m, detail: '"tu" in the motto', sentence: t });
  for (const m of tuVerbs(t)) v.push({ rule: 'motto_person', severity: 'error', match: m, detail: 'tu-form verb in the motto (use -kite)', sentence: t });
  return v;
}

/** Mottos in one group that are near-identical (share ≥2 content-word stems). */
export function similarMottos(items) {
  const stems = (t) => new Set((String(t).toLocaleLowerCase('lt').match(/\p{L}{4,}/gu) || []).map((w) => w.slice(0, 5)));
  const out = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = stems(items[i].motto); const b = stems(items[j].motto);
      const shared = [...a].filter((x) => b.has(x));
      if (shared.length >= 2 || (shared.length >= 1 && Math.min(a.size, b.size) <= 2)) out.push([items[i].key, items[j].key, items[i].motto, items[j].motto]);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Gender agreement with the reader ("jūs" + participle / half-participle / adjective)
// ---------------------------------------------------------------------------
// After polite "jūs" Lithuanian agrees in gender: "žinodamas / žinodama", "pavargęs / pavargusi", "atsargus / atsargi".
// Known slip: a male reader got „2028-uosius pasitiksite aiškiau žinodama…“.
// Only forms that refer to the reader are checked; "ilgai lydėjęs spaudimas" agrees with its noun and is fine.
const V2PL = String.raw`\p{L}{2,}(?:site|sitės|kite|kitės|ate|ote|ėte|ite|atės|otės|itės|ėtės)`;
const HALF = { f: String.raw`\p{L}{3,}dama`, m: String.raw`\p{L}{3,}damas` };
// past active participles; "-iausi" is a superlative (palankiausi), not a participle
const PAST = { f: String.raw`\p{L}{2,}(?<!ia)usi|\p{L}{2,}ėjusi`, m: String.raw`\p{L}{3,}ęs` };
const COPULA = String.raw`(?:būkite|būsite|būtumėte|esate|jausitės|jauskitės|pasijusite|liksite|likite|tapsite|atrodysite|išliksite|išlikite)`;
const ADJ = { f: String.raw`\p{L}{3,}(?:i|ė|esnė|iausia)`, m: String.raw`\p{L}{3,}(?:us|esnis|iausias|ingas|tas)` };
const JUS_SENT = new RegExp(String.raw`(?<![\p{L}])(?:jūs|jus|jums|jūsų|jumis)(?![\p{L}])|(?<![\p{L}])${V2PL}(?![\p{L}])`, 'iu');
const GENDER_EXCEPT = new Set(['savęs', 'kęs', 'iškęs', 'pakęs', 'reklama', 'drama', 'programa', 'galbūt', 'labai', 'visi', 'tai', 'kai', 'tiksliai', 'ramiai']);

/**
 * Words that do not agree with the reader's gender.
 * @param {string|object} text  reader prose ("jūs")
 * @param {{gender?:'m'|'f'|null}} opts  unknown gender → gendered forms about the reader are warnings (rephrase neutrally)
 * @returns violations, rule "gender_agreement":
 *   error   – a half-participle in a sentence addressed to the reader, or a participle right after a "jūs" verb;
 *          or a predicative adjective right after "būkite/būsite/jausitės…" ("būkite atsargi" to a man);
 *   warning – any of these when the reader's gender is unknown.
 */
export function checkGenderLT(text, { gender = null } = {}) {
  if (text && typeof text === 'object') text = collectStrings(text).join('\n');
  const v = [];
  const wrongs = gender === 'm' ? ['f'] : gender === 'f' ? ['m'] : ['f', 'm'];
  const W = (src) => `(?<![\\p{L}])(${src})(?![\\p{L}])`;
  const seen = new Set();
  const push = (severity, m, detail, s) => {
    if (GENDER_EXCEPT.has(m.toLocaleLowerCase('lt')) || seen.has(`${m}|${s}`)) return;
    seen.add(`${m}|${s}`);
    v.push({ rule: 'gender_agreement', severity: gender ? severity : 'warning', match: m, sentence: s,
      detail: gender ? `${detail} for a ${gender === 'm' ? 'male' : 'female'} reader` : `${detail}, but the reader’s gender is unknown – rephrase neutrally` });
  };
  for (const s of splitSentences(String(text ?? ''))) {
    const aboutReader = JUS_SENT.test(s);
    for (const g of wrongs) {
      const form = g === 'f' ? 'feminine' : 'masculine';
      // the verb and the participle in one clause, at most 3 words apart: "pasitiksite šiek tiek pavargęs"
      const near = (word) => new RegExp(`(?<![\\p{L}])(?:${V2PL}|jūs)(?:[ \\t]+[\\p{L}]+){0,3}?[ \\t]+(${word})(?![\\p{L}])`, 'giu');
      if (aboutReader) for (const m of s.matchAll(new RegExp(W(HALF[g]), 'giu'))) push('error', m[1], `${form} half-participle`, s);
      for (const m of s.matchAll(near(HALF[g]))) push('error', m[1], `${form} half-participle`, s);
      for (const m of s.matchAll(near(PAST[g]))) push('error', m[1], `${form} participle`, s);
      const cop = new RegExp(`(?<![\\p{L}])${COPULA}(?:[ \\t]+(?:dar|labiau|kiek|šiek|tiek|ypač|daug|ne|vis|itin|truputį))*[ \\t]+(${ADJ[g]})(?![\\p{L}])`, 'giu');
      for (const m of s.matchAll(cop)) push('error', m[1], `${form} adjective`, s);
    }
  }
  return v;
}
