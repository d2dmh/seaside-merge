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
  function render(host, api) {
    let bet = 'small';
    let frame;
    let active = true;
    const reduced = document.body.classList.contains('eco') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wallet = document.createElement('div');
    wallet.className = 'lb-balances';
    host.parentElement
      .querySelector('.modal-header')
      .insertBefore(wallet, host.parentElement.querySelector('.close-x'));
    const safeUrl = (value) => String(value).replaceAll("'", '%27');
    function balances(s) {
      wallet.innerHTML = ['coins', 'gems']
        .map(
          (key) =>
            `<span data-balance="${key}" aria-label="${key === 'coins' ? '金币' : '钻石'}"><img src="${ART.getSrc(key === 'coins' ? 'ui_coin' : 'ui_gem')}" alt=""><strong>${s[key]}</strong></span>`,
        )
        .join('');
    }
    function finish() {
      draw();
      const { round } = api.read();
      if (round?.done) {
        if (round.coins > 0 || round.gems > 0) SFX.cue('upgrade');
        else SFX.playTap();
        host.querySelector('.lb-actions')?.scrollIntoView({block: 'nearest'});
      } else if (round) {
        SFX.cue('star', round.picks.length || round.stage || 1);
      }
    }
    function act(action) {
      if (api.act(action)) finish();
    }
    const pct = (p) => Number((100 * p).toFixed(2)) + '%';
    const zones = {small: '1–5', big: '14–18', 18: '只选 18'};
    function rules(type, q) {
      const [a,b,c] = q.prizes;
      const bonus = `成功后有 ${pct(q.bonus)} 概率额外获得`;
      return {
        scratch: `两枚相同得 ${a} 金币，三枚相同得 ${b} 金币。三枚金贝另得 1 红钻。`,
        gold: `五选一。找到金贝得 ${a} 金币。${bonus} 1 红钻。`,
        diamond: `六处藏三珠。连中两颗得 ${a} 金币，遇海星结束。`,
        royal: `每站左右各半，连续选对三站得 ${a} 金币。${bonus} 3 红钻。`,
        wheel: `1 至 18 等概率。选中一组得 ${a} 金币，单选 18 命中得 ${b} 金币。`,
        slot: `普通三同得 ${a} 金币，金贝三同得 ${b} 金币和 2 红钻。`,
        map: `三站分别可收 ${a}、${b}、${c} 金币，末站另得 2 红钻。只结最后一站，触礁清零。`,
      }[type];
    }
    function oddsText(type,q) {
      return {
        scratch: `三同 ${pct(q.triple)}，含三金贝 ${pct(q.golden)}。`,
        wheel: '购票时已确定号码，跳过动画不影响结果。',
        slot: `含三金贝 ${pct(q.golden)}。动画不影响结果。`,
        diamond: `第二潜可免费排除一处海星，奖励改为 ${q.prizes[1]} 金币。成功后另得 1 红钻的概率为直接潜 ${pct(q.bonus)}、声呐 ${pct(q.bonus * .8)}。`,
        map: `第二、三段每段安全率 ${pct(q.onward)}。首站后可用放大镜安全通过一段。`,
      }[type] || '';
    }
    function receipt(r, reason) {
      const net = r.coins - (r.price ?? TicketModule.PRICES[r.type]);
      const reward = [r.coins && r.coins + ' 金币', r.gems && r.gems + ' 红钻'].filter(Boolean).join('、');
      return `<div class="lb-result${reward ? ' paid' : ''}" role="status">
        <b>${reason}</b><span>${reward ? '入账 ' + reward + ' · ' : ''}金币净变化 ${net > 0 ? '+' : ''}${net}</span></div>`;
    }
    let unbindScratch, sailing = false, resumeScroll = 0;
    function spin(r) {
      if (reduced) return act('reveal');
      const disk = host.querySelector('.lb-wheel');
      const ball = host.querySelector('.lb-ball');
      const orbit = host.querySelector('.lb-ball-orbit');
      const pointer = host.querySelector('.lb-pointer');
      const readout = host.querySelector('.lb-current');

      const wheelEndDeg = 360 * 3 - (r.number - 1) * 20;
      const ballStartDeg = -90 + 360 * 3;
      const ballEndDeg = -90;

      let lastStep = -1;
      const begin = performance.now();
      const totalMs = 1900;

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
        const totalTicks = Math.floor(easeBall * 3 * 18 + easeWheel * 3 * 18);
        if (totalTicks !== lastStep) {
          readout.textContent = String((step % 18) + 1);
          pointer?.animate([{ transform: 'rotate(-15deg)' }, { transform: 'rotate(0deg)' }], 85);
          if (window.SFX && (totalTicks % 7 === 0)) {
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
      ART.getSrc({ 粉贝: 'reef0', 蓝贝: 'reef3', 紫贝: 'reef2', 金贝: 'reef1' }[x]);
    function spinSlot(r) {
      if (reduced) return act('reveal');
      const reels = [...host.querySelectorAll('.lb-slot-reels span')];
      if (!reels.length || r.done) return;
      const symbols = ['粉贝', '蓝贝', '紫贝', '金贝'];
      const start = performance.now();
      let last = -1;
      const strips = reels.map((el, i) => {
        const n = 8 + i * 2;
        el.innerHTML =
          '<div class="reel-strip">' +
          Array.from(
            { length: n + 2 },
            (_, j) => '<img alt="" src="' + reelIcon(j === n ? r.symbols[i] : symbols[(j + i) % 4]) + '">',
          ).join('') +
          '</div>';
        return { el: el.firstChild, n, stop: reduced ? 180 : 850 + i * 240 };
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
    function lobby(s) {
      const rows = Object.keys(names).map((type,index) => {
        const q = api.quote(type, bet), locked = s.playerLv < TicketModule.LEVELS[type];
        const unavailable = locked || !s.tickets || s.coins < q.price;
        const price = locked ? TicketModule.LEVELS[type] + ' 级开放'
          : s.coins < q.price && s.tickets ? '还差 ' + (q.price - s.coins) + ' 金币'
          : q.price + ' 金币购票';
        const art = index < 4 ? 'foil' + index : {wheel:'wheel_cabinet',slot:'slot_cabinet',map:'lighthouse_sea'}[type];
        const bets = type !== 'wheel' ? '' :
          `<div class="lb-bets" role="group" aria-label="选择范围">${['small','big','18'].map(k=>
             `<button data-bet="${k}" aria-pressed="${bet === k}">${zones[k]}</button>`).join('')}</div>`;
        const rate = type === 'map' ? '首站安全' : type === 'diamond' ? '直接双珠' : '有奖';
        return `<article class="lb-offer lb-ticket-${type}${index < 4 ? ' foil-preview' : ''}">
          <img src="${ART.getSrc(art)}" alt="">
          <div class="lb-offer-info"><b>${names[type]}</b>
            <button class="lb-buy" data-type="${type}" ${unavailable?'disabled':''}>${price}</button>
            <span>${rate} ${pct(q.chance)}</span>
          </div>${bets}
          <details><summary>${summary(type, q)} <em>规则</em></summary>
            <p>${rules(type,q)}${oddsText(type,q)}</p>
          </details></article>`;
      }).join('');
      const tools = GAME_DATA.LOTTERY_BOOSTERS.map((p) => {
        const stock = s.propsBag[p.id] || 0;
        const gain = Math.min(p.luckAdd || 0,100 - s.luck);
        const label = p.xrayAdd ? '首站后可用' : gain > 0 ? '幸运 +' + gain : '幸运已满';
        if (p.xrayAdd) return `<span class="lens-stock">${p.name} ×${stock + (s.propsBag.xray_charges || 0)} · ${label}</span>`;
        return `<button class="lb-tool" data-tool="${p.id}" ${!stock || !gain ? 'disabled' : ''}>${p.name} ×${stock} <small>${label}</small></button>`;
      }).join('');
      const next = GAME_DATA.LOTTERY_SCRAPERS[s.scrapers + 1];
      const scraper = !next ? '<span>刮铲已满级</span>' :
        `<button class="lb-tool" data-scraper="${next.lv}" ${s.coins<next.costCoins || s.gems<next.costGems ? 'disabled':''}>升级${next.name} · ${next.costCoins ? next.costCoins+' 金币':next.costGems+' 红钻'}</button>`;
      const resume = GAME.pokerLabel() === '继续牌局';
      return `<div class="lb-intro">
        <b>购票机会 ${s.tickets} 次</b><span>已接待 ${s.progress}/10 位</span>
        <p>每 10 位客人得 1 次机会。每张耗 1 次和标价金币，可能落空。</p>
        <details class="desk-drawer"><summary>幸运 ${s.luck}/100 · 金币 ×${api.odds().payout.toFixed(2)} <em>道具与刮铲</em></summary>
        <p>奖励已含加成。结算后幸运 −5，刮铲只加宽。</p>
        <div class="lb-tools">${tools}${scraper}</div></details>
      </div>
      <button class="poker-entry" data-poker aria-expanded="false"><b>♠　${GAME.pokerLabel()}</b><small>${resume?'恢复上次进度':'不耗票 · 三手'} ›</small></button>
      <div class="lb-board">${rows}</div>`;
    }
    function summary(type,{prizes:[a,b,c]}) {
      return {
        scratch: `两同 ${a} · 三同 ${b} 金币`,
        gold: `挑中金贝得 ${a} 金币`,
        diamond: `连中两颗得 ${a} 金币`,
        royal: `连过三站得 ${a} 金币`,
        wheel: `选中${bet==='18'?' 18 ':'范围'}得 ${bet==='18'?b:a} 金币`,
        slot: `三同 ${a} · 三金贝 ${b} 金币`,
        map: `三站 ${a} / ${b} / ${c} 金币`,
      }[type];
    }
    function wheel(r) {
      const marks = Array.from(
        { length: 18 },
        (_, i) =>
          `<i class="${r.done && i + 1 === r.number ? 'win-pocket' : ''}" style="--i:${i}">${i + 1}</i>`,
      ).join('');
      // 已结算状态把滚珠稳稳停在12点钟中奖号码槽内
      const parkedBallStyle = r.done ? 'top:15.5%' : '';
      return `<div class="lb-wheel-wrap">

        <div class="lb-pointer">▼</div>
        <div class="lb-wheel" style="transform:rotate(${r.done ? -(r.number - 1) * 20 : 0}deg)">${marks}<b>✦</b></div>
        <div class="lb-ball-orbit"><span class="lb-ball" style="${parkedBallStyle}"></span></div>
        <output class="lb-current">${r.done ? r.number + ' 号' : 1}</output>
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
      // Commit first. Leaving during the crossing resumes the saved outcome.
      if (!api.act('advance')) return;
      if (reduced) return finish();
      sailing = true;
      const ship = host.querySelector('.voyage-ship');
      const from = ports[stage],
        to = ports[stage + 1],
        bend = bends[stage];
      host.querySelectorAll('.lb-actions button').forEach((b) => (b.disabled = true));
      host.querySelector('.voyage-caption').textContent = '正在驶向第 ' + (stage + 1) + ' 座灯塔…';
      ship.classList.add('under-sail');
      const start = performance.now();
      function move(now) {
        if (!active) return;
        const p = Math.min(1, (now - start) / 950);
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
        else { sailing = false; finish(); }
      }
      frame = requestAnimationFrame(move);
    }
    const tiers = ['scratch', 'gold', 'diamond', 'royal'];
    function printedTicket(r) {
      const q = api.quote(r.type, r.bet, r);
      const symbols = r.symbols.map((s,i) => {
        const hit = r.done && r.symbols.some((v, j) => i !== j && s === v);
        return `<i class="${hit?'pair':''}"><img src="${reelIcon(s)}" alt="">${s}</i>`;
      }).join('');
      const distinct = new Set(r.symbols).size;
      const reason = distinct === 3 ? '三枚花色不同' : distinct === 2 ? '两枚相同' : '三枚' + r.symbols[0];
      const film = r.done ? '' : '<canvas class="scratch-film" width="480" height="200" aria-label="滑动刮开三块涂层，也可以点下方按钮"></canvas>';
      const outcome = r.done ? receipt(r,reason) : `<div class="foil-track"><span></span><progress aria-label="刮开进度" max="100" value="0"></progress></div>
        <div class="scrape-line">${['左','中','右'].map((t,i)=>`<button data-scrape="${i}">刮${t}边</button>`).join('')}</div>`;
      return `<article class="paper-slip"><img class="ticket-print" alt="" src="${ART.getSrc('foil'+tiers.indexOf(r.type))}">
        <header><b>${names[r.type]}</b><small>${r.done?'已结算':'可滑动或点按'}</small></header>
        <div class="foil-zone"><div class="lb-symbols" aria-hidden="${!r.done}">${symbols}</div>${film}</div>
        ${outcome}<p>${r.type==='scratch'?rules('scratch',q):'旧版刮票，仍按原票面结算。'}</p>
        </article>${r.done ? '<div class="lb-actions">'+button('close','返回票亭')+'</div>':''}`;
    }
    function choiceTicket(r) {
      const route = r.type==='royal', dive = r.type==='diamond', probed = r.excluded != null;
      const q = api.quote(r.type,r.bet,r);
      const selected = r.picks.length, correct = route
        ? r.picks.filter((v,i)=>r.puzzle[i]===v).length
        : r.picks.filter((i)=>r.puzzle[i]).length;
      const card = (i, key, label, open = false, chosen = false) =>
        `<button data-action="pick:${i}" ${open?'disabled':''} class="${chosen?'chosen':''}"><img alt="" src="${ART.getSrc(key)}"><b>${label}</b></button>`;
      const choices = route
        ? `<div class="moon-path">${r.puzzle.map((v,j)=>{
              const seen = j < selected;
              const symbol = seen ? (r.picks[j]===v?'✓':'×') : j+1;
              return `<span class="${seen?'seen':''}">${symbol}${seen?(r.picks[j]?'右':'左'):''}</span>`;
            }).join('')}</div>`+(r.done?'':card(0,'azure9','← 左航道') + card(1,'azure9','右航道 →'))
        : r.puzzle.map((win,i)=>{
            const chosen = r.picks.includes(i), excluded = r.excluded === i;
            const open = r.done || chosen || excluded;
            const label = excluded ? '已排除' : !open ? '第 '+(i+1)+' 处' :
              (chosen?'✓ ':'') + (win ? (dive?'珍珠':'金贝'):'海星');
            return card(i, open ? (win ? (dive?'shell_6':'reef1'):'reef4') : dive?'shell_3':'ui_chest',label,open,chosen);
          }).join('');
      let note = rules(r.type,q);
      if (route && !r.done) note = `左右各半，再对 ${3-selected} 次得 ${q.prizes[0]} 金币`;
      if (dive && selected && !r.done) {
        note = probed
          ? `剩 4 处藏 2 珠。选中得 ${q.prizes[1]} 金币`
          : `剩 5 处藏 2 珠。选中得 ${q.prizes[0]} 金币`;
      }
      const sonar = dive && selected && !r.done && !probed
        ? `<div class="lb-sonar"><span>直接潜 40% · 用声呐 50%</span>
          ${button('sonar','用声呐排除 1 处 · 奖励 '+q.prizes[1]+' 金币')}
          <small>命中后额外得 1 红钻的概率　${pct(q.bonus)} → ${pct(q.bonus*.8)}</small></div>` : '';
      const reason = r.coins ? (route?'三站全部通过':dive?'两颗珍珠集齐':'找到了金贝') :
        route ? '第 '+selected+' 站选错，正确方向是'+(r.puzzle[selected-1]?'右':'左') :
        dive ? '第 '+selected+' 潜遇到海星' : '选中海星，金贝在第 '+(r.puzzle.indexOf(1)+1)+' 处';
      const stage = route?'通过 '+correct+'/3':dive?'珍珠 '+correct+'/2':'五选一';
      return `<article class="paper-slip">
        <img class="ticket-print" alt="" src="${ART.getSrc('foil'+tiers.indexOf(r.type))}">
        <header><b>${names[r.type]}</b><small>${stage}</small></header>
        ${r.done?'':'<p role="status">'+note+'</p>'}
        <div class="ticket-options ${r.type}">${choices}</div>${sonar}${r.done?receipt(r,reason):''}</article>
        ${r.done?'<div class="lb-actions">'+button('close','返回票亭')+'</div>':''}`;
    }
    function voyage(r,q) {
      const s = api.read(), port = ports[r.stage], safe = r.xrayArmed;
      const chance = safe ? 1 : r.stage ? q.onward : q.map;
      const canUse = s.xray && !safe && r.stage>0 && r.stage<3;
      const caption = r.done ? r.coins ? '已停靠第 '+r.stage+' 站' : '前往第 '+(r.stage+1)+' 站时触礁' :
        safe ? '下一段安全。现在收下可退放大镜。' :
        r.stage ? `下一段安全率 ${pct(chance)}，触礁清零` :
          `首站安全率 ${pct(chance)}`;
      return `<div class="voyage-scene" aria-label="灯塔航线">
        <div class="voyage-ship" style="left:${port[0]}%;top:${port[1]}%;transform:translate(-50%,-88%) scale(${1-(82-port[1])*.006})"><i></i></div></div>
        <div class="voyage-stops">${q.prizes.map((n,i)=>
          `<div class="${i<r.stage?'visited':''}"><small>${i<r.stage?'✓ ':''}第 ${i+1} 站</small>${n} 金币${i===2?' + 2 红钻':''}</div>`).join('')}</div>
        ${r.done ? receipt(r,caption) : `<p class="voyage-caption" role="status">${caption}</p>`}
        <div class="lb-actions">${r.done?button('close','返回票亭'):
          (r.stage?button('claim','收下 '+q.prizes[r.stage-1]+' 金币'):'')+
          (r.stage<3?button('advance',r.stage?'驶向第 '+(r.stage+1)+' 站':'启航至第一站'):'')+
          (canUse?button('xray','用 1 个放大镜 · 保护下一段'):'')}</div>`;
    }
    function game(r) {
      if (r.puzzle) return choiceTicket(r);
      if (tiers.includes(r.type)) return printedTicket(r);
      const q = api.quote(r.type,r.bet,r);
      if(r.type==='map') return `<h3>${names.map}</h3>${voyage(r,q)}`;
      const spinWheel = r.type==='wheel';
      const visual = spinWheel ? wheel(r) :
        `<div class="lb-slot ${r.done?'is-stopped':'is-spinning'}"><img src="${ART.getSrc('slot_cabinet')}" alt="海神老虎机"><div class="lb-slot-reels">${r.symbols.map(x=>`<span>${r.done?'<img alt="'+x+'" src="'+reelIcon(x)+'">':''}</span>`).join('')}</div></div>`;
      const reason = spinWheel ? `落在 ${r.number} 号 · ${r.coins?'命中':'未命中'}` :
        r.symbols.join(' · ')+(r.coins?' · 三同':' · 未集齐三同');
      const header = names[r.type]+(spinWheel?' · '+zones[r.bet]:'');
      return `<h3>${header}</h3><p>${rules(r.type,q)}</p>${visual}
        ${r.done ? receipt(r,reason) : '<p>结果已确定，跳过动画不影响奖励。</p>'}
        <div class="lb-actions">${r.done?button('close','返回票亭'):button('reveal','直接看结果')}</div>`;
    }
    function draw() {
      unbindScratch?.();
      unbindScratch = null;
      const s = api.read(), r = s.round;
      balances(s);
      const bg = { 'ticket-window':'ticket_window', 'wheel-cabinet':'wheel_cabinet',
        'lighthouse-sea':'lighthouse_sea', sailboat:'sailboat' };
      const styles = Object.entries(bg).map(([key,file])=>`--${key}:url('${safeUrl(ART.getSrc(file))}')`).join(';');
      const top = r ? `<div class="lb-counter">本票已用 1 次机会 · ${r.price} 金币</div>` : '';
      host.innerHTML = `<section class="lottery-booth ${r?'round-'+r.type:'ticket-office'}" style="${styles}">
        ${top}${notice?'<p class="lb-notice" role="status">'+notice+'</p>':''}${r?game(r):lobby(s)}</section>`;
      if (host.querySelector('.scratch-film')) bindScratch();
      if (r?.puzzle && r.type==='royal' && !r.done && r.picks.length) {
        const options = [...host.querySelectorAll('.ticket-options button')];
        options.forEach(b=>b.disabled=true);
        setTimeout(()=>{if(active) options.forEach(b=>b.disabled=false);},260);
      }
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
        36,
        (window.GAME_DATA?.LOTTERY_SCRAPERS?.[api.read().scrapers || 0]?.radius || 16) * 2,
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
        const [x,y] = pointFor(e).map((n,i)=>Math.max(0,Math.min(i ? 200 : 480,n)));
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
      const taps = [...host.querySelectorAll('[data-scrape]')];
      function coverage() {
        const pixels = ctx.getImageData(0,0,480,200).data, counts = [0,0,0];
        for (let y=5;y<200;y+=10) for(let x=5;x<480;x+=10)
          if(pixels[(y*480+x)*4+3]<32) counts[Math.floor(x/160)]++;
        const total=counts.reduce((a,b)=>a+b,0)/960;
        const done=counts.filter(n=>n>=80).length;
        const progress=.7*Math.min(1,total/.42)+.3*Math.min(1,...counts.map(n=>n/80));
        meter.value=100*progress;
        hint.textContent=done===3 && total>=.42?'松手查看结果':'已刮 '+done+'/3 处 · 进度 '+Math.floor(100*progress)+'%';
        taps.forEach((b,i)=>{
          b.textContent = (counts[i] >= 135 ? '✓ ' : '刮') + ['左侧','中间','右侧'][i];
          b.disabled=counts[i]>=135;
        });
        return {total,done,counts};
      }
      coverage();
      function saveStroke() {
        const {total,done}=coverage();
        if(total>=.42 && done===3) act('reveal');
        else api.scratch(total,paths);
      }
      function commit(e) {
        if (!activePath || (e && owner!==e.pointerId)) return;
        if(activePath.length) paths.push(activePath);
        activePath=null;
        owner=null;
        saveStroke();
      }
      taps.forEach((b,i)=>b.onclick=()=>{
        if(!active || owner!==null || !host.contains(b))return;
        // Taps sweep a fresh horizontal strip, with the same width as the equipped tool.
        const a=ctx.getImageData(i*160,0,160,200).data;
        let best=0, lane=100;
        for(const y of [100,60,140,20,180,80,120,40,160]) {
          let sum=0;
          for(let j=Math.max(0,y-Math.floor(radius/2));j<Math.min(200,y+radius/2);j+=4)
            for(let x=3;x<160;x+=6)sum+=a[(j*160+x)*4+3];
          if(sum>best){best=sum; lane=y;}
        }
        const path=[[i*160+8,lane],[i*160+152,lane]];
        paths.push(path);
        cutPath(path);
        SFX.playScratchScrape();
        saveStroke();
      });
      canvas.onpointerdown = (e) => {
        if (owner!==null) return;
        owner=e.pointerId;
        activePath=[];
        canvas.setPointerCapture(owner);
        erase(e);
      };
      canvas.onpointermove=(e)=>{ if(owner===e.pointerId) erase(e); };
      canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=commit;
      const flush=()=>commit();
      window.addEventListener('pagehide',flush);
      unbindScratch=()=>{
        window.removeEventListener('pagehide',flush);
        if(activePath?.length) {
          paths.push(activePath);
          activePath=null;
          api.scratch(coverage().total,paths);
        }
      };
    }
    host.onclick = (e) => {
      const b = e.target.closest('button');
      if (!active || !b || b.disabled || !host.contains(b) || sailing || b.hasAttribute('data-scrape')) return;
      const s = api.read();
      notice = '';
      if (b.dataset.stake) return GAME.openPoker(Number(b.dataset.stake));
      if (b.hasAttribute('data-poker')) {
        if (GAME.pokerLabel() === '继续牌局') return GAME.openPoker();
        const panel = host.querySelector('.buyin');
        b.setAttribute('aria-expanded', String(!panel));
        if (panel) return panel.remove();
        b.insertAdjacentHTML('afterend', `<div class="buyin"><b>选择每手带入的金币</b>
          <p>和五位电脑顾客同桌，每次开手扣除所选金币，结束退回桌上余额。每手最多损失全部带入，三手各自确认。离桌会保留进度。</p>
          ${[300,1000,3000].map(n=>`<button data-stake="${n}" ${s.coins<n?'disabled':''}>${n} 金币</button>`).join('')}
          ${s.coins<300 ? '<p>当前金币不足 300。</p>':''}</div>`);
        host.querySelector('.buyin').scrollIntoView({block:'nearest'});
        return;
      }
      if (b.dataset.type) {
        resumeScroll = host.scrollTop;
        if (!api.buy(b.dataset.type,bet)) return;
        host.scrollTop = 0;
        draw();
        host.scrollTop = 0;
        SFX.playPickup();
        const r = api.read().round;
        if (r.type==='wheel') spin(r);
        else if (r.type==='slot') spinSlot(r);
        return;
      }
      if (b.dataset.bet) {
        bet=b.dataset.bet;
        const offset=host.scrollTop;
        const open=b.closest('article').querySelector('details').open;
        draw();
        host.querySelector('.lb-ticket-wheel details').open=open;
        host.scrollTop=offset;
        return;
      }
      if (b.dataset.tool || b.dataset.scraper) {
        const ok = b.dataset.tool ? api.useBooster(b.dataset.tool) : api.buyScraper(+b.dataset.scraper);
        notice = !ok ? '未使用，请检查余额和背包。' : b.dataset.tool ? '幸运值已更新，票面奖励已同步。' : '刮铲已升级。';
        draw();
        host.querySelector('.desk-drawer').open=true;
        host.scrollTop=0;
        return;
      }
      const action=b.dataset.action;
      if (action==='xray') {
        if(api.useXray()) { draw(); SFX.playTap(); }
        return;
      }
      if(action==='advance') return sail(s.round.stage);
      if(action==='reveal') cancelAnimationFrame(frame);
      act(action);
      if(action==='close') host.scrollTop=resumeScroll;
    };
    draw();
    host.scrollTop = 0;
    const pending = api.read().round;
    if (pending?.type === 'wheel' && !pending.done) spin(pending);
    else if (pending?.type === 'slot' && !pending.done) spinSlot(pending);
    return () => {
      active = false;
      unbindScratch?.();
      cancelAnimationFrame(frame);
      wallet.remove();
      host.onclick = null;
      host.replaceChildren();
    };
  }
  return { render };
})();
