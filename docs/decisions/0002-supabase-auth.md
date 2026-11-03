# ADR 0002: Request-scoped Supabase SSR and verified identity

Status: accepted, 2026-11-03. Remote setup/auth UI are deferred.

Decision: use Supabase Auth/PostgreSQL, @supabase/ssr browser and request-scoped server clients. New publishable keys only. Proxy owns refresh cookie writes/cache headers; read-only RSC clients and requireUser use verified getClaims. Auth mutations need an explicit writable response adapter in feature/auth. User data must also satisfy RLS; application identity does not replace row authorization.

Consequences: the public start works without env, partial configuration fails closed. Protected entry points must independently enforce identity and ownership. Never use shared caching/ISR for authentication responses. Unit mocks/builds do not prove remote Auth/RLS correctness. No ORM, service-role browser access, remote project, or migration applied in bootstrap.

Sources: https://supabase.com/docs/guides/auth/server-side/creating-a-client and https://supabase.com/docs/guides/database/postgres/row-level-security.
