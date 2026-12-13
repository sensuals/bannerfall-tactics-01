// Battle state and phase machine, shared by the browser game and the
// headless balance simulator. A round is a player phase (each of the five
// heroes moves and acts once) then an enemy phase driven by ai.js. The map
// ends when the captain falls, the squad falls, or turn 12 runs out.

import { MAPS } from './board.js';
import { PLAYER_ORDER, makeUnit, resetIds, alive } from './units.js';
import { makeRng } from './random.js';
import { resolveAttack, resolveAoe, resolveHeal } from './combat.js';
import { planUnit } from './ai.js';

export const TURN_CAP = 12;

export function newBattle(mapIndex, seed, carriedHp = null) {
  resetIds();
  const map = MAPS[mapIndex];
  const units = [];
  PLAYER_ORDER.forEach((cls, i) => {
    const u = makeUnit('player', cls, map.players[i][0], map.players[i][1]);
    if (carriedHp && carriedHp[cls]) u.hp = Math.min(u.maxHp, carriedHp[cls]);
    units.push(u);
  });
  for (const [cls, x, y] of map.enemies) units.push(makeUnit('enemy', cls, x, y));
  return {
    mapIndex, map, units, rng: makeRng(seed), seed,
    turn: 1, phase: 'player', potions: 2,
    log: [`${map.name} — ${map.objective}.`],
    stats: { damage: 0, kills: 0, losses: 0 },
    result: null, // 'win' | 'lose'
  };
}

export function captain(state) {
  return state.units.find(u => u.cls === 'captain');
}

export function checkEnd(state) {
  if (state.result) return state.result;
  const players = state.units.filter(u => u.side === 'player' && alive(u));
  const enemies = state.units.filter(u => u.side === 'enemy' && alive(u));
  if (!alive(captain(state)) || enemies.length === 0) state.result = 'win';
  else if (players.length === 0 || state.turn > TURN_CAP) state.result = 'lose';
  if (state.result) state.phase = 'over';
  return state.result;
}

function tickStatus(state, side) {
  const events = [];
  for (const u of state.units) {
    if (u.side !== side || !alive(u)) continue;
    if (u.burn > 0) { u.hp -= 3; u.burn--; events.push({ x: u.x, y: u.y, text: 'BURN -3', color: '#ffb04a' }); state.log.push(`${u.name} burns (-3).`); }
    if (alive(u) && u.poison > 0) { u.hp -= 2; u.poison--; events.push({ x: u.x, y: u.y, text: 'POISON -2', color: '#b8e986' }); state.log.push(`${u.name} is poisoned (-2).`); }
    if (u.cooldown > 0) u.cooldown--;
    if (!alive(u)) state.log.push(`${u.name} falls!`);
  }
  return events;
}

export function beginPlayerPhase(state) {
  state.phase = 'player';
  for (const u of state.units) if (u.side === 'player') { u.moved = false; u.acted = false; }
  const events = tickStatus(state, 'player');
  checkEnd(state);
  return events;
}

// One enemy activation; returns floating-text events for the renderer.
export function enemyActivate(state, unit) {
  if (!alive(unit) || state.result) return [];
  const plan = planUnit(state, unit);
  unit.x = plan.moveTo[0]; unit.y = plan.moveTo[1];
  let events = [];
  if (plan.action === 'attack' && plan.target && alive(plan.target)) {
    events = unit.cls === 'mage'
      ? resolveAoe(state, unit, plan.target.x, plan.target.y)
      : resolveAttack(state, unit, plan.target);
  } else if (plan.action === 'heal' && plan.target) {
    events = resolveHeal(state, unit, plan.target);
  }
  unit.acted = true;
  checkEnd(state);
  return events;
}

export function runEnemyPhase(state, onEvent = null) {
  state.phase = 'enemy';
  const events = tickStatus(state, 'enemy');
  if (onEvent) onEvent(events);
  checkEnd(state);
  for (const u of state.units.filter(u => u.side === 'enemy')) {
    if (state.result) break;
    const ev = enemyActivate(state, u);
    if (onEvent) onEvent(ev);
  }
  state.turn++;
  if (!state.result) beginPlayerPhase(state);
  else checkEnd(state);
  return events;
}

// A hero activation for the simulator: same plan brain as the enemy.
export function heroActivate(state, unit) {
  if (!alive(unit) || state.result) return [];
  const plan = planUnit(state, unit);
  unit.x = plan.moveTo[0]; unit.y = plan.moveTo[1];
  unit.moved = true;
  let events = [];
  if (plan.action === 'attack' && plan.target && alive(plan.target)) {
    events = unit.cls === 'mage' && unit.cooldown === 0
      ? resolveAoe(state, unit, plan.target.x, plan.target.y)
      : resolveAttack(state, unit, plan.target);
  } else if (plan.action === 'heal' && plan.target) {
    events = resolveHeal(state, unit, plan.target);
  }
  unit.acted = true;
  checkEnd(state);
  return events;
}

export function rankFor(state) {
  const survivors = state.units.filter(u => u.side === 'player' && alive(u)).length;
  if (state.result !== 'win') return '—';
  const score = survivors * 20 - state.turn * 3 + (state.potions * 4);
  return score >= 78 ? 'S' : score >= 58 ? 'A' : score >= 38 ? 'B' : 'C';
}
