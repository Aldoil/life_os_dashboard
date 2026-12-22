# First prompt for Cursor

Copy the block below after opening the repo. Use Agent mode. Start with G0, not with building all screens.

```text
You are the lead engineer for my private LIFE OS application. Read AGENTS.md, README.md, all docs, .cursor/rules and the roadmap. The product is an iPad-first dark bilingual (PL/EN) PWA with Workspace and Ambient modes. I want staged implementation with a monthly budget <= PLN 50, no paid activation without approval, no real personal data or secrets in your context.

Execute only G0 (API discovery and technical baseline) from docs/08_ROADMAP.md. Inspect the repository; if empty except documentation, establish a discovery checklist and sanitized provider contract matrix. Confirm current official provider docs, exact endpoint contracts and limits where publicly documented, and list manual steps I must perform privately for Garmin, bank connections, Google/iCloud and market instruments. Do not invent endpoints or claim authentication worked. Create docs/IMPLEMENTATION_STATUS.md and ADRs for material choices. Do not implement production sync or provision cloud services yet. Report what you verified, what remains blocked, and the proposed G1 file changes. Stop for my approval before G1.
```

## Prompt for subsequent gates

```text
Read AGENTS.md and the current IMPLEMENTATION_STATUS.md. Execute only the next approved gate G[number] in docs/08_ROADMAP.md. Start with a short implementation plan and list affected files. Implement the gate using synthetic data or approved verified integrations, write tests and run them, update documentation, and report acceptance results, blockers, and manual steps. Do not advance to the next gate, deploy publicly, connect accounts or spend money without approval.
```
