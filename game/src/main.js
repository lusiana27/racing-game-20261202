// Neon Night GP — entry point. Boots the race, runs the fixed-step loop, follows
// the player car with the camera, and stages the screenshot scenes when the page
// is opened with ?shot=cover|drift|grid|finish (each with an optional ?seed=).
// The game is a complete night street race: 10 cars, 3 laps, drifting, a live
// position tower, minimap, speedometer and lap timer, playable with keyboard.
import { VIEW_W, VIEW_H, STEP } from './config.js';
import { RaceWorld, PHASE_COUNTDOWN } from './world.js';
import { renderFrame, makeCamera, followCamera } from './render.js';
import { stageShot } from './shots.js';
import { KeyboardInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(VIEW_W * dpr);
  canvas.height = Math.round(VIEW_H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);
const world = new RaceWorld(seed);
const camera = makeCamera(world.player.x, world.player.y, 0.95);

let shotCamera = null;
let shotOpts = {};
if (shotName) {
  const staged = stageShot(shotName, world);
  shotCamera = staged.camera;
  shotOpts = { showFinish: !!staged.showFinish, hideCountdown: !!staged.hideCountdown };
}

const input = new KeyboardInput();
let paused = false;
input.onRestart = () => {
  world.reset();
  shotCamera = null;
};
input.onPause = () => {
  paused = !paused;
};

let accumulator = 0;
let last = performance.now();
let lastAnnounced = '';

/** One frame: step the race at fixed steps, then draw. */
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (!shotName) world.step(input.read());
    }
  }
  if (shotCamera) {
    camera.x = shotCamera.x;
    camera.y = shotCamera.y;
    camera.zoom = shotCamera.zoom;
  } else {
    followCamera(camera, world.player, dt);
  }
  renderFrame(ctx, world, camera, shotOpts);
  const standing = world.standings().indexOf(world.player) + 1;
  const line = `Lap ${Math.min(world.player.lap, 3)} of 3, position ${standing} of 10, ${Math.round(Math.abs(world.player.speed) * 0.55)} km/h, ${world.clockText()}`;
  if (line !== lastAnnounced) {
    status.textContent = line;
    lastAnnounced = line;
  }
  requestAnimationFrame(frame);
}

// The screenshot scenes are staged synchronously above, so the first frame is
// already the shot; the loop keeps the page alive for interactive play.
renderFrame(ctx, world, shotCamera || camera, shotOpts);
requestAnimationFrame(frame);

// Announce the title screen for screen readers until the lights go out.
if (world.phase === PHASE_COUNTDOWN) {
  status.textContent = 'Neon Night GP. Ten cars, three laps on a wet night street circuit. Arrow keys or WASD to drive.';
}
