// Screenshot scenes: each one builds a real match state — real players, a real ball,
// a real score and clock — and the renderer paints it. ?shot=cover|pass|goal|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { CENTRE } from './config.js';
import { placeKickoff } from './players.js';
import { excite, goalBurst } from './crowd.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY } from './match.js';

function setScore(match, home, away, clockSeconds) {
  match.score.home = home;
  match.score.away = away;
  match.clock = clockSeconds;
}

function place(match, team, index, x, y) {
  const p = match.teams[team][index];
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.faceX = team === 'home' ? 1 : -1;
  p.faceY = 0;
  return p;
}

function midfieldShape(match) {
  // A believable mid-match spread: both teams in shape, play in the middle third.
  place(match, 'home', 0, 96, 360);
  place(match, 'home', 1, 300, 230);
  place(match, 'home', 2, 300, 490);
  place(match, 'home', 3, 470, 320);
  place(match, 'home', 4, 560, 420);
  place(match, 'away', 0, 1184, 360);
  place(match, 'away', 1, 980, 240);
  place(match, 'away', 2, 980, 480);
  place(match, 'away', 3, 820, 330);
  place(match, 'away', 4, 730, 400);
}

export function stageShot(name, state) {
  const { match, crowd } = state;
  placeKickoff(match.teams);
  match.ball.owner = null;
  for (const team of ['home', 'away']) {
    for (const p of match.teams[team]) p.hasBall = false;
  }
  match.message = '';
  match.shooter = null;

  if (name === 'cover') {
    // The richest frame: 67th minute, 1–0, the Dynamos forward driving at the
    // Comets goal with the ball at his feet and the defence closing in.
    setScore(match, 1, 0, 134);
    match.phase = PHASE_PLAY;
    midfieldShape(match);
    const fw = place(match, 'home', 4, 940, 380);
    fw.vx = 180;
    fw.faceX = 1;
    fw.faceY = 0.2;
    place(match, 'home', 3, 830, 300);
    place(match, 'away', 1, 1010, 330);
    place(match, 'away', 2, 1000, 450);
    place(match, 'away', 0, 1176, 372);
    match.ball.owner = fw;
    fw.hasBall = true;
    match.ball.x = fw.x + 20;
    match.ball.y = fw.y + 4;
    match.ball.lastTouch = 'home';
    excite(crowd, 0.35);
    return { screen: 'play' };
  }

  if (name === 'pass') {
    // A through ball in flight: the midfielder has just released it and the
    // forward is sprinting onto it behind the defence.
    setScore(match, 0, 0, 46);
    match.phase = PHASE_PLAY;
    midfieldShape(match);
    const mf = place(match, 'home', 3, 560, 350);
    mf.faceX = 1;
    const fw = place(match, 'home', 4, 760, 300);
    fw.vx = 240;
    fw.vy = -40;
    fw.faceX = 1;
    place(match, 'away', 1, 860, 250);
    place(match, 'away', 2, 880, 420);
    match.ball.x = 640;
    match.ball.y = 335;
    match.ball.vx = 640;
    match.ball.vy = -60;
    match.ball.z = 0;
    match.ball.lastTouch = 'home';
    return { screen: 'play' };
  }

  if (name === 'goal') {
    // The moment after the winner: the ball in the net, the crowd on its feet,
    // confetti in the air and GOAL! across the screen.
    setScore(match, 2, 1, 172);
    match.phase = PHASE_GOAL;
    match.phaseAt = match.now;
    midfieldShape(match);
    const scorer = place(match, 'home', 4, 1080, 380);
    scorer.faceX = -1;
    place(match, 'home', 3, 980, 300);
    place(match, 'away', 0, 1176, 400);
    place(match, 'away', 1, 1050, 330);
    match.lastScorer = scorer;
    match.ball.x = 1196;
    match.ball.y = 372;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.z = 0;
    match.ball.lastTouch = 'home';
    goalBurst(crowd, 1160, 360);
    return { screen: 'play' };
  }

  // 'end': full time, 2–1 to the Dynamos, with the match stats on screen.
  setScore(match, 2, 1, 180);
  match.phase = PHASE_FULLTIME;
  match.phaseAt = match.now;
  match.stats.home = { shots: 9, passes: 41, tackles: 12 };
  match.stats.away = { shots: 6, passes: 34, tackles: 10 };
  place(match, 'home', 4, 700, 360);
  place(match, 'away', 4, 560, 400);
  match.ball.x = CENTRE.x;
  match.ball.y = CENTRE.y;
  return { screen: 'over', best: 'Best result this visit: DYN 2 – 1 COM' };
}
