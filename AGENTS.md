# AGENTS.md — omp-tips

Procedure for an agent working in this repo. Facts live in `docs/` (OKF v0.3 bundle).
This file stays procedural: commands, order, rules.

## Read-first order

1. `docs/index.md` — what this bundle covers.
2. `docs/spec.md` — the approved product spec. It is the contract; do not extend scope.
3. `docs/architecture/overview.md` — modules and their boundaries.
4. `docs/runbooks/support.md` — what to do when a user reports a problem.

## Commands

| Task | Command |
| --- | --- |
| Tests | `bun test` |
| Types | `bunx tsc --noEmit` |
| Run from source | `omp --profile tips-dev -e ./src/index.ts` |
| Validate docs | `python3 <okf>/skills/okf-generate/scripts/validate.py docs` |

`<okf>` is a clone of `https://github.com/open-knowledge-format/open-knowledge-format`.

## Verification order

Never skip a step; each proves what the previous cannot.

1. `bun test` — pure logic.
2. `bunx tsc --noEmit` — types against the real host package.
3. `omp --profile tips-dev -e ./src/index.ts` — loads in an isolated profile.
4. Visual: tmux session, one turn, `capture-pane`, assert the `💡` line.
5. RPC: `omp --profile tips-dev --mode rpc -e ./src/index.ts`, assert status/widget frames.
6. `omp plugin link .` in a throwaway profile, restart, confirm the tip with no `-e` flag.

## Commit rules

- Commit after every meaningful progress, one concern per commit.
- Subject: `type: what changed` (`feat`, `fix`, `test`, `docs`, `ci`, `chore`).
- No attribution trailers.
- First commit contains `AGENTS.md` and `docs/`, before any source file.

## Invariants

- No network access, no model calls, no subprocess spawns at runtime.
- A handler never throws into OMP; catch, log, return `undefined`.
- Writes only under `~/.omp/tips` (or `OMP_TIPS_DIR`).
- No secrets, prompts, or file contents in the log.
- Tips never block input, never take keyboard focus, never start a turn.

## Docs rule

A rule an agent must follow goes here. A fact goes in `docs/`. A judgement call goes in a
comment next to the code it affects. Update `docs/log.md` on every milestone.
