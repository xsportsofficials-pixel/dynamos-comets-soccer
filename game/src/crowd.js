// The crowd and the particles: rows of supporters around the pitch who bounce
// when their team attacks and erupt when a goal goes in, plus confetti and the
// dust kicked up by a sprinting player. All of it is drawn, never loaded.

import { createRandom } from './random.js';
import { PALETTE } from './config.js';

const CROWD_COLOURS = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD];

export function createCrowd(random) {
  const fans = [];
  // Stands on all four sides, denser behind the goals.
  for (let x = 90; x <= 1190; x += 26) {
    fans.push({ x, y: 58 + random.range(-4, 4), base: random.range(0, Math.PI * 2), colour: random.pick(CROWD_COLOURS) });
    fans.push({ x, y: 694 + random.range(-4, 4), base: random.range(0, Math.PI * 2), colour: random.pick(CROWD_COLOURS) });
  }
  for (let y = 110; y <= 610; y += 26) {
    fans.push({ x: 40 + random.range(-4, 4), y, base: random.range(0, Math.PI * 2), colour: random.pick(CROWD_COLOURS) });
    fans.push({ x: 1240 + random.range(-4, 4), y, base: random.range(0, Math.PI * 2), colour: random.pick(CROWD_COLOURS) });
  }
  return { fans, excitement: 0, particles: [], shake: 0 };
}

// The crowd's mood: 0 is watching, 1 is erupting. A goal spikes it; it fades
// slowly, and a shot on target lifts it a little.
export function excite(crowd, amount) {
  crowd.excitement = Math.min(1, crowd.excitement + amount);
}

export function goalBurst(crowd, x, y) {
  crowd.excitement = 1;
  crowd.shake = 14;
  const random = createRandom((Math.random() * 4294967296) | 0);
  for (let i = 0; i < 130; i++) {
    crowd.particles.push({
      x,
      y,
      vx: random.range(-260, 260),
      vy: random.range(-380, -40),
      size: random.range(3, 7),
      colour: random.pick(['#ffd23f', '#f5a623', '#17b8a6', '#ffffff', '#e4572e']),
      life: random.range(1.2, 2.4),
      maxLife: 2.4,
      spin: random.range(-6, 6),
      angle: random.range(0, Math.PI * 2),
    });
  }
}

export function stepCrowd(crowd, dt) {
  crowd.excitement = Math.max(0, crowd.excitement - dt * 0.25);
  crowd.shake = Math.max(0, crowd.shake - dt * 22);
  for (const p of crowd.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
    p.angle += p.spin * dt;
    p.life -= dt;
  }
  crowd.particles = crowd.particles.filter((p) => p.life > 0);
}

// How high a fan bounces right now: a gentle sway normally, a jump on a goal.
export function fanBounce(crowd, fan, now) {
  const wave = Math.sin(now * 2.2 + fan.base) * 1.5;
  const jump = crowd.excitement * Math.abs(Math.sin(now * 9 + fan.base)) * 9;
  return wave - jump;
}
