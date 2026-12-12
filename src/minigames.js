// 海滨假日集市 · 三款触屏街机小游戏
window.MINIGAMES = (() => {
  let rafId = 0;
  let cleanupFn = null;
  let timers = new Set();
  const COOLDOWN_MS = 60_000;
  const COOLDOWN_KEY = 'arcadeMinigameCooldownUntil';
  const cooldownUntil = () => {
    try { return Math.max(0, Number(localStorage.getItem(COOLDOWN_KEY)) || 0); }
    catch (_) { return 0; }
  };
  const remainingCooldown = () => Math.max(0, cooldownUntil() - Date.now());
  const setCooldown = () => {
    try { localStorage.setItem(COOLDOWN_KEY, String(Date.now() + COOLDOWN_MS)); }
    catch (_) {}
  };
  let cooldownTicker = 0;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const levels = () =>
    window.GAME && window.GAME.getMiniLevels ? window.GAME.getMiniLevels() : {};
  const play = (name, ...args) => {
    try {
      if (window.SFX && SFX[name]) SFX[name](...args);
    } catch (_) {}
  };
  const imageCache = new Map();
  let playing=false;
  window.addEventListener('pagehide',()=>{if(playing)setCooldown()});
  function drawSprite(ctx, key, x, y, w, h) {
    const src = window.ART && ART.getSrc ? ART.getSrc(key) : '';
    if (!src) return false;
    let img = imageCache.get(key);
    if (!img) {
      img = new Image();
      img.src = src;
      imageCache.set(key, img);
    }
    if (img.complete && img.naturalWidth) {
      ctx.drawImage(img, x, y, w, h);
      return true;
    }
    return false;
  }

  function later(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  }
  function stopActive() {
    if(playing)setCooldown();
    playing=false;
    clearTimeout(cooldownTicker);cooldownTicker=0;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    timers.forEach(clearTimeout);
    timers.clear();
    if (cleanupFn) cleanupFn();
    cleanupFn = null;
  }
  function stage(title, game, level, rewardLabel, goal, sub, controls) {
    stopActive();
    playing=true;
    $('arcade-modal-title').textContent =
      `${game.name}　·　第 ${level} 关`;
    $('arcade-modal-body').innerHTML = `
      <section class="arcade-game" id="minigame-stage" data-score="${game.key}">
        <div class="arcade-hud"><div><span class="arcade-kicker">${goal}</span><b id="mg-stat">${sub}</b></div><span class="arcade-reward" id="mg-reward">${typeof rewardLabel === 'number' ? `⚡ +${rewardLabel}` : rewardLabel}</span></div>
        <div class="arcade-canvas-wrap" id="mg-canvas-wrap"><canvas id="arcade-canvas" width="390" height="620" aria-label="${game.name}"></canvas><div class="arcade-toast" id="mg-toast"></div></div>
        <div class="arcade-controls">${controls}<button class="arcade-exit" id="mg-lobby">‹ 大厅</button></div>
        <div class="arcade-hint">${title}</div>
      </section>`;
    const canvas = $('arcade-canvas');
    const density = Math.min(document.body.classList.contains('eco')?1:1.65, window.devicePixelRatio || 1);
    canvas.width = Math.round(390*density);
    canvas.height = Math.round(620*density);
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width/390, canvas.height/620);
    const wrap = $('mg-canvas-wrap');
    const stat = $('mg-stat');
    const rewardEl = $('mg-reward');
    let finished = false;
    const setReward = (txt) => {
      if (rewardEl&&rewardEl.textContent!==txt) rewardEl.textContent = txt;
    };
    const toast = (msg) => {
      const el = $('mg-toast');
      if (el) {
        el.textContent = msg;
        el.classList.add('show');
        later(() => el && el.classList.remove('show'), 900);
      }
    };
    $('mg-lobby').onclick = () => renderLobby(levels());
    return {
      canvas,
      ctx,
      wrap,
      stat,
      setReward,
      toast,
      done: () => finished,
      finish: (win, text, earned, key, next, record = 0, stats={}) => {
        const previousBest=GAME.bestScore(key);
        if (finished) return;
        finished = true;
        let finalEarned = earned;
        if (window.GAME && GAME.grantStaminaFromMinigame) {
          const granted = GAME.grantStaminaFromMinigame(key, earned, win, Number(record) || 0);
          if (typeof granted === 'number') finalEarned = granted;
        }
        stopActive();
        const [bg,icon,heading,unit]={
         flight:['landing',0,win?'凯旋归港':stats.manualExit?'平安返航':'飞行日志','秒'],
         bubble:['tide_scene',1,win?'满载而归':'潮汐小记','分'],
         pets:['pet_scene',2,win?'默契满分':'萌宠小聚','组'],
         memory:['lagoon',1,'珍珠手记','轮'],
         catch:['meadow',3,'果篮满满','分'],
         water:['grill_scene',3,'开饭啦','连击']
        }[key];
        const best=record>previousBest;
        const stage=$('arcade-modal-body');
        stage.innerHTML='<section class="souvenir" style="background-image:url('+ART.getSrc(bg)+')"><div class="postcard"><img class="award" src="'+ART.getSrc('award'+icon)+'"><h2>'+heading+'</h2>'+
          '<p>'+(key==='flight'?'飞行 '+record+' 秒　·　击落 '+stats.kills+' 架':text)+'</p>'+
          '<div class="payout"><img src="'+ART.getSrc('ui_bolt')+'"><b>+0</b> 体力'+(best?'<img src="'+ART.getSrc('ui_coin')+'"><strong>+25</strong>':'')+'</div>'+
          '<small>'+(best?'刷新纪录！':'个人最佳 ')+Math.max(previousBest,record)+' '+unit+(finalEarned>earned?'　含加成 +'+(finalEarned-earned):'')+'</small>'+
          '<footer><button data-back>回小店</button><button data-again>'+(win?'下一关':'再来一局')+'</button></footer></div></section>';
        const counter=stage.querySelector('.payout b'),startTime=performance.now();
        function count(t){
         const u=Math.min(1,(t-startTime)/850);counter.textContent='+'+Math.round(finalEarned*(1-(1-u)**3));
         if(u<1)rafId=requestAnimationFrame(count)
        }
        rafId=requestAnimationFrame(count);
        stage.querySelector('[data-back]').onclick=GAME.closeAllModals;
        const again=stage.querySelector('[data-again]');

        function updateCooldownUI(){
          const ms=remainingCooldown(),secs=Math.ceil(ms/1000);
          again.disabled=ms>0;
          again.textContent=ms>0?`冷却中 ${secs} 秒`:(win?'下一关':'再来一局');

          if(ms>0)cooldownTicker=setTimeout(updateCooldownUI,Math.min(1000,ms));
          else cooldownTicker=0;
        }
        updateCooldownUI();
        again.onclick=()=>{if(remainingCooldown()>0)return;start(key,levels()[key]||next);};
      },
    };
  }
  const GAMES = [
    {
      key: 'bubble',
      name: '潮汐赶海',
      icon: '🦀',
      color: 'sea',
      desc: '深竹篓抢滩拾贝，拿的海货越多体力奖励越多，浪来前冲上岸结算！',
      cta: '多捡多得',
      reward: (l) => 24 + Math.min(16, (l - 1) * 2),
    },
    {
      key: 'pets',
      name: '萌宠对对碰',
      icon: '🐾',
      color: 'paw',
      desc: '滑动萌宠三消与四连十字闪电，消除组数越多体力越多，随时可结算！',
      cta: '随时结算',
      reward: (l) => 24 + Math.min(16, (l - 1) * 2),
    },
    {
      key: 'flight',
      name: '海隼突击',
      icon: '✈',
      color: 'sun',
      desc: '无尽生存弹幕空战，坚持时间越久体力越高，周期旗舰不断升级！',
      cta: '越久越高',
      reward: (l) => 28 + Math.min(18, (l - 1) * 2),
    },
    {
      key: 'water',
      name: '炭火烤串',
      icon: '🍢',
      color: 'fire',
      desc: '盯住火候翻面，把不同食材烤到恰好上桌。',
      cta: null,
      reward: (l) => 20 + Math.min(12, (l - 1) * 2),
    },
    {key:'memory',name:'珍珠记忆',icon:'✧',desc:'记住贝壳闪烁的顺序，逐一复现',cta:'顺序挑战',gate:[2,90],reward:()=>0},
    {key:'catch',name:'海湾接果子',icon:'✧',desc:'左右拖动果篮，接住水果、避开海星',cta:'连击加分',gate:[4,180],reward:()=>0},
  ];
  function renderLobby(lv = levels()) {
    stopActive();

    $('arcade-modal-title').textContent = '海滨游乐场';
    const scenes={memory:['lagoon','shell_10','轮'],catch:['meadow','tide_basket','分'],bubble:['tide_scene','award1','分'],pets:['pet_scene','award2','组'],flight:['landing','award0','秒'],water:['grill_scene','award3','连击']};
    $('arcade-modal-body').innerHTML=`<section class="pier" style="background-image:url('${ART.getSrc('pier')}')">
      <div class="booths">
      <button id="btn-lottery"><img src="${ART.getSrc('slot_cabinet')}"><span><b>幸运票亭</b><small>刮刮乐 · 轮盘 · 寻宝 · 老虎机</small></span><em>${GAME.ticketLabel()} ›</em></button>
      <div class="mg-lobby-cooldown" id="mg-lobby-cooldown" role="status" aria-live="polite" style="grid-column:1/-1;text-align:center;color:#fff4cd;font-weight:900;text-shadow:0 1px 4px #4a241a"></div>
      ${GAMES.map(g=>{
        const [scene,mark,unit]=scenes[g.key],best=GAME.bestScore(g.key),locked=g.gate&&!GAME.gameUnlocked(g.key);
        return `<button class="stall" data-game="${g.key}" style="background-image:url('${ART.getSrc(scene)}')" title="${g.desc}">
        <small>${locked?'Lv.'+g.gate[0]+' 开放':'第 '+(lv[g.key]||1)+' 关'}</small><img src="${ART.getSrc(mark)}"><span><b>${g.name}</b><em>${locked?g.gate[1]+' 金币解锁':best?'最佳 '+best+' '+unit:g.cta||'完美翻面'} ›</em></span></button>`
      }).join('')}</div></section>`;
    GAME.sceneLife(document.querySelector('.pier'));
    $('btn-lottery').onclick=GAME.openTickets;
    $('arcade-modal-body')
      .querySelectorAll('[data-game]')
      .forEach(
        (el) =>
          (el.onclick = () => { if(remainingCooldown()>0)return; start(el.dataset.game, lv[el.dataset.game] || 1); }),
      );
    const lobbyNotice=$('mg-lobby-cooldown');
    function updateLobbyCooldown(){
      const ms=remainingCooldown(),secs=Math.ceil(ms/1000);
      $('arcade-modal-body').querySelectorAll('[data-game]').forEach(el=>{el.disabled=ms>0;});
      if(lobbyNotice)lobbyNotice.textContent=ms>0?`休息 ${secs} 秒再玩吧，去看看菜地？`:'';
      if(ms>0)cooldownTicker=setTimeout(updateLobbyCooldown,Math.min(1000,ms));
      else cooldownTicker=0;
    }
    updateLobbyCooldown();
  }
  function point(canvas, e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * 390) / r.width,
      y: ((e.clientY - r.top) * 620) / r.height,
    };
  }
  function rounded(ctx, x, y, w, h, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  function bg(ctx, c1, c2) {
    const g = ctx.createLinearGradient(0, 0, 0, 620);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 390, 620);
  }
  /* SEASIDE_GAMES */
  function start(key, level) {
    if(remainingCooldown()>0){renderLobby(levels());return;}
    const game = GAMES.find((x) => x.key === key) || GAMES[0];
    if(game.gate&&!GAME.gameUnlocked(key)){
      GAME.unlockGame(key,...game.gate);renderLobby();return;
    }
    $('toast-box').replaceChildren();
    if(key==='memory')return memoryGame(level,game);
    if(key==='catch')return catchGame(level,game);
    const reward = game.reward(level);
    if (key === 'bubble') tide(level, game, reward);
    else if (key === 'pets') petMatch(level, game, reward);
    else if (key === 'water') grill(level, game, reward);
    else {
      const arena = stage(
        '拖动战机躲避弹幕 · 坚持越久奖励越高，周期旗舰持续升级！',
        game,
        level,
        '⚡ +0',
        '海隼突击',
        '准备起飞',
        `<button class="arcade-action" id="flight-cashout">🪂 随时返航结算 (⚡ +0)</button>`,
      );
      cleanupFn = window.startFlight(arena, level, reward, drawSprite);
    }
  }

  // 潮汐赶海（深竹篓多捡多得版）：拿的海货越多体力奖励越高，赶在巨浪吞没前退回底排岸边随时结算！
  function tide(level, game) {
    const s = stage(
      '深海金贝(+4)青蟹(+3)分值高，捡得越多体力越多，浪来前退回底排岸边结算！',
      game,
      level,
      '⚡ +0',
      '多捡多得 · 赶海抢滩',
      '滑动浅滩拾贝',
      `<button class="arcade-action" id="tide-return">⛵ 上岸结算 (⚡ +0)</button>`,
    );
    const { canvas, ctx, stat, setReward, finish, toast } = s,
      cols = 5,
      rows = 6,
      size = 62,
      ox = 40,
      oy = 136;

    // 进阶参考线（达到后可解锁下一关 + 额外满篓奖，上不封顶：拿得越多体力越高！）
    const passGoal = 27 + Math.min(15, (level - 1) * 2);
    const tideMax = Math.max(19, 24 - (level - 1) * 0.45);

    let time = tideMax,
      cargo = 0,
      steps = 0,
      pos = { r: 5, c: 2 },
      running = true,
      last = performance.now(),
      warnedFlood = false,
      notifiedPass = false,
      combo = 0,
      comboUntil = 0;

    function calcTideStamina(c) {
      if (c <= 0) return 0;
      const perUnit = 1.35 + Math.min(0.55, (level - 1) * 0.08);
      const fullBonus = c >= passGoal ? 6 : 0;
      return Math.max(2, Math.round(c * perUnit) + fullBonus);
    }

    // 铺满丰盛分层海货（总价值约 38~46 分，越往深海大货越多，贪心多捡奖励翻倍！）
    const loot = Array.from({ length: rows }, () => Array(cols).fill(null));
    const candidates = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < cols; c++) {
        if (r === 4 && c === 2) continue;
        candidates.push([r, c]);
      }
    }
    const leftGold = Math.random() < 0.5;
    loot[0][leftGold ? 0 : 4] = { sp: 'shell_10', val: 4, tag: '皇冠金贝+4', gold: true };
    loot[0][2] = { sp: 'shell_10', val: 4, tag: '皇冠金贝+4', gold: true };
    loot[0][leftGold ? 4 : 0] = { sp: 'build7', val: 3, tag: '黄金蟹+3', crab: true };
    loot[1][1] = { sp: 'seafood_6', val: 3, tag: '大青蟹+3', crab: true };
    loot[1][3] = { sp: 'seafood_6', val: 3, tag: '大青蟹+3', crab: true };

    loot[2][0] = { sp: 'build8', val: 5, tag: '珍珠+5', pearl: true };
    loot[3][4] = { sp: 'build6', val: -1, tag: '海滩垃圾-1', trash: true };
    loot[4][2] = { sp: 'shell_2', val: 1, tag: '+1' };

    let totalVal = 18;
    const maxSpawnVal = 38 + Math.min(10, (level - 1) * 2);
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    for (const [r, c] of candidates) {
      if (totalVal >= maxSpawnVal) break;
      if (loot[r][c]) continue;
      if (r <= 1) {
        loot[r][c] = Math.random() < 0.5
          ? { sp: 'seafood_2', val: 2, tag: '海虾+2' }
          : { sp: 'shell_5', val: 2, tag: '彩螺+2' };
        totalVal += 2;
      } else if (r <= 3) {
        const two = Math.random() < 0.55;
        loot[r][c] = two
          ? { sp: 'shell_5', val: 2, tag: '彩螺+2' }
          : { sp: 'shell_3', val: 1, tag: '+1' };
        totalVal += two ? 2 : 1;
      } else {
        loot[r][c] = { sp: 'shell_2', val: 1, tag: '+1' };
        totalVal += 1;
      }
    }

    const retBtn = $('tide-return');
    function syncHud() {
      const curStam = calcTideStamina(cargo);
      setReward(`⚡ +${curStam}`);
      stat.textContent = `已捡 ${cargo}/${passGoal} 份海货 · 剩余 ${Math.max(0, time).toFixed(1)}s`;
      if (retBtn) {
        retBtn.textContent = pos.r === rows - 1
          ? `上岸结算`
          : `回到底排上岸`;
      }
    }

    let lastTideTick=-1;
    let basketX = pos.c,
      basketY = pos.r,
      drawTime = performance.now(),
      pickup = null,
      washedCount = 0;

    function getTideFront(now) {
      const progress = clamp(1 - time / tideMax, 0, 1.05);
      // 海浪从最顶排(oy-10)一路推进淹没到第5排岸边(oy + 5.1*size)，带真实潮涌呼吸波动！
      const surge = 14 * Math.sin(now / 620) + 6 * Math.sin(now / 260);
      return oy - 12 + progress * (rows * size - 22) + surge;
    }

    function draw() {
      const now = performance.now();
      drawSprite(ctx, 'tide_scene', 0, 0, 390, 620);
      const front = getTideFront(now);

      // 冲刷走已被深水完全吞没太久的海货（制造必须抢先下海的紧迫感！）
      for (let r = 0; r < 5; r++) {
        const cellCenterY = oy + r * size + size * 0.5;
        if (front - cellCenterY > 56) {
          for (let c = 0; c < cols; c++) {
            if (loot[r][c]) {
              loot[r][c] = null;
              washedCount++;
              if (washedCount === 1) toast('🌊 深滩海货正被潮水卷走，抓紧！');
            }
          }
        }
      }

      // 绘制5x6滩涂格与岸边安全撤离带
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = ox + c * size,
            y = oy + r * size;
          const cellY = y + size * 0.5;
          const flooded = cellY < front - 4;
          const dangerSoon = !flooded && cellY < front + 48;

          let cellBg = (r + c) % 2 ? 'rgba(222,246,219,.11)' : 'rgba(255,255,255,.07)';
          if (r === rows - 1) {
            cellBg = cargo > 0
              ? `rgba(126, 244, 132, ${0.28 + 0.14 * Math.sin(now / 180)})`
              : 'rgba(255, 232, 166, 0.16)';
          } else if (dangerSoon) {
            cellBg = `rgba(255, 196, 102, ${0.14 + 0.1 * Math.sin(now / 160)})`;
          }

          rounded(ctx, x + 2, y + 2, size - 5, size - 5, r === rows - 1 ? 14 : 18, cellBg);

          const item = loot[r][c];
          if (item) {
            if (item.gold || item.crab || item.pearl || item.trash) {
              ctx.save();
              ctx.beginPath();
              ctx.arc(x + 29, y + 29, 21, 0, Math.PI * 2);
              ctx.fillStyle = item.gold ? 'rgba(255, 218, 75, 0.34)' : item.pearl ? 'rgba(171, 224, 255, 0.36)' : item.trash ? 'rgba(90, 88, 82, 0.45)' : 'rgba(255, 120, 82, 0.28)';
              ctx.fill();
              ctx.restore();
            }
            drawSprite(ctx, item.sp, x + 7 + thepulse(dangerSoon, now), y + 5, 44, 44);
            // 分值角标
            if (item.val >= 2) {
              rounded(ctx, x + 33, y + 38, 22, 15, 7, item.gold ? '#d97706' : '#0f5257');
              ctx.fillStyle = '#fff9db';
              ctx.font = 'bold 10px system-ui';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(`+${item.val}`, x + 44, y + 45.5);
            }
          }
        }
      }

      // 底排安全岸线标识
      ctx.fillStyle = cargo > 0 ? '#b9fbc0' : 'rgba(255,244,214,.85)';
      ctx.font = 'bold 11px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(
        pos.r === rows - 1 && cargo > 0
          ? '✅ 已在安全岸边！点下方【立即上岸领奖】或继续下海多捡多得！'
          : '⛵ 安全海岸线（浪来前退回此排即可带走全部收获！）',
        195,
        oy + rows * size + 16,
      );

      // 绘制汹涌推进的潮水浪头与白沫
      ctx.beginPath();
      for (let x = 0; x <= 390; x += 3) {
        const y = front + 8 * Math.sin(x / 34 + now / 420) + 3 * Math.sin(x / 11 - now / 260);
        if (!x) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineTo(390, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      const wash = ctx.createLinearGradient(0, Math.max(0, front - 130), 0, front + 12);
      wash.addColorStop(0, 'rgba(9, 78, 96, 0.80)');
      wash.addColorStop(0.72, 'rgba(34, 152, 160, 0.64)');
      wash.addColorStop(0.94, 'rgba(130, 224, 216, 0.68)');
      wash.addColorStop(1, 'rgba(255, 255, 240, 0.88)');
      ctx.fillStyle = wash;
      ctx.fill();

      ctx.beginPath();
      for (let x = 0; x <= 390; x += 4) {
        const y = front + 8 * Math.sin(x / 34 + now / 420) + 3 * Math.sin(x / 11 - now / 260);
        if (!x) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(244, 255, 252, 0.94)';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      for (let i = 0; i < 85; i++) {
        const x = (i * 59.3 + now * 0.018) % 390;
        const y = front + 8 * Math.sin(x / 34 + now / 420) - (i % 10) * 2.1;
        ctx.fillStyle = `rgba(255,255,245,${0.25 + 0.22 * Math.sin(i + now / 240)})`;
        ctx.beginPath();
        ctx.ellipse(x, y, 1.5 + (i % 4), 1 + (i % 2), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 丝滑跟随的 3D 深竹篓 + 环形容量进度圈
      const follow = 1 - Math.exp(-(now - drawTime) / 68);
      drawTime = now;
      basketX += (pos.c - basketX) * follow;
      basketY += (pos.r - basketY) * follow;
      const bx = ox + basketX * size + 29,
        by = oy + basketY * size + 29 + 2 * Math.sin(now / 220);

      const inWater = by < front;
      // 竹篓容量光环
      ctx.save();
      ctx.beginPath();
      ctx.arc(bx, by, 27, 0, Math.PI * 2);
      ctx.fillStyle = inWater ? 'rgba(239, 68, 68, 0.32)' : 'rgba(8, 45, 58, 0.36)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255,255,255,0.24)';
      ctx.stroke();

      const fillRatio = clamp(cargo / passGoal, 0, 1);
      if (fillRatio > 0) {
        ctx.beginPath();
        ctx.arc(bx, by, 27, -Math.PI / 2, -Math.PI / 2 + fillRatio * Math.PI * 2);
        ctx.strokeStyle = cargo >= passGoal ? '#6ee7b7' : '#fbbf24';
        ctx.lineWidth = 4.5;
        ctx.stroke();
      }
      ctx.restore();

      if (!drawSprite(ctx, 'tide_basket', bx - 25, by - 26, 50, 50)) {
        ctx.font = '30px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('🧺', bx, by);
      }

      if (pickup) {
        const t = Math.min(1, (now - pickup.start) / 480);
        if (t < 1) {
          ctx.save();
          ctx.globalAlpha = 1 - t;
          ctx.fillStyle = '#fef08a';
          ctx.font = 'bold 15px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText(pickup.text, bx, by - 22 - 34 * t);
          ctx.restore();
        }
      }

      // 顶部深竹篓实时体力收益条 & 紧迫倒计时警报
      const urgent = time <= 7.5 || inWater;
      if (urgent) {
        ctx.save();
        ctx.strokeStyle = `rgba(251, 113, 133, ${0.42 + 0.35 * Math.sin(now / 120)})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(4, 4, 382, 612);
        ctx.restore();
      }

      const curStam = calcTideStamina(cargo);
      rounded(ctx, 20, 36, 350, 58, 16, urgent ? 'rgba(110, 22, 35, 0.78)' : 'rgba(4, 48, 66, 0.74)');
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.font = 'bold 13.5px system-ui';
      ctx.fillText(`竹篓 ${cargo} / ${passGoal}　体力 +${curStam}`, 34, 58);
      // 进阶满篓奖励槽（超额继续暴涨体力）
      rounded(ctx, 34, 69, 202, 10, 5, 'rgba(255,255,255,0.18)');
      rounded(ctx, 34, 69, Math.max(8, 202 * fillRatio), 10, 5, cargo >= passGoal ? '#4ade80' : '#fbbf24');

      ctx.textAlign = 'right';
      ctx.fillStyle = urgent ? '#fda4af' : '#fef08a';
      ctx.font = 'bold 17px system-ui';
      ctx.fillText(`${time.toFixed(1)} 秒`, 354, 66);
    }

    function thepulse(danger, now) {
      return danger ? Math.sin(now / 95) * 2.2 : 0;
    }

    function settleOnTimeOut() {
      time = 0;
      running = false;
      if (pos.r === rows - 1 && cargo > 0) {
        const win = cargo >= passGoal;
        finish(
          win,
          `踩点冲回岸边！满载 ${cargo} 份海货`,
          calcTideStamina(cargo),
          'bubble',
          level + Number(win),
          cargo,
        );
      } else {
        const salvage = cargo > 0 ? Math.max(2, Math.floor(calcTideStamina(cargo) * 0.35)) : 0;
        finish(
          false,
          '巨浪吞没浅滩，竹篓冲散大半！',
          salvage,
          'bubble',
          level,
          cargo,
        );
      }
    }

    function step(r, c) {
      if (!running || s.done()) return;
      if (Math.abs(r - pos.r) + Math.abs(c - pos.c) > 1) {
        toast('沿相邻浅滩滑过去拾取哦');
        return;
      }
      pos = { r, c };
      steps++;
      const now = performance.now();
      const front = getTideFront(now);
      const cellY = oy + r * size + size * 0.5;
      const submerged = r < rows - 1 && cellY < front;
      // 趟水阻力翻倍，极强压迫感！岸上走动更轻快
      time -= r === rows - 1 ? 0.3 : (submerged ? 1.05 : 0.54);
      if (submerged && !warnedFlood) {
        warnedFlood = true;
        toast('🌊 海水漫过脚踝阻力加倍！快往岸上撤！');
      } else if (!submerged) {
        warnedFlood = false;
      }

      if (loot[r][c]) {
        const it = loot[r][c];
        if (it.trash) {
          cargo = Math.max(0, cargo - 1);
          combo = 0;
          pickup = { text: `${it.tag} · 连击中断`, start: now };
        } else {
        combo = now < comboUntil ? combo + 1 : 1;
        comboUntil = now + 3200;
        GAME.recordStat('streak',combo);
        const comboBonus = combo >= 3 ? 1 : 0;
        const prevStam = calcTideStamina(cargo);
        cargo += it.val + comboBonus;
        const nextStam = calcTideStamina(cargo);
        pickup = { text: `${it.tag}${comboBonus ? ` · ${combo}连击 +1` : ''} (⚡+${nextStam - prevStam})`, start: now };
        }
        loot[r][c] = null;
        if(it.trash)play('playError');else play('cue',it.pearl||it.gold?'rare':'splash',combo);
        if (cargo >= passGoal && !notifiedPass) {
          notifiedPass = true;play('cue','full');
          toast('🎉 已获满篓奖(+6⚡)！继续多捡多得，记得退回底排上岸！');
        }
      } else {
        play('playTap');
      }

      syncHud();

      // 剩余不到 2.2 秒或浅滩已捡空时踩上底排海岸，自动安全冲岸领全奖！
      const anyLootLeft = loot.some((row) => row.some(Boolean));
      if (r === rows - 1 && cargo > 0 && (!anyLootLeft || time <= 2.2)) {
        returnHome();
        return;
      }
      if (time <= 0) {
        settleOnTimeOut();
      }
    }

    function trace(e) {
      const p = point(canvas, e);
      const c = Math.floor((p.x - ox) / size);
      const r = Math.floor((p.y - oy) / size);
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        const dr = r - pos.r, dc = c - pos.c;
        if (Math.abs(dr) + Math.abs(dc) === 1) step(r, c);
      }
    }

    function returnHome() {
      if (!running || s.done()) return;
      if (cargo <= 0) {
        toast('先下浅滩捡点海货再上岸结算吧～');
        return;
      }
      if (pos.r < rows - 1) {
        toast('快沿浅滩退回最底排海岸线再结算！');
        return;
      }
      running = false;
      const win = cargo >= passGoal;
      const earned = calcTideStamina(cargo);
      finish(
        win,
        win ? `满载而归！收获 ${cargo} 份海货` : `安全上岸！带回 ${cargo} 份海货`,
        earned,
        'bubble',
        level + Number(win),
        cargo,
      );
    }

    $('tide-return').onclick = returnHome;
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      trace(e);
    };
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) trace(e);
    };
    cleanupFn = () => {
      canvas.onpointerdown = canvas.onpointermove = null;
    };
    syncHud();
    function loop(now) {
      if (!running || s.done()) return;
      time -= Math.min(0.12, (now - last) / 1000);
      last = now;
      if(Math.ceil(time*10)!==lastTideTick){lastTideTick=Math.ceil(time*10);syncHud()}
      if (time <= 0) {
        settleOnTimeOut();
        return;
      }
      draw();
      rafId = requestAnimationFrame(loop);
    }
    loop(last);
  }

  // =========================================================================
  // 萌宠对对碰（随时结算 · 消除组数越多体力奖励越高 + 四连十字闪电清屏）
  // =========================================================================
  function petMatch(level, game) {
    const ALL_PETS = ['pet_cat', 'pet_dog', 'pet_panda', 'pet_bunny', 'pet_duck', 'pet_fox', 'pet_otter'];
    const petKinds = Math.min(ALL_PETS.length, 5 + Math.floor((level - 1) / 2));
    const PETS = ALL_PETS.slice(0, petKinds);

    const N = 6;
    const CELL = 55;
    const OX = Math.round((390 - N * CELL) / 2); // 30
    const OY = 162;

    const passGroups = 10 + Math.min(10, (level - 1) * 2);
    const maxTime = 48;

    const s = stage(
      '滑动交换凑3消，消除组数越多体力奖励越高，随时可点下方按钮立即结算！',
      game,
      level,
      '⚡ +0',
      '随时结算 · 多消多得',
      '已消 0 组',
      `<button class="arcade-action" id="pet-settle" style="background:linear-gradient(135deg,#34d399,#059669)">🎁 随时结算 (⚡ +0)</button><button class="arcade-exit" id="pet-shuffle">洗牌</button>`,
    );
    const { canvas, ctx, stat, setReward, finish, toast } = s;

    // 预加载动物贴图保证首帧丝滑显示
    ['pet_scene', ...PETS].forEach((k) => drawSprite(ctx, k, -999, -999, 1, 1));

    let grid = Array.from({ length: N }, () => Array(N).fill(null));
    let timeLeft = maxTime;
    let cleared = 0;
    let groups = 0;
    let notifiedPass = false;
    let selected = null;
    let dragStart = null;
    let busy = false;
    let running = true;
    let last = performance.now();
    let lastAct = performance.now();
    let hintPair = null;
    let effects = []; // 爆炸星光与激光线特效

    const settleBtn = $('pet-settle');
    function calcPetStamina(g) {
      if (g <= 0) return 0;
      const base = g <= 12 ? g * 2 : 24 + Math.round((g - 12) * 1.8);
      const lvBonus = Math.floor(g * Math.min(0.5, (level - 1) * 0.08));
      return base + lvBonus + Math.floor(g/5)*3;
    }

    function syncPetHud() {
      const curStam = calcPetStamina(groups);
      setReward(`⚡ +${curStam}`);
      stat.textContent = `已消 ${groups} 组 (${cleared}只) · 剩 ${Math.max(0, timeLeft).toFixed(1)}s`;
      if (settleBtn) settleBtn.textContent = `收下体力`;
    }

    function settleNow(isTimeout = false) {
      if (!running || s.done()) return;
      if (!isTimeout && groups <= 0) {
        toast('先消除至少 1 组萌宠再结算领体力哦～');
        return;
      }
      running = false;
      const earned = calcPetStamina(groups);
      const win = groups >= passGroups;
      const title = groups <= 0
        ? '时间到！下次滑快一点消几组吧'
        : isTimeout
          ? `时间到！共消除 ${groups} 组萌宠`
          : `随时结算！共消除 ${groups} 组萌宠`;
      finish(
        win,
        title,
        earned,
        'pets',
        level + Number(win),
        groups,
      );
    }

    function makeCell(kind, bomb = false, dropY = 0) {
      return { kind, bomb, offsetX: 0, offsetY: dropY, scale: 1 };
    }

    function randomPet(avoid1 = null, avoid2 = null) {
      const pool = PETS.filter((p) => p !== avoid1 && p !== avoid2);
      return pool[Math.floor(Math.random() * pool.length)];
    }

    function initBoard() {
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const avoidH = c >= 2 && grid[r][c - 1]?.kind === grid[r][c - 2]?.kind ? grid[r][c - 1].kind : null;
          const avoidV = r >= 2 && grid[r - 1][c]?.kind === grid[r - 2][c]?.kind ? grid[r - 1][c].kind : null;
          grid[r][c] = makeCell(randomPet(avoidH, avoidV), false, -(N - r) * 32);
        }
      }
      ensurePlayable();
    }

    function findMatches() {
      const matched = Array.from({ length: N }, () => Array(N).fill(false));
      const newBombs = [];
      let groupCount = 0;

      // 横向检测
      for (let r = 0; r < N; r++) {
        let run = 1;
        for (let c = 1; c <= N; c++) {
          if (c < N && grid[r][c] && grid[r][c - 1] && grid[r][c].kind === grid[r][c - 1].kind) {
            run++;
          } else {
            if (run >= 3) {
              groupCount += 1;
              for (let k = c - run; k < c; k++) matched[r][k] = true;
              if (run >= 5) newBombs.push({ r, c: c - 3, kind: grid[r][c - 1].kind, rainbow: true });
              else if (run >= 4) newBombs.push({ r, c: c - 2, kind: grid[r][c - 1].kind, mode: 'row' });
            }
            run = 1;
          }
        }
      }
      // 纵向检测
      for (let c = 0; c < N; c++) {
        let run = 1;
        for (let r = 1; r <= N; r++) {
          if (r < N && grid[r][c] && grid[r - 1][c] && grid[r][c].kind === grid[r - 1][c].kind) {
            run++;
          } else {
            if (run >= 3) {
              groupCount += 1;
              for (let k = r - run; k < r; k++) matched[k][c] = true;
              if (run >= 5) newBombs.push({ r: r - 3, c, kind: grid[r - 1][c].kind, rainbow: true });
              else if (run >= 4) newBombs.push({ r: r - 2, c, kind: grid[r - 1][c].kind, mode: 'col' });
            }
            run = 1;
          }
        }
      }

      let count = 0;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (matched[r][c]) count++;
      // 五连优先生成彩虹宠物；十字交点则生成横竖爆炸宠物。
      for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) {
        if (matched[r][c] && matched[r - 1][c] && matched[r + 1][c] && matched[r][c - 1] && matched[r][c + 1])
          newBombs.push({ r, c, kind: grid[r][c]?.kind, mode: 'cross' });
      }
      return { matched, count, groupCount, newBombs };
    }

    function findValidMove() {
      const trySwapCheck = (r1, c1, r2, c2) => {
        const t = grid[r1][c1]; grid[r1][c1] = grid[r2][c2]; grid[r2][c2] = t;
        const ok = findMatches().count > 0;
        grid[r2][c2] = grid[r1][c1]; grid[r1][c1] = t;
        return ok;
      };
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (c + 1 < N && trySwapCheck(r, c, r, c + 1)) return [[r, c], [r, c + 1]];
          if (r + 1 < N && trySwapCheck(r, c, r + 1, c)) return [[r, c], [r + 1, c]];
        }
      }
      return null;
    }

    function ensurePlayable() {
      let guard = 0;
      while (!findValidMove() && guard < 15) {
        guard++;
        const flat = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) flat.push(grid[r][c].kind);
        for (let i = flat.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [flat[i], flat[j]] = [flat[j], flat[i]];
        }
        let idx = 0;
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            grid[r][c] = makeCell(flat[idx++], grid[r][c]?.bomb || false, -24);
          }
        }
        if (findMatches().count > 0) continue;
      }
    }

    function spawnPopFX(r, c, isBeam = false) {
      const cx = OX + c * CELL + CELL / 2;
      const cy = OY + r * CELL + CELL / 2;
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
        const spd = 2 + Math.random() * 3.5;
        effects.push({
          type: 'spark',
          x: cx, y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1,
          col: ['#fde047', '#f472b6', '#67e8f9', '#a7f3d0'][i % 4],
          life: 1,
        });
      }
      if (isBeam) {
        effects.push({ type: 'beam', r, c, life: 1 });
      }
    }

    function resolveCascades(chainStep = 1) {
      const { matched, count, groupCount, newBombs } = findMatches();
      if (count === 0) {
        ensurePlayable();
        busy = false;
        syncPetHud();
        return;
      }

      // 若触发了带⚡闪电标记的超级萌宠，整行+整列十字连环引爆并追加组数！
      let bombExtraGroups = 0;
      const bombQueue = [];
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (matched[r][c] && grid[r][c]?.bomb) bombQueue.push([r, c]);
        }
      }
      while (bombQueue.length) {
        const [br, bc] = bombQueue.pop();
        bombExtraGroups += 2;
        spawnPopFX(br, bc, true);
        const bombCell = grid[br][bc];
        if (bombCell?.rainbow) {
          const kind = bombCell.kind;
          for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++)
            if (grid[rr][cc]?.kind === kind) matched[rr][cc] = true;
        }
        const mode = bombCell?.mode || 'cross';
        for (let i = 0; i < N; i++) {
          if ((mode === 'cross' || mode === 'row') && !matched[br][i]) {
            matched[br][i] = true;
            if (grid[br][i]?.bomb) bombQueue.push([br, i]);
          }
          if ((mode === 'cross' || mode === 'col') && !matched[i][bc]) {
            matched[i][bc] = true;
            if (grid[i][bc]?.bomb) bombQueue.push([i, bc]);
          }
        }
      }

      let stepCleared = 0;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (matched[r][c] && grid[r][c]) {
            stepCleared++;
            spawnPopFX(r, c, false);
            grid[r][c] = null;
          }
        }
      }

      // 放置四连合成的新闪电萌宠
      const bombRank = (b) => b.rainbow ? 3 : b.mode === 'cross' ? 2 : 1;
      for (const nb of newBombs.sort((a, b) => bombRank(b) - bombRank(a))) {
        if (!grid[nb.r][nb.c]) {
          grid[nb.r][nb.c] = makeCell(nb.kind, true, 0);
          grid[nb.r][nb.c].rainbow = !!nb.rainbow;
          grid[nb.r][nb.c].mode = nb.mode || (nb.rainbow ? 'rainbow' : 'cross');
          grid[nb.r][nb.c].scale = 1.28;
        }
      }

      cleared += stepCleared;
      groups += Math.max(1, groupCount) + bombExtraGroups;
      GAME.recordStat('cascade',chainStep);play('cue','match',chainStep+Math.min(3,bombExtraGroups));
      syncPetHud();

      if (groups >= passGroups && !notifiedPass) {
        notifiedPass = true;play('cue','full');
        toast('🎉 已达进阶组数！继续消组数越多体力越高，随时可结算！');
      } else if (chainStep >= 2) {
        const bonusSec = Math.min(2.2, 0.75 * chainStep);
        timeLeft = Math.min(maxTime + 8, timeLeft + bonusSec);
        toast(`🔥 ${chainStep}连消！组数+${Math.max(1, groupCount) + bombExtraGroups} · 时间+${bonusSec.toFixed(1)}s`);

      }

      // 重力下落与顶部补新萌宠
      for (let c = 0; c < N; c++) {
        let writeR = N - 1;
        for (let r = N - 1; r >= 0; r--) {
          if (grid[r][c]) {
            if (writeR !== r) {
              const cell = grid[r][c];
              cell.offsetY = (r - writeR) * CELL;
              grid[writeR][c] = cell;
              grid[r][c] = null;
            }
            writeR--;
          }
        }
        for (let r = writeR; r >= 0; r--) {
          grid[r][c] = makeCell(PETS[Math.floor(Math.random() * PETS.length)], false, -(writeR - r + 1.5) * CELL);
        }
      }

      later(() => {
        if (running && !s.done()) resolveCascades(chainStep + 1);
      }, 240);
    }

    function attemptSwap(r1, c1, r2, c2) {
      if (busy || !running || s.done()) return;
      if (r2 < 0 || r2 >= N || c2 < 0 || c2 >= N) return;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;

      busy = true;
      selected = null;
      hintPair = null;
      lastAct = performance.now();

      const a = grid[r1][c1], b = grid[r2][c2];
      grid[r1][c1] = b;
      grid[r2][c2] = a;
      b.offsetX = (c2 - c1) * CELL;
      b.offsetY = (r2 - r1) * CELL;
      a.offsetX = (c1 - c2) * CELL;
      a.offsetY = (r1 - r2) * CELL;

      // 如果两只里有一只是⚡闪电炸弹，直接引爆十字清场！
      if (a.bomb || b.bomb) {
        play('playCritSpawn');
        later(() => {
          const activeBomb = a.bomb ? a : b;
          const br = a.bomb ? r2 : r1;
          const bc = a.bomb ? c2 : c1;
          spawnPopFX(br, bc, true);
          let blown = 0;
          for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const mode = activeBomb.mode || (activeBomb.rainbow ? 'rainbow' : 'cross');
          const hit = mode === 'rainbow' ? grid[r][c]?.kind === activeBomb.kind : mode === 'row' ? r === br : mode === 'col' ? c === bc : r === br || c === bc;
            if (hit && grid[r][c]) { spawnPopFX(r, c); grid[r][c] = null; blown++; }
          }
          cleared += blown;
          groups += 3;
          syncPetHud();
          for (let c = 0; c < N; c++) {
            let wr = N - 1;
            for (let r = N - 1; r >= 0; r--) {
              if (grid[r][c]) {
                if (wr !== r) {
                  grid[r][c].offsetY = (r - wr) * CELL;
                  grid[wr][c] = grid[r][c];
                  grid[r][c] = null;
                }
                wr--;
              }
            }
            for (let r = wr; r >= 0; r--) {
              grid[r][c] = makeCell(PETS[Math.floor(Math.random() * PETS.length)], false, -(wr - r + 1.5) * CELL);
            }
          }
          later(() => resolveCascades(2), 230);
        }, 145);
        return;
      }

      if (findMatches().count > 0) {
        play('playTap');
        later(() => resolveCascades(1), 150);
      } else {
        // 无效交换：Q弹滑回原位
        play('playError');
        later(() => {
          grid[r1][c1] = a;
          grid[r2][c2] = b;
          a.offsetX = (c2 - c1) * CELL;
          a.offsetY = (r2 - r1) * CELL;
          b.offsetX = (c1 - c2) * CELL;
          b.offsetY = (r1 - r2) * CELL;
          busy = false;
        }, 150);
      }
    }

    function toCell(p) {
      const c = Math.floor((p.x - OX) / CELL);
      const r = Math.floor((p.y - OY) / CELL);
      if (r >= 0 && r < N && c >= 0 && c < N) return { r, c };
      return null;
    }

    canvas.onpointerdown = (e) => {
      if (busy || !running || s.done()) return;
      canvas.setPointerCapture(e.pointerId);
      const p = point(canvas, e);
      const hit = toCell(p);
      if (!hit) { selected = null; return; }
      dragStart = { x: p.x, y: p.y, r: hit.r, c: hit.c, swapped: false };

      if (selected && (Math.abs(selected.r - hit.r) + Math.abs(selected.c - hit.c) === 1)) {
        dragStart.swapped = true;
        attemptSwap(selected.r, selected.c, hit.r, hit.c);
      } else {
        selected = hit;
        if (grid[hit.r][hit.c]) grid[hit.r][hit.c].scale = 1.16;
        play('playTap');
      }
    };

    canvas.onpointermove = (e) => {
      if (!dragStart || dragStart.swapped || busy) return;
      const p = point(canvas, e);
      const dx = p.x - dragStart.x;
      const dy = p.y - dragStart.y;
      if (Math.hypot(dx, dy) > 16) {
        dragStart.swapped = true;
        if (Math.abs(dx) > Math.abs(dy)) {
          attemptSwap(dragStart.r, dragStart.c, dragStart.r, dragStart.c + (dx > 0 ? 1 : -1));
        } else {
          attemptSwap(dragStart.r, dragStart.c, dragStart.r + (dy > 0 ? 1 : -1), dragStart.c);
        }
      }
    };
    canvas.onpointerup = canvas.onpointercancel = () => { dragStart = null; };

    if (settleBtn) settleBtn.onclick = () => settleNow(false);

    $('pet-shuffle').onclick = () => {
      if (busy || !running || s.done()) return;
      timeLeft = Math.max(1, timeLeft - 2.5);
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          grid[r][c] = makeCell(PETS[Math.floor(Math.random() * PETS.length)], grid[r][c]?.bomb || false, -28);
        }
      }
      ensurePlayable();
      play('playTap');
      toast('🐾 萌宠已重新排队！');
    };

    cleanupFn = () => {
      canvas.onpointerdown = canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = null;
    };

    function draw(now) {
      if (!drawSprite(ctx, 'pet_scene', 0, 0, 390, 620)) {
        bg(ctx, '#4ea8b8', '#e6c387');
      }

      // 顶部消除组数实时体力面板与倒计时
      const urgent = timeLeft <= 8.5;
      if (urgent) {
        ctx.save();
        ctx.strokeStyle = `rgba(251, 113, 133, ${0.42 + 0.35 * Math.sin(now / 120)})`;
        ctx.lineWidth = 9;
        ctx.strokeRect(4, 4, 382, 612);
        ctx.restore();
      }

      const curStam = calcPetStamina(groups);
      rounded(ctx, 20, 42, 350, 62, 18, urgent ? 'rgba(116, 26, 48, 0.82)' : 'rgba(14, 52, 68, 0.78)');
      const ratio = clamp(groups / passGroups, 0, 1);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.font = 'bold 13.5px system-ui';
      ctx.fillText(`已消 ${groups} / ${passGroups} 组　体力 +${curStam}`, 34, 65);
      rounded(ctx, 34, 77, 204, 11, 6, 'rgba(255,255,255,0.18)');
      rounded(ctx, 34, 77, Math.max(8, 204 * ratio), 11, 6, ratio >= 1 ? '#4ade80' : '#f472b6');

      ctx.textAlign = 'right';
      ctx.fillStyle = urgent ? '#fda4af' : '#fef08a';
      ctx.font = 'bold 18px system-ui';
      ctx.fillText(`${timeLeft.toFixed(1)} 秒`, 354, 73);

      // 木栈道半透明柔和棋盘外框
      rounded(ctx, OX - 9, OY - 9, N * CELL + 18, N * CELL + 18, 22, 'rgba(28, 52, 64, 0.62)');

      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const x = OX + c * CELL;
          const y = OY + r * CELL;
          const isSel = selected && selected.r === r && selected.c === c;
          const isHint = hintPair && ((hintPair[0][0] === r && hintPair[0][1] === c) || (hintPair[1][0] === r && hintPair[1][1] === c));

          rounded(
            ctx,
            x + 2,
            y + 2,
            CELL - 4,
            CELL - 4,
            13,
            isSel
              ? 'rgba(254, 240, 138, 0.48)'
              : (r + c) % 2
                ? 'rgba(255, 250, 240, 0.28)'
                : 'rgba(255, 255, 255, 0.18)',
          );

          const cell = grid[r][c];
          if (!cell) continue;

          // 弹簧平滑归位动画
          cell.offsetX *= 0.72;
          cell.offsetY *= 0.74;
          cell.scale += (1 - cell.scale) * 0.22;
          if (Math.abs(cell.offsetX) < 0.3) cell.offsetX = 0;
          if (Math.abs(cell.offsetY) < 0.3) cell.offsetY = 0;

          const wobble = isHint ? Math.sin(now / 110) * 3 : Math.sin(now / 520 + r + c) * 0.9;
          const cx = x + CELL / 2 + cell.offsetX;
          const cy = y + CELL / 2 + cell.offsetY + wobble;
          const sz = (CELL - 7) * cell.scale * (isSel ? 1.08 : 1);

          if (cell.bomb) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, sz * 0.52, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(250, 204, 21, ${0.45 + 0.25 * Math.sin(now / 120)})`;
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#fef08a';
            ctx.stroke();
            ctx.restore();
          }

          drawSprite(ctx, cell.kind, cx - sz / 2, cy - sz / 2, sz, sz);

          if (cell.bomb) {
            ctx.font = '14px system-ui';
            ctx.textAlign = 'right';
            const mark = cell.mode === 'rainbow' ? '🌈' : cell.mode === 'row' ? '↔' : cell.mode === 'col' ? '↕' : '✚';
            ctx.fillText(mark, cx + sz * 0.48, cy + sz * 0.44);
          }
        }
      }

      // 绘制十字闪电光束与爆裂星光特效
      effects = effects.filter((fx) => {
        fx.life -= fx.type === 'beam' ? 0.08 : 0.055;
        if (fx.life <= 0) return false;
        ctx.save();
        ctx.globalAlpha = fx.life;
        if (fx.type === 'beam') {
          const by = OY + fx.r * CELL + CELL / 2;
          const bx = OX + fx.c * CELL + CELL / 2;
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(OX, by - 9 * fx.life, N * CELL, 18 * fx.life);
          ctx.fillRect(bx - 9 * fx.life, OY, 18 * fx.life, N * CELL);
        } else {
          fx.x += fx.vx;
          fx.y += fx.vy;
          fx.vy += 0.14;
          ctx.fillStyle = fx.col;
          ctx.beginPath();
          ctx.arc(fx.x, fx.y, 4.2 * fx.life, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return true;
      });

      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 250, 240, 0.92)';
      ctx.font = 'bold 12px system-ui';
      ctx.fillText('组数越多体力越高 · 4连化闪电 · 可随时点下方结算带走体力', 195, 558);
    }

    initBoard();
    syncPetHud();

    function loop(now) {
      if (!running || s.done()) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      timeLeft -= dt;
      syncPetHud();

      if (!busy && now - lastAct > 3200 && !hintPair) {
        hintPair = findValidMove();
      }

      if (timeLeft <= 0 && !busy) {
        timeLeft = 0;
        settleNow(true);
        return;
      }

      draw(now);
      rafId = requestAnimationFrame(loop);
    }
    loop(last);
  }

  // 炭火烤串：食材逐个到达熟度窗口，点击翻面，依订单交付。
  function grill(level, game, reward) {
    const s = stage(
      '同时照看多串 · 火候合适时翻面，再拖给对应顾客',
      game,
      level,
      reward,
      '烤好订单食材',
      '0 / 3 份上桌',
      `<span class="grill-tip">点烤串翻面 · 拖成品给顾客</span>`,
    );
    const { canvas, ctx, stat, finish, toast } = s;
    ctx.textAlign='center';
    const items = [
      { name: '虾串', icon: '🍤', cust: 'cust_chef', speed: 0.24 },
      { name: '鱿鱼串', icon: '🦑', cust: 'cust_surfer', speed: 0.19 },
      { name: '玉米串', icon: '🌽', cust: 'cust_kid', speed: 0.15 },
    ];
    const heatLow = .58;
    const heatHigh = .90 - Math.min(.08,(level-1)*.008);
    let rescues = 0;
    const count = Math.min(3, 2 + Math.floor(level / 3));
    const shuffled = [...items].sort(() => Math.random() - 0.5);
    stat.textContent='已上桌 0/'+count;
    const orders = [
      items[0],
      ...shuffled.filter((item) => item !== items[0]),
    ].slice(0, count);
    const stations = orders.map((it, i) => ({
      item: it,
      heat: rand(0.18, 0.42),
      side: 0,
      done: false,
      ready: false,
      over: 0,
      y: 220 + i * 105,
    }));
    let served = 0,
      drag = null,
      perfectStreak = 0,
      bestStreak = 0,
      lastPerfect = 0,
      last = performance.now(),
      running = true;
    function draw() {
      drawSprite(ctx, 'grill_scene', 0, 0, 390, 620);
      stations.forEach((st, i) => {
        const y = st.y;
        rounded(
          ctx,
          32,
          y - 37,
          326,
          76,
          16,
          st.done ? 'rgba(118,173,130,.22)' : 'rgba(255,255,255,.06)',
        );
        if (st.done) {
          ctx.fillStyle = '#bce6c4';
          ctx.font = 'bold 13px system-ui';
          ctx.fillText('已上桌 ✓', 54, y + 5);
          return;
        }
        const clock = performance.now();
        const phase = Math.min(1, (clock - (st.flipAt ?? -1000)) / 440);
        const lift = Math.sin(Math.PI * phase);
        ctx.save();
        ctx.translate(156, y - lift * 25);
        ctx.scale(1, Math.cos(phase * Math.PI * 2) * 0.44 + 0.56);
        ctx.translate(-156, -y);
        ctx.filter =
          'saturate(' + (0.55 + st.heat) + ') sepia(' + 0.36 * st.heat + ')';
        // 独立食材熟度
        ctx.strokeStyle = '#bc835b';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(77, y);
        ctx.lineTo(236, y);
        ctx.stroke();
        if (st.item === items[0]) {
          const cooked = clamp(st.side * 0.48 + st.heat * 0.65, 0, 1);
          for (let n = 0; n < 2; n++) {
            const x = 67 + n * 83;
            drawSprite(ctx, 'shrimp_raw', x, y - 26, 88, 49);
            ctx.globalAlpha = cooked;
            drawSprite(ctx, 'shrimp_cooked', x, y - 26, 88, 49);
            ctx.globalAlpha = 1;
          }
        } else {
          ctx.translate(155,y);ctx.rotate(.785);drawSprite(ctx,st.item===items[1]?'reef7':'reef6',-61,-61,122,122);
        }
        ctx.restore();
        for (let k = 0; k < 5; k++) {
          const steam = (clock / 1100 + k * 0.23) % 1;
          const x = 90 + k * 32;
          ctx.strokeStyle = 'rgba(255,238,206,' + (1 - steam) * 0.38 + ')';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x, y - 9 - steam * 28);
          ctx.quadraticCurveTo(
            x + 9 * Math.sin(clock / 240 + k),
            y - 17 - steam * 30,
            x + 3,
            y - 23 - steam * 30,
          );
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.beginPath();
        ctx.roundRect(76, y + 16, 160, 10, 5);
        ctx.fill();
        ctx.fillStyle = st.ready
          ? '#8ce0a0'
          : st.heat >= 0.84
            ? '#f07862'
            : '#ffc66c';
        ctx.beginPath();
        ctx.roundRect(76, y + 16, 160 * clamp(st.heat, 0, 1), 10, 5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.3)';
        ctx.fillRect(76 + 160 * heatLow, y + 14, 2, 14);
        ctx.fillRect(76 + 160 * heatHigh, y + 14, 2, 14);
        ctx.fillStyle='rgba(118,238,161,.44)';
        ctx.fillRect(76+160*heatLow,y+16,160*(heatHigh-heatLow),10);
        if (!st.ready && st.heat>=heatLow && st.heat<=heatHigh) {
          ctx.fillStyle='#fff4cd';ctx.font='bold 13px system-ui';ctx.textAlign='left';
          ctx.fillText(st.side?'收火':'翻面',78,y-21);
        }
        if (st.ready) {
          ctx.fillStyle = '#9be8aa';
          ctx.font = 'bold 9px system-ui';
          ctx.textAlign = 'left';
          ctx.fillText('刚好出炉', 78, y - 22);
        }
        const cust = drawSprite(ctx, st.item.cust, 272, y - 31, 48, 48);
        if (!cust) {
          ctx.font = '31px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText(['👨‍🍳', '🧒', '🏄'][i], 296, y + 5);
        }
        ctx.fillStyle = '#e7d4c8';
        ctx.font = '9px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(st.item.name, 296, y + 26);
      });
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.font = '13px system-ui';
      ctx.fillText('先点串翻面，熟透后拖到右侧对应顾客', 195, 565);
      if (drag) {
        ctx.globalAlpha = 0.75;
        ctx.font = '34px system-ui';
        ctx.textAlign = 'center';
        if (drag.item === items[0])
          drawSprite(ctx, 'shrimp_cooked', drag.x - 40, drag.y - 21, 80, 44);
        else drawSprite(ctx,drag.item===items[1]?'reef7':'reef6',drag.x-44,drag.y-44,88,88);
        ctx.globalAlpha = 1;
      }
    }
    function complete(st) {
      st.done = true;
      served++;
      play('playCritSpawn');
      toast(`${st.item.name}上桌！`);
      stat.textContent = `已上桌 ${served}/${stations.length} · 完美连击 ${perfectStreak}`;
      if (served === stations.length) {
        running = false;
        finish(
          true,
          '火候精准，顾客吃得开心！',
          reward + Math.max(0,3-rescues) + Math.min(12, bestStreak * 2),
          'water',
          level + 1,
          bestStreak,
        );
      }
    }
    function onDown(e) {
      if (!running || s.done()) return;
      const p = point(canvas, e);
      const st = stations.find((x) => !x.done && Math.abs(p.y - x.y) < 38);
      if (!st) return;
      if (st.ready) {
        drag = { item: st.item, station: st, x: p.x, y: p.y };
        return;
      }
      if (st.heat >= heatLow && st.heat <= heatHigh) {
        if (st.side > 0) {
          perfectStreak++;
          bestStreak = Math.max(bestStreak, perfectStreak);
          lastPerfect = performance.now();
        }
        st.flipAt = performance.now();
        st.side++;
        if (st.side === 1) st.heat = 0.08;
        play('cue','grill',st.side===1?0:perfectStreak);
        toast(st.side === 1 ? '翻面！另一面继续烤' : '熟度正好，准备出炉');
      } else if (st.heat > heatHigh) {
        perfectStreak = 0;
        rescues++;
        st.heat = .40;
        toast('补救成功，注意火候');
      } else {
        toast('再等一会儿再翻面');
        play('playTap');
      }
    }
    function onMove(e) {
      if (drag) {
        const p = point(canvas, e);
        drag.x = p.x;
        drag.y = p.y;
      }
    }
    function onUp(e) {
      if (!drag) return;
      const p = point(canvas, e);
      if (
        p.x > 250 &&
        Math.abs(p.y - drag.station.y) < 50 &&
        drag.station.ready
      )
        complete(drag.station);
      else if (p.x > 250) toast('把这串送给对应顾客');
      drag = null;
    }
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    cleanupFn = () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    function loop(now) {
      if (!running || s.done()) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      stations.forEach((st) => {
        if (!st.done && !st.ready) {
          st.heat += dt * (st.item.speed + Math.min(level-1,10) * 0.005);
          if (st.heat >= 0.62 && st.side >= 2) {
            st.heat = 0.62;
            st.ready = true;
          } else if (st.heat > 1) st.heat = 0.96;
        }
      });
      draw();
      rafId = requestAnimationFrame(loop);
    }
    loop(last);
  }

  return { renderLobby, stopActive, rest:remainingCooldown, restStart:setCooldown };
})();
