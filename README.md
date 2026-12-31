# Genesis Platform

The company's web application: public site, customer portal, approval cockpit and agent gateway in one codebase.
Design: `business-plan/15-web-app-design.md` (project files). This repository is **slice A**: the skeleton and the approval loop every Genesis agent uses.

```
 agent (n8n / Claude) ──POST /api/v1/drafts──► draft + approval + event (one transaction)
                                                        │
                       worker drains the outbox ◄───────┘
                         ├─► Telegram: message with ✅ / ❌ buttons ──► /api/telegram/webhook ─┐
                         └─► n8n webhook (every event)                                         │
 Javad ── /cockpit (web) ──────────────────────────────────────────────► decide ◄──────────────┘
                                                                          │
                                         published page /{locale}/{slug}, llms.txt, sitemap.xml
```

## What is here

| Path | What |
|---|---|
| `src/db/schema.ts` | Data model: auth, organizations (tenants), markets, content + revisions, approvals, events (outbox), api_keys, agent_runs, audit_log |
| `src/server/content.ts` | Draft → approval → publish. Live text never changes before approval |
| `src/server/api-keys.ts` | Scoped agent keys (only the SHA-256 hash is stored) |
| `src/server/telegram.ts` | Approval messages and button handling |
| `src/worker/` | Outbox dispatcher (Telegram + n8n), retries with backoff |
| `src/server/orchestrator.ts` | Step 9: every recurring job in one list (Rome time), `job_runs` log, retry, run-now; used by the worker and local mode |
| `src/server/daily-report.ts` | Javad's 08:00 brief: verdict, 5 numbers, decisions, stuck items (from ops-watch); Telegram + Cockpit › Today |
| `src/config/agents.ts`, `src/server/agents.ts` | Agent registry: one KPI, target and €/month budget per agent; `runAgent()` gates and meters every Claude call |
| `src/server/improve.ts`, `src/config/experiments.ts` | Improvement loop: experiments, outcomes, z-test, Javad adopts, lessons read by agents |
| `src/server/health.ts`, `retention.ts`, `lead-reminders.ts` | Weekly customer health, monthly results email, story/referral ask, GDPR retention, hub deadline reminders |
| `src/config/modules.ts`, `src/server/systems.ts` | Step 10: every module of the machine (docs/cockpit-wiring.md) with status, last activity, €, KPI and control in Cockpit › Systems |
| `src/server/switches.ts`, `needs-you.ts`, `market-filters.ts` | Emergency stop, job switches, market-filter gate; one "Needs you" inbox behind the menu counts |
| `src/config/persona-modules.ts`, `src/server/persona.ts` | Company brain (doc 00 §10): one persona per company (persona #0 = us), typed facts with history, people, suggested work (a manager decides), service modules that open with their first paying customer, gates G1–G3; customer page `/portal/company`, Cockpit › Company brains |
| `src/server/search.ts`, `src/providers/embeddings` | Semantic search over the public catalogue (job `search.index`; Gemini free embeddings or free local word vectors); `GET /api/v1/search` |
| `src/server/mcp.ts`, `app/api/mcp` | Read-only MCP server for outside AI assistants (search, offerings, industries, hubs, Persona Marketplace status) |
| `src/server/evals.ts`, `data/evals/agents.json` | Agent quality evals: golden cases in CI (`tests/evals.test.ts`) + weekly live model check (`agents.evals`) |
| `src/server/persona-network.ts` | Persona Marketplace waiting list on the Persona page; gate = 20 paying customers + list target |
| `app/(site)/[locale]/…` | Public pages rendered from published content, with schema.org JSON-LD |
| `app/(internal)/cockpit` | Approval queue for admins |
| `app/api/v1/drafts` | Agent API |
| `app/llms.txt`, `app/sitemap.ts` | Agent and search-engine layer, generated from content |

## Try it on your own computer (no database to install)

Needs Node.js 22 and Git.

```bash
git clone https://github.com/ataejavad/genesis-platform && cd genesis-platform
npm ci
npm run local
```

Opens on http://localhost:3000 with sample pages; the cockpit is http://localhost:3000/cockpit
(`admin@local.test` / `local-demo-password`) and the customer dashboard http://localhost:3000/portal
(demo customer `customer@local.test` / `local-demo-password`), and the partner portal http://localhost:3000/partner
(demo partner `partner@local.test` / `local-demo-password`). Demo projects, orders and a QA item are in the cockpit under Projects and QA queue. Data lives in `./.localdb` (PGlite). Telegram and the worker are off in this mode.

## Run locally with Postgres

```bash
npm ci
cp .env.example .env            # fill DATABASE_URL, BETTER_AUTH_SECRET
npm run db:migrate
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='at-least-12-chars' ADMIN_NAME=You npm run seed   # runs on every deploy; ADMIN_PASSWORD always wins (change it + redeploy = reset)
npm run apikey:create -- --name content-agent --scopes content:draft,content:read
npm run dev                     # app on :3000
npm run worker                  # in a second terminal
```

On Vercel, set `BETTER_AUTH_SECRET` for **Production and Preview**: without it a preview build answers every sign-in with a 500 ("You are using the default secret").

Or with Docker: `docker compose -f docker-compose.yml -f docker-compose.db.yml up --build`.

Tests need a throwaway Postgres: `TEST_DATABASE_URL=postgres://…/genesis_test npm test`.

## Agent API

```bash
curl -X POST $APP_URL/api/v1/drafts \
  -H "Authorization: Bearer gk_…" -H "Content-Type: application/json" \
  -d '{"locale":"de-de","slug":"glass/ai-quotes","title":"…","summary":"…","body":"markdown"}'
# → 201 {"contentId","version","approvalId"}

curl $APP_URL/api/v1/drafts/<approvalId> -H "Authorization: Bearer gk_…"   # needs content:read
# → {"status":"pending|approved|rejected","note",…}
```

Errors are always `{"error":{"code","message"}}` with a matching HTTP status.

## Telegram

1. Create a bot with @BotFather, put the token in `TELEGRAM_BOT_TOKEN`, press Start in the new bot.
2. Get your id from @userinfobot and put it in `TELEGRAM_ADMIN_CHAT_ID` (a private chat's id is your user id; it is also the default approver).
3. Redeploy, then Cockpit › API & connections › **Send test phone message**: it sends a test and registers the webhook
   (secret derived from the token unless `TELEGRAM_WEBHOOK_SECRET` is set).

## Deploy

Hetzner + Coolify, step by step: [docs/DEPLOY.fa.md](docs/DEPLOY.fa.md).
