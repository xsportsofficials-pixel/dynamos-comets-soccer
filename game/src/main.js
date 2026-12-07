// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between four
// screens: title, play, paused and full time. Behind the title an attract match
// plays itself, so the pitch is alive before kick-off.
//
// ?seed=N fixes the match. ?shot=cover|pass|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.

import { STEP, PLAYER } from './config.js';
import { createRandom } from './random.js';
import { createMatch, startMatch, startKickoff, stepMatch, placeRestart, PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY } from './match.js';
import { createCrowd, excite, goalBurst, stepCrowd } from './crowd.js';
import { createAudio, playCheer, playClick, playKick, playWhistle, unlockAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_PASS, ACTION_SHOOT, createInput } from './input.js';
import { allPlayers, moveToward, speedFor, updateStamina } from './players.js';
import { ballSpeed, createBall, kickBall, stepBall, trapCheck } from './ball.js';
import { attackGoalX, clampToPitch, GOAL_BOTTOM, GOAL_TOP } from './pitch.js';
import { choosePass, chooseShot, makePass, makeShot, stepAi, tryTackle, createAi } from './ai.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch();
const crowd = createCrowd(createRandom(seed));
const audio = createAudio();
const renderer = createRenderer(canvas);
const ai = createAi();

const state = { match, crowd, controlled: null, now: 0 };
let bestLine = '';

function runShot(name) {
  const scene = stageShot(name, state);
  if (scene.best) bestLine = scene.best;
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, { best: bestLine });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let pendingRestart = 0;
  let restartDelay = 0;

  function announce(message) {
    status.textContent = message;
  }

  // The user always controls the home player closest to the action: the ball
  // carrier when the Dynamos have it, the nearest defender when they do not.
  // Switching waits until a teammate is clearly closer, so control never flickers.
  function pickControlled() {
    const ball = match.ball;
    if (ball.owner && ball.owner.team === 'home') return ball.owner;
    const outfield = match.teams.home.filter((p) => p.role !== 'GK');
    let best = outfield[0];
    let bestD = Math.hypot(best.x - ball.x, best.y - ball.y);
    for (const p of outfield) {
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    const current = state.controlled;
    if (current && current !== best && current.role !== 'GK') {
      const curD = Math.hypot(current.x - ball.x, current.y - ball.y);
      if (bestD > curD - 40) return current;
    }
    return best;
  }

  // A pass aimed where the player is pointing: the mouse click, the movement
  // direction, or the best pass the AI can see.
  function userPass(carrier) {
    const aim = input.takePassAim();
    const dir = input.direction();
    let receiver = null;
    if (aim) {
      const dx = aim.x - carrier.x;
      const dy = aim.y - carrier.y;
      const len = Math.hypot(dx, dy) || 1;
      let bestScore = -Infinity;
      for (const mate of match.teams.home) {
        if (mate === carrier || mate.role === 'GK') continue;
        const mx = mate.x - carrier.x;
        const my = mate.y - carrier.y;
        const mLen = Math.hypot(mx, my) || 1;
        const align = (dx * mx + dy * my) / (len * mLen);
        const score = align * 2 - mLen / 900;
        if (score > bestScore) {
          bestScore = score;
          receiver = mate;
        }
      }
    } else if (dir.x !== 0 || dir.y !== 0) {
      let bestScore = -Infinity;
      for (const mate of match.teams.home) {
        if (mate === carrier || mate.role === 'GK') continue;
        const mx = mate.x - carrier.x;
        const my = mate.y - carrier.y;
        const mLen = Math.hypot(mx, my) || 1;
        const align = (dir.x * mx + dir.y * my) / mLen;
        const score = align * 2 - mLen / 900;
        if (score > bestScore) {
          bestScore = score;
          receiver = mate;
        }
      }
    }
    if (!receiver) receiver = choosePass(carrier, match.teams.home, match.teams.away);
    if (!receiver) return;
    const through = receiver.vx !== 0 || receiver.vy !== 0;
    makePass(match.ball, carrier, receiver, through, match.now);
    match.stats.home.passes += 1;
    playKick(audio, false);
  }

  // A shot at the goal mouth: the mouse click picks the corner, otherwise the far
  // post from the keeper. A shot from distance still rises and travels.
  function userShoot(carrier) {
    const aim = input.takeShootAim();
    const keeper = match.teams.away[0];
    let target;
    if (aim) {
      const y = Math.max(GOAL_TOP + 14, Math.min(GOAL_BOTTOM - 14, aim.y));
      target = { x: attackGoalX('home'), y };
    } else {
      target = chooseShot(carrier, keeper) ?? { x: attackGoalX('home'), y: 360 };
    }
    match.shooter = carrier;
    makeShot(match.ball, carrier, target, match.now);
    match.stats.home.shots += 1;
    playKick(audio, true);
    excite(crowd, 0.12);
  }

  function startGame() {
    startMatch(match);
    screen = SCREEN_PLAY;
    state.controlled = pickControlled();
    playWhistle(audio, 1);
    announce('Playing. Dhaka Dynamos versus Chittagong Comets.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const { home, away } = match.score;
    const line = `Full time: Dynamos ${home}, Comets ${away}.`;
    bestLine = line;
    playWhistle(audio, 3);
    announce(`${line} Press Enter to play again.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      unlockAudio(audio);
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (match.phase === PHASE_KICKOFF) {
        match.phase = PHASE_PLAY;
        match.phaseAt = match.now;
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (screen !== SCREEN_PLAY) return;
    const carrier = match.ball.owner;
    if (carrier && carrier.team === 'home' && carrier === state.controlled) {
      if (actions & ACTION_PASS) userPass(carrier);
      else if (actions & ACTION_SHOOT) userShoot(carrier);
    }
  }

  // Drive the controlled player directly from the keys: full speed in the pushed
  // direction, sprinting on Shift while stamina lasts.
  function stepControlled(dt) {
    const p = state.controlled;
    if (!p) return;
    const dir = input.direction();
    const sprinting = input.sprinting() && p.stamina > 0;
    const mult = updateStamina(p, sprinting, dir.x !== 0 || dir.y !== 0, dt);
    const speed = speedFor(p, sprinting) * mult;
    const accel = 1500 * dt;
    const wantX = dir.x * speed;
    const wantY = dir.y * speed;
    p.vx += Math.max(-accel, Math.min(accel, wantX - p.vx));
    p.vy += Math.max(-accel, Math.min(accel, wantY - p.vy));
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const pos = clampToPitch(p.x, p.y, 14);
    p.x = pos.x;
    p.y = pos.y;
    if (Math.hypot(p.vx, p.vy) > 20) {
      const len = Math.hypot(p.vx, p.vy);
      p.faceX = p.vx / len;
      p.faceY = p.vy / len;
    }
  }

  function stepWorld(dt) {
    const ball = match.ball;
    // Kick-off and goal celebrations are dead-ball moments: the clock runs, but
    // nobody plays the ball until the whistle restarts it.
    if (match.phase === PHASE_KICKOFF || match.phase === PHASE_GOAL) {
      stepMatch(match, dt);
      stepCrowd(crowd, dt);
      state.now = match.now;
      return;
    }
    const carrier = ball.owner;
    // The controlled player moves by hand; everyone else thinks.
    stepControlled(dt);
    stepAi(ai, match.teams, ball, state.controlled, match.now, dt, (act, p) => {
      if (act === 'pass') match.stats[p.team].passes += 1;
      if (act === 'shoot') {
        match.stats[p.team].shots += 1;
        match.shooter = p;
        playKick(audio, true);
        excite(crowd, 0.12);
      }
    });
    stepBall(ball, dt);
    // Trapping: a slow, grounded ball near a player sticks to their feet.
    if (!ball.owner) {
      const trapper = trapCheck(ball, allPlayers(match.teams), match.now);
      if (trapper) {
        state.controlled = pickControlled();
        if (trapper.team === 'home') playKick(audio, false);
      }
    }
    // Tackles: any defender close to the carrier, on cooldown, knocks it loose.
    if (ball.owner) {
      for (const p of allPlayers(match.teams)) {
        if (p === ball.owner) continue;
        if (tryTackle(ball, p, ball.owner, match.now)) {
          match.stats[p.team].tackles += 1;
          playKick(audio, false);
          state.controlled = pickControlled();
          break;
        }
      }
    }
    // Keep every outfield player on the pitch; keepers may step out for a loose ball.
    for (const p of allPlayers(match.teams)) {
      if (p.role !== 'GK') {
        const pos = clampToPitch(p.x, p.y, 14);
        p.x = pos.x;
        p.y = pos.y;
      }
    }
    const event = stepMatch(match, dt);
    if (event === 'goal') {
      const goalX = match.score.home + match.score.away > 0 ? (match.lastScorer.team === 'home' ? 1196 : 84) : 1196;
      goalBurst(crowd, goalX, 360);
      playCheer(audio);
    } else if (event === 'out') {
      pendingRestart = 1;
      restartDelay = 1.1;
    } else if (event === 'fulltime') {
      // On the title screen the attract match just restarts; in a real game the
      // result screen takes over.
      if (screen === SCREEN_TITLE) startMatch(match);
      else endGame();
    }
    if (pendingRestart) {
      restartDelay -= dt;
      if (restartDelay <= 0) {
        pendingRestart = 0;
        // Restart from the dead ball: the taker collects it where play stopped.
        if (match.restart) placeRestart(match);
      }
    }
    stepCrowd(crowd, dt);
    state.now = match.now;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // Attract mode: the match plays itself behind the title.
      while (accumulator >= STEP) {
        state.controlled = null;
        stepWorld(STEP);
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        state.controlled = pickControlled();
        stepWorld(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, { best: bestLine });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  canvas.addEventListener('mousedown', () => unlockAudio(audio), { once: true });
  announce('Dhaka Dynamos versus Chittagong Comets. Press Enter to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
