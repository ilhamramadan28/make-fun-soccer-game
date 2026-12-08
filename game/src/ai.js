// Rooftop Strikers — AI: formation, pressing, passing, shooting, goalkeeping.
// One job: decide where every non-controlled player runs and what it does with the ball.

import { FORMATION, PITCH, PLAYER } from './config.js';
import { dist, kickBall, stepPlayer } from './physics.js';

export function goalX(teamKey) {
  // The goal a team defends.
  return teamKey === 'home' ? PITCH.margin : PITCH.width - PITCH.margin;
}

export function attackGoalX(teamKey) {
  return teamKey === 'home' ? PITCH.width - PITCH.margin : PITCH.margin;
}

export function nearestTo(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** A formation spot for a player, shifted toward the ball so the team stays compact. */
export function formationSpot(p, ball, index) {
  const [fx, fy] = FORMATION[index % FORMATION.length];
  const ownGoal = goalX(p.team);
  const dir = p.team === 'home' ? 1 : -1;
  const spanX = PITCH.width - PITCH.margin * 2;
  const spanY = PITCH.height - PITCH.margin * 2;
  let x = ownGoal + dir * fx * spanX;
  let y = PITCH.margin + fy * spanY;
  // Shift the whole shape a little toward the ball.
  x += (ball.x - PITCH.width / 2) * 0.18;
  y += (ball.y - PITCH.height / 2) * 0.22;
  return { x, y };
}

function topSpeedFor(p) {
  const tired = 0.75 + 0.25 * (p.stamina / PLAYER.staminaMax);
  return PLAYER.walkSpeed * tired;
}

function drainStamina(p, sprinting) {
  if (sprinting && p.stamina > 0) {
    p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain);
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen);
  }
}

/** Goalkeeper: hold the line, track the ball, rush a loose ball near the box. */
export function updateGoalkeeper(gk, ball, carrier) {
  const gx = goalX(gk.team) + (gk.team === 'home' ? 22 : -22);
  const boxDepth = 90;
  const nearBall = Math.abs(ball.x - gx) < boxDepth + 60;
  let tx = gx;
  let ty = PITCH.height / 2 + (ball.y - PITCH.height / 2) * 0.45;
  let speed = topSpeedFor(gk) * 0.9;
  if (carrier === null && nearBall && Math.abs(ball.vx) < 3) {
    // Loose ball in the box: come and claim it.
    tx = ball.x;
    ty = ball.y;
    speed = PLAYER.sprintSpeed;
  }
  drainStamina(gk, speed > PLAYER.walkSpeed);
  stepPlayer(gk, tx, ty, speed);
}

/** An outfield AI player without the ball: press, chase, or hold shape. */
export function updateOutfield(p, index, ball, carrier, teammates, opponents) {
  const myTeamHasIt = carrier !== null && carrier.team === p.team;
  const ballLoose = carrier === null;
  let tx;
  let ty;
  let sprint = false;

  if (p.role === 'gk') return;

  if (ballLoose) {
    const nearest = nearestTo(teammates, ball.x, ball.y);
    if (nearest === p) {
      tx = ball.x;
      ty = ball.y;
      sprint = true;
    } else {
      const spot = formationSpot(p, ball, index);
      tx = spot.x;
      ty = spot.y;
    }
  } else if (myTeamHasIt) {
    if (carrier === p) {
      // Handled by the carrier brain, not here.
      return;
    }
    // Support: push up, stay open, one runner ahead of the ball.
    const spot = formationSpot(p, ball, index);
    const ahead = p.team === 'home' ? 60 : -60;
    tx = spot.x + ahead * 0.4 + (ball.x - PITCH.width / 2) * 0.25;
    ty = spot.y + (ball.y - PITCH.height / 2) * 0.3;
  } else {
    // Defending: the two nearest press the carrier, the rest fall back.
    const sorted = [...teammates].sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    const pressers = sorted.slice(0, 2);
    if (pressers.includes(p)) {
      tx = carrier.x;
      ty = carrier.y;
      sprint = true;
    } else {
      const spot = formationSpot(p, ball, index);
      tx = spot.x - (p.team === 'home' ? -30 : 30) * 0.2;
      ty = spot.y;
    }
  }

  drainStamina(p, sprint);
  stepPlayer(p, tx, ty, sprint ? PLAYER.sprintSpeed : topSpeedFor(p));
}

/** The AI ball carrier: dribble upfield, pass when pressed, shoot in range. */
export function updateCarrier(p, ball, teammates, opponents, onShoot, onPass) {
  const gx = attackGoalX(p.team);
  const gy = PITCH.height / 2 + (Math.random() - 0.5) * 40;
  const goalDist = dist(p.x, p.y, gx, gy);
  const nearestFoe = nearestTo(opponents, p.x, p.y);
  const pressure = nearestFoe ? dist(nearestFoe.x, nearestFoe.y, p.x, p.y) : 999;

  // Shoot when close and roughly central.
  if (goalDist < 240 && Math.abs(p.y - PITCH.height / 2) < 150 && pressure > 26) {
    if (Math.random() < 0.09) {
      onShoot(p, gx, gy + (Math.random() - 0.5) * 70);
      return;
    }
  }
  // Pass when a defender is on top of the carrier and a teammate is open.
  if (pressure < 34) {
    const open = teammates
      .filter((t) => t !== p && t.role !== 'gk')
      .map((t) => ({ t, open: nearestTo(opponents, t.x, t.y) ? dist(nearestTo(opponents, t.x, t.y).x, nearestTo(opponents, t.x, t.y).y, t.x, t.y) : 999 }))
      .sort((a, b) => b.open - a.open)[0];
    if (open && open.open > 55 && Math.random() < 0.12) {
      onPass(p, open.t);
      return;
    }
  }
  // Dribble: toward the goal, steering around the nearest defender.
  let tx = gx;
  let ty = gy;
  if (nearestFoe && pressure < 60) {
    const away = p.y < nearestFoe.y ? -1 : 1;
    ty = p.y + away * 90;
    tx = p.x + (p.team === 'home' ? 50 : -50);
  }
  drainStamina(p, false);
  const speed = topSpeedFor(p) * 1.05;
  stepPlayer(p, tx, ty, speed);
  // Dribble the ball with the carrier.
  ball.x = p.x + p.facing * (PLAYER.radius + 7);
  ball.y = p.y;
  ball.vx = p.vx;
  ball.vy = p.vy;
}
