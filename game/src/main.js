// Rooftop Strikers — main: the match loop, possession, shooting, goals, clock.
// One job: run the game, from kickoff to full time, and hand the frame to the renderer.

import { BALL, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { drawBall, drawBanner, drawCrowd, drawGoals, drawHelp, drawPitch, drawPlayers, drawScoreboard, formatClock } from './render.js';
import { attackGoalX, goalX, nearestTo, updateCarrier, updateGoalkeeper, updateOutfield } from './ai.js';
import { clamp, dist, kickBall, makeBall, makePlayer, separatePlayers, stepBall, stepPlayer, trapBall } from './physics.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = new Input(canvas);
const sounds = new SoundBank();
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot'); // kickoff | attack | goal | fulltime (screenshot hook)

const state = {
  phase: 'title', // title | play | goal | fulltime
  score: { home: 0, away: 0 },
  clock: MATCH.lengthSeconds,
  goalTimer: 0,
  goalScorer: null,
  excitement: 0,
  time: 0,
  carrier: null,
  active: null,
  players: [],
  ball: makeBall(),
  startedAt: 0,
};

function buildTeams() {
  const players = [];
  for (const key of ['home', 'away']) {
    const team = TEAMS[key];
    const dir = key === 'home' ? 1 : -1;
    const gx = goalX(key);
    // Goalkeeper just off the goal line.
    players.push(makePlayer(key, 'gk', gx + dir * 26, PITCH.height / 2, 1));
    // Four outfielders in formation.
    const spots = [
      [0.24, 0.3, 2],
      [0.24, 0.7, 3],
      [0.46, 0.32, 7],
      [0.46, 0.68, 9],
    ];
    for (const [fx, fy, num] of spots) {
      const x = gx + dir * fx * (PITCH.width - PITCH.margin * 2);
      const y = PITCH.margin + fy * (PITCH.height - PITCH.margin * 2);
      players.push(makePlayer(key, key === 'home' ? 'def' : 'def', x, y, num));
    }
    // Roles: first two are defenders, last two midfielders.
    players.filter((p) => p.team === key && p.role === 'def').forEach((p, i) => {
      p.role = i < 2 ? 'def' : 'mid';
    });
    void team;
  }
  return players;
}

function kickoffPositions(scorerTeam = null) {
  state.players = buildTeams();
  state.ball = makeBall();
  state.carrier = null;
  // The team that conceded kicks off: a home midfielder takes the ball at the spot.
  const kickoffTeam = scorerTeam === null ? 'home' : scorerTeam === 'home' ? 'away' : 'home';
  const taker = state.players.find((p) => p.team === kickoffTeam && p.role === 'mid');
  taker.x = PITCH.width / 2 - (kickoffTeam === 'home' ? 20 : -20);
  taker.y = PITCH.height / 2;
  state.carrier = taker;
  state.active = taker;
}

function teamOf(p) {
  return p.team;
}

function opponentsOf(p) {
  return state.players.filter((q) => q.team !== p.team);
}

function teammatesOf(p) {
  return state.players.filter((q) => q.team === p.team);
}

function pickActivePlayer() {
  const homeOut = state.players.filter((p) => p.team === 'home' && p.role !== 'gk');
  if (state.carrier && state.carrier.team === 'home') return state.carrier;
  const target = state.carrier ?? state.ball;
  return nearestTo(homeOut, target.x, target.y);
}

function shoot(player) {
  if (player.kickCooldown > 0 || state.carrier !== player) return;
  const gx = attackGoalX(player.team);
  const gy = PITCH.height / 2 + (input.mouse.y - PITCH.height / 2) * 0.25;
  const d = dist(player.x, player.y, gx, gy);
  const power = clamp(0.55 + d / 700, 0.55, 1);
  kickBall(player, state.ball, gx, gy, power);
  state.carrier = null;
  sounds.kick();
}

function passTo(player, target) {
  if (player.kickCooldown > 0 || state.carrier !== player) return;
  const lead = 0.35;
  const tx = target.x + target.vx * lead * 30;
  const ty = target.y + target.vy * lead * 30;
  kickBall(player, state.ball, tx, ty, 0.55);
  state.carrier = null;
  sounds.pass();
}

function choosePassTarget(player) {
  const move = input.moveVector();
  const mates = teammatesOf(player).filter((t) => t !== player && t.role !== 'gk');
  let best = null;
  let bestScore = -Infinity;
  for (const t of mates) {
    const dx = t.x - player.x;
    const dy = t.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const dirScore = move.x !== 0 || move.y !== 0 ? (dx * move.x + dy * move.y) / d : 0;
    const openness = nearestTo(opponentsOf(t), t.x, t.y) ? dist(nearestTo(opponentsOf(t), t.x, t.y).x, nearestTo(opponentsOf(t), t.x, t.y).y, t.x, t.y) : 999;
    const forward = (t.x - player.x) * (player.team === 'home' ? 1 : -1);
    const score = dirScore * 60 + Math.min(openness, 120) * 0.5 + forward * 0.15 - d * 0.05;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

function tryTackles() {
  if (!state.carrier) return;
  const carrier = state.carrier;
  for (const foe of opponentsOf(carrier)) {
    if (foe.role === 'gk') continue;
    if (foe.kickCooldown > 0) continue;
    if (dist(foe.x, foe.y, carrier.x, carrier.y) < PLAYER.tackleRadius) {
      // A tackle lands: the defender wins the ball, the carrier stumbles.
      state.carrier = foe;
      foe.kickCooldown = 14;
      carrier.kickCooldown = 20;
      sounds.tackle();
      return;
    }
  }
}

function updatePlayerControlled() {
  const p = state.active;
  if (!p) return;
  const move = input.moveVector();
  const wantSprint = input.sprinting() && p.stamina > 1 && (move.x !== 0 || move.y !== 0);
  if (wantSprint) {
    p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain);
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen);
  }
  p.sprinting = wantSprint;
  const top = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed * (0.75 + 0.25 * (p.stamina / PLAYER.staminaMax));
  if (move.x !== 0 || move.y !== 0) {
    p.vx += move.x * PLAYER.accel;
    p.vy += move.y * PLAYER.accel;
    p.facing = move.x !== 0 ? Math.sign(move.x) : p.facing;
  }
  p.vx *= PLAYER.friction;
  p.vy *= PLAYER.friction;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > top) {
    p.vx = (p.vx / speed) * top;
    p.vy = (p.vy / speed) * top;
  }
  p.x += p.vx;
  p.y += p.vy;
  p.x = clamp(p.x, PITCH.margin + PLAYER.radius, PITCH.width - PITCH.margin - PLAYER.radius);
  p.y = clamp(p.y, PITCH.margin + PLAYER.radius, PITCH.height - PITCH.margin - PLAYER.radius);
  if (p.kickCooldown > 0) p.kickCooldown--;

  // Dribble: the ball stays at the carrier's feet.
  if (state.carrier === p) {
    state.ball.x = p.x + p.facing * (PLAYER.radius + BALL.radius - 2);
    state.ball.y = p.y;
    state.ball.vx = p.vx;
    state.ball.vy = p.vy;
  }

  // Actions, only when this player has the ball.
  if (state.carrier === p) {
    if (input.wasPressed(' ')) shoot(p);
    if (input.wasPressed('x')) {
      const target = choosePassTarget(p);
      if (target) passTo(p, target);
    }
    const click = input.takeClick();
    if (click) {
      const mate = teammatesOf(p).find((t) => t !== p && dist(t.x, t.y, click.x, click.y) < 46);
      if (mate) passTo(p, mate);
      else shoot(p);
    }
  }
}

function updateAI() {
  const home = state.players.filter((p) => p.team === 'home');
  const away = state.players.filter((p) => p.team === 'away');
  const carrier = state.carrier;
  for (const p of state.players) {
    if (p.kickCooldown > 0 && p !== state.active) p.kickCooldown--;
    if (p === state.active) continue;
    if (p.role === 'gk') {
      updateGoalkeeper(p, state.ball, carrier);
      continue;
    }
    if (carrier === p) {
      const mates = teammatesOf(p);
      const foes = opponentsOf(p);
      updateCarrier(p, state.ball, mates, foes, (pl, gx, gy) => {
        kickBall(pl, state.ball, gx, gy, 0.9);
        state.carrier = null;
        sounds.kick();
      }, (pl, target) => {
        kickBall(pl, state.ball, target.x, target.y, 0.55);
        state.carrier = null;
        sounds.pass();
      });
      continue;
    }
    const mates = teammatesOf(p);
    const foes = opponentsOf(p);
    const index = mates.indexOf(p);
    updateOutfield(p, index, state.ball, carrier, mates, foes);
  }
}

function updateLooseBall() {
  if (state.carrier) return;
  const ball = state.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  // A slow ball can be trapped by the nearest player of either team.
  if (speed < 7) {
    for (const p of state.players) {
      if (trapBall(p, ball)) {
        state.carrier = p;
        if (p.team === 'home') state.active = p;
        return;
      }
    }
  }
}

function onGoal(scoringTeam) {
  state.score[scoringTeam]++;
  state.goalScorer = scoringTeam;
  state.phase = 'goal';
  state.goalTimer = MATCH.goalPauseSeconds;
  state.excitement = 1;
  state.carrier = null;
  sounds.goalCheer();
}

function update() {
  // One fixed 1/60s step per frame: movement uses per-frame units,
  // clocks use real seconds (STEP).
  const STEP = 1 / 60;
  state.time += STEP;
  if (state.excitement > 0) state.excitement = Math.max(0, state.excitement - STEP * 0.4);

  if (state.phase === 'title') {
    if (input.wasPressed('enter') || input.takeClick()) {
      sounds.unlock();
      sounds.click();
      startMatch();
    }
    return;
  }

  if (state.phase === 'goal') {
    state.goalTimer -= STEP;
    if (state.goalTimer <= 0) {
      kickoffPositions(state.goalScorer);
      state.phase = 'play';
    }
    return;
  }

  if (state.phase === 'fulltime') {
    if (input.wasPressed('r')) startMatch();
    return;
  }

  // Play.
  state.clock -= STEP;
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = 'fulltime';
    sounds.whistle(3);
    return;
  }

  state.active = pickActivePlayer();
  updatePlayerControlled();
  updateAI();
  separatePlayers(state.players);
  updateLooseBall();
  if (!state.carrier) {
    const scored = stepBall(state.ball);
    if (scored) onGoal(scored);
  }
  tryTackles();
  input.endFrame();
}

function render() {
  ctx.fillStyle = '#0d1526';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  drawCrowd(ctx, state.time, state.excitement);
  drawPitch(ctx);
  drawGoals(ctx);
  drawBall(ctx, state.ball);
  drawPlayers(ctx, state.players, state.phase === 'play' ? state.active : null);
  drawScoreboard(ctx, state.score, state.clock, state.phase);

  if (state.phase === 'title') {
    drawBanner(ctx, 'ROOFTOP STRIKERS', 'Lantern FC vs Comet Rovers — press Enter or click to kick off');
    drawHelp(ctx);
    return;
  }
  if (state.phase === 'goal') {
    const team = TEAMS[state.goalScorer];
    drawBanner(ctx, 'GOAL!', `${team.name} scores — ${state.score.home} : ${state.score.away}`);
    return;
  }
  if (state.phase === 'fulltime') {
    const winner =
      state.score.home > state.score.away
        ? 'Lantern FC wins the rooftop!'
        : state.score.away > state.score.home
          ? 'Comet Rovers take it!'
          : "Dead level — a rooftop classic!";
    drawBanner(ctx, 'FULL TIME', `${state.score.home} : ${state.score.away} — ${winner} Press R to play again`);
    return;
  }
  drawHelp(ctx);
}

function startMatch() {
  state.score = { home: 0, away: 0 };
  state.clock = MATCH.lengthSeconds;
  state.goalScorer = null;
  state.excitement = 0;
  kickoffPositions(null);
  state.phase = 'play';
}

/** Screenshot hook: put the game in a fixed, readable state (?shot=kickoff|attack|goal|fulltime). */
function applyShotMode() {
  if (!shotMode) return;
  startMatch();
  if (shotMode === 'kickoff') {
    state.clock = MATCH.lengthSeconds;
  } else if (shotMode === 'attack') {
    state.score = { home: 1, away: 0 };
    state.clock = 67;
    // Lantern pressing the Comet box: carrier dribbling in, support left and right.
    const carrier = state.players.find((p) => p.team === 'home' && p.role === 'mid');
    carrier.x = 760;
    carrier.y = 300;
    carrier.facing = 1;
    state.carrier = carrier;
    state.active = carrier;
    const mates = state.players.filter((p) => p.team === 'home' && p !== carrier && p.role !== 'gk');
    mates[0].x = 640; mates[0].y = 210;
    mates[1].x = 660; mates[1].y = 420;
    mates[2].x = 540; mates[2].y = 300;
    const holder = state.players.find((p) => p.team === 'home' && p.role === 'def');
    holder.x = 420; holder.y = 180;
    const foes = state.players.filter((p) => p.team === 'away');
    foes[0].x = 900; foes[0].y = 300; // keeper set
    foes[1].x = 800; foes[1].y = 240;
    foes[2].x = 810; foes[2].y = 380;
    foes[3].x = 700; foes[3].y = 470;
    foes[4].x = 690; foes[4].y = 130;
    state.ball.x = carrier.x + 18;
    state.ball.y = carrier.y;
  } else if (shotMode === 'goal') {
    state.score = { home: 2, away: 1 };
    state.clock = 94;
    state.phase = 'goal';
    state.goalScorer = 'home';
    state.goalTimer = 99;
    state.excitement = 1;
    state.ball.x = PITCH.width - PITCH.margin - 4;
    state.ball.y = PITCH.height / 2;
  } else if (shotMode === 'fulltime') {
    state.score = { home: 3, away: 2 };
    state.clock = 0;
    state.phase = 'fulltime';
  }
}

function loop() {
  update();
  render();
  requestAnimationFrame(loop);
}

kickoffPositions(null);
applyShotMode();
if (!shotMode) state.phase = 'title';
requestAnimationFrame(loop);
