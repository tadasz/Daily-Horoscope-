/**
 * Long-term memory — structured facts the astrologer remembers about a user.
 *
 * Memories are extracted from replies (and later chat), shown to the LLM in
 * every reading, and can be listed/deleted by the user from settings.
 */
import pool, { query } from '../db.js';

export const CATEGORIES = [
  'life_event', 'relationship', 'career', 'health', 'goal', 'feeling', 'preference', 'other',
];

const MAX_CONTENT_LENGTH = 500;
const DEFAULT_PROMPT_LIMIT = 30;
const EVENT_WINDOW_DAYS = 14;

// ---------------------------------------------------------------------------
// Pure helpers (no DB) — unit-tested in tests/memory.test.js
// ---------------------------------------------------------------------------

/**
 * Validate and clean one memory as returned by the LLM. Returns null if unusable.
 */
export function normalizeMemory(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const content = typeof raw.content === 'string'
    ? raw.content.trim().slice(0, MAX_CONTENT_LENGTH)
    : '';
  if (!content) return null;

  const category = CATEGORIES.includes(raw.category) ? raw.category : 'other';

  let importance = Number.parseInt(raw.importance, 10);
  if (!Number.isFinite(importance)) importance = 3;
  importance = Math.min(5, Math.max(1, importance));

  let eventDate = null;
  if (typeof raw.event_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.event_date)) {
    const d = new Date(`${raw.event_date}T00:00:00Z`);
    if (!Number.isNaN(d.getTime()) && d.toISOString().startsWith(raw.event_date)) {
      eventDate = raw.event_date;
    }
  }

  const replaces = typeof raw.replaces === 'string' && raw.replaces.trim()
    ? raw.replaces.trim()
    : null;

  return { content, category, importance, event_date: eventDate, replaces };
}

function toDateString(d) {
  if (!d) return null;
  if (typeof d === 'string') return d.slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function daysBetween(fromDateStr, toDateStr) {
  const a = Date.parse(`${fromDateStr}T00:00:00Z`);
  const b = Date.parse(`${toDateStr}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

function relativeDay(eventDateStr, todayStr, isLithuanian) {
  const diff = daysBetween(todayStr, eventDateStr);
  if (isLithuanian) {
    if (diff === 0) return 'šiandien';
    if (diff === 1) return 'rytoj';
    if (diff === -1) return 'vakar';
    return diff > 0 ? `po ${diff} d.` : `prieš ${-diff} d.`;
  }
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff === -1) return 'yesterday';
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}

/**
 * Format memories for an LLM prompt.
 *
 * @param {Array} memories rows from user_memories
 * @param {object} opts
 * @param {string} [opts.today] YYYY-MM-DD (defaults to now, UTC)
 * @param {boolean} [opts.isLithuanian]
 * @param {boolean} [opts.withRefs] prefix each line with [m1], [m2]... so the LLM can refer to them
 * @returns {{ text: string, refMap: Object<string,string> }} refMap: ref → memory id
 */
export function formatMemoriesForPrompt(memories, opts = {}) {
  const today = opts.today || new Date().toISOString().slice(0, 10);
  const isLithuanian = !!opts.isLithuanian;
  const refMap = {};

  if (!memories || memories.length === 0) return { text: '', refMap };

  const lines = memories.map((m, i) => {
    const ref = `m${i + 1}`;
    refMap[ref] = m.id;
    let line = opts.withRefs ? `[${ref}] ` : '- ';
    line += m.content;
    const eventDate = toDateString(m.event_date);
    if (eventDate) line += ` (${eventDate}, ${relativeDay(eventDate, today, isLithuanian)})`;
    return line;
  });

  return { text: lines.join('\n'), refMap };
}

/**
 * Turn LLM output into DB operations: which memories to insert and which existing
 * ones they supersede. Unknown refs are ignored (the LLM can't touch other users' rows).
 */
export function planMemoryChanges(rawMemories, refMap = {}) {
  const list = Array.isArray(rawMemories) ? rawMemories : [];
  const inserts = [];
  const seen = new Set();

  for (const raw of list) {
    const m = normalizeMemory(raw);
    if (!m) continue;
    const key = m.content.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    inserts.push({ ...m, supersedes: m.replaces ? (refMap[m.replaces] || null) : null });
  }

  return inserts;
}

// ---------------------------------------------------------------------------
// DB access
// ---------------------------------------------------------------------------

/**
 * Memories to show the LLM: the most important/recent active ones, plus every
 * dated memory within ±EVENT_WINDOW_DAYS of today (so upcoming events are never dropped).
 */
export async function getMemoriesForPrompt(userId, { limit = DEFAULT_PROMPT_LIMIT, today } = {}) {
  const day = today || new Date().toISOString().slice(0, 10);
  const result = await query(`
    SELECT id, content, category, importance, event_date, created_at
    FROM user_memories
    WHERE user_id = $1 AND status = 'active'
    ORDER BY
      (event_date IS NOT NULL AND abs(event_date - $3::date) <= $4) DESC,
      importance DESC,
      created_at DESC
    LIMIT $2
  `, [userId, limit, day, EVENT_WINDOW_DAYS]);
  return result.rows;
}

/**
 * Insert new memories (and mark the ones they replace as superseded) in one transaction.
 * @returns {Promise<Array>} inserted rows
 */
export async function saveMemories(userId, plannedInserts, { source = 'reply', replyId = null } = {}) {
  if (!plannedInserts || plannedInserts.length === 0) return [];

  const client = await pool.connect();
  const inserted = [];
  try {
    await client.query('BEGIN');
    for (const m of plannedInserts) {
      const res = await client.query(`
        INSERT INTO user_memories (user_id, content, category, importance, event_date, source, source_reply_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id, content, category, importance, event_date
      `, [userId, m.content, m.category, m.importance, m.event_date, source, replyId]);
      const row = res.rows[0];
      inserted.push(row);

      if (m.supersedes) {
        // user_id check: a memory can only replace one of the same user's memories
        await client.query(`
          UPDATE user_memories
          SET status = 'superseded', superseded_by = $1, updated_at = NOW()
          WHERE id = $2 AND user_id = $3 AND status = 'active'
        `, [row.id, m.supersedes, userId]);
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return inserted;
}

/** Record that these memories were shown in a reading (for future pruning/analytics). */
export async function touchMemories(ids) {
  if (!ids || ids.length === 0) return;
  await query('UPDATE user_memories SET last_referenced_at = NOW() WHERE id = ANY($1::uuid[])', [ids]);
}

/** All active memories for the settings page. */
export async function listMemories(userId) {
  const result = await query(`
    SELECT id, content, category, importance, event_date, source, created_at
    FROM user_memories
    WHERE user_id = $1 AND status = 'active'
    ORDER BY created_at DESC
  `, [userId]);
  return result.rows;
}

/** Hard-delete one memory (user request). Returns true if something was deleted. */
export async function deleteMemory(userId, memoryId) {
  const result = await query(
    'DELETE FROM user_memories WHERE id = $1 AND user_id = $2',
    [memoryId, userId]
  );
  return result.rowCount > 0;
}

/** Hard-delete all of a user's memories ("forget everything"). */
export async function deleteAllMemories(userId) {
  const result = await query('DELETE FROM user_memories WHERE user_id = $1', [userId]);
  // Legacy blob too, so prompts don't fall back to it
  await query(`UPDATE users SET profile_notes = '', raw_context = '[]'::jsonb, updated_at = NOW() WHERE id = $1`, [userId]);
  return result.rowCount;
}

/**
 * Load + format memories for a prompt. Never throws: memory is an enhancement,
 * so a DB problem (e.g. migration not yet applied) must not block emails.
 */
export async function loadMemoryContext(user, { withRefs = false } = {}) {
  try {
    const rows = await getMemoriesForPrompt(user.id);
    const { text, refMap } = formatMemoriesForPrompt(rows, {
      withRefs,
      isLithuanian: user.language === 'lt',
    });
    return { rows, text, refMap };
  } catch (err) {
    console.warn(`⚠️ Could not load memories for ${user.id}: ${err.message}`);
    return { rows: [], text: '', refMap: {} };
  }
}
