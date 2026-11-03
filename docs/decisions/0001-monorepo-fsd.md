# ADR 0001: Two workspaces and FSD route adapters

Status: accepted with the bootstrap plan, 2026-11-03.

Context: one web app needs reusable UI and explicit dependency boundaries, without speculative packages. Next.js and FSD share app/pages names.

Decision: pnpm/Turbo with apps/web and packages/ui. Next app/ contains route adapters; FSD is src/layers, using official `_app`/`_pages` aliases. Add feature/entity slices only when needed. Strict TS, explicit package exports, Steiger plus ESLint cycle/UI boundary rules. Root shared TS/ESLint config stays unpackaged.

Consequences: package UI is built by Next transpilePackages, no standalone bundler. Steiger's alias spelling heuristic is disabled; dependency/public API rules remain enabled. Package manager shims are created inside node_modules/.bin only, so Corepack entry works without global pnpm installation.

Sources: https://feature-sliced.design/docs/guides/tech/with-nextjs and https://ui.shadcn.com/docs/monorepo.
