// Ticket outcomes and balances are persisted by GAME before the booth redraws.
window.Lottery = (() => {
  const names = { scratch: '贝壳刮刮乐', wheel: '幸运轮盘', map: '灯塔寻宝票' };
  const rules = {
    scratch: '两同得 12 金币，三同得 30 金币，三枚金贝得 1 钻石。',
    wheel:
      '小 1–8、大 10–17，各有 8/18 机会赢 20 金币。单押 18 有 1/18 机会赢 160 金币。9 为空号。',
    map: '第一座灯塔藏有 6 金币。继续探索有 45% 机会到达下一座，触礁会失去本票奖金。',
  };
  function render(host, api) {
    let bet = 'small';
    let frame;
    let active = true;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wallet = document.createElement('div');
    wallet.className = 'lb-balances';
    host.parentElement
      .querySelector('.modal-header')
      .insertBefore(wallet, host.parentElement.querySelector('.close-x'));
    const flights = new Set();
    function balances(s) {
      wallet.innerHTML = ['coins', 'gems']
        .map(
          (key) =>
            `<span data-balance="${key}" aria-label="${key === 'coins' ? '金币' : '钻石'}"><img src="${ART.getSrc(key === 'coins' ? 'ui_coin' : 'ui_gem')}" alt=""><strong>${s[key]}</strong></span>`,
        )
        .join('');
    }
    function act(action) {
      const before = api.read();
      if (!api.act(action)) return;
      draw();
      const after = api.read();
      if (
        before.round &&
        after.round?.done &&
        (after.round.coins || after.round.gems)
      ) {
        const origin = host.querySelector('.lb-result');
        origin.scrollIntoView({ block: 'nearest' });
        const start = origin.getBoundingClientRect();
        const back = host.querySelector('[data-action=close]');
        const jobs = [];
        for (const key of ['coins', 'gems']) {
          const prize = after.round[key];
          if (!prize) continue;
          const badge = wallet.querySelector('[data-balance=' + key + ']');
          const end = badge.getBoundingClientRect();
          const total = Math.min(9, prize);
          badge.querySelector('strong').textContent = before[key];
          for (let i = 0; i < total; i++) {
            const token = document.createElement('img');
            token.className = 'lb-flying-prize';
            token.src = badge.querySelector('img').src;
            document.body.append(token);
            flights.add(token);
            const x = start.left + start.width / 2 - 13,
              y = start.top + start.height / 2 - 13;
            const dx = end.left + 12 - x,
              dy = end.top + end.height / 2 - 13 - y;
            token.style.left = x + 'px';
            token.style.top = y + 'px';
            const animation = token.animate(
              [
                { opacity: 0, transform: 'scale(.55)' },
                {
                  opacity: 1,
                  transform: `translate(${((i % 3) - 1) * 30}px,-24px) scale(1.15)`,
                  offset: 0.2,
                },
                {
                  opacity: 1,
                  transform: `translate(${dx * 0.55 + (i % 2 ? 32 : -32)}px,${dy * 0.65}px) scale(1)`,
                  offset: 0.62,
                },
                {
                  opacity: 0.6,
                  transform: `translate(${dx}px,${dy}px) scale(.55)`,
                },
              ],
              {
                duration: reduced ? 60 : 770,
                delay: reduced ? 0 : i * 65,
                fill: 'both',
                easing: 'ease-in-out',
              },
            );
            jobs.push(
              animation.finished
                .then(() => {
                  if (!active) return;
                  token.remove();
                  flights.delete(token);
                  badge.querySelector('strong').textContent =
                    before[key] + Math.round((prize * (i + 1)) / total);
                  badge.animate(
                    [{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }],
                    180,
                  );
                })
                .catch(() => {}),
            );
          }
        }
        back.disabled = true;
        Promise.all(jobs).then(() => {
          if (active) back.disabled = false;
        });
      }
    }
    function spin(r) {
      const disk = host.querySelector('.lb-wheel');
      const pointer = host.querySelector('.lb-pointer');
      const readout = host.querySelector('.lb-current');
      const target = 360 * 4 - (r.number - 1) * 20;
      let lastStep = -1;
      const begin = performance.now();
      function tick(now) {
        const t = Math.min(1, (now - begin) / (reduced ? 320 : 5400));
        const angle = target * (1 - Math.pow(1 - t, 2.35));
        disk.style.transform = `rotate(${angle}deg)`;
        const step = Math.floor((angle + 10) / 20);
        if (step !== lastStep) {
          readout.textContent = String(((18 - (step % 18)) % 18) + 1);
          pointer.animate(
            [{ transform: 'rotate(-17deg)' }, { transform: 'rotate(0deg)' }],
            100,
          );
          lastStep = step;
        }
        if (t < 1) frame = requestAnimationFrame(tick);
        else act('reveal');
      }
      frame = requestAnimationFrame(tick);
    }
    let notice = '';
    const button = (action, label) =>
      `<button data-action="${action}">${label}</button>`;
    function lobby() {
      const rows = Object.keys(names)
        .map((type, index) => {
          const ticket = [
            'shell-ticket.webp',
            'wheel-cabinet.webp',
            'lighthouse-sea.webp',
          ][index];
          return `<article class="lb-ticket lb-ticket-${type}">
            <div class="lb-ticket-art" role="img" aria-label="${names[type]}票样" style="--ticket-art:url('assets/${ticket}')">
              
            </div>
            <div class="lb-ticket-info"><div class="lb-ticket-heading"><h3>${names[type]}</h3></div>
              <p>${rules[type]}</p>
              ${
                type === 'wheel'
                  ? '<div class="lb-bets" aria-label="选择下注" >' +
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
              <button class="lb-buy" data-type="${type}">购票</button>
            </div>
          </article>`;
        })
        .join('');
      return `<header class="lb-marquee"><div><h2>海湾售票处</h2></div><span>每张 <b>10</b> 金币</span></header>
        <div class="lb-board">${rows}</div>`;
    }
    function wheel(r) {
      const marks = Array.from(
        { length: 18 },
        (_, i) => `<i style="--i:${i}">${i + 1}</i>`,
      ).join('');
      return `<div class="lb-wheel-wrap"><div class="lb-pointer">▼</div><div class="lb-wheel" style="transform:rotate(${r.done ? -(r.number - 1) * 20 : 0}deg)">${marks}<b>✦</b></div><output class="lb-current">${r.done ? r.number : 1}</output></div>`;
    }
    const ports = [
      [26, 82],
      [23, 61],
      [55, 37],
      [82, 68],
    ];
    const bends = [
      [36, 76],
      [42, 57],
      [58, 68],
    ];
    function sail(stage) {
      const ship = host.querySelector('.voyage-ship');
      const from = ports[stage],
        to = ports[stage + 1],
        bend = bends[stage];
      host
        .querySelectorAll('.lb-actions button')
        .forEach((b) => (b.disabled = true));
      host.querySelector('.voyage-caption').textContent =
        '正在驶向第 ' + (stage + 1) + ' 座灯塔…';
      ship.classList.add('under-sail');
      const start = performance.now();
      function move(now) {
        const p = Math.min(1, (now - start) / (reduced ? 280 : 2600));
        const t = p * p * (3 - 2 * p),
          u = 1 - t;
        const [x, y] = from.map(
          (v, i) => u * u * v + 2 * u * t * bend[i] + t * t * to[i],
        );
        ship.style.left = x + '%';
        ship.style.top = y + '%';
        ship.style.transform =
          'translate(-50%,-88%) rotate(' +
          Math.sin(t * 18) * 3 +
          'deg) scale(' +
          (1 - (82 - y) * 0.006) +
          ')';
        if (p < 1) frame = requestAnimationFrame(move);
        else act('advance');
      }
      frame = requestAnimationFrame(move);
    }
    function game(r) {
      let visual, actions;
      if (r.type === 'wheel') {
        visual = wheel(r);
        actions = '';
      } else if (r.type === 'scratch') {
        visual = `<div class="lb-scratch"><div class="lb-symbols">${r.symbols.map((s) => `<i><img src="${ART.getSrc({ 粉贝: 'shell_2', 蓝贝: 'shell_3', 紫贝: 'shell_4', 金贝: 'shell_7' }[s])}" alt="">${s}</i>`).join('')}</div>${r.done ? '' : '<canvas class="scratch-film" width="480" height="200" aria-label="滑动刮开银层"></canvas>'}</div>`;
        actions = button('reveal', '一键刮开');
      } else {
        const port = ports[r.stage];
        visual = `<div class="voyage-scene" aria-label="三座灯塔与启航码头"><div class="voyage-ship" style="left:${port[0]}%;top:${port[1]}%;transform:translate(-50%,-88%) scale(${1 - (82 - port[1]) * 0.006})"><i></i></div></div>
          <p class="voyage-caption">${r.done ? (r.coins ? '寻宝奖励已收下' : '船在近岸触礁，本票寻宝结束') : r.stage ? '已停靠第 ' + r.stage + ' 座灯塔 · ' + r.coins + ' 金币' : '小船已在码头就绪'}</p>
          <p>第一站 6 金币 · 第二站 16 金币 · 第三站 35 金币和 1 钻石</p>`;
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
      balances(s);
      host.innerHTML = `<section class="lottery-booth ${s.round ? '' : 'ticket-office'}"><div class="lb-counter"><span>购票机会</span><strong>${s.tickets}<i>/3</i></strong><small>服务进度 ${s.progress}/3</small></div>${s.round ? game(s.round) : lobby()}<p class="lb-notice" role="status">${notice}</p></section>`;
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
      for (let i = 0; i < 5400; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.24)' : 'rgba(51,66,75,.12)';
        ctx.fillRect((i * 137.53) % 480, (i * i * 1.31) % 200, 2, 0.8);
      }
      ctx.fillStyle = '#506266';
      ctx.textAlign = 'center';
      ctx.font = 'bold 23px sans-serif';
      ctx.fillText('滑动刮开贝壳', 240, 108);
      ctx.globalCompositeOperation = 'destination-out';
      let previous;
      function erase(e) {
        const b = canvas.getBoundingClientRect();
        const x = ((e.clientX - b.left) * 480) / b.width,
          y = ((e.clientY - b.top) * 200) / b.height;
        ctx.lineCap = 'round';
        ctx.lineWidth = 38;
        ctx.beginPath();
        ctx.moveTo(previous?.x ?? x - 0.1, previous?.y ?? y);
        ctx.lineTo(x, y);
        ctx.stroke();
        previous = { x, y };
        const pixels = ctx.getImageData(0, 0, 480, 200).data;
        let clear = 0;
        for (let y = 5; y < 200; y += 10)
          for (let x = 5; x < 480; x += 10)
            if (pixels[(y * 480 + x) * 4 + 3] < 32) clear++;
        if (clear > 770) {
          act('reveal');
        }
      }
      canvas.onpointerdown = (e) => {
        previous = null;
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
            s.tickets < 1 ? '服务满三位顾客后再来购票。' : '购票需要 10 金币。';
      } else if (b.dataset.bet) bet = b.dataset.bet;
      else if (b.dataset.action === 'advance') {
        sail(s.round.stage);
        return;
      } else if (b.dataset.action) {
        act(b.dataset.action);
        return;
      }
      draw();
      const round = api.read().round;
      if (round?.type === 'wheel' && !round.done) spin(round);
    };
    draw();
    const pending = api.read().round;
    if (pending?.type === 'wheel' && !pending.done) spin(pending);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      wallet.remove();
      for (const token of flights) {
        token.getAnimations().forEach((a) => a.cancel());
        token.remove();
      }
      flights.clear();
      host.onclick = null;
      host.replaceChildren();
    };
  }
  return { render };
})();
