---
type: Playbook
title: Release runbook
description: Verify every surface, then tag and publish a version of omp-tips.
tags: [runbook, release]
status: stable
sources:
  - id: spec
    resource: /spec.md
    title: Product spec v1
  - id: dist
    resource: /decisions/0003-distribution.md
    title: Decision 0003
generated:
  by: omp/deepseek-v4.1-flash
  at: "2026-12-07T02:12:06+05:30"
---

# Release runbook

1. `bun test` and `bunx tsc --noEmit` pass.
2. Isolated-profile visual check: `omp --profile tips-dev -e ./src/index.ts`, one turn, the
   `💡` line is present, the working message rotates after five seconds.
3. RPC check: `omp --profile tips-dev --mode rpc -e ./src/index.ts`, one scripted turn, the
   status or widget frame carries a tip.
4. Install check: `omp plugin link .` in a throwaway profile, restart, confirm a tip with no
   `-e` flag, then `omp plugin uninstall` there.
5. `python3 <okf>/skills/okf-generate/scripts/validate.py docs` reports `0 errors, 0 warnings`.
6. Bump `package.json` version, add the `docs/log.md` entry, commit, tag `vX.Y.Z`, push.
7. Public install check from the remote:
   `omp plugin install github:msanjeevkumar/omp-tips` in a clean profile.

Do not publish to npm in v1.[^dist]

[^dist]: [Decision 0003](../decisions/0003-distribution.md).
