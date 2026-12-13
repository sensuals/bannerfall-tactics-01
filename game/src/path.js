// Movement: Dijkstra over terrain costs. The blue tiles a player sees are
// exactly the tiles this returns, and the AI plans with the same function,
// so what the screenshot shows is what the rules allow.

import { W, H, terrainAt, inBounds } from './board.js';
import { CLASSES, alive } from './units.js';

export function reachable(map, units, unit) {
  const budget = CLASSES[unit.cls].move;
  const occupied = new Set(units.filter(u => alive(u) && u !== unit).map(u => u.x + ',' + u.y));
  const cost = new Map([[unit.x + ',' + unit.y, 0]]);
  const prev = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = queue.shift();
    if (c > cost.get(x + ',' + y)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny) || occupied.has(nx + ',' + ny)) continue;
      const step = terrainAt(map, nx, ny).cost;
      if (!isFinite(step)) continue;
      const nc = c + step;
      if (nc > budget) continue;
      const key = nx + ',' + ny;
      if (nc < (cost.get(key) ?? Infinity)) {
        cost.set(key, nc);
        prev.set(key, x + ',' + y);
        queue.push([nc, nx, ny]);
      }
    }
  }
  return { cost, prev };
}

export function pathTo(reach, x, y) {
  const path = [];
  let key = x + ',' + y;
  while (key) {
    const [px, py] = key.split(',').map(Number);
    path.unshift([px, py]);
    key = reach.prev.get(key);
  }
  return path;
}

// Tiles a unit could attack from where it stands (red range overlay).
export function rangeTiles(map, unit, fromX = unit.x, fromY = unit.y) {
  const c = CLASSES[unit.cls];
  const hillBonus = map.rows[fromY][fromX] === 'H' && c.rMax > 1 ? 1 : 0;
  const tiles = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= c.rMin && d <= c.rMax + hillBonus) tiles.push([x, y]);
  }
  return tiles;
}

export function inRange(map, attacker, target, fromX = attacker.x, fromY = attacker.y) {
  const c = CLASSES[attacker.cls];
  const hillBonus = map.rows[fromY][fromX] === 'H' && c.rMax > 1 ? 1 : 0;
  const d = Math.abs(target.x - fromX) + Math.abs(target.y - fromY);
  return d >= c.rMin && d <= c.rMax + hillBonus;
}
