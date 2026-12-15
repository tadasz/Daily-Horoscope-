#!/usr/bin/env node
/**
 * Clean, reader-format document of selected LT readings for a native-speaker review (no model names, no checks).
 *   node eval/review-doc.js <out-dir> [extra-results.json ...]  → <out-dir>/native-review.md
 */
import fs from 'node:fs';
import path from 'node:path';
import { formatDate } from '../api/src/i18n/astro-lt.js';
import { AREAS_BY_BAND } from '../api/src/prompts/yearly.js';
import { evalJobs } from './run.js';

const bandOf = Object.fromEntries(evalJobs({ langs: ['lt'] }).jobs.filter((j) => j.kind === 'personal_page').map((j) => [j.key, j.input.age.band]));

const [dir, ...extra] = process.argv.slice(2);
const all = [dir, ...extra].flatMap((p) => JSON.parse(fs.readFileSync(p.endsWith('.json') ? p : path.join(p, 'results.json'), 'utf8')).results);
const get = (k) => all.find((r) => r.key === k && r.ok)?.data;
const MON = ['Sausis', 'Vasaris', 'Kovas', 'Balandis', 'Gegužė', 'Birželis', 'Liepa', 'Rugpjūtis', 'Rugsėjis', 'Spalis', 'Lapkritis', 'Gruodis'];
const AREA = { love: 'Meilė ir artimieji', work: 'Darbas ir pinigai', health: 'Sveikata ir savijauta' };
const GROUP = { work: 'Darbui', heart: 'Širdžiai', self: 'Sau', careful: 'Atsargiau' };
const d = (iso) => formatDate(iso, 'lt');

function personal(key, title) {
  const x = get(key);
  if (!x) return [];
  const L = [`## ${title}`, '', `### ${x.headline}`, '', '**Trumpai**', `- Metų žodis: ${x.glance?.word}`, `- Stipriausia sritis: ${x.glance?.strongest}`, `- Atsargiau: ${x.glance?.careful}`, '', `**Jūsų 2027-ieji.** ${String(x.overview).replace(/^Jūsų 2027-ieji\.?\s*/u, '')}`, ''];
  const labels = Object.fromEntries((AREAS_BY_BAND[bandOf[key]] || AREAS_BY_BAND.adult).map(([k, l]) => [k, l]));
  for (const a of x.areas || []) L.push(`**${labels[a.key] || AREA[a.key] || a.key}.** ${a.text}`, '');
  for (const m of x.months || []) {
    L.push(`**${MON[m.month - 1]}.**${m.fonas ? ` *Platesnis kontekstas:* ${m.fonas}` : ''} ${m.text}${m.why ? ` *Kodėl:* ${m.why}` : ''}`);
    if (m.best_day) L.push(`*Geriausia diena:* ${d(m.best_day.date)} – ${m.best_day.text}`);
    L.push('');
  }
  L.push('**Svarbiausios dienos:**');
  for (const k of x.key_days || []) L.push(`- ${GROUP[k.group] || k.group}: ${d(k.date)} – ${k.text}`);
  L.push('', `**Į 2028-uosius.** ${x.closing}`, '', `**Metų devizas:** ${x.motto}`, '', '---', '');
  return L;
}
function group(key, title) {
  const x = get(key);
  if (!x) return [];
  const L = [`## ${title}`, '', `### ${x.title}`, '', x.intro, ''];
  for (const m of x.members || []) L.push(`**${m.name} – ${m.headline}.** ${m.text} *Devizas:* ${m.motto}`, '');
  return [...L, '---', ''];
}
function list(key, title) {
  const x = get(key);
  if (!x) return [];
  const items = x.connections || x.superlatives || [];
  return [`## ${title}`, '', ...items.map((c) => (c.title ? `- **${c.name} – ${c.title}.** ${c.text}` : `- **${c.a} ir ${c.b}.** ${c.text}`)), '', '---', ''];
}
const fam = (key, title) => { const x = get(key); return x ? [`## ${title}`, '', x.text, '', '---', ''] : []; };

const L = ['# 2027 metų horoskopai – kalbos peržiūrai', '', 'Pažymėkite viską, kas skamba nelietuviškai, kaip vertimas, gramatiškai netaisyklinga ar keista. Datos ir faktai apskaičiuoti – juos tikrinti nereikia.', '', '---', '',
  ...personal('personal:gintare:lt', '1. Gintarė (58 m.)'), ...personal('personal:ona:lt', '2. Ona (76 m.)'), ...personal('personal:matas:lt', '3. Matas (16 m.)'),
  ...personal('personal:tomas:lt', '4. Tomas'), ...personal('personal:ruta:lt', '5. Rūta'), ...personal('personal:lukas:lt', '6. Lukas'),
  ...personal('personal:emily:lt', '7. Emily (gyvena Londone)'), ...personal('personal:marius:lt', '8. Marius (mažylis, skaitinys tėvams)'),
  ...group('group_table:seima4:lt', '9a. Šeimos stalas (4 žmonės)'), ...fam('family_month:seima4:1:lt', '9b. Šeimos sausis'),
  ...group('group_table:draugai7:lt', '10a. Draugų stalas (7 žmonės)'), ...list('pair_connections:draugai7:lt', '10b. Ryšiai'), ...list('superlatives:draugai7:lt', '10c. Metų titulai'), ...fam('family_month:draugai7:1:lt', '10d. Draugų sausis')];
fs.writeFileSync(path.join(dir, 'native-review.md'), L.join('\n'));
console.log(`Wrote ${path.join(dir, 'native-review.md')} (${L.join(' ').split(/\s+/).length} words)`);
