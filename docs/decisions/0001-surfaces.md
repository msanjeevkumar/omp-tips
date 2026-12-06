---
type: Decision
title: "Decision 0001: surfaces"
description: Show tips in the widget above the editor and the working message, never in a focus-stealing overlay.
tags: [decisions, ux, surfaces]
status: stable
sources:
  - id: omp-extensions
    resource: https://github.com/can1357/oh-my-pi/blob/main/docs/extensions.md
    title: OMP extension docs
generated:
  by: omp/deepseek-v4.1-flash
  at: "2026-12-07T02:12:06+05:30"
---

# Decision: surfaces

Chosen: the widget above the editor (`setWidget`) is primary, the working message
(`setWorkingMessage`) is secondary after a five-second delay, and the status line
(`setStatus`) is opt-in.[^omp-extensions]

Rejected: `ctx.ui.custom(…, { overlay: true })`. It takes keyboard focus, which turns a
passive tip into an interruption.

Disappearance is solved in state, not in the renderer. The extension remembers the current tip
and the last twenty, so `/tips` resolves a tip after it left the screen. `alt+t` expands the
current tip in place and pauses rotation while it is open.

[^omp-extensions]: OMP extension docs, `UI integration points` and `ExtensionUIContext` method docs.
