// Run the actual arcade entry/exit and payout callbacks with a fake clock.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { d } = require('./engine.cjs');
const src = fs
  .readFileSync('src/minigames.js', 'utf8')
  .replace('/* BOUTIQUE_GAMES */', fs.readFileSync('src/boutique-games.js', 'utf8'))
  .replace(
    'return { renderLobby, stopActive, rest:',
    'return { stage, GAMES, emergencyGame, renderLobby, stopActive, rest:',
  );
let time = 100000,
  energy = 0,
  awarded = 0,
  unlocked = false;
const store = new Map([['arcadeRestV5', String(time + 999999)]]);
function boot() {
  const stub = {
    classList: { contains: () => false },
    setAttribute() {},
    getContext: () => ({ scale() {} }),
    querySelector: () => stub,
  };
  const w = {
    GAME_DATA: d,
    GAME: {
      restSeconds: () => 30,
      energy: () => energy,
      gameUnlocked: () => unlocked,
      bestScore: () => 0,
      flightCoins: stats => d.flightCoins(stats),
      grantStaminaFromMinigame(key, value) {
        awarded++;
        energy += value;
        return value;
      },
    },
    Date: { now: () => time },
    performance: { now: () => time },
    document: { getElementById: () => stub, body: stub },
    ART: { getSrc: () => '' },
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
    setTimeout() {},
    clearTimeout() {},
    localStorage: { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) },
  };
  w.window = w;
  vm.runInNewContext(src, w);
  return w.MINIGAMES;
}
let mg = boot();
const start = (key) =>
  mg.stage(
    'test',
    mg.GAMES.find((g) => g.key === key),
    1,
    '',
    '',
    '',
    '',
  );
assert.equal(mg.rest('bubble'), 0, 'ignore obsolete global timer');
const abandoned = start('bubble');
mg.stopActive();
abandoned.finish(false, '', 99, 'bubble', 1);
assert.equal(awarded, 0);
start('pets').finish(false, '', 0, 'pets', 1);
assert.equal(mg.rest('pets'), 0);
assert.equal(energy, 0);
for (const key of ['bubble', 'pets', 'flight', 'water', 'fishing', 'fruit', 'target', 'surf', 'memory', 'catch']) {
  const session = start(key);
  assert.equal(mg.rest(key), 0);
  session.finish(true, '', 12, key, 2);
  session.finish(true, '', 12, key, 2);
  assert.equal(mg.rest(key), 30000);
  time += 500;
  if (key === 'surf') {
    assert.equal(mg.emergencyGame(), null);
    energy = 0;
    assert.equal(mg.emergencyGame(), 'bubble');
    assert.equal(energy, 0);
    unlocked = true;
    assert.equal(mg.emergencyGame(), null);
  }
}
assert.equal(awarded, 11);
assert.equal(energy, 24);
mg = boot();
assert.equal(mg.rest('bubble'), 25000);
assert.equal(mg.rest('catch'), 29500);
time += 25000;
assert.equal(mg.rest('bubble'), 0);
assert.equal(mg.rest('catch'), 4500);
time += 4501;
for (const { key } of mg.GAMES) assert.equal(mg.rest(key), 0);
console.log(
  'arcade: all ten boutique stations, cancellation, single payout, independent timers, relief and reload passed',
);
