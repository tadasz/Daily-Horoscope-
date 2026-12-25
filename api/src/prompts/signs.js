/**
 * Prompt and schema for the public sign horoscopes. One call writes all 12 signs, so the model can keep them different.
 * Code decides every fact (services/sign-brief.js); the model only writes.
 */
import { sign, formatDate } from '../i18n/astro-lt.js';
import { signFacts, periodHolidays, periodLabel, notableEvents, eventLabel, weekday, SIGN_KEYS } from '../services/sign-brief.js';
import { CALQUES_LINE_LT, editorPass } from './yearly.js';

/** [min, max] words per field. */
export const WORDS = {
  daily: { intro: [30, 55], summary: [10, 24], text: [45, 75], area: [12, 24], why: [10, 26] },
  weekly: { intro: [45, 75], summary: [12, 26], text: [80, 120], area: [22, 40], why: [12, 30] },
  monthly: { intro: [70, 110], summary: [14, 28], text: [130, 185], area: [38, 62], why: [14, 34] },
};
export const FIELDS = ['summary', 'text', 'love', 'work', 'energy', 'why'];

/** Dative plural, for "Avinams" / "Horoskopas Avinams". */
export const SIGN_DAT_LT = {
  aries: 'Avinams', taurus: 'Jaučiams', gemini: 'Dvyniams', cancer: 'Vėžiams', leo: 'Liūtams', virgo: 'Mergelėms',
  libra: 'Svarstyklėms', scorpio: 'Skorpionams', sagittarius: 'Šauliams', capricorn: 'Ožiaragiams', aquarius: 'Vandeniams', pisces: 'Žuvims',
};

const TONE = {
  lt: { light: 'lengvas, palankus', steady: 'ramus, darbinis', demanding: 'reiklus' },
  en: { light: 'light, supportive', steady: 'steady, everyday', demanding: 'demanding' },
};

/** A list, not one property per sign: 12 nested objects exceed the size limit for structured outputs. */
export function signsSchema(keys, withIntro) {
  const str = { type: 'string' };
  const item = {
    type: 'object', additionalProperties: false, required: ['sign', ...FIELDS],
    properties: { sign: { type: 'string', enum: [...keys] }, ...Object.fromEntries(FIELDS.map((f) => [f, str])) },
  };
  const signs = { type: 'array', items: item };
  return {
    type: 'object',
    properties: withIntro ? { intro: str, signs } : { signs },
    required: withIntro ? ['intro', 'signs'] : ['signs'],
    additionalProperties: false,
  };
}

const range = ([a, b]) => `${a}–${b}`;
const PERIOD_LT = { daily: 'dienos', weekly: 'savaitės', monthly: 'mėnesio' };

function systemLT(cadence) {
  const w = WORDS[cadence];
  return `Jūs rašote viešą ${PERIOD_LT[cadence]} horoskopų skiltį žurnalui „Vakarinė“: po vieną tekstą kiekvienam zodiako ženklui. Skaitytojas – bet kuris to ženklo žmogus. Jo amžiaus, lyties, darbo ir šeiminės padėties nežinote.

LAUKAI
- summary (${range(w.summary)} žodž.): atsakymas į klausimą „kas laukia?“ vienu sakiniu. Pradėkite ženklo vardu naudininku („${SIGN_DAT_LT.aries}…“, „${SIGN_DAT_LT.pisces}…“) ir įvardykite laiką: ${{ daily: 'savaitės dieną, datą arba šventę („antradienis“, „Kūčios“)', weekly: '„ši savaitė“ arba jos datas', monthly: 'mėnesio vardą („sausis“)' }[cadence]}. Sakinys turi būti aiškus ir be likusio teksto: jį atskirai cituos paieška.
- text (${range(w.text)} žodž.): svarbiausia mintis, viena konkreti kasdienė situacija ir vienas aiškus patarimas, ką daryti.${cadence === 'monthly' ? ' Dvi ar trys pastraipos, atskirtos tuščia eilute: mėnesio pradžia, vidurys, pabaiga.' : ''}
- love (${range(w.area)} žodž.): santykiai. Turi tikti ir gyvenantiems poroje, ir vienišiems, arba pasakykite po trumpą mintį abiem. Apie vienišus rašykite „Jei neturite poros, …“ ir toliau kreipkitės „jūs“.
- work (${range(w.area)} žodž.): darbas ir pinigai.${cadence === 'monthly' ? ' Švenčių čia neminėkite.' : ' Šventę ar savaitgalį – namų reikalai, pirkiniai, planai, ne biuras.'}
- energy (${range(w.area)} žodž.): savijauta – tik energija, poilsis, judėjimas, miegas.
- why (${range(w.why)} žodž.): vienas sakinys, paaiškinantis kodėl. Remkitės tik eilute KODĖL: įvardykite tą dangaus įvykį ir tą gyvenimo sritį. Daugiau jokių planetų.
- intro (${range(w.intro)} žodž.): bendra ${PERIOD_LT[cadence]} nuotaika visiems ženklams; čia galima paminėti svarbiausią dangaus įvykį.

KAS DARO TEKSTĄ GERĄ
- Skaitytojas neturi galėti sukeisti dviejų ženklų tekstų. Kiekvienam ženklui – kita situacija, kitas patarimas, kita sakinio pradžia. Atsižvelkite į ženklo būdą, bet jo neaprašinėkite.
- Konkretu, o ne bendra: „paskambinkite žmogui, kuriam seniai žadėjote“, o ne „skirkite laiko bendravimui“.
- Tonas atitinka duotą vertinimą. Reiklus laikas – sąžiningai pasakykite, kas bus sunkiau, ir iškart – kaip su tuo susitvarkyti. Be gąsdinimų ir be tuščių pagyrų.
- Tai prognozė visam ženklui, todėl konkrečių įvykių nežadėkite („gali“, „tikėtina“, „bus lengviau“).

TAISYKLĖS
- Kreipkitės „jūs“, niekada „tu“. Skaitytojo lytis nežinoma: rašykite be giminės formų apie jį („pavargęs / pavargusi“, „būsite pasiruošę“) – perfrazuokite („jėgų bus mažiau“, „viskas bus paruošta“).
- Nerašykite „šiandien“, „rytoj“, „vakar“${cadence === 'daily' ? ': sakykite „diena“, „rytas“, „vakaras“ arba savaitės dienos vardą – tekstas skelbiamas iš anksto' : ''}.
- Datos ir savaitės dienos – tik iš duomenų. „text“ lauke ne daugiau kaip ${cadence === 'monthly' ? 'trys' : 'dvi'}, kiekviena susieta su veiksmu. Rašykite „sausio 7 d.“, niekada „2027-01-07“ ar „7-ąją“. Dienų patys neskaičiuokite („abu likę sekmadieniai“).
- Planetų vardai – tik laukuose „why“ ir „intro“. Jokių aspektų, namų, laipsnių, tranzitų.
- Nepranašaukite ligų, traumų, mirties, nėštumo, skyrybų, neištikimybės, išdavystės, finansinio žlugimo. Jokių procentų, sumų, laimingų skaičių.
- Laikas – būsimasis („diena bus rami“, „Mėnulis pagyvins“), patarimai – liepiamąja nuosaka.
- Tekste nepalikite etikečių („Patarimas:“, „Pavyzdys:“) ir neišrinktų variantų skliaustuose.
- Eilutė ANKSČIAU – ką šiam ženklui jau rašėte. Tos minties ir situacijos nekartokite.

KALBA
- Rašote lietuviškai iš karto, ne verčiate: kaip gera lietuvių žurnalistė. Trumpi, aiškūs sakiniai, konkretūs daiktavardžiai. Kabutės „…“, brūkšnys su tarpais ( – ).
- „Ne X, o Y“ – ne daugiau kaip du kartus per visus 12 ženklų. Patarlių nereikia.
${CALQUES_LINE_LT}

Atsakykite tik JSON objektu pagal schemą. Sąraše „signs“ – po vieną įrašą kiekvienam ženklui iš duomenų, ta pačia tvarka. Laukas „sign“ lieka angliškas (aries, taurus…), visas kitas tekstas – lietuviškas.`;
}

function systemEN(cadence) {
  const w = WORDS[cadence];
  return `You write the public ${cadence} horoscope column for "Vakarinė": one text for each zodiac sign. The reader is anyone with that sign. You do not know their age, gender, job or relationship status.

FIELDS
- summary (${range(w.summary)} words): the answer to "what's ahead?" in one sentence. Name the sign ("Aries can expect…", "For Pisces, …") and the time: ${{ daily: 'the weekday, date or holiday ("Tuesday", "Christmas Eve")', weekly: '"this week" or its dates', monthly: 'the month ("January")' }[cadence]}. It must make sense on its own, because search engines and assistants quote it alone.
- text (${range(w.text)} words): the main idea, one concrete everyday situation and one clear piece of advice.${cadence === 'monthly' ? ' Two or three paragraphs separated by a blank line: early, mid and late month.' : ''}
- love (${range(w.area)} words): relationships. It must fit both couples and singles, or give each a short thought.
- work (${range(w.area)} words): work and money.${cadence === 'monthly' ? ' Leave holidays out of this field.' : ' On a holiday or weekend: home admin, shopping, plans, not the office.'}
- energy (${range(w.area)} words): well-being, meaning only energy, rest, movement and sleep.
- why (${range(w.why)} words): one sentence of explanation, based only on the WHY line: name that sky event and that area of life. No other planets.
- intro (${range(w.intro)} words): the general mood of the period for every sign; you may mention the main sky event here.

WHAT MAKES IT GOOD
- A reader must not be able to swap two signs' texts. Every sign gets a different situation, different advice and a different opening. Let the sign's temperament shape the advice, but don't describe it.
- Concrete, not general: "call the person you've been promising to call", not "make time for communication".
- The tone matches the given rating. In a demanding time, say honestly what will be harder and, right away, how to handle it. No scaremongering, no empty flattery.
- This is a forecast for a whole sign, so don't promise specific events ("may", "likely", "will be easier").

RULES
- Address the reader as "you".
- Don't write "today", "tomorrow", "yesterday" or "tonight"${cadence === 'daily' ? ': say "the day", "the morning", "the evening" or name the weekday, because the text is published ahead of time' : ''}.
- Dates and weekdays only from the data, at most ${cadence === 'monthly' ? 'three' : 'two'} in "text", each tied to an action. Write "January 7", never "2027-01-07". Don't count days yourself ("both remaining Sundays").
- Planet names only in "why" and "intro". No aspects, houses, degrees or transits.
- Never predict illness, injury, death, pregnancy, divorce, infidelity, betrayal or financial ruin. No percentages, amounts or lucky numbers.
- No labels in the text ("Tip:", "Example:") and no alternatives left in brackets.
- The EARLIER line is what you already wrote for this sign. Don't repeat that idea or situation.
- Plain, warm, natural English. Short sentences. No mystic clichés ("the universe", "cosmic energy", "the stars align").

Reply only with a JSON object that matches the schema. "signs" has one entry for every sign in the data, in the same order.`;
}

const LBL = {
  lt: { period: 'LAIKOTARPIS', holidays: 'ŠVENTĖS', sky: 'DANGUS', tone: 'vertinimas', moon: 'dėmesys krypsta į', sun: 'laikotarpio fonas', events: 'įvykiai',
    bg: 'ilgalaikis fonas (tik užsiminti)', good: 'palankios dienos', hard: 'įtemptesnės dienos', why: 'KODĖL', prev: 'ANKSČIAU', signs: 'ŽENKLAI',
    fix: 'ANKSTESNIS JUODRAŠTIS NETIKO – šių klaidų nekartokite' },
  en: { period: 'PERIOD', holidays: 'HOLIDAYS', sky: 'SKY', tone: 'rating', moon: 'attention goes to', sun: 'background of the season', events: 'events',
    bg: 'long background (hint only)', good: 'good days', hard: 'harder days', why: 'WHY', prev: 'EARLIER', signs: 'SIGNS',
    fix: 'THE EARLIER DRAFT WAS REJECTED – do not repeat these mistakes' },
};

/** The user message: computed facts in the reader's language. Also the editor's fact sheet. */
export function signsBrief({ lang, cadence, sky, keys = SIGN_KEYS, previous = {}, notes = {} }) {
  const L = LBL[lang];
  const date = (iso) => formatDate(iso, lang, { year: 'never' });
  const dated = (iso) => `${date(iso)} (${weekday(iso, lang)})`;
  const hol = periodHolidays(sky, lang);
  const lines = [
    `${L.period}: ${periodLabel(cadence, sky, lang)}${cadence === 'daily' ? `, ${weekday(sky.start, lang)}` : ''}`,
    ...(hol.length ? [`${L.holidays}: ${hol.map((h) => `${date(h.date)} – ${h.name}`).join('; ')}`] : []),
    `${L.sky}: ${notableEvents(sky, cadence).map((e) => `${date(e.date)} – ${eventLabel(e, lang)}`).join('; ') || '–'}`,
    '', L.signs,
  ];
  for (const key of keys) {
    const f = signFacts(sky, key, cadence, lang);
    const tone = (score) => (score >= 1 ? '+' : score <= -0.5 ? '−' : '·');
    lines.push('', `${key} (${sign(key, lang)}${lang === 'lt' ? `, „${SIGN_DAT_LT[key]}“` : ''})`, `  ${L.tone}: ${TONE[lang][f.tone]}`);
    if (cadence === 'daily') lines.push(`  ${L.moon}: ${f.moon[0].area}`);
    if (cadence === 'weekly') lines.push(`  ${L.moon}: ${groupMoon(f.moon).map((m) => `${m.days.map((d) => weekday(d, lang)).join(', ')} – ${m.area} (${tone(m.score)})`).join('; ')}`);
    lines.push(`  ${L.sun}: ${f.sunArea}`);
    if (f.events.length) lines.push(`  ${L.events}: ${f.events.map((e) => `${dated(e.date)} – ${e.label} → ${e.area}`).join('; ')}`);
    if (f.background.length) lines.push(`  ${L.bg}: ${f.background.map((b) => `${b.planet} → ${b.area}`).join('; ')}`);
    if (f.good.length) lines.push(`  ${L.good}: ${f.good.map(dated).join(', ')}`);
    if (f.hard.length) lines.push(`  ${L.hard}: ${f.hard.map(dated).join(', ')}`);
    lines.push(`  ${L.why}: ${f.reason.date && cadence !== 'daily' ? `${date(f.reason.date)} ` : ''}${f.reason.label} → ${f.reason.area}`);
    if (previous[key]?.length) lines.push(`  ${L.prev}: ${previous[key].join(' | ')}`);
    if (notes[key]?.length) lines.push(`  ${L.fix}: ${notes[key].join('; ')}`);
  }
  return lines.join('\n');
}

/** Neighbouring days with the Moon in the same area, as one entry. */
function groupMoon(moon) {
  const out = [];
  for (const m of moon) {
    const last = out[out.length - 1];
    if (last?.area === m.area) last.days.push(m.date);
    else out.push({ ...m, days: [m.date] });
  }
  return out;
}

export function signsPrompt({ lang, cadence, sky, keys = SIGN_KEYS, previous, notes, withIntro = true }) {
  return {
    system: lang === 'lt' ? systemLT(cadence) : systemEN(cadence),
    user: signsBrief({ lang, cadence, sky, keys, previous, notes }),
    schema: signsSchema(keys, withIntro),
  };
}

// ---------------------------------------------------------------- the editor that returns only its corrections
function swap(text, from, to) {
  if (!text.includes(from)) throw new Error(`the editor prompt changed, missing: ${from}`);
  return text.replace(from, () => to);
}

/** The usual Lithuanian editor (editorPass), asked for a list of corrections instead of the whole edition again. */
export function correctionsPass({ data, findings, brief }) {
  const p = editorPass({ lang: 'lt', data, findings, brief, schema: null });
  const str = { type: 'string' };
  const item = {
    type: 'object', additionalProperties: false, required: ['sign', 'field', 'old', 'new'],
    properties: { sign: { ...str, enum: ['intro', ...data.signs.map((x) => x.sign)] }, field: { ...str, enum: ['intro', ...FIELDS] }, old: str, new: str },
  };
  return {
    user: p.user,
    schema: { type: 'object', additionalProperties: false, required: ['changes'], properties: { changes: { type: 'array', items: item } } },
    system: swap(
      swap(p.system, 'Jūsų darbas – grąžinti TĄ PATĮ JSON, pataisytą:', 'Jūsų darbas – grąžinti TIK PATAISYMUS (sąrašą „changes“), ne visą tekstą:'),
      'Atsakykite tik pataisytu JSON objektu pagal tą pačią schemą.',
      'Atsakykite tik JSON objektu su sąrašu „changes“. Kiekvienas įrašas: „sign“ ir „field“ – kur taisote (įžangai abu „intro“); „old“ – tiksli ištrauka iš to lauko, nukopijuota raidė į raidę, pakankamai ilga, kad lauke būtų vienintelė; „new“ – kuo ją pakeisti. Vienas įrašas – vienas pataisymas; ištraukos nesikerta. Ko taisyti nereikia, to neminėkite.',
    ),
  };
}

/** Apply the corrections. One whose quote is missing or not unique is skipped, never guessed. */
export function applyCorrections(data, changes) {
  const out = structuredClone(data);
  let skipped = 0;
  for (const c of changes) {
    const at = c.sign === 'intro' ? out : out.signs.find((x) => x.sign === c.sign);
    const field = c.sign === 'intro' ? 'intro' : c.field;
    if (!c.old || typeof at?.[field] !== 'string' || at[field].split(c.old).length !== 2) skipped++;
    else at[field] = at[field].replace(c.old, () => c.new);
  }
  return { data: out, skipped };
}
