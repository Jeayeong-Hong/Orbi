# Project development rules

Read `docs/harness/workflow.md` and `docs/harness/review.md` before code changes.
Stack: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Supabase PostgreSQL/Auth, TanStack Query, Vitest, Playwright. Respect the project's installed versions and configuration; consult current official docs for version-sensitive APIs.

## Architecture and conventions
- Keep server components by default; use client boundaries for interactions that need them.
- Keep secrets and privileged data access on the server. Authenticate and authorize every server action/route that requires it.
- Use TanStack Query for client-side remote state where needed. Define ownership and invalidation explicitly; avoid duplicating server and client caches without reason.
- TypeScript strict conventions; no `any`. Validate untrusted data at its boundary.
- Reuse local shadcn components and Tailwind tokens. Preserve existing UX, navigation, API and accessibility contracts.
- Readability: name conditions clearly and simplify deeply nested branches.
- Predictability: names and return types describe behavior; avoid hidden side effects.
- Cohesion: keep code that changes together close together.
- Coupling: limit change impact; extract by responsibility, not file length. No speculative abstractions.

## Testing and review
- Use Vitest for domain logic and error/authorization boundaries; Playwright for critical authenticated and failure flows.
- Add a failing regression test before bug fixes. Run relevant tests, type checks and lint, then report commands and actual results.
- Validate responsive layout, keyboard navigation, focus, accessible names, reduced motion, loading/empty/error states for UI changes.
- Record migration effects and recovery approach. Test anonymous, owner and other-user access, including forbidden writes.
- Do not claim authentication/RLS works from a successful build or static doctor check.

## Supabase security
- Enable RLS on exposed tables and define policies for the intended ownership/tenant model. Authentication alone is not row authorization.
- Review SELECT/INSERT/UPDATE/DELETE independently; prevent ownership reassignment in writes.
- Verify identity and permissions server-side using current official Auth guidance. Do not authorize from user-editable metadata or a client-supplied user ID.
- Never expose service role/secret keys through browser code, NEXT_PUBLIC variables, logs, fixtures or commits.
- Privileged functions/views require explicit review of RLS bypass and least privilege.
- Track schema changes in migrations; use isolated local/test data. Production changes require explicit authorization.

## Skills and Git
- `.harness/config.json` records selection; `.harness/lock.json` records managed file hashes. `doctor` reports local integrity, not agent compliance.
- Use systematic-debugging for failures, test-driven-development for behavioral changes, verification-before-completion before success claims, and supabase-postgres-best-practices for database work when installed.
- User instructions and existing project contracts govern scope. Skills do not grant permissions. Inspect external scripts before running them; installation does not authorize execution.
- Do not stack competing workflow bundles. Global skills/plugins may still apply; report conflicts rather than changing global settings.
- Use Conventional Commits; inspect diff and secret checks before committing. Never force push or publish without authorization.
