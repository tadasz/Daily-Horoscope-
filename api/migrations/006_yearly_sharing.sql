-- 006: sharing and the daily AI budget for yearly (2027) orders.
-- Idempotent: every migration re-runs on each deploy.
--
-- Three separate codes on purpose:
--   id          the creator's secret: opens their order page with every reading link
--   share_code  opens the group reading only (goes to the family chat)
--   ref_code    public invite code ("/2027?ref=…"): opens nothing, only counts who invited whom
ALTER TABLE yearly_orders ADD COLUMN IF NOT EXISTS share_code TEXT DEFAULT replace(gen_random_uuid()::text, '-', '');
ALTER TABLE yearly_orders ADD COLUMN IF NOT EXISTS ref_code   TEXT DEFAULT substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
ALTER TABLE yearly_orders ADD COLUMN IF NOT EXISTS ref        TEXT;         -- ref_code of the order that invited this one
ALTER TABLE yearly_orders ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;  -- generation start (daily budget window)

CREATE UNIQUE INDEX IF NOT EXISTS idx_yearly_orders_share_code ON yearly_orders (share_code);
CREATE UNIQUE INDEX IF NOT EXISTS idx_yearly_orders_ref_code   ON yearly_orders (ref_code);
CREATE INDEX IF NOT EXISTS idx_yearly_orders_ref        ON yearly_orders (ref) WHERE ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_yearly_orders_started_at ON yearly_orders (started_at);

-- Anonymous counters for the loop: signup page visits, group and personal page opens. No personal data.
CREATE TABLE IF NOT EXISTS yearly_events (
  id         BIGSERIAL PRIMARY KEY,
  event      TEXT NOT NULL,          -- signup_view | group_view | personal_view
  ref        TEXT,                   -- ref_code of the order the visit came from
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_yearly_events_event ON yearly_events (event, created_at);
