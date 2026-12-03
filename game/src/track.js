// The night circuit as a sampled racing line: a closed Catmull-Rom spline through the
// control points, resampled into evenly spaced points with tangents and cumulative
// distance, so the physics, the AI and the minimap all share one notion of "where on
// the track" a car is.
import { TRACK_POINTS, ROAD_HALF } from './config.js';

/** One sample of the centreline: position, tangent and distance from the start line. */
export class TrackSample {
  constructor(x, y, tx, ty, dist) {
    this.x = x;
    this.y = y;
    this.tx = tx;
    this.ty = ty;
    this.dist = dist;
  }
}

/** Catmull-Rom interpolation of four control points at parameter t in [0, 1]. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

/** Build the sampled centreline: one point about every 12 world units. */
export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  const SEGMENTS = 26;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SEGMENTS; s += 1) raw.push(catmullRom(p0, p1, p2, p3, s / SEGMENTS));
  }
  // Resample to even spacing so distance along the track is honest.
  const samples = [];
  let dist = 0;
  let prev = raw[0];
  samples.push(new TrackSample(prev[0], prev[1], 0, 0, 0));
  let carry = 0;
  for (let i = 1; i <= raw.length; i += 1) {
    const cur = raw[i % raw.length];
    const dx = cur[0] - prev[0];
    const dy = cur[1] - prev[1];
    const seg = Math.hypot(dx, dy);
    carry += seg;
    while (carry >= 12) {
      const f = 1 - (carry - 12) / seg;
      const x = prev[0] + dx * f;
      const y = prev[1] + dy * f;
      dist += 12;
      samples.push(new TrackSample(x, y, 0, 0, dist));
      carry -= 12;
    }
    prev = cur;
  }
  const total = dist + carry;
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    a.tx = (b.x - a.x) / len;
    a.ty = (b.y - a.y) / len;
  }
  return { samples, length: total, roadHalf: ROAD_HALF };
}

/**
 * Nearest centreline sample to (x, y), searching outward from a hint index so the
 * call stays cheap on a 800-point loop. Returns {index, lateral, along} where
 * lateral is the signed distance off the centreline and along the distance raced.
 */
export function nearestSample(track, x, y, hint) {
  const { samples } = track;
  const n = samples.length;
  let best = hint % n;
  let bestD = Infinity;
  for (let k = -40; k <= 40; k += 1) {
    const i = (((hint + k) % n) + n) % n;
    const s = samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const s = samples[best];
  const nx = -s.ty;
  const ny = s.tx;
  const lateral = (x - s.x) * nx + (y - s.y) * ny;
  return { index: best, lateral, along: s.dist, dist: Math.sqrt(bestD) };
}

/** Curvature ahead of a sample, as the angle change over the next `look` samples. */
export function curvatureAhead(track, index, look) {
  const { samples } = track;
  const n = samples.length;
  const a = samples[index];
  const b = samples[(index + look) % n];
  const cross = a.tx * b.ty - a.ty * b.tx;
  const dot = a.tx * b.tx + a.ty * b.ty;
  return Math.atan2(cross, dot);
}

/** A point on the centreline `ahead` samples past `index`, offset sideways by `lat`. */
export function pointAhead(track, index, ahead, lat) {
  const s = track.samples[(index + ahead) % track.samples.length];
  return { x: s.x - s.ty * lat, y: s.y + s.tx * lat, tx: s.tx, ty: s.ty };
}
