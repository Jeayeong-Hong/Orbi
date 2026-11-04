# Local Auth and profiles

This directory defines an isolated development stack. It does not link to, create,
or modify a hosted Supabase project. Prerequisites: running Docker with WSL 2 on
Windows. Supabase CLI 3.0.0 is pinned in the workspace development dependencies;
install them with `corepack pnpm install --frozen-lockfile`.

Run from the repository root, using a disposable local database:

```powershell
corepack pnpm exec supabase --version
docker version
corepack pnpm exec supabase start
corepack pnpm exec supabase db reset --local
corepack pnpm exec supabase test db
```

`db reset --local` destroys this stack's local data and reapplies migrations. Do
not use it against local data you need to preserve. Ports 54320–54324 must be
available; project ID `orbi-auth-local` distinguishes this stack's containers.
Do not run parallel worktrees with the same project ID and ports.

Configure the app's ignored `.env.local` with the local API URL
`http://127.0.0.1:54321` and the local **publishable** key reported by the CLI's
local status tooling. Follow the app's `.env.example` variable names. Do not use
the service role/secret key or commit local credentials. The app accepts the new
publishable key format, so a CLI emitting only legacy anon JWT keys needs an
updated local stack rather than a browser service key workaround.

Start the app on `http://127.0.0.1:3000`. Email confirmation is enabled. Open the
local mailbox at `http://127.0.0.1:54324`, sign up with a disposable address, and
follow the confirmation email in the browser used to sign up. The default
Supabase email verifies through its Auth endpoint and redirects to the configured
`/auth/confirm` Site URL with a one-time PKCE code. The handler exchanges it using
the browser's verifier cookie and fixes the destination to `/account`.
The optional `templates/confirmation.html` hash flow is also supported, but is
not active. Hosted free projects using the default mail provider do not allow
custom email templates, so no custom template or paid upgrade is needed here.

Verify unconfirmed sign-in rejection, confirmation, login, session refresh,
logout, and anonymous `/account` rejection in the browser. With two accounts,
verify each only sees its own profile. Mailbox messages and confirmation links
contain credentials; keep captures and diagnostics private.

## Automated local Auth browser test

The isolated config deliberately uses 60-second JWTs to exercise expiry. Never
copy that lifetime into production. In PowerShell, export the local values for
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the shell
(the same values as `apps/web/.env.local`), then run from the repository root:

```powershell
corepack pnpm build
corepack pnpm --filter @orbi/web exec playwright test --config playwright.auth.config.ts
```

The opt-in config rejects hosted API URLs. The test uses a fresh reserved email
address per run, reads only its confirmation mail through the local Mailpit API,
and checks unconfirmed login rejection, email confirmation, profile save, expiry
refresh with rotated cookies, logout, protected redirect, and password login.
It runs on desktop and 390px. Traces, videos and screenshots are disabled to avoid
recording confirmation links/session cookies. Use only a disposable local stack;
created test users/mail remain there until intentional local reset. This test is
separate from the default no-Supabase smoke suite and does not replace pgTAP.

The `Isolated Auth and RLS` GitHub Actions workflow runs the same database and
live browser checks on a disposable Ubuntu runner with Docker. It uses no hosted
Supabase credentials. CLI status/start logs stay on the ephemeral runner and are
not uploaded as artifacts. This also allows verification while a Windows host is
waiting for the WSL feature activation reboot.

## Database contract

`profiles.user_id` is the primary key and references `auth.users(id)` with cascade
deletion. `display_name` is required, trimmed, 1–80 characters, without control
characters. `timezone` defaults to `UTC` and must exactly match a PostgreSQL
timezone catalog name, excluding `localtime`, `posix/` and `right/` entries. Normal
IANA names and catalog aliases are accepted. The database sets both timestamps
on insertion, preserves `created_at`, and sets `updated_at` on every update.

No privileged signup trigger creates profiles. After identity verification, the
app performs an ordinary authenticated owner upsert, choosing `user_id` from the
verified user. Metadata such as a display name is input, never authorization.
SELECT, INSERT, UPDATE and DELETE each have an authenticated owner policy;
UPDATE checks both the old and new ownership. Anonymous table access and public
execution of the invoker-only trigger function are revoked.

The pgTAP suite runs in one rolled-back transaction. It covers anonymous CRUD,
owner CRUD/upsert, other-user isolation, ownership reassignment to an unused
valid user ID, missing JWT subject, invalid fields, timestamp tampering, the
auth-user foreign key and cascade deletion. Fixtures use reserved example
addresses. A successful application build is not proof of Auth or RLS behavior.

## Migration effects and recovery

The initial migration creates one table, one invoker-only trigger function and
four policies. It does not modify existing auth records or introduce a signup
dependency. Creation takes normal schema locks; there is no existing profiles
table or backfill in this baseline. A migration failure rolls back its transaction.

For a disposable local stack, repair an unapplied migration and rerun the local
reset/test commands. Once applied to a shared environment, preserve migration
history and add a corrective migration. Before any future authorized hosted
application, review the target, backup/export requirements and compatibility
with its existing tables. Dropping this table loses profile data; prefer a
forward fix. Stop the local stack with `supabase stop` when finished; keep its
data unless intentional disposal has been authorized. No hosted application is
authorized by these instructions.

## Verification status and references

On 2026-11-04, isolated GitHub Actions run
[41795080227](https://github.com/Jeayeong-Hong/Orbi/actions/runs/41795080227)
passed all 41 actual database tests and both desktop/mobile live Auth flows,
including email confirmation and expired-session refresh. Windows Docker/WSL
installation completed but host execution awaits a reboot. Hosted deployment
status and separately authorized migration effects are in the
[deployment record](../docs/work/2026-11-04-auth-deploy.md). Local CI success is
separate from hosted email delivery and production verification.

Official references: [CLI configuration](https://supabase.com/docs/guides/local-development/cli/config),
[local email templates](https://supabase.com/docs/guides/local-development/customizing-email-templates),
[database tests](https://supabase.com/docs/guides/database/testing),
[RLS testing](https://supabase.com/docs/guides/database/postgres/testing-row-level-security),
and [PostgreSQL timezone names](https://www.postgresql.org/docs/17/view-pg-timezone-names.html).
