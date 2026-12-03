// Lagoon Rush — the game itself: state machine (menu → countdown → racing
// → finished), race timing, positions, lap counting, results and the
// Spark Garage wiring. Everything else is a helper it calls.

import {
  TRACKS, CARS, RIVAL_NAMES, RIVAL_COLORS, RACE_LAPS, RACER_COUNT,
  TUNING, formatTime, ordinal, trophyFor, sparksFor,
} from './config.js';
import { buildTrack, createLapState, updateLap, SAMPLES } from './track.js';
import { createCar, applyUpgrades, stepCar, topSpeedOf } from './car.js';
import { createRivalDriver, aiInput, aiTopSpeed, computeSlipstream } from './ai.js';
import { SoundEngine } from './audio.js';
import { ParticleSystem } from './particles.js';
import { createCamera, updateCamera, drawWorld, drawMinimap } from './render.js';
import { Hud, buildMenu, showResult } from './hud.js';
import { loadSave, storeSave, buyUpgrade as buyUpgradeSave, recordRace, upgradeLevels } from './progression.js';
import { Input } from './input.js';
import { shotFromUrl, stageShot } from './shots.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimap = document.getElementById('minimap');
    this.save = loadSave();
    this.trackDef = TRACKS[0];
    this.carDef = CARS[0];
    this.track = buildTrack(this.trackDef);
    this.sound = new SoundEngine();
    this.particles = new ParticleSystem();
    this.cam = createCamera();
    this.hud = new Hud(this);
    this.input = new Input(this);
    this.menu = buildMenu(this);
    this.phase = 'menu'; // menu | countdown | racing | paused | finished
    this.frozen = false;
    this.raceLaps = RACE_LAPS;
    this.racers = [];
    this.drivers = [];
    this.player = null;
    this.raceMs = 0;
    this.bestLapMs = 0;
    this.lapStartMs = 0;
    this.countdownLeft = 0;
    this.countdownTimer = 0;
    this.lastTick = performance.now();
    this.timeMs = 0;
    this.setupRace();
    this.menu.refresh();
    window.addEventListener('resize', () => this.resize());
    this.resize();
    const shot = shotFromUrl();
    if (shot) {
      // Staged screenshot pose: build the race, freeze it, render once.
      this.setupRace();
      stageShot(this, shot);
      this.render();
      this.hud.update();
      drawMinimap(this.minimap, this.track, this.racers);
    }
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  pickTrack(id) {
    const t = TRACKS.find(x => x.id === id);
    if (!t) return;
    this.trackDef = t;
    this.track = buildTrack(t);
    this.setupRace();
  }

  pickCar(id) {
    const c = CARS.find(x => x.id === id);
    if (!c) return;
    this.carDef = c;
    this.setupRace();
  }

  buyUpgrade(id) {
    if (buyUpgradeSave(this.save, this.carDef.id, id)) {
      this.sound.checkpoint();
      this.setupRace();
      return true;
    }
    return false;
  }

  setupRace() {
    const track = this.track;
    this.racers = [];
    this.drivers = [];
    const grid = [];
    for (let i = 0; i < RACER_COUNT; i++) {
      const behind = 14 + i * 9;
      const lateral = (i % 2 === 0 ? -26 : 26);
      const idx = (SAMPLES - behind) % SAMPLES;
      const [x, y] = track.samples[idx];
      const [nx, ny] = track.normals[idx];
      const angle = track.startAngle;
      grid.push({ x: x + nx * lateral, y: y + ny * lateral, angle, idx });
    }
    const playerCar = createCar(this.carDef, grid[0].x, grid[0].y, grid[0].angle, { isPlayer: true, name: 'You' });
    applyUpgrades(playerCar, upgradeLevels(this.save, this.carDef.id));
    playerCar.lapState = createLapState();
    playerCar.lapState.lastIndex = grid[0].idx;
    this.racers.push(playerCar);
    this.player = playerCar;
    for (let i = 1; i < RACER_COUNT; i++) {
      const rivalDef = CARS[i % CARS.length];
      const car = createCar(rivalDef, grid[i].x, grid[i].y, grid[i].angle, {
        name: RIVAL_NAMES[i - 1], color: RIVAL_COLORS[i - 1], accent: '#10222e',
      });
      car.lapState = createLapState();
      car.lapState.lastIndex = grid[i].idx;
      // Rivals run a touch slower than the player's car so a clean race wins.
      car.def = { ...rivalDef, topSpeed: rivalDef.topSpeed - 12 };
      this.racers.push(car);
      this.drivers.push(createRivalDriver(car, 0.55 + i * 0.09));
    }
    this.raceMs = 0;
    this.bestLapMs = 0;
    this.lapStartMs = 0;
    this.countdownLeft = 0;
    this.frozen = false;
  }

  startRace() {
    this.sound.ensure();
    this.setupRace();
    document.getElementById('menuScreen').classList.add('hidden');
    document.getElementById('resultScreen').classList.add('hidden');
    document.getElementById('pauseScreen').classList.add('hidden');
    this.phase = 'countdown';
    this.countdownLeft = TUNING.countdownSeconds;
    this.countdownTimer = 0;
    this.hud.countdown('3');
    this.sound.countdown(false);
    this.cam.showcase = false;
    this.cam.x = this.player.x;
    this.cam.y = this.player.y;
    this.cam.zoom = 0.7;
  }

  restartRace() {
    if (this.phase === 'menu') return;
    this.startRace();
  }

  togglePause() {
    if (this.phase === 'racing') {
      this.phase = 'paused';
      document.getElementById('pauseScreen').classList.remove('hidden');
    } else if (this.phase === 'paused') this.resume();
  }

  resume() {
    if (this.phase !== 'paused') return;
    document.getElementById('pauseScreen').classList.add('hidden');
    this.phase = 'racing';
  }

  toggleCamera() { this.cam.showcase = !this.cam.showcase; }

  toggleMute() {
    this.sound.ensure();
    this.sound.setMuted(!this.sound.muted);
    this.hud.toast(this.sound.muted ? '🔇 MUTED' : '🔊 SOUND ON');
  }

  showMenu() {
    this.phase = 'menu';
    this.setupRace();
    document.getElementById('resultScreen').classList.add('hidden');
    document.getElementById('pauseScreen').classList.add('hidden');
    document.getElementById('menuScreen').classList.remove('hidden');
    this.cam.showcase = true;
    this.menu.refresh();
  }

  positionOf(car) {
    const ordered = [...this.racers].sort((a, b) => b.progress - a.progress);
    return ordered.indexOf(car) + 1;
  }

  update(dt) {
    this.timeMs += dt * 1000;
    if (this.phase === 'countdown') {
      this.countdownTimer += dt;
      const left = TUNING.countdownSeconds - Math.floor(this.countdownTimer);
      if (left !== this.countdownLeft) {
        this.countdownLeft = left;
        if (left > 0) { this.hud.countdown(String(left)); this.sound.countdown(false); }
        else { this.hud.countdown('GO!'); this.sound.countdown(true); this.phase = 'racing'; this.lapStartMs = 0; setTimeout(() => this.hud.clearCountdown(), 700); }
      }
      return;
    }
    if (this.phase !== 'racing' || this.frozen) return;
    this.raceMs += dt * 1000;
    const fx = {
      drift: (car) => { if (Math.random() < 0.5) this.particles.driftPuff(car); },
      nitro: (car) => this.particles.nitroSparks(car),
    };
    // Player.
    const input = this.input.read();
    this.player.slipstreaming = computeSlipstream(this.player, this.racers);
    stepCar(this.player, input, this.track, dt, fx);
    // Rivals.
    for (const driver of this.drivers) {
      const car = driver.car;
      if (car.finished) continue;
      car.slipstreaming = computeSlipstream(car, this.racers);
      const ai = aiInput(driver, this.track, this.player, dt);
      const savedTop = car.def.topSpeed;
      car.def = { ...car.def, topSpeed: aiTopSpeed(car, driver) };
      stepCar(car, ai, this.track, dt, fx);
      car.def = { ...car.def, topSpeed: savedTop };
    }
    // Laps, timing, finish.
    for (const car of this.racers) {
      const res = updateLap(this.track, car.lapState, car.x, car.y, this.raceMs);
      car.progress = res.progress;
      car.offroad = res.offroad;
      if (res.justCrossed) {
        const lapMs = this.raceMs - this.lapStartMs;
        this.lapStartMs = this.raceMs;
        if (car.isPlayer) {
          if (lapMs > 0 && (this.bestLapMs === 0 || lapMs < this.bestLapMs)) this.bestLapMs = lapMs;
          this.sound.checkpoint();
          if (car.lapState.lap <= this.raceLaps) this.hud.toast(`LAP ${car.lapState.lap}/${this.raceLaps}`);
          else this.finishRace(car);
        }
      }
      if (car.lapState.lap > this.raceLaps && !car.finished) {
        car.finished = true;
        car.finishMs = this.raceMs;
        if (car.isPlayer) this.finishRace(car);
      }
    }
    // Everyone finished? End the race.
    if (this.player.finished && this.racers.every(c => c.finished || c.progress > this.player.progress)) {
      // keep racing until rivals cross, but the result screen already shows
    }
    this.particles.update(dt);
    this.particles.speedStreaks(this.canvas.width / 2, this.canvas.height / 2, Math.abs(this.player.speed), this.canvas.width, this.canvas.height);
    this.sound.update(this.player.speed, topSpeedOf(this.player), this.player.drifting, true);
    this.hud.update();
    drawMinimap(this.minimap, this.track, this.racers);
  }

  finishRace(playerCar) {
    if (this.phase === 'finished') return;
    this.phase = 'finished';
    const position = this.positionOf(playerCar);
    const sparks = sparksFor(position, this.bestLapMs);
    const trophy = trophyFor(position, true);
    recordRace(this.save, this.trackDef.id, position, sparks, trophy);
    storeSave(this.save);
    this.sound.finish(position === 1);
    if (position === 1) this.particles.confetti(playerCar.x, playerCar.y - 30);
    this.hud.toast(position === 1 ? '🏁 YOU WIN!' : `${ordinal(position)} PLACE`, 2400);
    showResult(this, {
      position, sparks, trophy,
      totalMs: this.raceMs, bestLapMs: this.bestLapMs,
    });
    this.menu.refresh();
  }

  render() {
    updateCamera(this.cam, this.player, 1 / 60, this.canvas.width, this.canvas.height);
    drawWorld(this.ctx, this, this.cam, this.canvas.width, this.canvas.height, this.timeMs);
    if (this.phase === 'menu') drawMinimap(this.minimap, this.track, this.racers);
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTick) / 1000 || 0.016);
    this.lastTick = now;
    if (!this.frozen) this.update(dt);
    this.render();
    requestAnimationFrame((t) => this.loop(t));
  }

  start() {
    requestAnimationFrame((t) => { this.lastTick = t; this.loop(t); });
  }
}
