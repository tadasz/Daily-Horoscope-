# GATO Agent — Business Model & Plan

## Business model

| Tier | What they get |
|---|---|
| **Free** | Daily horoscope email (short, ~80 words), grounded in their real chart + today's transits. Replies get a paywall nudge. |
| **Premium (subscribers)** | Everything in free, longer readings, **plus the agent**: replies to emails get a personal answer, chatbot access, memory of their life, proactive check-ins around important transits. |

The free email is the acquisition + habit channel. Conversation (replies, chat) is the paid product.
Gating already exists: `webhook.js` sends `sendPaywallReply` to non-premium users.

## The agent

"Your astrologer who knows your chart, remembers your life, and reaches out when the sky matters for you."

### Tools (grounded — the model never invents planetary positions)

| Tool | Source |
|---|---|
| `get_natal_chart(user)` | `services/astrology.js` |
| `get_transits(user, date_range)` | `services/astrology.js` (extend to date ranges) |
| `get_synastry(user, other_birth_data)` | new |
| `get_numerology(user)` | `services/numerology.js` |
| `recall_memory` / `save_memory` | `services/memory.js` + `user_memories` table |
| `schedule_checkin(date, reason)` | new; feeds the daily cron |

### Channels (in build order)

1. **Email replies** — already planned; zero new UI.
2. **Telegram / WhatsApp bot** — daily-habit surface, cheap to build.
3. **Web chat on gato.app** — full control, easy paywall.
4. **ChatGPT app / MCP server** — distribution, weaker ownership.

### Proactive loop

The daily cron becomes the agent's heartbeat: scan upcoming transits × memories (e.g. dated events),
and open a conversation when they intersect ("Mercury stations retrograde on your natal Venus the week
of your sister's wedding — want to talk it through?").

### Guardrails

- Planet positions only from tool output.
- Cost: Haiku-class model for chat turns, larger model for deep readings; cache chart + memory context.
- Safety: health, pregnancy, money, self-harm → redirect, crisis resources.
- Avoid dependency: reflect, don't decide for them.
- Memories are visible and deletable by the user (GDPR — EU users).

## Competitive landscape (Dec 2026)

- **Co-Star** — chart-based, AI + human writing, friend compatibility. Acquired by Midjourney (Jul 2026).
- **The Pattern, CHANI** — personality/relationship insights; editorial premium brand.
- **Sanctuary, Nebula, Astrotalk** — paid chat with human astrologers (the market an AI agent disrupts).
- **AI-native chat apps** — AI Astrology Chat: Natal Chart ($29.99/mo premium), Astro Talk AI, Astrofy,
  AstrologerAI, AstroChart AI, Om.AI, Kundli GPT.
- **General assistants (ChatGPT etc.)** — probably the largest real competitor.

### Our edge

1. Real ephemeris + **long-term memory** of the user's life (most chatbots are stateless).
2. **Proactive** outreach built on the existing email habit.
3. **Lithuanian** and other underserved languages done well.
4. Oracle voices (Seer / Strategist / Friend / Commander) instead of one generic tone.

## Roadmap

- [x] Business model: free emails, paid conversation
- [x] **Memory table** (`user_memories`) — structured, dated, deletable facts per user
- [ ] Memories section in `settings.html` (API is ready)
- [ ] Email-reply agent with tools
- [ ] Proactive check-ins from dated memories + transits
- [x] Web chat for decisions (`/chat/<token>`, see README)
- [ ] Telegram bot

## Memory — how it works

- **Table:** `user_memories` (`api/migrations/004_user_memories.sql`) — content, category, importance 1–5,
  optional `event_date`, source, status (`active` / `superseded` / `archived`).
- **Write path:** premium reply → `webhook.js` loads memories with refs (`[m1] …`) → `generateFollowup`
  returns `{ followup, memories[] }` → `planMemoryChanges` validates → `saveMemories` inserts and marks
  replaced memories `superseded` (same user only).
- **Read path:** daily cron → `loadMemoryContext` (top 30 by importance/recency, dated events within ±14 days
  always first, with "in 2 days" / "3 days ago") → `generateDailyHoroscope`.
- **Fail-safe:** if the memory table is unavailable, emails still go out without memory.
- **User control:** `GET /api/settings/:token/memories`, `DELETE /api/settings/:token/memories/:id`,
  `DELETE /api/settings/:token/memories` (forget everything, also clears legacy `profile_notes`).
- **Legacy:** `users.profile_notes` is backfilled into memories by the migration and no longer written to.

**Deploy (pull-based):** the server checks GitHub `main` every 2 minutes and deploys new commits itself
(`deploy/autodeploy.sh`: code → `docker compose up -d --build` → all migrations → health check).
- One-time setup on the server, as root:
  `curl -fsSL https://raw.githubusercontent.com/tadasz/Daily-Horoscope-/main/deploy/install.sh | bash`
- Wipe the database: change the number in `deploy/reset-database` and push to `main`.
- Check what's live: `GET /health` returns `version` (short commit id). Server log: `/var/log/gato-deploy.log`.
- No SSH keys or GitHub secrets are involved; the repo is public, so the server fetches over HTTPS.
