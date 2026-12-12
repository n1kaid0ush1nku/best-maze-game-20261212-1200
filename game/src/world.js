// The Gloaming Hedge — world state and rules.
// The moth flutters cell to cell; every step is counted, every second timed.
// Moon keys open the gate, moondew feeds the lantern, chalk remembers a
// wrong turn, and the wisps drift the corridors stealing light.

import { DIRS, LEVELS, PLAYER, SCORE } from './config.js';
import { cellIndex, deadEnds, distancesFrom, findPath, generateMaze, isOpen, mulberry32 } from './maze.js';

export const EVENT = {
  step: 1, bump: 2, gem: 4, key: 8, dew: 16, wisp: 32,
  gateOpen: 64, levelClear: 128, gameOver: 256, flare: 512, compass: 1024, chalk: 2048,
};

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.levelIndex = 0;
    this.score = 0;
    this.totalSteps = 0;
    this.totalTime = 0;
    this.gemsTotal = 0;
    this.finished = false;
    this.won = false;
    this.startLevel(0);
  }

  startLevel(index) {
    const level = LEVELS[index];
    this.level = level;
    this.levelIndex = index;
    const rng = mulberry32(this.seed * 7919 + index * 104729 + 17);
    this.rng = mulberry32(this.seed * 31 + index * 977 + 5); // wisp wander, seeded too
    this.maze = generateMaze(level.cols, level.rows, level.loops, rng);
    this.player = {
      x: this.maze.start.x, y: this.maze.start.y,
      px: this.maze.start.x, py: this.maze.start.y, // drawn position (smooth)
      tx: this.maze.start.x, ty: this.maze.start.y, // target cell
      moving: false, facing: 1, wingPhase: 0, hurt: 0,
    };
    this.explored = new Uint8Array(level.cols * level.rows);
    this.chalk = new Set();
    this.time = 0;
    this.steps = 0;
    this.keysHeld = 0;
    this.gemsHeld = 0;
    this.lantern = PLAYER.lanternSeconds;
    this.flare = 0;
    this.flareCooldown = 0;
    this.compass = 0;
    this.compassCooldown = 0;
    this.compassPath = [];
    this.message = `Garden ${index + 1}: ${level.name} — find ${level.keys} moon keys`;
    this.messageTime = 4;
    this.placePickups(rng);
    this.placeWisps(rng);
    this.revealAround(this.player.x, this.player.y);
  }

  placePickups(rng) {
    const { maze, level } = this;
    const taken = new Set([cellIndex(maze.cols, maze.start.x, maze.start.y),
      cellIndex(maze.cols, maze.gate.x, maze.gate.y)]);
    // Keys hide in far dead ends, spread apart so each is its own detour.
    this.keys = [];
    for (const end of deadEnds(maze, maze.start)) {
      if (this.keys.length >= level.keys) break;
      if (end.dist < 6) continue;
      if (this.keys.some((k) => Math.abs(k.x - end.x) + Math.abs(k.y - end.y) < 5)) continue;
      this.keys.push({ x: end.x, y: end.y, taken: false });
      taken.add(cellIndex(maze.cols, end.x, end.y));
    }
    while (this.keys.length < level.keys) { // tiny mazes: any far cell will do
      const x = Math.floor(rng() * maze.cols), y = Math.floor(rng() * maze.rows);
      const i = cellIndex(maze.cols, x, y);
      if (taken.has(i)) continue;
      taken.add(i);
      this.keys.push({ x, y, taken: false });
    }
    // Gems and moondew scatter through the corridors, off the direct line.
    const dist = distancesFrom(maze, maze.start);
    const spots = [];
    for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
      const i = cellIndex(maze.cols, x, y);
      if (!taken.has(i) && dist[i] > 3) spots.push({ x, y, i });
    }
    spots.sort(() => rng() - 0.5);
    this.gems = spots.slice(0, level.gems).map((s) => ({ x: s.x, y: s.y, taken: false }));
    this.dew = spots.slice(level.gems, level.gems + 3).map((s) => ({ x: s.x, y: s.y, taken: false }));
  }

  placeWisps(rng) {
    const { maze, level } = this;
    const dist = distancesFrom(maze, maze.start);
    this.wisps = [];
    for (let n = 0; n < level.wisps; n++) {
      let spot = null;
      for (let tries = 0; tries < 80 && !spot; tries++) {
        const x = Math.floor(rng() * maze.cols), y = Math.floor(rng() * maze.rows);
        if (dist[cellIndex(maze.cols, x, y)] > maze.cols * 0.7) spot = { x, y };
      }
      spot = spot || { x: maze.gate.x, y: Math.min(maze.rows - 1, maze.gate.y + 2) };
      this.wisps.push({
        x: spot.x, y: spot.y, px: spot.x, py: spot.y, tx: spot.x, ty: spot.y,
        path: [], speed: 1.55 + n * 0.22 + this.levelIndex * 0.12, phase: rng() * 6.28, stun: 0,
      });
    }
  }

  revealAround(x, y) {
    const r = Math.ceil(this.level.fog);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= this.maze.cols || ny >= this.maze.rows) continue;
      if (Math.hypot(dx, dy) <= this.level.fog) {
        this.explored[cellIndex(this.maze.cols, nx, ny)] = 1;
      }
    }
  }

  exploredCount() {
    let n = 0;
    for (const v of this.explored) n += v;
    return n;
  }

  gateOpen() { return this.keysHeld >= this.level.keys; }

  /** Advance one fixed step. input: {dir, sprint, chalk, flare, compass} */
  step(dt, input) {
    if (this.finished) return 0;
    let events = 0;
    this.time += dt;
    this.totalTime += dt;
    this.messageTime = Math.max(0, this.messageTime - dt);
    this.flare = Math.max(0, this.flare - dt);
    this.flareCooldown = Math.max(0, this.flareCooldown - dt);
    this.compass = Math.max(0, this.compass - dt);
    this.compassCooldown = Math.max(0, this.compassCooldown - dt);
    this.player.hurt = Math.max(0, this.player.hurt - dt);
    this.player.wingPhase += dt * (this.player.moving ? 26 : 9);

    // The lantern always burns; sprinting makes it gutter faster.
    const burn = input.sprint && this.player.moving ? 2.1 : 1;
    this.lantern -= dt * burn;
    if (this.lantern <= 0) {
      this.lantern = 0;
      this.finished = true;
      this.won = false;
      return EVENT.gameOver;
    }

    if (input.flare && this.flareCooldown <= 0) {
      this.flare = PLAYER.flareSeconds;
      this.flareCooldown = PLAYER.flareCooldown;
      for (let i = 0; i < this.explored.length; i++) this.explored[i] = 1;
      this.message = 'Lantern flare — the whole garden shows itself';
      this.messageTime = 2.4;
      events |= EVENT.flare;
    }
    if (input.compass && this.compassCooldown <= 0) {
      const target = this.nearestGoal();
      this.compassPath = target ? findPath(this.maze, 0, 0, this.player, target) : [];
      this.compass = PLAYER.compassSeconds;
      this.compassCooldown = PLAYER.compassCooldown;
      events |= EVENT.compass;
    }
    if (input.chalk) {
      const i = cellIndex(this.maze.cols, this.player.x, this.player.y);
      if (this.chalk.has(i)) this.chalk.delete(i); else this.chalk.add(i);
      events |= EVENT.chalk;
    }

    events |= this.movePlayer(dt, input);
    events |= this.moveWisps(dt);
    return events;
  }

  nearestGoal() {
    const goals = this.keys.filter((k) => !k.taken);
    if (!goals.length) return this.maze.gate;
    const dist = distancesFrom(this.maze, this.player);
    return goals.sort((a, b) =>
      dist[cellIndex(this.maze.cols, a.x, a.y)] - dist[cellIndex(this.maze.cols, b.x, b.y)])[0];
  }

  movePlayer(dt, input) {
    const p = this.player;
    let events = 0;
    if (!p.moving && input.dir) {
      const dir = DIRS.find((d) => d.name === input.dir);
      if (dir && isOpen(this.maze, p.x, p.y, dir)) {
        p.tx = p.x + dir.dx; p.ty = p.y + dir.dy;
        p.moving = true;
        p.facing = dir.dx !== 0 ? dir.dx : p.facing;
      } else if (dir) {
        events |= EVENT.bump;
      }
    }
    if (p.moving) {
      const speed = PLAYER.cellsPerSecond * (input.sprint ? PLAYER.sprintMultiplier : 1);
      const dx = p.tx - p.px, dy = p.ty - p.py;
      const dist = Math.hypot(dx, dy);
      const travel = speed * dt;
      if (travel >= dist) {
        p.px = p.tx; p.py = p.ty; p.x = p.tx; p.y = p.ty; p.moving = false;
        this.steps++; this.totalSteps++;
        this.score = Math.max(0, this.score - SCORE.stepPenalty);
        this.revealAround(p.x, p.y);
        events |= EVENT.step | this.collect();
      } else {
        p.px += (dx / dist) * travel;
        p.py += (dy / dist) * travel;
      }
    }
    return events;
  }

  collect() {
    const p = this.player;
    let events = 0;
    for (const gem of this.gems) {
      if (!gem.taken && gem.x === p.x && gem.y === p.y) {
        gem.taken = true; this.gemsHeld++; this.gemsTotal++;
        this.score += SCORE.gem;
        events |= EVENT.gem;
      }
    }
    for (const dew of this.dew) {
      if (!dew.taken && dew.x === p.x && dew.y === p.y) {
        dew.taken = true;
        this.lantern = Math.min(PLAYER.lanternSeconds, this.lantern + 35);
        this.message = 'Moondew — the lantern drinks deep (+35s)';
        this.messageTime = 2.2;
        events |= EVENT.dew;
      }
    }
    for (const key of this.keys) {
      if (!key.taken && key.x === p.x && key.y === p.y) {
        key.taken = true; this.keysHeld++;
        this.score += SCORE.key;
        this.message = this.gateOpen()
          ? 'The gate swings open — fly, little moth!'
          : `Moon key ${this.keysHeld} of ${this.level.keys}`;
        this.messageTime = 2.6;
        events |= EVENT.key | (this.gateOpen() ? EVENT.gateOpen : 0);
      }
    }
    if (p.x === this.maze.gate.x && p.y === this.maze.gate.y) {
      if (this.gateOpen()) events |= this.clearLevel();
      else {
        this.message = `The gate is sealed — ${this.level.keys - this.keysHeld} moon key(s) still hide`;
        this.messageTime = 2.4;
      }
    }
    return events;
  }

  clearLevel() {
    const parBonus = Math.max(0, Math.round((this.level.par - this.time) * SCORE.parBonusPerSecond));
    this.score += SCORE.levelClear + parBonus;
    this.lastClear = { time: this.time, steps: this.steps, parBonus, level: this.level.name };
    if (this.levelIndex >= LEVELS.length - 1) {
      this.finished = true;
      this.won = true;
      return EVENT.levelClear | EVENT.gameOver;
    }
    this.startLevel(this.levelIndex + 1);
    this.lantern = Math.min(PLAYER.lanternSeconds, this.lantern + 45);
    return EVENT.levelClear;
  }

  moveWisps(dt) {
    let events = 0;
    for (const wisp of this.wisps) {
      wisp.phase += dt * 3;
      wisp.stun = Math.max(0, wisp.stun - dt);
      if (wisp.stun > 0) continue;
      if (!wisp.path.length) {
        // Drift toward the moth when close, wander otherwise: a wrong turn
        // into a dead end with a wisp behind you costs real light.
        const near = Math.abs(wisp.x - this.player.x) + Math.abs(wisp.y - this.player.y) <= 7;
        const goal = near ? { x: this.player.x, y: this.player.y }
          : { x: Math.floor(this.rng() * this.maze.cols), y: Math.floor(this.rng() * this.maze.rows) };
        wisp.path = findPath(this.maze, 0, 0, wisp, goal).slice(1);
      }
      const next = wisp.path[0];
      if (!next) continue;
      const dx = next.x - wisp.px, dy = next.y - wisp.py;
      const dist = Math.hypot(dx, dy);
      const travel = wisp.speed * dt;
      if (travel >= dist) {
        wisp.px = next.x; wisp.py = next.y; wisp.x = next.x; wisp.y = next.y;
        wisp.path.shift();
        if (wisp.path.length > 6 && this.rng() < 0.25) wisp.path = []; // re-think
      } else {
        wisp.px += (dx / dist) * travel;
        wisp.py += (dy / dist) * travel;
      }
      const touch = Math.hypot(wisp.px - this.player.px, wisp.py - this.player.py);
      if (touch < 0.42 && this.player.hurt <= 0) {
        this.player.hurt = 1.6;
        wisp.stun = 2.2;
        wisp.path = [];
        this.lantern = Math.max(1, this.lantern - PLAYER.wispPenaltySeconds);
        this.score = Math.max(0, this.score + SCORE.wispTouch);
        this.message = 'A wisp brushes your wings — light spills away!';
        this.messageTime = 2.4;
        events |= EVENT.wisp;
      }
    }
    return events;
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
