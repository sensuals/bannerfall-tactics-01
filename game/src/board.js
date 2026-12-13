// The three campaign maps of BANNERFALL and the terrain rules that make
// position matter: forest and ruins give cover, the river ford is slow,
// hills extend a ranged unit's reach, walls block movement outright.

export const W = 11;
export const H = 7;

export const TERRAIN = {
  '.': { name: 'Grass', cost: 1, cover: 0, color: '#7fa653', dark: '#6d9245' },
  '=': { name: 'Road', cost: 1, cover: 0, color: '#c2a878', dark: '#ab9264' },
  F: { name: 'Forest · cover', cost: 2, cover: 20, color: '#4d7a3f', dark: '#3e6533' },
  R: { name: 'River ford · slow', cost: 3, cover: 0, color: '#4a90b8', dark: '#3a7a9e' },
  B: { name: 'Bridge', cost: 1, cover: 0, color: '#9a7a52', dark: '#82643f' },
  H: { name: 'Hill · +range', cost: 2, cover: 10, color: '#a8a05e', dark: '#8f884c' },
  W: { name: 'Ruins · strong cover', cost: 2, cover: 30, color: '#9b948a', dark: '#7f786e' },
  X: { name: 'Wall', cost: Infinity, cover: 0, color: '#5d5a66', dark: '#494650' },
  V: { name: 'Village', cost: 1, cover: 15, color: '#c98f5f', dark: '#ad774c' },
};

export const MAPS = [
  {
    name: 'The Ashen Ford',
    objective: 'Defeat Captain Varg and his raiders',
    rows: [
      '..F..R..F..',
      '.F...R.W...',
      '....=B==.H.',
      '.H..=R..F..',
      '....=R.W.F.',
      '..F.RR....H',
      '....R..F...',
    ],
    players: [[1, 1], [0, 3], [1, 5], [2, 3], [0, 6]],
    enemies: [
      ['raider', 7, 1], ['crossbow', 9, 0], ['raider', 8, 3], ['brute', 7, 5],
      ['shaman', 10, 4], ['crossbow', 10, 2], ['raider', 9, 6], ['captain', 10, 3],
    ],
  },
  {
    name: 'Ember Village',
    objective: 'Drive Captain Varg from the village',
    rows: [
      '.F..V..V.F.',
      '..=V.XX.V..',
      '.F==...==H.',
      '...=.W.=...',
      '.H==...==F.',
      '..V.XX.V...',
      '.F..V..V.F.',
    ],
    players: [[0, 1], [1, 3], [0, 5], [2, 2], [1, 6]],
    enemies: [
      ['raider', 8, 1], ['crossbow', 10, 0], ['brute', 8, 3], ['raider', 7, 5],
      ['shaman', 10, 5], ['crossbow', 9, 2], ['raider', 10, 6], ['captain', 9, 3],
    ],
  },
  {
    name: 'Bannerfall Keep',
    objective: 'Take the keep — fell Captain Varg for good',
    rows: [
      '..F.XXX.F..',
      '.H..XWX..H.',
      '....X.X....',
      '.F==B.B==F.',
      '....W.W....',
      '..F.....F..',
      '.H..F.F..H.',
    ],
    players: [[1, 5], [0, 6], [2, 6], [4, 6], [0, 4]],
    enemies: [
      ['raider', 4, 3], ['crossbow', 3, 1], ['brute', 5, 3], ['raider', 6, 3],
      ['shaman', 5, 1], ['crossbow', 7, 1], ['raider', 8, 4], ['captain', 5, 0],
    ],
  },
];

export function terrainAt(map, x, y) {
  return TERRAIN[map.rows[y][x]];
}

export function inBounds(x, y) {
  return x >= 0 && x < W && y >= 0 && y < H;
}
