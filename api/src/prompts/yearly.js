/**
 * Yearly (2027) prompt builders — PLAN-2027 §5–7, §11 and the rulebook eval/gold/lt-style-notes.md.
 *
 * Every builder returns { system, user, schema, allowedDates } where
 *   - system/user are ready for the Messages API,
 *   - schema is the JSON Schema for structured output,
 *   - allowedDates feeds checkContent(…, { allowedDates }).
 *
 * The model never sees raw astro data: api/src/services/yearly-brief.js turns it into a plain-language
 * brief first (themes, periods, computed ages, weekdays, holidays, best/caution days). The model writes;
 * code decides every fact.
 */
import { formatDate, formatDateList, formatRange, monthName, REF_YEAR, PAIR_TOPICS } from '../i18n/astro-lt.js';
import { briefText, briefDates, ageGenitiveLT } from '../services/yearly-brief.js';
import { contentRulesPrompt } from './rules.js';

// ---------------------------------------------------------------------------
// §5 group length formula
// ---------------------------------------------------------------------------
export const GROUP_LIMITS = { maxGroupSize: 15, totalCap: 1600, introWords: 50, connectionWords: 35, superlativeWords: 15 };

/**
 * groupLengths(6) → { wordsPerPerson, connections, superlatives:6 (everyone gets a title), … }
 */
export function groupLengths(N) {
  N = Math.floor(Number(N));
  if (!(N >= 1)) throw new RangeError('group size must be ≥ 1');
  const { introWords, connectionWords, superlativeWords, totalCap, maxGroupSize } = GROUP_LIMITS;
  let wordsPerPerson = Math.round(Math.min(150, Math.max(80, 1000 / N)));
  const connections = Math.max(0, Math.min(6, N - 1, 2 + Math.floor(N / 3)));
  const superlatives = N > 1 ? Math.min(N, maxGroupSize) : 0; // a title for everyone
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

/** LT vocative of a first name (Tadas → Tadai, Rasa → Rasa, Gintarė → Gintare, Marius → Mariau). */
export function vocativeLT(name) {
  const n = String(name || '').trim();
  if (/ius$/.test(n)) return n.replace(/ius$/, 'iau');
  if (/as$/.test(n)) return n.replace(/as$/, 'ai');
  if (/is$/.test(n)) return n.replace(/is$/, 'i');
  if (/ys$/.test(n)) return n.replace(/ys$/, 'y');
  if (/us$/.test(n)) return n.replace(/us$/, 'au');
  if (/ė$/.test(n)) return n.replace(/ė$/, 'e');
  return n;
}

/** Areas for the "Metų kryptys" block, by age band. */
export const AREAS_BY_BAND = {
  adult: [['love', 'Meilė ir artimieji', 'Love and family'], ['work', 'Darbas ir pinigai', 'Work and money'], ['health', 'Sveikata', 'Health']],
  senior: [['love', 'Artimieji', 'Family and friends'], ['work', 'Namai ir sumanymai', 'Home and projects'], ['health', 'Sveikata ir energija', 'Health and energy']],
  teen: [['love', 'Draugai', 'Friends'], ['work', 'Mokslai ir pomėgiai', 'School and hobbies'], ['health', 'Savijauta', 'Well-being']],
  child: [['love', 'Draugai ir žaidimai', 'Friends and play'], ['work', 'Mokykla ir pomėgiai', 'School and hobbies'], ['health', 'Savijauta', 'Well-being']],
  infant: [['love', 'Nuotaika ir artimieji', 'Mood and closeness'], ['work', 'Žaidimai ir atradimai', 'Play and discoveries'], ['health', 'Miegas ir dienos ritmas', 'Sleep and routine']],
};

// ---------------------------------------------------------------------------
// JSON Schemas (structured outputs)
// ---------------------------------------------------------------------------
const str = (description) => ({ type: 'string', description });
const TOPIC_ENUM = ['money', 'work', 'conflict', 'harmony', 'travel', 'support'];
const KEYDAY_GROUPS = ['work', 'heart', 'self', 'careful'];

export const PERSONAL_PAGE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['headline', 'glance', 'overview', 'areas', 'months', 'key_days', 'closing', 'motto'],
  properties: {
    headline: str('Starts with the name in the vocative; a promise or a turning point; max 14 words; no planets.'),
    glance: {
      type: 'object',
      additionalProperties: false,
      required: ['word', 'strongest', 'careful'],
      properties: {
        word: str('Word of the year, 1–2 words.'),
        strongest: str('Strongest area of the year, 2–4 words.'),
        careful: str('When/where to be careful, max 10 words (months, not dates).'),
      },
    },
    overview: str('The year in brief, 90–130 words.'),
    areas: {
      type: 'array',
      description: 'Exactly 3 items with the keys given in the prompt, in that order.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['key', 'text'],
        properties: { key: { type: 'string', enum: ['love', 'work', 'health'] }, text: str('40–60 words.') },
      },
    },
    months: {
      type: 'array',
      description: 'Exactly 12 items, January to December.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['month', 'fonas', 'text', 'why', 'best_day'],
        properties: {
          month: { type: 'integer', description: '1–12' },
          fonas: str('Longer background (a period of weeks or months and when it ends), 1–2 sentences, or "" when none starts this month.'),
          text: str('The month: 25–85 words, uneven lengths, 1–2 exact dates each tied to an action.'),
          why: str('Optional plain "why" line (max 3 per year), or "".'),
          best_day: {
            type: 'object',
            additionalProperties: false,
            required: ['date', 'text'],
            properties: { date: str('YYYY-MM-DD: the BEST DAY given for this month.'), text: str('What it is good for, max 12 words.') },
          },
        },
      },
    },
    key_days: {
      type: 'array',
      description: '6–8 items.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['group', 'date', 'text'],
        properties: {
          group: { type: 'string', enum: KEYDAY_GROUPS },
          date: str('YYYY-MM-DD from the data.'),
          text: str('Max 8 words.'),
        },
      },
    },
    closing: str('Into next year: 50–80 words, ends with one question to think about.'),
    motto: str('Motto of the year, max 6 words.'),
  },
};

export const FAMILY_MONTH_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['text'],
  properties: { text: str('The family piece for the month, 90–140 words.') },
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
          text: str('About 15 words, future tense, based on the fact given.'),
        },
      },
    },
  },
};

// ---------------------------------------------------------------------------
// Shared language blocks (rulebook §4)
// ---------------------------------------------------------------------------
/** Also used by the public sign horoscopes (prompts/signs.js). */
export const CALQUES_LINE_LT = `- VENKITE VERTALŲ: „tam tikras“ (→ „lyg“), „atsakinga už“ (→ „susijusi su“), „kris ant“, „po du kartus“ (→ „dukart“), „iš emocijų“ (→ „pasidavę akimirkos nuotaikai“), „duos rezultatą“ (→ „duos vaisių“), „nebus abstraktus“, „momentas“ (→ „akimirka“), „skaičiuojasi“, „visomis prasmėmis“ (→ „visais atžvilgiais“), „priimti asmeniškai“ (→ „imti į širdį“), „be kaltės jausmo“ (→ „ramia sąžine“), „paimti vairą“ (→ „paimti reikalus į savo rankas“), „skaičiai sako“ (→ „pagal numerologiją“), „visata kviečia“, „bus klausiamasi“ (→ „įsiklausys“), „derinamasi“, „pinigai seksis“ (→ „su pinigais seksis“).`;

export const LANGUAGE_LT = `KALBA (privaloma)
- Rašote lietuviškai iš karto, ne verčiate. Tekstas turi skambėti kaip geros lietuvių žurnalistės, ne kaip vertimas.
- Kreipkitės „jūs“: „jūsų metai“, „pajusite“. Niekada „tu“, „tavo“, „tau“, „tave“. Giminę derinkite pagal duomenis (pavargęs / pavargusi).
- Apie metus – būsimuoju laiku, taip pat ir paaiškinimuose („Saturnas stabdys“, ne „stabdo“).
- Amžius: „sulauksite keturiasdešimties“, „sulauksite keturiasdešimt vienerių“ – niekada „sukaksite“. Amžių ir jubiliejus imkite tik iš duomenų.
- Datos: „sausio 22 d.“, „per Jonines“, „Vasario 16-ąją“. Kabutės „…“, brūkšnys su tarpais ( – ).
- Trumpi, aiškūs sakiniai; konkretūs daiktavardžiai; vienas ryškus vaizdas geriau nei trys bendros frazės. Patarlę ar posakį naudokite tik tą, kuris duotas duomenyse (POSAKIS), ir tik kartą; jei jo nėra – posakių nereikia.
- Kartojimas: tą pačią mintį sakykite vieną kartą, vėliau tik trumpai priminkite. Nekartokite to paties žodžio per dažnai (ypač „pabaiga“, „darbe“, „pagaliau“, „kantrybė“). „Ne X, o Y“ – ne daugiau kaip kartą per visą tekstą. Mėnesių vertinimą sakykite vis kitaip („bus palankus“, „pareikalaus ištvermės“, „bus nelengvas“, „bus ramus ir lygus“); „lemtingas“ – tik tikrai sunkiam mėnesiui.
${CALQUES_LINE_LT}`;

export const LANGUAGE_EN = `LANGUAGE
- Address the reader as "you"; future tense about the year. Natural, warm, specific English.
- Ages and milestones only from the data ("you turn 41" is not a milestone).
- Say a long-running theme fully once, then refer back briefly. Vary month verdicts ("kind", "demanding" are not labels to repeat). Avoid "don't" pile-ups: pair every caution with what to do instead.
- Dates like "January 22", "on Midsummer (June 24)".`;

const ASTRO_RULES_LT = `ASTROLOGIJA TEKSTE
- Jokių aspektų, namų, laipsnių, „tranzitų“, „retrogradinių“, „Ascendento“. Planetų vardai – TIK lauke „why“.
- „why“ – GRIEŽTAI ne daugiau kaip 3 mėnesiuose per metus (patys svarbiausi). Vienas paprastas sakinys iš duomenų [Kodėl: …], VIENA planeta, BŪSIMUOJU laiku, pvz.: „Saturnas, kantrybės ir ribų planeta, tuo metu stabdys jūsų veržlumą – panašūs išbandymai grįžta maždaug kas 7 metus.“ Ciklo faktą imkite iš duomenų, nekartokite to paties fakto dviejuose „why“. Kitur „why“ = "".
- Temas (T1, T2…) perteikite žmonių kalba: „rūkas“, „kantrybės išbandymas“, „malonūs netikėtumai“.`;

const ASTRO_RULES_EN = `ASTROLOGY IN THE TEXT
- No aspects, houses, degrees, "transits", "retrograde", "Ascendant". Planet names ONLY in the "why" field.
- "why" in AT MOST 3 pivotal months a year: one plain sentence from the data [Why: …], ONE planet, future tense, no repeated cycle fact. Elsewhere "why" = "".
- Turn the themes (T1, T2…) into everyday language.`;

const DATE_RULES_LT = `DATOS
- Kiekviena data – tik iš duomenų. „text“ lauke – NE DAUGIAU KAIP 2 tikslios datos, kiekviena susieta su veiksmu („Apie gegužės 10 d. nesiginčykite…“); „fonas“ lauke – tik laikotarpio pradžia ir pabaiga. Visa kita – laikotarpiais: „pirmoje pusėje“, „antroje dekadoje“, „mėnesio gale“.
- Švenčių nevardinkite sąrašu. Šventę minėkite tik tada, kai ji tinka patarimui; rimties dienų (Visų šventųjų, Vėlinių) nevadinkite gera ar švente.
- ĮSPĖJIMAI: jei mėnesiui duota „įspėjimo tema“, naudokite būtent ją ir tik tame mėnesyje, bet perpasakokite savais žodžiais (ne pažodžiui); tos pačios temos per metus nekartokite. Vairavimą minėkite ne daugiau kaip kartą per metus, nepilnamečiams – niekada.
- „Atsargiau“ dienų nereikia kiekvieną mėnesį – tik ten, kur duomenyse pažymėta „atsargiau“.
- best_day.date – tiksliai ta GERIAUSIA DIENA, kuri nurodyta mėnesiui; jos paskirtis – kaip duomenyse (savaitgalį – poilsiui, šeimai, planams; darbo dieną – darbui, pinigams).
- Jei data sutampa su švente ar gimtadieniu, įvardykite tai („per Jonines“, „Kūčios bus…“).
- Teiginius „geriausias / sunkiausias mėnuo, metų laikas, metų diena“ rašykite tik pagal duomenis.
- Jei tema grįš vėliau metais, ankstesnės jos dalies nevadinkite „paskutine“.`;

const DATE_RULES_EN = `DATES
- Every date from the data only. AT MOST 2 exact dates in "text", each tied to an action; "fonas" only the period start and end; otherwise "early/mid/late month".
- Do not list holidays; mention one only if it fits the advice. Solemn days are never "good days".
- WARNINGS: where the data gives a "warning topic", use exactly that one, once a year. Driving at most once a year, never for under-18s.
- Caution days only where the data marks one. best_day.date must be the BEST DAY given for that month, used as the data says (weekends: rest, family, planning; weekdays: work, money).
- Name holidays and birthdays when a date falls on one. "Best/hardest" claims only from the data. If a theme returns later, don't call the earlier pass the "last".`;

// Style examples: real, reviewed months (dates belong to another person — use only the given ones).
const STYLE_EXAMPLE_LT = `PAVYZDYS – trys mėnesiai iš patvirtinto skaitinio (kito žmogaus datos – jūs naudokite tik pateiktas):

{"month":1,"fonas":"Nuo praėjusios vasaros jus lydi lyg rūkas: aiškiai jaučiate, ko nebenorite, bet dar ne visai suprantate, ko norite. Jis laikysis iki kovo galo, tad didelių posūkių kol kas nedarykite – aiškumas ateis pats.","text":"Sausis bus vienas palankiausių jūsų metų mėnesių. Darbas klostysis sklandžiai, o vadovai ir kolegos pagaliau įvertins jūsų pastangas. Didžiausias šio mėnesio privalumas – pastovumas: susitarimai dėl atlyginimo, įsipareigojimų ar ilgalaikių planų bus tvirti. Apie sausio 18 d. venkite skubotų sprendimų ir ginčų dėl smulkmenų.","why":"","best_day":{"date":"2027-01-22","text":"svarbiam susitarimui ar pokalbiui dėl atlygio"}}

{"month":5,"fonas":"","text":"Gegužė pareikalaus ištvermės. Atrodys, kad kur bepasisuksite, viskas priešinsis: darbai judės lėčiau, nei norėtumėte, o aplinkiniai elgsis ne taip, kaip tikitės. Apie gegužės 10 d. įtampa bus didžiausia – tądien nesiginčykite, nesėskite pavargęs prie vairo ir nekelkite sunkių daiktų. Pyktis būtų prastas patarėjas: geriau išliekite jį judėdami, tik saikingai.","why":"Saturnas, kantrybės ir ribų planeta, tuo metu stabdys jūsų veržlumą. Šiemet tai nutiks du kartus – gegužę ir metams baigiantis; panašūs išbandymai grįžta maždaug kas septynerius metus.","best_day":{"date":"2027-05-29","text":"poilsiui gamtoje"}}

{"month":9,"fonas":"","text":"Rugsėjis bus ramus ir lygus. Savijauta gerės – tai geriausias metas pradėti sportuoti, pakeisti mitybą ar pasitikrinti sveikatą. Mėnesio gale baigsis ilgas įtemptų derybų laikotarpis, ir darbe lengviau atsikvėpsite.","why":"","best_day":{"date":"2027-09-06","text":"palankiausia metų diena sveikatai"}}

Mažylio skaitinio mėnuo (tėvams):
{"month":2,"fonas":"","text":"Vasaris bus palankus ir „kalbus“: Marius greičiausiai daugiau vapės, mėgdžios garsus ir bandys jums kažką papasakoti. Atsakykite jam – dabar kiekvienas pokalbis ypač svarbus. Užgavėnės bus pirmosios, kurias jis jau tikrai pastebės: kaukės, blynai ir triukšmas greičiausiai jį sužavės.","why":"","best_day":{"date":"2027-02-09","text":"Užgavėnėms"}}

VAIZDŲ IR FRAZIŲ BIUDŽETAS (per skaitinį): „ramus ir lygus“, „pareikalaus ištvermės“, „vienas geriausių / šviesiausių metų mėnesių“, „seniai atidėliojote“ – ne daugiau kaip kartą; „leiskite sau“ – ne daugiau kaip du kartus; „tvirt-“ – ne daugiau kaip 4 kartus. Vaizdus (sąsiuvinis, durys, egzaminas, sėja, pamatai ir statyba, ankšti batai) – ne daugiau kaip vieną per skaitinį. Tik viena diena gali būti „geriausia metų diena“. Ciklų trukmę rašykite žodžiais („kas septynerius metus“).
MAŽYLIUI: jokių datuotų ligų ar nelaimių prognozių (tik sezoniškai: „rudenį saugokite nuo peršalimo“); jokių aukščiausiojo laipsnio („irzliausia metų diena“); vanduo, žvakės, ugnis – visada „tik būdami šalia“ / „saugiu atstumu“.

SVARBU: pavyzdžiai rodo toną ir sandarą. Jų sakinių, vaizdų ir posakių NEKOPIJUOKITE (ne „Rūkas praeina – kelias lieka“, ne „Pyktis būtų prastas patarėjas“, ne „lyg kambaryje būtų atvertas langas“, ne „nesėskite pavargęs prie vairo“). Rūko vaizdą naudokite tik jei duomenyse yra rūko tema. Kitų patarlių ir posakių nei duotasis neįterpkite. Kiekvienam žmogui kurkite savo vaizdus.`;

const STYLE_EXAMPLE_EN = `EXAMPLE – one approved month (another person's dates – use only the given ones):
{"month":4,"fonas":"","text":"From the second week it will feel as if every decision is waiting for you – at home, at work, even in family conversations. Don't flinch: this is your chance to show what you can really do. Pick one big job, see it through, and hand the rest to others. Mind your back – rushing this month can cost you. By the end of April you'll feel solid ground under your feet.","why":"Saturn, the planet of slow, hard-won maturity, is testing your strength – about once every 29 years.","best_day":{"date":"2027-04-24","text":"the day you feel your own strength"}}`;

const JSON_ONLY_LT = 'Atsakykite tik JSON objektu pagal pateiktą schemą. Laukų pavadinimai ir reikšmės „key“, „group“, „topic“, „date“ lieka tokie, kokius nurodo schema; visas kitas tekstas – lietuviškai.';
const JSON_ONLY_EN = 'Reply with a JSON object matching the provided schema only.';

// ---------------------------------------------------------------------------
// 1. Personal page
// ---------------------------------------------------------------------------
/**
 * @param {{lang?:'lt'|'en', brief:object, year?:number}} args  brief = buildBrief() output
 */
export function personalPage({ lang = 'lt', brief, year = REF_YEAR }) {
  const lt = lang === 'lt';
  const band = brief.age.band;
  const infant = band === 'infant';
  const minor = ['infant', 'child', 'teen'].includes(band);
  const areas = AREAS_BY_BAND[band] || AREAS_BY_BAND.adult;
  const areaList = areas.map(([k, l, e]) => `${k} = „${lt ? l : e}“`).join(', ');
  const voc = vocativeLT(brief.name);

  const system = lt ? `Jūs – patyrusi lietuvių astrologė ir rašytoja. Kuriate asmeninį ${year} metų horoskopą, kurį žmogus${infant ? ' (šiuo atveju – mažylio tėvai)' : ''} skaitys pirmą kartą prieš Naujuosius ir grįš prie jo kiekvieną mėnesį. Jis turi būti tikslus (datos iš skaičiavimų), naudingas (konkretūs patarimai) ir parašytas gera lietuvių kalba.

${LANGUAGE_LT}

STRUKTŪRA (JSON laukai)
1. headline – ${infant ? 'apie mažylį trečiuoju asmeniu, skirta tėvams (ne kreipinys į vaiką)' : `prasideda kreipiniu „${voc},“`}; pažadas arba posūkis, iki 14 žodžių, be planetų.
2. glance – „word“: metų žodis (1–2 žodžiai); „strongest“: stipriausia sritis; „careful“: kada atsargiau (mėnesiai, ne datos).
3. overview – 90–130 žodžių (antraštės „Jūsų ${year}-ieji“ nekartokite – ją prideda maketas): pradžią rinkitės pagal duomenų eilutę PRADŽIA, tada metų eiga pagal metų laikus${infant ? '' : ' ir viena eilutė „Pagal numerologiją…“'}.
4. areas – lygiai 3 įrašai šia tvarka: ${areaList}. Po 40–60 žodžių: geriausias ir sunkiausias tos srities laikotarpis.
5. months – 12 įrašų, sausis–gruodis:
   • fonas – tik jei duomenyse „platesnis kontekstas prasideda“: 1–2 sakiniai, iki 35 žodžių, VIENAS laikotarpis (svarbiausias), ne daugiau kaip 2 datos; ką atneša ir kada baigsis. Sugrįžimą minėkite tą mėnesį, kai jis sugrįžta. Kitaip "".
   • text – mėnuo, pradedamas mėnesio pavadinimu ir vertinimu sakinyje („Sausis bus…“). Ilgis NETOLYGUS: ramūs mėnesiai 25–40 žodžių, svarbūs 60–85.
   • why – žr. ASTROLOGIJA; dažniausiai "".
   • best_day – {date, text}: duomenų GERIAUSIA DIENA ir kam ji tinka.
6. key_days – 6–8 svarbiausios metų dienos, sugrupuotos: work (darbui), heart (širdžiai${infant ? ' ir artimiesiems' : ''}), self (sau), careful (atsargiau). Tik datos iš duomenų.
7. closing – 50–80 žodžių, tiltas į kitus metus ir vienas klausimas apmąstyti; pradžią rinkitės pagal duomenų eilutę PABAIGA.
8. motto – metų devizas, iki 6 žodžių.
Visas tekstas – apie 1000–1300 žodžių. Kiekvienas mėnuo savitas: skirtingos pradžios, vaizdai ir patarimai.${minor ? `\n\nAMŽIUS: ${infant ? 'skaitinys mažylio TĖVAMS. Apie vaiką – trečiuoju asmeniu („Marius bus…“), į tėvus – „jūs“. Tik nuotaika, miegas, žaidimai, atradimai, dienos ritmas. Jokių pinigų, darbo, meilės, numerologijos ir planetų; jokių spėjimų apie pirmus žodžius ar žingsnius; „pirmas / pirmoji“ – tik jei pažymėta duomenyse. „ramesnės / irzlesnės dienos“ – ne „sunkios“. why visada "".' : 'nepilnametis – jokių meilės, sutarčių, atlyginimų; draugai, mokslai, pomėgiai, savijauta.'}` : ''}

${ASTRO_RULES_LT}

${DATE_RULES_LT}

ĮSPĖJIMAI IR SVEIKATA
- Įspėjimai tikri ir konkretūs (nugara, skubėjimas, išlaidos, ginčai, vairavimas pavargus), bet kiekvienas su išeitimi.
- Sveikata – tik energija, nuovargis, poilsis, peršalimas, persitempimas. Niekada „trauma“, ligos ar diagnozės.
- Asmeniniame skaitinyje – jokių kitų žmonių vardų ir jokių grupės ar šeimos narių temų.

${STYLE_EXAMPLE_LT}

${contentRulesPrompt('lt', { minorNames: minor ? [brief.name] : [] })}

${JSON_ONLY_LT}`
    : `You are an experienced astrologer and writer creating a personal ${year} yearly horoscope that the reader${infant ? ' (here: the baby’s parents)' : ''} reads before New Year and returns to every month. It must be accurate (computed dates), useful (concrete advice) and written in natural English.

${LANGUAGE_EN}

STRUCTURE (JSON fields)
1. headline – starts with "${brief.name},"; a promise or turning point, max 14 words, no planets.
2. glance – "word": word of the year; "strongest": strongest area; "careful": when to be careful (months, not dates).
3. overview – "Your ${year}", 90–130 words: open with a question or image, then the arc by season${infant ? '' : ', and one numerology line'}.
4. areas – exactly 3 items in this order: ${areaList}. 40–60 words each: best and hardest stretch for that area.
5. months – 12 items, January–December:
   • fonas – only where the data says "longer background starts": 1–2 sentences on the longer stretch and when it ends; otherwise "".
   • text – starts with the month name and its verdict in the sentence. UNEVEN length: quiet months 25–40 words, pivotal 60–85.
   • why – see ASTROLOGY; usually "".
   • best_day – {date, text}: the BEST DAY from the data and what it's good for.
6. key_days – 6–8 key days grouped: work, heart, self, careful. Dates from the data only.
7. closing – "Into ${year + 1}": 50–80 words, a bridge plus one question to keep.
8. motto – max 6 words.
Total about 1,000–1,300 words.${minor ? `\n\nAGE: ${infant ? 'reading for the PARENTS of a baby: the child in third person, parents as "you". Only mood, sleep, play, discoveries, routine. No money, work, love, numerology or planets; no predictions of first words or steps. why always "".' : 'under 18 – no love, contracts or pay; friends, school, hobbies, well-being.'}` : ''}

${ASTRO_RULES_EN}

${DATE_RULES_EN}

WARNINGS AND HEALTH
- Real, concrete warnings, each with a way through. Health only as energy, tiredness, rest, colds, overdoing it – never injuries, illness or diagnoses.
- No other people's names and no group topics in a personal reading.

${STYLE_EXAMPLE_EN}

${contentRulesPrompt('en', { minorNames: minor ? [brief.name] : [] })}

${JSON_ONLY_EN}`;

  const user = lt
    ? `Parašykite šio žmogaus ${year} metų horoskopą pagal apskaičiuotą santrauką.\n\n${briefText(brief, 'lt')}`
    : `Write the ${year} horoscope from this computed brief.\n\n${briefText(brief, 'en')}`;

  return { system, user, schema: PERSONAL_PAGE_SCHEMA, allowedDates: briefDates(brief) };
}

// ---------------------------------------------------------------------------
// 2. Family month piece (built from overlaps; rulebook §6)
// ---------------------------------------------------------------------------
/**
 * @param {{lang?:string, month:number, facts:object, year?:number}} args  facts = familyMonthFacts() from services
 */
export function familyMonth({ lang = 'lt', month, facts, year = REF_YEAR }) {
  const lt = lang === 'lt';
  const mGen = lt ? monthName(month, 'lt', 'nom') : monthName(month, 'en');
  const system = lt ? `Jūs rašote trumpą grupės (šeimos arba draugų – žr. GRUPĖS TIPAS) skaitinį vienam mėnesiui (${mGen}, ${year}). Jį skaitys visi kartu su asmeniniais skaitiniais.

${LANGUAGE_LT}

UŽDUOTIS
- 90–140 žodžių, viena pastraipa. Kreipkitės į grupę „jūs“; minėkite kiekvieną narį bent kartą ir geranoriškai, nieko neišskirkite („trys iš jūsų…“); narius minėkite vardais trečiuoju asmeniu.
- Skaitinys statomas iš SUTAPIMŲ: bendros geros dienos, bendri laikotarpiai, šventės, kontrastai tarp narių nuotaikų, poros ryšiai (jei yra).
- BENDRI VISIEMS įvykiai (pažymėti duomenyse) minimi TIK čia – vieną kartą.
- 2–3 tikslios datos, kiekviena su veiksmu; šventes įvardykite.
- Su vaiku iki 12 m. – jokių konflikto žodžių; tik bendras laikas, žaidimai, dėmesys.
- Jokios romantikos tarp narių; jokių planetų; nekartokite asmeninių skaitinių sakinių.

${contentRulesPrompt('lt', { minorNames: facts.minorNames || [], group: true })}

${JSON_ONLY_LT}`
    : `You write a short family piece for one month (${mGen} ${year}), read by the whole family alongside their personal readings.

${LANGUAGE_EN}

TASK
- 90–140 words, one paragraph. Address the family as "you"; mention members by name in the third person.
- Build it from OVERLAPS: shared good days, shared periods, holidays, contrasting moods, pair links (if any).
- Events SHARED BY EVERYONE (marked in the data) are mentioned only here, once.
- 2–3 exact dates, each with an action; name holidays.
- No conflict words involving a child under 12; no romance between members; no planets.

${contentRulesPrompt('en', { minorNames: facts.minorNames || [], group: true })}

${JSON_ONLY_EN}`;

  return { system, user: facts.text, schema: FAMILY_MONTH_SCHEMA, allowedDates: facts.dates };
}

// ---------------------------------------------------------------------------
// 3. Group table version (read aloud; length per §5)
// ---------------------------------------------------------------------------
function memberSummary(b, lang) {
  const lt = lang === 'lt';
  const mName = (m) => monthName(m, lang, 'nom');
  const L = [];
  L.push(lt ? `Amžius: sulauks ${ageGenitiveLT(b.age.age)}${b.age.round ? ' (jubiliejus)' : ''}, ${formatDate(b.age.birthday, 'lt')}. Grupė: ${b.age.band}.`
    : `Turns ${b.age.age}${b.age.round ? ' (milestone)' : ''} on ${formatDate(b.age.birthday, 'en')}. Band: ${b.age.band}.`);
  L.push(lt ? `Lytis: ${b.gender === 'f' ? 'moteris' : b.gender === 'm' ? 'vyras' : 'nežinoma'}.` : '');
  if (b.age.band !== 'infant') {
    L.push(`${lt ? 'Geriausi mėnesiai' : 'Best months'}: ${b.ranking.best_months.map(mName).join(', ')}; ${lt ? 'sunkiausias' : 'hardest'}: ${mName(b.ranking.worst_months[0])}.`);
    const top = [...b.periods].sort((x, y) => y.weight - x.weight).slice(0, 2);
    if (top.length) L.push(`${lt ? 'Metų temos' : 'Themes'}: ${top.map((p) => `${lt ? p.theme_lt : p.theme_en} (${formatDate(p.peaks[0] || p.start, lang)})`).join('; ')}.`);
    const bd = b.ranking.year_days?.best_day;
    if (bd) L.push(`${lt ? 'Geriausia metų diena' : 'Best day of the year'}: ${formatDate(bd, lang)}.`);
  }
  return L.filter(Boolean).join(' ');
}

export function groupTable({ lang = 'lt', members, groupName = null, year = REF_YEAR }) {
  const lt = lang === 'lt';
  const len = groupLengths(members.length);
  const W = len.wordsPerPerson;
  const minors = members.filter((b) => ['infant', 'child', 'teen'].includes(b.age.band)).map((b) => b.name);
  const peopleWords = W * members.length + len.introWords;

  const system = lt ? `Jūs rašote šeimos ar draugų grupės ${year} metų horoskopą, kuris bus skaitomas garsiai prie Kūčių stalo. Kiekvienas išgirs savo dalį, kiti klausysis – todėl tekstas gyvas, šmaikštus ir lengvai skaitomas balsu.

${LANGUAGE_LT}

STRUKTŪRA (JSON laukai)
- title – iki 8 žodžių${groupName ? ` (grupės pavadinimas: „${groupName}“)` : ''}.
- intro – apie ${len.introWords} žodžių: pasveikinkite visą stalą („Mieli…“) ir nusakykite bendrą metų nuotaiką. Be datų.
- members – po vieną įrašą kiekvienam, nurodyta tvarka:
  • headline – iki 10 žodžių (gali būti žaisminga „rolė“, pvz., „šeimos inžinierius“);
  • text – apie ${W} žodžių (±15 %): kreipinys vardu ir „jūs“, metų tema žmonių kalba, du ryškiausi mėnesiai, DAUGIAUSIA viena data, vienas žaismingas patarimas;
  • motto – iki 6 žodžių.
Visas tekstas – apie ${peopleWords} žodžių. Nė dviejų skaitinių nepradėkite vienodai ir nekartokite tų pačių vaizdų.
Planetų nėra. Mažyliui (iki 3 m.) – tik apie žaidimus, atradimus ir šypsenas; jokių pinigų, darbo ar meilės. Kūčių stalas be alkoholio – jokių taurių ar tostų; vietoje jų – kūčiukai, plotkelės, žvakės.

${contentRulesPrompt('lt', { minorNames: minors, group: true })}

${JSON_ONLY_LT}`
    : `You write a ${year} horoscope for a family or friends group, read aloud at a holiday table. Everyone hears their own part — keep it lively, witty and easy to read aloud.

${LANGUAGE_EN}

STRUCTURE (JSON fields)
- title – max 8 words${groupName ? ` (group name: "${groupName}")` : ''}.
- intro – about ${len.introWords} words: greet the table and set the shared mood. No dates.
- members – one item per person, in the given order:
  • headline – max 10 words (a playful "role" is fine);
  • text – about ${W} words (±15%): address by name, the year's theme in plain words, two standout months, AT MOST one date, one playful tip;
  • motto – max 6 words.
No planets. No two readings start the same way. For a baby: only play, discoveries and smiles.

${contentRulesPrompt('en', { minorNames: minors, group: true })}

${JSON_ONLY_EN}`;

  const blocks = members.map((b, i) => `### ${i + 1}. ${b.name}\n${memberSummary(b, lang)}`);
  const user = lt
    ? `Grupė: ${members.map((m) => m.name).join(', ')}.\n\n${blocks.join('\n\n')}`
    : `The group: ${members.map((m) => m.name).join(', ')}.\n\n${blocks.join('\n\n')}`;

  const allowed = new Set();
  for (const b of members) {
    allowed.add(b.age.birthday);
    b.periods.forEach((p) => { allowed.add(p.start); p.peaks.forEach((d) => allowed.add(d)); });
    Object.values(b.ranking?.year_days || {}).forEach((d) => d && allowed.add(d));
    b.months.forEach((m) => { if (m.best_day) allowed.add(m.best_day.date); });
  }
  return { system, user: user.replace(/ d\.\./g, ' d.'), schema: GROUP_TABLE_SCHEMA, lengths: len, allowedDates: [...allowed].filter(Boolean).sort() };
}

// ---------------------------------------------------------------------------
// 4. Pair connections (~35 words each; money/work/conflict/harmony/travel/support only)
// ---------------------------------------------------------------------------
export function pairConnections({ lang = 'lt', connections, count = connections.length, minorNames = [] }) {
  const lt = lang === 'lt';
  const clip = (d, lo) => (lo ? (d < `${REF_YEAR}-01-01` ? `${REF_YEAR}-01-01` : d) : (d > `${REF_YEAR}-12-31` ? `${REF_YEAR}-12-31` : d));
  const facts = connections.map((c) => {
    const T = PAIR_TOPICS[c.topic];
    if (!T) return null;
    const range = formatRange(clip(c.start, true), clip(c.end, false), lang);
    return lt ? `${c.a} ir ${c.b} – ${T.lt}, ${range}. Kryptis: ${T.hintLT}.` : `${c.a} and ${c.b} – ${T.en}, ${range}. Angle: ${T.hintEN}.`;
  }).filter(Boolean);

  const system = lt ? `Jūs rašote trumpus, žaismingus spėjimus, kaip ${REF_YEAR} metais klostysis ryšiai tarp šeimos ar draugų grupės narių. Juos skaitys garsiai prie Kūčių stalo.

${LANGUAGE_LT}

UŽDUOTIS
- Lygiai ${count} aprašai – po vieną kiekvienai pateiktai porai.
- Kiekvienas „text“ – apie 35 žodžius: vardai, laikotarpis (mėnesio tikslumu) ir vienas konkretus, šmaikštus patarimas. Būsimasis laikas.
- Temos – tik pinigai, darbai ir projektai, trintis arba sutarimas, kelionės, parama. „topic“ nukopijuokite iš duomenų.
- Trintis – su humoru ir aiškia išeitimi, be dramos ir kaltųjų. Planetų neminėkite.
- Apie porą – kaip apie komandą: jokios romantikos, flirto ar traukos, net jei tai sutuoktiniai.

${contentRulesPrompt('lt', { minorNames, group: true })}

${JSON_ONLY_LT}`
    : `You write short, playful predictions about how connections between members of a family or friends group will unfold in ${REF_YEAR}, read aloud at a holiday table.

${LANGUAGE_EN}

TASK
- Exactly ${count} texts – one per given pair. About 35 words each: names, the period (month level), one concrete witty tip. Future tense.
- Topics only: money, work and projects, friction or harmony, trips, support. Copy "topic" from the data. No planets.
- Friction with humour and a clear way out. No romance, even for couples.

${contentRulesPrompt('en', { minorNames, group: true })}

${JSON_ONLY_EN}`;

  const user = lt
    ? `Apskaičiuoti ryšiai:\n${facts.map((f) => `- ${f}`).join('\n')}`
    : `Computed connections:\n${facts.map((f) => `- ${f}`).join('\n')}`;

  const allowed = new Set();
  for (const c of connections) [c.start, c.end].forEach((d) => d && allowed.add(String(d).slice(0, 10)));
  return { system, user: user.replace(/ d\.\./g, ' d.'), schema: PAIR_CONNECTIONS_SCHEMA, allowedDates: [...allowed].sort() };
}

// ---------------------------------------------------------------------------
// 5. Superlatives (always positive, ~15 words each, everyone gets one)
// ---------------------------------------------------------------------------
export const SUPERLATIVE_METRICS = {
  most_lucky_days: { lt: (c) => `daugiausia laimingų dienų grupėje${c.value != null ? ` (${c.value})` : ''}`, en: (c) => `most lucky days in the group${c.value != null ? ` (${c.value})` : ''}` },
  strongest_month: { lt: (c) => `stipriausias mėnuo – ${monthName(c.month, 'lt')}`, en: (c) => `strongest month – ${monthName(c.month, 'en')}` },
  first_lucky_day: { lt: (c) => `pirmoji laiminga metų diena – ${formatDate(c.date, 'lt')}`, en: (c) => `first lucky day of the year – ${formatDate(c.date, 'en')}` },
  jupiter_boost: { lt: () => 'daugiausia sėkmės ir augimo ženklų', en: () => 'most signs of luck and growth' },
  most_travel: { lt: () => 'daugiausia kelionių ženklų', en: () => 'most travel signals' },
  most_change: { lt: () => 'daugiausia permainų ir naujų pradžių', en: () => 'most change and fresh starts' },
  money: { lt: () => 'palankiausi pinigų ženklai', en: () => 'best money signals' },
  career: { lt: () => 'stipriausi karjeros ženklai', en: () => 'strongest career signals' },
  harmony: { lt: () => 'daugiausia sutarimo su kitais grupės nariais', en: () => 'most harmony with the rest of the group' },
  support: { lt: () => 'dažniausiai bus kitų atrama', en: () => 'most often the others’ rock' },
  creativity: { lt: () => 'ryškiausia kūrybinė energija', en: () => 'brightest creative energy' },
  energy: { lt: () => 'daugiausia energijos ir drąsos', en: () => 'most energy and courage' },
  love: { lt: () => 'daugiausia meilės ženklų', en: () => 'most love signals', adultOnly: true },
  smiles: { lt: () => 'daugiausia šypsenų ir atradimų (mažylis)', en: () => 'most smiles and discoveries (the little one)' },
  family_warmth: { lt: () => 'daugiausia artimųjų šilumos ir svečių', en: () => 'most warmth from family and visitors' },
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

/** Rotating title examples, so every group does not get the same "Metų sėkmės magnetas". */
const TITLE_EXAMPLES_LT = ['„Šeimos kelionių kapitonė“', '„Ramybės ambasadorius“', '„Gerų žinių pasiuntinė“', '„Metų idėjų generatorius“',
  '„Namų šilumos sergėtoja“', '„Kantrybės čempionas“', '„Sumanymų architektė“', '„Šypsenų fabrikas“'];
function titleExamples(candidates) {
  let h = 0;
  for (const ch of candidates.map((c) => c.name).join('|')) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  const i = h % TITLE_EXAMPLES_LT.length;
  return `${TITLE_EXAMPLES_LT[i]}, ${TITLE_EXAMPLES_LT[(i + 3) % TITLE_EXAMPLES_LT.length]}`;
}

export function superlatives({ lang = 'lt', candidates, count, minorNames = [] }) {
  const lt = lang === 'lt';
  const minors = new Set(minorNames);
  const facts = candidates
    .map((c) => ({ c, f: superlativeFact(c, lang, c.under18 || minors.has(c.name)) }))
    .filter((x) => x.f)
    .map((x) => `- ${x.c.name}: ${x.f}`);

  const system = lt ? `Jūs sugalvojate šventinius „metų titulus“ šeimos ar draugų grupei – jie bus perskaityti prie Kūčių stalo ir turi visus pradžiuginti.

${LANGUAGE_LT}

UŽDUOTIS
- Lygiai ${count} titulai – po vieną KIEKVIENAM žmogui, niekas neturi likti be titulo.
- „title“ – iki 5 žodžių, DAIKTAVARDINĖ frazė (titulas, ne sakinys), pvz., ${titleExamples(candidates)}; šių pavyzdžių nekopijuokite; šmaikštus ir visada teigiamas. Giminę derinkite prie vardo; jei abejojate – nuo giminės nepriklausomas žodis.
- „text“ – apie 15 žodžių, BŪSIMUOJU laiku („bus“, „atneš“), remiantis pateiktu faktu; data ar skaičius – tik iš duomenų.
- Niekada neigiamų ar dviprasmiškų titulų; jokių užuominų apie amžių, svorį ar pinigų trūkumą.

${contentRulesPrompt('lt', { minorNames, group: true })}

${JSON_ONLY_LT}`
    : `You invent festive "titles of the year" for a family or friends group, read aloud at a holiday table; they must make everyone happy.

${LANGUAGE_EN}

TASK
- Exactly ${count} titles – one for EVERY person, nobody left out.
- "title" max 5 words, witty, always positive. "text" about 15 words in the FUTURE tense, from the given fact; dates or numbers only from the data.

${contentRulesPrompt('en', { minorNames, group: true })}

${JSON_ONLY_EN}`;

  const user = lt ? `Apskaičiuoti faktai titulams:\n${facts.join('\n')}` : `Computed facts for titles:\n${facts.join('\n')}`;
  const allowed = new Set();
  for (const c of candidates) [c.date, ...(c.dates || [])].forEach((d) => d && allowed.add(String(d).slice(0, 10)));
  return { system, user, schema: SUPERLATIVES_SCHEMA, allowedDates: [...allowed].sort() };
}

// ---------------------------------------------------------------------------
// 6. LT editor pass (second call): fix language + automated findings, same schema
// ---------------------------------------------------------------------------
/**
 * @param {{lang?:string, data:object, findings:object[], schema:object, brief?:string}} args
 */
export function editorPass({ lang = 'lt', data, findings = [], schema, brief = '' }) {
  const list = findings
    .filter((f) => !['repetition'].includes(f.rule) || findings.length < 40)
    .slice(0, 60)
    .map((f) => `- [${f.severity === 'error' ? 'KLAIDA' : 'pastaba'}] ${f.rule}${f.match ? ` „${f.match}“` : ''}: ${f.detail}${f.sentence ? ` — sakinys: „${String(f.sentence).slice(0, 200)}“` : ''}`)
    .join('\n');
  const system = `Jūs – patyrusi lietuvių kalbos redaktorė, redaguojanti populiaraus žurnalo horoskopus. Gaunate jau parašytą metų horoskopą (JSON) ir automatinių patikrų pastabas. Jūsų darbas – grąžinti TĄ PATĮ JSON, pataisytą:

1. Ištaisykite VISAS pažymėtas KLAIDAS ir, kur pagrįsta, pastabas (pvz., kartojimus, vertalus, per daug datų, nukopijuotas pavyzdžių eilutes).
2. Ištaisykite gramatiką: linksnius, giminę ir skaičių (derinkite pagal žmogaus lytį), skaitvardžius, skyrybą (kablelius prieš šalutinius sakinius, brūkšnius su tarpais).
3. Pašalinkite vertalus ir kanceliarizmus; tekstas turi skambėti natūraliai lietuviškai. Kreipinys – „jūs“, laikas – būsimasis.
4. Nekeiskite faktų: datų, mėnesių, vardų, amžiaus, laikotarpių, planetų, mėnesių vertinimų („lemtingas“, „įtemptas“, „ramus“) ir teiginių „vienas geriausių / sunkiausių“. Nekeiskite atsargių formuluočių į tvirtas („gali atnešti“ lieka „gali atnešti“, „turėtų“ lieka „turėtų“); natūralios tariamosios formos („nei norėtumėte“) – taisyklingos. Nekeiskite stiliaus ten, kur nėra klaidos: jūsų darbas – klaidos, ne perrašymas. Neišgalvokite naujų datų. Laukai „date“, „key“, „group“, „month“ lieka nepakeisti.
5. Nekeiskite struktūros ir apimties daugiau nei reikia (ilgis ±10 %). Nepridėkite naujų temų.
6. Jei sakinys kartojasi ar per dažnai kartojasi tas pats posakis ar įspėjimas – perrašykite kitaip, išlaikydami prasmę.
8. Dažnos klaidos – taisykite: „sutarkite tai“ → „susitarkite dėl to“; „dosnus + kilm./naud.“ → „dosnus + įnag.“ (dosnus progomis); „[kam] … pareikalaus“ → „iš [ko] … pareikalaus“; „pro kiekvienas“ su daugiskaitiniu daiktavardžiu → „pro visas“; „šiuo metu“ su būsimuoju laiku → „tuo metu“; „metų bandymas“ → „išbandymas“; „kurių pasigesite“ (apie išlaidas) → „dėl kurių gailėsitės“; „pasėti daigai“ → „pasėtos sėklos“; „rutina“ → „režimas“; skaitmenys cikluose → žodžiais.
7. Pastabos „spelling“ – žodis nežinomas žodynui: kiekvieną patikrinkite; jei tai klaida ar netaisyklinga forma (pvz., „trečieji“ → „tretieji“), būtinai pataisykite; jei taisyklingas – palikite. Tikrinkite ir kreipinio derinimą: „jūs“ vienam žmogui – „jums pačiam / pačiai“, ne „patiems“. „tu_form“ ir „motto_person“ – pakeiskite į „jūs“ formas (-site, -kite). „conditional“ – tariamąją nuosaką pakeiskite būsimuoju laiku („seksis“). „idiom_not_assigned“ – posakį išmeskite arba pakeiskite duotuoju (POSAKIS). „gender_agreement“ – formą suderinkite su skaitytojo lytimi (vyrui „žinodamas, pavargęs, atsargus“, moteriai „žinodama, pavargusi, atsargi“); jei lytis nežinoma – perrašykite sakinį be giminės formų. „infant_headline“ – antraštę perrašykite trečiuoju asmeniu apie mažylį, skirtą tėvams (be kreipinio į vaiką). „holiday_trip“ – per Kūčias, Kalėdas, Naujuosius ir Velykas šeima būna namie: kelionę ar išvykimą pakeiskite laiku kartu namuose. „month_repetition“ – pasakykite kitaip arba praleiskite.

${LANGUAGE_LT}

Atsakykite tik pataisytu JSON objektu pagal tą pačią schemą.`;
  const user = `AUTOMATINIŲ PATIKRŲ PASTABOS:\n${list || '- (nėra)'}\n\nDUOMENŲ SANTRAUKA (faktams tikrinti, nekeisti):\n${String(brief).slice(0, 6000)}\n\nTEKSTAS (JSON):\n${JSON.stringify(data)}`;
  return { system, user, schema };
}
