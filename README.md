[![make.fun · Make the best turn-based tactics game](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/sensuals/bannerfall-tactics-01/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/sensuals/bannerfall-tactics-01/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# BANNERFALL — The Ashen Ford

A complete turn-based tactics battle on an **11×7 grid**: five heroes hold a
river ford against Captain Varg and seven raiders. Every turn you read the
**blue move tiles** and **red attack range**, check the **combat forecast**
(damage, hit %, crit, counter) before you commit, then end the turn and
watch the enemy strike back. The **turn-order strip** across the top shows
every unit by speed with its HP; the objective counts the enemy force down
to a map that ends — victory or defeat, with a ranked summary.

Three campaign maps (The Ashen Ford → Ember Village → Bannerfall Keep),
each capped at 12 turns. Win by felling Captain Varg; lose your squad or
run out of turns and the banner falls.

## The squad

- **Ser Brann, Knight** — tank; Shield Bash shoves enemies a tile
- **Wren, Archer** — longbow range 2–3, helpless up close
- **Odo, Mage** — Ember Cross: burning AoE on a cross of tiles, 2-turn cooldown
- **Sister Pell, Cleric** — Mend heals 10 at range 2
- **Fenn, Scout** — move 6, ambush crits from cover

Against raiders, crossbowmen, a brute, a poison shaman who heals his own,
and **Captain Varg**, whose rally gives nearby allies +2 ATK. Forest and
ruins give cover, hills extend ranged reach, the river ford is slow going.
Two potions per map, free undo before you attack, burn and poison tick at
phase start, and counterattacks punish careless positioning.

Built for the make.fun
[Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
bounty ($100, free entry). Original game, art and names; no libraries, no
network.

## How to play

Open `game/index.html` in a desktop browser, or run `node serve.ts` and
open http://localhost:8080.

- Mouse: click a hero, click a blue tile to move, hover a foe for the
  forecast, click to attack; buttons for End Turn / Potion / Undo / Wait
- Arrows/WASD cursor, Enter confirm, Tab next hero, 1–5 pick hero,
  E end turn, P potion, Esc undo move, Space wait, R restart map

## Balance, verified headless

`node tests/sim.mjs` plays 1,000 seeded battles per map with the same AI
brain on both sides (the enemy planner in `game/src/ai.js`): player-bot win
rates 28% / 48% / 62%, average 6–7 turns, zero softlocks. A human does
better — potions, forecasts, undo and focus fire on the captain are tools
the bot does not use. All randomness is seeded (`game/src/random.js`), so
battles and the harness output are deterministic.

## Layout

- `game/src/board.js` — terrain rules and the three campaign maps
- `game/src/units.js` — classes, stats, skills
- `game/src/path.js` — Dijkstra movement, range tiles
- `game/src/combat.js` — forecast, attacks, counters, AoE, heals
- `game/src/ai.js` — target scoring shared by enemy and simulator
- `game/src/state.js` — battle/phase machine, win/lose, rank
- `game/src/render.js` — canvas drawing: grid, ranges, turn order, panel
- `game/src/main.js` — input, enemy-phase pacing, screenshot staging
- `main.ts` — hands `game/`, `screenshots/` and `dossier.json` to `/output`
