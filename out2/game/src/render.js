// render.js — every pixel of WINDWARD DERBY, drawn on one canvas 2D context.
// One palette: floodlit night derby — deep green pitch, chalk lines, ember
// orange vs ice blue kits, amber floodlights, roaring crowd in the stands.
import { BALL_R, COLORS, GOAL, PITCH, PLAYER_R, VIEW_H, VIEW_W } from './config.js';
import { PHASE } from './world.js';
import { mulberry32, clamp } from './random.js';
import { CLUBS } from './teams.js';

// Seeded crowd dots so the stands look the same every frame.
const crowdRng = mulberry32(77007);
const CROWD = [];
for (let i = 0; i < 520; i++) {
  const top = i % 2 === 0;
  CROWD.push({
    x: 40 + crowdRng() * (VIEW_W - 80),
    y: top ? 18 + crowdRng() * 96 : 736 + crowdRng() * 48,
    c: ['#f4f7f2', '#ffd166', '#38bdf8', '#ff7a1a', '#f472b6', '#a855f7'][i % 6],
    r: 2.2 + crowdRng() * 2.4,
    phase: crowdRng() * Math.PI * 2,
  });
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, world) {
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stands: two dark bands with a floodlight glow at each corner.
  for (const band of [{ y: 0, h: 138 }, { y: 724, h: 76 }]) {
    ctx.fillStyle = band.y === 0 ? COLORS.standA : COLORS.standB;
    ctx.fillRect(0, band.y, VIEW_W, band.h);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x < VIEW_W; x += 46) ctx.fillRect(x, band.y, 22, band.h);
  }
  // Crowd dots, with a Mexican wave sweeping when the crowd is roaring.
  const waveX = world.crowdWave > 0
    ? ((performance.now() / 900) % 2) * VIEW_W - 100
    : -9999;
  for (const dot of CROWD) {
    let lift = 0;
    if (world.crowdWave > 0) {
      const d = Math.abs(dot.x - waveX);
      if (d < 90) lift = -Math.sin((1 - d / 90) * Math.PI) * 10 * world.crowdWave;
    }
    ctx.fillStyle = dot.c;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y + lift, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floodlight glows in the four corners.
  for (const [fx, fy] of [[70, 60], [VIEW_W - 70, 60], [70, VIEW_H - 60], [VIEW_W - 70, VIEW_H - 60]]) {
    const g = ctx.createRadialGradient(fx, fy, 4, fx, fy, 120);
    g.addColorStop(0, 'rgba(251,191,36,0.55)');
    g.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - 120, fy - 120, 240, 240);
    ctx.fillStyle = COLORS.flood;
    ctx.fillRect(fx - 14, fy - 5, 28, 10);
  }
  // Title strip above the pitch.
  ctx.fillStyle = 'rgba(11,21,38,0.85)';
  ctx.fillRect(PITCH.x, 8, PITCH.w, 34);
  ctx.fillStyle = COLORS.flood;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ WINDWARD DERBY ★', VIEW_W / 2, 26);
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mown stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.pitchA : COLORS.pitchB;
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.chalk;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, penalty spots, corner arcs — both ends.
  for (const dir of [1, -1]) {
    const ex = dir === 1 ? x : x + w;
    const bx = dir === 1 ? x : x + w - 150;
    ctx.strokeRect(bx, y + h / 2 - 150, 150, 300);
    const sx = dir === 1 ? x : x + w - 62;
    ctx.strokeRect(sx, y + h / 2 - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(dir === 1 ? x + 96 : x + w - 96, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(dir === 1 ? x : x + w, cy, 18, dir === 1 ? (cy === y ? 0 : -Math.PI / 2) : (cy === y ? Math.PI / 2 : Math.PI), dir === 1 ? (cy === y ? Math.PI / 2 : 0) : (cy === y ? Math.PI : Math.PI / 2));
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? x : x + w;
    const nx = dir === 1 ? x - GOAL.depth : x + w;
    // Net.
    ctx.fillStyle = 'rgba(244,247,242,0.16)';
    ctx.fillRect(Math.min(gx, nx), cy - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.strokeStyle = 'rgba(244,247,242,0.5)';
    ctx.lineWidth = 1;
    for (let i = -GOAL.half; i <= GOAL.half; i += 12) {
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, nx), cy + i);
      ctx.lineTo(Math.max(gx, nx), cy + i);
      ctx.stroke();
    }
    // Posts + crossbar.
    ctx.fillStyle = COLORS.chalk;
    ctx.fillRect(gx - 4, cy - GOAL.half - 4, 8, 8);
    ctx.fillRect(gx - 4, cy + GOAL.half - 4, 8, 8);
    ctx.fillRect(gx - 3, cy - GOAL.half, 6, GOAL.half * 2);
  }
}

function drawPlayers(ctx, world) {
  const ctrl = world.controlled;
  // Receiver indicator first (under the players).
  if (world.receiver && world.receiverT > 0) {
    const r = world.receiver;
    const pulse = 1 + Math.sin(performance.now() / 120) * 0.15;
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, (PLAYER_R + 10) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y - PLAYER_R - 22);
    ctx.lineTo(r.x - 7, r.y - PLAYER_R - 34);
    ctx.lineTo(r.x + 7, r.y - PLAYER_R - 34);
    ctx.closePath();
    ctx.fill();
  }
  for (const p of world.players) {
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 12, PLAYER_R * 0.9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit circle + trim ring.
    ctx.fillStyle = p.club.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.club.trim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER_R + 5), p.y + Math.sin(p.facing) * (PLAYER_R + 5));
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Controlled-player ring.
    if (p === ctrl && (world.phase === PHASE.PLAY || world.phase === PHASE.COUNTDOWN)) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Tackle flash.
    if (p.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stamina arc under a gassed player.
    if (p.stamina < 30) {
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 5, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  // Trail: fading dots bending with the wind.
  for (let i = 0; i < b.trail.length; i++) {
    const t = b.trail[i];
    const a = (i / b.trail.length) * 0.45;
    ctx.fillStyle = `rgba(248,250,252,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - (t.z || 0), 3 + (i / b.trail.length) * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const bx = b.x;
  const by = b.y - b.z;
  // Shadow shrinks as the ball rises.
  const shScale = clamp(1 - b.z / 160, 0.4, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + 8, BALL_R * shScale, 4 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ball: white with pentagon dots, spinning.
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(bx, by, 3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const a = b.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * 6.5, by + Math.sin(a) * 6.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConfetti(ctx, world) {
  for (const c of world.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

function minuteLabel(world) {
  // Minutes within the current half (0–90'), like a real match clock.
  const minute = Math.floor(world.clock);
  const half = world.half === 1 ? '1ST HALF' : '2ND HALF';
  return `${minute}'  ${half}`;
}

function drawHud(ctx, world) {
  // Scoreboard panel, top centre over the pitch.
  const bw = 430;
  const bx = (VIEW_W - bw) / 2;
  ctx.fillStyle = 'rgba(11,21,38,0.92)';
  rr(ctx, bx, 46, bw, 62, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.flood;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = world.home.color;
  ctx.fillText(world.home.short, bx + 78, 72);
  ctx.fillStyle = '#f4f7f2';
  ctx.fillText(`${world.score[0]} — ${world.score[1]}`, bx + bw / 2, 72);
  ctx.fillStyle = world.away.color;
  ctx.fillText(world.away.short, bx + bw - 78, 72);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(minuteLabel(world), bx + bw / 2, 96);
  // Wind gauge, top right.
  const gx = VIEW_W - 218;
  const gy = 46;
  ctx.fillStyle = 'rgba(11,21,38,0.92)';
  rr(ctx, gx, gy, 196, 62, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(251,191,36,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WIND', gx + 12, gy + 16);
  // Arrow pointing where the wind blows.
  const ax = gx + 34;
  const ay = gy + 38;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(world.wind.angle);
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(14, 0);
  ctx.lineTo(8, -6);
  ctx.moveTo(14, 0);
  ctx.lineTo(8, 6);
  ctx.stroke();
  ctx.restore();
  // Strength bars.
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < Math.round(world.wind.strength * 5) ? COLORS.gold : 'rgba(255,255,255,0.18)';
    ctx.fillRect(gx + 62 + i * 20, gy + 44 - (i + 1) * 4, 14, (i + 1) * 4);
  }
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(world.wind.strength < 0.35 ? 'Breeze' : world.wind.strength < 0.7 ? 'Gale' : 'Storm', gx + 62, gy + 16);
  // Scorer feed, bottom left (newest last, stacked from the bottom).
  const feedLines = world.feed.slice(-3);
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px system-ui, sans-serif';
  feedLines.forEach((line, i) => {
    const fy = 726 + i * 20;
    ctx.fillStyle = 'rgba(11,21,38,0.75)';
    const w = ctx.measureText(line).width + 16;
    rr(ctx, 12, fy - 14, w, 20, 5);
    ctx.fill();
    ctx.fillStyle = '#f4f7f2';
    ctx.fillText(line, 20, fy);
  });
  // Controlled player stamina + shot charge, bottom centre.
  const ctrl = world.controlled;
  if (ctrl && world.phase === PHASE.PLAY) {
    const sx = VIEW_W / 2 - 150;
    const sy = VIEW_H - 46;
    ctx.fillStyle = 'rgba(11,21,38,0.85)';
    rr(ctx, sx, sy, 300, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${ctrl.name}  #${ctrl.number}`, sx + 10, sy + 12);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    rr(ctx, sx + 10, sy + 20, 180, 8, 4);
    ctx.fill();
    ctx.fillStyle = ctrl.stamina < 30 ? '#f87171' : '#4ade80';
    rr(ctx, sx + 10, sy + 20, 180 * (ctrl.stamina / 100), 8, 4);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('STAMINA', sx + 196, sy + 12);
    if (world.charging) {
      ctx.fillStyle = '#fbbf24';
      rr(ctx, sx + 10, sy - 10, 280 * clamp(world.charge / 0.9, 0, 1), 5, 3);
      ctx.fill();
      ctx.fillStyle = COLORS.gold;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('SHOT POWER', sx + 10, sy - 14);
    }
  }
  // Controls hint, bottom right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(244,247,242,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Arrows/WASD move · X pass · C through-ball · V hold to shoot', VIEW_W - 16, VIEW_H - 32);
  ctx.fillText('Shift sprint · Space switch · P pause · M mute', VIEW_W - 16, VIEW_H - 14);
}

function drawGoalBanner(ctx, world) {
  const b = world.goalBanner;
  if (!b) return;
  const t = b.t;
  const scale = t < 0.25 ? 0.6 + (t / 0.25) * 0.4 : 1;
  ctx.save();
  ctx.translate(VIEW_W / 2, 330);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(1.2 - t * 0.25, 0, 1);
  ctx.fillStyle = 'rgba(11,21,38,0.88)';
  rr(ctx, -260, -58, 520, 116, 16);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('GOAL!', 0, -6);
  ctx.fillStyle = '#f4f7f2';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`${b.scorer}  ·  ${b.club}`, 0, 32);
  ctx.restore();
}

function drawCenterPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(11,21,38,0.92)';
  rr(ctx, VIEW_W / 2 - 300, 200, 600, 380, 18);
  ctx.fill();
  ctx.strokeStyle = accent || COLORS.flood;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(title, VIEW_W / 2, 258);
  ctx.fillStyle = '#f4f7f2';
  ctx.font = '20px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 310 + i * 34));
}

function drawTitle(ctx, world, ui) {
  drawStands(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  // Dim the scene behind the title.
  ctx.fillStyle = 'rgba(11,21,38,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('WINDWARD DERBY', VIEW_W / 2, 108);
  ctx.fillStyle = '#f4f7f2';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('5-a-side football where the gale bends every pass', VIEW_W / 2, 146);
  // Club select: 8 cards in two rows.
  const cw = 270;
  const ch = 86;
  const gap = 16;
  const x0 = (VIEW_W - (cw * 4 + gap * 3)) / 2;
  const y0 = 190;
  CLUBS.forEach((club, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = x0 + col * (cw + gap);
    const y = y0 + row * (ch + gap);
    const selected = world.selectedClub === i;
    ctx.fillStyle = selected ? 'rgba(251,191,36,0.22)' : 'rgba(255,255,255,0.06)';
    rr(ctx, x, y, cw, ch, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? COLORS.gold : club.color;
    ctx.lineWidth = selected ? 3 : 2;
    ctx.stroke();
    ctx.fillStyle = club.color;
    ctx.beginPath();
    ctx.arc(x + 28, y + 26, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b1526';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(String(i + 1), x + 28, y + 27);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4f7f2';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(club.name, x + 52, y + 30);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(club.line, x + 52, y + 52, cw - 62);
    ctx.textAlign = 'center';
    ui.clubCards[i] = { x, y, w: cw, h: ch };
  });
  // Kick-off button.
  const bx = VIEW_W / 2 - 150;
  const by = 452;
  ctx.fillStyle = COLORS.ember;
  rr(ctx, bx, by, 300, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('▶  KICK OFF', VIEW_W / 2, by + 29);
  ui.kickoff = { x: bx, y: by, w: 300, h: 56 };
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Pick your club (1–8 or click), then kick off. You captain the Ember Foxes by default.', VIEW_W / 2, 540);
  ctx.fillText('Arrows/WASD move · X pass · C through-ball · V shoot (hold to charge) · Shift sprint · Space switch', VIEW_W / 2, 566);
  ctx.fillText('The wind bends every pass and shot — watch the gauge, play with the gale.', VIEW_W / 2, 592);
}

function drawFullTime(ctx, world) {
  const s = world.stats;
  const homePoss = Math.round((s.possession[0] / Math.max(1, s.possession[0] + s.possession[1])) * 100);
  const result = world.score[0] > world.score[1]
    ? `${world.home.name} WIN THE DERBY!`
    : world.score[0] < world.score[1]
      ? `${world.away.name} WIN THE DERBY!`
      : 'A DERBY DRAW UNDER THE LIGHTS';
  drawCenterPanel(ctx, 'FULL TIME', [], COLORS.gold);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f7f2';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${world.home.short}  ${world.score[0]} — ${world.score[1]}  ${world.away.short}`, VIEW_W / 2, 300);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(result, VIEW_W / 2, 336);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '17px system-ui, sans-serif';
  const rows = [
    `Possession   ${homePoss}%  —  ${100 - homePoss}%`,
    `Shots   ${s.shots[0]}  —  ${s.shots[1]}`,
    `Passes   ${s.passesDone[0]}/${s.passes[0]}  —  ${s.passesDone[1]}/${s.passes[1]}`,
    `Tackles   ${s.tackles[0]}  —  ${s.tackles[1]}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW_W / 2, 378 + i * 26));
  ctx.fillStyle = '#f4f7f2';
  ctx.font = 'bold 15px system-ui, sans-serif';
  world.feed.slice(-4).forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 488 + i * 19));
  ctx.fillStyle = '#94a3b8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Press R to play again · Enter for a rematch', VIEW_W / 2, 566);
}

export function render(ctx, world, ui) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (world.phase === PHASE.TITLE) {
    drawTitle(ctx, world, ui);
    return;
  }
  drawStands(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  drawHud(ctx, world);
  if (world.phase === PHASE.GOAL) drawGoalBanner(ctx, world);
  if (world.phase === PHASE.COUNTDOWN) {
    const n = 3 - Math.floor(world.phaseT / 0.55);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(11,21,38,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 110px system-ui, sans-serif';
    ctx.fillText(n > 0 ? String(n) : 'KICK OFF!', VIEW_W / 2, VIEW_H / 2 + 20);
    ctx.fillStyle = '#f4f7f2';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(`${world.home.name} vs ${world.away.name}`, VIEW_W / 2, VIEW_H / 2 + 70);
  }
  if (world.phase === PHASE.HALF) {
    drawCenterPanel(ctx, 'HALF TIME', [
      `${world.home.short}  ${world.score[0]} — ${world.score[1]}  ${world.away.short}`,
      'The gale is shifting — second half kicks off soon.',
      'Press Enter to start the second half',
    ]);
  }
  if (world.phase === PHASE.FULL) drawFullTime(ctx, world);
  if (world.phase === PHASE.PAUSED) {
    ctx.fillStyle = 'rgba(11,21,38,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawCenterPanel(ctx, 'PAUSED', ['Press P to resume', 'M mute · R restart'], COLORS.ice);
  }
}
