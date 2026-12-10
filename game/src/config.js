// Every tuning number, name and colour for When the Mountain Calls, in one
// place. No rule below depends on the screen size: the canvas is a fixed
// 1280x720 logical area and the renderer scales it to the window.

// ---- the pass ------------------------------------------------------------

/** The whole pass, in cells: 9 regions in a 3x3 grid, each 24x12. */
export const COLS = 72;
export const ROWS = 36;
export const REGION_COLS = 24;
export const REGION_ROWS = 12;

/** Canvas logical size (the screenshots are taken at this size). */
export const VIEW_W = 1280;
export const VIEW_H = 720;

/** Map area on the canvas: cell size 12, so 72x36 cells fill 864x432. */
export const CELL = 12;
export const MAP_X = 8;
export const MAP_Y = 34;
export const HUD_X = 880;
export const HUD_W = 392;

/** The nine regions, row-major: region number is index + 1. */
export const REGIONS = [
  { name: 'Low Meadow', landmark: 'Trailhead Cairn', dark: false },
  { name: 'Pine Stair', landmark: 'The First Pine', dark: false },
  { name: 'Ashen Hollow', landmark: 'Ashen Altar', dark: false },
  { name: 'Wolf Crag', landmark: 'The Wolf Den', dark: false },
  { name: 'Still Tarn', landmark: 'The Still Tarn', dark: false },
  { name: 'Cursewood', landmark: 'The Hollow Oak', dark: true },
  { name: 'Old Shrine', landmark: 'The Broken Altar', dark: false },
  { name: 'Howling Gap', landmark: 'The Gale Stone', dark: false },
  { name: 'The Summit', landmark: 'The Sky Cairn', dark: false },
];

/** Terrain glyphs. */
export const TILE = {
  path: '.',
  rock: '#',
  peak: '^',
  water: '~',
  pine: 'T',
  rockfall: '%',
  chasm: '=',
  mist: '*',
  grass: ',',
  landmark: 'M',
  stone: 'S',
  collapsed: 'X',
};

/** Gear glyphs (bright gold on the map; the HUD legend names them). */
export const GEAR_GLYPH = {
  torch: '!',
  picks: 'P',
  rope: 'R',
  ward: 'A',
  ration: 'E',
};

export const GEAR_NAME = {
  torch: 'Torch',
  picks: 'Climbing Picks',
  rope: 'Rope',
  ward: 'Ward Charm',
  ration: 'Rations',
};

/** Quest kinds: exactly one per seed. */
export const QUEST = {
  relic: { label: 'Recover the relic', target: 'Sunstone Relic' },
  curse: { label: 'Break the curse', target: 'the shrine' },
  beast: { label: 'Drive out the beast', target: 'Ghor Beast' },
};

// ---- the adventurer ------------------------------------------------------

export const PLAYER_MAX_HP = 10;
export const PLAYER_DMG = 2;
export const RATION_HEAL = 4;

// ---- colours --------------------------------------------------------------

export const PALETTE = {
  bg: '#0c0e13',
  panel: '#141821',
  panelEdge: '#2a3040',
  header: '#e8e6df',
  text: '#d7dae0',
  muted: '#8b93a3',
  amber: '#f2c94c',
  green: '#7ee787',
  red: '#f87171',
  blue: '#6cb6ff',
  purple: '#c084fc',
  stormBg: '#0a0d1a',
  stormText: '#9db4ff',
  bannerBg: '#f2c94c',
  bannerText: '#171207',
};

export const TILE_COLOR = {
  '.': '#7d8590',
  ',': '#5d8a5a',
  '#': '#aab2c0',
  '^': '#e8e8e8',
  '~': '#4a90e2',
  T: '#3fae5a',
  '%': '#e8a33d',
  '=': '#8b6cf0',
  '*': '#b06ee8',
  M: '#f2c94c',
  S: '#f472b6',
  X: '#8a6d3b',
  '@': '#ffd75e',
};

export const FONT_MAP = '12px "Courier New", Courier, monospace';
export const FONT_HUD = '13px "Courier New", Courier, monospace';
export const FONT_HUD_BOLD = 'bold 13px "Courier New", Courier, monospace';
export const FONT_TITLE = 'bold 28px "Courier New", Courier, monospace';
export const FONT_BIG = 'bold 20px "Courier New", Courier, monospace';
export const FONT_SMALL = '11px "Courier New", Courier, monospace';

export const CREDITS = 'Original ASCII art — no external assets · Built by Muse for make.fun';
