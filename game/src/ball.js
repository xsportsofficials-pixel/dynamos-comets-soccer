// The ball: position, velocity and height. A shot rises off the ground (z), so it
// can clear a defender's foot and drop into the net; a pass stays low and travels.
// Friction slows a rolling ball; a ball in the air keeps its pace until it lands.

import { BALL, GOAL } from './config.js';
import { CENTRE } from './config.js';

export function createBall() {
  return {
    x: CENTRE.x,
    y: CENTRE.y,
    vx: 0,
    vy: 0,
    z: 0, // height above the ground, pixels
    vz: 0, // vertical speed
    lastTouch: 'home', // who touched it last: decides throw-ins and goal kicks
    owner: null, // the player dribbling it, or null when it is loose
    kickedBy: null, // who kicked it last: they cannot trap their own pass straight back
    kickedAt: -10,
    possessionSince: 0, // when the current owner took the ball: tackles wait a beat after that
  };
}

export function resetBall(ball) {
  ball.x = CENTRE.x;
  ball.y = CENTRE.y;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
}

export function kickBall(ball, tx, ty, speed, rise = 0, team = null, kicker = null, now = 0) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = rise;
  ball.owner = null;
  if (team) ball.lastTouch = team;
  ball.kickedBy = kicker;
  ball.kickedAt = now;
}

export function stepBall(ball, dt) {
  if (ball.owner) {
    // Dribbling: the ball sits a step ahead of its owner's feet.
    const o = ball.owner;
    ball.x = o.x + o.faceX * 20;
    ball.y = o.y + o.faceY * 20;
    ball.vx = o.vx;
    ball.vy = o.vy;
    ball.z = 0;
    ball.vz = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: gravity pulls a rising ball back down; it bounces once, softly.
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 120 ? -ball.vz * 0.35 : 0;
    }
  }
  // Rolling friction only grips a ball on the ground.
  if (ball.z === 0) {
    const f = Math.max(0, 1 - BALL.friction * dt);
    ball.vx *= f;
    ball.vy *= f;
    if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }
  // Never faster than the cap: a shot keeps its pace but cannot run away.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
}

// A ball in the air cannot be trapped: only a grounded, slow ball near a player
// sticks to their feet. The player who just kicked it cannot trap it straight back
// for a moment, or every pass would return to its sender. Returns the player who
// traps it, or null.
export function trapCheck(ball, players, now = 0) {
  if (ball.owner || ball.z > 26) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const p of players) {
    if (p === ball.kickedBy && now - ball.kickedAt < 0.45) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < BALL.trapRadius && (speed < 420 || d < 16)) {
      ball.owner = p;
      p.hasBall = true;
      ball.lastTouch = p.team;
      ball.possessionSince = now;
      return p;
    }
  }
  return null;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function goalMouthY() {
  return { top: CENTRE.y - GOAL.halfHeight, bottom: CENTRE.y + GOAL.halfHeight };
}
