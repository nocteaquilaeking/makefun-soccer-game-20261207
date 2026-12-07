// config.js — every tunable number for WINDWARD DERBY in one place.
// Canvas is a fixed 1280x800 logical stage; the pitch sits inside the stands.
export const VIEW_W = 1280;
export const VIEW_H = 800;

// Pitch rectangle (top-down, goals on the left and right ends).
export const PITCH = { x: 90, y: 150, w: 1100, h: 560 };
export const GOAL = { half: 46, depth: 26 }; // goal mouth half-height, net depth
export const BALL_R = 9;

// Match: two 90-second halves; the clock shows match minutes (1s = 1').
export const HALF_SECONDS = 90;
export const WIND_CHANGE_SECONDS = 20;

// Players
export const PLAYER_R = 15;
export const JOG_SPEED = 235;
export const SPRINT_SPEED = 335;
export const GK_SPEED = 250;
export const STAMINA_MAX = 100;
export const SPRINT_DRAIN = 26; // stamina per second while sprinting
export const STAMINA_RECOVER = 13; // per second while jogging
export const TIRED_BELOW = 25; // under this, passes and shots lose power

// Ball physics
export const BALL_FRICTION = 0.92; // per-second velocity retention factor base
export const BALL_STOP = 6; // px/s below which the ball stops dead
export const PASS_SPEED = 560;
export const THROUGH_SPEED = 640;
export const SHOT_SPEED_MIN = 480;
export const SHOT_SPEED_MAX = 980;
export const SHOT_CHARGE_SECONDS = 0.9;
export const WIND_MAX_ACCEL = 150; // px/s^2 at full strength on a free ball

// AI
export const AI_PASS_RANGE = 430;
export const AI_SHOOT_RANGE = 300;
export const PRESS_RADIUS = 260;
export const TACKLE_RADIUS = 24;
export const TACKLE_COOLDOWN = 0.9;

// Palette: floodlit night derby.
export const COLORS = {
  pitchA: '#1e7a3c',
  pitchB: '#17632f',
  chalk: '#f4f7f2',
  line: 'rgba(244,247,242,0.92)',
  night: '#0b1526',
  standA: '#16233d',
  standB: '#1b2c4a',
  flood: '#fbbf24',
  ember: '#ff7a1a',
  ice: '#38bdf8',
  ball: '#f8fafc',
  gold: '#fbbf24',
};
