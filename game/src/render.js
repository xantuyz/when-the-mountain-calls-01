// The renderer: everything the player sees, drawn as ASCII on one canvas.
// One fixed 1280x720 logical area: the pass on the left, the HUD on the
// right, the tactics panel and the controls below the map. No images, no
// external font — system monospace only.

import {
  COLS, ROWS, CELL, MAP_X, MAP_Y, HUD_X, HUD_W, VIEW_W, VIEW_H,
  REGIONS, TILE, GEAR_GLYPH, GEAR_NAME, PALETTE, TILE_COLOR,
  FONT_MAP, FONT_HUD, FONT_HUD_BOLD, FONT_TITLE, FONT_BIG, FONT_SMALL, CREDITS,
} from './config.js';
import { tileAt, enemyAt, gearAt, hasGear, regionIndex } from './world.js';
import { tacticsOptions, ENEMY_NAME } from './encounter.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const ENEMY_COLOR = { wolf: '#f87171', mite: '#fb923c', crow: '#c084fc', boss: '#ef4444' };
const HUD_CHAR_W = 46; // characters per HUD line at 13px Courier

function wrapText(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + (line ? ' ' : '') + word).length > width) {
      if (line) lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function text(str, x, y, color, font) {
    ctx.fillStyle = color;
    ctx.font = font || FONT_HUD;
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h, title) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (title) text(title, x + 8, y + 6, PALETTE.amber, FONT_HUD_BOLD);
  }

  function drawHeader(state) {
    text('WHEN THE MOUNTAIN CALLS', 8, 8, PALETTE.header, FONT_HUD_BOLD);
    const region = regionIndex(state.player.x, state.player.y);
    text(`SEED ${state.seed}  ·  REGION ${region + 1}/9 ${REGIONS[region].name}`, 400, 8, PALETTE.text, FONT_HUD);
    if (state.storm) {
      text('!! STORM — THE PASS HAS CHANGED !!', 880, 8, PALETTE.amber, FONT_HUD_BOLD);
    } else {
      text(`TURN ${state.turns}`, 1150, 8, PALETTE.muted, FONT_HUD);
    }
  }

  function drawMap(state) {
    ctx.fillStyle = state.storm ? PALETTE.stormBg : PALETTE.bg;
    ctx.fillRect(MAP_X, MAP_Y, COLS * CELL, ROWS * CELL);
    const playerRegion = regionIndex(state.player.x, state.player.y);
    const dark = REGIONS[playerRegion].dark;
    const see = hasGear(state, 'torch') ? 6 : 3;
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const px = MAP_X + x * CELL;
        const py = MAP_Y + y * CELL;
        if (dark && Math.max(Math.abs(x - state.player.x), Math.abs(y - state.player.y)) > see) {
          continue; // unseen in the dark of Cursewood
        }
        const foe = enemyAt(state, x, y);
        if (state.player.x === x && state.player.y === y) {
          ctx.fillStyle = '#3a2f00';
          ctx.fillRect(px, py, CELL, CELL);
          text('@', px + 2, py, TILE_COLOR['@'], FONT_MAP);
          continue;
        }
        if (foe) {
          text(foe.ch, px + 2, py, ENEMY_COLOR[foe.kind], foe.kind === 'boss' ? 'bold 12px "Courier New", Courier, monospace' : FONT_MAP);
          continue;
        }
        const item = gearAt(state, x, y);
        if (item) {
          const glyph = item.kind === 'relic' ? 'O' : GEAR_GLYPH[item.kind];
          text(glyph, px + 2, py, PALETTE.amber, 'bold 12px "Courier New", Courier, monospace');
          continue;
        }
        const t = tileAt(state, x, y);
        const color = state.storm && (t === '.' || t === ',') ? '#5a6274' : TILE_COLOR[t];
        text(t, px + 2, py, color || PALETTE.text, FONT_MAP);
      }
    }
    if (state.storm) {
      ctx.fillStyle = PALETTE.bannerBg;
      ctx.fillRect(MAP_X, MAP_Y, COLS * CELL, 22);
      text(state.banner || 'THE PASS HAS CHANGED', MAP_X + 8, MAP_Y + 4, PALETTE.bannerText, FONT_HUD_BOLD);
    }
  }

  function drawHud(state) {
    let y = MAP_Y;
    const region = regionIndex(state.player.x, state.player.y);
    // Seed + region
    panel(HUD_X, y, HUD_W, 44, 'SEED / REGION');
    text(`Seed ${state.seed}  —  Region ${region + 1}/9: ${REGIONS[region].name}`, HUD_X + 8, y + 24, PALETTE.text, FONT_HUD);
    y += 52;
    // Quest
    const q = state.quest;
    const statusText = q.done ? 'DONE — return to the Trailhead Cairn (region 1)' : 'IN PROGRESS';
    const statusLines = wrapText(`Status: ${statusText}`, HUD_CHAR_W);
    const questLines = wrapText(
      q.kind === 'relic' ? 'Recover the Sunstone Relic'
        : q.kind === 'curse' ? 'Break the curse at the shrine'
          : 'Drive out Ghor Beast (HP 12, dmg 2)',
      HUD_CHAR_W,
    );
    const questH = 28 + (questLines.length + statusLines.length) * 16;
    panel(HUD_X, y, HUD_W, questH, 'QUEST');
    questLines.forEach((line, i) => text(line, HUD_X + 8, y + 24 + i * 16, PALETTE.text, FONT_HUD));
    statusLines.forEach((line, i) => text(line, HUD_X + 8, y + 24 + questLines.length * 16 + i * 16, q.done ? PALETTE.green : PALETTE.amber, FONT_HUD));
    y += questH + 8;
    // Clue
    const clueLines = q.clueFound
      ? wrapText(`TRUE CLUE — ${q.clueText}`, HUD_CHAR_W)
      : ['Not found yet.', 'Examine the standing stone (S)', 'in Pine Stair, region 2.'];
    panel(HUD_X, y, HUD_W, 28 + clueLines.length * 16, 'CLUE');
    clueLines.forEach((line, i) => text(line, HUD_X + 8, y + 24 + i * 16, q.clueFound ? PALETTE.green : PALETTE.muted, FONT_HUD));
    y += 36 + clueLines.length * 16;
    // Gear
    const gearNames = state.player.gear.map((g) => `${GEAR_GLYPH[g]} ${GEAR_NAME[g]}`);
    const gearLines = gearNames.length > 0 ? gearNames : ['(none yet — find gear in the pass)'];
    if (state.player.rations > 0) gearLines.push(`E Rations x${state.player.rations}`);
    panel(HUD_X, y, HUD_W, 28 + gearLines.length * 16, 'GEAR');
    gearLines.forEach((line, i) => text(line, HUD_X + 8, y + 24 + i * 16, PALETTE.text, FONT_HUD));
    y += 36 + gearLines.length * 16;
    // HP + turns
    const filled = Math.round((state.player.hp / state.player.maxHp) * 10);
    const bar = `[${'#'.repeat(filled)}${'-'.repeat(10 - filled)}]`;
    panel(HUD_X, y, HUD_W, 44, null);
    text(`HP ${bar} ${state.player.hp}/${state.player.maxHp}`, HUD_X + 8, y + 6, state.player.hp <= 3 ? PALETTE.red : PALETTE.green, FONT_HUD_BOLD);
    text(`TURNS ${state.turns}   SLAIN ${state.kills}`, HUD_X + 8, y + 24, PALETTE.text, FONT_HUD);
    y += 52;
    // Minimap 3x3
    const mmSize = 30;
    const mmGap = 6;
    const mmH = 28 + mmSize * 3 + mmGap * 2 + 4;
    panel(HUD_X, y, HUD_W, mmH, 'PASS — MINIMAP 3x3');
    for (let ry = 0; ry < 3; ry += 1) {
      for (let rx = 0; rx < 3; rx += 1) {
        const r = ry * 3 + rx;
        const mx = HUD_X + 8 + rx * (mmSize + mmGap);
        const my = y + 24 + ry * (mmSize + mmGap);
        ctx.fillStyle = state.visited.has(r) ? '#232a38' : '#10131a';
        ctx.fillRect(mx, my, mmSize, mmSize);
        ctx.strokeStyle = r === region ? PALETTE.amber : PALETTE.panelEdge;
        ctx.lineWidth = r === region ? 2 : 1;
        ctx.strokeRect(mx + 0.5, my + 0.5, mmSize - 1, mmSize - 1);
        ctx.lineWidth = 1;
        text(String(r + 1), mx + 10, my + 7, r === region ? PALETTE.amber : PALETTE.text, FONT_HUD_BOLD);
        if (r === q.targetRegion) text('!', mx + 21, my + 7, PALETTE.red, FONT_HUD_BOLD);
      }
    }
    text('! = quest region', HUD_X + 130, y + 24, PALETTE.muted, FONT_SMALL);
    if (state.returning) text('PASS: CHANGED', HUD_X + 130, y + 42, PALETTE.amber, FONT_HUD_BOLD);
    y += mmH + 8;
    // Log
    const logLines = state.log.slice(-4);
    panel(HUD_X, y, HUD_W, 28 + logLines.length * 16, 'LOG');
    logLines.forEach((line, i) => {
      wrapText(line, HUD_CHAR_W).slice(0, 1).forEach((part, j) => {
        text(part, HUD_X + 8, y + 24 + (i + j) * 16, PALETTE.muted, FONT_HUD);
      });
    });
  }

  function drawTactics(state) {
    const x = MAP_X;
    const y = 474;
    const w = COLS * CELL;
    const h = 126;
    const tactics = tacticsOptions(state);
    panel(x, y, w, h, tactics ? `TACTICS — ${tactics.foes} beside you!` : 'TACTICS');
    if (!tactics) {
      text('The pass is quiet. No foe stands beside you.', x + 8, y + 26, PALETTE.text, FONT_HUD);
      text('A gate is one tile wide: fight there and foes can only come at you one at a time.', x + 8, y + 46, PALETTE.muted, FONT_HUD);
      text('Water slows foes. Wolves fear your torch within 2 tiles. Crows shoot from 3 tiles away.', x + 8, y + 66, PALETTE.muted, FONT_HUD);
      text('Find the standing stone (S) in Pine Stair, region 2 — it tells the truth about your quest.', x + 8, y + 86, PALETTE.muted, FONT_HUD);
      return;
    }
    text('Choose — each key spends one turn:', x + 8, y + 26, PALETTE.text, FONT_HUD);
    tactics.options.forEach((opt, i) => {
      text(`[${opt.key}] ${opt.label} — ${opt.desc}`, x + 8, y + 46 + i * 18, PALETTE.text, FONT_HUD);
    });
  }

  function drawFooter(state) {
    const y = 608;
    text('Move: Arrows / JKL + YUB / WASD  ·  E examine  ·  G take  ·  H eat ration  ·  F flare  ·  D defend  ·  . wait', 8, y, PALETTE.muted, FONT_HUD);
    text('R restart after the end  ·  N new mountain (new seed)', 8, y + 20, PALETTE.muted, FONT_HUD);
    text('. path   # rock   ^ peak   ~ water   T pine   % rockfall   = chasm   * curse-mist   M landmark   S stone', 8, y + 44, PALETTE.muted, FONT_SMALL);
    text(CREDITS, 8, y + 66, PALETTE.muted, FONT_SMALL);
    if (state.returning) {
      text('PASS CHANGED: the old gate is shut — find the new gap in the wall.', 8, y + 88, PALETTE.amber, FONT_HUD_BOLD);
    }
  }

  function drawTitle(state) {
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const art = [
      '              /\\',
      '             /  \\        /\\',
      '            / /\\ \\      /  \\',
      '           / /  \\ \\    / /\\ \\',
      '          /_/    \\_\\  /_/  \\_\\',
      '         ~~~~~~~~~~~~~~~~~~~~~~~~~',
    ];
    art.forEach((line, i) => text(line, 430, 150 + i * 22, '#5a6274', 'bold 18px "Courier New", Courier, monospace'));
    text('WHEN THE MOUNTAIN CALLS', 330, 90, PALETTE.header, FONT_TITLE);
    text('An ASCII roguelike in nine regions, one keyboard turn at a time.', 330, 300, PALETTE.text, FONT_HUD);
    const teaser = state.quest.kind === 'relic'
      ? 'This climb: recover the Sunstone Relic.'
      : state.quest.kind === 'curse'
        ? 'This climb: break the curse at the shrine.'
        : 'This climb: drive out Ghor Beast.';
    text(`${teaser}  Each seed sets one quest — relic, curse or beast.`, 330, 326, PALETTE.amber, FONT_HUD);
    text(`SEED ${state.seed}  ·  9 regions  ·  gear gates the dangers  ·  death ends the run`, 330, 352, PALETTE.muted, FONT_HUD);
    text('Press any key to begin', 480, 420, PALETTE.green, FONT_BIG);
    text('Move: Arrows / JKL + YUB / WASD   ·   E examine   ·   G take   ·   H ration   ·   F flare   ·   D defend   ·   . wait', 300, 480, PALETTE.muted, FONT_HUD);
    text(CREDITS, 330, 660, PALETTE.muted, FONT_SMALL);
  }

  function drawEnd(state) {
    ctx.fillStyle = 'rgba(8, 10, 14, 0.82)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = 680;
    const h = 380;
    const x = (VIEW_W - w) / 2;
    const y = 150;
    panel(x, y, w, h, null);
    const win = state.outcome === 'victory';
    text(win ? 'VICTORY' : 'THE MOUNTAIN CLAIMS YOU', x + 32, y + 24, win ? PALETTE.green : PALETTE.red, FONT_BIG);
    const outcome = win
      ? state.quest.kind === 'relic'
        ? 'You came down from the mountain, relic and all — the pass let you go.'
        : state.quest.kind === 'curse'
          ? 'The curse is broken and the mountain lets you go — you came down from the pass.'
          : 'Ghor Beast is driven out and the mountain lets you go — you came down from the pass.'
      : state.deathCause || 'Your climb ends here.';
    wrapText(outcome, 66).forEach((line, i) => text(line, x + 32, y + 64 + i * 18, PALETTE.text, FONT_HUD));
    const q = state.quest;
    const lines = [
      `Quest: ${q.kind === 'relic' ? 'Recover the Sunstone Relic' : q.kind === 'curse' ? 'Break the curse' : 'Drive out Ghor Beast'} — ${q.done ? 'DONE' : 'not finished'}`,
      `Turns: ${state.turns}    Foes slain: ${state.kills}    Farthest region: ${state.maxRegion}/9`,
      `Regions visited: ${state.visited.size}/9    Seed: ${state.seed}`,
    ];
    lines.forEach((line, i) => text(line, x + 32, y + 130 + i * 20, PALETTE.text, FONT_HUD));
    text('Press R to climb again  ·  N for a new mountain', x + 32, y + 220, PALETTE.amber, FONT_HUD);
    text(CREDITS, x + 32, y + 330, PALETTE.muted, FONT_SMALL);
  }

  return {
    draw(state, screen) {
      ctx.fillStyle = PALETTE.bg;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      if (screen === SCREEN_TITLE) {
        drawTitle(state);
        return;
      }
      drawHeader(state);
      drawMap(state);
      drawHud(state);
      drawTactics(state);
      drawFooter(state);
      if (screen === SCREEN_OVER) drawEnd(state);
    },
  };
}
