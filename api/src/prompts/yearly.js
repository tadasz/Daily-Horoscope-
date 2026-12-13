/**
 * Yearly (2027) prompt builders — PLAN-2027 §5–7, §11.
 *
 * Every builder returns { system, user, schema, allowedDates } where
 *   - system/user are ready for the Messages API,
 *   - schema is the JSON Schema for structured output,
 *   - allowedDates feeds checkContent(…, { allowedDates }).
 *
 * In LT mode all computed astro data is first turned into Lithuanian sentences by
 * ../i18n/astro-lt.js, so the model never sees English keys or jargon.
 *
 * Person input shape (all builders):
 *   { name, birth_date:'YYYY-MM-DD', gender?:'m'|'f', has_birth_time?:bool,
 *     sun_sign?, moon_sign?, rising_sign?, under18?:bool,
 *     events?:[transit/eclipse/retrograde…], months?:[{month, lucky_days, difficult_days, verdict, strongest_area}],
 *     numbers?:{personal_year, life_path, lucky_numbers},
 *     connections?:[{ with:'Gintarė', topic, start, end, reason }] }
 */
import {
  describeEvent, describeMonth, describePair, describeNumbers, formatDate, formatDateList,
  sign, monthName, collectDates, REF_YEAR,
} from '../i18n/astro-lt.js';
import { contentRulesPrompt } from './rules.js';

// ---------------------------------------------------------------------------
// §5 group length formula
// ---------------------------------------------------------------------------
export const GROUP_LIMITS = { maxGroupSize: 15, totalCap: 1600, introWords: 50, connectionWords: 35, superlativeWords: 15 };

/**
 * groupLengths(6) → { wordsPerPerson:167, connections:4, superlatives:4, introWords:50, … , total:1250 }
 */
export function groupLengths(N) {
  N = Math.floor(Number(N));
  if (!(N >= 1)) throw new RangeError('group size must be ≥ 1');
  const { introWords, connectionWords, superlativeWords, totalCap, maxGroupSize } = GROUP_LIMITS;
  let wordsPerPerson = Math.round(Math.min(180, Math.max(80, 1000 / N)));
  const connections = Math.max(0, Math.min(6, N - 1, 2 + Math.floor(N / 3)));
  const superlatives = Math.min(7, 2 + Math.floor(N / 3));
  const fixed = introWords + connections * connectionWords + superlatives * superlativeWords;
  if (fixed + wordsPerPerson * N > totalCap) wordsPerPerson = Math.floor((totalCap - fixed) / N);
  const total = fixed + wordsPerPerson * N;
  return {
    N, wordsPerPerson, connections, superlatives, introWords, connectionWords, superlativeWords,
    total, minutesAloud: Math.round((total / 130) * 2) / 2, totalCap, tooLarge: N > maxGroupSize,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const KUCIOS = '2026-12-24';

export function isUnder18(birthDate, onDate = KUCIOS) {
  const b = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthDate || '');
  const o = /^(\d{4})-(\d{2})-(\d{2})/.exec(onDate);
  if (!b || !o) return false;
  let age = +o[1] - +b[1];
  if (+o[2] < +b[2] || (+o[2] === +b[2] && +o[3] < +b[3])) age--;
  return age < 18;
}

/** Gender guess from a Lithuanian first name; null when unclear (→ gender-neutral phrasing). */
export function guessGenderLT(name) {
  const n = String(name || '').trim().toLocaleLowerCase('lt');
  if (/(as|is|ys|us|ius)$/.test(n)) return 'm';
  if (/(ė|a)$/.test(n) && !/^(jonas|kosta|mykola)$/.test(n)) return 'f';
  return null;
}

const minorOf = (p) => (p.under18 ?? isUnder18(p.birth_date));

function personFacts(p, lang, { maxEvents = 12, withMonths = true } = {}) {
  const lt = lang === 'lt';
  const minor = minorOf(p);
  const hasTime = !!p.has_birth_time;
  const gender = p.gender || (lt ? guessGenderLT(p.name) : null);
  const L = [];
  // identity
  if (lt) {
    L.push(`VARDAS: ${p.name}`);
    if (p.birth_date) L.push(`Gimimo data: ${formatDate(p.birth_date, 'lt', { year: 'always' })}`);
    const sun = sign(p.sun_sign, 'lt'); if (sun) L.push(`Saulės ženklas: ${sun}`);
    const moon = sign(p.moon_sign, 'lt'); if (moon && hasTime) L.push(`Mėnulio ženklas: ${moon}`);
    const asc = sign(p.rising_sign, 'lt');
    if (hasTime && asc) L.push(`Ascendentas (kylantysis ženklas): ${asc}`);
    if (!hasTime) L.push('Gimimo laikas nežinomas: nerašyk apie Ascendentą ir namus, kalbėk apie Saulės ženklą ir planetas.');
    L.push(gender === 'f' ? 'Lytis: moteris (derink žodžius moteriškąja gimine).'
      : gender === 'm' ? 'Lytis: vyras (derink žodžius vyriškąja gimine).'
        : 'Lytis nežinoma: rinkis formuluotes, kurios nuo lyties nepriklauso.');
    if (minor) L.push('NEPILNAMETIS (-Ė): jokių meilės ar suaugusiųjų temų — draugai, mokykla, pomėgiai, kūryba, sportas.');
  } else {
    L.push(`NAME: ${p.name}`);
    if (p.birth_date) L.push(`Born: ${formatDate(p.birth_date, 'en', { year: 'always' })}`);
    const sun = sign(p.sun_sign, 'en'); if (sun) L.push(`Sun sign: ${sun}`);
    if (hasTime && p.moon_sign) L.push(`Moon sign: ${sign(p.moon_sign, 'en')}`);
    if (hasTime && p.rising_sign) L.push(`Rising sign: ${sign(p.rising_sign, 'en')}`);
    if (!hasTime) L.push('Birth time unknown: do not mention the Ascendant or houses; use the Sun sign and planets.');
    if (minor) L.push('UNDER 18: no love or adult topics — friends, school, hobbies, creativity, sport.');
  }

  const evs = (p.events || [])
    .map((e) => (hasTime ? e : { ...e, natal_house: undefined, house: undefined }))
    .map((e) => describeEvent(e, lang, { minor }))
    .filter(Boolean)
    .slice(0, maxEvents);
  if (evs.length) {
    L.push(lt ? '\nSVARBIAUSI METŲ ĮVYKIAI:' : '\nKEY EVENTS OF THE YEAR:');
    evs.forEach((s) => L.push(`- ${s}`));
  }
  if (withMonths && p.months?.length) {
    L.push(lt ? '\nMĖNESIAI:' : '\nMONTHS:');
    [...p.months]
      .sort((a, b) => String(a.month).localeCompare(String(b.month), undefined, { numeric: true }))
      .forEach((m) => { const s = describeMonth(m, lang, { minor }); if (s) L.push(`- ${s}`); });
  }
  const nums = describeNumbers(p.numbers, lang);
  if (nums) L.push(`\n${lt ? 'SKAIČIAI' : 'NUMBERS'}: ${nums}`);
  const conns = (p.connections || []).map((c) => describePair(c, p.name, c.with, lang)).filter(Boolean);
  if (conns.length) {
    L.push(lt ? '\nRYŠIAI SU KITAIS GRUPĖS NARIAIS:' : '\nCONNECTIONS WITH OTHER GROUP MEMBERS:');
    conns.forEach((s) => L.push(`- ${s}`));
  }
  return L.join('\n');
}

function datesOf(...xs) {
  // prediction dates only (drops any birth dates that slipped into the data)
  return collectDates(...xs).filter((d) => +d.slice(0, 4) >= REF_YEAR - 1);
}

function personDates(p) {
  // birth dates are not "allowed" dates for predictions
  const { birth_date, ...rest } = p;
  return datesOf(rest);
}

// ---------------------------------------------------------------------------
// JSON Schemas (structured outputs)
// ---------------------------------------------------------------------------
const str = (description) => ({ type: 'string', description });
const VERDICT_ENUM = ['favorable', 'tense', 'fateful'];
const TOPIC_ENUM = ['money', 'work', 'conflict', 'harmony', 'travel', 'support'];

export const PERSONAL_PAGE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['headline', 'overview', 'months', 'key_dates', 'numbers', 'people', 'motto'],
  properties: {
    headline: str('Personal hook, max 12 words: a promise or a warning.'),
    overview: str('Year overview, 45–65 words.'),
    months: {
      type: 'array',
      description: 'Exactly 12 items, January to December.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['month', 'verdict', 'text'],
        properties: {
          month: { type: 'integer', description: '1–12' },
          verdict: { type: 'string', enum: VERDICT_ENUM, description: 'Copied from the data.' },
          text: str('15–22 words.'),
        },
      },
    },
    key_dates: {
      type: 'array',
      description: '3–5 items.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['date', 'text'],
        properties: { date: str('YYYY-MM-DD, only a date present in the data.'), text: str('Max 12 words.') },
      },
    },
    numbers: {
      type: 'object',
      additionalProperties: false,
      required: ['personal_year', 'lucky_numbers', 'text'],
      properties: {
        personal_year: { type: 'integer' },
        lucky_numbers: { type: 'array', items: { type: 'integer' } },
        text: str('Max 25 words.'),
      },
    },
    people: str('"You and your people": 1–2 sentences from the connection data; empty string if none.'),
    motto: str('Motto of the year, max 8 words.'),
  },
};

export const GROUP_TABLE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'intro', 'members'],
  properties: {
    title: str('Title of the group reading, max 8 words.'),
    intro: str('About 50 words.'),
    members: {
      type: 'array',
      description: 'One item per member, in the given order.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'headline', 'text', 'motto'],
        properties: {
          name: str('Exactly as given (nominative).'),
          headline: str('Max 10 words.'),
          text: str('Target length given in the prompt.'),
          motto: str('Max 6 words.'),
        },
      },
    },
  },
};

export const PAIR_CONNECTIONS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['connections'],
  properties: {
    connections: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['a', 'b', 'topic', 'text'],
        properties: {
          a: str('First name exactly as given.'),
          b: str('Second name exactly as given.'),
          topic: { type: 'string', enum: TOPIC_ENUM },
          text: str('About 35 words.'),
        },
      },
    },
  },
};

export const SUPERLATIVES_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['superlatives'],
  properties: {
    superlatives: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'title', 'text'],
        properties: {
          name: str('Name exactly as given.'),
          title: str('Positive title, max 5 words.'),
          text: str('About 15 words, based on the fact given.'),
        },
      },
    },
  },
};

// ---------------------------------------------------------------------------
// Shared tone blocks
// ---------------------------------------------------------------------------
const TONE_LT = `TONAS
- Drąsiai, konkrečiai ir truputį perdėtai — kaip gera istorija, kurią smagu perskaityti balsu prie Kūčių stalo. Teiginiai gali būti dramatiški, bet datos ir skaičiai — tik tikri, iš duomenų.
- Kreipkis „tu“: „tavo metai“, „tau pavyks“. Niekada „Jūs“.
- Trumpi, ritmingi sakiniai. Vienas ryškus vaizdas geriau nei trys bendros frazės.
- Jokių tuščių frazių („visata turi planą“, „viskas bus gerai“, „žvaigždės tau palankios“) — vietoje jų konkretus patarimas ar veiksmas.
- Net įtemptas laikotarpis turi išeitį: įvardyk įtampą ir pasakyk, ką su ja daryti.

KALBA
- Rašai lietuviškai iš karto, ne verti. Duomenys jau išversti: planetų, ženklų, aspektų ir namų pavadinimus imk iš jų ir taisyklingai derink sakinyje.
- Datas rašyk taip: „sausio 12 d.“, „kovo 3–20 d.“, „sausio 25 d. – vasario 3 d.“. Mėnesių pavadinimai sakinio viduryje — mažąja raide („kovą“, „gegužės pradžioje“).
- Vardus linksniuok taisyklingai (Tomas — Tomo, Tomui; Gintarė — Gintarės, Gintarei).`;

const TONE_EN = `TONE
- Bold, specific and a little exaggerated — a good story that is fun to read aloud at a holiday table. Claims can be dramatic; dates and numbers must be real, from the data.
- Address the reader as "you". Short, rhythmic sentences. One vivid image beats three generic phrases.
- No empty phrases ("the universe has a plan", "everything will be fine") — give a concrete tip or action instead.
- Even a tense period has a way through: name the tension and say what to do with it.
- Write dates like "January 12", "March 3–20", "January 25 – February 3".`;

const STYLE_EXAMPLE_LT = `„Kovas — lemtingas mėnuo. Kovo 3 d. Jupiteris stoja į tavo pusę, ir viskas ima suktis taip, lyg kažkas viršuje pagaliau perskaitė tavo norų sąrašą. Darbe — pasiūlymas, kurio nelaukei: nesiderėk per ilgai, nes po kovo 28 d. jis gali atvėsti. Meilėje — daugiau drąsos nei bet kada: pasakyk tai, ką seniai dėliojai galvoje. Pinigai ateina, bet ir išeina — nepirk nieko vien todėl, kad blizga. Kovo 11–14 d. pasilik namuose ir išsimiegok: tai ne silpnumas, o strategija.“`;

const STYLE_EXAMPLE_EN = `"March is fateful. On March 3 Jupiter takes your side, and everything starts turning as if someone up there finally read your wish list. At work, an offer you didn't see coming: don't haggle too long, it may cool off after March 28. In love, more courage than ever — say the thing you've been rehearsing in your head. Money comes in and goes out; don't buy anything just because it sparkles. March 11–14: stay home and sleep. That's not weakness, it's strategy."`;

const JSON_ONLY_LT = 'Atsakyk tik JSON objektu pagal pateiktą schemą. Laukų pavadinimai ir reikšmės „verdict“, „topic“, „date“ lieka tokie, kokius nurodo schema; visas kitas tekstas — lietuviškai.';
const JSON_ONLY_EN = 'Reply with a JSON object matching the provided schema only.';

// ---------------------------------------------------------------------------
// 1. Personal page (350–450 words)
// ---------------------------------------------------------------------------
export function personalPage({ lang = 'lt', person, year = REF_YEAR }) {
  const lt = lang === 'lt';
  const minor = minorOf(person);
  const system = lt ? `Tu — astrologas ir rašytojas, kuriantis asmeninius ${year} metų horoskopus. Žmonės juos skaito garsiai prie Kūčių stalo, persiunčia šeimai ir grįžta prie jų visus metus.

${TONE_LT}

STRUKTŪRA (JSON laukai)
1. headline — asmeninis kabliukas, iki 12 žodžių: pažadas arba įspėjimas.
2. overview — metų apžvalga, 45–65 žodžiai: svarbiausios planetos, asmeninių metų skaičius, didžioji metų tema.
3. months — 12 įrašų nuo sausio iki gruodžio. „verdict“ nukopijuok iš duomenų (palankus → favorable, įtemptas → tense, lemtingas → fateful). „text“ — 15–22 žodžiai: mėnesio nuotaika, bent viena tikra data ar laikotarpis ir tai, kas tą mėnesį ryškiausia: ${minor ? 'draugai, mokslai, pinigai ar savijauta' : 'meilė, darbas, pinigai ar savijauta'} (ne visa iš karto).
4. key_dates — 3–5 svarbiausios metų dienos: „date“ (YYYY-MM-DD, tik iš duomenų) ir „text“ iki 12 žodžių.
5. numbers — asmeninių metų skaičius ir laimingi skaičiai (tik iš duomenų), „text“ iki 25 žodžių.
6. people — „Tu ir tavo žmonės“: 1–2 sakiniai apie pateiktus ryšius; jei ryšių nėra — tuščia eilutė.
7. motto — metų šūkis, iki 8 žodžių.
Visas tekstas kartu — 350–450 žodžių. Kiekvienas mėnuo skirtingas: nekartok tų pačių pradžių ir vaizdų.

STILIAUS PAVYZDYS — vieno mėnesio pastraipa. Datos jame išgalvotos: tu naudok tik pateiktas. Perimk toną ir ritmą, ne ilgį — tavo mėnesiai trumpesni.${minor ? ' Šis skaitinys nepilnamečiui, todėl meilės temos nėra visai.' : ''}
${STYLE_EXAMPLE_LT}

${contentRulesPrompt('lt', { minorNames: minor ? [person.name] : [] })}

${JSON_ONLY_LT}`
    : `You are an astrologer and writer creating personal ${year} yearly horoscopes. People read them aloud with family, forward them, and come back to them all year.

${TONE_EN}

STRUCTURE (JSON fields)
1. headline — personal hook, max 12 words: a promise or a warning.
2. overview — year overview, 45–65 words: main planets, Personal Year number, the big theme.
3. months — 12 items, January to December. Copy "verdict" from the data. "text" — 15–22 words: the month's mood, at least one real date or range, and whatever stands out that month: ${minor ? 'friends, school, money or well-being' : 'love, work, money or well-being'}.
4. key_dates — 3–5 most important days: "date" (YYYY-MM-DD from the data) and "text" max 12 words.
5. numbers — Personal Year number and lucky numbers (from the data), "text" max 25 words.
6. people — "You and your people": 1–2 sentences on the given connections; empty string if none.
7. motto — motto of the year, max 8 words.
Total 350–450 words. Make each month different.

STYLE EXAMPLE — one month paragraph. Its dates are invented: use only the provided ones. Take the tone and rhythm, not the length.${minor ? ' This reading is for someone under 18, so no love topics at all.' : ''}
${STYLE_EXAMPLE_EN}

${contentRulesPrompt('en', { minorNames: minor ? [person.name] : [] })}

${JSON_ONLY_EN}`;

  const user = lt
    ? `Parašyk šio žmogaus ${year} metų horoskopą pagal apskaičiuotus duomenis.\n\n${personFacts(person, 'lt')}`
    : `Write the ${year} horoscope for ${person.name} from this computed data.\n\n${personFacts(person, 'en')}`;

  return { system, user, schema: PERSONAL_PAGE_SCHEMA, allowedDates: personDates(person) };
}

// ---------------------------------------------------------------------------
// 2. Group table version (read aloud; length per §5)
// ---------------------------------------------------------------------------
export function groupTable({ lang = 'lt', members, groupName = null, year = REF_YEAR }) {
  const lt = lang === 'lt';
  const len = groupLengths(members.length);
  const W = len.wordsPerPerson;
  const minors = members.filter(minorOf).map((m) => m.name);
  const peopleWords = W * members.length + len.introWords;

  const system = lt ? `Tu rašai šeimos ar draugų grupės ${year} metų horoskopą, kuris bus skaitomas garsiai prie Kūčių stalo. Kiekvienas žmogus išgirs savo dalį, o visi kiti klausysis — todėl tekstas turi būti gyvas, šmaikštus ir lengvai skaitomas balsu.

${TONE_LT}

STRUKTŪRA (JSON laukai)
- title — skaitinio pavadinimas, iki 8 žodžių${groupName ? ` (grupės pavadinimas: „${groupName}“)` : ''}.
- intro — apie ${len.introWords} žodžių: pasveikink visą stalą ir nusakyk bendrą šių žmonių metų nuotaiką. Be datų, nebent jos yra duomenyse.
- members — po vieną įrašą kiekvienam žmogui, tokia tvarka, kokia pateikta:
  • headline — iki 10 žodžių, ryškus kabliukas;
  • text — apie ${W} žodžių (±15 %): metų tema, 2–3 ryškiausi mėnesiai su tikromis datomis, viena svarbiausia diena ir žaismingas patarimas;
  • motto — iki 6 žodžių.
Visas tekstas kartu — apie ${peopleWords} žodžių, ne daugiau kaip ${len.totalCap - (len.connections * len.connectionWords + len.superlatives * len.superlativeWords)}.
Kiekvienas skaitinys savitas: skirtingiems žmonėms nekartok tų pačių frazių, pradžių ir vaizdų. Po kiekvieno skaitinio kiti prie stalo turėtų nusišypsoti arba sušukti „tikrai!“.

STILIAUS PAVYZDYS (asmeninio skaitinio mėnuo; datos išgalvotos — naudok tik pateiktas; perimk toną, ne ilgį):
${STYLE_EXAMPLE_LT}

${contentRulesPrompt('lt', { minorNames: minors, group: true })}

${JSON_ONLY_LT}`
    : `You are writing a ${year} horoscope for a family or friends group, to be read aloud at a holiday table. Everyone hears their own part while the others listen — keep it lively, witty and easy to read aloud.

${TONE_EN}

STRUCTURE (JSON fields)
- title — max 8 words${groupName ? ` (group name: "${groupName}")` : ''}.
- intro — about ${len.introWords} words: greet the whole table and set the shared mood of their year. No dates unless in the data.
- members — one item per person, in the given order:
  • headline — max 10 words;
  • text — about ${W} words (±15%): theme of the year, 2–3 standout months with real dates, one key day, a playful tip;
  • motto — max 6 words.
Total about ${peopleWords} words. Make every reading distinct — no repeated phrases or images across people.

STYLE EXAMPLE (one month of a personal reading; dates invented — use only provided ones; take the tone, not the length):
${STYLE_EXAMPLE_EN}

${contentRulesPrompt('en', { minorNames: minors, group: true })}

${JSON_ONLY_EN}`;

  const blocks = members.map((m, i) => `### ${i + 1}. ${m.name}\n${personFacts({ ...m, connections: [] }, lang, { maxEvents: 6 })}`);
  const user = lt
    ? `Grupėje ${members.length} ${members.length % 10 === 1 && members.length !== 11 ? 'žmogus' : (members.length % 10 === 0 || (members.length >= 11 && members.length <= 19)) ? 'žmonių' : 'žmonės'}: ${members.map((m) => m.name).join(', ')}.\nApskaičiuoti kiekvieno duomenys:\n\n${blocks.join('\n\n')}`
    : `The group has ${members.length} people: ${members.map((m) => m.name).join(', ')}.\nComputed data for each:\n\n${blocks.join('\n\n')}`;

  return {
    system, user, schema: GROUP_TABLE_SCHEMA, lengths: len,
    allowedDates: datesOf(members.map(({ birth_date, ...rest }) => rest)),
  };
}

// ---------------------------------------------------------------------------
// 3. Pair connections (~35 words each; money/work/conflict/harmony/travel/support only)
// ---------------------------------------------------------------------------
/**
 * @param {{lang?:string, connections:{a:string,b:string,topic:string,start?:string,end?:string,reason?:any}[], count?:number, minorNames?:string[]}} args
 */
export function pairConnections({ lang = 'lt', connections, count = connections.length, minorNames = [] }) {
  const lt = lang === 'lt';
  const facts = connections.map((c) => describePair(c, c.a, c.b, lang)).filter(Boolean);

  const system = lt ? `Tu rašai trumpus, žaismingus spėjimus apie tai, kaip ${REF_YEAR} metais susiklostys ryšiai tarp šeimos ar draugų grupės narių. Juos skaitys garsiai prie Kūčių stalo.

${TONE_LT}

UŽDUOTIS
- Parašyk lygiai ${count} ryšių aprašus — po vieną kiekvienai pateiktai porai (jei porų daugiau, rinkis ryškiausias ir įvairiausių temų).
- Kiekvienas „text“ — apie 35 žodžius: vardai, laikotarpis iš duomenų ir vienas konkretus, šmaikštus patarimas.
- Temos — tik pinigai, darbai ir projektai, trintis arba sutarimas, kelionės, parama. „topic“ nukopijuok iš duomenų (bendri pinigai → money, bendri darbai ir projektai → work, trintis → conflict, sutarimas → harmony, bendra kelionė → travel, parama → support).
- Trintis — su humoru ir aiškia išeitimi (kas kam nusileidžia, kada geriau patylėti), be dramos ir be kaltųjų.
- Rašyk apie porą kaip apie komandą: jokios romantikos, flirto ar traukos, net jei tai sutuoktiniai.
- Gera kryptis: „Tomas sausį neturėtų skolintis iš Gintarės — Saturnas abiem primena, kad pinigai mėgsta tvarką. Geriau kartu susidarykite metų biudžetą.“

${contentRulesPrompt('lt', { minorNames, group: true })}

${JSON_ONLY_LT}`
    : `You write short, playful predictions about how connections between members of a family or friends group will unfold in ${REF_YEAR}. They will be read aloud at a holiday table.

${TONE_EN}

TASK
- Write exactly ${count} connection texts — one per given pair (if more pairs are given, pick the most vivid and varied topics).
- Each "text" about 35 words: names, the period from the data, one concrete, witty tip.
- Topics only: money, work and projects, friction or harmony, trips, support. Copy "topic" from the data.
- Friction with humour and a clear way out (who gives way, when to keep quiet) — no drama, no blame.
- Write about each pair as a team: no romance, flirting or attraction, even for couples.

${contentRulesPrompt('en', { minorNames, group: true })}

${JSON_ONLY_EN}`;

  const user = lt
    ? `Apskaičiuoti ryšiai:\n${facts.map((f) => `- ${f}`).join('\n')}`
    : `Computed connections:\n${facts.map((f) => `- ${f}`).join('\n')}`;

  return { system, user, schema: PAIR_CONNECTIONS_SCHEMA, allowedDates: datesOf(connections) };
}

// ---------------------------------------------------------------------------
// 4. Superlatives (always positive, ~15 words each)
// ---------------------------------------------------------------------------
/**
 * Candidate metrics the day-scores service may return. Unknown metrics are skipped in LT
 * unless the candidate carries its own Lithuanian fact (fact_lt).
 */
export const SUPERLATIVE_METRICS = {
  most_lucky_days: { lt: (c) => `daugiausia laimingų dienų grupėje${c.value != null ? ` (${c.value})` : ''}`, en: (c) => `most lucky days in the group${c.value != null ? ` (${c.value})` : ''}` },
  strongest_month: { lt: (c) => `stipriausias mėnuo — ${monthName(c.month, 'lt')}`, en: (c) => `strongest month — ${monthName(c.month, 'en')}` },
  first_lucky_day: { lt: (c) => `pirmoji laiminga metų diena — ${formatDate(c.date, 'lt')}`, en: (c) => `first lucky day of the year — ${formatDate(c.date, 'en')}` },
  jupiter_boost: { lt: () => 'stipriausias Jupiterio palaikymas — sėkmė ir augimas', en: () => 'strongest Jupiter support — luck and growth' },
  most_travel: { lt: () => 'daugiausia kelionių ženklų', en: () => 'most travel signals' },
  most_change: { lt: () => 'daugiausia permainų ir naujų pradžių', en: () => 'most change and fresh starts' },
  money: { lt: () => 'palankiausi pinigų ženklai', en: () => 'best money signals' },
  career: { lt: () => 'stipriausi karjeros ženklai', en: () => 'strongest career signals' },
  harmony: { lt: () => 'daugiausia sutarimo su kitais grupės nariais', en: () => 'most harmony with the rest of the group' },
  support: { lt: () => 'dažniausiai bus kitų atrama', en: () => 'most often the others’ rock' },
  creativity: { lt: () => 'ryškiausia kūrybinė energija', en: () => 'brightest creative energy' },
  energy: { lt: () => 'daugiausia energijos ir drąsos', en: () => 'most energy and courage' },
  love: { lt: () => 'daugiausia meilės ženklų', en: () => 'most love signals', adultOnly: true },
};

function superlativeFact(c, lang, minor) {
  const m = SUPERLATIVE_METRICS[c.metric];
  if (m && !(m.adultOnly && minor)) {
    const base = m[lang === 'lt' ? 'lt' : 'en'](c);
    const dates = c.dates?.length ? formatDateList(c.dates, lang) : null;
    return dates ? `${base}; ${lang === 'lt' ? 'datos' : 'dates'}: ${dates}` : base;
  }
  if (lang === 'lt') return c.fact_lt || null;
  return c.fact_en || c.fact || null;
}

/**
 * @param {{lang?:string, candidates:{name:string, metric?:string, value?:number, month?:number, date?:string, dates?:string[], fact_lt?:string, under18?:boolean}[], count:number}} args
 */
export function superlatives({ lang = 'lt', candidates, count, minorNames = [] }) {
  const lt = lang === 'lt';
  const minors = new Set(minorNames);
  const facts = candidates
    .map((c) => ({ c, f: superlativeFact(c, lang, c.under18 || minors.has(c.name)) }))
    .filter((x) => x.f)
    .map((x) => `- ${x.c.name}: ${x.f}`);

  const system = lt ? `Tu sugalvoji šventinius „metų titulus“ šeimos ar draugų grupei — jie bus perskaityti prie Kūčių stalo ir turi visus pradžiuginti.

UŽDUOTIS
- Lygiai ${count} titulai. Jei įmanoma, kiekvienam žmogui — ne daugiau kaip vienas, kad niekas neliktų nuskriaustas.
- „title“ — iki 5 žodžių, šmaikštus ir visada teigiamas (pvz., „Metų sėkmės magnetas“, „Šeimos kelionių vedlys“, „Gruodžio žvaigždė“). Jei titulas turi giminę, derink ją prie vardo; jei abejoji — rinkis nuo giminės nepriklausomą žodį („Metų žvaigždė“, „Sėkmės magnetas“).
- „text“ — apie 15 žodžių: paaiškink titulą remdamasis pateiktu faktu; data ar skaičius — tik iš duomenų.
- Niekada neigiamų ar dviprasmiškų titulų: jokių „nelaimingiausias“, „sunkiausi metai“, „daugiausia bėdų“, jokių užuominų apie amžių, svorį ar pinigų trūkumą.
- Kalba — natūrali lietuvių, be angliškų žodžių; vardus linksniuok taisyklingai.

${contentRulesPrompt('lt', { minorNames, group: true })}

${JSON_ONLY_LT}`
    : `You invent festive "titles of the year" for a family or friends group — read aloud at a holiday table, and they must make everyone happy.

TASK
- Exactly ${count} titles. If possible, at most one per person so nobody feels left out.
- "title" — max 5 words, witty and always positive (e.g. "Luck Magnet of the Year", "Family Travel Captain").
- "text" — about 15 words explaining the title from the given fact; dates or numbers only from the data.
- Never negative or double-edged titles: no "unluckiest", "toughest year", "most trouble", no jokes about age, weight or money.

${contentRulesPrompt('en', { minorNames, group: true })}

${JSON_ONLY_EN}`;

  const user = lt
    ? `Apskaičiuoti faktai titulams:\n${facts.join('\n')}`
    : `Computed facts for titles:\n${facts.join('\n')}`;

  return { system, user, schema: SUPERLATIVES_SCHEMA, allowedDates: datesOf(candidates) };
}

/*
 * Usage sketch:
 *   const { system, user, schema, allowedDates } = personalPage({ lang:'lt', person });
 *   const msg = await client.messages.create({ model, system, messages:[{role:'user', content:user}],
 *     output_format: { type:'json_schema', schema } , max_tokens: 2000 });
 *   const out = JSON.parse(msg.content[0].text);
 *   const violations = checkContent(out, { lang:'lt', ageUnder18: isUnder18(person.birth_date),
 *     memberNames, allowedDates });
 *
 * groupLengths(2)  → wordsPerPerson 180, connections 1, superlatives 2, total 475
 * groupLengths(6)  → 167, 4, 4, total 1250
 * groupLengths(15) → 80, 6, 7, total 1565
 */
