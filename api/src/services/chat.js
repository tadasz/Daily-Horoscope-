/**
 * Decision chat (/chat/<token>): a short answer to "should I…?", based on the person's own horoscope.
 *
 *   buildFacts   7 days of computed sky + today's reading → facts with refs ([h], [t1], [r1], [d1] …)
 *   ask          limits → facts → one Claude call → checked reply → stored, memories saved
 *   history, clearChat, usage, limitFor
 *
 * The model answers with refs; the "why" line under an answer is written here from the facts behind them.
 */
import { query } from '../db.js';
import { generateJSON, usdOf, LLMRefusalError } from '../llm.js';
import { chatSystem, CHAT_SCHEMA, LEANS } from '../prompts/chat.js';
import { getDailyTransits } from './astrology.js';
import { loadMemoryContext, planMemoryChanges, saveMemories } from './memory.js';
import { addDays, localDay, weekday } from './sign-brief.js';
import { isUnder18 } from '../prompts/yearly.js';
import { ASPECTS, PLANETS, aspectKey, planetKey, describeEvent, formatDate, formatRange, sign } from '../i18n/astro-lt.js';

export const MAX_QUESTION = 500;
const DAYS = 7;
const HISTORY_TURNS = 6;  // earlier turns the model sees, from the last 24 hours
const MAX_ASPECTS = 7;

export class ChatError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

// ---------------------------------------------------------------- limits
const int = (v, d) => (Number.isFinite(parseInt(v, 10)) ? parseInt(v, 10) : d);
/** Questions per rolling 24 hours. Chat is a Premium feature; CHAT_FREE_PER_DAY can give everyone a taste. */
export const limitFor = (user) => (user.premium ? int(process.env.CHAT_PER_DAY, 20) : int(process.env.CHAT_FREE_PER_DAY, 0));
const budgetUsd = () => Number(process.env.CHAT_DAILY_BUDGET_USD || 20);

export async function usage(userId, q = query) {
  const r = (await q(`SELECT (COUNT(*) FILTER (WHERE user_id = $1))::int AS mine, COALESCE(SUM(usd), 0)::float AS usd
    FROM chat_turns WHERE created_at > NOW() - INTERVAL '24 hours'`, [userId])).rows[0];
  return { mine: r?.mine || 0, usd: r?.usd || 0 };
}

// ---------------------------------------------------------------- facts
const T = {
  en: {
    reading: "Today's horoscope", moon: (s) => `Moon in ${sign(s, 'en')}`, helps: 'helps', strains: 'strains',
    week: 'these 7 days', today: 'today', peak: 'strongest', felt: 'felt',
  },
  lt: {
    reading: 'Dienos horoskopas', moon: (s) => `Mėnulis ${sign(s, 'lt', 'gen')} ženkle`, helps: 'padeda', strains: 'įtempia',
    week: 'šias 7 dienas', today: 'šiandien', peak: 'stipriausia', felt: 'jaučiama',
  },
};
const NO_YEAR = { year: 'never' };
const dayLabel = (iso, lang) => `${weekday(iso, lang)}, ${formatDate(iso, lang, NO_YEAR)}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** "Venus trine your natal Jupiter" from the first sentence of describeEvent. */
const headOf = (text) => text.split('. ')[0].replace(' opposition your', ' opposite your');

const OUTER = new Set(['Uranus', 'Neptune', 'Pluto']); // natal points shared by everyone of the same age

/**
 * @param {Array} days  getDailyTransits results for consecutive days, each at noon
 * @param {{lang:'lt'|'en', dates:string[], hasTime?:boolean, minor?:boolean, reading?:string}} opts  dates[0] is today
 * @returns {Array<{ref:string, text:string, label:string, when:string}>}  text → prompt, label + when → the "why" line
 */
export function buildFacts(days, { lang, dates, hasTime = true, minor = false, reading = '' }) {
  const t = T[lang];
  const last = dates.length - 1;
  const facts = [];
  if (reading) facts.push({ ref: 'h', label: t.reading, when: dayLabel(dates[0], lang), text: `${t.reading}: "${reading}"` });

  // Without a birth time the natal Moon can be 7° off, so nothing is said about it
  const usable = (a) => a.planet2 !== 'Moon' || hasTime;

  // Planets to natal planets, one fact per aspect for the whole week. The Moon moves too fast: it is in the day lines.
  const aspects = new Map();
  days.forEach((d, i) => d.transit_to_natal.filter((a) => a.planet1 !== 'Moon' && usable(a)).forEach((a) => {
    const key = `${a.planet1}|${a.aspect}|${a.planet2}`;
    if (!aspects.has(key)) aspects.set(key, { ...a, orbs: [] });
    aspects.get(key).orbs[i] = a.orb;
  }));
  [...aspects.values()]
    .map((a) => {
      const min = Math.min(...a.orbs.filter((x) => x != null));
      return { ...a, min, peak: a.orbs.indexOf(min) };
    })
    .filter((a) => a.min <= 1.2)
    .sort((a, b) => (a.min + (OUTER.has(a.planet2) ? 1 : 0)) - (b.min + (OUTER.has(b.planet2) ? 1 : 0)))
    .slice(0, MAX_ASPECTS)
    .forEach((a, n) => {
      const text = describeEvent({ type: 'transit_aspect', transit_planet: a.planet1, aspect: a.aspect, natal_point: a.planet2 }, lang, { minor });
      if (!text) return;
      const active = a.orbs.flatMap((o, i) => (o != null && o <= 1.5 ? [i] : []));
      const range = active.length > last ? t.week : active.length > 1 ? formatRange(dates[active[0]], dates[active.at(-1)], lang, NO_YEAR) : dayLabel(dates[active[0]], lang);
      // Exact on that day, not just closest inside the window: the orb is under half of what the planet moves in a day
      const move = Math.max(...[a.orbs[a.peak - 1], a.orbs[a.peak + 1]].filter((x) => x != null).map((x) => Math.abs(x - a.min)), 0);
      const exact = move > 0.2 && a.min <= move / 2 + 0.05 ? dayLabel(dates[a.peak], lang) : null;
      facts.push({ ref: `t${n + 1}`, label: headOf(text), when: exact || range, text: `${text} (${exact ? `${t.peak}: ${exact}; ` : ''}${t.felt}: ${range})` });
    });

  // Mercury, Venus and Mars backwards: the classic "review, don't sign" signal
  let r = 0;
  for (const p of ['Mercury', 'Venus', 'Mars']) {
    const on = days.flatMap((d, i) => (d.retrogrades.includes(p) ? [i] : []));
    if (!on.length) continue;
    const text = describeEvent({ type: 'retrograde', planet: p }, lang, { minor });
    const range = on.length > last ? t.week : formatRange(dates[on[0]], dates[on.at(-1)], lang, NO_YEAR);
    facts.push({ ref: `r${++r}`, label: headOf(text), when: range, text: `${text} (${range})` });
  }

  // One line a day. The Moon covers 13° a day, so an aspect within 6° at noon is exact on that day.
  days.forEach((d, i) => {
    const themes = { soft: [], hard: [] };
    for (const a of d.transit_to_natal) {
      const list = themes[ASPECTS[aspectKey(a.aspect)]?.kind];
      if (a.planet1 !== 'Moon' || a.orb > 6 || OUTER.has(a.planet2) || !usable(a) || !list) continue;
      const p = PLANETS[planetKey(a.planet2)];
      const sfx = lang === 'lt' ? 'LT' : 'EN';
      list.push((minor && p[`themeMinor${sfx}`]) || p[`theme${sfx}`]);
    }
    const parts = [t.moon(d.moon_sign), themes.soft.length && `${t.helps}: ${themes.soft.join('; ')}`, themes.hard.length && `${t.strains}: ${themes.hard.join('; ')}`];
    facts.push({
      ref: `d${i + 1}`, label: t.moon(d.moon_sign), when: dayLabel(dates[i], lang),
      text: `${cap(dayLabel(dates[i], lang))}${i === 0 ? ` (${t.today})` : ''}: ${parts.filter(Boolean).join('. ')}.`,
    });
  });
  return facts;
}

// ---------------------------------------------------------------- replies
/** Written by hand, never by the model: phone numbers must be right. */
const CRISIS = {
  en: "What you're going through matters more than any horoscope. Please talk to someone now: findahelpline.com lists free helplines near you. If you are in danger, call 112 or your local emergency number.",
  lt: 'Tai, ką rašai, svarbiau už bet kokį horoskopą. Paskambink nemokama emocinės paramos linija 1809 – ten tave išklausys. Jei gresia pavojus, skambink 112.',
};
const REFUSED = {
  en: 'I have to leave this one alone. Ask me about something else you are deciding.',
  lt: 'Į šį klausimą atsakyti negaliu. Paklausk apie kitą savo sprendimą.',
};

/** Model output → what we store and show. Refs that point to no fact are dropped. */
export function toReply(data, facts, lang) {
  const lean = LEANS.includes(data?.lean) ? data.lean : 'open';
  if (lean === 'crisis') return { lean, headline: '', answer: CRISIS[lang], why: [] };
  const answer = String(data?.answer || '').trim();
  if (!answer) throw new Error('chat: empty answer');
  const refs = [...new Set((data.based_on || []).map((r) => String(r).replace(/[[\]\s]/g, '')))];
  const why = refs.map((ref) => facts.find((f) => f.ref === ref)).filter(Boolean).slice(0, 2).map(({ label, when }) => ({ label, when }));
  return { lean, headline: String(data.headline || '').trim(), answer, why };
}

const said = (reply) => [reply.headline, reply.answer].filter(Boolean).join('. ').replace(/([.!?])\. /, '$1 ');

/** The reading emailed today, if it already went out. */
export async function todaysReading(userId, today, tz, q = query) {
  const r = (await q(`SELECT subject, body_text, sent_at FROM emails_sent
    WHERE user_id = $1 AND email_type = 'daily' ORDER BY sent_at DESC LIMIT 1`, [userId])).rows[0];
  return r && localDay(tz, new Date(r.sent_at)) === today ? { subject: r.subject, text: r.body_text } : null;
}

export async function history(userId, { limit = 30, hours = null } = {}, q = query) {
  const r = await q(`SELECT question, reply, created_at FROM chat_turns
    WHERE user_id = $1 AND question IS NOT NULL AND ($3::int IS NULL OR created_at > NOW() - $3::int * INTERVAL '1 hour')
    ORDER BY id DESC LIMIT $2`, [userId, limit, hours]);
  return r.rows.reverse();
}

/** Forget the conversation and what was noted from it. The empty rows stay, so today's limit does not reset. */
export async function clearChat(userId, q = query) {
  await q('UPDATE chat_turns SET question = NULL, reply = NULL WHERE user_id = $1', [userId]);
  await q("DELETE FROM user_memories WHERE user_id = $1 AND source = 'chat'", [userId]);
}

/** The visitor's own time zone when the browser sends a real one, else the birth city's. */
export function pickZone(...zones) {
  for (const tz of zones) {
    try { if (tz && typeof tz === 'string') { localDay(tz); return tz; } } catch { /* not a time zone */ }
  }
  return 'UTC';
}
export const langOf = (user) => (user.language === 'lt' ? 'lt' : 'en');

const busy = new Set(); // one question at a time per person: keeps the order, and two tabs cannot pass the limit together

/** @returns {Promise<{reply: object, left: number}>} */
export async function ask(user, { message, tz } = {}, deps = {}) {
  const { q = query, generate = generateJSON, transits = getDailyTransits, memory = loadMemoryContext, remember = saveMemories, now = new Date() } = deps;
  const text = typeof message === 'string' ? message.trim() : '';
  if (!text || text.length > MAX_QUESTION) throw new ChatError('invalid', 400);
  if (busy.has(user.id)) throw new ChatError('busy', 429);
  busy.add(user.id);
  try {
    const limit = limitFor(user);
    const used = await usage(user.id, q);
    if (used.mine >= limit) throw user.premium ? new ChatError('limit', 429) : new ChatError('premium', 402);
    if (used.usd >= budgetUsd()) {
      console.warn(`chat: daily AI budget reached ($${used.usd.toFixed(2)})`);
      throw new ChatError('unavailable', 503);
    }

    const lang = langOf(user);
    const zone = pickZone(tz, user.timezone);
    const today = localDay(zone, now);
    const dates = Array.from({ length: DAYS }, (_, i) => addDays(today, i));
    const minor = isUnder18(user.birth_date, today);
    const [days, reading, mem, past] = await Promise.all([
      Promise.all(dates.map((d) => transits(user.natal_chart || { planets: [] }, `${d}T12:00:00`))),
      todaysReading(user.id, today, zone, q),
      memory(user, { withRefs: true }),
      history(user.id, { limit: HISTORY_TURNS, hours: 24 }, q),
    ]);
    const facts = buildFacts(days, { lang, dates, hasTime: !!user.birth_time, minor, reading: reading?.text });

    let reply; let used$ = 0; let memories = [];
    try {
      const res = await generate({
        role: 'chat',
        effort: 'low',
        schema: CHAT_SCHEMA,
        system: chatSystem({ user, lang, facts, minor, memoryText: mem.text, window: { first: `${weekday(today, 'en')} ${today}`, last: `${weekday(dates.at(-1), 'en')} ${dates.at(-1)}` } }),
        messages: [
          ...past.flatMap((h) => [{ role: 'user', content: h.question }, { role: 'assistant', content: said(h.reply) }]),
          { role: 'user', content: text },
        ],
      });
      used$ = usdOf(res.usage);
      reply = toReply(res.data, facts, lang);
      if (reply.lean !== 'crisis') memories = res.data.memories;
    } catch (e) {
      if (!(e instanceof LLMRefusalError)) throw e;
      // Shown but not stored: a refused question in the history would make the next ones fail too
      return { reply: { lean: 'open', headline: '', answer: REFUSED[lang], why: [] }, left: limit - used.mine };
    }

    await q('INSERT INTO chat_turns (user_id, question, reply, usd) VALUES ($1, $2, $3, $4)', [user.id, text, JSON.stringify(reply), used$.toFixed(5)]);
    // An answer must not fail because a note about it could not be saved
    await remember(user.id, planMemoryChanges(memories, mem.refMap), { source: 'chat' }).catch((e) => console.error('chat memories:', e.message));
    return { reply, left: limit - used.mine - 1 };
  } finally {
    busy.delete(user.id);
  }
}
