// The race itself: the world that owns the ten cars, the clock, the countdown, the
// drift smoke and sparks, and the skid marks the tyres leave on the wet asphalt.
// One fixed-step update keeps the race deterministic for a given seed.
import { DRIVERS, TOTAL_LAPS, STEP, CAR } from './config.js';
import { buildTrack } from './track.js';
import { RaceCar, stepCar, updateRaceProgress, resolveCarCollisions, rankCars } from './physics.js';
import { aiDrive, makeAiState, mulberry32, rubberBand } from './ai.js';

export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

const COUNTDOWN_SECONDS = 3;

/** A particle: drift smoke, a spark, or a splash of wet-road spray. */
class Particle {
  constructor(x, y, vx, vy, life, size, color, kind) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.color = color;
    this.kind = kind;
  }
}

export class RaceWorld {
  constructor(seed) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.track = buildTrack();
    this.cars = [];
    this.aiStates = [];
    this.particles = [];
    this.skids = []; // {x, y, angle, life} — tyre marks left on the road
    this.time = 0;
    this.raceTime = 0;
    this.phase = PHASE_COUNTDOWN;
    this.countdown = COUNTDOWN_SECONDS;
    this.playerIndex = 0;
    this.finishedCars = 0;
    this.winner = null;
    this.bestLap = 0;
    this.reset();
  }

  /** Grid the field on the start/finish straight, two by two, player at the back. */
  reset() {
    this.rng = mulberry32(this.seed);
    this.cars = [];
    this.aiStates = [];
    this.particles = [];
    this.skids = [];
    this.time = 0;
    this.raceTime = 0;
    this.phase = PHASE_COUNTDOWN;
    this.countdown = COUNTDOWN_SECONDS;
    this.finishedCars = 0;
    this.winner = null;
    const start = this.track.samples[0];
    for (let i = 0; i < DRIVERS.length; i += 1) {
      const row = Math.floor(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      const back = 46 + row * 52;
      const x = start.x - start.tx * back - start.ty * side * 26;
      const y = start.y - start.ty * back + start.tx * side * 26;
      const angle = Math.atan2(start.ty, start.tx);
      const car = new RaceCar(DRIVERS[i], x, y, angle);
      car.sampleIndex = 0;
      car.lapStartTime = 0;
      // The player starts last so the screenshots show a charge through the pack.
      this.cars.push(car);
      this.aiStates.push(makeAiState(this.rng, i));
    }
    // Player is DRIVERS[0] but gridded last: swap grid slots, keep identity.
    const gridOrder = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
    const placed = gridOrder.map((gi) => this.cars[gi]);
    const placedAi = gridOrder.map((gi) => this.aiStates[gi]);
    // Re-place cars on the grid in the new order (front to back).
    for (let i = 0; i < placed.length; i += 1) {
      const row = Math.floor(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      const back = 46 + row * 52;
      placed[i].x = start.x - start.tx * back - start.ty * side * 26;
      placed[i].y = start.y - start.ty * back + start.tx * side * 26;
      placed[i].startOffset = back;
      placed[i].rawAlong = null;
      placed[i].totalProgress = 0;
    }
    this.cars = placed;
    this.aiStates = placedAi;
    this.playerIndex = this.cars.findIndex((c) => c.driver.name === 'YOU');
  }

  get player() {
    return this.cars[this.playerIndex];
  }

  /** Current standings, best first. */
  standings() {
    return rankCars(this.cars);
  }

  /** The player's position, 1-based. */
  playerPosition() {
    return this.standings().indexOf(this.player) + 1;
  }

  /** Advance the race one fixed step. `playerInput` drives the player car. */
  step(playerInput) {
    this.time += STEP;
    if (this.phase === PHASE_COUNTDOWN) {
      this.countdown -= STEP;
      if (this.countdown <= 0) {
        this.phase = PHASE_RACING;
        this.raceTime = 0;
        for (const car of this.cars) car.lapStartTime = 0;
      }
      return;
    }
    if (this.phase === PHASE_RACING) this.raceTime += STEP;

    const leader = this.standings()[0];
    for (let i = 0; i < this.cars.length; i += 1) {
      const car = this.cars[i];
      if (car.finished) continue;
      const input = i === this.playerIndex
        ? playerInput
        : aiDrive(car, this.aiStates[i], this.track, this.raceTime, rubberBand(car, leader.totalProgress, this.track.length));
      const drift = stepCar(car, input, this.track, STEP);
      updateRaceProgress(car, this.track, this.raceTime);
      if (car.finished && !this.winner) {
        this.winner = car;
        this.finishedCars = 1;
      } else if (car.finished) {
        this.finishedCars += 1;
      }
      if (car.drifting) this.spawnDrift(car, drift);
    }
    resolveCarCollisions(this.cars);
    this.updateParticles(STEP);
    if (this.winner && this.raceTime - this.winner.finishTime > 6) this.phase = PHASE_FINISHED;
    if (this.phase === PHASE_RACING && this.cars.every((c) => c.finished)) this.phase = PHASE_FINISHED;
  }

  /** Smoke and sparks from a drifting car's rear tyres. */
  spawnDrift(car, intensity) {
    const rearX = car.x - Math.cos(car.angle) * (CAR.length / 2);
    const rearY = car.y - Math.sin(car.angle) * (CAR.length / 2);
    for (let s = -1; s <= 1; s += 2) {
      const wx = rearX - Math.sin(car.angle) * s * 7;
      const wy = rearY + Math.cos(car.angle) * s * 7;
      if (this.rng() < 0.85) {
        this.particles.push(new Particle(
          wx, wy,
          -car.vx * 0.08 + (this.rng() - 0.5) * 40,
          -car.vy * 0.08 + (this.rng() - 0.5) * 40,
          0.7 + this.rng() * 0.5, 7 + this.rng() * 9,
          'smoke', 'smoke',
        ));
      }
      if (this.rng() < 0.35 * intensity) {
        this.particles.push(new Particle(
          wx, wy,
          (this.rng() - 0.5) * 260, (this.rng() - 0.5) * 260,
          0.25 + this.rng() * 0.2, 2 + this.rng() * 2,
          this.rng() < 0.5 ? '#ffb347' : '#ffdd55', 'spark',
        ));
      }
      if (this.skids.length < 900 && this.rng() < 0.6) {
        this.skids.push({ x: wx, y: wy, angle: car.angle, life: 9 });
      }
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 1.6 * dt;
      p.vy *= 1 - 1.6 * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.skids.length - 1; i >= 0; i -= 1) {
      this.skids[i].life -= dt;
      if (this.skids[i].life <= 0) this.skids.splice(i, 1);
    }
  }

  /** Race clock as M:SS.t for the HUD. */
  clockText() {
    const t = Math.max(0, this.raceTime);
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    const tenth = Math.floor((t % 1) * 10);
    return `${m}:${String(s).padStart(2, '0')}.${tenth}`;
  }
}

export { TOTAL_LAPS, STEP };
