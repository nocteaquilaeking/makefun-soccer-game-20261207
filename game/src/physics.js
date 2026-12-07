// physics.js — ball and player movement on the pitch.
// The wind is a live force: it bends every free ball, and bends long balls
// and shots hardest (a fast ball spends more of its flight in the air).
import { BALL_FRICTION, BALL_R, BALL_STOP, GOAL, PITCH, WIND_MAX_ACCEL } from './config.js';
import { clamp, dist } from './random.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    z: 0, // height above the ground (charged shots rise)
    vz: 0,
    owner: null, // player currently dribbling the ball
    lastTouch: null,
    trail: [], // recent positions, drawn as a fading trail
    spin: 0,
  };
}

// Wind acceleration on a free ball. Long, fast balls feel it most.
export function windAccelOnBall(ball, wind) {
  const speed = Math.hypot(ball.vx, ball.vy);
  const airFactor = 0.35 + Math.min(1, speed / 700) * 0.65 + ball.z / 60;
  const a = wind.strength * WIND_MAX_ACCEL * airFactor;
  return { ax: Math.cos(wind.angle) * a, ay: Math.sin(wind.angle) * a };
}

export function stepBall(ball, wind, dt) {
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner.
    const p = ball.owner;
    ball.x = p.x + Math.cos(p.facing) * 20;
    ball.y = p.y + Math.sin(p.facing) * 20;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
  } else {
    const w = windAccelOnBall(ball, wind);
    ball.vx += w.ax * dt;
    ball.vy += w.ay * dt;
    const keep = Math.pow(BALL_FRICTION, dt * 60);
    ball.vx *= keep;
    ball.vy *= keep;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (Math.hypot(ball.vx, ball.vy) < BALL_STOP) { ball.vx = 0; ball.vy = 0; }
    // Height: a charged shot rises, then falls back to the ground.
    if (ball.z > 0 || ball.vz !== 0) {
      ball.vz -= 520 * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
    }
  }
  ball.spin += dt * Math.hypot(ball.vx, ball.vy) * 0.02;
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 26) ball.trail.shift();
  return ball;
}

export function kickBall(ball, angle, speed, rise, player) {
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.z = 0;
  ball.vz = rise;
  ball.lastTouch = player;
  ball.trail = [{ x: ball.x, y: ball.y, z: 0 }];
}

export function clampToPitch(ball) {
  // The ball bounces off the touchlines and the goal-line outside the mouth.
  const top = PITCH.y + BALL_R;
  const bottom = PITCH.y + PITCH.h - BALL_R;
  const cy = PITCH.y + PITCH.h / 2;
  if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > bottom) { ball.y = bottom; ball.vy = -Math.abs(ball.vy) * 0.55; }
  if (ball.x < PITCH.x + BALL_R) {
    if (Math.abs(ball.y - cy) < GOAL.half) return 'goal-left';
    ball.x = PITCH.x + BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.x + PITCH.w - BALL_R) {
    if (Math.abs(ball.y - cy) < GOAL.half) return 'goal-right';
    ball.x = PITCH.x + PITCH.w - BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  return null;
}

export function makePlayer(team, role, x, y, name, number) {
  return {
    team, role, x, y, name, number,
    vx: 0, vy: 0,
    facing: team === 0 ? 0 : Math.PI, // team 0 attacks right, team 1 attacks left
    homeX: x, homeY: y,
    stamina: 100,
    speed: 0,
    tackleCd: 0,
    flash: 0, // hit flash timer after a tackle
    hasBall: false,
  };
}

export function movePlayer(p, dx, dy, speed, dt) {
  const len = Math.hypot(dx, dy) || 1;
  p.x += (dx / len) * speed * dt;
  p.y += (dy / len) * speed * dt;
  p.x = clamp(p.x, PITCH.x + 14, PITCH.x + PITCH.w - 14);
  p.y = clamp(p.y, PITCH.y + 14, PITCH.y + PITCH.h - 14);
  if (dx !== 0 || dy !== 0) p.facing = Math.atan2(dy, dx);
  p.speed = speed;
}

export function nearestPlayer(players, x, y, exclude) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p === exclude) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
