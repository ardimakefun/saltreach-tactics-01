// SALTREACH HUD: turn-order ribbon, unit card, ability buttons, damage
// preview, forecast banner, battle log, and the title / draft / end screens.
import { CLASSES } from './data-maps.js';
import { activeUnit, forecastTiles, living, unitById } from './tide-engine.js';
import {
  PANEL, abilityRect, againRect, beginRect, draftRect, drawUnitFigure,
  roundRect, text, waitRect,
} from './render-board.js';

function panelBox(ctx, x, y, w, h, fill = 'rgba(13,34,48,0.94)') {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(232,220,192,0.30)'; ctx.lineWidth = 1.6; ctx.stroke();
}

export function drawHeader(ctx, G, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, 80);
  grad.addColorStop(0, '#12384e'); grad.addColorStop(1, '#0b2436');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 80);
  ctx.fillStyle = 'rgba(255,209,102,0.9)'; ctx.fillRect(0, 78, 1280, 2.5);
  text(ctx, 'SALTREACH', 26, 27, 31, '#ffe9b0', 'left', 'bold', 'Georgia, serif');
  text(ctx, 'low-tide tactics · the map floods on schedule', 27, 56, 14.5, '#a8c8d8', 'left', 'normal');
  text(ctx, G.map.name, 330, 24, 19, '#e8dcc0', 'left');
  const hazard = G.map.hazard;
  const tiles = forecastTiles(G).length;
  const banner = hazard === 'tide'
    ? '🌊 ROUND ' + G.round + ' · TIDE FLOODS ' + tiles + ' TILES AT ROUND END'
    : '🌋 ROUND ' + G.round + ' · VENTS ERUPT ON ' + tiles + ' TILES AT ROUND END';
  ctx.font = 'bold 14px Verdana, sans-serif';
  const bw = ctx.measureText(banner).width + 26;
  ctx.fillStyle = hazard === 'tide' ? 'rgba(16,110,160,0.95)' : 'rgba(160,64,24,0.95)';
  roundRect(ctx, 330, 42, bw, 28, 8); ctx.fill();
  text(ctx, banner, 343, 56.5, 14, '#ffffff', 'left', 'bold', 'Verdana, sans-serif');
  // turn-order ribbon: every living unit, active one raised and ringed
  text(ctx, 'TURN ORDER', 1254, 16, 11, '#8fb4c4', 'right', 'bold', 'Verdana, sans-serif');
  const order = G.order.map(id => unitById(G, id)).filter(Boolean);
  const chipW = 52;
  let rx = 1254 - order.length * chipW;
  order.forEach((unit, i) => {
    const active = i === G.turnIdx && G.phase === 'play';
    const cx = rx + i * chipW + chipW / 2;
    const cy = active ? 47 : 52;
    ctx.fillStyle = unit.dead ? 'rgba(60,60,66,0.8)' : unit.side === 'hero' ? 'rgba(20,80,96,0.95)' : 'rgba(96,34,44,0.95)';
    roundRect(ctx, cx - 23, cy - 24, 46, 48, 9); ctx.fill();
    ctx.strokeStyle = active ? '#ffd166' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = active ? 3.4 : 1.4; ctx.stroke();
    if (unit.dead) {
      text(ctx, '✕', cx, cy, 24, '#9aa3ad', 'center');
    } else {
      drawUnitFigure(ctx, unit, cx, cy + 8, 0.52, time, false);
      const frac = Math.max(0, unit.hp / unit.maxhp);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(cx - 17, cy + 17, 34, 5);
      ctx.fillStyle = frac > 0.4 ? '#57d977' : '#ff5d4d';
      ctx.fillRect(cx - 17, cy + 17, 34 * frac, 5);
    }
    if (active) text(ctx, '▼', cx, cy - 32, 15, '#ffd166', 'center');
  });
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH = 19, weight = 'normal') {
  ctx.font = weight + ' ' + size + 'px Georgia, serif';
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'left', weight);
      line = word; yy += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', weight);
  return yy + lineH;
}

export function drawPanel(ctx, G, view, time) {
  panelBox(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  const unit = activeUnit(G);
  if (!unit) return;
  const c = CLASSES[unit.cls];
  const mine = unit.side === 'hero' && G.phase === 'play';
  text(ctx, G.phase !== 'play' ? 'SALTREACH' : mine ? '⚑ YOUR MOVE' : '☠ ENEMY MOVE',
    PANEL.x + 16, PANEL.y + 24, 16, mine ? '#ffd166' : '#ff9a8a', 'left', 'bold', 'Verdana, sans-serif');
  text(ctx, 'Foes left: ' + living(G, 'foe').length + ' · Heroes: ' + living(G, 'hero').length,
    PANEL.x + PANEL.w - 16, PANEL.y + 24, 13.5, '#a8c8d8', 'right', 'bold', 'Verdana, sans-serif');
  // unit card
  ctx.fillStyle = 'rgba(255,244,214,0.08)';
  roundRect(ctx, PANEL.x + 12, PANEL.y + 40, PANEL.w - 24, 108, 10); ctx.fill();
  drawUnitFigure(ctx, unit, PANEL.x + 58, PANEL.y + 102, 1.05, time, mine);
  text(ctx, unit.name, PANEL.x + 108, PANEL.y + 62, 25, '#fff3d0', 'left');
  text(ctx, c.name + ' · ' + c.role, PANEL.x + 108, PANEL.y + 88, 15.5, c.color, 'left', 'bold', 'Verdana, sans-serif');
  const frac = Math.max(0, unit.hp / unit.maxhp);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, PANEL.x + 108, PANEL.y + 102, 190, 16, 5); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#57d977' : frac > 0.25 ? '#ffc94d' : '#ff5d4d';
  if (frac > 0) { roundRect(ctx, PANEL.x + 109, PANEL.y + 103, 188 * frac, 14, 4); ctx.fill(); }
  text(ctx, 'HP ' + unit.hp + ' / ' + unit.maxhp, PANEL.x + 203, PANEL.y + 110.5, 13, '#10202a', 'center', 'bold', 'Verdana, sans-serif');
  const pips = [];
  if (unit.poison > 0) pips.push('☣ poison ' + unit.poison);
  if (unit.root > 0) pips.push('🕸 rooted');
  if (unit.slow > 0) pips.push('🐌 slowed');
  text(ctx, 'Move ' + (mine ? unit.moveLeft : unit.move) + ' · Init ' + unit.init + (pips.length ? ' · ' + pips.join(' ') : ''),
    PANEL.x + 108, PANEL.y + 134, 14, '#cfe0e8', 'left', 'bold', 'Verdana, sans-serif');
  wrapText(ctx, c.blurb, PANEL.x + 16, PANEL.y + 166, PANEL.w - 32, 14.5, '#b9cfd9', 19, 'italic');
  // abilities
  c.abilities.forEach((ability, i) => {
    const r = abilityRect(i);
    const selected = mine && G.abilityIdx === i && !unit.acted;
    const cd = unit.cds[ability.id] || 0;
    const spent = unit.acted || cd > 0 || !mine;
    ctx.fillStyle = selected ? 'rgba(255,209,102,0.24)' : 'rgba(255,244,214,0.07)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.strokeStyle = selected ? '#ffd166' : 'rgba(232,220,192,0.28)';
    ctx.lineWidth = selected ? 3 : 1.5; ctx.stroke();
    text(ctx, ability.icon, r.x + 30, r.y + 26, 27, '#fff', 'center');
    text(ctx, (i + 1) + ' · ' + ability.name, r.x + 58, r.y + 20, 18, spent ? '#8a9aa4' : '#fff3d0', 'left', 'bold', 'Verdana, sans-serif');
    const range = ability.range[0] === ability.range[1] ? ability.range[0] : ability.range[0] + '–' + ability.range[1];
    text(ctx, 'range ' + range + (cd > 0 ? ' · cooldown ' + cd : ''), r.x + r.w - 12, r.y + 20, 13,
      cd > 0 ? '#ff9a8a' : '#a8c8d8', 'right', 'bold', 'Verdana, sans-serif');
    wrapText(ctx, ability.text, r.x + 58, r.y + 44, r.w - 70, 13.5, spent ? '#7d8f99' : '#cfe0e8', 17);
  });
  // preview / hint box
  const py = 430;
  ctx.fillStyle = view.preview ? 'rgba(120,40,30,0.55)' : 'rgba(255,244,214,0.06)';
  roundRect(ctx, PANEL.x + 12, py, PANEL.w - 24, 46, 9); ctx.fill();
  ctx.strokeStyle = view.preview ? '#ff8a70' : 'rgba(232,220,192,0.22)'; ctx.lineWidth = 1.6; ctx.stroke();
  if (view.preview) {
    const p = view.preview;
    const head = p.heal
      ? '✚ Heal ' + view.target.name + ' for ' + p.heal
      : '⚔ ' + view.target.name + ': ' + p.dmg + ' dmg · ' + p.hit + '% hit' + (p.lethal ? ' · LETHAL' : '');
    text(ctx, head, PANEL.x + 24, py + 15, 16.5, '#ffe9d8', 'left', 'bold', 'Verdana, sans-serif');
    text(ctx, p.notes.length ? p.notes.join(' · ') : 'clean shot, no cover',
      PANEL.x + 24, py + 34, 13.5, '#ffc9b0', 'left', 'bold', 'Verdana, sans-serif');
  } else {
    text(ctx, view.hint || 'Blue tiles: move. Red rings: targets.',
      PANEL.x + 24, py + 15, 14.5, '#e8dcc0', 'left', 'bold', 'Verdana, sans-serif');
    text(ctx, 'Hatched tiles flood / erupt at round end.',
      PANEL.x + 24, py + 34, 13.5, '#a8c8d8', 'left', 'normal', 'Verdana, sans-serif');
  }
  // wait button
  const wr = waitRect();
  ctx.fillStyle = mine ? '#1d6f8e' : 'rgba(80,96,106,0.6)';
  roundRect(ctx, wr.x, wr.y, wr.w, wr.h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, mine ? '⏭  WAIT / END TURN  (Space)' : '… enemy is moving …',
    wr.x + wr.w / 2, wr.y + wr.h / 2 + 1, 16.5, '#ffffff', 'center', 'bold', 'Verdana, sans-serif');
  // battle log
  text(ctx, 'BATTLE LOG', PANEL.x + 16, 538, 12, '#8fb4c4', 'left', 'bold', 'Verdana, sans-serif');
  G.log.slice(0, 5).forEach((line, i) => {
    ctx.font = '13.5px Georgia, serif';
    let shown = line;
    while (ctx.measureText(shown).width > PANEL.w - 32 && shown.length > 8) shown = shown.slice(0, -2);
    if (shown !== line) shown = shown.trimEnd() + '…';
    text(ctx, '· ' + shown, PANEL.x + 16, 558 + i * 18, 13.5, i === 0 ? '#f0e6cc' : '#9fb8c4', 'left', 'normal');
  });
}

export function drawFooter(ctx, G) {
  ctx.fillStyle = 'rgba(9,28,40,0.95)';
  ctx.fillRect(0, 652, 1280, 68);
  ctx.fillStyle = 'rgba(255,209,102,0.55)'; ctx.fillRect(0, 652, 1280, 2);
  text(ctx, '🎯 ' + G.map.objective, 26, 674, 17, '#ffe9b0', 'left');
  text(ctx, 'Click blue tile to move · click red-ringed foe to strike · 1/2 ability · WASD+Enter cursor · Space wait · R restart map · M mute' +
    (G.relics.length ? ' · Relics: ' + G.relics.join(', ') : ''),
    26, 700, 14, '#a8c8d8', 'left', 'normal', 'Verdana, sans-serif');
}

function overlayCard(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,18,28,0.72)';
  ctx.fillRect(0, 80, 1280, 572);
  panelBox(ctx, x, y, w, h, 'rgba(14,38,54,0.97)');
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}

export function drawTitle(ctx, G, time) {
  overlayCard(ctx, 250, 118, 780, 500);
  text(ctx, 'SALTREACH', 640, 176, 62, '#ffe9b0', 'center');
  text(ctx, 'LOW-TIDE TACTICS', 640, 222, 21, '#7fe3ff', 'center', 'bold', 'Verdana, sans-serif');
  wrapText(ctx, 'Four tide-walkers. Three maps. One forecast: the hatched tiles flood at the end of every round — ' +
    'so shove, drag and net the raiders into the water, and never end your turn standing on a wave.',
    330, 262, 620, 18, '#e8dcc0', 26);
  const lines = [
    '🌊  Tide & vents strike on schedule — the forecast is your best weapon',
    '⚒  Shove · 🪝 pull · 🕸 net · ⇄ swap — position kills more than damage',
    '⚑  Individual initiative ribbon: who acts next is always on screen',
    '🎯  Every shot previews damage, hit % and why it might miss',
  ];
  lines.forEach((line, i) => text(ctx, line, 345, 356 + i * 34, 17, '#cfe0e8', 'left', 'bold', 'Verdana, sans-serif'));
  const r = beginRect();
  const pulse = 0.9 + Math.sin(time * 4) * 0.1;
  ctx.fillStyle = '#c96a2c';
  roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,176,' + pulse + ')'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '⚔  BEGIN THE CROSSING', r.x + r.w / 2, r.y + r.h / 2 + 1, 20, '#ffffff', 'center', 'bold', 'Verdana, sans-serif');
  text(ctx, 'mouse or WASD + Enter · sound on first click · M mute', 640, 602, 13.5, '#8fb4c4', 'center', 'normal', 'Verdana, sans-serif');
}

export function drawDraft(ctx, G, time) {
  overlayCard(ctx, 130, 140, 1020, 470);
  text(ctx, '🏆 MAP CLEARED — ' + G.map.name, 640, 186, 32, '#ffe9b0', 'center');
  text(ctx, 'The crew salvages one relic from the wreck. Choose:', 640, 224, 18, '#cfe0e8', 'center', 'normal');
  G.draftChoices.forEach((relic, i) => {
    const r = draftRect(i);
    const hover = G.hoverCard === i;
    ctx.fillStyle = hover ? 'rgba(255,209,102,0.22)' : 'rgba(255,244,214,0.08)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
    ctx.strokeStyle = hover ? '#ffd166' : 'rgba(232,220,192,0.4)';
    ctx.lineWidth = hover ? 3.4 : 1.8; ctx.stroke();
    text(ctx, relic.icon, r.x + r.w / 2, r.y + 62, 58, '#fff', 'center');
    text(ctx, relic.name, r.x + r.w / 2, r.y + 122, 23, '#fff3d0', 'center');
    // centred wrap
    ctx.font = '16px Georgia, serif';
    const words = relic.text.split(' ');
    let line = '', yy = r.y + 156;
    for (const word of words) {
      const trial = line ? line + ' ' + word : word;
      if (ctx.measureText(trial).width > r.w - 44 && line) {
        text(ctx, line, r.x + r.w / 2, yy, 16, '#cfe0e8', 'center', 'normal');
        line = word; yy += 23;
      } else line = trial;
    }
    if (line) text(ctx, line, r.x + r.w / 2, yy, 16, '#cfe0e8', 'center', 'normal');
    text(ctx, 'press ' + (i + 1), r.x + r.w / 2, r.y + r.h - 24, 13, '#8fb4c4', 'center', 'bold', 'Verdana, sans-serif');
  });
  text(ctx, 'Heroes heal 10 between maps · relics stack for the whole crossing', 640, 578, 15, '#a8c8d8', 'center', 'normal', 'Verdana, sans-serif');
}

export function drawEnd(ctx, G, time) {
  overlayCard(ctx, 300, 150, 680, 450);
  const won = G.phase === 'campaign';
  text(ctx, won ? '🌅 THE LEDGER IS YOURS' : '🌊 THE TIDE KEEPS THE CREW', 640, 222, 38,
    won ? '#ffe9b0' : '#ff9a8a', 'center');
  wrapText(ctx, won
    ? 'Three maps crossed, every forecast read aloud. The Saltreach ledger names your crew as its new tide-keepers.'
    : 'The flats close over the last lantern. The forecast was right, as always — read it earlier next crossing.',
    380, 272, 520, 18, '#e8dcc0', 26);
  const rows = [
    ['Maps cleared', G.stats.mapsCleared + ' / 3'],
    ['Foes defeated', G.stats.kills + ''],
    ['Swept into the water', G.stats.drowned + ''],
    ['Activations taken', G.stats.turns + ''],
    ['Relics carried', G.relics.length ? G.relics.join(', ') : 'none'],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, 420, 356 + i * 32, 17, '#a8c8d8', 'left', 'normal', 'Verdana, sans-serif');
    text(ctx, value, 860, 356 + i * 32, 17, '#fff3d0', 'right', 'bold', 'Verdana, sans-serif');
  });
  const r = againRect();
  ctx.fillStyle = '#c96a2c';
  roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
  ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 2.6; ctx.stroke();
  text(ctx, '↻  CROSS AGAIN', r.x + r.w / 2, r.y + r.h / 2 + 1, 20, '#ffffff', 'center', 'bold', 'Verdana, sans-serif');
}
