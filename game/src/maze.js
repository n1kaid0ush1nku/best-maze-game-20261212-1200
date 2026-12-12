// Maze generation and pathfinding for The Gloaming Hedge.
// A recursive-backtracker carves a perfect maze, then a few extra walls are
// knocked through so a wrong turn is a detour, not always a dead end.

import { DIRS } from './config.js';

/** Deterministic PRNG so a seed always grows the same garden. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cellIndex(cols, x, y) { return y * cols + x; }

/**
 * Grow a maze. Returns walls as a bitmask per cell (1=N, 2=E, 4=S, 8=W),
 * plus the start (south-west corner), the gate (far north-east) and the
 * solution path between them.
 */
export function generateMaze(cols, rows, loops, rng) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const visited = new Uint8Array(cols * rows);
  const stack = [[0, rows - 1]];
  visited[cellIndex(cols, 0, rows - 1)] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[cellIndex(cols, nx, ny)];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[Math.floor(rng() * options.length)];
    const nx = x + dir.dx, ny = y + dir.dy;
    walls[cellIndex(cols, x, y)] &= ~dir.bit;
    walls[cellIndex(cols, nx, ny)] &= ~dir.opposite;
    visited[cellIndex(cols, nx, ny)] = 1;
    stack.push([nx, ny]);
  }
  // Knock through a few interior walls to make loops worth choosing between.
  for (let i = 0; i < loops * 4; i++) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    const dir = DIRS[Math.floor(rng() * DIRS.length)];
    const nx = x + dir.dx, ny = y + dir.dy;
    if (walls[cellIndex(cols, x, y)] & dir.bit) {
      walls[cellIndex(cols, x, y)] &= ~dir.bit;
      walls[cellIndex(cols, nx, ny)] &= ~dir.opposite;
      if (--loops <= 0) break;
    }
  }
  const start = { x: 0, y: rows - 1 };
  const gate = { x: cols - 1, y: 0 };
  return { cols, rows, walls, start, gate, solution: findPath(walls, cols, rows, start, gate) };
}

/** Can the moth move from (x,y) in direction dir? */
export function isOpen(maze, x, y, dir) {
  return (maze.walls[cellIndex(maze.cols, x, y)] & dir.bit) === 0;
}

/** Breadth-first distances from a cell to everywhere (Infinity = walled off). */
export function distancesFrom(maze, from) {
  const dist = new Float64Array(maze.cols * maze.rows).fill(Infinity);
  const queue = [[from.x, from.y]];
  dist[cellIndex(maze.cols, from.x, from.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    const d = dist[cellIndex(maze.cols, x, y)];
    for (const dir of DIRS) {
      if (!isOpen(maze, x, y, dir)) continue;
      const nx = x + dir.dx, ny = y + dir.dy;
      const i = cellIndex(maze.cols, nx, ny);
      if (dist[i] === Infinity) { dist[i] = d + 1; queue.push([nx, ny]); }
    }
  }
  return dist;
}

/** Shortest path (list of cells, both ends included) or [] when unreachable. */
export function findPath(mazeOrWalls, cols, rows, from, to) {
  const maze = mazeOrWalls.walls ? mazeOrWalls : { walls: mazeOrWalls, cols, rows };
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [[from.x, from.y]];
  prev[cellIndex(maze.cols, from.x, from.y)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === to.x && y === to.y) break;
    for (const dir of DIRS) {
      if (!isOpen(maze, x, y, dir)) continue;
      const nx = x + dir.dx, ny = y + dir.dy;
      const i = cellIndex(maze.cols, nx, ny);
      if (prev[i] === -2) { prev[i] = cellIndex(maze.cols, x, y); queue.push([nx, ny]); }
    }
  }
  const end = cellIndex(maze.cols, to.x, to.y);
  if (prev[end] === -2) return [];
  const path = [];
  for (let i = end; i !== -1; i = prev[i]) {
    path.push({ x: i % maze.cols, y: Math.floor(i / maze.cols) });
  }
  return path.reverse();
}

/** Dead ends (one opening), farthest first — good hiding places for keys. */
export function deadEnds(maze, from) {
  const dist = distancesFrom(maze, from);
  const ends = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const w = maze.walls[cellIndex(maze.cols, x, y)];
      const openings = DIRS.filter((d) => !(w & d.bit)).length;
      if (openings === 1) ends.push({ x, y, dist: dist[cellIndex(maze.cols, x, y)] });
    }
  }
  return ends.sort((a, b) => b.dist - a.dist);
}
