// Keyboard and mouse input for The Gloaming Hedge.
// Held keys steer the moth; one-shot keys (chalk, flare, compass) queue an
// action the world consumes on its next step. Clicking a neighbouring
// corridor also nudges the moth that way, for mouse-only players.

const KEY_DIRS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

export class Input {
  constructor(canvas, toCell) {
    this.held = [];
    this.queued = { chalk: false, flare: false, compass: false };
    this.clickedDir = null;
    this.onAnyKey = null;
    this.onPause = null;
    window.addEventListener('keydown', (event) => {
      if (KEY_DIRS[event.code] || event.code === 'Space') event.preventDefault();
      if (event.repeat) return;
      if (this.onAnyKey) this.onAnyKey(event.code);
      const dir = KEY_DIRS[event.code];
      if (dir && !this.held.includes(dir)) this.held.push(dir);
      if (event.code === 'Space') this.queued.chalk = true;
      if (event.code === 'KeyF') this.queued.flare = true;
      if (event.code === 'KeyC') this.queued.compass = true;
      if (event.code === 'KeyP' || event.code === 'Escape') {
        if (this.onPause) this.onPause();
      }
      this.sprint = event.shiftKey;
    });
    window.addEventListener('keyup', (event) => {
      const dir = KEY_DIRS[event.code];
      if (dir) this.held = this.held.filter((d) => d !== dir);
      this.sprint = event.shiftKey;
    });
    canvas.addEventListener('pointerdown', (event) => {
      if (this.onAnyKey) this.onAnyKey('click');
      const cell = toCell(event);
      if (cell) this.clickedDir = cell;
    });
  }

  /** The input snapshot for one world step; consumes queued one-shots. */
  snapshot(playerCell) {
    let dir = this.held[this.held.length - 1] || null;
    if (!dir && this.clickedDir && playerCell) {
      const dx = this.clickedDir.x - playerCell.x;
      const dy = this.clickedDir.y - playerCell.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        dir = dx === 1 ? 'east' : dx === -1 ? 'west' : dy === 1 ? 'south' : 'north';
      }
      this.clickedDir = null;
    }
    const snap = {
      dir,
      sprint: !!this.sprint,
      chalk: this.queued.chalk,
      flare: this.queued.flare,
      compass: this.queued.compass,
    };
    this.queued = { chalk: false, flare: false, compass: false };
    return snap;
  }
}
