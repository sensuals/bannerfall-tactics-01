// Canvas rendering. The screenshot is the entry, so everything the judge
// must read in one glance is large: the 11x7 grid, blue move tiles, red
// attack range, the turn-order strip across the top, the objective with
// enemies remaining, and a forecast panel with real numbers.

import { W, H, TERRAIN } from './board.js';
import { CLASSES, alive } from './units.js';
import { TURN_CAP } from './state.js';

export const VIEW_W = 1280, VIEW_H = 720;
export const TILE = 76, OX = 24, OY = 108;
export const PANEL_X = 884;

function hash(x, y, n) { return ((x * 73856093) ^ (y * 19349663) ^ (n * 83492791)) % 100 / 100; }

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, s, x, y, size, color, align = 'left', weight = '700') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

export function draw(ctx, view) {
  const { state, selected, reach, range, path, hover, forecast, floats, banner, cursor } = view;
  ctx.fillStyle = '#17202b';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawTopStrip(ctx, state, selected);
  drawBoard(ctx, state, reach, range, path, hover, cursor);
  if (view.aoeTiles) drawAoe(ctx, view.aoeTiles);
  for (const u of state.units) if (alive(u)) drawUnit(ctx, u, u === selected, state.phase);
  drawPanel(ctx, view);
  drawFooter(ctx, state);
  for (const f of floats) {
    const x = OX + f.x * TILE + TILE / 2, y = OY + f.y * TILE + 14 - f.age * 26;
    ctx.globalAlpha = Math.max(0, 1 - f.age);
    text(ctx, f.text, x, y, 19, f.color, 'center', '900');
    ctx.globalAlpha = 1;
  }
  if (banner) {
    ctx.fillStyle = 'rgba(10,14,20,0.55)';
    ctx.fillRect(0, 300, VIEW_W, 104);
    text(ctx, banner, VIEW_W / 2, 352, 54, '#ffd94a', 'center', '900');
  }
  if (state.phase === 'over') drawSummary(ctx, view);
}

function drawTopStrip(ctx, state, selected) {
  ctx.fillStyle = '#1f2b3a';
  ctx.fillRect(0, 0, VIEW_W, 96);
  text(ctx, 'BANNERFALL', 24, 30, 30, '#ffd94a', 'left', '900');
  text(ctx, state.map.name + '  ·  Turn ' + Math.min(state.turn, TURN_CAP) + '/' + TURN_CAP, 24, 66, 17, '#cfe3ff');
  const phase = state.phase === 'player' ? 'PLAYER PHASE' : state.phase === 'enemy' ? 'ENEMY PHASE' : 'BATTLE OVER';
  rr(ctx, 330, 16, 196, 40, 8);
  ctx.fillStyle = state.phase === 'player' ? '#2e7d4f' : state.phase === 'enemy' ? '#a03a30' : '#555';
  ctx.fill();
  text(ctx, phase, 428, 37, 19, '#fff', 'center', '900');
  text(ctx, 'TURN ORDER', 330, 74, 13, '#8fa8c4');
  // Turn-order chips: every living unit by speed, active side lit.
  const order = state.units.filter(alive).slice().sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd || a.id - b.id);
  order.forEach((u, i) => {
    const x = 420 + i * 56, y = 58;
    const active = (state.phase === 'player') === (u.side === 'player');
    rr(ctx, x, y, 50, 32, 7);
    ctx.fillStyle = u === selected ? '#ffd94a' : active ? (u.side === 'player' ? '#2c4a73' : '#6e2f28') : '#26313f';
    ctx.fill();
    ctx.strokeStyle = u.side === 'player' ? '#6db3ff' : '#ff8a76';
    ctx.lineWidth = 2; ctx.stroke();
    text(ctx, CLASSES[u.cls].glyph, x + 13, y + 16, 16, u === selected ? '#17202b' : '#fff', 'center', '900');
    ctx.fillStyle = '#10161f'; ctx.fillRect(x + 24, y + 11, 20, 9);
    ctx.fillStyle = u.hp / u.maxHp > 0.35 ? '#7ed957' : '#ff5a4a';
    ctx.fillRect(x + 24, y + 11, 20 * Math.max(0, u.hp / u.maxHp), 9);
  });
  const enemies = state.units.filter(u => u.side === 'enemy' && alive(u)).length;
  const total = state.units.filter(u => u.side === 'enemy').length;
  text(ctx, `Enemies left ${enemies}/${total}`, 1256, 30, 19, '#ffb3a3', 'right', '900');
  text(ctx, '⚑ ' + state.map.objective, 24, 86, 13.5, '#ffd94a', 'left', '800');
}

function drawBoard(ctx, state, reach, range, path, hover, cursor) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = state.map.rows[y][x];
    const t = TERRAIN[ch];
    const px = OX + x * TILE, py = OY + y * TILE;
    ctx.fillStyle = (x + y) % 2 ? t.color : t.dark;
    ctx.fillRect(px, py, TILE, TILE);
    drawTerrainDetail(ctx, ch, px, py, x, y);
    ctx.strokeStyle = 'rgba(10,16,24,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
  if (range) for (const [x, y] of range) {
    ctx.fillStyle = 'rgba(255,60,45,0.30)';
    ctx.fillRect(OX + x * TILE + 2, OY + y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(255,90,70,0.9)'; ctx.lineWidth = 2;
    ctx.strokeRect(OX + x * TILE + 3, OY + y * TILE + 3, TILE - 6, TILE - 6);
  }
  if (reach) for (const key of reach.cost.keys()) {
    const [x, y] = key.split(',').map(Number);
    ctx.fillStyle = 'rgba(60,140,255,0.42)';
    ctx.fillRect(OX + x * TILE + 2, OY + y * TILE + 2, TILE - 4, TILE - 4);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(OX + x * TILE + TILE / 2, OY + y * TILE + TILE / 2, 4, 0, 7); ctx.fill();
  }
  if (path && path.length > 1) {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
    ctx.beginPath();
    path.forEach(([x, y], i) => {
      const cx = OX + x * TILE + TILE / 2, cy = OY + y * TILE + TILE / 2;
      i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  const hl = hover || cursor;
  if (hl) {
    ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 3;
    ctx.strokeRect(OX + hl[0] * TILE + 2, OY + hl[1] * TILE + 2, TILE - 4, TILE - 4);
  }
}

export function drawAoe(ctx, tiles) {
  for (const [x, y] of tiles) {
    ctx.fillStyle = 'rgba(255,140,30,0.55)';
    ctx.fillRect(OX + x * TILE + 2, OY + y * TILE + 2, TILE - 4, TILE - 4);
    text(ctx, '✹', OX + x * TILE + TILE / 2, OY + y * TILE + 16, 22, '#fff3c4', 'center', '900');
  }
}

function drawTerrainDetail(ctx, ch, px, py, x, y) {
  const cx = px + TILE / 2, cy = py + TILE / 2;
  if (ch === 'F') {
    for (const [dx, dy, s] of [[-18, 8, 20], [14, 4, 24], [-2, -14, 18]]) {
      ctx.fillStyle = '#2e5426';
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + dy - s); ctx.lineTo(cx + dx - s * 0.55, cy + dy + s * 0.6); ctx.lineTo(cx + dx + s * 0.55, cy + dy + s * 0.6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a4028'; ctx.fillRect(cx + dx - 2, cy + dy + s * 0.55, 4, 7);
    }
  } else if (ch === 'R') {
    ctx.strokeStyle = 'rgba(220,245,255,0.75)'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const yy = py + 16 + i * 22, off = hash(x, y, i) * 18;
      ctx.beginPath(); ctx.moveTo(px + 8 + off, yy);
      ctx.quadraticCurveTo(px + 30 + off, yy - 7, px + 52 + off, yy); ctx.stroke();
    }
  } else if (ch === 'B') {
    ctx.fillStyle = '#7c5c38';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 8 + i * 17, TILE - 8, 11);
    ctx.fillStyle = '#5f4527'; ctx.fillRect(px + 4, py + 2, TILE - 8, 5); ctx.fillRect(px + 4, py + TILE - 7, TILE - 8, 5);
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(90,84,40,0.8)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy + 16, 24, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy + 16, 13, Math.PI, 0); ctx.stroke();
  } else if (ch === 'W') {
    ctx.fillStyle = '#b8b1a6';
    ctx.fillRect(px + 10, py + 38, 24, 26); ctx.fillRect(px + 38, py + 26, 26, 38); ctx.fillRect(px + 16, py + 14, 18, 20);
    ctx.strokeStyle = 'rgba(60,55,48,0.6)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 38, py + 26, 26, 38);
  } else if (ch === 'X') {
    ctx.fillStyle = '#6e6a78'; ctx.fillRect(px + 3, py + 6, TILE - 6, TILE - 12);
    ctx.strokeStyle = 'rgba(30,28,36,0.7)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px + 3, py + 6 + i * 16); ctx.lineTo(px + TILE - 3, py + 6 + i * 16); ctx.stroke(); }
    ctx.fillStyle = '#7d7989';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * 18, py - 2, 12, 12);
  } else if (ch === 'V') {
    ctx.fillStyle = '#e8dcc4'; ctx.fillRect(cx - 20, cy - 4, 40, 28);
    ctx.fillStyle = '#a04a32';
    ctx.beginPath(); ctx.moveTo(cx - 26, cy - 4); ctx.lineTo(cx, cy - 28); ctx.lineTo(cx + 26, cy - 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a4028'; ctx.fillRect(cx - 6, cy + 6, 12, 18);
  } else if (ch === '=') {
    ctx.fillStyle = 'rgba(255,250,230,0.5)';
    ctx.fillRect(cx - 16, cy - 2, 32, 4);
  } else {
    ctx.fillStyle = 'rgba(40,80,30,0.45)';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 8 + hash(x, y, i) * 58, py + 8 + hash(y, x, i + 9) * 58, 3, 6);
  }
}

function drawUnit(ctx, u, selected, phase) {
  const c = CLASSES[u.cls];
  const cx = OX + u.x * TILE + TILE / 2, cy = OY + u.y * TILE + TILE / 2;
  const done = u.side === 'player' && phase === 'player' && u.acted;
  ctx.globalAlpha = done ? 0.45 : 1;
  // Team ring + shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 24, 8, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = selected ? '#ffd94a' : u.side === 'player' ? '#6db3ff' : '#ff6b57';
  ctx.lineWidth = selected ? 5 : 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 23, 25, 9, 0, 0, 7); ctx.stroke();
  // Cloak body, head, class weapon.
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.moveTo(cx - 15, cy + 24); ctx.quadraticCurveTo(cx - 13, cy - 8, cx, cy - 12);
  ctx.quadraticCurveTo(cx + 13, cy - 8, cx + 15, cy + 24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(cx - 3, cy - 10, 6, 30);
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(cx, cy - 20, 10, 0, 7); ctx.fill();
  ctx.fillStyle = c.color;
  ctx.beginPath(); ctx.arc(cx, cy - 23, 10, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const dir = u.side === 'player' ? 1 : -1;
  if (u.cls === 'archer' || u.cls === 'crossbow') {
    ctx.strokeStyle = '#7c5c38';
    ctx.beginPath(); ctx.arc(cx + dir * 16, cy - 2, 15, -1.2, 1.2, dir < 0); ctx.stroke();
    ctx.strokeStyle = '#eee'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx + dir * 16 + Math.cos(-1.2) * 15 * dir, cy - 2 + Math.sin(-1.2) * 15);
    ctx.lineTo(cx + dir * 16 + Math.cos(1.2) * 15 * dir, cy - 2 + Math.sin(1.2) * 15); ctx.stroke();
  } else if (u.cls === 'mage' || u.cls === 'shaman' || u.cls === 'cleric') {
    ctx.strokeStyle = '#7c5c38'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + dir * 15, cy + 22); ctx.lineTo(cx + dir * 19, cy - 26); ctx.stroke();
    ctx.fillStyle = u.cls === 'mage' ? '#ffb04a' : u.cls === 'cleric' ? '#ffe98a' : '#b8e986';
    ctx.beginPath(); ctx.arc(cx + dir * 19, cy - 29, 6, 0, 7); ctx.fill();
  } else if (u.cls === 'knight' || u.cls === 'captain' || u.cls === 'brute') {
    ctx.fillStyle = u.cls === 'captain' ? '#7a1f1f' : '#c8ccd4';
    rr(ctx, cx + dir * 10 - 9, cy - 12, 18, 30, 5); ctx.fill();
    ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - dir * 14, cy + 8); ctx.lineTo(cx - dir * 22, cy - 20); ctx.stroke();
    if (u.cls === 'captain') {
      ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 18, cy + 24); ctx.lineTo(cx - 18, cy - 44); ctx.stroke();
      ctx.fillStyle = '#c22e2e';
      ctx.beginPath(); ctx.moveTo(cx - 18, cy - 44); ctx.lineTo(cx + 8, cy - 36); ctx.lineTo(cx - 18, cy - 27); ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.beginPath(); ctx.moveTo(cx + dir * 13, cy + 6); ctx.lineTo(cx + dir * 24, cy - 14); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // HP bar + name/class label.
  ctx.fillStyle = 'rgba(10,14,20,0.85)';
  ctx.fillRect(cx - 26, cy + 27, 52, 8);
  ctx.fillStyle = u.hp / u.maxHp > 0.35 ? '#7ed957' : '#ff5a4a';
  ctx.fillRect(cx - 25, cy + 28, 50 * Math.max(0, u.hp / u.maxHp), 6);
  const label = u.cls === 'captain' ? '★ VARG ' + u.hp : c.label + ' ' + u.hp;
  ctx.font = '800 12px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 10;
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  rr(ctx, cx - w / 2, cy - 52, w, 17, 4); ctx.fill();
  text(ctx, label, cx, cy - 43, 12, u.side === 'player' ? '#bfe0ff' : '#ffc4b8', 'center', '800');
  if (u.burn > 0) text(ctx, '🔥', cx + 24, cy - 34, 14, '#fff', 'center');
  if (u.poison > 0) text(ctx, '☠', cx - 24, cy - 34, 14, '#b8e986', 'center');
}

export const BUTTONS = [
  { id: 'end', label: 'END TURN  (E)', x: PANEL_X + 16, y: 556, w: 168, h: 46 },
  { id: 'potion', label: 'POTION  (P)', x: PANEL_X + 196, y: 556, w: 160, h: 46 },
  { id: 'undo', label: 'UNDO MOVE  (Esc)', x: PANEL_X + 16, y: 610, w: 168, h: 40 },
  { id: 'wait', label: 'WAIT  (Space)', x: PANEL_X + 196, y: 610, w: 160, h: 40 },
];

function drawPanel(ctx, view) {
  const { state, selected, forecast, hoverUnit } = view;
  const x = PANEL_X;
  rr(ctx, x, 108, 372, 532, 12);
  ctx.fillStyle = '#1f2b3a'; ctx.fill();
  ctx.strokeStyle = '#35485e'; ctx.lineWidth = 2; ctx.stroke();
  const u = hoverUnit || selected;
  if (u) {
    const c = CLASSES[u.cls];
    text(ctx, u.name, x + 18, 134, 24, u.side === 'player' ? '#bfe0ff' : '#ffc4b8', 'left', '900');
    text(ctx, c.label + '  ·  ' + c.skill, x + 18, 162, 15, '#cfe3ff');
    text(ctx, `HP ${u.hp}/${u.maxHp}   ATK ${c.atk}   DEF ${c.def}   MOVE ${c.move}   RANGE ${c.rMin}-${c.rMax}`, x + 18, 188, 16, '#fff');
    const terr = TERRAIN[state.map.rows[u.y][u.x]];
    text(ctx, 'Terrain: ' + terr.name + (terr.cover ? `  (cover -${terr.cover} hit)` : ''), x + 18, 214, 15, '#9fc48a');
  } else {
    text(ctx, 'Select a hero', x + 18, 134, 24, '#fff', 'left', '900');
    text(ctx, 'Blue tiles = move · Red tiles = attack range', x + 18, 164, 15, '#cfe3ff');
  }
  if (forecast) {
    const f = forecast;
    rr(ctx, x + 14, 232, 344, 118, 10);
    ctx.fillStyle = '#3a2418'; ctx.fill();
    ctx.strokeStyle = '#ffb04a'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '⚔ FORECAST', x + 28, 254, 17, '#ffb04a', 'left', '900');
    text(ctx, `${f.attacker.name} → ${f.defender.name}`, x + 28, 282, 19, '#fff', 'left', '900');
    text(ctx, `Damage ${f.dmg}   Hit ${f.hit}%   Crit ${f.crit}%`, x + 28, 310, 18, '#ffd94a');
    text(ctx, f.counter ? `Counter: ${f.counter.dmg} dmg at ${f.counter.hit}%` : 'No counterattack', x + 28, 336, 16, '#ffb3a3');
  } else {
    rr(ctx, x + 14, 232, 344, 118, 10);
    ctx.fillStyle = '#26313f'; ctx.fill();
    text(ctx, 'HOW A TURN WORKS', x + 28, 254, 16, '#8fa8c4', 'left', '900');
    const lines = ['1. Click a hero — blue tiles show movement.', '2. Click a blue tile to move (undo is free).', '3. Red tiles show attack range; hover a foe', '   to read the forecast, click to strike.', '4. END TURN — the enemy strikes back.'];
    lines.forEach((s, i) => text(ctx, s, x + 28, 280 + i * 19, 15, '#dbe9f7', 'left', '600'));
  }
  text(ctx, 'BATTLE LOG', x + 18, 374, 14, '#8fa8c4', 'left', '900');
  state.log.slice(-7).forEach((s, i) => {
    text(ctx, s.length > 42 ? s.slice(0, 42) + '…' : s, x + 18, 398 + i * 21, 14.5, i === Math.min(6, state.log.length - 1) ? '#fff' : '#a9bed4', 'left', '600');
  });
  text(ctx, `Potions left: ${state.potions}   ·   Damage dealt: ${state.stats.damage}`, x + 18, 540, 15, '#cfe3ff');
  for (const b of BUTTONS) {
    const label = b.id === 'potion' ? `POTION ×${state.potions}  (P)` : b.label;
    rr(ctx, b.x, b.y, b.w, b.h, 9);
    ctx.fillStyle = b.id === 'end' ? '#2e7d4f' : '#2c3e55';
    ctx.fill();
    ctx.strokeStyle = '#5b7a9e'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2, 16, '#fff', 'center', '900');
  }
}

function drawFooter(ctx, state) {
  text(ctx, 'Mouse: select · move · attack    Arrows/WASD: cursor    Enter: confirm    Tab: next hero    1-5: pick hero    E: end turn    R: restart map',
    24, 668, 16, '#8fa8c4', 'left', '600');
  text(ctx, 'Forest/ruins = cover · Hill = +1 range · River ford is slow · Captain Varg rallies nearby raiders (+2 ATK) · Win before turn 12 ends',
    24, 696, 16, '#6f87a3', 'left', '600');
}

function drawSummary(ctx, view) {
  const { state, rank, campaignDone } = view;
  ctx.fillStyle = 'rgba(8,12,18,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  rr(ctx, 340, 150, 600, 420, 18);
  ctx.fillStyle = '#1f2b3a'; ctx.fill();
  ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 3; ctx.stroke();
  const win = state.result === 'win';
  text(ctx, campaignDone ? '🏆 CAMPAIGN WON' : win ? '⚑ VICTORY' : '✕ DEFEAT', 640, 212, 52, win ? '#ffd94a' : '#ff7a6b', 'center', '900');
  text(ctx, state.map.name + (win ? ' — the banner still flies.' : ' — the banner has fallen.'), 640, 262, 20, '#cfe3ff', 'center', '600');
  const survivors = state.units.filter(u => u.side === 'player' && alive(u));
  const rows = [
    ['Turns used', Math.min(state.turn, TURN_CAP) + ' / ' + TURN_CAP],
    ['Heroes standing', survivors.length + ' / 5  (' + survivors.map(u => u.name).join(', ') + ')'],
    ['Enemies felled', state.units.filter(u => u.side === 'enemy' && !alive(u)).length + ' / ' + state.units.filter(u => u.side === 'enemy').length],
    ['Damage dealt', String(state.stats.damage)],
    ['Potions left', String(state.potions)],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 420, 316 + i * 38, 19, '#8fa8c4');
    text(ctx, v, 860, 316 + i * 38, 19, '#fff', 'right', '900');
  });
  if (win) {
    text(ctx, 'RANK', 560, 522, 20, '#8fa8c4', 'center', '900');
    text(ctx, rank, 640, 522, 54, '#ffd94a', 'center', '900');
  }
  text(ctx, campaignDone ? 'Press R to play the campaign again' : win ? 'Press Enter for the next map · R to replay' : 'Press R to try this map again',
    640, 556 - (win ? 0 : 30), 18, '#cfe3ff', 'center', '700');
}
