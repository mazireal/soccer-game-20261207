// Penalty shootouts: a full-time draw is settled from the spot.
// One job: the shootout state machine — five rounds a side, then sudden death.
// The user takes Shomal's kicks by picking a corner; the keeper dives to a
// corner of his own, and a kick scores unless the keeper guessed the same
// corner and held it. Alborz's kicks resolve at once, against the user's keeper.
export const PENALTY_CORNERS = ['left', 'centre', 'right'];

export function makeShootout(random) {
  return {
    home: [],          // 'goal' | 'miss' per kick taken
    away: [],
    round: 1,          // 1..5, then 6+ for sudden death
    phase: 'user',     // 'user' | 'ai' | 'done'
    winner: null,      // 'home' | 'away' once decided
    message: 'Your kick — pick a corner.',
    random,
  };
}

function keeperDive(random) {
  const r = random();
  return r < 0.34 ? 'left' : r < 0.67 ? 'centre' : 'right';
}

// One kick at the goal: the keeper guesses a corner. A kick scores when the
// keeper went the wrong way, or when he guessed right but could not hold it.
export function takeKick(random, corner) {
  const dive = keeperDive(random);
  if (dive !== corner) return { scored: true, dive };
  return { scored: random() > 0.7, dive };
}

function scoreOf(kicks) {
  return kicks.filter((k) => k === 'goal').length;
}

function remaining(kicks, round) {
  return Math.max(0, 5 - round);
}

// After a round, is the shootout decided? Five rounds, then sudden death:
// in sudden death a round that ends with the scores apart ends it.
export function checkDecided(shootout) {
  const h = scoreOf(shootout.home);
  const a = scoreOf(shootout.away);
  const r = shootout.round;
  if (r <= 5) {
    if (h > a + remaining(shootout.away, r)) return 'home';
    if (a > h + remaining(shootout.home, r)) return 'away';
    if (r === 5 && h !== a) return h > a ? 'home' : 'away';
    return null;
  }
  if (shootout.home.length === shootout.away.length && h !== a) {
    return h > a ? 'home' : 'away';
  }
  return null;
}

// The user's kick, then Alborz's answer at once. Call only in phase 'user'.
export function userKick(shootout, corner) {
  if (shootout.phase !== 'user') return shootout;
  const mine = takeKick(shootout.random, corner);
  shootout.home.push(mine.scored ? 'goal' : 'miss');
  shootout.phase = 'ai';
  const theirs = takeKick(shootout.random, PENALTY_CORNERS[Math.floor(shootout.random() * 3)]);
  shootout.away.push(theirs.scored ? 'goal' : 'miss');
  const winner = checkDecided(shootout);
  if (winner) {
    shootout.phase = 'done';
    shootout.winner = winner;
    shootout.message = winner === 'home'
      ? 'Shomal win the shootout!'
      : 'Alborz win the shootout.';
  } else {
    shootout.round += 1;
    shootout.phase = 'user';
    shootout.message = shootout.round > 5
      ? `Sudden death, round ${shootout.round} — pick a corner.`
      : `Round ${shootout.round} of 5 — your kick, pick a corner.`;
  }
  return shootout;
}

export function shootoutScore(shootout) {
  return { home: scoreOf(shootout.home), away: scoreOf(shootout.away) };
}

// One line for the receipt: "Penalties 4–3".
export function shootoutLine(shootout) {
  if (!shootout) return '';
  const s = shootoutScore(shootout);
  return `Penalties ${s.home}–${s.away}`;
}

// The kick tally as marks: "● ● ✕ ●" for goals and misses.
export function tallyMarks(kicks) {
  return kicks.map((k) => (k === 'goal' ? '●' : '✕')).join('  ');
}
