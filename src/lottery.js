// Ticket outcomes and balances are persisted by GAME before the booth redraws.
window.Lottery = (() => {
  const names = { scratch: '贝壳刮刮乐', wheel: '幸运轮盘', map: '灯塔寻宝票' };
  const rules = {
    scratch: '两同得 12 金币，三同得 30 金币，三枚金贝得 1 钻石。',
    wheel:
      '小 1–8、大 10–17，各有 8/18 机会赢 20 金币。单押 18 有 1/18 机会赢 160 金币。9 为空号。',
    map: '第一座灯塔藏有 6 金币。继续探索有 45% 机会到达下一座，触礁会失去本票奖金。',
  };
  const icons = { scratch: 'shell_4', wheel: 'ui_coin', map: 'ui_chest' };
  function render(host, api) {
    let bet = 'small';
    let timer;
    let notice = '';
    const button = (action, label) =>
      `<button data-action="${action}">${label}</button>`;
    function lobby() {
      return Object.keys(names)
        .map(
          (type) => `<div class="lb-card">
        <img width="48" height="48" src="${ART.getSrc(icons[type])}" alt="">
        <div><b>${names[type]}</b><p>${rules[type]}</p>
        ${
          type === 'wheel'
            ? '<div class="lb-bets">' +
              [
                ['small', '押小'],
                ['big', '押大'],
                ['18', '押18'],
              ]
                .map(
                  ([key, label]) =>
                    `<button data-bet="${key}" aria-pressed="${bet === key}">${label}</button>`,
                )
                .join('') +
              '</div>'
            : ''
        }
        <button class="lb-buy" data-type="${type}">10 金币购票</button></div></div>`,
        )
        .join('');
    }
    function wheel(r) {
      const marks = Array.from(
        { length: 18 },
        (_, i) => `<i style="--i:${i}">${i + 1}</i>`,
      ).join('');
      return `<div class="lb-wheel-wrap"><div class="lb-pointer">▼</div><div class="lb-wheel" style="transform:rotate(${r.done ? -(r.number - 1) * 20 : 0}deg)">${marks}<b>✦</b></div></div>`;
    }
    function game(r) {
      let visual, actions;
      if (r.type === 'wheel') {
        visual = wheel(r);
        actions = button('spin', '开始转动');
      } else if (r.type === 'scratch') {
        visual = `<div class="lb-scratch"><div class="lb-symbols">${r.symbols.map((s) => `<i>${s}</i>`).join('')}</div>${r.done ? '' : '<canvas class="scratch-film" width="480" height="200" aria-label="滑动刮开银层"></canvas>'}</div>`;
        actions = button('reveal', '一键刮开');
      } else {
        visual = `<div class="lb-map"><div class="lb-path" style="--station:${r.stage};--previous:${Math.max(0,r.stage-1)}">${['⚓', '①', '②', '③'].map((x, i) => `<span style="opacity:${i <= r.stage ? 1 : 0.5}">${x}</span>`).join('')}<i class="lb-boat" aria-hidden="true">⛵</i></div><div class="lb-map-copy">${r.done ? '本次寻宝结束' : r.stage === 0 ? '第一座灯塔 · 安全抵达' : '已找到 ' + r.coins + ' 金币'}<p>① 6 金币　② 16 金币　③ 35 金币 + 1 钻石</p></div></div>`;
        actions =
          button('advance', r.stage ? '继续寻宝' : '点亮第一座灯塔') +
          (r.stage ? button('claim', '收下 ' + r.coins + ' 金币') : '');
      }
      const result = r.done
        ? `<div class="lb-result">${r.type === 'wheel' ? '落点 ' + r.number + ' · ' : ''}${r.coins || r.gems ? '已入账 ' + [r.coins && r.coins + ' 金币', r.gems && r.gems + ' 钻石'].filter(Boolean).join(' + ') : '本票未中奖'}</div>`
        : '';
      return `<h3>${names[r.type]}${r.type === 'wheel' ? ' · 押' + { small: '小', big: '大', 18: '18' }[r.bet] : ''}</h3><p>${rules[r.type]}</p>${visual}${result}<div class="lb-actions">${r.done ? button('close', '返回票亭') : actions}</div>`;
    }
    function draw() {
      const s = api.read();
      host.innerHTML = `<section class="lottery-booth"><div class="lb-wallet"><span>${s.coins} 金币</span><span>购票机会 ${s.tickets}/3</span></div><p>已服务 ${s.progress}/5 人 · 每五单增加一次购票机会</p>${s.round ? game(s.round) : lobby()}<p role="status">${notice}</p></section>`;
      if (s.round?.type === 'scratch' && !s.round.done) bindScratch();
    }
    function bindScratch() {
      const canvas = host.querySelector('canvas'),
        ctx = canvas.getContext('2d');
      const foil = ctx.createLinearGradient(0, 0, 480, 200);
      ['#9fadaf', '#edf4ee', '#b1bcc1', '#e5ece8'].forEach((color, i) =>
        foil.addColorStop(i / 3, color),
      );
      ctx.fillStyle = foil;
      ctx.fillRect(0, 0, 480, 200);
      ctx.fillStyle = '#506266';
      ctx.textAlign = 'center';
      ctx.font = 'bold 23px sans-serif';
      ctx.fillText('滑动刮开贝壳', 240, 108);
      ctx.globalCompositeOperation = 'destination-out';
      function erase(e) {
        const b = canvas.getBoundingClientRect();
        ctx.beginPath();
        ctx.arc(
          ((e.clientX - b.left) * 480) / b.width,
          ((e.clientY - b.top) * 200) / b.height,
          28,
          0,
          2 * Math.PI,
        );
        ctx.fill();
        const pixels = ctx.getImageData(0, 0, 480, 200).data;
        let clear = 0;
        for (let y = 5; y < 200; y += 10)
          for (let x = 5; x < 480; x += 10)
            if (pixels[(y * 480 + x) * 4 + 3] < 32) clear++;
        if (clear > 330) {
          api.act('reveal');
          draw();
        }
      }
      canvas.onpointerdown = (e) => {
        canvas.setPointerCapture(e.pointerId);
        erase(e);
      };
      canvas.onpointermove = (e) => {
        if (canvas.hasPointerCapture(e.pointerId)) erase(e);
      };
    }
    host.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const s = api.read();
      notice = '';
      if (b.dataset.type) {
        if (!api.buy(b.dataset.type, bet))
          notice =
            s.tickets < 1 ? '服务满五位顾客后再来购票。' : '购票需要 10 金币。';
      } else if (b.dataset.bet) bet = b.dataset.bet;
      else if (b.dataset.action === 'spin') {
        b.disabled = true;
        host.querySelector('.lb-wheel').style.transform =
          `rotate(${1440 - (s.round.number - 1) * 20}deg)`;
        timer = setTimeout(() => {
          api.act('reveal');
          draw();
        }, 1850);
        return;
      } else if (b.dataset.action) api.act(b.dataset.action);
      draw();
    };
    draw();
    return () => {
      clearTimeout(timer);
      host.onclick = null;
      host.replaceChildren();
    };
  }
  return { render };
})();
