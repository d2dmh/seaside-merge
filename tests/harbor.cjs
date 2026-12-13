const assert = require('node:assert/strict');
const { g, d, v } = require('./engine.cjs');
const h = g.testHooks();
const clone = (x) => JSON.parse(JSON.stringify(x));
function store(lv = 1) {
  const s = g.begin(713);
  s.playerLv = s.paidLv = lv;
  s.coach = null;
  s.coins = 99999;
  s.xp = 99999;
  return s;
}
let s = store(4);
const before = s.coins;
assert.equal(h.gate(s).key, 'goods');
g.upgradeShop();
assert.equal(s.coins, before);
g.serveOrder(0, true);
assert.equal(s.harbor.sold.length, 0);
h.unlockNewGenerator('drink');
h.recordGoods(s, { reqs: [{ chainId: 'shell' }, { chainId: 'drink' }, { chainId: 'shell' }] });
assert.equal(h.gate(s).key, 'lamps');
s.lights = 1;
assert(h.shopReady(s));
const xp = s.xp;
g.upgradeShop();
assert.equal(s.playerLv, 5);
assert.equal(s.xp, xp - d.xpGoal(4));
assert.equal(h.gate(s).key, 'served');
assert.equal(s.harbor.served, 0);
g.upgradeShop();
assert.equal(s.playerLv, 5);
for (let i = 0; i < 2; i++) h.recordGoods(s, { reqs: [{ chainId: 'drink' }], slotRole: 2 });
assert(h.shopReady(s));
for (const [lv, lines, lamps, supply] of [
  [9, 3, 2, 1],
  [14, 4, 4, 2],
  [19, 5, 6, 4],
]) {
  s = store(lv);
  s.harbor.sold = d.CHAIN_ORDER.slice(0, lines);
  s.lights = lamps;
  s.harbor.served = 22;
  s.harbor.supplied = supply - 1;
  assert.equal(h.gate(s).key, 'supply');
  g.upgradeShop();
  assert.equal(s.playerLv, lv);
  h.homeSupply(s);
  assert(h.shopReady(s));
  g.upgradeShop();
  assert.equal(s.playerLv, lv + 1);
}
const legacy = clone(store(19));
legacy.unlockedChains = d.CHAIN_ORDER.slice(0, 6);
legacy.ordersDone = 81;
delete legacy.harbor;
s = g.restoreTest(legacy);
assert.equal(s.playerLv, 19);
assert.equal(s.harbor.sold.length, 6);
assert.equal(s.coins, legacy.coins);
assert.equal(s.xp, legacy.xp);
const old = clone(s);
assert.deepEqual(clone(g.restoreTest(old)), old);

s = store(5);
h.inCottage();
s.garden.stock[0] = 2;
s.garden.stock[1] = 1;
s.awaitOpening = false;
assert(!h.packFor(s, 'tea', 0));
h.closeTradingDay();
s.shift.tomorrow = -1;
assert(h.packFor(s, 'tea', 0));
assert.equal(s.garden.stock[0], 1);
assert(!h.packFor(s, 'basket', 9));
assert.equal(s.garden.stock[0], 1);
assert(h.packFor(s, 'basket', 1));
assert.equal(s.garden.stock[0], 2);
assert.equal(s.garden.stock[1], 0);
assert(h.packFor(s, null));
assert.equal(s.garden.stock[1], 1);
assert(h.packFor(s, 'tea', 0));
assert.equal(s.harbor.supplied, 0);
s = g.restoreTest(clone(s));
assert.equal(s.harbor.box.crop, 0);
h.inCottage();
h.sleepNight();
assert(s.awaitOpening);
const waiting = s.orders[1].left,
  original = s.orders[1].patience;
for (let i = 0; i < 90; i++) g.tick();
assert.equal(s.seconds, 480);
assert.equal(s.orders[1].left, waiting);
assert.equal(s.harbor.supplied, 0);
g.tapGenerator(0);
assert.equal(s.harbor.supplied, 1);
assert.equal(s.orders[1].left, waiting + 12);
assert.equal(s.orders[1].patience, original + 12);
g.tapGenerator(0);
assert.equal(s.harbor.supplied, 1);
assert(!h.packFor(s, null));
assert.equal(s.garden.stock[0], 1);
h.closeTradingDay();
s.shift.tomorrow = -1;
h.inCottage();
assert(h.packFor(s, 'basket', 1));
h.sleepNight();
h.openForBusiness(s);
assert.equal(s.orders[1].patience, original);
assert.equal(s.harbor.supplied, 2);
s.openSeconds = 172;
assert.equal(v.SHIFT.peak(s).left, 3);
s.openSeconds = 175;
assert(!v.SHIFT.peak(s));
for (const patch of [
  { decor: [null] },
  { plots: [{ i: 999, end: 0 }] },
  { tab: 9 },
  { builds: 'no' },
  { opened: 1 },
]) {
  assert.throws(() => h.validate({ ...clone(s), garden: { ...clone(s.garden), ...patch } }));
}
const rush = store(16);
rush.shift.rushGoal = 10;
rush.awaitOpening = false;
rush.openSeconds = 120;
for (let j = 0; j < 11; j++) {
  const p = v.SHIFT.peak(rush);
  assert.equal(p.slot, j % 3);
  const o = rush.orders[p.slot];
  v.SHIFT.sale(rush, o, 50, 10, false);
}
assert.equal(v.SHIFT.peak(rush), null);
assert.equal(rush.shift.rush[0], 11);
assert(v.SHIFT.valid(rush));
const robust = store(10);
robust.awaitOpening = false;
robust.orders[1].left = 11;
robust.orders[2].left = 13;
v.SHIFT.sale(robust, robust.orders[0], 1, 10, true);
assert.equal(robust.orders[1].left, 11);
v.SHIFT.sale(robust, robust.orders[0], 1, 9, false);
assert.equal(robust.orders[1].left, 19);
assert.equal(robust.orders[2].left, 13);
v.SHIFT.sale(robust, robust.orders[0], 1, 9, false);
v.SHIFT.sale(robust, robust.orders[0], 1, 9, false);
assert.equal(robust.shift.rescues, 2);

s = store();
s.board.fill(null, 1);
const item = (i) => ({ kind: 'item', chainId: 'shell', level: 1, uid: 'u' + i });
for (const o of s.orders) o.reqs = [{ chainId: 'shell', level: 1 }];
s.board[1] = item(1);
assert.equal(h.shipment(), null);
assert(g.computeOrderMatches().orderStatuses.every((st) => st.allMet));
s.harbor.pin = s.orders[1].id;
s = g.restoreTest(clone(s));
assert.equal(s.harbor.pin, undefined);
s.board[2] = item(2);
g.performMerge(1, 2);
assert.equal(s.board[1], null);
assert(s.board[2].level >= 2);
s.board[1] = item(1);
s.board[2] = item(2);
assert.equal(h.shipment().seats.length, 2);
const outOfDate = h.shipment();
s.board[3] = item(3);
assert.equal(h.shipTogether(outOfDate), false);
assert.equal(s.ordersDone, 0);
const all = h.shipment();
const oldXP = s.xp;
assert.equal(all.seats.length, 3);
assert(h.shipTogether(all));
assert.equal(s.harbor.combined, 1);
assert.equal(s.harbor.pin, undefined);
assert.equal(s.xp, oldXP + 3 * d.orderXP([item(0)]) + all.bonus);
assert.equal(s.board.filter(Boolean).length, 1);
assert.equal(s.ordersDone, 3);
assert(!h.shipTogether(all));
assert.equal(s.ordersDone, 3);

s = store();
s.board.fill(null, 1);
s.orders[1].reqs = Array.from({ length: 2 }, () => ({ chainId: 'shell', level: 1 }));
s.warehouse = [
  { chainId: 'shell', level: 1, shiny: true },
  { chainId: 'shell', level: 1 },
  { chainId: 'shell', level: 2 },
];
s = g.restoreTest(clone(s));
h.pullForOrder(s.orders[1].id);
assert.equal(s.warehouse.length, 1);
assert.equal(s.board[1].kind, 'item');
assert.notEqual(s.board[1].uid, s.board[2].uid);
assert(s.board[2].shiny);
h.pullForOrder(s.orders[1].id);
assert.equal(s.warehouse.length, 1);
g.serveOrder(1);
assert.equal(s.ordersDone, 1);
assert.equal(s.board.filter(Boolean).length, 1);
s = store(5);
s.awaitOpening = false;
s.openSeconds = 330;
for (let i = 0; i < 3; i++) {
  s.orders[i].reqs = [{ chainId: 'shell', level: i + 1 }];
  s.board[1 + i] = { ...item(1 + i), level: i + 1 };
}
const sunset = h.shipment();
assert.deepEqual(clone(sunset.seats), [1, 2, 0]);
assert(h.shipTogether(sunset));
assert.equal(s.shift.rush[1], 3);
console.log(
  'harbor: 5 ports, paid crops, cross-day prep, restore, sustained rush, free inventory, warehouse and pooled service passed',
);
