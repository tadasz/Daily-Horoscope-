#!/usr/bin/env node
/**
 * Precompute all astro data for the eval fixtures → eval/fixtures/astro.json.
 * Needs the astro service running (see eval/README.md):
 *   ASTRO_SERVICE_URL=http://127.0.0.1:5055 node eval/fixtures/build-astro.js
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchAstro, pairKey } from '../../api/src/services/yearly.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const { people, groups } = JSON.parse(fs.readFileSync(path.join(here, 'people.json'), 'utf8'));
const astroUrl = process.env.ASTRO_SERVICE_URL || 'http://127.0.0.1:5055';

const pairs = [...new Set(groups.flatMap((g) => g.memberIds.flatMap((a, i) => g.memberIds.slice(i + 1).map((b) => pairKey(a, b)))))]
  .map((k) => k.split('|'));
console.log(`astro: ${people.length} people, ${pairs.length} pairs via ${astroUrl}`);
const t0 = Date.now();
const astro = await fetchAstro(people, { astroUrl, pairs });
fs.writeFileSync(path.join(here, 'astro.json'), `${JSON.stringify(astro, null, 1)}\n`);
console.log(`wrote eval/fixtures/astro.json in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
