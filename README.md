# Sunset Coast Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/lusiana27/racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/lusiana27/racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

An original 8-car arcade racer for the make.fun "Make the best racing game" bounty. Three laps around a coastal circuit — beach straight, lighthouse hairpin, palm S-curves — with seven rivals, drift sparks, off-track slowdown, a live position tower, lap counter, speedometer, race timer and a track minimap.

## Play

Open `game/index.html` in desktop Chrome (no network needed, no build step):

- **↑ / W** accelerate, **↓ / S** brake, **← → / A D** steer
- **Space** or click to start, **P** pause, **R** restart

## Layout

- `game/index.html` — the page
- `game/src/config.js` — track shape, cars, race rules
- `game/src/track.js` — circuit centreline and lap progress
- `game/src/cars.js` — car physics and the rival autopilot
- `game/src/race.js` — race state: grid, countdown, clock, positions
- `game/src/render.js` — canvas drawing: track, cars, HUD, minimap
- `game/src/input.js` — keyboard and mouse input
- `game/src/shots.js` — staged screenshot scenes (`?shot=start|race|corner|finish`)
- `game/src/main.js` — boot and the game loop
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — 4 real renders of the game's own code

## Screenshots

The cover shows the race mid-pack on lap 2: the player car (yellow) chasing the field down the beach straight, lap counter, speedometer, position, timer, position tower and minimap all on screen.
