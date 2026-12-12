// The Gloaming Hedge — rendering.
// Left: the garden itself, lantern-lit, fog swallowing the far hedges.
// Right: a parchment panel whose map fills in cell by cell as you explore,
// with the timer, step counter, keys and lantern always in sight.

import { LEVELS, PALETTE, PLAYER, VIEW } from './config.js';
import { cellIndex } from './maze.js';
import { formatTime } from './world.js';

export const SCREEN = { title: 'title', play: 'play', pause: 'pause', over: 'over', clear: 'clear' };

const PANEL_X = 928;
const BOARD = { x: 28, y: 86, w: 872, h: 606 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function boardGeometry(world) {
  const cell = Math.min(BOARD.w / world.maze.cols, BOARD.h / world.maze.rows);
  const w = cell * world.maze.cols, h = cell * world.maze.rows;
  return { cell, x: BOARD.x + (BOARD.w - w) / 2, y: BOARD.y + (BOARD.h - h) / 2, w, h };
}

function drawBackdrop(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#141830');
  grad.addColorStop(0.6, '#10131f');
  grad.addColorStop(1, '#0b0e18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Fireflies / early stars, fixed pattern, gentle twinkle.
  for (let i = 0; i < 90; i++) {
    const x = (i * 173.3) % VIEW.width;
    const y = (i * 97.7) % VIEW.height;
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(time * 0.7 + i * 1.7));
    ctx.fillStyle = `rgba(255, 240, 190, ${tw * 0.5})`;
    ctx.beginPath(); ctx.arc(x, y, i % 5 === 0 ? 2 : 1.2, 0, 6.29); ctx.fill();
  }
  // The moon, top-right, watching the panel.
  const moon = ctx.createRadialGradient(1216, 44, 4, 1216, 44, 46);
  moon.addColorStop(0, 'rgba(255,243,196,0.95)');
  moon.addColorStop(0.35, 'rgba(255,243,196,0.35)');
  moon.addColorStop(1, 'rgba(255,243,196,0)');
  ctx.fillStyle = moon;
  ctx.beginPath(); ctx.arc(1216, 44, 46, 0, 6.29); ctx.fill();
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath(); ctx.arc(1216, 44, 17, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#141830';
  ctx.beginPath(); ctx.arc(1224, 38, 14, 0, 6.29); ctx.fill();
}

function drawHeader(ctx, world) {
  text(ctx, 'THE GLOAMING HEDGE', 30, 34, 30, PALETTE.moon, 'left', 700);
  text(ctx, `Garden ${world.levelIndex + 1} of ${LEVELS.length} · ${world.level.name}`, 32, 62, 17, PALETTE.dimInk);
  const stats = [
    ['TIME', formatTime(world.time)],
    ['STEPS', String(world.steps)],
    ['SCORE', String(world.score)],
  ];
  stats.forEach(([label, value], i) => {
    const x = 560 + i * 122;
    text(ctx, label, x, 26, 13, PALETTE.dimInk, 'center');
    text(ctx, value, x, 52, 27, PALETTE.ink, 'center', 700);
  });
}

function drawMaze(ctx, world, time) {
  const { maze } = world;
  const g = boardGeometry(world);
  const { cell } = g;
  const px = g.x + (world.player.px + 0.5) * cell;
  const py = g.y + (world.player.py + 0.5) * cell;
  const lanternR = (world.flare > 0 ? 30 : world.level.fog + 1.6) * cell;

  ctx.save();
  roundRect(ctx, g.x - 10, g.y - 10, g.w + 20, g.h + 20, 18);
  ctx.fillStyle = '#0d1020';
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.clip();

  // Corridor floors: explored stone, unexplored dusk.
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const seen = world.explored[cellIndex(maze.cols, x, y)];
    const cx = g.x + x * cell, cy = g.y + y * cell;
    ctx.fillStyle = seen ? ((x + y) % 2 ? PALETTE.path : PALETTE.pathWarm) : '#171b30';
    ctx.fillRect(cx, cy, cell + 0.5, cell + 0.5);
    if (seen) { // worn stepping stones
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.beginPath();
      ctx.ellipse(cx + cell / 2, cy + cell / 2, cell * 0.3, cell * 0.2, (x * 7 + y * 3) % 3, 0, 6.29);
      ctx.fill();
    }
  }

  // Chalk marks the player left behind.
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const i of world.chalk) {
    const cx = g.x + (i % maze.cols + 0.5) * cell;
    const cy = g.y + (Math.floor(i / maze.cols) + 0.5) * cell;
    const r = cell * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }

  drawGate(ctx, world, g, time);
  for (const gem of world.gems) if (!gem.taken) drawGem(ctx, g, gem, time);
  for (const dew of world.dew) if (!dew.taken) drawDew(ctx, g, dew, time);
  for (const key of world.keys) if (!key.taken) drawKey(ctx, g, key, time);

  // Compass thread: a dotted line of light toward the next goal.
  if (world.compass > 0 && world.compassPath.length > 1) {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    world.compassPath.forEach((c, i) => {
      const cx = g.x + (c.x + 0.5) * cell, cy = g.y + (c.y + 0.5) * cell;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Hedge walls: thick leafy strokes with a lighter crest.
  const wall = (x1, y1, x2, y2, seen) => {
    ctx.strokeStyle = seen ? PALETTE.hedgeDark : '#14251f';
    ctx.lineWidth = Math.max(5, cell * 0.3);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = seen ? PALETTE.hedge : '#1b3328';
    ctx.lineWidth = Math.max(3, cell * 0.19);
    ctx.beginPath(); ctx.moveTo(x1, y1 - 1.5); ctx.lineTo(x2, y2 - 1.5); ctx.stroke();
    if (seen) {
      ctx.strokeStyle = 'rgba(127,208,143,0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x1, y1 - cell * 0.1); ctx.lineTo(x2, y2 - cell * 0.1); ctx.stroke();
    }
  };
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const w = maze.walls[cellIndex(maze.cols, x, y)];
    const seen = world.explored[cellIndex(maze.cols, x, y)] || world.flare > 0;
    const cx = g.x + x * cell, cy = g.y + y * cell;
    if (w & 1) wall(cx, cy, cx + cell, cy, seen);
    if (w & 8) wall(cx, cy, cx, cy + cell, seen);
    if (y === maze.rows - 1 && (w & 4)) wall(cx, cy + cell, cx + cell, cy + cell, seen);
    if (x === maze.cols - 1 && (w & 2)) wall(cx + cell, cy, cx + cell, cy + cell, seen);
  }

  for (const wisp of world.wisps) drawWisp(ctx, g, wisp, time);
  drawMoth(ctx, world, px, py, cell, time);

  // Fog: darkness beyond the lantern, warm light within it.
  const fog = ctx.createRadialGradient(px, py, lanternR * 0.25, px, py, lanternR);
  fog.addColorStop(0, 'rgba(255,190,90,0.14)');
  fog.addColorStop(0.55, 'rgba(8,10,22,0.05)');
  fog.addColorStop(1, world.flare > 0 ? 'rgba(8,10,22,0.03)' : 'rgba(6,8,18,0.52)');
  ctx.fillStyle = fog;
  ctx.fillRect(g.x - 12, g.y - 12, g.w + 24, g.h + 24);
  ctx.restore();
}

function drawGate(ctx, world, g, time) {
  const { cell } = g;
  const cx = g.x + (world.maze.gate.x + 0.5) * cell;
  const cy = g.y + (world.maze.gate.y + 0.5) * cell;
  const open = world.gateOpen();
  const pulse = 0.75 + 0.25 * Math.sin(time * 3.2);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.5);
  glow.addColorStop(0, open ? `rgba(142,246,210,${0.75 * pulse})` : 'rgba(120,160,190,0.4)');
  glow.addColorStop(1, 'rgba(142,246,210,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, cell * 1.5, 0, 6.29); ctx.fill();
  // Twin posts and an arch, bars while sealed.
  ctx.strokeStyle = open ? PALETTE.gate : PALETTE.gateLocked;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.32, cy + cell * 0.4);
  ctx.lineTo(cx - cell * 0.32, cy - cell * 0.18);
  ctx.quadraticCurveTo(cx, cy - cell * 0.52, cx + cell * 0.32, cy - cell * 0.18);
  ctx.lineTo(cx + cell * 0.32, cy + cell * 0.4);
  ctx.stroke();
  if (!open) {
    ctx.lineWidth = 2.6;
    for (const off of [-0.16, 0, 0.16]) {
      ctx.beginPath();
      ctx.moveTo(cx + cell * off, cy - cell * 0.3);
      ctx.lineTo(cx + cell * off, cy + cell * 0.4);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath(); ctx.arc(cx, cy + cell * 0.05, cell * 0.13 * pulse + 2, 0, 6.29); ctx.fill();
  }
  text(ctx, open ? 'EXIT OPEN' : 'EXIT', cx - cell * 0.55, cy + cell * 0.62, Math.max(11, cell * 0.34),
    open ? PALETTE.gate : PALETTE.dimInk, 'center', 700);
}

function drawKey(ctx, g, key, time) {
  const { cell } = g;
  const cx = g.x + (key.x + 0.5) * cell;
  const cy = g.y + (key.y + 0.5) * cell + Math.sin(time * 2.6 + key.x) * 2.5;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, cell * 0.75);
  glow.addColorStop(0, 'rgba(255,209,102,0.65)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, cell * 0.75, 0, 6.29); ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(cx - cell * 0.14, cy, cell * 0.16, 0, 6.29); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy); ctx.lineTo(cx + cell * 0.34, cy);
  ctx.moveTo(cx + cell * 0.24, cy); ctx.lineTo(cx + cell * 0.24, cy + cell * 0.16);
  ctx.moveTo(cx + cell * 0.34, cy); ctx.lineTo(cx + cell * 0.34, cy + cell * 0.2);
  ctx.stroke();
}

function drawGem(ctx, g, gem, time) {
  const { cell } = g;
  const cx = g.x + (gem.x + 0.5) * cell;
  const cy = g.y + (gem.y + 0.5) * cell + Math.sin(time * 3 + gem.x * 2 + gem.y) * 2;
  const r = cell * 0.17;
  ctx.fillStyle = '#7ee8fa';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.75, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.75, cy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(cx - r * 0.25, cy - r * 0.3, r * 0.22, 0, 6.29); ctx.fill();
}

function drawDew(ctx, g, dew, time) {
  const { cell } = g;
  const cx = g.x + (dew.x + 0.5) * cell;
  const cy = g.y + (dew.y + 0.5) * cell;
  const r = cell * (0.2 + 0.03 * Math.sin(time * 4 + dew.x));
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.4);
  glow.addColorStop(0, 'rgba(160,230,255,0.7)');
  glow.addColorStop(1, 'rgba(160,230,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, r * 2.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#bdeaff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.25);
  ctx.quadraticCurveTo(cx + r, cy + r * 0.4, cx, cy + r);
  ctx.quadraticCurveTo(cx - r, cy + r * 0.4, cx, cy - r * 1.25);
  ctx.fill();
}

function drawWisp(ctx, g, wisp, time) {
  const { cell } = g;
  const cx = g.x + (wisp.px + 0.5) * cell;
  const cy = g.y + (wisp.py + 0.5) * cell + Math.sin(wisp.phase * 2.2) * 3;
  const r = cell * 0.3;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.6);
  glow.addColorStop(0, 'rgba(184,199,255,0.8)');
  glow.addColorStop(1, 'rgba(184,199,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, r * 2.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = PALETTE.wispCore;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + r * 0.7);
  ctx.quadraticCurveTo(cx - r, cy - r, cx, cy - r);
  ctx.quadraticCurveTo(cx + r, cy - r, cx + r, cy + r * 0.7);
  for (let i = 0; i < 4; i++) {
    const fx = cx + r - (i + 0.5) * (r / 2);
    ctx.quadraticCurveTo(fx + r / 4, cy + r * (0.35 + 0.2 * Math.sin(time * 6 + i)), fx, cy + r * 0.7);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a3358';
  const blink = Math.sin(time * 1.3 + wisp.phase) > 0.96 ? 0.4 : 1;
  for (const off of [-0.35, 0.35]) {
    ctx.beginPath(); ctx.ellipse(cx + r * off, cy - r * 0.15, r * 0.13, r * 0.2 * blink, 0, 0, 6.29); ctx.fill();
  }
}

function drawMoth(ctx, world, px, py, cell, time) {
  const p = world.player;
  const flap = Math.sin(p.wingPhase) * 0.65;
  const r = cell * 0.34;
  ctx.save();
  ctx.translate(px, py);
  if (p.hurt > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  // Lantern glow carried under the moth.
  const glow = ctx.createRadialGradient(0, r * 0.5, 1, 0, r * 0.5, cell * 1.15);
  glow.addColorStop(0, 'rgba(255,205,110,0.85)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, r * 0.5, cell * 1.15, 0, 6.29); ctx.fill();
  // Wings, two pairs, beating.
  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.mothWing;
    ctx.beginPath();
    ctx.ellipse(side * r * 0.85, -r * 0.25, r * 0.95, r * (0.62 - flap * 0.3), side * (-0.55 + flap * 0.35), 0, 6.29);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,0.85)';
    ctx.beginPath();
    ctx.ellipse(side * r * 0.7, r * 0.42, r * 0.66, r * (0.42 - flap * 0.2), side * (0.7 - flap * 0.3), 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.arc(side * r * 1.05, -r * 0.5, r * 0.16, 0, 6.29); ctx.fill();
  }
  // Fuzzy body and head.
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath(); ctx.ellipse(0, r * 0.15, r * 0.34, r * 0.78, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#86603c';
  ctx.beginPath(); ctx.arc(0, -r * 0.62, r * 0.36, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#86603c';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) { // feathery antennae
    ctx.beginPath();
    ctx.moveTo(side * r * 0.14, -r * 0.9);
    ctx.quadraticCurveTo(side * r * 0.7, -r * 1.45, side * r * 1.05, -r * 1.25);
    ctx.stroke();
  }
  ctx.fillStyle = '#241a10';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(side * r * 0.15, -r * 0.66, r * 0.09, 0, 6.29); ctx.fill();
  }
  // The little lantern itself.
  ctx.fillStyle = '#3a2c18';
  ctx.fillRect(-r * 0.2, r * 0.78, r * 0.4, r * 0.12);
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, -r * 0.24, r * 0.9, r * 0.48, r * 0.55, 3);
  ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath(); ctx.arc(0, r * 1.17, r * 0.15 + Math.sin(time * 9) * 1.2, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawPanel(ctx, world, time) {
  const x = PANEL_X, w = VIEW.width - PANEL_X - 24;
  roundRect(ctx, x, 86, w, 606, 18);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  text(ctx, 'GARDEN MAP', x + w / 2, 116, 19, PALETTE.moon, 'center', 700);
  const pct = Math.round(100 * world.exploredCount() / (world.maze.cols * world.maze.rows));
  text(ctx, `${pct}% explored`, x + w / 2, 140, 15, PALETTE.dimInk, 'center');
  drawMinimap(ctx, world, x + 24, 158, w - 48, 252, time);

  let y = 448;
  const row = (label, value, color = PALETTE.ink) => {
    text(ctx, label, x + 26, y, 16, PALETTE.dimInk);
    text(ctx, value, x + w - 26, y, 18, color, 'right', 700);
    y += 30;
  };
  row('Moon keys', `${world.keysHeld} / ${world.level.keys}`, PALETTE.gold);
  row('Gems', `${world.gemsHeld} / ${world.level.gems}`, '#7ee8fa');
  row('Par time', formatTime(world.level.par));
  row('Gate', world.gateOpen() ? 'OPEN — fly!' : 'sealed', world.gateOpen() ? PALETTE.gate : PALETTE.dimInk);

  // Lantern meter: the run's real clock.
  y += 4;
  text(ctx, 'LANTERN', x + 26, y, 13, PALETTE.dimInk);
  text(ctx, `${Math.ceil(world.lantern)}s`, x + w - 26, y, 15,
    world.lantern < 25 ? PALETTE.danger : PALETTE.gold, 'right', 700);
  y += 18;
  roundRect(ctx, x + 26, y, w - 52, 14, 7);
  ctx.fillStyle = '#0d1020'; ctx.fill();
  const frac = Math.max(0, world.lantern / PLAYER.lanternSeconds);
  if (frac > 0) {
    roundRect(ctx, x + 26, y, (w - 52) * frac, 14, 7);
    ctx.fillStyle = world.lantern < 25 ? PALETTE.danger : PALETTE.gold;
    ctx.fill();
  }
  y += 40;
  const tool = (label, ready, cd) => {
    text(ctx, label, x + 26, y, 15, ready ? PALETTE.ink : PALETTE.dimInk);
    text(ctx, ready ? 'ready' : `${Math.ceil(cd)}s`, x + w - 26, y, 15,
      ready ? PALETTE.gate : PALETTE.dimInk, 'right', 700);
    y += 26;
  };
  tool('F · lantern flare', world.flareCooldown <= 0, world.flareCooldown);
  tool('C · compass thread', world.compassCooldown <= 0, world.compassCooldown);
  tool('Space · chalk mark', true, 0);
}

function drawMinimap(ctx, world, x, y, w, h, time) {
  const { maze } = world;
  const cell = Math.min(w / maze.cols, h / maze.rows);
  const ox = x + (w - cell * maze.cols) / 2;
  const oy = y + (h - cell * maze.rows) / 2;
  roundRect(ctx, ox - 8, oy - 8, cell * maze.cols + 16, cell * maze.rows + 16, 10);
  ctx.fillStyle = '#0d1020'; ctx.fill();
  for (let cy = 0; cy < maze.rows; cy++) for (let cx = 0; cx < maze.cols; cx++) {
    const seen = world.explored[cellIndex(maze.cols, cx, cy)];
    ctx.fillStyle = seen ? '#39406e' : '#161a2e';
    ctx.fillRect(ox + cx * cell + 0.5, oy + cy * cell + 0.5, cell - 1, cell - 1);
    if (seen) {
      const walls = maze.walls[cellIndex(maze.cols, cx, cy)];
      ctx.strokeStyle = PALETTE.hedgeLight;
      ctx.lineWidth = Math.max(1.4, cell * 0.22);
      ctx.beginPath();
      if (walls & 1) { ctx.moveTo(ox + cx * cell, oy + cy * cell); ctx.lineTo(ox + (cx + 1) * cell, oy + cy * cell); }
      if (walls & 8) { ctx.moveTo(ox + cx * cell, oy + cy * cell); ctx.lineTo(ox + cx * cell, oy + (cy + 1) * cell); }
      if (cy === maze.rows - 1 && (walls & 4)) { ctx.moveTo(ox + cx * cell, oy + (cy + 1) * cell); ctx.lineTo(ox + (cx + 1) * cell, oy + (cy + 1) * cell); }
      if (cx === maze.cols - 1 && (walls & 2)) { ctx.moveTo(ox + (cx + 1) * cell, oy + cy * cell); ctx.lineTo(ox + (cx + 1) * cell, oy + (cy + 1) * cell); }
      ctx.stroke();
    }
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, 6.29); ctx.fill();
  };
  for (const key of world.keys) if (!key.taken && world.explored[cellIndex(maze.cols, key.x, key.y)]) dot(key.x, key.y, PALETTE.gold, cell * 0.3);
  // The gate is always marked: a way out worth finding.
  const pulse = cell * (0.34 + 0.08 * Math.sin(time * 3.2));
  dot(maze.gate.x, maze.gate.y, world.gateOpen() ? PALETTE.gate : '#7fa6bd', pulse);
  text(ctx, 'EXIT', ox + (maze.gate.x + 0.5) * cell, oy + maze.gate.y * cell - 9, 11,
    world.gateOpen() ? PALETTE.gate : PALETTE.dimInk, 'center', 700);
  dot(world.player.px, world.player.py, PALETTE.moon, cell * 0.34);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(ox + (world.player.px + 0.5) * cell, oy + (world.player.py + 0.5) * cell, cell * 0.52, 0, 6.29);
  ctx.stroke();
}

function overlay(ctx, title, lines, accent = PALETTE.moon) {
  ctx.fillStyle = 'rgba(8,10,20,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 720, h = 150 + lines.length * 38;
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  roundRect(ctx, x, y, w, h, 22);
  ctx.fillStyle = 'rgba(23,27,44,0.97)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, title, VIEW.width / 2, y + 58, 44, accent, 'center', 700);
  lines.forEach((line, i) => {
    text(ctx, line, VIEW.width / 2, y + 118 + i * 38, 21, PALETTE.ink, 'center');
  });
}

export function draw(ctx, world, screen, time, best) {
  drawBackdrop(ctx, time);
  drawHeader(ctx, world);
  drawMaze(ctx, world, time);
  drawPanel(ctx, world, time);
  if (world.messageTime > 0 && screen === SCREEN.play) {
    const label = world.message;
    ctx.font = "600 20px Georgia, serif";
    const w = ctx.measureText(label).width + 44;
    roundRect(ctx, (BOARD.x + BOARD.w / 2) - w / 2, 700 - 34, w, 40, 20);
    ctx.fillStyle = 'rgba(13,16,32,0.88)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(ctx, label, BOARD.x + BOARD.w / 2, 700 - 13, 20, PALETTE.moon, 'center');
  }
  if (screen === SCREEN.title) {
    overlay(ctx, 'The Gloaming Hedge', [
      'A moonmoth, a lantern, five gardens of hedge maze at dusk.',
      'Gather each garden\u2019s moon keys, then reach the glowing gate.',
      'Wisps steal your light — chalk your wrong turns, flare to see all.',
      '',
      'WASD / arrows move · Shift sprint · Space chalk',
      'F lantern flare · C compass thread · P pause',
      '',
      best > 0 ? `Best score ${best} — press Enter or click to fly` : 'Press Enter or click to fly',
    ]);
  } else if (screen === SCREEN.pause) {
    overlay(ctx, 'Paused', ['The hedges wait. Press P to keep flying.'], PALETTE.dimInk);
  } else if (screen === SCREEN.over) {
    if (world.won) {
      overlay(ctx, 'Out into the moonlight!', [
        `All ${LEVELS.length} gardens crossed in ${formatTime(world.totalTime)} · ${world.totalSteps} steps`,
        `${world.gemsTotal} gems gathered · final score ${world.score}`,
        best >= world.score && best > 0 ? `Best score ${best}` : 'A new best score!',
        '',
        'Press Enter to fly the hedges again',
      ], PALETTE.gate);
    } else {
      overlay(ctx, 'The lantern went out', [
        `Garden ${world.levelIndex + 1} · ${world.level.name} — the dark keeps its keys.`,
        `Score ${world.score} · ${world.totalSteps} steps · ${formatTime(world.totalTime)} flown`,
        '',
        'Press Enter to relight and try again',
      ], PALETTE.danger);
    }
  }
}
