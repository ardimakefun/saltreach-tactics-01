// SALTREACH data: unit classes, abilities, three campaign maps, tide tables, relics.
// Terrain glyphs: . sand  , wet sand  ~ water  # reef rock (cover, blocked)
// ^ terrace (high ground)  g dune grass (cover)  = plank bridge  * shrine
// v cinder vent (forecast eruption)  a archive stone (cover, blocked)

export const COLS = 11;
export const ROWS = 7;

export const CLASSES = {
  breaker: {
    name: 'Breaker', role: 'shove bruiser', hp: 32, move: 4, init: 6, color: '#e07a3f', dark: '#8a3d16',
    weapon: 'hammer', blurb: 'Hits hard and moves people. The tide finishes the job.',
    abilities: [
      { id: 'hammer', name: 'Tidehammer', icon: '⚒', range: [1, 1], dmg: 7, push: 1, cd: 0,
        text: '7 dmg, shove 1. Water: +4, swept.' },
      { id: 'slam', name: 'Anchor Slam', icon: '⚓', range: [1, 1], dmg: 5, push: 1, cd: 2, aoe: true,
        text: '5 dmg, all adjacent foes, slow.' },
    ],
  },
  harpooner: {
    name: 'Harpooner', role: 'pull sniper', hp: 24, move: 4, init: 9, color: '#3fb6c9', dark: '#176272',
    weapon: 'harpoon', blurb: 'Drags the enemy line out of cover, one hook at a time.',
    abilities: [
      { id: 'harpoon', name: 'Harpoon', icon: '🪝', range: [2, 4], dmg: 5, pull: 1, cd: 0,
        text: '5 dmg, drag target 1 toward you.' },
      { id: 'net', name: 'Kelp Net', icon: '🕸', range: [1, 3], dmg: 2, cd: 2, root: true,
        text: '2 dmg, root: no move next turn.' },
    ],
  },
  tidecaller: {
    name: 'Tidecaller', role: 'surge & mend', hp: 23, move: 4, init: 8, color: '#7d6fe0', dark: '#41347f',
    weapon: 'staff', blurb: 'The forecast is a weapon. She just points it.',
    abilities: [
      { id: 'surge', name: 'Surge', icon: '🌊', range: [1, 3], dmg: 4, push: 2, cd: 1, waterBonus: 3,
        text: '4 dmg, push 2. Wet target: +3.' },
      { id: 'mend', name: 'Mend', icon: '✚', range: [0, 3], heal: 10, cd: 2, ally: true,
        text: 'Heal ally 10, cleanse poison/slow.' },
    ],
  },
  gullrunner: {
    name: 'Gullrunner', role: 'flank swapper', hp: 25, move: 6, init: 12, color: '#e8c84a', dark: '#8a6d14',
    weapon: 'knives', blurb: 'First to act, last to be where you aimed.',
    abilities: [
      { id: 'knives', name: 'Twin Knives', icon: '🗡', range: [1, 1], dmg: 6, cd: 0, flank: 3,
        text: '6 dmg, +3 if ally beside target.' },
      { id: 'swap', name: 'Trade Places', icon: '⇄', range: [1, 4], cd: 2, ally: true, swap: true,
        text: 'Swap tiles with an ally.' },
    ],
  },
  raider: {
    name: 'Raider', role: 'cutlass', hp: 14, move: 5, init: 7, color: '#c94f5e', dark: '#6e2230',
    weapon: 'cutlass', blurb: 'Fast, brave, allergic to deep water.',
    abilities: [{ id: 'cut', name: 'Cutlass', icon: '⚔', range: [1, 1], dmg: 5, cd: 0, text: '5 dmg.' }],
  },
  crossbow: {
    name: 'Crossbow', role: 'bolt line', hp: 11, move: 3, init: 8, color: '#7a2e4a', dark: '#42182a',
    weapon: 'crossbow', blurb: 'Holds the terrace and punishes open sand.',
    abilities: [{ id: 'bolt', name: 'Bolt', icon: '➶', range: [2, 4], dmg: 4, cd: 0, text: '4 dmg at range 2–4.' }],
  },
  brute: {
    name: 'Brute', role: 'anchored', hp: 26, move: 3, init: 4, color: '#6e3b2a', dark: '#3c1e13',
    weapon: 'club', blurb: 'Too heavy to shove. Kill the ground under him instead.',
    abilities: [{ id: 'club', name: 'Club', icon: '✊', range: [1, 1], dmg: 7, push: 1, cd: 0, text: '7 dmg, shove 1.' }],
  },
  spitter: {
    name: 'Spitter', role: 'venom', hp: 12, move: 4, init: 10, color: '#9c4a2d', dark: '#572612',
    weapon: 'spit', blurb: 'Poison turns a safe tile into a slow argument.',
    abilities: [{ id: 'venom', name: 'Venom', icon: '☣', range: [1, 3], dmg: 2, cd: 0, poison: 2, text: '2 dmg + poison 2/turn.' }],
  },
};

export const HEROES = [
  { cls: 'gullrunner', name: 'Wren' },
  { cls: 'harpooner', name: 'Sella' },
  { cls: 'tidecaller', name: 'Mora' },
  { cls: 'breaker', name: 'Bram' },
];

// tide: rounds (1-based) at whose END the listed tiles flood / erupt.
// A flooded tile is water for the next round, then drains to wet sand.
export const MAPS = [
  {
    id: 'flats', name: 'I · Saltreach Flats', hazard: 'tide',
    objective: 'Defeat the wreck-raiders before the flats drown.',
    intro: 'The tide table is painted on every rock. Read it, or swim.',
    rows: [
      '..g..~~..^.',
      '.#..,~~.^#.',
      '....,~~....',
      '..*.,==..,g.',
      '....,~~....',
      '.g..,~~..#.',
      '..^..~~..g.',
    ],
    heroes: [[1, 1], [1, 3], [0, 5], [2, 3]],
    foes: [
      { cls: 'raider', name: 'Kett', at: [8, 1] },
      { cls: 'crossbow', name: 'Vane', at: [9, 2] },
      { cls: 'raider', name: 'Odo', at: [8, 4] },
      { cls: 'spitter', name: 'Ilsa', at: [9, 5] },
      { cls: 'raider', name: 'Rusk', at: [7, 3] },
    ],
    tide: {
      1: [[4, 0], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5], [4, 6]],
      2: [[3, 0], [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [3, 6], [7, 0], [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
      3: [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [2, 6], [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 6]],
      4: [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [9, 0], [9, 1], [9, 2], [9, 3], [9, 4], [9, 5], [9, 6]],
    },
  },
  {
    id: 'terraces', name: 'II · Cinder Terraces', hazard: 'vents',
    objective: 'Cross the terraces. The vents keep their own schedule.',
    intro: 'No tide here — the mountain breathes fire on a timetable.',
    rows: [
      '.^^..v...^.',
      '.^#..v..#^.',
      '..g..v..g..',
      '....vvv....',
      '..g..v..g..',
      '.^#..v..#^.',
      '.^^..v...^.',
    ],
    heroes: [[1, 1], [0, 3], [1, 5], [2, 3]],
    foes: [
      { cls: 'crossbow', name: 'Vane II', at: [9, 1] },
      { cls: 'brute', name: 'Hask', at: [7, 3] },
      { cls: 'raider', name: 'Pell', at: [8, 2] },
      { cls: 'spitter', name: 'Ilsa II', at: [9, 5] },
      { cls: 'raider', name: 'Marn', at: [8, 4] },
    ],
    tide: {
      1: [[5, 0], [5, 1], [5, 2], [5, 4], [5, 5], [5, 6]],
      2: [[4, 3], [5, 3], [6, 3], [5, 0], [5, 6]],
      3: [[3, 1], [3, 5], [7, 1], [7, 5], [5, 2], [5, 4]],
      4: [[5, 0], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [5, 6]],
    },
  },
  {
    id: 'archive', name: 'III · The Drowned Archive', hazard: 'tide',
    objective: 'Take the tide ledger from the last dry shelf.',
    intro: 'Every forecast ever written is shelved here. The water is reading them.',
    rows: [
      '.a..~~..a..',
      '..g.~~.g.^.',
      '.a..,==..a.',
      '..*.,~~..*.',
      '.a..,==..a.',
      '..g.~~.g.^.',
      '.a..~~..a..',
    ],
    heroes: [[1, 1], [1, 3], [0, 5], [2, 3]],
    foes: [
      { cls: 'brute', name: 'Hask the Shelf', at: [8, 3] },
      { cls: 'crossbow', name: 'Tove II', at: [9, 1] },
      { cls: 'spitter', name: 'Ilsa III', at: [9, 5] },
      { cls: 'raider', name: 'Kett II', at: [7, 2] },
      { cls: 'raider', name: 'Odo II', at: [7, 4] },
      { cls: 'crossbow', name: 'Vane III', at: [10, 3] },
    ],
    tide: {
      1: [[4, 0], [4, 1], [4, 3], [4, 5], [4, 6], [7, 0], [7, 6]],
      2: [[3, 0], [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [3, 6], [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 6]],
      3: [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [2, 6], [9, 0], [9, 1], [9, 2], [9, 3], [9, 4], [9, 5], [9, 6]],
    },
  },
];

export const RELICS = [
  { id: 'boots', icon: '🥾', name: 'Eelskin Boots', text: '+1 move for every hero, every map.' },
  { id: 'glass', icon: '🔭', name: 'Storm Glass', text: '+10% hit chance for the whole crew.' },
  { id: 'heart', icon: '🫀', name: 'Brine Heart', text: '+6 max HP and heal 6, for every hero.' },
  { id: 'hook', icon: '🪝', name: 'Long Hook', text: 'Harpoon and Surge reach +1 tile.' },
  { id: 'salt', icon: '🧂', name: 'Warding Salt', text: 'Tide and vents deal half damage to heroes.' },
  { id: 'bell', icon: '🔔', name: 'Harbour Bell', text: 'Heroes act +2 initiative — earlier in the ribbon.' },
];
