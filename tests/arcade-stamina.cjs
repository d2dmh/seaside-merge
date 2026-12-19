// Check the quote and actual credited stamina in the shipped engine.
const assert = require('node:assert/strict');
const { g, d } = require('./engine.cjs');
const examples = [
  ['bubble', 55, 30, 47],
  ['pets', 55, 48, 85],
  ['flight', d.flightReward(45, 32, 1), 34, 56],
  ['water', d.grillReward(1, 0, 0), 23, 36],
  ['memory', 55, 52, 91],
  ['catch', 55, 52, 91],
  ['fishing', 55, 42, 91],
  ['fruit', 55, 45, 91],
  ['target', 55, 41, 91],
  ['surf', 55, 41, 91],
];
const s = g.begin(321);
for (const [key, base, want, prior] of examples) {
  assert.equal(g.arcadePayout(key, base), want, key);
  assert(g.arcadePayout(key, base) < prior);
  const energy = s.stamina,
    gold = s.coins;
  const stats = key === 'flight' ? { kills: 32, bossRound: 1 } : {};
  assert.equal(g.grantStaminaFromMinigame(key, base, true, 0, stats), want);
  assert.equal(s.stamina, energy + want);
  assert.equal(s.coins, gold + (key === 'flight' ? 29 : 0));
}
const busy = g.begin(518);
busy.shift.manual = 15;
assert.equal(g.arcadePayout('pets', 55), 48);
busy.shift.manual = 16;
assert.equal(g.arcadePayout('pets', 55), 77);
for (const lv of [1, 5, 10, 17, 35]) {
  const shop = g.begin(lv);
  shop.playerLv = lv;
  for (const [key, base] of examples) {
    shop.miniLevels[key] = 1;
    const normal = g.arcadePayout(key, base);
    shop.miniLevels[key] = 12;
    assert(g.arcadePayout(key, base) > normal);
    assert(g.arcadePayout(key, base * 10) > g.arcadePayout(key, base * 4));
    assert(g.arcadePayout(key, base * 25) > g.arcadePayout(key, base * 10));
    assert.equal(g.arcadePayout(key, 0), 0);
    assert.equal(g.arcadePayout(key, NaN), 0);
    const high = g.arcadePayout(key, base * 4);
    shop.talents.arcade_stam = 4;
    assert(g.arcadePayout(key, base * 4) > high);
    shop.talents.arcade_stam = 0;
  }
}
console.log('Ten boutique arcade quotes, payouts, coin separation, pace, mastery and uncapped scores passed');
