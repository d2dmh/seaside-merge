// Run after build.py. Expose only in this VM, never in the live app.
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const html = fs.readFileSync('index.html', 'utf8');
const source = html
  .slice(html.indexOf('// ===== data.js'), html.indexOf("window.addEventListener('DOMContentLoaded'"))
  .replace(
    '    init,\n    recordStat:',
    `    inject(s){state=s;showToast=celebrate=()=>{}},soldToday,purchaseOnce,budgetRate,weightedStars,review,usesLeft,spendSkill,replacement,issueTicket,buyVip,vipTools,vipChance,vipLimit,petLevel,petPower,petAge,activePetLimit,petVisitLimit,decorBonus,rankUp,fortuneTier,deliveryLevel,deliveryInterval,plotIds,tendCrop,sleepEnergy,furnitureEnergy,grantHome,upgradeTalent,buyBlue,blueGoods,mealReward,harvestPrize,pearlReward,expeditionGold,expeditionMinutes,cropSeconds,patience,payout,generateOrder,complete,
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
  day: 1,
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
  rating: 7.6,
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
for (const lv of [1, 2, 5, 10, 15, 20, 30]) {
  game.inject({playerLv: lv});
  assert.equal(game.sleepEnergy(), 50 + (lv - 1) * 5);
  assert.equal(game.furnitureEnergy(1), 8 + 2 * Math.floor(lv / 5));
  assert.equal(game.furnitureEnergy(2), 0);
  assert.equal(d.getLevelMilestone(lv).rewards.stamina, lv === 1 ? 0 : 20 + 5 * lv);
}
const s = fresh();
game.inject(s);
assert.equal(game.blueGoods.length, 25);
assert.equal(d.PERMANENT_TALENTS.length, 14);
assert.equal(d.TALENT_EFFECTS.length, 23);
assert.equal(d.trackFor.irrigate, 'farm_time');
assert.equal(d.trackFor.pearls, 'harvest');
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
  assert.equal(game.buyBlue(i), false);
  assert.equal(s.blue, t.cost);
  if (t.apply) {
    s.day++;
    assert(game.buyBlue(i));
    assert.equal(s.blue, 0);
  }
  if (!t.apply) total += t.cost;
}
assert.equal(s.garden.decor.length, 9);
assert.equal(s.garden.seeds, 16);
assert.equal(s.garden.extraHarvest, 24);
assert.equal(s.propsBag.double, 4);
for (const t of d.PERMANENT_TALENTS) {
  assert(fs.existsSync('assets/' + t.icon + '.webp'));
  assert.equal(t.maxLv, 10);
  assert(!t.formatEffect(10).includes("undefined"));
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
assert.equal(game.cropSeconds(0), 60);
assert.equal(game.harvestPrize(0)[0], 9);
assert.equal(game.mealReward(3), 510);
assert.equal(game.mealReward(3,true),765);
assert(d.flightReward(180,100,2)>200);
assert(d.grillReward(12,0,9)>100);
assert.deepEqual([...game.pearlReward(2)], [115, 23]);
assert.equal(game.expeditionMinutes(), 10);
assert.equal(game.expeditionGold(), 58);
s.blue = 0;
const o = { vip: true, reqs: [{ level: 5 }], customerId: 'test', coins: 100 };
const baseWait = d.getOrderPatienceSeconds(o.reqs, true);
assert(game.patience(o)>baseWait+15 && game.patience(o)<=baseWait+70);
assert.equal(d.orderXP([{level:4}]),17);
assert.equal(d.getOrderItemValue(4),17);
for(let lv=3;lv<=12;lv++) {
  assert(d.orderXP([{level:lv}])>d.orderXP([{level:lv-1}]));
  assert(d.getOrderItemValue(lv)>d.getOrderItemValue(lv-1));
}
for(let lv=7;lv<=12;lv++) for(let chain=0;chain<9;chain++)
  assert(d.getOrderItemValue(lv,chain)>=2*d.getOrderItemValue(lv-1,chain));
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
s.playEnergy = 999;
s.homeEnergy = 999;
for (let j = 0; j < 5; j++) {
  assert.equal(game.grantHome(60), 60);
  for (const key of ['memory', 'catch', 'pets', 'bubble', 'water', 'flight']) {
    assert(game.arcadePayout(key, 55) >= 50);
    assert(game.arcadePayout(key, 250) >= 250);
    assert.equal(game.arcadePayout(key, 0), 0);
  }
}
assert.equal(s.stamina, 324);
for (const goal of [30, 13, 5, 25]) {
  assert.equal(d.progressReward(0, goal), 0);
  assert.equal(d.progressReward(goal, goal), 55);
  assert.equal(d.progressReward(goal * 2, goal), 110);
}
assert.equal(d.grillReward(1, 20, 0), 50);
assert(d.flightReward(36, 10, 1) >= 50);
assert.equal(game.petLevel({ aff: 149 }), 5);
assert.equal(game.petLevel({ aff: 150 }), 6);
assert.equal(game.petLevel({ aff: 870 }), 30);
assert.equal(game.petLevel({ aff: 9999 }), 30);
assert.equal(game.petAge({ aff: 510 }), 3);
assert.equal(game.petAge({ aff: 720 }), 4);
for (let n = 30; n <= 870; n += 30) assert(game.petPower({ aff: n }) > game.petPower({ aff: n - 30 }));
assert.equal(game.activePetLimit(), 4);
assert.equal(game.petVisitLimit({ aff: 720 }), 12);
assert(game.deliveryInterval() >= 15);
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
  a.rating = rating / 10;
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

const shop = fresh();
game.inject(shop);
let delivered = 0;
const purchase = (id, c = 5, d = 0) => game.purchaseOnce(id, c, d, 0, () => delivered++);
assert(!purchase('moon_sword'));
assert(!game.soldToday('moon_sword'));
shop.coins = 20;
shop.diamonds = 6;
assert(purchase('moon_sword'));
assert(!purchase('moon_sword'));
assert(purchase('extend'));
assert(!purchase('extend'));
assert(purchase('shield', 0, 2));
assert(!purchase('shield', 0, 2));
assert.equal(shop.coins, 10);
assert.equal(shop.diamonds, 4);
assert.equal(delivered, 3);
const restored = JSON.parse(JSON.stringify(shop));
game.inject(restored);
assert(!purchase('moon_sword'));
restored.day++;
assert(purchase('moon_sword'));
assert.equal(restored.coins, 5);
assert.equal(delivered, 4);

assert.equal(game.budgetRate(1), 0.7);
assert.equal(game.budgetRate(8), 1);
assert.equal(game.budgetRate(10), 1.2);
const ratingState = fresh();
game.inject(ratingState);
const order = { reqs: [{}, {}], patience: 100, left: 100 };
for (const [time, stars] of [
  [100, 10],
  [40, 8],
  [20, 6],
  [8, 4],
  [0, 1],
]) {
  order.left = time;
  assert.equal(game.review(order, time > 0), stars);
}
assert(ratingState.rating < 7.6);
for (let i = 0; i < 100; i++) {
  const before = ratingState.rating;
  game.review({...order, left:100}, true);
  assert(ratingState.rating - before <= 0.05001);
}
assert.equal(ratingState.rating, 10);
ratingState.rating = 7.6;
const base = { stars: 5, weight: 1 };
assert.equal(game.weightedStars([{ stars: 1, weight: 1.4 }, base, base, base, base, base]), 4.1);
const locked = game.generateOrder(ratingState, 0, 'shell');
const original = locked.coins;
ratingState.rating = 10;
assert.equal(locked.coins, original);
assert(game.generateOrder(ratingState, 0, 'shell').coins > original);

const skills = fresh();
game.inject(skills);
skills.talents = { substitute: 1, reroll: 2, farm_time: 1, shortbreak: 5 };
assert.equal(game.restSeconds(), 60);
skills.talents.shortbreak=10;
assert.equal(game.restSeconds(),30);
const req = { chainId: 'shell', level: 3 };
skills.board = [{ kind: 'item', chainId: 'shell', level: 2 }];
assert.equal(game.replacement({ reqs: [req] }, { reqMatches: [-1] }).index, 0);
assert.equal(game.replacement({ reqs: [{ ...req, level: 2 }, req] }, { reqMatches: [0, -1] }), null);
assert(game.spendSkill('substitute'));
assert(!game.spendSkill('substitute'));
assert.equal(game.usesLeft('reroll'), 2);
skills.day++;
assert.equal(game.usesLeft('substitute'), 1);

const home=fresh();
game.inject(home);
home.blue=8;
home.garden.decor=[{i:4},{i:4},{i:18,stored:true}];
assert.equal(game.decorBonus('farm'),0.05);
game.rankUp('yard4',1);
assert.equal(home.blue,7);
assert(Math.abs(game.decorBonus('farm')-.06)<1e-8);
game.rankUp('yard4',1);
assert.equal(home.blue,7);
home.garden.decor.forEach(d=>d.stored=true);
assert.equal(game.decorBonus('farm'),0);
assert.equal(game.deliveryLevel(),6);
home.blueOwned=[2,15,19];
assert.equal(game.deliveryLevel(),3);
assert.equal(game.decorBonus('sleep'),20);
assert.equal(game.sleepEnergy(),125);
game.rankUp('room0',1);
assert.equal(game.sleepEnergy(),130);
for(const [xp,tier] of [[0,0],[39,0],[40,1],[120,2],[300,3]]) assert.equal(game.fortuneTier({xp}),tier);
const crop={end:100000};
for(const key of ['water','weed','feed']){
  assert(game.tendCrop(crop,key,0)>0);
  assert.equal(game.tendCrop(crop,key,0),0);
}
assert.equal(crop.end,61200);
assert.deepEqual([...game.plotIds({plots:[null,null,null],fieldPage:1,plotPages:{2:1}})],[2]);
