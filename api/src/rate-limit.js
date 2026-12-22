/**
 * Small in-memory rate limiter. It resets when the API restarts, which is fine: it only slows abuse down.
 * The hard stop on AI spend is the daily budget in the database (services/yearly-orders.js).
 */
export function rateLimit({ max, windowMs, now = Date.now }) {
  const hits = new Map(); // key → timestamps inside the window
  return (key) => {
    const t = now();
    if (hits.size > 10000) for (const [k, v] of hits) if (v[v.length - 1] <= t - windowMs) hits.delete(k);
    const recent = (hits.get(key) || []).filter((x) => x > t - windowMs);
    if (recent.length >= max) { hits.set(key, recent); return false; }
    recent.push(t);
    hits.set(key, recent);
    return true;
  };
}

const PRIVATE = /^(::ffff:)?(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|^::1$|^f[cd]/i;

/**
 * The visitor's address. Proxy headers count only when the request really came through a proxy on this server
 * (private address); on a direct connection anyone could fake them. Cloudflare's own header goes first, because
 * the last X-Forwarded-For entry is then a Cloudflare address shared by many visitors.
 */
export function clientIp(req) {
  const direct = req.socket?.remoteAddress || '';
  if (!PRIVATE.test(direct)) return direct;
  return req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() || direct;
}
