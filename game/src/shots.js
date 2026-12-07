// Deterministic staged states for screenshots: ?shot=menu|cover|goal|fulltime&seed=N.
// One job: put the match in a fixed, photogenic state and raise window.shotReady.
// The game itself never reads these states during normal play.
import { PITCH, GOAL, HALF_MINUTES } from './config.js';
import { SCREENS } from './match.js';
import { mulberry32, range } from './random.js';

export function applyShot(match, name, seed = 7) {
  const random = mulberry32(seed * 1000 + 13);
  match.random = random;
  match.crowdExcitement = name === 'goal' ? 1 : name === 'cover' ? 0.55 : 0.15;

  if (name === 'menu') {
    match.screen = SCREENS.MENU;
    match.formationKey = 'attack';
    match.resetPositions('home');
    finish(match);
    return;
  }

  if (name === 'cover') {
    // Dense mid-match scene: 2–1, 67:23, ball travelling toward the box, both teams committed.
    match.screen = SCREENS.PLAY;
    match.half = 2;
    match.clock = 67 + 23 / 60 - HALF_MINUTES; // clock counts within the half
    match.score = { home: 2, away: 1 };
    match.stats.shots = { home: 9, away: 6 };
    match.stats.passes = { home: 74, away: 61 };
    match.stats.tackles = { home: 11, away: 9 };
    match.stats.goals = { home: 2, away: 1 };
    stageCoverPositions(match, random);
    // The shot is already away: a rising ball mid-flight toward the goal, trail showing.
    match.ball.x = 960;
    match.ball.y = 400;
    match.ball.vx = 680;
    match.ball.vy = -40;
    match.ball.z = 12;
    match.ball.vz = 80;
    match.shotCharge = 0.8;
    finish(match);
    return;
  }

  if (name === 'goal') {
    // The moment after a goal: 3–1, 78:12, scorer celebrating, crowd on its feet.
    match.screen = SCREENS.GOAL;
    match.half = 2;
    match.clock = 78 + 12 / 60 - HALF_MINUTES; // clock counts within the half
    match.score = { home: 3, away: 1 };
    match.stats.shots = { home: 12, away: 7 };
    match.stats.passes = { home: 88, away: 70 };
    match.stats.tackles = { home: 13, away: 10 };
    match.stats.goals = { home: 3, away: 1 };
    stageGoalPositions(match, random);
    const scorer = match.players.find((p) => p.team === 'home' && p.number === 4);
    match.lastScorer = scorer;
    match.goalBanner = { text: 'GOAL! SHOMAL 3–1', sub: `${scorer.name} scores for Shomal Stars`, timer: 999 };
    match.ball.x = PITCH.x + PITCH.w + GOAL.depth - 6;
    match.ball.y = PITCH.y + PITCH.h / 2 + 8;
    match.ball.vx = 0;
    match.ball.vy = 0;
    finish(match);
    return;
  }

  if (name === 'fulltime') {
    // The final whistle: 3–1, full stats grid and Man of the Match.
    match.screen = SCREENS.FULL;
    match.half = 2;
    match.clock = 45;
    match.score = { home: 3, away: 1 };
    match.stats = {
      goals: { home: 3, away: 1 },
      shots: { home: 14, away: 8 },
      passes: { home: 112, away: 87 },
      tackles: { home: 16, away: 12 },
      possession: { home: 58, away: 42 },
    };
    const motm = match.players.find((p) => p.team === 'home' && p.number === 4);
    match.fullTime = {
      winner: 'home',
      motm,
      result: 'Shomal Stars lift the Caspian Cup!',
    };
    match.resetPositions('home');
    finish(match);
    return;
  }

  // Unknown shot name: plain kick-off.
  match.screen = SCREENS.PLAY;
  match.resetPositions('home');
  finish(match);
}

function stageCoverPositions(match, random) {
  // Home pressing the box: carrier dribbling at the edge of the area, support around,
  // away defenders scrambling back, goalkeepers on their own lines. Positions are fixed by the seed.
  const spots = {
    home: [
      [0.03, 0.50], [0.74, 0.30], [0.72, 0.66], [0.62, 0.44], [0.55, 0.62],
    ],
    away: [
      [0.97, 0.50], [0.84, 0.38], [0.83, 0.62], [0.68, 0.52], [0.60, 0.30],
    ],
  };
  for (const p of match.players) {
    const [fx, fy] = spots[p.team][p.number - 1];
    p.x = PITCH.x + fx * PITCH.w + range(random, -8, 8);
    p.y = PITCH.y + fy * PITCH.h + range(random, -8, 8);
    p.face = p.team === 'home' ? 0 : Math.PI;
    p.hasBall = false;
    p.stamina = p.number === 4 && p.team === 'home' ? 42 : 55 + Math.floor(random() * 40);
  }
  const carrier = match.players.find((p) => p.team === 'home' && p.number === 4);
  carrier.hasBall = false; // the shot is already away; the ball flies free in the cover
  carrier.face = 0;
  match.carrier = null;
  match.controlled = carrier;
  match.ball.lastTouch = carrier;
}

function stageGoalPositions(match, random) {
  const spots = {
    home: [
      [0.04, 0.50], [0.88, 0.30], [0.86, 0.68], [0.78, 0.50], [0.70, 0.36],
    ],
    away: [
      [0.98, 0.50], [0.90, 0.42], [0.88, 0.60], [0.72, 0.50], [0.66, 0.70],
    ],
  };
  for (const p of match.players) {
    const [fx, fy] = spots[p.team][p.number - 1];
    p.x = PITCH.x + fx * PITCH.w + range(random, -6, 6);
    p.y = PITCH.y + fy * PITCH.h + range(random, -6, 6);
    p.face = p.team === 'home' ? -Math.PI / 2 : Math.PI;
    p.hasBall = false;
    p.stamina = 45 + Math.floor(random() * 50);
  }
  const scorer = match.players.find((p) => p.team === 'home' && p.number === 4);
  scorer.face = -Math.PI / 2; // arms-up celebration, facing the crowd
  match.carrier = null;
  match.controlled = scorer;
}

function finish(match) {
  // One still frame, then the flag the screenshot script waits on.
  requestAnimationFrame(() => {
    window.shotReady = true;
    document.title = 'shot-ready';
  });
}
