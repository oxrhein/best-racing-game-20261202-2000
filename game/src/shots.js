// Screenshot scenes behind ?shot=start|play|drift|finish. Each one plays the
// real rules forward from a fresh race for a fixed number of steps, steered
// by a simple autopilot (aim at the racing line ahead, brake for the corner,
// drift the hairpins), so the frame is what a short game really looks like
// and the same seed always gives the same frame.

import { STEP } from './config.js';
import { TRACKS } from './tracks.js';
import { curvatureAhead } from './geometry.js';
import { aiControl } from './ai.js';
import { SCREEN_RACE } from './render.js';
import { createRace, stepRace } from './world.js';

const START_STEPS = 1.2 * 60;
const PLAY_STEPS = 34 * 60;
const DRIFT_STEPS = 60 * 60;
const FINISH_STEPS = 240 * 60;

/** Drive the player car like a careful human: AI steering, a little slower. */
function autopilot(race, forceDrift) {
  const player = race.player;
  const control = aiControl(player, race.loop, race.track.width, player.unwrapped, STEP, race.cars);
  // In the drift scene the pilot throws the car sideways on purpose: drift
  // any corner sharp enough to hold it, so the shot shows the slide.
  if (forceDrift) {
    const corner = curvatureAhead(race.loop, player.distance, 320);
    control.drift = corner > 0.0035 && Math.abs(player.speed) > 280;
  }
  // The autopilot never boosts: it keeps the meter for the screenshot's HUD.
  return { ...control, boost: false, topSpeed: player.topSpeed };
}

/**
 * Set `race` to the named scene and return the screen to draw over it.
 * `world` is the caller's holder: { race, screen }.
 */
export function stageShot(name, track, world) {
  const seed = 1;
  // The drift scene runs on the hairpin circuit, where the slide is real.
  if (name === 'drift') track = TRACKS[2];
  if (name !== 'play' && name !== 'drift' && name !== 'finish') {
    const race = createRace(track, 'quick', seed);
    for (let i = 0; i < START_STEPS; i += 1) stepRace(race, autopilot(race, false), STEP);
    world.race = race;
    return { screen: SCREEN_RACE, race };
  }
  const race = createRace(track, 'quick', seed);
  const limit = name === 'play' ? PLAY_STEPS : name === 'drift' ? DRIFT_STEPS : FINISH_STEPS;
  for (let i = 0; i < limit; i += 1) {
    const control = autopilot(race, name === 'drift');
    // Catch the player mid-drift, boost meter charging, skid smoke showing.
    if (name === 'drift' && race.player.drifting && race.player.boost > 25) break;
    stepRace(race, control, STEP);
    if (race.phase === 'done') break;
    if (name === 'play' && race.player.lap >= 2) break;
  }
  world.race = race;
  return { screen: SCREEN_RACE, race };
}

/** The four shots the entry ships, in dossier order (first is the cover). */
export const SHOT_SCENES = [
  { name: '1-start.jpg', scene: 'start' },
  { name: '2-play.jpg', scene: 'play' },
  { name: '3-drift.jpg', scene: 'drift' },
  { name: '4-finish.jpg', scene: 'finish' },
];
