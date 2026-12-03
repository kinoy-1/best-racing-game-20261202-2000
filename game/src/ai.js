// Lagoon Rush — rival drivers: each AI chases a lookahead point on the
// racing line, brakes for tight corners, drafts when it can, and gets a
// rubber-band nudge so the field stays close for a whole race.

import { clamp, angleDiff, TUNING } from './config.js';
import { sampleAt, tangentAt, nearestSample, SAMPLES } from './track.js';

export function createRivalDriver(car, skill) {
  return { car, skill, targetIndex: 0, aggression: 0.7 + skill * 0.3 };
}

// Steer toward a point `look` samples ahead, easing off the throttle when
// the road ahead bends hard.
export function aiInput(driver, track, player, dt) {
  const { car, skill } = driver;
  const near = nearestSample(track, car.x, car.y, car._hint || 0);
  car._hint = near.index;
  const speed = Math.abs(car.speed);
  const look = Math.round(14 + speed * 0.055);
  const targetIdx = (near.index + look) % SAMPLES;
  const [tx, ty] = sampleAt(track, targetIdx);
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const steer = clamp(angleDiff(car.angle, wantAngle) * 1.9, -1, 1);

  // Corner ahead? Sample the bend 40 samples out and brake for it.
  const [ax, ay] = tangentAt(track, near.index);
  const [bx, by] = tangentAt(track, (near.index + 42) % SAMPLES);
  const bend = Math.abs(ax * by - ay * bx); // |sin of angle between tangents|
  const cornerSpeed = 430 - bend * 320;
  let throttle = 1, brake = false;
  if (speed > cornerSpeed) { throttle = 0.25; brake = speed > cornerSpeed + 60; }

  // Rubber band: fall behind the player and the car finds a little extra
  // pace; pull far ahead and it relaxes, so the field stays close.
  const gap = player ? (player.progress - car.progress) : 0;
  const band = clamp(gap * TUNING.aiRubberBand, -30, 34);
  driver.topBonus = band;

  // Draft the car ahead when close behind it.
  let nitro = false;
  if (car.slipstreaming && car.nitro > 0.5 && speed > 240) nitro = true;
  if (Math.random() < 0.002 * skill) nitro = car.nitro > 0.3;

  // Small human wobble so rivals never look like trains on rails.
  const wobble = Math.sin((car._hint || 0) * 0.05 + skill * 9) * 0.06;
  return { steer: clamp(steer + wobble, -1, 1), throttle, brake, nitro };
}

export function aiTopSpeed(car, driver) {
  return car.def.topSpeed * (0.86 + driver.skill * 0.1) + (driver.topBonus || 0);
}

// Slipstream check: is `car` tucked behind `other` (within range, roughly
// in its wake, both moving the same way)?
export function computeSlipstream(car, others) {
  for (const other of others) {
    if (other === car || other.finished) continue;
    const dx = car.x - other.x, dy = car.y - other.y;
    const d = Math.hypot(dx, dy);
    if (d > TUNING.slipstreamRange || d < 12) continue;
    const behind = Math.cos(other.angle) * dx + Math.sin(other.angle) * dy;
    if (behind < -8) return true; // car sits behind other's tail
  }
  return false;
}
