-- Tables the code uses that no migration created (email_events, feedback), plus moving
-- legacy subscription='premium' users onto users.premium. The users columns repeat
-- 002_add_missing_columns.sql and are no-ops after it.
-- Idempotent: safe on both a fresh and an existing database.

ALTER TABLE users ADD COLUMN IF NOT EXISTS language              TEXT DEFAULT 'en';
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender                TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS quiz_style            TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS quiz_length           TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS quiz_relationship     TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS quiz_read_time        TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium               BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_since         TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS creem_subscription_id TEXT;

-- Legacy flag: the code now uses users.premium. Carry over anyone marked the old way.
UPDATE users SET premium = TRUE WHERE subscription = 'premium' AND premium = FALSE;

-- Email delivery events (Sweego webhooks, signups)
CREATE TABLE IF NOT EXISTS email_events (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID REFERENCES users(id) ON DELETE CASCADE,
  email_id   UUID REFERENCES emails_sent(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  event_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_email_events_created ON email_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_events_user ON email_events(user_id);

-- User feedback (feedback page)
CREATE TABLE IF NOT EXISTS feedback (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID REFERENCES users(id) ON DELETE CASCADE,
  rating     SMALLINT,
  message    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at DESC);
