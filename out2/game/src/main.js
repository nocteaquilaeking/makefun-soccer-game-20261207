// main.js — game loop and wiring for WINDWARD DERBY.
// Owns the animation frame, reads the keyboard each tick, hands the human
// intent to the world, and renders. ?shot=play|pass|goal|end jumps straight
// into a frozen staged moment for screenshots.
import { VIEW_H, VIEW_W } from './config.js';
import { input } from './input.js';
import { audio } from './audio.js';
import { CLUBS } from './teams.js';
import { PHASE, makeWorld, setAiFns, startMatch, stepWorld } from './world.js';
import { thinkGoalkeeper, thinkOutfield } from './ai.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

setAiFns({ thinkOutfield, thinkGoalkeeper });

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
input.init(canvas);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let world = shot ? stageShot(shot) : makeWorld('ember', 'ice');

const ui = { clubCards: [], kickoff: null };
let pausedFrom = null;
let last = performance.now();

// Debug handle for headless play-tests: read-only view of the live world.
window.__derby = { get world() { return world; } };

function humanIntent() {
  const move = input.moveVector();
  return {
    move,
    sprint: input.sprinting(),
    charging: input.charging() && world.ball.owner === world.controlled,
    pass: input.pressed('KeyX'),
    through: input.pressed('KeyC'),
    shoot: !input.charging() && input.pressed('KeyV'),
    switchPlayer: input.pressed('Space'),
  };
}

function handleGlobalKeys() {
  if (input.pressed('KeyM')) {
    audio.ensure();
    const muted = audio.toggleMute();
    world.events.push(`mute=${muted}`);
  }
  if (input.pressed('KeyP') && (world.phase === PHASE.PLAY || world.phase === PHASE.PAUSED)) {
    if (world.phase === PHASE.PLAY) {
      pausedFrom = PHASE.PLAY;
      world.phase = PHASE.PAUSED;
    } else {
      world.phase = pausedFrom || PHASE.PLAY;
    }
  }
  if (input.pressed('KeyR') && (world.phase === PHASE.FULL || world.phase === PHASE.PAUSED)) {
    world = makeWorld(world.home.id, world.away.id);
    startMatch(world);
  }
  if (input.pressed('Enter')) {
    if (world.phase === PHASE.TITLE) {
      startMatch(world);
    } else if (world.phase === PHASE.HALF) {
      world.phase = PHASE.COUNTDOWN;
      world.phaseT = 0;
    } else if (world.phase === PHASE.FULL) {
      world = makeWorld(world.home.id, world.away.id);
      startMatch(world);
    }
  }
}

function handleTitleClicks() {
  // Club cards 1–8 by keyboard, or click.
  for (let i = 0; i < CLUBS.length; i++) {
    if (input.pressed(`Digit${i + 1}`) || input.pressed(`Numpad${i + 1}`)) {
      world.selectedClub = i;
      const club = CLUBS[i];
      world.home = club;
      world = makeWorld(club.id, world.away.id);
      world.selectedClub = i;
    }
  }
  const card = ui.clubCards[world.selectedClub];
  for (let i = 0; i < ui.clubCards.length; i++) {
    const c = ui.clubCards[i];
    if (c && input.clickInside(c.x, c.y, c.w, c.h)) {
      world.selectedClub = i;
      const club = CLUBS[i];
      world = makeWorld(club.id, world.away.id);
      world.selectedClub = i;
    }
  }
  if (ui.kickoff && input.clickInside(ui.kickoff.x, ui.kickoff.y, ui.kickoff.w, ui.kickoff.h)) {
    startMatch(world);
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // AudioContext may only start after a user gesture; try then, never before.
  if (input.anyActivity()) audio.ensure();

  handleGlobalKeys();
  if (world.phase === PHASE.TITLE) handleTitleClicks();

  if (world.frozen) {
    // Staged screenshot state: render exactly as set up, never advance.
  } else if (world.phase === PHASE.PLAY) {
    stepWorld(world, dt, humanIntent());
  } else if (world.phase === PHASE.COUNTDOWN || world.phase === PHASE.GOAL || world.phase === PHASE.HALF) {
    stepWorld(world, dt, null);
  }

  render(ctx, world, ui);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
