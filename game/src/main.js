// Boot and the one loop: one keypress is one turn. Input is taken once a
// frame, the player's action runs, the enemies answer, and the renderer
// paints what is there. The game moves between three screens: title, play
// and the run's end (victory or death).
//
// ?seed=N fixes the mountain. ?shot=cover|quest|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { createRandom } from './rng.js';
import { createWorld, adjacentEnemies } from './world.js';
import {
  playerMove, playerDefend, playerWait, playerFlare, playerRation,
  playerExamine, playerPickup, enemyPhase,
} from './encounter.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let world = createWorld(seed);
const renderer = createRenderer(canvas);

// Exposed for scripted playtests (puppeteer): the live world state.
window.__world = world;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;

  function announce(message) {
    status.textContent = message;
  }

  function newWorld(newSeed) {
    world = createWorld(newSeed);
    window.__world = world;
    screen = SCREEN_TITLE;
  }

  function startGame() {
    world = createWorld(world.seed);
    window.__world = world;
    screen = SCREEN_PLAY;
    announce(`Playing. Seed ${world.seed}. Find the standing stone in Pine Stair, region 2.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    announce(world.outcome === 'victory'
      ? `Victory. You came down from the mountain in ${world.turns} turns.`
      : `The mountain claims you. ${world.deathCause}.`);
  }

  /** Run one player action; a spent turn wakes the enemies. */
  function act(action) {
    if (screen === SCREEN_TITLE) {
      if (action.type === 'confirm' || action.type === 'move' || action.type === 'dKey') startGame();
      return;
    }
    if (screen === SCREEN_OVER) {
      if (action.type === 'restart') startGame();
      else if (action.type === 'newseed') newWorld(Math.floor(Math.random() * 4294967296));
      return;
    }
    let spent = false;
    if (action.type === 'move') spent = playerMove(world, action.dx, action.dy);
    else if (action.type === 'dKey') {
      if (adjacentEnemies(world).length > 0) spent = playerDefend(world);
      else spent = playerMove(world, action.dx, action.dy);
    } else if (action.type === 'examine') spent = playerExamine(world);
    else if (action.type === 'pickup') spent = playerPickup(world);
    else if (action.type === 'ration') spent = playerRation(world);
    else if (action.type === 'flare') spent = playerFlare(world);
    else if (action.type === 'defend') spent = playerDefend(world);
    else if (action.type === 'wait') spent = playerWait(world);
    else if (action.type === 'restart') {
      startGame();
      return;
    } else if (action.type === 'newseed') {
      newWorld(Math.floor(Math.random() * 4294967296));
      return;
    }
    if (spent) {
      enemyPhase(world);
      if (world.outcome) endGame();
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    for (const action of input.takeActions()) act(action);
    renderer.draw(world, screen);
  }

  announce('When the Mountain Calls. Press any key to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
