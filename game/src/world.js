// Tumble Yard — the world: what lives in the yard, how parts are spawned,
// and the preset builds (tower, pyramid, bridge, domino run) the toolbar
// drops in with one click. The engine owns motion; this file owns content.

import { WORLD, MATERIALS, mulberry32 } from './config.js';
import { makeBody } from './engine.js';

export function createWorld() {
  const world = {
    bodies: [],
    particles: [],
    wind: 0,
    windName: 'Calm',
    gravityScale: 1,
    gravityName: 'Earth',
    score: 0,
    best: 0,
    mode: 'free',
    paused: false,
    starsKnocked: 0,
    starsTotal: 3,
    stackRecord: 0,
    message: '',
    messageTimer: 0,
    slingAnchor: null,
    slingBall: null,
    shake: 0,
  };
  addStaticBounds(world);
  return world;
}

function addStaticBounds(world) {
  const ground = makeBody('box', {
    x: WORLD.width / 2,
    y: WORLD.groundY + WORLD.wallThickness / 2,
    w: WORLD.width + 200,
    h: WORLD.wallThickness,
    material: MATERIALS.stone,
    materialName: 'stone',
    isStatic: true,
  });
  const leftWall = makeBody('box', {
    x: -WORLD.wallThickness / 2,
    y: WORLD.height / 2,
    w: WORLD.wallThickness,
    h: WORLD.height * 2,
    material: MATERIALS.stone,
    materialName: 'stone',
    isStatic: true,
  });
  const rightWall = makeBody('box', {
    x: WORLD.width + WORLD.wallThickness / 2,
    y: WORLD.height / 2,
    w: WORLD.wallThickness,
    h: WORLD.height * 2,
    material: MATERIALS.stone,
    materialName: 'stone',
    isStatic: true,
  });
  world.bodies.push(ground, leftWall, rightWall);
  world.ground = ground;
}

export function clearDynamic(world) {
  world.bodies = world.bodies.filter((b) => b.isStatic);
  world.particles = [];
  world.score = 0;
  world.starsKnocked = 0;
  world.stackRecord = 0;
  world.slingAnchor = null;
  world.slingBall = null;
  world.message = '';
}

export function spawnPart(world, tool, x, y) {
  if (world.bodies.filter((b) => !b.isStatic).length >= WORLD.maxBodies) {
    setMessage(world, 'The yard is full — erase something first!');
    return null;
  }
  const material = MATERIALS[tool.material];
  const body = makeBody(tool.shape, {
    x: Math.max(40, Math.min(WORLD.width - 40, x)),
    y: Math.max(40, Math.min(WORLD.groundY - 60, y)),
    w: tool.w,
    h: tool.h,
    r: tool.r,
    material,
    materialName: tool.material,
    angle: (Math.random() - 0.5) * 0.2,
  });
  world.bodies.push(body);
  puff(world, x, y, 6, '#ffffff');
  return body;
}

export function spawnStarCrate(world, x, y) {
  const body = makeBody('box', {
    x, y, w: 54, h: 54,
    material: MATERIALS.star,
    materialName: 'star',
    isStar: true,
    isTarget: true,
  });
  world.bodies.push(body);
  return body;
}

export function spawnPlatform(world, x, y, w) {
  const body = makeBody('box', {
    x, y, w, h: 18,
    material: MATERIALS.metal,
    materialName: 'metal',
    isStatic: true,
  });
  world.bodies.push(body);
  return body;
}

// --- preset builds -------------------------------------------------------

export function presetTower(world, seed = 7) {
  const rand = mulberry32(seed);
  const cx = WORLD.width / 2 - 160;
  let y = WORLD.groundY;
  for (let row = 0; row < 5; row += 1) {
    const count = 3 - Math.min(2, Math.floor(row / 2));
    const w = 58;
    for (let i = 0; i < count; i += 1) {
      const x = cx + (i - (count - 1) / 2) * (w + 4) + (rand() - 0.5) * 4;
      y = WORLD.groundY - 29 - row * 60;
      world.bodies.push(makeBody('box', {
        x, y, w, h: 56,
        material: MATERIALS.wood, materialName: 'wood',
        angle: (rand() - 0.5) * 0.04,
      }));
    }
    if (row % 2 === 1) {
      world.bodies.push(makeBody('box', {
        x: cx, y: WORLD.groundY - 29 - row * 60 - 36, w: 190, h: 16,
        material: MATERIALS.wood, materialName: 'wood',
      }));
    }
  }
  // A heavy boulder perched on top, ready to roll off.
  world.bodies.push(makeBody('circle', {
    x: cx, y: WORLD.groundY - 29 - 5 * 60 - 60, r: 40,
    material: MATERIALS.stone, materialName: 'stone',
  }));
}

export function presetPyramid(world, seed = 11) {
  const rand = mulberry32(seed);
  const cx = WORLD.width / 2 + 220;
  const rows = 5;
  for (let row = 0; row < rows; row += 1) {
    const count = rows - row;
    for (let i = 0; i < count; i += 1) {
      const x = cx + (i - (count - 1) / 2) * 60 + (rand() - 0.5) * 3;
      const y = WORLD.groundY - 29 - row * 58;
      world.bodies.push(makeBody('box', {
        x, y, w: 56, h: 56,
        material: row % 2 === 0 ? MATERIALS.wood : MATERIALS.stone,
        materialName: row % 2 === 0 ? 'wood' : 'stone',
      }));
    }
  }
}

export function presetBridge(world) {
  const startX = 260;
  const gapY = WORLD.groundY - 150;
  // Two stone pillars with a gap between them.
  for (const px of [startX - 30, startX + 460]) {
    for (let i = 0; i < 3; i += 1) {
      world.bodies.push(makeBody('box', {
        x: px, y: WORLD.groundY - 29 - i * 58, w: 56, h: 56,
        material: MATERIALS.stone, materialName: 'stone',
      }));
    }
  }
  // Planks laid across the gap, resting on the pillars.
  for (let i = 0; i < 3; i += 1) {
    world.bodies.push(makeBody('box', {
      x: startX + 60 + i * 150, y: gapY - 8, w: 160, h: 16,
      material: MATERIALS.wood, materialName: 'wood',
    }));
  }
  // A wheel parked on the bridge, ready to roll.
  world.bodies.push(makeBody('circle', {
    x: startX + 60, y: gapY - 46, r: 32,
    material: MATERIALS.metal, materialName: 'metal',
  }));
}

export function presetDomino(world, seed = 5) {
  const rand = mulberry32(seed);
  const startX = 180;
  for (let i = 0; i < 12; i += 1) {
    const x = startX + i * 62;
    world.bodies.push(makeBody('box', {
      x, y: WORLD.groundY - 45, w: 16, h: 90,
      material: i % 3 === 0 ? MATERIALS.rubber : MATERIALS.wood,
      materialName: i % 3 === 0 ? 'rubber' : 'wood',
      angle: (rand() - 0.5) * 0.03,
    }));
  }
  // The push ball at the head of the run.
  world.bodies.push(makeBody('circle', {
    x: startX - 70, y: WORLD.groundY - 30, r: 28,
    material: MATERIALS.rubber, materialName: 'rubber',
    vx: 260,
  }));
}

export function presetTopple(world) {
  // A platform high on the right, three star crates on it, a tower below.
  spawnPlatform(world, WORLD.width - 260, 300, 320);
  for (let i = 0; i < 3; i += 1) {
    spawnStarCrate(world, WORLD.width - 360 + i * 100, 300 - 36);
  }
  presetTower(world, 21);
  world.starsTotal = 3;
  world.starsKnocked = 0;
}

// --- particles -----------------------------------------------------------

export function puff(world, x, y, count, color) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 120;
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      life: 0.5 + Math.random() * 0.4,
      age: 0,
      size: 3 + Math.random() * 5,
      color,
    });
  }
}

export function burst(world, x, y) {
  for (let i = 0; i < 18; i += 1) {
    const angle = (i / 18) * Math.PI * 2;
    const speed = 120 + Math.random() * 160;
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.7,
      age: 0,
      size: 4 + Math.random() * 4,
      color: i % 2 === 0 ? '#ffd23f' : '#ffffff',
    });
  }
}

export function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    p.vx *= 0.98;
  }
  world.particles = world.particles.filter((p) => p.age < p.life);
}

export function setMessage(world, text, seconds = 2.5) {
  world.message = text;
  world.messageTimer = seconds;
}
