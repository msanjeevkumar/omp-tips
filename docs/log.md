# Change log

Newest first. One entry per milestone.

## 2026-12-07

- **Wiring:** surfaces (widget, status, working message), `/tips` commands, `alt+t` detail
  block, per-turn rotation, abort cleanup. Verified over RPC frames, a tmux capture, a linked
  plugin install, `OMP_TIPS=off`, and a corrupt config file.
- **Core:** curated catalog (22 tips), live skill/command/tool tips, weighted picker with a
  twenty-pick window and kind interleave, config and seen state under `~/.omp/tips`, size-capped
  log, doctor report. 28 unit tests, `tsc --noEmit` clean.
- **Scaffold:** repository created with `AGENTS.md`, this OKF bundle, `package.json`, and
  `tsconfig.json`. Spec v1 copied from the approved review document.
