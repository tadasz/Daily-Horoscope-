// Yearly 2027 pipeline: computed facts (brief), rulebook checks, group rules.
// Pure tests on the eval fixtures — no network, no API key.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  easter, holidays, ageInfo, ageGenitiveLT, buildBrief, briefText, buildPeriods, isWeekend, appendix, countryOf,
} from '../src/services/yearly-brief.js';
import { checkStyle, checkContent, checkWhy, nameTypos, extractDates, sharedSentences, checkGenderLT } from '../src/prompts/rules.js';
import { personalPage, vocativeLT, groupLengths } from '../src/prompts/yearly.js';
import { buildJobs, selectConnections, superlativeCandidates, checkOutput } from '../src/services/yearly.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = (f) => JSON.parse(fs.readFileSync(path.join(here, '../../eval/fixtures', f), 'utf8'));
const { people, groups } = fx('people.json');
const astro = fx('astro.json');
const P = (id) => people.find((p) => p.id === id);

test('calendar: Easter-based and fixed Lithuanian holidays', () => {
  assert.equal(easter(2027), '2027-03-28');
  assert.equal(easter(2026), '2026-04-05');
  const h = Object.fromEntries(holidays(2027).map((x) => [x.lt, x]));
  assert.equal(h['Užgavėnės'].date, '2027-02-09');
  assert.equal(h['Joninės'].ltPer, 'Jonines');
  assert.equal(h['Kūčios'].date, '2027-12-24');
  assert.equal(h['Motinos diena'].date, '2027-05-02');
});

test('age is computed, not guessed: 41 is not a milestone, 1 is a first birthday', () => {
  const a41 = ageInfo('1986-06-24', 2027);
  assert.equal(a41.age, 41);
  assert.equal(a41.round, false);
  assert.equal(a41.band, 'adult');
  const a1 = ageInfo('2026-01-16', 2027);
  assert.equal(a1.firstBirthday, true);
  assert.equal(a1.band, 'infant');
  assert.equal(ageInfo('1977-03-01', 2027).round, true); // 50
  assert.equal(ageGenitiveLT(41), 'keturiasdešimt vienerių');
  assert.equal(ageGenitiveLT(40), 'keturiasdešimties');
  assert.equal(ageGenitiveLT(1), 'vienerių');
});

test('vocative names', () => {
  assert.equal(vocativeLT('Tadas'), 'Tadai');
  assert.equal(vocativeLT('Gintarė'), 'Gintare');
  assert.equal(vocativeLT('Marius'), 'Mariau');
  assert.equal(vocativeLT('Rasa'), 'Rasa');
});

test('brief: no Moon sign, Ascendant or time-dependent points without a birth time', () => {
  const b = buildBrief(P('tomas'), astro.people.tomas, { year: 2027 });
  assert.equal(b.has_birth_time, false);
  assert.equal(b.moon_sign, null);
  assert.equal(b.rising_sign, null);
  assert.ok(!b.periods.some((p) => ['Moon', 'Ascendant', 'Midheaven'].some((x) => p.key.endsWith(`|${x}`))));
  assert.match(briefText(b, 'lt'), /gimimo laikas nežinomas/);
});

test('brief: generic retrogrades are shared (kept out of personal periods) and have no "peak"', () => {
  const b = buildBrief(P('gintare'), astro.people.gintare, { year: 2027 });
  assert.ok(b.shared_periods.some((p) => p.planet === 'Mars'));
  assert.ok(!b.periods.some((p) => p.shared));
  const periods = buildPeriods(astro.people.gintare.transits.events, { year: 2027, hasTime: true });
  for (const p of periods.filter((x) => x.key.startsWith('retro|'))) assert.deepEqual(p.peaks, []);
});

test('brief: work/money best days fall on weekdays; at most one caution day; calm months detected', () => {
  for (const id of ['gintare', 'tomas', 'lukas', 'ruta']) {
    const b = buildBrief(P(id), astro.people[id], { year: 2027 });
    for (const m of b.months) {
      if (m.best_day && ['work', 'money'].includes(m.best_day.use)) assert.equal(isWeekend(m.best_day.date), false, `${id} ${m.month}`);
      if (m.best_day) assert.ok(m.lucky_days.includes(m.best_day.date));
      if (m.caution_day) assert.ok(m.difficult_days.includes(m.caution_day.date));
    }
    // caution days in some, not all, months
    assert.ok(b.months.filter((m) => m.caution_day).length < 12);
  }
});

test('brief text: age phrase, vocative-ready, LT sign names, holidays', () => {
  const b = buildBrief(P('gintare'), astro.people.gintare, { year: 2027 });
  const t = briefText(b, 'lt');
  assert.match(t, /sulauksite penkiasdešimt devynerių/);
  assert.match(t, /Saulės ženklas: Žuvys/);
  assert.match(t, /Užgavėnės \(vasario 9 d\.\)/);
  assert.doesNotMatch(t, /\bPisces\b/);
  assert.match(appendix(b, 'lt'), /Palankios/);
});

test('personal prompt: no group content, jūs, rulebook blocks', () => {
  const b = buildBrief(P('gintare'), astro.people.gintare, { year: 2027 });
  const { system, user } = personalPage({ lang: 'lt', brief: b });
  for (const other of ['Tomas', 'Ona', 'Matas', 'Emily', 'James']) assert.doesNotMatch(user, new RegExp(other));
  assert.match(system, /„jūs“/);
  assert.match(system, /Gintare,/);
  assert.match(system, /VENKITE VERTALŲ/);
});

test('checkStyle: jargon, tu-forms, calques, "ne X, o Y" budget, repetition', () => {
  const t = 'Saturnas trigonuoja jūsų Venerą. Jus lydi tam tikras rūkas. Tavo metai bus geri. Birželį sukaksite keturiasdešimt. '
    + 'Tai ne našta, o proga. Tai ne liga, o poilsis. Kai kurie darbai sulėtės arba juos teks taisyti. Kai kurie darbai sulėtės arba juos teks taisyti.';
  const rules = new Set(checkStyle(t, { lang: 'lt' }).map((v) => v.rule));
  for (const r of ['jargon', 'planet_outside_why', 'calque', 'tu_form', 'tic_ne_o', 'repetition']) assert.ok(rules.has(r), r);
  // clean, original lines pass; prompt-example lines are flagged as copied
  assert.deepEqual(checkStyle('Vasaris bus ramus ir lygus. Daugiau poilsio, mažiau skubos.', { lang: 'lt' }), []);
  assert.ok(checkStyle('Rūkas praeina – kelias lieka.', { lang: 'lt' }).some((v) => v.rule === 'copied_example'));
});

test('dates: impossible dates are errors; EN "Month D, YYYY" parses correctly', () => {
  const v = checkContent('Rugsėjo 31 d. bus puiki diena.', { lang: 'lt', allowedDates: ['2027-09-30'] });
  assert.ok(v.some((x) => x.rule === 'invalid_date'));
  assert.deepEqual(extractDates('December 31, 2026', 'en').map((d) => d.md), ['12-31']);
});

test('bundle de-duplication finds identical sentences', () => {
  const a = 'Nuo antros dekados kai kurie darbai sulėtės. Pinigai mėgsta tylą.';
  const b = 'Rasai bus gera. Nuo antros dekados kai kurie darbai sulėtės.';
  assert.equal(sharedSentences(a, b).length, 1);
});

test('groups: no conflict pair with a child, at most one conflict, a title for everyone', () => {
  const g = groups.find((x) => x.id === 'draugai7');
  const members = g.memberIds.map(P);
  const conns = selectConnections(members, astro, { count: 5, year: 2027 });
  assert.ok(conns.filter((c) => c.topic === 'conflict').length <= 1);
  const len = groupLengths(members.length);
  assert.equal(len.superlatives, members.length);
  const cands = superlativeCandidates(members, astro, { count: len.superlatives, year: 2027 });
  assert.deepEqual(new Set(cands.map((c) => c.name)), new Set(members.map((m) => m.name)));
});

test('jobs: personal pages never get group names in the input; family month job exists', () => {
  const gs = groups.map((g) => ({ ...g, members: g.memberIds.map(P) }));
  const jobs = buildJobs({ people, groups: gs, astro, langs: ['lt'] });
  const pj = jobs.find((j) => j.key === 'personal:gintare:lt');
  for (const n of pj.check.otherNames) assert.doesNotMatch(pj.prompt.user, new RegExp(`\\b${n}\\b`));
  assert.ok(jobs.some((j) => j.kind === 'family_month'));
  // a personal output naming another member is an error
  const v = checkOutput(pj, { headline: 'x', glance: {}, overview: `Su ${pj.check.otherNames[0]} viskas bus gerai.`, areas: [], months: [], key_days: [], closing: '', motto: '' });
  assert.ok(v.some((x) => x.rule === 'other_person'));
});

test('holidays by country; solemn days never best days', () => {
  assert.equal(countryOf(P('james')), 'IE');
  assert.equal(countryOf(P('emily')), 'GB');
  const gb = Object.fromEntries(holidays(2027, 'GB').map((h) => [h.en, h.date]));
  assert.equal(gb['Mother’s Day (Mothering Sunday)'], '2027-03-07');
  assert.equal(gb['Father’s Day'], '2027-06-20');
  assert.ok(!holidays(2027, 'GB').some((h) => h.lt === 'Vasario 16-oji'));
  const b = buildBrief(P('gintare'), astro.people.gintare, { year: 2027 });
  for (const m of b.months) assert.ok(!m.best_day || !['2027-11-01', '2027-11-02'].includes(m.best_day.date));
});

test('brief: themes are ≥21-day personal periods, at most 6, no IDs or numbers in text, warnings not repeated', () => {
  for (const id of ['matas', 'gintare', 'james', 'ona']) {
    const b = buildBrief(P(id), astro.people[id], { year: 2027 });
    assert.ok(b.periods.length <= 6, `${id}: ${b.periods.length}`);
    const t = briefText(b, P(id).en && id !== 'ona' ? 'en' : 'lt');
    assert.doesNotMatch(t, /\bT\d+\b/);
    assert.doesNotMatch(t, /(?:žiema|winter|vasara|summer) -?\d/i);
    const ws = b.months.map((m) => m.warning).filter(Boolean);
    assert.equal(new Set(ws).size, ws.length);
    if (b.age.band === 'teen') assert.ok(!ws.some((w) => /vairuo/.test(w)));
  }
});

test('why lines and name typos', () => {
  assert.ok(checkWhy('Saturnas ir Jupiteris tuo metu stabdys jūsų veržlumą.').some((v) => v.detail.includes('more than one planet')));
  assert.ok(checkWhy('Saturnas dabar stabdo jūsų veržlumą.').some((v) => v.detail.includes('present tense')));
  assert.deepEqual(checkWhy('Saturnas, kantrybės ir ribų planeta, tuo metu stabdys jūsų veržlumą.'), []);
  assert.deepEqual(nameTypos('Mieli, Mantai! Matui, Metai, Mamai, Onai.', ['Matas', 'Ona']), ['Mantai']);
});

test('holidays match the independent reference (python-holidays snapshot) for 2026–2028', () => {
  const ref = fx('holidays-reference.json');
  for (const year of ref._years) {
    for (const c of ['LT', 'GB', 'IE']) {
      const ours = holidays(year, c);
      const refC = Object.entries(ref[c]).filter(([d]) => d.startsWith(String(year)));
      // every official day we claim must be in the reference on the same date
      for (const h of ours.filter((x) => x.official)) assert.ok(ref[c][h.date], `${c} ${year}: ${h.lt} ${h.date} not in reference`);
      // for LT we use every public holiday as a hook
      if (c === 'LT') for (const [d, n] of refC) assert.ok(ours.some((h) => h.date === d), `LT ${year}: missing ${n} ${d}`);
    }
  }
});

test('LT grammar checks: spelling, tu-forms, conditional, motto person, similar mottos', async () => {
  const { checkGrammarLT, checkMottoLT, similarMottos, spellAvailable } = await import('../src/prompts/rules.js');
  const hits = checkGrammarLT('Jūs perprasi viską. Darbai brės. Nieko nesprskite. Jums sektųsi. Jei sektųsi, gerai. Visi bus laimingi, beveik visada.');
  const has = (rule, m) => hits.some((v) => v.rule === rule && v.match === m);
  assert.ok(has('conditional', 'sektųsi'));
  assert.equal(hits.filter((v) => v.rule === 'conditional').length, 1);
  if (spellAvailable()) {
    assert.ok(has('tu_form', 'perprasi') && has('spelling', 'brės') && has('spelling', 'nesprskite'));
    assert.ok(!hits.some((v) => ['visi', 'beveik'].includes(v.match)));
    // the approved gold reading is clean
    const gold = fs.readFileSync(path.join(here, '../../eval/gold/family/tadas-2027-full.md'), 'utf8').split('### Priedas')[0];
    assert.deepEqual(checkGrammarLT(gold, { names: ['Tadas'] }).map((v) => v.match), []);
  }
  assert.ok(checkMottoLT('Neskubėk, rinkis savo kelią').length >= 1);
  assert.ok(checkMottoLT('Pirmas žingsnis – mano paties').some((v) => v.match === 'mano'));
  assert.deepEqual(checkMottoLT('Statykite lėtai, statykite ilgam'), []);
  assert.equal(similarMottos([{ key: 'a', motto: 'Statykite lėtai, statykite ilgam' }, { key: 'b', motto: 'Pradėkite lėtai, statykite ilgam.' }, { key: 'c', motto: 'Šviesa ateina iš vidaus' }]).length, 1);
});

test('checker false positives from review 4 are gone', () => {
  const lt = (t, o = {}) => checkContent(t, { lang: 'lt', ...o });
  assert.deepEqual(lt('Jūsų aistra – muzika, piešimas ar programavimas.', { ageUnder18: true }), []);
  assert.deepEqual(checkContent('Plan something you will love, like a trip.', { lang: 'en', ageUnder18: true }), []);
  assert.ok(!lt('Jūsų nuomonės kartais išsiskirs.').some((v) => v.rule === 'banned_topic'));
  assert.ok(lt('Jie išsiskirs.').some((v) => v.rule === 'banned_topic'));
});

test('idioms: one per reading, different within a group; input clean-ups', () => {
  const jobs = buildJobs({ people, groups: groups.map((g) => ({ ...g, members: g.memberIds.map(P) })), astro, langs: ['lt'] });
  const pp = jobs.filter((j) => j.kind === 'personal_page');
  for (const g of groups) {
    const ids = g.memberIds.map((id) => pp.find((j) => j.key === `personal:${id}:lt`)?.check.idiom).filter((x) => x != null);
    assert.equal(new Set(ids).size, ids.length, `${g.id}: idioms repeat`);
  }
  for (const j of jobs) assert.doesNotMatch(j.prompt.user, / d\.\./, j.key);
  for (const j of pp.filter((x) => ['senior', 'teen'].includes(x.input.age.band))) assert.doesNotMatch(j.prompt.user, /geriausia darbo diena/, j.key);
  for (const j of jobs.filter((x) => x.kind === 'family_month')) assert.doesNotMatch(j.prompt.user, /2026|2028/, j.key);
});

test('gender agreement: participles and adjectives after "jūs" match the reader', () => {
  const m = (t, g) => checkGenderLT(t, { gender: g }).map((x) => [x.severity, x.match]);
  // the known slip: a male reader got "žinodama"
  assert.deepEqual(m('2028-uosius pasitiksite aiškiau žinodama, kas jums brangu.', 'm'), [['error', 'žinodama']]);
  assert.deepEqual(m('2028-uosius pasitiksite aiškiau žinodamas, kas jums brangu.', 'm'), []);
  assert.deepEqual(m('Į 2028-uosius įžengsite šiek tiek pavargęs.', 'f'), [['error', 'pavargęs']]);
  assert.deepEqual(m('Būkite atsargi kelyje.', 'm'), [['error', 'atsargi']]);
  assert.deepEqual(m('Jausitės pavargusi, tad ilsėkitės.', 'f'), []);
  // agrees with its own noun, not with the reader; superlatives are not participles
  assert.deepEqual(m('Mėnesio gale atslūgs ilgai lydėjęs spaudimas, ir pajusite ramybę.', 'f'), []);
  assert.deepEqual(m('Darbams palankiausi bus balandis ir gruodis, tad planuokite.', 'm'), []);
  // unknown gender: only a warning (rephrase neutrally)
  assert.deepEqual(m('Jausitės pavargusi, tad ilsėkitės.', null), [['warning', 'pavargusi']]);
});

test('checkOutput: gender slip is an error; a baby headline must not address the baby', () => {
  const tomas = buildJobs({ people: [P('tomas')], astro, langs: ['lt'], products: ['personal'] })[0];
  const base = { headline: 'Tomai, metai bus šilti.', glance: {}, overview: '', areas: [], months: [], key_days: [], closing: '', motto: 'Ramiai' };
  const g = checkOutput(tomas, { ...base, closing: '2028-uosius pasitiksite aiškiau žinodama, kas jums brangu.' });
  assert.ok(g.some((x) => x.rule === 'gender_agreement' && x.severity === 'error' && x.match === 'žinodama'));
  assert.ok(!checkOutput(tomas, { ...base, closing: '2028-uosius pasitiksite aiškiau žinodamas, kas jums brangu.' }).some((x) => x.rule === 'gender_agreement'));

  const baby = people.find((p) => ageInfo(p.birth_date, 2027).band === 'infant');
  assert.ok(baby, 'fixture has a baby');
  const job = buildJobs({ people: [baby], astro, langs: ['lt'], products: ['personal'] })[0];
  const voc = vocativeLT(baby.name);
  const bad = checkOutput(job, { ...base, headline: `${voc}, vieneri metai – ir visas pasaulis!` });
  assert.ok(bad.some((x) => x.rule === 'infant_headline' && x.severity === 'error'));
  const ok = checkOutput(job, { ...base, headline: `${baby.name} šiais metais atras pasaulį – jūsų šeimai tai bus smalsumo metai.` });
  assert.ok(!ok.some((x) => x.rule === 'infant_headline'));
});
