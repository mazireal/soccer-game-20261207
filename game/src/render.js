// All drawing: pitch, goals, crowd, players, ball, scoreboard, HUD and overlays.
// One job: turn a Match into pixels; it never changes match state.
import { CANVAS_W, CANVAS_H, PITCH, GOAL, BALL_R, PLAYER_R, TEAMS, FORMATIONS, TUNING, STADIUM, COMPETITION } from './config.js';
import { clamp } from './random.js';
import { SCREENS } from './match.js';
import { WEATHER } from './conditions.js';
import { xiLine } from './ratings.js';
import { bracketLines, cupStageLabel } from './cup.js';
import { tallyMarks } from './shootout.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hitRegions = []; // {x,y,w,h,id} rebuilt each frame for menu clicks
  }

  render(match, input) {
    const ctx = this.ctx;
    this.hitRegions = [];
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    this.drawStands(match);
    this.drawPitch();
    this.drawGoals();
    this.drawPlayers(match);
    this.drawBall(match);
    if (WEATHER[match.weatherKey]?.rain) this.drawRain();
    this.drawScoreboard(match);
    this.drawHud(match, input);
    if (match.screen === SCREENS.MENU) this.drawMenu(match);
    if (match.screen === SCREENS.HALF) this.drawHalfTime(match);
    if (match.screen === SCREENS.FULL) this.drawFullTime(match);
    if (match.screen === SCREENS.SHOOTOUT) this.drawShootout(match);
    if (match.screen === SCREENS.PAUSED) this.drawPaused();
    if (match.goalBanner) this.drawCentreBanner(match.goalBanner.text, match.goalBanner.sub, '#ffd23f');
    else if (match.banner) this.drawCentreBanner(match.banner.text, match.banner.sub, '#ffffff');
    if (match.screen === SCREENS.PLAY && match.shotCharge > 0.05) this.drawShotMeter(match.shotCharge);
  }

  // ---- stadium -------------------------------------------------------
  drawStands(match) {
    const ctx = this.ctx;
    ctx.fillStyle = '#0d2b16';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    // Ad boards around the pitch.
    ctx.fillStyle = '#10233f';
    ctx.fillRect(PITCH.x - 14, PITCH.y - 14, PITCH.w + 28, PITCH.h + 28);
    const ads = ['CASPIAN CUP', 'SHOMAL STARS', 'ALBORZ EAGLES', 'MAZANDARAN', 'BABOLSAR'];
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f5d76e' : '#ffffff';
      ctx.fillText(ads[i], PITCH.x + ((i + 0.5) / 5) * PITCH.w, PITCH.y + PITCH.h + 10);
    }
    // The crowd: dots that jump when the stadium erupts.
    for (const fan of match.crowd) {
      ctx.fillStyle = fan.color;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - fan.jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPitch() {
    const ctx = this.ctx;
    // Mowing stripes.
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? '#2f9e44' : '#2b8a3e';
      ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10, PITCH.h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const x0 = left ? PITCH.x : PITCH.x + PITCH.w;
      const dir = left ? 1 : -1;
      ctx.strokeRect(left ? PITCH.x : PITCH.x + PITCH.w - 150, PITCH.y + (PITCH.h - 300) / 2, 150, 300);
      ctx.strokeRect(left ? PITCH.x : PITCH.x + PITCH.w - 62, PITCH.y + (PITCH.h - 170) / 2, 62, 170);
      ctx.beginPath();
      ctx.arc(x0 + dir * 150, PITCH.y + PITCH.h / 2, 74, left ? -Math.PI / 3 : Math.PI - Math.PI / 3, left ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI], [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  drawGoals() {
    const ctx = this.ctx;
    for (const side of [0, 1]) {
      const left = side === 0;
      const gx = left ? PITCH.x : PITCH.x + PITCH.w;
      const dir = left ? -1 : 1;
      const cy = PITCH.y + PITCH.h / 2;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(left ? gx - GOAL.depth : gx, cy - GOAL.halfWidth, GOAL.depth, GOAL.halfWidth * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(left ? gx - GOAL.depth : gx, cy - GOAL.halfWidth, GOAL.depth, GOAL.halfWidth * 2);
      // Posts.
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx, cy - GOAL.halfWidth, 5, 0, Math.PI * 2);
      ctx.arc(gx, cy + GOAL.halfWidth, 5, 0, Math.PI * 2);
      ctx.fill();
      // Net mesh.
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(gx + dir * (GOAL.depth * i) / 4, cy - GOAL.halfWidth);
        ctx.lineTo(gx + dir * (GOAL.depth * i) / 4, cy + GOAL.halfWidth);
        ctx.stroke();
      }
    }
  }

  // ---- players and ball ----------------------------------------------
  drawPlayers(match) {
    const ctx = this.ctx;
    for (const p of match.players) {
      const team = TEAMS[p.team];
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + 10, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Control ring for the player's own man.
      if (p === match.controlled && match.screen !== SCREENS.MENU) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Kit.
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.kitTrim;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = team.kitTrim;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER_R + 5), p.y + Math.sin(p.face) * (PLAYER_R + 5));
      ctx.stroke();
      // Number.
      ctx.fillStyle = team.number;
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.number), p.x, p.y + 0.5);
      // Stamina arc under a tired player.
      if (p.stamina < TUNING.staminaLow) {
        ctx.strokeStyle = '#ff922b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_R + 10, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
        ctx.stroke();
      }
    }
  }

  drawBall(match) {
    const ctx = this.ctx;
    const b = match.ball;
    // Shadow on the ground, shrinking as the ball rises.
    const sh = clamp(1 - b.z / 220, 0.4, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 4, BALL_R * sh + 2, (BALL_R * sh + 2) * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // Motion trail at speed.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 380) {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x - (b.vx / speed) * 26, b.y - b.z - (b.vy / speed) * 26);
      ctx.lineTo(b.x, b.y - b.z);
      ctx.stroke();
    }
    // The ball itself, lifted by its height.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y - b.z, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(b.x - 2, b.y - b.z - 1, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x + 3, b.y - b.z + 2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- scoreboard and HUD --------------------------------------------
  drawScoreboard(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,20,12,0.92)';
    ctx.fillRect(0, 0, CANVAS_W, 58);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(0, 58, CANVAS_W, 3);
    ctx.textBaseline = 'middle';
    // Home side.
    ctx.fillStyle = TEAMS.home.kit;
    ctx.fillRect(24, 12, 34, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('SHOMAL', 68, 30);
    // Score.
    ctx.font = `bold 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${match.score.home} – ${match.score.away}`, CANVAS_W / 2, 30);
    // Away side.
    ctx.fillStyle = TEAMS.away.kit;
    ctx.fillRect(CANVAS_W - 58, 12, 34, 34);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText('ALBORZ', CANVAS_W - 68, 30);
    // Clock and half.
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(match.clockText(), CANVAS_W / 2 + 150, 30);
    ctx.fillStyle = '#cfe8d4';
    ctx.font = `16px ${FONT}`;
    ctx.fillText(match.half === 1 ? '1st HALF' : '2nd HALF', CANVAS_W / 2 - 150, 30);
    // Competition label.
    ctx.fillStyle = '#9db8a4';
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'left';
    const cupLabel = match.cup ? ` · ${cupStageLabel(match.cup)}` : '';
    ctx.fillText(`${COMPETITION} · ${STADIUM}${cupLabel}`, 24, 52);
    ctx.textAlign = 'right';
    const weather = WEATHER[match.weatherKey];
    ctx.fillText(`Tactic: ${FORMATIONS[match.formationKey].name} · ${match.difficulty.label} · ${weather ? weather.label : 'CLEAR'}`, CANVAS_W - 24, 52);
  }

  drawHud(match, input) {
    const ctx = this.ctx;
    if (match.screen === SCREENS.MENU) return;
    // Active player's stamina bar, bottom left.
    const c = match.controlled;
    if (c) {
      ctx.fillStyle = 'rgba(8,20,12,0.9)';
      ctx.fillRect(24, CANVAS_H - 46, 330, 30);
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const ovr = c.rating ? ` · OVR ${c.rating.ovr}` : '';
      ctx.fillText(`#${c.number} ${c.name}${ovr}`, 34, CANVAS_H - 31);
      ctx.fillStyle = '#243b2c';
      ctx.fillRect(215, CANVAS_H - 38, 110, 14);
      ctx.fillStyle = c.stamina < TUNING.staminaLow ? '#ff922b' : '#51cf66';
      ctx.fillRect(215, CANVAS_H - 38, 110 * (c.stamina / 100), 14);
      ctx.fillStyle = '#ffffff';
      ctx.font = `11px ${FONT}`;
      ctx.fillText('STAMINA', 215, CANVAS_H - 18);
    }
    // Controls hint, bottom right.
    ctx.fillStyle = 'rgba(8,20,12,0.9)';
    ctx.fillRect(CANVAS_W - 484, CANVAS_H - 46, 460, 30);
    ctx.fillStyle = '#cfe8d4';
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WASD move · X pass · hold C shoot · Shift sprint · Q switch · click shoot · P pause', CANVAS_W - 254, CANVAS_H - 30);
  }

  drawShotMeter(charge) {
    const ctx = this.ctx;
    const w = 220;
    const h = 14;
    const x = CANVAS_W / 2 - w / 2;
    const y = PITCH.y + PITCH.h - 60;
    ctx.fillStyle = 'rgba(8,20,12,0.9)';
    ctx.fillRect(x - 8, y - 20, w + 16, 44);
    ctx.fillStyle = '#243b2c';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = charge > 0.75 ? '#ff6b6b' : '#ffd23f';
    ctx.fillRect(x, y, w * charge, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHOT POWER', x + w / 2, y - 9);
  }

  drawCentreBanner(text, sub, color) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,20,12,0.88)';
    ctx.fillRect(CANVAS_W / 2 - 330, 250, 660, 110);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(CANVAS_W / 2 - 330, 250, 660, 110);
    ctx.fillStyle = color;
    ctx.font = `bold 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, CANVAS_W / 2, 292);
    if (sub) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `18px ${FONT}`;
      ctx.fillText(sub, CANVAS_W / 2, 332);
    }
  }

  // ---- overlays -------------------------------------------------------
  button(x, y, w, h, label, id, active = false) {
    const ctx = this.ctx;
    ctx.fillStyle = active ? '#ffd23f' : '#1d4fd7';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = active ? '#12275e' : '#ffffff';
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    this.hitRegions.push({ x, y, w, h, id });
  }

  drawMenu(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(6,18,10,0.82)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(COMPETITION.toUpperCase(), CANVAS_W / 2, 96);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('CASPIAN CUP', CANVAS_W / 2, 152);
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillStyle = '#f5d76e';
    ctx.fillText('Shomal Stars  vs  Alborz Eagles', CANVAS_W / 2, 200);
    ctx.fillStyle = '#cfe8d4';
    ctx.font = `17px ${FONT}`;
    ctx.fillText('5v5 · 90-minute match · 6 tactics · player ratings · rain, wind & penalties', CANVAS_W / 2, 236);
    ctx.fillText('Win the cup on the Caspian coast — Babolsar, Mazandaran', CANVAS_W / 2, 262);
    // The home XI, best rated first: ratings are part of the game.
    ctx.fillStyle = '#ffd23f';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(`SHOMAL XI   ${xiLine(match.players, 'home')}`, CANVAS_W / 2, 290);

    // Tactic picker: six formations, two rows of three.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('YOUR TACTIC', CANVAS_W / 2, 320);
    const keys = Object.keys(FORMATIONS);
    keys.forEach((key, i) => {
      const row = Math.floor(i / 3);
      const col = i % 3;
      const x = CANVAS_W / 2 - 330 + col * 230;
      const y = 338 + row * 52;
      this.button(x, y, 210, 44, FORMATIONS[key].name, `tactic:${key}`, match.formationKey === key);
    });
    ctx.fillStyle = '#cfe8d4';
    ctx.font = `13px ${FONT}`;
    ctx.fillText(FORMATIONS[match.formationKey].blurb, CANVAS_W / 2, 452);

    // Mode picker: one match, or a four-team cup run.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('MODE', CANVAS_W / 2, 482);
    this.button(CANVAS_W / 2 - 310, 500, 300, 44, 'Single Match', 'mode:single', match.modeKey === 'single');
    this.button(CANVAS_W / 2 + 10, 500, 300, 44, 'Cup Run — 4 teams', 'mode:cup', match.modeKey === 'cup');

    // Weather picker: the Caspian coast is not always calm.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('WEATHER', CANVAS_W / 2, 574);
    const wkeys = Object.keys(WEATHER);
    wkeys.forEach((key, i) => {
      const x = CANVAS_W / 2 - 330 + i * 230;
      this.button(x, 592, 210, 44, WEATHER[key].name, `weather:${key}`, match.weatherKey === key);
    });
    ctx.fillStyle = '#cfe8d4';
    ctx.font = `13px ${FONT}`;
    ctx.fillText(WEATHER[match.weatherKey].blurb, CANVAS_W / 2, 652);

    // Difficulty picker.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('OPPONENT', CANVAS_W / 2, 682);
    this.button(CANVAS_W / 2 - 220, 700, 200, 44, 'Amateur', 'diff:amateur', match.difficultyKey === 'amateur');
    this.button(CANVAS_W / 2 + 20, 700, 200, 44, 'Pro', 'diff:pro', match.difficultyKey === 'pro');

    this.button(CANVAS_W / 2 - 140, 756, 280, 40, '▶  KICK OFF', 'start', true);

    // The cup bracket, when a cup run is picked: the road to the trophy.
    if (match.modeKey === 'cup') {
      const lines = bracketLines(match.cup);
      ctx.fillStyle = 'rgba(8,20,12,0.92)';
      ctx.fillRect(24, 320, 272, 30 + lines.length * 24);
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 320, 272, 30 + lines.length * 24);
      ctx.textAlign = 'left';
      lines.forEach((line, i) => {
        ctx.fillStyle = i === 0 ? '#ffd23f' : '#ffffff';
        ctx.font = i === 0 ? `bold 15px ${FONT}` : `14px ${FONT}`;
        ctx.fillText(line, 40, 342 + i * 24);
      });
      ctx.textAlign = 'center';
    }
  }

  drawHalfTime(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(6,18,10,0.85)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillText('HALF TIME', CANVAS_W / 2, 150);
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(`${match.score.home} – ${match.score.away}`, CANVAS_W / 2, 214);
    ctx.fillStyle = '#cfe8d4';
    ctx.font = `18px ${FONT}`;
    ctx.fillText(`Shots ${match.stats.shots.home}–${match.stats.shots.away} · Passes ${match.stats.passes.home}–${match.stats.passes.away} · Tackles ${match.stats.tackles.home}–${match.stats.tackles.away}`, CANVAS_W / 2, 262);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('CHANGE TACTIC FOR THE SECOND HALF', CANVAS_W / 2, 330);
    const keys = Object.keys(FORMATIONS);
    keys.forEach((key, i) => {
      const row = Math.floor(i / 3);
      const col = i % 3;
      const x = CANVAS_W / 2 - 330 + col * 230;
      this.button(x, 352 + row * 52, 210, 44, FORMATIONS[key].name, `tactic:${key}`, match.formationKey === key);
    });
    this.button(CANVAS_W / 2 - 160, 480, 320, 60, '▶  SECOND HALF', 'resume', true);
  }

  drawFullTime(match) {
    const ctx = this.ctx;
    const ft = match.fullTime || { winner: null, motm: null, result: '' };
    ctx.fillStyle = 'rgba(6,18,10,0.88)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('FULL TIME', CANVAS_W / 2, 78);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 58px ${FONT}`;
    ctx.fillText(`${TEAMS.home.short} ${match.score.home} – ${match.score.away} ${TEAMS.away.short}`, CANVAS_W / 2, 134);
    ctx.fillStyle = '#f5d76e';
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(ft.result, CANVAS_W / 2, 182);
    // Score receipt: the stats grid.
    const rows = [
      ['Possession', `${match.stats.possession.home}%`, `${match.stats.possession.away}%`],
      ['Shots', String(match.stats.shots.home), String(match.stats.shots.away)],
      ['Passes', String(match.stats.passes.home), String(match.stats.passes.away)],
      ['Tackles', String(match.stats.tackles.home), String(match.stats.tackles.away)],
      ['Goals', String(match.stats.goals.home), String(match.stats.goals.away)],
    ];
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('MATCH STATS', CANVAS_W / 2, 226);
    let y = 254;
    for (const [label, h, a] of rows) {
      ctx.font = `17px ${FONT}`;
      ctx.fillStyle = '#cfe8d4';
      ctx.fillText(label, CANVAS_W / 2, y);
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 19px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(h, CANVAS_W / 2 - 130, y);
      ctx.textAlign = 'left';
      ctx.fillText(a, CANVAS_W / 2 + 130, y);
      ctx.textAlign = 'center';
      y += 30;
    }
    // Who scored, and when.
    const scorers = match.players
      .filter((p) => (p.goalsScored || 0) > 0)
      .sort((a, b) => (b.goalsScored || 0) - (a.goalsScored || 0))
      .map((p) => `${p.name} ${p.goalsAt.join(', ')}`);
    if (scorers.length > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `17px ${FONT}`;
      ctx.fillText(`Scorers: ${scorers.join('  ·  ')}`, CANVAS_W / 2, y + 8);
      y += 30;
    }
    // The home XI, player by player: rating, goals, assists.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('SHOMAL STARS — PLAYER RATINGS', CANVAS_W / 2, y + 10);
    y += 34;
    const xi = match.players
      .filter((p) => p.team === 'home')
      .sort((a, b) => (b.rating?.ovr ?? 0) - (a.rating?.ovr ?? 0));
    ctx.font = `15px ${FONT}`;
    for (const p of xi) {
      const line = `#${p.number} ${p.name} — OVR ${p.rating?.ovr ?? ''} · ${p.goalsScored || 0} goal${(p.goalsScored || 0) === 1 ? '' : 's'} · ${p.assists || 0} assist${(p.assists || 0) === 1 ? '' : 's'}`;
      ctx.fillStyle = p === ft.motm ? '#ffd23f' : '#cfe8d4';
      ctx.fillText(line, CANVAS_W / 2, y);
      y += 20;
    }
    // The shootout, when the match was settled from the spot.
    if (ft.shootout) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = `bold 18px ${FONT}`;
      ctx.fillText(`Penalties ${ft.shootout.home}–${ft.shootout.away}`, CANVAS_W / 2, y + 12);
      y += 30;
    }
    // Where the cup run stands now.
    if (ft.cupLine) {
      ctx.fillStyle = '#f5d76e';
      ctx.font = `bold 18px ${FONT}`;
      ctx.fillText(ft.cupLine, CANVAS_W / 2, y + 12);
      y += 30;
    }
    if (ft.motm) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = `bold 20px ${FONT}`;
      ctx.fillText(`★ Man of the Match: #${ft.motm.number} ${ft.motm.name} (${TEAMS[ft.motm.team].name})`, CANVAS_W / 2, y + 16);
      y += 30;
    }
    this.button(CANVAS_W / 2 - 140, y + 18, 280, 52, '↻  PLAY AGAIN', 'restart', true);
    ctx.fillStyle = '#9db8a4';
    ctx.font = `14px ${FONT}`;
    ctx.fillText('Caspian Cup · Caspian Coast Stadium, Babolsar', CANVAS_W / 2, y + 88);
  }

  drawPaused() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(6,18,10,0.7)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 48px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2 - 10);
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText('Press P to resume', CANVAS_W / 2, CANVAS_H / 2 + 36);
  }

  // Rain on the lens: short diagonal streaks, different every frame.
  drawRain() {
    const ctx = this.ctx;
    const t = performance.now() / 1000;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 90; i++) {
      const x = ((i * 977) % CANVAS_W + t * 140) % CANVAS_W;
      const y = ((i * 571) % CANVAS_H + t * 520) % CANVAS_H;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 16);
      ctx.stroke();
    }
  }

  // The shootout: the tally, the kick in hand, and the corner to aim at.
  drawShootout(match) {
    const ctx = this.ctx;
    const s = match.shootout;
    if (!s) return;
    ctx.fillStyle = 'rgba(6,18,10,0.88)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('PENALTY SHOOTOUT', CANVAS_W / 2, 110);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 54px ${FONT}`;
    ctx.fillText(`${TEAMS.home.short} ${match.score.home} – ${match.score.away} ${TEAMS.away.short}`, CANVAS_W / 2, 172);
    ctx.fillStyle = '#f5d76e';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('Level after 90 minutes — five kicks each, then sudden death.', CANVAS_W / 2, 222);
    // The tally: one mark per kick taken.
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`SHOMAL   ${tallyMarks(s.home) || '—'}`, CANVAS_W / 2, 300);
    ctx.fillText(`ALBORZ   ${tallyMarks(s.away) || '—'}`, CANVAS_W / 2, 344);
    ctx.fillStyle = '#ffd23f';
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(`Round ${Math.min(s.round, 5)} of 5`, CANVAS_W / 2, 400);
    ctx.fillStyle = '#ffffff';
    ctx.font = `20px ${FONT}`;
    ctx.fillText(s.message, CANVAS_W / 2, 440);
    if (s.phase === 'user') {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 18px ${FONT}`;
      ctx.fillText('PICK A CORNER', CANVAS_W / 2, 500);
      this.button(CANVAS_W / 2 - 330, 524, 200, 56, '◀  LEFT', 'pen:left', false);
      this.button(CANVAS_W / 2 - 100, 524, 200, 56, 'CENTRE', 'pen:centre', false);
      this.button(CANVAS_W / 2 + 130, 524, 200, 56, 'RIGHT  ▶', 'pen:right', false);
      ctx.fillStyle = '#cfe8d4';
      ctx.font = `15px ${FONT}`;
      ctx.fillText('The keeper guesses a corner. Wrong way, and it is a goal.', CANVAS_W / 2, 616);
    } else if (s.phase === 'done') {
      ctx.fillStyle = '#ffd23f';
      ctx.font = `bold 26px ${FONT}`;
      ctx.fillText(s.winner === 'home' ? 'Shomal Stars win the shootout!' : 'Alborz Eagles win the shootout.', CANVAS_W / 2, 500);
      this.button(CANVAS_W / 2 - 160, 544, 320, 60, 'SEE FULL TIME  ▶', 'pen:fulltime', true);
    }
  }
}
