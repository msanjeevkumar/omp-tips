---
type: Architecture
title: omp-tips architecture
description: Module layout, the data each module owns, and the boundary between pure logic and OMP I/O.
tags: [architecture, extension]
sources:
  - id: omp-extensions
    resource: https://github.com/can1357/oh-my-pi/blob/main/docs/extensions.md
    title: OMP extension docs
  - id: spec
    resource: /spec.md
    title: Product spec v1
generated:
  by: omp/deepseek-v4.1-flash
  at: "2026-12-07T02:12:06+05:30"
---

# Architecture

The extension has one I/O boundary (`index.ts`) and three pure or file-only modules.

| Module | Owns | Pure |
| --- | --- | --- |
| `src/tips.ts` | `Tip` shape, catalog from curated JSON, live skill and command tips, one-line rendering | yes |
| `src/picker.ts` | selection over a catalog with seen counts, a recent window, and kind interleave | yes |
| `src/store.ts` | `~/.omp/tips` files: config, seen state, log | file I/O only |
| `src/doctor.ts` | environment report: versions, surfaces, config, last errors, log path | reads store |
| `src/index.ts` | handlers, surfaces, commands, shortcut, timers | no |

Data shape: a tip is `{ id, kind, text, detail, use?, doc? }`. Selection state is
`{ seen: Record<id, count>, lastId?, recent: id[] }`. History of shown tips is session memory,
so no stale text is persisted.

The picker takes `rng` as an argument, which is what makes rotation testable without OMP.[^spec]

## Boundaries

`index.ts` is the only module that imports `@oh-my-pi/pi-coding-agent` types or calls
`ctx.ui`. Every handler is wrapped so a throw becomes a log line, never an OMP error.[^omp-extensions]

The store never writes outside `~/.omp/tips` (`OMP_TIPS_DIR` overrides it for tests). The
extension performs no network calls, model calls, or subprocess spawns.[^spec]

[^spec]: Product spec, invariants section.
[^omp-extensions]: OMP extension docs, runtime model and UI integration points.
