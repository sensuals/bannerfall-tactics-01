// Headless balance check: the player bot and the enemy AI share one brain
// (ai.js), so 1,000 seeded battles per map measure the map, not the pilot.
// Run: node tests/sim.mjs
import { newBattle, checkEnd, beginPlayerPhase, enemyActivate, heroActivate } from '../game/src/state.js';
import { alive } from '../game/src/units.js';

for (let mapIndex = 0; mapIndex < 3; mapIndex++) {
  let wins = 0, turns = 0, softlocks = 0;
  const N = 1000;
  for (let seed = 1; seed <= N; seed++) {
    const state = newBattle(mapIndex, seed * 7919 + mapIndex);
    let guard = 0;
    while (!state.result && guard++ < 60) {
      for (const u of state.units.filter(u => u.side === 'player' && alive(u))) {
        heroActivate(state, u);
        if (state.result) break;
      }
      if (state.result) break;
      for (const u of state.units.filter(u => u.side === 'enemy' && alive(u))) {
        enemyActivate(state, u);
        if (state.result) break;
      }
      state.turn++;
      if (!checkEnd(state)) beginPlayerPhase(state);
    }
    if (!state.result) softlocks++;
    if (state.result === 'win') wins++;
    turns += Math.min(state.turn, 12);
  }
  console.log(`map ${mapIndex + 1}: player-bot win ${(100 * wins / N).toFixed(1)}%  avg turns ${(turns / N).toFixed(1)}  softlocks ${softlocks}`);
}
