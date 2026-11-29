// Tumble Yard — the screenshot scenes behind ?shot=cover|stack|collapse|
// sling. Each one builds a real yard from the same presets and rules a
// player uses, then steps the physics forward a fixed number of frames,
// so every screenshot is a genuine render of the game in motion and the
// same seed always gives the same frame.

import { WORLD, MATERIALS, STEP } from './config.js';
import { makeBody, stepWorld } from './engine.js';
import { createWorld, presetTower, presetPyramid, presetBridge, presetTopple, puff } from './world.js';

const IMPACT = { speed: 0 };

function run(world, seconds, drag = null) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    IMPACT.speed = 0;
    stepWorld(world.bodies, STEP, world.gravityScale, world.wind, drag, IMPACT);
  }
}

function dropBall(world, x, y, vx, vy, r, materialName) {
  const body = makeBody('circle', {
    x, y, r, vx, vy,
    material: MATERIALS[materialName],
    materialName,
  });
  world.bodies.push(body);
  return body;
}

// The cover: a tower, a pyramid, and balls raining down mid-flight.
// Only a short run, so the tower is leaning and shedding parts rather
// than a finished heap.
function stageCover(world) {
  presetTower(world, 7);
  presetPyramid(world, 11);
  dropBall(world, 420, 30, 120, 0, 26, 'rubber');
  dropBall(world, 700, 20, -60, 0, 34, 'metal');
  dropBall(world, 560, 10, 30, 0, 44, 'stone');
  run(world, 0.7);
  puff(world, 700, 560, 10, '#ffffff');
  world.score = 250;
  world.mode = 'free';
  return { sling: null };
}

// Stack High: a tall stepped stack climbing past the dashed line, built
// dead straight so it stands; a short settle run only. Five rows is the
// stable height for a stepped stack in this engine — the sixth tips.
function stageStack(world) {
  world.mode = 'stack';
  const cx = WORLD.width / 2;
  const rows = [
    [-60, 0, 60],
    [-60, 0, 60],
    [-30, 30],
    [-30, 30],
    [0],
  ];
  rows.forEach((offsets, row) => {
    for (const dx of offsets) {
      world.bodies.push(makeBody('box', {
        x: cx + dx, y: WORLD.groundY - 29 - row * 58, w: 56, h: 56,
        material: row % 2 === 0 ? MATERIALS.wood : MATERIALS.stone,
        materialName: row % 2 === 0 ? 'wood' : 'stone',
        angle: 0,
      }));
    }
  });
  dropBall(world, cx - 260, WORLD.groundY - 30, 0, 0, 26, 'rubber');
  dropBall(world, cx + 260, WORLD.groundY - 36, 0, 0, 34, 'metal');
  run(world, 1.0);
  world.score = 180;
  world.stackRecord = 280;
  return { sling: null };
}

// Mid-collapse: boulders dropped on the bridge snap its planks loose.
// A short run catches the planks tipping, not yet on the ground.
function stageCollapse(world) {
  presetBridge(world);
  presetPyramid(world, 13);
  dropBall(world, 430, 80, 0, 0, 44, 'stone');
  dropBall(world, 520, 40, -30, 0, 34, 'metal');
  run(world, 1.2);
  puff(world, 470, 480, 12, '#d8c9a8');
  world.score = 120;
  world.mode = 'free';
  return { sling: null };
}

// The slingshot pulled back, trajectory dots arcing toward a pyramid.
function stageSling(world) {
  presetPyramid(world, 17);
  presetTopple(world);
  const sling = { anchorX: 210, anchorY: 520, x: 120, y: 600, aiming: true };
  world.mode = 'free';
  world.score = 90;
  return { sling };
}

/**
 * Build the named scene in a fresh world and return what the renderer
 * needs beyond the world itself. Any other name stages the cover.
 */
export function stageShot(name) {
  const world = createWorld();
  world.cloudTime = 42;
  if (name === 'stack') return { world, ...stageStack(world) };
  if (name === 'collapse') return { world, ...stageCollapse(world) };
  if (name === 'sling') return { world, ...stageSling(world) };
  return { world, ...stageCover(world) };
}
