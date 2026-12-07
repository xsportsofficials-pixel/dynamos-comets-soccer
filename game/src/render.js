// Everything the eye sees: the striped pitch and its markings, the two goals with
// nets, the crowd, the players in readable kits, the ball with its shadow, and the
// scoreboard, clock, banners and screens. One canvas, drawn every frame.

import { CENTRE, FONT, FONT_DISPLAY, PALETTE, PITCH, GOAL, TEAMS, VIEW } from './config.js';
import { GOAL_TOP, GOAL_BOTTOM, PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM } from './pitch.js';
import { fanBounce } from './crowd.js';
import { matchClockText } from './match.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = Math.round(VIEW.width * scale * window.devicePixelRatio);
    canvas.height = Math.round(VIEW.height * scale * window.devicePixelRatio);
    canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
  }
  resize();
  window.addEventListener('resize', resize);
  return {
    draw(state, screen, extras) {
      const dpr = window.devicePixelRatio || 1;
      const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawScene(ctx, state, screen, extras);
    },
  };
}

function drawScene(ctx, state, screen, extras) {
  const { match, crowd, controlled, now } = state;
  ctx.save();
  if (crowd.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * crowd.shake, (Math.random() - 0.5) * crowd.shake);
  }
  drawStands(ctx, crowd, now);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, match, controlled);
  drawBall(ctx, match.ball);
  drawParticles(ctx, crowd);
  ctx.restore();
  drawScoreboard(ctx, match);
  if (match.phase === 'goal') drawGoalBanner(ctx, match);
  if (match.message && now - match.messageAt < 2.2 && match.phase !== 'goal') drawMessage(ctx, match.message);
  if (screen === SCREEN_TITLE) drawTitle(ctx, match);
  if (screen === SCREEN_PAUSED) drawPaused(ctx);
  if (screen === SCREEN_OVER) drawFullTime(ctx, match, extras);
  if (screen === SCREEN_PLAY) drawControlsHint(ctx, match, controlled, now);
}

function drawStands(ctx, crowd, now) {
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Advertising boards around the pitch.
  ctx.fillStyle = '#f4f7f5';
  ctx.fillRect(PITCH_LEFT - 14, PITCH_TOP - 26, PITCH.w + 28, 16);
  ctx.fillStyle = '#10202b';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DHAKA DYNAMOS  •  CHITTAGONG COMETS  •  MAKE.FUN CUP', PITCH_LEFT + PITCH.w / 2, PITCH_TOP - 18);
  for (const fan of crowd.fans) {
    const bounce = fanBounce(crowd, fan, now);
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y + bounce, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(fan.x - 5.5, fan.y + bounce + 3, 11, 3);
  }
}

function drawPitch(ctx) {
  // Mown stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH_LEFT + (PITCH.w / stripes) * i, PITCH_TOP, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH_LEFT, PITCH_TOP, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, PITCH_TOP);
  ctx.lineTo(CENTRE.x, PITCH_BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, penalty spots and arcs, both ends.
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? PITCH_LEFT : PITCH_RIGHT;
    const bx = dir === 1 ? PITCH_LEFT : PITCH_RIGHT - 150;
    ctx.strokeRect(bx, CENTRE.y - 150, 150, 300);
    const sx = dir === 1 ? PITCH_LEFT : PITCH_RIGHT - 62;
    ctx.strokeRect(sx, CENTRE.y - 84, 62, 168);
    ctx.beginPath();
    ctx.arc(gx + dir * 108, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    const start = dir === 1 ? -Math.PI / 3 : Math.PI - Math.PI / 3;
    ctx.arc(gx + dir * 108, CENTRE.y, 62, start, start + (Math.PI * 2) / 3);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH_LEFT, PITCH_TOP, 0],
    [PITCH_RIGHT, PITCH_TOP, Math.PI / 2],
    [PITCH_RIGHT, PITCH_BOTTOM, Math.PI],
    [PITCH_LEFT, PITCH_BOTTOM, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? PITCH_LEFT : PITCH_RIGHT;
    const nx = gx - dir * GOAL.depth;
    // Net: a pale mesh behind the mouth.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(gx, nx), GOAL_TOP, GOAL.depth, GOAL_BOTTOM - GOAL_TOP);
    ctx.strokeStyle = PALETTE.net;
    ctx.lineWidth = 1;
    for (let y = GOAL_TOP; y <= GOAL_BOTTOM; y += 10) {
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, nx), y);
      ctx.lineTo(Math.max(gx, nx), y);
      ctx.stroke();
    }
    for (let x = 0; x <= GOAL.depth; x += 8) {
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, nx) + x, GOAL_TOP);
      ctx.lineTo(Math.min(gx, nx) + x, GOAL_BOTTOM);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = PALETTE.post;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, GOAL_TOP);
    ctx.lineTo(gx, GOAL_BOTTOM);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, GOAL_TOP);
    ctx.lineTo(nx, GOAL_TOP);
    ctx.moveTo(gx, GOAL_BOTTOM);
    ctx.lineTo(nx, GOAL_BOTTOM);
    ctx.stroke();
  }
}

function drawPlayers(ctx, match, controlled) {
  const players = [...match.teams.home, ...match.teams.away];
  // Keepers first, then outfield, so the controlled player draws on top.
  players.sort((a, b) => (a === controlled ? 1 : b === controlled ? -1 : 0));
  for (const p of players) {
    const team = TEAMS[p.team];
    const shirt = p.role === 'GK' ? team.keeper : p.shirt;
    // Shadow.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player: a bright ring and a name tag.
    if (p === controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(16,21,28,0.85)';
      const label = `${p.name}  #${p.number}`;
      ctx.font = `bold 12px ${FONT}`;
      const w = ctx.measureText(label).width + 12;
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - 44, w, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, p.x, p.y - 35);
    }
    // Body: shirt circle, darker ring, number.
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Facing tick: which way the player is looking.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x + p.faceX * 13, p.y + p.faceY * 13);
    ctx.lineTo(p.x + p.faceX * 19, p.y + p.faceY * 19);
    ctx.stroke();
    // Stamina bar under the controlled player only: green to red.
    if (p === controlled) {
      const w = 40;
      const frac = p.stamina / 100;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(p.x - w / 2, p.y + 22, w, 5);
      ctx.fillStyle = frac > 0.5 ? '#7ee787' : frac > 0.25 ? '#ffd23f' : '#e5484d';
      ctx.fillRect(p.x - w / 2, p.y + 22, w * frac, 5);
    }
  }
}

function drawBall(ctx, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  // Speed lines when the ball is travelling fast.
  if (speed > 420 && ball.z === 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    const nx = ball.vx / speed;
    const ny = ball.vy / speed;
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * 6;
      ctx.beginPath();
      ctx.moveTo(ball.x - nx * 16 - ny * off, ball.y - ny * 16 + nx * off);
      ctx.lineTo(ball.x - nx * 30 - ny * off, ball.y - ny * 30 + nx * off);
      ctx.stroke();
    }
  }
  // Shadow on the ground, smaller as the ball rises.
  const shadowScale = Math.max(0.4, 1 - ball.z / 220);
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, 9 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Pentagons: the ball reads as a ball even at speed.
  ctx.fillStyle = '#15181d';
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.4, 0, Math.PI * 2);
  ctx.fill();
  for (const a of [0.4, 2.2, 4.0]) {
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 5, by + Math.sin(a) * 5, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, crowd) {
  for (const p of crowd.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = p.colour;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
}

function drawScoreboard(ctx, match) {
  const cx = VIEW.width / 2;
  const w = 340;
  const h = 40;
  ctx.fillStyle = PALETTE.board;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, 8, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.boardEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('DYN', cx - 128, 29);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(`${match.score.home}  –  ${match.score.away}`, cx - 58, 29);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText('COM', cx + 12, 29);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(matchClockText(match), cx + 78, 29);
  ctx.fillStyle = '#e5484d';
  ctx.beginPath();
  ctx.arc(cx + 118, 28, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawMessage(ctx, text) {
  ctx.font = `bold 15px ${FONT}`;
  const w = ctx.measureText(text).width + 28;
  ctx.fillStyle = 'rgba(16,21,28,0.88)';
  ctx.beginPath();
  ctx.roundRect(VIEW.width / 2 - w / 2, 58, w, 26, 13);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.width / 2, 72);
}

function drawGoalBanner(ctx, match) {
  const pulse = 1 + Math.sin(match.now * 10) * 0.04;
  ctx.save();
  ctx.translate(VIEW.width / 2, 250);
  ctx.scale(pulse, pulse);
  ctx.font = `900 84px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#10202b';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = PALETTE.banner;
  ctx.fillText('GOAL!', 0, 0);
  ctx.restore();
  const scorer = match.lastScorer;
  if (scorer) {
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(`${scorer.name}  ·  ${match.score.home} – ${match.score.away}`, VIEW.width / 2, 310);
  }
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(8,12,16,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText('MAKE.FUN CUP  ·  FINAL', VIEW.width / 2, 168);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 54px ${FONT_DISPLAY}`;
  ctx.fillText('DHAKA DYNAMOS', VIEW.width / 2, 226);
  ctx.font = `900 30px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('—  vs  —', VIEW.width / 2, 272);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 54px ${FONT_DISPLAY}`;
  ctx.fillText('CHITTAGONG COMETS', VIEW.width / 2, 330);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('5-a-side arcade football  ·  first to full time wins  ·  90 minutes in 3', VIEW.width / 2, 382);
  const blink = Math.sin(match.now * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 440);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText('Move: WASD / Arrows    Pass: X or click    Shoot: C, Space or right-click    Sprint: Shift (watch stamina)', VIEW.width / 2, 500);
  ctx.fillText('Your player has the white ring. Passes lead a runner — shape the move, don’t chase the ball.', VIEW.width / 2, 526);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,16,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 44px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', VIEW.width / 2, 330);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P or Enter to resume', VIEW.width / 2, 380);
}

function drawFullTime(ctx, match, extras) {
  ctx.fillStyle = 'rgba(8,12,16,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText('FULL TIME', VIEW.width / 2, 150);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 64px ${FONT_DISPLAY}`;
  ctx.fillText(`${match.score.home}  –  ${match.score.away}`, VIEW.width / 2, 218);
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Dhaka Dynamos  vs  Chittagong Comets', VIEW.width / 2, 262);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 34px ${FONT_DISPLAY}`;
  const { home, away } = match.score;
  const result = home > away ? 'DHAKA DYNAMOS WIN!' : away > home ? 'CHITTAGONG COMETS WIN!' : 'IT ENDS LEVEL!';
  ctx.fillText(result, VIEW.width / 2, 318);
  const s = match.stats;
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Shots   DYN ${s.home.shots} – ${s.away.shots} COM      Passes   DYN ${s.home.passes} – ${s.away.passes} COM      Tackles   DYN ${s.home.tackles} – ${s.away.tackles} COM`, VIEW.width / 2, 372);
  const blink = Math.sin(match.now * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('Press ENTER to play again', VIEW.width / 2, 440);
  }
  if (extras && extras.best) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(extras.best, VIEW.width / 2, 486);
  }
}

function drawControlsHint(ctx, match, controlled, now) {
  if (match.clock > 14 || !controlled) return;
  ctx.fillStyle = 'rgba(16,21,28,0.75)';
  ctx.font = `13px ${FONT}`;
  const text = 'WASD move · X pass · C shoot · Shift sprint';
  const w = ctx.measureText(text).width + 24;
  ctx.beginPath();
  ctx.roundRect(VIEW.width / 2 - w / 2, VIEW.height - 34, w, 24, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.width / 2, VIEW.height - 22);
}
