// Car physics: one fixed step of a car on a track. Steering, grip, drift,
// boost, off-track slowdown, wall scrape and car-to-car bumps all live here.

import { CAR } from './config.js';
import { angleDiff, curvatureAhead, pointAt, projectOnto, wrapDistance } from './geometry.js';

/**
 * A fresh car on the grid. `startDistance` is its place behind the line
 * (negative = behind the start), `lane` its lateral offset in px.
 */
export function makeCar(driver, startDistance, lane, topSpeed) {
  return {
    driver,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    lap: 1,
    progress: 0,
    unwrapped: startDistance,
    lastDistance: startDistance,
    distance: startDistance,
    lateral: lane,
    offTrack: false,
    drifting: false,
    driftTime: 0,
    boost: 0,
    boosting: false,
    boostTime: 0,
    finished: false,
    finishTime: 0,
    lapTimes: [],
    lapStart: 0,
    bestLap: 0,
    topSpeed,
    scrape: 0,
    nitroFlash: 0,
  };
}

/** Place every car on the grid behind the start line, two per row. */
export function placeOnGrid(cars, loop, trackWidth) {
  cars.forEach((car, i) => {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const startDistance = -30 - row * 56;
    const lane = side * (trackWidth * 0.26);
    const spot = pointAt(loop, startDistance);
    car.x = spot.x + Math.cos(spot.angle + Math.PI / 2) * lane;
    car.y = spot.y + Math.sin(spot.angle + Math.PI / 2) * lane;
    car.angle = spot.angle;
    car.distance = startDistance;
    car.lastDistance = startDistance;
    car.unwrapped = startDistance;
    car.lateral = lane;
  });
}

/**
 * Step one car for `dt` seconds.
 * control: { throttle 0..1, brake 0..1, steer -1..1, drift bool, boost bool }
 * Returns events: { scraped, drifted } for sound and sparks.
 */
export function stepCar(car, control, dt, loop, trackWidth) {
  const half = trackWidth / 2;
  const events = { scraped: false, drifted: false };

  // Boost: Shift spends the meter for a burst of speed.
  if (control.boost && car.boost > 1 && !car.boosting) {
    car.boosting = true;
    car.boostTime = 0;
  }
  if (car.boosting) {
    car.boost -= CAR.boostDrain * dt;
    car.boostTime += dt;
    if (car.boost <= 0 || car.boostTime > 1.6) {
      car.boost = Math.max(0, car.boost);
      car.boosting = false;
    }
  }

  // Longitudinal: throttle, brake, reverse, drag.
  const maxSpeed = car.topSpeed * (car.boosting ? CAR.boostSpeed : 1) * (car.offTrack ? CAR.offTrackMax : 1);
  if (control.throttle > 0) car.speed += CAR.accel * control.throttle * dt;
  if (control.brake > 0) {
    if (car.speed > 20) car.speed -= CAR.brake * control.brake * dt;
    else car.speed -= CAR.accel * 0.6 * control.brake * dt; // reverse
  }
  car.speed -= car.speed * CAR.drag * dt;
  if (car.speed > maxSpeed) car.speed = Math.max(maxSpeed, car.speed - CAR.brake * dt);
  if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;

  // Steering: sharper at speed, useless at a standstill.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 260);
  const grip = car.drifting ? CAR.driftGrip : car.offTrack ? CAR.offTrackGrip : 1;
  const turn = CAR.turnRate * (car.drifting ? CAR.driftTurn : 1) * speedFactor * grip;
  car.angle += control.steer * turn * dt * (car.speed >= 0 ? 1 : -1);

  // Drift: hold it through a corner to charge the boost meter.
  const wantDrift = control.drift && Math.abs(car.speed) > 240 && Math.abs(control.steer) > 0.25;
  if (wantDrift && !car.drifting) {
    car.drifting = true;
    car.driftTime = 0;
  }
  if (car.drifting) {
    car.driftTime += dt;
    car.boost = Math.min(CAR.boostMax, car.boost + CAR.driftGain * dt);
    events.drifted = true;
    if (!wantDrift) car.drifting = false;
  }

  // Move, with a little sideways slide while drifting.
  const slide = car.drifting ? 0.35 : 0;
  const moveAngle = car.angle + control.steer * slide * speedFactor * (car.speed >= 0 ? 1 : -1);
  car.x += Math.cos(moveAngle) * car.speed * dt;
  car.y += Math.sin(moveAngle) * car.speed * dt;

  // Project back onto the track: off-track and wall scrape.
  const proj = projectOnto(loop, car.x, car.y, car.distance);
  car.distance = proj.distance;
  car.lateral = proj.lateral;
  car.offTrack = Math.abs(proj.lateral) > half;
  if (Math.abs(proj.lateral) > half + 24) {
    const over = Math.abs(proj.lateral) - (half + 24);
    const nx = Math.cos(proj.angle + Math.PI / 2) * Math.sign(proj.lateral);
    const ny = Math.sin(proj.angle + Math.PI / 2) * Math.sign(proj.lateral);
    car.x -= nx * over;
    car.y -= ny * over;
    car.speed *= 1 - (1 - CAR.wallSlow) * Math.min(1, dt * 8);
    car.scrape = 1;
    events.scraped = true;
  }
  car.scrape = Math.max(0, car.scrape - dt * 3);
  car.nitroFlash = Math.max(0, car.nitroFlash - dt * 2);

  // Unwrapped progress along the loop (for laps and positions).
  let delta = car.distance - car.lastDistance;
  if (delta > loop.length / 2) delta -= loop.length;
  if (delta < -loop.length / 2) delta += loop.length;
  car.unwrapped += delta;
  car.lastDistance = car.distance;
  return events;
}

/** Push two overlapping cars apart; only the trailing car loses a little speed. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR.radius * 2 - 2;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  // Never average their speeds: that locks a faster car behind a slower one
  // and the whole field ends up in one pile. Only the trailer scrubs speed.
  const behind = a.unwrapped <= b.unwrapped ? a : b;
  behind.speed *= 0.98;
}

/** Speed in km/h for the HUD (640 px/s reads as ~230 km/h). */
export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.36);
}

/** How tight the corner ahead is, for the AI brake point. */
export function cornerAhead(loop, car, ahead = 300) {
  return curvatureAhead(loop, car.distance, ahead);
}

/** Distance from `car` to a point on the loop, wrapped forward. */
export function distanceAhead(loop, car, targetDistance) {
  const d = targetDistance - car.distance;
  return d < 0 ? d + loop.length : d;
}

export { wrapDistance };
