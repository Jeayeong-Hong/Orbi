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
- For application, dependency or executable configuration changes, run root `lint`, `typecheck`, `test`, `build`, and relevant Playwright scenarios. For documentation/instruction-only changes, review all changed files and links, run `git diff --check` and a secret scan, and state that app checks were not run. Run `git diff --check` and a secret scan before commits. Test meaningful boundary behavior; do not add tests that only mirror implementation.
- For UI check desktop/mobile, keyboard, focus, accessible names and reduced motion. Do not describe build/unit success as real Auth/RLS validation.
- Run the external Harness doctor and report its actual errors/warnings. Do not edit Harness locks to hide changes. Source selection/reuse evidence is in `docs/harness-integration.json`.
- Reuse already installed skills. Use systematic-debugging for failures, test-driven-development for behavior, and verification-before-completion for completion claims when available. If a skill is absent on this machine, report it and follow the common workflow/review checks directly; do not claim to have used it. Do not install a second workflow bundle.

## Context isolation and delegation

- User authorization (2026-11-04): for Orbi implementation requests, automatically delegate bounded substantial work to fresh agent contexts without requiring the user to repeat a delegation prompt. This is the explicitly authorized Orbi exception to the common workflow's default prohibition on automatic orchestration. It does not authorize changes to Harness-managed files or global settings.
- Read `docs/AGENT_WORKFLOW.md` before substantial work. Keep the coordinator focused on scope, dependencies, integration and verification. For multi-step implementation, delegate at least one suitable bounded task when agent tools are available; keep trivial edits and tightly coupled steps together.
- Pass a minimal task brief with no inherited conversation where supported (`fork_turns: "none"` for built-in agents). Include the user's relevant requirements explicitly. Give each worker file ownership, input contracts, acceptance criteria and required checks. Do not override the user's model selection.
- For substantial Orbi implementation, prefer process lifecycle isolation when the Codex CLI is available: prepare bounded task briefs and use `scripts/Invoke-OrbiTasks.ps1` as described in `docs/AGENT_WORKFLOW.md`. This is a standing user preference; do not require a repeated isolation prompt. It starts a fresh ephemeral CLI process per task and waits for exit. Use the current selected model explicitly; never resume an earlier CLI session. If CLI execution is unavailable, report it and use fresh built-in agents where available. Inspect results and run integration checks before declaring the feature complete.
- Start with one worker; use at most two concurrent workers by default only for independent work. Shared-directory workers must have disjoint write ownership. A fresh context is not filesystem isolation. Use separate worktrees for overlapping writes when supported, otherwise serialize them.
- Save concise plans and verified handoff records under `docs/work/` so a fresh coordinator can resume from files. Keep raw logs, transient briefs and captures under ignored `.local/`. Never persist credentials or personal data in these records.
- Finish workers after their bounded task; do not reuse their accumulated context for an unrelated task. Use an actual close/release tool only if supported. Report unavailable lifecycle controls honestly. A shell restart does not reset agent context.
- Follow existing Gitflow. Worker subtasks do not each require a branch. Push, remote PR writes/merge, remote resource changes and deployment require explicit authorization; delegation alone does not grant it. Do not automatically delete branches/worktrees, stop user terminals or close the user's conversation.
- If agent tools are unavailable, report the limitation and use small sequential tasks with file-based handoffs. Do not claim context isolation occurred. Orca-specific work must use the installed Orca skills and runtime; do not present built-in agents as Orca workers.

## Code Review Rules

- Reject authorization based on client-provided user IDs or unverified session objects.
- Reject private auth responses entering shared caches and server-only modules entering client imports.
- Reject FSD public API bypasses and UI-to-app dependencies. Keep unavailable MVP features out of active navigation.
