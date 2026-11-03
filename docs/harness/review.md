# Review and completion

Prioritize correctness, regressions, authorization/data isolation, recovery, then performance and maintainability. Identify concrete triggers and affected code rather than hypothetical warnings.

Check changed code with its callers. Confirm behavior through tests at meaningful boundaries; avoid implementation-mirroring tests. For UI, check accessibility and relevant screen sizes.

Before completion: inspect the full diff, run relevant tests and type/lint/build checks, run `git diff --check`, and check for secrets. State exact commands and results. A static check is not device, browser, authentication or production validation.

Use Conventional Commits. Keep one purpose per commit. Do not commit credentials, unreviewed third-party code, caches or personal diagnostics. Never discard user changes.
