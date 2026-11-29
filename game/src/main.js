// Tumble Yard — bootstrap and game loop. Wires the DOM toolbar and HUD
// to the world, runs the fixed-step simulation, and renders every frame.
// With ?shot=cover|stack|collapse|sling it stages one deterministic
// screenshot scene instead of the interactive game.

import { WORLD, STEP, TOOLS, MODES, GRAVITY_LEVELS, WIND_LEVELS } from './config.js';
import { stepWorld } from './engine.js';
import {
  createWorld, clearDynamic, presetTower, presetPyramid, presetBridge,
  presetDomino, presetTopple, stepParticles, setMessage,
} from './world.js';
import { updateTopple, updateStack, resetChallenge } from './challenges.js';
import { drawWorld } from './render.js';
import { createInput, selectTool } from './input.js';
import { playThud, playStar, playClick, playLaunch, unlockAudio, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

const toolbarEl = document.getElementById('toolbar');
const modeEl = document.getElementById('modes');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const hintEl = document.getElementById('hint');
const messageEl = document.getElementById('message');
const gravityEl = document.getElementById('gravity');
const windEl = document.getElementById('wind');
const statusEl = document.getElementById('status');

let world;
let input;
let stagedSling = null;
let gravityIndex = 1;
let windIndex = 0;
let lastTime = 0;
let accumulator = 0;
let starsSeen = 0;
const impact = { speed: 0 };

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = WORLD.width * dpr;
  canvas.height = WORLD.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function buildToolbar() {
  for (const tool of TOOLS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tool';
    button.dataset.tool = tool.id;
    button.textContent = `${tool.name} (${tool.key})`;
    button.addEventListener('click', () => {
      selectTool(input, tool, onToolChange);
      unlockAudio();
      playClick();
    });
    toolbarEl.appendChild(button);
  }
  const presets = [
    ['Tower', () => presetTower(world, 7)],
    ['Pyramid', () => presetPyramid(world, 11)],
    ['Bridge', () => presetBridge(world)],
    ['Dominoes', () => presetDomino(world, 5)],
  ];
  for (const [name, build] of presets) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tool preset';
    button.textContent = `+ ${name}`;
    button.addEventListener('click', () => {
      build();
      playClick();
      setMessage(world, `${name} built — now knock it down!`);
    });
    toolbarEl.appendChild(button);
  }
  const clearButton = document.createElement('button');
  clearButton.type = 'button';
  clearButton.className = 'tool danger';
  clearButton.id = 'clear';
  clearButton.textContent = 'Clear (C)';
  clearButton.addEventListener('click', () => {
    clearDynamic(world);
    resetChallenge(world);
    setMessage(world, 'Yard cleared — fresh ground to build on.');
  });
  toolbarEl.appendChild(clearButton);
}

function buildModes() {
  for (const mode of MODES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mode';
    button.dataset.mode = mode.id;
    button.textContent = mode.name;
    button.addEventListener('click', () => setMode(mode.id));
    modeEl.appendChild(button);
  }
}

function setMode(modeId) {
  const mode = MODES.find((m) => m.id === modeId);
  if (!mode) return;
  clearDynamic(world);
  resetChallenge(world);
  world.mode = modeId;
  if (modeId === 'topple') presetTopple(world);
  if (modeId === 'stack') presetPyramid(world, 11);
  hintEl.textContent = mode.hint;
  document.querySelectorAll('.mode').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === modeId);
  });
  setMessage(world, `${mode.name}: ${mode.hint}`, 3);
  playClick();
}

function onToolChange(tool) {
  document.querySelectorAll('.tool').forEach((b) => {
    b.classList.toggle('active', b.dataset.tool === tool.id);
  });
}

function refreshHud() {
  scoreEl.textContent = `Score ${world.score}`;
  bestEl.textContent = `Best ${world.best}`;
  gravityEl.textContent = `Gravity: ${world.gravityName}`;
  windEl.textContent = `Wind: ${world.windName}`;
  if (world.mode === 'topple') {
    hintEl.textContent = `Stars down: ${world.starsKnocked} / ${world.starsTotal}`;
  }
  messageEl.textContent = world.messageTimer > 0 ? world.message : '';
  messageEl.style.opacity = world.messageTimer > 0 ? '1' : '0';
  statusEl.textContent = `Tumble Yard, ${world.mode} mode, score ${world.score}, ${world.bodies.length} parts in the yard.`;
}

function frame(time) {
  const dt = Math.min((time - lastTime) / 1000, 0.1);
  lastTime = time;
  world.cloudTime = (world.cloudTime ?? 0) + dt;
  if (!world.paused) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      impact.speed = 0;
      stepWorld(world.bodies, STEP, world.gravityScale, world.wind, input.drag, impact);
      stepParticles(world, STEP);
      if (impact.speed > 240) {
        playThud(impact.speed);
        world.shake = Math.min(9, impact.speed * 0.012);
      }
      updateTopple(world);
      if (world.starsKnocked > starsSeen) {
        starsSeen = world.starsKnocked;
        playStar();
      }
      updateStack(world);
      if (world.score > world.best) world.best = world.score;
      if (world.messageTimer > 0) world.messageTimer -= STEP;
      world.shake *= 0.92;
    }
  }
  drawWorld(ctx, world, input.drag, input.sling ?? stagedSling);
  refreshHud();
  requestAnimationFrame(frame);
}

function startInteractive() {
  world = createWorld();
  world.cloudTime = 0;
  input = createInput(world, canvas, {
    onSpawn: () => playClick(),
    onErase: () => playClick(),
    onLaunch: () => playLaunch(),
    onToolChange,
    onTogglePause: () => {
      world.paused = !world.paused;
      setMessage(world, world.paused ? 'Paused — press Space to resume.' : 'Back to the chaos!');
    },
    onReset: () => setMode(world.mode),
    onClear: () => document.getElementById('clear')?.click(),
  });
  buildToolbar();
  buildModes();
  onToolChange(input.tool);
  document.querySelectorAll('.mode').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === 'free');
  });
  gravityEl.addEventListener('click', () => {
    gravityIndex = (gravityIndex + 1) % GRAVITY_LEVELS.length;
    world.gravityScale = GRAVITY_LEVELS[gravityIndex].scale;
    world.gravityName = GRAVITY_LEVELS[gravityIndex].name;
    setMessage(world, `Gravity: ${world.gravityName}`);
    playClick();
  });
  windEl.addEventListener('click', () => {
    windIndex = (windIndex + 1) % WIND_LEVELS.length;
    world.wind = WIND_LEVELS[windIndex].force * (Math.random() < 0.5 ? -1 : 1);
    if (windIndex === 0) world.wind = 0;
    world.windName = WIND_LEVELS[windIndex].name;
    setMessage(world, `Wind: ${world.windName} — watch light parts drift!`);
    playClick();
  });
  document.getElementById('mute').addEventListener('click', (event) => {
    const isMuted = toggleMute();
    event.target.textContent = isMuted ? 'Sound: Off' : 'Sound: On';
  });
  document.getElementById('pause').addEventListener('click', () => {
    world.paused = !world.paused;
  });
  // A starter yard so the first screen is never empty.
  presetTower(world, 7);
  presetPyramid(world, 11);
  hintEl.textContent = MODES[0].hint;
  setMessage(world, 'Welcome to Tumble Yard! Pick a part, click to drop it.', 4);
  // Exposed for automated play-testing only.
  window.__yard = { world, input, TOOLS, MODES };
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  requestAnimationFrame((t) => {
    lastTime = t;
    requestAnimationFrame(frame);
  });
}

function startShot() {
  const staged = stageShot(shotName);
  world = staged.world;
  stagedSling = staged.sling;
  input = { drag: null, sling: null, tool: TOOLS[0] };
  fitCanvas();
  drawWorld(ctx, world, null, stagedSling);
  refreshHud();
  document.querySelectorAll('.mode').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === world.mode);
  });
  // Keep stepping gently so dust settles on screen exactly as staged.
  window.__yard = { world, input, TOOLS, MODES };
}

if (shotName) {
  buildToolbar();
  buildModes();
  startShot();
} else {
  startInteractive();
}
