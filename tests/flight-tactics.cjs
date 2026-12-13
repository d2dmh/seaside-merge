// Exercise wind-up, committed movement, hazards, stagger, and interleaving
// directly from the distributed game. No timing or random-number mocks.
const assert = require('node:assert/strict');
const { v } = require('./engine.cjs');
const T = v.FLIGHT_TACTICS;
const types = Array.from({ length: 7 }, (_, i) => v.FLIGHT_SEA.bossAt(i + 1));
function combat(kind) {
  const type = types.find((t) => t.id === kind);
  const e = { id: 1, kind: type ? 'boss' : kind, type, hp: 8, x: 162, y: 115, rage: false, age: 2 };
  const p = { x: 181, y: 504 },
    sounds = [];
  const run = { player: p, bullets: [], shake: 0 };
  let hits = 0;
  const api = T.create(run, {
    hit: () => {
      hits++;
      return true;
    },
    sound: (k) => sounds.push(k),
    burst() {},
  });
  const z = api.cast(e, kind);
  const tick = (n) => {
    for (let i = 0; i < n; i++) api.step(1 / 60);
  };
  return { api, p, z, run, e, tick, sounds, hits: () => hits };
}
for (const name of Object.keys(T.specs)) {
  const { p, e, z, api, run, tick, sounds, hits } = combat(name);
  const original = [z.tx, z.ty];
  p.x = 32;
  tick(Math.floor(z.wind * 60) - 1);
  assert.equal(hits(), 0);
  assert.equal(z.hot, false);
  assert.deepEqual([z.tx, z.ty], original);
  tick(3);
  assert(z.hot);
  // Each attack has a visible escape route during every active frame.
  for (let i = 0; i <= 20; i++) {
    const shapes = T.shapes(z, i / 20);
    assert(shapes.length);
    let safe = false;
    for (let y = 310; y <= 580; y += 40)
      for (let x = 32; x <= 368; x += 24)
        if (!shapes.some((s) => s.r > 0 && T.distance(s, x, y) <= 10)) safe = true;
    assert(safe, name + ' blocked the play area');
  }
  tick(Math.ceil(z.duration * 60) + 1);
  assert.equal(run.zones.length, 0);
  assert(!e.casting && hits() <= 1);
  if (z.boss) {
    assert.equal(e.open, 1.33);
    assert(sounds.includes('expose'));
  }
  if (name === 'ray') assert.equal(run.bullets.length, 6);
  api.clear();
  assert(!run.move);
}
for (const kind of ['puffer', 'wisp', 'skate', 'imp']) {
  const c = combat(kind);
  c.e.hp = 0;
  c.tick(220);
  assert.equal(c.hits(), ['puffer', 'wisp'].includes(kind) ? 1 : 0, kind);
}
const clamp = combat('crab');
clamp.p.x = clamp.z.tx;
clamp.tick(150);
assert.equal(clamp.hits(), 0);
const trapped = combat('crab');
trapped.tick(150);
assert.equal(trapped.hits(), 1);
const gone = combat('kraken');
gone.api.clear();
gone.tick(180);
assert.equal(gone.hits(), 0);
for (let level = 8; level <= 49; level++) {
  const b = combat('crab');
  b.e.type = v.FLIGHT_SEA.bossAt(level);
  b.tick(160);
  b.e.age = 12;
  b.e.cycles = 1;
  b.e.open = 0;
  b.api.move(b.e, 1 / 60, 0.6);
  assert.equal(b.run.zones[0].kind, b.e.type.echo);
}
console.log('11 warnings, damage timing, escape routes, interruption, stagger and mixed bosses passed');
