// The players: two teams of five, each with a role, a shirt number, a name, a
// position, a velocity and a stamina tank. Stamina is the depth mechanic: sprinting
// drains it and a tired player is slower and passes shorter, so the player has to
// choose when to burst and when to hold shape.

import { PLAYER, ROLES, SHIRT_NUMBERS, PLAYER_NAMES, TEAMS } from './config.js';
import { kickoffSpot } from './pitch.js';

export function createPlayer(teamKey, index) {
  const team = TEAMS[teamKey];
  return {
    team: teamKey,
    index,
    role: ROLES[index],
    number: SHIRT_NUMBERS[teamKey][index],
    name: PLAYER_NAMES[teamKey][index],
    shirt: team.shirt,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: team.attackDir,
    faceY: 0,
    stamina: PLAYER.staminaMax,
    tackleAt: -10, // last tackle time, for the cooldown
    hasBall: false,
    runTarget: null, // where the AI is running to, when it is not chasing the ball
  };
}

export function createTeams() {
  const home = [];
  const away = [];
  for (let i = 0; i < 5; i++) {
    home.push(createPlayer('home', i));
    away.push(createPlayer('away', i));
  }
  return { home, away };
}

export function allPlayers(teams) {
  return [...teams.home, ...teams.away];
}

export function placeKickoff(teams) {
  for (const p of allPlayers(teams)) {
    const spot = kickoffSpot(p.team, p.index);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.faceX = TEAMS[p.team].attackDir;
    p.faceY = 0;
    p.hasBall = false;
    p.runTarget = null;
  }
}

// Move a player toward a target at a given speed, with acceleration, and keep them
// on the pitch (keepers may step a little outside to collect a loose ball).
export function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const wantX = (dx / dist) * speed;
  const wantY = (dy / dist) * speed;
  const accel = 1500 * dt;
  player.vx += Math.max(-accel, Math.min(accel, wantX - player.vx));
  player.vy += Math.max(-accel, Math.min(accel, wantY - player.vy));
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const moving = Math.hypot(player.vx, player.vy) > 20;
  if (moving) {
    player.faceX = player.vx / Math.hypot(player.vx, player.vy);
    player.faceY = player.vy / Math.hypot(player.vx, player.vy);
  }
}

// Spend or restore stamina. Returns the speed multiplier for this frame: tired
// legs run at 72% until they recover past the tired line.
export function updateStamina(player, sprinting, moving, dt) {
  if (sprinting && moving) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
  } else if (moving) {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.regenWalk * dt);
  } else {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.regenIdle * dt);
  }
  return player.stamina <= PLAYER.tiredBelow ? PLAYER.tiredSpeed : 1;
}

export function speedFor(player, sprinting) {
  const base = sprinting && player.stamina > 0 ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  const tired = player.stamina <= PLAYER.tiredBelow ? PLAYER.tiredSpeed : 1;
  return base * tired;
}
