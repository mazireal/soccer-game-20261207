// Caspian Cup configuration: pitch geometry, teams, formations, tactics and tuning.
// One job: every number the rest of the game reads, in one place.
export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// Pitch in world coordinates (the canvas draws it with a fixed offset).
export const PITCH = { x: 140, y: 90, w: 1000, h: 640 };
export const GOAL = { halfWidth: 62, depth: 26 }; // goal mouth half-width, net depth
export const BALL_R = 7;
export const PLAYER_R = 13;

// Match clock: one real second advances the match clock this many game-minutes.
export const CLOCK_RATE = 0.75; // 45 game-minutes per half = 60 real seconds
export const HALF_MINUTES = 45;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Shomal Stars',
    short: 'SHOMAL',
    city: 'Babolsar, Mazandaran',
    kit: '#d92626',      // deep Caspian red
    kitTrim: '#ffffff',
    shorts: '#ffffff',
    number: '#ffffff',
  },
  away: {
    key: 'away',
    name: 'Alborz Eagles',
    short: 'ALBORZ',
    city: 'Ramsar, Mazandaran',
    kit: '#1d4fd7',      // Alborz blue
    kitTrim: '#ffd23f',
    shorts: '#12275e',
    number: '#ffffff',
  },
};

// 5v5 formations: slots are [x, y] in fractions of the pitch (0..1), home attacks right.
export const FORMATIONS = {
  balanced: {
    name: '2-2 Balanced',
    blurb: 'Safe shape, quick counters.',
    slots: [[0.10, 0.50], [0.32, 0.28], [0.32, 0.72], [0.58, 0.30], [0.58, 0.70]],
  },
  attack: {
    name: '1-3 Attack',
    blurb: 'Flood the box, chase the game.',
    slots: [[0.10, 0.50], [0.42, 0.22], [0.45, 0.50], [0.42, 0.78], [0.62, 0.50]],
  },
  defence: {
    name: '3-1 Defence',
    blurb: 'Sit deep, hit on the break.',
    slots: [[0.10, 0.50], [0.30, 0.22], [0.30, 0.78], [0.34, 0.50], [0.55, 0.50]],
  },
  wide: {
    name: '2-1-1 Wide',
    blurb: 'Stretch them down the wings.',
    slots: [[0.10, 0.50], [0.30, 0.15], [0.30, 0.85], [0.55, 0.35], [0.55, 0.65]],
  },
  press: {
    name: 'High Press',
    blurb: 'Four up, win it high.',
    slots: [[0.10, 0.50], [0.48, 0.25], [0.48, 0.75], [0.55, 0.50], [0.66, 0.50]],
  },
  sweeper: {
    name: 'Sweeper',
    blurb: 'A spare man behind it all.',
    slots: [[0.10, 0.50], [0.22, 0.50], [0.38, 0.30], [0.38, 0.70], [0.52, 0.50]],
  },
};

export const DIFFICULTY = {
  amateur: { label: 'Amateur', press: 0.55, shootRange: 340, passError: 0.16, gk: 0.55 },
  pro: { label: 'Pro', press: 0.95, shootRange: 400, passError: 0.07, gk: 0.85 },
};

export const TUNING = {
  playerSpeed: 218,        // px/s at full stamina
  sprintMultiplier: 1.42,
  accel: 1500,
  friction: 0.86,          // per-frame ball damping factor at 60fps
  ballFriction: 0.985,
  kickPower: 640,
  passSpeed: 520,
  shotBase: 560,
  shotCharge: 420,         // extra speed at full charge
  dribbleDistance: 26,     // ball stays this far ahead of the carrier
  tackleRange: 24,
  tackleCooldown: 1.6,
  tackleSuccess: 0.55, // a tackle wins the ball a little over half the time
  receiveShield: 0.6,  // seconds a fresh receiver cannot be tackled
  staminaSprintDrain: 20,  // per second
  staminaRegen: 7,
  staminaLow: 30,          // below this, speed and passing suffer
  gkDiveSpeed: 430,
  crowdSize: 620,
};

export const STADIUM = 'Caspian Coast Stadium';
export const COMPETITION = 'Caspian Cup Final';
