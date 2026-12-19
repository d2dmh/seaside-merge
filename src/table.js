function openPoker(stake) {
  if (!state.table) {
    if(![300,1000,3000].includes(stake))return;
    if(state.coins<stake)return showToast('还差 '+(stake-state.coins)+' 金币');
    const pool = [...D.CUSTOMERS, ...D.MYSTERY_CUSTOMERS].filter(
      (c) => !['kid', 'girl'].includes(c.id) && SPRITES['cust_' + c.id],
    );
    const guests = Array.from(
      { length: 5 },
      () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id,
    );
    // A three-hand match otherwise starts the player on the dealer button
    // every time, exempting the same player from every blind.
    state.table = { guests, stake, round: Poker.create(stake, Math.floor(Math.random() * 6)), score: Array(6).fill(0) };
    state.coins -= stake;
  }
  closeAllModals();
  enterScene('lottery', 3);
  const host = $('lottery-body'),
    session = state.table;
  $('modal-lottery').querySelector('.modal-header h3').textContent = '海湾牌桌';
  let timer, active = true, help = false, pending = null;
  closeLotteryView = () => {
    active = false;
    clearTimeout(timer);
    host.replaceChildren();
    $('modal-lottery').querySelector('.modal-header h3').textContent = '幸运票亭';
  };
  const names = ['你', ...session.guests.map((id) => getCustomerCfg(id)?.name || '岛民')];
  const labels = { check: '过牌', fold: '弃牌', raise: '加到', call: '跟注', allin: '全下' };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('eco');
  host.scrollTop = 0;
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
  function controls(opts, r, done, final, stake, chips) {
    if (pending !== null) return '<button data-cancel>取消</button><button data-confirm>确认投入 ' + chips + '</button>';
    if (done) {
      const end = final ? '' : '<button data-end>结算离桌</button>';
      const insufficient = !final && session.stake && state.coins < stake;
      const label = final ? '结束牌局' : insufficient ? '还差 ' + (stake-state.coins) + ' 金币' :
        session.stake ? '下一手 · 带入 ' + stake : '下一手';
      return end + '<button data-next ' + (insufficient ? 'disabled' : '') + '>' + label + '</button>';
    }
    if (!opts.length) return '<small>本手' + (session.stake ? '带入 ' + stake + ' 金币' : '为旧版练习局') +
      ' · 离桌保存进度</small>';
    return opts.map((o,i) => {
      const cost = o.type === 'raise' ? o.amount - r.seats[0].bet : o.type === 'allin' ? chips : o.amount;
      const amount = o.type === 'allin' ? chips : o.amount;
      const note = cost === chips ? '需确认' : o.type === 'raise' ? '再投 ' + cost : '';
      return '<button data-move="'+i+'" data-kind="'+o.type+'">'+ labels[o.type] +
        (amount ? ' ' + amount : '') + (note ? '<small>'+note+'</small>' : '')+'</button>';
    }).join('');
  }
  function paint() {
    if (!active || state.table !== session) return;
    clearTimeout(timer);
    const r = session.round,
      done = r.done,
      final = done && r.hand === 3;
    const chips = r.seats[0].chips, stake=session.stake||300;
    if (done && session.stake && !r.returned) {
      state.coins += chips;
      r.returned = true;
      saveState();
      renderAll();
    }
    $('modal-lottery').querySelector('.modal-header h3').textContent='海湾牌桌　'+state.coins+' 金币';
    const ranks = ['高牌', '一对', '两对', '三条', '顺子', '同花', '葫芦', '四条', '同花顺'];
    const phase = { preflop: '翻牌前', flop: '翻牌', turn: '转牌', river: '河牌', showdown: '摊牌' };
    const opts = !done && r.turn === 0 ? Poker.actions(r) : [];
    const tally = session.score.map((n, i) => n + (done ? r.seats[i].chips - stake : 0));
    const rank = tally.filter((x) => x > tally[0]).length + 1;
    const winners = done ? r.winners.map((i) => names[i]).join('、') : '';
    const best = r.board.length >= 3 ? ranks[Poker.evaluate([...r.board,...r.seats[0].cards]).rank] : '';
    const summary = done ? (r.winners.length > 1 ? '平分底池' : winners+' 获胜') +
      (r.sidePots[0]?.rank ? ' · ' + ranks[r.sidePots[0].rank.rank] : ' · 其余弃牌') : phase[r.street]+' · 底池 '+r.pot;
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
    const status = pending !== null ? '将投入剩余 ' + chips + ' 金币，可能全部损失' : done
      ? final
        ? '三手合计 ' + signed(tally[0]) + '　排名 ' + rank + '/6'
        : '本手 ' + signed(chips - stake) + '　累计 ' + signed(tally[0])
      : r.turn === 0
        ? (best ? '当前 ' + best + ' · ' : '') + '轮到你了'
        : names[r.turn] + ' 正在想…';
    host.innerHTML =
      '<div class="poker-room"><header>德州扑克　' +
      r.hand +
      '/3 手 · 盲注 '+r.smallBlind+'/'+r.bigBlind+' <button data-help>规则</button><button data-leave>暂离</button></header>' +
      (help ? '<section class="table-guide"><b>牌桌规则</b><p>每手独立带入，结束时退回桌上余额。三手按净变化排名。暂离保留牌局，结算离桌可以提前结束。</p>' +
        '<p>两张手牌加五张公共牌，选最强五张。翻牌、转牌、河牌依次发 3、1、1 张。庄位每手顺移，庄位后两家先下小盲和大盲。</p>' +
        '<p>过牌不追加，跟注补齐差额，加到指本轮合计。弃牌放弃已投金币。全下只参与自己覆盖的底池。同牌平分，零头从庄位后顺分。</p>' +
        '<p>牌型从强到弱</p><p>'+[...ranks].reverse().join(' › ')+'</p><button data-resume>回到牌桌</button></section>' : '') +
      '<div class="felt" style="background-image:url(' +
      SPRITES.felt +
      ')">' +
      opponents +
      '<div class="board-cards"><b>' +
      summary +
      '</b><div class="playing">' +
      Array.from({ length: 5 }, (_, i) => card(r.board[i])).join('') +
      '</div></div><div class="player-seat"><div class="playing">' +
      r.seats[0].cards.map(card).join('') +
      '</div><b>' +
      (r.dealer === 0 ? 'Ⓓ ' : '') +
      '你 · ' +
      chips +
      (done ? (session.stake ? ' 已返还' : '') : r.seats[0].folded ? ' · 已弃牌' : ' · 已下 ' + r.seats[0].bet) +
      '</b></div></div><footer><strong role="status">' +
      status +
      '</strong><div>' +
      controls(opts,r,done,final,stake,chips) +
      '</div></footer></div>';
    saveState();
    const move = (a) => {
      if (!active || session.round !== r || r.done || help) return;
      pending = null;
      const seat = r.seats[r.turn],
        street = r.street;
      seat.note = labels[a.type] + (a.amount || '');
      Poker.act(r, a);
      if (r.street !== street) r.seats.forEach((x) => delete x.note);
      if (r.done && r.seats[0].chips > stake) SFX.cue('star');
      else if (seat === r.seats[0] || r.turn === 0) SFX.playTap();
      paint();
    };
    host.querySelector('[data-leave]').onclick = openTickets;
    host.querySelector('[data-help]').onclick = () => { help=!help; paint(); };
    if (help) {
      host.querySelector('.felt').inert = host.querySelector('footer').inert = true;
      host.querySelector('[data-resume]').onclick=()=>{ help=false;paint(); };
      host.querySelector('[data-resume]').focus({preventScroll:true});
      return;
    }
    if (pending !== null) {
      host.querySelector('[data-cancel]').onclick = () => { pending=null; paint(); };
      host.querySelector('[data-confirm]').onclick = () => move(opts[pending]);
      return;
    }
    host.querySelectorAll('[data-move]').forEach((b) => (b.onclick = () => {
      if (!active || !host.contains(b)) return;
      const i = +b.dataset.move, a = opts[i];
      if (a.type === 'allin' || (a.type === 'call' && a.amount === chips)) {
        pending=i;
        paint();
      } else move(a);
    }));
    const retire = () => {
      if (!active || !done || session.round!==r) return;
      state.table = null;
      saveState();
      openTickets();
    };
    if (done && !final) host.querySelector('[data-end]').onclick = retire;
    if (done)
      host.querySelector('[data-next]').onclick = () => {
        if (final) return retire();
        if(!active || session.round!==r)return;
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
          if (active && state.table === session && r===session.round && !r.done && !help) move(Poker.ai(r));
        },
        reduced ? 45 : r.seats[0].folded || r.seats[0].allIn ? 100 : 260,
      );
  }
  paint();
}
