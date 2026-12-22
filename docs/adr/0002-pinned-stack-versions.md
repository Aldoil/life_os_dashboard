# ADR-0002: Pinned stack versions for G1 foundation

- Status: Accepted (pinned for G1 scaffold; revisit if G1 discovers incompatibilities)
- Date: 2026-12-21
- Gate: G0

## Context
`docs/02_ARCHITECTURE.md` (ADR-001) fixes the stack *shape* (Next.js App Router, TypeScript strict, Supabase,
Tailwind, shadcn/ui, next-intl, Zod, React Hook Form, TanStack Query, date-fns, Vitest, Playwright) but leaves
exact versions to be decided at G0 ("lock exact resolved versions after discovery"). Versions below were read
from the public npm registry and Node.js release schedule on 2026-12-21 and must be re-verified immediately
before running `pnpm create next-app` in G1, since they can change before G1 starts.

## Decision — versions observed 2026-12-21 (verify again at G1 start)
| Package | Observed latest stable | Notes |
|---|---|---|
| Node.js | v24 "Krypton" (Active→Maintenance LTS transition) / v26 "Lithium" (new Active LTS, released May 2026) | Recommend **Node 24 LTS** for G1: broadest current ecosystem/tooling and hosting-provider support; re-check Vercel's supported runtime list at deploy time since v26 is newer. Pin via `.nvmrc` / `package.json engines` in G1. |
| pnpm | 12.30.1 | |
| next | 16.5.3 | App Router, confirm React Compiler / Node runtime requirements for the exact minor picked in G1. |
| react / react-dom | 19.3.1 | |
| typescript | 7.1.2 | Major jump vs TS 5.x assumed by some older examples; confirm `next`/`@supabase/ssr`/ESLint plugin compatibility in G1 before pinning. |
| tailwindcss | 4.3.5 | Tailwind v4 config format differs from v3; shadcn/ui CLI output must match. |
| zod | 4.6.7 | Confirm `@hookform/resolvers` supports Zod 4 at G1. |
| react-hook-form | 7.94.0 | |
| @tanstack/react-query | 5.x (query-core 5.108.9) | Client-side refresh/mutations only, per architecture doc. |
| date-fns | 4.4.0 | Plus a timezone package (e.g. `@date-fns/tz` or `date-fns-tz` — confirm current recommended package for v4 at G1). |
| next-intl | 4.17.4 | |
| @supabase/supabase-js | 2.121.0 | |
| @supabase/ssr | 0.12.7 | |
| recharts | 3.11.3 | |
| lightweight-charts | 5.4.0 | Re-check current license/attribution text per architecture doc note before use. |

## Resolved at G1 scaffold time (2026-12-21)
- **Node.js**: the sandbox's system Homebrew is an Intel/Rosetta install (`/usr/local`) with no more
  prebuilt bottles for x86_64, so `brew install node@24` was compiling from source and was killed after
  ~15 minutes as impractical. Installed the official prebuilt `node-v24.24.0-darwin-x64` tarball directly
  from nodejs.org to `~/.local/node24` instead (not a system-wide change) and used that for all `pnpm`
  commands in this session. `.nvmrc` pins `24.24.0`. **Action for the owner**: the dev machine's `node`/`npm`
  on `PATH` is still an x86_64 Node 25.5.0 running under Rosetta on arm64 hardware — functional, but slower
  than a native arm64 toolchain. Consider installing an arm64 Node 24 LTS (e.g. via `nvm`/`fnm`, or native
  Homebrew at `/opt/homebrew`) for day-to-day development; not required to proceed.
- **TypeScript**: `create-next-app@16.5.3` itself chose `typescript: "^5"` (not 7.x) and `@types/node: "^20"`
  as of 2026-12-21 — confirms the ADR's predicted fallback was needed. Pinned to **TypeScript 5.9.3** and
  **@types/node 24.19.5** (matching the Node 24 engines target) instead of the npm-registry "latest" (7.1.2).
- **vitest 5.1.2 / jsdom 31.3.0 / w3c-xmlserializer**: require Node `^22.22.2 || ^24.15.0 || >=26.0.0` —
  confirmed incompatible with the x64 Node 25.5.0 found on `PATH`; resolved by using the pinned Node 24.24.0
  above. If the owner later runs `pnpm test` with a different Node on `PATH`, re-check this constraint.
- **Tailwind integration**: `create-next-app` wired Tailwind v4 via the **Turbopack CSS loader**
  (`@tailwindcss/turbopack` in `next.config.ts`), not a PostCSS config. Kept as scaffolded; `package.json`
  pins `@tailwindcss/turbopack` accordingly (not `@tailwindcss/postcss`).
- **`cacheComponents`/`partialPrefetching`** (Next 16's new default for `create-next-app`) were **removed**
  from `next.config.ts`: every G1 route is behind owner auth and reads cookies, so there is no static shell to
  prerender yet, and the feature requires wrapping every dynamic access in `<Suspense>` or opting routes out
  individually. Revisit as an explicit ADR once a concrete page would benefit from partial prerendering.
- **`src/middleware.ts` → `src/proxy.ts`**: Next 16.5 deprecated the "middleware" file convention in favour of
  "proxy" (same API, `export default function proxy(...)`). Migrated via
  `npx @next/codemod@canary middleware-to-proxy .`.
- Added **`@date-fns/tz`** (1.5.0) for `date-fns` v4 timezone support (`src/lib/dates.ts`) and
  **`otpauth`** (9.6.0, dev-only) to generate valid TOTP codes in the RLS/MFA integration test
  (`tests/integration/rls.test.ts`) — neither was in the original architecture-doc dependency list but both
  are required to implement what that doc specifies (timezone-aware dates; TOTP MFA).

## Open items for G1
- Confirm exact TypeScript major (7.x) has no breaking incompatibilities with the chosen Next.js minor and
  ESLint config before first commit; fall back to latest TS 5.x if the toolchain isn't ready.
- Confirm shadcn/ui CLI current version works with Tailwind v4 and Next 16 App Router.
- Decide FullCalendar plugin set and exact versions when G5 (Planner) scope is reached; not required for G1.
- Re-run `npm view <pkg> version` for every package above immediately before scaffolding, and record the
  final resolved versions (committed lockfile) in `docs/IMPLEMENTATION_STATUS.md` under the G1 entry.

## Consequences
No code or `package.json` was created in G0; this ADR only records the version discovery evidence so G1 does
not re-derive it from scratch. Exact versions are re-verified and pinned (with committed lockfile) when G1
actually scaffolds the app, per `AGENTS.md`'s "no new dependencies without rationale and compatibility check".
