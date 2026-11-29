// Tumble Yard — shared constants: world size, materials, tools and modes.
// One place for every number the rest of the game tunes against, so a
// balance change never means hunting through the engine or the renderer.

export const WORLD = {
  width: 1280,
  height: 720,
  groundY: 648,
  wallThickness: 40,
  gravity: 1500,
  maxBodies: 140,
};

export const STEP = 1 / 60;

// Deterministic random: the screenshot scenes and the presets draw from
// this, so the same seed always rebuilds the same yard.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Materials: what a body is made of decides how heavy, bouncy and grippy
// it is, and which colours the renderer paints it with.
export const MATERIALS = {
  wood:   { density: 1.0, restitution: 0.15, friction: 0.55, fill: '#c98a4b', edge: '#8a5a28', label: 'Wood' },
  stone:  { density: 2.2, restitution: 0.05, friction: 0.75, fill: '#9aa3ad', edge: '#5f6a75', label: 'Stone' },
  metal:  { density: 3.0, restitution: 0.35, friction: 0.35, fill: '#7d8fa3', edge: '#4a5a6e', label: 'Metal' },
  rubber: { density: 0.9, restitution: 0.82, friction: 0.9,  fill: '#e4572e', edge: '#9c2f14', label: 'Rubber' },
  glass:  { density: 1.2, restitution: 0.25, friction: 0.2,  fill: '#a8d8e8', edge: '#5b93a8', label: 'Glass' },
  star:   { density: 1.0, restitution: 0.3,  friction: 0.5,  fill: '#ffd23f', edge: '#c79a00', label: 'Star crate' },
};

// Spawnable parts the toolbar offers, in toolbar order.
export const TOOLS = [
  { id: 'ball',    kind: 'spawn', shape: 'circle', r: 26, material: 'rubber', name: 'Ball',     key: '1' },
  { id: 'crate',   kind: 'spawn', shape: 'box', w: 56, h: 56, material: 'wood',   name: 'Crate',    key: '2' },
  { id: 'plank',   kind: 'spawn', shape: 'box', w: 150, h: 20, material: 'wood',   name: 'Plank',    key: '3' },
  { id: 'wheel',   kind: 'spawn', shape: 'circle', r: 34, material: 'metal',  name: 'Wheel',    key: '4' },
  { id: 'boulder', kind: 'spawn', shape: 'circle', r: 44, material: 'stone',  name: 'Boulder',  key: '5' },
  { id: 'sling',   kind: 'sling', name: 'Slingshot', key: '6' },
  { id: 'grab',    kind: 'grab',  name: 'Grab',      key: '7' },
  { id: 'pin',     kind: 'pin',   name: 'Pin',       key: '8' },
  { id: 'erase',   kind: 'erase', name: 'Erase',     key: '9' },
];

// The three ways to play: free building, knock the stars down, stack high.
export const MODES = [
  { id: 'free',   name: 'Free Play',   hint: 'Build anything. Drag parts, smash them, start over.' },
  { id: 'topple', name: 'Topple Stars', hint: 'Knock all 3 star crates off the platform.' },
  { id: 'stack',  name: 'Stack High', hint: 'Stack parts up past the dashed line to score.' },
];

export const GRAVITY_LEVELS = [
  { name: 'Moon',  scale: 0.35 },
  { name: 'Earth', scale: 1.0 },
  { name: 'Heavy', scale: 1.8 },
];

export const WIND_LEVELS = [
  { name: 'Calm',  force: 0 },
  { name: 'Breeze', force: 260 },
  { name: 'Gale',  force: 700 },
];

export const PALETTE = {
  skyTop: '#7ec8f7',
  skyBottom: '#eaf7ff',
  hillFar: '#a8d5a2',
  hillNear: '#7fb069',
  ground: '#8a5a28',
  groundTop: '#c98a4b',
  line: '#ffffff',
};
