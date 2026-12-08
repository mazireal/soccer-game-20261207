// Player ratings: every outfield player and goalkeeper carries PAC / SHO / PAS / DEF.
// One job: the numbers that make players play differently, and the factors the
// rest of the game multiplies into speed, shots, passes and goalkeeping.
// Ratings are 40..95; OVR is the headline number the menus and receipts show.
export const RATINGS = {
  home: [
    { name: 'Arman',   pac: 62, sho: 40, pas: 68, def: 82, ovr: 72 }, // #1 GK
    { name: 'Kian',    pac: 84, sho: 74, pas: 78, def: 70, ovr: 78 }, // #2
    { name: 'Soroush', pac: 78, sho: 72, pas: 84, def: 74, ovr: 79 }, // #3
    { name: 'Mehrab',  pac: 88, sho: 90, pas: 76, def: 62, ovr: 84 }, // #4 star striker
    { name: 'Nima',    pac: 82, sho: 78, pas: 80, def: 68, ovr: 80 }, // #5
  ],
  away: [
    { name: 'Dariush', pac: 60, sho: 38, pas: 64, def: 84, ovr: 73 }, // #1 GK
    { name: 'Babak',   pac: 80, sho: 70, pas: 76, def: 76, ovr: 77 }, // #2
    { name: 'Farhad',  pac: 76, sho: 82, pas: 72, def: 66, ovr: 78 }, // #3
    { name: 'Pejman',  pac: 86, sho: 85, pas: 70, def: 60, ovr: 81 }, // #4 star striker
    { name: 'Saman',   pac: 79, sho: 74, pas: 82, def: 72, ovr: 79 }, // #5
  ],
};

// How fast a player runs: pace 60 runs near the base speed, pace 92 runs ~7% quicker.
export function paceFactor(player) {
  if (!player.rating) return 1;
  return 0.90 + player.rating.pac * 0.0018;
}

// How hard a player strikes the ball: a 90 shooter hits ~8% harder than the base.
export function shotFactor(player) {
  if (!player.rating) return 1;
  return 0.90 + player.rating.sho * 0.002;
}

// How clean a pass comes off the boot: better passers spray the ball less.
export function passFactor(player) {
  if (!player.rating) return 1;
  return 1.25 - player.rating.pas * 0.005;
}

// How far a goalkeeper dives: a top keeper covers more of the goal.
export function gkFactor(player) {
  if (!player.rating) return 1;
  return 0.85 + player.rating.def * 0.002;
}

// One-line card for a player, for menus and receipts: "Mehrab · 84".
export function ratingCard(player) {
  if (!player.rating) return player.name;
  return `${player.name} · ${player.rating.ovr}`;
}

// The home XI as a single line for the menu: "Mehrab 84 · Kian 81 · ...".
export function xiLine(players, team) {
  return players
    .filter((p) => p.team === team && p.role === 'out')
    .sort((a, b) => (b.rating?.ovr ?? 0) - (a.rating?.ovr ?? 0))
    .map((p) => `${p.name} ${p.rating?.ovr ?? ''}`)
    .join('  ·  ');
}
