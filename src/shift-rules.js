// One in-game day, expressed in shop seconds. No DOM, audio, timers or storage.
window.SHIFT = (() => {
  const peaks = [
    { name: '午市船客', start: 120, seats: [0, 1, 2] },
    { name: '落日集市', start: 330, seats: [1, 2, 0] },
  ];
  const span = 45;
  const labels = ['快单', '常规单', '挑战单'];
  const weather = [
    '清晨细雨 · 作物成熟，体力 +10',
    '邮船来信 · 金币 +6',
    '海星潮 · 幸运 +8',
    '岛民节 · 开店 30 秒内订单多付 10%',
  ];
  // Draw tomorrow's original 20% event at dawn rather than on sleep.
  // It is part of this shift's save, so opening the journal cannot reroll it.
  function forecast(s) {
    const d = s.shift;
    if (!Number.isInteger(d.tomorrow) || d.tomorrow < -1 || d.tomorrow >= weather.length)
      d.tomorrow = s.day === 1 || Math.random() < 0.2 ? Math.floor(Math.random() * weather.length) : -1;
    return d.tomorrow;
  }
  // Fix a modest personal target at dawn. Don't project early closures,
  // update-day fragments, bell rewards or extra time onto a normal shift.
  const metrics = ['manual', 'handGood', 'handRevenue', 'challenges', 'best', 'fulfilled'];
  function plan(reports = []) {
    const days = reports
      .filter((r) => !r.partial && !r.earlyClose && r.secondsOpen >= 480 && r.production)
      .slice(0, 3);
    if (!days.length) return {};
    return Object.fromEntries(
      metrics.map((key) => {
        const values = days.map((r) => (r.production[key] * 480) / r.secondsOpen).sort((a, b) => a - b);
        const middle =
          (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2;
        return [key, Math.floor(middle / 2)];
      }),
    );
  }
  // The first visit and existing shifts keep the short three-seat relay.
  // Subsequent relays rotate through all three seats without rerolling orders.
  function rushTarget(level, reports = []) {
    if (level < 5) return 4;
    // Count only the two peak windows. Simple orders outside them don't
    // indicate how quickly a player can prepare the rotating seats.
    const scores = reports
      .filter((r) => !r.partial && !r.earlyClose && r.secondsOpen >= 480 && Number.isSafeInteger(r.rush))
      .slice(0, 3)
      .map((r) => r.rush)
      .sort((a, b) => a - b);
    if (!scores.length) return 4;
    const mid = (scores[Math.floor((scores.length - 1) / 2)] + scores[Math.floor(scores.length / 2)]) / 2;
    return Math.max(4, Math.min(16, Math.round(mid * 0.94)));
  }
  function waveLimit(d) {
    return (d.rushGoal || 4) > 4 ? Math.min(14, d.rushGoal + 1) : 3;
  }
  function duration(d) {
    return span + (d.breakfast === 'basket' ? 10 : 0);
  }
  function nextRush(s) {
    return peaks.find((p) => p.start > s.openSeconds);
  }
  function begin(s) {
    const pace = plan(s.reports);
    return {
      pace,
      rushGoal: rushTarget(s.playerLv, s.reports),
      day: s.day,
      level: s.playerLv,
      startCoins: s.coins,
      startRating: s.rating,
      partial: !!(s.openSeconds || s.today || s.night),
      priorOrders: s.today || 0,
      total: 0,
      manual: 0,
      revenue: 0,
      handRevenue: 0,
      lost: 0,
      good: 0,
      handGood: 0,
      run: 0,
      best: 0,
      challenges: 0,
      rush: [0, 0],
      tips: 0,
    };
  }
  // Older v5 saves have no daily ledger. A present ledger must be safe to
  // resume before restore replaces the user's working save.
  function valid(s) {
    const count = (x) => Number.isSafeInteger(x) && x >= 0;
    const d = s.shift;
    const stats = (x) => x && metrics.every((k) => count(x[k]));
    if (s.day !== undefined && (!count(s.day) || !s.day)) return false;
    if (s.lights !== undefined && (!count(s.lights) || s.lights > 8)) return false;
    if (s.coach != null && !['made', 'merged', 'served'].every((k) => typeof s.coach[k] === 'boolean'))
      return false;
    if (
      s.reports !== undefined &&
      (!Array.isArray(s.reports) ||
        s.reports.length > 7 ||
        !s.reports.every(
          (r, i) =>
            r &&
            count(r.day) &&
            r.day > 0 &&
            r.day < (i ? s.reports[i - 1].day : s.day) &&
            ['S', 'A', 'B', 'C', '—'].includes(r.grade) &&
            [r.total, r.lost, r.revenue, r.reward, r.priorOrders ?? 0].every(count) &&
            (r.production === undefined || (stats(r.production) && count(r.secondsOpen))) &&
            Number.isFinite(r.positive) &&
            r.positive >= 0 &&
            r.positive <= 100,
        ))
    )
      return false;
    if (d === undefined) return true;
    return (
      !!d &&
      (!d.pace || Object.keys(d.pace).length === 0 || stats(d.pace)) &&
      d.day === s.day &&
      count(d.level) &&
      d.level > 0 &&
      Number.isFinite(d.startRating) &&
      Number.isSafeInteger(d.startCoins) &&
      (d.closeCoins === undefined || Number.isSafeInteger(d.closeCoins)) &&
      (d.rushGoal === undefined || (count(d.rushGoal) && d.rushGoal >= 4 && d.rushGoal <= 16)) &&
      (d.breakfast === undefined || ['tea', 'basket'].includes(d.breakfast)) &&
      [
        'rescues',
        'batches',
        'invited',
        'nextRequestOrder',
        'nextRequestTime',
        'fulfilled',
        'extraGold',
      ].every((k) => d[k] === undefined || count(d[k])) &&
      typeof d.partial === 'boolean' &&
      count(d.priorOrders ?? 0) &&
      [
        'total',
        'manual',
        'revenue',
        'handRevenue',
        'lost',
        'good',
        'handGood',
        'run',
        'best',
        'challenges',
        'tips',
      ].every((k) => count(d[k])) &&
      d.total >= d.manual &&
      d.total >= d.good &&
      d.manual >= d.handGood &&
      d.manual >= d.challenges &&
      d.revenue >= d.handRevenue &&
      Array.isArray(d.rush) &&
      d.rush.length === 2 &&
      d.rush.every((n) => count(n) && n <= waveLimit(d))
    );
  }
  function setup(s) {
    if (!s.shift || s.shift.day !== s.day) s.shift = begin(s);
    s.lights ??= 0;
    s.reports ??= [];
    if (s.coach === undefined) {
      s.coach =
        s.day === 1 && s.awaitOpening && !s.ordersDone ? { made: false, merged: false, served: false } : null;
    }
  }
  function coach(s, action) {
    if (!s.coach) return;
    s.coach[action] = true;
    if (s.coach.served && s.coach.merged && s.coach.made) s.coach = null;
  }
  function peak(s) {
    if (!s.shift || s.night || s.awaitOpening) return null;
    const i = peaks.findIndex((x) => s.openSeconds >= x.start && s.openSeconds < x.start + duration(s.shift));
    if (i < 0) return null;
    const progress = s.shift.rush[i],
      slot = peaks[i].seats[progress % 3];
    if (progress >= waveLimit(s.shift)) return null;
    return {
      i,
      name: peaks[i].name,
      progress,
      slot,
      lane: labels[slot],
      left: peaks[i].start + duration(s.shift) - s.openSeconds,
      coins: [8, 14, 22][slot] * (progress >= 3 ? 0.5 : 1) * (1 + Math.min(3, Math.floor(s.shift.level / 5))),
    };
  }
  function tip(s, order) {
    const p = peak(s);
    return p && s.orders[p.slot] === order ? p.coins : 0;
  }
  // A fast delivery buys a little time for exactly one other table.
  function rescue(s, served, stars) {
    if (stars < 9) return;
    const nearest = s.orders
      .filter((o) => o !== served && o.left > 0 && !o.reassured && o.left <= Math.ceil(o.patience / 2))
      .sort((a, b) => a.left - b.left)[0];
    if (!nearest) return;
    nearest.reassured = true;
    nearest.left += 8;
    s.shift.rescues = (s.shift.rescues || 0) + 1;
  }
  function sale(s, order, amount, stars, free) {
    const d = s.shift;
    if (!d) return;
    d.total++;
    d.revenue += amount;
    if (stars >= 8) d.good++;
    if (free) return;
    rescue(s, order, stars);
    d.manual++;
    d.handRevenue += amount;
    if (order.slotRole === 2) d.challenges++;
    if (stars >= 8) {
      d.handGood++;
      d.best = Math.max(d.best, ++d.run);
    } else d.run = 0;
    const p = peak(s);
    if (p && s.orders[p.slot] === order) {
      d.rush[p.i]++;
      d.tips += p.coins;
    }
  }
  function miss(s, protectedByShield) {
    if (!s.shift) return;
    s.shift.lost++;
    if (!protectedByShield) s.shift.run = 0;
  }
  function goals(d) {
    const n = Math.min(8, Math.floor(d.level / 3));
    const count = (d.day === 1 ? 6 : 10) + n * 2;
    const target = 120 + 90 * Math.min(d.level, 30);
    const personal = d.pace || {};
    const side =
      d.level < 2
        ? ['handGood', '获得好评', count + 4]
        : ['fulfilled', '满足特别要求', Math.min(5, 2 + Math.floor(n / 3))];
    const list = [
      [
        ['manual', '交付订单', count],
        ['rush', '高峰接力', d.rushGoal || 4],
      ],
      [['handRevenue', '订单收入', target], side],
      [
        ['challenges', '完成挑战单', 2 + Math.floor(n / 2)],
        ['manual', '交付订单', count + 2],
      ],
      [
        ['handGood', '获得好评', count],
        ['challenges', '完成挑战单', 2 + n],
      ],
      [
        ['manual', '交付订单', count + 3],
        ['handRevenue', '订单收入', target * 2],
      ],
      [
        ['handRevenue', '订单收入', Math.round(target * 1.5)],
        ['best', '连续好评', 8 + n],
      ],
      [
        ['handGood', '获得好评', count + 3],
        ['rush', '高峰接力', d.rushGoal || 4],
      ],
    ];
    return list[(d.day - 1) % 7].map(([key, label, goal], i) => {
      // Never exceed a bounded multiple of the store's normal workload.
      const cap = key === 'fulfilled' ? 5 : key === 'best' ? 25 : key === 'challenges' ? 15 : goal * 3;
      goal = Math.max(goal, Math.min(cap, personal[key] || 0));
      const done = key === 'rush' ? d.rush[0] + d.rush[1] : d[key] || 0;
      return { key, label, goal, done, met: done >= goal, reward: i ? 10 + 4 * n : 20 + 8 * n };
    });
  }
  function report(s) {
    const d = s.shift;
    const [main, bonus] = goals(d);
    const positive = d.good / Math.max(1, d.total + d.lost);
    const rush = d.rush[0] + d.rush[1];
    const target = (d.rushGoal || 4) > 4 || bonus.key === 'rush' ? d.rushGoal || 4 : 0;
    const grade =
      d.partial && !d.total && !d.lost
        ? '—'
        : main.met
          ? bonus.met && positive >= 0.85 && rush >= target
            ? 'S'
            : 'A'
          : main.done >= main.goal / 2
            ? 'B'
            : 'C';
    return {
      secondsOpen: s.openSeconds,
      earlyClose: !!s.night && s.seconds > 0,
      production: Object.fromEntries(metrics.map((k) => [k, d[k] || 0])),
      day: d.day,
      grade,
      main,
      bonus,
      total: d.total,
      lost: d.lost,
      revenue: d.revenue,
      delta: (s.night ? (d.closeCoins ?? s.coins) : s.coins) - d.startCoins,
      rating: s.rating,
      change: s.rating - d.startRating,
      best: d.best,
      challenges: d.challenges,
      positive: Math.floor((1000 * d.good) / Math.max(1, d.total + d.lost)) / 10,
      priorOrders: d.priorOrders || 0,
      fulfilled: d.fulfilled || 0,
      extraGold: d.extraGold || 0,
      rush,
      rushGoal: target,
      rescues: d.rescues || 0,
      batches: d.batches || 0,
      tips: d.tips,
      partial: d.partial,
      reward: (main.met ? main.reward : 0) + (bonus.met ? bonus.reward : 0),
    };
  }
  // Extending reopens the same ledger. Only actual rollover pays the goals.
  function settle(s) {
    if (!s.night || !s.shift || s.shift.day !== s.day || s.reports[0]?.day === s.day) return null;
    const r = report(s);
    s.coins += r.reward;
    if (r.main.met) s.lights = Math.min(8, s.lights + 1);
    s.reports.unshift(r);
    s.reports.length = Math.min(7, s.reports.length);
    return r;
  }
  return {
    setup,
    valid,
    coach,
    tip,
    peak,
    waveLimit,
    duration,
    nextRush,
    sale,
    miss,
    goals,
    report,
    settle,
    forecast,
    weather,
    peaks,
    span,
  };
})();
