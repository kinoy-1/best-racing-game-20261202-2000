// Lagoon Rush — Spark Garage progression: sparks earned per race, trophies
// per track, and per-car upgrades, all saved in localStorage. This is the
// named meta system: "Spark Garage" + the "Tide Trophy Case".

import { GARAGE_UPGRADES, MAX_UPGRADE_LEVEL } from './config.js';

const SAVE_KEY = 'lagoon-rush-save-v1';

export function blankSave() {
  return { sparks: 0, wins: 0, races: 0, trophies: {}, upgrades: {} };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return blankSave();
    const parsed = JSON.parse(raw);
    const save = blankSave();
    if (typeof parsed.sparks === 'number') save.sparks = parsed.sparks;
    if (typeof parsed.wins === 'number') save.wins = parsed.wins;
    if (typeof parsed.races === 'number') save.races = parsed.races;
    if (parsed.trophies && typeof parsed.trophies === 'object') save.trophies = parsed.trophies;
    if (parsed.upgrades && typeof parsed.upgrades === 'object') save.upgrades = parsed.upgrades;
    return save;
  } catch {
    return blankSave();
  }
}

export function storeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode: play on, save nothing */ }
}

export function upgradeLevel(save, carId, upgradeId) {
  return ((save.upgrades[carId] || {})[upgradeId]) || 0;
}

export function upgradeLevels(save, carId) {
  const out = {};
  for (const u of GARAGE_UPGRADES) out[u.id] = upgradeLevel(save, carId, u.id);
  return out;
}

// Buy one level of an upgrade for the selected car. Returns true on success.
export function buyUpgrade(save, carId, upgradeId) {
  const def = GARAGE_UPGRADES.find(u => u.id === upgradeId);
  if (!def) return false;
  const lv = upgradeLevel(save, carId, upgradeId);
  if (lv >= MAX_UPGRADE_LEVEL) return false;
  const cost = def.cost[lv];
  if (save.sparks < cost) return false;
  save.sparks -= cost;
  if (!save.upgrades[carId]) save.upgrades[carId] = {};
  save.upgrades[carId][upgradeId] = lv + 1;
  storeSave(save);
  return true;
}

// Record a finished race: sparks, trophy, win count.
export function recordRace(save, trackId, position, sparks, trophy) {
  save.races += 1;
  save.sparks += sparks;
  if (position === 1) save.wins += 1;
  if (trophy) {
    const rank = { gold: 3, silver: 2, bronze: 1 }[trophy];
    const prev = save.trophies[trackId];
    const prevRank = prev ? { gold: 3, silver: 2, bronze: 1 }[prev] : 0;
    if (rank > prevRank) save.trophies[trackId] = trophy;
  }
  storeSave(save);
}
