# aloware_hubspot_dash

A dashboard that correlates **Aloware** call and SMS activity with **HubSpot**
CRM data. It pulls calls, messages, and agents from Aloware and contacts, deals,
and owners from HubSpot, reconciles people across both systems by phone (E.164)
and email, and surfaces sales activity metrics: who is calling, how much, and
whether that activity is moving deals forward.

## Stack

- **Backend** (`server/`): Node + Express + TypeScript, Prisma over SQLite,
  the official `@hubspot/api-client`, a typed Aloware REST client, an inbound
  Aloware webhook receiver, and a scheduled sync (node-cron).
- **Frontend** (`web/`): React + Vite + TypeScript, TanStack Query, Recharts,
  Tailwind CSS. Three views: Overview (KPIs, calls/SMS over time, deal funnel),
  Sales Coaches (per-agent breakdown), and Activity (live call/SMS feed).

## Prerequisites

- Node 20+ (developed on Node 22).
- An **Aloware API token** (Aloware app, Integrations menu).
- A **HubSpot private app token** with CRM read scopes for contacts, deals, and
  owners (HubSpot Settings, Integrations, Private Apps).

## Setup

```bash
# 1. Install all workspace dependencies
npm install

# 2. Configure environment
cp .env.example server/.env
#   then edit server/.env and fill in ALOWARE_API_TOKEN and HUBSPOT_PRIVATE_APP_TOKEN

# 3. Create the database (SQLite) and generate the Prisma client
npm run db:migrate   # applies migrations to server/prisma/dev.db
npm run db:generate
```

## Run

```bash
npm run dev
```

This starts the API on `http://localhost:3000` and the web app on
`http://localhost:5173`. The web app reads `VITE_API_BASE_URL` (defaults to the
local API). Click **Sync now** in the header (or `POST /api/sync`) to pull data;
a background sync also runs on the `SYNC_CRON` schedule.

## API

| Method | Path | Description |
| ------ | ---- | ----------- |
| GET | `/health` | Liveness check. |
| GET | `/api/metrics?from=ISO&to=ISO` | KPIs, per-day series, per-agent breakdown, deal funnel. Defaults to last 30 days. |
| GET | `/api/activity?limit=50` | Unified, reverse-chronological call + SMS feed. |
| GET | `/api/agents` | Agent list for labels/filters. |
| POST | `/api/sync` | Trigger a full Aloware + HubSpot pull (guarded against overlap). |
| GET | `/api/sync/status` | Last sync time per source. |
| POST | `/webhooks/aloware` | Real-time Aloware call/SMS ingestion. |

### Aloware webhook

Point an Aloware webhook (configured in Aloware's Integrations UI) at
`https://<your-host>/webhooks/aloware`. If `ALOWARE_WEBHOOK_SECRET` is set,
include it as a `?token=` query param or an `X-Aloware-Token` header; requests
that do not match are rejected with 401.

## Tests

```bash
npm test   # vitest: phone/email normalization, contact matching, metric aggregation
```

Tests run against a dedicated `server/prisma/test.db` and never touch dev data.

## Contact reconciliation

Aloware and HubSpot records for the same person are merged into one `Contact`,
matched first by phone normalized to E.164 (`libphonenumber-js`), then by
lowercased email. Existing identifiers and fields are backfilled, never
overwritten, so a stray mismatched id cannot clobber a good record.

## Notes

- HubSpot apps are rate-limited near 100 requests / 10s; the client uses a
  built-in limiter and the dashboard reads from the local SQLite cache so the UI
  stays fast and resilient.
- Switching from SQLite to Postgres later is a one-line change to the Prisma
  datasource `provider` plus a new migration; no model changes are required.
- In a restricted-network environment where Prisma's postinstall cannot download
  its engine binaries, download `libquery_engine-<target>.so.node` and
  `schema-engine-<target>` from `binaries.prisma.sh` for your platform and point
  `PRISMA_QUERY_ENGINE_LIBRARY` / `PRISMA_SCHEMA_ENGINE_BINARY` at them.
