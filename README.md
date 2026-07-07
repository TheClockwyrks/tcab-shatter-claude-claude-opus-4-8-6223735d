# SHATTER — Gravity Well Shooter

**Shatter** is a neon, top-down space-rock shooter that runs entirely in the
browser. You pilot a small ship adrift in a single square of deep space, turning
and thrusting under pure momentum while jagged rocks tumble around you. Firing
splits a large rock into smaller ones, and the smaller ones into smaller ones
still, until the last fragments wink out. Clear the field and a new, denser wave
arrives; an enemy saucer wanders in to hunt you.

Its defining feature is the **gravity well**: a star fixed at the center of the
field pulls on everything that flies ballistically — every bullet and every rock.
Your ship and the enemy saucer are powered craft that fly free of the pull, so
the star never wrests the ship out of your hands; instead it **shapes the board**.
Shots bend as they cross the center, so you can curve a bullet around the star to
strike a rock on its far side, and rocks travel on curved, wrapping paths that
keep the whole field churning. The core is solid — the ship slides along it — and
any rock the star swallows reappears from the edge of the field.

The playfield is a seamless torus: leave one edge and you re-enter at the
opposite one, carrying your velocity.

## Controls

Keyboard only.

| Action           | Keys                              |
| ---------------- | --------------------------------- |
| Rotate           | `←` / `→`  or  `A` / `D`          |
| Thrust           | `↑`  or  `W`  (momentum — you coast) |
| Fire             | `Space`  (max 4 shots, rate-limited) |
| Pause            | `Esc`  or  `P`                    |
| Mute / unmute    | `M`                               |
| Menus            | `↑` / `↓` move, `Enter` / `Space` select, `Esc` back |

**Goal:** shatter every rock to clear a wave and advance to the next, denser,
faster one — endlessly. You start with 3 ships and earn an extra ship at every
10,000 points. Destroy the saucer for a 200-point bonus. Smaller rocks are worth
more (Large 20, Medium 50, Small 100).

## Running it

Requirements: Node.js (18+) and npm. Everything runs in the browser with **no
backend, accounts, or network calls** — all graphics and audio are generated in
code at runtime.

Install dependencies:

```sh
npm ci
```

Run the dev server (with hot reload) and open the printed URL:

```sh
npm run dev
```

## Production build

Produce the static site into `dist/`:

```sh
npm run build
```

The output in `dist/` is a self-contained static site with `index.html` at its
root. Serve that directory as-is from any static file server and the game runs —
for example:

```sh
npm run preview        # Vite's static preview server
```

## Tech

- **TypeScript** + **Canvas 2D**, bundled with **Vite**. No game framework.
- A fixed **120 Hz** physics timestep decoupled from rendering, so behavior is
  reproducible independent of frame rate.
- The 1280×720 logical field scales uniformly to any window size, preserving its
  16:9 aspect ratio and letterboxing the remainder; the whole field is always
  visible.
- Audio is synthesized with the Web Audio API (no audio files) and starts only
  after you interact; toggle it with `M`.

## Verification & proof

`scripts/verify.mjs` drives the built game with the project-local Playwright
(headless Chromium), checks it loads with no console errors, and captures the
proof artifacts under `proof/` (title, gameplay, and game-over screenshots plus a
short `gravity.webm` clip showing bullets bending past the star):

```sh
npm run build
npm run proof
```
