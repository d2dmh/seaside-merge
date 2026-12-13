// Exercise the same fantasy module as the flight loop, with no browser/build.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('src/flight-magic.js', 'utf8');
const math = Object.create(Math);
math.random = () => {
  throw Error('magic changed the wave generator');
};
const w = { window: {}, Math: math };
vm.runInNewContext(source, w);
const { create, perks } = w.window.FLIGHT_MAGIC;
const keys = ['arc', 'frost', 'orbit', 'solar', 'vortex', 'prism'];
assert.deepEqual(Object.keys(perks), keys);
const foe = (id, x = 195, y = 150, kind = 'scout') => ({ id, x, y, home: x, hp: 1e6, r: 16, kind });
function game(mods, foes = [foe(1)], options = {}) {
  const v = { mods, foes, bullets: [], player: { x: 195, y: 510 }, surge: 0, calm: false, t: 0, ...options };
  const stats = { total: 0, byKey: {}, targets: new Set() };
  const nearest = (x, y) => {
    let d = Infinity,
      target = null;
    for (const e of v.foes) {
      const q = (x - e.x) ** 2 + (y - e.y) ** 2;
      if (q < d && !e.shielded && e.hp > 0 && e.y >= 0) {
        d = q;
        target = e;
      }
    }
    return target;
  };
  const damage = (e, n, k) => {
    assert(e.hp > 0 && !e.shielded && e.y >= 0 && e.y <= 620);
    assert(keys.includes(k) && n > 0 && Number.isFinite(n));
    stats.targets.add(e.id);
    stats.total += n;
    stats.byKey[k] = (stats.byKey[k] || 0) + n;
    e.hp -= n;
    stats.onHit?.();
  };
  const magic = create(v, { damage, nearest, burst() {} });
  function advance(seconds, hz = 60) {
    for (let i = 0; i < Math.round(seconds * hz); i++) {
      v.t += 1 / hz;
      for (const e of v.foes) if (e.chill) e.chill = Math.max(0, e.chill - 1 / hz);
      magic.step(1 / hz);
    }
    return stats.total;
  }
  return { v, magic, advance, stats };
}
function dps(mods, options = {}, hz = 60) {
  return game(mods, undefined, options).advance(120, hz) / 120;
}
assert.equal(dps({}), 0);
const solo = {};
for (const key of keys) {
  const [name, hint, pair, combo] = perks[key];
  assert(name && perks[pair][2] === key && perks[pair][3] === combo && combo.includes(' · '));
  const rates = (solo[key] = []);
  for (let n = 1; n <= 4; n++) {
    assert(hint(n - 1) && !/undefined|NaN/.test(hint(n - 1)));
    const rate = dps({ [key]: n });
    assert(rate >= 2 && rate <= 5 && rate > (rates.at(-1) || 0), key + ' tier ' + n + ' DPS ' + rate);
    rates.push(rate);
  }
  assert(Math.abs(dps({ [key]: 2 }, {}, 120) - rates[1]) < 0.04);
  assert(dps({ [key]: 2 }, { surge: 1 }) > rates[1] * 1.29);
  console.log(key, rates.map((a) => a.toFixed(2)).join(' / '));
}
for (const key of ['arc', 'orbit', 'vortex']) {
  const partner = perks[key][2];
  for (const n of [1, 4]) {
    const extra = dps({ [key]: n, [partner]: n }) - solo[key][n - 1] - solo[partner][n - 1];
    assert(extra > 0.4 && extra < 2.1, 'pair has no benefit or dominates ' + key);
  }
}
const full = Object.fromEntries(keys.map((k) => [k, 4]));
const immune = game(full, [
  { ...foe(1), hp: 0 },
  foe(2, 195, -4),
  foe(3, 195, 643),
  { ...foe(4), shielded: true },
]);
assert.equal(immune.advance(3), 0);
const pack = () => Array.from({ length: 6 }, (_, i) => foe(i, 140 + i * 20));
for (const key of ['arc', 'prism']) {
  const a = game({ [key]: 4 }, pack());
  a.advance(0.3);
  assert.equal(a.stats.targets.size, 5, 'each arc/ray needs a distinct target');
}
const snow = game({ frost: 1 }, [foe(1), foe(2, 230), foe(3, 310)]);
snow.advance(0.12);
assert(snow.v.foes[0].chill > 0 && snow.v.foes[1].chill > 0 && !snow.v.foes[2].chill);
snow.advance(0.8);
assert.equal(snow.v.foes[0].chill, 0);
const star = game({ orbit: 1 });
star.v.bullets = [
  { x: 195, y: 500, vx: 0, vy: -100 },
  ...Array.from({ length: 3 }, () => ({ x: 195, y: 470, vx: 0, vy: 200 })),
];
star.advance(1);
assert(!star.v.bullets[0].spent && star.v.bullets.filter((b) => b.spent).length === 1);
star.advance(2.1);
assert.equal(star.v.bullets.filter((b) => b.spent).length, 2);
const sun = game({ solar: 2 }, [foe(1, 200, 350), { ...foe(2), hp: 2e6 }, foe(3, 214)]);
assert.equal(sun.advance(0.25), 0);
sun.advance(0.28);
assert.deepEqual([...sun.stats.targets], [2, 3]);
const whirl = game({ vortex: 2 }, [
  foe(1),
  foe(2, 240),
  foe(3, 150, 150, 'boss'),
  foe(4, 235, 150, 'turret'),
]);
whirl.advance(0.4);
assert(whirl.v.foes[1].x < 240 && whirl.v.foes[1].home < 240);
assert.equal(whirl.v.foes[2].x, 150);
assert.equal(whirl.v.foes[3].x, 235);

// Verify the collision callback can synchronously end a scene mid-cast.
const cleared = game(full, pack());
cleared.stats.onHit = () => cleared.magic.clear();
cleared.advance(2 / 60);
assert.equal(cleared.stats.targets.size, 1);
assert(cleared.v.foes.every((e) => !e.chill));
const pending = game({ solar: 3, orbit: 1, vortex: 2 });
const initial = pending.advance(0.24);
pending.magic.clear();
Object.assign(pending.v.mods, { orbit: 0, solar: 0, vortex: 0 });
assert.equal(pending.advance(3), initial);

// Instrument the Canvas calls. Bounds catch unbounded visual growth even
// after prolonged play. Drawing twice must not change the simulation.
function drawing(calm) {
  const s = game({ ...full }, pack(), { calm, surge: 4 });
  let depth = 0,
    commands = 0,
    peak = 0,
    total = 0;
  const op = (...args) => {
    for (const n of args) if (typeof n === 'number') assert(Number.isFinite(n));
    commands++;
  };
  const gradient = (...args) => {
    op(...args);
    return { addColorStop: op };
  };
  const ctx = new Proxy(
    {
      save() {
        depth++;
      },
      restore() {
        depth--;
      },
      createLinearGradient: gradient,
      createRadialGradient: gradient,
    },
    { get: (o, k) => o[k] || op },
  );
  for (let i = 0; i < 1200; i++) {
    s.advance(0.05);
    const before = s.stats.total;
    commands = 0;
    s.magic.draw(ctx);
    peak = Math.max(peak, commands);
    total += commands;
    assert.equal(depth, 0);
    assert.equal(before, s.stats.total);
  }
  s.magic.clear();
  commands = 0;
  s.magic.draw(ctx);
  assert.equal(commands, 0);
  assert(peak < 1300);
  return { peak, total, damage: s.stats.total };
}
const active = drawing(false),
  calm = drawing(true);
assert.equal(active.damage, calm.damage);
assert(calm.total < active.total * 0.74);
console.log('Magic pass. Peak Canvas calls', active.peak, 'reduced motion', calm.peak);
