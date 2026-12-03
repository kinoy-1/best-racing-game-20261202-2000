// Lagoon Rush — HUD and menus: lap/speed/position readouts, toasts, the
// countdown, and the track/car/garage pickers on the title screen. All DOM,
// so it stays crisp in screenshots.

import { TRACKS, CARS, GARAGE_UPGRADES, MAX_UPGRADE_LEVEL, formatTime, ordinal } from './config.js';

export class Hud {
  constructor(game) {
    this.game = game;
    this.el = {
      lap: document.getElementById('lapLabel'),
      track: document.getElementById('trackLabel'),
      best: document.getElementById('bestLabel'),
      spark: document.getElementById('sparkLabel'),
      time: document.getElementById('timeLabel'),
      pos: document.getElementById('posLabel'),
      speed: document.getElementById('speedLabel'),
      gear: document.getElementById('gearLabel'),
      nitro: document.getElementById('nitroFill'),
      toast: document.getElementById('toast'),
      countdown: document.getElementById('countdown'),
      status: document.getElementById('status'),
    };
    this.toastTimer = null;
  }

  update() {
    const g = this.game;
    const p = g.player;
    if (!p) return;
    this.el.lap.textContent = `LAP ${Math.min(g.raceLaps, p.lapState.lap)}/${g.raceLaps}`;
    this.el.track.textContent = g.trackDef.name;
    this.el.best.textContent = formatTime(g.bestLapMs);
    this.el.spark.textContent = `${g.save.sparks} ⚡`;
    this.el.time.textContent = formatTime(g.raceMs);
    this.el.pos.textContent = ordinal(g.positionOf(p));
    const kmh = Math.round(Math.abs(p.speed) * 0.55);
    this.el.speed.textContent = String(kmh);
    this.el.gear.textContent = p.speed > 300 ? '5' : p.speed > 220 ? '4' : p.speed > 140 ? '3' : p.speed > 60 ? '2' : p.speed > 5 ? '1' : 'N';
    this.el.nitro.style.width = `${Math.round((p.nitro / p.nitroMax) * 100)}%`;
    this.el.status.textContent = `Lap ${p.lapState.lap} of ${g.raceLaps}, ${ordinal(g.positionOf(p))}, ${kmh} kilometres per hour.`;
  }

  toast(text, ms = 1600) {
    this.el.toast.textContent = text;
    this.el.toast.style.opacity = '1';
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.el.toast.style.opacity = '0'; }, ms);
  }

  countdown(text) {
    this.el.countdown.textContent = text;
  }

  clearCountdown() { this.el.countdown.textContent = ''; }
}

export function buildMenu(game) {
  const trackBox = document.getElementById('trackChoices');
  const carBox = document.getElementById('carChoices');
  const garageBox = document.getElementById('garageChoices');
  const menuSparks = document.getElementById('menuSparks');
  const menuTrophies = document.getElementById('menuTrophies');

  function refresh() {
    menuSparks.textContent = `${game.save.sparks} ⚡`;
    const won = Object.entries(game.save.trophies).map(([t, v]) => `${t}: ${v}`).join(' · ') || 'none yet — win a race!';
    menuTrophies.textContent = won;
    trackBox.innerHTML = '';
    for (const t of TRACKS) {
      const b = document.createElement('button');
      b.className = 'choice' + (game.trackDef.id === t.id ? ' sel' : '');
      b.innerHTML = `<b>${t.name}</b><span>${t.blurb}<br>${t.difficulty}</span>`;
      b.addEventListener('click', () => { game.pickTrack(t.id); refresh(); });
      trackBox.appendChild(b);
    }
    carBox.innerHTML = '';
    for (const c of CARS) {
      const b = document.createElement('button');
      b.className = 'choice' + (game.carDef.id === c.id ? ' sel' : '');
      const lv = game.save.upgrades[c.id] || {};
      b.innerHTML = `<b><span style="color:${c.color}">●</span> ${c.name}</b><span>${c.blurb}<br>Top ${c.topSpeed + (lv.engine || 0) * 18} · Grip ${c.grip + (lv.grip || 0) * 0.5}</span>`;
      b.addEventListener('click', () => { game.pickCar(c.id); refresh(); });
      carBox.appendChild(b);
    }
    garageBox.innerHTML = '';
    for (const u of GARAGE_UPGRADES) {
      const lv = (game.save.upgrades[game.carDef.id] || {})[u.id] || 0;
      const maxed = lv >= MAX_UPGRADE_LEVEL;
      const b = document.createElement('button');
      b.className = 'choice';
      b.disabled = maxed || game.save.sparks < (u.cost[lv] || 0);
      b.innerHTML = `<b>${u.name} ${'★'.repeat(lv)}${'☆'.repeat(MAX_UPGRADE_LEVEL - lv)}</b><span>${u.blurb}<br>${maxed ? 'MAXED OUT' : `Next: ${u.cost[lv]} ⚡`}</span>`;
      b.addEventListener('click', () => { game.buyUpgrade(u.id); refresh(); });
      garageBox.appendChild(b);
    }
  }
  document.getElementById('howBtn').addEventListener('click', () => {
    document.getElementById('howText').classList.toggle('hidden');
  });
  document.getElementById('raceBtn').addEventListener('click', () => game.startRace());
  document.getElementById('againBtn').addEventListener('click', () => game.startRace());
  document.getElementById('menuBtn').addEventListener('click', () => game.showMenu());
  document.getElementById('resumeBtn').addEventListener('click', () => game.resume());
  document.getElementById('quitBtn').addEventListener('click', () => game.showMenu());
  return { refresh };
}

export function showResult(game, result) {
  document.getElementById('resultScreen').classList.remove('hidden');
  document.getElementById('resultTag').textContent = result.position === 1 ? '🏆 YOU WIN THE GRAND PRIX' : 'RACE COMPLETE';
  document.getElementById('resultTitle').textContent = result.position === 1 ? 'CHAMPION!' : `${ordinal(result.position)} PLACE`;
  document.getElementById('resultLine').textContent =
    `${game.trackDef.name} · ${game.carDef.name} · ${formatTime(result.totalMs)} total · best lap ${formatTime(result.bestLapMs)}.`;
  document.getElementById('resultStats').innerHTML =
    `Sparks earned: <b>+${result.sparks} ⚡</b> (balance ${game.save.sparks} ⚡) · Races won: <b>${game.save.wins}</b>`;
  document.getElementById('resultTrophy').innerHTML = result.trophy
    ? `Trophy case: <b>${result.trophy.toUpperCase()} trophy</b> added for ${game.trackDef.name}. Spend sparks in the Spark Garage to go faster next time.`
    : 'No trophy this time — finish on the podium (top 3) to earn one for this track.';
}
