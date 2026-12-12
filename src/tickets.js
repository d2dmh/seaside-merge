window.TicketModule = (() => {
  const TYPES = ['scratch', 'gold', 'diamond', 'royal', 'wheel', 'slot', 'map'];
  const PRICES = { scratch: 10, gold: 20, diamond: 35, royal: 60, wheel: 10, slot: 15, map: 10 };
  const LEVELS = { scratch: 1, wheel: 1, map: 2, gold: 2, slot: 1, diamond: 3, royal: 4 };
  const PALETTE = ['粉贝', '蓝贝', '紫贝', '金贝'];
  const symbolPrices = {
    scratch: [12, 30, 1],
    gold: [25, 75, 2],
    diamond: [45, 140, 4],
    royal: [100, 360, 12],
  };
  const clampLuck = (n) => Math.max(0, Math.min(100, Number(n) || 0));

  function create({
    state,
    saveState = () => {},
    renderAll = () => {},
    pickLine = (a) => a[Math.floor(Math.random() * a.length)],
  }) {
    state.luck = clampLuck(state.luck);
    state.propsBag ||= {};
    state.ticketRound ??= null;
    let serial = Number(state.ticketSerial) || 0;
    if (state.ticketRound) {
      const legacy = state.ticketRound;
      legacy.type = TYPES.includes(legacy.type) ? legacy.type : 'scratch';
      legacy.id ||= ++serial;
      serial = Math.max(serial, Number(legacy.id) || 0);
      legacy.stage = Math.min(3, Math.max(0, Number(legacy.stage) || 0));
      legacy.symbols ||= legacy.type === 'wheel' || legacy.type === 'map' ? [] : ['粉贝', '蓝贝', '金贝'];
      legacy.progress = Math.max(0, Math.min(1, Number(legacy.progress) || 0));
      legacy.scratchPaths ||= [];
      if (legacy.done && legacy.paid === undefined) legacy.paid = true;
    }
    let busy = false;
    const persist = () => {
      state.ticketSerial = serial;
      state.luck = clampLuck(state.luck);
      saveState();
      renderAll();
    };
    const read = () => ({
      tickets: Math.max(0, Number(state.tickets) || 0),
      progress: Math.max(0, Math.min(9, Number(state.ticketProgress) || 0)),
      coins: Number(state.coins) || 0,
      gems: Number(state.diamonds) || 0,
      luck: clampLuck(state.luck),
      playerLv: Number(state.playerLv) || 1,
      propsBag: { ...state.propsBag },
      round: state.ticketRound,
      scrapers: state.lotteryScrapers || 0,
      xray: (state.propsBag.xray_lens || 0) > 0 || (state.propsBag.xray_charges || 0) > 0,
    });
    function consume(id) {
      if ((state.propsBag[id] || 0) < 1) return false;
      state.propsBag[id]--;
      return true;
    }
    function effectiveLuck() {
      return Math.min(100, clampLuck(state.luck) + Math.max(0, (Number(state.playerLv) || 1) - 1) * 2);
    }
    function boostChance() {
      return Math.min(0.08, effectiveLuck() / 1250);
    }
    function shuffled(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    }
    function pattern(type) {
      const p = shuffled([...PALETTE]),
        roll = Math.random();
      if (roll < 0.006 + boostChance() * 0.05) return Array(3).fill('金贝');
      if (type === 'slot')
        return roll < 0.09 + boostChance() ? Array(3).fill(p.find((x) => x !== '金贝')) : p.slice(0, 3);
      if (roll < 0.035 + boostChance() * 0.25) return Array(3).fill(p.find((x) => x !== '金贝'));
      return roll < Math.min(0.24, 0.18 + boostChance()) ? shuffled([p[0], p[0], p[1]]) : p.slice(0, 3);
    }
    function pickTicket(r, i) {
      if (!Number.isInteger(i) || i < 0 || !r.puzzle || r.done) return false;
      if (r.type === 'royal') {
        if (i > 1 || r.picks.length >= 3) return false;
        const ok = r.puzzle[r.picks.length] === i;
        r.picks.push(i);
        if (!ok || r.picks.length === 3) settle(r, ok ? 260 : 0, ok && r.jackpot ? 3 : 0);
      } else {
        if (i >= r.puzzle.length || r.picks.includes(i)) return false;
        r.picks.push(i);
        const ok = r.puzzle[i];
        if (!ok || r.type === 'gold' || r.picks.length === 2)
          settle(r, ok ? (r.type === 'gold' ? 55 : 105) : 0, ok && r.jackpot ? 1 : 0);
      }
      persist();
      return true;
    }
    function buy(type, bet = 'small') {
      if (
        busy ||
        state.ticketRound ||
        !TYPES.includes(type) ||
        (Number(state.playerLv) || 1) < LEVELS[type] ||
        state.tickets < 1 ||
        state.coins < PRICES[type]
      )
        return false;
      if (type === 'wheel' && !['small', 'big', '18'].includes(bet)) return false;
      busy = true;
      const symbols = ['scratch', 'slot'].includes(type) ? pattern(type) : [];
      const puzzle =
        type === 'gold'
          ? shuffled([1, 0, 0, 0, 0])
          : type === 'diamond'
            ? shuffled([1, 1, 1, 0, 0, 0])
            : type === 'royal'
              ? Array.from({ length: 3 }, () => Math.floor(Math.random() * 2))
              : null;
      state.ticketRound = {
        id: ++serial,
        type,
        bet,
        number: type === 'wheel' ? 1 + Math.floor(Math.random() * 18) : 0,
        symbols,
        puzzle,
        picks: [],
        jackpot: Math.random() < 0.025 + boostChance() * 0.25,
        stage: 0,
        done: false,
        revealed: false,
        coins: 0,
        gems: 0,
        progress: 0,
        startedAt: Date.now(),
        price: PRICES[type],
      };
      state.coins -= PRICES[type];
      state.tickets--;
      busy = false;
      persist();
      return true;
    }
    function settle(r, coins, gems = 0) {
      if (r.done || r.paid) return false;
      const luckBonus = Math.floor(clampLuck(state.luck) / 25) * 0.05;
      const levelBonus = Math.min(0.2, Math.max(0, (Number(state.playerLv) || 1) - 1) * 0.02);
      r.coins = Math.max(0, Math.round(coins * (1 + luckBonus + levelBonus)));
      r.gems = Math.max(0, gems);
      r.done = true;
      r.paid = true;
      state.coins += r.coins;
      state.diamonds += r.gems;
      state.luck = Math.max(0, clampLuck(state.luck) - 5);
      r.luckCharged = true;
      return true;
    }
    function reveal() {
      const r = state.ticketRound;
      if (!r || r.puzzle || r.type === 'map' || r.done || r.revealed || busy) return false;
      busy = true;
      r.revealed = true;
      let coins = 0,
        gems = 0;
      if (r.type === 'wheel') {
        if (r.bet === '18' && r.number === 18) coins = 110;
        else if (
          (r.bet === 'small' && r.number <= 5) ||
          (r.bet === 'big' && r.number >= 14 && r.number <= 18)
        )
          coins = 24;
      } else if (r.type === 'slot') {
        const same = new Set(r.symbols).size === 1;
        if (same) {
          coins = r.symbols[0] === '金贝' ? 160 : 70;
          if (r.symbols[0] === '金贝') gems = 2;
        }
      } else {
        const distinct = new Set(r.symbols).size;
        const tier = r.type;
        if (distinct === 2) coins = symbolPrices[tier][0];
        if (distinct === 1) {
          coins = symbolPrices[tier][1];
          if (r.symbols[0] === '金贝') gems = symbolPrices[tier][2];
        }
      }
      settle(r, coins, gems);
      busy = false;
      persist();
      return true;
    }
    function act(action) {
      const r = state.ticketRound;
      if (!r || busy) return false;
      if (r.done) {
        if (action !== 'close') return false;
        state.ticketRound = null;
        persist();
        return true;
      }
      if (typeof action === 'string' && /^pick:[0-5]$/.test(action))
        return pickTicket(r, Number(action.slice(5)));
      if (action === 'reveal') return reveal();
      if (r.type !== 'map') return false;
      if (action === 'claim' && r.stage > 0 && !r.paid) {
        settle(r, r.coins, r.gems);
        persist();
        return true;
      }
      if (action !== 'advance') return false;
      if (!r.xrayArmed && Math.random() >= (r.stage === 0 ? 0.2 : 0.34) + boostChance()) {
        r.coins = r.gems = 0;
        r.done = true;
        r.paid = true;
      } else {
        r.stage++;
        r.coins = [0, 16, 39, 98][r.stage];
        r.gems = r.stage === 3 ? 2 : 0;
        if (r.stage === 3) settle(r, r.coins, r.gems);
      }
      r.xrayArmed = false;
      if (r.done && !r.luckCharged) {
        state.luck = Math.max(0, clampLuck(state.luck) - 5);
        r.luckCharged = true;
      }
      persist();
      return true;
    }
    function scratch(progress, paths) {
      const r = state.ticketRound;
      if (!r || r.done || r.type !== 'scratch') return false;
      r.progress = Math.max(r.progress || 0, Math.min(1, Number(progress) || 0));
      if (Array.isArray(paths))
        r.scratchPaths = paths.map((path) => path.map((p) => [Number(p[0]), Number(p[1])]));
      persist();
      return true;
    }
    function useBooster(id) {
      if (busy || state.ticketRound || !consume(id)) return false;
      const cfg = (window.GAME_DATA?.LOTTERY_BOOSTERS || []).find((p) => p.id === id);
      if (!cfg) {
        state.propsBag[id]++;
        return false;
      }
      state.luck = clampLuck(state.luck + (cfg.luckAdd || 0));
      // Ticket booster fields from old configs are ignored: items cannot mint tickets.
      if (cfg.xrayAdd) state.propsBag.xray_charges = (state.propsBag.xray_charges || 0) + cfg.xrayAdd;
      persist();
      return true;
    }
    function buyScraper(level) {
      const current = Number(state.lotteryScrapers) || 0,
        next = Number(level);
      const cfg = window.GAME_DATA?.LOTTERY_SCRAPERS?.find((x) => x.lv === next);
      if (!cfg || next !== current + 1 || state.ticketRound) return false;
      if (state.coins < cfg.costCoins || state.diamonds < cfg.costGems) return false;
      state.coins -= cfg.costCoins;
      state.diamonds -= cfg.costGems;
      state.lotteryScrapers = next;
      persist();
      return true;
    }
    function useXray() {
      const r = state.ticketRound;
      if (!r || r.type !== 'map' || r.done || r.stage < 1) return false;
      if (state.propsBag.xray_charges > 0) state.propsBag.xray_charges--;
      else if (!consume('xray_lens')) return false;
      r.xrayArmed = true;
      persist();
      return true;
    }
    return {
      read,
      buy,
      act,
      scratch,
      reveal,
      useBooster,
      buyScraper,
      useXray,

      celebrateKind: (r) => (r && (r.gems > 0 || r.coins >= 100) ? 'big' : 'normal'),
      odds: () => {
        const q = boostChance();
        return {
          boost: q,
          payout:
            1 +
            Math.floor(clampLuck(state.luck) / 25) * 0.05 +
            Math.min(0.2, Math.max(0, (Number(state.playerLv) || 1) - 1) * 0.02),
        };
      },
    };
  }
  return { create, TYPES, PRICES, LEVELS };
})();
