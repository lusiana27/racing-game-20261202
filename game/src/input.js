// Keyboard (and touch) input for Neon Night GP: arrows or WASD to steer and drive,
// Space to brake, R to restart the race, P to pause.
export class KeyboardInput {
  constructor() {
    this.keys = new Set();
    this.onRestart = null;
    this.onPause = null;
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.keys.add(event.code);
      if (event.code === 'KeyR' && this.onRestart) this.onRestart();
      if (event.code === 'KeyP' && this.onPause) this.onPause();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  /** The drive input for this frame: {steer, throttle, brake}. */
  read() {
    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    const up = this.keys.has('ArrowUp') || this.keys.has('KeyW');
    const down = this.keys.has('ArrowDown') || this.keys.has('KeyS');
    const brake = this.keys.has('Space') || down;
    return {
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      throttle: up ? 1 : 0,
      brake,
    };
  }
}
