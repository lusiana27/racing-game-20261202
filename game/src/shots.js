// The four screenshot scenes. Each one plays the real race forward from a fresh
// seeded world with the autopilot driving the player car, then freezes the frame
// at its most dramatic moment — so every screenshot is a real render of the game,
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { PHASE_COUNTDOWN, PHASE_RACING, PHASE_FINISHED } from './world.js';
import { autopilotDrive, rubberBand } from './ai.js';

const MAX_STEPS = 42000; // 700 s of race, more than three laps at any pace

/** Plain-data snapshot of the race, so the best moment can be kept and restored. */
function snapshotWorld(world) {
  return JSON.parse(JSON.stringify({
    cars: world.cars,
    particles: world.particles,
    skids: world.skids,
    time: world.time,
    raceTime: world.raceTime,
    phase: world.phase,
    countdown: world.countdown,
    finishedCars: world.finishedCars,
    winnerIndex: world.winner ? world.cars.indexOf(world.winner) : -1,
  }));
}

function restoreWorld(world, snap) {
  snap.cars.forEach((saved, i) => Object.assign(world.cars[i], saved));
  world.particles = snap.particles;
  world.skids = snap.skids;
  world.time = snap.time;
  world.raceTime = snap.raceTime;
  world.phase = snap.phase;
  world.countdown = snap.countdown;
  world.finishedCars = snap.finishedCars;
  world.winner = snap.winnerIndex >= 0 ? world.cars[snap.winnerIndex] : null;
}

/** One autopilot step for the whole field, player included. The player drives a
 *  little below the leaders' pace in the staged scenes, so the screenshots show a
 *  charge through the pack instead of a runaway win. */
function autopilotStep(world) {
  const leader = world.standings()[0];
  const playerState = world.aiStates[world.playerIndex];
  if (playerState.aggression > 0.95) playerState.aggression = 0.95;
  const rubber = Math.min(0.06, rubberBand(world.player, leader.totalProgress, world.track.length));
  const input = autopilotDrive(world.player, playerState, world.track, world.raceTime, rubber);
  world.step(input);
}

/** How tight the leading pack is: spread of the top six cars' progress. */
function packSpread(world) {
  const top = world.standings().slice(0, 6);
  return top[0].totalProgress - top[top.length - 1].totalProgress;
}

/** Camera on the midpoint of the player and the car ahead of it. */
function packCamera(world, zoom) {
  const standings = world.standings();
  const i = standings.indexOf(world.player);
  const ahead = standings[Math.max(0, i - 1)];
  return {
    x: (world.player.x + ahead.x) / 2,
    y: (world.player.y + ahead.y) / 2,
    zoom,
  };
}

/**
 * Stage `world` into the named scene and return the camera that frames it.
 * Scenes: cover (tight mid-pack overtake, lap 2), drift (hairpin, tyres smoking),
 * grid (the start, all ten cars under the lights) and finish (the chequered flag).
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'grid') {
    for (let i = 0; i < 150; i += 1) world.step({ steer: 0, throttle: 0, brake: false });
    const cx = world.cars.reduce((s, c) => s + c.x, 0) / world.cars.length;
    const cy = world.cars.reduce((s, c) => s + c.y, 0) / world.cars.length;
    const start = world.track.samples[0];
    // Frame the grid from just ahead of it, lights on, countdown hidden so the
    // ten cars read at a glance.
    return {
      camera: { x: cx + start.tx * 120, y: cy + start.ty * 120, zoom: 0.72 },
      phase: PHASE_COUNTDOWN,
      hideCountdown: true,
    };
  }

  if (name === 'drift') {
    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < MAX_STEPS; i += 1) {
      autopilotStep(world);
      if (world.phase !== PHASE_RACING) continue;
      const p = world.player;
      // A great drift frame: the player sliding hard, at speed, with rivals near.
      const near = world.cars.filter((c) => c !== p && Math.hypot(c.x - p.x, c.y - p.y) < 320).length;
      const score = p.driftAmount * 100 + Math.min(30, p.speed * 0.05) + near * 12;
      if (p.drifting && score > bestScore) {
        bestScore = score;
        best = snapshotWorld(world);
      }
      if (world.phase === PHASE_FINISHED) break;
      if (world.raceTime > 200) break;
    }
    if (best) restoreWorld(world, best);
    return { camera: { x: world.player.x, y: world.player.y, zoom: 1.0 }, phase: PHASE_RACING };
  }

  if (name === 'finish') {
    for (let i = 0; i < MAX_STEPS; i += 1) {
      autopilotStep(world);
      if (world.phase === PHASE_FINISHED) break;
    }
    return {
      // Frame the pack below the FINISH banner: the camera sits ahead of the
      // player so the cars read in the lower half, under the banner text.
      camera: { x: world.player.x, y: world.player.y - 200, zoom: 0.85 },
      phase: PHASE_FINISHED,
      showFinish: true,
    };
  }

  // Cover: the tightest mid-pack moment of lap 2, the player fighting for position.
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < MAX_STEPS; i += 1) {
    autopilotStep(world);
    if (world.phase === PHASE_FINISHED) break;
    if (world.phase !== PHASE_RACING) continue;
    if (world.player.lap !== 2 || world.raceTime < 25) continue;
    const spread = packSpread(world);
    const pos = world.playerPosition();
    // Prefer the player fighting inside the pack; a tight pack alone still counts.
    const inPack = pos >= 2 && pos <= 7 ? 1 : 0;
    const score = inPack * 1000 - spread;
    if (score > bestScore) {
      bestScore = score;
      best = snapshotWorld(world);
    }
    if (world.player.lap > 2) break;
  }
  if (best) restoreWorld(world, best);
  return { camera: packCamera(world, 1.12), phase: PHASE_RACING };
}

export { STEP };
