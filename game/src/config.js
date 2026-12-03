// SENJA GP — every tuning number, colour and driver in one place.
// The world is 2400x1600; the renderer draws a 1280x720 logical view that
// follows the player car, so no rule below depends on the screen size.

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Logical view size the renderer scales to the window. */
export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 2400, height: 1600 };

/** Laps in every race, and points for each finishing place in a Grand Prix. */
export const LAPS = 3;
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

/** Car physics: px, px/s, rad/s. Top speed ~640 px/s reads as ~230 km/h. */
export const CAR = {
  length: 34,
  width: 18,
  radius: 15,
  accel: 560,
  brake: 980,
  reverseMax: 200,
  drag: 0.55,
  grip: 8.5,
  turnRate: 2.9,
  offTrackGrip: 0.45,
  offTrackMax: 0.55,
  wallSlow: 0.62,
  driftTurn: 1.45,
  driftGrip: 0.32,
  driftGain: 32,
  boostMax: 100,
  boostSpeed: 1.42,
  boostDrain: 55,
  nitroPickup: 50,
  pickupRespawn: 8,
};

/** Countdown lights before the green flag, in seconds. */
export const COUNTDOWN = { light: 0.7, go: 0.5 };

/** Rubber-band limits: how far AI speed may stretch to keep the field close. */
export const RUBBER = { behindBoost: 1.09, aheadCut: 0.95, range: 500 };

export const DRIVERS = [
  { name: 'Rani', car: 'Kancil', color: '#ffcf3f', stripe: '#1c2733', skill: 1.0, player: true },
  { name: 'Bimo', car: 'Badak', color: '#e5534b', stripe: '#ffffff', skill: 0.97 },
  { name: 'Sari', car: 'Elang', color: '#2ec4b6', stripe: '#0b2b26', skill: 0.96 },
  { name: 'Agus', car: 'Hiu', color: '#4f8ef7', stripe: '#ffffff', skill: 0.94 },
  { name: 'Dewi', car: 'Mawar', color: '#f472b6', stripe: '#3b0a24', skill: 0.93 },
  { name: 'Joko', car: 'Komodo', color: '#7dc242', stripe: '#14250a', skill: 0.92 },
  { name: 'Lestari', car: 'Kijang', color: '#a78bfa', stripe: '#1d1038', skill: 0.9 },
  { name: 'Fajar', car: 'Merak', color: '#fb923c', stripe: '#331505', skill: 0.88 },
];

export const PALETTE = {
  sky: '#1d1533',
  sand: '#3a2b4d',
  grassA: '#2e4030',
  grassB: '#28382b',
  asphalt: '#33363e',
  asphaltEdge: '#23262c',
  curbRed: '#d84a4a',
  curbWhite: '#f2ede2',
  line: '#f5d76e',
  startWhite: '#f8f8f8',
  startBlack: '#141414',
  panel: 'rgba(12, 14, 24, 0.82)',
  panelEdge: '#f5d76e',
  text: '#f5f1e6',
  muted: '#b9b3a4',
  boost: '#38e1ff',
  nitro: '#7CFC9A',
  danger: '#ff5a4e',
  gold: '#ffd94a',
  silver: '#dfe6ee',
  bronze: '#e09a5f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best lap and medal per track are kept between visits (this browser only). */
export const BEST_KEY = 'senja-gp.best.v1';
