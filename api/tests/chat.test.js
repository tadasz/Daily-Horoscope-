// Decision chat: facts from the sky, checked replies, limits, privacy.
// No network, no Postgres, no API key: the sky, the model and the database are test doubles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LLMRefusalError } from '../src/llm.js';
import { buildFacts, toReply, ask, clearChat, limitFor, pickZone, MAX_QUESTION } from '../src/services/chat.js';
import { chatSystem } from '../src/prompts/chat.js';

const DATES = ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'];
const asp = (planet1, aspect, planet2, orb) => ({ planet1, aspect, planet2, orb });
/** Venus is exact on Saturday the 26th, Saturn is near all week, Mercury never gets close, Mercury turns retrograde on the 30th. */
const DAYS = [1.3, 0.35, 0.61, 1.58, 2.56, 3.54, 4.53].map((venus, i) => ({
  moon_sign: i < 3 ? 'Leo' : 'Virgo',
  retrogrades: i >= 5 ? ['Mercury', 'Jupiter'] : ['Jupiter'],
  transit_to_natal: [
    asp('Venus', 'trine', 'Jupiter', venus), asp('Saturn', 'square', 'Moon', 0.5 + i / 100), asp('Mercury', 'sextile', 'Sun', 4),
    ...(i === 3 ? [asp('Moon', 'trine', 'Venus', 2), asp('Moon', 'square', 'Mercury', 5), asp('Moon', 'trine', 'Mars', 7), asp('Moon', 'opposition', 'Moon', 1)] : []),
  ],
}));
const facts = (o = {}) => buildFacts(DAYS, { lang: 'en', dates: DATES, ...o });
const byRef = (list) => Object.fromEntries(list.map((f) => [f.ref, f]));

// ---------------------------------------------------------------- facts
test('facts: only close aspects, with the day a planet is exact or how long it lasts', () => {
  const f = byRef(facts({ reading: 'Call your sister.' }));
  assert.match(f.h.text, /Call your sister\./);
  assert.deepEqual([f.t1.label, f.t1.when], ['Venus trine your natal Jupiter', 'Saturday, December 26']);
  assert.deepEqual([f.t2.label, f.t2.when], ['Saturn square your natal Moon', 'these 7 days']);
  assert.equal(f.t3, undefined, 'Mercury at 4° is too far');
  assert.deepEqual([f.r1.label, f.r1.when], ['Mercury retrograde', 'December 30–31']);
});

test('facts: one line a day; the Moon counts within 6° at noon', () => {
  const f = byRef(facts());
  assert.match(f.d1.text, /^Friday, December 25 \(today\): Moon in Leo\.$/);
  assert.match(f.d4.text, /Moon in Virgo\. helps: your love life, taste and money\. strains: your thoughts, words and agreements; your feelings, home and family\.$/);
  assert.doesNotMatch(f.d4.text, /energy and actions/, 'Mars at 7° belongs to another day');
  assert.equal(facts().filter((x) => x.ref.startsWith('d')).length, 7);
});

test('facts: without a birth time nothing is said about the natal Moon', () => {
  const text = JSON.stringify(facts({ hasTime: false }));
  assert.doesNotMatch(text, /natal Moon|feelings, home and family/);
});

test('facts: Lithuanian labels are declined and hold no English; minors get no love themes', () => {
  const lt = facts({ lang: 'lt', minor: true });
  const f = byRef(lt);
  assert.deepEqual([f.t1.label, f.t1.when], ['Veneros trigonas tavo gimimo Jupiteriui', 'šeštadienis, gruodžio 26 d.']);
  assert.equal(f.r1.label, 'Retrogradinis Merkurijus');
  assert.doesNotMatch(JSON.stringify(lt.map(({ text, label, when }) => [text, label, when])), /\b(your|natal|Moon|helps|today|these|meil\S*)\b/i);
});

// ---------------------------------------------------------------- replies
const raw = (o = {}) => ({ lean: 'yes', headline: 'Yes, ask on Saturday', answer: 'Ask then. Things flow.', based_on: ['t1'], memories: [], ...o });

test('reply: the why line comes from the computed facts; made-up refs are dropped', () => {
  const r = toReply(raw({ based_on: ['[t1]', 't1', 'x9', 'Venus in Pisces', 'd2', 'd3'] }), facts(), 'en');
  assert.deepEqual(r.why, [{ label: 'Venus trine your natal Jupiter', when: 'Saturday, December 26' }, { label: 'Moon in Leo', when: 'Saturday, December 26' }]);
  assert.throws(() => toReply(raw({ answer: ' ' }), facts(), 'en'));
  assert.equal(toReply(raw({ lean: 'maybe' }), facts(), 'en').lean, 'open');
});

test('reply: in a crisis the help text is ours, whatever the model wrote', () => {
  const lt = toReply(raw({ lean: 'crisis', answer: 'Call 555' }), facts(), 'lt');
  assert.match(lt.answer, /1809.*112/s);
  assert.deepEqual([lt.headline, lt.why], ['', []]);
  assert.match(toReply(raw({ lean: 'crisis', answer: '' }), facts(), 'en').answer, /findahelpline\.com.*112/s);
});

// ---------------------------------------------------------------- ask
const USER = { id: 'u1', name: 'Rasa', language: 'en', premium: true, birth_date: '1990-06-15', birth_time: '08:30:00', timezone: 'Europe/Vilnius', natal_chart: { planets: [] } };
function setup({ mine = 0, usd = 0, turns = [], data = raw(), generate } = {}) {
  const log = { sql: [], saved: [], calls: [], dates: [] };
  const q = async (sql, p) => {
    log.sql.push([sql, p]);
    if (/COUNT\(\*\)/.test(sql)) return { rows: [{ mine, usd }] };
    if (/FROM emails_sent/.test(sql)) return { rows: [{ subject: 's', body_text: 'Be bold today.', sent_at: '2026-12-25T06:00:00Z' }] };
    if (/SELECT question/.test(sql)) return { rows: [...turns].reverse() };
    return { rows: [] };
  };
  const deps = {
    q, now: new Date('2026-12-25T10:00:00Z'),
    transits: async (chart, date) => { log.dates.push(date); return DAYS[DATES.indexOf(date.slice(0, 10))] ?? DAYS[0]; },
    memory: async () => ({ text: '[m1] Has a cat', refMap: { m1: 'id-1' } }),
    remember: async (...a) => { log.saved.push(a); return []; },
    generate: async (o) => { log.calls.push(o); return generate ? generate(o) : { data, usage: { input_tokens: 2000, output_tokens: 300 } }; },
  };
  log.inserts = () => log.sql.filter(([s]) => /^INSERT/.test(s));
  return { deps, log };
}
const code = (c) => (e) => e.code === c;

test('ask: one call with the facts, today\'s reading, memories and earlier turns; then stored', async () => {
  const { deps, log } = setup({ mine: 3, turns: [{ question: 'Old?', reply: { headline: 'Yes', answer: 'Do it.' } }], data: raw({ memories: [{ content: 'Weighs a move', category: 'goal', importance: 3, event_date: null, replaces: 'm1' }] }) });
  const r = await ask(USER, { message: '  Should I move?  ', tz: 'Europe/Vilnius' }, deps);
  assert.equal(r.left, 16);
  assert.equal(r.reply.why[0].label, 'Venus trine your natal Jupiter');
  assert.deepEqual(log.dates.map((d) => d.slice(0, 10)), DATES);
  const [call] = log.calls;
  assert.deepEqual(call.messages, [{ role: 'user', content: 'Old?' }, { role: 'assistant', content: 'Yes. Do it.' }, { role: 'user', content: 'Should I move?' }]);
  for (const part of ['Be bold today.', '[m1] Has a cat', '[t1] Venus trine', 'Friday 2026-12-25 (today) to Thursday 2026-12-31']) assert.ok(call.system.includes(part), part);
  const [, p] = log.inserts()[0];
  assert.deepEqual([p[0], p[1], p[3]], ['u1', 'Should I move?', '0.01400']);
  assert.deepEqual(log.saved[0][1].map((m) => [m.content, m.supersedes]), [['Weighs a move', 'id-1']]);
  assert.deepEqual(log.saved[0][2], { source: 'chat' });
});

test('ask: "today" follows the visitor\'s time zone', async () => {
  const { deps, log } = setup();
  await ask(USER, { message: 'Now?', tz: 'Pacific/Kiritimati' }, { ...deps, now: new Date('2026-12-25T12:00:00Z') });
  assert.equal(log.dates[0], '2026-12-26T12:00:00');
  assert.ok(!log.calls[0].system.includes('Be bold today.'), 'yesterday\'s reading is not today\'s');
  assert.equal(pickZone('Not/AZone', { a: 1 }, 'Europe/Vilnius'), 'Europe/Vilnius');
  assert.equal(pickZone(undefined, null), 'UTC');
});

test('ask: Premium, daily limit, budget and length are checked before any AI call', async () => {
  const run = async (user, opts, body = { message: 'Go?' }) => { const { deps, log } = setup(opts); await assert.rejects(ask(user, body, deps), code(opts.want)); assert.equal(log.calls.length, 0); };
  await run({ ...USER, premium: false }, { want: 'premium' });
  await run(USER, { mine: 20, want: 'limit' });
  await run(USER, { usd: 20, want: 'unavailable' });
  for (const message of ['', '   ', undefined, { a: 1 }, 'x'.repeat(MAX_QUESTION + 1)]) await run(USER, { want: 'invalid' }, { message });
  process.env.CHAT_FREE_PER_DAY = '2';
  assert.equal(limitFor({ premium: false }), 2);
  delete process.env.CHAT_FREE_PER_DAY;
  assert.equal(limitFor({ premium: false }), 0);
});

test('ask: one question at a time per person, and a failure frees the line without using up a question', async () => {
  let fail;
  const { deps, log } = setup({ generate: () => new Promise((_, reject) => { fail = reject; }) });
  const first = ask(USER, { message: 'One?' }, deps);
  await assert.rejects(ask(USER, { message: 'Two?' }, deps), code('busy'));
  while (!fail) await new Promise((r) => setImmediate(r));
  fail(new Error('overloaded'));
  await assert.rejects(first, /overloaded/);
  assert.equal(log.inserts().length, 0);
  assert.equal((await ask(USER, { message: 'Two?' }, setup().deps)).reply.lean, 'yes');
});

test('ask: a refusal gets a calm answer and is not stored; nothing is remembered from a crisis; a failed note changes nothing', async () => {
  const refused = setup({ generate: () => { throw new LLMRefusalError('no'); } });
  const r = await ask({ ...USER, language: 'lt' }, { message: 'x' }, refused.deps);
  assert.deepEqual([r.reply.lean, r.left, refused.log.inserts().length], ['open', 20, 0]);
  const crisis = setup({ data: raw({ lean: 'crisis', memories: [{ content: 'Sad', category: 'feeling', importance: 5 }] }) });
  await ask(USER, { message: 'x' }, crisis.deps);
  assert.deepEqual(crisis.log.saved[0][1], []);
  const { deps } = setup();
  assert.equal((await ask(USER, { message: 'x' }, { ...deps, remember: async () => { throw new Error('db'); } })).reply.lean, 'yes');
});

test('clear chat: texts and chat notes go, the rows that count toward the limit stay', async () => {
  const { deps, log } = setup();
  await clearChat('u1', deps.q);
  assert.match(log.sql[0][0], /^UPDATE chat_turns SET question = NULL, reply = NULL WHERE user_id = \$1/);
  assert.match(log.sql[1][0], /^DELETE FROM user_memories WHERE user_id = \$1 AND source = 'chat'/);
});

test('prompt: under 18 gets the extra limit; no rising sign without a birth time', () => {
  const base = { lang: 'lt', facts: facts(), window: { first: 'a', last: 'b' } };
  const user = { ...USER, sun_sign: 'Gemini', rising_sign: 'Leo' };
  assert.match(chatSystem({ ...base, user, minor: true }), /under 18/);
  assert.match(chatSystem({ ...base, user }), /Rising Leo/);
  const s = chatSystem({ ...base, user: { ...user, birth_time: null } });
  assert.doesNotMatch(s, /Rising Leo|under 18|undefined|: null/);
  assert.match(s, /Write in Lithuanian/);
});
