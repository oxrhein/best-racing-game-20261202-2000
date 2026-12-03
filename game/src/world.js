// The race itself: grid, laps, positions, nitro pickups, skid marks, points
// and medals. One Race is one track; a Grand Prix chains six of them.

import { CAR, DRIVERS, LAPS, POINTS } from './config.js';
import { buildLoop, pointAt, smoothLoop, wrapDistance } from './geometry.js';
import { aiControl, aiTopSpeed } from './ai.js';
import { collideCars, makeCar, placeOnGrid, stepCar } from './physics.js';
import { mulberry32, shuffle } from './random.js';

export const RACE_COUNTDOWN = 'countdown';
export const RACE_RUNNING = 'running';
export const RACE_DONE = 'done';

/**
 * Start a race on `track` (a TRACKS entry).
 * mode: 'gp' | 'trial' | 'quick'. In time trial only Rani drives.
 * `seed` fixes the grid shuffle and the AI spread.
 */
export function createRace(track, mode, seed, gpStandings) {
  const rng = mulberry32(seed);
  const loop = buildLoop(smoothLoop(track.points, 6));
  const drivers = mode === 'trial' ? [DRIVERS[0]] : shuffle(rng, DRIVERS.slice());
  const cars = drivers.map((driver, i) => {
    const top = driver.player ? 648 : aiTopSpeed(driver, rng);
    const car = makeCar(driver, 0, 0, top);
    // Each rival holds its own lane across the track width, so the field
    // spreads out instead of queueing on the centre line.
    car.laneOffset = driver.player ? 0 : (rng() - 0.5) * 64;
    return car;
  });
  placeOnGrid(cars, loop, track.width);
  // Stagger the start distances so the grid reads as rows, not a pile.
  cars.forEach((car, i) => {
    const row = Math.floor(i / 2);
    car.unwrapped = -30 - row * 56;
    car.lastDistance = car.unwrapped;
    car.distance = wrapDistance(car.unwrapped, loop.length);
  });
  const pickups = track.nitro.map((frac) => {
    const spot = pointAt(loop, frac * loop.length);
    return { x: spot.x, y: spot.y, distance: frac * loop.length, active: true, timer: 0 };
  });
  return {
    track,
    loop,
    mode,
    seed,
    cars,
    player: cars.find((c) => c.driver.player),
    pickups,
    phase: RACE_COUNTDOWN,
    countdown: 0,
    time: 0,
    lap: 1,
    skids: [],
    messages: [],
    results: null,
    gpStandings: gpStandings || null,
    raceIndex: 0,
  };
}

/** Countdown lights: 3 red lights, then green. Returns the light count lit. */
export function countdownLights(race) {
  if (race.phase !== RACE_COUNTDOWN) return 3;
  return Math.min(3, Math.floor(race.countdown / 0.7) + 1);
}

/** Step the race for `dt` seconds. `input` is the player's control. */
export function stepRace(race, input, dt) {
  if (race.phase === RACE_DONE) return;
  if (race.phase === RACE_COUNTDOWN) {
    race.countdown += dt;
    if (race.countdown >= 3 * 0.7 + 0.5) {
      race.phase = RACE_RUNNING;
      race.time = 0;
      race.cars.forEach((car) => {
        car.lapStart = 0;
      });
      pushMessage(race, 'GO! — catch the last ferry!');
    }
    return;
  }
  race.time += dt;
  const player = race.player;

  race.cars.forEach((car) => {
    if (car.finished) return;
    let control;
    if (car.driver.player) {
      control = input;
    } else {
      control = aiControl(car, race.loop, race.track.width, player.unwrapped, dt, race.cars);
      car.topSpeed = control.topSpeed;
    }
    const events = stepCar(car, control, dt, race.loop, race.track.width);
    if (events.drifted && car.driver.player) addSkid(race, car);
    if (events.scraped && car.driver.player && race.time > 1) pushMessageThrottled(race, 'Scrape! Off the racing line.', 2.5);
    checkLap(race, car);
    checkPickups(race, car);
  });

  // Car-to-car bumps.
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      collideCars(race.cars[i], race.cars[j]);
    }
  }

  // Nitro cans respawn.
  race.pickups.forEach((p) => {
    if (!p.active) {
      p.timer -= dt;
      if (p.timer <= 0) p.active = true;
    }
  });

  // Fade old skid marks.
  race.skids = race.skids.filter((s) => s.life > 0);
  race.skids.forEach((s) => {
    s.life -= dt * 0.5;
  });

  // Messages expire.
  race.messages = race.messages.filter((m) => m.until > race.time);

  // Positions, every step: progress = laps done * length + distance.
  updatePositions(race);

  // Race ends when the player finishes; rivals keep their order by progress.
  if (player.finished && !race.results) finishRace(race);
}

function checkLap(race, car) {
  const lapLength = race.loop.length;
  const crossed = Math.floor(car.unwrapped / lapLength) + 1;
  if (crossed > car.lap && !car.finished) {
    const lapTime = race.time - car.lapStart;
    car.lapTimes.push(lapTime);
    if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap = crossed;
    car.lapStart = race.time;
    if (car.driver.player) {
      if (car.lap === LAPS) pushMessage(race, 'FINAL LAP — the ferry is leaving!');
      else if (car.lap < LAPS) pushMessage(race, `Lap ${car.lap} of ${LAPS}`);
    }
    if (car.lap > LAPS) {
      car.finished = true;
      car.finishTime = race.time;
      if (car.driver.player) pushMessage(race, 'FINISH!');
    }
  }
}

function checkPickups(race, car) {
  race.pickups.forEach((p) => {
    if (!p.active) return;
    const dx = car.x - p.x;
    const dy = car.y - p.y;
    if (dx * dx + dy * dy < 34 * 34) {
      p.active = false;
      p.timer = CAR.pickupRespawn;
      car.boost = Math.min(CAR.boostMax, car.boost + CAR.nitroPickup);
      car.nitroFlash = 1;
      if (car.driver.player) pushMessageThrottled(race, 'NITRO +50!', 1);
    }
  });
}

function addSkid(race, car) {
  const back = 14;
  const bx = car.x - Math.cos(car.angle) * back;
  const by = car.y - Math.sin(car.angle) * back;
  race.skids.push({ x: bx, y: by, angle: car.angle, life: 1 });
  if (race.skids.length > 220) race.skids.splice(0, race.skids.length - 220);
}

function updatePositions(race) {
  const scored = race.cars
    .map((car) => ({
      car,
      score: car.finished ? 1e9 - car.finishTime : car.unwrapped,
    }))
    .sort((a, b) => b.score - a.score);
  scored.forEach((entry, i) => {
    entry.car.position = i + 1;
  });
}

function pushMessage(race, text) {
  race.messages.push({ text, until: race.time + 2.2 });
}

function pushMessageThrottled(race, text, gap) {
  const last = race.messages[race.messages.length - 1];
  if (last && last.text === text && last.until > race.time + 2.2 - gap) return;
  pushMessage(race, text);
}

/** Medal for a 3-lap total time on this track. */
export function medalFor(track, totalSeconds) {
  if (totalSeconds <= track.par.gold) return 'gold';
  if (totalSeconds <= track.par.silver) return 'silver';
  if (totalSeconds <= track.par.bronze) return 'bronze';
  return null;
}

function finishRace(race) {
  const order = race.cars.slice().sort((a, b) => {
    const sa = a.finished ? 1e9 - a.finishTime : a.unwrapped;
    const sb = b.finished ? 1e9 - b.finishTime : b.unwrapped;
    return sb - sa;
  });
  const playerPlace = order.indexOf(race.player) + 1;
  const playerPoints = POINTS[playerPlace - 1] || 0;
  race.results = {
    order: order.map((car, i) => ({
      place: i + 1,
      name: car.driver.name,
      car: car.driver.car,
      color: car.driver.color,
      time: car.finished ? car.finishTime : null,
      points: POINTS[i] || 0,
      bestLap: car.bestLap,
      player: car.driver.player,
    })),
    playerPlace,
    playerPoints,
    playerTime: race.player.finishTime,
    medal: medalFor(race.track, race.player.finishTime),
  };
  race.phase = RACE_DONE;
}

/** Championship standings after one Grand Prix race. */
export function applyGpPoints(standings, results) {
  results.order.forEach((row) => {
    const entry = standings.find((s) => s.name === row.name);
    if (entry) entry.points += row.points;
    else standings.push({ name: row.name, color: row.color, points: row.points, player: row.player });
  });
  standings.sort((a, b) => b.points - a.points);
  return standings;
}

/** Format seconds as m:ss.mmm for the HUD and results. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

/** Ordinal for a finishing place: 1st, 2nd, 3rd, 4th… */
export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}
