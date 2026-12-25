-- 008: decision chat (/chat/<token>). One row = one question with its answer.
-- Idempotent: every migration re-runs on each deploy.
-- "Clear chat" empties the texts but keeps the row, so the daily limit and the cost still count.
CREATE TABLE IF NOT EXISTS chat_turns (
  id         BIGSERIAL PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question   TEXT,                                -- NULL after "clear chat"
  reply      JSONB,                               -- {lean, headline, answer, why: [{label, when}]}, NULL after "clear chat"
  usd        NUMERIC(8,5) NOT NULL DEFAULT 0,     -- estimated AI cost
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_chat_turns_user ON chat_turns(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_turns_created ON chat_turns(created_at);
