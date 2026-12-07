[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/nocteaquilaeking/makefun-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/nocteaquilaeking/makefun-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# WINDWARD DERBY

**5-a-side football where the gale bends every pass.**

You captain the Ember Foxes against the Ice Herons in a floodlit 5-a-side derby.
Two 90-second halves, first to the final whistle wins. The gale never stops: a
wind gauge shows direction and strength, and every pass, through-ball and shot
bends with it — play with the wind, not against it.

An entry for the make.fun bounty
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600).

## Play

Serve `game/` with any static server (or `node serve.ts`) and open
`http://localhost:8080` in a desktop browser. No network requests, no build
step — everything is drawn on canvas and all sound is synthesized WebAudio.

## Controls

- **Arrows / WASD** — move
- **X** — pass (to the teammate in your facing lane)
- **C** — through-ball (leads your runner into space)
- **V** — shoot (hold to charge: a charged shot rises)
- **Shift** — sprint (drains stamina, recovers when you jog)
- **Space** — switch player
- **M** — mute · **P** — pause · **R** — restart · **Enter** — kick off / continue

## Depth

- **Wind** — direction and strength change every 20 seconds; long balls and
  shots bend hardest.
- **Stamina** — sprinting drains it; a gassed player passes and shoots worse.
- **Passing lanes & through-balls** — teammates make runs into space and call
  for the ball; shaping a move beats chasing it.
- **Pressing** — opponent AI hunts the ball carrier; your stamina decides
  whether you escape.
- **Goalkeeper AI** — positions on the line, dives and parries close shots.
- **8 original clubs** — Ember Foxes, Ice Herons, Storm Gulls, Brass Badgers,
  Velvet Vipers, Copper Kites, Ash Wolves, Tide Turtles, each with its own kit
  colours and identity.
- **Match stats** — possession, shots, passes and tackles on the full-time
  screen, with the scorer feed.

## Feel

A pass that travels (visible ball trail + receiver indicator), a shot that
rises (charged shots lift and dip), a crowd that reacts (WebAudio roar, a
Mexican wave in the stands, a GOAL! banner and confetti when the ball crosses
the line), kick-off countdown, half-time and full-time whistles.

## Structure

All source is written for this entry, split into files with one clear job each:

| File | Job |
| --- | --- |
| `game/index.html` | Page shell + canvas |
| `game/src/config.js` | Every tunable number + palette |
| `game/src/random.js` | Seeded RNG + small math helpers |
| `game/src/input.js` | Keyboard + mouse state |
| `game/src/audio.js` | Synthesized WebAudio (crowd, whistle, kick, roar, wind) |
| `game/src/teams.js` | The 8 clubs + player names |
| `game/src/physics.js` | Ball + player movement, wind on the ball |
| `game/src/ai.js` | Formation, runs, pressing, shooting, goalkeeping |
| `game/src/world.js` | Match state: clock, wind, scoring, stats, events |
| `game/src/render.js` | Every pixel: stands, pitch, players, HUD, screens |
| `game/src/shots.js` | Deterministic staged states for screenshots |
| `game/src/main.js` | Game loop + wiring |
| `main.ts` | Entry program: copies `game/` + `screenshots/`, writes `dossier.json` |

## License

MIT — see [LICENSE](LICENSE).
