-- 002: users columns the application code reads/writes but 001_initial.sql never created.
-- Idempotent: safe to re-run.

ALTER TABLE users ADD COLUMN IF NOT EXISTS language              TEXT DEFAULT 'en';
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender                TEXT;

-- Onboarding quiz preferences (routes/subscribe.js, routes/settings.js, services/horoscope.js)
ALTER TABLE users ADD COLUMN IF NOT EXISTS quiz_style            TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS quiz_length           TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS quiz_relationship     TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS quiz_read_time        TEXT;

-- Premium / Creem billing (routes/checkout.js, routes/creem-webhook.js, routes/settings.js)
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium               BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_since         TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS creem_subscription_id TEXT;

CREATE INDEX IF NOT EXISTS idx_users_creem_subscription_id ON users (creem_subscription_id);
