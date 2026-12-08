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
    // The menu shows the cup run picked and rain falling on the coast.
    match.setMode('cup');
    match.setWeather('rain');
    match.resetPositions('home');
    finish(match);
    return;
  }

  if (name === 'cover') {
    // Dense mid-match scene: 3–2, 81:04, rain on the pitch, a cup semi-final,
    // the ball travelling toward the box, both teams committed.
    match.screen = SCREENS.PLAY;
    match.setMode('cup');
    match.setWeather('rain');
    match.half = 2;
    match.clock = 81 + 4 / 60 - HALF_MINUTES; // clock counts within the half
    match.score = { home: 3, away: 2 };
    match.stats.shots = { home: 13, away: 9 };
    match.stats.passes = { home: 96, away: 74 };
    match.stats.tackles = { home: 14, away: 11 };
    match.stats.goals = { home: 3, away: 2 };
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
    // The moment after a goal: 3–2, 78:12, scorer celebrating, crowd on its feet.
    match.screen = SCREENS.GOAL;
    match.half = 2;
    match.clock = 78 + 12 / 60 - HALF_MINUTES; // clock counts within the half
    match.score = { home: 3, away: 2 };
    match.stats.shots = { home: 13, away: 8 };
    match.stats.passes = { home: 96, away: 74 };
    match.stats.tackles = { home: 14, away: 11 };
    match.stats.goals = { home: 3, away: 2 };
    stageGoalPositions(match, random);
    const scorer = match.players.find((p) => p.team === 'home' && p.number === 4);
    match.lastScorer = scorer;
    scorer.goalsScored = 2;
    scorer.goalsAt = ["23'", "78'"];
    const second = match.players.find((p) => p.team === 'home' && p.number === 2);
    second.goalsScored = 1;
    second.goalsAt = ["51'"];
    match.goalBanner = { text: 'GOAL! SHOMAL 3–2', sub: `${scorer.name} scores for Shomal Stars`, timer: 999 };
    match.ball.x = PITCH.x + PITCH.w + GOAL.depth - 6;
    match.ball.y = PITCH.y + PITCH.h / 2 + 8;
    match.ball.vx = 0;
    match.ball.vy = 0;
    finish(match);
    return;
  }

  if (name === 'fulltime') {
    // The final whistle of the cup final: 2–2 after 90 minutes, won 4–3 on
    // penalties — the full receipt: scorers, ratings, shootout, champions.
    match.screen = SCREENS.FULL;
    match.setMode('cup');
    match.cup = { stage: 'won', opponent: 'gorgan', otherSemi: 'Gorgan Greens 2–1 Sari Sailors' };
    match.half = 2;
    match.clock = 45;
    match.score = { home: 2, away: 2 };
    match.stats = {
      goals: { home: 2, away: 2 },
      shots: { home: 15, away: 9 },
      passes: { home: 118, away: 90 },
      tackles: { home: 17, away: 13 },
      possession: { home: 57, away: 43 },
    };
    const motm = match.players.find((p) => p.team === 'home' && p.number === 4);
    motm.goalsScored = 2;
    motm.goalsAt = ["34'", "71'"];
    const kian = match.players.find((p) => p.team === 'home' && p.number === 2);
    kian.goalsScored = 0;
    kian.assists = 1;
    const soroush = match.players.find((p) => p.team === 'home' && p.number === 3);
    soroush.assists = 1;
    const pejman = match.players.find((p) => p.team === 'away' && p.number === 4);
    pejman.goalsScored = 1;
    pejman.goalsAt = ["12'"];
    const farhad = match.players.find((p) => p.team === 'away' && p.number === 3);
    farhad.goalsScored = 1;
    farhad.goalsAt = ["66'"];
    match.fullTime = {
      winner: 'home',
      motm,
      result: 'Shomal Stars win 4–3 on penalties — CUP CHAMPIONS!',
      shootout: { home: 4, away: 3 },
      cupLine: 'CUP CHAMPIONS! Shomal Stars lift the Caspian Cup!',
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
