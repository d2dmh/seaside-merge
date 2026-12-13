(function (root) {
  'use strict';
  const RANKS = '23456789TJQKA',
    SUITS = 'cdhs',
    N = 6,
    START = 300;
  const cardValue = (c) => RANKS.indexOf(c[0]) + 2;
  const deck = () => SUITS.split('').flatMap((s) => RANKS.split('').map((r) => r + s));
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const combinations = (a, k, start = 0, p = [], out = []) => {
    if (p.length === k) {
      out.push(p.slice());
      return out;
    }
    for (let i = start; i <= a.length - (k - p.length); i++) {
      p.push(a[i]);
      combinations(a, k, i + 1, p, out);
      p.pop();
    }
    return out;
  };
  const lex = (a, b) => {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const d = (a[i] || 0) - (b[i] || 0);
      if (d) return d;
    }
    return 0;
  };
  function five(cs) {
    const vals = cs.map(cardValue).sort((a, b) => b - a),
      counts = {};
    vals.forEach((v) => (counts[v] = (counts[v] || 0) + 1));
    const groups = Object.keys(counts)
        .map(Number)
        .sort((a, b) => counts[b] - counts[a] || b - a),
      flush = cs.every((c) => c[1] === cs[0][1]);
    const uniq = [...new Set(vals)],
      straightHigh = () => {
        if (uniq.length !== 5) return 0;
        if (uniq[0] - uniq[4] === 4) return uniq[0];
        return uniq.join(',') === '14,5,4,3,2' ? 5 : 0;
      };
    const sh = straightHigh();
    let rank, score, name;
    if (flush && sh) {
      rank = 8;
      score = [sh];
      name = 'Straight Flush';
    } else if (counts[groups[0]] === 4) {
      rank = 7;
      score = [groups[0], groups[1]];
      name = 'Four of a Kind';
    } else if (counts[groups[0]] === 3 && counts[groups[1]] === 2) {
      rank = 6;
      score = [groups[0], groups[1]];
      name = 'Full House';
    } else if (flush) {
      rank = 5;
      score = vals;
      name = 'Flush';
    } else if (sh) {
      rank = 4;
      score = [sh];
      name = 'Straight';
    } else if (counts[groups[0]] === 3) {
      rank = 3;
      score = [groups[0], ...groups.slice(1).sort((a, b) => b - a)];
      name = 'Three of a Kind';
    } else if (counts[groups[0]] === 2 && counts[groups[1]] === 2) {
      const ps = groups.filter((v) => counts[v] === 2).sort((a, b) => b - a);
      rank = 2;
      score = [...ps, groups.find((v) => counts[v] === 1)];
      name = 'Two Pair';
    } else if (counts[groups[0]] === 2) {
      rank = 1;
      score = [groups[0], ...groups.filter((v) => counts[v] === 1).sort((a, b) => b - a)];
      name = 'One Pair';
    } else {
      rank = 0;
      score = vals;
      name = 'High Card';
    }
    return { rank, name, score };
  }
  function evaluate(cards) {
    if (!Array.isArray(cards) || cards.length < 5 || cards.length > 7)
      throw new Error('evaluate expects 5 to 7 cards');
    let best = null;
    for (const c of combinations(cards, 5)) {
      const x = five(c);
      if (!best || x.rank > best.rank || (x.rank === best.rank && lex(x.score, best.score) > 0)) best = x;
    }
    return best;
  }
  function newHand(hand, dealer, chips) {
    const stake=chips[0],SB=stake===3000?50:stake===1000?15:5,BB=SB*2;
    const d = shuffle(deck()),
      seats = Array.from({ length: N }, (_, i) => ({
        cards: [],
        chips: chips[i],
        bet: 0,
        totalBet: 0,
        folded: chips[i] <= 0,
        allIn: chips[i] <= 0,
        acted: false,
      }));
    for (let n = 0; n < 2; n++)
      for (let i = 0; i < N; i++) if (!seats[i].folded) seats[i].cards.push(d.pop());
    const s = {
      hand,
      seats,
      board: [],
      pot: 0,
      turn: -1,
      street: 'preflop',
      dealer,
      done: false,
      winners: [],
      sidePots: [],
      deck: d,
      currentBet: 0,
      minRaise: BB,
      actedThisStreet: [],
      stake,smallBlind: SB,
      bigBlind: BB,
    };
    post(s, (dealer + 1) % N, SB);
    post(s, (dealer + 2) % N, BB);
    s.currentBet = Math.max(...seats.map((x) => x.bet));
    s.minRaise = s.bigBlind;
    s.turn = findNext(s, (dealer + 3) % N);
    advanceIfLocked(s);
    return s;
  }
  function post(s, i, n) {
    const p = Math.min(n, s.seats[i].chips);
    s.seats[i].chips -= p;
    s.seats[i].bet += p;
    s.seats[i].totalBet += p;
    s.pot += p;
    if (s.seats[i].chips === 0) s.seats[i].allIn = true;
  }
  function findNext(s, from) {
    for (let k = 0; k < N; k++) {
      const i = (from + k) % N;
      if (!s.seats[i].folded && !s.seats[i].allIn) return i;
    }
    return -1;
  }
  const live = (s) => s.seats.filter((x) => !x.folded);
  function roundComplete(s) {
    const able = live(s).filter((x) => !x.allIn);
    return able.every((x) => x.acted && x.bet === s.currentBet);
  }
  function advanceStreet(s) {
    if (s.done) return;
    if (live(s).length <= 1) {
      settle(s);
      return;
    }
    if (s.street === 'preflop') {
      s.street = 'flop';
      s.board.push(s.deck.pop(), s.deck.pop(), s.deck.pop());
    } else if (s.street === 'flop') {
      s.street = 'turn';
      s.board.push(s.deck.pop());
    } else if (s.street === 'turn') {
      s.street = 'river';
      s.board.push(s.deck.pop());
    } else {
      settle(s);
      return;
    }
    s.seats.forEach((x) => {
      x.bet = 0;
      x.acted = false;
    });
    s.currentBet = 0;
    s.minRaise = s.bigBlind;
    s.actedThisStreet = [];
    s.turn = findNext(s, (s.dealer + 1) % N);
    advanceIfLocked(s);
  }
  function advanceIfLocked(s) {
    if (s.done) return;
    const able = live(s).filter((x) => !x.allIn);
    if (live(s).length <= 1) {
      settle(s);
      return;
    }
    if (able.length === 0 || (able.length === 1 && able[0].bet === s.currentBet)) {
      while (!s.done) {
        if (s.street === 'river') {
          settle(s);
          break;
        }
        advanceStreet(s);
      }
      return;
    }
    if (roundComplete(s)) {
      advanceStreet(s);
      return;
    }
    if (s.turn < 0) s.turn = findNext(s, (s.dealer + 1) % N);
  }
  function settle(s) {
    if (s.done) return;
    // A bet above every other stack is an uncalled return, not a winning side pot.
    const [high, next] = [...s.seats].sort((a, b) => b.totalBet - a.totalBet);
    const excess = high.totalBet - next.totalBet;
    if (excess > 0) {
      high.chips += excess;
      high.totalBet -= excess;
      high.bet = Math.max(0, high.bet - excess);
      s.pot -= excess;
      s.uncalled = { seat: s.seats.indexOf(high), amount: excess };
    }
    const contenders = live(s);
    if (contenders.length === 1) {
      const w = contenders[0];
      w.chips += s.pot;
      s.winners = [s.seats.indexOf(w)];
      s.sidePots = [{ amount: s.pot, winners: s.winners.slice() }];
      s.pot = 0;
      s.done = true;
      s.street = 'showdown';
      s.turn = -1;
      return;
    }
    const levels = [...new Set(s.seats.map((x) => x.totalBet).filter((x) => x > 0))].sort((a, b) => a - b);
    let prev = 0;
    for (const level of levels) {
      const contributors = s.seats.filter((x) => x.totalBet >= level),
        amount = (level - prev) * contributors.length;
      prev = level;
      if (!amount) continue;
      const eligible = contributors.filter((x) => !x.folded);
      if (!eligible.length) continue;
      let best = null,
        winners = [];
      for (const seat of eligible) {
        const e = evaluate([...seat.cards, ...s.board]);
        const cmp = best ? e.rank - best.rank || lex(e.score, best.score) : 1;
        if (cmp > 0) {
          best = e;
          winners = [s.seats.indexOf(seat)];
        } else if (cmp === 0) winners.push(s.seats.indexOf(seat));
      }
      const share = Math.floor(amount / winners.length),
        rem = amount % winners.length,
        order = Array.from({ length: N }, (_, k) => (s.dealer + 1 + k) % N);
      winners.sort((a, b) => order.indexOf(a) - order.indexOf(b));
      winners.forEach((i, j) => (s.seats[i].chips += share + (j < rem ? 1 : 0)));
      s.sidePots.push({ amount, winners: winners.slice(), rank: best });
    }
    s.winners = [...new Set(s.sidePots.flatMap((p) => p.winners))];
    s.pot = 0;
    s.done = true;
    s.street = 'showdown';
    s.turn = -1;
  }
  function actions(s) {
    if (s.done || s.turn < 0) return [];
    const p = s.seats[s.turn],
      toCall = Math.max(0, s.currentBet - p.bet),
      out = [];
    if (toCall) out.push({ type: 'fold' }, { type: 'call', amount: Math.min(toCall, p.chips) });
    else out.push({ type: 'check' });
    const maxTo = p.bet + p.chips;
    // A short all-in does not reopen raising for a player who already acted.
    if (maxTo > s.currentBet && (!p.acted || toCall >= s.minRaise)) {
      const minTo = s.currentBet === 0 ? s.bigBlind : s.currentBet + s.minRaise;
      if (maxTo > minTo) out.push({ type: 'raise', amount: minTo });
      out.push({ type: 'allin', amount: maxTo });
    }
    return out;
  }
  function act(s, a) {
    if (s.done || s.turn < 0) throw new Error('hand is over');
    if (typeof a === 'string') a = { type: a };
    const i = s.turn,
      p = s.seats[i],
      opts = actions(s),
      type = a && a.type;
    if (!opts.some((x) => x.type === type)) throw new Error('illegal action: ' + type);
    const old = s.currentBet;
    let put = 0;
    if (type === 'fold') p.folded = true;
    else if (type === 'call') {
      put = Math.min(Math.max(0, old - p.bet), p.chips);
    } else if (type === 'raise' || type === 'allin') {
      const target = type === 'allin' ? p.bet + p.chips : Number(a.amount);
      if (!Number.isSafeInteger(target) || target <= old || target > p.bet + p.chips)
        throw new Error('invalid raise amount');
      const minTo = old === 0 ? s.bigBlind : old + s.minRaise;
      if (type === 'raise' && target < minTo) throw new Error('raise below minimum');
      put = target - p.bet;
    }
    if (put) {
      p.chips -= put;
      p.bet += put;
      p.totalBet += put;
      s.pot += put;
      if (!p.chips) p.allIn = true;
    }
    if (p.bet > s.currentBet) {
      const inc = p.bet - s.currentBet;
      if (inc >= s.minRaise) {
        s.minRaise = inc;
        s.seats.forEach((x) => {
          if (x !== p && !x.folded && !x.allIn) x.acted = false;
        });
      }
      s.currentBet = p.bet;
    }
    p.acted = true;
    s.actedThisStreet.push(i);
    s.turn = findNext(s, (i + 1) % N);
    advanceIfLocked(s);
    return s;
  }
  function ai(s) {
    const p = s.seats[s.turn],
      opts = actions(s),
      call = opts.find((x) => x.type === 'call'),
      check = opts.find((x) => x.type === 'check'),
      fold = opts.find((x) => x.type === 'fold');
    // Only this seat's cards and the public board are visible to the computer.
    // Cheap calls shouldn't get less attractive as the public pot grows.
    const [hi, lo] = p.cards.map(cardValue).sort((a, b) => b - a);
    let strength = (hi + lo) / 36 + (hi === lo ? 0.27 : 0) +
      (p.cards[0][1] === p.cards[1][1] ? 0.055 : 0) + (hi - lo === 1 ? 0.035 : 0);
    if (s.board.length) {
      const ev = evaluate([...p.cards, ...s.board]);
      const madePair = ev.rank === 1 && (hi === ev.score[0] || lo === ev.score[0]);
      strength = [0.12, madePair ? 0.40 : 0.19, 0.57, 0.71, 0.79, 0.84, 0.91, 0.96, 1][ev.rank] +
        (madePair ? ev.score[0] : hi) / 100;
    }
    const cost = call?.amount || 0;
    const price = cost / Math.max(1, s.pot + cost);
    const exposure = cost / Math.max(1, p.chips);
    const read = strength + (Math.random() - 0.5) * 0.2;
    if (fold && read < 0.08 + price * 0.72 + exposure * 0.29) return fold;
    const raise = opts.find((x) => x.type === 'raise');
    const raised = s.currentBet > (s.street === 'preflop' ? s.bigBlind : 0);
    if (raise && !raised && read > (s.board.length ? 0.45 : 0.58) && Math.random() < 0.37)
      return raise;
    return call || check || fold;
  }
  function create(stake = START, dealer = 0) {
    return newHand(1, dealer, Array(N).fill(stake));
  }
  function next(s) {
    if (!s.done) throw new Error('current hand is not finished');
    if (s.hand >= 3) return s;
    return newHand(s.hand + 1, (s.dealer + 1) % N, Array(N).fill(s.stake||START));
  }
  const api = { create, actions, act, next, ai, evaluate };
  root.Poker = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
