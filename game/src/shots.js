// The screenshot scenes behind ?shot=cover|quest|return|end. Each one stages
// a legal game state — positions a real game could reach, gear a real climb
// could hold, the quest finished through the real completion code — and the
// renderer then paints it exactly as it paints live play. The same seed
// always gives the same frame.
//
// Seed 7 (the shots' seed): a curse quest, target Old Shrine, region 7.

import { COLS, ROWS, TILE } from './config.js';
import {
  tileAt, regionIndex, regionCenter, placePlayer, giveGear, addEnemy,
  markVisited, log,
} from './world.js';
import { playerExamine } from './encounter.js';
import { checkWin } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

/** The landmark tile ('M') of a region. */
function landmarkOf(state, region) {
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (regionIndex(x, y) === region && tileAt(state, x, y) === TILE.landmark) return { x, y };
    }
  }
  return regionCenter(region);
}

/** A walkable tile near a point (scans outward until it finds one). */
function freeNear(state, cx, cy) {
  for (let r = 0; r < 10; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        const x = cx + dx;
        const y = cy + dy;
        const t = tileAt(state, x, y);
        if ((t === TILE.path || t === TILE.grass) && placePlayer(state, x, y)) return { x, y };
      }
    }
  }
  return { x: state.player.x, y: state.player.y };
}

/** A free tile next to a point, for staging an enemy beside the player. */
function freeBeside(state, cx, cy) {
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1]]) {
    const x = cx + dx;
    const y = cy + dy;
    const t = tileAt(state, x, y);
    if (t === TILE.path || t === TILE.grass) return { x, y };
  }
  return null;
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * `state` is a fresh world for the shot's seed; staging only moves the
 * player, hands out gear and spawns foes through the game's own helpers.
 */
export function stageShot(name, state) {
  if (name === 'quest') return stageQuest(state);
  if (name === 'return') return stageReturn(state);
  if (name === 'end') return stageEnd(state);
  return stageCover(state);
}

function stageCover(state) {
  // Mid-climb in Wolf Crag, region 4: torch and picks in hand, the true
  // clue already found, a wolf beside the player so the tactics panel opens.
  // A real climb here would have crossed regions 1-3 on the way.
  giveGear(state, 'torch');
  giveGear(state, 'picks');
  state.quest.clueFound = true;
  state.turns = 23;
  state.kills = 3;
  [0, 1, 2, 3].forEach((r) => state.visited.add(r));
  state.maxRegion = 4;
  const centre = regionCenter(3);
  const at = freeNear(state, centre.x, centre.y);
  const beside = freeBeside(state, at.x, at.y);
  if (beside) addEnemy(state, 'wolf', beside.x, beside.y);
  const far = freeBeside(state, at.x + 3, at.y - 1);
  if (far) addEnemy(state, 'wolf', far.x, far.y);
  log(state, 'The stone reads: Break the curse at the Broken Altar in Old Shrine (region 7) — bring the Ward Charm.');
  log(state, 'You found the Climbing Picks. Rockfall (%) can be crossed now.');
  log(state, 'A Crag Wolf bars the way!');
  return { screen: SCREEN_PLAY };
}

function stageQuest(state) {
  // Beside the standing stone in Pine Stair, region 2: the examine key is
  // pressed for real, so the clue is revealed by the game's own code.
  giveGear(state, 'torch');
  state.turns = 8;
  const stone = state.stone;
  const at = freeBeside(state, stone.x, stone.y) || { x: stone.x, y: stone.y };
  placePlayer(state, at.x, at.y);
  playerExamine(state);
  log(state, 'The stone is old. Older than the trail.');
  return { screen: SCREEN_PLAY };
}

function stageReturn(state) {
  // The curse broken at the Broken Altar, through the real examine path:
  // the mountain stirs, the old gate collapses, the shortcut opens.
  giveGear(state, 'torch');
  giveGear(state, 'picks');
  giveGear(state, 'rope');
  giveGear(state, 'ward');
  state.quest.clueFound = true;
  state.turns = 41;
  state.kills = 5;
  // A real climb to region 7 crossed regions 1-6 on the way up.
  [0, 1, 2, 3, 4, 5, 6].forEach((r) => state.visited.add(r));
  state.maxRegion = 7;
  const lm = landmarkOf(state, state.quest.targetRegion);
  const at = freeBeside(state, lm.x, lm.y) || lm;
  placePlayer(state, at.x, at.y);
  playerExamine(state);
  return { screen: SCREEN_PLAY };
}

function stageEnd(state) {
  // The whole climb, finished: quest done through the real path, then home
  // to the Trailhead Cairn, where the win is checked by the real code.
  stageReturn(state);
  state.turns = 58;
  state.kills = 6;
  placePlayer(state, state.trailhead.x, state.trailhead.y);
  checkWin(state);
  log(state, 'You came down from the mountain.');
  return { screen: SCREEN_OVER };
}
