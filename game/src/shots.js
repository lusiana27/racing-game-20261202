// The screenshot scenes behind ?shot=start|race|corner|finish. Each one plays
// the real race forward from a fresh grid for a fixed number of steps, the
// player steered by the same rival autopilot, so the frame is what a real
// race looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACE, stepRace } from './race.js';
import { autopilotSteer } from './cars.js';

/** Seconds of racing each scene simulates before the frame is taken. */
const SCENES = {
  start: { seconds: 0, screen: 'play' },
  race: { seconds: 32, screen: 'play' },
  corner: { seconds: 15, screen: 'play' },
  finish: { seconds: 165, screen: 'play' },
};

/** Run the scene and return the screen to draw. */
export function stageShot(name, race) {
  const scene = SCENES[name] ?? SCENES.race;
  if (name === 'start') {
    // The grid under the start lights: countdown showing, cars on the line.
    race.phase = PHASE_COUNTDOWN;
    race.countdown = 2.6;
    return scene.screen;
  }
  // The player drives at mid-pack pace in the staged scenes, so the frame
  // shows a real battle instead of a lonely lead.
  race.player.pace = 0.93;
  race.phase = PHASE_RACE;
  race.countdown = 0;
  const steps = Math.round(scene.seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const ai = autopilotSteer(race.player, race.track, STEP);
    stepRace(race, ai, STEP);
    if (race.phase === PHASE_FINISHED) break;
  }
  return scene.screen;
}

export { PHASE_COUNTDOWN, PHASE_FINISHED };
