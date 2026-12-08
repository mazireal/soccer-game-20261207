// Team AI: formation shape, pressing, marking, dribbling, passing and goalkeeping.
// One job: decide where every non-controlled player runs and what the AI does with the ball.
import { PITCH, GOAL, FORMATIONS, TUNING, DIFFICULTY } from './config.js';
import { clamp, dist, angleTo } from './random.js';
import { kickBall, launchShot, playerSpeedFactor, updateStamina, moveToward, nearestPlayer } from './physics.js';
import { shotFactor, passFactor, gkFactor } from './ratings.js';
import { weatherFor } from './conditions.js';

function formationSlot(team, formationKey, index, ballX) {
  const slots = FORMATIONS[formationKey].slots[index];
  const attacking = team === 'home' ? ballX / PITCH.w : 1 - ballX / PITCH.w;
  // The whole shape leans toward the ball: up to 12% of the pitch forward when attacking.
  const lean = (attacking - 0.5) * 0.24;
  const fx = team === 'home' ? slots[0] + lean : 1 - slots[0] - lean;
  return {
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + slots[1] * PITCH.h,
  };
}

function goalTarget(team) {
  const gx = team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  return { x: gx, y: PITCH.y + PITCH.h / 2 };
}

function ownGoal(team) {
  const gx = team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  return { x: gx, y: PITCH.y + PITCH.h / 2 };
}

// The goalkeeper: hold the line, track the ball, dive at shots.
export function updateGoalkeeper(gk, ball, dt, difficulty) {
  const own = ownGoal(gk.team);
  const dir = gk.team === 'home' ? 1 : -1;
  const lineX = own.x + dir * 26;
  const targetY = clamp(ball.y, PITCH.y + PITCH.h / 2 - 70, PITCH.y + PITCH.h / 2 + 70);
  // A shot is coming when the ball is closing on this goal and will cross the
  // line soon — judged by time, not speed, so a rain-deadened ball still
  // draws a dive and a fast one does not arrive before the keeper moves.
  const closing = (gk.team === 'home' && ball.vx < 0) || (gk.team === 'away' && ball.vx > 0);
  const distToLine = gk.team === 'home' ? ball.x - PITCH.x : PITCH.x + PITCH.w - ball.x;
  const timeToLine = closing && Math.abs(ball.vx) > 60 ? distToLine / Math.abs(ball.vx) : Infinity;
  const incoming = closing && timeToLine < 0.9 && dist(gk.x, gk.y, ball.x, ball.y) < 340;
  if (gk.diveTimer > 0) {
    gk.diveTimer -= dt;
    gk.x += gk.diveX * dt;
    gk.y += gk.diveY * dt;
    return;
  }
  if (incoming && dist(gk.x, gk.y, ball.x, ball.y) < 260 * difficulty.gk + 120) {
    // Dive across the shot's path, along the line: the keeper stays on his
    // line while he dives, so a slow ball still meets him when it arrives.
    gk.diveTimer = 0.45;
    const t = clamp((ball.y - gk.y) / 120, -1, 1);
    gk.diveX = 0;
    gk.diveY = t * TUNING.gkDiveSpeed;
    return;
  }
  const speed = TUNING.playerSpeed * 0.8 * gkFactor(gk);
  moveToward(gk, lineX, targetY, speed, dt);
}

// One outfield AI player for a frame.
export function updateOutfieldAI(p, ctx, dt) {
  const { ball, players, carrier, difficulty, formationKey, controlled } = ctx;
  if (p === controlled) return;
  const team = p.team;
  const myGoal = goalTarget(team);
  const speed = TUNING.playerSpeed * playerSpeedFactor(p);
  updateStamina(p, false, dt);

  // I have the ball: dribble upfield, pass if pressed, shoot in range.
  if (p.hasBall) {
    const oppGoal = myGoal;
    const dGoal = dist(p.x, p.y, oppGoal.x, oppGoal.y);
    const presser = nearestPlayer(players, team === 'home' ? 'away' : 'home', p.x, p.y);
    const pressed = presser && dist(presser.x, presser.y, p.x, p.y) < 70;
    if (dGoal < difficulty.shootRange && Math.abs(p.y - (PITCH.y + PITCH.h / 2)) < 230) {
      const spread = weatherFor(ctx.weatherKey || 'clear').spread;
      const aim = angleTo(p.x, p.y, oppGoal.x + (team === 'home' ? 8 : -8), oppGoal.y + (Math.random() - 0.5) * (50 + spread));
      // A better shooter strikes it harder.
      launchShot(ball, aim, (TUNING.shotBase + 260) * shotFactor(p), 0.6);
      p.hasBall = false;
      ctx.onShot(team);
      return;
    }
    if (pressed && Math.random() < 0.5) {
      passToBestTeammate(p, players, ball, ctx);
      return;
    }
    // Dribble: toward goal, veering away from the nearest opponent.
    let tx = p.x + (team === 'home' ? 120 : -120);
    let ty = p.y + (oppGoal.y - p.y) * 0.25;
    if (presser) {
      const away = angleTo(presser.x, presser.y, p.x, p.y);
      tx += Math.cos(away) * 50;
      ty += Math.sin(away) * 50;
    }
    moveToward(p, clamp(tx, PITCH.x, PITCH.x + PITCH.w), clamp(ty, PITCH.y, PITCH.y + PITCH.h), speed, dt);
    return;
  }

  // My team has the ball: hold shape, push up, offer a passing lane.
  if (carrier && carrier.team === team) {
    const slot = formationSlot(team, formationKey, p.number - 1, ball.x);
    const supportX = slot.x + (team === 'home' ? 60 : -60);
    const supportY = slot.y + (carrier.y > PITCH.y + PITCH.h / 2 ? -40 : 40);
    moveToward(p, clamp(supportX, PITCH.x, PITCH.x + PITCH.w), clamp(supportY, PITCH.y, PITCH.y + PITCH.h), speed * 0.9, dt);
    return;
  }

  // Defending: the two nearest press the carrier, the rest fall back to shape.
  const pressers = players
    .filter((q) => q.team === team && q.role === 'out')
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))
    .slice(0, 2);
  if (pressers.includes(p) && carrier) {
    const pressSpeed = speed * (0.95 + 0.1 * difficulty.press);
    const tx = carrier.x + (team === 'home' ? 14 : -14);
    moveToward(p, tx, carrier.y, pressSpeed, dt);
    return;
  }
  const slot = formationSlot(team, formationKey, p.number - 1, ball.x);
  const backX = slot.x + (team === 'home' ? -50 : 50);
  moveToward(p, clamp(backX, PITCH.x, PITCH.x + PITCH.w), slot.y, speed * 0.85, dt);
}

// Pass to the teammate best aligned with the carrier's facing direction.
export function passToBestTeammate(passer, players, ball, ctx) {
  const teammates = players.filter((q) => q.team === passer.team && q !== passer && q.role === 'out');
  if (teammates.length === 0) return false;
  let best = null;
  let bestScore = -Infinity;
  for (const t of teammates) {
    const ang = angleTo(passer.x, passer.y, t.x, t.y);
    const facing = Math.cos(ang - passer.face);
    const d = dist(passer.x, passer.y, t.x, t.y);
    const forward = passer.team === 'home' ? (t.x - passer.x) / PITCH.w : (passer.x - t.x) / PITCH.w;
    const score = facing * 2 + forward * 1.5 - d / 600;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  if (!best) return false;
  // A better passer sprays the ball less.
  const error = ctx.difficulty.passError * passFactor(passer) * (passer.stamina < 30 ? 2 : 1);
  const lead = 0.35; // lead the receiver's run
  const tx = best.x + (best.x - passer.x) * lead * 0.3 + (Math.random() - 0.5) * 90 * error * 4;
  const ty = best.y + (Math.random() - 0.5) * 90 * error * 4;
  const ang = angleTo(passer.x, passer.y, tx, ty);
  const d = dist(passer.x, passer.y, tx, ty);
  kickBall(ball, ang, Math.min(TUNING.passSpeed, 300 + d * 0.9), passer);
  passer.hasBall = false;
  ctx.onPass(passer.team, true, passer);
  return true;
}
