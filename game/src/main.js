// Sunset Coast Grand Prix — boot and the one loop. Input is read every frame,
// the race advances in fixed 1/60 s steps, and the renderer paints what is
// there. The game moves between title, countdown, race and finish screens.
//
// ?seed=N fixes the grid and the race. ?shot=start|race|corner|finish (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRace, stepRace, PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACE } from './race.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let race = createRace(seed);
const renderer = createRenderer(canvas);

function runShot(name) {
  const screen = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race, screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = 'title';
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    race = createRace(seed);
    accumulator = 0;
    screen = 'play';
    announce('Racing. 3 laps, 8 cars.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && screen !== 'title') startRace();
    else if (actions & ACTION_CONFIRM && (screen === 'title' || race.phase === PHASE_FINISHED)) startRace();
    else if (actions & ACTION_PAUSE && screen === 'play') screen = 'paused';
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === 'paused') screen = 'play';
    if (screen === 'play') {
      while (accumulator >= STEP) {
        stepRace(race, input.drive(), STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(race, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play' && race.phase === PHASE_RACE) screen = 'paused';
  });

  announce('Sunset Coast Grand Prix. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
