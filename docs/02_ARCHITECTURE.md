# Architecture and stack

## ADR-001: modular monolith, cloud-first
Next.js App Router + React + TypeScript strict, stable compatible Node LTS and pnpm; lock exact resolved versions after discovery. Tailwind CSS, shadcn/ui, Lucide, Recharts, Lightweight Charts (verify current license/attribution), FullCalendar standard plugins, next-intl (PL/EN), Zod, React Hook Form. TanStack Query for client-side refresh/mutations only, server components for initial reads. Local React state first; Zustand only if shared UI state becomes necessary. date-fns plus timezone support; no bare JS date parsing of local date strings. Supabase PostgreSQL, Auth (email allowlist/provisioned account + TOTP MFA), @supabase/ssr, SQL migrations and generated DB types, no extra ORM initially. Vercel Hobby, Supabase Free, Supabase Cron/pg_cron + pg_net invokes authenticated bounded server routes. Vitest, Playwright, ESLint, TypeScript, GitHub Actions with synthetic fixtures. PWA manifest and minimal service worker. Avoid Redis, microservices, native Swift, AI SDK and unnecessary dependencies.

## Flow
Browser/iPad -> Next.js authenticated UI/BFF -> domain services -> RLS-protected PostgreSQL. Server-only adapters -> provider API -> validation/normalization -> idempotent upsert -> aggregates. Cron worker calls bounded sync route; does not execute in browser. Demo mode is a separate local seeded database/session, never mixed with production. No direct browser call to sensitive providers. Use Node runtime for CalDAV/XML parsing and crypto; check deployment limits. If sync approaches serverless timeout, page work and store checkpoint, or move that bounded worker to an approved host without changing UI.

## Structure (proposed)
```
src/app/[locale]/(app)/{overview,sport,planner,finance,markets,weather,ambient,settings}/
src/app/api/v1/
src/app/api/internal/sync/
src/components/{ui,dashboard,charts,states}/
src/features/{sport,planner,finance,markets,weather,settings}/
  domain.ts / schemas.ts / repository.ts / service.ts / components/
src/integrations/{garmin,strava,banking,google,icloud,market,weather,fx}/
src/lib/{auth,db,crypto,dates,money,sync,i18n}/
messages/{pl,en}.json
supabase/migrations/; supabase/seed.sql
tests/{unit,integration,e2e,fixtures}/
```
Use import boundaries: UI -> domain service API; adapters normalize into domain DTOs; domain must not import provider SDK or React. `server-only` guard for repositories, secrets and adapters. Avoid importing server modules from client components. DB migrations versioned and reversible where practical; never reset production DB.

## Data refresh
Adapter contract: `discoverCapabilities()`, `sync(scope, checkpoint, signal)` returning validated items, next checkpoint, warnings and upstream timestamp. Unique key per provider + account + external id. Paginate, bounded backfill; retain checkpoints and process page transactions atomically. Use advisory lock or durable lease per connection/scope (expiry + owner), avoid overlapping jobs. 401/403 -> reauth status, 429 -> Retry-After or jittered exponential backoff; 5xx bounded retries; permanent malformed row quarantined with sanitized metadata. Preserve last known good data, never overwrite with null due to error. Status healthy/stale/reauth/error/disabled/unsupported. Record last_attempt_at, last_success_at, next_due_at, coverage window, error code. Manual refresh rate limited and does not bypass backoff. Prefer conditional/delta sync if supported.

## Scheduling starting defaults (tune to limits)
Garmin activities/health 60 min, sleep morning plus regular refresh; banks provider daily and manual only if supported; Google/iCloud 15 min; markets daily close for all supported instruments, optional selected US 30 min during session if credits fit; weather 60 min; FX daily. Initial cron dispatcher 15 min, max bounded due jobs, stagger jobs, enforce daily budgets. No assumption of exact times or uptime on free plan. Client refresh summaries ~60s Ambient; no polling upstream from clients. PWA: cache static public app shell only, not auth or user payloads, use network-only for sensitive pages; offline state clearly labeled, no queued writes v1. Wake Lock best effort, reacquire on visibility, fallback device settings; do not promise background execution or uninterrupted display. Root redirect to locale, canonical `/[locale]/...` routes (Overview at `/[locale]`).

## Hosting / budget gate
Vercel Hobby personal use only; Supabase Free can pause and 500 MB DB, no automated backups. Use EU region if available; check egress, storage and invocation usage. Do not upgrade automatically. Alternative self-host (Docker/Postgres, HTTPS/Tailscale, own backups) only if existing always-on hardware and owner accepts operational burden. If hosting failure is frequent or data volume grows, propose migration and budget impact; no synthetic keepalive traffic. Record actual service limits before G1.
