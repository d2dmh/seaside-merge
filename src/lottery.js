// Ticket outcomes and balances are persisted by GAME before the booth redraws.
window.Lottery = (() => {
  const names = {
    scratch: '贝壳刮刮乐',
    gold: '金贝寻宝',
    diamond: '双珠潜水',
    royal: '月夜岔路',
    wheel: '幸运轮盘',
    slot: '海神老虎机',
    map: '灯塔寻宝票',
  };
  const rules = {
    scratch: '两同得 12 金币，三同得 30 金币；三枚金贝得 30 金币和 1 钻石。',
    wheel: '小号 1–5、大号 14–18，猜中 24 金币；单押 18 号猜中 110 金币。',
    map: '每一站都可能触礁。三站累计 16、39、98 金币，第三站另赠 2 红钻。',
    slot: '三枚相同得 70 金币，金贝三连得 160 金币和 2 红钻。',
    gold: '五只宝箱里有一枚金贝。只能开一只，找到得 55 金币。',
    diamond: '六处礁石下藏着三枚珍珠。连续找到两枚得 105 金币，碰到海星即结束。',
    royal: '每一站选左或右，连续三次选对航线得 260 金币。走错即结束。',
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
    const asset = (key, file) => ART.getSrc(key) || new URL(file, document.baseURI).href;
    const safeUrl = (value) => String(value).replaceAll("'", '%27');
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
      if (before.round && after.round?.done && (after.round.coins || after.round.gems)) {
        const origin = host.querySelector('.lb-result');
        origin.scrollIntoView({ block: 'nearest' });
        if (tiers.includes(after.round.type)) {
          if (after.round.gems || new Set(after.round.symbols).size === 1) SFX.playWinStage();
          else SFX.playDiamond();
        } else if (window.GAME && window.GAME.celebrateJackpot) {
          window.GAME.celebrateJackpot(after.round.coins >= 100 || after.round.gems > 0 ? 'big' : 'normal');
        } else if (window.GAME && window.GAME.celebrate) {
          window.GAME.celebrate(api.celebrateKind?.(after.round) || 'normal');
        } else if (typeof window.celebrate === 'function') {
          window.celebrate(api.celebrateKind?.(after.round) || 'normal');
        } else if (window.SFX) {
          window.SFX.playWinStage();
        }
        const start = origin.getBoundingClientRect();
        const back = host.querySelector('[data-action=close]');
        const jobs = [];
        for (const key of ['coins', 'gems']) {
          const prize = after.round[key];
          if (!prize) continue;
          const badge = wallet.querySelector('[data-balance=' + key + ']');
          const end = badge.getBoundingClientRect();
          const total = Math.min(5, prize);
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
                  badge.animate([{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }], 180);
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
      const ball = host.querySelector('.lb-ball');
      const orbit = host.querySelector('.lb-ball-orbit');
      const pointer = host.querySelector('.lb-pointer');
      const readout = host.querySelector('.lb-current');

      // 轮盘顺时针旋转 + 象牙金珠逆时针高速绕外圈飞驰，再逐格弹跳落入中奖号槽位！
      const wheelEndDeg = 360 * 3 - (r.number - 1) * 20;
      // 顶指针位于 -90deg (12点钟方向)；盘停止时中奖号正好转到 12点钟方向，滚珠同步精准落入 12点钟槽位！
      const ballStartDeg = -90 - 360 * 5;
      const ballEndDeg = -90;

      let lastStep = -1;
      const begin = performance.now();
      const totalMs = reduced ? 340 : 4800;

      function tick(now) {
        if (!active) return;
        const t = Math.min(1, (now - begin) / totalMs);
        const easeWheel = 1 - Math.pow(1 - t, 2.5);
        const wheelDeg = wheelEndDeg * easeWheel;
        disk.style.transform = `rotate(${wheelDeg}deg)`;

        // 滚珠物理：前62%在外沿高速飞驰，后38%向内螺旋收拢并在隔板间哒哒弹跳落袋！
        const easeBall = 1 - Math.pow(1 - t, 2.85);
        const ballDeg = ballStartDeg + (ballEndDeg - ballStartDeg) * easeBall;
        const orbitW = (orbit?.clientWidth || 220) / 2;
        let radiusRatio = 0.88;
        let bouncePx = 0;
        if (t > 0.6) {
          const dropT = (t - 0.6) / 0.4; // 0 -> 1
          radiusRatio = 0.88 - 0.19 * (dropT * dropT);
          // 落槽弹跳衰减
          bouncePx = Math.abs(Math.sin(dropT * Math.PI * 5.5)) * (1 - dropT) * 9;
        }
        const rPx = orbitW * radiusRatio + bouncePx;
        const rad = (ballDeg * Math.PI) / 180;
        if (ball) {
          ball.style.transform = `translate3d(${(Math.cos(rad) * rPx).toFixed(1)}px, ${(Math.sin(rad) * rPx).toFixed(1)}px, 0) scale(${(1 + bouncePx * 0.025).toFixed(2)})`;
        }

        // 计算当前滚珠正下方掠过的号码格并播放清脆轮盘哒哒声
        const relDeg = (((ballDeg + 90 - wheelDeg) % 360) + 360) % 360;
        const step = Math.floor(((relDeg + 10) % 360) / 20);
        const totalTicks = Math.floor(easeBall * 5 * 18 + easeWheel * 3 * 18);
        if (totalTicks !== lastStep) {
          readout.textContent = String((step % 18) + 1);
          pointer?.animate([{ transform: 'rotate(-15deg)' }, { transform: 'rotate(0deg)' }], 85);
          if (window.SFX && (t < 0.75 ? totalTicks % 2 === 0 : true)) {
            window.SFX.playTap();
          }
          lastStep = totalTicks;
        }
        if (t < 1) frame = requestAnimationFrame(tick);
        else {
          readout.textContent = String(r.number);
          act('reveal');
        }
      }
      frame = requestAnimationFrame(tick);
    }
    const reelIcon = (x) =>
      ART.getSrc({ 粉贝: 'shell_2', 蓝贝: 'shell_3', 紫贝: 'shell_4', 金贝: 'shell_7' }[x]);
    function spinSlot(r) {
      const reels = [...host.querySelectorAll('.lb-slot-reels span')];
      if (!reels.length || r.done) return;
      const symbols = ['粉贝', '蓝贝', '紫贝', '金贝'];
      const start = performance.now();
      let last = -1;
      const strips = reels.map((el, i) => {
        const n = 14 + i * 5;
        el.innerHTML =
          '<div class="reel-strip">' +
          Array.from(
            { length: n + 2 },
            (_, j) => '<img alt="" src="' + reelIcon(j === n ? r.symbols[i] : symbols[(j + i) % 4]) + '">',
          ).join('') +
          '</div>';
        return { el: el.firstChild, n, stop: reduced ? 180 : 1550 + i * 520 };
      });
      function tick(now) {
        if (!active) return;
        let spinning = false;
        strips.forEach(({ el, n, stop }, i) => {
          const u = Math.min(1, (now - start) / stop);
          if (u < 1) spinning = true;
          const y = (1 - (1 - u) ** 2) * n;
          el.style.transform = 'translateY(' + -y * 100 + '%)';
          if (u === 1 && !el.dataset.locked) {
            el.dataset.locked = '1';
            SFX.playSlotStop(i);
            if (!reduced)
              el.animate(
                [{ translate: '0 0' }, { translate: '0 -7%' }, { translate: '0 4%' }, { translate: '0 0' }],
                { duration: 240 },
              );
          }
        });
        const step = Math.floor((now - start) / 95);
        if (step !== last) {
          last = step;
          SFX.playSlotTick(step);
        }
        if (spinning || now - start < strips[2].stop + 250) frame = requestAnimationFrame(tick);
        else act('reveal');
      }
      frame = requestAnimationFrame(tick);
    }
    let notice = '';
    const button = (action, label) => `<button data-action="${action}">${label}</button>`;
    function lobby(s = api.read()) {
      const odds = api.odds?.() || { boost: 0, payout: 1 };
      const details = (type) => {
        const p = {
          scratch: Math.min(0.24, 0.18 + odds.boost),
          gold: 0.2,
          diamond: 0.2,
          royal: 0.125,
          slot: 0.09 + odds.boost,
          wheel: bet === '18' ? 1 / 18 : 5 / 18,
          map: 0.2 + odds.boost,
        }[type];
        return (type === 'map' ? '首站安全率 ' : '中奖率 ') + (p * 100).toFixed(1) + '%';
      };
      const rows = Object.keys(names)
        .map((type, index) => {
          const ticket = [
            ['shell_ticket', 'shell-ticket.webp'],
            ['lottery_royal_card', 'lottery_royal_card.webp'],
            ['lottery_royal_card', 'lottery_royal_card.webp'],
            ['lottery_royal_card', 'lottery_royal_card.webp'],
            ['wheel_cabinet', 'wheel-cabinet.webp'],
            ['slot_cabinet', 'slot_cabinet.webp'],
            ['lighthouse_sea', 'lighthouse-sea.webp'],
          ][index];
          if (index < 4) {
            const locked = s.playerLv < window.TicketModule.LEVELS[type];
            return `<article class="foil-preview"><img src="${ART.getSrc('foil' + index)}" alt=""><div><b>${names[type]}</b><button class="lb-buy" data-type="${type}" ${locked ? 'disabled' : ''}>${locked ? 'Lv.' + window.TicketModule.LEVELS[type] + ' 开放' : window.TicketModule.PRICES[type] + ' 金币购票'}</button></div><details><summary>${details(type).replace('本票任意有奖组合概率', '中奖率')} · 查看奖项</summary>${rules[type]} 金币倍率 ×${odds.payout.toFixed(2)}</details></article>`;
          }
          return `<article class="lb-ticket lb-ticket-${type}">
            <div class="lb-ticket-art" role="img" aria-label="${names[type]}票样" style="--ticket-art:url('${safeUrl(asset(ticket[0], ticket[1]))}')">

            </div>
            <div class="lb-ticket-info"><div class="lb-ticket-heading"><h3>${names[type]}</h3></div>
              <p>${rules[type]}<br/><small>${details(type)} · 金币结算 ×${odds.payout.toFixed(2)}</small></p>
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
              <button class="lb-buy" data-type="${type}" ${s.playerLv < (window.TicketModule?.LEVELS?.[type] || 1) ? 'disabled' : ''}>${s.playerLv < (window.TicketModule?.LEVELS?.[type] || 1) ? `名店 ${window.TicketModule.LEVELS[type]} 级解锁` : `购票 · ${window.TicketModule?.PRICES?.[type] ?? 10} 金币`}</button>
            </div>
          </article>`;
        })
        .join('');
      const tools = (window.GAME_DATA?.LOTTERY_BOOSTERS || [])
        .map(
          (p) =>
            `<button class="lb-tool" data-tool="${p.id}">${p.name} <small>背包 ${s.propsBag?.[p.id] || 0}</small></button>`,
        )
        .join('');
      return `<header class="lb-marquee"><div><h2>海湾售票处</h2></div><span>幸运值 <b>${s.luck ?? 0}</b> · ${s.tickets} 张票</span></header>
        <details class="desk-drawer"><summary>刮片与幸运道具</summary><div class="lb-tools">${tools}<button class="lb-tool" data-scraper="${(s.scrapers || 0) + 1}">升级刮铲 · ${window.GAME_DATA?.LOTTERY_SCRAPERS?.[(s.scrapers || 0) + 1]?.name || '满级'}</button></div></details>
        <button class="poker-entry" data-poker>♠　${GAME.pokerLabel()}<small>五位电脑顾客 · 三手 ›</small></button><div class="lb-board">${rows}</div>`;
    }
    function wheel(r) {
      const isWin = r.done && (r.coins > 0 || r.gems > 0);
      const marks = Array.from(
        { length: 18 },
        (_, i) =>
          `<i class="${r.done && i + 1 === r.number ? 'win-pocket' : ''}" style="--i:${i}">${i + 1}</i>`,
      ).join('');
      // 已结算状态把滚珠稳稳停在12点钟中奖号码槽内
      const parkedBallStyle = r.done ? 'transform:translate3d(0px, -74px, 0)' : '';
      return `<div class="lb-wheel-wrap">
        ${isWin ? '<div class="lb-win-glow"></div>' : ''}
        <div class="lb-pointer">▼</div>
        <div class="lb-wheel" style="transform:rotate(${r.done ? -(r.number - 1) * 20 : 0}deg)">${marks}<b>✦</b></div>
        <div class="lb-ball-orbit"><span class="lb-ball" style="${parkedBallStyle}"></span></div>
        <output class="lb-current">${r.done ? '🎯 ' + r.number : 1}</output>
      </div>`;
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
      host.querySelectorAll('.lb-actions button').forEach((b) => (b.disabled = true));
      host.querySelector('.voyage-caption').textContent = '正在驶向第 ' + (stage + 1) + ' 座灯塔…';
      ship.classList.add('under-sail');
      const start = performance.now();
      function move(now) {
        const p = Math.min(1, (now - start) / (reduced ? 280 : 2600));
        const t = p * p * (3 - 2 * p),
          u = 1 - t;
        const [x, y] = from.map((v, i) => u * u * v + 2 * u * t * bend[i] + t * t * to[i]);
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
    const tiers = ['scratch', 'gold', 'diamond', 'royal'];
    function printedTicket(r) {
      const index = tiers.indexOf(r.type);
      const symbols = r.symbols
        .map((s, i) => {
          const hit = r.done && r.symbols.some((v, j) => i !== j && s === v);
          return (
            '<i class="' +
            (hit ? 'pair' : '') +
            '"><img src="' +
            ART.getSrc({ 粉贝: 'reef0', 蓝贝: 'reef3', 紫贝: 'reef2', 金贝: 'reef1' }[s]) +
            '" alt="">' +
            s +
            '</i>'
          );
        })
        .join('');
      const film = r.done
        ? ''
        : '<canvas class="scratch-film" width="480" height="200" aria-label="按住滑动刮开三个图案"></canvas>';
      const outcome = r.done
        ? r.coins
          ? '<div class="lb-result paid">' +
            (new Set(r.symbols).size === 1 ? '三枚同色' : '两枚同色') +
            '　<img src="' +
            ART.getSrc('ui_coin') +
            '"> +' +
            r.coins +
            (r.gems ? '　<img src="' + ART.getSrc('ui_gem') + '"> +' + r.gems : '') +
            '</div>'
          : '<div class="lb-result">三枚不同色，本张未中奖</div>'
        : '<div class="foil-track"><span>按住滑动，刮开三处涂层</span><progress max="100" value="0"></progress></div>';
      return (
        '<article class="paper-slip tier-' +
        index +
        '"><img class="ticket-print" alt="" src="' +
        ART.getSrc('foil' + index) +
        '"><header><b>' +
        names[r.type] +
        '</b><small>NO. ' +
        String(r.id).padStart(5, '0') +
        '</small></header><div class="foil-zone"><div class="lb-symbols">' +
        symbols +
        '</div>' +
        film +
        '</div>' +
        outcome +
        '<p>' +
        rules[r.type] +
        '</p></article><div class="lb-actions">' +
        (r.done ? button('close', '返回票亭') : '') +
        '</div>'
      );
    }
    function choiceTicket(r) {
      const route = r.type === 'royal',
        dive = r.type === 'diamond';
      const card = (i, key, label, disabled) =>
        '<button data-action="pick:' +
        i +
        '" ' +
        (disabled ? 'disabled' : '') +
        '><img src="' +
        ART.getSrc(key) +
        '"><b>' +
        label +
        '</b></button>';
      const choices = route
        ? '<div class="moon-path">' +
          [0, 1, 2]
            .map(
              (j) =>
                '<span>' +
                (j < r.picks.length ? (r.picks[j] === r.puzzle[j] ? '✓' : '×') : j + 1) +
                '</span>',
            )
            .join('') +
          '</div>' +
          (r.done ? '' : card(0, 'azure6', '左航道') + card(1, 'azure9', '右航道'))
        : r.puzzle
            .map((win, i) => {
              const chosen = r.picks.includes(i),
                open = r.done || chosen;
              return card(
                i,
                open ? (win ? (dive ? 'shell_6' : 'reef1') : 'reef4') : dive ? 'shell_3' : 'ui_chest',
                chosen ? '已选' : open ? (win ? '宝藏' : '海星') : '第 ' + (i + 1) + ' 处',
                open,
              );
            })
            .join('');
      return (
        '<article class="paper-slip"><img class="ticket-print" src="' +
        ART.getSrc('foil' + tiers.indexOf(r.type)) +
        '"><header><b>' +
        names[r.type] +
        '</b><small>' +
        (route ? '航程 ' + r.picks.length + '/3' : dive ? '潜水 ' + r.picks.length + '/2' : '五选一') +
        '</small></header><p>' +
        rules[r.type] +
        '</p><div class="ticket-options ' +
        r.type +
        '">' +
        choices +
        '</div>' +
        (r.done
          ? '<div class="lb-result ' +
            (r.coins ? 'paid' : '') +
            '">' +
            (r.coins
              ? '金币 +' + r.coins + (r.gems ? ' · 红钻 +' + r.gems : '')
              : route
                ? '走错了航道'
                : '这次遇到了海星') +
            '</div>'
          : '') +
        '</article><div class="lb-actions">' +
        (r.done ? button('close', '返回票亭') : '') +
        '</div>'
      );
    }
    function game(r) {
      if (r.puzzle) return choiceTicket(r);
      if (tiers.includes(r.type)) return printedTicket(r);
      let visual, actions;
      if (r.type === 'wheel') {
        visual = wheel(r);
        actions = button('reveal', '停止开奖');
      } else if (r.type === 'slot') {
        visual = `<div class="lb-slot ${r.done ? 'is-stopped' : 'is-spinning'}"><img src="${safeUrl(asset('slot_cabinet', 'slot_cabinet.webp'))}" alt="海神老虎机"><div class="lb-slot-reels">${(r.symbols || []).map((x) => `<span><img alt="${x}" src="${reelIcon(x)}"></span>`).join('')}</div></div>`;
        actions = button('reveal', '停止开奖');
      } else {
        const port = ports[r.stage];
        visual = `<div class="voyage-scene" aria-label="三座灯塔与启航码头"><div class="voyage-ship" style="left:${port[0]}%;top:${port[1]}%;transform:translate(-50%,-88%) scale(${1 - (82 - port[1]) * 0.006})"><i></i></div></div>
          <p class="voyage-caption">${r.done ? (r.coins ? '寻宝奖励已收下' : '船在近岸触礁，本票寻宝结束') : r.stage ? '已停靠第 ' + r.stage + ' 座灯塔 · ' + r.coins + ' 金币' : '小船已在码头就绪'}</p>
          <p>首站也可能触礁 · 成功停靠后可提前收下</p>`;
        actions =
          button('advance', r.stage ? '继续寻宝' : '点亮第一座灯塔') +
          (r.stage ? button('claim', '收下 ' + r.coins + ' 金币') : '') +
          (api.read().xray ? button('xray', '透视前方') : '');
      }
      const isWin = r.done && (r.coins > 0 || r.gems > 0);
      const result = r.done
        ? `<div class="lb-result${isWin ? ' is-winner' : ''}">${r.type === 'wheel' ? '⚪ 滚珠落袋 ' + r.number + ' 号 · ' : ''}${isWin ? '🎉 恭喜中奖！入账 ' + [r.coins && r.coins + ' 金币', r.gems && r.gems + ' 钻石'].filter(Boolean).join(' + ') : '差一点点，下次好运！'}</div>`
        : '';
      return `<h3>${names[r.type]}${r.type === 'wheel' ? ' · 押' + { small: '小', big: '大', 18: '18' }[r.bet] : ''}</h3><p>${rules[r.type]}</p>${visual}${result}<div class="lb-actions">${r.done ? button('close', '返回票亭') : actions}</div>`;
    }
    function draw() {
      const s = api.read();
      balances(s);
      host.innerHTML = `<section class="lottery-booth ${s.round ? '' : 'ticket-office'}" style="--ticket-window:url('${safeUrl(asset('ticket_window', 'ticket-window.webp'))}');--wheel-cabinet:url('${safeUrl(asset('wheel_cabinet', 'wheel-cabinet.webp'))}');--scratch-ticket:url('${safeUrl(asset('shell_ticket', 'shell-ticket.webp'))}');--lighthouse-sea:url('${safeUrl(asset('lighthouse_sea', 'lighthouse-sea.webp'))}');--sailboat:url('${safeUrl(asset('sailboat', 'sailboat.webp'))}')"><div class="lb-counter"><span>购票机会</span><strong>${s.tickets}</strong><small>服务进度 ${s.progress}/10</small></div>${s.round ? game(s.round) : lobby(s)}<p class="lb-notice" role="status">${notice}</p></section>`;
      if (s.round?.type === 'scratch' && !s.round.done) bindScratch();
    }
    function bindScratch() {
      const canvas = host.querySelector('.scratch-film'),
        ctx = canvas.getContext('2d', { willReadFrequently: true });
      const meter = host.querySelector('.foil-track progress'),
        hint = host.querySelector('.foil-track span');
      let lastSound = 0,
        lastDust = 0,
        owner = null;
      const foil = ctx.createLinearGradient(0, 0, 480, 200);
      ['#9fadaf', '#edf4ee', '#b1bcc1', '#e5ece8'].forEach((color, i) => foil.addColorStop(i / 3, color));
      ctx.fillStyle = foil;
      ctx.fillRect(0, 0, 480, 200);
      for (let i = 0; i < 5400; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.24)' : 'rgba(51,66,75,.12)';
        ctx.fillRect((i * 137.53) % 480, (i * i * 1.31) % 200, 2, 0.8);
      }
      ctx.fillStyle = '#506266';
      ctx.textAlign = 'center';
      ctx.font = 'bold 23px sans-serif';
      for (let i = 0; i < 3; i++) {
        const x = 80 + i * 160;
        ctx.strokeStyle = '#6c788480';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(x, 100, 55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#475d65a0';
        ctx.font = 'italic 42px Georgia';
        ctx.fillText('?', x, 114);
      }
      ctx.setLineDash([]);
      ctx.strokeStyle = '#000';
      ctx.globalCompositeOperation = 'destination-out';
      const paths = (api.read().round.scratchPaths || []).map((p) => p.map((xy) => [...xy]));
      const radius = Math.max(
        16,
        (window.GAME_DATA?.LOTTERY_SCRAPERS?.[api.read().scrapers || 0]?.radius || 16) * 1.25,
      );
      function cutPath(path) {
        if (!path.length) return;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = radius;
        ctx.beginPath();
        ctx.moveTo(path[0][0], path[0][1]);
        for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0], path[i][1]);
        if (path.length === 1) ctx.lineTo(path[0][0] + 0.1, path[0][1]);
        ctx.stroke();
      }
      // Rebuild prior manual strokes after re-opening/reloading the active ticket.
      if (!paths.length && api.read().round.progress > 0) {
        const span = 480 * Math.min(1, api.read().round.progress * 2.1);
        paths.push([
          [0, 100],
          [span, 100],
        ]);
      }
      paths.forEach(cutPath);
      let activePath = null;
      function pointFor(e) {
        const b = canvas.getBoundingClientRect();
        return [((e.clientX - b.left) * 480) / b.width, ((e.clientY - b.top) * 200) / b.height];
      }
      function erase(e) {
        if (!activePath) return;
        const [x, y] = pointFor(e);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = radius;
        ctx.beginPath();
        const previous = activePath[activePath.length - 1];
        ctx.moveTo(previous?.[0] ?? x - 0.1, previous?.[1] ?? y);
        ctx.lineTo(x, y);
        ctx.stroke();
        if (previous && Math.hypot(x - previous[0], y - previous[1]) < 2) return;
        activePath.push([Math.round(x), Math.round(y)]);
        const now = performance.now();
        if (previous && now - lastSound > 75) {
          SFX.playScratchScrape();
          lastSound = now;
        }
        if (!reduced && previous && now - lastDust > 34) {
          lastDust = now;
          for (let i = 0; i < 3; i++) {
            const chip = document.createElement('i');
            chip.className = 'foil-chip';
            chip.style.left = x / 4.8 + '%';
            chip.style.top = y / 2 + '%';
            canvas.parentNode.append(chip);
            const dx = (i - 1) * 14 + Math.sin(now) * 6;
            chip.animate(
              [
                { opacity: 1 },
                { translate: dx + 'px -12px', rotate: '80deg', offset: 0.35 },
                { translate: dx * 1.7 + 'px 24px', opacity: 0, rotate: '240deg' },
              ],
              { duration: 380 + i * 50 },
            ).onfinish = () => chip.remove();
          }
        }
        if (activePath.length % 5 === 0) coverage();
      }
      function coverage() {
        const pixels = ctx.getImageData(0, 0, 480, 200).data,
          counts = [0, 0, 0];
        for (let y = 5; y < 200; y += 10)
          for (let x = 5; x < 480; x += 10)
            if (pixels[(y * 480 + x) * 4 + 3] < 32) counts[Math.floor(x / 160)]++;
        const total = counts.reduce((a, b) => a + b, 0) / 960;
        const done = counts.filter((c) => c >= 80).length;
        meter.value = Math.min(100, (100 * total) / 0.42);
        hint.textContent =
          total === 0
            ? '按住滑动，刮开三处涂层'
            : done < 3
              ? '还有 ' + (3 - done) + ' 处没刮开'
              : '松手查看结果';
        if (done === 3 && total < 0.42) hint.textContent = '再刮开一些';
        return { total, done };
      }
      coverage();
      function commit(e) {
        if (!activePath || e.pointerId !== owner) return;
        paths.push(activePath);
        activePath = null;
        owner = null;
        const { total, done } = coverage();
        api.scratch(total, paths);
        if (total >= 0.42 && done === 3) act('reveal');
      }
      canvas.onpointerdown = (e) => {
        if (owner !== null) return;
        owner = e.pointerId;
        activePath = [];
        canvas.setPointerCapture(e.pointerId);
        erase(e);
      };
      canvas.onpointermove = (e) => {
        if (canvas.hasPointerCapture(e.pointerId)) erase(e);
      };
      canvas.onpointerup = commit;
      canvas.onpointercancel = commit;
    }
    host.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const s = api.read();
      notice = '';
      if (b.dataset.stake) return GAME.openPoker(Number(b.dataset.stake));
      if (b.hasAttribute('data-poker')) {
        if (GAME.pokerLabel() === '继续牌局') return GAME.openPoker();
        const panel = host.querySelector('.buyin');
        if (panel) {
          panel.remove();
          return;
        }
        b.insertAdjacentHTML(
          'afterend',
          '<div class="buyin"><b>每手带入小店金币</b><p>共三手，每手结束退回桌上余额。输光最多损失当手带入额。当前余额 ' +
            s.coins +
            ' 金币。</p>' +
            [300, 1000, 3000]
              .map(
                (n) =>
                  '<button data-stake="' +
                  n +
                  '" ' +
                  (s.coins < n ? 'disabled' : '') +
                  '>' +
                  n +
                  ' 金币</button>',
              )
              .join('') +
            '</div>',
        );
        return;
      }
      if (b.dataset.type) {
        if (!api.buy(b.dataset.type, bet))
          notice = s.tickets < 1 ? '服务满十位顾客后再来购票。' : '请检查金币余额和票面等级。';
      } else if (b.dataset.bet) bet = b.dataset.bet;
      else if (b.dataset.tool) {
        if (!api.useBooster?.(b.dataset.tool)) notice = '背包中没有该道具，或当前票局尚未结束。';
      } else if (b.dataset.scraper) {
        if (!api.buyScraper?.(Number(b.dataset.scraper))) notice = '金币或钻石不足，或请依次升级刮铲。';
      } else if (b.dataset.action === 'xray') {
        if (api.useXray?.()) notice = '透视成功：前方航道已探明，继续探索更安全！';
        else notice = '没有可用的透视放大镜。';
      } else if (b.dataset.action === 'advance') {
        sail(s.round.stage);
        return;
      } else if (b.dataset.action) {
        if (b.dataset.action === 'reveal') cancelAnimationFrame(frame);
        act(b.dataset.action);
        return;
      }
      draw();
      const round = api.read().round;
      if (tiers.includes(round?.type)) {
        host.scrollTop = 0;
        SFX.playPickup();
        if (!reduced)
          host.querySelector('.paper-slip').animate(
            [
              { translate: '0 -36px', rotate: '-4deg', opacity: 0 },
              { translate: '0 5px', rotate: '1deg', offset: 0.74 },
              { translate: '0 0', rotate: '0deg' },
            ],
            { duration: 460, easing: 'ease-out' },
          );
      }
      if (round?.type === 'wheel' && !round.done) spin(round);
      else if (round?.type === 'slot' && !round.done) spinSlot(round);
    };
    draw();
    const pending = api.read().round;
    if (pending?.type === 'wheel' && !pending.done) spin(pending);
    else if (pending?.type === 'slot' && !pending.done) spinSlot(pending);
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
