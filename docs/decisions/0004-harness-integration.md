# ADR 0004: Immutable Harness policy with Orbi project override

Status: accepted by user continuation after Phase 1–3 review, 2026-11-03.

Decision: apply the official local Harness CLI at commit bfc37366138b547fb2624600f9bcf18957cc667f with nextjs-supabase, config-only. Do not copy installed skills or modify Harness source. Preserve its nine managed files. Orbi-specific root rules live in AGENTS.override.md, which explicitly requires reading AGENTS.md and both common workflow/review documents.

Reason: v0.1.0 hashes all of AGENTS.md and has no custom-section API. Appending project rules would fail doctor; rewriting locks to hide this would be misleading. Codex loads only one instruction file per directory, so the override must explicitly load the common files.

Consequences: expected doctor warnings cover this intentional override, global skills, omitted optional managed skills and monorepo root dependency declarations. Integrity/config/tool errors remain failures. Global SKILL.md hashes matching the catalog prove only those files; no full-folder compliance claim. The Supabase optional skill and disabled React catalog entry are not installed. App CI has no private Harness credential.

Sources: Harness README/lib/init.mjs/config/skills.json at the pinned commit; https://learn.chatgpt.com/docs/agent-configuration/agents-md.
