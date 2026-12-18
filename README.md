# Apex Trials

Mobile-first 2D suspension-physics trials skill-grind game.

**Play:** [https://canop3n3r.github.io/apex-trials/](https://canop3n3r.github.io/apex-trials/)

## Features

- True spring-damper bike suspension at a fixed 120 Hz physics step
- Rear-wheel drive, braking, rider lean (wheelies / stoppies / air pitch)
- Clean Landing boosts, flip & wheelie tracking, instant restart / checkpoint retry
- Six handcrafted tracks with Bronze → Platinum medals and personal-best ghosts
- Multi-touch pads + keyboard controls, procedural Web Audio, parallax visuals

## Develop

```bash
npm install
npm run dev
```

```bash
npm test
npm run build
```

## Controls

| Action | Touch | Keyboard |
| --- | --- | --- |
| Gas | Bottom-right Gas | `W` / `↑` |
| Brake / Reverse | Bottom-right Brake | `S` / `↓` |
| Lean Back | Bottom-left Lean Back | `A` / `←` |
| Lean Forward | Bottom-left Lean Fwd | `D` / `→` |
| Restart run | Restart | `R` |
| Checkpoint retry | Checkpoint | `B` |
| Continue / retry | Tap after crash | `Space` |

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds and deploys `dist/` to GitHub Pages at base path `/apex-trials/`.
