// Ball and player physics: movement, dribbling, kicks, tackles, goal-line rules.
// One job: move bodies and decide what the ball does; no AI, no rendering.
import { PITCH, GOAL, BALL_R, PLAYER_R, TUNING } from './config.js';
import { clamp, dist } from './random.js';

export function makeBall() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, z: 0, vz: 0, lastTouch: null };
}

export function makePlayer(team, number, role, x, y) {
  return {
    team, number, role, // 'gk' | 'out'
    x, y, vx: 0, vy: 0,
    face: team === 'home' ? 0 : Math.PI,
    stamina: 100,
    speed: 0,
    hasBall: false,
    tackleTimer: 0,
    shieldTimer: 0, // brief no-tackle window after receiving the ball
    diveTimer: 0,
    diveX: 0, diveY: 0,
    rating: null,   // PAC / SHO / PAS / DEF, set by the match from ratings.js
    goalsScored: 0,
    assists: 0,
    goalsAt: [],    // match minutes of this player's goals, e.g. ["23'", "78'"]
  };
}

// Move a player toward (tx, ty) at up to `speed` px/s; returns true when arrived.
export function moveToward(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 2) return true;
  const step = Math.min(d, speed * dt);
  p.x += ((tx - p.x) / d) * step;
  p.y += ((ty - p.y) / d) * step;
  p.face = Math.atan2(ty - p.y, tx - p.x);
  p.speed = step / Math.max(dt, 0.001);
  return false;
}

export function playerSpeedFactor(p) {
  const low = p.stamina < TUNING.staminaLow ? 0.72 + 0.28 * (p.stamina / TUNING.staminaLow) : 1;
  // Pace matters: a quick player runs a little faster than a slow one.
  const pace = p.rating ? 0.90 + p.rating.pac * 0.0018 : 1;
  return low * pace;
}

export function updateStamina(p, sprinting, dt) {
  if (sprinting && p.speed > 40) p.stamina = Math.max(0, p.stamina - TUNING.staminaSprintDrain * dt);
  else p.stamina = Math.min(100, p.stamina + TUNING.staminaRegen * dt);
}

export function kickBall(ball, angle, power, kicker) {
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.lastTouch = kicker;
}

// A shot can rise: z is the ball's height above the pitch; the renderer draws the
// shadow on the ground and the ball above it, so a rising shot reads at speed.
export function launchShot(ball, angle, power, charge) {
  kickBall(ball, angle, power, ball.lastTouch);
  ball.z = 1;
  ball.vz = 90 + 260 * charge; // px/s upward; gravity pulls it back down
}

// A free ball rolls, rises and falls. `opts` carries the weather: rain kills
// the roll (frictionMul > 1) and a sea wind pushes the ball sideways.
export function updateBall(ball, dt, opts = {}) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.pow(TUNING.ballFriction, dt * 60 * (opts.frictionMul || 1));
  ball.vx *= damp;
  ball.vy *= damp;
  if (opts.wind) ball.vx += opts.wind * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt; // gravity
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  // Top and bottom touchlines: the ball stays in play vertically only inside the pitch.
  if (ball.y < PITCH.y + BALL_R) { ball.y = PITCH.y + BALL_R; ball.vy = Math.abs(ball.vy) * 0.4; }
  if (ball.y > PITCH.y + PITCH.h - BALL_R) { ball.y = PITCH.y + PITCH.h - BALL_R; ball.vy = -Math.abs(ball.vy) * 0.4; }
}

// Where the ball is relative to the goals. Returns 'goal-home' | 'goal-away' |
// 'out-left' | 'out-right' | 'out-top' | 'out-bottom' | 'in'.
// The goal is checked FIRST, at the goal line itself: a ball that crosses the
// line inside the mouth is a goal, never a goal kick or a corner.
export function ballStatus(ball) {
  const inMouth = Math.abs(ball.y - (PITCH.y + PITCH.h / 2)) < GOAL.halfWidth;
  if (inMouth && ball.x < PITCH.x) return 'goal-away'; // into the left net
  if (inMouth && ball.x > PITCH.x + PITCH.w) return 'goal-home'; // into the right net
  if (ball.x < PITCH.x - BALL_R) return 'out-left';
  if (ball.x > PITCH.x + PITCH.w + BALL_R) return 'out-right';
  if (ball.y < PITCH.y - BALL_R) return 'out-top';
  if (ball.y > PITCH.y + PITCH.h + BALL_R) return 'out-bottom';
  return 'in';
}

export function keepPlayersInPitch(players) {
  for (const p of players) {
    p.x = clamp(p.x, PITCH.x - GOAL.depth, PITCH.x + PITCH.w + GOAL.depth);
    p.y = clamp(p.y, PITCH.y - 6, PITCH.y + PITCH.h + 6);
  }
}

// Nearest player of a team to a point, optionally excluding one player.
export function nearestPlayer(players, team, x, y, exclude = null) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team || p === exclude) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Tackle: a defender within range of the carrier can win the ball. A tackle is
// a gamble, not a guarantee: it can miss, and a fresh receiver is shielded
// briefly so a pass can be controlled before the next challenge.
export function tryTackle(defender, carrier, ball, dt) {
  defender.tackleTimer = Math.max(0, defender.tackleTimer - dt);
  if (defender.tackleTimer > 0) return false;
  if (!carrier || carrier.team === defender.team) return false;
  if (carrier.shieldTimer > 0) return false;
  if (dist(defender.x, defender.y, carrier.x, carrier.y) > TUNING.tackleRange + PLAYER_R) return false;
  defender.tackleTimer = TUNING.tackleCooldown;
  if (Math.random() > TUNING.tackleSuccess) return false;
  const angle = Math.atan2(ball.y - defender.y, ball.x - defender.x);
  kickBall(ball, angle, 260, defender);
  carrier.hasBall = false;
  return true;
}
