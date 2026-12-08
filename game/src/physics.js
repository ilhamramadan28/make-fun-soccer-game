// Rooftop Strikers — physics: ball flight, player movement, tackles, goals.
// One job: move things, collide them, and say when the ball crosses the line.

import { BALL, PITCH, PLAYER } from './config.js';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function makeBall() {
  return {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    vx: 0,
    vy: 0,
    spin: 0,
    lastTouch: null, // team key that touched it last
  };
}

export function makePlayer(team, role, x, y, number) {
  return {
    team,
    role, // 'gk' | 'def' | 'mid'
    number,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: team.attackX,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    hasBall: false,
    kickCooldown: 0,
  };
}

/** Pitch bounds for a player (they stay inside the lines). */
export function clampToPitch(p) {
  const m = PITCH.margin;
  p.x = clamp(p.x, m + PLAYER.radius, PITCH.width - m - PLAYER.radius);
  p.y = clamp(p.y, m + PLAYER.radius, PITCH.height - m - PLAYER.radius);
}

/** Step one player toward a target with acceleration + friction. Returns speed. */
export function stepPlayer(p, tx, ty, topSpeed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 2) {
    p.vx += (dx / d) * PLAYER.accel;
    p.vy += (dy / d) * PLAYER.accel;
    p.facing = dx >= 0 ? 1 : -1;
  }
  p.vx *= PLAYER.friction;
  p.vy *= PLAYER.friction;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > topSpeed) {
    p.vx = (p.vx / speed) * topSpeed;
    p.vy = (p.vy / speed) * topSpeed;
  }
  p.x += p.vx;
  p.y += p.vy;
  clampToPitch(p);
  return Math.hypot(p.vx, p.vy);
}

/** Keep two players from overlapping (soft push-apart). */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  for (const p of players) clampToPitch(p);
}

/**
 * Step the ball one frame. Returns 'home' | 'away' | null when a goal is scored
 * (the team that scored), after bouncing off the pitch walls.
 */
export function stepBall(ball) {
  ball.x += ball.vx;
  ball.y += ball.vy;
  ball.vx *= BALL.friction;
  ball.vy *= BALL.friction;
  ball.spin *= 0.98;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }

  const m = PITCH.margin;
  const top = m;
  const bottom = PITCH.height - m;
  const left = m;
  const right = PITCH.width - m;
  const goalTop = PITCH.height / 2 - PITCH.goalHalf;
  const goalBottom = PITCH.height / 2 + PITCH.goalHalf;

  if (ball.y - BALL.radius < top) {
    ball.y = top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * BALL.bounce;
  }
  if (ball.y + BALL.radius > bottom) {
    ball.y = bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * BALL.bounce;
  }

  const inMouth = ball.y > goalTop && ball.y < goalBottom;
  if (ball.x - BALL.radius < left) {
    if (inMouth && ball.vx < 0) return 'away'; // away attacks the left goal
    ball.x = left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * BALL.bounce;
  }
  if (ball.x + BALL.radius > right) {
    if (inMouth && ball.vx > 0) return 'home'; // home attacks the right goal
    ball.x = right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * BALL.bounce;
  }
  return null;
}

/** A player within reach traps the ball: it sticks to their feet. */
export function trapBall(player, ball) {
  const d = dist(player.x, player.y, ball.x, ball.y);
  if (d < PLAYER.radius + BALL.radius + 4) {
    ball.x = player.x + player.facing * (PLAYER.radius + BALL.radius - 2);
    ball.y = player.y;
    ball.vx = player.vx * 0.9;
    ball.vy = player.vy * 0.9;
    ball.lastTouch = player.team;
    return true;
  }
  return false;
}

/** Kick the ball from a player toward a point, with power 0..1. */
export function kickBall(player, ball, tx, ty, power) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 3 + power * (PLAYER.kickPower - 3);
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.spin = (Math.random() - 0.5) * 0.2;
  ball.lastTouch = player.team;
  player.kickCooldown = 12;
}
