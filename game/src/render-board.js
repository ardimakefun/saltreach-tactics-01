// SALTREACH board renderer: painterly terrain, forecast hatching, range
// overlays, distinct unit silhouettes, intents, and combat effects.
import { CLASSES, COLS, ROWS } from './data-maps.js';
import {
  activeUnit, forecastTiles, hasCover, inForecast, intentFor, key,
  moveRange, terrainAt, validTargets,
} from './tide-engine.js';

export const BOARD = { x: 24, y: 86, tile: 80 };
export const PANEL = { x: 920, y: 86, w: 336, h: 558 };
export const tileCenter = (x, y) => ({
  x: BOARD.x + x * BOARD.tile + BOARD.tile / 2,
  y: BOARD.y + y * BOARD.tile + BOARD.tile / 2,
});
export const abilityRect = i => ({ x: PANEL.x + 14, y: 280 + i * 72, w: PANEL.w - 28, h: 64 });
export const waitRect = () => ({ x: PANEL.x + 14, y: 482, w: PANEL.w - 28, h: 40 });
export const draftRect = i => ({ x: 190 + i * 310, y: 250, w: 280, h: 250 });
export const beginRect = () => ({ x: 330, y: 520, w: 280, h: 58 });
export const againRect = () => ({ x: 500, y: 520, w: 280, h: 58 });

function hash(x, y, n = 0) {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold', font = 'Georgia, serif') {
  ctx.font = weight + ' ' + size + 'px ' + font;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

const TERRAIN_FILL = {
  '.': ['#d9bd8a', '#cdb07c'], ',': ['#b49a6e', '#a78c60'], '~': ['#1d6f8e', '#155a78'],
  '#': ['#8d8578', '#7a7264'], '^': ['#c99a63', '#b88955'], g: ['#a9ad6d', '#989c5c'],
  '=': ['#9a6b42', '#875c36'], '*': ['#d9bd8a', '#cdb07c'], v: ['#5a4a44', '#4a3c38'],
  a: ['#7d7f8c', '#6a6c7a'],
};

function drawTerrainTile(ctx, G, x, y, time) {
  const px = BOARD.x + x * BOARD.tile, py = BOARD.y + y * BOARD.tile, t = BOARD.tile;
  const terrain = terrainAt(G, x, y);
  const [c1, c2] = TERRAIN_FILL[terrain] || TERRAIN_FILL['.'];
  const grad = ctx.createLinearGradient(px, py, px + t, py + t);
  grad.addColorStop(0, c1); grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, t, t);
  // deterministic ripple strokes so the board reads as painted, not flat —
  // kept faint and elongated so they never read as move-range dots
  ctx.strokeStyle = 'rgba(90,64,32,0.16)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const sx = px + 8 + hash(x, y, i) * (t - 34);
    const sy = py + 10 + hash(y, x, i + 9) * (t - 20);
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + 11, sy - 3.5, sx + 23, sy);
    ctx.stroke();
  }
  if (terrain === '~') {
    ctx.strokeStyle = 'rgba(190,240,255,0.55)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const wy = py + 18 + i * 22 + Math.sin(time * 1.6 + x * 1.3 + i) * 2.5;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + 8 + s * 16;
        const yy = wy + Math.sin(time * 2.2 + s * 1.4 + y) * 2.6;
        if (s === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.fillRect(px, py, t, 5);
  }
  if (terrain === 'g') {
    ctx.strokeStyle = '#5f7038'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const gx = px + 8 + hash(x, y, i + 40) * (t - 16);
      const gy = py + t - 8 - hash(y, x, i + 50) * 18;
      ctx.beginPath(); ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + 3, gy - 12, gx + (hash(x, y, i) - 0.5) * 10, gy - 20);
      ctx.stroke();
    }
  }
  if (terrain === '#' || terrain === 'a') {
    for (let i = 0; i < 3; i++) {
      const rx = px + 14 + i * 24 + hash(x, y, i) * 8;
      const ry = py + 52 - i * 12;
      const r = 17 - i * 3;
      ctx.fillStyle = i === 1 ? '#9b9484' : '#7e7668';
      if (terrain === 'a') ctx.fillStyle = i === 1 ? '#9295a4' : '#747786';
      ctx.beginPath();
      ctx.moveTo(rx - r, ry + 12); ctx.lineTo(rx - r * 0.4, ry - r); ctx.lineTo(rx + r * 0.5, ry - r * 0.8);
      ctx.lineTo(rx + r, ry + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.moveTo(rx - r * 0.4, ry - r); ctx.lineTo(rx + r * 0.5, ry - r * 0.8);
      ctx.lineTo(rx, ry + 2); ctx.closePath(); ctx.fill();
    }
    text(ctx, terrain === 'a' ? '▦' : 'COVER', px + t / 2, py + 12, 11, 'rgba(255,250,230,0.85)', 'center');
  }
  if (terrain === '^') {
    ctx.strokeStyle = 'rgba(90,55,25,0.5)'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 8 + i * 7, py + t - 10 - i * 9);
      ctx.lineTo(px + t - 8 - i * 7, py + t - 10 - i * 9);
      ctx.stroke();
    }
    text(ctx, '▲ HIGH', px + t / 2, py + 13, 11, '#5c3a17', 'center');
  }
  if (terrain === '=') {
    ctx.fillStyle = '#6e4a2a'; ctx.fillRect(px, py + 8, t, t - 16);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#a5764c' : '#96693f';
      ctx.fillRect(px + 3 + i * 16, py + 11, 13, t - 22);
    }
    ctx.strokeStyle = 'rgba(40,24,10,0.65)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 2, py + 10, t - 4, t - 20);
  }
  if (terrain === '*') {
    ctx.fillStyle = '#f3e5bd';
    ctx.beginPath(); ctx.arc(px + t / 2, py + t / 2, 21, 0, 7); ctx.fill();
    ctx.strokeStyle = '#b98a3e'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, '✚', px + t / 2, py + t / 2 + 1, 26, '#8a6420', 'center');
  }
  if (terrain === 'v') {
    ctx.strokeStyle = '#2c2320'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px + 12, py + 62); ctx.lineTo(px + 34, py + 40);
    ctx.lineTo(px + 46, py + 54); ctx.lineTo(px + 68, py + 24); ctx.stroke();
    const glow = 0.55 + Math.sin(time * 3 + x + y) * 0.3;
    ctx.strokeStyle = 'rgba(255,110,40,' + glow + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 12, py + 62); ctx.lineTo(px + 34, py + 40);
    ctx.lineTo(px + 46, py + 54); ctx.lineTo(px + 68, py + 24); ctx.stroke();
  }
  if (G.wet.has(key(x, y)) && terrain !== '~') {
    ctx.fillStyle = 'rgba(70,160,200,0.28)';
    ctx.fillRect(px, py + t - 18, t, 18);
    text(ctx, 'wet', px + t - 16, py + t - 9, 11, '#eaf7ff', 'center', 'bold', 'Verdana, sans-serif');
  }
  ctx.strokeStyle = 'rgba(46,32,18,0.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
}

function drawForecast(ctx, G, time) {
  const hazard = G.map.hazard;
  for (const [x, y] of forecastTiles(G)) {
    const px = BOARD.x + x * BOARD.tile, py = BOARD.y + y * BOARD.tile, t = BOARD.tile;
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, t, t); ctx.clip();
    ctx.fillStyle = hazard === 'tide' ? 'rgba(20,140,190,0.34)' : 'rgba(230,80,30,0.34)';
    ctx.fillRect(px, py, t, t);
    ctx.strokeStyle = hazard === 'tide' ? 'rgba(190,240,255,0.75)' : 'rgba(255,190,120,0.8)';
    ctx.lineWidth = 3;
    const shift = (time * 26) % 22;
    for (let d = -t; d < t * 2; d += 22) {
      ctx.beginPath(); ctx.moveTo(px + d + shift, py + t); ctx.lineTo(px + d + shift + t * 0.55, py); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = hazard === 'tide' ? '#7fe3ff' : '#ffb066'; ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 2, py + 2, t - 4, t - 4);
    // corner pill naming the scheduled hazard — once per flooded column
    // (vents are scattered, so each keeps its pill), not repeated per tile
    const columnTop = hazard !== 'tide' ||
      !forecastTiles(G).some(([fx, fy]) => fx === x && fy === y - 1);
    if (columnTop) {
      ctx.fillStyle = hazard === 'tide' ? 'rgba(8,80,120,0.94)' : 'rgba(120,44,14,0.94)';
      roundRect(ctx, px + 5, py + 5, 52, 19, 6); ctx.fill();
      text(ctx, hazard === 'tide' ? '≋ FLOOD' : '▲ ERUPT', px + 31, py + 15, 11.5, '#ffffff', 'center', 'bold', 'Verdana, sans-serif');
    }
  }
}

function drawOverlays(ctx, G, time) {
  const unit = activeUnit(G);
  if (!unit || unit.side !== 'hero' || G.phase !== 'play') return;
  const ability = CLASSES[unit.cls].abilities[G.abilityIdx];
  if (!unit.moved || unit.moveLeft > 0) {
    for (const cell of moveRange(G, unit).values()) {
      const px = BOARD.x + cell.x * BOARD.tile, py = BOARD.y + cell.y * BOARD.tile;
      ctx.fillStyle = 'rgba(40,150,255,0.30)';
      ctx.fillRect(px + 3, py + 3, BOARD.tile - 6, BOARD.tile - 6);
      ctx.strokeStyle = 'rgba(190,235,255,0.85)'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 4, py + 4, BOARD.tile - 8, BOARD.tile - 8);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.arc(px + BOARD.tile / 2, py + BOARD.tile / 2, 4.5, 0, 7); ctx.fill();
    }
  }
  if (!unit.acted && ability) {
    for (const target of validTargets(G, unit, ability)) {
      const c = tileCenter(target.x, target.y);
      const pulse = 30 + Math.sin(time * 5) * 3;
      ctx.strokeStyle = ability.ally ? '#8fe8a0' : '#ff5d4d'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(c.x, c.y, pulse, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(c.x, c.y, pulse + 5, 0, 7); ctx.stroke();
    }
  }
  if (G.hover && inBoardHover(G.hover)) {
    const px = BOARD.x + G.hover.x * BOARD.tile, py = BOARD.y + G.hover.y * BOARD.tile;
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 4, py + 4, BOARD.tile - 8, BOARD.tile - 8);
  }
  const cur = tileCenter(G.cursor.x, G.cursor.y);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.strokeRect(cur.x - 34, cur.y - 34, 68, 68);
  ctx.setLineDash([]);
}
const inBoardHover = h => h.x >= 0 && h.y >= 0 && h.x < COLS && h.y < ROWS;

function drawWeapon(ctx, weapon, color, flip) {
  ctx.save();
  ctx.scale(flip, 1);
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  if (weapon === 'hammer') {
    ctx.beginPath(); ctx.moveTo(16, 6); ctx.lineTo(30, -20); ctx.stroke();
    ctx.fillStyle = '#6b7280'; roundRect(ctx, 18, -34, 26, 17, 3); ctx.fill();
    ctx.fillStyle = '#9aa3ad'; ctx.fillRect(18, -34, 26, 5);
  } else if (weapon === 'harpoon') {
    ctx.beginPath(); ctx.moveTo(10, 14); ctx.lineTo(38, -26); ctx.stroke();
    ctx.fillStyle = '#d7e6ea';
    ctx.beginPath(); ctx.moveTo(38, -26); ctx.lineTo(30, -22); ctx.lineTo(36, -16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(240,230,200,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(34, -20); ctx.quadraticCurveTo(20, 8, 6, 20); ctx.stroke();
  } else if (weapon === 'staff') {
    ctx.beginPath(); ctx.moveTo(20, 22); ctx.lineTo(28, -28); ctx.stroke();
    ctx.fillStyle = '#8fe3ff';
    ctx.beginPath(); ctx.arc(29, -32, 8, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(26, -35, 3, 0, 7); ctx.fill();
  } else if (weapon === 'knives') {
    ctx.fillStyle = '#e8eef2';
    for (const s of [1, -1]) {
      ctx.beginPath();
      ctx.moveTo(s * 18, 8); ctx.lineTo(s * 34, -12); ctx.lineTo(s * 26, 12); ctx.closePath(); ctx.fill();
    }
  } else if (weapon === 'cutlass') {
    ctx.strokeStyle = '#d7e6ea'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(16, 8); ctx.quadraticCurveTo(36, -8, 34, -28); ctx.stroke();
  } else if (weapon === 'crossbow') {
    ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(8, -2); ctx.lineTo(36, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(30, -16); ctx.lineTo(30, 12); ctx.stroke();
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(30, -16); ctx.lineTo(16, -2); ctx.lineTo(30, 12); ctx.stroke();
  } else if (weapon === 'club') {
    ctx.fillStyle = '#6e4a2a';
    ctx.beginPath(); ctx.ellipse(30, -18, 11, 20, 0.5, 0, 7); ctx.fill();
  } else if (weapon === 'spit') {
    ctx.fillStyle = '#b7e38a';
    ctx.beginPath(); ctx.arc(26, -14, 9, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(36, -24, 5, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// One bold shape per class, drawn at the chest emblem (origin = unit centre).
function drawClassGlyph(ctx, cls, color) {
  ctx.save();
  ctx.translate(0, -2);
  ctx.strokeStyle = color; ctx.fillStyle = color;
  ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (cls === 'breaker') { // hammer head + handle
    ctx.fillRect(-6, -7, 12, 6);
    ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(0, 7); ctx.stroke();
  } else if (cls === 'harpooner') { // hook
    ctx.beginPath(); ctx.moveTo(3, -7); ctx.lineTo(3, 2);
    ctx.arc(-1, 2, 4, 0, Math.PI * 0.95); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, -7); ctx.lineTo(7, -4); ctx.stroke();
  } else if (cls === 'tidecaller') { // two waves
    for (const dy of [-3, 3]) {
      ctx.beginPath();
      ctx.moveTo(-7, dy); ctx.quadraticCurveTo(-3.5, dy - 4, 0, dy);
      ctx.quadraticCurveTo(3.5, dy + 4, 7, dy); ctx.stroke();
    }
  } else if (cls === 'gullrunner') { // gull wing
    ctx.beginPath(); ctx.moveTo(-7, 3); ctx.quadraticCurveTo(0, -8, 7, -5);
    ctx.quadraticCurveTo(1, -1, -2, 5); ctx.closePath(); ctx.fill();
  } else if (cls === 'raider') { // crossed cutlasses
    ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(6, 6);
    ctx.moveTo(6, -6); ctx.lineTo(-6, 6); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 2, 0, 7); ctx.fill();
  } else if (cls === 'crossbow') { // bolt triangle
    ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -6); ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill();
  } else if (cls === 'brute') { // anchor
    ctx.beginPath(); ctx.arc(0, -5, 2.6, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, 6);
    ctx.moveTo(-6, 1); ctx.quadraticCurveTo(0, 9, 6, 1); ctx.stroke();
  } else if (cls === 'spitter') { // venom droplet
    ctx.beginPath(); ctx.moveTo(0, -8);
    ctx.quadraticCurveTo(6, 1, 4.5, 4.5);
    ctx.quadraticCurveTo(2, 8, 0, 8);
    ctx.quadraticCurveTo(-2, 8, -4.5, 4.5);
    ctx.quadraticCurveTo(-6, 1, 0, -8); ctx.fill();
  }
  ctx.restore();
}

export function drawUnitFigure(ctx, unit, cx, cy, scale = 1, time = 0, active = false) {
  const c = CLASSES[unit.cls];
  const bob = active ? Math.sin(time * 5) * 2.4 : Math.sin(time * 2 + unit.x) * 0.8;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(scale, scale);
  // ground shadow + faction pedestal: heroes on a cyan/gold disc, foes on a
  // spiked crimson disc — faction reads instantly even at thumbnail size
  ctx.fillStyle = 'rgba(16,24,32,0.42)';
  ctx.beginPath(); ctx.ellipse(0, 31 - bob, 29, 9.5, 0, 0, 7); ctx.fill();
  if (unit.side === 'foe') {
    ctx.fillStyle = 'rgba(120,24,32,0.92)';
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const r = i % 2 ? 24 : 31;
      const px2 = Math.cos(ang) * r, py2 = 29 - bob + Math.sin(ang) * r * 0.34;
      if (i === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
    }
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(14,90,120,0.92)';
    ctx.beginPath(); ctx.ellipse(0, 29 - bob, 29, 10, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = unit.side === 'hero' ? (active ? '#ffd166' : '#38bdf8') : '#ef4444';
  ctx.lineWidth = active ? 4.5 : 3.2;
  ctx.beginPath(); ctx.ellipse(0, 29 - bob, 28, 9.5, 0, 0, 7); ctx.stroke();
  if (active) {
    ctx.strokeStyle = 'rgba(255,240,180,' + (0.55 + Math.sin(time * 5) * 0.3) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 29 - bob, 34, 12, 0, 0, 7); ctx.stroke();
  }
  const brute = unit.cls === 'brute';
  // silhouette width per class: broad Breaker/Brute, slim Gullrunner,
  // flared Tidecaller robe — shapes differ before colour is even read
  const widths = { brute: 31, breaker: 28, gullrunner: 17, tidecaller: 25, harpooner: 21 };
  const w = widths[unit.cls] || 22;
  // cloak / body with class colour, darker skirt, belt
  const bodyGrad = ctx.createLinearGradient(0, -18, 0, 30);
  bodyGrad.addColorStop(0, c.color); bodyGrad.addColorStop(1, c.dark);
  ctx.fillStyle = unit.flash > 0.4 ? '#ffffff' : bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w, 29); ctx.quadraticCurveTo(-w - 3, -6, -11, -16);
  ctx.lineTo(11, -16); ctx.quadraticCurveTo(w + 3, -6, w, 29);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(30,20,10,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  // two-tone cel shading: dark right flank, bright left shoulder
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-w, 29); ctx.quadraticCurveTo(-w - 3, -6, -11, -16);
  ctx.lineTo(11, -16); ctx.quadraticCurveTo(w + 3, -6, w, 29);
  ctx.closePath(); ctx.clip();
  ctx.fillStyle = 'rgba(8,16,30,0.26)';
  ctx.fillRect(2, -18, w + 4, 48);
  ctx.fillStyle = 'rgba(255,250,230,0.20)';
  ctx.beginPath(); ctx.ellipse(-w * 0.45, -8, w * 0.42, 15, 0.4, 0, 7); ctx.fill();
  ctx.restore();
  // faction trim: heroes wear a cream scarf band, foes a dark war sash
  ctx.fillStyle = unit.side === 'hero' ? '#f3e5bd' : '#2c1418';
  ctx.beginPath();
  ctx.moveTo(-12, -15); ctx.lineTo(12, -15); ctx.lineTo(9, -6); ctx.lineTo(-9, -6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,244,214,0.85)';
  ctx.fillRect(-w + 4, 10, (w - 4) * 2, 5);
  // chest emblem: a drawn class glyph (font icons render as identical
  // boxes in some browsers, so every class gets its own shape)
  ctx.fillStyle = 'rgba(255,248,225,0.95)';
  ctx.beginPath(); ctx.arc(0, -2, 10.5, 0, 7); ctx.fill();
  ctx.strokeStyle = c.dark; ctx.lineWidth = 2; ctx.stroke();
  drawClassGlyph(ctx, unit.cls, c.dark);
  // head + class headgear
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(0, -26, brute ? 14 : 12, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(30,20,10,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#2c2118';
  ctx.beginPath(); ctx.arc(-4.5, -27, 1.7, 0, 7); ctx.arc(4.5, -27, 1.7, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2c2118'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, -21, 4.5, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.fillStyle = c.dark;
  if (unit.cls === 'gullrunner') { // gull-feather cap
    ctx.beginPath(); ctx.arc(0, -31, 12, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, -38); ctx.quadraticCurveTo(20, -48, 27, -42); ctx.stroke();
  } else if (unit.cls === 'tidecaller') { // pointed hood
    ctx.beginPath(); ctx.moveTo(-13, -30); ctx.lineTo(2, -52); ctx.lineTo(13, -30); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'breaker' || unit.cls === 'brute') { // iron helm
    ctx.fillStyle = '#6b7280';
    ctx.beginPath(); ctx.arc(0, -30, 13, Math.PI, 0); ctx.fill();
    ctx.fillRect(-13, -32, 26, 5);
  } else if (unit.cls === 'harpooner' || unit.cls === 'crossbow') { // wide hat
    ctx.beginPath(); ctx.ellipse(0, -35, 19, 5.5, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -35, 10, Math.PI, 0); ctx.fill();
  } else { // bandana knot
    ctx.beginPath(); ctx.arc(0, -31, 12.5, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(11, -34); ctx.lineTo(22, -28); ctx.lineTo(12, -26); ctx.closePath(); ctx.fill();
  }
  drawWeapon(ctx, c.weapon, c.color, unit.side === 'hero' ? 1 : -1);
  ctx.restore();
}

function drawUnit(ctx, G, unit, time) {
  if (unit.dead) return;
  const c = tileCenter(unit.px, unit.py);
  const active = activeUnit(G) === unit && G.phase === 'play';
  drawUnitFigure(ctx, unit, c.x, c.y + 2, unit.cls === 'brute' ? 1.12 : 1, time, active);
  // name + HP bar (big enough to read on the contact sheet)
  const label = unit.name;
  ctx.font = 'bold 13px Verdana, sans-serif';
  const tw = Math.max(46, ctx.measureText(label).width + 12);
  ctx.fillStyle = unit.side === 'hero' ? 'rgba(16,52,66,0.88)' : 'rgba(66,20,26,0.88)';
  roundRect(ctx, c.x - tw / 2, c.y - 62, tw, 19, 6); ctx.fill();
  text(ctx, label, c.x, c.y - 52, 13, '#fff7e0', 'center', 'bold', 'Verdana, sans-serif');
  const bw = 52, frac = Math.max(0, unit.hp / unit.maxhp);
  ctx.fillStyle = 'rgba(10,10,10,0.72)';
  roundRect(ctx, c.x - bw / 2, c.y + 33, bw, 10, 4); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#57d977' : frac > 0.25 ? '#ffc94d' : '#ff5d4d';
  if (frac > 0) { roundRect(ctx, c.x - bw / 2 + 1, c.y + 34, (bw - 2) * frac, 8, 3); ctx.fill(); }
  text(ctx, unit.hp + '', c.x, c.y + 38.5, 10, '#10202a', 'center', 'bold', 'Verdana, sans-serif');
  // status pips
  const pips = [];
  if (unit.poison > 0) pips.push('☣');
  if (unit.root > 0) pips.push('🕸');
  if (unit.slow > 0) pips.push('🐌');
  if (hasCover(G, unit)) pips.push('🛡');
  if (inForecast(G, unit.x, unit.y)) pips.push(G.map.hazard === 'tide' ? '🌊!' : '🌋!');
  if (pips.length) text(ctx, pips.join(' '), c.x, c.y - 74, 14, '#fff', 'center');
  // enemy intent
  if (unit.side === 'foe' && G.phase === 'play') {
    const intent = intentFor(G, unit);
    if (intent) {
      ctx.font = 'bold 11px Verdana, sans-serif';
      const iw = ctx.measureText(intent.label).width + 14;
      ctx.fillStyle = intent.kind === 'attack' ? 'rgba(150,30,30,0.92)' : 'rgba(40,40,52,0.85)';
      roundRect(ctx, c.x - iw / 2, c.y + 46, iw, 17, 6); ctx.fill();
      text(ctx, intent.label, c.x, c.y + 54.5, 11, '#ffe9e0', 'center', 'bold', 'Verdana, sans-serif');
    }
  }
}

function drawFx(ctx, G) {
  for (const fx of G.fx) {
    const c = tileCenter(fx.x, fx.y);
    const a = Math.max(0, 1 - fx.t * 1.6);
    if (fx.kind === 'strike' || fx.kind === 'mend') {
      const from = tileCenter(fx.x2, fx.y2);
      ctx.strokeStyle = fx.kind === 'mend' ? 'rgba(140,255,170,' + a + ')' : 'rgba(255,220,140,' + a + ')';
      ctx.lineWidth = 5 - fx.t * 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(from.x, from.y - 18);
      ctx.quadraticCurveTo((from.x + c.x) / 2, Math.min(from.y, c.y) - 70, c.x, c.y - 14); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,' + a + ')';
      ctx.beginPath(); ctx.arc(c.x, c.y - 14, 10 + fx.t * 26, 0, 7); ctx.fill();
    } else {
      const colors = { splash: '#9fe8ff', erupt: '#ffb066', burst: fx.color || '#ffd166' };
      ctx.fillStyle = colors[fx.kind] || '#fff';
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + fx.x;
        const r = fx.t * 52;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(c.x + Math.cos(ang) * r, c.y - fx.t * 30 + Math.sin(ang) * r * 0.55, 4.5 - fx.t * 2.5, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
  for (const f of G.floats) {
    const c = tileCenter(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - f.t * 0.9);
    ctx.font = 'bold 24px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,16,22,0.85)';
    const yy = c.y - 58 - f.t * 44;
    ctx.strokeText(f.text, c.x, yy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, c.x, yy);
    ctx.globalAlpha = 1;
  }
}

export function drawBoard(ctx, G, time) {
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake * 7, (Math.random() - 0.5) * G.shake * 7);
  // board frame + sea around the flats
  ctx.fillStyle = '#0e2c3d';
  roundRect(ctx, BOARD.x - 10, BOARD.y - 10, COLS * BOARD.tile + 20, ROWS * BOARD.tile + 20, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,220,192,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, G, x, y, time);
  drawForecast(ctx, G, time);
  drawOverlays(ctx, G, time);
  const sorted = [...G.units].sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, G, unit, time);
  drawFx(ctx, G);
  ctx.restore();
}
