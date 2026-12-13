// Both sides think with the same brain. For every reachable tile and every
// target in range from it, score the forecast: expected damage, a kill
// bonus, cover to stand in, and a penalty for ending next to enemies who
// hit back hard. Healers mend first. The captain hangs back until his
// raiders thin out. Deterministic: ties break by tile order, never chance.

import { terrainAt } from './board.js';
import { CLASSES, alive, dist } from './units.js';
import { reachable, inRange } from './path.js';
import { forecast, expectedDamage, aoeTiles } from './combat.js';

export function planUnit(state, unit) {
  const foes = state.units.filter(u => alive(u) && u.side !== unit.side);
  const allies = state.units.filter(u => alive(u) && u.side === unit.side);
  const reach = reachable(state.map, state.units, unit);

  // Healers mend the most wounded ally they can reach this turn.
  if (unit.cls === 'cleric' || unit.cls === 'shaman') {
    const wounded = allies.filter(u => u !== unit && u.hp <= u.maxHp - 6)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) {
      for (const key of reach.cost.keys()) {
        const [x, y] = key.split(',').map(Number);
        if (Math.abs(x - wounded.x) + Math.abs(y - wounded.y) <= 2) {
          return { moveTo: [x, y], action: 'heal', target: wounded };
        }
      }
    }
  }

  let best = null;
  for (const key of reach.cost.keys()) {
    const [x, y] = key.split(',').map(Number);
    const cover = terrainAt(state.map, x, y).cover;
    const ghost = { ...unit, x, y };
    for (const foe of foes) {
      if (!inRange(state.map, ghost, foe, x, y)) continue;
      let score;
      if (unit.cls === 'mage' && unit.cooldown === 0) {
        const tiles = new Set(aoeTiles(foe.x, foe.y).map(([tx, ty]) => tx + ',' + ty));
        const caught = foes.filter(f2 => tiles.has(f2.x + ',' + f2.y));
        score = caught.reduce((s, f2) => s + expectedDamage(forecast(state.map, state.units, ghost, f2)), 0)
          + caught.filter(f2 => f2.hp <= 9).length * 14;
      } else {
        const f = forecast(state.map, state.units, ghost, foe);
        score = expectedDamage(f);
        if (foe.hp <= f.dmg) score += 16;              // finish the wounded
        if (foe.cls === 'captain') score += 5;          // focus the objective
        if (f.counter) score -= expectedDamage({ ...f.counter, crit: 10 }) * 0.55;
      }
      score += cover * 0.05;
      if (unit.cls === 'captain' && allies.length > 3) score -= 6; // let raiders bleed first
      if (!best || score > best.score) best = { score, moveTo: [x, y], action: 'attack', target: foe };
    }
  }
  if (best) return best;

  // No shot: advance toward the nearest foe, preferring cover.
  let bestTile = [unit.x, unit.y], bestScore = -Infinity;
  for (const key of reach.cost.keys()) {
    const [x, y] = key.split(',').map(Number);
    const nearest = Math.min(...foes.map(f => Math.abs(x - f.x) + Math.abs(y - f.y)));
    const score = -nearest * 2 + terrainAt(state.map, x, y).cover * 0.04;
    if (score > bestScore) { bestScore = score; bestTile = [x, y]; }
  }
  return { moveTo: bestTile, action: 'wait', target: null };
}

export function nearestFoeDist(state, unit) {
  const foes = state.units.filter(u => alive(u) && u.side !== unit.side);
  return foes.length ? Math.min(...foes.map(f => dist(unit, f))) : 99;
}

export { CLASSES };
