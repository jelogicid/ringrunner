// Keyboard and optional mouse-yoke input controller.

export function createInput(canvas, handlers) {
  const keys = new Set();
  const mouse = { active: false, nx: 0, ny: 0 };

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (!keys.has(code)) {
      keys.add(code);
      if (handlers.onKeyPress) handlers.onKeyPress(code);
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * 1280;
    const cy = ((e.clientY - rect.top) / rect.height) * 720;
    if (handlers.onClick) handlers.onClick(cx, cy);
    mouse.active = true;
    updateMouse(e);
  });

  window.addEventListener('mouseup', () => {
    mouse.active = false;
    mouse.nx = 0;
    mouse.ny = 0;
  });

  canvas.addEventListener('mousemove', (e) => {
    if (mouse.active) updateMouse(e);
  });

  function updateMouse(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
    mouse.ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
  }

  return function readInput() {
    let pitch = 0;
    let roll = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) pitch -= 1; // nose down / dive
    if (keys.has('KeyS') || keys.has('ArrowDown')) pitch += 1; // nose up / climb
    if (keys.has('KeyA') || keys.has('ArrowLeft')) roll -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) roll += 1;

    if (mouse.active && pitch === 0 && roll === 0) {
      roll = mouse.nx;
      pitch = mouse.ny;
    }

    const throttleUp = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal') || keys.has('KeyE');
    const throttleDown = keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus') || keys.has('KeyQ');

    return { pitch, roll, throttleUp, throttleDown };
  };
}
