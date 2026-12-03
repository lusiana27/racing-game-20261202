// Arcade car physics for Neon Night GP: a heading, a velocity that lags behind it
// (so hard steering at speed breaks the rear loose into a visible drift), wet-road
// grip loss off the asphalt, and soft circle collisions so the pack can rub
// fenders without piling up.
import { CAR, STEP, TOTAL_LAPS } from './config.js';
import { nearestSample } from './track.js';

/** A car on the circuit: pose, velocity, race progress and drift state. */
export class RaceCar {
  constructor(driver, x, y, angle) {
    this.driver = driver;
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.steer = 0;
    this.throttle = 0;
    this.braking = false;
    this.drifting = false;
    this.driftAmount = 0;
    this.offTrack = false;
    this.lap = 1;
    this.progress = 0; // distance along the track this lap
    this.totalProgress = 0; // distance raced from the grid slot, for positions
    this.rawAlong = null; // last raw centreline reading, for the wrapped delta
    this.startOffset = 0; // distance from the grid slot to the start line
    this.sampleIndex = 0;
    this.lateral = 0;
    this.finished = false;
    this.finishTime = 0;
    this.lastLapTime = 0;
    this.lapStartTime = 0;
  }

  /** Speed along the heading, in world units per second. */
  forwardSpeed() {
    return this.vx * Math.cos(this.angle) + this.vy * Math.sin(this.angle);
  }

  /** Slip angle between velocity and heading: large means the car is drifting. */
  slipAngle() {
    const fwd = this.forwardSpeed();
    const lat = -this.vx * Math.sin(this.angle) + this.vy * Math.cos(this.angle);
    return Math.atan2(lat, Math.abs(fwd) + 1);
  }
}

/**
 * Advance one car one step. `input` is {steer: -1..1, throttle: 0..1, brake: bool}.
 * Returns drift intensity 0..1 for the particle system to read.
 */
export function stepCar(car, input, track, dt) {
  const fwd = car.forwardSpeed();
  const onRoad = Math.abs(car.lateral) <= track.roadHalf;
  car.offTrack = !onRoad;

  // Steering: sharper at low speed, lazier at full speed, and numb off the road.
  const speedFactor = 1 / (1 + Math.max(0, fwd) * 0.0045);
  const grip = CAR.grip * (onRoad ? 1 : CAR.offTrackGrip);
  const steerTarget = input.steer * CAR.steerRate * speedFactor * (fwd < 0 ? -1 : 1);
  car.angle += steerTarget * dt * (Math.min(Math.abs(fwd), 220) / 220 + 0.25);
  car.steer = input.steer;

  // Longitudinal: throttle up to the top speed, brake hard, drag always.
  let accel = 0;
  if (input.throttle > 0) accel += CAR.accel * input.throttle * Math.max(0, 1 - fwd / CAR.topSpeed);
  if (input.brake) accel -= CAR.brake;
  accel -= fwd * 0.12; // rolling drag
  if (!onRoad) accel -= fwd * CAR.offTrackDrag;
  const newFwd = fwd + accel * dt;

  // Lateral: velocity eases toward the heading at the grip rate. When the driver
  // steers hard at speed the velocity lags, the slip angle grows, and that is a drift.
  const lat = -car.vx * Math.sin(car.angle) + car.vy * Math.cos(car.angle);
  const latAfter = lat * Math.max(0, 1 - grip * dt);
  car.vx = Math.cos(car.angle) * newFwd - Math.sin(car.angle) * latAfter;
  car.vy = Math.sin(car.angle) * newFwd + Math.cos(car.angle) * latAfter;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);
  car.braking = !!input.brake;
  car.throttle = input.throttle;

  const slip = Math.abs(car.slipAngle());
  car.drifting = slip > 0.28 && car.speed > 140;
  car.driftAmount = car.drifting ? Math.min(1, (slip - 0.28) * 2.2) : 0;
  return car.driftAmount;
}

/** Keep a car on the circuit: update its track position and count laps. */
export function updateRaceProgress(car, track, raceTime) {
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.lateral = near.lateral;
  if (car.rawAlong === null) {
    car.rawAlong = near.along;
  } else {
    // Wrapped delta of the raw centreline distance: monotonic distance raced,
    // whatever lap the car is on and wherever it started on the grid.
    let delta = near.along - car.rawAlong;
    if (delta > track.length / 2) delta -= track.length;
    if (delta < -track.length / 2) delta += track.length;
    car.rawAlong = near.along;
    car.totalProgress += delta;
  }
  // Laps count from the start line, which sits `startOffset` ahead of the grid slot.
  const sinceLine = car.totalProgress - car.startOffset;
  const lapsDone = sinceLine >= 0 ? Math.floor(sinceLine / track.length) : -1;
  const lap = Math.max(1, lapsDone + 1);
  if (lap !== car.lap) {
    if (car.lap > 0 && lapsDone >= 0) car.lastLapTime = raceTime - car.lapStartTime;
    car.lap = lap;
    car.lapStartTime = raceTime;
  }
  if (lapsDone >= TOTAL_LAPS && !car.finished) {
    car.finished = true;
    car.finishTime = raceTime;
  }
  car.progress = sinceLine >= 0 ? sinceLine % track.length : sinceLine;
}

/** Soft circle push-apart between cars so the pack rubs instead of overlapping. */
export function resolveCarCollisions(cars) {
  const R = 26;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < R) {
        const push = (R - d) * 0.5;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        // Scrub a little speed off both cars in the rub.
        a.vx *= 0.995;
        a.vy *= 0.995;
        b.vx *= 0.995;
        b.vy *= 0.995;
      }
    }
  }
}

/** Rank the field by total progress: returns the cars sorted best first. */
export function rankCars(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    return b.totalProgress - a.totalProgress;
  });
}

export { STEP };
