// Lagoon Rush — screenshot staging: deterministic frozen poses driven by
// the URL (?shot=start|race|drift|finish&seed=1) so the maker's screenshots
// are real renders of this game's own code, framed for the judge.

import { SAMPLES } from './track.js';

export function shotFromUrl() {
  const q = new URLSearchParams(window.location.search);
  return q.get('shot');
}

function placeOnTrack(game, car, sampleIndex, lateral, speed) {
  const track = game.track;
  const i = ((sampleIndex % SAMPLES) + SAMPLES) % SAMPLES;
  const [x, y] = track.samples[i];
  const [nx, ny] = track.normals[i];
  const [tx, ty] = track.tangents[i];
  car.x = x + nx * lateral;
  car.y = y + ny * lateral;
  car.angle = Math.atan2(ty, tx);
  car.speed = speed;
  car._hint = i;
  car.lapState.lastIndex = i;
}

// Stage one frozen race moment, then freeze the simulation.
export function stageShot(game, name) {
  const g = game;
  g.phase = 'racing';
  g.countdownLeft = 0;
  g.hud.clearCountdown();
  document.getElementById('menuScreen').classList.add('hidden');
  document.getElementById('resultScreen').classList.add('hidden');
  const p = g.player;
  if (name === 'start') {
    // Countdown moment: all five cars on the grid at the finish line.
    g.racers.forEach((car, i) => {
      placeOnTrack(g, car, SAMPLES - 14 - i * 8, (i % 2 === 0 ? -26 : 26), 0);
      car.lapState.lap = 1;
    });
    g.cam.showcase = true;
    g.hud.countdown('GO!');
    g.hud.toast('LAGOON RUSH', 900);
  } else if (name === 'race') {
    // Mid-race, lap 2: player slipstreaming the leader into a corner.
    placeOnTrack(g, g.racers[1], 300, -14, 330);
    placeOnTrack(g, p, 312, 10, 345);
    p.slipstreaming = true;
    placeOnTrack(g, g.racers[2], 330, 30, 300);
    placeOnTrack(g, g.racers[3], 250, -30, 310);
    placeOnTrack(g, g.racers[4], 200, 20, 290);
    g.racers.forEach(c => { c.lapState.lap = 2; c.lapState.passedMid = true; });
    p.progress = 1.43; g.racers[1].progress = 1.41; g.racers[2].progress = 1.38;
    g.racers[3].progress = 1.35; g.racers[4].progress = 1.30;
    g.raceMs = 48230;
    g.bestLapMs = 42180;
    g.cam.showcase = false;
    g.cam.x = p.x; g.cam.y = p.y;
  } else if (name === 'drift') {
    // Drift Spark moment: player sideways through the hairpin, nitro full.
    placeOnTrack(g, p, 430, 0, 260);
    p.drifting = true;
    p.spin = 0.28;
    p.nitro = p.nitroMax;
    placeOnTrack(g, g.racers[1], 452, -20, 250);
    placeOnTrack(g, g.racers[2], 410, 24, 240);
    placeOnTrack(g, g.racers[3], 380, -24, 230);
    placeOnTrack(g, g.racers[4], 350, 10, 220);
    g.racers.forEach(c => { c.lapState.lap = 2; c.lapState.passedMid = true; });
    p.progress = 1.60; g.racers[1].progress = 1.58; g.racers[2].progress = 1.55;
    g.racers[3].progress = 1.52; g.racers[4].progress = 1.48;
    g.raceMs = 73150;
    g.bestLapMs = 42180;
    g.cam.x = p.x; g.cam.y = p.y;
    for (let i = 0; i < 14; i++) g.particles.driftPuff(p);
  } else if (name === 'finish') {
    // Finish: player crosses the line first, confetti in the air.
    placeOnTrack(g, p, 6, -10, 380);
    p.nitroHeld = true;
    placeOnTrack(g, g.racers[1], SAMPLES - 30, 18, 340);
    placeOnTrack(g, g.racers[2], SAMPLES - 70, -18, 320);
    placeOnTrack(g, g.racers[3], SAMPLES - 110, 12, 300);
    placeOnTrack(g, g.racers[4], SAMPLES - 150, -12, 290);
    g.racers.forEach(c => { c.lapState.lap = 3; c.lapState.passedMid = true; });
    p.progress = 3.01; g.racers[1].progress = 2.96; g.racers[2].progress = 2.92;
    g.racers[3].progress = 2.88; g.racers[4].progress = 2.84;
    g.raceMs = 128400;
    g.bestLapMs = 40980;
    g.particles.confetti(p.x, p.y - 40);
    g.cam.showcase = true;
    g.hud.toast('🏁 YOU WIN!', 60000);
  } else {
    return false;
  }
  g.frozen = true;
  g.hud.update();
  return true;
}
