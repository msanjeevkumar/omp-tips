# omp-tips

Rotating tips inside the OMP terminal. One tip at a time, about OMP itself or about a skill
you already have installed.

```
omp plugin install github:msanjeevkumar/omp-tips
```

Restart OMP. A `💡` line appears above the prompt.

| Command | Effect |
| --- | --- |
| `alt+t` | Expand or collapse the current tip |
| `/tips` | Open the current tip in full, with the exact command |
| `/tips next` | Next tip now |
| `/tips history` | The last 20 tips |
| `/tips pin` | Keep this tip on screen |
| `/tips off` | Turn tips off |
| `/tips doctor` | Environment, surfaces, config, log path |

Full spec: [docs/spec.md](docs/spec.md). Support: [docs/runbooks/support.md](docs/runbooks/support.md).

## Development

```
bun install
bun test
bunx tsc --noEmit
omp --profile tips-dev -e ./src/index.ts
```

Rules for agents: [AGENTS.md](AGENTS.md).
