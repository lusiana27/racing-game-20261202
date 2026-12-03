// Cars: arcade physics (accelerate, brake, steer, drift, off-track drag) and
// the rival autopilot that steers each AI car toward a lookahead point on its
// own racing line, at its own pace.
import { STEP } from './config.js';
import { lookaheadPoint, nearestSample } from './track.js';

const MAX_SPEED = 320;
const ACCEL = 300;
const BRAKE = 520;
const REVERSE_MAX = 140;
const STEER_RATE = 2.9;

/** A car on the grid: position, heading, speed, lap state and drift sparks. */
export function createCar(spec, x, y, angle, sampleIndex) {
  return {
    name: spec.name,
    color: spec.color,
    accent: spec.accent,
    pace: spec.pace,
    player: !!spec.player,
    x, y, angle,
    speed: 0,
    sample: sampleIndex,
    lap: 1,
    progress: 0,
    finished: false,
    finishMs: 0,
    offTrack: false,
    drifting: false,
    steer: 0,
    lateral: (Math.random() - 0.5) * 60,
    lastAlong: 0,
    sparks: [],
  };
}

/** Steer `car` toward a point: returns -1..1, with hard steering flagged as drift. */
export function steerToward(car, tx, ty) {
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.max(-1, Math.min(1, diff * 2.2));
}

/** The rival autopilot: follow the racing line, brake early for tight corners. */
export function autopilotSteer(car, track, dt) {
  const target = lookaheadPoint(track, car.sample, 150 + car.speed * 0.35, car.lateral);
  const steer = steerToward(car, target.x, target.y);
  // Brake when the road ahead turns sharply and we are going fast.
  const ahead = lookaheadPoint(track, car.sample, 260, 0);
  let turn = ahead.angle - track.samples[car.sample].angle;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  const wantSpeed = Math.abs(turn) > 0.45 ? MAX_SPEED * 0.45 : MAX_SPEED * car.pace;
  return { steer, throttle: car.speed < wantSpeed, brake: car.speed > wantSpeed + 40 };
}

/** Advance one car a fixed step. `input` is { throttle, brake, steer }. */
export function stepCar(car, track, input, dt) {
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  car.offTrack = near.dist > track.width / 2;
  const grip = car.offTrack ? 0.55 : 1;
  if (input.throttle) car.speed += ACCEL * grip * dt;
  if (input.brake) car.speed -= (car.speed > 0 ? BRAKE : ACCEL * 0.6) * dt;
  if (!input.throttle && !input.brake) car.speed -= Math.sign(car.speed) * 160 * dt;
  const top = (car.offTrack ? MAX_SPEED * 0.62 : MAX_SPEED) * (car.player ? 1 : car.pace);
  car.speed = Math.max(-REVERSE_MAX, Math.min(top, car.speed));
  if (Math.abs(car.speed) < 4 && !input.throttle) car.speed = 0;

  const speedFactor = Math.min(1, Math.abs(car.speed) / 220);
  car.steer = input.steer;
  car.angle += input.steer * STEER_RATE * speedFactor * Math.sign(car.speed || 1) * dt;
  car.drifting = Math.abs(input.steer) > 0.75 && Math.abs(car.speed) > 300 && !car.offTrack;
  if (car.drifting) {
    car.angle += input.steer * 0.35 * dt;
    if (Math.random() < 0.5) {
      car.sparks.push({ x: car.x - Math.cos(car.angle) * 14, y: car.y - Math.sin(car.angle) * 14, life: 0.35 });
    }
  }
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  car.sparks = car.sparks.filter((s) => (s.life -= dt) > 0);

  // Lap progress: total distance covered along the loop, laps counted at the line.
  const along = near.along;
  if (car.lastAlong > track.length * 0.75 && along < track.length * 0.25) car.lap += 1;
  car.lastAlong = along;
  car.progress = (car.lap - 1) * track.length + along;
  return car;
}

export { STEP };
