// Tumble Yard — the physics engine. A small rigid-body solver written for
// this game: circles and rectangles, gravity, wind, impulse collisions with
// restitution and friction, a mouse spring for dragging, and sleep so a
// settled stack stops jittering. No library: every line here is ours.

import { WORLD } from './config.js';

let nextBodyId = 1;

export function makeBody(shape, options) {
  const material = options.material;
  const body = {
    id: nextBodyId++,
    shape,
    x: options.x,
    y: options.y,
    angle: options.angle ?? 0,
    vx: options.vx ?? 0,
    vy: options.vy ?? 0,
    angVel: options.angVel ?? 0,
    restitution: material.restitution,
    friction: material.friction,
    material: options.materialName,
    fill: material.fill,
    edge: material.edge,
    isStatic: options.isStatic ?? false,
    pinned: false,
    sleeping: false,
    sleepTimer: 0,
    isStar: options.isStar ?? false,
    isTarget: options.isTarget ?? false,
    w: options.w ?? 0,
    h: options.h ?? 0,
    r: options.r ?? 0,
    mass: 0,
    invMass: 0,
    inertia: 0,
    invInertia: 0,
  };
  const area = shape === 'circle'
    ? Math.PI * body.r * body.r
    : body.w * body.h;
  body.mass = area * material.density * 0.001;
  if (body.isStatic) {
    body.invMass = 0;
    body.invInertia = 0;
  } else {
    body.invMass = 1 / body.mass;
    body.inertia = shape === 'circle'
      ? 0.5 * body.mass * body.r * body.r
      : (body.mass * (body.w * body.w + body.h * body.h)) / 12;
    body.invInertia = 1 / body.inertia;
  }
  return body;
}

// Corners of a box in world space, clockwise from top-left.
export function boxCorners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const hw = body.w / 2;
  const hh = body.h / 2;
  const local = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return local.map(([lx, ly]) => ({
    x: body.x + lx * c - ly * s,
    y: body.y + lx * s + ly * c,
  }));
}

function boxAxes(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function projectOnto(points, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const d = p.x * axis.x + p.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function overlap(a, b) {
  return Math.min(a.max, b.max) - Math.max(a.min, b.min);
}

// --- collision tests: each returns {nx, ny, depth, px, py} or null. ---

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const radii = a.r + b.r;
  if (distSq >= radii * radii || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  const depth = radii - dist;
  return { nx: dx / dist, ny: dy / dist, depth, px: a.x + (dx / dist) * (a.r - depth / 2), py: a.y + (dy / dist) * (a.r - depth / 2) };
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const qx = Math.max(-box.w / 2, Math.min(box.w / 2, lx));
  const qy = Math.max(-box.h / 2, Math.min(box.h / 2, ly));
  const ox = lx - qx;
  const oy = ly - qy;
  const distSq = ox * ox + oy * oy;
  if (distSq >= circle.r * circle.r) return null;
  // Circle centre inside the box: push out along the smallest exit.
  if (distSq === 0) {
    const ex = box.w / 2 - Math.abs(lx);
    const ey = box.h / 2 - Math.abs(ly);
    const pushX = ex < ey;
    const localNx = pushX ? Math.sign(lx) || 1 : 0;
    const localNy = pushX ? 0 : Math.sign(ly) || 1;
    const depth = (pushX ? ex : ey) + circle.r;
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    return {
      nx: localNx * wc - localNy * ws,
      ny: localNx * ws + localNy * wc,
      depth,
      px: circle.x,
      py: circle.y,
    };
  }
  const dist = Math.sqrt(distSq);
  const depth = circle.r - dist;
  const localNx = ox / dist;
  const localNy = oy / dist;
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  const nx = localNx * wc - localNy * ws;
  const ny = localNx * ws + localNy * wc;
  return {
    nx, ny, depth,
    px: box.x + (qx * wc - qy * ws),
    py: box.y + (qx * ws + qy * wc),
  };
}

function collideBoxBox(a, b) {
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectOnto(cornersA, axis);
    const pb = projectOnto(cornersB, axis);
    const depth = overlap(pa, pb);
    if (depth <= 0) return null;
    if (depth < bestDepth) {
      bestDepth = depth;
      bestAxis = axis;
    }
  }
  // Face the normal from A toward B.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * bestAxis.x + dy * bestAxis.y < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  }
  // Contact point: the average of every corner of either box that lies
  // inside the other one — for a flat landing that is the middle of the
  // touching edge, so the impulse has no lever arm and adds no spin.
  const inside = (point, box) => {
    const c = Math.cos(-box.angle);
    const s = Math.sin(-box.angle);
    const dx = point.x - box.x;
    const dy = point.y - box.y;
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    return Math.abs(lx) <= box.w / 2 + 1 && Math.abs(ly) <= box.h / 2 + 1;
  };
  const contacts = [];
  for (const p of cornersB) if (inside(p, a)) contacts.push(p);
  for (const p of cornersA) if (inside(p, b)) contacts.push(p);
  let px;
  let py;
  if (contacts.length > 0) {
    px = contacts.reduce((sum, p) => sum + p.x, 0) / contacts.length;
    py = contacts.reduce((sum, p) => sum + p.y, 0) / contacts.length;
  } else {
    // No corner inside the other (edge crossing): the vertex of B deepest
    // into A is the best single point.
    let deepB = cornersB[0];
    let bestScore = -Infinity;
    for (const p of cornersB) {
      const score = (p.x - b.x) * -bestAxis.x + (p.y - b.y) * -bestAxis.y;
      if (score > bestScore) {
        bestScore = score;
        deepB = p;
      }
    }
    px = deepB.x;
    py = deepB.y;
  }
  return { nx: bestAxis.x, ny: bestAxis.y, depth: bestDepth, px, py };
}

export function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') {
    const hit = collideCircleBox(a, b);
    return hit ? { ...hit, nx: -hit.nx, ny: -hit.ny } : null;
  }
  if (a.shape === 'box' && b.shape === 'circle') return collideCircleBox(b, a);
  return collideBoxBox(a, b);
}

function velocityAt(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return {
    x: body.vx - body.angVel * ry,
    y: body.vy + body.angVel * rx,
  };
}

function applyImpulse(body, impulseX, impulseY, px, py) {
  if (body.isStatic || body.invMass === 0) return;
  body.vx += impulseX * body.invMass;
  body.vy += impulseY * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angVel += body.invInertia * (rx * impulseY - ry * impulseX);
}

function resolveCollision(a, b, hit, impactOut) {
  const totalInvMass = a.invMass + b.invMass;
  if (totalInvMass === 0) return;
  const va = velocityAt(a, hit.px, hit.py);
  const vb = velocityAt(b, hit.px, hit.py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const velAlongNormal = rvx * hit.nx + rvy * hit.ny;
  const impactSpeed = -velAlongNormal;
  // Restitution only for a real hit: below the threshold a resting contact
  // is inelastic, or the stack micro-bounces forever and never sleeps.
  const restitution = impactSpeed > 80 ? Math.min(a.restitution, b.restitution) : 0;
  if (impactSpeed > 60 && impactOut) impactOut.speed = Math.max(impactOut.speed, impactSpeed);

  // Positional correction first, so resting contacts do not sink.
  const slop = 0.5;
  const correction = Math.max(hit.depth - slop, 0) * 0.6 / totalInvMass;
  const cx = hit.nx * correction;
  const cy = hit.ny * correction;
  if (!a.isStatic) { a.x -= cx * a.invMass; a.y -= cy * a.invMass; }
  if (!b.isStatic) { b.x += cx * b.invMass; b.y += cy * b.invMass; }

  if (velAlongNormal >= 0) return;
  const raX = hit.px - a.x;
  const raY = hit.py - a.y;
  const rbX = hit.px - b.x;
  const rbY = hit.py - b.y;
  const raCross = raX * hit.ny - raY * hit.nx;
  const rbCross = rbX * hit.ny - rbY * hit.nx;
  const denom = totalInvMass + raCross * raCross * a.invInertia + rbCross * rbCross * b.invInertia;
  const jn = (-(1 + restitution) * velAlongNormal) / denom;
  const impulseX = hit.nx * jn;
  const impulseY = hit.ny * jn;
  applyImpulse(a, -impulseX, -impulseY, hit.px, hit.py);
  applyImpulse(b, impulseX, impulseY, hit.px, hit.py);

  // Friction along the tangent.
  const tx = -hit.ny;
  const ty = hit.nx;
  const velAlongTangent = rvx * tx + rvy * ty;
  const friction = Math.sqrt(a.friction * b.friction);
  const jt = (-velAlongTangent / denom) * friction;
  const clamped = Math.max(-Math.abs(jn) * 0.9, Math.min(Math.abs(jn) * 0.9, jt));
  applyImpulse(a, -tx * clamped, -ty * clamped, hit.px, hit.py);
  applyImpulse(b, tx * clamped, ty * clamped, hit.px, hit.py);
}

// One fixed step of the world. `drag` is the mouse spring, `wind` the
// sideways force; `impact` collects the hardest hit this step for sound.
export function stepWorld(bodies, dt, gravityScale, windForce, drag, impact) {
  const g = WORLD.gravity * gravityScale;
  for (const body of bodies) {
    if (body.isStatic || body.sleeping) continue;
    body.vy += g * dt;
    body.vx += windForce * body.invMass * dt * 60;
    // A little air drag keeps wild spins from lasting forever.
    body.vx *= 0.999;
    body.angVel *= 0.995;
  }
  if (drag && drag.body && !drag.body.isStatic) {
    const body = drag.body;
    body.sleeping = false;
    const rx = drag.localX;
    const ry = drag.localY;
    const px = body.x + rx * Math.cos(body.angle) - ry * Math.sin(body.angle);
    const py = body.y + rx * Math.sin(body.angle) + ry * Math.cos(body.angle);
    // Direct velocity control, not a soft spring: the grabbed point chases
    // the cursor fast enough to beat ground friction, and the body keeps
    // its velocity on release, so flinging works.
    const clampSpeed = (v) => Math.max(-1200, Math.min(1200, v));
    body.vx = clampSpeed((drag.x - px) * 12);
    body.vy = clampSpeed((drag.y - py) * 12);
    body.angVel *= 0.8;
  }
  for (const body of bodies) {
    if (body.isStatic || body.sleeping) continue;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.angVel * dt;
  }
  // Eight solver passes: an impulse only travels one link of a stack per
  // pass, so a tall stack needs several passes before the ground's zero
  // velocity reaches the top box — with two passes a tall stack sinks.
  for (let pass = 0; pass < 8; pass += 1) {
    for (let i = 0; i < bodies.length; i += 1) {
      for (let j = i + 1; j < bodies.length; j += 1) {
        const a = bodies[i];
        const b = bodies[j];
        if (a.invMass === 0 && b.invMass === 0) continue;
        if (a.sleeping && b.sleeping) continue;
        const hit = collide(a, b);
        if (!hit) continue;
        if (a.sleeping) a.sleeping = false;
        if (b.sleeping) b.sleeping = false;
        resolveCollision(a, b, hit, impact);
      }
    }
  }
  // Sleep: a body barely moving on solid ground dozes off. A slow body
  // also loses a little energy each step, or resting contacts jitter
  // forever on the energy the solver feeds back in.
  for (const body of bodies) {
    if (body.isStatic) continue;
    const speed = Math.hypot(body.vx, body.vy);
    if (speed < 40 && Math.abs(body.angVel) < 1) {
      body.vx *= 0.86;
      body.vy *= 0.86;
      body.angVel *= 0.86;
    }
    if (speed < 9 && Math.abs(body.angVel) < 0.08) {
      body.sleepTimer += 1;
      if (body.sleepTimer > 50) {
        body.sleeping = true;
        body.vx = 0;
        body.vy = 0;
        body.angVel = 0;
      }
    } else {
      body.sleepTimer = 0;
    }
  }
}

export function wakeBody(body) {
  body.sleeping = false;
  body.sleepTimer = 0;
}
