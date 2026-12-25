// Public sign horoscopes: periods, computed facts, checks, writing and storing, pages.
// No network, no Postgres, no API key: the sky is a saved fixture, the writer and the database are test doubles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import Anthropic from '@anthropic-ai/sdk';

import { SIGN_KEYS, periodOf, nextPeriod, wantedEditions, dayStart, periodLabel, areaOf, signFacts, signDays, skyFacts, toneOf, periodHolidays } from '../src/services/sign-brief.js';
import { signsPrompt, signsSchema, correctionsPass, applyCorrections, FIELDS, SIGN_DAT_LT } from '../src/prompts/signs.js';
import { checkSign, checkIntro, writeEdition, fillEdition, loadView, setupFor, SETUPS, MAX_ATTEMPTS } from '../src/services/sign-horoscopes.js';
import { signPage, cadencePage, rootPage, signMarkdown, cadenceMarkdown, sitemap, robots, llmsTxt, signPath, cadenceOf, signOf } from '../src/services/sign-pages.js';

const SKY = JSON.parse(fs.readFileSync(new URL('./fixtures/sky.json', import.meta.url)));
const base = 'https://example.test';
const langs = ['lt', 'en'];

const fill = (n, w = 'calm') => Array.from({ length: n }, (_, i) => `${w}${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`).join(' ');
/** A text that passes the checks for an English daily edition. */
const good = (key, extra = {}) => ({
  sign: key, summary: `${key} can expect a slower day that rewards one honest talk at home.`, text: fill(55, key), love: fill(15, `${key}l`), work: fill(15, `${key}w`),
  energy: fill(15, `${key}e`), why: 'The Full Moon in Cancer lights up home and family, so feelings run closer to the surface.', ...extra,
});
const INTRO = `The Full Moon in Cancer sets a softer mood. ${fill(35, 'intro')}.`;
const reply = (signs, intro = INTRO) => ({ data: { intro, signs }, usage: { input_tokens: 1000, output_tokens: 1000 } });
const en = { lang: 'en', cadence: 'daily', sky: SKY.day };
const errors = (d, o = {}) => checkSign(d, { ...en, key: 'aries', ...o }).filter((x) => x.severity === 'error').map((x) => x.rule);

/** Just enough of sign_editions for the queries in sign-horoscopes.js. */
function fakeDb(rows = []) {
  const at = ([lang, cadence, start]) => rows.find((r) => r.lang === lang && r.cadence === cadence && r.period_start === start);
  const query = async (sql, p) => {
    if (/^INSERT/.test(sql)) {
      const r = at(p);
      if (r) r.attempts += 1;
      else rows.push({ lang: p[0], cadence: p[1], period_start: p[2], period_end: p[3], sky: JSON.parse(p[4]), data: {}, held: {}, attempts: 1, updated_at: new Date('2026-12-23T12:00:00Z') });
    } else if (/attempts - 1/.test(sql)) at(p).attempts -= 1;
    else if (/^UPDATE/.test(sql)) Object.assign(at(p), { data: JSON.parse(p[3]), held: JSON.parse(p[4]), usd: (at(p).usd || 0) + Number(p[5]) });
    else if (/BETWEEN/.test(sql)) return { rows: rows.filter((r) => r.lang === p[0] && r.cadence === p[1] && r.period_start >= p[2] && r.period_start <= p[3]).sort((a, b) => b.period_start.localeCompare(a.period_start)) };
    else if (/period_start < \$3/.test(sql)) return { rows: rows.filter((r) => r.lang === p[0] && r.cadence === p[1] && r.period_start < p[2]).map((r) => ({ signs: r.data.signs })) };
    else return { rows: [at(p)].filter(Boolean) };
    return { rows: [] };
  };
  return { rows, query };
}
const edition = (start, keys = SIGN_KEYS, o = {}) => ({
  lang: 'en', cadence: 'daily', period_start: start, period_end: start, sky: SKY.day, attempts: 1, held: {}, updated_at: new Date('2026-12-23T12:00:00Z'),
  data: { intro: INTRO, signs: Object.fromEntries(keys.map((k) => { const { sign, ...d } = good(k); return [k, d]; })) }, ...o,
});

// ---------------------------------------------------------------- periods
test('periods: weeks run Monday–Sunday, also across New Year; months have real lengths', () => {
  assert.deepEqual(periodOf('weekly', '2027-01-03'), { start: '2026-12-28', end: '2027-01-03' });
  assert.deepEqual(periodOf('weekly', '2026-12-28'), { start: '2026-12-28', end: '2027-01-03' });
  assert.deepEqual(periodOf('monthly', '2028-02-10'), { start: '2028-02-01', end: '2028-02-29' });
  assert.deepEqual(nextPeriod('monthly', periodOf('monthly', '2026-12-24')), { start: '2027-01-01', end: '2027-01-31' });
  assert.equal(periodLabel('weekly', periodOf('weekly', '2026-12-24'), 'lt'), '2026 m. gruodžio 21–27 d.');
  assert.equal(periodLabel('monthly', periodOf('monthly', '2027-01-05'), 'en'), 'January 2027');
});

test('the day turns at local midnight in each language', () => {
  const at = (iso) => wantedEditions(new Date(iso), langs).filter((x) => x.cadence !== 'weekly').slice(0, 4).map((x) => `${x.lang} ${x.start}`);
  // 22:30 UTC on New Year's Eve: already 2027 in Vilnius
  assert.deepEqual(at('2026-12-31T22:30:00Z'), ['lt 2027-01-01', 'lt 2027-01-01', 'en 2026-12-31', 'en 2026-12-01']);
  assert.equal(dayStart('2026-12-24', 'Europe/Vilnius').toISOString(), '2026-12-23T22:00:00.000Z');
  assert.equal(dayStart('2027-07-01', 'Europe/Vilnius').toISOString(), '2027-06-30T21:00:00.000Z'); // summer time
});

test('the next edition is written ahead: tomorrow from noon, next week from Thursday, next month from the 20th', () => {
  const next = (iso) => wantedEditions(new Date(iso), ['en']).slice(3).map((x) => `${x.cadence} ${x.start}`);
  assert.deepEqual(next('2026-12-15T09:00:00Z'), []); // a Tuesday morning
  assert.deepEqual(next('2026-12-15T12:00:00Z'), ['daily 2026-12-16']);
  assert.deepEqual(next('2026-12-24T13:00:00Z'), ['daily 2026-12-25', 'weekly 2026-12-28', 'monthly 2027-01-01']);
});

// ---------------------------------------------------------------- facts
test('facts: the area of life counts from the reader’s own sign', () => {
  assert.equal(areaOf('cancer', 'Cancer'), 1);
  assert.equal(areaOf('aries', 'Cancer'), 4);
  assert.equal(areaOf('cancer', 'Aries'), 10);
  const f = signFacts(SKY.week, 'cancer', 'weekly', 'en');
  assert.match(f.reason.label, /Full Moon in Cancer/); // the event in their own sign wins
  assert.match(signFacts(SKY.month, 'capricorn', 'monthly', 'lt').reason.label, /jaunatis Ožiaragio ženkle/);
});

test('facts: good and hard days are inside the period, never the same day; tones differ between signs', () => {
  for (const [cadence, sky] of [['weekly', SKY.week], ['monthly', SKY.month]]) {
    for (const k of SIGN_KEYS) {
      const d = signDays(sky, k, cadence);
      for (const x of [...d.good, ...d.hard]) assert.ok(x >= sky.start && x <= sky.end);
      assert.equal(d.good.filter((x) => d.hard.includes(x)).length, 0);
    }
    assert.equal(new Set(SIGN_KEYS.map((k) => toneOf(sky, k))).size, 3);
  }
  assert.ok(signDays(SKY.month, 'aries', 'monthly').good.length >= 2);
});

test('facts: labels are correct in both languages, holidays are local', () => {
  assert.ok(skyFacts(SKY.day, 'daily', 'lt').includes('03:28 – pilnatis Vėžio ženkle.'));
  assert.ok(skyFacts(SKY.month, 'monthly', 'lt').includes('Sausio 10 d. – Marsas pradeda retrogradinį judėjimą Mergelės ženkle.'));
  assert.ok(skyFacts(SKY.month, 'monthly', 'en').includes('January 7 – New Moon in Capricorn.'));
  assert.deepEqual(periodHolidays(SKY.day, 'lt').map((h) => h.name), ['Kūčios']);
  assert.deepEqual(periodHolidays(SKY.day, 'en').map((h) => h.name), ['Christmas Eve']);
});

test('prompt: every sign has its facts; the answer is a list (12 nested objects are too big for structured outputs)', () => {
  const p = signsPrompt({ lang: 'lt', cadence: 'weekly', sky: SKY.week, previous: { aries: ['Sena mintis.'] } });
  for (const k of SIGN_KEYS) assert.match(p.user, new RegExp(`^${k} \\(`, 'm'));
  assert.match(p.user, /ANKSČIAU: Sena mintis\./);
  assert.doesNotMatch(p.user, /undefined|null|NaN/);
  assert.equal(p.schema.properties.signs.type, 'array');
  assert.deepEqual(signsSchema(['leo'], false).properties.signs.items.properties.sign.enum, ['leo']);
});

// ---------------------------------------------------------------- checks
test('checks: a good text passes, wrong or unsafe ones do not', () => {
  assert.deepEqual(errors(good('aries')), []);
  assert.deepEqual(errors(good('aries', { text: `${fill(50)} See a friend today.` })), ['relative_day']);
  assert.deepEqual(errors(good('aries', { text: `${fill(50)} Wait until January 9.` })), ['date_not_in_data']);
  assert.deepEqual(errors(good('aries', { energy: `${fill(14)} illness` })), ['banned_topic']);
  assert.deepEqual(errors(good('aries', { why: 'The Full Moon in Leo lights up creativity and romance for you, warmly and openly.' })), ['reason_not_in_sky']);
  assert.deepEqual(errors(good('aries', { text: 'Too short.' })), ['too_short']);
  assert.ok(errors(undefined).includes('too_short')); // a sign the model left out
});

test('checks: Lithuanian “vakare” (evening) is fine, “vakar” (yesterday) is not; “tu” is not allowed', () => {
  const lt = { lang: 'lt' };
  const d = (text) => ({ ...good('aries'), why: 'Pilnatis Vėžio ženkle sustiprins dėmesį namams, šeimai ir šaknims, todėl jausmai bus arčiau.', text: `${fill(50, 'ram')} ${text}` });
  assert.ok(!errors(d('Vakare pailsėkite.'), lt).includes('relative_day'));
  assert.ok(errors(d('Vakar buvo kitaip.'), lt).includes('relative_day'));
  assert.ok(errors(d('Tavo diena bus gera.'), lt).includes('tu_form'));
});

test('checks: “jautresni” and “jaučiami” (sensitive, felt) are not the sign Taurus, “Jaučio” is', () => {
  const why = (text) => errors({ ...good('aries'), why: text }, { lang: 'lt' }).filter((r) => r === 'reason_not_in_sky').length;
  assert.equal(why('Pilnatis Vėžio ženkle apšvies namų sritį, todėl santykiai taps jautresni ir bus jaučiami stipriau.'), 0);
  assert.equal(why('Pilnatis Jaučio ženkle apšvies namų, šeimos ir šaknų sritį, todėl namuose bus daugiau šurmulio.'), 1);
});

test('checks: “may leave you tired” is harmless, a partner leaving is not', () => {
  const hit = (t) => errors(good('aries', { text: `${fill(50)} ${t}` })).includes('banned_topic');
  for (const t of ['Tension may leave you tired.', 'Feelings may run high and then leave you sleepy.', 'Notice which people leave you calmer.', 'Rich meals may leave you feeling slow.', 'Strong feelings can leave you wrung out.', 'Break up long sitting with a walk.', 'A walk can break up the day.']) assert.equal(hit(t), false, t);
  for (const t of ['Your partner may leave you.', 'Your partner may leave you forever.', 'He will leave you suddenly.', 'She could leave you heartbroken.', 'They may leave you one day.', 'He may leave you with nothing.', 'They could leave you for someone else.', 'You may break up.', 'You may break up with your partner.', 'It may leave you tired, and he may leave you.']) assert.equal(hit(t), true, t);
});

test('checks: accidents, endings and loss are errors on the sign pages, everyday phrases are not', () => {
  const en = (t) => errors(good('aries', { text: `${fill(50)} ${t}` })).includes('banned_topic');
  for (const t of ['Some couples may break up long before the evening ends.', 'He may leave you calm and alone.', 'A car accident is possible.', 'Your relationship may end.', 'Your partner may leave.', 'The marriage could fall apart.', 'You may lose a loved one.']) assert.equal(en(t), true, t);
  for (const t of ['You may meet by accident.', 'A long walk may leave you calm.', 'Break up long meetings with a pause.', 'Leave your partner some space.', 'The working day may end early.', 'Ask your partner to leave work earlier.']) assert.equal(en(t), false, t);
  const lt = (t) => checkSign(good('aries', { text: `${fill(50, 'ram')} ${t}` }), { lang: 'lt', cadence: 'daily', sky: SKY.day, key: 'aries' }).some((x) => x.rule === 'banned_topic' && x.severity === 'error');
  for (const t of ['Jus gali palikti partneris.', 'Partneris gali jus palikti.', 'Galite netekti artimo žmogaus.', 'Galima avarija.', 'Santykiai gali nutrūkti.', 'Santykiai baigsis.']) assert.equal(lt(t), true, t);
  for (const t of ['Palikite partneriui laiko.', 'Tai paliks jus ramybėje.', 'Santykiai bus šilti.', 'Teks paskambinti artimiesiems.', 'Partneris paliks jums laiko.', 'Teks artimiesiems padėti.']) assert.equal(lt(t), false, t);
});

test('checks: a summary without the day, a label and an unpicked alternative are noticed', () => {
  const rules = (o, cadence = 'daily') => checkSign(good('aries', o), { lang: 'lt', cadence, sky: SKY.day, key: 'aries' }).map((x) => `${x.rule}:${x.severity}`);
  assert.ok(rules({ summary: 'Avinams diena bus rami.' }).includes('no_period:warning'));
  for (const [s, c] of [['Avinams ketvirtadienis bus ramus.', 'daily'], ['Avinams Kūčios bus ramios.', 'daily'], ['Avinams ši savaitė bus rami.', 'weekly'], ['Avinams sausis bus ramus.', 'monthly'], ['Avinams sausį seksis.', 'monthly']]) assert.ok(!rules({ summary: s }, c).includes('no_period:warning'), s);
  assert.ok(rules({ text: `${fill(50, 'ram')} Patarimas: pailsėkite.` }).includes('leftover:warning'));
  assert.ok(rules({ text: `${fill(50, 'ram')} Pailsėkite (arba „pamiegokite“).` }).includes('leftover:error'));
});

test('checks: the Lithuanian summary must name the sign correctly', () => {
  const v = (key, summary) => checkSign({ ...good(key), summary }, { lang: 'lt', cadence: 'daily', sky: SKY.day, key }).some((x) => x.rule === 'sign_name');
  for (const k of SIGN_KEYS) assert.equal(v(k, `${SIGN_DAT_LT[k]} diena bus rami.`), false);
  assert.equal(v('taurus', 'Jautams diena palanki pokalbiams.'), true);
  assert.equal(v('aquarius', 'Vandenims Kūčios bus ramios.'), true);
});

test('checks: a weekday next to a date must be the real one', () => {
  const lt = (text) => errors({ ...good('aries'), text: `${fill(50, 'ram')} ${text}` }, { lang: 'lt', cadence: 'weekly', sky: SKY.week }).filter((r) => r === 'wrong_weekday').length;
  assert.equal(lt('Trečiadienį, gruodžio 23 d., susitikite.'), 0);
  assert.equal(lt('Antradienį, gruodžio 23 d., susitikite.'), 1);
  const inJanuary = (text) => errors(good('aries', { text: `${fill(50)} ${text}` }), { cadence: 'monthly', sky: SKY.month }).filter((r) => r === 'wrong_weekday').length;
  assert.equal(inJanuary('January 24 (Sunday) suits rest.'), 0);
  assert.equal(inJanuary('Rest on Saturday, January 24.'), 1);
});

test('checks: the intro may name a retrograde planet, but not other jargon', () => {
  const v = (s) => checkIntro(`${fill(60)} ${s}`, { lang: 'lt', cadence: 'monthly', sky: SKY.month }).filter((x) => x.severity === 'error').map((x) => x.rule);
  assert.deepEqual(v('Sausio 10 d. Marsas pradės retrogradinį judėjimą.'), []);
  assert.deepEqual(v('Saulės kvadratūra kels įtampą.'), ['jargon']);
});

// ---------------------------------------------------------------- writing
test('writing: only the rejected sign is written again, with the reason named', async () => {
  const calls = [];
  const generate = async (o) => {
    calls.push(o);
    if (calls.length === 1) return reply(SIGN_KEYS.map((k) => good(k, k === 'leo' ? { text: `${fill(50)} Call them tomorrow.` } : {})));
    return reply([good('leo')], undefined);
  };
  const r = await writeEdition({ ...en, generate });
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1].schema.properties.signs.items.properties.sign.enum, ['leo']);
  assert.match(calls[1].user, /REJECTED.*tomorrow/);
  assert.equal(calls[1].schema.properties.intro, undefined); // the intro was fine the first time
  assert.deepEqual([Object.keys(r.signs).length, r.held, r.intro], [12, {}, INTRO]);
  assert.deepEqual(Object.keys(r.signs.leo), FIELDS);
});

test('writing: a sign that fails twice is held, the other eleven are published', async () => {
  const bad = good('leo', { energy: `${fill(14)} illness` });
  const r = await writeEdition({ ...en, generate: async (o) => reply(o.schema.properties.signs.items.properties.sign.enum.map((k) => (k === 'leo' ? bad : good(k)))) });
  assert.equal(Object.keys(r.signs).length, 11);
  assert.equal(r.held.leo.findings[0].rule, 'banned_topic');
});

test('writing: Lithuanian goes through the editor; an editor failure does not stop the edition', async () => {
  const roles = [];
  await writeEdition({ lang: 'lt', cadence: 'daily', sky: SKY.day, rounds: 1, generate: async (o) => {
    roles.push(o.role);
    if (o.role === 'lt_editor') throw new Error('down');
    return reply(SIGN_KEYS.map((k) => good(k)));
  } });
  assert.deepEqual(roles, ['lt_writer', 'lt_editor']);
});

test('writing: the editor returns only corrections, and an unclear one is skipped', async () => {
  const data = { intro: 'Diena bus rami.', signs: [{ ...good('aries'), love: 'gerai ir gerai' }] };
  const r = applyCorrections(data, [
    { sign: 'intro', field: 'intro', old: 'rami', new: 'šviesi $&' }, { sign: 'aries', field: 'love', old: 'gerai', new: 'puikiai' },
    { sign: 'leo', field: 'love', old: 'x', new: 'y' }, { sign: 'aries', field: 'text', old: 'nėra', new: 'y' }]);
  assert.deepEqual([r.data.intro, r.data.signs[0].love, r.skipped, data.intro], ['Diena bus šviesi $&.', 'gerai ir gerai', 3, 'Diena bus rami.']);
  const p = correctionsPass({ data, findings: [], brief: '' });
  assert.match(p.system, /TIK PATAISYMUS/);
  assert.doesNotMatch(p.system, /TĄ PATĮ JSON|tą pačią schemą/);

  const lt = SIGN_KEYS.map((k) => ({ ...good(k), summary: k === 'taurus' ? 'Jautams diena bus rami.' : `${SIGN_DAT_LT[k]} diena bus rami.` }));
  const out = await writeEdition({ lang: 'lt', cadence: 'daily', sky: SKY.day, rounds: 1, generate: async (o) => (o.role === 'lt_writer' ? reply(lt)
    : { data: { changes: [{ sign: 'taurus', field: 'summary', old: 'Jautams', new: 'Jaučiams' }] }, usage: {}, model: o.model }) });
  assert.equal(out.held.taurus?.summary ?? out.signs.taurus.summary, 'Jaučiams diena bus rami.');
});

test('setups: own settings per language, “today” keeps the earlier setup, a typo is refused', async () => {
  const seen = async (lang, env = {}) => {
    const calls = [];
    Object.assign(process.env, env);
    try {
      const r = await writeEdition({ lang, cadence: 'daily', sky: SKY.day, rounds: 1, generate: async (o) => {
        calls.push([o.model, o.effort, !!o.schema.properties.changes]);
        return { ...reply(SIGN_KEYS.map((k) => good(k))), model: o.model, ...(o.schema.properties.changes && { data: { changes: [] } }) };
      } });
      return { calls, usd: +r.usd.toFixed(4) };
    } finally { for (const k of Object.keys(env)) delete process.env[k]; }
  };
  assert.deepEqual(await seen('lt'), { calls: [['claude-opus-5-6', 'low', false], ['claude-opus-5-5', 'medium', true]], usd: 0.048 });
  assert.deepEqual(await seen('en'), { calls: [['claude-sonnet-5-6', 'medium', false]], usd: 0.012 });
  assert.deepEqual(await seen('lt', { SIGN_SETUP_LT: 'today' }), { calls: [['claude-opus-5-5', 'medium', false], ['claude-opus-5-5', 'low', false]], usd: 0.048 });
  assert.deepEqual((await seen('en', { SIGN_SETUP_LT: 'today' })).calls[0][0], 'claude-sonnet-5-6');
  await assert.rejects(seen('lt', { SIGN_SETUP_LT: 'opus' }), /is unknown/);
  assert.equal(setupFor('en'), SETUPS.sonnet56);
});

test('storing: missing signs are filled in later; complete or given-up editions cost nothing', async () => {
  const want = { lang: 'en', cadence: 'daily', start: '2026-12-24', end: '2026-12-24' };
  const db = fakeDb([edition('2026-12-24', SIGN_KEYS.slice(0, 11))]);
  let calls = 0;
  const deps = { query: db.query, getSky: async () => SKY.day, generate: async (o) => { calls++; return reply(o.schema.properties.signs.items.properties.sign.enum.map((k) => good(k))); } };
  assert.equal((await fillEdition(want, deps)).written, 1);
  assert.equal(Object.keys(db.rows[0].data.signs).length, 12);
  assert.equal(await fillEdition(want, deps), null);
  const stuck = fakeDb([edition('2026-12-24', [], { attempts: MAX_ATTEMPTS })]);
  assert.equal(await fillEdition(want, { ...deps, query: stuck.query }), null);
  assert.equal(calls, 1);
});

test('writing: without the editor, texts with an unsettled topic are held and the failure is recorded', async () => {
  const risky = `${fill(50, 'ram')} Galite netekti kantrybės.`;
  const ctx = { lang: 'lt', cadence: 'daily', sky: SKY.day };
  const lt = (k) => good(k, { summary: `${SIGN_DAT_LT[k]} ketvirtadienis bus ramus, o vakare pagelbės vienas atviras pokalbis namuose su artimaisiais.`, why: 'Mėnulio pilnatis Vėžyje pagyvins namų temą, todėl jausmai bus arčiau paviršiaus.', ...(k === 'leo' ? { text: risky } : {}) });
  const found = checkSign(lt('leo'), { ...ctx, key: 'leo' }).filter((x) => x.rule === 'banned_topic');
  const generate = async (o) => {
    if (o.role === 'lt_editor') throw Object.assign(new Error('broke off'), { usage: { input_tokens: 1e6, output_tokens: 0 }, model: 'claude-opus-5-5' });
    return reply(o.schema.properties.signs.items.properties.sign.enum.map(lt));
  };
  const r = await writeEdition({ ...ctx, generate, setup: SETUPS.opus56 });
  assert.ok(found.length, 'the example must trip the topic check');
  assert.deepEqual(Object.keys(r.held), ['leo']);
  assert.match(r.problems[0], /editor failed/);
  assert.ok(r.usd >= 4, 'the failed editor call is paid for');
});

test('storing: an answer that breaks off after it started counts as an attempt and its cost is kept', async () => {
  const sent = [];
  const server = http.createServer((req, res) => {
    sent.push(req.url);
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const ev = (type, o) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...o })}\n\n`);
    ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-sonnet-5-6', content: [], stop_reason: null, usage: { input_tokens: 1000, output_tokens: 1 } } });
    ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
    ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'x'.repeat(3000) } });
    setTimeout(() => res.destroy(), 50);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  // The shared client is pointed at the fake server with a fake key: this test must never reach the paid API.
  const { generateJSON, client } = await import('../src/llm.js');
  const real = { baseURL: client.baseURL, apiKey: client.apiKey, maxRetries: client.maxRetries };
  Object.assign(client, { baseURL: `http://127.0.0.1:${server.address().port}`, apiKey: 'test', maxRetries: 0 });
  const db = fakeDb();
  const want = { lang: 'en', cadence: 'daily', start: '2026-12-24', end: '2026-12-24' };
  try {
    await assert.rejects(fillEdition(want, { query: db.query, getSky: async () => SKY.day, generate: generateJSON }));
  } finally { Object.assign(client, real); server.closeAllConnections(); server.close(); }
  assert.equal(sent.length, 1);
  assert.equal(db.rows[0].attempts, 1);
  assert.ok(db.rows[0].usd >= 0.01, `usd ${db.rows[0].usd}`);
  assert.match(db.rows[0].data.problems[0], /writing failed/);
});

test('storing: an unreachable API does not use up an attempt, a bad answer does', async () => {
  const want = { lang: 'en', cadence: 'daily', start: '2026-12-24', end: '2026-12-24' };
  const run = async (err) => {
    const db = fakeDb();
    await assert.rejects(fillEdition(want, { query: db.query, getSky: async () => SKY.day, generate: async () => { throw err; } }));
    return db.rows[0].attempts;
  };
  assert.equal(await run(new Anthropic.APIConnectionError({ message: 'offline' })), 0);
  assert.equal(await run(new Error('invalid JSON')), 1);
  process.env.SIGN_SETUP_EN = 'opuss';
  try {
    const db = fakeDb();
    await assert.rejects(fillEdition(want, { query: db.query, getSky: async () => SKY.day, generate: async () => assert.fail('called') }), /is unknown/);
    assert.equal(db.rows.length, 0);
  } finally { delete process.env.SIGN_SETUP_EN; }
});

// ---------------------------------------------------------------- pages
const viewAt = (iso, rows) => loadView('en', 'daily', { now: new Date(iso), query: fakeDb(rows).query });

test('view: turns over at midnight and shows the next day when it is ready', async () => {
  const rows = [edition('2026-12-24'), edition('2026-12-25')];
  const before = await viewAt('2026-12-24T23:59:00Z', rows);
  assert.deepEqual([before.signs.aries.period.start, before.nextSigns.aries.period.start], ['2026-12-24', '2026-12-25']);
  const after = await viewAt('2026-12-25T00:01:00Z', rows);
  assert.deepEqual([after.signs.aries.period.start, after.nextSigns.aries], ['2026-12-25', undefined]);
  assert.equal(await viewAt('2026-12-24T10:00:00Z', []), null);
});

test('page: a missing text falls back to the earlier one, says so, keeps its real date and is not indexed', async () => {
  const view = await viewAt('2026-12-25T10:00:00Z', [edition('2026-12-24'), edition('2026-12-25', SIGN_KEYS.slice(1))]);
  const html = signPage({ view, key: 'aries', base, langs });
  assert.match(html, /still being prepared/);
  assert.match(html, /<h1>.*Aries Daily Horoscope – December 24, 2026<\/h1>/s); // not "today"
  assert.match(html, /name="robots" content="noindex/);
  assert.match(signPage({ view, key: 'taurus', base, langs }), /Taurus Horoscope Today – December 25, 2026/);
  assert.doesNotMatch(sitemap({ base, langs: ['en'], views: { en: { daily: view } } }), /daily\/aries</);
});

test('page: canonical, languages, structured data and the Markdown twin agree; model text is escaped', async () => {
  const row = edition('2026-12-24');
  row.data.signs.aries.summary = 'Aries </script><script>alert(1)</script> "quoted"';
  const view = await viewAt('2026-12-24T10:00:00Z', [row]);
  const html = signPage({ view, key: 'aries', base, langs });
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /<link rel="canonical" href="https:\/\/example\.test\/horoscopes\/daily\/aries">/);
  assert.match(html, /hreflang="lt" href="https:\/\/example\.test\/horoskopai\/dienos\/avinas"/);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
  assert.deepEqual(ld.map((x) => x['@type']), ['Article', 'BreadcrumbList']);
  assert.equal(ld[0].temporalCoverage, '2026-12-24');
  assert.equal(ld[0].dateModified, '2026-12-24T00:00:00.000Z'); // written the day before, valid from midnight
  const md = signMarkdown({ view, key: 'taurus', base });
  assert.match(md, /^# Taurus Horoscope Today – December 24, 2026/);
  assert.match(md, /\*\*taurus can expect/);
  assert.equal((cadenceMarkdown({ view, base }).match(/^## .* – December 24, 2026$/gm) || []).length, 12);
  assert.equal((cadencePage({ view, base, langs }).match(/class="sign"/g) || []).length, 12);
});

test('addresses: every sign resolves in both languages; root, robots and llms.txt list what exists', () => {
  for (const lang of langs) {
    for (const k of SIGN_KEYS) {
      const [, , c, s] = signPath(lang, 'monthly', k).split('/');
      assert.deepEqual([cadenceOf(lang, c), signOf(lang, s)], ['monthly', k]);
      assert.match(s, /^[a-z]+$/);
    }
  }
  assert.equal(signPath('lt', 'daily', 'capricorn'), '/horoskopai/dienos/oziaragis');
  assert.equal((rootPage({ lang: 'lt', base, langs }).match(/href="\/horoskopai\/(dienos|savaites|menesio)\/[a-z]+"/g) || []).length, 36);
  assert.match(robots(base), /Sitemap: https:\/\/example\.test\/sitemap\.xml/);
  assert.match(llmsTxt({ base, langs }), /horoskopai\/dienos\.md/);
  assert.doesNotMatch(llmsTxt({ base, langs: ['lt'] }), /horoscopes\/daily/);
});
