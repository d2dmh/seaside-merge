// Run after build.py. No storage, network or browser needed.
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const html = fs.readFileSync('index.html', 'utf8');
const code = html
  .slice(html.indexOf('// ===== data.js'), html.indexOf("window.addEventListener('DOMContentLoaded'"))
  .replace(
    '    init,\n    recordStat:',
    '    generateOrder, harvestPrize, drinkWait, drinkInterval, recipes, mealEnergy, GARDEN_CROPS, petDay, setTestDay(day){state={day}},\n    init,\n    recordStat:',
  );
const sandbox = { window: null, addEventListener() {}, document: {}, console, SPRITES: {} };
sandbox.window = sandbox;
vm.runInNewContext(
  'let seed=301;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);' + code,
  sandbox,
);
const d = sandbox.GAME_DATA;
assert.equal(d.CHAIN_ORDER.length, 9);
for (const id of d.CHAIN_ORDER) {
  assert.equal(d.CHAINS[id].items.length, 12);
  for (const name of ['gen_' + id, ...d.CHAINS[id].items.map((x) => id + '_' + x.level)])
    assert.ok(fs.existsSync('assets/' + name + '.webp'), name);
}
for (const playerLv of [1, 5, 10, 15, 20, 35]) {
  const s = { playerLv, ordersDone: 100, rating: 80, unlockedChains: d.CHAIN_ORDER, caps: {}, orders: [] };
  let stats = [];
  for (let i = 0; i < 3; i++) {
    const costs = [];
    for (let k = 0; k < 3000; k++) {
      s.caps = Object.fromEntries(d.CHAIN_ORDER.map((id) => [id, 10 + (k % 3)]));
      s.board = k % 2 ? d.CHAIN_ORDER.map((chainId) => ({ chainId, level: 11, kind: 'item' })) : [];
      const o = sandbox.GAME.generateOrder(s, i);
      s.orders[i] = o;
      if (!s.board.length) assert(o.reqs.every((r) => r.level <= 10));
      assert(o.reqs.length <= 5 && o.reqs.length > 0 && o.coins > 0 && o.left > 0);
      assert(new Set(o.reqs.map((x) => x.chainId)).size <= i + 1);
      assert(o.reqs.filter((x) => x.level > 5).length <= 1);
      let cost = 0;
      for (const r of o.reqs) {
        assert(r.level <= s.caps[r.chainId] && r.level >= 1);
        cost += 2 ** (r.level - 1);
      }
      assert(cost <= [20, 96, 2112][i]);
      costs.push(cost);
    }
    costs.sort((a, b) => a - b);
    stats.push({ median: costs[1500], p90: costs[2700], max: costs.at(-1) });
  }
  console.log(playerLv, JSON.stringify(stats));
}

const game = sandbox.GAME;
assert.equal(game.GARDEN_CROPS.length, 19);
assert.equal(game.recipes.length, 16);
assert.equal(game.drinkInterval, 300000);
const cooling = { nextDrinkAt: 301000 };
for (const [i, [name]] of game.recipes.entries()) {
  const drink = /奶昔|果汁|葡萄汁|冰沙|柠檬水|薄荷茶/.test(name);
  assert.equal(game.drinkWait({}, i, 1000), 0);
  assert.equal(game.drinkWait(cooling, i, 1000), drink ? 300 : 0);
  assert.equal(game.drinkWait(cooling, i, 300999), drink ? 1 : 0);
  assert.equal(game.drinkWait(cooling, i, 301000), 0);
}
assert.deepEqual([...game.harvestPrize(0)], [12, 4]);
for (const [i, c] of game.GARDEN_CROPS.entries()) {
  const [e, m] = game.harvestPrize(i);
  assert(e > 0 && m > 0 && game.harvestPrize(i, 3)[0] > e, c.n);
  assert(
    game.recipes.some((r) => r[1].includes(i)),
    c.n,
  );
}
for (const [i, r] of game.recipes.entries()) assert(game.mealEnergy[i] >= 40 && game.mealEnergy[i] <= 240, r[0]);
for (let i = 0; i < 8; i++) {
  const p = { i },
    moods = new Set();
  for (let day = 1; day <= 9; day++) {
    game.setTestDay(day);
    const visit = game.petDay(p);
    assert.equal(visit.used, 0);
    moods.add(visit.wish);
    visit.used = 6;
    assert.equal(game.petDay(p).used, 6);
  }
  assert.equal(moods.size, 6);
}
