// Tumble Yard — goals and scoring. Free Play has no goal; Topple Stars
// pays for every star crate knocked off its platform; Stack High pays for
// the tallest pile the player builds past the dashed line.

import { WORLD } from './config.js';
import { burst, setMessage } from './world.js';

export const STACK_LINE_Y = 400;

// A star counts as knocked when it has fallen well below its platform and
// is no longer resting on it.
export function updateTopple(world) {
  if (world.mode !== 'topple') return;
  for (const body of world.bodies) {
    if (!body.isStar || !body.isTarget) continue;
    if (body.y > 520 && !body.counted) {
      body.counted = true;
      body.isTarget = false;
      world.starsKnocked += 1;
      world.score += 100;
      burst(world, body.x, body.y);
      setMessage(world, `Star down! ${world.starsKnocked} of ${world.starsTotal} — +100`);
      if (world.starsKnocked >= world.starsTotal) {
        world.score += 150;
        setMessage(world, 'All stars down! Bonus +150 — you cleared the yard!', 4);
      }
    }
  }
}

// The stack height is the highest dynamic body that is roughly settled;
// crossing the line banks points once per new record height.
export function updateStack(world) {
  if (world.mode !== 'stack') return;
  let top = WORLD.groundY;
  for (const body of world.bodies) {
    if (body.isStatic) continue;
    const bodyTop = body.shape === 'circle' ? body.y - body.r : body.y - body.h / 2;
    if (bodyTop < top) top = bodyTop;
  }
  const height = WORLD.groundY - top;
  if (height > world.stackRecord + 12) {
    const gained = Math.floor((height - world.stackRecord) / 10) * 5;
    world.stackRecord = height;
    world.score += gained;
    if (top < STACK_LINE_Y && !world.lineCrossed) {
      world.lineCrossed = true;
      world.score += 200;
      setMessage(world, 'Past the line! +200 — now build even higher!', 4);
    }
  }
}

export function resetChallenge(world) {
  world.starsKnocked = 0;
  world.stackRecord = 0;
  world.lineCrossed = false;
  world.score = 0;
  for (const body of world.bodies) {
    body.counted = false;
    if (body.isStar) body.isTarget = true;
  }
}

// A body that fell asleep counts as settled; the yard is "calm" when every
// dynamic body is asleep or barely moving — used for the calm indicator.
export function yardIsCalm(world) {
  for (const body of world.bodies) {
    if (body.isStatic) continue;
    if (!body.sleeping && Math.hypot(body.vx, body.vy) > 25) return false;
  }
  return true;
}
