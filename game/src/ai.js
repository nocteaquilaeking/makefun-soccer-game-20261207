// ai.js — team brains: formation holding, runs into space, pressing,
// through-ball support, shooting decisions and goalkeeper positioning.
// Team 0 attacks right (+x), team 1 attacks left (−x).
import { GK_SPEED, JOG_SPEED, PITCH, PRESS_RADIUS, SPRINT_SPEED } from './config.js';
import { angleTo, clamp, dist } from './random.js';
import { movePlayer, nearestPlayer } from './physics.js';

// 5-a-side formation slots, as fractions of the pitch (attacking direction +x).
// Each slot: [xFrac, yFrac] from the team's own goal.
const FORMATION = [
  { role: 'GK', x: 0.03, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.24 },
  { role: 'DF', x: 0.28, y: 0.76 },
  { role: 'MF', x: 0.55, y: 0.5 },
  { role: 'FW', x: 0.76, y: 0.5 },
];

export function formationSpot(slot, team, ballX) {
  // The block shifts with the ball: the team holds shape but leans upfield.
  const lean = clamp((ballX - (PITCH.x + PITCH.w / 2)) / (PITCH.w / 2), -1, 1) * 0.08;
  const fx = team === 0 ? slot.x + lean : 1 - slot.x - lean;
  return {
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + slot.y * PITCH.h,
  };
}

function seek(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  movePlayer(p, dx, dy, Math.min(speed, d / dt), dt);
}

// Decide what an outfield AI player does this tick. `ctrl` is the human
// controlled player (team 0) — AI never steers it.
export function thinkOutfield(p, world, dt) {
  const { ball } = world;
  const myGoalX = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const attackDir = p.team === 0 ? 1 : -1;
  const hasBall = ball.owner === p;
  const myTeamHasBall = ball.owner && ball.owner.team === p.team;
  const slot = FORMATION[p.slotIndex];

  if (hasBall) {
    // Ball carrier: dribble toward goal, shoot in range, pass when pressed.
    const goalY = PITCH.y + PITCH.h / 2;
    const goalX = p.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
    const dGoal = dist(p.x, p.y, goalX, goalY);
    const nearestFoe = nearestPlayer(world.players.filter((q) => q.team !== p.team), p.x, p.y);
    const pressed = nearestFoe && dist(p.x, p.y, nearestFoe.x, nearestFoe.y) < 70;
    if (dGoal < 250 && Math.abs(p.y - goalY) < 170) {
      world.tryShoot(p, 0.55 + Math.random() * 0.35);
      return;
    }
    if (pressed && Math.random() < dt * 2.2) {
      world.tryPass(p);
      return;
    }
    // Dribble upfield, veering away from the nearest opponent.
    let dy = (goalY - p.y) * 0.4;
    if (nearestFoe) dy += (p.y < nearestFoe.y ? -1 : 1) * 60;
    seek(p, p.x + attackDir * 200, p.y + dy * 0.3, JOG_SPEED * 0.92, dt);
    return;
  }

  if (myTeamHasBall) {
    // Off the ball: make runs into space ahead of the carrier.
    const carrier = ball.owner;
    const ahead = carrier.x + attackDir * 170;
    const laneY = clamp(slot.y * PITCH.h + PITCH.y + (p.slotIndex % 2 === 0 ? -60 : 60), PITCH.y + 40, PITCH.y + PITCH.h - 40);
    const isRunner = p.role === 'FW' || (p.role === 'MF' && Math.random() < 0.5);
    if (isRunner && Math.abs(p.x - ahead) > 30) {
      seek(p, ahead, laneY, SPRINT_SPEED * 0.7, dt);
    } else {
      const spot = formationSpot(slot, p.team, ball.x);
      seek(p, spot.x, spot.y, JOG_SPEED * 0.8, dt);
    }
    return;
  }

  // Defending: the nearest outfield player presses the carrier, the rest hold.
  const carrier = ball.owner;
  const presser = nearestPlayer(world.players.filter((q) => q.team === p.team && q.role !== 'GK'), ball.x, ball.y);
  if (presser === p && carrier) {
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    if (d < PRESS_RADIUS) {
      seek(p, carrier.x, carrier.y, SPRINT_SPEED * 0.85, dt);
      world.tryTackle(p);
    } else {
      const spot = formationSpot(slot, p.team, ball.x);
      seek(p, (spot.x + ball.x) / 2, (spot.y + ball.y) / 2, JOG_SPEED, dt);
    }
    return;
  }
  const spot = formationSpot(slot, p.team, ball.x);
  seek(p, spot.x, spot.y, JOG_SPEED * 0.75, dt);
}

// Goalkeeper: hold the line between ball and goal, dive at close shots.
export function thinkGoalkeeper(p, world, dt) {
  const { ball } = world;
  const goalX = p.team === 0 ? PITCH.x + 12 : PITCH.x + PITCH.w - 12;
  const goalY = PITCH.y + PITCH.h / 2;
  // Position on the goal line, shading toward the ball's angle.
  const t = clamp((ball.y - goalY) / (PITCH.h / 2), -1, 1);
  const guardY = goalY + t * 52;
  const guardX = goalX + (p.team === 0 ? 14 : -14);
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const incoming = !ball.owner && ballSpeed > 420
    && ((p.team === 0 && ball.vx < 0 && ball.x < PITCH.x + 260)
      || (p.team === 1 && ball.vx > 0 && ball.x > PITCH.x + PITCH.w - 260));
  if (incoming) {
    // Dive: charge at the ball's predicted line.
    const timeToGoal = Math.abs((goalX - ball.x) / (ball.vx || 1));
    const predY = ball.y + ball.vy * timeToGoal;
    seek(p, goalX + (p.team === 0 ? 26 : -26), clamp(predY, goalY - 60, goalY + 60), GK_SPEED * 1.6, dt);
    world.tryKeeperSave(p);
  } else {
    seek(p, guardX, guardY, GK_SPEED, dt);
  }
  p.facing = angleTo(p.x, p.y, ball.x, ball.y);
}
