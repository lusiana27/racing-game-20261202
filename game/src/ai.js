// The rival drivers and the screenshot autopilot: every car steers toward a point
// ahead on the racing line, brakes for corners it can see coming, and holds its own
// lateral offset so the pack fans out across the road instead of single-filing.
// A light rubber band keeps the field close for a whole race.
import { curvatureAhead, pointAhead } from './track.js';
import { CAR } from './config.js';

/** Deterministic PRNG (mulberry32) so a seeded race always plays out the same. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Per-car AI state: a fixed lane offset and a wobble phase for a human feel. */
export function makeAiState(rng, index) {
  return {
    lane: (rng() - 0.5) * 56, // preferred offset from the centreline, in world units
    wobble: rng() * Math.PI * 2,
    aggression: 0.9 + rng() * 0.2,
    index,
  };
}

/**
 * Drive `car` toward the racing line. Returns {steer, throttle, brake}.
 * `skill` scales the corner speed; `rubber` is a small top-speed nudge that pulls
 * a trailing car back toward the leader and lets a leader stretch a little.
 */
export function aiDrive(car, state, track, raceTime, rubber) {
  const LOOK = 14;
  const aim = pointAhead(track, car.sampleIndex, LOOK, state.lane + Math.sin(raceTime * 0.7 + state.wobble) * 6);
  const dx = aim.x - car.x;
  const dy = aim.y - car.y;
  const wantAngle = Math.atan2(dy, dx);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Corner speed: look ahead, brake when the road bends hard. The driver's skill
  // scales it, so the field spreads by talent instead of single-filing.
  const bendNear = Math.abs(curvatureAhead(track, car.sampleIndex, 10));
  const bendFar = Math.abs(curvatureAhead(track, car.sampleIndex, 30));
  const bend = Math.max(bendNear, bendFar * 0.8);
  const cornerSpeed = CAR.topSpeed * Math.max(0.42, 1 - bend * 1.9) * state.aggression * car.driver.skill;
  const targetSpeed = cornerSpeed * (1 + rubber);
  const fwd = car.forwardSpeed();
  const brake = fwd > targetSpeed + 12;
  const throttle = brake ? 0 : 1;
  return { steer, throttle, brake };
}

/** Rubber band: trailing cars gain a little pace, the leader loses a little. */
export function rubberBand(car, leaderProgress, trackLength) {
  const gap = leaderProgress - car.totalProgress;
  if (gap <= 0) return -0.02; // the leader, on its own: no help
  return Math.min(0.09, gap / trackLength * 1.4);
}

/** A full-field autopilot for the screenshot scenes: the player car drives itself. */
export function autopilotDrive(car, state, track, raceTime, rubber) {
  return aiDrive(car, state, track, raceTime, rubber);
}
