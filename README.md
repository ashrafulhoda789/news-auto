# AI News Automation Platform — Bangla News Demo

Bangla-first, admin-approved news workflow: collect permitted RSS/API metadata, deduplicate, analyze with Vercel AI Gateway, generate a Bangla draft, validate it, and let an authenticated admin publish it. The AI never publishes directly.

## Stack

- Web: Vinext (Next.js-compatible on Vite), React, Tailwind CSS, JavaScript ESM
- API: Hono on Cloudflare Workers, Zod
- Database: Cloudflare D1 + Drizzle ORM
- Package manager: Bun workspaces (`bun.lock` committed)

## Requirements

- Bun 1.2+
- Cloudflare account with D1 and Workers access
- Vercel AI Gateway API key

## Setup

```bash
bun install
cp .env.example .env
cp apps/api/.dev.vars.example apps/api/.dev.vars
```

Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `AI_GATEWAY_API_KEY` in `apps/api/.dev.vars`. The seeded admin is created on first login when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are present. The current free Nemotron model ID documented by Vercel is `nvidia/nemotron-3.5-lightning-free`; keep `AI_MODEL` configurable because availability can change.

Branding (optional): the public header name and tagline are placeholders. Set `VITE_SITE_NAME` and `VITE_SITE_TAGLINE` in `apps/web/.env.local` to replace them with the publication's real branding.

Create the D1 database and put its ID in `apps/api/wrangler.jsonc`:

```bash
bunx wrangler d1 create news-ai-db
```

## Commands

```bash
bun run dev              # web + API in parallel
bun run dev:web
bun run dev:api
bun run build            # production builds for both apps
bun test                 # tests
bun run db:migrate:local
bun run db:migrate:remote   # only for the intended remote database
bun run db:generate
bun run --cwd apps/web deploy
bun run --cwd apps/api deploy
```

Web: http://127.0.0.1:5173 — API: http://127.0.0.1:8787/api

## Workflow

1. Sign in at `/admin/login`.
2. In `সংবাদ সূত্র`, add/enable a source only after confirming permission. Unverified sources stay disabled with `pending_review`.
3. Click `সম্পূর্ণ প্রক্রিয়া চালান` in the overview, or run collector/analyzer separately.
4. Open `পর্যালোচনা সারি`, inspect analysis and source links, edit if needed, then publish.
5. Published articles appear at `/` and `/news/[slug]`.

## Boundaries

- No public registration; admin credentials come from Worker secrets/vars.
- AI requests are server-side only. Never expose `AI_GATEWAY_API_KEY` as `NEXT_PUBLIC_*`.
- The collector stores only permitted metadata. Do not bypass paywalls, logins, CAPTCHAs, robots restrictions, or publisher terms.
- The demo targets zero-cost AI while the configured free model is available; no guarantee of permanent availability or quota.
- Job records and AI usage logs are in D1; cron runs every 15 minutes according to `wrangler.jsonc`.
