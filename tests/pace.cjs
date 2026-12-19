// node tests/pace.cjs [built HTML] [seeds per condition]
// No top-ups. Stop when all remaining ingredients have been used or no longer match.
// Both policies can clear another seat while a guest leaves. Never spend unearned energy.
const assert = require('node:assert/strict');
const { g, d, v, seatMs } = require('./engine.cjs');
function run(se, policy, tps, drag) {
  const s = g.begin(se); v.simTime=0;
  const locks = [0, 0, 0],
    land = new Map();
  let now = 0,
    n = 0,
    spent = null,
    ns = 1,
    last = 0,
    served4 = 0;
  const advance = (ms) => {
    let end = now + ms;
    while (ns * 1000 <= end) {
      for (let i = 0; i < 3; i++) if (locks[i] <= ns * 1000) g.servingLocks[i] = false;
      g.tick();
      ns++;
    }
    now = end; v.simTime=now;
  };
  const cost = 1000 / tps;
  while (n++ < 440) {
    for (let i = 0; i < 3; i++) if (locks[i] <= now) g.servingLocks[i] = false;
    const avail = Array.from({ length: 13 }, () => []);
    let settling = Infinity;
    for (let i = 0; i < s.board.length; i++) {
      let t = s.board[i];
      if (t?.kind !== 'item') continue;
      let deadline = land.get(t.uid) || 0;
      if (deadline <= now) avail[t.level].push(i);
      else settling = Math.min(settling, deadline);
    }
    const tasks = s.orders
      .map((o, i) => ({ i, lv: o.reqs[0].level }))
      .filter(({ i }) => locks[i] <= now)
      .sort((a, b) => (policy === 'quick' ? a.lv - b.lv : b.lv - a.lv));
    const preferred = tasks[0];
    const stock = avail.reduce(
      (s, ids, l) => s + (preferred && l <= preferred.lv ? ids.length * 2 ** (l - 1) : 0),
      0,
    );
    const aimBig = policy === 'large' && preferred && preferred.lv === 4 && (s.stamina > 0 || stock >= 8);
    const ready = aimBig
      ? avail[preferred.lv].length
        ? preferred
        : null
      : tasks.find((t) => avail[t.lv].length);
    if (ready) {
      let prev = s.ordersDone;
      g.serveOrder(ready.i);
      assert.equal(s.ordersDone, prev + 1);
      if (ready.lv === 4) served4++;
      locks[ready.i] = now + seatMs;

      advance(cost);
      last = now;
      continue;
    }
    let a = -1,
      b = -1;
    for (const t of tasks) {
      for (let lv = t.lv - 1; lv >= 1; lv--)
        if (avail[lv].length >= 2) {
          [a, b] = avail[lv];
          break;
        }
      if (a >= 0) break;
    }
    if (a >= 0) {
      let prev = s.merges;
      g.performMerge(a, b);
      assert.equal(s.merges, prev + 1);
      advance(drag);
      last = now;
      continue;
    }
    if (s.stamina > 0 || (!d.reliefGame && (s.event === '免费体力' || s.free > 0) && s.freeUses > 0)) {
      let ids = new Set(s.board.filter(Boolean).map((t) => t.uid));
      g.tapGenerator(0);
      let made = s.board.find((t) => t && !ids.has(t.uid));
      assert(made);
      land.set(made.uid, now + (made.level === 1 ? 195 : 220));
      if (s.stamina === 0 && spent === null) spent = now;
      advance(cost);
      last = now;
      continue;
    }
    let next = Math.min(settling, ...locks.filter((t) => t > now));
    if (isFinite(next)) {
      advance(next - now);
      continue;
    }
    break;
  }
  assert(n < 440);
  assert(s.playerLv === 1 && s.coins >= 30);
  assert(s.orders.every((o) => o.reqs.length === 1));
  return {
    xp: s.xp,
    done: s.ordersDone,
    cash: s.coins - 20,
    sec: last / 1000,
    merges: s.merges,
    spent: spent / 1000,
    served4,
  };
}

const N = Number(process.argv[3] || 250);
const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
for (const [tps, drag] of [
  [3, 550],
  [5, 350],
  [8, 250],
]) {
  const rates = [];
  for (const policy of ['quick', 'large']) {
    const runs = Array.from({ length: N }, (_, i) =>
      run(6727169 + Number(process.env.SEED_OFFSET || 0) + 4999 * i, policy, tps, drag),
    );
    const rate = runs.filter((r) => r.xp >= d.xpGoal(1) && r.cash + 20 >= d.shopFee(1)).length / N;
    rates.push(rate);
    console.log(
      JSON.stringify({
        N,
        tps,
        drag,
        policy,
        rate: +(rate * 100).toFixed(1),
        ...Object.fromEntries(
          ['xp', 'done', 'cash', 'sec', 'merges', 'spent', 'served4'].map((key) => [
            key,
            +median(runs.map((r) => r[key])).toFixed(2),
          ]),
        ),
      }),
    );
  }
  if (d.reliefGame && N >= 200) assert(Math.abs(rates[0] - rates[1]) < 0.22, 'opening strategy gap');
}
