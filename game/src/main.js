// SENJA GP — boot, game loop and screen flow. One fixed-step loop drives
// the race; the menus are plain canvas screens with keyboard and mouse.

import { BEST_KEY, STEP, VIEW } from './config.js';
import { TRACKS } from './tracks.js';
import {
  attachInput,
  createInput,
  drivingControl,
  endFrame,
  wasPressed,
} from './input.js';
import { applyGpPoints, createRace, stepRace } from './world.js';
import {
  SCREEN_GP,
  SCREEN_RACE,
  SCREEN_RESULTS,
  SCREEN_TITLE,
  SCREEN_TRACK,
  drawChampion,
  drawGpStandings,
  drawHud,
  drawPaused,
  drawRace,
  drawResults,
  drawTitle,
  drawTrackSelect,
  setupCanvas,
} from './render.js';
import { countBeep, createAudio, fanfare, pickupBeep, unlockAudio, updateEngineSound } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = setupCanvas(canvas);
const input = createInput();
attachInput(input);
const audio = createAudio();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed') || '7');

const game = {
  screen: SCREEN_TITLE,
  mode: 'quick',
  trackIndex: 0,
  race: null,
  standings: [],
  raceIndex: 0,
  paused: false,
  camera: { x: 1200, y: 800 },
  cards: [],
  bests: loadBests().bests,
  medals: loadBests().medals,
  lastLights: 0,
  lastBoost: 0,
};

function loadBests() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (!raw) return { bests: {}, medals: {} };
    const parsed = JSON.parse(raw);
    return { bests: parsed.bests || {}, medals: parsed.medals || {} };
  } catch {
    return { bests: {}, medals: {} };
  }
}

function saveBests() {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify({ bests: game.bests, medals: game.medals }));
  } catch {
    // Best times are a nicety: a private window never blocks the race.
  }
}

function recordResult(race) {
  const r = race.results;
  if (!r) return;
  const id = race.track.id;
  if (r.playerTime && (!game.bests[id] || r.playerTime < game.bests[id])) game.bests[id] = r.playerTime;
  if (r.medal) {
    const rank = { bronze: 1, silver: 2, gold: 3 };
    if (!game.medals[id] || rank[r.medal] > rank[game.medals[id]]) game.medals[id] = r.medal;
  }
  saveBests();
}

function startRace(trackIndex, mode) {
  const track = TRACKS[trackIndex];
  game.trackIndex = trackIndex;
  game.mode = mode;
  game.race = createRace(track, mode, seedParam + trackIndex, game.standings);
  game.race.raceIndex = game.raceIndex;
  game.screen = SCREEN_RACE;
  game.paused = false;
  game.lastLights = 0;
  const player = game.race.player;
  game.camera.x = player.x;
  game.camera.y = player.y;
  statusEl.textContent = `${track.name}: lap 1 of 3, 8 drivers. Go!`;
}

function startGp() {
  game.standings = [];
  game.raceIndex = 0;
  startRace(0, 'gp');
}

function nextGpRace() {
  game.raceIndex += 1;
  if (game.raceIndex >= TRACKS.length) {
    game.screen = 'champion';
    return;
  }
  startRace(game.raceIndex, 'gp');
}

function quitToMenu() {
  game.screen = SCREEN_TITLE;
  game.race = null;
  game.paused = false;
}

function updateCamera() {
  if (!game.race) return;
  const p = game.race.player;
  const k = 1 - Math.pow(0.001, STEP);
  game.camera.x += (p.x - game.camera.x) * k;
  game.camera.y += (p.y - game.camera.y) * k;
}

function titleClick() {
  if (!input.mouse.clicked) return;
  const mx = (input.mouse.x / window.innerWidth) * VIEW.width;
  const my = (input.mouse.y / window.innerHeight) * VIEW.height;
  for (let i = 0; i < 3; i += 1) {
    const y = 330 + i * 74;
    if (mx >= 90 && mx <= 650 && my >= y && my <= y + 58) {
      if (i === 0) startGp();
      else {
        game.mode = i === 1 ? 'trial' : 'quick';
        game.screen = SCREEN_TRACK;
      }
      return;
    }
  }
}

function trackClick() {
  if (!input.mouse.clicked) return;
  const mx = (input.mouse.x / window.innerWidth) * VIEW.width;
  const my = (input.mouse.y / window.innerHeight) * VIEW.height;
  for (const card of game.cards) {
    if (mx >= card.x && mx <= card.x + card.w && my >= card.y && my <= card.y + card.h) {
      startRace(card.index, game.mode);
      return;
    }
  }
}

function step(dt) {
  unlockAudio(audio);
  if (wasPressed(input, 'KeyM')) audio.muted = !audio.muted;

  if (game.screen === SCREEN_TITLE) {
    if (wasPressed(input, 'Digit1')) startGp();
    else if (wasPressed(input, 'Digit2')) {
      game.mode = 'trial';
      game.screen = SCREEN_TRACK;
    } else if (wasPressed(input, 'Digit3')) {
      game.mode = 'quick';
      game.screen = SCREEN_TRACK;
    }
    titleClick();
  } else if (game.screen === SCREEN_TRACK) {
    for (let i = 0; i < 6; i += 1) {
      if (wasPressed(input, `Digit${i + 1}`)) {
        startRace(i, game.mode);
        break;
      }
    }
    if (wasPressed(input, 'Escape')) game.screen = SCREEN_TITLE;
    trackClick();
  } else if (game.screen === SCREEN_RACE && game.race) {
    const race = game.race;
    if (wasPressed(input, 'Escape')) game.paused = !game.paused;
    if (game.paused) {
      if (wasPressed(input, 'KeyR')) startRace(game.trackIndex, game.mode);
      if (wasPressed(input, 'KeyQ')) quitToMenu();
    } else {
      const control = drivingControl(input);
      stepRace(race, control, dt);
      updateCamera();
      // Countdown beeps, one per light.
      const lights = race.phase === 'countdown' ? Math.min(3, Math.floor(race.countdown / 0.7) + 1) : 0;
      if (lights !== game.lastLights) {
        game.lastLights = lights;
        if (lights > 0) countBeep(audio, false);
      }
      if (race.phase === 'running' && game.lastLights !== 0) {
        game.lastLights = 0;
        countBeep(audio, true);
      }
      if (race.player.boost > game.lastBoost + 40) pickupBeep(audio);
      game.lastBoost = race.player.boost;
      updateEngineSound(audio, race.player.speed, race.player.drifting, race.phase === 'running');
      if (race.phase === 'done') {
        recordResult(race);
        if (race.mode === 'gp') applyGpPoints(game.standings, race.results);
        fanfare(audio);
        statusEl.textContent = `Finished ${race.results.playerPlace} of 8 on ${race.track.name}.`;
        game.screen = SCREEN_RESULTS;
      }
    }
  } else if (game.screen === SCREEN_RESULTS && game.race) {
    if (wasPressed(input, 'Enter') || wasPressed(input, 'NumpadEnter')) {
      if (game.mode === 'gp') {
        game.screen = SCREEN_GP;
      } else {
        game.screen = SCREEN_TRACK;
      }
    }
    if (wasPressed(input, 'KeyR')) startRace(game.trackIndex, game.mode);
    if (wasPressed(input, 'Escape')) quitToMenu();
  } else if (game.screen === SCREEN_GP) {
    if (wasPressed(input, 'Enter') || wasPressed(input, 'NumpadEnter')) nextGpRace();
    if (wasPressed(input, 'Escape')) quitToMenu();
  } else if (game.screen === 'champion') {
    if (wasPressed(input, 'Enter') || wasPressed(input, 'NumpadEnter')) quitToMenu();
  }
  endFrame(input);
}

function draw() {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (game.screen === SCREEN_TITLE) {
    drawTitle(ctx, game.bests, game.medals);
  } else if (game.screen === SCREEN_TRACK) {
    game.cards = drawTrackSelect(ctx, game.mode, game.bests, game.medals);
  } else if (game.screen === SCREEN_RACE && game.race) {
    drawRace(ctx, game.race, game.camera);
    drawHud(ctx, game.race, game.bests);
    if (game.paused) drawPaused(ctx);
  } else if (game.screen === SCREEN_RESULTS && game.race) {
    drawRace(ctx, game.race, game.camera);
    drawHud(ctx, game.race, game.bests);
    drawResults(ctx, game.race, game.bests);
  } else if (game.screen === SCREEN_GP && game.race) {
    drawRace(ctx, game.race, game.camera);
    drawGpStandings(ctx, game.standings, game.raceIndex);
  } else if (game.screen === 'champion') {
    drawChampion(ctx, game.standings);
  }
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  acc += elapsed;
  while (acc >= STEP) {
    step(STEP);
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}

// Screenshot mode: stage the scene once, draw it, and tell the harness.
if (shotName) {
  const track = TRACKS[1];
  const staged = stageShot(shotName, track, game);
  game.race = staged.race;
  game.screen = SCREEN_RACE;
  game.camera.x = game.race.player.x;
  game.camera.y = game.race.player.y;
  draw();
  window.__shotReady = true;
  window.__senja = {
    state: () => ({
      screen: game.screen,
      lap: game.race.player.lap,
      position: game.race.player.position,
      speed: Math.round(game.race.player.speed),
      boost: Math.round(game.race.player.boost),
      time: game.race.time,
      phase: game.race.phase,
      drifting: game.race.player.drifting,
    }),
  };
} else {
  window.__senja = {
    state: () => ({
      screen: game.screen,
      lap: game.race ? game.race.player.lap : 0,
      position: game.race ? game.race.player.position : 0,
      speed: game.race ? Math.round(game.race.player.speed) : 0,
      phase: game.race ? game.race.phase : 'menu',
    }),
  };
  requestAnimationFrame(frame);
}
