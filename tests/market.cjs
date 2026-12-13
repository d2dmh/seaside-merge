// v5 saves, rapid input, high-stock contracts and the night boundary.
const assert = require('node:assert/strict');
const { g, d } = require('./engine.cjs');
const copy = (value) => JSON.parse(JSON.stringify(value));
const fresh = g.begin(37);
const api = g.testHooks();
const old = copy(fresh);
delete old.marketVersion;
delete old.awaitOpening;
old.playerLv = old.paidLv = 20;
old.xp = 935;
old.diamonds = 27;
old.talents = {
  order_gold: 3,
  tips: 2,
  crit_boost: 2,
  merge_gold: 4,
  welcome: 4,
  comfort: 3,
  charm_tip: 2,
  irrigate: 5,
  farm_time: 1,
  harvest: 1,
  cooking: 3,
  pearls: 2,
  treasure: 4,
  trail: 1,
  shortbreak: 6,
};
old.skillDay = old.day;
old.skillsUsed = { irrigate: 5 };
old.propsBag = {
  free: 2,
  upgrade_star: 1,
  chain_wand: 3,
  freeze: 1,
  time_hourglass: 2,
  supply10: 3,
  supply6: 1,
  supply8: 3,
  luck_star: 2,
  ticket_bundle: 2,
  luck_clover: 1,
  copy_mirror: 2,
};
old.dailyPurchases = { day: 1, ids: ['chain_wand', 'time_hourglass', 'supply10', 'copy_mirror'] };
const paid = (s) =>
  Object.entries(s.talents).reduce(
    (total, [id, n]) => total + d.effectById[id].costs.slice(0, n).reduce((a, b) => a + b, 0),
    0,
  );
const migrated = g.restoreTest(old);
assert.equal(migrated.playerLv, 20);
assert.equal(migrated.xp, d.xpGoal(20));
assert.equal(d.shopFee(20, migrated.quotedLevel), 2880);
assert.equal(migrated.marketVersion, 1);
assert.deepEqual(copy(migrated.orders), old.orders);
assert.deepEqual(copy(migrated.propsBag), {
  stamina_feast: 2,
  upgrade_star: 4,
  freeze: 8,
  supply7: 1,
  luck_star: 5,
  luck_clover: 3,
  copy_mirror: 2,
});
assert.deepEqual(copy(migrated.dailyPurchases.ids), ['upgrade_star', 'freeze', 'copy_mirror']);
assert.deepEqual(copy(migrated.talents), {
  order_gold: 3,
  crit_boost: 4,
  farm_time: 5,
  harvest: 3,
  trail: 4,
  shortbreak: 6,
});
// 3 tips + 10 crit + 2 gardening + 7 food + 2 travel + 30 removed ranks.
assert.equal(migrated.diamonds, old.diamonds + 54);
assert(migrated.diamonds + paid(migrated) >= old.diamonds + paid(old));
assert.equal(api.usesLeft('irrigate'), 7);
assert.equal(api.talent('cooking'), 0.18);
assert.equal(api.talent('merge_gold'), 0.16);
assert.equal(api.talent('treasure'), 16);
const again = g.restoreTest(copy(migrated));
assert.deepEqual(copy(again), copy(migrated));
for (const t of d.TALENT_EFFECTS) {
  const one = copy(old);
  one.talents = { [t.id]: 10 };
  const next = g.restoreTest(one);
  assert(next.diamonds >= one.diamonds);
  assert(next.diamonds + paid(next) >= one.diamonds + paid(one));
  if (d.trackFor[t.id]) assert.equal(api.talent(t.id), t.values[10]);
}
const s = g.restoreTest(old);
api.activatePropTargeting('chain_wand');
api.applyPropOnCell(8);
assert.equal(s.board[8].level, 2);
assert.equal(s.board[9].level, 2);
assert.equal(s.propsBag.upgrade_star, 3);
api.activatePropTargeting('upgrade_star');
api.applyPropOnCell(8);
assert.equal(s.board[8].level, 3);
assert.equal(s.board[9].level, 2);
assert.equal(s.propsBag.upgrade_star, 2);
assert(
  api.products.every(
    (p) =>
      !['chain_wand', 'time_hourglass', 'supply6', 'supply8', 'supply10', 'ticket_bundle'].includes(p.id),
  ),
);
const field = {
  fieldPage: 1,
  plotPages: { 1: 1, 2: 1, 3: 1, 4: 1 },
  plots: [{ end: 101000 }, { end: 101000 }, { end: 101000, water: true }, { end: 900 }, null],
};
assert.equal(api.tendPage(field, 1000), 2);
assert.equal(field.plots[0].end, 101000);
assert.equal(field.plots[1].end, 62200);
assert.equal(field.plots[2].end, 77500);
assert.equal(field.plots[3].end, 900);
assert.equal(api.tendPage(field, 1000), 0);
const catalog = g.begin(1426);
catalog.board[9].level = 3;
g.performMerge(9, 16);
assert.equal(catalog.xp, 2);
catalog.board[9] = { uid: 'next', kind: 'item', chainId: 'shell', level: 3 };
catalog.board[16].level = 3;
g.performMerge(9, 16);
assert.equal(catalog.xp, 3);
const empty = g.begin(987);
assert.equal(empty.stamina, 24);
g.tick();
assert.equal(empty.seconds, 480);
g.tapGenerator(0);
g.tick();
assert.equal(empty.seconds, 479);
empty.stamina = 0;
empty.event = '免费体力';
empty.freeUses = 4;
const count = empty.board.filter(Boolean).length;
g.tapGenerator(0);
assert.equal(empty.board.filter(Boolean).length, count);
assert.equal(empty.freeUses, 4);
empty.event = null;
empty.stamina = 6;
empty.multiplier = 8;
g.tapGenerator(0);
assert.equal(empty.stamina, 2);
assert.equal(empty.multiplier, 4);
g.tapGenerator(0);
assert.equal(empty.stamina, 0);
const shift = g.begin(888);
const guest = shift.orders[0];
g.serveOrder(0);
const frozen = JSON.stringify(shift);
g.serveOrder(0);
assert.equal(JSON.stringify(shift), frozen);
assert.notEqual(shift.orders[0].id, guest.id);
shift.seconds = 1;
const remain = copy(shift.orders);
g.tick();
assert(shift.night);
assert.deepEqual(copy(shift.orders), remain);
g.serveOrder(1);
g.tapGenerator(0);
assert.deepEqual(copy(shift.orders), remain);
for (const [lv, peak, cap, limit] of [
  [35, 8, 12, 9],
  [35, 9, 12, 10],
  [15, 10, 12, 11],
  [15, 11, 12, 11],
  [20, 11, 12, 12],
  [35, 11, 10, 10],
]) {
  const shop = g.begin(lv * 32 + peak);
  shop.playerLv = lv;
  shop.ordersDone = 25;
  shop.caps.shell = cap;
  shop.warehouse = [{ kind: 'item', level: peak, chainId: 'shell' }];
  let high = 0;
  for (let i = 0; i < 1000; i++) {
    const o = g.generateOrder(shop, 2);
    high = Math.max(high, o.reqs[0].level);
    assert(o.reqs.every((r) => r.level <= limit));
    assert(Number.isSafeInteger(o.coins) && o.coins > 0 && d.orderXP(o.reqs) > 0);
  }
  assert.equal(high, limit);
}
console.log(
  'market: v5 migration, shared ranks, uses, hard stop, protected orders, crop care and tiers 9–12 passed',
);
