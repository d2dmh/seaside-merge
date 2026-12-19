// Synthetic inputs, real round timers, matches, scoring and payout. No player saves.
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const { g } = require('./engine.cjs');
let wall = 0,
  frame = null,
  seed = 0,
  award = null;
const noop = () => {};
const context = new Proxy({}, { get: () => () => context });
const nodes = {},
  el = (id) =>
    (nodes[id] ??= {
      getContext: () => context,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 620 }),
      setPointerCapture: noop,
      classList: { add: noop, remove: noop, contains: () => false },
      querySelector: () => el('result'),
      setAttribute: noop,
    });
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const w = {
  document: { body: el('body'), getElementById: el },
  Date: { now: () => wall },
  performance: { now: () => wall },
  rnd,
  localStorage: { getItem: () => null, setItem: noop },
  requestAnimationFrame(fn) {
    frame = fn;
    return 1;
  },
  cancelAnimationFrame() {
    frame = null;
  },
  setTimeout: noop,
  clearTimeout: noop,
  ART: { getSrc: () => '' },
  GAME: {
    energy: () => 0,
    bestScore: () => 0,
    restSeconds: () => 120,
    recordStat: noop,
    arcadePayout: (_, n) => n,
    grantStaminaFromMinigame(key, value, win, record, stats = {}) {
      assert.equal(award, null, 'paid twice');
      award = { key, value, win, record, end: wall, stats };
      return value;
    },
  },
};
w.window = w;
const read = (name) => fs.readFileSync('src/' + name + '.js', 'utf8');
let js = read('minigames')
  .replace('/* BOUTIQUE_GAMES */', read('boutique-games'))
  .replace(
    'function step(r, c)',
    'window.inspect=()=>({pos,cargo,pearl,loot,gold,time,bargain,homeCost,step,s}); function step(r, c)',
  )
  .replace(
    'function attemptSwap(',
    'window.inspect=()=>({s,groups,grid,busy,charge,extraSeconds,findValidMove,findMatches,attemptSwap}); function attemptSwap(',
  )
  .replace(
    'function drawDish(',
    'window.inspect=()=>({s,stations,served,best,count,rescues,perfect,heatState,high,heatLow,sweet,heatHigh,left}); function drawDish(',
  )
  .replace(
    'return { renderLobby, stopActive, rest:',
    'return { GAMES,tide,petMatch,grill,renderLobby,stopActive,rest:',
  )
  // Skip only drawing, except tide where the drawing loop washes away loot.
  .replaceAll('draw(now);', 'void 0;');
vm.runInNewContext('Math.random=()=>rnd();\n' + read('data') + '\n' + js, w);
const m = w.MINIGAMES,
  canvas = el('arcade-canvas');
const fresh = (key, level, i = 6) => {
  wall = 0;
  award = null;
  seed = 117001 + i * 89191;
  const game = m.GAMES.find((o) => o.key === key);
  m[{ water: 'grill', pets: 'petMatch', bubble: 'tide' }[key]](level, game);
  assert(w.inspect);
  return w.inspect();
};
function advance(ms, step = 50) {
  const end = wall + ms;
  while (wall < end && !award) {
    wall = Math.min(end, wall + step);
    const f = frame;
    frame = null;
    f?.(wall);
    assert(wall < 80000, 'round must end');
  }
}
const evt = (x, y) => ({ clientX: x, clientY: y, pointerId: 1 });
const tideEvent = (r, c) => evt(71 + 62 * c, 167 + 62 * r);
const tap = (x, y) => {
  const e = evt(x, y);
  canvas.onpointerdown(e);
  canvas.onpointerup?.(e);
};
const move = (r, c) => tap(71 + 62 * c, 167 + 62 * r);
const pet = (r, c) => tap(57 + 55 * c, 189 + 55 * r);
function fixes() {
  const ref = fresh('bubble', 1);
  canvas.onpointerdown(tideEvent(5, 2));
  canvas.onpointermove(tideEvent(4, 2));
  canvas.onpointermove(tideEvent(4, 0));
  canvas.onpointermove(tideEvent(4, 4));
  canvas.onpointerup(tideEvent(4, 4));
  assert.equal(w.inspect().bargain, '浅滩');
  assert(w.inspect().cargo >= 4);
  const before = w.inspect().time;
  ref.s.pause();
  advance(3000);
  assert.equal(w.inspect().time, before);
  ref.s.resume();
  advance(100);
  assert(Math.abs(w.inspect().time - before + 0.1) < 0.01);
  el('tide-return').onclick();
  assert(award.value > 0);
  const a = fresh('bubble', 6),
    edge = a.loot[2][0]?.pearl ? 0 : 4;
  for (let i = 4; i >= 0; i--) move(i, 2);
  move(0, edge === 0 ? 1 : 3);
  move(0, edge);
  move(1, edge);
  move(2, edge);
  assert.equal(w.inspect().bargain, '深海');
  move(3, edge);
  move(4, edge);
  move(4, edge === 0 ? 1 : 3);
  move(4, 2);
  move(4, edge === 0 ? 3 : 1);
  assert.equal(w.inspect().bargain, '深海');
  advance(24000);
  assert(award.value > 0 && !award.win);
  fresh('water', 1);
  advance(500);
  const t = w.inspect().stations[0];
  t.heat = w.inspect().sweet;
  tap(301, t.y);
  assert.equal(t.side, 0, 'customer cannot flip');
  tap(125, t.y);
  assert.equal(t.side, 1);
  advance(260);
  t.heat = w.inspect().sweet;
  tap(125, t.y);
  assert(t.ready);
  const st = w.inspect();
  st.s.pause();
  advance(5000);
  assert.equal(st.left, w.inspect().left);
  st.s.resume();
  tap(290, t.y);
  tap(291, t.y);
  assert.equal(w.inspect().served, 1);
  advance(21000);
  assert(!award.win && award.value > 0 && award.record === 1);
  fresh('water', 12);
  advance(20000);
  assert.equal(award.value, 0, 'no idle grill payment');
  const { grid, s } = fresh('pets', 4);
  Object.assign(grid[2][2], { bomb: true, mode: 'row' });
  Object.assign(grid[2][3], { bomb: true, mode: 'col' });
  Object.assign(grid[3][3], { bomb: true, mode: 'row' });
  pet(2, 2);
  pet(2, 3);
  el('pet-settle').onclick();
  assert(!award);
  s.pause();
  advance(4300);
  assert(!award);
  s.resume();
  advance(5000);
  assert(award.record >= 8, 'both powers and chained power paid before cash-out');
  fresh('pets', 3);
  for (let n = 0; n < 4; n++) {
    const [u, v] = w.inspect().findValidMove();
    pet(...u);
    pet(...v);
    while (w.inspect().busy) advance(50);
  }
  assert.equal(w.inspect().charge, 4);
  const g0 = w.inspect().groups;
  tap(195, 552);
  pet(1, 2);
  assert.equal(w.inspect().charge, 0);
  assert(w.inspect().groups >= g0 + 2);
  advance(52000);
  assert(w.inspect().extraSeconds <= 8);
  assert(award && award.end < 49000);
}
function playPet(level, i, fast) {
  fresh('pets', level, i);
  while (!award) {
    advance(fast ? 390 : 1750);
    if (award) break;
    if (w.inspect().charge === 4) {
      tap(195, 552);
      pet(2, 3);
    } else {
      const [a, b] = w.inspect().findValidMove();
      pet(...a);
      pet(...b);
    }
    while (w.inspect().busy && !award) advance(50);
  }
}
function playGrill(level, i, fast) {
  fresh('water', level, i);
  const fire = () => el('grill-fire').onclick();
  while (!award) {
    advance((fast ? 122 : 355) * (1 + rnd() * 0.55));
    if (award) break;
    const t = w.inspect();
    const jobs = t.stations.filter((o) => !o.done);
    const cooking = jobs
      .filter((o) => !o.ready)
      .sort((a, b) => (fast ? a.target - a.heat - (b.target - b.heat) : b.heat - a.heat));
    const hot = cooking[0],
      ready = jobs.find((o) => o.ready);
    if (fast && !!(hot && hot.heat < 0.47) !== t.high) {
      fire();
      continue;
    }
    if (hot && hot.heat >= (fast ? hot.target - 0.05 : t.heatLow + 0.035)) {
      tap(142, hot.y);
    } else if (ready) tap(303, ready.y);
  }
}
function playTide(level, i, fast, adapt = false) {
  const a = fresh('bubble', level, i),
    edge = a.loot[2][0]?.pearl ? 0 : 4,
    dir = edge === 0 ? -1 : 1;
  const path = adapt
    ? [
        [4, 2],
        [4, 1],
        [4, 2],
        [4, 3],
        [4, 2],
        [3, 2],
        [2, 2],
        [2, 2 - dir],
        [1, 2 - dir],
        [1, 2],
        [1, 2 + dir],
        [2, 2 + dir],
        [2, edge],
        [3, edge],
        [4, edge],
        [4, 2 + dir],
        [3, 2 + dir],
        [3, 2],
        [3, 2 - dir],
        [3, 4 - edge],
        [4, 4 - edge],
      ]
    : fast
      ? [
          [4, 2],
          [3, 2],
          [2, 2],
          [1, 2],
          [0, 2],
          [0, 2 + dir],
          [0, edge],
          [1, edge],
          [2, edge],
          [2, 2 + dir],
          [1, 2 + dir],
          [1, 2],
          [1, 2 - dir],
          [0, 2 - dir],
          [0, 4 - edge],
          [1, 4 - edge],
          [2, 4 - edge],
          [2, 2 - dir],
          [3, 2 - dir],
          [3, 4 - edge],
          [4, 4 - edge],
          [4, 2 - dir],
          [4, 2],
          [4, 2 + dir],
          [4, edge],
        ]
      : [
          [4, 2],
          [4, 1],
          [4, 2],
          [4, 3],
          [3, 3],
          [3, 2],
          [3, 1],
          [3, 0],
          [2, 0],
          [2, 1],
          [2, 2],
          [2, 3],
          [2, 4],
          [1, 4],
          [1, 3],
          [1, 2],
          [1, 1],
          [1, 0],
          [0, 0],
          [0, 1],
          [0, 2],
        ];
  for (const [r, c] of path) {
    advance((fast ? 128 : 370) * (0.82 + rnd() * 0.38), 100);
    if (award) break;
    if (w.inspect().time < w.inspect().homeCost() + 0.9) break;
    move(r, c);
  }
  if (!award) el('tide-return').onclick();
  assert(award);
}
function run() {
  fixes();
  const thresholds = g.begin(1203);
  for (const key of ['bubble', 'pets', 'flight', 'water', 'memory', 'catch']) {
    for (const level of [1, 5, 17, 35]) {
      thresholds.playerLv = level;
      thresholds.miniLevels[key] = 1;
      const baseline = g.arcadePayout(key, 55);
      thresholds.miniLevels[key] = 30;
      assert(g.arcadePayout(key, 55) > baseline);
      assert.equal(g.arcadePayout(key, 0), 0);
      let prior = 0;
      for (const amount of [1, 25, 54, 55, 57, 75, 120, 150, 300, 600, 1200, 2400]) {
        const paid = g.arcadePayout(key, amount);
        assert(paid >= prior);
        if (amount >= 75) assert(paid > prior);
        prior = paid;
      }
    }
  }
  const sample = g.begin(135);
  const first = g.arcadePayout('bubble', 120);
  assert.equal(
    g.grantStaminaFromMinigame('bubble', 120, false, 58, { washed: true, bargain: '浅滩' }),
    Math.round(first * 0.35),
  );
  assert(!sample.records.tideShore);
  for (const [key, stats] of Object.entries({
    pets: { paws: 2 },
    flight: { surges: 1 },
    water: { best: 3 },
    memory: { extra: 2 },
    catch: { powers: 1, best: 10 },
  })) {
    g.grantStaminaFromMinigame(key, 40, false, 1, stats);
    assert(!sample.records['master_' + key]);
    g.grantStaminaFromMinigame(key, 55, true, 10, stats);
    assert.equal(sample.records['master_' + key], 1);
  }
  for (const bargain of ['浅滩', '深海']) {
    g.grantStaminaFromMinigame('bubble', 55, true, 52, { bargain });
    assert.equal(!!sample.records.master_bubble, bargain === '深海');
  }
  const count = Number(process.argv[3] || 30);
  const store = g.begin(9090);
  for (const [key, play] of [
    ['bubble', playTide],
    ['pets', playPet],
    ['water', playGrill],
  ]) {
    for (const level of [1, 5, 12])
      for (const strategy of key === 'bubble' ? ['plain', 'pearls', 'fast'] : ['plain', 'fast']) {
        const fast = strategy === 'fast';
        let wins = 0,
          total = 0,
          time = 0,
          record = 0;
        for (let i = 0; i < count; i++) {
          play(level, i, fast, strategy === 'pearls');
          assert(award && award.key === key);
          store.miniLevels[key] = level;
          total += g.grantStaminaFromMinigame(key, award.value, award.win, award.record, award.stats);
          time += award.end;
          record += award.record;
          wins += Number(award.win);
        }
        console.log(
          JSON.stringify({
            key,
            level,
            strategy,
            count,
            wins,
            score: +(record / count).toFixed(1),
            seconds: +(time / 1000 / count).toFixed(1),
            energy: +(total / count).toFixed(1),
            perMinute: +((60000 * total) / time).toFixed(1),
            perMinuteWithRest: +((60000 * total) / (time + 120000 * count)).toFixed(1),
          }),
        );
      }
  }
}
run();
