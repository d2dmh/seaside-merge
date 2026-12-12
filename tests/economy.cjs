// Run after build.py. Expose only in this VM, never in the live app.
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const html = fs.readFileSync('index.html', 'utf8');
const source = html
  .slice(html.indexOf('// ===== data.js'), html.indexOf("window.addEventListener('DOMContentLoaded'"))
  .replace(
    '    init,\n    recordStat:',
    `    inject(s){state=s;showToast=celebrate=()=>{}},upgradeTalent,buyBlue,blueGoods,mealReward,harvestPrize,pearlReward,expeditionGold,expeditionMinutes,cropSeconds,patience,payout,generateOrder,complete,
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
s.garden.pets = [{ active: true, i: 2, aff: 100 }];
s.garden.builds = [0];
assert.equal(game.cropSeconds(0), 66);
assert.equal(game.harvestPrize(0)[0], 16);
assert.equal(game.mealReward(3), 252);
assert.deepEqual([...game.pearlReward(2)], [70, 161]);
assert.equal(game.expeditionMinutes(), 20);
assert.equal(game.expeditionGold(), 240);
const o = { vip: true, reqs: [{ level: 5 }], customerId: 'test', coins: 100 };
assert.equal(game.patience(o), d.getOrderPatienceSeconds(o.reqs, true) + 90);
for (let i = 0; i < 100; i++) game.complete(o, 100, true);
assert.equal(s.blue, 0);
assert.equal(s.diamonds, 99);
console.log('permanent blue cost', total, 'all talents red cost', red);
for (const [lv, rating] of [
  [3, 75],
  [6, 90],
  [10, 100],
  [20, 100],
]) {
  const a = fresh();
  a.playerLv = lv;
  a.rating = rating;
  game.inject(a);
  const times = [];
  let vip = 0,
    gold = 0,
    gems = 0,
    boost = 0,
    tips = 0;
  for (let j = 0; j < 500; j++) {
    a.orders = [];
    let bank = 0;
    for (let k = 0; k < 100; k++) {
      const i = k % 3,
        r = game.generateOrder(a, i);
      a.orders[i] = r;
      if (r.vip) {
        vip++;
        if (++bank === 8) times.push(k + 1);
      }
      a.talents.order_gold = 0;
      const base = game.payout(r);
      a.talents.order_gold = 1;
      boost += game.payout(r) - base;
      gold += base;
      gems += r.diamonds;
      tips +=
        Math.ceil(base * (0.09 + d.PERMANENT_TALENTS.find((t) => t.id === 'tips').values[1])) -
        Math.ceil(base * 0.09);
    }
  }
  times.sort((a, b) => a - b);
  console.log({
    lv,
    rating,
    vipRate: vip / 50000,
    first8Median: times[Math.floor(times.length / 2)],
    meanGold: Math.round(gold / 50000),
    meanRed: gems / 50000,
    orderGoldBreakEven: Math.ceil((300 * 50000) / boost),
    tipsBreakEven: Math.ceil((100 * 50000) / tips),
  });
}
