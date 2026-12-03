// Track geometry: a closed loop of control points becomes a smooth polyline
// (Catmull-Rom), with cumulative lengths so any point on the loop has one
// distance along the track, and any car can be projected onto it.

/** Resample a closed Catmull-Rom loop; returns points about `step` px apart. */
export function smoothLoop(points, step = 6) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const count = Math.max(2, Math.round(segLen / step));
    for (let j = 0; j < count; j += 1) {
      const t = j / count;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x:
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y:
          0.5 *
          (2 * p1.y +
            (-p0.y + p2.y) * t +
            (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  return out;
}

/**
 * Build the lookup tables for a loop: cumulative distance per point and the
 * total length. `points` must already be resampled (evenly spaced is fine).
 */
export function buildLoop(points) {
  const cum = [0];
  let length = 0;
  for (let i = 1; i <= points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i % points.length];
    length += Math.hypot(b.x - a.x, b.y - a.y);
    cum.push(length);
  }
  return { points, cum, length };
}

/** Wrap a distance into [0, length). */
export function wrapDistance(d, length) {
  let v = d % length;
  if (v < 0) v += length;
  return v;
}

/** Point + heading at a distance along the loop. */
export function pointAt(loop, distance) {
  const d = wrapDistance(distance, loop.length);
  const { points, cum } = loop;
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = points[lo % points.length];
  const b = points[(lo + 1) % points.length];
  const seg = cum[lo + 1] - cum[lo] || 1;
  const t = (d - cum[lo]) / seg;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

/**
 * Project a position onto the loop near a previous distance (cars only move a
 * little per step, so searching the neighbourhood is exact enough and fast).
 * Returns { distance, lateral, point, angle }: lateral is signed, positive to
 * the left of the direction of travel.
 */
export function projectOnto(loop, x, y, hintDistance) {
  const { points, cum, length } = loop;
  const hint = wrapDistance(hintDistance, length);
  // Find the nearest resampled point index from the hint.
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= hint) lo = mid;
    else hi = mid;
  }
  const span = 30;
  let best = null;
  for (let k = -span; k <= span; k += 1) {
    const i = (((lo + k) % points.length) + points.length) % points.length;
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const segLen2 = abx * abx + aby * aby || 1;
    let t = ((x - a.x) * abx + (y - a.y) * aby) / segLen2;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + abx * t;
    const py = a.y + aby * t;
    const dx = x - px;
    const dy = y - py;
    const dist2 = dx * dx + dy * dy;
    if (best === null || dist2 < best.dist2) {
      const segLen = Math.sqrt(segLen2);
      const distance = wrapDistance(cum[i] + t * segLen, length);
      const lateral = (dx * -aby + dy * abx) / segLen;
      best = { dist2, distance, lateral, point: { x: px, y: py }, angle: Math.atan2(aby, abx) };
    }
  }
  return best;
}

/** How sharply the loop turns ahead: mean absolute heading change per metre. */
export function curvatureAhead(loop, distance, ahead = 260) {
  const a = pointAt(loop, distance + 40);
  const b = pointAt(loop, distance + ahead);
  let turn = Math.abs(angleDiff(b.angle, a.angle));
  return turn / Math.max(1, ahead - 40);
}

/** Smallest signed angle from `from` to `to`, in (-PI, PI]. */
export function angleDiff(to, from) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
