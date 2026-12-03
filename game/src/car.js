// Lagoon Rush — car physics: throttle, braking, steering that bites less at
// top speed, drift that slides the tail out and charges nitro, off-road drag,
// and the nitro burn itself. One step function serves player and AI alike.

import { clamp, angleDiff } from './config.js';
import { nearestSample } from './track.js';

export function createCar(def, x, y, angle, opts = {}) {
  return {
    def, name: opts.name || def.name, color: opts.color || def.color,
    accent: opts.accent || def.accent, isPlayer: !!opts.isPlayer,
    x, y, angle, speed: 0,
    steer: 0, throttle: 0, braking: false, nitroHeld: false,
    nitro: 1, nitroMax: 1, drifting: false, driftTime: 0,
    slipstreaming: false, offroad: false,
    lapState: null, progress: 0, finished: false, finishMs: 0,
    topSpeedBonus: 0, accelBonus: 0, gripBonus: 0,
    spin: 0, // visual slide angle while drifting
  };
}

export function applyUpgrades(car, levels) {
  car.topSpeedBonus = (levels.engine || 0) * 18;
  car.gripBonus = (levels.grip || 0) * 0.5;
  car.nitroMax = 1 + (levels.nitro || 0) * 0.25;
  car.nitro = Math.min(car.nitro, car.nitroMax);
}

export function topSpeedOf(car) {
  let top = car.def.topSpeed + car.topSpeedBonus;
  if (car.nitroHeld && car.nitro > 0.01) top += 120;
  if (car.slipstreaming) top += 22;
  return top;
}

export function stepCar(car, input, track, dt, fx) {
  const near = trackNear(track, car.x, car.y, car._hint || 0);
  car._hint = near.index;
  car.offroad = Math.abs(near.lateral) > track.roadHalf;
  const grip = car.def.grip + car.gripBonus;
  const top = topSpeedOf(car);
  const nitroBurning = input.nitro && car.nitro > 0.01 && car.speed > 40;

  // Longitudinal: throttle, brake/reverse, drag, off-road drag.
  if (input.throttle > 0) {
    car.speed += (car.def.accel + car.accelBonus + (nitroBurning ? 260 : 0)) * input.throttle * dt;
  }
  if (input.brake) {
    car.speed -= (car.speed > 20 ? 620 : 260) * dt;
    if (car.speed < -90) car.speed = -90;
  }
  if (!input.throttle && !input.brake) car.speed -= car.speed * 0.25 * dt;
  car.speed -= car.speed * 0.06 * dt; // rolling drag
  if (car.offroad) car.speed -= car.speed * 0.55 * dt;
  if (car.speed > top) car.speed = Math.max(top, car.speed - 500 * dt);
  if (car.speed < -90) car.speed = -90;

  // Steering: full lock at low speed, gentle at full speed.
  const speedFactor = clamp(Math.abs(car.speed) / 320, 0, 1);
  const steerAuthority = (0.55 + 0.45 * (1 - speedFactor)) * grip / 3.4;
  const targetSteer = clamp(input.steer, -1, 1);
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 10);
  const turnRate = 2.6 * steerAuthority * (car.speed >= 0 ? 1 : -1);
  car.angle += car.steer * turnRate * clamp(Math.abs(car.speed) / 140, 0, 1) * dt;

  // Drift: hard steering at speed slides the car sideways and charges nitro.
  const wantDrift = Math.abs(car.steer) > 0.72 && Math.abs(car.speed) > 210;
  car.drifting = wantDrift;
  if (wantDrift) {
    car.driftTime += dt;
    car.spin = angleDiff(car.angle, car.angle + car.steer * 0.22);
    car.nitro = Math.min(car.nitroMax, car.nitro + 0.35 * car.def.drift * dt);
    if (fx) fx.drift(car);
  } else {
    car.driftTime = 0;
    car.spin *= Math.max(0, 1 - dt * 8);
  }
  if (car.slipstreaming) car.nitro = Math.min(car.nitroMax, car.nitro + 0.22 * dt);

  // Nitro burn + passive regen.
  if (nitroBurning) {
    car.nitro = Math.max(0, car.nitro - 0.45 * dt);
    if (fx) fx.nitro(car);
  } else {
    car.nitro = Math.min(car.nitroMax, car.nitro + 0.05 * dt);
  }
  car.nitroHeld = nitroBurning;

  // Integrate: mostly along heading, a little sideways while drifting.
  const slide = car.drifting ? car.steer * 0.35 * car.def.drift : 0;
  const moveAngle = car.angle + slide * 0.4;
  car.x += Math.cos(moveAngle) * car.speed * dt;
  car.y += Math.sin(moveAngle) * car.speed * dt;

  // Soft corridor: beyond sand the lagoon pushes you back, no hard wall.
  const after = trackNear(track, car.x, car.y, car._hint || 0);
  car._hint = after.index;
  if (Math.abs(after.lateral) > track.roadHalf + 60) {
    const [nx, ny] = track.normals[after.index];
    const push = Math.abs(after.lateral) - (track.roadHalf + 60);
    car.x -= nx * Math.sign(after.lateral) * push * 0.6;
    car.y -= ny * Math.sign(after.lateral) * push * 0.6;
    car.speed *= 0.92;
  }
  return car;
}

// Local nearest-sample helper (thin wrapper so car.js stays self-contained).
function trackNear(track, x, y, hint) { return nearestSample(track, x, y, hint); }

export function drawCar(ctx, car, timeMs) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle + (car.spin || 0));
  const L = 34, W = 18;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, L * 0.55, W * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: pointed nose, wide tail — a silhouette you can tell apart at a glance.
  ctx.beginPath();
  ctx.moveTo(L / 2, 0);
  ctx.lineTo(L * 0.28, -W / 2);
  ctx.lineTo(-L * 0.32, -W / 2);
  ctx.lineTo(-L / 2, -W * 0.32);
  ctx.lineTo(-L / 2, W * 0.32);
  ctx.lineTo(-L * 0.32, W / 2);
  ctx.lineTo(L * 0.28, W / 2);
  ctx.closePath();
  ctx.fillStyle = car.color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,.55)';
  ctx.stroke();
  // Racing stripe + cockpit.
  ctx.fillStyle = car.accent;
  ctx.fillRect(-L * 0.1, -2.5, L * 0.42, 5);
  ctx.fillStyle = '#10222e';
  ctx.beginPath();
  ctx.ellipse(-L * 0.02, 0, 8, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath();
  ctx.ellipse(-L * 0.02, -1.5, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Headlights.
  ctx.fillStyle = '#fffbe0';
  ctx.fillRect(L / 2 - 2, -W / 2 + 2, 3, 4);
  ctx.fillRect(L / 2 - 2, W / 2 - 6, 3, 4);
  // Nitro flame.
  if (car.nitroHeld) {
    const flick = 10 + Math.sin(timeMs / 28) * 5;
    ctx.fillStyle = '#ff9d00';
    ctx.beginPath();
    ctx.moveTo(-L / 2, -6); ctx.lineTo(-L / 2 - flick - 8, 0); ctx.lineTo(-L / 2, 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7df9ff';
    ctx.beginPath();
    ctx.moveTo(-L / 2, -3); ctx.lineTo(-L / 2 - flick, 0); ctx.lineTo(-L / 2, 3);
    ctx.closePath(); ctx.fill();
  }
  // Slipstream shimmer.
  if (car.slipstreaming) {
    ctx.strokeStyle = 'rgba(125,249,255,.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, L * 0.72, -0.9, 0.9);
    ctx.stroke();
  }
  ctx.restore();
  // Name tag above rivals.
  if (!car.isPlayer) {
    ctx.save();
    ctx.font = 'bold 11px Trebuchet MS, Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillText(car.name, car.x + 1, car.y - 25);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(car.name, car.x, car.y - 26);
    ctx.restore();
  }
}
