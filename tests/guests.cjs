const { g, d, v } = require('./engine.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const h = g.testHooks(),
  json = (x) => JSON.parse(JSON.stringify(x));
for (let i = 48; i < 60; i++) assert(fs.existsSync('assets/face' + i + '.webp'));
function shop(n, lv = 6) {
  const s = g.begin(3901);
  s.coach = null;
  s.awaitOpening = false;
  s.playerLv = s.paidLv = lv;
  s.ordersDone = s.today = 10;
  Object.assign(s.shift, { level: lv, manual: 10, total: 10, invited: n });
  s.openSeconds = 70;
  s.seconds = 410;
  s.maskDay = s.day;
  return s;
}
function order(s, i, lv = 2) {
  const o = {
    ...s.orders[i],
    slotRole: i,
    reqs: [{ chainId: 'shell', level: lv }],
    left: 60,
    patience: 60,
    coins: 20,
    cruise: false,
    vip: false,
  };
  h.offerRequest(s, o);
  s.orders[i] = o;
  return o;
}
function ship(s, i, extra = false, bell = false) {
  const o = s.orders[i];
  g.servingLocks[i] = false;
  s.board.fill(null, 1);
  let k = 1;
  for (const r of o.reqs) s.board[k++] = { kind: 'item', uid: 'o' + k, ...r };
  if (extra) s.board[k] = { kind: 'item', uid: 'more', ...o.reqs[0] };
  const base = h.payout(o) * (bell ? 2 : 1) + (!bell ? v.SHIFT.tip(s, o) : 0),
    before = s.shift.revenue;
  g.serveOrder(i, bell);
  return s.shift.revenue - before - base;
}
for (const lv of [1, 2, 3, 4, 5, 6, 15, 35]) {
  for (let i = 0; i < 3; i++) {
    const s = shop(i, lv),
      a = order(s, 0),
      b = order(s, 1);
    assert.equal(a.requestLeft, undefined);
    if (lv === 1) assert.equal(b.requestLeft, undefined);
    else {
      assert.equal(b.customerId, ['swift', 'coral', 'maestro'][i % Math.min(3, Math.floor(lv / 2))]);
      assert(h.validRequest(b));
      assert.equal(order(s, 2).requestLeft, undefined);
      assert.equal(h.validate(json(s)).orders[1].customerId, b.customerId);
    }
  }
}
for (const n of [0, 1, 2]) {
  const s = shop(n);
  const o = order(s, 1);
  assert.equal(ship(s, 1, true, true), 0);
  assert.equal(s.shift.fulfilled, undefined);
  assert.equal(s.shift.manual, 10);
  assert.equal(s.orders[1].requestLeft, undefined);
  assert.throws(() =>
    h.validate({ ...json(s), orders: [s.orders[0], { ...o, requestLeft: -1 }, s.orders[2]] }),
  );
}
let s = shop(0);
const timed = order(s, 1);
s.freeze = 3;
for (let i = 0; i < 3; i++) g.tick();
assert.equal(timed.requestLeft, 11);
for (let i = 0; i < 11; i++) g.tick();
assert.equal(timed.requestLeft, 0);
assert.equal(s.shift.lost, 0);
assert.equal(ship(s, 1), 0);
s = shop(0);
order(s, 1);
assert.equal(ship(s, 1), 14);
s = shop(1);
order(s, 2);
assert.equal(ship(s, 2), 0);
s = shop(1);
order(s, 2);
assert.equal(ship(s, 2, true), 14);
assert.equal(s.board.filter((x) => x?.kind === 'item').length, 1);
assert.equal(s.shift.fulfilled, 1);
assert.equal(s.shift.extraGold, 14);
s = shop(2);
order(s, 2);
assert.equal(ship(s, 2), 0);
s = shop(2);
const last = order(s, 2);
ship(s, 0, false, true);
assert.equal(last.requestLeft, 2);
ship(s, 0);
assert.equal(last.requestLeft, 1);
s = g.restoreTest(json(s));
assert.equal(s.orders[2].requestLeft, 1);
ship(s, 1);
assert.equal(s.orders[2].requestLeft, 0);
assert.equal(ship(s, 2), 14);
assert.equal(s.shift.fulfilled, 1);
for (const [left, label] of [
  [51, 'normal'],
  [50, 'soon'],
  [35, 'soon'],
  [34, 'late'],
]) {
  assert.equal(h.orderUrgency({ left, patience: 100 }), label);
}
s = shop(1);
order(s, 1, 5);
assert(!s.orders[1].requestLeft);
assert.notEqual(s.orders[1].customerId, 'coral');
h.closeTradingDay();
h.inCottage();
s.shift.tomorrow = -1;
const end = Date.now() + 230000;
s.garden.plots = [{ i: 0, end }, null];
const count = s.stamina + g.sleepEnergy();
h.sleepNight();
h.sleepNight();
assert.equal(s.garden.plots[0].end, end - 120000);
assert.equal(s.stamina, count);
console.log(
  'guests: unlocks, priority lane, freeze, tips, full-price fallback, matching stock, two deliveries, night growth passed',
);
