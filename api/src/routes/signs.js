/**
 * Public sign horoscopes.
 *   GET /horoskopai[/dienos|savaites|menesio[/<sign>]]     Lithuanian; add ".md" for Markdown
 *   GET /horoscopes[/daily|weekly|monthly[/<sign>]]        English
 *   GET /robots.txt  /sitemap.xml  /llms.txt
 *   GET  /admin/signs?token=…                              editions, held texts, cost
 *   POST /admin/signs/:id/rewrite?token=…  {signs?: []}    take texts down and write them again (all 12 by default)
 */
import { Router } from 'express';
import config from '../config.js';
import { query } from '../db.js';
import { signLangs, loadView, sweep, MAX_ATTEMPTS } from '../services/sign-horoscopes.js';
import { SIGN_KEYS, CADENCES } from '../services/sign-brief.js';
import {
  signPath, cadenceOf, signOf, signPage, cadencePage, rootPage, signMarkdown, cadenceMarkdown, rootMarkdown, sitemap, robots, llmsTxt, modified,
} from '../services/sign-pages.js';

export const signPagesRouter = Router();
export const signAdminRouter = Router();

const base = config.appUrl.replace(/\/+$/, '');
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => {
  console.error(`${req.path}:`, e.message);
  res.status(503).set('Retry-After', '600').type('text').send('Temporarily unavailable. Please try again in a few minutes.');
});
/** Short cache: the page must turn over soon after midnight. */
const fresh = (res, date) => {
  res.set('Cache-Control', 'public, max-age=300');
  if (date) res.set('Last-Modified', date.toUTCString());
  return res;
};

const page = (lang) => wrap(async (req, res) => {
  const langs = signLangs();
  const [, slug = '', md] = /^(.*?)(\.md)?$/.exec(req.params.sign || req.params.cadence || '');
  const cadence = req.params.cadence && cadenceOf(lang, req.params.sign ? req.params.cadence : slug);
  const key = req.params.sign && signOf(lang, slug);
  if (!langs.includes(lang) || !cadence || (req.params.sign && !key)) return notFound(res, lang);

  const view = await loadView(lang, cadence);
  if (!view || (key && !view.signs[key])) { // nothing written yet: ask crawlers to come back instead of indexing an empty page
    return res.status(503).set('Retry-After', '3600').type('text').send(lang === 'lt' ? 'Horoskopas dar rašomas. Užsukite po valandos.' : 'This horoscope is being written. Please come back in an hour.');
  }
  const date = key ? modified(lang, view.signs[key]) : view.updated && modified(lang, { updated: view.updated, period: view.period });
  const args = { view, key, base, langs };
  if (md) return markdown(res, signPath(lang, cadence, key), date).send((key ? signMarkdown : cadenceMarkdown)(args));
  fresh(res, date).type('html').send((key ? signPage : cadencePage)(args));
});

/** Markdown twins point search engines to the page itself, so the two never compete. */
const markdown = (res, path, date) => fresh(res, date).set('Link', `<${base}${path}>; rel="canonical"`).type('text/markdown; charset=utf-8');
const notFound = (res, lang) => res.status(404).type('html')
  .send(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>404</title><p><a href="${signPath(lang)}">${lang === 'lt' ? 'Tokio puslapio nėra. Visi horoskopai' : 'No such page. All horoscopes'}</a></p>`);

for (const lang of ['lt', 'en']) {
  const root = signPath(lang);
  signPagesRouter.get([root, `${root}.md`], (req, res) => {
    const langs = signLangs();
    if (!langs.includes(lang)) return notFound(res, lang);
    if (req.path.endsWith('.md')) return markdown(res, root).send(rootMarkdown({ lang, base }));
    fresh(res).type('html').send(rootPage({ lang, base, langs }));
  });
  signPagesRouter.get(`${root}/:cadence`, page(lang));
  signPagesRouter.get(`${root}/:cadence/:sign`, page(lang));
}

signPagesRouter.get('/robots.txt', (req, res) => fresh(res).type('text').send(robots(base)));
signPagesRouter.get('/llms.txt', (req, res) => fresh(res).type('text/plain; charset=utf-8').send(llmsTxt({ base, langs: signLangs() })));
signPagesRouter.get('/sitemap.xml', wrap(async (req, res) => {
  const langs = signLangs();
  const views = {};
  for (const l of langs) views[l] = Object.fromEntries(await Promise.all(CADENCES.map(async (c) => [c, await loadView(l, c)])));
  fresh(res).type('application/xml').send(sitemap({ base, langs, views }));
}));

// --- admin (same token as /admin) ---
signAdminRouter.use((req, res, next) => (req.query.token === config.adminToken ? next() : res.status(401).json({ error: 'Unauthorized' })));

signAdminRouter.get('/', wrap(async (req, res) => {
  const rows = (await query(`SELECT id, lang, cadence, period_start, period_end, attempts, usd::float, updated_at, held, data->'problems' AS problems,
      ARRAY(SELECT jsonb_object_keys(COALESCE(data->'signs', '{}'))) AS written
    FROM sign_editions ORDER BY period_start DESC, lang, cadence LIMIT 60`)).rows;
  const usd30 = (await query(`SELECT COALESCE(SUM(usd), 0)::float AS usd FROM sign_editions WHERE updated_at > NOW() - INTERVAL '30 days'`)).rows[0].usd;
  res.json({
    site: base, langs: signLangs(), usd_last_30_days: +usd30.toFixed(2),
    editions: rows.map(({ written, ...r }) => ({ ...r, missing: SIGN_KEYS.filter((k) => !written.includes(k)), gave_up: written.length < 12 && r.attempts >= MAX_ATTEMPTS })),
  });
}));

signAdminRouter.post('/:id/rewrite', wrap(async (req, res) => {
  const keys = Array.isArray(req.body?.signs) && req.body.signs.length ? req.body.signs.filter((k) => SIGN_KEYS.includes(k)) : SIGN_KEYS;
  const r = await query(`UPDATE sign_editions SET attempts = 0, held = '{}', data = jsonb_set(data, '{signs}', COALESCE(data->'signs', '{}') - $2::text[]) WHERE id = $1`,
    [parseInt(req.params.id, 10) || 0, keys]);
  if (!r.rowCount) return res.status(404).json({ error: 'No such edition' });
  sweep();
  res.json({ status: 'ok', rewriting: keys });
}));
