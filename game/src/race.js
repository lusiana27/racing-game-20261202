// Race state: the grid, the countdown lights, the clock, positions, and the
// finish. One race is 3 laps around the coastal circuit; positions come from
// total distance covered, so the field stays close the whole race.
import { CARS, LAPS, STEP } from './config.js';
import { buildTrack } from './track.js';
import { autopilotSteer, createCar, stepCar } from './cars.js';

export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_FINISHED = 'finished';

/** Fresh race: track built, cars gridded two-by-two behind the start line. */
export function createRace(seed) {
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const track = buildTrack();
  const n = track.samples.length;
  const cars = CARS.map((spec, i) => {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const idx = (n - 6 - row * 4 + n) % n;
    const base = track.samples[idx];
    const nx = Math.cos(base.angle + Math.PI / 2);
    const ny = Math.sin(base.angle + Math.PI / 2);
    const car = createCar(spec, base.x + nx * side * 34, base.y + ny * side * 34, base.angle, idx);
    car.lateral = (rnd() - 0.5) * 70;
    return car;
  });
  return {
    track, cars, seed,
    phase: PHASE_COUNTDOWN,
    countdown: 3.2,
    timeMs: 0,
    player: cars[0],
    results: [],
    bestMs: 0,
  };
}

/** Positions right now: cars ordered by distance covered, best first. */
export function positions(race) {
  return [...race.cars].sort((a, b) => b.progress - a.progress);
}

export function playerPosition(race) {
  return positions(race).indexOf(race.player) + 1;
}

/** Advance the race one fixed step. `input` is the player's { throttle, brake, steer }. */
export function stepRace(race, input, dt) {
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdown -= dt;
    if (race.countdown <= 0) race.phase = PHASE_RACE;
    return;
  }
  if (race.phase === PHASE_FINISHED) return;
  race.timeMs += dt * 1000;
  for (const car of race.cars) {
    if (car.finished) continue;
    if (car.player) stepCar(car, race.track, input, dt);
    else {
      const ai = autopilotSteer(car, race.track, dt);
      stepCar(car, race.track, ai, dt);
    }
    if (car.lap > LAPS) {
      car.finished = true;
      car.finishMs = race.timeMs;
      race.results.push(car);
    }
  }
  if (race.player.finished && race.results.length >= race.cars.length) {
    race.phase = PHASE_FINISHED;
  } else if (race.player.finished && race.timeMs - race.player.finishMs > 20000) {
    race.phase = PHASE_FINISHED;
  }
}

export function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  return `${m}:${String(s).padStart(2, '0')}.${tenths}`;
}

export { STEP };
