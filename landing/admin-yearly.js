/**
 * Admin page for the 2027 readings the automated checks hold back (/admin/yearly/dashboard?token=…).
 * First half: plain functions without a page (tested in api/tests/yearly-dashboard.test.js). Second half: the page.
 * Text from users and the model only ever becomes a text node or an input value, never HTML.
 */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const KINDS = { personal_page: 'Personal reading', group_table: 'Group table', pair_connections: 'Connections', superlatives: 'Titles of the year' };
const AREAS = { love: 'Love', work: 'Work', health: 'Health' };
const FIELDS = {
  headline: 'headline', word: 'word of the year', strongest: 'strongest area', careful: 'when to be careful', overview: 'the year in brief',
  fonas: 'background', why: 'why', date: 'date', closing: 'into 2028', motto: 'motto', title: 'title', intro: 'introduction', text: 'text',
};
/** Names, topics and keys tie a text to its person or section, so they are shown but not edited. */
const FIXED = new Set(['key', 'group', 'topic', 'name', 'a', 'b']);
/** The only texts a reading may leave out. */
const OPTIONAL = new Set(['fonas', 'why']);

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const usd = (n) => `$${Number(n || 0).toFixed(2)}`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const isGroupPiece = (row) => row.kind !== 'personal_page';
export const isBeingWritten = (row) => ['pending', 'generating'].includes(row.order_status);

/** "Personal reading", "Family month: March" … (the month is only in the job key: family_month:<order>:3:lt) */
export function pieceLabel(row) {
  if (row.kind !== 'family_month') return KINDS[row.kind] || row.kind;
  return `${row.group_kind === 'friends' ? 'Friends’' : 'Family'} month: ${MONTHS[+String(row.job_key).split(':')[2] - 1] || '?'}`;
}
export function whoFor(row) {
  const people = (row.people || []).join(', ');
  return isGroupPiece(row) ? [row.group_name, people].filter(Boolean).join(': ') : row.name || people;
}

/** Every editable text (and date) of a reading: [{ path, label, value, type:'text'|'date', optional }] */
export function partsOf(data) {
  const out = [];
  const itemLabel = (list, x, i) => ({
    months: () => MONTHS[x.month - 1] || `Month ${i + 1}`,
    areas: () => AREAS[x.key] || x.key,
    key_days: () => `Key day ${i + 1}${x.group ? ` (${x.group})` : ''}`,
    connections: () => `${x.a} and ${x.b}`,
  }[list]?.() || x.name || `${cap(list)} ${i + 1}`);
  const walk = (obj, path, prefix) => {
    for (const [k, v] of Object.entries(obj)) {
      const p = [...path, k];
      if (FIXED.has(k)) continue;
      if (typeof v === 'string' || k === 'date') {
        const label = [prefix, k === 'text' && prefix ? '' : FIELDS[k] || k].filter(Boolean).join(' – ');
        out.push({ path: p, label: cap(label), value: v ?? '', type: k === 'date' ? 'date' : 'text', optional: OPTIONAL.has(k) });
      } else if (Array.isArray(v)) {
        v.forEach((x, i) => { if (x && typeof x === 'object') walk(x, [...p, i], itemLabel(k, x, i)); });
      } else if (v && typeof v === 'object') walk(v, p, k === 'best_day' ? `${prefix} – best day` : prefix);
    }
  };
  if (data && typeof data === 'object') walk(data, [], '');
  return out;
}

/** A copy of the reading with the edited texts in place; everything else stays exactly as the model wrote it. */
export function withEdits(data, edits) {
  const copy = JSON.parse(JSON.stringify(data));
  for (const { path, value } of edits) {
    let x = copy;
    for (const k of path.slice(0, -1)) x = x[k];
    x[path[path.length - 1]] = value;
  }
  return copy;
}

/** Where `term` stands in `text` as whole words: [[start, end], …]. Any case; any space or comma between its words. */
export function findRanges(text, term) {
  const t = String(term ?? '').trim();
  if (!t) return [];
  const src = t.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('[^\\p{L}\\p{N}]+');
  return [...String(text ?? '').matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${src}(?![\\p{L}\\p{N}])`, 'giu'))].map((m) => [m.index, m.index + m[0].length]);
}

/**
 * Find a check's finding in the text. `match` is usually the flagged word, but some rules join several words
 * ("a, b", "a | b") or put a name or label there, so only what really stands in the text is marked.
 * @returns {{terms:string[], at:number[], want?:string}} the words to mark and the parts (by index) they stand in; at = [] when not found.
 *   want: the only right value (a computed date)
 */
export function locateFlag(v, parts, kind) {
  const match = String(v.match ?? '').trim();
  if (v.rule === 'best_day') { // "month 3: 2027-03-02 ≠ computed 2027-03-14" → that month's date field
    const path = `months.${+(/month (\d+)/.exec(v.detail)?.[1] || 0) - 1}.best_day.date`;
    const i = parts.findIndex((p) => p.path.join('.') === path);
    return { terms: [match], at: i < 0 ? [] : [i], want: /computed (\S+)/.exec(v.detail)?.[1] };
  }
  if (!match || v.rule === 'length') return { terms: [], at: [] }; // `length` puts the person's name in `match`
  const has = (term) => parts.flatMap((p, i) => (p.type === 'text' && findRanges(p.value, term).length ? [i] : []));
  const terms = has(match).length ? [match] : match.split(/\s*\|\s*|,\s+/).filter((x) => has(x).length);
  let at = [...new Set(terms.flatMap(has))].sort((a, b) => a - b);
  // these words are only wrong next to certain names or in one line, not everywhere they stand
  const oneSentence = ['romance_between_members', 'why_rules'].includes(v.rule) || (v.rule === 'minor_love_topic' && kind !== 'personal_page');
  if (oneSentence && v.sentence) {
    const inSentence = at.filter((i) => parts[i].value.includes(v.sentence));
    if (inSentence.length) at = inSentence;
  }
  return { terms, at };
}

/** 'open' = still in the text · 'fixed' = edited away · 'unplaced' = about the whole piece, so nothing to mark. `values` = current text per part */
export function flagState(flag, parts, values) {
  if (!flag.at.length) return 'unplaced';
  const still = flag.at.some((i) => (parts[i].type === 'date' ? values[i] !== flag.want : flag.terms.some((t) => findRanges(values[i], t).length)));
  return still ? 'open' : 'fixed';
}

/** What "Write again" does. The server rewrites every held piece of the order, not only this one. */
export function retryNotice(row, rows, stats) {
  const all = rows.filter((x) => x.order_id === row.order_id);
  const names = all.map((x) => (isGroupPiece(x) ? pieceLabel(x) : `${x.name} (personal)`));
  const cost = usd(all.reduce((sum, x) => sum + (x.est_usd || 0), 0));
  return (all.length > 1
    ? `The AI writes all ${all.length} held pieces of this order again: ${names.join(', ')}. This costs about ${cost}. Your edits to them are lost.`
    : `The AI writes this piece again. This costs about ${cost}.${row.data ? ' Your edits to it are lost.' : ''}`)
    + ' A new text that passes the checks goes out by itself; one that fails comes back here.' + waitNotice(stats);
}
function waitNotice(stats) {
  if (stats?.launch?.checks?.['YEARLY_GENERATION is on'] === false) return ' Writing is switched off now (YEARLY_GENERATION), so it waits until you switch it on.';
  return stats && stats.budget.left_usd <= 0 ? ' Today’s AI budget is used up, so it waits until there is room.' : '';
}

/** What the founder reads after a release. `rows` = the queue after it. */
export function releaseResult(row, result, rows) {
  if (result.status === 'failed') return 'Released, but an email could not be sent. The server tries again every 5 minutes.';
  if (!isGroupPiece(row)) return 'Released and emailed.';
  const left = rows.filter((x) => x.order_id === row.order_id && x.id !== row.id && isGroupPiece(x)).length;
  return left ? `Released. The group email still waits for ${plural(left, 'more piece')}.` : 'Released. The group email is sent.';
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------
const RULE_HELP = { structure: 'Editing cannot fix this. Use “Write again”.', why_budget: 'Empty the “why” texts you do not need.' };
const token = typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('token');
const $ = (id) => document.getElementById(id);
let queue = []; // what GET /held returned last
let stats = null;
let busy = false; // one request at a time: two releases at once could send the same group email twice
const cards = new Map(); // reading id → card, kept across refreshes so typed edits stay

/** Element with properties and children. Strings become text nodes, so nothing is ever read as HTML. */
function el(tag, props = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k in n) n[k] = v; else n.setAttribute(k, v);
  n.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return n;
}
const when = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const squash = (s) => String(s).replace(/\s+/g, ' ').trim();

async function api(path, body) {
  let res;
  try {
    res = await fetch(`/admin/yearly/${path}?token=${encodeURIComponent(token)}`, body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  } catch {
    throw new Error('No answer from the server. Check your connection and tap Refresh before you try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Server error ${res.status}. Tap Refresh and try again.`);
  return data;
}

function setBusy(on) {
  busy = on;
  document.body.classList.toggle('busy', on);
  document.querySelectorAll('button').forEach((b) => { b.disabled = on || b.dataset.off === '1'; });
}

/** Ask inside the page, next to the button (some in-app browsers never show confirm()). */
function ask(box, text, yes, onYes) {
  const close = () => { box.hidden = true; box.replaceChildren(); };
  box.replaceChildren(
    el('p', {}, text),
    el('div', { className: 'actions' },
      el('button', { className: 'btn danger', type: 'button', onclick: () => { close(); onYes(); } }, yes),
      el('button', { className: 'btn ghost', type: 'button', onclick: close }, 'Cancel')),
  );
  box.hidden = false;
  box.focus();
  box.scrollIntoView({ block: 'nearest' });
}

// --- marks inside the editable text (CSS Custom Highlight API: the text itself stays plain) ---
const marks = typeof CSS !== 'undefined' && CSS.highlights ? { error: new Highlight(), warning: new Highlight() } : null;
if (marks) for (const k of Object.keys(marks)) CSS.highlights.set(`flag-${k}`, marks[k]);

/** Character ranges of an element's text → DOM ranges (typing can split the text into several nodes). */
function domRanges(node, ranges) {
  const nodes = [];
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  for (let pos = 0; walker.nextNode(); pos += walker.currentNode.length) nodes.push([pos, walker.currentNode]);
  const at = (i, end) => { const [pos, n] = nodes.findLast(([p]) => (end ? p < i : p <= i)); return [n, i - pos]; };
  return ranges.map(([a, b]) => { const r = new Range(); r.setStart(...at(a)); r.setEnd(...at(b, true)); return r; });
}

// --- one held reading ---
function makeCard(row) {
  const parts = partsOf(row.data);
  const flags = (row.violations || []).map((v) => ({ ...v, ...locateFlag(v, parts, row.kind) }))
    .sort((a, b) => (a.severity === 'error' ? 0 : 1) - (b.severity === 'error' ? 0 : 1));
  const fields = parts.map(makeField);
  // `typed` is set while typing, never read later: a field inside closed <details> has an empty innerText.
  // Untouched texts, and edits taken back, are sent exactly as they came.
  const isEdited = (i) => fields[i].typed !== null && fields[i].typed !== squash(parts[i].value);
  const values = () => parts.map((p, i) => (isEdited(i) ? fields[i].typed : p.value));

  function makeField(part, i) {
    const labelId = `l-${row.id}-${i}`;
    const input = part.type === 'date'
      ? el('input', { type: 'date', className: 'edit', value: part.value, min: '2027-01-01', max: '2027-12-31', 'aria-labelledby': labelId })
      : el('div', { className: 'edit', role: 'textbox', 'aria-multiline': 'true', 'aria-labelledby': labelId, lang: row.lang, spellcheck: true }, part.value);
    if (part.type === 'text') try { input.contentEditable = 'plaintext-only'; } catch { input.contentEditable = 'true'; }
    input.addEventListener('input', () => { fields[i].typed = squash(part.type === 'date' ? input.value : input.innerText); paint(i); showFlags(); });
    return { input, typed: null, ranges: [], node: el('div', { className: 'field' }, el('div', { className: 'label', id: labelId }, part.label, part.optional ? el('span', { className: 'hint' }, ' may be empty') : null), input) };
  }

  function paint(i) {
    const f = fields[i];
    const here = flags.filter((x) => x.at.includes(i));
    const state = here.some((x) => x.severity === 'error' && flagState({ ...x, at: [i] }, parts, values()) === 'open');
    f.node.classList.toggle('flagged', state);
    if (!marks || parts[i].type === 'date') return;
    for (const [kind, r] of f.ranges) marks[kind].delete(r);
    f.ranges = here.flatMap((x) => x.terms.flatMap((t) => domRanges(f.input, findRanges(f.input.textContent, t)).map((r) => [x.severity === 'error' ? 'error' : 'warning', r])));
    for (const [kind, r] of f.ranges) marks[kind].add(r);
  }

  /** The sentence a finding is about, with the flagged words marked. */
  function quote(x) {
    const s = String(x.sentence || (x.at.length && parts[x.at[0]].type === 'text' ? x.match : '') || '');
    if (!s) return null;
    const out = []; let pos = 0;
    for (const [a, b] of (x.terms.length ? x.terms : [x.match]).flatMap((t) => findRanges(s, t)).sort((p, q) => p[0] - q[0])) {
      if (a < pos) continue;
      out.push(s.slice(pos, a), el('mark', {}, s.slice(a, b)));
      pos = b;
    }
    return el('q', { lang: row.lang }, ...out, s.slice(pos));
  }
  const jump = (i) => {
    const box = fields[i].node.closest('details');
    if (box) box.open = true;
    fields[i].node.scrollIntoView({ block: 'center' });
    fields[i].input.focus({ preventScroll: true });
  };
  const flagNodes = flags.map((x) => {
    const state = el('span', { className: 'state' });
    const node = el('li', { className: `flag ${x.severity}` },
      el('strong', {}, cap(String(x.rule).replaceAll('_', ' '))), ' ', state,
      el('div', {}, x.detail || ''), quote(x),
      x.at.length && parts.length > 1 ? el('div', { className: 'where' }, x.at.slice(0, 4).map((i) => el('button', { type: 'button', className: 'link', onclick: () => jump(i) }, parts[i].label))) : null,
      RULE_HELP[x.rule] ? el('div', { className: 'hint' }, RULE_HELP[x.rule]) : null);
    return { node, state };
  });
  function showFlags() {
    const now = values();
    flags.forEach((x, i) => {
      const s = flagState(x, parts, now);
      flagNodes[i].node.classList.toggle('fixed', s === 'fixed');
      flagNodes[i].state.textContent = s === 'fixed' ? '✓ no longer in the text' : '';
    });
  }

  const message = el('p', { className: 'message', role: 'status' });
  const confirmBox = el('div', { className: 'confirm', hidden: true, tabIndex: -1, role: 'group', 'aria-label': 'Please confirm' });
  const note = el('p', { className: 'note' });
  const release = el('button', { type: 'button', className: 'btn', onclick: onRelease }, 'Release');
  const again = el('button', { type: 'button', className: 'btn ghost', onclick: () => ask(confirmBox, retryNotice(row, queue, stats), 'Yes, write again', () => send(`orders/${row.order_id}/retry`, {}, () => 'Queued to be written again.')) });

  const errorFlags = flagNodes.filter((_, i) => flags[i].severity === 'error').map((x) => x.node);
  const notes = flagNodes.filter((_, i) => flags[i].severity !== 'error').map((x) => x.node);
  const main = parts.map((_, i) => i).filter((i) => flags.some((x) => x.severity === 'error' && x.at.includes(i)));
  const rest = parts.map((_, i) => i).filter((i) => !main.includes(i));
  const node = el('article', { className: 'card held', id: `r-${row.id}` },
    el('div', { className: 'card-title' }, pieceLabel(row)),
    el('h2', { className: 'who' }, whoFor(row)),
    el('p', { className: 'meta' }, `${row.email} · held ${when(row.created_at)} · tried ${plural(row.attempts, 'time')} · `,
      el('a', { href: `/2027/o/${encodeURIComponent(row.order_id)}`, target: '_blank', rel: 'noopener noreferrer' }, 'order page')),
    note,
    row.error ? el('p', { className: 'flag error' }, el('strong', {}, row.data ? 'Language edit failed ' : 'Writing failed '), row.error) : null,
    errorFlags.length ? el('ul', { className: 'flags' }, errorFlags) : null,
    main.map((i) => fields[i].node),
    notes.length ? el('details', {}, el('summary', {}, plural(notes.length, 'smaller note')), el('ul', { className: 'flags' }, notes)) : null,
    rest.length ? el('details', { open: rest.length <= 3 }, el('summary', {}, `${main.length ? 'Rest of the text' : 'Text'} (${plural(rest.length, 'field')})`), rest.map((i) => fields[i].node)) : null,
    row.data ? null : el('p', { className: 'note' }, 'There is no text to release. “Write again” is the only way on.'),
    el('div', { className: 'actions' }, row.data ? release : null, again),
    confirmBox, message);

  function onRelease() {
    message.textContent = '';
    const now = values();
    const emptied = parts.findIndex((p, i) => p.value && !p.optional && !now[i]);
    if (emptied >= 0) { message.textContent = `“${parts[emptied].label}” is empty. Write something there first.`; jump(emptied); return; }
    const edits = parts.flatMap((p, i) => (isEdited(i) ? [{ path: p.path, value: now[i] }] : []));
    const go = () => send(`${row.id}/approve`, edits.length ? { data: withEdits(row.data, edits) } : {}, (r) => releaseResult(row, r, queue));
    const left = flags.filter((x) => x.severity === 'error' && flagState(x, parts, now) !== 'fixed');
    if (!left.length) return void go();
    ask(confirmBox, `Not fixed yet: ${left.map((x) => (x.at.length ? `“${x.terms.join('”, “')}”` : `${x.rule.replaceAll('_', ' ')} (${x.detail})`)).join('; ')}. Release it as it is? People get it by email.`, 'Release anyway', go);
  }

  async function send(path, body, done) {
    if (busy) return;
    setBusy(true);
    message.textContent = 'Working…';
    try {
      const result = await api(path, body);
      card.done = true;
      await refreshHeld().catch(() => {});
      finish(done(result));
      refreshStats();
    } catch (e) {
      message.textContent = e.message;
    } finally {
      setBusy(false);
    }
  }
  function finish(text) {
    unmark();
    node.className = 'card done';
    node.replaceChildren(el('p', { role: 'status', tabIndex: -1 }, el('strong', {}, `✓ ${pieceLabel(row)}, ${whoFor(row)}. `), text));
    node.firstChild.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'nearest' });
  }
  const unmark = () => { for (const f of fields) for (const [kind, r] of f.ranges) marks[kind].delete(r); };

  /** What can change while the text stays the same: the rest of the order. */
  function update(fresh) {
    row.order_status = fresh.order_status;
    const siblings = queue.filter((x) => x.order_id === row.order_id);
    const group = siblings.filter(isGroupPiece).length;
    const writing = isBeingWritten(row);
    note.textContent = writing ? 'The rest of this order is still being written. You can release this when it is done: tap Refresh in a few minutes.'
      : isGroupPiece(row) ? `The group email waits for ${group > 1 ? `this and ${plural(group - 1, 'other piece')}` : 'this piece'}.` : 'This person’s email waits for it.';
    again.textContent = siblings.length > 1 ? `Write again (${siblings.length})` : 'Write again';
    for (const b of [release, again]) { b.dataset.off = writing ? '1' : ''; b.disabled = busy || writing; }
  }
  const card = { node, update, unmark, done: false };
  parts.forEach((_, i) => paint(i));
  showFlags();
  return card;
}

async function refreshHeld() {
  const rows = await api('held');
  // keep one family's pieces together, the family that waits longest first
  const first = new Map();
  for (const r of rows) if (!first.has(r.order_id)) first.set(r.order_id, first.size);
  queue = rows.map((r, i) => [first.get(r.order_id), i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  const list = $('held');
  for (const [id, card] of cards) {
    if (card.done || queue.some((r) => r.id === id)) continue;
    card.unmark(); card.node.remove(); cards.delete(id);
  }
  let last = null;
  for (const r of queue) {
    if (!cards.has(r.id)) {
      const card = makeCard(r);
      cards.set(r.id, card);
      if (last) last.after(card.node); else list.prepend(card.node);
    }
    cards.get(r.id).update(r);
    last = cards.get(r.id).node;
  }
  const n = queue.length;
  $('waiting').textContent = n ? `${plural(n, 'reading')} ${n === 1 ? 'waits' : 'wait'} for you ↓` : 'Nothing waits for you';
  $('empty').hidden = n > 0;
}

// --- numbers at the top ---
const tile = (title, value, ...lines) => el('div', { className: 'card' }, el('div', { className: 'card-title' }, title), el('div', { className: 'card-value' }, value), lines.map((l) => el('div', { className: 'stat-item' }, l)));

async function refreshStats() {
  try {
    stats = await api('stats');
  } catch (e) {
    $('stats').replaceChildren(el('div', { className: 'load-error' }, `Numbers did not load. ${e.message}`));
    return;
  }
  const { launch, orders, loop, budget, problems } = stats;
  const checks = Object.entries(launch.checks);
  const bad = checks.filter(([, ok]) => !ok);
  const openBefore = $('stats').querySelector('details')?.open;
  $('stats').replaceChildren(
    el('div', { className: `card wide ${bad.length ? 'bad' : 'good'}` },
      el('div', { className: 'card-title' }, 'Launch checks'),
      bad.length ? el('ul', { className: 'checks' }, bad.map(([name]) => el('li', {}, `✗ Not yet: ${name}`))) : el('p', {}, `✓ All ${checks.length} are fine`),
      el('details', { open: !!openBefore }, el('summary', {}, 'Details'),
        el('ul', { className: 'checks' }, checks.map(([name, ok]) => el('li', {}, `${ok ? '✓' : '✗'} ${name}`))),
        el('p', { className: 'stat-item' }, `Site: ${launch.app_url}`), el('p', { className: 'stat-item' }, `Sender: ${launch.from_email}`),
        el('p', { className: 'stat-item' }, `Your address: ${stats.your_address}. Open this page from another network too: if the address is the same, visitors’ addresses are hidden from the signup limits.`))),
    tile('AI budget left', usd(budget.left_usd), `of ${usd(budget.daily_usd)} for 24 hours`),
    tile('Orders', orders.total, `${orders.sent} sent · ${orders.waiting} waiting`, `${orders.held} held · ${orders.failed} failed`, `${orders.groups} for groups`),
    tile('From invites', loop.invited_share === null ? '–' : `${Math.round(loop.invited_share * 100)}%`, `${loop.orders_from_invites} of ${orders.total} orders`),
    tile('Reading opens', loop.reading_opens, `${loop.group_opens} group · ${loop.personal_opens} personal`, `${loop.signup_visits_from_invites} went on to the signup page`),
  );
  $('problems-title').textContent = `Problem orders (${problems.length === 20 ? 'latest 20' : problems.length})`;
  $('problems-box').hidden = !problems.length;
  if (problems.some((o) => o.status === 'failed')) $('problems-box').open = true;
  $('problems').replaceChildren(...problems.map(problemRow));
}

function problemRow(o) {
  const failed = o.status === 'failed';
  const emailOnly = failed && String(o.error || '').startsWith('delivery:');
  const box = el('div', { className: 'confirm', hidden: true, tabIndex: -1, role: 'group', 'aria-label': 'Please confirm' });
  const message = el('p', { className: 'message', role: 'status' });
  const retry = async () => {
    if (busy) return;
    setBusy(true);
    message.textContent = 'Working…';
    try {
      await api(`orders/${o.id}/retry`, {});
      await Promise.all([refreshStats(), refreshHeld()]);
    } catch (e) { message.textContent = e.message; } finally { setBusy(false); }
  };
  return el('li', { className: 'problem' },
    el('div', {}, el('strong', {}, cap(o.status.replaceAll('_', ' '))), ` · ${o.email} · ${plural(o.people, 'person', 'people')} · ${when(o.created_at)}`),
    o.error ? el('div', { className: 'stat-item' }, o.error) : null,
    emailOnly ? el('div', { className: 'stat-item' }, 'The text is ready. The server sends the email again every 5 minutes, for 3 days after the order.') : null,
    failed ? null : el('div', { className: 'stat-item' }, 'Its held readings are below.'),
    failed && !emailOnly ? el('button', { type: 'button', className: 'btn ghost small', onclick: () => ask(box,
      `The AI writes every piece this order still lacks, held ones too. This costs up to ${usd(o.max_usd)}. Finished pieces are kept.${waitNotice(stats)}`, 'Yes, try again', retry) }, 'Try again') : null,
    box, message);
}

async function refresh() {
  if (busy) return;
  setBusy(true);
  const [, held] = await Promise.allSettled([refreshStats(), refreshHeld()]);
  $('error').hidden = held.status === 'fulfilled';
  if (held.status === 'rejected') $('error').textContent = `The queue did not load. ${held.reason.message}`;
  else $('lastUpdated').textContent = `Last updated: ${when(new Date())}`;
  $('loading').hidden = true;
  setBusy(false);
}

if (typeof document !== 'undefined') {
  if (token) {
    $('refresh').addEventListener('click', refresh);
    // no timer: coming back to the page is enough, and typed edits stay either way
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    refresh();
  } else {
    $('loading').hidden = true;
    $('error').hidden = false;
    $('error').textContent = 'Open this page as /admin/yearly/dashboard?token=your_token';
  }
}
