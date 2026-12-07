// world.js — the match itself: teams, wind, clock, scoring, stats and events.
// Owns the ball, both teams, and every action (pass / through-ball / shoot /
// tackle / keeper save). Render and input never touch state directly.
import {
  AI_PASS_RANGE, AI_SHOOT_RANGE, BALL_R, GOAL, HALF_SECONDS, JOG_SPEED, PASS_SPEED,
  PITCH, PLAYER_R, SHOT_CHARGE_SECONDS, SHOT_SPEED_MAX, SHOT_SPEED_MIN,
  SPRINT_DRAIN, SPRINT_SPEED, STAMINA_RECOVER, TACKLE_COOLDOWN, TACKLE_RADIUS,
  THROUGH_SPEED, TIRED_BELOW, WIND_CHANGE_SECONDS,
} from './config.js';
import { clamp, dist, mulberry32 } from './random.js';
import { clampToPitch, kickBall, makeBall, makePlayer, movePlayer, nearestPlayer, stepBall } from './physics.js';
import { audio } from './audio.js';
import { clubById, playerName } from './teams.js';

export const PHASE = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  PLAY: 'play',
  GOAL: 'goal',
  HALF: 'half',
  FULL: 'full',
  PAUSED: 'paused',
};

// Kickoff spots as fractions of the pitch; team 1 is mirrored.
// Team 0 attacks right, team 1 attacks left.
function spot(team, fx, fy) {
  const x = team === 0 ? fx : 1 - fx;
  return { x: PITCH.x + x * PITCH.w, y: PITCH.y + fy * PITCH.h };
}
export const FORMATION_SPOTS = {
  0: [spot(0, 0.03, 0.5), spot(0, 0.25, 0.25), spot(0, 0.25, 0.75), spot(0, 0.42, 0.5), spot(0, 0.49, 0.5)],
  1: [spot(1, 0.03, 0.5), spot(1, 0.25, 0.25), spot(1, 0.25, 0.75), spot(1, 0.42, 0.5), spot(1, 0.49, 0.5)],
};

export function makeWorld(homeId, awayId, seed = 20261207) {
  const rng = mulberry32(seed);
  const home = clubById(homeId);
  const away = clubById(awayId);
  const world = {
    home, away,
    phase: PHASE.TITLE,
    phaseT: 0,
    half: 1,
    clock: 0, // seconds into the current half
    score: [0, 0],
    ball: makeBall(),
    players: [],
    wind: { angle: rng() * Math.PI * 2, strength: 0.35 + rng() * 0.4, timer: WIND_CHANGE_SECONDS },
    windHistory: [],
    controlled: null,
    charge: 0,
    charging: false,
    goalBanner: null, // { text, scorer, team, t }
    feed: [], // scorer feed lines, newest last
    stats: {
      possession: [0, 0], // seconds with the ball
      shots: [0, 0],
      passes: [0, 0],
      passesDone: [0, 0],
      tackles: [0, 0],
    },
    crowdWave: 0,
    confetti: [],
    events: [], // short log for debugging / play-tests
    rng,
    kickoffTeam: 0,
    selectedClub: 0,
  };
  buildTeams(world);
  return world;
}

function buildTeams(world) {
  const { rng } = world;
  const used = new Set();
  world.players = [];
  [0, 1].forEach((team) => {
    const club = team === 0 ? world.home : world.away;
    const spots = FORMATION_SPOTS[team];
    spots.forEach((spot, i) => {
      const role = ['GK', 'DF', 'DF', 'MF', 'FW'][i];
      const p = makePlayer(team, role, spot.x, spot.y, playerName(rng, used), i + 1);
      p.slotIndex = i;
      p.club = club;
      world.players.push(p);
    });
  });
  world.controlled = world.players.find((p) => p.team === 0 && p.role === 'MF');
}

export function startMatch(world) {
  world.phase = PHASE.COUNTDOWN;
  world.phaseT = 0;
  world.half = 1;
  world.clock = 0;
  world.score = [0, 0];
  world.feed = [];
  world.stats = { possession: [0, 0], shots: [0, 0], passes: [0, 0], passesDone: [0, 0], tackles: [0, 0] };
  world.kickoffTeam = 0;
  resetKickoff(world);
  audio.startCrowd();
  audio.whistle(false);
}

export function resetKickoff(world) {
  const spots = FORMATION_SPOTS;
  world.players.forEach((p) => {
    const spot = spots[p.team][p.slotIndex];
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = Math.max(p.stamina, 60);
    p.facing = p.team === 0 ? 0 : Math.PI;
  });
  const kicker = world.players.find((p) => p.team === world.kickoffTeam && p.role === 'FW');
  world.ball = makeBall();
  world.ball.owner = kicker;
  kicker.hasBall = true;
  world.players.forEach((p) => { if (p !== kicker) p.hasBall = false; });
  if (world.kickoffTeam === 0) world.controlled = world.players.find((p) => p.team === 0 && p.role === 'MF');
  world.goalBanner = null;
  world.confetti = [];
}

// --- actions ---------------------------------------------------------------

export function passTarget(carrier, world, through) {
  const mates = world.players.filter((p) => p.team === carrier.team && p !== carrier && p.role !== 'GK');
  const attackDir = carrier.team === 0 ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const ahead = (m.x - carrier.x) * attackDir;
    const d = dist(carrier.x, carrier.y, m.x, m.y);
    if (d > 520) continue;
    // Prefer mates ahead of the ball, in the carrier's facing lane, with space.
    const lane = Math.cos(Math.atan2(m.y - carrier.y, m.x - carrier.x) - carrier.facing);
    const foeNear = nearestPlayer(world.players.filter((p) => p.team !== carrier.team), m.x, m.y);
    const space = foeNear ? dist(m.x, m.y, foeNear.x, foeNear.y) : 300;
    const score = ahead * 0.9 + lane * 120 + Math.min(space, 200) * 0.6 - d * 0.25
      + (through && m.role === 'FW' ? 160 : 0);
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

export function tryPass(world, carrier) {
  const target = passTarget(carrier, world, false);
  if (!target) return false;
  const angle = Math.atan2(target.y - carrier.y, target.x - carrier.x);
  const d = dist(carrier.x, carrier.y, target.x, target.y);
  const speed = Math.min(PASS_SPEED, 380 + d * 0.9);
  const tired = carrier.stamina < TIRED_BELOW ? 0.85 : 1;
  carrier.hasBall = false;
  world.ball.owner = null;
  kickBall(world.ball, angle, speed * tired, 0, carrier);
  world.stats.passes[carrier.team] += 1;
  world.receiver = target;
  world.receiverT = 0.9;
  audio.thump(0.7);
  return true;
}

export function tryThroughBall(world, carrier) {
  const target = passTarget(carrier, world, true);
  if (!target) return tryPass(world, carrier);
  const attackDir = carrier.team === 0 ? 1 : -1;
  // Lead the runner: aim 120px into space ahead of them.
  const tx = clamp(target.x + attackDir * 130, PITCH.x + 30, PITCH.x + PITCH.w - 30);
  const ty = clamp(target.y + (target.slotIndex % 2 === 0 ? -40 : 40), PITCH.y + 30, PITCH.y + PITCH.h - 30);
  const angle = Math.atan2(ty - carrier.y, tx - carrier.x);
  const d = dist(carrier.x, carrier.y, tx, ty);
  const tired = carrier.stamina < TIRED_BELOW ? 0.85 : 1;
  carrier.hasBall = false;
  world.ball.owner = null;
  kickBall(world.ball, angle, Math.min(THROUGH_SPEED, 420 + d * 0.9) * tired, 0, carrier);
  world.stats.passes[carrier.team] += 1;
  world.receiver = target;
  world.receiverT = 1.1;
  audio.thump(0.9);
  return true;
}

export function tryShoot(world, carrier, charge01) {
  const goalX = carrier.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  // Aim at the far corner from the carrier, with a little spread.
  const corner = carrier.y < goalY ? goalY + 30 : goalY - 30;
  const angle = Math.atan2(corner - carrier.y, goalX - carrier.x)
    + (world.rng() - 0.5) * 0.12;
  const tired = carrier.stamina < TIRED_BELOW ? 0.8 : 1;
  const power = SHOT_SPEED_MIN + (SHOT_SPEED_MAX - SHOT_SPEED_MIN) * charge01;
  carrier.hasBall = false;
  world.ball.owner = null;
  // A charged shot rises: vz lifts it, the wind then bends it more.
  kickBall(world.ball, angle, power * tired, 90 + charge01 * 260, carrier);
  world.stats.shots[carrier.team] += 1;
  audio.thump(1);
  return true;
}

export function tryTackle(world, defender) {
  const ball = world.ball;
  if (!ball.owner || ball.owner.team === defender.team) return false;
  if (defender.tackleCd > 0) return false;
  if (dist(defender.x, defender.y, ball.owner.x, ball.owner.y) > TACKLE_RADIUS + 14) return false;
  defender.tackleCd = TACKLE_COOLDOWN;
  const carrier = ball.owner;
  carrier.hasBall = false;
  ball.owner = defender;
  defender.hasBall = true;
  ball.x = defender.x;
  ball.y = defender.y;
  world.stats.tackles[defender.team] += 1;
  audio.thump(0.5);
  return true;
}

export function tryKeeperSave(world, keeper) {
  const ball = world.ball;
  if (ball.owner || ball.z > 26) return false;
  if (dist(keeper.x, keeper.y, ball.x, ball.y) > PLAYER_R + BALL_R + 16) return false;
  // Parry: the ball pops loose in a random direction away from goal.
  const away = keeper.team === 0 ? 0 : Math.PI;
  const angle = away + (world.rng() - 0.5) * 1.2;
  kickBall(ball, angle, 300 + world.rng() * 160, 60, keeper);
  keeper.flash = 0.3;
  audio.thump(0.8);
  return true;
}

// --- goals, clock, wind ----------------------------------------------------

function onGoal(world, scoringTeam) {
  const scorer = world.ball.lastTouch;
  world.score[scoringTeam] += 1;
  const scorerName = scorer ? scorer.name : 'Unknown';
  const minute = Math.floor(world.clock); // minutes within the current half
  const club = scoringTeam === 0 ? world.home : world.away;
  world.goalBanner = { text: 'GOAL!', scorer: scorerName, club: club.name, team: scoringTeam, t: 0 };
  world.feed.push(`GOAL! ${scorerName} (${club.short}) ${minute}'`);
  world.crowdWave = 1;
  world.events.push(`goal team=${scoringTeam} scorer=${scorerName} ${world.score[0]}-${world.score[1]}`);
  spawnConfetti(world, scoringTeam);
  audio.goalRoar();
  world.phase = PHASE.GOAL;
  world.phaseT = 0;
  world.kickoffTeam = 1 - scoringTeam;
}

function spawnConfetti(world, team) {
  const goalX = team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  const colors = ['#ff7a1a', '#38bdf8', '#fbbf24', '#f4f7f2', '#a855f7'];
  for (let i = 0; i < 90; i++) {
    world.confetti.push({
      x: goalX + (world.rng() - 0.5) * 120,
      y: goalY + (world.rng() - 0.5) * 160,
      vx: (world.rng() - 0.5) * 260,
      vy: -60 - world.rng() * 220,
      color: colors[i % colors.length],
      size: 3 + world.rng() * 5,
      rot: world.rng() * Math.PI,
      vr: (world.rng() - 0.5) * 8,
      t: 0,
    });
  }
}

function changeWind(world) {
  const w = world.wind;
  w.angle = w.angle + (world.rng() - 0.5) * 1.6;
  w.strength = clamp(w.strength + (world.rng() - 0.5) * 0.5, 0.1, 1);
  w.timer = WIND_CHANGE_SECONDS;
  world.windHistory.push({ angle: w.angle, strength: w.strength });
  audio.windRush(w.strength);
  world.events.push(`wind angle=${w.angle.toFixed(2)} strength=${w.strength.toFixed(2)}`);
}

function endHalf(world) {
  audio.whistle(true);
  if (world.half === 1) {
    world.phase = PHASE.HALF;
    world.phaseT = 0;
    world.half = 2;
    world.clock = 0;
    world.kickoffTeam = 1;
  } else {
    world.phase = PHASE.FULL;
    world.phaseT = 0;
    world.events.push(`fulltime ${world.score[0]}-${world.score[1]}`);
  }
}

// --- main step ---------------------------------------------------------------

export function stepWorld(world, dt, human) {
  // human: { move: {x,y}|null, sprint, pass, through, shoot, charge, switchPlayer }
  if (world.phase === PHASE.PLAY) {
    world.clock += dt;
    world.phaseT += dt;
    if (world.clock >= HALF_SECONDS) { endHalf(world); return; }
    world.wind.timer -= dt;
    if (world.wind.timer <= 0) changeWind(world);
    if (world.crowdWave > 0) world.crowdWave = Math.max(0, world.crowdWave - dt * 0.5);
  } else if (world.phase === PHASE.GOAL) {
    world.phaseT += dt;
    if (world.goalBanner) world.goalBanner.t += dt;
    if (world.crowdWave > 0) world.crowdWave = Math.max(0, world.crowdWave - dt * 0.4);
    if (world.phaseT > 2.6) {
      resetKickoff(world);
      world.phase = PHASE.COUNTDOWN;
      world.phaseT = 0;
    }
  } else if (world.phase === PHASE.COUNTDOWN) {
    world.phaseT += dt;
    if (world.phaseT > 1.6) {
      world.phase = PHASE.PLAY;
      world.phaseT = 0;
      audio.whistle(false);
    }
  } else {
    world.phaseT += dt;
  }

  // Confetti always falls.
  for (const c of world.confetti) {
    c.t += dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 320 * dt;
    c.rot += c.vr * dt;
  }
  world.confetti = world.confetti.filter((c) => c.t < 2.4 && c.y < 820);

  if (world.phase !== PHASE.PLAY) return;

  // --- human control (team 0) ---
  const ctrl = world.controlled;
  if (human && ctrl && world.phase === PHASE.PLAY) {
    if (human.switchPlayer) {
      const mates = world.players.filter((p) => p.team === 0 && p.role !== 'GK');
      const next = nearestPlayer(mates, world.ball.x, world.ball.y, ctrl);
      if (next) world.controlled = next;
    }
    const isCarrier = world.ball.owner === ctrl;
    if (human.move) {
      const sprint = human.sprint && ctrl.stamina > 0 && (isCarrier || !world.ball.owner || world.ball.owner.team !== 0);
      const speed = sprint ? SPRINT_SPEED : JOG_SPEED;
      movePlayer(ctrl, human.move.x, human.move.y, speed, dt);
      if (sprint) ctrl.stamina = Math.max(0, ctrl.stamina - SPRINT_DRAIN * dt);
      else ctrl.stamina = Math.min(100, ctrl.stamina + STAMINA_RECOVER * dt);
    } else {
      ctrl.stamina = Math.min(100, ctrl.stamina + STAMINA_RECOVER * dt);
    }
    if (isCarrier) {
      if (human.pass) tryPass(world, ctrl);
      else if (human.through) tryThroughBall(world, ctrl);
      else if (human.shoot) {
        const charge = clamp(world.charge / SHOT_CHARGE_SECONDS, 0, 1);
        tryShoot(world, ctrl, charge);
        world.charge = 0;
        world.charging = false;
      }
      if (human.charging) {
        world.charging = true;
        world.charge = Math.min(SHOT_CHARGE_SECONDS, world.charge + dt);
      } else if (!human.shoot) {
        world.charging = false;
        world.charge = 0;
      }
    }
    // Auto-switch control to the teammate nearest the ball when defending.
    if (!world.ball.owner && world.ball.x < PITCH.x + PITCH.w * 0.6) {
      const mates = world.players.filter((p) => p.team === 0 && p.role !== 'GK');
      const near = nearestPlayer(mates, world.ball.x, world.ball.y);
      if (near && near !== ctrl && dist(near.x, near.y, world.ball.x, world.ball.y) < 130) {
        world.controlled = near;
      }
    }
  }

  // --- AI for everyone else ---
  for (const p of world.players) {
    if (p === world.controlled) continue;
    if (p.role === 'GK') {
      // AI goalkeeper always; the human never controls a keeper.
      const { thinkGoalkeeper } = aiFns;
      thinkGoalkeeper(p, worldWithActions(world), dt);
    } else {
      const { thinkOutfield } = aiFns;
      thinkOutfield(p, worldWithActions(world), dt);
    }
    if (p.tackleCd > 0) p.tackleCd -= dt;
    if (p.flash > 0) p.flash -= dt;
    if (p !== world.ball.owner) {
      p.stamina = Math.min(100, p.stamina + STAMINA_RECOVER * 0.6 * dt);
    }
  }

  // --- ball ---
  const hadOwner = world.ball.owner;
  stepBall(world.ball, world.wind, dt);
  const goal = clampToPitch(world.ball);
  if (goal === 'goal-left' && world.phase === PHASE.PLAY) onGoal(world, 1);
  else if (goal === 'goal-right' && world.phase === PHASE.PLAY) onGoal(world, 0);

  // Loose-ball pickup: nearest player within reach takes it.
  if (!world.ball.owner && world.ball.z < 12 && Math.hypot(world.ball.vx, world.ball.vy) < 420) {
    const near = nearestPlayer(world.players, world.ball.x, world.ball.y);
    if (near && dist(near.x, near.y, world.ball.x, world.ball.y) < PLAYER_R + BALL_R + 4) {
      world.players.forEach((p) => { p.hasBall = false; });
      world.ball.owner = near;
      near.hasBall = true;
      if (world.receiver === near && world.receiverT > 0) {
        world.stats.passesDone[near.team] += 1;
      }
      world.receiver = null;
      audio.thump(0.25);
    }
  }
  if (world.receiverT > 0) world.receiverT -= dt;

  // Possession clock.
  if (world.ball.owner) world.stats.possession[world.ball.owner.team] += dt;

  // Keep the controlled player sensible after a tackle swaps the ball.
  if (hadOwner && hadOwner.team === 0 && world.ball.owner && world.ball.owner.team === 0
    && world.controlled !== world.ball.owner && world.ball.owner.role !== 'GK') {
    world.controlled = world.ball.owner;
  }
}

// The AI modules call world.tryShoot / tryPass / tryTackle / tryKeeperSave;
// expose them on a thin wrapper so ai.js never imports world.js (no cycle).
let aiFns = null;
export function setAiFns(fns) { aiFns = fns; }

function worldWithActions(world) {
  return {
    ...world,
    tryShoot: (p, charge) => tryShoot(world, p, charge),
    tryPass: (p) => tryPass(world, p),
    tryTackle: (p) => tryTackle(world, p),
    tryKeeperSave: (p) => tryKeeperSave(world, p),
  };
}
