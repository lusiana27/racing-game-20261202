// Keyboard and mouse input: arrows/WASD to drive, Space/click to confirm,
// P to pause, R to restart. Direction is read every frame; actions are queued.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.toLowerCase());
    if (e.key === ' ' || e.key === 'Enter') actions |= ACTION_CONFIRM;
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') actions |= ACTION_PAUSE;
    if (e.key === 'r' || e.key === 'R') actions |= ACTION_RESTART;
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', () => { actions |= ACTION_CONFIRM; });

  return {
    /** Current driving input: throttle, brake and steer (-1..1). */
    drive() {
      const throttle = keys.has('arrowup') || keys.has('w');
      const brake = keys.has('arrowdown') || keys.has('s');
      const steer = (keys.has('arrowleft') || keys.has('a') ? -1 : 0) + (keys.has('arrowright') || keys.has('d') ? 1 : 0);
      return { throttle, brake, steer };
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
  };
}
