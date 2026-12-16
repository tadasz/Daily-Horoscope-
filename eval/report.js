#!/usr/bin/env node
/**
 * Blind review page for an eval run.
 *
 *   node eval/report.js [eval/out/<timestamp>]     (default: newest run in eval/out)
 *
 * Writes next to results.json:
 *   review.html  self-contained, blinded (models shown as A/B/C, order randomized per item)
 *   key.json     the A/B/C → model mapping + cost per item. Keep it out of reviewers' hands until the reveal;
 *                put it next to review.html (or pick it with the file picker) and press "Reveal".
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

function latestRun() {
  const base = path.join(here, 'out');
  const dirs = fs.existsSync(base) ? fs.readdirSync(base).filter((d) => fs.existsSync(path.join(base, d, 'results.json'))).sort() : [];
  if (!dirs.length) throw new Error('No runs in eval/out — run `node eval/run.js --dry-run` first.');
  return path.join(base, dirs[dirs.length - 1]);
}

const dir = path.resolve(process.argv[2] || latestRun());
const res = JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8'));
const LETTERS = 'ABCDEFGHIJ';

function shuffle(xs) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Blind: strip model names, usage, latency; randomize order per item.
const key = { run: res.run.id, created_at: new Date().toISOString(), models: res.run.models, items: {}, summary: res.summary };
const items = res.jobs.map((job) => {
  const cands = shuffle(res.results.filter((r) => r.key === job.key));
  key.items[job.key] = {};
  const candidates = cands.map((r, i) => {
    const letter = LETTERS[i];
    key.items[job.key][letter] = { model: r.model, served_model: r.served_model || null, cost: r.cost ?? null, usage: r.usage || null, ms: r.ms ?? null };
    return { letter, ok: r.ok, error: r.ok ? null : 'Generation failed', data: r.data || null, words: r.words ?? null,
      violations: (r.violations || []).map(({ rule, severity, match, detail, sentence }) => ({ rule, severity, match, detail, sentence })) };
  });
  return { key: job.key, kind: job.kind, lang: job.lang, subject: job.subject, meta: job.meta, facts: job.prompt.user, candidates };
});

const payload = { run: { id: res.run.id, dryRun: res.run.dryRun, langs: res.run.langs, n_models: res.run.models.length, created_at: res.run.created_at }, items };
const json = JSON.stringify(payload).replace(/</g, '\\u003c');

const html = `<!DOCTYPE html>
<html lang="lt">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>GATO 2027 — aklas modelių testas</title>
<style>
:root { --bg:#faf8f5; --card:#fff; --ink:#1d1b19; --muted:#6b645c; --line:#e4ded6; --accent:#6a3fb5; --err:#b42318; --warn:#a15c07; --ok:#1a7f37; }
* { box-sizing:border-box; }
body { margin:0; font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--ink); }
header { position:sticky; top:0; z-index:5; background:var(--ink); color:#fff; padding:.6rem 1rem; display:flex; flex-wrap:wrap; gap:.5rem; align-items:center; }
header h1 { font-size:1rem; margin:0 .5rem 0 0; }
header select, header button, header label { font:inherit; font-size:.85rem; }
header button { background:#fff; color:var(--ink); border:0; border-radius:6px; padding:.35rem .7rem; cursor:pointer; }
header .progress { font-size:.85rem; opacity:.85; margin-left:auto; }
main { max-width:1500px; margin:0 auto; padding:1rem; }
.item { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:1rem; margin:0 0 1.5rem; }
.item > h2 { margin:0 0 .25rem; font-size:1.15rem; }
.tag { display:inline-block; font-size:.75rem; padding:.05rem .45rem; border-radius:99px; background:#eee8f8; color:var(--accent); margin-right:.3rem; }
.input { font-size:.9rem; color:var(--muted); margin:.4rem 0 .8rem; }
.input table { border-collapse:collapse; font-size:.85rem; }
.input td, .input th { border-bottom:1px solid var(--line); padding:.15rem .5rem .15rem 0; text-align:left; }
details pre { white-space:pre-wrap; font-size:.8rem; background:#f4f1ec; padding:.6rem; border-radius:8px; max-height:420px; overflow:auto; }
.cands { display:grid; grid-template-columns:repeat(auto-fit,minmax(330px,1fr)); gap:1rem; }
.cand { border:1px solid var(--line); border-radius:10px; padding:.8rem; display:flex; flex-direction:column; }
.cand.fav { border-color:var(--accent); box-shadow:0 0 0 2px var(--accent) inset; }
.cand h3 { margin:0 0 .4rem; display:flex; justify-content:space-between; align-items:baseline; font-size:1.05rem; }
.cand h3 .model { font-size:.8rem; color:var(--accent); font-weight:600; }
.meta { font-size:.8rem; color:var(--muted); }
.text { flex:1; font-size:.95rem; }
.text h4 { margin:.7rem 0 .2rem; font-size:.95rem; }
.text p { margin:.25rem 0; }
.text .hl { font-weight:700; font-size:1.05rem; }
.text .verdict { font-size:.72rem; text-transform:uppercase; letter-spacing:.03em; padding:0 .35rem; border-radius:4px; margin-right:.3rem; }
.v-favorable { background:#dff3e4; color:var(--ok); } .v-tense { background:#fde7e7; color:var(--err); } .v-fateful { background:#efe6fb; color:var(--accent); }
.viol { font-size:.8rem; margin:.5rem 0; padding:.4rem .5rem; border-radius:6px; background:#fff6f5; }
.viol li { margin:.15rem 0; } .viol .error { color:var(--err); } .viol .warning { color:var(--warn); }
.viol.none { background:#f1faf3; color:var(--ok); }
.rate { border-top:1px solid var(--line); margin-top:.6rem; padding-top:.6rem; display:flex; flex-direction:column; gap:.45rem; }
.stars { display:flex; gap:.3rem; }
.stars button { flex:1; min-height:40px; border:1px solid var(--line); background:#fff; border-radius:8px; font:inherit; cursor:pointer; }
.stars button.on { background:var(--accent); color:#fff; border-color:var(--accent); }
.row { display:flex; gap:1rem; align-items:center; flex-wrap:wrap; font-size:.9rem; }
.row input[type=radio], .row input[type=checkbox] { width:20px; height:20px; }
textarea { width:100%; font:inherit; font-size:.9rem; min-height:2.4rem; border:1px solid var(--line); border-radius:6px; padding:.35rem; }
.reveal { background:var(--card); border:2px solid var(--accent); border-radius:12px; padding:1rem; margin-bottom:1.5rem; overflow-x:auto; }
.reveal table { border-collapse:collapse; width:100%; font-size:.9rem; }
.reveal th, .reveal td { border-bottom:1px solid var(--line); padding:.3rem .5rem; text-align:right; white-space:nowrap; }
.reveal th:first-child, .reveal td:first-child { text-align:left; }
.hidden { display:none !important; }
.banner { background:#fff4d6; border:1px solid #f0d58a; padding:.5rem .8rem; border-radius:8px; margin-bottom:1rem; font-size:.9rem; }
@media (max-width:600px) { main { padding:.5rem; } .item { padding:.7rem; } header h1 { width:100%; } }
</style>
</head>
<body>
<header>
  <h1>GATO 2027 · aklas testas</h1>
  <select id="fKind"><option value="">Visi tipai</option></select>
  <select id="fLang"><option value="">Visos kalbos</option></select>
  <button id="bExport" type="button">Eksportuoti JSON</button>
  <button id="bReveal" type="button">Atskleisti modelius</button>
  <input id="keyFile" type="file" accept=".json,application/json" class="hidden">
  <span class="progress" id="progress"></span>
</header>
<main>
  <div id="dryBanner" class="banner hidden">Tai <b>dry-run</b> (bandomieji, netikri tekstai) — tik puslapio patikrinimui.</div>
  <div class="banner">Įvertink kiekvieną variantą 1–5, pažymėk mėgstamiausią ir „bloga lietuvių kalba“ su pastaba. Viskas saugoma šiame naršyklės lange (localStorage). Baigęs spausk „Eksportuoti JSON“.</div>
  <div id="revealBox" class="reveal hidden"></div>
  <div id="items"></div>
  <div id="exportBox" class="item hidden"><h2>Įvertinimai (JSON)</h2><textarea id="exportText" rows="10" readonly></textarea></div>
</main>
<script id="data" type="application/json">${json}</script>
<script>
(() => {
  const DATA = JSON.parse(document.getElementById('data').textContent);
  const STORE = 'gato-eval-' + DATA.run.id;
  let state = {};
  try { state = JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (e) { state = {}; }
  let KEY = null;
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} updateProgress(); };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const itemState = (k) => (state[k] = state[k] || { fav: null, cands: {} });
  const candState = (k, l) => { const s = itemState(k); return (s.cands[l] = s.cands[l] || { rating: null, badLT: false, note: '' }); };
  if (DATA.run.dryRun) document.getElementById('dryBanner').classList.remove('hidden');

  const KIND = { personal_page: 'Asmeninis puslapis', family_month: 'Šeimos mėnuo', group_table: 'Grupės skaitinys', pair_connections: 'Ryšiai', superlatives: 'Metų titulai' };
  const MONTHS = ['Sausis','Vasaris','Kovas','Balandis','Gegužė','Birželis','Liepa','Rugpjūtis','Rugsėjis','Spalis','Lapkritis','Gruodis'];
  const VERD = { favorable: 'palankus', tense: 'įtemptas', fateful: 'lemtingas' };

  function inputSummary(it) {
    const m = it.meta || {};
    const pr = (p) => '<tr><td>' + esc(p.name) + '</td><td>' + esc(p.birth_date) + '</td><td>' + (p.birth_time ? esc(p.birth_time) : 'laikas nežinomas') + '</td><td>' + esc(p.sun || '') + (p.rising ? ' / ASC ' + esc(p.rising) : '') + '</td><td>' + esc(p.band || '') + ' ' + esc(p.age != null ? p.age : '') + (p.under18 ? ' <b>&lt;18</b>' : '') + '</td><td>PY ' + esc(p.personal_year) + '</td></tr>';
    let h = '';
    if (m.person) h += '<table>' + pr(m.person) + '</table>' + (m.connections ? '<div>Ryšių duomenyse: ' + m.connections + '</div>' : '');
    if (m.members) h += '<table>' + m.members.map(pr).join('') + '</table>';
    if (m.lengths) h += '<div>Tikslas: ~' + m.lengths.wordsPerPerson + ' žodž./žmogui, viso ~' + m.lengths.total + '</div>';
    if (m.candidates && it.kind === 'pair_connections') h += '<div>Reikia ' + m.count + ' ryšių iš: ' + m.candidates.map((c) => esc(c.a + '–' + c.b + ' (' + c.topic + ')')).join(', ') + '</div>';
    if (m.candidates && it.kind === 'superlatives') h += '<div>Reikia ' + m.count + ' titulų iš: ' + m.candidates.map((c) => esc(c.name + ': ' + c.metric)).join(', ') + '</div>';
    return h + '<details><summary>Modeliui pateikti duomenys</summary><pre>' + esc(it.facts) + '</pre></details>';
  }

  function renderOutput(kind, d) {
    if (!d) return '<p><i>Nėra teksto</i></p>';
    const P = (s) => '<p>' + esc(s) + '</p>';
    if (kind === 'personal_page') {
      const AREA = { love: 'Meilė ir artimieji', work: 'Darbas ir pinigai', health: 'Sveikata' };
      const KG = { work: 'Darbui', heart: 'Širdžiai', self: 'Sau', careful: 'Atsargiau' };
      const g = d.glance || {};
      return '<p class="hl">' + esc(d.headline) + '</p>'
        + '<p><b>Metų žodis:</b> ' + esc(g.word) + ' · <b>Stipriausia:</b> ' + esc(g.strongest) + ' · <b>Atsargiau:</b> ' + esc(g.careful) + '</p>'
        + '<h4>Jūsų metai</h4>' + P(d.overview)
        + '<h4>Metų kryptys</h4>' + (d.areas || []).map((a) => '<p><b>' + esc(AREA[a.key] || a.key) + '.</b> ' + esc(a.text) + '</p>').join('')
        + '<h4>Mėnuo po mėnesio</h4>' + (d.months || []).map((m) => '<div class="month"><b>' + esc(MONTHS[m.month - 1] || m.month) + '</b>'
          + (m.fonas ? '<p><i>Platesnis kontekstas:</i> ' + esc(m.fonas) + '</p>' : '') + P(m.text)
          + (m.why ? '<p><i>Kodėl: ' + esc(m.why) + '</i></p>' : '')
          + (m.best_day ? '<p><i>Geriausia diena: ' + esc(m.best_day.date) + ' – ' + esc(m.best_day.text) + '</i></p>' : '') + '</div>').join('')
        + '<h4>Svarbiausios dienos</h4>' + (d.key_days || []).map((k) => '<p><b>' + esc(KG[k.group] || k.group) + ':</b> ' + esc(k.date) + ' – ' + esc(k.text) + '</p>').join('')
        + '<h4>Į kitus metus</h4>' + P(d.closing)
        + '<h4>Metų devizas</h4><p><i>' + esc(d.motto) + '</i></p>';
    }
    if (kind === 'family_month') return P(d.text);
    if (kind === 'group_table') {
      return '<p class="hl">' + esc(d.title) + '</p>' + P(d.intro) + (d.members || []).map((m) => '<h4>' + esc(m.name) + ': ' + esc(m.headline) + '</h4>' + P(m.text) + '<p><i>' + esc(m.motto) + '</i></p>').join('');
    }
    if (kind === 'pair_connections') return (d.connections || []).map((c) => '<h4>' + esc(c.a) + ' ir ' + esc(c.b) + ' <span class="tag">' + esc(c.topic) + '</span></h4>' + P(c.text)).join('');
    if (kind === 'superlatives') return (d.superlatives || []).map((s) => '<h4>' + esc(s.name) + ': ' + esc(s.title) + '</h4>' + P(s.text)).join('');
    return '<pre>' + esc(JSON.stringify(d, null, 1)) + '</pre>';
  }

  function violations(vs) {
    if (!vs.length) return '<div class="viol none">Automatinės patikros: be pastabų</div>';
    return '<div class="viol"><b>Automatinės patikros (' + vs.length + '):</b><ul>' + vs.map((v) => '<li class="' + esc(v.severity) + '">' + esc(v.severity === 'error' ? 'KLAIDA' : 'įspėjimas') + ' · ' + esc(v.rule) + (v.match ? ' · „' + esc(v.match) + '“' : '') + ' — ' + esc(v.detail) + (v.sentence ? '<br><small>' + esc(v.sentence) + '</small>' : '') + '</li>').join('') + '</ul></div>';
  }

  const root = document.getElementById('items');
  const kinds = new Set(), langs = new Set();
  DATA.items.forEach((it, idx) => {
    kinds.add(it.kind); langs.add(it.lang);
    const el = document.createElement('section');
    el.className = 'item'; el.dataset.kind = it.kind; el.dataset.lang = it.lang; el.id = 'i' + idx;
    el.innerHTML = '<h2>' + (idx + 1) + '. ' + esc(KIND[it.kind] || it.kind) + ' — ' + esc(it.subject) + '</h2>'
      + '<span class="tag">' + esc(it.lang.toUpperCase()) + '</span><span class="tag">' + esc(it.kind) + '</span>'
      + '<div class="input">' + inputSummary(it) + '</div>'
      + '<div class="cands">' + it.candidates.map((c) => {
        const cs = candState(it.key, c.letter);
        const name = 'fav-' + idx;
        return '<div class="cand" data-letter="' + c.letter + '">'
          + '<h3><span>Variantas ' + c.letter + '</span><span class="model" data-model="' + esc(it.key) + '|' + c.letter + '"></span></h3>'
          + '<div class="meta">' + (c.words != null ? c.words + ' žodž.' : '') + '</div>'
          + '<div class="text">' + (c.ok ? renderOutput(it.kind, c.data) : '<p class="error"><b>' + esc(c.error) + '</b></p>') + '</div>'
          + violations(c.violations)
          + '<div class="rate">'
          + '<div class="stars">' + [1,2,3,4,5].map((n) => '<button type="button" data-n="' + n + '" class="' + (cs.rating === n ? 'on' : '') + '">' + n + '</button>').join('') + '</div>'
          + '<div class="row"><label><input type="radio" name="' + name + '" value="' + c.letter + '"' + (itemState(it.key).fav === c.letter ? ' checked' : '') + '> Mėgstamiausias</label>'
          + '<label><input type="checkbox" class="badlt"' + (cs.badLT ? ' checked' : '') + '> Bloga lietuvių kalba</label></div>'
          + '<textarea class="note" placeholder="Pastaba (pvz., kuri frazė nenatūrali)">' + esc(cs.note) + '</textarea>'
          + '</div></div>';
      }).join('') + '</div>';
    root.appendChild(el);
    el.querySelectorAll('.cand').forEach((ce) => {
      const L = ce.dataset.letter;
      const cs = () => candState(it.key, L);
      ce.querySelectorAll('.stars button').forEach((b) => b.addEventListener('click', () => {
        const n = +b.dataset.n; cs().rating = cs().rating === n ? null : n;
        ce.querySelectorAll('.stars button').forEach((x) => x.classList.toggle('on', +x.dataset.n === cs().rating)); save();
      }));
      ce.querySelector('input[type=radio]').addEventListener('change', () => { itemState(it.key).fav = L; markFav(el, it.key); save(); });
      ce.querySelector('.badlt').addEventListener('change', (e) => { cs().badLT = e.target.checked; save(); });
      ce.querySelector('.note').addEventListener('input', (e) => { cs().note = e.target.value; save(); });
    });
    markFav(el, it.key);
  });

  function markFav(el, k) { el.querySelectorAll('.cand').forEach((c) => c.classList.toggle('fav', itemState(k).fav === c.dataset.letter)); }

  const fKind = document.getElementById('fKind'), fLang = document.getElementById('fLang');
  [...kinds].forEach((k) => fKind.add(new Option(KIND[k] || k, k)));
  [...langs].forEach((l) => fLang.add(new Option(l.toUpperCase(), l)));
  const filter = () => document.querySelectorAll('.item[data-kind]').forEach((s) => s.classList.toggle('hidden', (fKind.value && s.dataset.kind !== fKind.value) || (fLang.value && s.dataset.lang !== fLang.value)));
  fKind.addEventListener('change', filter); fLang.addEventListener('change', filter);

  function updateProgress() {
    let total = 0, rated = 0;
    DATA.items.forEach((it) => it.candidates.forEach((c) => { total++; if (state[it.key] && state[it.key].cands[c.letter] && state[it.key].cands[c.letter].rating) rated++; }));
    document.getElementById('progress').textContent = 'Įvertinta ' + rated + '/' + total;
  }
  updateProgress();

  document.getElementById('bExport').addEventListener('click', () => {
    const out = { run: DATA.run.id, exported_at: new Date().toISOString(), ratings: state };
    const text = JSON.stringify(out, null, 1);
    const box = document.getElementById('exportBox'); box.classList.remove('hidden');
    const ta = document.getElementById('exportText'); ta.value = text;
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = 'ratings-' + DATA.run.id + '.json'; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) {}
    box.scrollIntoView({ behavior: 'smooth' }); ta.select();
  });

  const keyFile = document.getElementById('keyFile');
  document.getElementById('bReveal').addEventListener('click', async () => {
    if (!confirm('Atskleisti modelius? Po to vertinimas nebebus aklas.')) return;
    try {
      const r = await fetch('key.json', { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      reveal(await r.json());
    } catch (e) {
      alert('Nepavyko automatiškai įkelti key.json — pasirink failą.');
      keyFile.click();
    }
  });
  keyFile.addEventListener('change', async () => {
    const f = keyFile.files[0]; if (!f) return;
    try { reveal(JSON.parse(await f.text())); } catch (e) { alert('Netinkamas key.json: ' + e.message); }
  });

  function reveal(key) {
    if (key.run !== DATA.run.id) { alert('key.json priklauso kitam paleidimui (' + key.run + ').'); return; }
    KEY = key;
    document.querySelectorAll('.model[data-model]').forEach((s) => {
      const [k, l] = s.dataset.model.split('|'); const e = key.items[k] && key.items[k][l];
      if (e) s.textContent = e.model + (e.cost != null ? ' · $' + e.cost.toFixed(4) : '');
    });
    const agg = {};
    DATA.items.forEach((it) => it.candidates.forEach((c) => {
      const e = key.items[it.key] && key.items[it.key][c.letter]; if (!e) return;
      const a = agg[e.model] = agg[e.model] || { n: 0, ratings: [], fav: 0, bad: 0, errs: 0, warns: 0, words: 0, cost: 0, costN: 0, failed: 0 };
      const s = state[it.key] && state[it.key].cands[c.letter];
      a.n++; if (s && s.rating) a.ratings.push(s.rating); if (s && s.badLT) a.bad++;
      if (state[it.key] && state[it.key].fav === c.letter) a.fav++;
      a.errs += c.violations.filter((v) => v.severity === 'error').length; a.warns += c.violations.filter((v) => v.severity !== 'error').length;
      a.words += c.words || 0; if (!c.ok) a.failed++;
      if (e.cost != null) { a.cost += e.cost; a.costN++; }
    }));
    const avg = (xs) => xs.length ? (xs.reduce((x, y) => x + y, 0) / xs.length).toFixed(2) : '—';
    const box = document.getElementById('revealBox'); box.classList.remove('hidden');
    box.innerHTML = '<h2>Rezultatai' + (DATA.run.dryRun ? ' (dry-run, netikri)' : '') + '</h2><table><tr><th>Modelis</th><th>Vid. įvert.</th><th>Įvertinta</th><th>Mėgst.</th><th>Bloga LT</th><th>Klaidos</th><th>Įspėj.</th><th>Nepavyko</th><th>Vid. žodž.</th><th>$ / vnt.</th><th>$ viso</th></tr>'
      + Object.entries(agg).map(([m, a]) => '<tr><td>' + esc(m) + '</td><td><b>' + avg(a.ratings) + '</b></td><td>' + a.ratings.length + '/' + a.n + '</td><td>' + a.fav + '</td><td>' + a.bad + '</td><td>' + a.errs + '</td><td>' + a.warns + '</td><td>' + a.failed + '</td><td>' + Math.round(a.words / a.n) + '</td><td>' + (a.costN ? '$' + (a.cost / a.costN).toFixed(4) : '—') + '</td><td>' + (a.costN ? '$' + a.cost.toFixed(3) : '—') + '</td></tr>').join('')
      + '</table>' + perKind(key);
    box.scrollIntoView({ behavior: 'smooth' });
  }

  function perKind(key) {
    const t = {};
    DATA.items.forEach((it) => it.candidates.forEach((c) => {
      const e = key.items[it.key] && key.items[it.key][c.letter]; if (!e) return;
      const s = state[it.key] && state[it.key].cands[c.letter];
      const row = (t[it.kind + ' / ' + it.lang] = t[it.kind + ' / ' + it.lang] || {});
      const a = (row[e.model] = row[e.model] || { r: [], cost: 0, n: 0 });
      if (s && s.rating) a.r.push(s.rating); a.cost += e.cost || 0; a.n++;
    }));
    const models = key.models || [];
    return '<h3>Pagal tipą (vid. įvertinimas · $ už vienetą)</h3><table><tr><th>Tipas</th>' + models.map((m) => '<th>' + esc(m) + '</th>').join('') + '</tr>'
      + Object.entries(t).map(([k, row]) => '<tr><td>' + esc(k) + '</td>' + models.map((m) => { const a = row[m]; if (!a) return '<td>—</td>'; const r = a.r.length ? (a.r.reduce((x, y) => x + y, 0) / a.r.length).toFixed(1) : '—'; return '<td>' + r + ' · $' + (a.cost / a.n).toFixed(4) + '</td>'; }).join('') + '</tr>').join('') + '</table>';
  }
})();
</script>
</body>
</html>
`;

fs.writeFileSync(path.join(dir, 'review.html'), html);
fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify(key, null, 1));
const nCands = items.reduce((a, it) => a + it.candidates.length, 0);
console.log(`Wrote ${path.relative(process.cwd(), path.join(dir, 'review.html'))} (${items.length} items, ${nCands} candidates, ${(html.length / 1024).toFixed(0)} KB)`);
console.log(`Wrote ${path.relative(process.cwd(), path.join(dir, 'key.json'))} — do not share with reviewers before the reveal.`);
