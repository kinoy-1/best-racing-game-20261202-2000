// Lagoon Rush — track geometry: a closed Catmull-Rom loop sampled into a
// centreline, plus the lap/checkpoint bookkeeping that makes the finish
// line mean something (you must pass the far checkpoint before a lap counts).

import { clamp } from './config.js';

export const SAMPLES = 720;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(def) {
  const pts = def.control;
  const n = pts.length;
  const raw = [];
  const per = Math.floor(SAMPLES / n);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let k = 0; k < per; k++) raw.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  // Resample by arc length so samples are evenly spaced along the road.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1], b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  const samples = [];
  let j = 0;
  for (let s = 0; s < SAMPLES; s++) {
    const target = (s / SAMPLES) * total;
    while (j < raw.length - 1 && cum[j + 1] < target) j++;
    const a = raw[j], b = raw[(j + 1) % raw.length];
    const seg = Math.max(1e-6, cum[j + 1] - cum[j]);
    const t = clamp((target - cum[j]) / seg, 0, 1);
    samples.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  const tangents = samples.map((_, i) => {
    const a = samples[(i - 1 + SAMPLES) % SAMPLES], b = samples[(i + 1) % SAMPLES];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  });
  const normals = tangents.map(([tx, ty]) => [-ty, tx]);
  return {
    def, samples, tangents, normals, length: total,
    roadHalf: def.roadHalf,
    startIndex: 0,
    midIndex: Math.floor(SAMPLES / 2),
    startPoint: samples[0],
    startAngle: Math.atan2(tangents[0][1], tangents[0][0]),
  };
}

export function sampleAt(track, index) {
  const i = ((Math.round(index) % SAMPLES) + SAMPLES) % SAMPLES;
  return track.samples[i];
}

export function tangentAt(track, index) {
  const i = ((Math.round(index) % SAMPLES) + SAMPLES) % SAMPLES;
  return track.tangents[i];
}

// Nearest centreline sample to (x, y). Coarse scan then local refine.
export function nearestSample(track, x, y, hint = 0) {
  let best = hint, bestD = Infinity;
  const step = 12;
  for (let i = 0; i < SAMPLES; i += step) {
    const p = track.samples[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -step; k <= step; k++) {
    const i = (best + k + SAMPLES) % SAMPLES;
    const p = track.samples[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = track.samples[best];
  const lateral = (x - p[0]) * track.normals[best][0] + (y - p[1]) * track.normals[best][1];
  return { index: best, dist: Math.sqrt(bestD), lateral };
}

export function distanceAlong(track, fromIndex, toIndex) {
  let d = toIndex - fromIndex;
  while (d > SAMPLES / 2) d -= SAMPLES;
  while (d < -SAMPLES / 2) d += SAMPLES;
  return d;
}

// Lap bookkeeping for one racer. Returns { lap, justFinished, progress }.
export function createLapState() {
  return { lap: 1, passedMid: false, lastIndex: 0, justCrossed: false, lapStartMs: 0 };
}

export function updateLap(track, state, x, y, nowMs) {
  const near = nearestSample(track, x, y, state.lastIndex);
  const prevIndex = state.lastIndex;
  const delta = distanceAlong(track, prevIndex, near.index);
  // Only trust forward motion; teleporting backwards does not rewind a lap.
  if (delta > -SAMPLES / 4) state.lastIndex = near.index;
  if (!state.passedMid && Math.abs(distanceAlong(track, track.midIndex, near.index)) < 24) state.passedMid = true;
  let justCrossed = false;
  // Wrapped past the start line going forward: previous index near the end,
  // new index near the start, having passed the far checkpoint first.
  if (state.passedMid && prevIndex > SAMPLES - 30 && near.index < 30) {
    state.lap += 1;
    state.passedMid = false;
    justCrossed = true;
  }
  state.justCrossed = justCrossed;
  const progress = ((state.lap - 1) + near.index / SAMPLES);
  return { lap: state.lap, justCrossed, progress, offroad: Math.abs(near.lateral) > track.roadHalf };
}

export function drawTrack(ctx, track) {
  const { samples, normals, roadHalf } = track;
  // Water base + sand beach ring.
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < samples.length; i++) {
    const [x, y] = samples[i];
    const nx = normals[i][0], ny = normals[i][1];
    const ox = x + nx * (roadHalf + 26), oy = y + ny * (roadHalf + 26);
    if (i === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
  }
  for (let i = samples.length - 1; i >= 0; i--) {
    const [x, y] = samples[i];
    const nx = normals[i][0], ny = normals[i][1];
    ctx.lineTo(x - nx * (roadHalf + 26), y - ny * (roadHalf + 26));
  }
  ctx.closePath();
  ctx.fillStyle = track.def.sand;
  ctx.fill();
  // Road ribbon.
  ctx.beginPath();
  for (let i = 0; i < samples.length; i++) {
    const [x, y] = samples[i];
    const nx = normals[i][0], ny = normals[i][1];
    const ox = x + nx * roadHalf, oy = y + ny * roadHalf;
    if (i === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
  }
  for (let i = samples.length - 1; i >= 0; i--) {
    const [x, y] = samples[i];
    const nx = normals[i][0], ny = normals[i][1];
    ctx.lineTo(x - nx * roadHalf, y - ny * roadHalf);
  }
  ctx.closePath();
  ctx.fillStyle = '#232a38';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#f4f6f8';
  ctx.stroke();
  // Centre dashes.
  ctx.beginPath();
  for (let i = 0; i < samples.length; i += 2) {
    const [x, y] = samples[i];
    if (i % 48 < 24) { ctx.moveTo(x, y); ctx.lineTo(samples[(i + 1) % samples.length][0], samples[(i + 1) % samples.length][1]); }
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,225,77,.75)';
  ctx.stroke();
  // Kerb ticks on the outside edge.
  ctx.beginPath();
  for (let i = 0; i < samples.length; i += 6) {
    const [x, y] = samples[i];
    const nx = normals[i][0], ny = normals[i][1];
    ctx.moveTo(x + nx * (roadHalf - 2), y + ny * (roadHalf - 2));
    ctx.lineTo(x + nx * (roadHalf + 8), y + ny * (roadHalf + 8));
  }
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ff5d5d';
  ctx.stroke();
  drawFinishLine(ctx, track);
  ctx.restore();
}

export function drawFinishLine(ctx, track) {
  const p = track.samples[0];
  const [tx, ty] = track.tangents[0];
  const [nx, ny] = track.normals[0];
  const half = track.roadHalf;
  const cols = 8, rows = 3;
  const w = (half * 2) / cols, h = 14;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = -h * rows / 2 + r * h;
      const across = -half + c * w;
      const cx = p[0] + tx * along + nx * across;
      const cy = p[1] + ty * along + ny * across;
      ctx.save();
      ctx.translate(cx + (tx * h) / 2 + (nx * w) / 2, cy + (ty * h) / 2 + (ny * w) / 2);
      ctx.rotate(Math.atan2(ty, tx));
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111111';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }
  // Start gantry posts.
  ctx.fillStyle = '#ffe14d';
  ctx.beginPath();
  ctx.arc(p[0] + nx * (half + 10), p[1] + ny * (half + 10), 7, 0, Math.PI * 2);
  ctx.arc(p[0] - nx * (half + 10), p[1] - ny * (half + 10), 7, 0, Math.PI * 2);
  ctx.fill();
}
