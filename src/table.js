function openPoker(stake) {
  if (!state.table) {
    if (MINIGAMES.rest() > 0) return showToast('休息 ' + Math.ceil(MINIGAMES.rest() / 1000) + ' 秒后开桌');
    if(![300,1000,3000].includes(stake))return;
    if(state.coins<stake)return showToast('还差 '+(stake-state.coins)+' 金币');
    const pool = [...D.CUSTOMERS, ...D.MYSTERY_CUSTOMERS].filter(
      (c) => !['kid', 'girl'].includes(c.id) && SPRITES['cust_' + c.id],
    );
    const guests = Array.from(
      { length: 5 },
      () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id,
    );
    state.coins-=stake;state.table = { guests,stake, round: Poker.create(stake), score: Array(6).fill(0) };
  }
  closeAllModals();
  enterScene('lottery', 2);
  const host = $('lottery-body'),
    session = state.table;
  $('modal-lottery').querySelector('.modal-header h3').textContent = '海湾牌桌';
  let timer;
  closeLotteryView = () => {
    clearTimeout(timer);
    host.replaceChildren();
    $('modal-lottery').querySelector('.modal-header h3').textContent = '幸运票亭';
  };
  const names = ['你', ...session.guests.map((id) => getCustomerCfg(id).name)];
  const labels = { check: '过牌', fold: '弃牌', raise: '加到', call: '跟注', allin: '全下' };
  const card = (c) =>
    c
      ? '<i class="' +
        ('dh'.includes(c[1]) ? 'red' : '') +
        '">' +
        (c[0] === 'T' ? '10' : c[0]) +
        { s: '♠', h: '♥', c: '♣', d: '♦' }[c[1]] +
        '</i>'
      : '<i class="back"></i>';
  const signed = (n) => (n > 0 ? '+' + n : n);
  function paint() {
    const r = session.round,
      done = r.done,
      final = done && r.hand === 3;
    const chips = r.seats[0].chips, stake=session.stake||300;
    if(done&&session.stake&&!r.returned){state.coins+=chips;r.returned=true;renderAll()}
    $('modal-lottery').querySelector('.modal-header h3').textContent='海湾牌桌　'+state.coins+' 金币';
    const ranks = ['高牌', '一对', '两对', '三条', '顺子', '同花', '葫芦', '四条', '同花顺'];
    const phase = { preflop: '翻牌前', flop: '翻牌', turn: '转牌', river: '河牌', showdown: '摊牌' };
    const opts = !done && r.turn === 0 ? Poker.actions(r) : [];
    const tally = session.score.map((n, i) => n + (done ? r.seats[i].chips - stake : 0));
    const rank = tally.filter((x) => x > tally[0]).length + 1;
    const winners = done ? r.winners.map((i) => names[i]).join('、') : '';
    const opponents = r.seats
      .map((seat, i) => {
        if (!i) return '';
        return (
          '<div class="seat seat' +
          i +
          (seat.folded ? ' folded' : '') +
          (r.turn === i || r.winners.includes(i) ? ' active' : '') +
          '">' +
          pic('cust_' + session.guests[i - 1]) +
          '<b>' +
          (r.dealer === i ? 'Ⓓ ' : '') +
          names[i] +
          '</b><small>' +
          seat.chips +
          ' · ' +
          (seat.folded ? '弃牌' : done ? signed(tally[i]) : seat.allIn ? '全下' : seat.note || '等待') +
          '</small>' +
          (done && !seat.folded && r.board.length === 5
            ? '<div class="playing">' + seat.cards.map(card).join('') + '</div>'
            : '') +
          '</div>'
        );
      })
      .join('');
    const status = done
      ? final
        ? '三手合计 ' + signed(tally[0]) + '　排名 ' + rank + '/6'
        : '本手 ' + signed(chips - stake) + '　累计 ' + signed(tally[0])
      : r.turn === 0
        ? '轮到你了'
        : names[r.turn] + ' 正在想…';
    host.innerHTML =
      '<div class="poker-room"><header>德州扑克　' +
      r.hand +
      ' / 3 手　·　盲注 '+r.smallBlind+' / '+r.bigBlind+' <button data-leave>离桌</button></header><div class="felt" style="background-image:url(' +
      SPRITES.felt +
      ')">' +
      opponents +
      '<div class="board-cards"><b>' +
      (done
        ? winners + ' 赢了' + (r.sidePots[0]?.rank ? ' · ' + ranks[r.sidePots[0].rank.rank] : '')
        : phase[r.street] + '　底池 ' + r.pot) +
      '</b><div class="playing">' +
      Array.from({ length: 5 }, (_, i) => card(r.board[i])).join('') +
      '</div></div><div class="player-seat"><div class="playing">' +
      r.seats[0].cards.map(card).join('') +
      '</div><b>' +
      (r.dealer === 0 ? 'Ⓓ ' : '') +
      '你 · ' +
      chips +
      (done ? '' : '　已下 ' + r.seats[0].bet) +
      '</b></div></div><footer><strong>' +
      status +
      '</strong><div>' +
      (done
        ? '<button data-next>' + (final ? '结束牌局' : session.stake?'下一手 · 带入 '+stake+' 金币':'下一手') + '</button>'
        : opts.length
          ? opts
              .map(
                (o, i) =>
                  '<button data-move="' +
                  i +
                  '">' +
                  labels[o.type] +
                  (o.amount ? ' ' + o.amount : '') +
                  '</button>',
              )
              .join('')
          : '<small>五位电脑顾客 · '+(session.stake?'本手带入 '+stake+' 金币':'旧版练习局')+'</small>') +
      '</div></footer></div>';
    saveState();
    const move = (a) => {
      const seat = r.seats[r.turn],
        street = r.street;
      seat.note = labels[a.type] + (a.amount || '');
      Poker.act(r, a);
      if (r.street !== street) r.seats.forEach((x) => delete x.note);
      if (r.done && r.hand === 3) MINIGAMES.restStart();
      if (r.done && r.winners.includes(0)) SFX.playWinStage();
      else SFX.playSlotTick(1);
      paint();
    };
    host.querySelector('[data-leave]').onclick = openTickets;
    host.querySelectorAll('[data-move]').forEach((b) => (b.onclick = () => move(opts[+b.dataset.move])));
    if (done)
      host.querySelector('[data-next]').onclick = () => {
        if (final) {
          state.table = null;
          saveState();
          openTickets();
          return;
        }
        if(session.round!==r)return;
        if(session.stake){
          if(state.coins<stake)return showToast('还差 '+(stake-state.coins)+' 金币，可离桌后继续');
          state.coins-=stake;
        }
        session.score = tally;
        session.round = Poker.next(r);
        paint();
      };
    else if (r.turn !== 0)
      timer = setTimeout(
        () => {
          if (state.table === session) move(Poker.ai(r));
        },
        r.seats[0].folded ? 145 : 400,
      );
  }
  paint();
}
