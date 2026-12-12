// Screenshot scenes behind ?shot=title|play|gate|deep.
// Each scene plays the real rules forward with a pathfinding autopilot —
// it hunts moon keys, chalks a dead end, threads the compass and makes for
// the gate — so every frame is a moment a player could really reach.

import { STEP } from './config.js';
import { findPath } from './maze.js';
import { SCREEN } from './render.js';

function dirToward(from, to) {
  if (to.x > from.x) return 'east';
  if (to.x < from.x) return 'west';
  if (to.y > from.y) return 'south';
  return 'north';
}

/** Fly the moth along real paths until stop(world) or the step budget ends. */
function autopilot(world, stop, budgetSeconds = 240) {
  const steps = Math.floor(budgetSeconds / STEP);
  for (let i = 0; i < steps; i++) {
    if (stop(world)) return;
    let dir = null;
    if (!world.player.moving) {
      const goal = world.nearestGoal();
      const path = findPath(world.maze, 0, 0, world.player, goal);
      if (path.length > 1) dir = dirToward(path[0], path[1]);
    }
    world.step(STEP, { dir, sprint: false, chalk: false, flare: false, compass: false });
    if (world.finished) return;
  }
}

function idle(world, seconds) {
  for (let i = 0; i < seconds / STEP; i++) {
    world.step(STEP, { dir: null, sprint: false, chalk: false, flare: false, compass: false });
  }
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    // Mid-garden: one key in hand, map half filled, compass thread lit.
    autopilot(world, (w) => w.keysHeld >= 1 && w.steps > 26);
    autopilot(world, (w) => w.steps > 44);
    world.step(STEP, { dir: null, sprint: false, chalk: true, flare: false, compass: true });
    idle(world, 0.4);
    return SCREEN.play;
  }
  if (name === 'gate') {
    // Every key gathered, the gate open and glowing a few steps ahead.
    autopilot(world, (w) => w.gateOpen() &&
      Math.abs(w.player.x - w.maze.gate.x) + Math.abs(w.player.y - w.maze.gate.y) <= 4);
    idle(world, 0.3);
    return SCREEN.play;
  }
  if (name === 'deep') {
    // A later, darker garden under a lantern flare: the whole maze revealed.
    autopilot(world, (w) => w.levelIndex >= 2 && w.steps > 30, 420);
    world.step(STEP, { dir: null, sprint: false, chalk: false, flare: true, compass: false });
    idle(world, 0.5);
    return SCREEN.play;
  }
  // Title over the first garden, lantern lit, map already breathing.
  autopilot(world, (w) => w.steps > 10);
  idle(world, 0.3);
  return SCREEN.title;
}
