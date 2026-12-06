---
type: Specification
title: omp-tips product spec v1
description: "Approved contract for the omp-tips OMP extension. Covers surfaces, tip sources, rotation, commands, install, and support."
tags: [spec, product, omp]
status: stable
sources:
  - id: omp-extensions
    resource: https://github.com/can1357/oh-my-pi/blob/main/docs/extensions.md
    title: OMP extension docs
  - id: omp-themes
    resource: https://omp.sh/docs/themes
    title: OMP themes and status line docs
generated:
  by: omp/deepseek-v4.1-flash
  at: "2026-12-07T02:12:06+05:30"
---

# omp-tips — Product Spec v1

Status: approved 2026-12-07.

---

## 1. Problem

I use OMP every day, many turns, many subagents. While a turn runs, the screen shows
either the `working` message or static status text. That waiting time teaches me nothing.

I also have many installed skills and rarely use them. I cannot recall what each one does
or when to reach for it.

## 2. Goal

Show one useful tip at a time, in a surface I already look at, so waiting time turns into
learning and into trying skills I forgot I had. Any tip can be expanded on demand and stays
retrievable after it leaves the screen.

Success signals (all observable):

| Signal | Target |
| --- | --- |
| Tip visible without a keypress | Every interactive turn |
| Skill tips reflect real installed skills | 100%, read live from the session |
| Cost when idle | No repaint, no timer, zero model calls |
| A broken tip can break OMP | Never; extension failures stay inside the extension |
| Someone else can install it | One command, documented, no local edits |
| A tip can be read again after it leaves the screen | `alt+t` always resolves the current or last tip |

Non-goal: a tutorial system, a docs browser, telemetry, or an LLM that writes tips.

## 3. Users

| User | Story | Acceptance |
| --- | --- | --- |
| Me, daily | "While a long turn runs, show me one OMP tip so I learn a feature I did not know." | A tip appears during streaming and on idle; it changes at most once per turn. |
| Me, skill-blind | "Tell me a skill I have installed, what it does, and how to call it." | Tip text carries the skill's real name, its `description`, and `/skill:<name>`. |
| Me, forgetful | "Do not show me the same tip twice in a row, and let me re-see old ones." | Shuffle bag with no repeats inside a window; `/tips reset` clears seen state. |
| A stranger | "I saw this in a post. Install it in 30 seconds." | `omp plugin install github:<owner>/omp-tips`, then restart. No config required. |
| A stranger, debugging | "It shows nothing / it throws. Give me one command and the log path." | `/tips doctor` prints environment, surface support, config path, last errors, log path. |
| Me, curious | "That tip went by too fast. What exactly does it mean and how do I use it?" | `alt+t` (or `/tips`) promotes the last tip: a full detail block in the transcript, with the exact command and doc link. |
| Me, at the last second | "I saw it but it disappeared before I could read it." | The last 20 tips are kept; `/tips history` lists them; `/tips 3` reopens tip 3 in full. |

## 4. Surfaces (decided, in priority order)

Verified API (from `docs/extensions.md` and `src/extensibility/extensions/types.ts`):

- `ctx.ui.setWidget(key, content, { placement })` — widget above or below the editor.
- `ctx.ui.setStatus(key, text | undefined)` — footer/status bar; shown when `statusLine.showHookStatus` is true (default).
- `ctx.ui.setWorkingMessage(message?)` — replaces the working/loading text during streaming; no arg restores default.
- `ctx.ui.custom(…, { overlay: true })` — full overlay that **takes keyboard focus**. Rejected for passive tips.

| # | Surface | Use | Default |
| --- | --- | --- | --- |
| A | Widget above the editor | The tip card: `💡 …` one line, optionally a second line `→ /skill:name` | **on** |
| B | Status line segment | One short tip, no detail | off (redundant with A) |
| C | Working message during streaming | Rotating tip while waiting | **on**, after 5 s of streaming, rotates every 15 s |
| D | Expanded widget | `alt+t` expands the current tip in place; rotation pauses while expanded | `alt+t` |
| E | Transcript message | On demand: the full detail of the current or last tip, scrollable and permanent | `/tips` |
| F | Focus-stealing overlay | never on a timer; only if D cannot render | — |

Rationale for A first: it sits mid-screen above the prompt, needs no keypress, steals no
focus, and cannot hide live agent info. C is what I asked for (the `thinking` line), but it
replaces the built-in working text, so it is rate-limited and can be turned off.

Disappearance is handled by state, not by the renderer: the extension always remembers the
current and previous 20 tips. `/tips` works at any moment, including after a turn ended or
after the widget cleared, because it reads that state rather than the screen.

```mermaid
flowchart LR
  turn_end --> pick[Pick next tip]
  pick --> A[Widget above editor]
  pick --> B[Status line]
  streaming_5s --> C[Working message rotation]
  input_skill_use --> mark[Mark skill used]
  mark --> pick
  alt_t --> D[Transcript detail block]
  pick --> D
```

## 5. Content model

One tip is a record:

```ts
type Tip = {
  id: string;                 // stable, for seen-tracking
  kind: "omp" | "skill" | "tool" | "command";
  text: string;               // <= 78 cells after render
  use?: string;               // e.g. "/skill:arena" or "ctrl+p" or "/tips list"
  detail: string;             // 2-4 lines: what it means, when to use it
  doc?: string;               // repo-relative doc path or https URL, shown in detail only
};
```

Three sources:

1. **Curated OMP tips** — a shipped JSON list, hand-written and reviewed, one per feature
   (modes, subagents, parallel tasks, plan review, context tools, profiles, keybindings,
   `@` mentions, `!` bash, `skill://`, `/marketplace`, `omp stats`, etc.). Each has a doc
   link in the repo, not on screen.
2. **Skill tips (live)** — from `ctx.skills`, the session's own skill list:
   `{ name, description, filePath, source, hide? }`. Filter out hidden skills and skills used
   this session. Text: `skill <name>: <description trimmed> · /skill:<name>`.
   No parsing of `SKILL.md`, so it cannot go stale.
3. **Command/tool tips (live)** — from `pi.getCommands()` and `pi.getAllTools()`; only
   advertise what is actually installed and enabled.

Dedupe and fairness: interleave kinds; never two skill tips in a row; never a repeat inside
a window of 20 picks; weight unseen tips 3:1 over seen.

## 6. Rotation rules

- One ambient ticker per session, started at session start, advances the tip every `rotateMs`
  (default 15 s). It runs whether or not a turn is in progress, so idle tips change too.
- While streaming, the same ticker also writes the tip to the working message; that write
  starts after `workingDelayMs` (default 5 s) so short turns keep OMP's own text.
- One repaint per tick; pinned or disabled means the ticker does nothing.

## 7. Commands

| Command | Effect |
| --- | --- |
| `alt+t` | Expand or collapse the current tip in the widget; rotation pauses while expanded |
| `/tips` | Promote the current tip: full `detail` block in the transcript, with `use` and `doc`. Works after the tip left the screen. |
| `/tips next` | Advance to a new tip now |
| `/tips on` / `/tips off` | Toggle all surfaces for this session |
| `/tips mode widget\|status\|working\|all` | Choose surfaces |
| `/tips pin` | Keep the current tip on screen and stop rotation until unpinned |
| `/tips expand` | Same as `alt+t` |
| `/tips history` | List the last 20 tips (`n, kind, text`) |
| `/tips <n>` | Reopen history entry `n` as a detail block |
| `/tips list` | List tip ids and kinds (`10 omp, 62 skill`) |
| `/tips skill <name>` | Force a specific skill tip (also proves the catalog read) |
| `/tips reset` | Clear seen state |
| `/tips doctor` | Environment + surface support + config + last errors + log path |

`alt+t` is registered with `pi.registerShortcut` and reported as taken if another extension
holds it; the slash commands remain the fallback.

## 8. Config

No settings-registry integration in v1 (typed handles are built-in definitions only).
One JSON file, written only by commands:

`~/.omp/tips/config.json`

```json
{ "enabled": true, "surfaces": ["widget", "working"], "workingDelayMs": 5000, "rotateMs": 15000, "kinds": ["omp","skill","tool"] }
```

Precedence: env `OMP_TIPS=off|on` > config file > defaults. A missing or corrupt file means
defaults; a corrupt file is reported once in `/tips doctor`, never thrown.

## 9. Install (for anyone)

Distribution for v1: GitHub repo only. npm comes later, after the extension has survived a
few OMP releases.

```
omp plugin install github:<owner>/omp-tips
```

The npm form is accepted by the installer (verified with `--dry-run`) and stays documented as
"later", not as the quickstart.

The package manifest declares the extension entry; no build step, no bundler — the loader
accepts a `.ts` entry, so the published artifact is source. `@oh-my-pi/pi-coding-agent` is a
peer for types only.

README quickstart: one command, one restart, one screenshot of what appears, `/tips doctor`
for problems, and an explicit "disable: `/tips off` or `OMP_TIPS=off`".

## 10. Where and how it is built

Yes, I know the location, the build model, and the dev loop. All of it is decided below;
the only thing I will ask you for at release time is the GitHub owner for the install URL.

### 10.1 Repo

`~/projects/personal/omp-tips` — its own git repo, not inside the vault. Public from the
first push, MIT, because installs use a GitHub URL.

```
src/index.ts          extension entry, wiring only
src/tips.ts           tip sources + selection (pure)
src/render.ts         layout, width, truncation (pure)
src/config.ts         read/write config, defaults, validation
src/state.ts          seen state, log file
src/doctor.ts         diagnostics
content/omp-tips.json curated tips
test/*.test.ts        bun test
AGENTS.md             procedural: commands, verify order, commit rules, invariants
docs/                 OKF v0.3 bundle (facts)
  index.md            only file with frontmatter (okf_version, title, license)
  architecture/overview.md
  decisions/          one file per decision (surfaces, rotation, distribution)
  runbooks/           support loop, release, OMP-upgrade check
  log.md              dated, newest first
README.md             human front door
.github/workflows/ci.yml
LICENSE  package.json  tsconfig.json
```

Rules: handlers wrapped in `try/catch`; every failure goes to the log and `pi.logger`; the
extension returns `undefined` on any error. No network. No model calls. No process spawns.
Pure modules keep the tests trivial.

### 10.2 Build model

No build. The OMP loader imports `.ts` entries directly, so the published artifact is the
source, and a change is testable the moment it is saved. `bunx tsc --noEmit` is the type
gate; `bun test` is the logic gate; neither writes an artifact.

`package.json` carries `omp.extensions` (verified manifest key used by installed plugins)
and a peer on `@oh-my-pi/pi-coding-agent` for types. CI runs `bun install`, `bunx tsc
--noEmit`, `bun test` on every push.

### 10.3 Dev loop (never touches your daily setup)

1. Edit.
2. `bun test` — pure modules only, sub-second.
3. Run in an isolated profile: `omp --profile tips-dev -e ./src/index.ts`. This loads the
   extension from source into `~/.omp/profiles/tips-dev/` and leaves `~/.omp/agent`
   untouched. Delete the profile directory to reset.
4. Visual proof: `tmux new-session -d -s tips 'omp --profile tips-dev -e ./src/index.ts'`,
   drive one turn, `tmux capture-pane -p`, assert the `💡` line.
5. RPC proof: `omp --profile tips-dev --mode rpc -e ./src/index.ts`, one scripted turn,
   assert the status/widget frames.
6. Install proof: `omp plugin link ./` into a third throwaway profile, restart, confirm the
   tip appears with no `-e` flag.
7. Commit at each green milestone; tag `v0.1.0` only after step 6 and the clean-profile
   `omp plugin install` check pass.

Order matters: unit → isolated profile → visual → RPC → real install. Each step proves
something the previous one cannot.

### 10.4 Commit policy and first commit

Commit after every meaningful progress, not at the end: one concern per commit, a subject
that says what changed, no attribution trailers. Expected shape for v0.1:

1. `chore: scaffold repo with AGENTS.md and OKF docs bundle`
2. `feat: extension skeleton with widget surface`
3. `feat: curated OMP tips`
4. `feat: live skill and command tips`
5. `feat: rotation, seen state, pin`
6. `feat: detail blocks and alt+t history`
7. `feat: doctor, logs, config`
8. `docs: README quickstart and support runbook`
9. `ci: typecheck, tests, OKF validation`

The **first commit** contains `AGENTS.md` and the `docs/` bundle, before any source file.
Order: scaffold → source → features → docs polish, so every later commit has a place to
record its facts.

`AGENTS.md` is procedural only: exact commands (`bun test`, `bunx tsc --noEmit`, `omp
--profile tips-dev -e ./src/index.ts`), the verification order from 10.3, commit rules, and
the invariants (no network, no model calls, never throw out of a handler, no writes outside
`~/.omp/tips`).

`docs/` is an OKF v0.3 bundle: `type` on every concept file, frontmatter only on the
bundle-root `index.md`, `log.md` without frontmatter and newest-first. Facts live in `docs/`;
rules an agent must follow live in `AGENTS.md`. Conformance is checked with the upstream
validator (`skills/okf-generate/scripts/validate.py`, expect `0 errors, 0 warnings`) in CI.

## 11. Verification I will run before calling it done

1. `bun test` — rotation/no-repeat window, kind interleave, width truncation, corrupt config,
   skill filtering, used-skill suppression, history retention, pin stops rotation, `alt+t`
   resolves the last tip after a turn boundary.
2. `bunx tsc --noEmit` — types against the real host package.
3. **RPC check (automated):** `omp --mode rpc -e ./src/index.ts`, drive one turn, assert
   `extension_ui_request` frames for `set_status`/`set_widget` carry a tip. RPC emits these
   fire-and-forget frames, so no terminal is needed. *(Frame shape to confirm during build.)*
4. **Visual check:** run OMP in tmux, capture the pane, assert the `💡` line appears above
   the prompt and the working message rotates. Save one screenshot for the README.
5. **Blast-radius check:** start OMP with `OMP_TIPS=off` and with a deliberately broken
   config; confirm the session is unaffected.
6. `omp plugin install npm:omp-tips` from a clean profile, restart, confirm the tip appears.

## 12. Support loop (this is the part I own)

When a user reports a problem:

1. They run `/tips doctor` and paste the output or point me at
   `~/.omp/tips/logs/tips-<date>.log`.
2. I read the log, reproduce with `OMP_TIPS=debug`, and add a failing test before a fix.
3. Fix ships as a patch version; the doctor output includes the extension version, so the
   report tells me which build it came from.

Log rules: append-only, daily file, 256 KiB cap per file, no prompts, no code, no paths
outside `~/.omp`, no secrets. Debug level only with `OMP_TIPS=debug`.

## 13. Risks

| Risk | Mitigation |
| --- | --- |
| `setWorkingMessage` hides the built-in live info | Off by default? No — on, but delayed and configurable; `/tips mode widget` restores stock behaviour |
| Extension API changes between OMP releases | Pin `engines.omp`, test on each OMP upgrade, `/tips doctor` reports the mismatch |
| Tips annoy | One line, one per turn, `/tips off`, quiet kinds |
| Skill descriptions are long | Trim to one line at a cell budget, keep the `/skill:` call |
| Someone installs and sees nothing | `statusLine.showHookStatus` only affects B; A and C are unaffected; doctor explains |

## 14. Milestones

| Milestone | Content | Gate |
| --- | --- | --- |
| M0 | Spec approved | This document |
| M1 | Skeleton extension, widget surface, curated tips, `/tips`, `/tips off` | Visual check passes |
| M2 | Live skill + command tips, seen state, rotation while streaming | Unit + RPC checks pass |
| M3 | Detail blocks, `alt+t`, history, pin | Unit + visual checks pass |
| M4 | `doctor`, logs, config, README, GitHub install | Clean-profile install passes |
| M5 | Maintenance: re-verify on each OMP upgrade | Doctor reports no mismatch |
| Later | npm publish, marketplace entry | Only after M5 holds for two OMP releases |

## 15. Decisions

| Decision | Outcome |
| --- | --- |
| Name | `omp-tips` |
| First distribution | GitHub install only; npm later |
| Density | One tip on session start, then one per turn; nothing on a timer while idle |
| Working-message hijack | On by default with a 5 s delay and 15 s rotation; `/tips mode widget` restores stock text |
| Detail on demand | `alt+t` / `/tips`; last 20 tips retrievable |

## 16. What I will not build

No auto-opening overlay, no telemetry, no LLM-written tips, no seen-tip UI beyond `/tips reset`,
no per-project config, no marketplace or npm entry in v1.
