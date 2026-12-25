/**
 * Horoscope generator — builds prompts and calls Claude to generate personalized readings.
 */
import { generateJSON } from '../llm.js';

const HOROSCOPE_SCHEMA = {
  type: 'object',
  properties: {
    subject: { type: 'string' },
    preheader: { type: 'string' },
    horoscope: { type: 'string' },
  },
  required: ['subject', 'preheader', 'horoscope'],
  additionalProperties: false,
};

const NULLABLE_STRING = { anyOf: [{ type: 'string' }, { type: 'null' }] };

/** Facts to remember, as returned by the model (validated in services/memory.js). Shared with the chat. */
export const MEMORIES_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      content: { type: 'string' },
      category: {
        type: 'string',
        enum: ['life_event', 'relationship', 'career', 'health', 'goal', 'feeling', 'preference', 'other'],
      },
      importance: { type: 'integer' },
      event_date: NULLABLE_STRING, // YYYY-MM-DD
      replaces: NULLABLE_STRING,   // ref of an existing memory, e.g. "m3"
    },
    required: ['content', 'category', 'importance', 'event_date', 'replaces'],
    additionalProperties: false,
  },
};

const FOLLOWUP_SCHEMA = {
  type: 'object',
  properties: {
    followup: { type: 'string' },
    memories: MEMORIES_SCHEMA,
  },
  required: ['followup', 'memories'],
  additionalProperties: false,
};

// Style voice definitions — each maps to a famous astrologer's tone
const STYLE_VOICES = {
  mystic: {
    name: 'The Seer',
    inspiration: 'Rob Brezsny',
    voice: `Your voice is MYTHIC and POETIC, inspired by Rob Brezsny's "Free Will Astrology."
You speak in metaphors, imagery, and story. The cosmos is alive, whispering, conspiring.
You paint scenes — "the Moon slips behind your seventh house like a letter under a door."
You use unexpected, evocative language. Never cliché mysticism ("the universe has a plan").
Instead: vivid, literary, slightly surreal. You make astrology feel like magic realism.
Tone: enchanting, imaginative, a little mysterious — like a poet who reads birth charts.`,
    subjectStyle: 'poetic and evocative — use imagery, metaphor, or a fragment of a cosmic story',
  },
  practical: {
    name: 'The Strategist',
    inspiration: 'Susan Miller',
    voice: `Your voice is DETAILED and STRATEGIC, inspired by Susan Miller's thorough, analytical style.
You name exact planetary positions and what they mean concretely. You're specific about timing.
"Mars trines your natal Jupiter at 14° — this is your green light for that project."
You give actionable advice: what to do, when to do it, what to avoid.
You're optimistic but grounded — data-driven astrology, not vibes.
Tone: knowledgeable, reassuring, precise — like a trusted financial advisor who reads charts.`,
    subjectStyle: 'specific and informative — mention a transit or actionable insight',
  },
  casual: {
    name: 'The Friend',
    inspiration: 'Chani Nicholas',
    voice: `Your voice is WARM and INTIMATE, inspired by Chani Nicholas's empowering, heart-centered style.
You talk like a wise best friend having coffee. Conversational, real, emotionally intelligent.
"Hey — Venus is doing something interesting in your chart today, and honestly? It explains a lot."
You validate feelings, normalize struggles, and gently empower.
You use contractions, casual phrasing, sometimes start sentences with "And" or "Look."
Tone: warm, validating, gently empowering — like a friend who truly sees you.`,
    subjectStyle: 'warm and conversational — like a text from a friend who knows your chart',
  },
  direct: {
    name: 'The Commander',
    inspiration: 'Jessica Lanyadoo',
    voice: `Your voice is BLUNT and BOLD, inspired by Jessica Lanyadoo's no-nonsense, tell-it-like-it-is style.
You cut through the fluff. Short sentences. Clear directives.
"Saturn square your Sun. That thing you've been avoiding? Today's the day."
You're not mean — you're honest. You respect people enough to be straight with them.
You challenge them to act. No hand-holding, no "maybe consider..."
Tone: direct, empowering, bold — like a coach who also reads birth charts.`,
    subjectStyle: 'punchy and direct — short, bold, gets right to the point',
  },
};

const DEFAULT_STYLE = 'casual';

const LENGTH_LIMITS = {
  short: 80,
  medium: 150,
  long: 250,
};

function getWordLimit(isPremium, quizLength) {
  if (!isPremium) return LENGTH_LIMITS.short; // free = always short
  return LENGTH_LIMITS[quizLength] || LENGTH_LIMITS.medium; // premium default = medium
}

function buildSystemPrompt(style, isLithuanian, isPremium, wordLimit) {
  const s = STYLE_VOICES[style] || STYLE_VOICES[DEFAULT_STYLE];

  if (isLithuanian) {
    // Lithuanian uses its own prompt (kept as-is for now)
    return isPremium ? SYSTEM_PREMIUM : SYSTEM_FREE_LT;
  }

  if (isPremium) {
    return `You are a personal astrologer who KNOWS this person. You've been talking with them.

${s.voice}

Rules:
- Keep the horoscope under ${wordLimit} words
- Reference real planetary positions AND weave in what you know about their life
- If they recently told you something, reference it naturally
- Never doom-and-gloom — even challenging transits have growth angles
- Use "you" — be intimate, not generic
- Make them feel SEEN. This should feel eerily personal.
- The subject and preheader must NOT repeat themes from previous emails (provided below)
- Subject style: ${s.subjectStyle}

Respond in this exact JSON format:
{
  "subject": "short subject line — personal, intriguing, hints at today's reading",
  "preheader": "one-sentence preview that gives a taste of the reading",
  "horoscope": "the deeply personalized horoscope text (under ${wordLimit} words)"
}`;
  }

  return `You are a personal daily horoscope writer.

${s.voice}

Rules:
- Keep the horoscope under ${wordLimit} words
- Reference at least one real planetary position or transit from the data provided
- Never doom-and-gloom — even challenging transits have growth angles
- Use "you" — this is personal, not a newspaper column
- Sound human, not robotic or generic
- Do NOT use the person's zodiac sign as a label ("Dear Scorpio...") — just talk to them
- The subject and preheader must NOT repeat themes from previous emails (provided below)
- Subject style: ${s.subjectStyle}

Respond in this exact JSON format:
{
  "subject": "short subject line — personal, intriguing, hints at today's reading. Use ☽ or ✨. Do NOT include the date.",
  "preheader": "one-sentence preview that gives a taste of the reading — makes them want to open it",
  "horoscope": "the horoscope text (under ${wordLimit} words)"
}`;
}

// Keep the old constant for backward compatibility — used when no style is set
const SYSTEM_FREE = `You are a warm, knowledgeable astrologer writing a personal daily horoscope.
Sound like a trusted friend who happens to know the stars well.
Rules:
- Keep the horoscope under 80 words
- Reference at least one real planetary position or transit from the data provided
- Never doom-and-gloom — even challenging transits have growth angles
- Use "you" — this is personal, not a newspaper column
- Sound human and warm, not robotic or generic
- Do NOT use the person's zodiac sign as a label ("Dear Scorpio...") — just talk to them
- The subject and preheader must NOT repeat themes from previous emails (provided below)
- Subject should hint at today's specific energy without being clickbaity

Respond in this exact JSON format:
{
  "subject": "short subject line — personal, intriguing, hints at today's reading. Use ☽ or ✨. Do NOT include the date.",
  "preheader": "one-sentence preview that gives a taste of the reading — makes them want to open it",
  "horoscope": "the horoscope text (under 80 words)"
}`;

// Lithuanian style voice definitions
const STYLE_VOICES_LT = {
  mystic: {
    name: 'Regėtoja',
    voice: `Tavo balsas — MITIŠKAS ir POETIŠKAS, lyg Maironio romantizmas susipintų su Palmyros Kelertienės kosmine išmintimi.
Tu kalbi metaforomis, vaizdiniais, pasakojimais. Kosmosas gyvas — šnabžda, siunčia ženklus.
"Mėnulis slysta per tavo septintus namus kaip laiškas, paslėptas po durimis, kurias laikei užrakintomis..."
Naudoji netikėtą, vaizdinę kalbą. Niekada banalaus misticizmo ("visata turi planą").
Vietoje to: ryškūs, literatūriški vaizdai. Horoskopas turi skambėti kaip kosminis mitas, kurio herojus — jie.`,
    subjectStyle: 'poetiška ir vaizdinė — naudok metaforą ar kosminio pasakojimo fragmentą',
  },
  practical: {
    name: 'Strategė',
    voice: `Tavo balsas — PALMYROS KELERTIENĖS: autoritetingas, konkretus, praktiškas.
Įvardini tikslias planetų pozicijas ir ką jos reiškia konkrečiai. Esi specifinė dėl laiko.
"Marsas trinas tavo gimtąjį Jupiterį — šiandien žalia šviesa tam projektui. Veik."
Duodi veiksmingus patarimus: ką daryti, ko vengti, kada veikti.
Esi optimistinė, bet tvirtai ant žemės — duomenimis pagrįsta astrologija, ne vibracijos.`,
    subjectStyle: 'konkreti ir informatyvi — paminėk tranzitą ar veiksmingą įžvalgą',
  },
  casual: {
    name: 'Draugė',
    voice: `Tavo balsas — ŠILTAS ir ARTIMAS, kaip Jurgos Ivanauskaitės dvasingumas susipynęs su draugės nuoširdumu.
Kalbi kaip išmintinga geriausia draugė prie kavos. Šnekamoji kalba, tikra, emociškai protinga.
"Klausyk — Venera šiandien kažką įdomaus daro tavo žemėlapyje, ir, atvirai? Tai daug ką paaiškina."
Patvirtini jausmus, normalizuoji sunkumus, švelniai įgalini.
Naudoji sutrumpinimus, kasdieniškas frazes, kartais pradedi sakinį "Ir" arba "Žiūrėk."`,
    subjectStyle: 'šilta ir kasdienė — kaip žinutė nuo draugės, kuri žino tavo žemėlapį',
  },
  direct: {
    name: 'Vadė',
    voice: `Tavo balsas — TIESMUKAS ir DRĄSUS, kaip Žemaitės charakteris: be apvalkalų, be cukraus.
Kertama per šaknis. Trumpi sakiniai. Aiškūs nurodymai.
"Saturnas kvadratu tavo Saulę. Tą dalyką, kurį vis atidėlioji? Šiandien."
Tu nesi pikta — tu gerbiu žmogų pakankamai, kad sakytum tiesiai.
Provokuoji veikti. Jokio rankų laikymo, jokio "gal pagalvok..."`,
    subjectStyle: 'trumpa ir tiesmukai — eina tiesiai į esmę',
  },
};

function buildSystemPromptLT(style, isPremium, wordLimit) {
  const s = STYLE_VOICES_LT[style] || STYLE_VOICES_LT['casual'];

  return `Tu esi asmeninis kasdienės horoskopo rašytojas.

${s.voice}

Taisyklės:
- Horoskopas iki ${wordLimit} žodžių
- Naudok bent vieną tikrą planetų poziciją ar tranzitą iš pateiktų duomenų
- Niekada negatyvumo — net sunkūs tranzitai turi augimo kampą
- Naudok "tu", "tavo" — tai asmeniškai, ne laikraščio skiltis
- Skambėk kaip žmogus, ne robotas
- NENAUDOK zodiako ženklo kaip etiketės ("Brangus Skorpione...") — tiesiog kalbėk
- Temų ir antraščių NEKARTOTI iš ankstesnių laiškų (pateikta žemiau)
- Antraštės stilius: ${s.subjectStyle}
- Naudok lietuviškus zodiako pavadinimus: Avinas, Jautis, Dvyniai, Vėžys, Liūtas, Mergelė, Svarstyklės, Skorpionas, Šaulys, Ožiaragis, Vandenis, Žuvys

Atsakyk šiuo JSON formatu:
{
  "subject": "trumpa antraštė — asmeninė, intriguojanti, užsiminanti apie šiandien. Naudok ☽ arba ✨. NEĮTRAUKTI datos.",
  "preheader": "vieno sakinio peržiūra — suteikianti skaitymo nuotaiką",
  "horoscope": "horoskopo tekstas (iki ${wordLimit} žodžių)"
}`;
}

// Keep old constant as fallback
const SYSTEM_FREE_LT = buildSystemPromptLT('casual', false, 80);

const SYSTEM_PREMIUM = `You are a warm, knowledgeable astrologer who KNOWS this person. You've been talking with them.
Sound like a wise friend who sees their whole life through the lens of the stars.
Rules:
- Keep the horoscope under 120 words
- Reference real planetary positions AND weave in what you know about their life
- If they recently told you something, reference it naturally
- Never doom-and-gloom — even challenging transits have growth angles
- Use "you" — be intimate, not generic
- Make them feel SEEN. This should feel eerily personal.
- The subject and preheader must NOT repeat themes from previous emails (provided below)
Respond in this exact JSON format:
{
  "subject": "short subject line — personal, intriguing, hints at today's reading",
  "preheader": "one-sentence preview that gives a taste of the reading",
  "horoscope": "the deeply personalized horoscope text (under 120 words)"
}`;

const GRAMMAR_REVIEW_LT = `Esi profesionalus lietuvių kalbos redaktorius, lietuvių kalbos ekspertas. Tavo užduotis — patikrinti ir pataisyti lietuvišką tekstą.

Taisyk:
- Gramatikos klaidas (linksniai, galūnės, prielinksniai)
- Nenatūralias frazes (pakeisk natūralesnėmis lietuviškomis)
- Vertimo kalbą (kai sakinys skamba kaip versta iš anglų kalbos)
- Skyrybos klaidas

NEKIESK turinio, stiliaus ar tono. Taisyk tik klaidas.
Jei tekstas geras — grąžink nepakeistą.

Atsakyk JSON: {"subject": "pataisyta antraštė", "preheader": "pataisytas preheader", "horoscope": "pataisytas tekstas"}`;

/** What is worth remembering. Shared with the chat (prompts/chat.js). */
export const MEMORY_RULES = `- Only durable, specific facts: life events, relationships, work, goals, feelings that persist, preferences about readings.
- Skip small talk and anything already in "What I remember" unless it changed.
- If a fact updates an existing memory (e.g. "interviewing" -> "got the job"), set "replaces" to that memory's ref (e.g. "m3"); otherwise null.
- If the fact has a date (an upcoming interview, a wedding, a breakup last week), resolve it to YYYY-MM-DD using today's date; otherwise null.
- Write each memory as one short third-person sentence in English (e.g. "Has a job interview at a design agency").
- Return 0-3 memories; an empty list if nothing is worth remembering.
- importance: 1 (minor) to 5 (life-defining).`;

const SYSTEM_FOLLOWUP = `You are their personal astrologer. They just replied to today's horoscope.
Be warm, insightful, and connect their response to their astrological chart.
Rules:
- Keep it under 100 words
- Reference something astrological that relates to what they said
- Make them feel heard and understood
- End warmly — they should feel cared for
- Reply in the same language they wrote in

Then decide what to REMEMBER about this person for future readings ("memories").
${MEMORY_RULES}`;


/**
 * @param {string} [memoryText] formatted memories (services/memory.js). Falls back to legacy profile_notes.
 */
export async function generateDailyHoroscope(user, transitData, previousEmails = [], memoryText = '') {
  // Payments set users.premium (checkout.js, creem-webhook.js); users.subscription is never updated
  const isPremium = !!user.premium;
  const isLithuanian = user.language === 'lt';
  
  let userContext = isLithuanian 
    ? `Vardas: ${user.name}\nSaulės ženklas: ${user.sun_sign}`
    : `Name: ${user.name}\nSun sign: ${user.sun_sign}`;
  
  if (user.gender) userContext += `\nGender: ${user.gender}`;
  if (user.birth_date) {
    const bd = new Date(user.birth_date);
    userContext += isLithuanian 
      ? `\nGimimo data: ${bd.toISOString().split('T')[0]}`
      : `\nBirth date: ${bd.toISOString().split('T')[0]}`;
  }
  if (user.birth_city) userContext += isLithuanian 
    ? `\nGimimo miestas: ${user.birth_city}`
    : `\nBirth city: ${user.birth_city}`;
  
  if (user.moon_sign) userContext += isLithuanian 
    ? `\nMėnulio ženklas: ${user.moon_sign}`
    : `\nMoon sign: ${user.moon_sign}`;
  if (user.rising_sign) userContext += isLithuanian 
    ? `\nKylantis ženklas: ${user.rising_sign}`
    : `\nRising sign: ${user.rising_sign}`;
  
  userContext += isLithuanian 
    ? `\nFokuso sritis: ${user.focus_area || 'bendras'}`
    : `\nFocus area: ${user.focus_area || 'general'}`;
  
  if (user.quiz_relationship) userContext += isLithuanian
    ? `\nSantykių statusas: ${user.quiz_relationship}`
    : `\nRelationship status: ${user.quiz_relationship}`;
  
  const knownAboutThem = memoryText || user.profile_notes;
  if (knownAboutThem) {
    userContext += isLithuanian 
      ? `\n\nKą apie juos žinau:\n${knownAboutThem}`
      : `\n\nWhat I know about them:\n${knownAboutThem}`;
  }
  
  if (user.initial_context) {
    userContext += isLithuanian 
      ? `\n\nJie iš pradžių sakė: "${user.initial_context}"`
      : `\n\nThey initially said: "${user.initial_context}"`;
  }

  // Include previous emails to avoid repetition
  let prevContext = '';
  if (previousEmails.length > 0) {
    prevContext = isLithuanian 
      ? '\n\nAnkstesnių laiškų antraštės (NEKARTOKITE šių temų):\n'
      : '\n\nPrevious email subjects (do NOT repeat these themes):\n';
    for (const e of previousEmails) {
      prevContext += `- "${e.subject}"\n`;
    }
  }

  const todaysSkyLabel = isLithuanian ? "Šiandienos dangus:" : "Today's sky:";
  const generateLabel = isLithuanian 
    ? "Sugeneruok jų kasdienės horoskopą šiai dienai."
    : "Generate their daily horoscope for today.";

  const prompt = `${userContext}

${todaysSkyLabel}
${transitData.summary || 'Moon in ' + transitData.moon_sign + ' (' + transitData.moon_phase + ')'}
${prevContext}
${generateLabel}`;

  const userStyle = user.quiz_style || DEFAULT_STYLE;
  const wordLimit = getWordLimit(isPremium, user.quiz_length);
  let systemPrompt;
  if (isLithuanian) {
    systemPrompt = buildSystemPromptLT(userStyle, isPremium, wordLimit);
  } else {
    systemPrompt = buildSystemPrompt(userStyle, false, isPremium, wordLimit);
  }

  const { data: generated } = await generateJSON({
    role: isLithuanian ? 'lt_writer' : 'en_writer',
    system: systemPrompt,
    user: prompt,
    schema: HOROSCOPE_SCHEMA,
    effort: 'medium',
  });
  let result = generated;

  // Lithuanian grammar review pass (lt_editor role)
  if (isLithuanian) {
    try {
      const reviewInput = `Antraštė: ${result.subject}\nPreheader: ${result.preheader}\nTekstas: ${result.horoscope}`;
      const { data: reviewed } = await generateJSON({
        role: 'lt_editor',
        system: GRAMMAR_REVIEW_LT,
        user: reviewInput,
        schema: HOROSCOPE_SCHEMA,
        effort: 'low',
      });
      if (reviewed.horoscope) result.horoscope = reviewed.horoscope;
      if (reviewed.subject) result.subject = reviewed.subject;
      if (reviewed.preheader) result.preheader = reviewed.preheader;
    } catch (e) {
      console.warn('⚠️ Lithuanian grammar review failed, using original:', e.message);
    }
  }

  return result;
}


/**
 * Reply to a premium user's email and extract memories.
 * @param {string} [memoryText] formatted memories WITH refs ([m1] ...) so the model can supersede them
 * @returns {Promise<{followup: string, memories: Array}>}
 */
export async function generateFollowup(user, replyText, todaysEmail, memoryText = '') {
  const today = new Date().toISOString().slice(0, 10);
  const prompt = `Today's date: ${today}
Name: ${user.name}
Sun sign: ${user.sun_sign}${user.moon_sign ? ', Moon sign: ' + user.moon_sign : ''}${user.rising_sign ? ', Rising: ' + user.rising_sign : ''}
Focus area: ${user.focus_area || 'general'}

What I remember about them:
${memoryText || user.profile_notes || 'Nothing yet'}

Today's horoscope they are replying to:
"${todaysEmail?.body_text || '(not available)'}"

Their reply: "${replyText}"

Generate a warm follow-up and decide what to remember.`;

  const { data } = await generateJSON({
    role: 'followup',
    system: SYSTEM_FOLLOWUP,
    user: prompt,
    schema: FOLLOWUP_SCHEMA,
    effort: 'low',
  });
  return {
    followup: data.followup,
    memories: Array.isArray(data.memories) ? data.memories : [],
  };
}
