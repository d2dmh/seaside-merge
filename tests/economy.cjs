// Run after build.py. Expose only in this VM, never in the live app.
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const html = fs.readFileSync('index.html', 'utf8');
const source = html
  .slice(html.indexOf('// ===== data.js'), html.indexOf("window.addEventListener('DOMContentLoaded'"))
  .replace(
    '    init,\n    recordStat:',
    `    inject(s){state=s;showToast=celebrate=()=>{}},issueTicket,buyVip,vipTools,vipChance,vipLimit,petLevel,petPower,grantHome,upgradeTalent,buyBlue,blueGoods,mealReward,harvestPrize,pearlReward,expeditionGold,expeditionMinutes,cropSeconds,patience,payout,generateOrder,complete,
    init,
    recordStat:`,
  );
const v = { console, document: {}, addEventListener() {}, SPRITES: {} };
v.window = v;
vm.runInNewContext(
  'let seed=941;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);' + source,
  v,
);
const game = v.GAME,
  d = v.GAME_DATA;
const fresh = () => ({
  talents: {},
  blueOwned: [],
  diamonds: 0,
  blue: 0,
  propsBag: {},
  garden: { decor: [], builds: [], pets: [], seeds: 0, xp: 0 },
  playerLv: 6,
  orders: [],
  ordersDone: 15,
  unlockedChains: d.CHAIN_ORDER,
  board: [],
  caps: {},
  rating: 75,
  today: 0,
  coins: 0,
  tipJar: 0,
  regulars: {},
  owned: [],
  streak: 0,
  earned: 0,
  stamina: 24,
  homeEnergy: 0,
  playEnergy: 0,
  vipToday: 0,
  ticketProgress: 0,
  tickets: 0,
});
const s = fresh();
game.inject(s);
assert.equal(game.blueGoods.length, 15);
assert.equal(d.PERMANENT_TALENTS.length, 14);
let total = 0,
  red = 0;
for (const [i, t] of game.blueGoods.entries()) {
  assert(fs.existsSync('assets/' + t.icon + '.webp'));
  s.blue = t.cost - 1;
  assert(!game.buyBlue(i));
  s.blue++;
  assert(game.buyBlue(i));
  assert.equal(s.blue, 0);
  s.blue = t.cost;
  assert.equal(game.buyBlue(i), !!t.apply);
  assert.equal(s.blue, t.apply ? 0 : t.cost);
  if (!t.apply) total += t.cost;
}
assert.equal(s.garden.decor.length, 9);
assert.equal(s.garden.seeds, 16);
assert.equal(s.garden.extraHarvest, 24);
assert.equal(s.propsBag.double, 4);
for (const t of d.PERMANENT_TALENTS) {
  assert(fs.existsSync('assets/' + t.icon + '.webp'));
  assert.equal(t.maxLv, 5);
  for (let i = 0; i < t.maxLv; i++) {
    assert(t.values[i + 1] > t.values[i]);
    s.diamonds = t.costs[i] - 1;
    assert(!game.upgradeTalent(t, i));
    s.diamonds++;
    assert(game.upgradeTalent(t, i));
    assert.equal(s.diamonds, 0);
    red += t.costs[i];
  }
  s.diamonds = 99;
  assert(!game.upgradeTalent(t, t.maxLv));
  assert.equal(s.diamonds, 99);
}
s.garden.pets = [{ active: true, i: 2, aff: 330 }];
s.garden.builds = [0];
assert.equal(game.cropSeconds(0), 67);
assert.equal(game.harvestPrize(0)[0], 1);
assert.equal(game.mealReward(3), 11);
assert.deepEqual([...game.pearlReward(2)], [4, 17]);
assert.equal(game.expeditionMinutes(), 20);
assert.equal(game.expeditionGold(), 38);
const o = { vip: true, reqs: [{ level: 5 }], customerId: 'test', coins: 100 };
assert.equal(game.patience(o), d.getOrderPatienceSeconds(o.reqs, true) + 90);
for (let i = 0; i < 100; i++) game.complete(o, 100, true);
assert.equal(s.blue, 0);
assert.equal(s.diamonds, 99);

assert.equal(s.stamina, 24);
assert.equal(s.tickets, 0);
for (let i = 0; i < 10; i++) game.complete(o, 100, false);
assert.equal(s.stamina, 24);
for (let i = 1; i <= 101; i++) {
  assert.equal(game.issueTicket(s), i % 10 === 0);
  assert.equal(s.tickets, Math.floor(i / 10));
}
assert.equal(game.grantHome(15), 15);
assert.equal(game.grantHome(10), 1);
assert.equal(game.grantHome(1), 0);
s.playEnergy = 11;
assert.equal(game.arcadePayout('flight', 50), 1);
s.playEnergy = 12;
assert.equal(game.arcadePayout('pets', 1), 0);
assert.equal(game.petLevel({ aff: 149 }), 5);
assert.equal(game.petLevel({ aff: 150 }), 6);
for (let n = 30; n <= 330; n += 30) assert(game.petPower({ aff: n }) > game.petPower({ aff: n - 30 }));
assert.equal(game.vipLimit(s), 1);
s.blue = 100;
for (const t of game.vipTools) {
  for (let i = 0; i < t.costs.length; i++) assert(game.buyVip(s, t));
  assert(!game.buyVip(s, t));
}
assert.equal(game.vipLimit(s), 3);
s.vipToday = 3;
assert.equal(game.vipChance(s), 0);
assert(!game.generateOrder(s, 0, null, true).vip);
assert.equal(d.starFee('shell', 1), 360);
assert.equal(d.starFee('shell', 2), 720);
console.log('costs', total, red);
for (const [level, rating] of [
  [3, 75],
  [6, 90],
  [10, 100],
  [20, 100],
]) {
  const a = fresh();
  a.playerLv = level;
  a.rating = rating;
  game.inject(a);
  let gold = 0,
    vip = 0;
  for (let j = 0; j < 5000; j++) {
    a.orders = [];
    a.vipToday = 0;
    for (let k = 0; k < 10; k++) {
      const i = k % 3,
        r = game.generateOrder(a, i);
      a.orders[i] = r;
      gold += game.payout(r);
      if (r.vip) vip++;
    }
    assert(a.vipToday <= 1);
  }
  console.log(level, rating, 'mean order', Math.round(gold / 50000), 'vip per 10', vip / 5000);
}
