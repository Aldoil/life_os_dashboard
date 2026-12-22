# ADR-0001: Flatten specification package into repository root

- Status: Accepted
- Date: 2026-12-21
- Gate: G0

## Context
The specification was delivered as a self-contained folder (`LIFE_OS_Cursor_Spec_v1/`, including a hidden
`.cursor/rules/life-os.mdc`) inside the `life_os_dashboard` Git repository, which previously contained only a
one-line `README.md`. The project's own `README.md` (inside the spec folder) instructs: "Utwórz prywatne
repozytorium `life-os`, rozpakuj całą zawartość (także ukryty katalog `.cursor`)" — i.e. the documentation
package is meant to live at the repository root, not nested one level down, so that Cursor rules
(`.cursor/rules/*.mdc`) and `AGENTS.md` are auto-discovered and so future app code (`src/`, `supabase/`,
`tests/`) sits next to `docs/` as described in `docs/02_ARCHITECTURE.md`.

## Decision
Moved all contents of `LIFE_OS_Cursor_Spec_v1/` to the repository root:
- `.cursor/rules/life-os.mdc`, `AGENTS.md`, `README.md` (replaces the placeholder root README),
  `START_CURSOR.md`
- `docs/01_PRODUCT.md` … `docs/08_ROADMAP.md`, `docs/IMPLEMENTATION_STATUS.md`, `docs/modules/*`,
  `docs/training-plan.schema.json`, `docs/training-plan.example.json`

Removed the now-empty `LIFE_OS_Cursor_Spec_v1/` folder and stray `.DS_Store` files, and added a `.gitignore`
(OS cruft, future `node_modules`/`.next`/env files) ahead of the G1 app scaffold.

## Consequences
- `.cursor/rules/life-os.mdc` now applies automatically to the whole workspace, matching `alwaysApply: true`.
- Root `README.md` is the specification's start-here document (Polish), not a generic project stub.
- No application code was created in this step; this is a pure documentation/repo-hygiene change scoped to G0.
