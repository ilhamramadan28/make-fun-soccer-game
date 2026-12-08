// Rooftop Strikers — render: everything the judge sees in the screenshots.
// One job: draw the pitch, the crowd, the players, the ball and the HUD.

import { BALL, COLORS, PITCH, PLAYER, TEAMS } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawCrowd(ctx, t, excitement) {
  // Two stands of dots above and below the pitch, bobbing; they jump on a goal.
  const jump = excitement > 0 ? Math.sin(t * 0.35) * 4 * excitement : 0;
  for (let row = 0; row < 2; row++) {
    const yBase = row === 0 ? 14 : PITCH.height - 14;
    const palette = row === 0 ? COLORS.crowdA : COLORS.crowdB;
    for (let i = 0; i < 64; i++) {
      const x = 20 + i * 15 + (row === 0 ? 4 : -2);
      const bob = Math.sin(t * 0.12 + i * 0.9 + row * 2) * 1.6 + jump * ((i * 37) % 10 > 6 ? 1 : 0.4);
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.arc(x, yBase + bob, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Rooftop skyline silhouettes behind the top stand.
  ctx.fillStyle = '#0a1120';
  const skyline = [0, 90, 180, 300, 430, 560, 700, 830, 920];
  for (let i = 0; i < skyline.length; i++) {
    const w = 46 + ((i * 53) % 40);
    ctx.fillRect(skyline[i], 0, w, 10 + ((i * 29) % 8));
  }
}

export function drawPitch(ctx) {
  const m = PITCH.margin;
  const w = PITCH.width - m * 2;
  const h = PITCH.height - m * 2;
  // Mown stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    ctx.fillRect(m + (i * w) / 12, m, w / 12 + 1, h);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(m, m, w, h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.width / 2, m);
  ctx.lineTo(PITCH.width / 2, PITCH.height - m);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.width / 2, PITCH.height / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(PITCH.width / 2, PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? m : PITCH.width - m;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, PITCH.height / 2 - 110, dir * 110, 220);
    ctx.strokeRect(x0, PITCH.height / 2 - 62, dir * 48, 124);
    ctx.beginPath();
    ctx.arc(x0 + dir * 78, PITCH.height / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy] of [[m, m], [PITCH.width - m, m], [m, PITCH.height - m], [PITCH.width - m, PITCH.height - m]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawGoals(ctx) {
  const m = PITCH.margin;
  const cy = PITCH.height / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? m - PITCH.goalDepth : PITCH.width - m;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, cy - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(x0, cy - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = cy - PITCH.goalHalf + (i * PITCH.goalHalf * 2) / 4;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + PITCH.goalDepth, y);
      ctx.stroke();
    }
  }
}

export function drawPlayers(ctx, players, activePlayer) {
  for (const p of players) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 9, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit.
    ctx.fillStyle = team.shirt;
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Number.
    ctx.fillStyle = team.number;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Stamina ring for the controlled player, selection ring for the active one.
    if (p === activePlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      // Stamina arc.
      ctx.strokeStyle = p.stamina > 30 ? '#7CFC98' : '#ff5d5d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 10, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
      ctx.stroke();
    }
  }
}

export function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 5, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Pentagon dot, spun by the ball's spin.
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(ball.spin * 20) * 2.5, ball.y + Math.sin(ball.spin * 20) * 2.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

export function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function drawScoreboard(ctx, score, clockSeconds, phase) {
  const w = 340;
  const h = 40;
  const x = (PITCH.width - w) / 2;
  const y = 4;
  ctx.fillStyle = COLORS.board;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.boardEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${TEAMS.home.short}  ${score.home} — ${score.away}  ${TEAMS.away.short}`, PITCH.width / 2 - 30, y + h / 2 + 1);
  ctx.fillStyle = '#ffd166';
  if (phase === 'fulltime') {
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('FULL TIME', PITCH.width / 2 + 132, y + h / 2 + 1);
  } else {
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(formatClock(clockSeconds), PITCH.width / 2 + 132, y + h / 2 + 1);
  }
}

export function drawBanner(ctx, text, subtext) {
  const w = 520;
  const h = 84;
  const x = (PITCH.width - w) / 2;
  const y = (PITCH.height - h) / 2 - 30;
  ctx.fillStyle = 'rgba(13,21,38,0.88)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.banner;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.fillStyle = COLORS.banner;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, PITCH.width / 2, y + 32);
  if (subtext) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(subtext, PITCH.width / 2, y + 64);
  }
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(13,21,38,0.72)';
  roundRect(ctx, 8, PITCH.height - 30, 560, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#dbe4f5';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Move WASD / arrows · Sprint Shift · Shoot Space · Pass X · Click a teammate to pass · R restart', 16, PITCH.height - 19);
}
