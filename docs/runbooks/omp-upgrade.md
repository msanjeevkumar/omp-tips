---
type: Playbook
title: OMP upgrade runbook
description: Re-check the extension against a new OMP release before users hit the breakage.
tags: [runbook, compatibility]
status: stable
sources:
  - id: omp-extensions
    resource: https://github.com/can1357/oh-my-pi/blob/main/docs/extensions.md
    title: OMP extension docs
generated:
  by: omp/deepseek-v4.1-flash
  at: "2026-12-07T02:12:06+05:30"
---

# OMP upgrade runbook

Run after `omp update`, and before tagging a release written against a newer OMP.

1. `omp --version` and the version `doc` prints.
2. `bunx tsc --noEmit` against the pinned `@oh-my-pi/pi-coding-agent`.
3. `omp --profile tips-dev -e ./src/index.ts` — an extension that fails to load prints its
   import error at startup.
4. Check the four surfaces still exist: `setWidget`, `setStatus`, `setWorkingMessage`,
   `registerShortcut`. A renamed method is a breaking change; the doctor reports it.
5. Bump the peer version, run the release runbook, record the new OMP version in
   [the change log](../log.md).

[^omp-extensions]: OMP extension docs; method list under `ExtensionUIContext`.
