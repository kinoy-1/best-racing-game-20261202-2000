// Lagoon Rush — particles: drift smoke, nitro sparks, confetti at the
// finish, and the speed streaks that sell velocity without any sound.

export class ParticleSystem {
  constructor() { this.parts = []; }

  spawn(x, y, vx, vy, life, size, color, kind = 'dot') {
    if (this.parts.length > 420) this.parts.shift();
    this.parts.push({ x, y, vx, vy, life, maxLife: life, size, color, kind });
  }

  driftPuff(car) {
    const back = -1;
    const bx = car.x + Math.cos(car.angle) * 16 * back;
    const by = car.y + Math.sin(car.angle) * 16 * back;
    this.spawn(bx + (Math.random() - 0.5) * 10, by + (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30,
      0.5 + Math.random() * 0.3, 7 + Math.random() * 6, 'rgba(220,235,255,0.5)', 'smoke');
  }

  nitroSparks(car) {
    const bx = car.x - Math.cos(car.angle) * 20;
    const by = car.y - Math.sin(car.angle) * 20;
    for (let i = 0; i < 2; i++) {
      this.spawn(bx, by,
        -Math.cos(car.angle) * (60 + Math.random() * 90) + (Math.random() - 0.5) * 60,
        -Math.sin(car.angle) * (60 + Math.random() * 90) + (Math.random() - 0.5) * 60,
        0.3 + Math.random() * 0.25, 2 + Math.random() * 2.5,
        Math.random() < 0.5 ? '#ffe14d' : '#7df9ff', 'spark');
    }
  }

  confetti(x, y) {
    const colors = ['#ffe14d', '#7df9ff', '#ff5d8f', '#7dff9e', '#ff9d00'];
    for (let i = 0; i < 120; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 80 + Math.random() * 320;
      // Pre-scatter: a frozen screenshot renders the burst at t=0, so the
      // pieces start spread out instead of stacked on one point.
      const px = x + Math.cos(a) * (30 + Math.random() * 150);
      const py = y + Math.sin(a) * (20 + Math.random() * 110);
      this.spawn(px, py, Math.cos(a) * sp, Math.sin(a) * sp - 80,
        1.2 + Math.random() * 1.2, 6 + Math.random() * 7,
        colors[i % colors.length], 'confetti');
    }
  }

  speedStreaks(cx, cy, speed, w, h) {
    if (speed < 300) return;
    for (let i = 0; i < 2; i++) {
      const x = cx + (Math.random() - 0.5) * w;
      const y = cy + (Math.random() - 0.5) * h;
      this.spawn(x, y, -Math.cos(0) * 0, 0, 0.18, 14 + Math.random() * 22, 'rgba(255,255,255,0.16)', 'streak');
    }
  }

  update(dt) {
    for (const p of this.parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.kind === 'confetti' ? 160 * dt : 0;
      p.vx *= (1 - 1.6 * dt);
      p.vy *= (1 - 0.4 * dt);
      p.life -= dt;
    }
    this.parts = this.parts.filter(p => p.life > 0);
  }

  draw(ctx) {
    for (const p of this.parts) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = p.kind === 'smoke' ? a * 0.5 : a;
      ctx.fillStyle = p.color;
      if (p.kind === 'streak') {
        ctx.fillRect(p.x - p.size, p.y - 1, p.size * 2, 2);
      } else if (p.kind === 'confetti') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 6);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? (1.6 - a * 0.6) : 1), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
