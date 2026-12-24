-- 007: public horoscopes for the 12 signs (daily, weekly, monthly).
-- Idempotent: every migration re-runs on each deploy.
-- One row = one edition: one language, one period, all 12 signs.
CREATE TABLE IF NOT EXISTS sign_editions (
  id           BIGSERIAL PRIMARY KEY,
  lang         TEXT NOT NULL,                       -- lt | en
  cadence      TEXT NOT NULL,                       -- daily | weekly | monthly
  period_start DATE NOT NULL,
  period_end   DATE NOT NULL,
  sky          JSONB NOT NULL,                      -- computed facts (astro service /sky-period)
  data         JSONB NOT NULL DEFAULT '{}',         -- {intro, signs: {aries: {summary, text, love, work, energy, why}}}: published texts only
  held         JSONB NOT NULL DEFAULT '{}',         -- texts that failed the checks: {aries: {text…, findings}}
  attempts     INT NOT NULL DEFAULT 0,
  usd          NUMERIC(8,4) NOT NULL DEFAULT 0,     -- estimated AI cost
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (lang, cadence, period_start)
);
