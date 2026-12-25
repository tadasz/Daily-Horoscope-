/**
 * Decision chat. The token is the person's private link token, the same one as in /settings/<token>.
 *   GET    /api/chat/:token   {name, language, premium, left, reading, turns}
 *   POST   /api/chat/:token   {message, tz} → {reply, left}
 *   DELETE /api/chat/:token   forget the conversation and what was noted from it
 * Errors: {error: 'not_found' | 'invalid' | 'premium' | 'limit' | 'busy' | 'unavailable'} – the page has the words.
 */
import { Router } from 'express';
import { query } from '../db.js';
import { localDay } from '../services/sign-brief.js';
import { ask, history, clearChat, usage, limitFor, todaysReading, pickZone, langOf, ChatError, MAX_QUESTION } from '../services/chat.js';

const router = Router();
const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Find the person, then run the handler; every failure becomes one of the error codes above. */
const forUser = (handler) => async (req, res) => {
  try {
    const user = UUID_RE.test(req.params.token) ? (await query('SELECT * FROM users WHERE unsub_token = $1', [req.params.token])).rows[0] : null;
    if (!user) throw new ChatError('not_found', 404);
    res.set('Cache-Control', 'no-store').json(await handler(user, req));
  } catch (e) {
    if (e instanceof ChatError) return res.status(e.status).json({ error: e.code });
    console.error('Chat error:', e.message);
    res.status(503).json({ error: 'unavailable' });
  }
};

router.get('/:token', forUser(async (user, req) => {
  const tz = pickZone(req.query.tz, user.timezone);
  const [used, turns, reading] = await Promise.all([usage(user.id), history(user.id), todaysReading(user.id, localDay(tz), tz)]);
  return {
    name: user.name, language: langOf(user), premium: !!user.premium, max_length: MAX_QUESTION,
    left: Math.max(0, limitFor(user) - used.mine), reading, turns: turns.map(({ question, reply }) => ({ question, reply })),
  };
}));
router.post('/:token', forUser((user, req) => ask(user, req.body)));
router.delete('/:token', forUser(async (user) => { await clearChat(user.id); return { status: 'ok' }; }));

export default router;
