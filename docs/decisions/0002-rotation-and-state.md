---
type: Decision
title: "Decision 0002: rotation and state"
description: Pick one tip per turn with a shuffle bag, no repeat inside a twenty-tip window, unseen tips weighted three to one, skill tips taken live from the session.
tags: [decisions, rotation, state]
status: stable
sources:
  - id: spec
    resource: /spec.md
    title: Product spec v1
generated:
  by: omp/deepseek-v4.1-flash
  at: "2026-12-07T02:12:06+05:30"
---

# Decision: rotation and state

One ambient ticker starts with the session and picks a new tip every fifteen seconds, idle or
streaming. While streaming it also writes the tip to the working message, after five seconds.

Selection rules: exclude the last id when another candidate exists, exclude ids from the last
twenty picks when someone else is available, weight unseen ids 3:1 over seen, and avoid two
skill tips in a row.[^spec]

Skill tips come from `ctx.skills`, the session's live skill list, so a renamed or removed
skill cannot produce a stale tip. No `SKILL.md` parsing.

Persisted: `seen` counts and `lastId`. Not persisted: the shown-tip history. A restart clears
history, which is acceptable because `alt+t` is for the tip on screen.

[^spec]: Product spec, sections 5 and 6.
