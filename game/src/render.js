// Tumble Yard — the renderer. One canvas, drawn fresh every frame: sky,
// hills and ground, every body with its material colours and a soft
// shadow, particles, the slingshot band, and the in-world guides (the
// stack line, the wind streaks). The toolbar and HUD live in the DOM.

import { WORLD, PALETTE } from './config.js';
import { boxCorners } from './engine.js';
import { STACK_LINE_Y } from './challenges.js';

export function drawWorld(ctx, world, drag, sling) {
  const w = WORLD.width;
  const h = WORLD.height;
  ctx.save();
  if (world.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawSky(ctx, w, h, world);
  drawGround(ctx, w, h);
  if (world.mode === 'stack') drawStackLine(ctx, w);
  drawBodies(ctx, world);
  drawParticles(ctx, world);
  if (sling && sling.aiming) drawSlingshot(ctx, sling);
  if (drag && drag.body) drawDragLine(ctx, drag);
  ctx.restore();
}

function drawSky(ctx, w, h, world) {
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, PALETTE.skyTop);
  gradient.addColorStop(0.7, PALETTE.skyBottom);
  gradient.addColorStop(1, '#fff3d6');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  // Sun with a soft halo.
  ctx.fillStyle = '#fff7c0';
  ctx.beginPath();
  ctx.arc(1080, 96, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 247, 192, 0.35)';
  ctx.beginPath();
  ctx.arc(1080, 96, 70, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  const t = world.cloudTime ?? 0;
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + t * (8 + i * 3)) % (w + 260)) - 130;
    const cy = 70 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 8, 44, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wind streaks when the wind is up.
  if (world.wind !== 0) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const dir = Math.sign(world.wind);
    for (let i = 0; i < 6; i += 1) {
      const y = 120 + i * 78;
      const x = ((i * 211 + t * 160 * dir) % (w + 200)) - 100;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 70 * dir, y);
      ctx.stroke();
    }
  }

  // Rolling hills behind the yard.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, WORLD.groundY);
  ctx.quadraticCurveTo(320, 520, 640, WORLD.groundY);
  ctx.quadraticCurveTo(960, 560, w, WORLD.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, WORLD.groundY);
  ctx.quadraticCurveTo(420, 590, 860, WORLD.groundY);
  ctx.quadraticCurveTo(1080, 610, w, WORLD.groundY);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx, w, h) {
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, WORLD.groundY, w, h - WORLD.groundY);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, WORLD.groundY, w, 10);
  // Grass tufts along the top edge.
  ctx.strokeStyle = '#5d8a4a';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let x = 14; x < w; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, WORLD.groundY);
    ctx.lineTo(x - 4, WORLD.groundY - 10);
    ctx.moveTo(x + 8, WORLD.groundY);
    ctx.lineTo(x + 12, WORLD.groundY - 9);
    ctx.stroke();
  }
  // A faint build grid, so placing parts precisely is easier.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  for (let x = 80; x < w; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD.groundY);
    ctx.stroke();
  }
  for (let y = 80; y < WORLD.groundY; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

function drawStackLine(ctx, w) {
  ctx.save();
  ctx.setLineDash([14, 10]);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, STACK_LINE_Y);
  ctx.lineTo(w, STACK_LINE_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#7a5c00';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('STACK PAST THIS LINE', 24, STACK_LINE_Y - 12);
  ctx.restore();
}

function drawBodies(ctx, world) {
  for (const body of world.bodies) {
    if (body.isStatic) {
      if (body === world.ground) continue;
      drawBox(ctx, body);
      continue;
    }
    // Soft shadow on the ground.
    const groundGap = WORLD.groundY - (body.y + (body.shape === 'circle' ? body.r : body.h / 2));
    if (groundGap < 220) {
      const alpha = Math.max(0, 0.22 - groundGap * 0.001);
      ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(body.x, WORLD.groundY + 6, (body.shape === 'circle' ? body.r : body.w / 2) * 0.9, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (body.shape === 'circle') drawCircle(ctx, body);
    else drawBox(ctx, body);
    if (body.isStar && body.isTarget) drawStarMark(ctx, body);
  }
}

function drawCircle(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  ctx.fillStyle = body.fill;
  ctx.beginPath();
  ctx.arc(0, 0, body.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = body.edge;
  ctx.stroke();
  // Inner ring + spoke so spin is visible.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, body.r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(body.r * 0.9, 0);
  ctx.stroke();
  ctx.restore();
}

function drawBox(ctx, body) {
  const corners = boxCorners(body);
  ctx.save();
  ctx.fillStyle = body.fill;
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = body.edge;
  ctx.stroke();
  // Plank grain or crate cross, so materials read at a glance.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (body.w > body.h * 2) {
    ctx.moveTo(corners[0].x + 8, (corners[0].y + corners[3].y) / 2);
    ctx.lineTo(corners[1].x - 8, (corners[1].y + corners[2].y) / 2);
  } else {
    ctx.moveTo(corners[0].x, corners[0].y);
    ctx.lineTo(corners[2].x, corners[2].y);
    ctx.moveTo(corners[1].x, corners[1].y);
    ctx.lineTo(corners[3].x, corners[3].y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawStarMark(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  ctx.fillStyle = '#fff3b0';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', 0, 1);
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const alpha = 1 - p.age / p.life;
    ctx.fillStyle = p.color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSlingshot(ctx, sling) {
  const dx = sling.x - sling.anchorX;
  const dy = sling.y - sling.anchorY;
  const pull = Math.hypot(dx, dy);
  if (pull < 8) return;
  // Elastic band from the fork to the pouch.
  ctx.strokeStyle = '#5b3a1e';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sling.anchorX - 14, sling.anchorY - 6);
  ctx.lineTo(sling.x, sling.y);
  ctx.moveTo(sling.anchorX + 14, sling.anchorY - 6);
  ctx.lineTo(sling.x, sling.y);
  ctx.stroke();
  // Dotted flight preview: where the ball will go.
  const power = Math.min(pull, 260);
  const vx = (-dx / pull) * power * 4.2;
  const vy = (-dy / pull) * power * 4.2;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  for (let i = 1; i <= 10; i += 1) {
    const t = i * 0.09;
    const px = sling.anchorX + vx * t;
    const py = sling.anchorY + vy * t + 0.5 * WORLD.gravity * t * t;
    ctx.beginPath();
    ctx.arc(px, py, 5 - i * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // The fork itself.
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(sling.anchorX, sling.anchorY + 26);
  ctx.lineTo(sling.anchorX, sling.anchorY);
  ctx.moveTo(sling.anchorX, sling.anchorY);
  ctx.lineTo(sling.anchorX - 16, sling.anchorY - 14);
  ctx.moveTo(sling.anchorX, sling.anchorY);
  ctx.lineTo(sling.anchorX + 16, sling.anchorY - 14);
  ctx.stroke();
}

function drawDragLine(ctx, drag) {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(drag.body.x, drag.body.y);
  ctx.lineTo(drag.x, drag.y);
  ctx.stroke();
  ctx.setLineDash([]);
}
