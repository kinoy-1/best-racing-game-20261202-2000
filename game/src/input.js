// Lagoon Rush — input: keyboard (arrows/WASD, Space nitro, P pause,
// R restart, C camera, M mute) plus touch buttons for mouse/touch players.

export class Input {
  constructor(game) {
    this.game = game;
    this.keys = new Set();
    this.touch = { steer: 0, throttle: 0, brake: false, nitro: false };
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      if (e.key.toLowerCase() === 'p') game.togglePause();
      if (e.key.toLowerCase() === 'r') game.restartRace();
      if (e.key.toLowerCase() === 'c') game.toggleCamera();
      if (e.key.toLowerCase() === 'm') game.toggleMute();
      if (e.key === 'Enter' && game.phase === 'menu') game.startRace();
      game.sound.ensure();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    this.buildTouchControls();
  }

  buildTouchControls() {
    const bar = document.createElement('div');
    bar.id = 'touchBar';
    bar.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);display:none;gap:10px;pointer-events:auto;z-index:5';
    const mk = (label, on, off) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = 'pointer-events:auto;font:inherit;font-weight:900;font-size:18px;padding:12px 16px;border-radius:12px;border:2px solid #7df9ff;background:rgba(10,40,60,.8);color:#eaf6ff';
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); on(); });
      b.addEventListener('pointerup', () => off());
      b.addEventListener('pointerleave', () => off());
      bar.appendChild(b);
      return b;
    };
    mk('◀', () => { this.touch.steer = -1; }, () => { if (this.touch.steer < 0) this.touch.steer = 0; });
    mk('▶', () => { this.touch.steer = 1; }, () => { if (this.touch.steer > 0) this.touch.steer = 0; });
    mk('▲ GAS', () => { this.touch.throttle = 1; }, () => { this.touch.throttle = 0; });
    mk('▼ BRAKE', () => { this.touch.brake = true; }, () => { this.touch.brake = false; });
    mk('⚡ NITRO', () => { this.touch.nitro = true; }, () => { this.touch.nitro = false; });
    document.body.appendChild(bar);
    this.touchBar = bar;
    if ('ontouchstart' in window) bar.style.display = 'flex';
  }

  read() {
    const k = this.keys;
    const steer = (k.has('arrowleft') || k.has('a') ? -1 : 0) + (k.has('arrowright') || k.has('d') ? 1 : 0) + this.touch.steer;
    const throttle = (k.has('arrowup') || k.has('w') ? 1 : 0) + this.touch.throttle;
    const brake = k.has('arrowdown') || k.has('s') || this.touch.brake;
    const nitro = k.has(' ') || this.touch.nitro;
    return { steer: Math.max(-1, Math.min(1, steer)), throttle: Math.min(1, throttle), brake, nitro };
  }
}
