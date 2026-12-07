// shots.js — deterministic staged states for the four screenshots.
// ?shot=play | pass | goal | end jumps the game straight into a frozen,
// readable moment so screenshots are identical every run. The live game
// never uses these paths; they only set up world state, then freeze it.
import { GOAL, PITCH } from './config.js';
import { PHASE, FORMATION_SPOTS, makeWorld, startMatch } from './world.js';
import { clampToPitch, kickBall } from './physics.js';
import { dist } from './random.js';

function placePlayers(world, positions) {
  // positions: array of [team, slotIndex, xFrac, yFrac]
  for (const [team, slot, fx, fy] of positions) {
    const p = world.players.find((q) => q.team === team && q.slotIndex === slot);
    if (!p) continue;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + fy * PITCH.h;
    p.facing = team === 0 ? 0 : Math.PI;
  }
}

function setScore(world, home, away, minute, half) {
  world.score = [home, away];
  world.half = half;
  world.clock = minute;
  world.phase = PHASE.PLAY;
  world.phaseT = 0;
}

function looseBall(world, x, y, vx, vy, trail) {
  world.ball.owner = null;
  world.ball.x = x;
  world.ball.y = y;
  world.ball.vx = vx;
  world.ball.vy = vy;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.players.forEach((p) => { p.hasBall = false; });
  world.ball.trail = trail || [];
}

// Mid-match cover: both goals, both kits, ball in play, scoreboard + clock.
export function stagePlay(world) {
  startMatch(world);
  setScore(world, 2, 1, 34, 1);
  world.wind = { angle: -0.5, strength: 0.62, timer: 14 };
  placePlayers(world, [
    [0, 0, 0.04, 0.5], [0, 1, 0.30, 0.22], [0, 2, 0.28, 0.78],
    [0, 3, 0.48, 0.55], [0, 4, 0.55, 0.38],
    [1, 0, 0.96, 0.5], [1, 1, 0.70, 0.24], [1, 2, 0.72, 0.76],
    [1, 3, 0.58, 0.62], [1, 4, 0.45, 0.30],
  ]);
  const carrier = world.players.find((p) => p.team === 0 && p.slotIndex === 3);
  world.ball.owner = carrier;
  carrier.hasBall = true;
  world.ball.x = carrier.x + 20;
  world.ball.y = carrier.y;
  world.ball.trail = [
    { x: carrier.x - 140, y: carrier.y + 26, z: 0 },
    { x: carrier.x - 100, y: carrier.y + 18, z: 0 },
    { x: carrier.x - 60, y: carrier.y + 10, z: 0 },
    { x: carrier.x - 25, y: carrier.y + 4, z: 0 },
  ];
  world.controlled = carrier;
  world.feed = ["GOAL! R. Ash (EMBER) 12'", "GOAL! K. Frost (ICE) 27'", "GOAL! T. Cole (EMBER) 31'"];
  world.frozen = true;
  return world;
}

// Through-ball into space: ball bending with the wind, receiver marked.
export function stagePass(world) {
  startMatch(world);
  setScore(world, 1, 1, 58, 2);
  world.wind = { angle: -0.9, strength: 0.85, timer: 9 };
  placePlayers(world, [
    [0, 0, 0.04, 0.5], [0, 1, 0.32, 0.26], [0, 2, 0.30, 0.74],
    [0, 3, 0.44, 0.58], [0, 4, 0.68, 0.34],
    [1, 0, 0.96, 0.5], [1, 1, 0.62, 0.30], [1, 2, 0.66, 0.72],
    [1, 3, 0.55, 0.45], [1, 4, 0.50, 0.60],
  ]);
  const passer = world.players.find((p) => p.team === 0 && p.slotIndex === 3);
  const runner = world.players.find((p) => p.team === 0 && p.slotIndex === 4);
  // Ball mid-flight toward the space ahead of the runner, trail arcing with wind.
  const bx = PITCH.x + 0.58 * PITCH.w;
  const by = PITCH.y + 0.40 * PITCH.h;
  looseBall(world, bx, by, 620, -40, [
    { x: passer.x + 10, y: passer.y - 4, z: 0 },
    { x: passer.x + 70, y: passer.y - 14, z: 0 },
    { x: passer.x + 130, y: passer.y - 30, z: 0 },
    { x: passer.x + 185, y: passer.y - 52, z: 0 },
    { x: bx - 40, y: by + 8, z: 0 },
  ]);
  world.ball.lastTouch = passer;
  world.receiver = runner;
  world.receiverT = 1.1;
  world.controlled = runner;
  world.feed = ["GOAL! R. Ash (EMBER) 12'", "GOAL! K. Frost (ICE) 41'"];
  world.frozen = true;
  return world;
}

// Goal moment: GOAL! banner, crowd wave, confetti, scorer feed.
export function stageGoal(world) {
  startMatch(world);
  setScore(world, 2, 1, 67, 2);
  world.wind = { angle: 0.4, strength: 0.45, timer: 11 };
  placePlayers(world, [
    [0, 0, 0.04, 0.5], [0, 1, 0.30, 0.24], [0, 2, 0.28, 0.76],
    [0, 3, 0.62, 0.55], [0, 4, 0.86, 0.47],
    [1, 0, 0.94, 0.42], [1, 1, 0.68, 0.28], [1, 2, 0.70, 0.74],
    [1, 3, 0.60, 0.50], [1, 4, 0.55, 0.62],
  ]);
  const scorer = world.players.find((p) => p.team === 0 && p.slotIndex === 4);
  world.ball.owner = null;
  world.ball.x = PITCH.x + PITCH.w + 6;
  world.ball.y = PITCH.y + PITCH.h / 2 - 8;
  world.ball.vx = 120;
  world.ball.vy = 0;
  world.ball.trail = [
    { x: PITCH.x + 0.78 * PITCH.w, y: PITCH.y + 0.52 * PITCH.h, z: 0 },
    { x: PITCH.x + 0.86 * PITCH.w, y: PITCH.y + 0.50 * PITCH.h, z: 0 },
    { x: PITCH.x + 0.93 * PITCH.w, y: PITCH.y + 0.48 * PITCH.h, z: 0 },
  ];
  world.ball.lastTouch = scorer;
  world.score = [2, 1];
  world.goalBanner = { text: 'GOAL!', scorer: scorer.name, club: world.home.name, team: 0, t: 0.4 };
  world.feed = ["GOAL! R. Ash (EMBER) 12'", "GOAL! K. Frost (ICE) 41'", `GOAL! ${scorer.name} (EMBER) 67'`];
  world.crowdWave = 1;
  world.phase = PHASE.GOAL;
  world.phaseT = 0.4;
  // Confetti burst at the right goal.
  const colors = ['#ff7a1a', '#38bdf8', '#fbbf24', '#f4f7f2', '#a855f7'];
  world.confetti = [];
  for (let i = 0; i < 90; i++) {
    world.confetti.push({
      x: PITCH.x + PITCH.w - 40 + (world.rng() - 0.5) * 160,
      y: PITCH.y + PITCH.h / 2 + (world.rng() - 0.5) * 180,
      vx: (world.rng() - 0.5) * 200,
      vy: -80 - world.rng() * 180,
      color: colors[i % colors.length],
      size: 3 + world.rng() * 5,
      rot: world.rng() * Math.PI,
      vr: (world.rng() - 0.5) * 8,
      t: 0.4,
    });
  }
  world.frozen = true;
  return world;
}

// Full-time: final score, scorers, match stats, result.
export function stageEnd(world) {
  startMatch(world);
  world.score = [3, 1];
  world.half = 2;
  world.clock = 90;
  world.feed = ["GOAL! R. Ash (EMBER) 12'", "GOAL! K. Frost (ICE) 41'", "GOAL! T. Cole (EMBER) 58'", "GOAL! R. Ash (EMBER) 79'"];
  world.stats = {
    possession: [96, 84],
    shots: [11, 6],
    passes: [74, 61],
    passesDone: [63, 47],
    tackles: [9, 12],
  };
  world.phase = PHASE.FULL;
  world.phaseT = 0;
  world.frozen = true;
  return world;
}

export function stageShot(kind) {
  const world = makeWorld('ember', 'ice');
  if (kind === 'pass') return stagePass(world);
  if (kind === 'goal') return stageGoal(world);
  if (kind === 'end') return stageEnd(world);
  return stagePlay(world);
}
