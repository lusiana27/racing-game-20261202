// The circuit: a closed centreline sampled from the control points with
// Catmull-Rom interpolation, plus the helpers cars and the renderer need —
// nearest point on the line, lookahead, and lap progress along the loop.
import { CONTROL_POINTS, TRACK_WIDTH } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Dense centreline samples (x, y, heading) around the whole loop. */
export function buildTrack() {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const samples = [];
  const perSegment = 24;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < perSegment; k += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, k / perSegment));
    }
  }
  // Heading per sample, from the next sample on the loop.
  const withHeading = samples.map((p, i) => {
    const q = samples[(i + 1) % samples.length];
    return { x: p[0], y: p[1], angle: Math.atan2(q[1] - p[1], q[0] - p[0]) };
  });
  let length = 0;
  const cumulative = withHeading.map((s, i) => {
    if (i > 0) {
      const p = withHeading[i - 1];
      length += Math.hypot(s.x - p.x, s.y - p.y);
    }
    return length;
  });
  const first = withHeading[0];
  const last = withHeading[withHeading.length - 1];
  length += Math.hypot(first.x - last.x, first.y - last.y);
  return { samples: withHeading, cumulative, length, width: TRACK_WIDTH };
}

/**
 * Nearest centreline sample to (x, y), searching outward from a hint index so
 * a full scan is only needed once. Returns { index, dist, along }.
 */
export function nearestSample(track, x, y, hint) {
  const s = track.samples;
  const n = s.length;
  let best = hint ?? 0;
  let bestD = Infinity;
  // Coarse sweep every 4th sample, then refine around the winner.
  for (let i = 0; i < n; i += 4) {
    const dx = s[i].x - x;
    const dy = s[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -4; k <= 4; k += 1) {
    const i = (best + k + n) % n;
    const dx = s[i].x - x;
    const dy = s[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD), along: track.cumulative[best] };
}

/** Centreline point `ahead` pixels past sample `index`, with a lateral offset. */
export function lookaheadPoint(track, index, ahead, lateral) {
  const s = track.samples;
  const n = s.length;
  const stepLen = track.length / n;
  const steps = Math.round(ahead / stepLen);
  const target = s[(index + steps) % n];
  const nx = Math.cos(target.angle + Math.PI / 2);
  const ny = Math.sin(target.angle + Math.PI / 2);
  return { x: target.x + nx * lateral, y: target.y + ny * lateral, angle: target.angle };
}
