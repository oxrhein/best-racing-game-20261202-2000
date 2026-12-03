// Keyboard and mouse: arrows/WASD to drive, Space to drift, Shift for
// nitro boost, Enter to confirm, Esc to pause, M to mute.

export const KEY_UP = ['ArrowUp', 'KeyW'];
export const KEY_DOWN = ['ArrowDown', 'KeyS'];
export const KEY_LEFT = ['ArrowLeft', 'KeyA'];
export const KEY_RIGHT = ['ArrowRight', 'KeyD'];

/** Fresh input state, attached to the window by main.js. */
export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false, down: false },
    muted: false,
  };
}

/** Wire the listeners; returns a detach function. */
export function attachInput(input) {
  const down = (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    input.keys.add(event.code);
    input.pressed.add(event.code);
  };
  const up = (event) => {
    input.keys.delete(event.code);
  };
  const blur = () => {
    input.keys.clear();
  };
  const mouseMove = (event) => {
    input.mouse.x = event.clientX;
    input.mouse.y = event.clientY;
  };
  const mouseDown = (event) => {
    input.mouse.x = event.clientX;
    input.mouse.y = event.clientY;
    input.mouse.down = true;
    input.mouse.clicked = true;
  };
  const mouseUp = () => {
    input.mouse.down = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  window.addEventListener('mousemove', mouseMove);
  window.addEventListener('mousedown', mouseDown);
  window.addEventListener('mouseup', mouseUp);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', blur);
    window.removeEventListener('mousemove', mouseMove);
    window.removeEventListener('mousedown', mouseDown);
    window.removeEventListener('mouseup', mouseUp);
  };
}

/** True while any of the codes is held. */
export function held(input, codes) {
  return codes.some((c) => input.keys.has(c));
}

/** True only on the frame the key went down (consumed by endFrame). */
export function wasPressed(input, code) {
  return input.pressed.has(code);
}

/** Driving control for this frame, from the keys held. */
export function drivingControl(input) {
  const throttle = held(input, KEY_UP) ? 1 : 0;
  const brake = held(input, KEY_DOWN) ? 1 : 0;
  const left = held(input, KEY_LEFT) ? 1 : 0;
  const right = held(input, KEY_RIGHT) ? 1 : 0;
  return {
    throttle,
    brake,
    steer: right - left,
    drift: input.keys.has('Space'),
    boost: input.keys.has('ShiftLeft') || input.keys.has('ShiftRight'),
  };
}

/** Clear the per-frame pressed set and click flag. */
export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
