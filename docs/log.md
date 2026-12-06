# Change log

Newest first. One entry per milestone.

## 2026-12-07

- **v0.1.2:** `alt+t` expands and collapses the current tip in the widget instead of toggling the
  feature. Rotation pauses while expanded; `/tips` keeps the transcript detail block.

- **v0.1.1:** one ambient ticker rotates the tip every `rotateMs`, idle or streaming, and
  `alt+t` toggles tips on or off. Version now comes from `package.json`.

- **CI blocked:** both workflow jobs fail to start with "account is locked due to a billing
  issue" on GitHub. Local gates (`bun test`, `tsc --noEmit`, OKF validator) pass; the workflow
  itself is unverified until the account restriction is lifted.
- **Release v0.1.0:** pushed to `github.com/msanjeevkumar/omp-tips`. Clean-root
  `omp plugin install github:msanjeevkumar/omp-tips` emitted a tip frame with no local edits.
- **Wiring:** surfaces (widget, status, working message), `/tips` commands, `alt+t` detail
  block, per-turn rotation, abort cleanup. Verified over RPC frames, a tmux capture, a linked
  plugin install, `OMP_TIPS=off`, and a corrupt config file.
- **Core:** curated catalog (22 tips), live skill/command/tool tips, weighted picker with a
  twenty-pick window and kind interleave, config and seen state under `~/.omp/tips`, size-capped
  log, doctor report. 28 unit tests, `tsc --noEmit` clean.
- **Scaffold:** repository created with `AGENTS.md`, this OKF bundle, `package.json`, and
  `tsconfig.json`. Spec v1 copied from the approved review document.
