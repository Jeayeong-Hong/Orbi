# Orbi project rules

Before making changes, read and follow `AGENTS.md`, `docs/harness/workflow.md`, and `docs/harness/review.md`. Those files are immutable Harness-managed common policy. This file adds Orbi-specific rules; it does not replace the common workflow.

Orbi is a personal productivity web app, with a future multi-user SaaS path. The current scope is project bootstrap, not the complete MVP. Read `docs/PRD.md`, `docs/ARCHITECTURE.md`, and the relevant approved plan before substantial changes.

## Workspace and architecture

- Use the pnpm version in `packageManager`; root scripts run through Turborepo. `apps/web` owns the Next.js app, `packages/ui` owns domain-independent UI. Do not introduce a config package without actual consumers and a concrete need.
- Next routes live in `apps/web/app`. FSD code lives in `apps/web/src/layers`; logical App/Pages use `_app`/`_pages` names.
- Imports may go down `_app → _pages → widgets → features → entities → shared`. No higher-layer imports or cross-slice imports on one layer. App/Shared segments are the official exceptions.
- Outside a slice, use its public API. Keep server-only exports in an explicit server entry; never re-export them through a client-facing barrel. Use `server-only` on privileged/server modules.
- Inside a slice use relative paths; between slices use `@/layers/...`. Shared package imports must use explicit `@orbi/ui` public exports. UI must not import from an app or depend on Next.js.
- Add only needed layers/slices. Keep product-specific components in the app. No explicit `any`, speculative abstractions, or unrelated changes.
- Server Components are the default. Add client boundaries only for browser interaction. TanStack Query owns client remote state only where needed; state/cache ownership must be explicit.

## Auth and data

- Check identity and authorization in every protected server entry/data operation. Proxy refresh is not authorization. Do not trust `getSession()` as verified identity.
- All user-owned records need ownership constraints and RLS for SELECT/INSERT/UPDATE/DELETE, including prevention of ownership changes and cross-owner parent references.
- Environment examples contain placeholders only. Never use a service role/secret key in the browser. Do not log cookies/tokens or personal data.
- Read `docs/DATA_MODEL.md` before SQL or recurrence work. Preserve historical rule versions and per-date completion records.
- Remote Supabase project creation, schema changes, production data access, and deployment need explicit authorization.

## Gitflow and checks

- `main` is the stable baseline; `develop` is integration. Branch `feature/*` from develop and merge through a reviewed PR. Use release/hotfix branches only when actually needed.
- Bootstrap on the existing initial history is the approved main-branch exception. Preserve history and user edits. Never force push or delete existing branches without authorization.
- Use Conventional Commits, one purpose per commit; PR titles must follow the same convention. GitHub repository creation and push require final approval after reviewing the concrete result.
- Run root `lint`, `typecheck`, `test`, `build`, and relevant Playwright scenarios. Run `git diff --check` and a secret scan before commits. Test meaningful boundary behavior; do not add tests that only mirror implementation.
- For UI check desktop/mobile, keyboard, focus, accessible names and reduced motion. Do not describe build/unit success as real Auth/RLS validation.
- Run the external Harness doctor and report its actual errors/warnings. Do not edit Harness locks to hide changes. Source selection/reuse evidence is in `docs/harness-integration.json`.
- Reuse already installed skills. Use systematic-debugging for failures, test-driven-development for behavior, and verification-before-completion for completion claims. Do not install a second workflow bundle or automatically spawn agents.

## Code Review Rules

- Reject authorization based on client-provided user IDs or unverified session objects.
- Reject private auth responses entering shared caches and server-only modules entering client imports.
- Reject FSD public API bypasses and UI-to-app dependencies. Keep unavailable MVP features out of active navigation.
