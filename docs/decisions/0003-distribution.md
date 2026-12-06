---
type: Decision
title: "Decision 0003: distribution"
description: GitHub install is the v1 path; npm and marketplace entries come only after the extension survives two OMP releases.
tags: [decisions, distribution, install]
status: stable
sources:
  - id: omp-marketplace
    resource: https://github.com/can1357/oh-my-pi/blob/main/docs/marketplace.md
    title: OMP marketplace and plugin install docs
generated:
  by: omp/deepseek-v4.1-flash
  at: "2026-12-07T02:12:06+05:30"
---

# Decision: distribution

`omp plugin install github:msanjeevkumar/omp-tips` is the documented path. The installer accepts
`npm:` and `github:` targets; the npm target is tested with `--dry-run` and documented as
later.[^omp-marketplace]

The package ships TypeScript source. The OMP loader imports `.ts` entries from an installed
plugin manifest, so there is no build artifact to publish or forget to rebuild.

[^omp-marketplace]: OMP marketplace docs, plugin install section.
