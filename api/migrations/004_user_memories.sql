-- Long-term memory: structured facts the astrologer remembers about each user.
-- Replaces the free-text users.profile_notes blob (kept for backward compatibility).
-- Idempotent: safe to run on an existing database.

CREATE TABLE IF NOT EXISTS user_memories (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content            TEXT NOT NULL,
  category           TEXT NOT NULL DEFAULT 'other'
                     CHECK (category IN ('life_event','relationship','career','health',
                                         'goal','feeling','preference','other')),
  importance         SMALLINT NOT NULL DEFAULT 3 CHECK (importance BETWEEN 1 AND 5),
  -- When the remembered thing happens/happened (e.g. "job interview" on 2026-12-20).
  -- Lets the agent follow up proactively around the date.
  event_date         DATE,
  source             TEXT NOT NULL DEFAULT 'reply'
                     CHECK (source IN ('reply','chat','quiz','legacy','manual')),
  source_reply_id    UUID REFERENCES replies(id) ON DELETE SET NULL,
  status             TEXT NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active','superseded','archived')),
  superseded_by      UUID REFERENCES user_memories(id) ON DELETE SET NULL,
  last_referenced_at TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_memories_user_active
  ON user_memories(user_id, importance DESC, created_at DESC) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_memories_event_date
  ON user_memories(event_date) WHERE status = 'active' AND event_date IS NOT NULL;

-- Backfill: one memory per line of existing profile_notes (only for users with no memories yet).
INSERT INTO user_memories (user_id, content, source, created_at)
SELECT u.id, trim(line), 'legacy', u.updated_at
FROM users u
CROSS JOIN LATERAL regexp_split_to_table(u.profile_notes, E'\n') AS line
WHERE coalesce(u.profile_notes, '') <> ''
  AND trim(line) <> ''
  AND NOT EXISTS (SELECT 1 FROM user_memories m WHERE m.user_id = u.id);
