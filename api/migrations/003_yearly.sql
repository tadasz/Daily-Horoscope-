-- 003: yearly (2027) readings – signup orders, people, generated readings (draft + final), human hold queue.
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS yearly_orders (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL,
  lang          TEXT NOT NULL DEFAULT 'lt',
  group_kind    TEXT NOT NULL DEFAULT 'self' CHECK (group_kind IN ('self', 'family', 'friends')),
  group_name    TEXT,
  consent       BOOLEAN NOT NULL DEFAULT FALSE,        -- "Turiu šių žmonių sutikimą" (groups)
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'generating', 'sent', 'partly_held', 'held', 'failed')),
  error         TEXT,
  usage         JSONB,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS yearly_people (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         UUID NOT NULL REFERENCES yearly_orders(id) ON DELETE CASCADE,
  position         INT NOT NULL,                         -- 0 = the person who filled the form
  name             TEXT NOT NULL,
  gender           TEXT CHECK (gender IN ('m', 'f')),    -- needed for "jūs" agreement (pavargęs / pavargusi)
  birth_date       DATE NOT NULL,
  -- exact | night (0–6) | morning (6–12) | afternoon (12–18) | evening (18–24) | unknown
  birth_time_mode  TEXT NOT NULL DEFAULT 'unknown'
                   CHECK (birth_time_mode IN ('exact', 'night', 'morning', 'afternoon', 'evening', 'unknown')),
  birth_time       TIME,                                 -- only when birth_time_mode = 'exact'
  birth_place      TEXT,                                 -- optional
  country          TEXT NOT NULL DEFAULT 'LT',           -- where they live now (holidays, currency, "abroad" frame)
  email            TEXT,                                 -- only if self-provided
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS yearly_readings (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id          UUID NOT NULL REFERENCES yearly_orders(id) ON DELETE CASCADE,
  person_id         UUID REFERENCES yearly_people(id) ON DELETE CASCADE,  -- NULL for group pieces
  job_key           TEXT NOT NULL,                       -- e.g. personal:<person_id>:lt, group_table:<order_id>:lt
  kind              TEXT NOT NULL,                       -- personal_page | group_table | pair_connections | superlatives | family_month
  lang              TEXT NOT NULL,
  -- ready: passed checks · held: errors after retry, waits for a human · approved: human released it · sent
  status            TEXT NOT NULL CHECK (status IN ('ready', 'held', 'approved', 'sent', 'rejected')),
  attempts          INT NOT NULL DEFAULT 1,
  data              JSONB,                               -- final (after the editor pass)
  draft             JSONB,                               -- writer draft before the editor pass
  violations        JSONB DEFAULT '[]',
  draft_violations  JSONB DEFAULT '[]',
  history           JSONB DEFAULT '[]',                  -- per attempt: errors, failures
  input             JSONB,                               -- brief / facts the prompt was built from (renderer + appendix)
  astro             JSONB,                               -- the person's astro data (technical appendix)
  error             TEXT,
  model             TEXT,
  usage             JSONB,
  reviewer_note     TEXT,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),
  sent_at           TIMESTAMPTZ,
  UNIQUE (order_id, job_key)
);

CREATE INDEX IF NOT EXISTS idx_yearly_orders_status ON yearly_orders (status);
CREATE INDEX IF NOT EXISTS idx_yearly_people_order ON yearly_people (order_id, position);
CREATE INDEX IF NOT EXISTS idx_yearly_readings_held ON yearly_readings (status) WHERE status = 'held';
