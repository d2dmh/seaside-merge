// Exercise the real shift, shop, night, sleep and save migration code.
const assert = require('node:assert/strict');
const { g, d, v } = require('./engine.cjs');
const api = g.testHooks(),
  rules = v.SHIFT;
const copy = (x) => JSON.parse(JSON.stringify(x));
const fresh = (seed) => g.begin(seed);
const initial = fresh(411);
assert(initial.coach);
const forecast = rules.forecast(initial);
assert(0 <= forecast && forecast < 4);
assert.equal(rules.forecast(initial), forecast);
const refs = initial.orders.map((o) => o.left);
g.tick();
assert.equal(initial.seconds, 480);
g.tapGenerator(0);
for (let i = 0; i < 29; i++) g.tick();
assert.deepEqual(
  initial.orders.map((o) => o.left),
  refs,
);
g.tick();
assert.equal(initial.coach, null);
assert.equal(initial.orders[0].left, refs[0] - 1);

const shop = fresh(23);
shop.awaitOpening = false;
shop.coach = null;
shop.openSeconds = 119;
assert.equal(rules.peak(shop), null);
g.tick();
assert.equal(rules.peak(shop).left, 45);
assert.equal(rules.tip(shop, copy(shop.orders[0])), 0);
assert.equal(rules.tip(shop, shop.orders[1]), 0);
assert.equal(rules.tip(shop, shop.orders[0]), 8);
const before = shop.coins;
g.serveOrder(0, true);
assert.equal(shop.shift.total, 1);
assert.equal(shop.shift.revenue, shop.coins - before);
assert.equal(shop.shift.handRevenue, 0);
assert.equal(shop.shift.rush[0], 0);
assert.equal(shop.shift.manual, 0);
function makeSale(i, tip, shine = false) {
  g.servingLocks[i] = false;
  const o = shop.orders[i];
  o.reqs = [{ chainId: 'shell', level: 1 }];
  o.left = o.patience = 60;
  shop.board.fill(null, 1);
  shop.board[1] = { uid: 'test', chainId: 'shell', level: 1, kind: 'item', shiny: shine };
  shop.double = 1;
  const extra = Math.round(api.payout(o) * (shine ? 1.5 : 1)) + tip;
  const start = shop.shift.revenue;
  g.serveOrder(i);
  assert.equal(shop.shift.revenue - start, extra);
}
makeSale(1, 0);
makeSale(0, 8, true);
makeSale(1, 14);
makeSale(2, 22);
assert.equal(shop.shift.tips, 44);
assert.equal(rules.peak(shop), null);
shop.openSeconds = 330;
assert.equal(rules.peak(shop).slot, 1);
makeSale(1, 14);
makeSale(2, 22);
shop.openSeconds = 374;
assert.equal(rules.peak(shop).left, 1);
makeSale(0, 8);
assert.equal(shop.shift.tips, 88);
assert.equal(shop.shift.manual, 7);
assert.equal(rules.report(shop).grade, 'S');
assert.equal(rules.report(shop).reward, 30);
let q = copy(shop);
q.shift.rush = [0, 0];
for (const tick of [119, 165, 329, 375, 480, 660]) {
  q.openSeconds = tick;
  assert.equal(rules.peak(q), null);
}
q.shift.level = 35;
q.openSeconds = 120;
assert.equal(rules.tip(q, q.orders[0]), 32);
q.shift.level = 1;
Object.assign(q.shift, { total: 33, good: 28, manual: 33, rush: [2, 2] });
assert.equal(rules.report(q).grade, 'A');
assert.equal(rules.report(q).positive, 84.8);
Object.assign(q.shift, { total: 20, good: 17, manual: 20 });
assert.equal(rules.report(q).grade, 'S');
assert.equal(rules.report(q).positive, 85);
Object.assign(q.shift, { manual: 3 });
assert.equal(rules.report(q).grade, 'B');
const miss = fresh(36);
miss.awaitOpening = false;
miss.coach = null;
miss.maskDay = miss.day;
miss.shield = 1;
miss.shift.run = 3;
miss.orders[0].left = 1;
g.tick();
assert.equal(miss.shift.lost, 1);
assert.equal(miss.shift.run, 3);
assert.equal(miss.reviews.length, 0);
miss.orders[0].left = 1;
g.tick();
assert.equal(miss.shift.lost, 2);
assert.equal(miss.shift.run, 0);
assert.equal(miss.reviews[0].stars, 1);
miss.openSeconds = 375;
miss.shift.manual = 6;
assert.match(api.shiftMessage().title, /接力结束/);

const legacy = copy(fresh(51));
for (const k of ['shift', 'reports', 'coach', 'lights']) delete legacy[k];
Object.assign(legacy, {
  day: 6,
  night: true,
  awaitOpening: false,
  today: 38,
  seconds: 0,
  openSeconds: 480,
  playerLv: 15,
  paidLv: 15,
});
const old = g.restoreTest(legacy);
assert(old.shift.partial);
assert.equal(old.shift.priorOrders, 38);
assert.equal(rules.report(old).grade, '—');
assert.equal(rules.report(old).reward, 0);
assert.equal(old.today, 38);
assert.equal(api.currentView().id, 'cafe-marina');
const malformed = [
  { shift: { day: 6 } },
  { coach: {} },
  { reports: [null] },
  { reports: [rules.report(old)] },
  { lights: 9 },
  { shift: { ...old.shift, rush: [0, 4] } },
];
for (const extra of malformed) assert.throws(() => api.validate({ ...copy(old), ...extra }), /存档/);
api.sleepNight();
assert.equal(old.day, 6);
api.inCottage();
old.orders[0].left = 5;
old.orders[0].patience = 212;
old.orders[1].left = 340;
old.shift.tomorrow = 1;
const ids = old.orders.map((o) => o.id);
const savedCoins = old.coins;
api.sleepNight();
assert.equal(old.day, 7);
assert.equal(old.reports[0].priorOrders, 38);
assert.equal(old.coins, savedCoins + 6);
assert.deepEqual(
  old.orders.map((o) => o.id),
  ids,
);
assert.equal(old.orders[1].left, 340);
assert.equal(old.orders[0].patience, api.patience(old.orders[0]));
assert.equal(api.review(old.orders[0], true), 10);
assert.equal(old.special, rules.weather[1]);

let s = fresh(803);
const goals = new Set();
for (let day = 1; day <= 9; day++) {
  s.awaitOpening = false;
  s.openSeconds = 480;
  s.seconds = 0;
  const a = rules.goals(s.shift);
  goals.add(a.map((x) => x.key).join('/'));
  for (let i = 0; i < 40; i++) rules.sale(s, s.orders[2], 300, 10, false);
  s.shift.fulfilled = 5;
  s.shift.rush = [2, 2];
  const tomorrow = rules.forecast(s);
  assert(rules.report(s).main.met && rules.report(s).bonus.met);
  api.closeTradingDay();
  const expected = rules.report(s);
  assert.equal(s.lights, Math.min(day - 1, 8));
  const snap = copy(s);
  const reward = rules.settle(snap);
  assert(reward);
  assert.equal(rules.settle(snap), null);
  assert.equal(snap.coins, s.coins + expected.reward);
  s = g.restoreTest(copy(s));
  assert.equal(rules.forecast(s), tomorrow);
  assert.equal(s.night, true);
  const money = s.coins;
  api.inCottage();
  api.sleepNight();
  api.sleepNight();
  assert.equal(s.garden.tab, 0);
  assert.equal(s.day, day + 1);
  assert.equal(s.lights, Math.min(day, 8));
  assert.equal(s.reports.length, Math.min(day, 7));
  assert.equal(s.coins, money + expected.reward + (tomorrow === 1 ? 6 : 0));
  assert.equal(s.reports[0].grade, 'S');
  assert.equal(s.shift.rush[0] + s.shift.rush[1], 0);
  assert(rules.valid(s));
  s.shopView = 'lighthouse-sea';
  assert.equal(api.currentView().id, day >= 8 ? 'lighthouse-sea' : 'cafe');
}
assert.equal(goals.size, 7);
const production = { manual: 140, handGood: 120, challenges: 55, handRevenue: 9000, best: 40, fulfilled: 7 };
const history = [
  { production, secondsOpen: 500, earlyClose: true },
  { production, secondsOpen: 480 },
  { production, secondsOpen: 240 },
  { production, secondsOpen: 480, partial: true },
  { production, secondsOpen: 600 },
];
const store = { day: 9, playerLv: 21, rating: 8, coins: 2000, reports: history };
rules.setup(store);
assert.equal(store.shift.pace.manual, 63);
store.night = true;
store.openSeconds = 500;
store.seconds = 160;
assert.equal(rules.report(store).earlyClose, true);
assert.equal(store.shift.pace.handRevenue, 4050);
const daily = rules.goals(store.shift);
assert.equal(daily[0].goal, 4050);
assert.equal(daily[1].key, 'fulfilled');
store.playerLv = 32;
store.reports[0].production.manual = 800;
assert.deepEqual(rules.goals(store.shift), daily);
assert.equal(s.reports.at(-1).day, 3);
const t = fresh(204);
t.garden = {
  pets: [],
  builds: [],
  opened: [4, 7],
  plots: [null, { end: 1 }],
  fieldPage: 0,
  plotPages: { 1: 2 },
  oysters: [0, 1, Date.now() + 1e6],
  cooking: { end: 1 },
};
assert.deepEqual(copy(g.readySupplies().map((x) => [x.tab, x.count])), [
  [1, 1],
  [4, 1],
  [7, 1],
]);
g.openSupply(1);
assert.equal(t.garden.fieldPage, 2);
assert.equal(t.stamina, 24);
for (const k of ['bubble', 'flight', 'water', 'pets', 'memory', 'catch']) {
  assert.equal(g.arcadePayout(k, 0), 0);
  assert.equal(d.arcadeScale(k, 35), d.arcadeScale(k, 17));
  assert(d.arcadeScale(k, 10) > d.arcadeScale(k, 5));
}
console.log(
  'shift: coaching, manual rush, grade boundaries, 9 nights, cottage, weather, saved orders, safe restore and supplies passed',
);
