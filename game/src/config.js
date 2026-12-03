// Lagoon Rush — configuration: tracks, cars, tuning and palette.
// Every number here is ours: three lagoon circuits and three cars that
// genuinely play differently (top speed vs grip vs acceleration).

export const WORLD = { width: 1680, height: 1040 };
export const RACE_LAPS = 3;
export const RACER_COUNT = 5;

export const TRACKS = [
  {
    id: 'lagoon-loop',
    name: 'Lagoon Loop',
    blurb: 'Wide crescent sweep around the lagoon. Fast, forgiving, made for slipstream battles.',
    difficulty: 'Easy · wide road',
    roadHalf: 62,
    water: '#0a3a52',
    sand: '#c9a86a',
    grass: '#0e4d2e',
    control: [
      [840, 130], [1250, 150], [1520, 330], [1500, 640],
      [1280, 880], [840, 930], [420, 900], [190, 700],
      [170, 380], [420, 170],
    ],
  },
  {
    id: 'ember-hairpin',
    name: 'Ember Hairpin',
    blurb: 'Narrow volcanic switchbacks. Brake early, drift late, or the lava gravel eats your speed.',
    difficulty: 'Hard · narrow + hairpins',
    roadHalf: 48,
    water: '#3a0d0d',
    sand: '#8a5a2e',
    grass: '#3d1a0e',
    control: [
      [840, 150], [1180, 140], [1450, 260], [1380, 470],
      [1560, 620], [1330, 800], [1000, 880], [760, 720],
      [480, 880], [220, 700], [260, 430], [560, 300],
    ],
  },
  {
    id: 'neon-harbor',
    name: 'Neon Harbor',
    blurb: 'Long harbour straights into a tight chicane. Top speed wins the straight; nerve wins the chicane.',
    difficulty: 'Medium · straights + chicane',
    roadHalf: 56,
    water: '#0a2a4a',
    sand: '#b08a4a',
    grass: '#0c3a2a',
    control: [
      [300, 200], [840, 130], [1400, 170], [1540, 420],
      [1200, 520], [900, 640], [1180, 830], [700, 900],
      [260, 820], [180, 520],
    ],
  },
];

export const CARS = [
  {
    id: 'comet-dart',
    name: 'Comet Dart',
    blurb: 'Balanced all-rounder. Highest top speed, honest grip.',
    color: '#ffe14d', accent: '#ff9d00', topSpeed: 430, accel: 300, grip: 3.4, drift: 1.0,
  },
  {
    id: 'tide-bulwark',
    name: 'Tide Bulwark',
    blurb: 'Heavy cruiser. Glue-like grip, slow to wake up, unstoppable mid-corner.',
    color: '#4dd2ff', accent: '#1668ff', topSpeed: 395, accel: 250, grip: 4.6, drift: 0.7,
  },
  {
    id: 'spark-wasp',
    name: 'Spark Wasp',
    blurb: 'Featherweight drifter. Rocket launch, slides everywhere, lowest top speed.',
    color: '#ff5d8f', accent: '#c81d5e', topSpeed: 405, accel: 360, grip: 2.7, drift: 1.5,
  },
];

export const RIVAL_NAMES = ['Coral', 'Mako', 'Pip', 'Sable'];
export const RIVAL_COLORS = ['#7dff9e', '#ff8a3d', '#c77dff', '#9ee8ff'];

export const TUNING = {
  nitroTopBonus: 120,      // extra top speed while nitro burns
  nitroAccelBonus: 260,    // extra acceleration while nitro burns
  nitroDrain: 0.45,        // per second while held
  nitroRegen: 0.05,        // passive regen per second
  slipstreamRange: 150,    // px behind a rival to draft
  slipstreamGain: 0.22,    // nitro per second while drafting
  driftCharge: 0.35,       // nitro per second while drifting
  offroadDrag: 0.55,       // speed multiplier per second off the road
  aiRubberBand: 26,        // px/s top-speed swing by gap to player
  countdownSeconds: 3,
};

export const GARAGE_UPGRADES = [
  { id: 'engine', name: 'Engine Mk', blurb: '+18 top speed per level', cost: [120, 220, 380] },
  { id: 'grip', name: 'Grip Tyres', blurb: '+0.5 steering grip per level', cost: [100, 190, 320] },
  { id: 'nitro', name: 'Nitro Tank', blurb: '+0.25 max nitro + faster charge per level', cost: [110, 200, 340] },
];
export const MAX_UPGRADE_LEVEL = 3;

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function angleLerp(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
export function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
export function formatTime(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '--:--.---';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = Math.floor(ms % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(r).padStart(3, '0')}`;
}
export function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}
export function trophyFor(position, lapsDone) {
  if (!lapsDone) return null;
  if (position === 1) return 'gold';
  if (position === 2) return 'silver';
  if (position === 3) return 'bronze';
  return null;
}
export function sparksFor(position, bestLapMs) {
  const base = position === 1 ? 260 : position === 2 ? 180 : position === 3 ? 130 : position === 4 ? 90 : 60;
  const bonus = bestLapMs > 0 ? Math.max(0, Math.round((90000 - bestLapMs) / 1000)) * 2 : 0;
  return base + bonus;
}
