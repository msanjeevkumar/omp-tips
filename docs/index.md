---
okf_version: "0.3"
title: omp-tips
description: "Knowledge bundle for the omp-tips OMP extension. It holds the approved spec, module architecture, design decisions, and runbooks for support and release."
license: MIT
---

# omp-tips

Rotating tips in the OMP terminal: one OMP-feature tip or one installed-skill tip at a time,
in the widget above the prompt and in the working message.

Start with the [product spec](spec.md). It is the contract; code follows it, not the reverse.

## Concepts

* [Product spec v1](spec.md) - surfaces, tip sources, rotation, commands, install, support.
* [Architecture overview](architecture/overview.md) - modules, boundaries, and the state each owns.
* [Decision: surfaces](decisions/0001-surfaces.md) - why the widget, not an overlay.
* [Decision: rotation and state](decisions/0002-rotation-and-state.md) - per-turn picks, seen state, history.
* [Decision: distribution](decisions/0003-distribution.md) - GitHub install first, npm later.
* [Runbook: support](runbooks/support.md) - triage a user report from the log.
* [Runbook: release](runbooks/release.md) - verify and publish a version.
* [Runbook: OMP upgrade](runbooks/omp-upgrade.md) - re-check the extension API.
* [Change log](log.md) - milestones, newest first.
