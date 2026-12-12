// The Gloaming Hedge — tuning, levels and palette.
// A moonmoth crosses five dusk gardens. Every garden is a fresh hedge maze:
// gather its moon keys, keep the lantern lit, and slip out of the glowing gate.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

// Each garden grows wider, darker and more haunted than the last.
export const LEVELS = [
  { name: 'First Dusk', cols: 15, rows: 11, keys: 2, gems: 6, wisps: 1, par: 75, fog: 3.3, loops: 5 },
  { name: 'Boxwood Rows', cols: 17, rows: 12, keys: 2, gems: 8, wisps: 2, par: 95, fog: 3.1, loops: 6 },
  { name: 'The Sunken Walk', cols: 19, rows: 13, keys: 3, gems: 9, wisps: 2, par: 120, fog: 2.9, loops: 7 },
  { name: 'Yewdark', cols: 21, rows: 14, keys: 3, gems: 11, wisps: 3, par: 150, fog: 2.7, loops: 8 },
  { name: 'The Gloaming Heart', cols: 23, rows: 15, keys: 3, gems: 13, wisps: 4, par: 185, fog: 2.5, loops: 10 },
];

export const PLAYER = {
  cellsPerSecond: 5.2,      // a brisk flutter, one corridor at a time
  sprintMultiplier: 1.55,   // Shift: faster, but the lantern gutters
  lanternSeconds: 150,      // light drains; moondew refills it
  wispPenaltySeconds: 12,   // a wisp touch steals light and time
  flareSeconds: 3.2,        // F: burn bright, reveal the whole map briefly
  flareCooldown: 14,
  compassCooldown: 9,       // C: a thread of light toward the nearest key/gate
  compassSeconds: 2.6,
};

export const SCORE = {
  gem: 40,
  key: 150,
  levelClear: 400,
  parBonusPerSecond: 6,
  stepPenalty: 1,
  wispTouch: -120,
};

export const PALETTE = {
  night: '#10131f',
  panel: '#171b2c',
  panelEdge: '#2c3352',
  ink: '#eef0ff',
  dimInk: '#a7add6',
  hedgeDark: '#24573c',
  hedge: '#35855a',
  hedgeLight: '#4db877',
  hedgeTip: '#8fe0a0',
  path: '#353b5e',
  pathWarm: '#454b78',
  explored: '#232842',
  gold: '#ffd166',
  moon: '#fff3c4',
  gate: '#8ef6d2',
  gateLocked: '#5b7a8c',
  wisp: '#b8c7ff',
  wispCore: '#eef2ff',
  moth: '#ffe9a8',
  mothWing: '#f7c873',
  chalk: '#f4f6ff',
  danger: '#ff8fa3',
};

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, bit: 1, opposite: 4 },
  { name: 'east', dx: 1, dy: 0, bit: 2, opposite: 8 },
  { name: 'south', dx: 0, dy: 1, bit: 4, opposite: 1 },
  { name: 'west', dx: -1, dy: 0, bit: 8, opposite: 2 },
];
