// Run the real flight loop with a deterministic, pauseable clock. No browser or player profile.
// node tests/flight.cjs --bench also samples a fixed set of virtual pilots for up to 120s each.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = (file) => fs.readFileSync('src/' + file, 'utf8');
const steer = require('./flight-pilot.cjs');
const data = {};
data.window = data;
vm.runInNewContext(read('data.js'), data);
const source = ['flight-sea.js', 'flight-tactics.js', 'flight-magic.js', 'flight.js'].map(read).join('\n');

function start(level, seed = 1) {
  let random = seed * 16807;
  const held = new Map();
  const pad = {
    getBoundingClientRect: () => ({ width: 390, height: 620 }),
    setPointerCapture() {},
    hasPointerCapture: () => false,
  };
  const cash = {};
  const s = {
    time: 0,
    paused: false,
    drafts: [],
    payouts: [],
    readout: {},
    next: null,
    pending: null,
    pad,
    cash,
    held,
    frames: 0,
  };
  const w = {
    Math: Object.create(Math),
    GAME_DATA: data.GAME_DATA,
    GAME: {
      flightCoins: (stats) => data.GAME_DATA.flightCoins(stats, level, 1),
      arcadePayout: (key, amount) => amount * 2,
    },
    SFX: { cue() {}, playError() {} },
    addEventListener(type, cb) {
      held.set(type, cb);
    },
    removeEventListener(type) {
      held.delete(type);
    },
    document: {
      hidden: false,
      body: { classList: { contains: () => false } },
      addEventListener(type, cb) {
        held.set(type, cb);
      },
      removeEventListener(type) {
        held.delete(type);
      },
      getElementById: (id) => (id === 'flight-cashout' ? cash : null),
    },
    drawFlight(ctx, state) {
      s.state = state;
      s.frames++;
    },
    flightUI() {
      return {
        update(hp, kills, phase, fraction, gain, time) {
          s.readout = { hp, kills, phase, fraction, gain, time };
        },
        bindSurge(fn) {
          s.surge = fn;
        },
        draft(options, mods, perks, pick) {
          assert.equal(new Set(options).size, options.length);
          assert(options.length > 0 && options.length <= 3);
          assert(s.state.xp >= s.state.goal);
          s.pending = { options, mods, perks, pick };
          s.drafts.push(s.state.t);
        },
        close() {
          s.closed = true;
        },
      };
    },
  };
  w.window = w;
  w.Math.random = () => (random = (Math.imul(1664525, random) + 1013904223) >>> 0) / 2 ** 32;
  vm.runInNewContext(source, w);
  s.geometry = w.FLIGHT_TACTICS;
  const arena = {
    canvas: pad,
    ctx: {},
    now: () => s.time,
    paused: () => s.paused,
    done: () => s.payouts.length > 0,
    frame(fn) {
      assert(!s.next, 'two outstanding frames');
      s.next = fn;
    },
    finish(...args) {
      s.payouts.push(args);
    },
  };
  s.close = w.startFlight(arena, level, 0, () => {});
  s.tick = (hz = 60) => {
    if (s.paused) return;
    s.time += 1000 / hz;
    const cb = s.next;
    s.next = null;
    cb?.(s.time);
  };
  s.advance = (seconds, hz = 60) => {
    for (let i = 0; i < Math.round(seconds * hz); i++) s.tick(hz);
  };
  s.hold = () => {
    s.paused = true;
    arena.onHold();
  };
  s.drag = (x, y = 510, id = 1) => pad.onpointermove({ clientX: x, clientY: y, pointerId: id });
  s.press = (x, y = 510, id = 1) => pad.onpointerdown({ clientX: x, clientY: y, pointerId: id });
  s.key = (code) => held.get('keydown')({ key: code, code, preventDefault() {} });
  s.select = () => {
    const { options, mods, pick } = s.pending;
    const order = [
      'spread',
      'arc',
      'missile',
      'frost',
      'pierce',
      'wing',
      'orbit',
      'solar',
      'prism',
      'vortex',
    ];
    const k = options.slice().sort((a, b) => mods[a] - mods[b] || order.indexOf(a) - order.indexOf(b))[0];
    const rank = mods[k] + 1;
    s.pending = null;
    pick(k);
    pick(k);
    assert.equal(mods[k], rank, 'choice accepted twice');
  };
  return s;
}

// The clock, projected energy, flight record and payouts freeze without deliberate movement.
for (const level of [1, 15, 1000]) {
  const s = start(level);
  s.advance(30);
  assert(s.state.idle);
  assert.equal(s.state.t, 3);
  assert.equal(s.readout.gain, 0);
  assert.equal(s.next, null);
  s.press(200);
  s.drag(201);
  s.cash.onclick();
  s.advance(30);
  assert.equal(s.payouts.length, 0);
  assert.equal(s.state.t, 3);
  s.press(250, 400, 2);
  s.pad.onpointerup({ pointerId: 2 });
  s.drag(225);
  s.advance(0.25);
  assert(s.state.hasMoved && s.state.player.x > 210);
  s.cash.onclick();
  s.cash.onclick();
  assert.equal(s.payouts.length, 1);
  const [win, , base, key, next, seconds, stats] = s.payouts[0];
  assert(!win && stats.manualExit);
  assert.equal(key, 'flight');
  assert.equal(next, level);
  assert.equal(seconds, 3);
  assert.equal(base, data.GAME_DATA.flightReward(s.state.t, stats.kills, 0));
  assert.equal(s.readout.gain, 2 * base);
  s.close();
  assert.equal(s.held.size, 0);
  assert.equal(s.cash.onclick, null);
  assert.equal(s.pad.onpointerdown, null);
}

const parked = start(1);
parked.key('ArrowRight');
parked.held.get('keyup')({ key: 'ArrowRight' });
for (let i = 0; i < 1200; i++) {
  if (parked.pending) parked.select();
  parked.tick();
}
assert(parked.state.idle && parked.state.t <= 10.1);
const stoppedAt = parked.state.t;
parked.hold();
parked.key('KeyA');
parked.advance(15);
assert.equal(parked.state.t, stoppedAt);
parked.paused = false;
parked.key('KeyA');
parked.advance(0.2);
assert(parked.state.t > stoppedAt);
parked.close();

const compare = (hz) => {
  const s = start(1);
  s.key('ArrowLeft');
  s.advance(0.35, hz);
  s.hold();
  s.advance(6, hz);
  s.paused = false;
  s.advance(2, hz);
  s.close();
  return [s.state.t, s.state.player.x, s.state.totalXP, s.readout.gain];
};
assert.deepEqual(compare(60), compare(120));

// A draft does not consume simulation time. Stale input after leaving cannot restart a session.
const abandoned = start(1);
abandoned.press(195);
abandoned.drag(205);
abandoned.advance(9);
assert(abandoned.pending);
const snapshot = abandoned.state.t;
abandoned.advance(10);
assert.equal(abandoned.state.t, snapshot);
const stale = abandoned.pending;
abandoned.close();
stale.pick(stale.options[0]);
assert.equal(abandoned.next, null);
assert.equal(abandoned.state.upgrades, 0);
assert.equal(abandoned.payouts.length, 0);

// The old arc and dodge scripts are kept intact for comparisons. The read
// script reacts to the visible warnings in both axes at the same input rate.
function simulate(level, seed, mode, activate = true, seconds = 120) {
  const s = start(level, seed);
  let x = 195,
    y = 510,
    dx = 195,
    dy = 510,
    press = true;
  const bosses = [],
    kinds = new Set(),
    allDrops = new Set();
  let damage = 0,
    hp = s.state.player.hp;
  const clamp = (n) => Math.min(6, Math.max(-6, n));
  for (let i = 1; i <= 60 * seconds && !s.payouts.length; i++) {
    if (s.pending) {
      s.select();
      press = true;
    }
    const v = s.state,
      p = v.player,
      t = s.time / 1000;
    if (p.hp < hp) damage += hp - p.hp;
    hp = p.hp;
    for (const e of v.foes) {
      kinds.add(e.kind);
      if (e.kind === 'boss' && bosses.at(-1) !== e.type.id) bosses.push(e.type.id);
    }
    for (const d of v.loot) allDrops.add(d.kind);
    if (activate && v.charge >= v.chargeGoal) {
      s.surge();
      assert.equal(v.surge, 3);
      assert.equal(v.charge, 0);
      assert.equal(v.bullets.length, 0);
    }
    if (press) {
      s.press(x, y);
      press = false;
    }
    if (mode === 'arc') {
      dx = 195 + 130 * Math.sin(t * 1.85);
      dy = 510 + 26 * Math.sin(t * 1.18);
    } else if (mode === 'read') {
      if (i % 8 === 0) [dx, dy] = steer(v, s.geometry);
    } else if (i % 8 === 0) {
      let best = -Infinity;
      for (let a = Math.max(26, p.x - 93); a <= Math.min(364, p.x + 93); a += 11) {
        const targets = v.foes
          .filter((e) => e.y >= 0 && e.kind !== 'boss')
          .reduce((n, e) => n + Math.max(0, 1 - Math.abs(e.x - a) / 58), 0);
        const avoid =
          v.bullets.reduce(
            (n, e) => n + Math.max(0, (65 - Math.hypot(a - e.x - e.vx * 0.19, 510 - e.y - e.vy * 0.19)) / 18),
            0,
          ) + v.foes.reduce((n, e) => n + Math.max(0, (85 - Math.hypot(a - e.x, 478 - e.y)) / 12), 0);
        const value = targets * 0.23 - avoid - Math.abs(a - (195 + 126 * Math.sin(t * 1.75))) / 180;
        if (value > best) {
          best = value;
          dx = a;
          dy = 510;
        }
      }
    }
    x += clamp(dx - p.x);
    y += clamp(dy - p.y);
    s.drag(x, y);
    s.tick();
  }
  if (!s.payouts.length) s.cash.onclick();
  assert.equal(s.payouts.length, 1);
  const [win, , gain, , next, t, stats] = s.payouts[0];
  assert.equal(next, level + stats.bossRound);
  assert.equal(win, stats.bossRound > 0);
  assert.equal(gain, data.GAME_DATA.flightReward(s.state.t, stats.kills, stats.bossRound));
  assert.equal(
    stats.upgrades,
    Object.values(s.state.mods).reduce((a, b) => a + b, 0),
  );
  assert(stats.xp >= stats.kills && stats.bestCombo > 0);
  assert(Object.values(s.state.mods).filter(Boolean).length <= 6);
  assert(Object.values(s.state.mods).every((rank) => Number.isInteger(rank) && rank >= 0 && rank <= 4));
  s.close();
  return {
    win,
    t,
    gain,
    damage,
    bosses,
    kinds,
    allDrops,
    first: s.drafts[0],
    before: s.drafts.filter((n) => n <= 30).length,
    ...stats,
  };
}

// Keep the existing 180-second achievement reachable with real progression and no state edits.
const marathon = simulate(1, 3, 'read', true, 190);
assert(marathon.t >= 180 && marathon.bossRound >= 2 && marathon.upgrades > 4);
assert.deepEqual(marathon.bosses.slice(0, 3), ['crab', 'ray', 'jelly']);
assert.equal(marathon.allDrops.size, 6);
assert.equal(marathon.kinds.size, 7);
assert(marathon.chests >= 1 && marathon.pickups > marathon.chests);
assert(marathon.grazes > 0 && marathon.surges > 0);
const bench = process.argv.includes('--bench');
if (bench) {
  for (let stage = 1; stage <= 7; stage++) {
    const flights = Array.from({ length: 6 }, (_, i) => simulate(stage, i + 1, 'read', true, 95));
    const expected = ['crab', 'ray', 'jelly', 'kraken', 'manta', 'sun', 'dragon'][stage - 1];
    for (const f of flights) {
      if (f.t < 30) {
        assert(!f.win && !f.bosses.length);
        continue;
      }
      assert.equal(f.bosses[0], expected);
    }
    assert(flights.some((f) => f.win));
    console.log('海域', stage, '主动避让 95 秒', flights.filter((f) => f.win).length, '/ 6');
  }
}

const count = bench ? 12 : 3;
for (const level of [1, 5, 15]) {
  for (const mode of bench ? ['arc', 'dodge', 'read'] : ['read']) {
    for (const boost of bench ? [false, true] : [true]) {
      const runs = Array.from({ length: count }, (_, i) => simulate(level, i + 1, mode, boost));
      const mean = (key) => +(runs.reduce((sum, v) => sum + v[key], 0) / runs.length).toFixed(1);
      if (mode === 'arc' && boost)
        assert(runs.filter((r) => r.win).length < count / 2, 'fixed sweep too safe');
      if (mode === 'read' && boost) {
        assert(
          runs.some((r) => r.win),
          'first flagship unreachable',
        );
        assert(runs.some((r) => r.surges > 0 && r.upgrades >= 5));
      }
      assert(
        runs.every((r) => r.first <= 12),
        'first draft too late',
      );
      console.log({
        level,
        mode,
        boost,
        wins: runs.filter((r) => r.win).length,
        count,
        meanSeconds: mean('t'),
        bosses: mean('bossRound'),
        chests: mean('chests'),
        hits: mean('damage'),
        firstDraft: mean('first'),
        preBoss: mean('before'),
        baseScore: mean('gain'),
      });
    }
  }
}
