[![Neon Night GP](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/lusiana27/racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/lusiana27/racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Neon Night GP

A ten-car night street race, built for the **Make the best racing game** bounty.
Three laps around a wet neon city circuit — a long start/finish straight for
overtaking, a tight hairpin that rewards braking early, and a fast S-curve
section — with drifting, sparks and smoke, a live position tower, minimap,
speedometer and lap timer.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). Drive with **arrow keys / WASD**, **Space** to brake, **R** to restart,
**P** to pause. No network requests, no libraries: plain canvas and ES modules.

## The race

- **10 cars** on the grid, each with its own neon livery, name and skill, so
  the pack stays close for the whole race instead of stringing out.
- **3 laps** of a closed street circuit with a hairpin, S-curves and a long
  straight — corners reward braking early, the straight rewards a tow.
- **Drift physics**: steer hard at speed and the rear steps out — smoke, sparks
  and skid marks on the wet asphalt, and a `DRIFT!` callout on the HUD.
- **A race that means something**: lap counter, race clock, last lap, a
  position tower with gaps to the leader, a minimap and a checkered finish
  line; the winner is whoever crosses it first after 3 laps.

## Screenshots

`shots.json` lists the four scenes; each is a real render of the game's own
code, staged by playing the race forward from a fixed seed with the autopilot
driving the player car:

1. `1-overtake.png` — the cover: a mid-pack fight on lap 2
2. `2-drift.png` — the hairpin, tyres smoking
3. `3-grid.png` — the start, all ten cars under the lights
4. `4-finish.png` — the chequered flag

## Files

- `game/index.html` — the page
- `game/src/main.js` — boot, game loop, screenshot scenes
- `game/src/config.js` — the circuit, the field, the tuning
- `game/src/track.js` — the sampled racing line (Catmull-Rom spline)
- `game/src/physics.js` — car physics, drift, collisions, lap counting
- `game/src/ai.js` — rival drivers and the autopilot
- `game/src/world.js` — the race: clock, countdown, smoke and sparks
- `game/src/render.js` — the night city, the wet road, the HUD
- `game/src/shots.js` — the four screenshot scenes
- `game/src/input.js` — keyboard input
- `main.ts` — the hand-in program (copies `game/` + `screenshots/`, writes
  `dossier.json`)

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
