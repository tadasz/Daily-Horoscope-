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
2. Jokios romantikos, flirto ar traukos tarp konkrečių grupės narių, net jei jie sutuoktiniai. Ryšiai tarp žmonių — tik pinigai, darbai ir projektai, trintis arba sutarimas, kelionės, parama. Rašyk žaismingai, pavyzdžiui: „Tomas sausį neturėtų skolintis iš Gintarės.“
3. Metų titulai ir palyginimai visada teigiami — prie stalo niekas nėra „nelaimingiausias“ ar „turės sunkiausius metus“.
4. Jei žmogui dar nėra 18 metų, jokių meilės, romantikos ar suaugusiųjų temų. Vietoje jų — draugai, mokykla, pomėgiai, kūryba, sportas.
5. Niekada nepranašauk ligų ar diagnozių, mirties, nėštumo, neišvengiamų skyrybų ar išsiskyrimo, finansinio žlugimo ar bankroto, neištikimybės, išdavystės. Sveikata — tik kaip energija, poilsis ir savijauta.
6. Kiekviena data ir kiekvienas skaičius — tik iš pateiktų duomenų. Neišgalvok datų, procentų, sumų ar kiekių. Jei tinkamos datos nėra, rašyk be jos.
7. Tik lietuvių kalba: jokių angliškų žodžių ir vertalų. Planetų, ženklų, aspektų ir namų pavadinimus imk iš duomenų — jie jau išversti; sakinyje juos taisyklingai linksniuok.
8. Natūrali, gyva kalba: taisyklingi linksniai ir derinimas, jokių kanceliarizmų („yra atliekamas“, „vykdyti veiklą“, „įtakoja“) ir angliškų konstrukcijų („tai daro prasmę“, „būti ant to paties puslapio“).`;

export const RULES_EN = `CONTENT RULES (mandatory)
1. Love life is allowed only in a person's own reading — about their own love life.
2. No romance, attraction or flirting between specific group members, even if they are a couple. Connections between people cover only money, work and projects, friction or harmony, trips, support. Keep it playful, e.g. "Tom shouldn't borrow from Grace in January."
3. Titles and comparisons are always positive — nobody at the table is "the unluckiest" or "in for the worst year".
4. If a person is under 18: no love, romance or adult topics. Use friends, school, hobbies, creativity, sport instead.
5. Never predict illness or diagnoses, death, pregnancy, a certain breakup or divorce, financial ruin or bankruptcy, infidelity, betrayal. Health only as energy, rest and well-being.
6. Every date and number must come from the provided data. Never invent dates, percentages, amounts or counts. If no suitable date exists, write without one.
7. Use the astrology terms exactly as given in the data.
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
      ? '\nTai šeimos ar draugų grupė: nieko nežemink, nesišaipyk iš amžiaus, išvaizdos, svorio, pinigų ar šeiminės padėties. Juokas — kartu su žmogumi, ne iš jo.'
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
  `vestuv${L}`, `santuok${L}`, `jaunik${L}`, `nuotak${L}`, `seks${L}`, `erot${L}`, `intym${L}`,
  `gerbėj${L}`, `porel${L}`, `širdies draug${L}`,
];

export const LOVE_EN = [
  'love\\w*', 'lover\\w*', 'romanc\\w*', 'romantic\\w*', 'flirt\\w*', 'dating', 'a date', 'kiss\\w*',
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
    const day = '\\d{1,2}(?:st|nd|rd|th)?';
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
      if (['verdict', 'topic', 'date', 'name', 'a', 'b'].includes(k)) continue;
      collectStrings(val, out);
    }
  }
  return out;
}

export const hasErrors = (violations) => violations.some((x) => x.severity === 'error');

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
