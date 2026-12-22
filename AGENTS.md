# LIFE OS — instructions for coding agents

Read README, product, architecture, data model, API contracts, security and roadmap before editing. Read the relevant module spec. Deliver one gate at a time; stop after reporting validation, risks and manual setup needed. Do not generate the entire product at once.

- TypeScript strict; modular monolith; PostgreSQL/Supabase migrations; Next.js App Router; PL/EN UI with translation keys. Keep business logic out of React components. No new dependencies without rationale and compatibility check. Pin compatible stable versions and commit lockfile.
- Single private user. Authentication and RLS are mandatory from foundation; admin/service key server-only; owner checks on every route; integrations use server-only credentials. No live secrets, real account samples, PII or employer data in prompts, fixtures, logs or Git. Use synthetic fixtures. Do not request real credentials in chat.
- Never invent upstream endpoints or assume data availability. Verify official docs and discovery evidence. Disable integrations until configured. No scraping or unofficial login emulation, no trading or bank writes, no external calendar writes in v1, no embedded AI API. Respect provider terms and retention; Strava disabled by default; no Strava-derived AI export.
- Every metric must have units, source, timestamp, missing/stale state. Unknown != zero. Idempotent imports/sync, deduplication, cursor/checkpoints, retries with limits, safe errors. Never fake live data; demo mode visibly labeled and isolated.
- Run lint, typecheck, unit and relevant Playwright tests. Add regression tests for new logic. Do not claim tests passed without running. Report exact commands/results and known limitations. No production deployment or paid subscriptions without owner's explicit approval.
- Maintain CHANGELOG.md and docs/IMPLEMENTATION_STATUS.md with gate status, decisions, test evidence, blockers and next gate. Do not silently relax acceptance criteria.

- **UI template (mandatory): the "Glass" design.** Every screen uses the owner-approved look first seen in the Sport module: calm dark gradient backdrop, floating glass sidebar with icons, frosted translucent cards (`rounded-3xl`, 1px white/10 border, blur), large editorial `PageHero` headline with a muted accent phrase, uppercase 11px card labels, light-weight big numbers, SVG charts in white/orange, and a visible source/freshness footer on each data card. Reuse `src/components/ui/glass.tsx` (`GlassCard`, `BigNumber`, `PageHero`) and the tokens in `src/app/globals.css`; do not introduce a different visual style per module. See `docs/06_DESIGN_SYSTEM.md` ("Glass template").

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
