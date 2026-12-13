// Verify the packaged boss roster, warnings, pick-ups and actual shop payout.
const assert = require('node:assert/strict');
const { g, d, v } = require('./engine.cjs');
const sea = v.FLIGHT_SEA;
const sprites = new Set(),
  patterns = new Set();
const player = { x: 178, y: 475, hp: 2, inv: 0 };
for (let i = 1; i <= 49; i++) {
  const type = sea.bossAt(i);
  assert.notEqual(type.id, sea.bossAt(i + 1).id);
  const e = { type, kind: 'boss', age: 2, orbit: 0, x: 195, y: 107, hp: 4, maxHp: 5 };
  sea.warn(e, { player, t: 2 }, 0.44);
  assert.equal(e.warning.at, 2.44);
  assert.equal(e.warning.kind, type.id);
  sprites.add(type.sprite);
  patterns.add(JSON.stringify(e.warning.marks));
  e.hp = 1;
  sea.moveBoss(e, 1 / 60, false, 0.3);
  assert(e.rage);
  sea.warn(e, { player, t: 3 }, 0.44);
  sea.warn(e, { player, t: 4 }, 0.44);
  assert.equal(e.warning.kind, i > 7 ? type.echo : type.id);
  if (i > 7) assert.notEqual(type.id, type.echo);
  for (const mark of e.warning.marks) {
    sea.drift(mark, 1 / 60);
    assert(Number.isFinite(mark.x + mark.y + mark.vx + mark.vy));
  }
}
assert.equal(sprites.size, 7);
assert.equal(patterns.size, 7);
const run = { t: 0, player };
const supply = sea.supplies(run, 3);
for (const k of Object.keys(sea.names)) {
  run.t += 7.2;
  supply.drop({ ...player, kind: 'elite' }, 7);
  assert.equal(run.loot[0].kind, k);
  supply.step(1 / 60);
  assert.equal(run.loot.length, 0);
  if (k === 'heart') assert.equal(player.hp, 3);
  else if (k === 'chest') assert.equal(run.chests, 1);
  else assert(run.buffs[k] > 0);
}
assert.equal(run.pickups, 6);
for (let i = 0; i < 900; i++) supply.step(1 / 60);
assert.equal(run.buffs.ward, 1);
for (const k of ['magnet', 'hour', 'power']) assert.equal(run.buffs[k], 0);
run.t += 7;
supply.drop({ x: 20, y: 560, kind: 'scout' }, 7);
for (let i = 0; i < 120; i++) supply.step(1 / 60);
assert(!run.loot.length && run.pickups === 6);
supply.drop({ x: 22, y: 52, kind: 'boss' }, 10);
for (let i = 0; i < 120; i++) supply.step(1 / 60);
assert.equal(run.chests, 2);
const s = g.begin(943);
const score = d.flightReward(45, 32, 1);
assert.equal(score, 74);
assert.equal(g.arcadePayout('flight', score), 56);
assert.equal(g.flightCoins({ kills: 32, bossRound: 1 }), 29);
assert.equal(g.flightCoins({ kills: 32, bossRound: 1, chests: 1 }, 45), 38);
assert.equal(g.flightCoins({}), 0);
for (const shop of [1, 6, 17, 35]) {
  s.playerLv = shop;
  for (const level of [1, 7, 15, 300]) {
    s.miniLevels.flight = level;
    const award = { kills: 197, chests: 3, bossRound: 2, surges: 2 };
    const oldEnergy = s.stamina,
      oldGold = s.coins;
    const base = d.flightReward(132, 197, 2);
    const expected = g.arcadePayout('flight', base);
    const unboosted = d.flightCoins(award, level, shop);
    const record = s.records.flight || 0;
    const cash = g.flightCoins(award, 132);
    assert.equal(cash, unboosted + (record < 132 ? 3 : 0));
    assert.equal(g.grantStaminaFromMinigame('flight', base, true, 132, award), expected);
    assert.equal(s.coins, oldGold + cash);
    assert.equal(s.stamina, oldEnergy + expected);
    assert.equal(s.miniLevels.flight, level + 2);
    assert.equal(s.records.master_flight, 1);
    assert.equal(s.records.flight, 132);
    assert(g.arcadePayout('flight', 1000) > g.arcadePayout('flight', 500));
    const partial = { kills: 15, chests: 1, bossRound: 0 };
    const bonus = g.flightCoins(partial, 12);
    g.grantStaminaFromMinigame('flight', d.flightReward(12, 15, 0), false, 12, partial);
    assert.equal(s.coins, oldGold + cash + bonus);
    assert.equal(s.miniLevels.flight, level + 2);
    assert.equal(s.records.flight, 132);
  }
}
console.log(
  'Flight: seven bosses, 49 stages, six supplies, active timers, 16 shop/stage combinations, record and partial payout passed',
);
