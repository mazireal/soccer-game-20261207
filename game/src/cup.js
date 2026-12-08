// The Caspian Cup: a four-team knockout around the match itself.
// One job: the bracket, the teams in it, and moving a cup run from the
// semi-final to the final. The user always plays Shomal Stars; the semi-final
// is against Alborz Eagles, and the final is against the winner of the other
// semi, Gorgan Greens, who beat Sari Sailors 2–1.
import { TEAMS } from './config.js';

export const CUP_TEAMS = {
  gorgan: {
    key: 'gorgan',
    name: 'Gorgan Greens',
    short: 'GORGAN',
    city: 'Gorgan, Golestan',
    kit: '#2f9e44',
    kitTrim: '#ffffff',
    shorts: '#12351c',
    number: '#ffffff',
    names: ['Reza', 'Hossein', 'Milad', 'Omid', 'Saeed'],
  },
  sari: {
    key: 'sari',
    name: 'Sari Sailors',
    short: 'SARI',
    city: 'Sari, Mazandaran',
    kit: '#f28c28',
    kitTrim: '#12275e',
    shorts: '#3a2200',
    number: '#ffffff',
    names: ['Vahid', 'Amin', 'Javad', 'Navid', 'Behnam'],
  },
};

// The other semi-final, already played: Gorgan beat Sari 2–1.
export const OTHER_SEMI = 'Gorgan Greens 2–1 Sari Sailors';

// A fresh cup run starts in the semi-final, against Alborz Eagles.
export function makeCup() {
  return {
    stage: 'semi',       // 'semi' | 'final' | 'won' | 'out'
    opponent: 'away',    // the away team's key: 'away' (Alborz) or 'gorgan'
    otherSemi: OTHER_SEMI,
  };
}

// Put a cup opponent onto the pitch: the away side wears their kit and
// answers to their names. 'away' is the default Alborz Eagles, so it is a no-op.
export function applyOpponent(match, key) {
  if (key === 'away') return;
  const opp = CUP_TEAMS[key];
  if (!opp) return;
  Object.assign(TEAMS.away, {
    name: opp.name,
    short: opp.short,
    city: opp.city,
    kit: opp.kit,
    kitTrim: opp.kitTrim,
    shorts: opp.shorts,
    number: opp.number,
  });
  for (const p of match.players) {
    if (p.team === 'away') p.name = opp.names[p.number - 1] || p.name;
  }
}

// Restore the away side to Alborz Eagles after a cup run ends.
export function restoreAlborz(match) {
  Object.assign(TEAMS.away, {
    name: 'Alborz Eagles',
    short: 'ALBORZ',
    city: 'Ramsar, Mazandaran',
    kit: '#1d4fd7',
    kitTrim: '#ffd23f',
    shorts: '#12275e',
    number: '#ffffff',
  });
  const names = ['Dariush', 'Babak', 'Farhad', 'Pejman', 'Saman'];
  for (const p of match.players) {
    if (p.team === 'away') p.name = names[p.number - 1];
  }
}

// Move the cup on after a match: `won` is whether Shomal Stars went through.
// Returns the line the full-time receipt shows about the cup.
export function advanceCup(match, won) {
  const cup = match.cup;
  if (!cup) return '';
  if (cup.stage === 'semi') {
    if (won) {
      cup.stage = 'final';
      cup.opponent = 'gorgan';
      applyOpponent(match, 'gorgan');
      return 'Through to the CUP FINAL — Gorgan Greens await.';
    }
    cup.stage = 'out';
    return 'Cup run over — Alborz Eagles go through to the final.';
  }
  if (cup.stage === 'final') {
    if (won) {
      cup.stage = 'won';
      return 'CUP CHAMPIONS! Shomal Stars lift the Caspian Cup!';
    }
    cup.stage = 'out';
    return 'Beaten in the final — Gorgan Greens lift the cup.';
  }
  return '';
}

// The bracket as lines for the menu panel.
export function bracketLines(cup) {
  const lines = [
    'CASPIAN CUP — 4 TEAMS',
    'SF1  Shomal Stars vs Alborz Eagles',
    `SF2  ${OTHER_SEMI}`,
  ];
  if (!cup) {
    lines.push('Final  Winner SF1 vs Gorgan Greens');
    return lines;
  }
  if (cup.stage === 'semi') lines.push('Final  Winner SF1 vs Gorgan Greens');
  else if (cup.stage === 'final') lines.push('FINAL  Shomal Stars vs Gorgan Greens');
  else if (cup.stage === 'won') lines.push('CHAMPIONS  Shomal Stars');
  else lines.push('Shomal Stars are out of the cup');
  return lines;
}

// The cup stage as a short label for the scoreboard.
export function cupStageLabel(cup) {
  if (!cup) return '';
  if (cup.stage === 'semi') return 'CUP SEMI-FINAL';
  if (cup.stage === 'final') return 'CUP FINAL';
  if (cup.stage === 'won') return 'CUP CHAMPIONS';
  return '';
}
