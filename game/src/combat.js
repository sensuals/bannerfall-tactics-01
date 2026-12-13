// Combat: one forecast function feeds both the panel the player reads
// before confirming and the AI's target scoring, so the numbers on screen
// are the numbers that resolve. Cover, hills, the captain's rally and
// ambush crits all enter here and nowhere else.

import { terrainAt, inBounds } from './board.js';
import { CLASSES, alive, dist } from './units.js';
import { inRange } from './path.js';

export function rallyBonus(units, unit) {
  if (unit.side !== 'enemy' || unit.cls === 'captain') return 0;
  const cap = units.find(u => u.cls === 'captain' && alive(u));
  return cap && dist(cap, unit) <= 2 ? 2 : 0;
}

export function forecast(map, units, attacker, defender) {
  const a = CLASSES[attacker.cls], d = CLASSES[defender.cls];
  const cover = terrainAt(map, defender.x, defender.y).cover;
  const hill = map.rows[attacker.y][attacker.x] === 'H' ? 10 : 0;
  const hit = Math.max(30, Math.min(98, a.hit - cover + hill));
  const dmg = Math.max(1, a.atk + rallyBonus(units, attacker) - d.def);
  const crit = attacker.cls === 'scout' && cover > 0 ? 35 : 10;
  let counter = null;
  if (alive(defender) && inRange(map, defender, attacker)) {
    const aCover = terrainAt(map, attacker.x, attacker.y).cover;
    counter = {
      dmg: Math.max(1, d.atk + rallyBonus(units, defender) - a.def),
      hit: Math.max(30, Math.min(98, d.hit - aCover)),
    };
  }
  return { dmg, hit, crit, counter, cover };
}

export function expectedDamage(f) {
  return f.dmg * (f.hit / 100) * (1 + 0.5 * f.crit / 100);
}

// Resolve one attack. Returns log lines and floating-text events.
export function resolveAttack(state, attacker, defender) {
  const { map, units, rng } = state;
  const events = [];
  const f = forecast(map, units, attacker, defender);
  if (rng.chance(f.hit)) {
    const crit = rng.chance(f.crit);
    const dmg = crit ? Math.round(f.dmg * 1.5) : f.dmg;
    defender.hp -= dmg;
    state.stats.damage += attacker.side === 'player' ? dmg : 0;
    events.push({ x: defender.x, y: defender.y, text: (crit ? 'CRIT ' : '') + '-' + dmg, color: crit ? '#ffd94a' : '#fff' });
    state.log.push(`${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' (crit)' : ''}.`);
    if (attacker.cls === 'mage' && alive(defender)) defender.burn = 2;
    if (attacker.cls === 'shaman' && alive(defender)) defender.poison = 2;
    if (attacker.cls === 'knight' && alive(defender)) pushUnit(state, attacker, defender, events);
  } else {
    events.push({ x: defender.x, y: defender.y, text: 'MISS', color: '#cfe3ff' });
    state.log.push(`${attacker.name} misses ${defender.name}.`);
  }
  if (!alive(defender)) {
    events.push({ x: defender.x, y: defender.y, text: 'FALLEN', color: '#ff7a6b' });
    state.log.push(`${defender.name} falls!`);
    return events;
  }
  if (f.counter) {
    if (rng.chance(f.counter.hit)) {
      attacker.hp -= f.counter.dmg;
      events.push({ x: attacker.x, y: attacker.y, text: '-' + f.counter.dmg, color: '#ffb3a3' });
      state.log.push(`${defender.name} counters for ${f.counter.dmg}.`);
      if (!alive(attacker)) state.log.push(`${attacker.name} falls!`);
    } else {
      events.push({ x: attacker.x, y: attacker.y, text: 'DODGED', color: '#cfe3ff' });
      state.log.push(`${attacker.name} dodges the counter.`);
    }
  }
  return events;
}

function pushUnit(state, attacker, defender, events) {
  const dx = Math.sign(defender.x - attacker.x), dy = Math.sign(defender.y - attacker.y);
  const nx = defender.x + dx, ny = defender.y + dy;
  const blocked = !inBounds(nx, ny) || state.map.rows[ny][nx] === 'X' ||
    state.units.some(u => alive(u) && u.x === nx && u.y === ny);
  if (!blocked) {
    defender.x = nx; defender.y = ny;
    events.push({ x: nx, y: ny, text: 'SHOVED', color: '#ffd94a' });
    state.log.push(`${defender.name} is shoved back.`);
  }
}

// The mage's Ember Cross: target tile plus its four neighbours.
export function aoeTiles(x, y) {
  return [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
    .filter(([tx, ty]) => inBounds(tx, ty));
}

export function resolveAoe(state, mage, tx, ty) {
  const events = [];
  const tiles = new Set(aoeTiles(tx, ty).map(([x, y]) => x + ',' + y));
  for (const u of state.units) {
    if (!alive(u) || u.side === mage.side || !tiles.has(u.x + ',' + u.y)) continue;
    const f = forecast(state.map, state.units, mage, u);
    if (state.rng.chance(f.hit)) {
      u.hp -= f.dmg;
      if (alive(u)) u.burn = 2;
      state.stats.damage += f.dmg;
      events.push({ x: u.x, y: u.y, text: '-' + f.dmg + ' BURN', color: '#ffb04a' });
      state.log.push(`Ember Cross burns ${u.name} for ${f.dmg}.`);
      if (!alive(u)) state.log.push(`${u.name} falls!`);
    } else {
      events.push({ x: u.x, y: u.y, text: 'MISS', color: '#cfe3ff' });
    }
  }
  mage.cooldown = 2;
  return events;
}

export function resolveHeal(state, healer, target) {
  const amount = Math.min(10, target.maxHp - target.hp);
  target.hp += amount;
  state.log.push(`${healer.name} mends ${target.name} (+${amount}).`);
  return [{ x: target.x, y: target.y, text: '+' + amount, color: '#8fe388' }];
}
