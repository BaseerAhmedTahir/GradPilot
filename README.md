# GradPilot

Personal-first web app for managing Master's applications abroad: profile &
document intelligence, programme matching & gap analysis, IELTS & GRE
preparation, and deadline monitoring.

## Stack

Next.js 15 (App Router) · TypeScript (strict) · PostgreSQL + Drizzle ORM ·
Tailwind + shadcn/ui · Auth.js · Anthropic SDK · BullMQ + Redis ·
Vitest + Playwright

## Getting started

```bash
# 1. Infrastructure (Postgres + Redis)
docker compose up -d

# 2. Environment
cp .env.example .env   # then set a real AUTH_SECRET (openssl rand -base64 32)

# 3. Install & migrate
pnpm install
pnpm db:migrate

# 4. Run
pnpm dev               # http://localhost:3000
```

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | Dev server |
| `pnpm build` / `pnpm start` | Production build / serve |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest unit tests |
| `pnpm test:e2e` | Playwright E2E (needs Postgres running + migrated) |
| `pnpm db:generate` | Generate a migration from schema changes |
| `pnpm db:migrate` | Apply migrations |
| `pnpm db:studio` | Drizzle Studio |

## Data-integrity rules (non-negotiable)

- Every `Requirement` and `Intake` row carries `sourceUrl`,
  `sourceFetchedAt`, and `verificationStatus`
  (`unverified | human_verified | stale`).
- Anything not `human_verified` renders visually distinct and is **never**
  used for notifications.
- Automated jobs never overwrite `human_verified` data — changes go through
  a pending-change review flow.

## Test content policy

The app ships only clearly-labelled **original** practice items as seed data.
Users can upload their own practice materials into a private content library;
the app parses them into the internal question schema for personal use. The
app does not include, scrape, or distribute published copyrighted test
content (e.g. Cambridge IELTS or ETS GRE papers).
