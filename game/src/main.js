// SALTREACH main: boot, input (mouse + keyboard), enemy pacing, shot staging
// for screenshots, and the render loop. Rules live in tide-engine.js.
import { CLASSES, RELICS } from './data-maps.js';
import {
  activeUnit, applyAbility, applyMove, attackPreview, createCampaign,
  endActivation, enemyActivation, key, living, moveRange, startMap,
  unitAt, validTargets,
} from './tide-engine.js';
import { BOARD, abilityRect, againRect, beginRect, drawBoard, draftRect, tileCenter, waitRect } from './render-board.js';
import { drawDraft, drawEnd, drawFooter, drawHeader, drawPanel, drawTitle } from './render-hud.js';
import { sfx } from './audio-synth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let G = createCampaign();
startMap(G, 0);
G.phase = 'title';
let enemyAt = 0;
let autoEndAt = 0;

function currentAbility() {
  const unit = activeUnit(G);
  return unit ? CLASSES[unit.cls].abilities[G.abilityIdx] : null;
}
function hoverTarget() {
  const unit = activeUnit(G);
  if (!unit || unit.side !== 'hero' || G.phase !== 'play' || unit.acted || !G.hover) return null;
  const ability = currentAbility();
  const target = unitAt(G, G.hover.x, G.hover.y);
  if (!target || !validTargets(G, unit, ability).includes(target)) return null;
  return { target, ability, preview: attackPreview(G, unit, target, ability) };
}
function viewModel() {
  const found = hoverTarget();
  const unit = activeUnit(G);
  let hint = 'Blue tiles: move. Red rings: targets.';
  if (unit && unit.side === 'hero' && G.phase === 'play') {
    if (!unit.acted && validTargets(G, unit, currentAbility()).length)
      hint = 'Click a red-ringed foe — preview is exact.';
    else if (!unit.moved) hint = unit.name + ': click a blue tile to move.';
    else if (!unit.acted) hint = 'No target in range — move or Wait.';
  }
  return found
    ? { preview: found.preview, target: found.target, hint }
    : { preview: null, target: null, hint };
}

function afterPlayerAction() {
  const unit = activeUnit(G);
  if (G.phase === 'draft') sfx.win();
  if (G.phase === 'campaign') sfx.win();
  if (G.phase === 'lost') sfx.lose();
  if (unit && unit.side === 'hero' && unit.moved && unit.acted && G.phase === 'play')
    autoEndAt = performance.now() + 520;
}

function clickTile(x, y) {
  const unit = activeUnit(G);
  if (!unit || unit.dead || unit.side !== 'hero' || G.phase !== 'play') return;
  G.cursor = { x, y };
  const ability = currentAbility();
  const target = unitAt(G, x, y);
  if (!unit.acted && target && validTargets(G, unit, ability).includes(target)) {
    const result = applyAbility(G, unit, target, ability);
    if (ability.heal || ability.swap) sfx.heal();
    else if (result.hit) { sfx.hit(); if (result.preview.disp && result.preview.disp.water) sfx.splash(); }
    else sfx.miss();
    afterPlayerAction();
    return;
  }
  if (moveRange(G, unit).has(key(x, y))) {
    if (applyMove(G, unit, { x, y })) { sfx.move(); afterPlayerAction(); }
    return;
  }
  if (target && target.side === 'hero') {
    G.hover = { x, y };
    sfx.select();
  }
}

function chooseDraft(i) {
  const relic = G.draftChoices[i];
  if (!relic || G.phase !== 'draft') return;
  G.relics.push(relic.id);
  sfx.heal();
  startMap(G, G.mapIdx + 1, true);
  G.log.unshift('Relic salvaged: ' + relic.name + '. ' + G.map.intro);
}

function restartCampaign() {
  const seed = Math.floor(Math.random() * 1e9);
  G = createCampaign(seed);
  startMap(G, 0);
  enemyAt = 0; autoEndAt = 0;
}

const inRect = (px, py, r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}
canvas.addEventListener('mousemove', event => {
  const p = canvasPoint(event);
  const tx = Math.floor((p.x - BOARD.x) / BOARD.tile);
  const ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
  G.hover = tx >= 0 && ty >= 0 && tx < 11 && ty < 7 ? { x: tx, y: ty } : null;
  G.hoverCard = G.draftChoices.findIndex((_, i) => inRect(p.x, p.y, draftRect(i)));
});
canvas.addEventListener('click', event => {
  const p = canvasPoint(event);
  sfx.select();
  if (G.phase === 'title') {
    if (inRect(p.x, p.y, beginRect())) { G.phase = 'play'; sfx.tide(); }
    return;
  }
  if (G.phase === 'draft') {
    const i = G.draftChoices.findIndex((_, idx) => inRect(p.x, p.y, draftRect(idx)));
    if (i >= 0) chooseDraft(i);
    return;
  }
  if (G.phase === 'campaign' || G.phase === 'lost') {
    if (inRect(p.x, p.y, againRect())) restartCampaign();
    return;
  }
  const unit = activeUnit(G);
  if (unit && unit.side === 'hero') {
    for (let i = 0; i < CLASSES[unit.cls].abilities.length; i++) {
      if (inRect(p.x, p.y, abilityRect(i))) { G.abilityIdx = i; return; }
    }
    if (inRect(p.x, p.y, waitRect())) { endActivation(G); return; }
  }
  const tx = Math.floor((p.x - BOARD.x) / BOARD.tile);
  const ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
  if (tx >= 0 && ty >= 0 && tx < 11 && ty < 7) clickTile(tx, ty);
});

window.addEventListener('keydown', event => {
  const k = event.key.toLowerCase();
  if (k === 'm') { sfx.toggleMute(); return; }
  if (G.phase === 'title' && (k === ' ' || k === 'enter')) { G.phase = 'play'; return; }
  if (G.phase === 'draft' && ['1', '2', '3'].includes(k)) { chooseDraft(Number(k) - 1); return; }
  if ((G.phase === 'campaign' || G.phase === 'lost') && (k === ' ' || k === 'enter')) { restartCampaign(); return; }
  if (G.phase !== 'play') return;
  if (k === 'r') { startMap(G, G.mapIdx); return; }
  if (k === '1' || k === '2') { G.abilityIdx = Number(k) - 1; sfx.select(); return; }
  if (k === ' ') {
    event.preventDefault();
    const unit = activeUnit(G);
    if (unit && unit.side === 'hero') endActivation(G);
    return;
  }
  const moves = { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] };
  if (moves[k]) {
    event.preventDefault();
    G.cursor.x = Math.max(0, Math.min(10, G.cursor.x + moves[k][0]));
    G.cursor.y = Math.max(0, Math.min(6, G.cursor.y + moves[k][1]));
    G.hover = { ...G.cursor };
  }
  if (k === 'enter') clickTile(G.cursor.x, G.cursor.y);
});

// Deterministic staged states for screenshots: real positions, HP, forecasts
// and previews, arranged the way a mid-battle board actually looks.
function stageShot(n) {
  const place = (name, x, y, hp) => {
    const u = G.units.find(unit => unit.name === name);
    if (u) { u.x = x; u.y = y; u.px = x; u.py = y; if (hp != null) u.hp = hp; }
    return u;
  };
  const activate = name => {
    const u = G.units.find(unit => unit.name === name);
    G.turnIdx = G.order.indexOf(u.id);
    u.moved = false; u.acted = false; u.moveLeft = u.move;
    G.abilityIdx = 0;
    return u;
  };
  if (n === 1) {
    startMap(G, 0);
    place('Wren', 2, 1, 25); place('Sella', 3, 2, 24); place('Mora', 1, 5, 20); place('Bram', 3, 4, 28);
    place('Rusk', 7, 2, 11); place('Kett', 8, 1, 14); place('Vane', 9, 2, 11);
    place('Odo', 8, 4, 9); place('Ilsa', 9, 5, 12);
    G.round = 1;
    activate('Sella');
    G.hover = { x: 7, y: 2 }; G.cursor = { x: 7, y: 2 };
    G.log = ['Sella: Rusk is one drag from the channel.',
      '🌊 Tide takes the hatched column at round end.'];
  } else if (n === 2) {
    G.relics = ['boots'];
    startMap(G, 1, false);
    place('Wren', 3, 1, 21); place('Sella', 2, 3, 24); place('Mora', 2, 5, 23); place('Bram', 4, 3, 30);
    place('Pell', 5, 3, 12); place('Hask', 7, 3, 26); place('Vane II', 9, 1, 9);
    place('Marn', 8, 4, 14); place('Ilsa II', 9, 5, 12);
    G.round = 2;
    activate('Bram');
    G.hover = { x: 5, y: 3 }; G.cursor = { x: 5, y: 3 };
    G.log = ['Pell stands on a vent. Bram can keep him there.',
      '🌋 Hatched vents erupt at round end — 5 damage.'];
  } else if (n === 3) {
    G.relics = ['boots', 'glass'];
    startMap(G, 2, false);
    place('Wren', 2, 1, 20); place('Sella', 1, 3, 24); place('Mora', 2, 3, 23); place('Bram', 3, 5, 27);
    place('Kett II', 4, 3, 12); place('Hask the Shelf', 8, 3, 23); place('Tove II', 9, 1, 11);
    place('Odo II', 7, 4, 14); place('Ilsa III', 9, 5, 10); place('Vane III', 10, 3, 11);
    G.round = 2;
    G.wet.add(key(4, 3));
    activate('Mora');
    G.hover = { x: 4, y: 3 }; G.cursor = { x: 4, y: 3 };
    G.log = ['Mora: wet stone, deep channel, one push.',
      '🌊 Flood takes both banks at round end.'];
  } else if (n === 4) {
    startMap(G, 0);
    place('Wren', 6, 2, 20); place('Sella', 5, 3, 24); place('Mora', 4, 5, 17); place('Bram', 7, 3, 26);
    for (const foe of living(G, 'foe')) { foe.dead = true; foe.hp = 0; }
    G.stats = { kills: 5, drowned: 2, turns: 23, mapsCleared: 1 };
    G.phase = 'draft';
    G.draftChoices = [RELICS[0], RELICS[1], RELICS[3]];
    G.hoverCard = 1;
    G.log = ['The flats are quiet. Two raiders went into the channel.'];
  }
  G.phase = n === 4 ? 'draft' : 'play';
  document.title = 'SALTREACH ready shot ' + n;
}

const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
if (shot >= 1 && shot <= 4) stageShot(shot);

function drawPushArrow() {
  const found = hoverTarget();
  if (!found || !found.preview.disp || !found.preview.disp.moved) return;
  const from = tileCenter(found.target.x, found.target.y);
  const to = tileCenter(found.preview.disp.x, found.preview.disp.y);
  ctx.strokeStyle = found.preview.disp.water ? '#7fe3ff' : '#ffd166';
  ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.setLineDash([12, 8]);
  ctx.beginPath(); ctx.moveTo(from.x, from.y - 6); ctx.lineTo(to.x, to.y - 6); ctx.stroke();
  ctx.setLineDash([]);
  const ang = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.fillStyle = found.preview.disp.water ? '#7fe3ff' : '#ffd166';
  ctx.beginPath();
  ctx.moveTo(to.x + Math.cos(ang) * 18, to.y - 6 + Math.sin(ang) * 18);
  ctx.lineTo(to.x + Math.cos(ang + 2.6) * 16, to.y - 6 + Math.sin(ang + 2.6) * 16);
  ctx.lineTo(to.x + Math.cos(ang - 2.6) * 16, to.y - 6 + Math.sin(ang - 2.6) * 16);
  ctx.closePath(); ctx.fill();
  if (found.preview.disp.water) {
    ctx.font = 'bold 17px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,30,44,0.9)';
    const labelX = to.x - 26;
    const labelY = Math.min(from.y, to.y) - 66;
    ctx.strokeText('INTO THE WATER +4', labelX, labelY);
    ctx.fillStyle = '#bdf0ff';
    ctx.fillText('INTO THE WATER +4', labelX, labelY);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += dt;
  // smooth unit glides toward their tiles
  for (const unit of G.units) {
    unit.px += (unit.x - unit.px) * Math.min(1, dt * 9);
    unit.py += (unit.y - unit.py) * Math.min(1, dt * 9);
    if (Math.abs(unit.x - unit.px) < 0.01) unit.px = unit.x;
    if (Math.abs(unit.y - unit.py) < 0.01) unit.py = unit.y;
    unit.flash = Math.max(0, unit.flash - dt * 3);
  }
  for (const fx of G.fx) fx.t += dt;
  G.fx = G.fx.filter(fx => fx.t < 0.85);
  for (const f of G.floats) f.t += dt;
  G.floats = G.floats.filter(f => f.t < 1.25);
  G.shake = Math.max(0, G.shake - dt * 2.2);
  // pacing: enemies act on a readable beat, finished heroes hand over
  const unit = activeUnit(G);
  if (G.phase === 'play' && unit && unit.side === 'foe' && !shot) {
    if (!enemyAt) enemyAt = now + 720;
    if (now >= enemyAt) {
      enemyAt = 0;
      const before = G.round;
      enemyActivation(G, unit);
      if (G.phase === 'play') {
        setTimeout(() => { if (G.phase === 'play') endActivation(G); }, 620);
      }
      if (G.round !== before) sfx.tide();
      else sfx.hit();
    }
  } else enemyAt = 0;
  if (autoEndAt && now >= autoEndAt) {
    autoEndAt = 0;
    const u = activeUnit(G);
    if (G.phase === 'play' && u && u.side === 'hero' && u.moved && u.acted) endActivation(G);
  }
  // paint
  const bg = ctx.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, '#0d2c40'); bg.addColorStop(1, '#071826');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1280, 720);
  drawHeader(ctx, G, G.time);
  drawBoard(ctx, G, G.time);
  drawPushArrow();
  drawPanel(ctx, G, viewModel(), G.time);
  drawFooter(ctx, G);
  if (G.phase === 'title') drawTitle(ctx, G, G.time);
  if (G.phase === 'draft') drawDraft(ctx, G, G.time);
  if (G.phase === 'campaign' || G.phase === 'lost') drawEnd(ctx, G, G.time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Headless playtest / debugging handle (read-mostly).
window.SALTREACH = {
  get state() {
    const unit = activeUnit(G);
    return {
      phase: G.phase, map: G.mapIdx, round: G.round,
      active: unit ? unit.name + ' (' + unit.side + ')' : null,
      heroes: living(G, 'hero').map(u => u.name + ' ' + u.hp + '@' + u.x + ',' + u.y),
      foes: living(G, 'foe').map(u => u.name + ' ' + u.hp + '@' + u.x + ',' + u.y),
      relics: G.relics, stats: G.stats, log: G.log.slice(0, 3),
    };
  },
  clickTile, chooseDraft,
  wait() { const u = activeUnit(G); if (u && u.side === 'hero') endActivation(G); },
  begin() { if (G.phase === 'title') G.phase = 'play'; },
};
