// Yearly 2027 product path: signup parsing, retry-then-hold gate, email rendering, order processing.
// No network, no Postgres, no API key: generation, DB and sending are test doubles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildJobs, runJobWithRetry, generateYearly, monthRepetition, familyMonthFacts, holidayTrips, homeHolidayDays, checkOutput } from '../src/services/yearly.js';
import { buildBrief, holidays } from '../src/services/yearly-brief.js';
import { renderYearlyEmail, renderGroupEmail, technicalAppendix, fixDates } from '../src/services/yearly-email.js';
import {
  parseSignup, parseBirthDate, toPipeline, processOrder, deliverOrder, approveReading, budgetLeft, estimateUsd, pieceUsd, links, FAMILY_MONTHS,
} from '../src/services/yearly-orders.js';
import { personalPage, groupPage, groupRows, orderView, privacyPage, SHARE_TEXT } from '../src/services/yearly-pages.js';
import { rateLimit, clientIp } from '../src/rate-limit.js';
import { partsOf, locateFlag, withEdits } from '../../landing/admin-yearly.js';
import { mockGenerateFor } from '../../eval/run.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = (f) => JSON.parse(fs.readFileSync(path.join(here, '../../eval/fixtures', f), 'utf8'));
const { people } = fx('people.json');
const astro = fx('astro.json');
const P = (id) => people.find((p) => p.id === id);

/** A generate() double for a set of jobs: drafts via the eval mock, editor calls return the text unchanged. */
function mockGenerate(jobs, { breakDraft = () => false, tweak = (job, data) => data } = {}) {
  const byUser = new Map(jobs.map((j) => [j.prompt.user, j]));
  const calls = [];
  const gen = async (args) => {
    // family months get the earlier months appended to their prompt → match by prefix
    const exact = byUser.get(args.user);
    const j = exact || jobs.find((x) => args.user.startsWith(`${x.prompt.user}\n\n`));
    if (j && !exact) calls.push({ key: j.key, step: 'prompt', user: args.user });
    if (j) {
      calls.push({ key: j.key, step: 'draft' });
      const r = await mockGenerateFor(j, 'mock')(args);
      if (breakDraft(j, calls.filter((c) => c.key === j.key && c.step === 'draft').length)) r.data = { ...r.data, months: [] };
      r.data = tweak(j, r.data);
      return r;
    }
    const i = args.user.lastIndexOf('TEKSTAS (JSON):\n');
    assert.ok(i > 0, 'unknown prompt');
    calls.push({ step: 'editor' });
    return { data: JSON.parse(args.user.slice(i + 16)), usage: { input_tokens: 10, output_tokens: 10 }, model: 'mock', requestedModel: 'mock' };
  };
  gen.calls = calls;
  return gen;
}

test('signup: birth time modes, explicit group kind, country, consent, dd.mm.yyyy', () => {
  assert.equal(parseBirthDate('24.06.1986'), '1986-06-24');
  assert.equal(parseBirthDate('1986-06-24'), '1986-06-24');
  assert.equal(parseBirthDate('31.02.1986'), null);
  const ok = parseSignup({
    email: 'A@b.lt', group_kind: 'friends', group_name: 'Kursiokai', consent: 'on',
    people: [
      { name: 'Rasa', gender: 'f', birth_date: '12.03.1990', birth_time_mode: 'exact', birth_time: '7:05', birth_place: 'Kaunas' },
      { name: 'Tomas', birth_date: '1985-01-02', birth_time_mode: 'morning', country: 'gb' },
    ],
  }, { today: '2026-12-15' });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.order.group_kind, 'friends');
  assert.equal(ok.order.email, 'a@b.lt');
  assert.equal(ok.people[0].birth_time, '07:05');
  assert.equal(ok.people[1].birth_time, null); // approximate window: stored, but no time reaches the chart
  assert.equal(ok.people[1].birth_time_mode, 'morning');
  assert.equal(ok.people[1].gender, 'm'); // guessed from the name when the form leaves it out
  assert.equal(ok.people[1].country, 'GB');
  assert.equal(ok.people[1].birth_place, null);

  const bad = parseSignup({ email: 'x', group_kind: 'family', people: [{ name: 'A', birth_date: '2030-01-01' }] }, { today: '2026-12-15' });
  assert.ok(['email', 'group_size', 'people[0].birth_date'].every((e) => bad.errors.includes(e)));
  assert.ok(parseSignup({ email: 'a@b.lt', group_kind: 'family', people: [{ name: 'A', birth_date: '1990-01-01' }, { name: 'B', birth_date: '1991-01-01' }] }).errors.includes('consent'));
  assert.ok(parseSignup({ email: 'a@b.lt', people: [{ name: 'A', birth_date: '1990-01-01', birth_time_mode: 'exact', birth_time: '25:00' }] }).errors.includes('people[0].birth_time'));
});

test('toPipeline: only an exact time reaches the chart; family/friends is explicit', () => {
  const order = { id: 'o1', group_kind: 'friends', group_name: 'Kursiokai', lang: 'lt' };
  const rows = [
    { id: 'p2', position: 1, name: 'Tomas', gender: 'm', birth_date: '1985-01-02', birth_time_mode: 'morning', birth_time: null, country: 'GB' },
    { id: 'p1', position: 0, name: 'Rasa', gender: 'f', birth_date: new Date('1990-03-12T00:00:00Z'), birth_time_mode: 'exact', birth_time: '07:05:00', birth_place: 'Kaunas', country: 'LT' },
  ];
  const x = toPipeline(order, rows);
  assert.deepEqual(x.people.map((p) => p.id), ['p1', 'p2']);
  assert.equal(x.people[0].birth_time, '07:05');
  assert.equal(x.people[0].birth_date, '1990-03-12');
  assert.equal(x.people[0].city, 'Kaunas');
  assert.equal(x.people[1].birth_time, undefined);
  assert.deepEqual(x.groups, [{ id: 'o1', name: 'Kursiokai', kind: 'friends', memberIds: ['p1', 'p2'] }]);
  assert.deepEqual(toPipeline({ ...order, group_kind: 'self' }, rows.slice(1)).groups, []);
});

test('holidays: someone living outside LT/GB/IE gets no Lithuanian state or folk days', () => {
  const no = holidays(2027, 'NO').map((h) => h.lt);
  assert.ok(no.includes('Kūčios') && no.includes('Velykos'));
  assert.ok(!no.includes('Joninės') && !no.includes('Vasario 16-oji'));
  assert.ok(holidays(2027, 'LT').some((h) => h.lt === 'Joninės'));
});

test('retry gate: a reading with errors is drafted again once, then held for a human', async () => {
  const jobs = buildJobs({ people: [P('tomas')], astro, langs: ['lt'], products: ['personal'] });
  // first draft broken (no months → structure error), second fine
  let gen = mockGenerate(jobs, { breakDraft: (j, n) => n === 1 });
  let r = await runJobWithRetry(jobs[0], { generate: gen });
  assert.equal(r.status, 'ready');
  assert.equal(r.attempts, 2);
  assert.equal(r.edited, true); // LT: editor pass ran
  assert.ok(r.history[0].errors.some((e) => e.rule === 'structure'));
  // always broken → held after exactly 2 attempts (draft + 1 retry), never more
  gen = mockGenerate(jobs, { breakDraft: () => true });
  r = await runJobWithRetry(jobs[0], { generate: gen });
  assert.equal(r.status, 'held');
  assert.equal(r.attempts, 2);
  assert.equal(gen.calls.filter((c) => c.step === 'draft').length, 2);
  // a failed call counts the same way
  let n = 0;
  r = await runJobWithRetry(jobs[0], { generate: async () => { n++; throw new Error('boom'); } });
  assert.equal(r.status, 'held');
  assert.equal(n, 2);
});

test('email: full reading, decided labels, dates as "rugpjūčio 30 d.", code appendix, technical part gated', () => {
  const brief = buildBrief(P('tomas'), astro.people.tomas, { year: 2027 });
  const job = buildJobs({ people: [P('tomas')], astro, langs: ['lt'], products: ['personal'] })[0];
  return mockGenerateFor(job, 'mock')({}).then(({ data }) => {
    data.months[0].fonas = 'Tai truks iki 2027-08-30.';
    data.months[3].why = 'Saturnas, kantrybės planeta, padės.';
    const full = renderYearlyEmail({ data, brief, astroP: astro.people.tomas, technical: 'full' });
    for (const s of ['Platesnis kontekstas:', 'Metų devizas:', 'Trumpai', 'Geriausi mėnesiai', 'Svarbiausios dienos', 'Į 2028-uosius', 'Kodėl:',
      'Palankios ir nepalankios 2027 m. dienos', 'Techninis astrologijos priedas', 'rugpjūčio 30 d.']) {
      assert.ok(full.text.toLocaleLowerCase('lt').includes(s.toLocaleLowerCase('lt')), s);
      assert.ok(full.html.includes(s), `html: ${s}`);
    }
    assert.ok(!/\b2027-\d\d-\d\d\b/.test(full.text), 'no ISO dates');
    assert.ok(!/\b2027-\d\d-\d\d\b/.test(full.html), 'no ISO dates in HTML');
    assert.ok(!/Ilgesnis fonas|Šūkis/.test(full.text), 'old labels gone');
    assert.match(full.text, /Mėnulis: nežinomas/); // no birth time → no Moon sign
    const teaser = renderYearlyEmail({ data, brief, astroP: astro.people.tomas, technical: 'teaser', upgradeUrl: 'https://x/premium' });
    assert.ok(!teaser.text.includes('Ilgieji tranzitai') && teaser.text.includes('https://x/premium'));
    assert.ok(teaser.text.includes('Palankios ir nepalankios 2027 m. dienos'), 'days table is always included');
    const none = renderYearlyEmail({ data, brief, technical: 'none' });
    assert.ok(!none.text.includes('Techninis'));
    assert.equal(fixDates('iki 2027-08-30', 'lt'), 'iki rugpjūčio 30 d.');
  });
});

test('technical appendix: "jūs"-neutral wording, Moon and rising only with a birth time', () => {
  const t = technicalAppendix(astro.people.gintare, { lang: 'lt' });
  assert.ok(t.signs.moon && t.signs.rising);
  assert.ok(t.transits.length > 3);
  assert.ok(t.transits.every((x) => !/\btavo\b/.test(x.text)));
  assert.ok(t.eclipses.every((x) => /d\. – (Saulės|Mėnulio) užtemimas/.test(x.text)));
  assert.equal(technicalAppendix(astro.people.tomas).signs.moon, null);
});

test('group email: friends are not called a family', () => {
  const e = renderGroupEmail({ kind: 'friends', name: null, table: { title: 'T', intro: 'I', members: [{ name: 'A', headline: 'h', text: 't', motto: 'm' }] }, months: [{ month: 1, text: 'x' }] });
  assert.match(e.subject, /draugų/);
  assert.ok(!/šeim/i.test(e.text));
});

/** Minimal in-memory stand-in for the three yearly tables (only the statements yearly-orders.js issues). */
function fakeDb(order, ppl) {
  const db = { orders: [order], people: ppl, readings: [] };
  const query = async (sql, params = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();
    if (s.startsWith('SELECT * FROM yearly_orders WHERE id')) return { rows: db.orders.filter((o) => o.id === params[0]) };
    if (s.startsWith('SELECT * FROM yearly_people WHERE order_id')) return { rows: db.people };
    if (s.startsWith('SELECT * FROM yearly_people WHERE id')) return { rows: db.people.filter((p) => p.id === params[0]) };
    if (s.startsWith('UPDATE yearly_orders SET status = $2')) { Object.assign(db.orders[0], { status: params[1], error: params[2] }); return { rows: [] }; }
    if (s.startsWith('UPDATE yearly_orders SET usage = $2')) { db.orders[0].usage = JSON.parse(params[1]); return { rows: [] }; }
    if (s.startsWith("UPDATE yearly_orders SET status = 'generating'")) { db.orders[0].status = 'generating'; return { rows: [] }; }
    if (s.startsWith('INSERT INTO yearly_readings')) {
      const [order_id, person_id, job_key, kind, lang, status, attempts, data, draft, violations, , , input, astroP] = params;
      const row = { id: `r${db.readings.length + 1}`, order_id, person_id, job_key, kind, lang, status, attempts, data: JSON.parse(data),
        draft: JSON.parse(draft), violations: JSON.parse(violations), input: JSON.parse(input), astro: JSON.parse(astroP) };
      db.readings.push(row);
      return { rows: [row] };
    }
    if (s.startsWith("UPDATE yearly_readings SET status = 'sent'")) { db.readings.find((r) => r.id === params[0]).status = 'sent'; return { rows: [] }; }
    if (s.startsWith("UPDATE yearly_readings SET status = 'approved'")) { Object.assign(db.readings.find((r) => r.id === params[0]), { status: 'approved', data: JSON.parse(params[1]) }); return { rows: [] }; }
    if (s.startsWith('SELECT * FROM yearly_readings WHERE id')) return { rows: db.readings.filter((r) => r.id === params[0]) };
    if (s.startsWith('SELECT * FROM yearly_readings WHERE order_id')) return { rows: db.readings.map((r) => ({ ...r })) };
    if (s.startsWith('SELECT premium FROM users')) return { rows: [] };
    throw new Error(`fakeDb: unexpected SQL: ${s.slice(0, 80)}`);
  };
  return { db, query };
}

const CODES = { share_code: 'a'.repeat(32), ref_code: 'ref1234567' };
/** Family order of Tomas and Gintarė with the jobs generateYearly will build, so the mock can answer each prompt. */
function familyOrder(extra = {}) {
  const order = { id: 'o1', email: 'creator@x.lt', lang: 'lt', group_kind: 'family', group_name: null, status: 'pending', ...CODES, ...extra };
  const ppl = ['tomas', 'gintare'].map((id, i) => ({ id, position: i, name: P(id).name, gender: P(id).gender, birth_date: P(id).birth_date,
    birth_time_mode: P(id).birth_time ? 'exact' : 'unknown', birth_time: P(id).birth_time || null, birth_place: P(id).city, country: 'LT', email: null }));
  const input = toPipeline(order, ppl);
  const jobs = buildJobs({ people: input.people, groups: input.groups.map((g) => ({ ...g, members: g.memberIds.map((id) => input.people.find((p) => p.id === id)) })), astro, langs: ['lt'], familyMonths: FAMILY_MONTHS });
  return { order, ppl, jobs, ...fakeDb(order, ppl) };
}
const quiet = async (fn) => { const e = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = e; } };

test('processOrder: ready readings are emailed, a held one waits; approval sends it', async () => {
  const order = { id: 'o1', email: 'creator@x.lt', lang: 'lt', group_kind: 'family', group_name: null, ...CODES };
  const ids = ['tomas', 'gintare'];
  const ppl = ids.map((id, i) => ({ id, position: i, name: P(id).name, gender: P(id).gender, birth_date: P(id).birth_date,
    birth_time_mode: P(id).birth_time ? 'exact' : 'unknown', birth_time: P(id).birth_time || null, birth_place: P(id).city, country: 'LT',
    email: id === 'gintare' ? 'gintare@x.lt' : null }));
  const { db, query } = fakeDb(order, ppl);
  const sent = [];
  const send = async (to, rendered) => { sent.push({ to: to.email, subject: rendered.subject, text: rendered.text }); };
  // the jobs generateYearly will build, so the mock can answer each prompt
  const input = toPipeline(order, ppl);
  const jobs = buildJobs({ people: input.people, groups: input.groups.map((g) => ({ ...g, members: g.memberIds.map((id) => input.people.find((p) => p.id === id)) })), astro, langs: ['lt'], familyMonths: FAMILY_MONTHS });
  const generate = mockGenerate(jobs, { breakDraft: (j) => j.key === 'personal:tomas:lt' });

  const res = await processOrder('o1', { query, send, generate, astro });
  assert.equal(res.status, 'partly_held');
  const tomas = db.readings.find((r) => r.job_key === 'personal:tomas:lt');
  assert.equal(tomas.status, 'held');
  assert.equal(tomas.attempts, 2);
  assert.ok(db.readings.find((r) => r.job_key === 'personal:gintare:lt').draft, 'draft stored next to the final');
  assert.ok(sent.some((x) => x.to === 'gintare@x.lt' && /Gintarė/.test(x.subject)), 'own email when given');
  const groupMail = sent.find((x) => x.to === 'creator@x.lt' && /šeimos/.test(x.subject));
  assert.ok(groupMail, 'group email to the creator');
  for (const m of ['Sausis', 'Birželis', 'Gruodis']) assert.ok(groupMail.text.includes(`ŠEIMOS MĖNUO: ${m.toLocaleUpperCase('lt')}`), m);
  assert.ok(!sent.some((x) => /Tomas/.test(x.subject)), 'held reading not emailed');
  // a family/friends piece for every month, all in the one group email
  const months = db.readings.filter((r) => r.kind === 'family_month');
  assert.deepEqual(months.map((r) => +r.job_key.split(':')[2]).sort((a, b) => a - b), FAMILY_MONTHS);
  assert.ok(months.every((r) => r.status === 'sent'));

  // a human fixes and approves it
  const fixed = (await mockGenerateFor(jobs.find((j) => j.key === 'personal:tomas:lt'), 'mock')({})).data;
  await approveReading(tomas.id, { data: fixed }, { query, send });
  assert.ok(sent.some((x) => x.to === 'creator@x.lt' && /Tomas/.test(x.subject)));
  assert.equal(db.orders[0].status, 'sent');
});

test('admin release: an edited family month goes out in the one group email; never while the order is still being written', async () => {
  const { db, query, jobs } = familyOrder();
  const sent = [];
  const send = async (to, r) => { sent.push(r); };
  const tweak = (j, data) => (j.key === 'family_month:o1:3:lt' ? { text: `${data.text} Susitikite 2027-03-05 prie jūros.` } : data);
  await processOrder('o1', { query, send, generate: mockGenerate(jobs, { tweak }), astro });
  const march = db.readings.find((r) => r.job_key === 'family_month:o1:3:lt');
  assert.equal(march.status, 'held');
  assert.ok(march.violations.some((v) => v.rule === 'iso_date' && v.match === '2027-03-05'));
  assert.equal(sent.filter((m) => /šeimos/.test(m.subject)).length, 0, 'one held month holds back the group email');

  for (const [status, error] of [['generating', null], ['failed', 'AstroError: unreachable']]) {
    Object.assign(db.orders[0], { status, error });
    await assert.rejects(approveReading(march.id, {}, { query, send }), /not written yet/);
    assert.equal(march.status, 'held');
  }
  Object.assign(db.orders[0], { status: 'failed', error: 'delivery: Sweego error 500' }); // only an email failed: all is written

  // the same steps as the admin page: find the flagged words, edit that text, send the whole reading back
  const parts = partsOf(march.data);
  const { at } = locateFlag(march.violations.find((v) => v.rule === 'iso_date'), parts, march.kind);
  const data = withEdits(march.data, at.map((i) => ({ path: parts[i].path, value: parts[i].value.replace('2027-03-05', 'kovo 5 d.') })));
  const res = await approveReading(march.id, { data }, { query, send });
  assert.deepEqual([res.status, res.held, db.orders[0].status], ['sent', 0, 'sent']);
  const group = sent.filter((m) => /šeimos/.test(m.subject));
  assert.equal(group.length, 1);
  assert.ok(group[0].text.includes('Susitikite kovo 5 d. prie jūros.') && !group[0].text.includes('2027-03-05'));
});

test('family months: a recurring pair window is used only in its first month of the year', () => {
  const ids = ['gintare', 'tomas', 'ona', 'matas'];
  const members = ids.map(P);
  const briefs = members.map((m) => buildBrief(m, astro.people[m.id], { year: 2027 }));
  const seen = new Map();
  for (let month = 1; month <= 12; month++) {
    const { text } = familyMonthFacts(members, briefs, astro, month, { lang: 'lt' });
    const pairs = (text.split('POROS')[1] || '').split('\n').filter((l) => l.startsWith('- ')).map((l) => l.replace(/,\s[^,]*$/, '').replace(/^- /, ''));
    for (const k of pairs) {
      assert.ok(!seen.has(k), `"${k}" again in month ${month} (first in ${seen.get(k)})`);
      seen.set(k, month);
    }
  }
  assert.ok(seen.size > 0, 'some pair windows remain');
});

test('family months: repeated phrases and ideas from earlier months are flagged', () => {
  const names = ['Gintarė', 'Tomas', 'Ona', 'Matas'];
  const earlier = [
    'Birželio 4 d. Ona ir Matas galės išbandyti naują Mato pomėgį. Gintarė ir Ona tegul nesiginčija dėl smulkmenų.',
    'Liepos 2 d. Tomas ir Matas turės bendrą dieną. Dėl smulkmenų gali kilti trinčių.',
    'Rugsėjo 18-ąją jiems verčiau nesiginčyti dėl smulkmenų.',
  ];
  const v = monthRepetition('Lapkričio 12 d. Gintarė su Matu galės išbandyti naują Mato pomėgį, o ginčus dėl smulkmenų atidėkite.', earlier, { names });
  assert.ok(v.some((x) => x.match === 'išbandyti naują mato pomėgį'));
  assert.ok(v.some((x) => x.match === 'smulkmenų' && /3 earlier/.test(x.detail)));
  assert.ok(v.every((x) => x.severity === 'warning'));
  // names, months and ordinary words alone are not repetition
  assert.deepEqual(monthRepetition('Gruodis prasidės ramiai: Gintarė, Tomas ir Matas daugiau laiko praleis drauge.',
    ['Gintarė, Tomas ir Matas prasidės daugiau drauge.', 'Gintarė, Tomas ir Matas prasidės daugiau.', 'Gintarė, Tomas ir Matas daugiau.'], { names }), []);
});

test('family months are written in order; each prompt lists the months already written', async () => {
  const input = { people: ['gintare', 'tomas'].map(P), groups: [{ id: 'g', kind: 'family', memberIds: ['gintare', 'tomas'] }] };
  const jobs = buildJobs({ people: input.people, groups: [{ ...input.groups[0], members: input.people }], astro, langs: ['lt'], products: ['group'], familyMonths: [1, 2, 3] });
  const generate = mockGenerate(jobs);
  const out = await generateYearly({ ...input, astro, generate, products: ['group'], familyMonths: [1, 2, 3], kinds: ['family_month'] });
  assert.deepEqual(out.results.map((r) => r.key), ['family_month:g:1:lt', 'family_month:g:2:lt', 'family_month:g:3:lt']);
  const prompts = generate.calls.filter((c) => c.step === 'prompt');
  assert.deepEqual(prompts.map((c) => c.key), ['family_month:g:2:lt', 'family_month:g:3:lt']); // month 1 has nothing before it
  assert.match(prompts[0].user, /JAU PARAŠYTI ANKSTESNI MĖNESIAI[\s\S]*- sausis: /);
  assert.match(prompts[1].user, /- sausis: [\s\S]*- vasaris: /);
  assert.ok(out.jobs.find((j) => j.key === 'family_month:g:3:lt').check.earlier.length === 2);
});

test('travel windows are not trips; no trip is suggested on Kūčios, Christmas, New Year or Easter', () => {
  const home = homeHolidayDays(2027);
  for (const d of ['2027-12-24', '2027-12-25', '2027-12-31', '2027-01-01', '2027-03-28']) assert.ok(home.has(d), d);
  assert.ok(!home.has('2027-12-19'));
  // the live-run slip: "Gruodžio 22–24 d. jiedu kartu išvyks."
  const m = (t) => holidayTrips(t).map((x) => x.match);
  assert.deepEqual(m('Gruodžio 22–24 d. jiedu kartu išvyks. Grįžkite iki Kūčių.'), ['išvyks']);
  assert.deepEqual(m('Apie Naujuosius metus išvažiuokite į kalnus.'), ['išvažiuokite']);
  // not trips: travel checks, ordinary days, negation, coming home
  assert.deepEqual(m('Nuo spalio 7 iki 28 d. dukart tikrinkite kelionių bilietus.'), []);
  assert.deepEqual(m('Gruodžio 19 d. išvažiuokite į kalėdinę mugę mieste.'.replace('kalėdinę ', '')), []);
  assert.deepEqual(m('Per Velykas nevažiuokite toli – likite namie.'), []);
  assert.deepEqual(m('Grįžkite iki Kūčių, kad dvylika patiekalų lauktų visos šeimos.'), []);

  // family facts: a "travel" pair window is labelled as new experiences, never "kelionė"
  const members = ['gintare', 'tomas', 'ona', 'matas'].map(P);
  const briefs = members.map((x) => buildBrief(x, astro.people[x.id], { year: 2027 }));
  for (let month = 1; month <= 12; month++) {
    const pairs = familyMonthFacts(members, briefs, astro, month, { lang: 'lt' }).text.split('POROS')[1] || '';
    assert.ok(!/kelionė kartu|bendra kelionė/.test(pairs), `month ${month}`);
  }

  // checkOutput blocks it in a family month
  const fm = buildJobs({ people: members, groups: [{ id: 'g', kind: 'family', members }], astro, langs: ['lt'], products: ['group'], familyMonths: [12] })
    .find((j) => j.kind === 'family_month');
  assert.ok(checkOutput(fm, { text: 'Gruodžio 22–24 d. Tomas ir Matas kartu išvyks.' }).some((x) => x.rule === 'holiday_trip' && x.severity === 'error'));
});

test('an email outage costs nothing extra: readings are kept, only the unsent ones go out later', async () => {
  const { db, query, jobs } = familyOrder();
  const generate = mockGenerate(jobs);
  const sent = [];
  let down = true;
  const send = async (to, r) => { if (down && sent.length >= 1) throw new Error('Sweego error 500'); sent.push(r.subject); };
  const first = await quiet(() => processOrder('o1', { query, send, generate, astro }));
  assert.equal(first.status, 'failed');
  assert.match(db.orders[0].error, /^delivery: Sweego error 500/);
  assert.equal(sent.length, 1);
  assert.ok(db.readings.every((r) => ['ready', 'sent'].includes(r.status)), 'finished readings are kept');
  // the creator can still read everything on the web while email is down
  const view = orderView(db.orders[0], db.people, db.readings);
  assert.equal(view.status, 'sent');
  assert.ok(view.group && view.people.every((p) => p.url));

  down = false;
  const calls = generate.calls.length;
  const second = await deliverOrder('o1', { query, send });
  assert.equal(second.status, 'sent');
  assert.equal(generate.calls.length, calls, 'nothing generated again');
  assert.equal(sent.length, 3); // two personal readings + one group email
  assert.equal(new Set(sent).size, 3, 'nobody gets the same email twice');
});

test('an interrupted order (deploy, crash) reuses finished readings instead of paying for them again', async () => {
  const { db, query, jobs } = familyOrder();
  const generate = mockGenerate(jobs);
  const send = async () => {};
  await processOrder('o1', { query, send, generate, astro });
  // as if the API had stopped before the last three months were written
  db.readings.splice(0, db.readings.length, ...db.readings.filter((r) => !/family_month:o1:1[0-2]:/.test(r.job_key)).map((r) => ({ ...r, status: 'ready' })));
  db.orders[0].status = 'generating';
  const again = mockGenerate(jobs);
  const res = await processOrder('o1', { query, send, generate: again, astro });
  assert.equal(res.status, 'sent');
  assert.deepEqual([...new Set(again.calls.filter((c) => c.step === 'draft').map((c) => c.key))],
    ['family_month:o1:10:lt', 'family_month:o1:11:lt', 'family_month:o1:12:lt']);
  assert.equal(db.readings.length, jobs.length);
});

test('daily budget: counts people and groups started in the last 24 h', async () => {
  // the price of single pieces (shown before "Write again") adds up to the price of the order
  const pieces = ['personal_page', 'group_table', 'pair_connections', 'superlatives', ...FAMILY_MONTHS.map(() => 'family_month')];
  assert.ok(Math.abs(pieces.reduce((sum, k) => sum + pieceUsd(k), 0) - estimateUsd({ people: 1, group: true })) < 1e-9);
  assert.ok(Math.abs(estimateUsd({ people: 1 }) - 0.46) < 1e-9);
  assert.ok(Math.abs(estimateUsd({ people: 4, group: true }) - 3.44) < 1e-9);
  const query = async () => ({ rows: [{ people: 10, groups: 2 }] });
  assert.ok(Math.abs(await budgetLeft(query, { limit: 50 }) - (50 - 4.6 - 3.2)) < 1e-9);
  assert.ok(await budgetLeft(query, { limit: 5 }) < 0);
});

test('signup: invite code is kept, junk is dropped; no links or markup in names', () => {
  const base = { email: 'a@b.lt', people: [{ name: 'Ona-Marija', birth_date: '1990-01-01' }] };
  assert.equal(parseSignup({ ...base, ref: 'Ref1234567' }).order.ref, 'ref1234567');
  assert.equal(parseSignup({ ...base, ref: '<script>' }).order.ref, null);
  for (const name of ['Visit http://spam.lt', '<b>Ona</b>', 'Ona 777']) {
    assert.ok(parseSignup({ ...base, people: [{ name, birth_date: '1990-01-01' }] }).errors.includes('people[0].name'), name);
  }
  assert.ok(parseSignup({ ...base, group_name: 'www.spam.lt' }).errors.includes('group_name'));
  assert.deepEqual(parseSignup({ ...base, group_name: 'Petraičiai & Co 2' }).errors, []);
});

test('sharing: an invite link never opens a reading, and the group page does not list personal ones', async () => {
  const { db, query, jobs } = familyOrder();
  const mails = [];
  process.env.APP_URL = 'https://v.test/';
  await processOrder('o1', { query, send: async (to, r) => mails.push(r), generate: mockGenerate(jobs), astro });
  delete process.env.APP_URL;
  const [order] = db.orders;
  const L = links(order, 'https://v.test');
  assert.equal(L.invite, 'https://v.test/2027?ref=ref1234567');
  assert.ok(!L.invite.includes(order.id) && !L.invite.includes(order.share_code));

  const groupMail = mails.find((m) => /šeimos/.test(m.subject));
  assert.ok(groupMail.html.includes(L.group) && groupMail.text.includes(L.group), 'group email carries the family chat link');
  const personal = db.readings.filter((r) => r.kind === 'personal_page');
  for (const r of personal) assert.ok(mails.some((m) => m.html.includes(L.personal(r.id))), 'personal email carries its own link');
  assert.ok(mails.every((m) => !m.html.includes('/premium')), 'no dead upgrade link');

  const page = groupPage({ order, people: db.people, rows: db.readings.filter((r) => r.kind !== 'personal_page'), appUrl: 'https://v.test' });
  assert.ok(page.includes('noindex') && page.includes('https://v.test/og-2027.png'));
  assert.ok(page.includes('/2027?ref=ref1234567&amp;kind=family'), 'reader can become the next creator');
  for (const secret of [order.id, order.email, ...personal.map((r) => `/2027/r/${r.id}`)]) assert.ok(!page.includes(`"${secret}`) && !page.includes(`>${secret}`), secret);
  const mine = personalPage({ order, person: db.people[0], reading: personal[0], appUrl: 'https://v.test' });
  assert.ok(!mine.includes(order.share_code) && !mine.includes(order.email));
});

test('pages escape everything written by users or the model', async () => {
  const { db, query, jobs } = familyOrder({ group_name: '"><script>alert(1)</script>' });
  await processOrder('o1', { query, send: async () => {}, generate: mockGenerate(jobs), astro });
  const table = db.readings.find((r) => r.kind === 'group_table');
  table.data.title = '"><img src=x onerror=alert(2)>';
  const page = groupPage({ order: db.orders[0], people: db.people, rows: db.readings.filter((r) => r.kind !== 'personal_page'), appUrl: '' });
  assert.ok(!page.includes('<script>alert') && !page.includes('<img src=x'));
});

test('order page: queue, progress, partly held and failed states', () => {
  const order = { id: 'o1', group_kind: 'family', ...CODES };
  const ppl = [{ id: 'a', name: 'Tomas', gender: 'm', birth_date: '1964-11-03' }, { id: 'b', name: 'Marius', gender: 'm', birth_date: '2025-06-01' }];
  assert.equal(orderView({ ...order, status: 'pending' }, ppl, [], { queued: true }).status, 'queued');
  const v = orderView({ ...order, status: 'generating' }, ppl, [{ id: 'r1', kind: 'personal_page', person_id: 'a', status: 'ready' }]);
  assert.deepEqual(v.progress, { ready: 1, total: 17 });
  assert.deepEqual([v.people[0].url, v.people[1].url, v.group], ['/2027/r/r1', null, null]);
  const rows = [{ id: 'r1', kind: 'personal_page', person_id: 'a', status: 'sent' }, { id: 'g', kind: 'group_table', status: 'held' }];
  const p = orderView({ ...order, status: 'partly_held' }, ppl, rows);
  assert.deepEqual([p.status, p.group], ['partly_ready', null]);
  // a held month does not hide the family's link; it is left out until a human releases it
  const table = { id: 'g', kind: 'group_table', status: 'ready' }; const heldMonth = { id: 'm', kind: 'family_month', status: 'held' };
  assert.equal(orderView({ ...order, status: 'partly_held' }, ppl, [table, heldMonth]).group.url, `/2027/g/${CODES.share_code}`);
  assert.deepEqual(groupRows([table, heldMonth, rows[0]]), [table]);
  assert.equal(orderView({ ...order, status: 'failed', error: 'Error: astro' }, ppl, []).status, 'delayed');
  assert.match(SHARE_TEXT.personal(ppl[0]), /^Tomai, /);
  assert.match(SHARE_TEXT.personal(ppl[1]), /mažylio.*tėveliams/); // a baby's reading speaks to the parents
});

test('rate limit and visitor address', () => {
  let t = 0;
  const allow = rateLimit({ max: 2, windowMs: 100, now: () => t });
  assert.deepEqual([allow('a'), allow('a'), allow('a'), allow('b')], [true, true, false, true]);
  t = 101;
  assert.equal(allow('a'), true);
  const req = (remoteAddress, headers = {}) => ({ socket: { remoteAddress }, headers });
  assert.equal(clientIp(req('203.0.113.9', { 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' })), '203.0.113.9'); // direct: headers can be faked
  assert.equal(clientIp(req('::ffff:172.18.0.1', { 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '1.1.1.1, 104.21.0.1' })), '1.1.1.1');
  assert.equal(clientIp(req('127.0.0.1', { 'x-forwarded-for': '9.9.9.9, 2.2.2.2' })), '2.2.2.2');
});

test('privacy page names the contact', () => {
  assert.match(privacyPage({ name: 'Testas', email: 'labas@x.lt' }), /Testas[\s\S]*mailto:labas@x\.lt/);
});
