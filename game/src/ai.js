// The brains: how every player who is not under the user's control decides what to
// do. Teammates spread into shape and make forward runs; opponents press the ball
// carrier and mark the nearest threat; keepers hold their line and rush a close ball.
// Decisions are re-made a few times a second; movement between decisions is smooth.

import { AI, BALL, PASSING, PLAYER } from './config.js';
import { attackGoalX, defendGoalX, formationSpot, GOAL_TOP, GOAL_BOTTOM } from './pitch.js';
import { kickBall } from './ball.js';
import { moveToward, speedFor } from './players.js';

export function createAi() {
  return { timer: 0, decisions: new Map() };
}

// Pick the best pass: the teammate with the most space ahead of them, weighted
// toward forward progress. A through ball leads a runner into space.
export function choosePass(carrier, teammates, opponents) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier || mate.role === 'GK') continue;
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < PASSING.minGap) continue;
    // Space around the receiver: the nearest opponent's distance, capped.
    let nearestOpp = Infinity;
    for (const opp of opponents) {
      nearestOpp = Math.min(nearestOpp, Math.hypot(opp.x - mate.x, opp.y - mate.y));
    }
    const space = Math.min(nearestOpp, 220) / 220;
    // Forward progress matters: a pass up the pitch scores better.
    const forward = carrier.team === 'home' ? dx : -dx;
    const progress = Math.max(0, forward) / 400;
    // A long pass through a crowd is riskier than a short safe one.
    let blocked = 0;
    for (const opp of opponents) {
      const t = ((opp.x - carrier.x) * dx + (opp.y - carrier.y) * dy) / (dist * dist || 1);
      if (t > 0.15 && t < 0.85) {
        const px = carrier.x + dx * t;
        const py = carrier.y + dy * t;
        if (Math.hypot(opp.x - px, opp.y - py) < 34) blocked += 1;
      }
    }
    const score = space * 1.6 + progress * 1.2 - blocked * 0.9 - dist / 1400;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Where to shoot: the far corner of the goal mouth from the keeper, with a little
// error so not every shot is perfect. Returns a target point, or null if the angle
// is too tight to bother.
export function chooseShot(carrier, keeper) {
  const goalX = attackGoalX(carrier.team);
  const dist = Math.abs(goalX - carrier.x);
  if (dist > AI.shootRange * 1.6) return null;
  const farY = keeper.y > 360 ? GOAL_TOP + 18 : GOAL_BOTTOM - 18;
  const nearY = keeper.y > 360 ? GOAL_BOTTOM - 18 : GOAL_TOP + 18;
  // The far corner is the target unless the keeper is already covering it.
  const targetY = Math.abs(keeper.y - farY) < 40 ? nearY : farY;
  return { x: goalX, y: targetY };
}

// A pass from the carrier to a teammate, leading the receiver if they are running.
export function makePass(ball, carrier, receiver, through, now = 0) {
  const lead = through ? PASSING.lead : 0.25;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const dist = Math.hypot(tx - ball.x, ty - ball.y);
  const speed = through ? BALL.throughSpeed : Math.min(BALL.passSpeed, 380 + dist * 0.55);
  kickBall(ball, tx, ty, speed, 0, carrier.team, carrier, now);
  carrier.hasBall = false;
}

export function makeShot(ball, carrier, target, now = 0) {
  kickBall(ball, target.x, target.y, BALL.shotSpeed, BALL.shotRise, carrier.team, carrier, now);
  carrier.hasBall = false;
}

// One AI decision for the player with the ball: shoot when the angle is there,
// pass when a teammate is free, otherwise dribble toward space.
export function decideWithBall(ai, ball, carrier, teammates, opponents, keeper, now) {
  const goalX = attackGoalX(carrier.team);
  const distGoal = Math.abs(goalX - carrier.x);
  const shot = chooseShot(carrier, keeper);
  if (shot && distGoal < AI.shootRange) {
    makeShot(ball, carrier, shot, now);
    return 'shoot';
  }
  const receiver = choosePass(carrier, teammates, opponents);
  const nearestOpp = Math.min(...opponents.map((o) => Math.hypot(o.x - carrier.x, o.y - carrier.y)));
  if (receiver && (nearestOpp < 70 || Math.random() < AI.passBias)) {
    const through = receiver.vx !== 0 || receiver.vy !== 0;
    makePass(ball, carrier, receiver, through, now);
    return 'pass';
  }
  return 'dribble';
}

// Keeper positioning: shuffle along the goal line tracking the ball, and rush out
// when a loose ball comes close.
export function keeperTarget(keeper, ball) {
  const goalX = defendGoalX(keeper.team);
  const dir = keeper.team === 'home' ? 1 : -1;
  const ballDist = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  if (!ball.owner && ballDist < AI.keeperRush) {
    return { x: ball.x, y: ball.y, speed: PLAYER.walkSpeed * 1.15 };
  }
  const y = 360 + (ball.y - 360) * 0.32;
  const x = goalX + dir * AI.keeperLine;
  return { x, y: Math.max(GOAL_TOP + 10, Math.min(GOAL_BOTTOM - 10, y)), speed: PLAYER.walkSpeed };
}

// Where a defender or midfielder without the ball should be: their formation spot,
// shifted toward the ball when defending and pushed up when attacking.
export function shapeTarget(player, ball, hasBall) {
  const attacking = hasBall;
  const spot = formationSpot(player.team, player.index, attacking);
  const shift = hasBall ? 0.22 : -0.12;
  const ballPull = attacking ? 0.18 : 0.3;
  return {
    x: spot.x + (ball.x - spot.x) * ballPull * (attacking ? 1 : 0.6) + (attacking ? shift * 60 : 0),
    y: spot.y + (ball.y - spot.y) * ballPull,
  };
}

// A forward off the ball makes a run: toward the space behind the defence when
// their team has it, back toward shape when they do not.
export function forwardRun(player, ball, hasBall) {
  if (!hasBall) return shapeTarget(player, ball, false);
  const dir = player.team === 'home' ? 1 : -1;
  return {
    x: player.x + dir * 130,
    y: player.y + (player.y < 360 ? 60 : -60),
  };
}

// Step every AI-controlled player for one frame. `controlled` is the user's player
// (or null); `now` is match time in seconds; `onAction` reports pass/shot events.
export function stepAi(ai, teams, ball, controlled, now, dt, onAction) {
  const carrier = ball.owner;
  const carrierTeam = carrier ? carrier.team : null;
  for (const teamKey of ['home', 'away']) {
    const mine = teams[teamKey];
    const theirs = teams[teamKey === 'home' ? 'away' : 'home'];
    for (const p of mine) {
      if (p === controlled) continue;
      if (p.role === 'GK') {
        const t = keeperTarget(p, ball);
        moveToward(p, t.x, t.y, t.speed, dt);
        continue;
      }
      if (carrier === p) {
        // With the ball: dribble toward the goal, deciding every AI tick.
        ai.timer -= dt;
        if (ai.timer <= 0) {
          ai.timer = AI.thinkEvery;
          const keeper = theirs[0];
          const act = decideWithBall(ai, ball, p, mine, theirs, keeper, now);
          if (act !== 'dribble' && onAction) onAction(act, p);
        }
        if (ball.owner === p) {
          const goalX = attackGoalX(p.team);
          const gx = goalX + (p.team === 'home' ? -140 : 140);
          const gy = 360 + (p.y < 360 ? 70 : -70);
          moveToward(p, gx, gy, speedFor(p, false), dt);
        }
        continue;
      }
      if (carrierTeam === p.team) {
        // Teammate has the ball: forwards run, others hold shape.
        const t = p.role === 'FW' ? forwardRun(p, ball, true) : shapeTarget(p, ball, true);
        moveToward(p, t.x, t.y, speedFor(p, false), dt);
        continue;
      }
      if (carrier) {
        // Defending: the nearest outfield player presses, the rest mark and cover.
        const distToCarrier = Math.hypot(p.x - carrier.x, p.y - carrier.y);
        const nearest = mine
          .filter((q) => q.role !== 'GK')
          .reduce((a, b) => (Math.hypot(a.x - carrier.x, a.y - carrier.y) < Math.hypot(b.x - carrier.x, b.y - carrier.y) ? a : b));
        if (p === nearest && distToCarrier < AI.pressRadius) {
          moveToward(p, carrier.x, carrier.y, speedFor(p, true), dt);
        } else {
          const t = shapeTarget(p, ball, false);
          moveToward(p, t.x, t.y, speedFor(p, false), dt);
        }
        continue;
      }
      // Loose ball: the nearest player on each side chases it, the rest hold shape.
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      const nearestMine = mine.reduce((a, b) => (Math.hypot(a.x - ball.x, a.y - ball.y) < Math.hypot(b.x - ball.x, b.y - ball.y) ? a : b));
      if (p === nearestMine && d < 420) {
        moveToward(p, ball.x, ball.y, speedFor(p, true), dt);
      } else {
        const t = shapeTarget(p, ball, false);
        moveToward(p, t.x, t.y, speedFor(p, false), dt);
      }
    }
  }
}

// A tackle: a defender close to the carrier, off cooldown, knocks the ball loose
// in a random direction. Returns true when a tackle lands.
export function tryTackle(ball, defender, carrier, now) {
  if (!carrier || defender.team === carrier.team) return false;
  if (now - defender.tackleAt < BALL.tackleCooldown) return false;
  // A player who has just received the ball gets a beat to play it: tackles land
  // on a settled carrier, not on every first touch.
  if (now - (ball.possessionSince ?? 0) < 0.8) return false;
  const d = Math.hypot(defender.x - ball.x, defender.y - ball.y);
  if (d > BALL.tackleRadius || ball.z > 10) return false;
  defender.tackleAt = now;
  carrier.hasBall = false;
  const angle = Math.atan2(defender.y - carrier.y, defender.x - carrier.x) + (Math.random() - 0.5) * 1.2;
  kickBall(ball, ball.x + Math.cos(angle) * 100, ball.y + Math.sin(angle) * 100, 300, 60, defender.team, defender, now);
  return true;
}
