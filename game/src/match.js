// The match: kickoff, playing, goal, restarts and full time. The clock counts down
// from 90 minutes; the match ends at full time with a result screen. Goals, throw-ins
// and goal kicks all restart from a dead ball, and every restart gives the right
// team the ball.

import { MATCH_SECONDS, CLOCK_RATE } from './config.js';
import { CENTRE } from './config.js';
import { createBall, resetBall } from './ball.js';
import { createTeams, placeKickoff } from './players.js';
import { crossedBehindGoal, crossedGoalLine, GOAL_TOP, GOAL_BOTTOM, PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM } from './pitch.js';

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export function createMatch() {
  return {
    teams: createTeams(),
    ball: createBall(),
    phase: PHASE_KICKOFF,
    phaseAt: 0, // match time when this phase began
    clock: 0, // real seconds played
    score: { home: 0, away: 0 },
    stats: { home: { shots: 0, passes: 0, tackles: 0 }, away: { shots: 0, passes: 0, tackles: 0 } },
    lastScorer: null,
    shooter: null, // who took the shot that is travelling toward goal
    message: '',
    messageAt: 0,
    kickoffTeam: 'home',
    restart: null, // { kind: 'kickin'|'goalkick', team, x, y }
    now: 0,
  };
}

export function matchMinutes(match) {
  return Math.min(90, Math.floor(match.clock * CLOCK_RATE));
}

export function matchClockText(match) {
  const mins = matchMinutes(match);
  return `${mins}'`;
}

export function startKickoff(match, team) {
  placeKickoff(match.teams);
  resetBall(match.ball);
  match.ball.lastTouch = team;
  match.kickoffTeam = team;
  // The kickoff forward starts with the ball at the centre spot.
  const forward = match.teams[team][4];
  forward.x = CENTRE.x - (team === 'home' ? 30 : -30);
  forward.y = CENTRE.y + 24;
  match.ball.owner = forward;
  forward.hasBall = true;
  match.ball.possessionSince = match.now;
  match.shooter = null;
  match.phase = PHASE_KICKOFF;
  match.phaseAt = match.now;
  match.restart = null;
}

export function startMatch(match) {
  match.clock = 0;
  match.score = { home: 0, away: 0 };
  match.stats = { home: { shots: 0, passes: 0, tackles: 0 }, away: { shots: 0, passes: 0, tackles: 0 } };
  match.lastScorer = null;
  match.message = '';
  startKickoff(match, 'home');
}

function setMessage(match, text) {
  match.message = text;
  match.messageAt = match.now;
}

// A goal: the scorer's name, the crowd goes wild, then a kickoff to the other team.
export function onGoal(match, scoringTeam, scorer) {
  match.score[scoringTeam] += 1;
  match.lastScorer = scorer;
  match.phase = PHASE_GOAL;
  match.phaseAt = match.now;
  setMessage(match, `GOAL! ${scorer.name} scores for ${scoringTeam === 'home' ? 'Dhaka Dynamos' : 'Chittagong Comets'}!`);
}

// The ball left the pitch: decide the restart. A goal kick goes to the defending
// team; a throw-in goes to the team that did not touch it last.
function onOutOfBounds(match) {
  const ball = match.ball;
  const behind = crossedBehindGoal(ball.x, ball.y);
  if (behind) {
    const defending = behind === 'left' ? 'home' : 'away';
    match.restart = {
      kind: 'goalkick',
      team: defending,
      x: defending === 'home' ? PITCH_LEFT + 120 : PITCH_RIGHT - 120,
      y: 360,
    };
    setMessage(match, 'Goal kick');
    return;
  }
  const throwTeam = ball.lastTouch === 'home' ? 'away' : 'home';
  const top = ball.y < 360;
  match.restart = {
    kind: 'kickin',
    team: throwTeam,
    x: Math.max(PITCH_LEFT + 40, Math.min(PITCH_RIGHT - 40, ball.x)),
    y: top ? PITCH_TOP + 16 : PITCH_BOTTOM - 16,
  };
  setMessage(match, 'Throw-in');
}

export function placeRestart(match) {
  const r = match.restart;
  if (!r) return;
  // Only the taker moves: the rest of the players stay where the play left them.
  const team = match.teams[r.team];
  const taker = r.kind === 'goalkick' ? team[0] : team[3];
  taker.x = r.x;
  taker.y = r.y;
  taker.vx = 0;
  taker.vy = 0;
  match.ball.x = r.x;
  match.ball.y = r.y;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.z = 0;
  match.ball.vz = 0;
  match.ball.owner = taker;
  taker.hasBall = true;
  match.ball.lastTouch = r.team;
  match.ball.possessionSince = match.now;
  match.shooter = null;
  match.phase = PHASE_PLAY;
  match.phaseAt = match.now;
  match.restart = null;
}

// Advance the match clock and phases. Returns events the main loop should react to:
// 'goal', 'out', 'fulltime', 'restart-ready'.
export function stepMatch(match, dt) {
  match.now += dt;
  if (match.phase === PHASE_PLAY) {
    match.clock += dt;
    const goalTeam = crossedGoalLine(match.ball.x, match.ball.y);
    if (goalTeam && match.ball.z < 60) {
      const shooter = match.shooter && match.shooter.team === goalTeam ? match.shooter : match.teams[goalTeam][4];
      onGoal(match, goalTeam, shooter);
      return 'goal';
    }
    if (match.ball.x < PITCH_LEFT - 4 || match.ball.x > PITCH_RIGHT + 4 || match.ball.y < PITCH_TOP - 4 || match.ball.y > PITCH_BOTTOM + 4) {
      if (!match.ball.owner) {
        onOutOfBounds(match);
        return 'out';
      }
    }
    if (match.clock >= MATCH_SECONDS) {
      match.phase = PHASE_FULLTIME;
      match.phaseAt = match.now;
      setMessage(match, 'Full time!');
      return 'fulltime';
    }
  }
  if (match.phase === PHASE_GOAL && match.now - match.phaseAt > 2.6) {
    startKickoff(match, match.score.home + match.score.away > 0 ? (match.lastScorer.team === 'home' ? 'away' : 'home') : 'home');
    return 'kickoff';
  }
  if (match.phase === PHASE_KICKOFF && match.now - match.phaseAt > 0.9) {
    match.phase = PHASE_PLAY;
    match.phaseAt = match.now;
    return 'play';
  }
  return null;
}

export function resultText(match) {
  const { home, away } = match.score;
  if (home > away) return 'Dhaka Dynamos win!';
  if (away > home) return 'Chittagong Comets win!';
  return 'It ends level — a draw!';
}
