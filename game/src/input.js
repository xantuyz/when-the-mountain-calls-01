// Keyboard input. One keypress queues one action; the loop takes the queue
// once a frame, so a press between two frames is never lost or counted twice.
//
// Movement: arrows, vi keys (JKL + YUB diagonals; H is Eat Ration, A covers
// left) and WASD. D is the one clash — it moves right, except when a foe
// stands beside the player, when it defends instead (the loop decides, from
// the game state); the tactics panel says so while a fight is on.

export const ACTION_MOVE = 'move';
export const ACTION_EXAMINE = 'examine';
export const ACTION_PICKUP = 'pickup';
export const ACTION_RATION = 'ration';
export const ACTION_FLARE = 'flare';
export const ACTION_DEFEND = 'defend';
export const ACTION_WAIT = 'wait';
export const ACTION_RESTART = 'restart';
export const ACTION_NEW_SEED = 'newseed';
export const ACTION_CONFIRM = 'confirm';

const MOVES = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyA: [-1, 0],
  KeyS: [0, 1],
  // KeyH is Eat Ration (see below), not vi-left: A covers left.
  KeyJ: [0, 1],
  KeyK: [0, -1],
  KeyL: [1, 0],
  KeyY: [-1, -1],
  KeyU: [1, -1],
  KeyB: [-1, 1],
  // KeyN is new-seed (see below), so the down-right vi diagonal is arrows only.
};

export function createInput(target) {
  let queue = [];

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const code = event.code;
    if (code === 'KeyD') {
      // D defends in a fight, moves right otherwise; the loop decides.
      queue.push({ type: 'dKey', dx: 1, dy: 0 });
      event.preventDefault();
      return;
    }
    if (MOVES[code]) {
      const [dx, dy] = MOVES[code];
      queue.push({ type: ACTION_MOVE, dx, dy });
      event.preventDefault();
      return;
    }
    let action = null;
    if (code === 'KeyE') action = ACTION_EXAMINE;
    else if (code === 'KeyG') action = ACTION_PICKUP;
    else if (code === 'KeyH') action = ACTION_RATION;
    else if (code === 'KeyF') action = ACTION_FLARE;
    else if (code === 'KeyR') action = ACTION_RESTART;
    else if (code === 'KeyN') action = ACTION_NEW_SEED;
    else if (code === 'Period' || code === 'Space') action = code === 'Period' ? ACTION_WAIT : ACTION_CONFIRM;
    else if (code === 'Enter') action = ACTION_CONFIRM;
    if (action) {
      queue.push({ type: action });
      event.preventDefault();
    }
  });
  target.addEventListener('pointerdown', () => {
    queue.push({ type: ACTION_CONFIRM });
  });

  return {
    /** The actions queued since the last call, in order. */
    takeActions() {
      const taken = queue;
      queue = [];
      return taken;
    },
  };
}
