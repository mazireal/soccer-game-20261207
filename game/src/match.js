// Match state: clock, score, halves, set pieces, stats, crowd and the controlled player.
// One job: own the match and turn input + AI into the next state every frame.
import {
  PITCH, GOAL, BALL_R, PLAYER_R, TEAMS, FORMATIONS, DIFFICULTY,
  CLOCK_RATE, HALF_MINUTES, TUNING, STADIUM, COMPETITION,
} from './config.js';
import { clamp, dist, angleTo, mulberry32, range } from './random.js';
import {
  makeBall, makePlayer, moveToward, playerSpeedFactor, updateStamina,
  kickBall, launchShot, updateBall, ballStatus, keepPlayersInPitch,
  nearestPlayer, tryTackle,
} from './physics.js';
import { updateGoalkeeper, updateOutfieldAI, passToBestTeammate } from './ai.js';
import { SoundBank } from './audio.js';
import { RATINGS, shotFactor } from './ratings.js';
import { weatherFor } from './conditions.js';
import { makeCup, applyOpponent, restoreAlborz, advanceCup, cupStageLabel } from './cup.js';
import { makeShootout, userKick, shootoutScore } from './shootout.js';

export const SCREENS = { MENU: 'menu', PLAY: 'play', GOAL: 'goal', HALF: 'half', FULL: 'full', PAUSED: 'paused', SHOOTOUT: 'shootout' };

const PLAYER_NAMES = {
  home: ['Arman', 'Kian', 'Soroush', 'Mehrab', 'Nima'],
  away: ['Dariush', 'Babak', 'Farhad', 'Pejman', 'Saman'],
};

export class Match {
  constructor(seed = 7) {
    this.seed = seed;
    this.random = mulberry32(seed);
    this.sounds = new SoundBank();
    this.screen = SCREENS.MENU;
    this.difficultyKey = 'amateur';
    this.difficulty = DIFFICULTY.amateur;
    this.formationKey = 'balanced';
    this.modeKey = 'single';    // 'single' | 'cup'
    this.weatherKey = 'clear';  // 'clear' | 'rain' | 'wind'
    this.cup = null;            // a cup run, once the user picks Cup Run
    this.shootout = null;       // a penalty shootout, once a draw needs one
    this.lastPasser = null;     // the last player who passed, for assists
    this.clock = 0;             // game-minutes elapsed in the current half
    this.half = 1;
    this.score = { home: 0, away: 0 };
    this.players = [];
    this.ball = makeBall();
    this.carrier = null;
    this.controlled = null;
    this.goalBanner = null;     // {text, timer}
    this.banner = null;         // {text, sub, timer} generic centre banner
    this.message = null;
    this.stats = freshStats();
    this.crowd = makeCrowd(this.random);
    this.crowdExcitement = 0;
    this.shotCharge = 0;
    this.paused = false;
    this.lastScorer = null;
    this.kickoffTeam = 'home';
    this.setPieceTimer = 0;
    this.possessionTime = { home: 0, away: 0 };
    this.fullTime = null;       // filled at the whistle: {motm, breakdown}
    this.buildTeams();
    this.resetPositions('home');
  }

  buildTeams() {
    this.players = [];
    for (const key of ['home', 'away']) {
      const slots = FORMATIONS.balanced.slots;
      for (let i = 0; i < 5; i++) {
        const role = i === 0 ? 'gk' : 'out';
        const p = makePlayer(key, i + 1, role, 0, 0);
        p.name = PLAYER_NAMES[key][i];
        p.rating = RATINGS[key][i];
        this.players.push(p);
      }
    }
  }

  resetPositions(kickoffTeam) {
    this.kickoffTeam = kickoffTeam;
    for (const p of this.players) {
      const slots = FORMATIONS[this.formationKey].slots[p.number - 1];
      const fx = p.team === 'home' ? slots[0] : 1 - slots[0];
      p.x = PITCH.x + fx * PITCH.w;
      p.y = PITCH.y + slots[1] * PITCH.h;
      p.vx = 0; p.vy = 0; p.hasBall = false; p.diveTimer = 0; p.stamina = 100;
      p.face = p.team === 'home' ? 0 : Math.PI;
    }
    this.ball = makeBall();
    const kicker = this.players.find((p) => p.team === kickoffTeam && p.number === 4);
    kicker.hasBall = true;
    this.carrier = kicker;
    this.ball.x = kicker.x + (kickoffTeam === 'home' ? 18 : -18);
    this.ball.y = kicker.y;
    this.ball.lastTouch = kicker;
    this.controlled = kickoffTeam === 'home'
      ? kicker
      : nearestPlayer(this.players, 'home', this.ball.x, this.ball.y);
  }

  startMatch() {
    this.screen = SCREENS.PLAY;
    this.clock = 0;
    this.half = 1;
    this.score = { home: 0, away: 0 };
    this.stats = freshStats();
    this.possessionTime = { home: 0, away: 0 };
    this.fullTime = null;
    this.shootout = null;
    this.lastPasser = null;
    // A cup tie plays against the cup's current opponent, in their kit.
    if (this.modeKey === 'cup' && this.cup) applyOpponent(this, this.cup.opponent);
    else restoreAlborz(this);
    for (const p of this.players) {
      p.goalsScored = 0; p.assists = 0; p.goalsAt = [];
    }
    this.resetPositions('home');
    this.sounds.ensure();
    this.sounds.whistle(1);
    this.banner = { text: 'KICK OFF', sub: `${COMPETITION} · ${STADIUM}`, timer: 1.6 };
  }

  resumeSecondHalf() {
    this.screen = SCREENS.PLAY;
    this.clock = 0;
    this.resetPositions('away');
    this.banner = { text: 'SECOND HALF', sub: 'Alborz Eagles kick off', timer: 1.6 };
    this.sounds.whistle(1);
  }

  setDifficulty(key) { this.difficultyKey = key; this.difficulty = DIFFICULTY[key]; }
  setFormation(key) { this.formationKey = key; }
  setWeather(key) { this.weatherKey = key; }
  setMode(key) {
    this.modeKey = key;
    if (key === 'cup' && !this.cup) this.cup = makeCup();
    if (key === 'single') { this.cup = null; restoreAlborz(this); }
  }

  // The match minute right now, 1..90, for the scorers list.
  matchMinute() {
    return Math.min(90, Math.floor(this.clock + (this.half - 1) * HALF_MINUTES) + 1);
  }

  clockText() {
    const total = this.clock + (this.half - 1) * HALF_MINUTES;
    const m = Math.floor(total);
    const s = Math.floor((total - m) * 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // ---- player actions -------------------------------------------------
  doPass() {
    if (!this.carrier || this.carrier.team !== 'home' || this.screen !== SCREENS.PLAY) return;
    const passer = this.carrier;
    const ok = passToBestTeammate(passer, this.players, this.ball, {
      difficulty: this.difficulty,
      onPass: (team, done, who) => {
        if (done) { this.stats.passes[team]++; this.lastPasser = who || passer; }
      },
    });
    if (ok) this.sounds.kick(0.4);
  }

  doShoot(charge, targetX = null, targetY = null) {
    if (!this.carrier || this.carrier.team !== 'home' || this.screen !== SCREENS.PLAY) return;
    const shooter = this.carrier;
    const goalY = PITCH.y + PITCH.h / 2;
    const gx = PITCH.x + PITCH.w + 6;
    const tx = targetX ?? gx;
    // Wind and rain spray a shot: the weather adds to the aim's wobble.
    const spread = weatherFor(this.weatherKey).spread;
    const ty = targetY ?? goalY + (this.random() - 0.5) * (70 + spread);
    const aim = angleTo(shooter.x, shooter.y, tx, ty);
    // A better shooter strikes it harder.
    const power = (TUNING.shotBase + TUNING.shotCharge * charge) * shotFactor(shooter);
    launchShot(this.ball, aim, power, charge);
    shooter.hasBall = false;
    this.carrier = null;
    this.stats.shots.home++;
    this.sounds.kick(0.5 + charge * 0.5);
  }

  switchPlayer() {
    if (this.screen !== SCREENS.PLAY) return;
    const mates = this.players.filter((p) => p.team === 'home' && p.role === 'out');
    const sorted = mates.sort((a, b) => dist(a.x, a.y, this.ball.x, this.ball.y) - dist(b.x, b.y, this.ball.x, this.ball.y));
    const idx = sorted.indexOf(this.controlled);
    this.controlled = sorted[(idx + 1) % sorted.length] || sorted[0];
  }

  // ---- frame update ---------------------------------------------------
  update(dt, input) {
    if (this.screen === SCREENS.MENU || this.screen === SCREENS.FULL) {
      this.updateCrowd(dt);
      this.handleMenuClick(input);
      return;
    }
    if (this.screen === SCREENS.SHOOTOUT) {
      this.updateCrowd(dt);
      return; // clicks arrive through takePenaltyKick, from the menu buttons
    }
    if (this.paused) {
      const edges = input.consumeEdges();
      if (edges.pause) { this.paused = false; this.screen = SCREENS.PLAY; }
      return;
    }
    const edges = input.consumeEdges();
    if (edges.pause && this.screen === SCREENS.PLAY) {
      this.paused = true;
      this.screen = SCREENS.PAUSED;
      return;
    }

    if (this.banner) {
      this.banner.timer -= dt;
      if (this.banner.timer <= 0) this.banner = null;
    }
    if (this.goalBanner) {
      this.goalBanner.timer -= dt;
      if (this.goalBanner.timer <= 0) { this.goalBanner = null; this.afterGoal(); }
    }
    if (this.setPieceTimer > 0) {
      this.setPieceTimer -= dt;
      if (this.setPieceTimer <= 0) this.screen = SCREENS.PLAY;
    }

    // The controlled player runs only while play is live.
    if (this.screen === SCREENS.PLAY || this.screen === SCREENS.GOAL) {
      this.updateControlled(dt, input, edges);
    }

    // AI for everyone else.
    const ctx = {
      ball: this.ball,
      players: this.players,
      carrier: this.carrier,
      difficulty: this.difficulty,
      formationKey: this.formationKey,
      weatherKey: this.weatherKey,
      controlled: this.controlled,
      onShot: (team) => { this.stats.shots[team]++; },
      onPass: (team, done, who) => { if (done) { this.stats.passes[team]++; if (who) this.lastPasser = who; } },
    };
    for (const p of this.players) {
      if (p.role === 'gk') updateGoalkeeper(p, this.ball, dt, this.difficulty);
      else updateOutfieldAI(p, ctx, dt);
    }

    // Tackles by AI defenders near the carrier: only the nearest defender
    // challenges each frame, so possession is not stripped every instant.
    if (this.carrier && this.carrier.team === 'home') {
      const hunter = nearestPlayer(this.players, 'away', this.carrier.x, this.carrier.y);
      if (hunter && tryTackle(hunter, this.carrier, this.ball, dt)) {
        this.carrier = hunter;
        hunter.hasBall = true;
        this.stats.tackles.away++;
      }
    }

    // A pass, a shot or a tackle clears the old carrier's flag; the match
    // follows the flag, so a carrier that no longer has the ball stops
    // pinning it and the ball travels free.
    if (this.carrier && !this.carrier.hasBall) this.carrier = null;

    // Ball carrier dribble: the ball sticks just ahead of the carrier.
    if (this.carrier) {
      const c = this.carrier;
      const lead = TUNING.dribbleDistance;
      this.ball.x = c.x + Math.cos(c.face) * lead;
      this.ball.y = c.y + Math.sin(c.face) * lead;
      this.ball.vx = 0; this.ball.vy = 0;
      this.ball.lastTouch = c;
      if (this.screen === SCREENS.PLAY) this.possessionTime[c.team] += dt;
    } else {
      // The weather rides on the free ball: rain kills the roll, wind pushes it.
      const weather = weatherFor(this.weatherKey);
      updateBall(this.ball, dt, { frictionMul: weather.friction, wind: weather.wind });
      this.checkBallPickup();
    }

    // Goalkeeper or defender touching a loose ball claims it.
    keepPlayersInPitch(this.players);
    for (const p of this.players) p.shieldTimer = Math.max(0, (p.shieldTimer || 0) - dt);
    this.updateClock(dt);
    this.updateCrowd(dt);
    this.crowdExcitement = Math.max(0, this.crowdExcitement - dt * 0.25);
  }

  updateControlled(dt, input, edges) {
    const c = this.controlled;
    if (!c) return;
    // Auto-switch control to the home player nearest the ball when defending.
    if ((!this.carrier || this.carrier.team === 'away') && this.screen === SCREENS.PLAY) {
      const nearest = nearestPlayer(this.players, 'home', this.ball.x, this.ball.y);
      if (nearest && nearest.role === 'out') this.controlled = nearest;
    }
    const p = this.controlled;
    const sprinting = input.sprint && p.stamina > 1 && (input.moveX !== 0 || input.moveY !== 0);
    const speed = TUNING.playerSpeed * playerSpeedFactor(p) * (sprinting ? TUNING.sprintMultiplier : 1);
    updateStamina(p, sprinting, dt);
    if (input.moveX !== 0 || input.moveY !== 0) {
      const len = Math.hypot(input.moveX, input.moveY);
      p.x += (input.moveX / len) * speed * dt;
      p.y += (input.moveY / len) * speed * dt;
      p.face = Math.atan2(input.moveY, input.moveX);
      p.speed = speed;
    } else {
      p.speed = 0;
    }
    this.shotCharge = input.shootHeld ? (input.shootCharge || 0) : 0;

    // Tackle: the controlled player steals when close to the carrier.
    if (this.carrier && this.carrier.team === 'away') {
      if (tryTackle(p, this.carrier, this.ball, dt)) {
        this.carrier = p;
        p.hasBall = true;
        this.stats.tackles.home++;
        this.sounds.kick(0.3);
      }
    }
    if (edges.pass) this.doPass();
    if (edges.shoot) this.doShoot(edges.shootCharge);
    if (edges.switch) this.switchPlayer();
    if (edges.click) this.handlePitchClick(edges.click);
  }

  handlePitchClick(click) {
    if (this.screen !== SCREENS.PLAY) return;
    const wx = click.x;
    const wy = click.y;
    if (wx < PITCH.x || wx > PITCH.x + PITCH.w || wy < PITCH.y || wy > PITCH.y + PITCH.h) return;
    if (this.carrier && this.carrier.team === 'home') {
      this.doShoot(0.7, wx, wy); // click to shoot toward the click
    } else {
      const near = nearestPlayer(this.players, 'home', wx, wy);
      if (near && near.role === 'out') this.controlled = near;
    }
  }

  handleMenuClick(input) {
    // Menus are drawn by the renderer; clicks are resolved in main.js via hit regions.
  }

  checkBallPickup() {
    if (this.carrier) return;
    if (this.ball.z > 26) return; // a rising ball cannot be trapped
    for (const p of this.players) {
      if (dist(p.x, p.y, this.ball.x, this.ball.y) < PLAYER_R + BALL_R + 4) {
        // Goalkeepers claim loose balls in their box; outfield players trap them.
        p.hasBall = true;
        p.shieldTimer = TUNING.receiveShield; // a fresh receiver cannot be tackled at once
        this.carrier = p;
        if (p.team === 'home') this.controlled = p.role === 'out' ? p : this.controlled;
        this.ball.vx = 0; this.ball.vy = 0;
        return;
      }
    }
  }

  updateClock(dt) {
    if (this.screen !== SCREENS.PLAY) return;
    this.clock += CLOCK_RATE * dt;
    const status = ballStatus(this.ball);
    if (status === 'goal-home' || status === 'goal-away') {
      this.onGoal(status === 'goal-home' ? 'home' : 'away');
      return;
    }
    if (status !== 'in') this.onBallOut(status);
    if (this.clock >= HALF_MINUTES) {
      if (this.half === 1) {
        this.half = 2;
        this.clock = 0;
        this.screen = SCREENS.HALF;
        this.sounds.whistle(2);
        this.banner = null; // the half-time screen speaks for itself; no banner over it
        this.resetPositions('away');
      } else {
        this.endMatch();
      }
    }
  }

  onGoal(team) {
    this.score[team]++;
    this.stats.goals[team]++;
    const scorer = this.ball.lastTouch;
    this.lastScorer = scorer;
    if (scorer) {
      scorer.goalsScored = (scorer.goalsScored || 0) + 1;
      scorer.goalsAt.push(`${this.matchMinute()}'`);
      // The passer gets the assist, when the goal came off a pass.
      if (this.lastPasser && this.lastPasser !== scorer && this.lastPasser.team === team) {
        this.lastPasser.assists = (this.lastPasser.assists || 0) + 1;
      }
      this.lastPasser = null;
    }
    this.crowdExcitement = 1;
    this.screen = SCREENS.GOAL;
    this.goalBanner = {
      text: `GOAL! ${TEAMS[team].short} ${this.score.home}–${this.score.away}`,
      sub: scorer ? `${scorer.name} scores for ${TEAMS[team].name}` : '',
      timer: 2.4,
    };
    this.sounds.cheer(2.6);
    this.sounds.whistle(1);
    if (this.carrier) this.carrier.hasBall = false;
    this.carrier = null;
    this.ball.vx = 0; this.ball.vy = 0;
  }

  afterGoal() {
    this.screen = SCREENS.PLAY;
    this.resetPositions(this.score.home + this.score.away > 0
      ? (this.lastScorer && this.lastScorer.team === 'home' ? 'away' : 'home')
      : 'home');
  }

  onBallOut(status) {
    const last = this.ball.lastTouch;
    const lastTeam = last ? last.team : 'home';
    if (status === 'out-top' || status === 'out-bottom') {
      // Throw-in: the other team takes it from the touchline.
      const taker = nearestPlayer(this.players, lastTeam === 'home' ? 'away' : 'home',
        clamp(this.ball.x, PITCH.x + 30, PITCH.x + PITCH.w - 30), this.ball.y);
      this.placeForSetPiece(taker, clamp(this.ball.x, PITCH.x + 20, PITCH.x + PITCH.w - 20),
        status === 'out-top' ? PITCH.y + 24 : PITCH.y + PITCH.h - 24);
      this.banner = { text: 'THROW-IN', sub: `${TEAMS[taker.team].name} to restart`, timer: 1.2 };
    } else if (status === 'out-left' || status === 'out-right') {
      // Goal kick for the defending team, or a corner for the attackers.
      const attackingLeft = status === 'out-left';
      const defendingTeam = attackingLeft ? 'home' : 'away';
      const corner = lastTeam !== defendingTeam;
      if (corner) {
        const taker = nearestPlayer(this.players, lastTeam, this.ball.x, this.ball.y);
        const cy = this.ball.y < PITCH.y + PITCH.h / 2 ? PITCH.y + 18 : PITCH.y + PITCH.h - 18;
        const cx = status === 'out-left' ? PITCH.x + 18 : PITCH.x + PITCH.w - 18;
        this.placeForSetPiece(taker, cx, cy);
        this.banner = { text: 'CORNER', sub: `${TEAMS[lastTeam].name} swing it in`, timer: 1.2 };
      } else {
        const gk = this.players.find((p) => p.team === defendingTeam && p.role === 'gk');
        this.placeForSetPiece(gk, gk.x + (defendingTeam === 'home' ? 40 : -40), PITCH.y + PITCH.h / 2);
        this.banner = { text: 'GOAL KICK', sub: `${TEAMS[defendingTeam].name} restart from the back`, timer: 1.2 };
      }
    }
    this.setPieceTimer = 0.5;
    this.screen = SCREENS.PLAY;
  }

  placeForSetPiece(taker, x, y) {
    if (!taker) return;
    taker.x = x; taker.y = y;
    taker.hasBall = true;
    taker.shieldTimer = TUNING.receiveShield;
    this.carrier = taker;
    this.ball.x = x + (taker.team === 'home' ? 16 : -16);
    this.ball.y = y;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.z = 0; this.ball.vz = 0;
    this.ball.lastTouch = taker;
    if (taker.team === 'home' && taker.role === 'out') this.controlled = taker;
  }

  endMatch() {
    this.banner = null; // no banner may freeze over the full-time stats
    this.goalBanner = null;
    this.sounds.whistle(3);
    this.stats.possession.home = Math.round(100 * this.possessionTime.home / Math.max(0.01, this.possessionTime.home + this.possessionTime.away));
    this.stats.possession.away = 100 - this.stats.possession.home;
    // A draw after 90 minutes is settled from the spot.
    if (this.score.home === this.score.away) {
      this.screen = SCREENS.SHOOTOUT;
      this.shootout = makeShootout(this.random);
      this.sounds.cheer(1.5);
      return;
    }
    this.finishFullTime(this.score.home > this.score.away ? 'home' : 'away', null);
  }

  // One penalty kick, taken by the user, then Alborz's answer at once.
  takePenaltyKick(corner) {
    if (!this.shootout || this.shootout.phase !== 'user') return;
    userKick(this.shootout, corner);
    this.sounds.kick(0.5);
    if (this.shootout.phase === 'done') this.sounds.cheer(2.0);
  }

  // The shootout is over: settle the match on its winner.
  finishShootout() {
    if (!this.shootout || this.shootout.phase !== 'done') return;
    this.screen = SCREENS.FULL;
    this.finishFullTime(this.shootout.winner, this.shootout);
  }

  // Fill the full-time receipt: winner, Man of the Match, the cup line and
  // the shootout score when the match was settled from the spot.
  finishFullTime(winner, shootout) {
    this.screen = SCREENS.FULL;
    const home = this.players.filter((p) => p.team === 'home');
    const motm = home.concat(this.players.filter((p) => p.team === 'away'))
      .sort((a, b) => (b.goalsScored || 0) - (a.goalsScored || 0))[0];
    let cupLine = '';
    if (this.modeKey === 'cup' && this.cup) cupLine = advanceCup(this, winner === 'home');
    let result;
    if (shootout) {
      const s = shootoutScore(shootout);
      result = `${TEAMS[winner].name} win ${s.home}–${s.away} on penalties!`;
    } else if (this.modeKey === 'cup' && this.cup) {
      if (this.cup.stage === 'final') result = `${TEAMS[winner].name} are through to the CUP FINAL!`;
      else if (this.cup.stage === 'won') result = `${TEAMS[winner].name} lift the Caspian Cup!`;
      else result = `${TEAMS[winner].name} win the match.`;
    } else {
      result = `${TEAMS[winner].name} lift the Caspian Cup!`;
    }
    this.fullTime = {
      winner,
      motm: this.lastScorer || motm,
      result,
      shootout: shootout ? shootoutScore(shootout) : null,
      cupLine,
    };
  }

  updateCrowd(dt) {
    for (const fan of this.crowd) {
      fan.phase += dt * (2 + this.crowdExcitement * 9);
      fan.jump = this.crowdExcitement * Math.abs(Math.sin(fan.phase)) * 7;
    }
  }
}

function freshStats() {
  return {
    goals: { home: 0, away: 0 },
    shots: { home: 0, away: 0 },
    passes: { home: 0, away: 0 },
    tackles: { home: 0, away: 0 },
    possession: { home: 50, away: 50 },
  };
}

function makeCrowd(random) {
  const fans = [];
  const cols = ['#e8e8e8', '#f5d76e', '#d92626', '#1d4fd7', '#3fae5a', '#f28c28'];
  for (let i = 0; i < TUNING.crowdSize; i++) {
    const side = Math.floor(random() * 4);
    let x; let y;
    if (side === 0) { x = range(random, 24, 128); y = range(random, 96, 736); }
    else if (side === 1) { x = range(random, 1152, 1256); y = range(random, 96, 736); }
    else if (side === 2) { x = range(random, 140, 1140); y = range(random, 66, 84); }
    else { x = range(random, 140, 1140); y = range(random, 742, 788); }
    fans.push({ x, y, color: cols[Math.floor(random() * cols.length)], phase: random() * Math.PI * 2, jump: 0 });
  }
  return fans;
}
