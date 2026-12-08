# Rooftop Strikers

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/ilhamramadan28/make-fun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/ilhamramadan28/make-fun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete 2D soccer game that plays offline in a desktop browser from its own
static files — no network, no libraries. Lantern FC vs Comet Rovers, 5v5 on a
neon rooftop pitch: passing, pressing, shooting, sprint stamina, a goalkeeper
that dives, a crowd that jumps on every goal, and a 3-minute match with a
full-time result.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). Move with WASD or arrows, sprint with Shift (drains stamina), shoot
with Space, pass with X, or click a teammate to pass to them. R restarts
after full time.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the kit's vendored library.
- `game/index.html` + `game/src/` — the game itself, split by job:
  `config.js` (tuning), `input.js` (keyboard + mouse), `audio.js`
  (synthesised WebAudio sounds), `physics.js` (ball, tackles, goals),
  `ai.js` (formation, pressing, passing, goalkeeping), `render.js`
  (pitch, crowd, HUD), `main.js` (match loop).
- `screenshots/` — 3–4 real renders of the game's own code.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

Made for the make.fun bounty "Make the best soccer game".

https://make.fun/?ref=wa8qfxzr
