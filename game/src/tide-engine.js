// SALTREACH engine: initiative turns, pathfinding, combat preview, tide/vent
// forecasts, displacement into hazards, and the enemy brain. Pure state in,
// events out — rendering and input live in their own files.
import { CLASSES, COLS, HEROES, MAPS, RELICS, ROWS } from './data-maps.js';

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createCampaign(seed = 20261213) {
  return {
    rng: seededRandom(seed), mapIdx: 0, map: MAPS[0], units: [], order: [], turnIdx: 0,
    round: 1, phase: 'title', abilityIdx: 0, hover: null, cursor: { x: 1, y: 3 },
    flooded: new Set(), wet: new Set(), log: [], fx: [], floats: [], relics: [],
    draftChoices: [], stats: { kills: 0, drowned: 0, turns: 0, mapsCleared: 0 },
    message: '', subMessage: '', busyUntil: 0, heroHp: null, shake: 0, time: 0,
  };
}

function makeUnit(G, cls, name, side, x, y) {
  const c = CLASSES[cls];
  const relicHp = side === 'hero' && G.relics.includes('heart') ? 6 : 0;
  return {
    id: name + '-' + cls, cls, name, side, x, y, px: x, py: y,
    hp: c.hp + relicHp, maxhp: c.hp + relicHp,
    move: c.move + (side === 'hero' && G.relics.includes('boots') ? 1 : 0),
    init: c.init + (side === 'hero' && G.relics.includes('bell') ? 2 : 0),
    cds: {}, poison: 0, slow: 0, root: 0, flash: 0, dead: false,
    moved: false, acted: false, moveLeft: 0,
  };
}

export function startMap(G, mapIdx, keepHeroHp = false) {
  G.mapIdx = mapIdx;
  G.map = MAPS[mapIdx];
  G.round = 1; G.turnIdx = 0; G.abilityIdx = 0;
  G.flooded = new Set(); G.wet = new Set(); G.fx = []; G.floats = [];
  const heroes = HEROES.map((h, i) => {
    const [x, y] = G.map.heroes[i];
    const u = makeUnit(G, h.cls, h.name, 'hero', x, y);
    if (keepHeroHp && G.heroHp && G.heroHp[h.name] != null) {
      u.hp = Math.max(1, Math.min(u.maxhp, G.heroHp[h.name] + 10));
    }
    return u;
  });
  const foes = G.map.foes.map(f => makeUnit(G, f.cls, f.name, 'foe', f.at[0], f.at[1]));
  G.units = [...heroes, ...foes];
  G.order = [...G.units].sort((a, b) => b.init - a.init || a.name.localeCompare(b.name)).map(u => u.id);
  G.log = [G.map.intro, G.map.objective];
  G.phase = 'play';
  beginActivation(G);
  return G;
}

export const unitById = (G, id) => G.units.find(u => u.id === id);
export const activeUnit = G => unitById(G, G.order[G.turnIdx]);
export const unitAt = (G, x, y) => G.units.find(u => !u.dead && u.x === x && u.y === y);
export const living = (G, side) => G.units.filter(u => !u.dead && (!side || u.side === side));

export function terrainAt(G, x, y) {
  if (!inBoard(x, y)) return '#';
  if (G.flooded.has(key(x, y))) return '~';
  return G.map.rows[y][x];
}
export const isWater = (G, x, y) => terrainAt(G, x, y) === '~';
export const isBlockedTerrain = (G, x, y) => ['#', 'a', '~'].includes(terrainAt(G, x, y));
export function moveCost(G, x, y) {
  const t = terrainAt(G, x, y);
  if (['#', 'a', '~'].includes(t)) return Infinity;
  if (t === '^') return 2;
  if (G.wet.has(key(x, y))) return 2;
  return 1;
}
export function hasCover(G, u) {
  if (terrainAt(G, u.x, u.y) === 'g') return true;
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
    ['#', 'a'].includes(terrainAt(G, u.x + dx, u.y + dy)));
}
export const forecastTiles = (G, round = G.round) => G.map.tide[round] || [];
export const inForecast = (G, x, y) => forecastTiles(G).some(([fx, fy]) => fx === x && fy === y);

// Dijkstra over move costs; returns Map key -> {x, y, cost, path:[keys]}.
export function moveRange(G, unit) {
  const out = new Map();
  if (unit.root > 0 || unit.moveLeft <= 0) return out;
  const start = key(unit.x, unit.y);
  const best = new Map([[start, 0]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0, path: [start] }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y))) continue;
    if (!(cur.x === unit.x && cur.y === unit.y)) out.set(key(cur.x, cur.y), cur);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const step = moveCost(G, nx, ny);
      if (!isFinite(step)) continue;
      const occupant = unitAt(G, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > unit.moveLeft) continue;
      if (best.has(key(nx, ny)) && best.get(key(nx, ny)) <= cost) continue;
      best.set(key(nx, ny), cost);
      queue.push({ x: nx, y: ny, cost, path: [...cur.path, key(nx, ny)] });
    }
  }
  for (const [k, v] of [...out]) if (unitAt(G, v.x, v.y)) out.delete(k);
  return out;
}

export function abilityRange(G, unit, ability) {
  let [lo, hi] = ability.range;
  if (unit.side === 'hero' && G.relics.includes('hook') && ['harpoon', 'surge'].includes(ability.id)) hi += 1;
  return [lo, hi];
}
export const abilityReady = (unit, ability) => !(unit.cds[ability.id] > 0);

export function validTargets(G, unit, ability) {
  if (!abilityReady(unit, ability)) return [];
  const [lo, hi] = abilityRange(G, unit, ability);
  return living(G).filter(t => {
    if (ability.ally ? t.side !== unit.side : t.side === unit.side) return false;
    if (ability.swap && t === unit) return false;
    const d = dist(unit, t);
    return d >= lo && d <= hi;
  });
}

// Where a push/pull would put the target, and what the water does to it.
export function displacementPreview(G, attacker, target, ability) {
  if (!ability.push && !ability.pull) return null;
  if (target.cls === 'brute') return { anchored: true, x: target.x, y: target.y, water: false };
  const steps = ability.push || ability.pull;
  const dir = ability.push
    ? { x: Math.sign(target.x - attacker.x), y: Math.sign(target.y - attacker.y) }
    : { x: Math.sign(attacker.x - target.x), y: Math.sign(attacker.y - target.y) };
  if (Math.abs(target.x - attacker.x) >= Math.abs(target.y - attacker.y)) dir.y = 0; else dir.x = 0;
  let x = target.x, y = target.y, water = false, blocked = false;
  for (let i = 0; i < steps; i++) {
    const nx = x + dir.x, ny = y + dir.y;
    if (!inBoard(nx, ny) || ['#', 'a'].includes(terrainAt(G, nx, ny)) || unitAt(G, nx, ny)) { blocked = true; break; }
    x = nx; y = ny;
    if (isWater(G, x, y)) { water = true; break; }
  }
  return { x, y, water, blocked, moved: x !== target.x || y !== target.y };
}

export function attackPreview(G, attacker, target, ability) {
  const cover = !ability.ally && hasCover(G, target);
  const high = terrainAt(G, attacker.x, attacker.y) === '^' && terrainAt(G, target.x, target.y) !== '^';
  let hit = 90 - (cover ? 20 : 0) + (high ? 10 : 0);
  if (attacker.side === 'hero' && G.relics.includes('glass')) hit += 10;
  hit = Math.max(50, Math.min(98, hit));
  let dmg = ability.dmg || 0;
  const notes = ['base 90%'];
  if (cover) notes.push('cover −20%');
  if (high) notes.push('high ground +10%');
  if (ability.flank && living(G, attacker.side).some(u => u !== attacker && dist(u, target) === 1)) {
    dmg += ability.flank; notes.push('flank +' + ability.flank);
  }
  if (ability.waterBonus && (G.wet.has(key(target.x, target.y)) || isWater(G, target.x, target.y) ||
      [[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dy]) => isWater(G, target.x + dx, target.y + dy)))) {
    dmg += ability.waterBonus; notes.push('wet target +' + ability.waterBonus);
  }
  const disp = displacementPreview(G, attacker, target, ability);
  if (disp && disp.water) { dmg += 4; notes.push('INTO THE WATER +4'); }
  if (disp && disp.anchored) notes.push('anchored — cannot be moved');
  if (inForecast(G, target.x, target.y)) notes.push(G.map.hazard === 'tide' ? 'floods at round end!' : 'vent erupts at round end!');
  return { hit, dmg, heal: ability.heal || 0, cover, high, disp, notes, lethal: dmg >= target.hp };
}

function floatText(G, x, y, text, color) {
  G.floats.push({ x, y, text, color, t: 0 });
}
function logLine(G, text) {
  G.log.unshift(text);
  G.log = G.log.slice(0, 7);
}
export { logLine, floatText };

export function damageUnit(G, unit, amount, cause) {
  if (unit.dead || amount <= 0) return;
  unit.hp -= amount;
  unit.flash = 1;
  floatText(G, unit.x, unit.y, '-' + amount, unit.side === 'hero' ? '#ff9a8a' : '#ffd166');
  if (unit.hp <= 0) {
    unit.hp = 0; unit.dead = true;
    G.fx.push({ kind: 'burst', x: unit.x, y: unit.y, color: CLASSES[unit.cls].color, t: 0 });
    logLine(G, unit.name + ' is down' + (cause ? ' — ' + cause : '') + '.');
    if (unit.side === 'foe') G.stats.kills++;
  }
}

function sweepToDry(G, unit) {
  // Nearest dry, unoccupied tile by ring search; the current takes its toll.
  for (let r = 1; r <= 4; r++) {
    const candidates = [];
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.abs(dx) + Math.abs(dy) !== r) continue;
      const x = unit.x + dx, y = unit.y + dy;
      if (inBoard(x, y) && !isBlockedTerrain(G, x, y) && !unitAt(G, x, y)) candidates.push({ x, y });
    }
    if (candidates.length) {
      candidates.sort((a, b) => (inForecast(G, a.x, a.y) ? 1 : 0) - (inForecast(G, b.x, b.y) ? 1 : 0));
      unit.x = candidates[0].x; unit.y = candidates[0].y;
      return true;
    }
  }
  return false;
}

export function applyAbility(G, attacker, target, ability) {
  const preview = attackPreview(G, attacker, target, ability);
  attacker.acted = true;
  if (ability.cd) attacker.cds[ability.id] = ability.cd + 1;
  G.fx.push({ kind: ability.ally ? 'mend' : 'strike', x: target.x, y: target.y, x2: attacker.x, y2: attacker.y, t: 0 });
  if (ability.swap) {
    const ax = attacker.x, ay = attacker.y;
    attacker.x = target.x; attacker.y = target.y;
    target.x = ax; target.y = ay;
    logLine(G, attacker.name + ' trades places with ' + target.name + '.');
    return { hit: true, preview };
  }
  if (ability.heal) {
    target.hp = Math.min(target.maxhp, target.hp + ability.heal);
    target.poison = 0; target.slow = 0;
    floatText(G, target.x, target.y, '+' + ability.heal, '#9fe8a8');
    logLine(G, attacker.name + ' mends ' + target.name + ' for ' + ability.heal + '.');
    return { hit: true, preview };
  }
  const roll = G.rng() * 100;
  if (roll >= preview.hit) {
    floatText(G, target.x, target.y, 'MISS', '#cfe8ff');
    logLine(G, attacker.name + ' misses ' + target.name +
      (preview.cover ? ' — reef cover turned the shot.' : ' — the shot goes wide.'));
    return { hit: false, preview };
  }
  damageUnit(G, target, preview.dmg, ability.name.toLowerCase());
  if (!target.dead) {
    if (ability.poison) { target.poison = Math.max(target.poison, ability.poison); logLine(G, target.name + ' is poisoned.'); }
    if (ability.root) { target.root = 1; logLine(G, target.name + ' is netted — no move next turn.'); }
    if (ability.aoe) {
      target.slow = 1;
      for (const other of living(G, target.side)) {
        if (other !== target && dist(attacker, other) === 1) {
          damageUnit(G, other, 5, 'anchor slam');
          if (!other.dead) other.slow = 1;
        }
      }
    }
    const disp = preview.disp;
    if (disp && disp.moved && !disp.anchored) {
      target.x = disp.x; target.y = disp.y;
      if (disp.water) {
        G.stats.drowned += target.side === 'foe' ? 1 : 0;
        logLine(G, target.name + ' is swept into the channel!');
        if (!sweepToDry(G, target)) damageUnit(G, target, 6, 'the current');
      }
    }
  }
  checkMapEnd(G);
  return { hit: true, preview };
}

export function applyMove(G, unit, dest) {
  const range = moveRange(G, unit);
  const cell = range.get(key(dest.x, dest.y));
  if (!cell) return false;
  unit.moveLeft -= cell.cost;
  unit.moved = true;
  unit.x = dest.x; unit.y = dest.y;
  if (terrainAt(G, unit.x, unit.y) === '*') {
    unit.hp = Math.min(unit.maxhp, unit.hp + 3);
    floatText(G, unit.x, unit.y, '+3 shrine', '#9fe8a8');
  }
  return true;
}

export function beginActivation(G) {
  const unit = activeUnit(G);
  if (!unit) return;
  unit.moved = false; unit.acted = false;
  unit.moveLeft = unit.root > 0 ? 0 : Math.max(1, unit.move - (unit.slow > 0 ? 2 : 0));
  G.abilityIdx = 0;
  G.cursor = { x: unit.x, y: unit.y };
  if (unit.poison > 0 && !unit.dead) {
    damageUnit(G, unit, unit.poison, 'poison');
    logLine(G, 'Poison bites ' + unit.name + ' for ' + unit.poison + '.');
  }
  checkMapEnd(G);
  // Poison can kill at activation start: a dead unit never takes its turn.
  if (unit.dead && G.phase === 'play') endActivation(G);
}

export function endActivation(G) {
  const unit = activeUnit(G);
  if (unit) {
    for (const id of Object.keys(unit.cds)) if (unit.cds[id] > 0) unit.cds[id]--;
    if (unit.slow > 0) unit.slow--;
    if (unit.root > 0) unit.root--;
  }
  G.stats.turns++;
  for (let guard = 0; guard < 40; guard++) {
    G.turnIdx++;
    if (G.turnIdx >= G.order.length) {
      G.turnIdx = 0;
      resolveRoundEnd(G);
      if (G.phase !== 'play') return;
    }
    const next = activeUnit(G);
    if (next && !next.dead) { beginActivation(G); return; }
  }
}

// The forecast comes true: flood/eruption, then drain to wet sand.
export function resolveRoundEnd(G) {
  const tiles = forecastTiles(G, G.round);
  const hazard = G.map.hazard;
  // Last round's flood drains first.
  G.wet = new Set(G.flooded);
  G.flooded = new Set();
  let caught = 0;
  for (const [x, y] of tiles) {
    const unit = unitAt(G, x, y);
    if (hazard === 'tide') G.flooded.add(key(x, y));
    G.fx.push({ kind: hazard === 'tide' ? 'splash' : 'erupt', x, y, t: 0 });
    if (unit && !unit.dead) {
      caught++;
      let dmg = hazard === 'tide' ? 4 : 5;
      if (unit.side === 'hero' && G.relics.includes('salt')) dmg = Math.ceil(dmg / 2);
      damageUnit(G, unit, dmg, hazard === 'tide' ? 'the tide' : 'the vent');
      if (!unit.dead && hazard === 'tide' && unit.cls !== 'brute') {
        if (sweepToDry(G, unit)) logLine(G, unit.name + ' is swept to dry ground.');
      }
    }
  }
  if (tiles.length) {
    logLine(G, hazard === 'tide'
      ? '🌊 The tide takes the marked flats' + (caught ? ' — ' + caught + ' caught!' : '.')
      : '🌋 The vents erupt on schedule' + (caught ? ' — ' + caught + ' caught!' : '.'));
    G.shake = 1;
  }
  G.round++;
  checkMapEnd(G);
}

export function checkMapEnd(G) {
  if (G.phase !== 'play') return false;
  if (living(G, 'foe').length === 0) {
    G.stats.mapsCleared = Math.max(G.stats.mapsCleared, G.mapIdx + 1);
    G.heroHp = {};
    for (const h of living(G, 'hero')) G.heroHp[h.name] = h.hp;
    if (G.mapIdx >= MAPS.length - 1) { G.phase = 'campaign'; }
    else {
      G.phase = 'draft';
      const pool = RELICS.filter(r => !G.relics.includes(r.id));
      G.draftChoices = [];
      while (G.draftChoices.length < Math.min(3, pool.length)) {
        const pick = pool[Math.floor(G.rng() * pool.length)];
        if (!G.draftChoices.includes(pick)) G.draftChoices.push(pick);
      }
    }
    return true;
  }
  if (living(G, 'hero').length === 0) { G.phase = 'lost'; return true; }
  return false;
}

// What the enemy means to do, shown as an intent icon over its head.
export function intentFor(G, unit) {
  if (unit.side !== 'foe' || unit.dead) return null;
  const ability = CLASSES[unit.cls].abilities[0];
  const targets = validTargets(G, unit, ability);
  if (targets.length) {
    const t = targets.sort((a, b) => a.hp - b.hp)[0];
    return { kind: 'attack', target: t, label: '⚔ ' + t.name };
  }
  const nearest = living(G, 'hero').sort((a, b) => dist(unit, a) - dist(unit, b))[0];
  return nearest ? { kind: 'hunt', target: nearest, label: '➤ ' + nearest.name } : null;
}

// One full enemy activation: reposition with intent, then strike if able.
export function enemyActivation(G, unit) {
  const ability = CLASSES[unit.cls].abilities[0];
  const heroes = living(G, 'hero');
  if (!heroes.length || unit.dead) return;
  const range = moveRange(G, unit);
  const options = [{ x: unit.x, y: unit.y, cost: 0 }, ...range.values()];
  let best = null;
  for (const cell of options) {
    const ghost = { ...unit, x: cell.x, y: cell.y };
    let score = -cell.cost * 0.4;
    if (inForecast(G, cell.x, cell.y)) score -= 26;
    if (hasCover(G, ghost)) score += 5;
    if (terrainAt(G, cell.x, cell.y) === '^') score += 4;
    if (G.wet.has(key(cell.x, cell.y))) score -= 2;
    for (const hero of heroes) {
      const d = dist(ghost, hero);
      const [lo, hi] = ability.range;
      if (d >= lo && d <= hi) score += 30 + (hero.maxhp - hero.hp) * 0.8 + (ability.dmg >= hero.hp ? 40 : 0);
      score -= d * 1.6;
    }
    if (!best || score > best.score) best = { ...cell, score };
  }
  if (best && (best.x !== unit.x || best.y !== unit.y)) {
    unit.x = best.x; unit.y = best.y; unit.moved = true; unit.moveLeft = 0;
  }
  const targets = validTargets(G, unit, ability);
  if (targets.length) {
    targets.sort((a, b) => (ability.dmg >= b.hp ? 1 : 0) - (ability.dmg >= a.hp ? 1 : 0) || a.hp - b.hp);
    applyAbility(G, unit, targets[0], ability);
  } else {
    logLine(G, unit.name + ' advances through the ' + (G.map.hazard === 'tide' ? 'flats' : 'ash') + '.');
  }
  unit.acted = true;
}
