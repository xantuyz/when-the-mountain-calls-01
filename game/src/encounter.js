// Encounters: bump-to-attack combat, the enemy minds, and the tactical
// choices the panel offers. One player action is one turn; the enemies move
// after it. Nothing here touches the DOM.

import { PLAYER_DMG, RATION_HEAL, REGIONS, TILE } from './config.js';
import {
  tileAt, enemyAt, passable, hazardNeed, hasGear, log, markVisited,
  pickupHere, checkWin, examine, regionIndex,
} from './world.js';

export const ENEMY_NAME = {
  wolf: 'Crag Wolf',
  mite: 'Stone Mite',
  crow: 'Gale Crow',
  boss: 'Ghor Beast',
};

const ENEMY_FLOOR = new Set([TILE.path, TILE.grass, TILE.water, TILE.landmark, TILE.stone]);

/** Terrain an enemy may step on: open ground and water, never a hazard or wall. */
function enemyPassable(state, x, y) {
  if (!ENEMY_FLOOR.has(tileAt(state, x, y))) return false;
  if (enemyAt(state, x, y)) return false;
  if (state.player.x === x && state.player.y === y) return false;
  return true;
}

function dist(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/** Hurt the player; a braced player takes half and ripostes for 1. */
function damagePlayer(state, enemy, dmg) {
  let dealt = dmg;
  let countered = false;
  if (state.player.defending) {
    dealt = Math.floor(dmg / 2);
    state.player.defending = false;
    countered = true;
  }
  state.player.hp -= dealt;
  if (countered) {
    enemy.hp -= 1;
    log(state, `You brace — the ${ENEMY_NAME[enemy.kind]}'s hit glances off (${dealt}), and you riposte (1).`);
    if (enemy.hp <= 0) slay(state, enemy, 'Your riposte finishes it.');
  } else {
    log(state, `The ${ENEMY_NAME[enemy.kind]} hits you for ${dealt}. (${state.player.hp}/${state.player.maxHp} HP)`);
  }
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.outcome = 'death';
    state.deathCause = `Slain by ${ENEMY_NAME[enemy.kind]} in ${regionNameOf(state)}`;
  }
}

function regionNameOf(state) {
  const r = regionIndex(state.player.x, state.player.y);
  return `${REGIONS[r].name} (region ${r + 1})`;
}

function slay(state, enemy, note) {
  state.enemies = state.enemies.filter((e) => e !== enemy);
  state.kills += 1;
  log(state, `${note || ''} The ${ENEMY_NAME[enemy.kind]} falls. (${state.kills} slain)`);
}

/** The player's bump attack: 2 damage to the enemy in the way. */
function attackEnemy(state, enemy) {
  enemy.hp -= PLAYER_DMG;
  if (enemy.hp <= 0) {
    slay(state, enemy, `You strike the ${ENEMY_NAME[enemy.kind]} (${PLAYER_DMG}).`);
  } else {
    log(state, `You strike the ${ENEMY_NAME[enemy.kind]} (${PLAYER_DMG}) — it has ${enemy.hp} HP left.`);
  }
}

// ---- player actions: each returns true when it spends a turn --------------

/**
 * Step (or bump-attack) in direction (dx, dy). A blocked hazard names the
 * gear it needs; a wall just says so. Returns true when a turn was spent.
 */
export function playerMove(state, dx, dy) {
  if (state.outcome) return false;
  state.player.defending = false;
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  const foe = enemyAt(state, nx, ny);
  if (foe) {
    attackEnemy(state, foe);
    return true;
  }
  if (!passable(state, nx, ny)) {
    const need = hazardNeed(state, nx, ny);
    const glyph = tileAt(state, nx, ny);
    if (need === 'picks') log(state, 'Blocked: rockfall (%) — need Climbing Picks.');
    else if (need === 'rope') log(state, 'Blocked: chasm (=) — need Rope.');
    else if (need === 'ward') log(state, 'Blocked: curse-mist (*) — need the Ward Charm.');
    else if (glyph === TILE.collapsed) log(state, 'Blocked: the gate has collapsed. The mountain sealed it.');
    else log(state, 'Blocked: the way is shut.');
    return false;
  }
  state.player.x = nx;
  state.player.y = ny;
  markVisited(state);
  const picked = pickupHere(state);
  if (picked) log(state, picked);
  if (state.quest.done) checkWin(state);
  return true;
}

/** Brace: the next hit is halved and you riposte for 1. */
export function playerDefend(state) {
  if (state.outcome) return false;
  state.player.defending = true;
  log(state, 'You brace behind your guard — the next hit is halved, and you will riposte (1).');
  return true;
}

/** Wait a turn: let the enemy come to you, into a choke point. */
export function playerWait(state) {
  if (state.outcome) return false;
  state.player.defending = false;
  log(state, 'You hold your ground and wait.');
  return true;
}

/** Torch flare: every wolf within 3 tiles is driven back two steps. */
export function playerFlare(state) {
  if (state.outcome) return false;
  if (!hasGear(state, 'torch')) {
    log(state, 'You have no torch to flare.');
    return false;
  }
  const { x, y } = state.player;
  let driven = 0;
  for (const e of state.enemies) {
    if (e.kind !== 'wolf') continue;
    if (dist(e.x, e.y, x, y) > 3) continue;
    driven += 1;
    for (let step = 0; step < 2; step += 1) fleeStep(state, e);
  }
  if (driven === 0) log(state, 'You raise the torch — no wolf is close enough to fear it.');
  else log(state, `The flare drives ${driven} ${driven === 1 ? 'wolf' : 'wolves'} back!`);
  return true;
}

/** Eat a ration: +4 HP. */
export function playerRation(state) {
  if (state.outcome) return false;
  if (state.player.rations <= 0) {
    log(state, 'No rations left.');
    return false;
  }
  if (state.player.hp >= state.player.maxHp) {
    log(state, 'Already at full health — save the ration.');
    return false;
  }
  state.player.rations -= 1;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + RATION_HEAL);
  log(state, `You eat a ration. +${RATION_HEAL} HP (${state.player.hp}/${state.player.maxHp}).`);
  return true;
}

/** Examine the stone, a landmark or the shrine. */
export function playerExamine(state) {
  if (state.outcome) return false;
  state.player.defending = false;
  const message = examine(state);
  if (message) log(state, message);
  return true;
}

/** Pick up whatever lies underfoot (G also works beside a takeable tile). */
export function playerPickup(state) {
  if (state.outcome) return false;
  const message = pickupHere(state);
  if (message) {
    log(state, message);
    return true;
  }
  log(state, 'Nothing to take here.');
  return false;
}

// ---- the enemy phase -------------------------------------------------------

/** Every living enemy takes its turn after the player. */
export function enemyPhase(state) {
  if (state.outcome) return;
  for (const enemy of [...state.enemies]) {
    if (state.outcome) return;
    if (!state.enemies.includes(enemy)) continue; // slain by a riposte
    if (enemy.hp <= 0) continue;
    const slow = enemy.kind === 'boss' || tileAt(state, enemy.x, enemy.y) === TILE.water;
    if (slow) {
      enemy.rested = !enemy.rested;
      if (enemy.rested) continue; // water and the beast: one move every other turn
    }
    if (enemy.kind === 'wolf') wolfTurn(state, enemy);
    else if (enemy.kind === 'mite') miteTurn(state, enemy);
    else if (enemy.kind === 'crow') crowTurn(state, enemy);
    else if (enemy.kind === 'boss') bossTurn(state, enemy);
  }
  state.turns += 1;
}

function adjacentToPlayer(state, e) {
  return dist(e.x, e.y, state.player.x, state.player.y) === 1;
}

function wolfTurn(state, e) {
  const { x, y } = state.player;
  const d = dist(e.x, e.y, x, y);
  if (hasGear(state, 'torch') && d <= 2) {
    fleeStep(state, e);
    log(state, 'The wolf keeps its distance from your torch.');
    return;
  }
  if (d === 1) {
    damagePlayer(state, e, e.dmg);
    return;
  }
  // Close in — but spread out: a wolf prefers a flank no other wolf holds,
  // so two wolves do not pile onto the same side of you.
  const options = freeSteps(state, e);
  if (options.length === 0) return;
  const best = options
    .map(([ox, oy]) => ({ ox, oy, d: dist(ox, oy, x, y), flank: isFlank(state, e, ox, oy) }))
    .sort((a, b) => (a.d - b.d) || (b.flank - a.flank));
  stepTo(state, e, best[0].ox, best[0].oy);
}

function isFlank(state, self, x, y) {
  const { px, py } = { px: state.player.x, py: state.player.y };
  if (dist(x, y, px, py) !== 1) return 0;
  for (const other of state.enemies) {
    if (other === self || other.kind !== 'wolf') continue;
    if (dist(other.x, other.y, x, y) === 1) return 0; // a pack-mate already holds this side
  }
  return 1;
}

function miteTurn(state, e) {
  if (adjacentToPlayer(state, e)) {
    damagePlayer(state, e, e.dmg);
    return;
  }
  const options = freeSteps(state, e);
  if (options.length === 0) return;
  const { x, y } = state.player;
  const best = options
    .map(([ox, oy]) => ({ ox, oy, d: dist(ox, oy, x, y) }))
    .sort((a, b) => a.d - b.d);
  stepTo(state, e, best[0].ox, best[0].oy);
}

function crowTurn(state, e) {
  const { x, y } = state.player;
  const d = dist(e.x, e.y, x, y);
  if (d === 1) {
    fleeStep(state, e);
    return;
  }
  if (d <= 3 && lineClear(state, e.x, e.y, x, y)) {
    damagePlayer(state, e, e.dmg);
    log(state, 'The crow shrieks and dives at you from above!');
    return;
  }
  if (d > 3) {
    const options = freeSteps(state, e);
    if (options.length === 0) return;
    const best = options
      .map(([ox, oy]) => ({ ox, oy, d: dist(ox, oy, x, y) }))
      .sort((a, b) => a.d - b.d);
    stepTo(state, e, best[0].ox, best[0].oy);
  }
}

function bossTurn(state, e) {
  if (adjacentToPlayer(state, e)) {
    damagePlayer(state, e, e.dmg);
    return;
  }
  const options = freeSteps(state, e);
  if (options.length === 0) return;
  const { x, y } = state.player;
  const best = options
    .map(([ox, oy]) => ({ ox, oy, d: dist(ox, oy, x, y) }))
    .sort((a, b) => a.d - b.d);
  stepTo(state, e, best[0].ox, best[0].oy);
}

/** The four orthogonal steps an enemy could take this turn. */
function freeSteps(state, e) {
  const out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = e.x + dx;
    const ny = e.y + dy;
    if (enemyPassable(state, nx, ny)) out.push([nx, ny]);
  }
  return out;
}

function stepTo(state, e, x, y) {
  e.x = x;
  e.y = y;
}

/** One step directly away from the player, if there is room. */
function fleeStep(state, e) {
  const { x, y } = state.player;
  const options = freeSteps(state, e);
  if (options.length === 0) return;
  const best = options
    .map(([ox, oy]) => ({ ox, oy, d: dist(ox, oy, x, y) }))
    .sort((a, b) => b.d - a.d);
  stepTo(state, e, best[0].ox, best[0].oy);
}

/** True when no wall, peak, pine or collapsed gate lies between two cells. */
function lineClear(state, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 1; i < steps; i += 1) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    const t = tileAt(state, x, y);
    if (t === TILE.rock || t === TILE.peak || t === TILE.pine || t === TILE.collapsed) return false;
  }
  return true;
}

// ---- the tactics panel -----------------------------------------------------

/**
 * What the TACTICS panel shows right now: the real choices, each with its
 * trade-off, or null when no enemy stands beside the player.
 */
export function tacticsOptions(state) {
  const foes = state.enemies.filter((e) => dist(e.x, e.y, state.player.x, state.player.y) === 1);
  if (foes.length === 0) return null;
  const names = [...new Set(foes.map((e) => ENEMY_NAME[e.kind]))].join(' + ');
  const options = [
    {
      key: 'A', label: 'Attack', desc: `Bump into a foe — ${PLAYER_DMG} dmg. ${names} beside you.`,
    },
    {
      key: 'D', label: 'Defend', desc: 'Brace: next hit halved, riposte 1. Best when outnumbered.',
    },
    {
      key: '.', label: 'Wait', desc: 'Hold this ground — lure them into the gate, one at a time.',
    },
  ];
  if (hasGear(state, 'torch') && foes.some((e) => e.kind === 'wolf')) {
    options.push({ key: 'F', label: 'Torch flare', desc: 'Drive the wolves back 2 steps. Costs a turn.' });
  }
  if (state.player.rations > 0 && state.player.hp < state.player.maxHp) {
    options.push({ key: 'H', label: 'Eat ration', desc: `+${RATION_HEAL} HP (${state.player.rations} left).` });
  }
  return { foes: names, options };
}
