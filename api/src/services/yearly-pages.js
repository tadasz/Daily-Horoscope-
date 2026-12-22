/**
 * Public web pages for yearly (2027) readings – the sharing loop:
 *   creator's order page → link to the family chat → relatives read it → "make one for your people" → new order.
 *
 * The pages show the same reading as the emails (renderYearlyEmail / renderGroupEmail `body`), so there is one
 * renderer. They are unlisted: long random links, `noindex`, no referrer. Everything user- or model-written is escaped.
 */
import { renderYearlyEmail, renderGroupEmail, BRAND } from './yearly-email.js';
import { groupContent, links, technicalMode, VISIBLE } from './yearly-orders.js';
import { vocativeLT } from '../prompts/yearly.js';
import { ageInfo } from './yearly-brief.js';
import { YEAR } from './yearly.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const listLT = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ir ${xs[xs.length - 1]}`);
const isoDay = (d) => (typeof d === 'string' ? d.slice(0, 10) : new Date(d).toISOString().slice(0, 10));

/** Ready-made messages for the share sheet (from the sender to family or friends, so not in the "jūs" voice). */
export const SHARE_TEXT = {
  group: (kind) => (kind === 'friends'
    ? 'Mūsų draugų rato 2027-ieji: kas laukia kiekvieno iš mūsų. Paskaitykime kartu!'
    : 'Mūsų šeimos 2027-ieji: kas laukia kiekvieno iš mūsų. Paskaitykime kartu!'),
  personal: (person) => (ageInfo(isoDay(person.birth_date), YEAR).band === 'infant'
    ? `Štai ${person.gender === 'f' ? 'mažylės' : 'mažylio'} 2027-ųjų skaitinys tėveliams – visi metai mėnuo po mėnesio.`
    : `${vocativeLT(person.name)}, štai asmeninis 2027-ųjų skaitinys – visi metai mėnuo po mėnesio.`),
  invite: 'Ką tik gavau 2027-ųjų horoskopą pagal tikslią gimimo datą – nemokamai ir lietuviškai. Pabandyk ir tu!',
};

function shell({ title, description, appUrl = '', body, sticky = '' }) {
  return `<!doctype html>
<html lang="lt">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${esc(title)} – ${BRAND}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="${BRAND}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(appUrl)}/og-2027.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/reading.css">
</head>
<body${sticky ? ' class="has-sticky"' : ''}>
<header class="bar"><a class="brand" href="/2027">✦ ${BRAND}</a></header>
<main>${body}</main>
<footer><a href="/privatumas">Privatumas ir sąlygos</a></footer>
${sticky}
<script src="/share.js" defer></script>
</body></html>`;
}

const shareButton = (path, text, label, cls = 'btn') =>
  `<button type="button" class="${cls}" data-share="${esc(path)}" data-text="${esc(text)}">${esc(label)}</button>`;

/** The step that closes the loop: a reader becomes the next creator. */
function inviteBlock(order) {
  const href = `/2027?ref=${encodeURIComponent(order.ref_code || '')}&kind=family`;
  return {
    box: `<section class="cta"><h2>O kokie 2027-ieji laukia jūsų žmonių?</h2>
<p>Įrašykite šeimos ar draugų vardus ir gimimo datas – kiekvienas gaus savo metus mėnuo po mėnesio, o visi kartu – bendrą skaitinį prie stalo.</p>
<a class="btn" href="${esc(href)}">Sukurti savo šeimai</a><p class="small">Nemokamai. Formą užpildysite per porą minučių.</p></section>`,
    sticky: `<div class="sticky"><a class="btn" href="${esc(href)}">Sukurti savo šeimai – nemokamai</a></div>`,
  };
}

export function personalPage({ order, person, reading, appUrl, premium = false }) {
  const r = renderYearlyEmail({ data: reading.data, brief: reading.input, astroP: reading.astro, lang: order.lang, technical: technicalMode({ premium }) });
  const cta = inviteBlock(order);
  const word = reading.data.glance?.word;
  return shell({
    appUrl, title: reading.data.headline,
    description: `Asmeninis 2027-ųjų skaitinys: visi metai mėnuo po mėnesio.${word ? ` Metų žodis – ${word}.` : ''}`,
    body: `<p class="eyebrow">${esc(person.name)} · 2027</p><article>${r.body}</article>
<p class="share-row">${shareButton(links(order, '').personal(reading.id), SHARE_TEXT.personal(person), 'Persiųsti šį skaitinį', 'btn ghost')}</p>${cta.box}`,
    sticky: cta.sticky,
  });
}

/** Group pieces that may be shown, or null until the main one (the table) is there. A held month is left out, not waited for. */
export function groupRows(rows) {
  const shown = rows.filter((r) => r.kind !== 'personal_page' && VISIBLE.includes(r.status));
  return shown.some((r) => r.kind === 'group_table') ? shown : null;
}

export function groupPage({ order, people, rows, appUrl }) {
  const r = renderGroupEmail(groupContent(order, rows));
  const cta = inviteBlock(order);
  const label = order.group_kind === 'friends' ? 'Siųsti draugams' : 'Siųsti šeimai';
  const missing = 12 - rows.filter((r) => r.kind === 'family_month').length;
  const note = missing > 0 ? '<p class="note">Dalis mėnesių dar rašoma. Atverkite šią nuorodą vėliau – jie atsiras čia.</p>' : '';
  const share = shareButton(links(order, '').group, SHARE_TEXT.group(order.group_kind), label, 'btn ghost');
  return shell({
    appUrl, title: rows.find((x) => x.kind === 'group_table')?.data?.title || r.subject,
    description: `${listLT(people.map((p) => p.name))}: kas laukia kiekvieno, ryšiai, metų titulai ir visi 12 mėnesių.`,
    body: `<p class="eyebrow">${esc(order.group_name || (order.group_kind === 'friends' ? 'Draugai' : 'Šeima'))} · 2027</p>
<p class="share-row">${share}</p>${note}<article>${r.body}</article>${note}<p class="share-row">${share}</p>${cta.box}`,
    sticky: cta.sticky,
  });
}

export function notFoundPage() {
  return shell({ title: 'Skaitinys nerastas', description: '2027-ųjų skaitiniai sau, šeimai ir draugams.',
    body: `<section class="cta"><h1>Šio skaitinio čia nėra</h1><p>Patikrinkite, ar nuoroda nukopijuota visa. Jei skaitinys dar rašomas, pabandykite po kelių minučių.</p>
<a class="btn" href="/2027">Sukurti savo 2027-uosius</a></section>` });
}

/** What the creator's order page needs. The order id is the creator's secret, so all reading links may be listed. */
export function orderView(order, people, rows, { queued = false } = {}) {
  const L = links(order, '');
  const visible = (r) => !!r && VISIBLE.includes(r.status);
  const isGroup = order.group_kind !== 'self';
  const total = people.length + (isGroup ? 15 : 0); // group: table, connections, titles + 12 months
  const working = ['pending', 'generating'].includes(order.status);
  const deliveryOnly = order.status === 'failed' && String(order.error || '').startsWith('delivery:');
  const status = working ? (queued ? 'queued' : 'in_progress')
    : order.status === 'sent' || deliveryOnly ? 'sent'
      : order.status === 'partly_held' ? 'partly_ready' : 'delayed';
  return {
    id: order.id, status, group_kind: order.group_kind,
    progress: { ready: Math.min(rows.length, total), total },
    group: isGroup && groupRows(rows) ? { url: L.group, text: SHARE_TEXT.group(order.group_kind) } : null,
    people: people.map((p) => {
      const r = rows.find((x) => x.kind === 'personal_page' && String(x.person_id) === String(p.id));
      return { name: p.name, url: visible(r) ? L.personal(r.id) : null, text: SHARE_TEXT.personal(p) };
    }),
    invite: { url: L.invite, text: SHARE_TEXT.invite },
  };
}

/** Privacy and terms. LEGAL_NAME and CONTACT_EMAIL come from the environment (see launchChecks in routes/yearly.js). */
export function privacyPage({ name = process.env.LEGAL_NAME || '', email = process.env.CONTACT_EMAIL || '' } = {}) {
  const contact = email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : 'kontaktinis el. paštas ruošiamas';
  return shell({ title: 'Privatumas ir sąlygos', description: 'Kokius duomenis naudojame 2027-ųjų skaitiniams ir kaip juos ištrinti.', body: `<article class="legal">
<h1>Privatumas ir sąlygos</h1>
<p>Atnaujinta 2026 m. gruodžio 22 d. Duomenų valdytojas: ${esc(name || BRAND)}. Kontaktai: ${contact}.</p>
<h2>Kokius duomenis renkame</h2>
<ul><li>Jūsų el. pašto adresą.</li>
<li>Jūsų ir jūsų pridėtų žmonių vardus, lytį, gimimo datą, šalį ir, jei nurodote, gimimo laiką bei vietą.</li>
<li>Paruoštus skaitinius.</li>
<li>Bendrą puslapių atvertimų skaičių, be asmens duomenų. Reklaminių slapukų nenaudojame. Jūsų naršyklė įsimena tik jūsų užsakymo nuorodą ir kvietimo kodą.</li></ul>
<h2>Kam juos naudojame</h2>
<p>Tik tam, kad apskaičiuotume datas, parašytume skaitinį ir jį jums atsiųstume (jūsų užsakymo vykdymas), taip pat kad apsaugotume paslaugą nuo piktnaudžiavimo (teisėtas interesas). Duomenų neparduodame.</p>
<h2>Kas padeda juos tvarkyti</h2>
<ul><li>„Anthropic“ (JAV) – dirbtinis intelektas, kuris rašo tekstą. Jam perduodame vardą, lytį, amžių, gimtadienį, šalį, grupės pavadinimą ir apskaičiuotus astrologinius duomenis, bet ne el. pašto adresą.</li>
<li>„Sweego“ (ES) – laiškų siuntimas.</li>
<li>„Hetzner“ (ES) – serveriai.</li>
<li>„Cloudflare“ – svetainės adresas ir apsauga.</li>
<li>„OpenStreetMap“ ir „timeapi.io“ – gimimo vietos koordinatės ir laiko juosta. Perduodame tik vietovę, be vardo.</li></ul>
<h2>Jei įrašote kitus žmones</h2>
<p>Įrašykite tik tuos, kurie sutinka, o vaikų duomenis – tik jei esate jų tėvai ar globėjai arba turite jų sutikimą. Jūsų pridėtiems žmonėms patys nerašome.</p>
<h2>Nuorodos</h2>
<p>Kiekvienas, kas turi skaitinio nuorodą, gali jį perskaityti. Nuorodų neįmanoma atspėti ir paieškos sistemos jų nerodo, todėl siųskite jas tik tiems, kam skaitinys skirtas.</p>
<h2>Kiek saugome ir kaip ištrinti</h2>
<p>Saugome iki 2027 m. pabaigos, kad galėtumėte grįžti prie skaitinio visus metus. Norite gauti savo duomenis, juos pataisyti ar ištrinti anksčiau? Parašykite: ${contact}. Tai gali padaryti ir žmogus, kurį į skaitinį įrašė kas nors kitas. Skundą galite pateikti Valstybinei duomenų apsaugos inspekcijai (vdai.lrv.lt).</p>
<h2>Sąlygos</h2>
<p>Skaitiniai skirti pramogai ir apmąstymams. Juos rašo dirbtinis intelektas pagal apskaičiuotas datas. Tai nėra medicinos, teisės ar finansų patarimas. Šiuo metu paslauga nemokama. Vienu metu užsakymų skaičius ribotas, todėl skaitinys gali atkeliauti vėliau.</p>
</article>` });
}
