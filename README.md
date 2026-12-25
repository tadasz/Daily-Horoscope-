# GATO — Personal Astrology App

A personalized daily horoscope service that sends readings via email based on the user's actual birth chart (not just sun sign). Built Feb 2026.

**Live:** https://gato.app

## What It Does

1. **Quiz onboarding** — 9-step quiz collects: oracle style, reading length, birth data, focus areas, relationship status, gender
2. **Birth chart calculation** — Uses NASA JPL ephemeris via Swiss Ephemeris (Flatlib) for real astronomical positions
3. **Personalized welcome email** — AI writes a "cosmic blueprint" with Big Three analysis, gifts, growth edges
4. **Daily horoscope** — Every morning at 6 AM UTC, AI reads today's transits against each user's chart
5. **Premium tier** — Longer readings (150-250 words vs 80), integrated with Creem payment

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Landing    │────▶│   Node.js   │────▶│  PostgreSQL │
│  (static)   │     │   API       │     │  (users,    │
└─────────────┘     └──────┬──────┘     │  emails)    │
                           │            └─────────────┘
                    ┌──────┴──────┐
                    │             │
              ┌─────▼─────┐ ┌─────▼─────┐
              │ Flatlib   │ │ Anthropic │
              │ (astro)   │ │ (Claude)  │
              └───────────┘ └───────────┘
                    │
              ┌─────▼─────┐
              │  Sweego   │
              │  (email)  │
              └───────────┘
```

## Tech Stack

- **API:** Node.js + Express
- **Database:** PostgreSQL (docker)
- **Astrology:** Python Flatlib + Swiss Ephemeris (docker sidecar)
- **AI:** Anthropic Claude — Opus 5.5 for LT readings, Sonnet 5.5 for LT replies + grammar review, Haiku 5.5 for EN (all set in `api/src/services/llm.js`)
- **Email:** Sweego transactional email
- **Payments:** Creem (subscription billing)
- **Hosting:** VPS with Caddy reverse proxy

## Project Structure

```
horoscope/
├── api/
│   ├── src/
│   │   ├── index.js          # Express server + routes
│   │   ├── config.js         # Environment config
│   │   ├── db.js             # PostgreSQL pool
│   │   ├── routes/
│   │   │   ├── subscribe.js  # POST /subscribe (quiz completion)
│   │   │   ├── checkout.js   # POST /checkout (Creem)
│   │   │   ├── creem-webhook.js # Payment confirmations: Premium on/off
│   │   │   ├── settings.js   # GET/PUT/DELETE /api/settings/:token
│   │   │   └── ...
│   │   ├── services/
│   │   │   ├── astrology.js  # Natal chart + current sky
│   │   │   ├── horoscope.js  # Daily horoscope generation
│   │   │   ├── welcome.js    # Welcome email generation
│   │   │   ├── email.js      # Sweego send functions
│   │   │   ├── numerology.js # Life path, expression, etc.
│   │   │   └── geocode.js    # City → lat/lng/timezone
│   │   └── cron/
│   │       └── dailyHoroscope.js  # 6 AM UTC daily job
│   ├── tests/                # API tests (node --test)
│   └── package.json
├── landing/
│   ├── index.html            # Main landing page
│   ├── quiz.html             # 9-step onboarding quiz
│   ├── welcome.html          # Progress page after signup
│   ├── settings.html         # User preferences
│   ├── premium-welcome.html  # Post-payment invite page
│   ├── admin.html            # Admin dashboard
│   └── admin-yearly.html/.js # Held 2027 readings: fix and release
├── astro/
│   ├── server.py             # Flask ephemeris API
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

## 2027 readings: sharing loop and launch settings

The home page opens `/2027` (the daily-horoscope page is still at `/?lang=lt` and `/?lang=en`).

1. Someone orders at `/2027` and lands on `/2027/o/<order id>`: progress, then links to share. This link is private to them.
2. They send `/2027/g/<share code>` (group reading) to the family chat, or `/2027/r/<reading id>` to one person.
3. Every reading page and email ends with "make one for your family" → `/2027?ref=<invite code>&kind=family`.
4. The new order stores the invite code. An invite code never opens a reading.

`GET /admin/yearly/stats?token=…` shows the launch checks, the share funnel (`invited_share` = part of orders that came from another person's link),
today's AI budget and orders that need attention. `GET /admin/yearly/held` lists readings waiting for a human: approve with
`POST /admin/yearly/<reading id>/approve`, or write them again with `POST /admin/yearly/orders/<order id>/retry`.

`/admin/yearly/dashboard?token=…` is the page for all of this, made for a phone: the numbers, then each held reading with the flagged
words marked, its texts to edit, "Release" (emails it) and "Write again" (rewrites **every** held piece of that order and costs AI money,
so it asks first). A piece can be released only once the rest of its order is written. Edited texts are not checked again.

Settings that must be right before launch (in `.env` on the server, then restart the API):

| Setting | Why |
|---|---|
| `APP_URL` | Every email link and link preview uses it. Must be the public https address. |
| `SWEEGO_API_KEY`, `SWEEGO_FROM_EMAIL`, `SWEEGO_FROM_NAME`, `SWEEGO_REPLY_EMAIL` | Without the key, emails are only logged. The sender domain must be verified in Sweego. |
| `LEGAL_NAME`, `CONTACT_EMAIL` | Shown on `/privatumas` (privacy and terms). |
| `YEARLY_DAILY_BUDGET_USD` (default 50) | Estimated AI spend per 24 h: about 14 families of 4. Later orders wait in line. |

## Public sign horoscopes (SEO and AI assistants)

Free daily, weekly and monthly horoscopes for all 12 signs, in Lithuanian and English. They bring in readers from search and
AI assistants and send them to the personal reading.

| Page | Lithuanian | English |
|---|---|---|
| Overview and method | `/horoskopai` | `/horoscopes` |
| All 12 signs | `/horoskopai/dienos`, `/savaites`, `/menesio` | `/horoscopes/daily`, `/weekly`, `/monthly` |
| One sign | `/horoskopai/dienos/avinas` | `/horoscopes/daily/aries` |

Also `/sitemap.xml`, `/robots.txt`, `/llms.txt`, and a Markdown version of every page at the same address plus `.md`.

How it works:

1. `startSignSweep` (`services/sign-horoscopes.js`) checks at start and every 20 minutes which editions should exist: the current
   day, week and month, plus the next one ahead of time (tomorrow from noon, next week from Thursday, next month from the 20th).
   The day turns at midnight in Vilnius for Lithuanian and in UTC for English.
2. `POST /sky-period` (astro service) computes the sky. `services/sign-brief.js` turns it into plain facts for each sign.
3. One Claude call writes all 12 signs, so they stay different. Lithuanian then goes through the editor pass. Every text is checked
   (dates, safety rules, jargon, "why" line against the real sky). A sign that fails is written once more, then held.
4. Texts are stored in `sign_editions`. Addresses never change, only the text on them. A page whose new text is missing shows the
   earlier one with its real date and asks search engines not to index it.

Texts publish without a human reading them first. `GET /admin/signs?token=…` lists the editions, held texts and AI cost.
`POST /admin/signs/<id>/rewrite?token=…` with `{"signs": ["leo"]}` takes a text down and writes it again (all 12 without a body).

After the first deploy: check that `APP_URL` is the public address (canonical links and the sitemap use it), add the site to Google
Search Console and Bing Webmaster Tools, submit `/sitemap.xml`, and make sure Cloudflare does not block AI crawlers.

## Decision chat (Premium)

`/chat/<token>` (the same private token as in `/settings/<token>`) answers "should I…?" in at most about 40 words, from the
person's own horoscope. The link is in every daily email, on the settings page and on the page after payment.

1. `services/chat.js` asks the astro service for the person's transits today and the next 6 days. `buildFacts` turns them, plus
   the reading emailed today, into short facts with refs: `[t1] Venus trine your natal Jupiter … (strongest: Saturday)`.
2. One Claude call (`prompts/chat.js`, role `chat`) returns a lean (yes, wait, no, open), a headline, a short answer and the refs
   it used. The code prints the "why" line from those facts, so an answer cannot cite a transit that is not in the sky.
3. Health, court cases and investing get no verdict, only who to ask instead. In a crisis the app shows fixed text with helplines (LT: 1809, 112).
4. Decisions people mention are saved as memories (`source = 'chat'`), so the next daily horoscope knows about them.
   "Clear chat" deletes the texts and those memories.

Limits are per rolling 24 hours: `CHAT_PER_DAY` (20), `CHAT_FREE_PER_DAY` (0, so people without Premium see the offer) and
`CHAT_DAILY_BUDGET_USD` (20) for everyone together. One question costs about $0.02 with Claude Opus 5.5. `MODEL_CHAT` changes the model.

## Payments (Creem)

`POST /checkout` opens a Creem checkout. Only Creem's signed webhook, `POST /webhook/creem`, turns Premium on or off; the page
after payment waits for it. The signature is checked with `CREEM_WEBHOOK_SECRET`; if that is not set, webhooks are refused and
the checkout does not open, so nobody pays for Premium they cannot get.

Setup: in Creem, Developers > Webhook, add `<APP_URL>/webhook/creem` with at least `checkout.completed`, `subscription.paid`,
`subscription.canceled` and `subscription.expired`, and copy its secret to `.env`. Test mode and live mode have separate webhooks and secrets.

## Environment Variables

```bash
# Required
ANTHROPIC_API_KEY=sk-ant-...
SWEEGO_API_KEY=...
CREEM_API_KEY=creem_test_...     # or creem_live_...
CREEM_PRODUCT_ID=prod_...
CREEM_WEBHOOK_SECRET=...         # See "Payments"; without it the checkout stays closed

# Database (docker default)
DATABASE_URL=postgresql://horoscope:horoscope@db:5432/horoscope

# Optional
ADMIN_TOKEN=...                  # For /admin access
GOOGLE_MAPS_API_KEY=...          # For geocoding (or use fallback)
SIGN_HOROSCOPES=off              # Stop writing public sign horoscopes (pages keep working)
SIGN_LANGS=lt,en                 # Languages to write and serve
SIGN_EFFORT=low                  # Default medium; low halves the cost, the texts get a little plainer
```

## Running Locally

```bash
cd projects/horoscope
docker compose up -d
# API at localhost:3001
```

## Key Features Implemented

### Oracle Styles (4 voices)
Each mapped to a famous astrologer's style:
- **mystic** → Rob Brezsny (poetic, mythic)
- **practical** → Susan Miller (data-driven, actionable)
- **casual** → Chani Nicholas (warm, intimate)
- **direct** → Jessica Lanyadoo (blunt, bold)

Lithuanian versions use local cultural figures (Maironis, Palmyra, Jurga Ivanauskaitė, Žemaitė).

### Reading Length (premium feature)
- **short** — ~80 words (free users locked to this)
- **medium** — ~150 words
- **long** — ~250 words

### Numerology
Welcome email includes:
- Life Path number
- Birthday number
- Expression number
- Soul Urge number
- Personal Year (2026)

### User Data Passed to LLM
- Name, gender, birth date/time/city
- Sun/Moon/Rising signs
- All planetary positions + houses + aspects
- Focus areas, relationship status
- Profile notes, initial context

## Database Schema

Key tables:
- `users` — all user data + natal_chart JSON
- `emails_sent` — log of all sent emails
- `email_events` — Sweego webhook events (opens, clicks)
- `feedback` — user feedback responses
- `replies` — email reply tracking

## URLs

- `/` — Landing page
- `/quiz` — Onboarding quiz
- `/welcome/:token` — Post-signup progress page
- `/settings/:token` — User settings (from email footer)
- `/unsubscribe/:token` — One-click unsubscribe
- `/admin` — Dashboard (requires ADMIN_TOKEN)

## Cron Jobs

- **Daily horoscope:** 6 AM UTC (configurable in `cron/dailyHoroscope.js`)

## Status (Feb 2026)

✅ Working:
- Full quiz → signup → welcome email flow
- Daily horoscope generation + delivery
- 4 oracle styles (EN + LT)
- Numerology in welcome emails
- Settings page (all preferences editable)
- Admin dashboard with stats
- Invite-a-friend viral loop
- Landing page (conversion-focused)

🔄 Partially done:
- Creem payments (signed webhook built and tested with made-up events; needs one live test)
- Premium features (length works, more could be added)

📋 Future ideas:
- Weekly/monthly digest emails
- Compatibility readings
- Specific transit alerts
- Mobile app / PWA
- Referral tracking with incentives

## Metrics (as of Feb 3, 2026)

- ~9 users (mostly test accounts)
- 1 organic signup (Jonathan Walton)
- Emails delivered via Sweego

## Useful Commands

```bash
# View logs
docker compose logs -f api

# Run tests
cd api && npm run test:api

# Manual trigger daily horoscope
curl "https://gato.app/test/daily?email=someone@example.com"

# Check user in DB
docker compose exec db psql -U horoscope -d horoscope -c "SELECT name, email, sun_sign FROM users"
```

## Contact

Built by Tadas with Watson (AI assistant).
