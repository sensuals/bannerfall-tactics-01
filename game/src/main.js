// BANNERFALL — The Ashen Ford. A complete turn-based tactics battle in the
// browser: five heroes, eight raiders, one captain whose banner must fall.
// This file owns input and pacing; the rules live in state/combat/ai, the
// drawing in render.js. Screenshot staging (?shot=...) builds real battle
// states through the same code paths a player uses.

import { MAPS } from './board.js';
import { CLASSES, alive, dist } from './units.js';
import { reachable, pathTo, rangeTiles, inRange } from './path.js';
import { forecast, resolveAttack, resolveAoe, resolveHeal, aoeTiles } from './combat.js';
import { planUnit } from './ai.js';
import { newBattle, checkEnd, beginPlayerPhase, enemyActivate, rankFor, TURN_CAP } from './state.js';
import { draw, TILE, OX, OY, BUTTONS, VIEW_W, VIEW_H } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W; canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

let state = newBattle(0, seed);
let selected = null;       // hero being commanded
let reach = null;          // reachable tiles for selected
let undoSpot = null;       // [x,y] before the move, until an action is taken
let hover = null, hoverUnit = null, cursor = [1, 3];
let floats = [], banner = null, bannerUntil = 0;
let enemyQueue = [], enemyTimer = 0;
let campaignDone = false;

function status(msg) {
  document.getElementById('status').textContent = msg;
}

function select(u) {
  selected = u;
  undoSpot = null;
  reach = u && !u.moved && !u.acted ? reachable(state.map, state.units, u) : null;
  if (u) status(`${u.name} the ${CLASSES[u.cls].label} selected. Blue tiles are movement, red tiles attack range.`);
}

function refreshReach() {
  reach = selected && !selected.moved && !selected.acted
    ? reachable(state.map, state.units, selected) : null;
}

function addFloats(events) {
  for (const e of events) floats.push({ ...e, age: 0 });
}

function afterAction() {
  if (selected) { selected.acted = true; selected.moved = true; }
  undoSpot = null;
  checkEnd(state);
  const next = state.units.find(u => u.side === 'player' && alive(u) && !u.acted);
  select(state.result ? null : next || null);
  if (state.result) status(state.result === 'win' ? 'Victory! Press Enter for the next map.' : 'Defeat. Press R to retry.');
}

function tryAttack(target) {
  if (!selected || selected.acted || !inRange(state.map, selected, target)) return false;
  if (selected.cls === 'mage' && selected.cooldown === 0) {
    addFloats(resolveAoe(state, selected, target.x, target.y));
  } else {
    addFloats(resolveAttack(state, selected, target));
  }
  afterAction();
  return true;
}

function tryHeal(target) {
  if (!selected || selected.acted || selected.cls !== 'cleric') return false;
  if (dist(selected, target) > 2 || target.hp >= target.maxHp) return false;
  addFloats(resolveHeal(state, selected, target));
  afterAction();
  return true;
}

function clickTile(x, y) {
  if (state.phase !== 'player' || state.result) return;
  cursor = [x, y];
  const unit = state.units.find(u => alive(u) && u.x === x && u.y === y);
  if (selected && unit && unit.side === 'enemy' && tryAttack(unit)) return;
  if (selected && unit && unit.side === 'player' && unit !== selected && tryHeal(unit)) return;
  if (unit && unit.side === 'player' && !unit.acted) { select(unit); return; }
  if (selected && reach && reach.cost.has(x + ',' + y) && !(x === selected.x && y === selected.y)) {
    undoSpot = [selected.x, selected.y];
    selected.x = x; selected.y = y; selected.moved = true;
    reach = null;
    state.log.push(`${selected.name} moves.`);
    status(`${selected.name} moved. Click a foe in red range to attack, Space to wait, Esc to undo.`);
  }
}

function endTurn() {
  if (state.phase !== 'player' || state.result) return;
  select(null);
  state.phase = 'enemy';
  banner = 'ENEMY PHASE'; bannerUntil = performance.now() + 700;
  enemyQueue = state.units.filter(u => u.side === 'enemy');
  enemyTimer = performance.now() + 750;
  status('Enemy phase.');
}

function stepEnemy(now) {
  if (state.phase !== 'enemy' || now < enemyTimer) return;
  const unit = enemyQueue.shift();
  if (unit) {
    if (alive(unit) && !state.result) addFloats(enemyActivate(state, unit));
    enemyTimer = now + 620;
    return;
  }
  state.turn++;
  if (!checkEnd(state)) {
    addFloats(beginPlayerPhase(state));
    banner = 'PLAYER PHASE — TURN ' + Math.min(state.turn, TURN_CAP);
    bannerUntil = now + 700;
    const first = state.units.find(u => u.side === 'player' && alive(u) && !u.acted);
    select(first || null);
    status('Your turn. Select a hero.');
  }
}

function usePotion() {
  if (!selected || selected.acted || state.potions <= 0 || selected.hp >= selected.maxHp) return;
  state.potions--;
  const amount = Math.min(12, selected.maxHp - selected.hp);
  selected.hp += amount;
  addFloats([{ x: selected.x, y: selected.y, text: '+' + amount, color: '#8fe388' }]);
  state.log.push(`${selected.name} drinks a potion (+${amount}).`);
  afterAction();
}

function undoMove() {
  if (!selected || !undoSpot || selected.acted) return;
  selected.x = undoSpot[0]; selected.y = undoSpot[1];
  selected.moved = false; undoSpot = null;
  refreshReach();
  status('Move undone.');
}

function nextMap() {
  if (state.result !== 'win') return;
  if (state.mapIndex >= MAPS.length - 1) { campaignDone = true; return; }
  const carried = {};
  for (const u of state.units) if (u.side === 'player') {
    carried[u.cls] = alive(u) ? Math.min(u.maxHp, u.hp + Math.ceil(u.maxHp / 2)) : Math.ceil(u.maxHp / 2);
  }
  state = newBattle(state.mapIndex + 1, seed + state.mapIndex + 1, carried);
  state.potions = 2;
  campaignDone = false;
  floats = [];
  select(state.units.find(u => u.side === 'player'));
  banner = state.map.name.toUpperCase(); bannerUntil = performance.now() + 900;
}

function restart() {
  state = newBattle(state.mapIndex, seed + state.mapIndex);
  campaignDone = false;
  floats = [];
  select(state.units.find(u => u.side === 'player'));
}

function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const px = (e.clientX - r.left) * VIEW_W / r.width;
  const py = (e.clientY - r.top) * VIEW_H / r.height;
  return { px, py, x: Math.floor((px - OX) / TILE), y: Math.floor((py - OY) / TILE) };
}

canvas.addEventListener('pointermove', e => {
  const { x, y } = tileFromEvent(e);
  hover = x >= 0 && x < 11 && y >= 0 && y < 7 ? [x, y] : null;
  hoverUnit = hover ? state.units.find(u => alive(u) && u.x === x && u.y === y) || null : null;
});

canvas.addEventListener('pointerdown', e => {
  const { px, py, x, y } = tileFromEvent(e);
  for (const b of BUTTONS) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (b.id === 'end') endTurn();
      if (b.id === 'potion') usePotion();
      if (b.id === 'undo') undoMove();
      if (b.id === 'wait' && selected && !selected.acted) afterAction();
      return;
    }
  }
  if (x >= 0 && x < 11 && y >= 0 && y < 7) clickTile(x, y);
});

addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'r') { restart(); return; }
  if (k === 'enter' && state.result === 'win') { nextMap(); return; }
  if (state.phase !== 'player' || state.result) return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    cursor = [Math.max(0, Math.min(10, cursor[0] + moves[k][0])), Math.max(0, Math.min(6, cursor[1] + moves[k][1]))];
    hover = cursor;
    hoverUnit = state.units.find(u => alive(u) && u.x === cursor[0] && u.y === cursor[1]) || null;
    e.preventDefault();
  } else if (k === 'enter') clickTile(cursor[0], cursor[1]);
  else if (k === 'e') endTurn();
  else if (k === 'p') usePotion();
  else if (k === 'escape') undoMove();
  else if (k === ' ' && selected && !selected.acted) { afterAction(); e.preventDefault(); }
  else if (k === 'tab') {
    const ready = state.units.filter(u => u.side === 'player' && alive(u) && !u.acted);
    const i = ready.indexOf(selected);
    if (ready.length) select(ready[(i + 1) % ready.length]);
    e.preventDefault();
  } else if (k >= '1' && k <= '5') {
    const heroes = state.units.filter(u => u.side === 'player' && alive(u));
    const u = heroes[Number(k) - 1];
    if (u && !u.acted) select(u);
  }
});

// ---- Screenshot staging: real states, built by playing the rules. ----
function stageShot() {
  if (shot === 'start') {
    select(state.units.find(u => u.cls === 'scout'));
    hover = [10, 3];
    hoverUnit = state.units.find(u => u.cls === 'captain');
  } else if (shot === 'play') {
    // Two rounds of bot play, then the archer lines up a forecast.
    for (let round = 0; round < 2 && !state.result; round++) {
      for (const u of state.units.filter(u => u.side === 'player' && alive(u))) {
        const plan = planUnit(state, u);
        u.x = plan.moveTo[0]; u.y = plan.moveTo[1]; u.moved = true;
        if (plan.action === 'attack' && plan.target && alive(plan.target)) {
          if (u.cls === 'mage' && u.cooldown === 0) resolveAoe(state, u, plan.target.x, plan.target.y);
          else resolveAttack(state, u, plan.target);
        } else if (plan.action === 'heal' && plan.target) resolveHeal(state, u, plan.target);
        u.acted = true;
        if (checkEnd(state)) break;
      }
      if (state.result) break;
      for (const u of state.units.filter(u => u.side === 'enemy' && alive(u))) enemyActivate(state, u);
      state.turn++;
      if (!checkEnd(state)) beginPlayerPhase(state);
    }
    // Stage the archer at bow range of the nearest foe so the forecast
    // panel, blue move tiles and red range all read in one glance.
    const archer = state.units.find(u => u.cls === 'archer' && alive(u))
      || state.units.find(u => u.side === 'player' && alive(u));
    const foe = state.units.filter(u => u.side === 'enemy' && alive(u))
      .sort((a, b) => dist(archer, a) - dist(archer, b))[0];
    if (foe && archer) {
      const spots = [[foe.x - 3, foe.y], [foe.x - 2, foe.y], [foe.x, foe.y - 3], [foe.x - 2, foe.y - 1], [foe.x - 3, foe.y + 1]];
      const spot = spots.find(([x, y]) => x >= 0 && x < 11 && y >= 0 && y < 7
        && !state.units.some(u => alive(u) && u !== archer && u.x === x && u.y === y));
      if (spot) { archer.x = spot[0]; archer.y = spot[1]; }
      archer.moved = false; archer.acted = false;
      hover = [foe.x, foe.y]; hoverUnit = foe;
    }
    select(archer);
    cursor = hover;
  } else if (shot === 'aoe') {
    // Mage steps into Ember Cross range of a clustered enemy group.
    const mage = state.units.find(u => u.cls === 'mage');
    mage.x = 6; mage.y = 3;
    const knight = state.units.find(u => u.cls === 'knight');
    knight.x = 5; knight.y = 2;
    const scout = state.units.find(u => u.cls === 'scout');
    scout.x = 5; scout.y = 5;
    state.turn = 3;
    select(mage);
    hover = [8, 3];
    hoverUnit = state.units.find(u => u.x === 8 && u.y === 3);
    cursor = hover;
  } else if (shot === 'end') {
    // Play the whole battle with the bot brain until it ends, then summary.
    let guard = 0;
    while (!state.result && guard++ < 40) {
      for (const u of state.units.filter(u => u.side === 'player' && alive(u))) {
        const plan = planUnit(state, u);
        u.x = plan.moveTo[0]; u.y = plan.moveTo[1];
        if (plan.action === 'attack' && plan.target && alive(plan.target)) {
          if (u.cls === 'mage' && u.cooldown === 0) resolveAoe(state, u, plan.target.x, plan.target.y);
          else resolveAttack(state, u, plan.target);
        } else if (plan.action === 'heal' && plan.target) resolveHeal(state, u, plan.target);
        if (checkEnd(state)) break;
      }
      if (state.result) break;
      for (const u of state.units.filter(u => u.side === 'enemy' && alive(u))) enemyActivate(state, u);
      state.turn++;
      if (!checkEnd(state)) beginPlayerPhase(state);
    }
    select(null);
  }
}

if (shot) stageShot();
else select(state.units.find(u => u.cls === 'scout'));

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  stepEnemy(now);
  for (const f of floats) f.age += dt * 0.8;
  floats = floats.filter(f => f.age < 1.15);
  if (banner && now > bannerUntil) banner = null;

  const range = selected && !selected.acted ? rangeTiles(state.map, selected) : null;
  let fc = null, aoe = null, path = null;
  if (selected && hoverUnit && hoverUnit.side === 'enemy' && inRange(state.map, selected, hoverUnit)) {
    fc = { ...forecast(state.map, state.units, selected, hoverUnit), attacker: selected, defender: hoverUnit };
    if (selected.cls === 'mage' && selected.cooldown === 0) aoe = aoeTiles(hoverUnit.x, hoverUnit.y);
  }
  if (selected && reach && hover && reach.cost.has(hover[0] + ',' + hover[1])) {
    path = pathTo(reach, hover[0], hover[1]);
  }
  draw(ctx, {
    state, selected, reach, range, path, hover, cursor,
    forecast: fc, hoverUnit, floats, banner, aoeTiles: aoe,
    rank: rankFor(state), campaignDone,
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
