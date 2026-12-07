// Pitch geometry: where the lines are, where the goals sit, and what counts as a
// goal, a goal kick or a throw-in. All of it is pure geometry over config's PITCH.

import { CENTRE, GOAL, GOAL_LINE_LEFT, GOAL_LINE_RIGHT, PITCH } from './config.js';

export const PITCH_LEFT = PITCH.x;
export const PITCH_RIGHT = PITCH.x + PITCH.w;
export const PITCH_TOP = PITCH.y;
export const PITCH_BOTTOM = PITCH.y + PITCH.h;
export const GOAL_TOP = CENTRE.y - GOAL.halfHeight;
export const GOAL_BOTTOM = CENTRE.y + GOAL.halfHeight;

export function clampToPitch(x, y, margin = 0) {
  return {
    x: Math.max(PITCH_LEFT + margin, Math.min(PITCH_RIGHT - margin, x)),
    y: Math.max(PITCH_TOP + margin, Math.min(PITCH_BOTTOM - margin, y)),
  };
}

export function insidePitch(x, y) {
  return x >= PITCH_LEFT && x <= PITCH_RIGHT && y >= PITCH_TOP && y <= PITCH_BOTTOM;
}

// Which goal a team attacks: 'home' shoots at the right-hand goal, 'away' at the left.
export function attackGoalX(teamKey) {
  return teamKey === 'home' ? GOAL_LINE_RIGHT : GOAL_LINE_LEFT;
}

export function defendGoalX(teamKey) {
  return teamKey === 'home' ? GOAL_LINE_LEFT : GOAL_LINE_RIGHT;
}

// True when the ball has crossed a goal line inside the mouth: a goal.
export function crossedGoalLine(x, y) {
  if (y < GOAL_TOP || y > GOAL_BOTTOM) return null;
  if (x < GOAL_LINE_LEFT) return 'away'; // into the left goal: away scores
  if (x > GOAL_LINE_RIGHT) return 'home'; // into the right goal: home scores
  return null;
}

// True when the ball left through a goal line outside the mouth: a goal kick or a corner.
export function crossedBehindGoal(x, y) {
  if (y >= GOAL_TOP && y <= GOAL_BOTTOM) return null;
  if (x < GOAL_LINE_LEFT) return 'left';
  if (x > GOAL_LINE_RIGHT) return 'right';
  return null;
}

// The spot a kick-in restarts from, on the touchline nearest where the ball left.
export function touchlineSpot(y) {
  const top = Math.abs(y - PITCH_TOP) < Math.abs(y - PITCH_BOTTOM);
  return { x: Math.max(PITCH_LEFT + 30, Math.min(PITCH_RIGHT - 30, 640)), y: top ? PITCH_TOP + 14 : PITCH_BOTTOM - 14 };
}

// Formation spots: where each role stands at kickoff and drifts back toward when
// their team has the ball. attackDir flips the away team to face the other way.
export function formationSpot(teamKey, roleIndex, attacking) {
  const dir = teamKey === 'home' ? 1 : -1;
  const cx = CENTRE.x;
  const cy = CENTRE.y;
  const spread = attacking ? 1.25 : 1;
  const spots = [
    { x: cx - dir * (PITCH.w / 2 - 44), y: cy }, // GK: on the goal line
    { x: cx - dir * 300 * spread, y: cy - 150 },
    { x: cx - dir * 300 * spread, y: cy + 150 },
    { x: cx - dir * 120 * spread, y: cy - 40 },
    { x: cx + dir * 190 * spread, y: cy + 30 },
  ];
  const spot = spots[roleIndex];
  return { x: spot.x, y: spot.y };
}

// A kickoff spot: the forward on the centre spot, the rest on their own half.
export function kickoffSpot(teamKey, roleIndex) {
  const dir = teamKey === 'home' ? 1 : -1;
  const base = formationSpot(teamKey, roleIndex, false);
  if (roleIndex === 4) return { x: CENTRE.x - dir * 30, y: CENTRE.y + 24 };
  if (roleIndex === 3) return { x: CENTRE.x - dir * 60, y: CENTRE.y - 30 };
  return base;
}
