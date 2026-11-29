// Tumble Yard — input: mouse and keyboard. The toolbar buttons live in
// the DOM; this file turns pointer moves on the canvas into the active
// tool's action: spawn, grab with a spring, pin, erase, or slingshot.

import { TOOLS, WORLD } from './config.js';
import { wakeBody } from './engine.js';
import { spawnPart, puff, setMessage } from './world.js';

export function createInput(world, canvas, hooks) {
  const input = {
    tool: TOOLS[0],
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    drag: null,
    sling: null,
    hoverBody: null,
  };

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * WORLD.width,
      y: ((event.clientY - rect.top) / rect.height) * WORLD.height,
    };
  }

  function pickBody(x, y) {
    for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
      const body = world.bodies[i];
      if (body.isStatic) continue;
      if (body.shape === 'circle') {
        if (Math.hypot(x - body.x, y - body.y) <= body.r + 6) return body;
      } else {
        const c = Math.cos(-body.angle);
        const s = Math.sin(-body.angle);
        const dx = x - body.x;
        const dy = y - body.y;
        const lx = dx * c - dy * s;
        const ly = dx * s + dy * c;
        if (Math.abs(lx) <= body.w / 2 + 4 && Math.abs(ly) <= body.h / 2 + 4) return body;
      }
    }
    return null;
  }

  function onDown(event) {
    const { x, y } = toWorld(event);
    input.mouseX = x;
    input.mouseY = y;
    input.mouseDown = true;
    const tool = input.tool;
    if (tool.kind === 'spawn') {
      const body = spawnPart(world, tool, x, y);
      if (body) hooks.onSpawn?.(body);
      return;
    }
    if (tool.kind === 'sling') {
      input.sling = { anchorX: x, anchorY: y, x, y, aiming: true };
      return;
    }
    const body = pickBody(x, y);
    if (!body) return;
    if (tool.kind === 'erase') {
      world.bodies = world.bodies.filter((b) => b !== body);
      puff(world, body.x, body.y, 10, body.fill);
      hooks.onErase?.(body);
      return;
    }
    if (tool.kind === 'pin') {
      body.pinned = !body.pinned;
      body.isStatic = body.pinned;
      body.vx = 0;
      body.vy = 0;
      body.angVel = 0;
      if (body.pinned) {
        body.invMass = 0;
        body.invInertia = 0;
      } else {
        const area = body.shape === 'circle' ? Math.PI * body.r * body.r : body.w * body.h;
        body.mass = area * (body.material === 'stone' ? 2.2 : body.material === 'metal' ? 3.0 : 1.0) * 0.001;
        body.invMass = 1 / body.mass;
        body.inertia = body.shape === 'circle'
          ? 0.5 * body.mass * body.r * body.r
          : (body.mass * (body.w * body.w + body.h * body.h)) / 12;
        body.invInertia = 1 / body.inertia;
        wakeBody(body);
      }
      setMessage(world, body.pinned ? 'Pinned in place — click again to free it.' : 'Freed! Gravity has it again.');
      return;
    }
    // Grab: a spring from the cursor to the grabbed point on the body.
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const dx = x - body.x;
    const dy = y - body.y;
    input.drag = {
      body,
      localX: dx * c - dy * s,
      localY: dx * s + dy * c,
      x, y,
    };
    wakeBody(body);
  }

  function onMove(event) {
    const { x, y } = toWorld(event);
    input.mouseX = x;
    input.mouseY = y;
    if (input.drag) {
      input.drag.x = x;
      input.drag.y = y;
    }
    if (input.sling) {
      input.sling.x = x;
      input.sling.y = y;
    }
    input.hoverBody = pickBody(x, y);
  }

  function onUp(event) {
    const { x, y } = toWorld(event);
    if (input.sling) {
      const sling = input.sling;
      const dx = sling.x - sling.anchorX;
      const dy = sling.y - sling.anchorY;
      const pull = Math.hypot(dx, dy);
      if (pull > 24) {
        const power = Math.min(pull, 260);
        const body = spawnPart(world, TOOLS[0], sling.anchorX, sling.anchorY);
        if (body) {
          body.vx = (-dx / pull) * power * 4.2;
          body.vy = (-dy / pull) * power * 4.2;
          hooks.onLaunch?.(body, power);
        }
      }
      input.sling = null;
    }
    input.drag = null;
    input.mouseDown = false;
  }

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    const tool = TOOLS.find((t) => t.key === event.key);
    if (tool) {
      input.tool = tool;
      hooks.onToolChange?.(tool);
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      hooks.onTogglePause?.();
    } else if (event.key === 'r' || event.key === 'R') {
      hooks.onReset?.();
    } else if (event.key === 'c' || event.key === 'C') {
      hooks.onClear?.();
    }
  });

  return input;
}

export function selectTool(input, tool, onChange) {
  input.tool = tool;
  input.drag = null;
  input.sling = null;
  onChange?.(tool);
}
