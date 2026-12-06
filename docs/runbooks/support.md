---
type: Playbook
title: Support runbook
description: Triage a user-reported omp-tips problem from the doctor report and the log file, then ship a tested fix.
tags: [runbook, support]
status: stable
sources:
  - id: spec
    resource: /spec.md
    title: Product spec v1
generated:
  by: omp/deepseek-v4.1-flash
  at: "2026-12-07T02:12:06+05:30"
---

# Support runbook

1. Ask for `/tips doctor` output and `~/.omp/tips/logs/tips-<date>.log`.
2. Read the log first. It records level, time, and message; it never records prompts or file
   contents.
3. Reproduce with `OMP_TIPS=debug` in an isolated profile:
   `omp --profile tips-repro -e ./src/index.ts`.
4. Write the failing test before the fix. A bug that no test can express is a spec gap; record
   it in [the change log](../log.md) and update the spec.
5. Ship as a patch version. The doctor output carries the extension version, so the next
   report says which build failed.

## Common reports

| Report | First check |
| --- | --- |
| No tip appears | `ctx.hasUI`, config `enabled`, `OMP_TIPS=off`, surfaces list |
| Tip never changes | pin state, `turn_end` firing, config `rotateMs` |
| Working message stays after a turn | shutdown path that restores `setWorkingMessage()` |
| `alt+t` does nothing | shortcut conflict reported by `getShortcutConflict` |
| OMP slowed down | log timestamps; the extension has no timers when idle |

[^spec]: Product spec, section 12.
