// Keyboard and mouse, read as actions. Movement is WASD or arrows; X or K passes,
// C, L or Space shoots, Shift sprints, P or Escape pauses, Enter confirms. The
// mouse aims: a click passes toward the click point, a right-click shoots toward it,
// and moving the mouse steers the aim while the ball is at the player's feet.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, active: false, down: false, rightDown: false };
  let passAim = null; // {x, y} in logical pitch coordinates, set by a click
  let shootAim = null;

  function key(e) {
    // Lowercase everything: 'Enter', 'Escape', 'Shift' and 'ArrowUp' all arrive
    // capitalised, and the checks below compare lowercase names.
    return e.key.toLowerCase();
  }

  function onKeyDown(e) {
    const k = key(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === 'enter') actions |= ACTION_CONFIRM;
    if (k === 'p' || k === 'escape') actions |= ACTION_PAUSE;
    if (k === 'x' || k === 'k') actions |= ACTION_PASS;
    if (k === 'c' || k === 'l' || k === ' ') actions |= ACTION_SHOOT;
  }

  function onKeyUp(e) {
    keys.delete(key(e));
  }

  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 1280,
      y: ((e.clientY - r.top) / r.height) * 720,
    };
  }

  function onMouseMove(e) {
    mouse = { ...toLogical(e), active: true, down: mouse.down, rightDown: mouse.rightDown };
  }

  function onMouseDown(e) {
    const p = toLogical(e);
    mouse = { ...p, active: true, down: true, rightDown: e.button === 2 };
    if (e.button === 2) {
      shootAim = p;
      actions |= ACTION_SHOOT;
    } else {
      passAim = p;
      actions |= ACTION_PASS;
    }
    e.preventDefault();
  }

  function onMouseUp() {
    mouse = { ...mouse, down: false, rightDown: false };
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    sprinting() {
      return keys.has('shift');
    },
    mouse() {
      return mouse;
    },
    takePassAim() {
      const aim = passAim;
      passAim = null;
      return aim;
    },
    takeShootAim() {
      const aim = shootAim;
      shootAim = null;
      return aim;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
