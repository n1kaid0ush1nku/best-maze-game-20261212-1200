// The Gloaming Hedge — entry point.
// Fixed-step world, canvas scaled to the window, screens for title / play /
// pause / game over, and ?shot= scenes for screenshots of real play.

import { STEP, VIEW } from './config.js';
import { EVENT, World, formatTime } from './world.js';
import { SCREEN, boardGeometry, draw } from './render.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const world = new World(seed);
const sound = new Sound();
let screen = SCREEN.title;
let best = Number(localStorage.getItem('gloaming-hedge-best') || 0);
let announcedLevel = -1;

if (params.get('shot')) {
  screen = stageShot(params.get('shot'), world);
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * (window.devicePixelRatio || 1));
  canvas.height = Math.round(VIEW.height * scale * (window.devicePixelRatio || 1));
}
window.addEventListener('resize', resize);
resize();

function toCell(event) {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * VIEW.width;
  const y = (event.clientY - rect.top) / rect.height * VIEW.height;
  const g = boardGeometry(world);
  const cx = Math.floor((x - g.x) / g.cell);
  const cy = Math.floor((y - g.y) / g.cell);
  if (cx < 0 || cy < 0 || cx >= world.maze.cols || cy >= world.maze.rows) return null;
  return { x: cx, y: cy };
}

const input = new Input(canvas, toCell);
input.onAnyKey = (code) => {
  sound.ensure();
  if (screen === SCREEN.title && (code === 'Enter' || code === 'Space' || code === 'click')) {
    world.reset();
    screen = SCREEN.play;
  } else if (screen === SCREEN.over && (code === 'Enter' || code === 'click')) {
    world.reset();
    screen = SCREEN.play;
  }
};
input.onPause = () => {
  if (screen === SCREEN.play) screen = SCREEN.pause;
  else if (screen === SCREEN.pause) screen = SCREEN.play;
};

function react(events) {
  if (events & EVENT.step) sound.step();
  if (events & EVENT.bump) sound.bump();
  if (events & EVENT.gem) sound.gem();
  if (events & EVENT.dew) sound.dew();
  if (events & EVENT.key) sound.key();
  if (events & EVENT.gateOpen) sound.gateOpen();
  if (events & EVENT.wisp) sound.wisp();
  if (events & EVENT.flare) sound.flare();
  if (events & EVENT.compass) sound.compass();
  if (events & EVENT.chalk) sound.chalk();
  if (events & EVENT.levelClear && !world.finished) sound.clear();
  if (events & EVENT.gameOver) {
    sound.over(world.won);
    screen = SCREEN.over;
    if (world.score > best) {
      best = world.score;
      localStorage.setItem('gloaming-hedge-best', String(best));
    }
  }
}

function announce() {
  if (world.levelIndex !== announcedLevel) {
    announcedLevel = world.levelIndex;
    status.textContent = `Garden ${world.levelIndex + 1}, ${world.level.name}. ` +
      `Find ${world.level.keys} moon keys and reach the gate.`;
  }
}

let last = performance.now();
let accumulator = 0;
let clock = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  clock += dt;
  if (screen === SCREEN.play) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = world.step(STEP, input.snapshot(world.player));
      react(events);
      if (screen !== SCREEN.play) break;
    }
    announce();
  }
  const scale = canvas.width / VIEW.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  draw(ctx, world, screen, clock, best);
}
requestAnimationFrame(frame);

// A tiny handle for curious players in the console.
window.gloamingHedge = { world, formatTime };
