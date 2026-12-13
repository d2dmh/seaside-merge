// Run the actual pet game with a virtual clock, touch input and no browser or build.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = file => fs.readFileSync('src/' + file + '.js', 'utf8');
const source = read('minigames')
  .replace('function attemptSwap(', `
    window.inspect = () => ({grid, groups, timeLeft, busy, hintPair, selected, dragStart,
      findValidMove, findMatches, resolveCascades});
    function attemptSwap(`)
  .replace('return { renderLobby, stopActive, rest:', 'return { petMatch, GAMES, renderLobby, stopActive, rest:');
let now = 0, raf, seed = 12547, serial = 0;
const timers = new Map(), payouts = [], nodes = {};
const context = new Proxy({}, {get: () => () => context});
const el = id => nodes[id] ??= {
  getContext: () => context,
  getBoundingClientRect: () => ({left:0, top:0, width:390, height:620}),
  setPointerCapture() {}, setAttribute() {}, querySelector: () => el('result'),
  classList: {add() {}, remove() {}, contains: () => false},
};
const w = {
  performance: {now: () => now}, Date: {now: () => now},
  random: () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  requestAnimationFrame(fn) { raf = fn; return 1; },
  cancelAnimationFrame() { raf = null; },
  setTimeout(fn, ms) { timers.set(++serial, [now + ms, fn]); return serial; },
  clearTimeout(id) { timers.delete(id); },
  document: {body:el('body'), getElementById:el},
  localStorage: {getItem: () => null, setItem() {}},
  ART: {getSrc: () => ''},
  GAME: {
    bestScore: () => 0, recordStat() {}, restSeconds: () => 120, energy: () => 0,
    arcadePayout: (_, value) => value,
    grantStaminaFromMinigame(key, value, win, groups) {
      payouts.push({key, value, win, groups});
      return value;
    },
  },
};
w.window = w;
vm.runInNewContext('Math.random = () => random();\n' + read('data') + '\n' + source, w);
const mg = w.MINIGAMES;
const start = level => mg.petMatch(level, mg.GAMES.find(x => x.key === 'pets'));
const shuffle = () => el('pet-shuffle').onclick();
function advance(ms) {
  const end = now + ms;
  while (now < end) {
    now = Math.min(now + 20, end);
    for (const [id,[at,fn]] of timers) if (at <= now) { timers.delete(id); fn(); }
    raf?.(now);
  }
}
function tap([r,c]) {
  const canvas = el('arcade-canvas');
  canvas.onpointerdown({clientX:57 + 55*c, clientY:189 + 55*r, pointerId:1});
  canvas.onpointerup();
}
function checkBoard() {
  const {findMatches, findValidMove} = w.inspect();
  assert.equal(findMatches().count, 0, 'board spawned with a match');
  assert(findValidMove(), 'no legal move');
}

// Repeating shuffle late in a round used to turn 0.3 seconds back into 1 second.
start(1);
advance(39700);
const before = w.inspect().timeLeft;
assert(Math.abs(before - 0.3) < 1e-6);
for (let i=0; i<12; i++) shuffle();
assert.equal(w.inspect().timeLeft, before);
advance(340);
assert.deepEqual(payouts, [{key:'pets', value:0, win:false, groups:0}]);
assert.equal(mg.rest('pets'), 0);

// All three animal pools, including the last legal shuffle of each round.
for (const level of [1,3,5]) for (let n=0; n<20; n++) {
  start(level);
  checkBoard();
  for (let i=1; i<=15; i++) {
    shuffle();
    assert.equal(w.inspect().timeLeft, 40 - i*2.5);
    assert.equal(w.inspect().groups, 0);
    checkBoard();
  }
  shuffle();
  assert.equal(w.inspect().timeLeft, 2.5);
}

// Deliberately return the same dead, match-free Latin square on every random deal.
const random = w.random;
let j = 0;
w.random = () => { const i = j++ % 36; return ((Math.floor(i/6) + i%6)%5 + 0.5)/5; };
start(1);
checkBoard();
shuffle();
checkBoard();
w.random = random;
const {grid, resolveCascades} = w.inspect();
for (let r=0; r<6; r++) for (let c=0; c<6; c++) grid[r][c].kind = (r+c)%5;
assert.equal(w.inspect().findValidMove(), null);
resolveCascades();
checkBoard();
assert.equal(w.inspect().timeLeft, 37.5, 'automatic recovery must be free');

advance(3300);
assert(w.inspect().hintPair);
tap([0,0]);
Object.assign(grid[2][1], {bomb:true, mode:'rainbow', rainbow:true});
shuffle();
assert.equal(w.inspect().hintPair, null);
assert.equal(w.inspect().selected, null);
assert.equal(grid[2][1].mode, 'rainbow');
assert(grid[2][1].rainbow);

// Real legal swaps above the target still pay for every group, exactly once.
start(1);
for (let i=0; w.inspect().groups<16 && i<20; i++) {
  checkBoard();
  const [a,b] = w.inspect().findValidMove();
  const old = w.inspect().groups;
  tap(a); tap(b);
  for (let frame=0; w.inspect().busy && frame<300; frame++) advance(20);
  assert(!w.inspect().busy && w.inspect().groups > old);
}
const {groups} = w.inspect();
assert(groups >= 16);
el('pet-settle').onclick();
el('pet-settle').onclick();
assert.equal(payouts.length, 2);
assert.deepEqual(payouts[1], {key:'pets', value:Math.floor(55*groups/13), win:true, groups});
assert.equal(mg.rest('pets'), 120000);
console.log('pet-match: countdown, 960 playable boards, dead board recovery, special tiles and full payout passed');
