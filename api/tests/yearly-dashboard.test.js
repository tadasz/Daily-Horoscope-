// Admin page for held 2027 readings: which texts can be edited, where the checks' findings stand, what each button says.
// No network, no Postgres, no browser (the page itself: tests/yearly-admin.spec.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

import { buildJobs, checkOutput } from '../src/services/yearly.js';
import { yearlyAdminRouter } from '../src/routes/yearly.js';
import { mockGenerateFor } from '../../eval/run.js';
import {
  partsOf, withEdits, findRanges, locateFlag, flagState, pieceLabel, whoFor, retryNotice, releaseResult,
} from '../../landing/admin-yearly.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = (f) => JSON.parse(fs.readFileSync(path.join(here, '../../eval/fixtures', f), 'utf8'));
const { people } = fx('people.json');
const astro = fx('astro.json');
const P = (id) => people.find((p) => p.id === id);
const job = buildJobs({ people: [P('tomas')], astro, langs: ['lt'], products: ['personal'] })[0];
const reading = async () => (await mockGenerateFor(job, 'mock')({})).data;
const at = (parts, p) => parts.findIndex((x) => x.path.join('.') === p);
const slices = (text, term) => findRanges(text, term).map(([a, b]) => text.slice(a, b));

test('every text of a reading is editable; names, topics and keys are not', async () => {
  const parts = partsOf(await reading());
  for (const p of ['headline', 'glance.careful', 'overview', 'areas.2.text', 'months.0.text', 'months.11.why', 'months.4.best_day.date', 'key_days.0.text', 'closing', 'motto']) {
    assert.ok(at(parts, p) >= 0, p);
  }
  assert.equal(parts[at(parts, 'months.2.text')].label, 'March');
  assert.equal(parts[at(parts, 'months.2.best_day.date')].type, 'date');
  assert.ok(parts[at(parts, 'months.2.why')].optional && !parts[at(parts, 'months.2.text')].optional);
  assert.ok(!parts.some((x) => ['key', 'group', 'month'].includes(x.path.at(-1))));

  const pair = partsOf({ connections: [{ a: 'Rasa', b: 'Tomas', topic: 'money', text: 'x' }] });
  assert.deepEqual(pair.map((x) => [x.path.join('.'), x.label]), [['connections.0.text', 'Rasa and Tomas']]);
  assert.deepEqual(partsOf(null), []); // both attempts failed: nothing to edit
});

test('an edit changes that text and nothing else', async () => {
  const data = await reading();
  const before = structuredClone(data);
  const out = withEdits(data, [{ path: ['months', 2, 'text'], value: 'Naujas tekstas.' }]);
  assert.deepEqual(data, before, 'the original is not touched');
  assert.equal(out.months[2].text, 'Naujas tekstas.');
  out.months[2].text = before.months[2].text;
  assert.deepEqual(out, before);
});

test('flagged words are found as whole words, in any case, with Lithuanian letters and punctuation', () => {
  assert.deepEqual(slices('Šeima ir šeimai: ŠEIMA.', 'šeima'), ['Šeima', 'ŠEIMA']);
  assert.deepEqual(slices('Žygis, ne ėjimas žygiu', 'žygis'), ['Žygis']);
  assert.deepEqual(slices('Išbandykite naują, Mato pomėgį.', 'naują mato pomėgį'), ['naują, Mato pomėgį']); // joined by month_repetition
  assert.deepEqual(slices('Kaina (5 €)? Taip. Kaina 5', '(5 €)?'), ['(5 €)?']); // no regular expressions from the text
  assert.deepEqual(slices('tekstas', ''), []);
});

test('findings of the real checks lead to the text to fix, and close once it is fixed', async () => {
  const data = await reading();
  data.months[2].text += ' Susitikite 2027-03-05 prie jūros.';
  data.closing += ' Bus happy metai.';
  const computed = data.months[4].best_day.date;
  data.months[4].best_day.date = '2027-05-31';
  const parts = partsOf(data);
  const flags = checkOutput(job, data).filter((v) => v.severity === 'error').map((v) => ({ ...v, ...locateFlag(v, parts, 'personal_page') }));
  const flag = (rule) => flags.find((v) => v.rule === rule);
  assert.deepEqual(flag('iso_date').at, [at(parts, 'months.2.text')]);
  assert.deepEqual(flag('english_in_lt').at, [at(parts, 'closing')]);
  assert.deepEqual(flag('best_day').at, [at(parts, 'months.4.best_day.date')]);

  const values = parts.map((p) => p.value);
  assert.equal(flagState(flag('best_day'), parts, values.map((v) => (v === '2027-05-31' ? '2027-05-30' : v))), 'open', 'another wrong date');
  for (const [rule, p, fixed] of [['iso_date', 'months.2.text', 'Susitikite kovo 5 d.'], ['english_in_lt', 'closing', 'Bus laimingi metai.'], ['best_day', 'months.4.best_day.date', computed]]) {
    assert.equal(flagState(flag(rule), parts, values), 'open', rule);
    values[at(parts, p)] = fixed;
    assert.equal(flagState(flag(rule), parts, values), 'fixed', rule);
  }
});

test('findings without a place in the text are listed, never marked at random', () => {
  const parts = partsOf({ text: 'Tomas ir Rasa jaus trauką. Tomas mėgsta meilę muzikai.' });
  const place = (v, kind = 'family_month') => locateFlag(v, parts, kind);
  for (const v of [{ rule: 'structure', match: '', detail: 'months: 0' }, { rule: 'length', match: 'Tomas' }, { rule: 'overused', match: 'ne tiek, kiek' }, { rule: 'x' }]) {
    assert.deepEqual(place(v).at, [], v.rule);
    assert.equal(flagState(place(v), parts, parts.map((p) => p.value)), 'unplaced');
  }
  // several words in one finding: each is marked
  assert.deepEqual(place({ rule: 'romance_between_members', match: 'trauką, meilę' }).terms, ['trauką', 'meilę']);
  assert.deepEqual(place({ rule: 'tic_ne_o', match: 'trauką | nėra tokio' }).terms, ['trauką']);
  // love words are only wrong next to two names: another member's own text stays unmarked
  const table = partsOf({ members: [{ name: 'Rasa', text: 'Rasa ir Tomas jaus meilę.' }, { name: 'Ona', text: 'Ona jaus meilę muzikai.' }] });
  const v = { rule: 'romance_between_members', match: 'meilę', sentence: 'Rasa ir Tomas jaus meilę.' };
  assert.deepEqual(locateFlag(v, table, 'group_table').at, [0]);
});

const month = (id, m, extra = {}) => ({ id, order_id: 'o1', kind: 'family_month', job_key: `family_month:o1:${m}:lt`, group_kind: 'family', people: ['Rasa', 'Tomas'], est_usd: 0.1, ...extra });
const personal = { id: 'p', order_id: 'o1', kind: 'personal_page', job_key: 'personal:x:lt', name: 'Tomas', people: ['Rasa', 'Tomas'], est_usd: 0.46 };

test('labels say which piece it is and for whom', () => {
  assert.equal(pieceLabel(month('a', 3)), 'Family month: March');
  assert.equal(pieceLabel(month('a', 12, { group_kind: 'friends' })), 'Friends’ month: December');
  assert.equal(whoFor(month('a', 3, { group_name: 'Petraičiai' })), 'Petraičiai: Rasa, Tomas');
  assert.deepEqual([pieceLabel(personal), whoFor(personal)], ['Personal reading', 'Tomas']);
});

test('"Write again" says that every held piece of the order is rewritten, what it costs, and when it will wait', () => {
  const rows = [month('a', 3), personal, month('z', 5, { order_id: 'other' })];
  const open = { budget: { left_usd: 12 }, launch: { checks: { 'YEARLY_GENERATION is on': true } } };
  const text = retryNotice(rows[0], rows, open);
  assert.match(text, /all 2 held pieces of this order again: Family month: March, Tomas \(personal\)\. This costs about \$0\.56\. Your edits to them are lost\./);
  assert.ok(!/May|waits/.test(text));
  assert.match(retryNotice(rows[2], rows, open), /^The AI writes this piece again\. This costs about \$0\.10\./);
  assert.match(retryNotice(rows[2], rows, { ...open, budget: { left_usd: 0 } }), /budget is used up, so it waits/);
  assert.match(retryNotice(rows[2], rows, { ...open, launch: { checks: { 'YEARLY_GENERATION is on': false } } }), /switched off/);
});

test('after a release: emailed, still waiting for other pieces, or the email failed', () => {
  const a = month('a', 3);
  assert.equal(releaseResult(a, { status: 'sent' }, []), 'Released. The group email is sent.');
  // a held personal reading does not hold back the group email; another month does
  assert.equal(releaseResult(a, { status: 'partly_held' }, [personal]), 'Released. The group email is sent.');
  assert.match(releaseResult(a, { status: 'partly_held' }, [month('b', 4), personal]), /still waits for 1 more piece\./);
  assert.equal(releaseResult(personal, { status: 'partly_held' }, [a]), 'Released and emailed.');
  assert.match(releaseResult(personal, { status: 'failed' }, []), /could not be sent/);
});

test('the page needs the admin token, is not cached or indexed, and never builds HTML from text', async () => {
  const server = express().use('/admin/yearly', yearlyAdminRouter).listen(0);
  try {
    const url = `http://127.0.0.1:${server.address().port}/admin/yearly/dashboard`;
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await fetch(`${url}?token=wrong`)).status, 401);
    const res = await fetch(`${url}?token=${process.env.ADMIN_TOKEN || 'gato-admin-2026'}`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /html/);
    assert.match(res.headers.get('cache-control'), /no-store/);
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer'); // the token is in the address
    assert.match(await res.text(), /src="\/admin-yearly\.js"/);
  } finally {
    server.close();
  }
  const src = fs.readFileSync(path.join(here, '../../landing/admin-yearly.js'), 'utf8');
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(src));
});
