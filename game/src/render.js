// Lagoon Rush — world rendering: water, lagoon decoration, the track, the
// cars, particles and the camera that follows the player (or frames the
// whole circuit for the cover shot).

import { WORLD } from './config.js';
import { drawTrack } from './track.js';
import { drawCar } from './car.js';

export function createCamera() {
  return { x: WORLD.width / 2, y: WORLD.height / 2, zoom: 0.85, targetZoom: 0.85, showcase: false };
}

export function updateCamera(cam, player, dt, canvasW, canvasH) {
  if (cam.showcase) {
    cam.x = WORLD.width / 2;
    cam.y = WORLD.height / 2;
    cam.targetZoom = Math.min(canvasW / (WORLD.width + 80), canvasH / (WORLD.height + 80));
  } else if (player) {
    const lookAhead = 60;
    const tx = player.x + Math.cos(player.angle) * lookAhead;
    const ty = player.y + Math.sin(player.angle) * lookAhead;
    cam.x += (tx - cam.x) * Math.min(1, dt * 4);
    cam.y += (ty - cam.y) * Math.min(1, dt * 4);
    const speedZoom = 0.92 - Math.min(0.18, Math.abs(player.speed) / 2400);
    cam.targetZoom = speedZoom * Math.min(canvasW / 1250, canvasH / 760);
    cam.targetZoom = Math.max(0.55, Math.min(1.05, cam.targetZoom));
  }
  cam.zoom += (cam.targetZoom - cam.zoom) * Math.min(1, dt * 3);
}

export function drawWorld(ctx, game, cam, canvasW, canvasH, timeMs) {
  const { track, racers, particles } = game;
  ctx.save();
  ctx.clearRect(0, 0, canvasW, canvasH);
  // Deep lagoon water fills the screen.
  const grad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
  grad.addColorStop(0, '#0a3550');
  grad.addColorStop(0.55, '#0a2a44');
  grad.addColorStop(1, '#0d3a2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.translate(canvasW / 2, canvasH / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawLagoonDecor(ctx, track);
  drawTrack(ctx, track);
  drawStartLights(ctx, track);
  particles.draw(ctx);
  // Cars sorted by progress so the leader draws on top at the line.
  const ordered = [...racers].sort((a, b) => a.progress - b.progress);
  for (const car of ordered) drawCar(ctx, car, timeMs);
  ctx.restore();
  // Vignette + speed feel at the edges.
  const vg = ctx.createRadialGradient(canvasW / 2, canvasH / 2, Math.min(canvasW, canvasH) * 0.42, canvasW / 2, canvasH / 2, Math.max(canvasW, canvasH) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, canvasW, canvasH);
}

function drawLagoonDecor(ctx, track) {
  // Palm dots and rocks scattered outside the road, deterministic by index.
  const spots = [];
  for (let i = 0; i < 46; i++) {
    const x = ((i * 373) % 1600) + 40;
    const y = ((i * 911) % 960) + 40;
    spots.push([x, y]);
  }
  for (const [x, y] of spots) {
    const near = track.samples.reduce((best, p, idx) => {
      const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
      return d < best.d ? { d, idx } : best;
    }, { d: Infinity, idx: 0 });
    if (near.d < (track.roadHalf + 70) ** 2) continue;
    drawPalm(ctx, x, y, (x + y) % 6);
  }
  // Buoys in the lagoon water.
  ctx.fillStyle = '#ff5d5d';
  for (let i = 0; i < 8; i++) {
    const x = 260 + i * 170;
    const y = 500 + Math.sin(i * 1.7) * 130;
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 12, 2, 8);
    ctx.fillStyle = '#ff5d5d';
  }
}

function drawPalm(ctx, x, y, seed) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(seed * 0.4);
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -18); ctx.stroke();
  ctx.strokeStyle = '#2fae5f';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.55;
    ctx.beginPath(); ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(Math.cos(a) * 12, -18 + Math.sin(a) * 12, Math.cos(a) * 20, -18 + Math.sin(a) * 20 + 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStartLights(ctx, track) {
  // A little gantry banner over the finish line.
  const p = track.samples[0];
  const [nx, ny] = track.normals[0];
  const half = track.roadHalf;
  ctx.save();
  ctx.strokeStyle = '#ffe14d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(p[0] + nx * (half + 14), p[1] + ny * (half + 14));
  ctx.lineTo(p[0] + nx * (half + 14), p[1] + ny * (half + 14) - 46);
  ctx.lineTo(p[0] - nx * (half + 14), p[1] - ny * (half + 14) - 46);
  ctx.lineTo(p[0] - nx * (half + 14), p[1] - ny * (half + 14));
  ctx.stroke();
  ctx.fillStyle = '#0a2438';
  ctx.fillRect(p[0] - 62, p[1] - 46 - 14, 124, 26);
  ctx.fillStyle = '#7df9ff';
  ctx.font = 'bold 15px Trebuchet MS, Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LAGOON RUSH', p[0], p[1] - 46 + 4);
  ctx.restore();
}

// Minimap: whole track, finish tick, car dots. Drawn in screen space.
export function drawMinimap(canvas, track, racers) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const sx = w / (WORLD.width + 120);
  const sy = h / (WORLD.height + 120);
  const s = Math.min(sx, sy);
  const ox = (w - WORLD.width * s) / 2;
  const oy = (h - WORLD.height * s) / 2;
  ctx.beginPath();
  track.samples.forEach(([x, y], i) => {
    const px = ox + x * s, py = oy + y * s;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#8fa8bd';
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#eaf6ff';
  ctx.stroke();
  const [fx, fy] = track.samples[0];
  ctx.fillStyle = '#ffe14d';
  ctx.fillRect(ox + fx * s - 4, oy + fy * s - 4, 8, 8);
  for (const car of racers) {
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = car.color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#06121f';
    ctx.stroke();
  }
}
