// Unit classes. Every class plays a different job: the knight holds the
// line and shoves, the archer owns range 2-3 but is helpless adjacent, the
// mage burns a cross of tiles, the cleric heals, the scout crits from
// cover. Enemy classes mirror those jobs with a captain whose rally aura
// makes his neighbours hit harder.

export const CLASSES = {
  knight:  { label: 'Knight',  hp: 36, move: 4, rMin: 1, rMax: 1, atk: 11, def: 4, hit: 90, spd: 5, glyph: 'K', color: '#3f6fb5', skill: 'Shield Bash: push 1 tile' },
  archer:  { label: 'Archer',  hp: 27, move: 4, rMin: 2, rMax: 3, atk: 10, def: 1, hit: 89, spd: 8, glyph: 'A', color: '#4d9a5f', skill: 'Longbow: range 2-3' },
  mage:    { label: 'Mage',    hp: 23, move: 3, rMin: 2, rMax: 2, atk: 13, def: 0, hit: 85, spd: 6, glyph: 'M', color: '#8a5fc0', skill: 'Ember Cross: AoE, burn' },
  cleric:  { label: 'Cleric',  hp: 26, move: 4, rMin: 1, rMax: 2, atk: 7,  def: 2, hit: 85, spd: 7, glyph: 'C', color: '#d9b84a', skill: 'Mend: heal 10, range 2' },
  scout:   { label: 'Scout',   hp: 25, move: 6, rMin: 1, rMax: 1, atk: 10, def: 2, hit: 92, spd: 10, glyph: 'S', color: '#3aa6a0', skill: 'Ambush: crit from cover' },
  raider:  { label: 'Raider',  hp: 21, move: 4, rMin: 1, rMax: 1, atk: 7,  def: 2, hit: 85, spd: 7, glyph: 'R', color: '#b5503f', skill: 'Axe' },
  crossbow:{ label: 'Crossbow',hp: 17, move: 4, rMin: 2, rMax: 3, atk: 7,  def: 1, hit: 85, spd: 6, glyph: 'X', color: '#a04a68', skill: 'Bolts: range 2-3' },
  brute:   { label: 'Brute',   hp: 33, move: 3, rMin: 1, rMax: 1, atk: 10, def: 3, hit: 80, spd: 3, glyph: 'B', color: '#8a3b2e', skill: 'Crushing maul' },
  shaman:  { label: 'Shaman',  hp: 18, move: 4, rMin: 1, rMax: 2, atk: 6,  def: 1, hit: 84, spd: 6, glyph: 'H', color: '#7a4a8a', skill: 'Heals allies, poison' },
  captain: { label: 'Captain Varg', hp: 32, move: 4, rMin: 1, rMax: 1, atk: 10, def: 4, hit: 89, spd: 8, glyph: 'V', color: '#c22e2e', skill: 'Rally: allies +2 ATK' },
};

export const PLAYER_ORDER = ['knight', 'archer', 'mage', 'cleric', 'scout'];
export const PLAYER_NAMES = { knight: 'Ser Brann', archer: 'Wren', mage: 'Odo', cleric: 'Sister Pell', scout: 'Fenn' };

let nextId = 1;

export function makeUnit(side, cls, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, side, cls, x, y,
    name: side === 'player' ? PLAYER_NAMES[cls] : c.label,
    hp: c.hp, maxHp: c.hp, moved: false, acted: false,
    burn: 0, poison: 0, cooldown: 0,
  };
}

export function resetIds() { nextId = 1; }

export function alive(u) { return u.hp > 0; }

export function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
