# ADR-0003 — Local preview now, live auth activation at release

Status: accepted by owner, 2026-12-22.

Amendment (2026-12-22): the owner subsequently created the hosted Supabase Free project and chose to
configure its keys/migrations during G1. First-owner TOTP enrollment and final live auth/RLS validation
remain deferred to G9. This does not enable live provider integrations in local preview.

## Context

The owner needs to inspect and iterate on the dashboard throughout G2–G8 without provisioning a hosted
Supabase project yet. Removing authentication entirely would violate the product threat model and make it
easy to deploy private health, finance or calendar data without protection.

## Decision

- Keep the G1 authentication, single-owner, TOTP MFA and RLS architecture in the codebase.
- Add an explicit local UI preview that bypasses the login gate only when both
  `NODE_ENV=development` and `LIFE_OS_LOCAL_PREVIEW=true`.
- Show a permanent bilingual warning; do not allow live integrations or real personal data in this mode.
- Make production and test builds ignore the flag and enforce authentication.
- Configure the hosted Supabase project and migrations during G1, but defer first-owner TOTP enrollment
  and final live RLS/auth validation to G9, before any production deployment.

## Consequences

- G2–G8 UI and synthetic/demo flows can be reviewed locally without credentials.
- No live provider may be connected while local preview is active.
- The product may not be deployed or declared release-ready until G9 proves owner login, MFA, RLS,
  second-user denial and session behaviour on the target environment and devices.
- This is an explicit owner-approved sequencing change, not a relaxation of the security acceptance
  criteria.
