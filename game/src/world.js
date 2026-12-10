// The mountain: seeded map generation, the quest, the true clue, the gear,
// and the changed pass on the way back. This file never touches the DOM, so
// the world can be generated and tested in plain Node.
//
// The pass is 72x36 cells: nine regions in a 3x3 grid, each 24x12. Regions
// are walled off from each other except for one gate per shared border, so a
// gate is a real choke point. The gates are tiered by the region they lead
// into: regions 4-6 sit behind rockfall (Climbing Picks, found in region 3)
// and regions 7-9 behind a chasm (Rope, found in region 5). Mist patches
// guard the final approach (Ward Charm, found in region 6).

import { createRandom } from './rng.js';
import {
  COLS, ROWS, REGION_COLS, REGION_ROWS, REGIONS, TILE, PLAYER_MAX_HP,
} from './config.js';

const WALKABLE = new Set([TILE.path, TILE.grass, TILE.water, TILE.landmark, TILE.stone]);
const FLAVOR = [
  'A cairn of river stones marks where every climb begins.',
  'The first pine of the pass, older than the trail itself.',
  'Cold ash, and under it, something that was once a fire.',
  'Scratched bark, old bones. The wolves den here.',
  'The water does not move, and neither should you, for a while.',
  'The oak grew around an iron ring. Nobody remembers why.',
  'A broken altar. The mountain took the other half.',
  'The wind never stops here. It sounds like a voice.',
  'A cairn above the clouds. The whole pass lies below.',
];

/** Region index (0-8) of a cell. */
export function regionIndex(x, y) {
  const rx = Math.min(2, Math.floor(x / REGION_COLS));
  const ry = Math.min(2, Math.floor(y / REGION_ROWS));
  return ry * 3 + rx;
}

export function regionCenter(index) {
  return { x: (index % 3) * REGION_COLS + 12, y: Math.floor(index / 3) * REGION_ROWS + 6 };
}

function idx(x, y) {
  return y * COLS + x;
}

/** Build a fresh world for `seed`. Deterministic: same seed, same mountain. */
export function createWorld(seed) {
  const rng = createRandom(seed);
  const tiles = new Array(COLS * ROWS).fill(TILE.path);
  const corridor = new Set();

  // The seed alone fixes the quest: exactly one, and its target region.
  const questKind = ['relic', 'curse', 'beast'][seed % 3];
  const targetRegion = 6 + ((seed >> 3) % 3); // region 7, 8 or 9
  const target = REGIONS[targetRegion];

  const state = {
    seed,
    tiles,
    corridor,
    quest: {
      kind: questKind,
      targetRegion,
      targetName: questKind === 'relic' ? 'Sunstone Relic' : questKind === 'curse' ? 'the shrine' : 'Ghor Beast',
      landmarkName: target.landmark,
      done: false,
      clueFound: false,
      clueText: '',
    },
    stone: { x: 0, y: 0 },
    trailhead: { x: 0, y: 0 },
    gearItems: [],
    enemies: [],
    player: {
      x: 0, y: 0, hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP,
      gear: [], rations: 1, defending: false,
    },
    log: [],
    turns: 0,
    kills: 0,
    visited: new Set([0]),
    maxRegion: 1,
    returning: false,
    storm: false,
    banner: '',
    outcome: null,
    deathCause: '',
    gates: [],
    shortcut: null,
    oldGate: null,
    nextEnemyId: 1,
  };

  // ---- base terrain -------------------------------------------------------
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const r = regionIndex(x, y);
      tiles[idx(x, y)] = r === 0 ? TILE.grass : TILE.path;
    }
  }

  // ---- border walls + gates ----------------------------------------------
  // A wall runs down each internal border; one gate tile breaks it. The gate
  // glyph is the hazard that guards the region beyond it.
  const pairs = [];
  for (let ry = 0; ry < 3; ry += 1) {
    for (let rx = 0; rx < 3; rx += 1) {
      const here = ry * 3 + rx;
      if (rx < 2) pairs.push([here, here + 1, 'v']);
      if (ry < 2) pairs.push([here, here + 3, 'h']);
    }
  }
  for (const [a, b, dir] of pairs) {
    const toNumber = Math.max(a, b) + 1;
    const kind = toNumber >= 7 ? 'chasm' : toNumber >= 4 ? 'rockfall' : 'open';
    const gate = placeGate(state, rng, a, b, dir, kind);
    state.gates.push(gate);
  }

  // ---- corridors: region centre to each of its gates ----------------------
  // The L bends so its long leg never runs along the border wall: a corridor
  // crosses the wall only at its gate, or the wall would leak extra holes.
  for (const gate of state.gates) {
    const toGate = gate.dir === 'v' ? 'vh' : 'hv';
    const fromGate = gate.dir === 'v' ? 'hv' : 'vh';
    carveCorridor(state, regionCenter(gate.from), gate, toGate);
    carveCorridor(state, gate, regionCenter(gate.to), fromGate);
  }

  // ---- scattered obstacles (never on a corridor, gate or centre) ----------
  scatter(state, rng);

  // ---- mist: a ring around the quest landmark, plus patches in Cursewood --
  const targetCentre = regionCenter(targetRegion);
  const landmark = placeLandmark(state, rng, targetRegion, targetCentre);
  mistRing(state, rng, landmark);
  mistPatch(state, rng, 5, 4); // Cursewood

  // ---- landmarks in the other regions, and the standing stone ------------
  for (let r = 0; r < 9; r += 1) {
    if (r === targetRegion) continue;
    placeLandmark(state, rng, r, regionCenter(r));
  }
  const stoneAt = placeNear(state, rng, 1, regionCenter(1), 4);
  state.stone = stoneAt;
  tiles[idx(stoneAt.x, stoneAt.y)] = TILE.stone;

  // ---- the trailhead: the cairn in region 1, where the climb starts and ends
  const head = landmarkPos(state, 0);
  state.trailhead = head;
  state.player.x = head.x;
  state.player.y = head.y;

  // ---- gear ----------------------------------------------------------------
  placeGear(state, rng, 'torch', 1);
  placeGear(state, rng, 'picks', 2);
  placeGear(state, rng, 'rope', 4);
  placeGear(state, rng, 'ward', 5);
  placeGear(state, rng, 'ration', 0);
  placeGear(state, rng, 'ration', 1);
  placeGear(state, rng, 'ration', 3);

  // ---- the quest target ----------------------------------------------------
  if (questKind === 'relic') {
    state.gearItems.push({ x: landmark.x, y: landmark.y, kind: 'relic', taken: false });
  }

  // ---- enemies --------------------------------------------------------------
  spawnEnemies(state, rng);

  // ---- the return journey, planned now, sprung later -----------------------
  planReturn(state, rng);

  // ---- the true clue ---------------------------------------------------------
  state.quest.clueText = clueFor(state);

  return state;
}

/** The clue is always true: it names the target region and its landmark. */
export function clueFor(state) {
  const q = state.quest;
  const regionName = REGIONS[q.targetRegion].name;
  if (q.kind === 'relic') return `The Sunstone Relic waits at ${q.landmarkName} in ${regionName} (region ${q.targetRegion + 1}).`;
  if (q.kind === 'curse') return `Break the curse at ${q.landmarkName} in ${regionName} (region ${q.targetRegion + 1}) — bring the Ward Charm.`;
  return `Ghor Beast lairs at ${q.landmarkName} in ${regionName} (region ${q.targetRegion + 1}).`;
}

// ---- generation helpers ---------------------------------------------------

function placeGate(state, rng, a, b, dir, kind) {
  const tiles = state.tiles;
  let x;
  let y;
  if (dir === 'v') {
    // Vertical border: the wall is the last column of region a (x = 23 or 47).
    const wallX = ((a % 3) + 1) * REGION_COLS - 1;
    const y0 = Math.floor(a / 3) * REGION_ROWS;
    for (let yy = y0; yy < y0 + REGION_ROWS; yy += 1) tiles[idx(wallX, yy)] = TILE.rock;
    y = y0 + 2 + rng.int(REGION_ROWS - 4);
    x = wallX;
  } else {
    const wallY = (Math.floor(a / 3) + 1) * REGION_ROWS - 1;
    const x0 = (a % 3) * REGION_COLS;
    for (let xx = x0; xx < x0 + REGION_COLS; xx += 1) tiles[idx(xx, wallY)] = TILE.rock;
    x = x0 + 2 + rng.int(REGION_COLS - 4);
    y = wallY;
  }
  const glyph = kind === 'rockfall' ? TILE.rockfall : kind === 'chasm' ? TILE.chasm : TILE.path;
  tiles[idx(x, y)] = glyph;
  state.corridor.add(idx(x, y));
  return { x, y, from: a, to: b, kind, dir };
}

function carveCorridor(state, from, to, order) {
  const tiles = state.tiles;
  let x = from.x;
  let y = from.y;
  const carve = (cx, cy) => {
    const t = tiles[idx(cx, cy)];
    // Never pave over a gate's hazard, the stone or a landmark.
    if (t !== TILE.stone && t !== TILE.landmark && t !== TILE.rockfall && t !== TILE.chasm && t !== TILE.mist) {
      tiles[idx(cx, cy)] = TILE.path;
    }
    state.corridor.add(idx(cx, cy));
  };
  const horizontal = () => {
    while (x !== to.x) {
      carve(x, y);
      x += Math.sign(to.x - x);
    }
  };
  const vertical = () => {
    while (y !== to.y) {
      carve(x, y);
      y += Math.sign(to.y - y);
    }
  };
  if (order === 'vh') {
    vertical();
    horizontal();
  } else {
    horizontal();
    vertical();
  }
  carve(x, y);
}

function scatter(state, rng) {
  const tiles = state.tiles;
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const i = idx(x, y);
      if (state.corridor.has(i)) continue;
      const t = tiles[i];
      if (t !== TILE.path && t !== TILE.grass) continue;
      const r = regionIndex(x, y);
      const roll = rng.next();
      if (r === 1 || r === 5) {
        if (roll < 0.10) tiles[i] = TILE.pine;
        else if (roll < 0.15) tiles[i] = TILE.rock;
      } else if (r === 4) {
        if (roll < 0.12) tiles[i] = TILE.water;
        else if (roll < 0.17) tiles[i] = TILE.rock;
      } else if (r === 7 || r === 8) {
        if (roll < 0.12) tiles[i] = TILE.peak;
        else if (roll < 0.17) tiles[i] = TILE.rock;
      } else if (r === 3 || r === 4 || r === 5) {
        if (roll < 0.05) tiles[i] = TILE.rockfall;
        else if (roll < 0.11) tiles[i] = TILE.rock;
      } else if (roll < 0.07) {
        tiles[i] = TILE.rock;
      }
    }
  }
}

function placeLandmark(state, rng, region, centre) {
  const at = placeNear(state, rng, region, centre, 3);
  state.tiles[idx(at.x, at.y)] = TILE.landmark;
  return at;
}

/** A walkable tile near `centre` inside `region` (tries random, then scans). */
function placeNear(state, rng, region, centre, radius) {
  for (let tries = 0; tries < 60; tries += 1) {
    const x = centre.x + rng.range(-radius, radius);
    const y = centre.y + rng.range(-Math.min(3, radius), Math.min(3, radius));
    if (isFreeFloor(state, x, y) && regionIndex(x, y) === region) return { x, y };
  }
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (regionIndex(x, y) === region && isFreeFloor(state, x, y)) return { x, y };
    }
  }
  return centre;
}

function isFreeFloor(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
  const t = state.tiles[idx(x, y)];
  return t === TILE.path || t === TILE.grass;
}

function mistRing(state, rng, centre) {
  let placed = 0;
  for (let tries = 0; tries < 80 && placed < 7; tries += 1) {
    const x = centre.x + rng.range(-3, 3);
    const y = centre.y + rng.range(-2, 2);
    if (Math.abs(x - centre.x) + Math.abs(y - centre.y) < 2) continue;
    if (isFreeFloor(state, x, y) && !state.corridor.has(idx(x, y))) {
      state.tiles[idx(x, y)] = TILE.mist;
      placed += 1;
    }
  }
}

function mistPatch(state, rng, region, count) {
  const centre = regionCenter(region);
  let placed = 0;
  for (let tries = 0; tries < 60 && placed < count; tries += 1) {
    const x = centre.x + rng.range(-6, 6);
    const y = centre.y + rng.range(-3, 3);
    if (isFreeFloor(state, x, y) && !state.corridor.has(idx(x, y))) {
      state.tiles[idx(x, y)] = TILE.mist;
      placed += 1;
    }
  }
}

function placeGear(state, rng, kind, region) {
  const at = placeNear(state, rng, region, regionCenter(region), 7);
  state.gearItems.push({ x: at.x, y: at.y, kind, taken: false });
}

function spawnEnemies(state, rng) {
  const spawn = (kind, region, count) => {
    for (let n = 0; n < count; n += 1) {
      const at = placeNear(state, rng, region, regionCenter(region), 8);
      if (Math.abs(at.x - state.player.x) + Math.abs(at.y - state.player.y) < 4) continue;
      addEnemy(state, kind, at.x, at.y);
    }
  };
  const cluster = (kind, region, count) => {
    const at = placeNear(state, rng, region, regionCenter(region), 7);
    for (let n = 0; n < count; n += 1) {
      const x = at.x + rng.range(-1, 1);
      const y = at.y + rng.range(-1, 1);
      if (isFreeFloor(state, x, y) && !enemyAt(state, x, y)) addEnemy(state, kind, x, y);
    }
  };
  spawn('wolf', 3, 3);
  spawn('wolf', 5, 1);
  spawn('wolf', 7, 1);
  cluster('mite', 1, 3);
  cluster('mite', 2, 4);
  cluster('mite', 4, 3);
  spawn('crow', 4, 1);
  spawn('crow', 7, 1);
  spawn('crow', 8, 1);
  if (state.quest.kind === 'beast') {
    const lm = landmarkPos(state, state.quest.targetRegion);
    const offsets = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [2, 0], [0, 2]];
    for (const [dx, dy] of offsets) {
      if (isFreeFloor(state, lm.x + dx, lm.y + dy)) {
        addEnemy(state, 'boss', lm.x + dx, lm.y + dy);
        break;
      }
    }
  }
}

function landmarkPos(state, region) {
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (regionIndex(x, y) === region && state.tiles[idx(x, y)] === TILE.landmark) return { x, y };
    }
  }
  return regionCenter(region);
}

export function addEnemy(state, kind, x, y) {
  const defs = {
    wolf: { ch: 'w', hp: 3, dmg: 1 },
    mite: { ch: 'm', hp: 1, dmg: 1 },
    crow: { ch: 'c', hp: 2, dmg: 1 },
    boss: { ch: 'B', hp: 12, dmg: 2 },
  };
  const def = defs[kind];
  const enemy = {
    id: state.nextEnemyId,
    kind, ch: def.ch, x, y, hp: def.hp, maxHp: def.hp, dmg: def.dmg,
    rested: false, // boss / water-slowed creatures act every other turn
  };
  state.nextEnemyId += 1;
  state.enemies.push(enemy);
  return enemy;
}

/**
 * The return journey, planned at generation and sprung when the quest is
 * done: the gate the climber came through collapses ('X'), and a shortcut
 * gate opens on another border of the target region.
 */
function planReturn(state, rng) {
  const target = state.quest.targetRegion;
  const into = state.gates.filter((g) => g.to === target || g.from === target);
  into.sort((a, b) => Math.min(a.from, a.to) - Math.min(b.from, b.to));
  state.oldGate = into[0];
  // A second opening on the target region's border with its highest-numbered
  // neighbour: a wall tile today, a shortcut when the mountain stirs.
  const out = into[into.length - 1];
  // A second opening on the target region's border with its highest-numbered
  // neighbour: a wall tile today, a shortcut when the mountain stirs. The
  // border is vertical when the regions sit side by side (differ by 1).
  const low = Math.min(out.from, out.to);
  const vertical = Math.abs(out.from - out.to) === 1;
  let sx;
  let sy;
  for (let tries = 0; tries < 40; tries += 1) {
    if (vertical) {
      sx = ((low % 3) + 1) * REGION_COLS - 1;
      sy = Math.floor(low / 3) * REGION_ROWS + 2 + rng.int(REGION_ROWS - 4);
    } else {
      sy = (Math.floor(low / 3) + 1) * REGION_ROWS - 1;
      sx = (low % 3) * REGION_COLS + 2 + rng.int(REGION_COLS - 4);
    }
    if (state.tiles[idx(sx, sy)] === TILE.rock && !(sx === out.x && sy === out.y)) break;
  }
  state.shortcut = { x: sx, y: sy, from: low, to: Math.max(out.from, out.to), open: false };
}

/** The mountain stirs: collapse the old gate, open the shortcut, darken the sky. */
export function triggerReturn(state) {
  if (state.returning) return;
  state.returning = true;
  state.storm = true;
  const old = state.oldGate;
  state.tiles[idx(old.x, old.y)] = TILE.collapsed;
  const sc = state.shortcut;
  state.tiles[idx(sc.x, sc.y)] = TILE.path;
  state.corridor.add(idx(sc.x, sc.y));
  sc.open = true;
  state.banner = 'THE PASS HAS CHANGED — THE OLD GATE IS SHUT';
  log(state, 'THE MOUNTAIN STIRS! Rockfall seals the gate behind you.');
  log(state, 'A new gap has opened in the wall — find another way down.');
  // Two wolves descend while the storm rises.
  const rng = createRandom(state.seed + 991);
  for (let n = 0; n < 2; n += 1) {
    const region = rng.pick([...state.visited]);
    const at = placeNear(state, rng, region, regionCenter(region), 6);
    if (!enemyAt(state, at.x, at.y) && !(at.x === state.player.x && at.y === state.player.y)) {
      addEnemy(state, 'wolf', at.x, at.y);
    }
  }
}

// ---- queries used by play, combat and render ------------------------------

/** The tile glyph at a cell (out of bounds reads as rock). */
export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return TILE.rock;
  return state.tiles[idx(x, y)];
}

export function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.x === x && e.y === y) || null;
}

export function gearAt(state, x, y) {
  return state.gearItems.find((g) => !g.taken && g.x === x && g.y === y) || null;
}

/** Which gear, if any, a hazard tile demands before it can be crossed. */
export function hazardNeed(state, x, y) {
  const t = tileAt(state, x, y);
  if (t === TILE.rockfall) return 'picks';
  if (t === TILE.chasm) return 'rope';
  if (t === TILE.mist) return 'ward';
  return null;
}

/** True when the player, with their gear, may step onto the cell. */
export function passable(state, x, y) {
  const t = tileAt(state, x, y);
  if (WALKABLE.has(t)) return true;
  if (t === TILE.rockfall) return state.player.gear.includes('picks');
  if (t === TILE.chasm) return state.player.gear.includes('rope');
  if (t === TILE.mist) return state.player.gear.includes('ward');
  return false;
}

export function hasGear(state, kind) {
  return state.player.gear.includes(kind);
}

export function adjacentEnemies(state) {
  const { x, y } = state.player;
  return state.enemies.filter((e) => Math.abs(e.x - x) + Math.abs(e.y - y) === 1);
}

export function landmarkNameAt(state, x, y) {
  if (tileAt(state, x, y) !== TILE.landmark) return null;
  return REGIONS[regionIndex(x, y)].landmark;
}

/** Append to the log (kept short; the HUD shows the last four). */
export function log(state, message) {
  state.log.push(message);
  if (state.log.length > 8) state.log.splice(0, state.log.length - 8);
}

export function markVisited(state) {
  const r = regionIndex(state.player.x, state.player.y);
  state.visited.add(r);
  state.maxRegion = Math.max(state.maxRegion, r + 1);
}

// ---- the E key: examine, and the quest's completion ------------------------

/**
 * Examine what is beside (or under) the player: the standing stone reveals
 * the true clue; a landmark tells its story; the shrine, with the Ward
 * Charm, breaks the curse. Returns the message to log, or null.
 */
export function examine(state) {
  const { x, y } = state.player;
  const around = [];
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) around.push([x + dx, y + dy]);
  }
  for (const [cx, cy] of around) {
    if (tileAt(state, cx, cy) === TILE.stone) {
      if (!state.quest.clueFound) {
        state.quest.clueFound = true;
        return `The stone reads: ${state.quest.clueText}`;
      }
      return `The stone reads: ${state.quest.clueText}`;
    }
  }
  for (const [cx, cy] of around) {
    if (tileAt(state, cx, cy) === TILE.landmark) {
      const r = regionIndex(cx, cy);
      if (state.quest.kind === 'curse' && r === state.quest.targetRegion && !state.quest.done) {
        if (hasGear(state, 'ward')) {
          state.quest.done = true;
          triggerReturn(state);
          return 'You raise the Ward Charm. The curse shatters like ice — the mountain answers with a roar.';
        }
        return 'The shrine hums with the curse. It will not break without the Ward Charm.';
      }
      return `${REGIONS[r].landmark} — ${FLAVOR[r]}`;
    }
  }
  return 'Nothing here but stone and wind.';
}

/** Take gear (or the relic) lying under the player. Returns a message or null. */
export function pickupHere(state) {
  const item = gearAt(state, state.player.x, state.player.y);
  if (!item) return null;
  item.taken = true;
  if (item.kind === 'relic') {
    state.quest.done = true;
    triggerReturn(state);
    return 'You lift the Sunstone Relic — warm as a coal. The mountain stirs behind you.';
  }
  if (item.kind === 'ration') {
    state.player.rations += 1;
    return 'Picked up rations. Press H to eat one (+4 HP).';
  }
  state.player.gear.push(item.kind);
  const notes = {
    torch: 'Torch — wolves keep their distance, and dark places are lit.',
    picks: 'Climbing Picks — rockfall (%) can be crossed now.',
    rope: 'Rope — chasms (=) can be crossed now.',
    ward: 'Ward Charm — curse-mist (*) can be crossed now.',
  };
  return `Picked up ${notes[item.kind]}`;
}

/** Victory: quest done and standing on the trailhead cairn in region 1. */
export function checkWin(state) {
  if (state.outcome) return false;
  if (!state.quest.done) return false;
  const { x, y } = state.player;
  if (x === state.trailhead.x && y === state.trailhead.y) {
    state.outcome = 'victory';
    return true;
  }
  return false;
}

// ---- staging helpers (used only by ?shot=) --------------------------------

/** Move the player to a legal walkable cell (shot staging). */
export function placePlayer(state, x, y) {
  if (passable(state, x, y) && !enemyAt(state, x, y)) {
    state.player.x = x;
    state.player.y = y;
    markVisited(state);
    return true;
  }
  return false;
}

/** Give the player a piece of gear (shot staging). */
export function giveGear(state, kind) {
  if (kind === 'ration') {
    state.player.rations += 1;
    return;
  }
  if (!state.player.gear.includes(kind)) state.player.gear.push(kind);
}

/** A small JSON-safe summary, for determinism checks in Node. */
export function worldSummary(state) {
  return {
    seed: state.seed,
    tiles: state.tiles.join(''),
    quest: state.quest.kind,
    targetRegion: state.quest.targetRegion,
    clue: state.quest.clueText,
    gear: state.gearItems.map((g) => `${g.kind}@${g.x},${g.y}`),
    enemies: state.enemies.map((e) => `${e.kind}@${e.x},${e.y}`),
    stone: state.stone,
    trailhead: state.trailhead,
    oldGate: state.oldGate,
    shortcut: state.shortcut,
  };
}
