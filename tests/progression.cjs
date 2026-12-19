// node tests/progression.cjs [built HTML] [seeds per cell] [basic | six | partial | day | thinking | rush | detour | late | rescue | week | requests | invest | nohome | basket | paired]
// Isolated, fixed-level snapshots. From a fresh morning up to the first affordable
// upgrade or night. No previous balance, no hostile event, no pet or consumable.
// Between batches, use one standard win in rotation. Arcade time pauses the shop.
const assert = require('node:assert/strict');
const { g, d, v, seatMs } = require('./engine.cjs');
const N = Number(process.argv[3] || 12);
const outings = [
  ['bubble', d.progressReward(30, 30), 9],
  ['pets', d.progressReward(13, 13), 40],
  ['water', (level) => d.grillReward(level, 0, 2), 12],
  ['flight', d.flightReward(45, 32, 1), 45],
  ['memory', d.progressReward(5, 5), 38],
  ['catch', d.progressReward(25, 25), 38],
];
const weight = (r) => 2 ** (r.level - 1);
const mode = process.argv[4] || 'basic';
const week = ['week', 'requests', 'invest', 'nohome', 'basket', 'paired'].includes(mode);
const later = mode === 'late' || mode === 'rescue';
const followRush = ['rush', 'detour'].includes(mode) || later || week;
const day = mode === 'day' || mode === 'thinking' || followRush;
const partial = mode === 'partial';
const four = mode !== 'six';
const shortOutings = [
  ['bubble', d.progressReward(12, 30), 10],
  ['pets', d.progressReward(5, 13), 16],
  ['water', Math.floor(d.grillReward(1, 3, 0) / 3), 17],
  ['flight', d.flightReward(15, 8, 0), 15],
];
function snapshot(seed, lv, fast, priority, trained, run = null) {
  const s = run?.state || g.begin(seed);
  if (run) {
    run.state = s;
    v.SHIFT.forecast(s);
    g.servingLocks.fill(false);
  }
  if (later) s.day = 7;
  s.maskDay = s.day;
  if (run) g.testHooks().openForBusiness(s);
  else s.awaitOpening = false;
  if (lv > 1) {
    s.playerLv = s.paidLv = lv;
    s.coins = 0;
    s.ordersDone = 40;
    s.coach = null;
    if (v.SHIFT) {
      delete s.shift;
      v.SHIFT.setup(s);
    }
    s.unlockedChains = d.CHAIN_ORDER.slice(0, Math.min(9, 1 + Math.floor(lv / 2)));
    s.board.fill(null);
    s.unlockedChains.forEach((id, i) => {
      s.board[i] = { kind: 'generator', chainId: id, uid: 'G' + i, level: lv >= 15 ? 3 : 2 };
      s.genLevels[id] = s.board[i].level;
      s.caps[id] = lv >= 18 ? 12 : lv >= 14 ? 11 : 10;
      s.discovered[id] = [1, 2, 3, 4, 5];
    });
    if (trained) {
      for (const t of d.PERMANENT_TALENTS) s.talents[t.id] = Math.min(6, Math.floor(lv / 4));
    }
    if (s.harbor) {
      // A fixed-level snapshot represents an established store.
      s.harbor.sold = [...s.unlockedChains];
      s.harbor.supplied = 6;
      s.lights = 6;
    }
    s.orders = [];
    for (let i = 0; i < 3; i++) s.orders.push(g.generateOrder(s, i));
    s.stamina = g.sleepEnergy();
  }
  s.gamesOpen = !four && lv >= 4 ? ['memory', 'catch'] : [];
  const games = partial ? shortOutings : outings.filter(([key], i) => i < 4 || s.gamesOpen.includes(key));
  // Level snapshots must also meet this level's service quota before stopping.
  const { shopReady } = g.testHooks();
  const goal = () => shopReady(s);
  const slow = fast === null;
  const tap = slow ? 667 : fast ? 125 : 333,
    drag = slow ? 1150 : fast ? 250 : 550;
  const lock = [0, 0, 0],
    cooling = run?.cooling || {},
    landing = new Map();
  let t = 0,
    nextTick = 1000,
    wall = run?.time || 0,
    refills = 0,
    waits = 0,
    spent = 0,
    expired = 0,
    highest = 0,
    discards = 0;
  let cursor = run?.cursor || 0,
    relief = 0;
  const lanes = [0, 0, 0];
  const keys = games.map(([key]) => key);

  const advance = (ms) => {
    ms = Math.min(ms, 480000 - t);
    while (nextTick <= t + ms && nextTick <= 480000) {
      for (let i = 0; i < 3; i++) if (lock[i] <= nextTick) g.servingLocks[i] = false;
      const before = s.orders.map((o) => o.id);
      g.tick();
      expired += s.orders.filter((o, i) => o.id !== before[i]).length;
      nextTick += 1000;
    }
    wall += ms;
    t += ms;
  };
  while (t < 480000 && (day || !goal())) {
    // Miss the first 25 seconds of the noon rush while the shop keeps running.
    if (mode === 'detour' && t >= 120000 && t < 145000) {
      advance(145000 - t);
      continue;
    }
    if (run) {
      const id = d.CHAIN_ORDER[s.unlockedChains.length];
      if (
        id &&
        s.playerLv >= s.unlockedChains.length * 2 &&
        s.coins >= d.CHAINS[id].generator.unlockCost &&
        s.board.includes(null)
      ) {
        g.testHooks().unlockNewGenerator(id);
        assert(s.unlockedChains.includes(id));
        wall += 2500;
      }
    }
    if (mode === 'invest') {
      const tea = d.PERMANENT_TALENTS.find((x) => x.id === 'patience');
      if (g.testHooks().upgradeTalent(tea, s.talents.patience || 0)) wall += 2000;
      // Buy a generator star only from money left over after the next shop fee.
      const id = s.unlockedChains.find(
        (id) => s.genLevels[id] < 3 && s.coins >= d.shopFee(s.playerLv) + d.starFee(id, s.genLevels[id]),
      );
      if (id) {
        const before = s.genLevels[id];
        g.testHooks().upgradeGenerator(id);
        assert.equal(s.genLevels[id], before + 1);
        wall += 2500;
      }
    }
    if (day && goal()) {
      const before = s.playerLv;
      g.upgradeShop();
      assert.equal(s.playerLv, before + 1);

      wall += 1000;
      continue;
    }
    for (let i = 0; i < 3; i++) if (lock[i] <= t) g.servingLocks[i] = false;
    const statuses = g.computeOrderMatches().orderStatuses;
    // Take a ready order first. After each delivery, prefer the selected lane,
    // and rescue a different seat if it is within 10s of timing out.
    const seats = [0, 1, 2].filter((i) => lock[i] <= t);
    if (!seats.length) {
      advance(Math.max(1, Math.min(...lock) - t));
      continue;
    }
    if (mode === 'paired') {
      const api = g.testHooks();
      const plan = api.shipment();
      if (plan && plan.seats.every((i) => seats.includes(i))) {
        assert(api.shipTogether(plan));
        for (const i of plan.seats) {
          lock[i] = t + seatMs;
          lanes[i]++;
        }
        // Open the manifest, check both tables, confirm.
        wall += 1200;
        advance(tap * 2 + (slow ? 3600 : 1800));
        continue;
      }
    }
    const driver = ['requests', 'basket', 'paired'].includes(mode);
    // The player may deliberately defer serving one table to build a
    // second order. This is a decision by the simulated player only.
    const saved =
      mode === 'paired' &&
      !s.coach &&
      !v.SHIFT.peak(s) &&
      seats.filter((i) => statuses[i].allMet).length === 1
        ? (seats.find(
            (i) =>
              statuses[i].allMet &&
              s.orders[i].requestLeft == null &&
              s.orders[i].left > s.orders[i].patience * 0.62 &&
              seats.some((j) => j !== i && s.orders[j].reqs.reduce((n, r) => n + weight(r), 0) <= 60),
          ) ?? -1)
        : -1;
    const guest = driver ? seats.find((i) => s.orders[i].requestLeft != null) : undefined;
    const terms = guest === undefined ? null : g.testHooks().requestTerms(s, s.orders[guest]);
    // Intentionally present a second sample, or hold the conductor for two sales.
    // Release him as soon as the orange warning appears.
    const hold =
      terms?.c.id === 'maestro' && !terms.met && s.orders[guest].left > s.orders[guest].patience * 0.5;
    const display = terms?.c.id === 'coral' && !terms.met && s.orders[guest].left > 10;
    const usable = seats.filter((i) => i !== saved && (i !== guest || !hold || seats.length === 2));
    if (!usable.length) {
      advance(Math.max(1, Math.min(...lock.filter((v) => v > t)) - t));
      continue;
    }
    const focus = terms && !hold && !terms.expired ? guest : priority;
    const preferred = followRush ? (v.SHIFT.peak(s)?.slot ?? focus) : priority;
    const deliverable = (i) => statuses[i].allMet && !(display && i === guest);
    const ready = usable.includes(preferred) && deliverable(preferred) ? preferred : usable.find(deliverable);
    if (ready !== undefined) {
      const before = s.ordersDone;
      g.serveOrder(ready);
      assert.equal(s.ordersDone, before + 1);
      lock[ready] = t + seatMs;
      advance(tap + (slow ? 3600 : mode === 'thinking' || followRush ? 1800 : 0));
      lanes[ready]++;
      continue;
    }
    const urgent = usable
      .filter((i) =>
        mode === 'rescue' || run
          ? g.testHooks().orderUrgency(s.orders[i]) !== 'normal'
          : s.orders[i].left <= 10,
      )
      .sort((a, b) => s.orders[a].left - s.orders[b].left);
    const target = urgent[0] ?? (saved >= 0 ? usable[0] : usable.includes(preferred) ? preferred : usable[0]);
    const order = s.orders[target],
      taken = statuses[target].reqMatches;
    const r =
      order.reqs.filter((_, i) => taken[i] === -1).sort((a, b) => weight(b) - weight(a))[0] ??
      (display && target === guest ? terms.r : null);
    assert(r);
    const avoid = saved >= 0 ? statuses[saved].reqMatches : [];
    const stock = new Map();
    let pending = Infinity,
      mass = 0,
      empty = -1,
      cheapest = -1;
    for (let i = 0; i < s.board.length; i++) {
      const x = s.board[i];
      if (!x) {
        empty = i;
        continue;
      }
      if (x.kind !== 'item' || taken.includes(i) || avoid.includes(i)) continue;
      if (cheapest < 0 || x.level < s.board[cheapest].level) cheapest = i;
      if (x.chainId !== r.chainId || x.level >= r.level) continue;
      mass += weight(x);
      if (landing.get(x.uid) > t) {
        pending = Math.min(pending, landing.get(x.uid));
        continue;
      }
      if (!stock.has(x.level)) stock.set(x.level, []);
      stock.get(x.level).push(i);
    }
    let pair;
    for (let k = r.level - 1; k >= 1; k--)
      if (stock.get(k)?.length >= 2) {
        pair = stock.get(k);
        break;
      }
    if (pair) {
      v.simTime = wall;
      g.performMerge(pair[0], pair[1]);
      advance(drag);
      continue;
    }
    if (mass >= weight(r) && isFinite(pending)) {
      advance(Math.max(1, pending - t));
      continue;
    }
    if (empty < 0) {
      // A player can sell unwanted material. Give no credit for the sale in the projection.
      assert(cheapest >= 0);
      s.board[cheapest] = null;
      discards++;
      advance(1300);
      continue;
    }
    if (!s.stamina && !(!d.reliefGame && (s.free || s.event === '免费体力') && s.freeUses)) {
      const global = !d.SEAT_MS;
      const earliest = global ? cooling.all : Math.min(...keys.map((k) => cooling[k] || 0));
      let i = cursor++ % games.length;
      if (earliest > wall) {
        const help = d.reliefGame?.(keys, s.stamina, cooling, wall);
        if (help) {
          i = keys.indexOf(help);
          relief++;
        } else {
          waits += earliest - wall;
          wall = earliest;
        }
      }
      if (!global && earliest <= wall) {
        while (cooling[keys[i]] > wall) {
          i = cursor++ % games.length;
        }
      }
      const [key, base, sec] = games[i];
      wall += sec * 1000;
      // The serving animation and any airborne products finish while in the arcade.
      for (let j = 0; j < 3; j++) {
        lock[j] = 0;
        g.servingLocks[j] = false;
      }
      landing.clear();
      const stage = s.miniLevels[key] || 1;
      s.stamina += g.arcadePayout(key, typeof base === 'function' ? base(stage) : base);
      if (key==='flight') s.coins += d.flightCoins(partial ? {kills:8} : {kills:32,bossRound:1},stage,s.playerLv);
      if (!partial) s.miniLevels[key] = stage + 1;
      cooling[global ? 'all' : key] = wall + g.restSeconds() * 1000;
      refills++;
      assert(refills < 1000);
    }
    const cycle = [1, 2, 4, 8].filter((x, i) => s.playerLv >= [1, 2, 4, 7][i]);
    const wanted = Math.min(cycle.at(-1), weight(r), s.stamina || 1);
    const mult = 2 ** Math.floor(Math.log2(wanted));
    const clicks = (cycle.indexOf(mult) - cycle.indexOf(s.multiplier) + cycle.length) % cycle.length;
    if (clicks) advance(clicks * tap);
    if (t >= 480000) break;
    s.multiplier = mult;
    const prev = s.stamina;
    const old = new Set(s.board.filter(Boolean).map((x) => x.uid));
    g.tapGenerator(s.board.findIndex((x) => x?.kind === 'generator' && x.chainId === r.chainId));
    const made = s.board.find((x) => x && !old.has(x.uid));
    assert(made);
    spent += prev - s.stamina;
    landing.set(made.uid, t + (weight(made) > mult ? 220 : 195));
    advance(tap);
    highest = Math.max(highest, s.board.filter(Boolean).length);
    assert(s.stamina >= 0);
  }
  if (day) {
    assert(s.night && s.seconds === 0);
    assert.equal(s.orders.length, 3);
    const saved = JSON.stringify(s.orders);
    g.tick();
    assert.equal(JSON.stringify(s.orders), saved);
  }
  assert.equal(
    lanes.reduce((a, b) => a + b, 0),
    s.today,
  );
  if (run) {
    run.elapsed = wall - (run.time || 0);
    run.time = wall;
    run.cursor = cursor;
  }
  return {
    sufficient: goal(),
    orders: s.today,
    tea: s.talents.patience || 0,
    supplied: s.harbor?.supplied || 0,
    combined: s.shift?.batches || 0,
    lines: s.harbor?.sold?.length || 0,
    spent,
    refills,
    expired,
    discards,
    relief,
    shop: t / 1000,
    wall: (run?.elapsed ?? wall) / 1000,
    wait: waits / 1000,
    cash: s.coins,
    xp: s.xp,
    highest,
    coinsPerEnergy: +(s.coins / spent).toFixed(2),
    gemsPer1000: +((1000 * (s.diamonds - 1)) / spent).toFixed(2),
    endLv: s.playerLv,
    quick: lanes[0],
    normal: lanes[1],
    large: lanes[2],
    ...(v.SHIFT && day
      ? {
          rush: v.SHIFT.report(s).rush,
          quota: s.shift.rushGoal || 4,
          rescues: s.shift.rescues || 0,
          pace: s.shift.pace?.manual || 0,
          baseS: Number(
            v.SHIFT.report(s).main.met &&
              (v.SHIFT.report(s).bonus.key === 'rush'
                ? v.SHIFT.report(s).rush >= 4
                : v.SHIFT.report(s).bonus.met) &&
              v.SHIFT.report(s).positive >= 85,
          ),
          rushCoins: s.shift.tips,
          invited: s.shift.invited || 0,
          fulfilled: s.shift.fulfilled || 0,
          extraGold: s.shift.extraGold || 0,
          chains: s.unlockedChains.length,
          positive: v.SHIFT.report(s).positive,
          mainMet: Number(v.SHIFT.report(s).main.met),
          gradeS: Number(v.SHIFT.report(s).grade === 'S'),
        }
      : {}),
  };
}
const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
if (week) {
  for (const fast of [null, false, true]) {
    for (const lane of [0, 2]) {
      const days = Array.from({ length: 8 }, () => []);
      for (let i = 0; i < N; i++) {
        const run = { cooling: {} };
        for (const cases of days) {
          const result = snapshot(
            91001 + i * 3391 + Number(process.env.SEED_OFFSET || 0),
            1,
            fast,
            lane,
            false,
            run,
          );
          const s = run.state;
          assert(v.SHIFT.valid(s));
          const before = s.day;
          const api = g.testHooks();
          api.inCottage();
          const home = s.garden;
          const farming = mode !== 'nohome' && before < days.length && s.coins >= 40;
          if (farming) {
            assert(!home.plots[0]);
            s.coins -= 40;
            api.plantCrop(home, 0);
          }
          api.sleepNight();
          if (farming) {
            assert(api.harvestCrop(home, 0));
            assert(api.packFor(s, mode === 'basket' ? 'basket' : 'tea', 0));
          }
          assert.equal(s.day, before + 1);
          assert.equal(s.reports[0].day, before);
          assert(v.SHIFT.valid(s));
          cases.push({ ...result, lights: s.lights });
        }
      }
      days.forEach((cases, i) => {
        const result = { mode, day: i + 1, lane, tps: fast === null ? 1.5 : fast ? 8 : 3, N };
        for (const k of [
          'endLv',
          'chains',
          'rush',
          'quota',
          'rescues',
          'pace',
          'lights',
          'lines',
          'supplied',
          'combined',
          'tea',
          'orders',
          'expired',
          'positive',
          'refills',
          'wall',
          'invited',
          'fulfilled',
          'discards',
          'cash',
          'xp',
          'wait',
        ])
          result[k] = Math.round(median(cases.map((r) => r[k])));
        for (const k of ['gradeS', 'baseS', 'mainMet']) result[k] = cases.filter((r) => r[k]).length;
        for (const k of ['invited', 'fulfilled', 'extraGold', 'orders', 'expired'])
          result[k + 'Sum'] = cases.reduce((sum, r) => sum + r[k], 0);
        assert(cases.every((r) => !r.wait));
        console.log(JSON.stringify(result));
      });
    }
  }
} else
  for (const lv of later ? [5, 15, 35] : day ? [1] : [3, 5, 10, 15, 20, 35]) {
    for (const fast of [false, true])
      for (const priority of [0, 2]) {
        const cases = Array.from({ length: N }, (_, i) =>
          snapshot(
            91001 + i * 3391 + Number(process.env.SEED_OFFSET || 0),
            lv,
            fast,
            priority,
            lv > 1 && !partial && i % 2 === 1,
          ),
        );
        const result = {
          mode,
          lv,
          tps: fast ? 8 : 3,
          lane: priority,
          success: cases.filter((x) => x.sufficient).length,
          N,
        };
        for (const k of Object.keys(cases[0]).filter((k) => k !== 'sufficient'))
          result[k] = +median(cases.map((r) => r[k])).toFixed(
            k === 'coinsPerEnergy' || k === 'gemsPer1000' ? 2 : 0,
          );
        result.waitP90 = Math.round(cases.map((r) => r.wait).sort((a, b) => a - b)[Math.floor(N * 0.9)]);
        result.waiting = cases.filter((r) => r.wait > 0).length;
        if (day) {
          delete result.success;
          if (v.SHIFT) {
            result.gradeS = cases.filter((r) => r.gradeS).length;
            result.mainMet = cases.filter((r) => r.mainMet).length;
          }
          delete result.coinsPerEnergy;
          delete result.gemsPer1000;
        }
        console.log(JSON.stringify(result));
        if (d.reliefGame) {
          if (!day) assert(result.success >= N * 0.85, 'upgrade unreachable');
          assert.equal(result.waiting, 0);
          assert(result.discards === 0, 'board stalled');
        }
      }
  }
