# supabase/AGENTS.md

## Purpose

Database source of truth: schema, migrations, server functions, and
the branch-driven link between this repo and the Supabase project.

## Ownership

- Owns config, migrations, seed, Edge Functions and this doc. The
  folder README is the human workflow guide; keep both consistent.

## Local Contracts

- Schema changes only as numbered migrations; never click-ops (§16e).
- Two projects, one repo (PRD-57): the beta project's integration
  applies migrations on push to `master` (previews on PR); the prod
  project's integration applies them on push to `release`. Never `db push`/`link`
  locally; no PAT or DB password needed.
- RPCs: security definer with an empty search path, EXECUTE granted to
  `authenticated` only: each function gets its own revoke from
  public/anon plus grant (a static test enforces it). A global default
  also stops new functions starting open to PUBLIC; per-schema defaults
  cannot do that. Helpers: revoke from public/anon/authenticated.
- RPCs validate every client-supplied size and value; definer code
  bypasses table checks only where the RPC itself skips them.
  No write RLS policies; writes go through RPCs. Exception: `profiles`
  UPDATE, column-granted on display name, locale and theme only.
- Tables get no implicit Data API grants (Supabase default since
  2026-10-30; our default privileges revoke them too). Every new table
  writes its grants in the same migration that creates it, least
  privilege (§13c): `anon` none, `authenticated` SELECT only where a
  select policy exists, `service_role` select/insert/update/delete.
  Serial columns also need a sequence grant (prefer identity/uuid).
  A static migrations test checks every table has them.
- Verify live after a migration with a throwaway two-client smoke
  script kept outside the repo.
- Both projects are in EU Frankfurt; do not move (§12d).
- Config holds no secrets; seed only feeds preview databases.
- Edge Functions deploy only when declared in config; their secrets
  live in the dashboard. They are excluded from repo typecheck/lint.
- Passkey vault (PRD-60): vault tables hold only salts and wraps, own
  rows readable; RPCs require a non-anonymous caller via a revoked
  helper. Pair wraps are insert-only and need an active membership.
- Key requests (PRD-61): steps open -> begun -> revealed -> answered ->
  done/denied, each RPC moving one step under a per-requester advisory
  lock. Pair-scope helpers are the other member of an active pair, own
  scope the same user. Rate and live limits, push throttle, rows purged
  after a day. The push kind lives in the `notify` copy map; adding a
  kind means a function deploy.
- Push notifications: DB triggers call a function via pg_net with URL
  and secret from Vault, and must never fail the user's action. Owner
  setup lives in `docs/`.

## Work Guidance

- Data model shape (tables, RLS, RPCs, indexes) is in `DESIGN.md` §13.
- The pair id is denormalised onto child tables for one-lookup RLS
  (§13f).

## Verification

- A migration is ready when the preview check is green and behaviour is
  verified on the preview or live environment.

## Child DOX Index

- None.
