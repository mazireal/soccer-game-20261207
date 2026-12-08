// Game entry: loop, menu clicks, mute key and the staged-screenshot hook.
// One job: wire Match + Renderer + Input together and keep the frame loop running.
import { CANVAS_W, CANVAS_H } from './config.js';
import { Match, SCREENS } from './match.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const match = new Match(7);
const renderer = new Renderer(canvas);
const input = new Input(canvas);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

// Keyboard shortcuts that live outside the match: mute.
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'm') {
    const muted = match.sounds.toggleMute();
    match.message = muted ? 'Muted' : 'Sound on';
    setTimeout(() => { match.message = null; }, 1200);
  }
});

// Menu clicks: the renderer rebuilds hitRegions every frame; resolve them here.
function resolveClick(click) {
  for (const r of renderer.hitRegions) {
    if (click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h) {
      return r.id;
    }
  }
  return null;
}

function handleClick(click) {
  const id = resolveClick(click);
  if (!id) return;
  match.sounds.ensure();
  match.sounds.click();
  if (id.startsWith('tactic:')) {
    match.setFormation(id.slice(7));
    return;
  }
  if (id.startsWith('diff:')) {
    match.setDifficulty(id.slice(5));
    return;
  }
  if (id.startsWith('mode:')) {
    match.setMode(id.slice(5));
    return;
  }
  if (id.startsWith('weather:')) {
    match.setWeather(id.slice(8));
    return;
  }
  if (id.startsWith('pen:')) {
    if (id === 'pen:fulltime') match.finishShootout();
    else match.takePenaltyKick(id.slice(4));
    return;
  }
  if (id === 'start') { input.consumeEdges(); match.startMatch(); }
  if (id === 'resume') match.resumeSecondHalf();
  if (id === 'restart') {
    match.screen = SCREENS.MENU;
    match.score = { home: 0, away: 0 };
    match.clock = 0;
    match.half = 1;
    match.resetPositions('home');
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Clicks on menus are handled here; clicks on the pitch go to the match.
  if (input.click && (match.screen === SCREENS.MENU || match.screen === SCREENS.HALF || match.screen === SCREENS.FULL || match.screen === SCREENS.SHOOTOUT)) {
    const click = input.click;
    input.click = null;
    handleClick(click);
  }
  if (!shot) {
    match.update(dt, input);
  }
  renderer.render(match, input);
  requestAnimationFrame(frame);
}

if (shot) {
  applyShot(match, shot, seed);
  // Staged shots are stills: render once per frame without advancing the match.
  renderer.render(match, input);
  requestAnimationFrame(frame);
} else {
  requestAnimationFrame(frame);
}

// Expose the match for play-testing from the console.
window.__match = match;
