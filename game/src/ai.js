// Rival drivers: each one steers at a point ahead on the racing line, brakes
// for the corner it can see coming, drifts the hairpins and spends its boost
// on the straights. A rubber band keeps the field close for a whole race.

import { CAR } from './config.js';
import { RUBBER } from './config.js';
import { angleDiff, curvatureAhead, pointAt } from './geometry.js';

/**
 * Control for one AI car this step.
 * `playerProgress` is the player's unwrapped progress, for the rubber band.
 * `cars` is the whole field, so a rival can steer around a slower car ahead.
 */
export function aiControl(car, loop, trackWidth, playerProgress, dt, cars) {
  const look = 130 + Math.abs(car.speed) * 0.25;
  const target = pointAt(loop, car.distance + look);
  // Aim slightly inside on corners: hug the inside line when turning hard.
  const corner = curvatureAhead(loop, car.distance, 320);
  const inside = corner > 0.004 ? Math.sign(angleDiff(pointAt(loop, car.distance + 320).angle, car.angle)) * trackWidth * 0.18 : 0;
  // Hold this driver's own lane, and steer around a slower car ahead.
  let lane = (car.laneOffset || 0) + inside;
  if (cars) {
    for (const other of cars) {
      if (other === car || other.finished) continue;
      const gap = other.unwrapped - car.unwrapped;
      if (gap > 0 && gap < 150 && Math.abs(other.lateral - car.lateral) < 34) {
        lane += car.lateral >= other.lateral ? 42 : -42;
        break;
      }
    }
  }
  lane = Math.max(-trackWidth * 0.32, Math.min(trackWidth * 0.32, lane));
  const tx = target.x + Math.cos(target.angle + Math.PI / 2) * lane;
  const ty = target.y + Math.sin(target.angle + Math.PI / 2) * lane;
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const steerErr = angleDiff(wantAngle, car.angle);
  // Steer by heading error plus a correction for how far the car sits from
  // its lane: heading alone oscillates, the lane term damps the weave.
  const laneErr = lane - car.lateral;
  const steer = Math.max(-1, Math.min(1, steerErr * 2.0 + laneErr * 0.012));

  // Brake when the corner ahead is sharp and we are carrying too much speed.
  let throttle = 1;
  let brake = 0;
  const cornerSpeed = corner > 0.0015 ? 640 - corner * 52000 : 700;
  const safeSpeed = Math.max(300, Math.min(640, cornerSpeed)) * car.driver.skill;
  if (Math.abs(car.speed) > safeSpeed && corner > 0.0012) {
    throttle = 0.25;
    brake = 0.8;
  }
  if (Math.abs(steerErr) > 1.1) {
    throttle = 0.4;
    brake = 0.5;
  }

  // Drift only the sharpest hairpins: drifting slides the car wide, so a
  // drift on every bend spends the race off the asphalt.
  const drift = corner > 0.0055 && Math.abs(car.speed) > 320 && Math.abs(steer) > 0.6;

  // Boost on a straight when the meter is full.
  const boost = corner < 0.0008 && car.boost > 80 && Math.abs(car.speed) > 420;

  // Rubber band: rivals behind the player get a little faster, rivals ahead
  // ease off, so the field stays close for a whole race.
  const gap = playerProgress - car.unwrapped;
  let topSpeed = car.topSpeed;
  if (gap > RUBBER.range) topSpeed *= RUBBER.behindBoost;
  else if (gap < -RUBBER.range) topSpeed *= RUBBER.aheadCut;

  return { throttle, brake, steer, drift, boost, topSpeed };
}

/** AI top speed for a driver: base speed scaled by skill, with a real spread. */
export function aiTopSpeed(driver, rng) {
  const base = 580 + driver.skill * 70;
  return base + (rng() - 0.5) * 44;
}

/** Grid slot jitter so rivals do not start in a perfect line. */
export function gridJitter(rng) {
  return (rng() - 0.5) * 10;
}
