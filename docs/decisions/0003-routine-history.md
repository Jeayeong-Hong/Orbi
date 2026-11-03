# ADR 0003: Compute routine dates and retain rule versions

Status: accepted as the MVP model, 2026-11-03. No recurrence engine is implemented yet.

Decision: compute applicable dates within the requested range, not a cron-driven future instance table. Separate routines, effective-dated recurrence_rules and routine_completions. Unique routine/local_date, owner-matching FKs, immutable past rule references and archive-based removal preserve history. ISO weekdays/week anchor and per-rule IANA timezone define dates.

Consequences: no scheduling infrastructure. Query logic must join historical rule intervals before completion rows. Rule edits close an interval/add a new one atomically and never regenerate historical dates. DST/month/year/leap boundaries and concurrent completion requests need tests when implemented.

Alternatives: pre-generating instances simplifies some reads but introduces regeneration, orphan/future state, cron and repair. Defer until real scheduling/performance needs justify it.
