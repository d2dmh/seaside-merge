// 海滨假日集市 · 六款触屏小游戏，共用本局计时、暂停与结算
window.MINIGAMES = (() => {
  let rafId = 0;
  let cleanupFn = null;
  const COOLDOWN_KEY = 'arcadeRestPerGameV1';
  // Ignore the old global timer. Only the station that actually paid out rests.
  function readCooldowns() {
    try {
      const data = JSON.parse(localStorage.getItem(COOLDOWN_KEY) || '{}');
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    } catch (_) {
      return {};
    }
  }
  const cooldowns = readCooldowns();
  function remainingCooldown(key) {
    return Math.max(0, (Number(cooldowns[key]) || 0) - Date.now());
  }
  function setCooldown(key) {
    if (!GAMES.some((g) => g.key === key)) return;
    cooldowns[key] = Date.now() + 1000 * (window.GAME?.restSeconds?.() || 120);
    try {
      localStorage.setItem(COOLDOWN_KEY, JSON.stringify(cooldowns));
    } catch (_) {}
  }
  let cooldownTicker = 0;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const levels = () => (window.GAME && window.GAME.getMiniLevels ? window.GAME.getMiniLevels() : {});
  const play = (name, ...args) => {
    try {
      if (window.SFX && SFX[name]) SFX[name](...args);
    } catch (_) {}
  };
  const imageCache = new Map();
  let playing = null;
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

  // Each round owns a clock. Time spent reading, pausing or in another app
  // cannot consume a move, expire a flash or finish a pending cascade.
  function roundClock() {
    let offset = 0,
      pausedAt = null,
      id = 0,
      next = null,
      closed = false,
      tasks = [];
    const now = () => (pausedAt ?? performance.now()) - offset;
    function schedule() {
      if (!id && pausedAt === null && !closed && (next || tasks.length)) id = requestAnimationFrame(tick);
    }
    function tick() {
      id = 0;
      if (closed || pausedAt !== null) return;
      const t = now(),
        draw = next;
      next = null;
      const ready = tasks.filter((x) => x.when <= t);
      tasks = tasks.filter((x) => x.when > t);
      for (const job of ready) if (!closed) job.fn();
      if (!closed) draw?.(t);
      schedule();
    }
    function pause() {
      if (pausedAt !== null || closed) return;
      pausedAt = performance.now();
      if (id) cancelAnimationFrame(id);
      id = 0;
    }
    function resume() {
      if (pausedAt === null || closed) return;
      offset += performance.now() - pausedAt;
      pausedAt = null;
      schedule();
    }
    function stop() {
      closed = true;
      if (id) cancelAnimationFrame(id);
      next = null;
      tasks = [];
    }
    return {
      now,
      pause,
      resume,
      stop,
      paused: () => pausedAt !== null,
      frame(fn) {
        next = fn;
        schedule();
        return id;
      },
      later(fn, ms) {
        tasks.push({ fn, when: now() + ms });
        schedule();
      },
    };
  }
  function later(fn, ms) {
    playing?.later(fn, ms);
  }
  function stopActive() {
    playing?.dispose?.();
    playing?.stop();
    playing = null;
    clearTimeout(cooldownTicker);
    cooldownTicker = 0;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    if (cleanupFn) cleanupFn();
    cleanupFn = null;
  }
  function mountRound(game, level) {
    const session = playing;
    const root = $('minigame-stage'),
      canvas = $('arcade-canvas'),
      controls = root.querySelector('.arcade-controls');
    const wrap = $('mg-canvas-wrap'),
      pauseBtn = $('mg-pause'),
      cover = $('mg-cover');
    const activeOnTouch = game.key === 'bubble' || game.key === 'pets';
    const shield = new AbortController(),
      events = { signal: shield.signal };
    const rules = '<details class="round-rules"><summary>玩法</summary><p>' + game.guide + '</p></details>';
    let started = false,
      leaving = null,
      repaint = 0;
    session.pause();
    function begin() {
      if (playing !== session) return;
      started = true;
      leaving = null;
      cover.hidden = true;
      cover.replaceChildren();
      root.classList.remove('waiting', 'on-break');
      controls.inert = false;
      wrap.inert = false;
      pauseBtn.disabled = false;
      session.resume();
    }
    function hold(exit) {
      if (playing !== session || !started || (session.paused() && !exit)) return;
      session.pause();
      leaving = exit;
      root.classList.add('on-break');
      wrap.inert = true;
      controls.inert = true;
      if (canvas.hasPointerCapture?.(session.inputId)) canvas.releasePointerCapture(session.inputId);
      session.onHold?.();
      cover.innerHTML =
        '<div class="round-card"><b>' +
        (exit ? '离开本局？' : '已暂停') +
        '</b>' +
        (exit ? '<p>未结算的奖励不会保留</p>' : rules) +
        '<button id="mg-resume">继续</button><button id="mg-drop">' +
        (exit ? '确认离开' : '放弃本局') +
        '</button></div>';
      cover.hidden = false;
      $('mg-resume').onclick = begin;
      $('mg-drop').onclick = () => {
        const destination = leaving;
        stopActive();
        if (destination && destination.id !== 'mg-lobby') destination.click();
        else renderLobby();
      };
    }
    function maybeLeave(e) {
      if (!started || playing !== session) return;
      const btn = e.target.closest?.('#mg-lobby,#modal-arcade [data-close-modal],#nav button');
      if (!btn) return;
      e.stopPropagation();
      e.preventDefault();
      hold(btn);
    }
    const hide = () => hold(null);
    pauseBtn.onclick = hide;
    document.addEventListener('click', maybeLeave, { ...events, capture: true });
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) hide();
      },
      events,
    );
    window.addEventListener('blur', hide, events);
    window.addEventListener('pagehide', hide, events);
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.repeat || e.key !== 'Escape') return;
        e.preventDefault();
        if (started && session.paused()) begin();
        else hide();
      },
      events,
    );
    // Before the first action, a tap on the board doubles as the first move.
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        session.inputId = e.pointerId;
        if (!started && activeOnTouch) begin();
      },
      { ...events, capture: true },
    );
    root.classList.add('waiting');
    pauseBtn.disabled = true;
    if (activeOnTouch) {
      const playFirst = () => {
        if (!started) begin();
      };
      controls.addEventListener(
        'click',
        (e) => {
          if (e.target.closest('#pet-shuffle')) playFirst();
        },
        { ...events, capture: true },
      );
      session.preview?.();
      const refresh = () => {
        if (playing !== session || started) return;
        session.preview?.();
        if ([...imageCache.values()].some((img) => !img.complete)) repaint = requestAnimationFrame(refresh);
      };
      repaint = requestAnimationFrame(refresh);
    } else {
      cover.hidden = false;
      wrap.inert = true;
      cover.style.setProperty('--arc-bg', 'url("' + ART.getSrc(game.scene) + '")');
      cover.innerHTML =
        '<div class="round-card"><img src="' +
        ART.getSrc(game.key==='flight'?window.FLIGHT_SEA.bossAt(level).sprite:game.art) +
        '" alt=""><b>' +
        game.goal(level) +
        '</b>' +
        rules +
        '<button id="mg-begin">' +
        game.begin +
        '</button><button id="mg-cancel">回大厅</button></div>';
      $('mg-begin').onclick = begin;
      $('mg-cancel').onclick = () => renderLobby();
    }
    session.dispose = () => {
      shield.abort();
      if (repaint) cancelAnimationFrame(repaint);
      pauseBtn.onclick = null;
    };
  }
  function stage(title, game, level, rewardLabel, goal, sub, controls) {
    stopActive();
    const session = (playing = roundClock());
    $('arcade-modal-title').textContent = `${game.name}　·　第 ${level} 关`;
    $('arcade-modal-body').innerHTML = `
      <section class="arcade-game" id="minigame-stage" data-score="${game.key}">
        <div class="arcade-hud"><div><span class="arcade-kicker">${goal}</span><b id="mg-stat">${sub}</b></div><span class="arcade-reward" id="mg-reward">${typeof rewardLabel === 'number' ? `⚡ +${rewardLabel}` : rewardLabel}</span></div>
        <div class="arcade-canvas-wrap" id="mg-canvas-wrap"><canvas id="arcade-canvas" width="390" height="620" aria-label="${game.name}" aria-description="${title}"></canvas><div class="arcade-toast" id="mg-toast"></div></div>
        <div class="arcade-controls">${controls}<button class="arcade-exit" id="mg-pause">暂停</button><button class="arcade-exit" id="mg-lobby">大厅</button></div>
        <div id="mg-cover" hidden></div>
      </section>`;
    const canvas = $('arcade-canvas');
    const density = Math.min(
      document.body.classList.contains('eco') ? 1 : 1.65,
      window.devicePixelRatio || 1,
    );
    canvas.width = Math.round(390 * density);
    canvas.height = Math.round(620 * density);
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width / 390, canvas.height / 620);
    const wrap = $('mg-canvas-wrap');
    const stat = $('mg-stat');
    const rewardEl = $('mg-reward');
    let finished = false,
      toastSerial = 0;
    const setReward = (txt) => {
      if (rewardEl && rewardEl.textContent !== txt) rewardEl.textContent = txt;
    };
    const toast = (msg) => {
      const el = $('mg-toast');
      if (el) {
        el.textContent = msg;
        el.classList.add('show');
        const serial = ++toastSerial;
        later(() => {
          if (serial === toastSerial) el.classList.remove('show');
        }, 980);
      }
    };
    $('mg-lobby').onclick = () => renderLobby(levels());
    return Object.assign(session, {
      canvas,
      ctx,
      wrap,
      stat,
      setReward,
      toast,
      done: () => finished || session !== playing,
      finish: (win, text, earned, key, next, record = 0, stats = {}) => {
        if (finished || session !== playing || game.key !== key || session.paused()) return;
        const previousBest = GAME.bestScore(key);
        const coinReward = key==='flight' ? GAME.flightCoins(stats,record) : record>previousBest ? 3 : 0;
        const mastered = GAME.bestScore('master_' + key);
        finished = true;
        let finalEarned = earned;
        if (window.GAME && GAME.grantStaminaFromMinigame) {
          const granted = GAME.grantStaminaFromMinigame(key, earned, win, Number(record) || 0, stats);
          if (typeof granted === 'number') finalEarned = granted;
        }
        stopActive();
        if(key==='flight')play('flight',win||stats.manualExit?'land':'end');
        if (finalEarned > 0) setCooldown(key);
        const [bg, icon, heading] = {
          flight: ['landing', 0, win ? '凯旋' : stats.manualExit ? '返航' : '飞行结束'],
          bubble: ['tide_scene', 1, win ? '满载而归' : '潮汐小记'],
          pets: ['pet_scene', 2, win ? '过关' : '本局结束'],
          memory: ['lagoon', 1, '珍珠手记'],
          catch: ['meadow', 3, win ? '满篮了' : '收好果篮'],
          water: ['grill_scene', 3, win ? '开饭了' : '收摊'],
          fishing: ['scene-fishing', 1, win ? '渔获满舱' : '收竿回港'],
          fruit: ['scene-fruit-drop', 2, win ? '硕果累累' : '果箱手记'],
          target: ['scene-carnival-target', 0, win ? '夜市神枪手' : '靶场留影'],
          surf: ['scene-surf-bay', 2, win ? '逐浪达人' : '海湾浪记'],
        }[key];
        const best = record > previousBest;
        const result =
          key === 'flight'
            ? '飞行 ' +
              record +
              ' 秒 · 击落 ' +
              stats.kills +
              (stats.bossRound ? ' · 首领 ' + stats.bossRound : '')
            : text;
        const progress = win ? '解锁第 ' + next + ' 关' : '';
        const replay =
          key === 'flight' && stats.bestCombo >= 3 ? stats.bestCombo + ' 连击' : stats.note || '';
        const extra = [progress, replay].filter(Boolean).join(' · ');
        const newFeat = !mastered && GAME.bestScore('master_' + key);
        const stage = $('arcade-modal-body');
        stage.innerHTML =
          '<section class="souvenir" style="background-image:url(' +
          ART.getSrc(bg) +
          ')"><div class="postcard"><img class="award" src="' +
          ART.getSrc('award' + icon) +
          '"><h2>' +
          heading +
          '</h2>' +
          '<p>' +
          result +
          '</p>' +
          (extra ? '<div class="round-outcome">' + extra + '</div>' : '') +
          '<div class="payout"><img src="' +
          ART.getSrc('ui_bolt') +
          '"><b>+0</b> 体力' +
          (coinReward ? '<img alt="金币" src="' + ART.getSrc('ui_coin') + '"><strong>+' + coinReward + '</strong>' : '') +
          '</div>' +
          (best ? '<small>新纪录</small>' : '') +
          (newFeat ? '<button class="arcade-feat">成就奖励 · 3 红钻 ›</button>' : '') +
          '<footer><button data-back>回小店</button><button data-again>' +
          (win ? '下一关' : '再来一局') +
          '</button></footer></div></section>';
        const counter = stage.querySelector('.payout b'),
          startTime = performance.now();
        function count(t) {
          const u = Math.max(0, Math.min(1, (t - startTime) / 430));
          counter.textContent = '+' + Math.round(finalEarned * (1 - (1 - u) ** 3));
          if (u < 1) rafId = requestAnimationFrame(count);
        }
        rafId = requestAnimationFrame(count);
        stage.querySelector('[data-back]').onclick = GAME.closeAllModals;
        if (newFeat) stage.querySelector('.arcade-feat').onclick = GAME.showAchievements;
        const again = stage.querySelector('[data-again]');

        function updateCooldownUI() {
          const ms = remainingCooldown(key),
            secs = Math.ceil(ms / 1000);
          again.setAttribute(
            'aria-label',
            ms > 0 ? '该项目休息 ' + secs + ' 秒，返回大厅换个项目' : win ? '下一关' : '再来一局',
          );
          again.textContent = ms > 0 ? `换一项 · ${secs}s` : win ? '下一关' : '再来一局';

          if (ms > 0) cooldownTicker = setTimeout(updateCooldownUI, Math.min(1000, ms));
          else cooldownTicker = 0;
        }
        updateCooldownUI();
        again.onclick = () =>
          remainingCooldown(key) > 0 ? renderLobby(levels()) : start(key, levels()[key] || next);
      },
    });
  }
  const GAMES = [
    {
      key: 'bubble',
      name: '潮汐赶海',
      scene: 'tide_scene',
      art: 'award1',
      unit: '分',
      guide: '划动竹篓拾贝。先捡 3 枚小贝会退潮，先凑齐金贝和珍珠加 5 分。超时带回 35% 体力。',
      goal: (level) => tideGoal(level) + ' 分后回岸',
      duration: (level) => Math.ceil(tideDuration(level)) + ' 秒',
    },
    {
      key: 'pets',
      name: '萌宠对对碰',
      scene: 'pet_scene',
      art: 'award2',
      unit: '组',
      guide: '交换相邻两只凑三消。四连得闪电，五连得彩虹。消四次可用彩虹爪，点一只清同类。',
      goal: (level) => '消除 ' + petGoal(level) + ' 组',
      duration: () => '40 秒',
    },
    {
      key: 'flight',
      name: '海隼突击',
      scene: 'falcon_sea',
      art: 'falcon_hero',
      unit: '秒',
      guide: '躲开红点和预警区。擦过红点能蓄潮，首领露出绿光时反击。潮汐清掉红点，加速 3 秒。',
      goal: (level) => '击退' + window.FLIGHT_SEA.bossAt(level).name,
      duration: () => '生存',
      begin: '起飞',
    },
    {
      key: 'water',
      name: '炭火烤串',
      scene: 'grill_scene',
      art: 'award3',
      unit: '连击',
      guide: '绿区翻面，再烤一面，点顾客上桌。双面金区算完美。旺火让整炉加速。',
      goal: (level) => '烤好 ' + grillCount(level) + ' 串',
      duration: (level) => grillDuration(level) + ' 秒',
      begin: '开烤',
    },
    {
      key: 'memory',
      name: '珍珠记忆',
      scene: 'lagoon',
      art: 'shell_10',
      unit: '轮',
      gate: [2, 90],
      guide: '按亮起的顺序点。每局可重播一次。第 3 轮起，倒序全对多得一颗。',
      goal: (level) => '完成 ' + Math.min(8, 5 + Math.floor((level - 1) / 2)) + ' 轮',
      duration: () => '38 秒',
      begin: '开始记忆',
    },
    {
      key: 'catch',
      name: '海湾接果子',
      scene: 'meadow',
      art: 'tide_basket',
      unit: '分',
      gate: [4, 180],
      guide: '拖篮子接果，躲开海星。金果 2 分。五连后可开磁吸，保护三波。',
      goal: (level) => '拿到 ' + Math.min(45, 25 + Math.floor((level - 1) * 1.5)) + ' 分',
      duration: () => '38 秒',
      begin: '开始接果',
    },
    {
      key: 'fishing',
      name: '珊瑚湾垂钓',
      scene: 'scene-fishing',
      art: 'seafood_10',
      unit: '分',
      guide: '点鱼抛钩，按住收线保持绿区，张力变红前松手。连钓三条起每条加分！',
      goal: (level) => '钓到 ' + boutiqueGoal('fishing', level) + ' 分',
      duration: () => '35 秒',
      begin: '出海垂钓',
    },
    {
      key: 'fruit',
      name: '水果碰碰乐',
      scene: 'scene-fruit-drop',
      art: 'farm3',
      unit: '分',
      guide: '拖动瞄准松手落果，相同水果相碰合成升级。越大的水果分数越高！',
      goal: (level) => '拿到 ' + boutiqueGoal('fruit', level) + ' 分',
      duration: () => '40 秒',
      begin: '打开果箱',
    },
    {
      key: 'target',
      name: '夜市打靶',
      scene: 'scene-carnival-target',
      art: 'ui_crown_star',
      unit: '分',
      guide: '拖动瞄准松手发射软木弹，打中小鸭、珍珠和金星得分，避开灰蟹！',
      goal: (level) => '拿到 ' + boutiqueGoal('target', level) + ' 分',
      duration: () => '35 秒',
      begin: '举起弹弓',
    },
    {
      key: 'surf',
      name: '逐浪冲浪',
      scene: 'scene-surf-bay',
      art: 'cust_surfer',
      unit: '分',
      guide: '按住向上冲浪，松手顺浪下滑。连穿金环加倍得分，拾珍珠并避开刺豚！',
      goal: (level) => '拿到 ' + boutiqueGoal('surf', level) + ' 分',
      duration: () => '35 秒',
      begin: '踏浪出发',
    },
  ];
  function standardReward(game, level) {
    const base =
      game.key === 'water'
        ? GAME_DATA.grillReward(level, 0, 0)
        : game.key === 'flight'
          ? GAME_DATA.flightReward(45, 32, 1)
          : 55;
    return GAME.arcadePayout(game.key, base);
  }
  function emergencyGame() {
    const keys = GAMES.filter((g) => !g.gate || GAME.gameUnlocked(g.key)).map((g) => g.key);
    return GAME_DATA.reliefGame(keys, GAME.energy(), cooldowns, Date.now());
  }
  const arcadeCategories = [
    ['全部 10', []],
    ['海湾动作', ['bubble', 'flight', 'fishing', 'surf', 'target']],
    ['休闲益智', ['pets', 'fruit', 'water', 'memory', 'catch']],
  ];
  function renderLobby(lv = levels()) {
    stopActive();
    $('arcade-modal-title').textContent = '海滨游乐场';
    $('arcade-modal-body').innerHTML =
      `<section class="pier" style="background-image:url('${ART.getSrc('pier')}')">
      <div class="booths${GAME.energy() === 0 ? ' empty-shop' : ''}">
      <header class="arcade-sign"><h2>海滨游乐场</h2><div id="mg-lobby-cooldown" role="status"></div>
      <button id="arcade-goals">挑战 ${GAMES.filter((g) => GAME.bestScore('master_' + g.key)).length}/${GAMES.length} ›</button></header>
      <div class="arcade-cats">${arcadeCategories.map(([name], i) => '<button data-cat="' + i + '" aria-pressed="' + (i === 0) + '">' + name + '</button>').join('')}</div>
      <div class="supply-strip" hidden></div>
      ${GAMES.map((g) => {
        const best = GAME.bestScore(g.key),
          locked = g.gate && !GAME.gameUnlocked(g.key),
          level = lv[g.key] || 1;
        const score = best ? '最佳 ' + best + g.unit : '';
        return `<button class="stall" data-game="${g.key}" style="background-image:url('${ART.getSrc(g.scene)}')">
        <small>${locked ? 'Lv.' + g.gate[0] + ' 开放' : '第 ' + level + ' 关'}</small><i>${g.duration(level)}</i>
        <img src="${ART.getSrc(g.art)}" alt=""><span><b>${g.name}</b>${locked || score ? '<em>' + (locked ? g.gate[1] + ' 金币解锁' : score) + '</em>' : ''}
        <strong>${locked ? '' : g.key === 'flight' ? '45秒约' : g.key === 'water' ? '全上桌' : '达标'}${locked ? '' : '<img src="' + ART.getSrc('ui_bolt') + '" alt="体力">+' + standardReward(g, level)}${g.key==='flight'?'<img alt="金币" src="'+ART.getSrc('ui_coin')+'">+'+GAME.flightCoins({kills:32,bossRound:1}):''}</strong></span></button>`;
      }).join('')}
      <button id="btn-lottery"><img src="${ART.getSrc('slot_cabinet')}" alt=""><span><b>幸运票亭</b></span><em>${GAME.ticketLabel()} ›</em></button>
      </div></section>`;
    GAME.sceneLife(document.querySelector('.pier'));
    $('btn-lottery').onclick = GAME.openTickets;
    $('arcade-goals').onclick = GAME.showAchievements;
    const stalls = [...$('arcade-modal-body').querySelectorAll('[data-game]')];
    for (const el of stalls) {
      const key = el.dataset.game;
      el.onclick = () => start(key, lv[key] || 1);
    }
    const catBtns = [...$('arcade-modal-body').querySelectorAll('[data-cat]')];
    for (const btn of catBtns) {
      btn.onclick = () => {
        const keys = arcadeCategories[+btn.dataset.cat][1];
        for (const item of catBtns) item.setAttribute('aria-pressed', String(item === btn));
        for (const stall of stalls) stall.hidden = !!keys.length && !keys.includes(stall.dataset.game);
        $('arcade-modal-body').scrollTop = 0;
      };
    }
    $('arcade-modal-body').scrollTop = 0;
    const notice = $('mg-lobby-cooldown');
    const supplies = $('arcade-modal-body').querySelector('.supply-strip');
    supplies.onclick = (e) => {
      const route = e.target.closest('[data-supply]');
      if (route) GAME.openSupply(+route.dataset.supply);
    };
    let lastCards = '';
    function updateLobbyCooldown() {
      const cards = GAME.readySupplies();
      const stamp = JSON.stringify(cards);
      if (stamp !== lastCards) {
        lastCards = stamp;
        supplies.hidden = !cards.length;
        supplies.innerHTML = cards
          .map(
            (c) =>
              `<button data-supply="${c.tab}"><img src="${ART.getSrc(c.icon)}" alt="">${c.label} ×${c.count} ›</button>`,
          )
          .join('');
      }
      let available = 0,
        ticking = false;
      const relief = emergencyGame();
      stalls.forEach((el, i) => {
        const game = GAMES[i],
          key = game.key;
        const remaining = remainingCooldown(key);
        const locked = game.gate && !GAME.gameUnlocked(key);
        el.disabled = remaining > 0 && key !== relief;
        el.classList.toggle('station-locked', !!locked);
        el.classList.toggle('station-relief', key === relief);
        if (remaining > 0) ticking = true;
        if (!el.disabled && !locked) available++;
        const text =
          key === relief
            ? '应急补给'
            : locked
              ? 'Lv.' + game.gate[0] + ' 开放'
              : remaining > 0
                ? '休息 ' + Math.ceil(remaining / 1000) + ' 秒'
                : '第 ' + (lv[key] || 1) + ' 关';
        const label = el.querySelector('small');
        if (label.textContent !== text) label.textContent = text;
      });
      const status = relief
        ? '应急开放'
        : available
          ? '体力 ' + GAME.energy() + '　·　' + available + ' 项可玩'
          : '休息中';
      if (notice.textContent !== status) notice.textContent = status;
      cooldownTicker = setTimeout(updateLobbyCooldown, ticking ? 500 : 1500);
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
  /* BOUTIQUE_GAMES */
  function start(key, level) {
    if (remainingCooldown(key) > 0 && key !== emergencyGame()) {
      renderLobby(levels());
      return;
    }
    const game = GAMES.find((x) => x.key === key) || GAMES[0];
    if (game.gate && !GAME.gameUnlocked(key)) {
      GAME.unlockGame(key, ...game.gate);
      renderLobby();
      return;
    }
    $('toast-box').replaceChildren();
    if (['fishing', 'fruit', 'target', 'surf'].includes(key)) boutiquePlay(level, game);
    else if (key === 'memory') memoryGame(level, game);
    else if (key === 'catch') catchGame(level, game);
    else if (key === 'bubble') tide(level, game);
    else if (key === 'pets') petMatch(level, game);
    else if (key === 'water') grill(level, game);
    else {
      const arena = stage(
        '按住任意位置拖动 · 保护机身中央的光点',
        game,
        level,
        '⚡ +0',
        '海隼突击',
        '准备起飞',
        `<button class="arcade-action" id="flight-cashout">返航结算</button>`,
      );
      const sea=window.FLIGHT_SEA;
      for(const key of [sea.bossAt(level).sprite, ...sea.mobKinds.map(k=>'sky-mob-'+k), ...Object.keys(sea.names).map(k=>'sky-loot-'+k)])
        drawSprite(arena.ctx,key,-999,-999,1,1);
      cleanupFn = window.startFlight(arena, level, 0, drawSprite);
    }
    mountRound(game, level);
  }

  const tideGoal = (level) => 30 + Math.min(12, (level - 1) * 2);
  const tideDuration = (level) => Math.max(17, 21 - (level - 1) * 0.45);
  // Movement and the return quote use the same tide and step costs.
  function tide(level, game) {
    const s = stage(
      '滑动竹篓拾贝，涨潮前回岸。',
      game,
      level,
      '⚡ +0',
      '赶海抢滩',
      '滑动浅滩拾贝',
      `<button class="arcade-action" id="tide-return">上岸结算</button>`,
    );
    const { canvas, ctx, stat, setReward, finish, toast } = s,
      cols = 5,
      rows = 6,
      size = 62,
      ox = 40,
      oy = 136;

    const passGoal = tideGoal(level);
    const tideMax = tideDuration(level);
    const dryCost = 0.38 + Math.min(0.06, (level - 1) * 0.007);
    let time = tideMax,
      cargo = 0,
      pos = { r: 5, c: 2 },
      running = true,
      last = s.now(),
      warnedFlood = false,
      notifiedPass = false,
      combo = 0,
      comboUntil = 0;

    function calcTideStamina(c) {
      if (c <= 0) return 0;

      return GAME_DATA.progressReward(c, passGoal);
    }

    const loot = Array.from({ length: rows }, () => Array(cols).fill(null));
    const candidates = [];
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols; c++) candidates.push([r, c]);
    const leftGold = Math.random() < 0.5;
    loot[0][leftGold ? 0 : 4] = { sp: 'shell_10', val: 4, tag: '皇冠金贝+4', gold: true };
    loot[0][2] = { sp: 'shell_10', val: 4, tag: '皇冠金贝+4', gold: true };
    loot[0][leftGold ? 4 : 0] = { sp: 'build7', val: 3, tag: '黄金蟹+3', crab: true };
    loot[1][1] = { sp: 'seafood_6', val: 3, tag: '大青蟹+3', crab: true };
    loot[1][3] = { sp: 'seafood_6', val: 3, tag: '大青蟹+3', crab: true };

    const pearlSide = leftGold ? 4 : 0;
    loot[2][pearlSide] = { sp: 'build8', val: 5, tag: '珍珠 +5', pearl: true };
    loot[3][Math.random() < 0.5 ? 1 : 3] = { sp: 'build6', val: -1, tag: '垃圾 −1', trash: true };
    if (level >= 4)
      loot[1][Math.random() < 0.5 ? 0 : 4] = { sp: 'build6', val: -1, tag: '垃圾 −1', trash: true };
    for (const c of [1, 2, 3]) loot[4][c] = { sp: 'shell_2', val: 1, tag: '+1' };

    let totalVal = loot.flat().reduce((sum, v) => sum + Math.max(0, v?.val || 0), 0);
    const maxSpawnVal = passGoal + 12;
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    for (const [r, c] of candidates) {
      if (totalVal >= maxSpawnVal) break;
      if (loot[r][c]) continue;
      if (r <= 1) {
        loot[r][c] =
          Math.random() < 0.5
            ? { sp: 'seafood_2', val: 2, tag: '海虾+2' }
            : { sp: 'shell_5', val: 2, tag: '彩螺+2' };
        totalVal += 2;
      } else if (r <= 3) {
        const two = Math.random() < 0.55;
        loot[r][c] = two ? { sp: 'shell_5', val: 2, tag: '彩螺+2' } : { sp: 'shell_3', val: 1, tag: '+1' };
        totalVal += two ? 2 : 1;
      } else {
        loot[r][c] = { sp: 'shell_2', val: 1, tag: '+1' };
        totalVal += 1;
      }
    }

    // One commission per tide. Whichever set is completed first pays out.
    let shells = 0,
      pearl = false,
      gold = false,
      bargain = '';
    function pickContract(item) {
      if (bargain) return;
      if (item.val === 1) shells++;
      if (item.pearl) pearl = true;
      if (item.gold) gold = true;
      if (shells >= 3) {
        bargain = '浅滩';
        time += 2.5;
        // A receding wave reveals a second line of pearls. Pick them up
        // manually, with no direct score for triggering the tide.
        for (const [r, c] of [
          [3, 2],
          [2, 1],
          [2, 3],
          [1, 2],
        ]) {
          if (pos.r !== r || pos.c !== c) loot[r][c] = { sp: 'build8', val: 5, tag: '潮珠 +5', pearl: true };
        }
      } else if (pearl && gold) {
        bargain = '深海';
        cargo += 5;
      }
      if (bargain) play('cue', 'rare');
    }
    const retBtn = $('tide-return');
    function tideLine(t) {
      return oy - 12 + clamp(1 - t / tideMax, 0, 1) * (rows * size - 22);
    }
    function wet(r, t) {
      return r < rows - 1 && oy + (r + 0.5) * size < tideLine(t);
    }
    function stepCost(r, t) {
      return r === rows - 1 ? 0.26 : dryCost * (wet(r, t) ? 1.6 : 1);
    }
    function homeCost() {
      let cost = 0;
      for (let r = pos.r + 1; r < rows; r++) cost += stepCost(r, time - cost);
      return Math.ceil(cost * 10) / 10;
    }
    function syncHud() {
      const curStam = calcTideStamina(cargo);
      setReward('⚡ +' + GAME.arcadePayout(game.key, curStam));
      stat.textContent = '海货 ' + cargo + '/' + passGoal + ' 分 · ' + Math.max(0, time).toFixed(1) + ' 秒';
      const cost = homeCost();
      const label =
        pos.r === rows - 1 ? '上岸结算' : cost > time ? '抢救 35%' : '回岸 ' + cost.toFixed(1) + ' 秒';
      if (retBtn.textContent !== label) retBtn.textContent = label;
      retBtn.disabled = cargo <= 0;
    }

    let lastTideTick = -1;
    let basketX = pos.c,
      basketY = pos.r,
      drawTime = s.now(),
      pickup = null,
      washedCount = 0;

    function getTideFront() {
      return tideLine(time);
    }
    function draw() {
      const now = s.now();
      if (!drawSprite(ctx, 'tide_scene', 0, 0, 390, 620)) bg(ctx, '#216c7e', '#dbac71');
      ctx.textBaseline = 'alphabetic';
      const front = getTideFront(now);

      // 冲刷走已被深水完全吞没太久的海货（制造必须抢先下海的紧迫感！）
      for (let r = 0; r < 5; r++) {
        const cellCenterY = oy + r * size + size * 0.5;
        if (front - cellCenterY > 56) {
          for (let c = 0; c < cols; c++) {
            if (loot[r][c]) {
              loot[r][c] = null;
              washedCount++;
              if (washedCount === 1) toast('涨潮了');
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
            cellBg =
              cargo > 0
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
              ctx.fillStyle = item.gold
                ? 'rgba(255, 218, 75, 0.34)'
                : item.pearl
                  ? 'rgba(171, 224, 255, 0.36)'
                  : item.trash
                    ? 'rgba(90, 88, 82, 0.45)'
                    : 'rgba(255, 120, 82, 0.28)';
              ctx.fill();
              ctx.restore();
            }
            drawSprite(ctx, item.sp, x + 7 + thepulse(dangerSoon, now), y + 5, 44, 44);
            // 分值角标
            if (item.val >= 2 || item.trash || !bargain) {
              rounded(
                ctx,
                x + 33,
                y + 38,
                22,
                15,
                7,
                item.trash ? '#ad3933' : item.gold ? '#a75506' : '#0f5257',
              );
              ctx.fillStyle = '#fff9db';
              ctx.font = 'bold 10px system-ui';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(item.trash ? '−1' : item.val === 1 ? '贝' : '+' + item.val, x + 44, y + 45.5);
            }
          }
        }
      }

      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      const cost = homeCost(),
        warning = cost > 0 && time - cost < 2;
      const ashore = pos.r === rows - 1;
      const advice = warning
        ? '快回岸，超时只留 35%'
        : ashore && !cargo
          ? '往上划'
          : now < comboUntil && combo >= 2
            ? combo + ' 连拾' + (combo >= 3 ? '　每件 +1' : '')
            : '';
      if (advice) {
        rounded(ctx, 82, 543, 226, 36, 16, warning ? '#883928eb' : '#073d48db');
        ctx.fillStyle = '#fff8da';
        ctx.font = 'bold 15px system-ui';
        ctx.fillText(advice, 195, 562, 214);
      }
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
          ctx.shadowColor = '#283337';
          ctx.shadowBlur = 5;
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#163d49';
          const px = clamp(bx, 84, 306),
            py = by - 22 - 34 * t;
          ctx.strokeText(pickup.text, px, py, 155);
          ctx.fillText(pickup.text, px, py, 155);
          ctx.restore();
        }
      }

      ctx.textBaseline = 'alphabetic';
      const urgent = time <= 7.5 || inWater;
      if (urgent) {
        ctx.save();
        ctx.strokeStyle = `rgba(251, 113, 133, ${0.42 + 0.35 * Math.sin(now / 120)})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(4, 4, 382, 612);
        ctx.restore();
      }

      ctx.textAlign = 'center';
      ctx.font = 'bold 14px system-ui';
      if (!bargain) {
        rounded(ctx, 20, 98, 157, 31, 11, '#1c6154f0');
        rounded(ctx, 182, 98, 188, 31, 11, '#804722f0');
        ctx.fillStyle = '#fff7d5';
        ctx.fillText('小贝 ' + shells + '/3  退潮寻珠', 98, 119, 148);
        ctx.fillText('金贝' + (gold ? '✓' : '') + ' + 珍珠' + (pearl ? '✓' : '') + ' 换 5 分', 276, 119, 177);
      } else {
        rounded(ctx, 58, 98, 274, 31, 12, '#155a48ee');
        ctx.fillStyle = '#fff4b7';
        ctx.fillText(bargain === '深海' ? '深海 +5 分' : '退潮 +2.5 秒', 195, 119);
      }
      const curStam = calcTideStamina(cargo);
      rounded(ctx, 20, 36, 350, 58, 16, urgent ? 'rgba(110, 22, 35, 0.78)' : 'rgba(4, 48, 66, 0.74)');
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.font = 'bold 13.5px system-ui';
      ctx.fillText(`竹篓 ${cargo} / ${passGoal}　体力 +${GAME.arcadePayout(game.key, curStam)}`, 34, 58);
      // 完成目标后仍可继续收集。
      rounded(ctx, 34, 69, 202, 10, 5, 'rgba(255,255,255,0.18)');
      rounded(ctx, 34, 69, 202 * fillRatio, 10, 5, cargo >= passGoal ? '#4ade80' : '#fbbf24');

      ctx.textAlign = 'right';
      ctx.fillStyle = urgent ? '#fda4af' : '#fef08a';
      ctx.font = 'bold 17px system-ui';
      ctx.fillText(`${time.toFixed(1)} 秒`, 354, 66);
    }

    function thepulse(danger, now) {
      return danger ? Math.sin(now / 95) * 2.2 : 0;
    }

    function settleOnTimeOut() {
      if (!running || s.done()) return;
      time = 0;
      running = false;
      if (pos.r === rows - 1 && cargo > 0) {
        const win = cargo >= passGoal;
        finish(win, `海货 ${cargo} 分`, calcTideStamina(cargo), 'bubble', level + Number(win), cargo, {
          bargain,
        });
      } else {
        finish(false, '落水，保住了 35% 体力', calcTideStamina(cargo), 'bubble', level, cargo, {
          washed: true,
        });
      }
    }

    function step(r, c) {
      if (!running || s.done()) return;
      if (Math.abs(r - pos.r) + Math.abs(c - pos.c) !== 1) {
        toast('沿相邻格滑动');
        return;
      }
      const now = s.now(),
        submerged = wet(r, time);
      time -= stepCost(r, time);
      if (time < 0) return settleOnTimeOut();
      pos = { r, c };
      if (submerged && !warnedFlood) {
        warnedFlood = true;
        toast('深水减速');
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
          GAME.recordStat('streak', combo);
          const comboBonus = combo >= 3 ? 1 : 0;
          cargo += it.val + comboBonus;
          pickContract(it);
          pickup = { text: it.tag + (comboBonus ? ' · 连拾 +1' : ''), start: now };
        }
        loot[r][c] = null;
        if (it.trash) play('playError');
        else play('cue', it.pearl || it.gold ? 'rare' : 'splash', combo);
        if (cargo >= passGoal && !notifiedPass) {
          notifiedPass = true;
          play('cue', 'full');
          toast('满篓了');
        }
      } else {
        play('playTap');
      }

      syncHud();

      // 剩余不到 2.2 秒或浅滩已捡空时踩上底排海岸，自动安全冲岸领全奖！
      const anyLootLeft = loot.some((row) => row.some((item) => item?.val > 0));
      if (r === rows - 1 && cargo > 0 && (!anyLootLeft || time <= 2.2)) {
        returnHome();
        return;
      }
      if (time <= 0) {
        settleOnTimeOut();
      }
    }

    // Interpolate crossed cells when the OS coalesces fast swipes. A fresh
    // tap at a distant cell does not teleport the basket.
    let pointer = null;
    function cellAt(e) {
      const p = point(canvas, e),
        r = Math.floor((p.y - oy) / size),
        c = Math.floor((p.x - ox) / size);
      return r >= 0 && r < rows && c >= 0 && c < cols ? { r, c } : null;
    }
    function trace(e) {
      if (!running || s.done() || s.paused() || pointer !== e.pointerId) return;
      const target = cellAt(e);
      if (!target) return;
      const dr = target.r - pos.r,
        dc = target.c - pos.c;
      let i = 0,
        j = 0;
      while (running && (i < Math.abs(dr) || j < Math.abs(dc))) {
        if ((2 * i + 1) * Math.abs(dc) <= (2 * j + 1) * Math.abs(dr)) {
          step(pos.r + Math.sign(dr), pos.c);
          i++;
        } else {
          step(pos.r, pos.c + Math.sign(dc));
          j++;
        }
      }
    }
    function returnHome() {
      if (!running || s.done()) return;
      if (cargo <= 0) {
        toast('竹篓还是空的');
        return;
      }
      if (time < homeCost()) return settleOnTimeOut();
      time -= homeCost();
      running = false;
      const win = cargo >= passGoal;
      const earned = calcTideStamina(cargo);
      finish(win, '带回 ' + cargo + ' 分海货', earned, 'bubble', level + Number(win), cargo, {
        bargain,
      });
    }

    $('tide-return').onclick = returnHome;
    canvas.onpointerdown = (e) => {
      if (pointer !== null || s.paused() || !running) return;
      const hit = cellAt(e);
      if (!hit) return;
      if (Math.abs(hit.r - pos.r) + Math.abs(hit.c - pos.c) > 1) {
        toast('从竹篓起划');
        return;
      }
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
      trace(e);
    };
    canvas.onpointermove = (e) => {
      for (const past of e.getCoalescedEvents?.() || []) trace(past);
      trace(e);
    };
    canvas.onpointerup = (e) => {
      trace(e);
      if (pointer === e.pointerId) pointer = null;
    };
    canvas.onlostpointercapture = canvas.onpointercancel = () => {
      pointer = null;
    };
    s.onHold = () => {
      pointer = null;
    };
    s.preview = draw;
    cleanupFn = () => {
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onlostpointercapture =
        canvas.onpointercancel =
          null;
    };
    syncHud();
    function loop(now) {
      if (!running || s.done()) return;
      time -= Math.min(0.12, (now - last) / 1000);
      last = now;
      if (Math.ceil(time * 10) !== lastTideTick) {
        lastTideTick = Math.ceil(time * 10);
        syncHud();
      }
      if (time <= 0) {
        settleOnTimeOut();
        return;
      }
      draw();
      rafId = s.frame(loop);
    }
    loop(last);
  }

  // =========================================================================
  // 萌宠对对碰（随时结算 · 消除组数越多体力奖励越高 + 四连十字闪电清屏）
  // =========================================================================
  const petGoal = (level) => 13 + Math.min(17, (level - 1) * 3);
  function petMatch(level, game) {
    const ALL_PETS = ['pet_cat', 'pet_dog', 'pet_panda', 'pet_bunny', 'pet_duck', 'pet_fox', 'pet_otter'];
    const petKinds = Math.min(ALL_PETS.length, 5 + Math.floor((level - 1) / 2));
    const PETS = ALL_PETS.slice(0, petKinds);

    const N = 6;
    const CELL = 55;
    const OX = Math.round((390 - N * CELL) / 2); // 30
    const OY = 162;

    const passGroups = petGoal(level);
    const maxTime = 40;
    const shuffleCost = 2.5;

    const s = stage(
      '交换相邻宠物，凑齐三只。',
      game,
      level,
      '⚡ +0',
      '随时结算 · 多消多得',
      '已消 0 组',
      `<button class="arcade-action" id="pet-settle" >结算</button><button class="arcade-exit" id="pet-shuffle">洗牌 −2.5s</button>`,
    );
    const { canvas, ctx, stat, setReward, finish, toast } = s;

    // 预加载动物贴图保证首帧丝滑显示
    ['pet_scene', ...PETS].forEach((k) => drawSprite(ctx, k, -999, -999, 1, 1));

    let grid = Array.from({ length: N }, () => Array(N).fill(null));
    let timeLeft = maxTime;
    let cleared = 0;
    let groups = 0;
    let notifiedPass = false,
      cashPending = false;
    let charge = 0,
      paws = 0,
      selecting = false,
      extraSeconds = 0,
      bestChain = 0;
    const powerMax = 4;
    const orb = { x: 195, y: 552 };
    const reduced =
      document.body.classList.contains('eco') ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let selected = null;
    let dragStart = null;
    let busy = false;
    let running = true;
    let last = s.now();
    let lastAct = s.now();
    let hintPair = null;
    let effects = []; // 爆炸星光与激光线特效

    const settleBtn = $('pet-settle');
    const shuffleBtn = $('pet-shuffle');
    function calcPetStamina(g) {
      if (g <= 0) return 0;

      return GAME_DATA.progressReward(g, passGroups);
    }

    function syncPetHud() {
      const curStam = calcPetStamina(groups);
      setReward(`⚡ +${GAME.arcadePayout(game.key, curStam)}`);
      stat.textContent = `已消 ${groups} 组 (${cleared}只) · 剩 ${Math.max(0, timeLeft).toFixed(1)}s`;
      if (settleBtn) {
        const label = cashPending ? '连锁结算中' : '结算';
        if (settleBtn.textContent !== label) settleBtn.textContent = label;
        settleBtn.disabled = cashPending || (!groups && !busy);
      }
      const locked = busy || timeLeft <= shuffleCost || selecting;
      if (shuffleBtn.disabled !== locked) shuffleBtn.disabled = locked;
    }

    function settleNow(isTimeout = false) {
      if (!running || s.done()) return;
      if (busy) {
        cashPending = true;
        syncPetHud();
        return;
      }
      if (!isTimeout && groups <= 0) {
        toast('还没消除');
        return;
      }
      running = false;
      const earned = calcPetStamina(groups);
      const win = groups >= passGroups;
      const title = '消除 ' + groups + ' 组';
      finish(win, title, earned, 'pets', level + Number(win), groups, {
        paws,
        note: bestChain > 1 ? bestChain + ' 连消' : '',
      });
    }

    function makeCell(kind, bomb = false, dropY = 0) {
      return { kind, bomb, offsetX: 0, offsetY: dropY, scale: 1 };
    }

    function randomPet(avoid1 = null, avoid2 = null) {
      const pool = PETS.filter((p) => p !== avoid1 && p !== avoid2);
      return pool[Math.floor(Math.random() * pool.length)];
    }

    function dealBoard(opening = false) {
      selected = dragStart = hintPair = null;
      lastAct = s.now();
      function fill(corner) {
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const avoidH = c >= 2 && grid[r][c - 1].kind === grid[r][c - 2].kind ? grid[r][c - 1].kind : null;
            const avoidV = r >= 2 && grid[r - 1][c].kind === grid[r - 2][c].kind ? grid[r - 1][c].kind : null;
            const kind = corner?.[r]?.[c] ?? randomPet(avoidH, avoidV);
            const old = grid[r][c];
            // Keep any earned row, column or rainbow power at its current position.
            grid[r][c] = { ...old, ...makeCell(kind, !!old?.bomb, opening ? 0 : -28) };
          }
        }
      }
      fill();
      if (!findValidMove()) {
        // A B A above _ A _ always permits swapping the middle pair. Fill the
        // rest with the same no-three rule, even if random keeps repeating.
        const [a, b] = PETS;
        fill([
          [a, b, a],
          [null, a],
        ]);
      }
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
      for (let r = 1; r < N - 1; r++)
        for (let c = 1; c < N - 1; c++) {
          if (
            matched[r][c] &&
            [grid[r - 1][c], grid[r + 1][c], grid[r][c - 1], grid[r][c + 1]].every(
              (cell) => cell.kind === grid[r][c].kind,
            )
          )
            newBombs.push({ r, c, kind: grid[r][c]?.kind, mode: 'cross' });
        }
      return { matched, count, groupCount, newBombs };
    }

    function findValidMove() {
      const trySwapCheck = (r1, c1, r2, c2) => {
        if (grid[r1][c1].bomb || grid[r2][c2].bomb) return true;
        const t = grid[r1][c1];
        grid[r1][c1] = grid[r2][c2];
        grid[r2][c2] = t;
        const ok = findMatches().count > 0;
        grid[r2][c2] = grid[r1][c1];
        grid[r1][c1] = t;
        return ok;
      };
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (c + 1 < N && trySwapCheck(r, c, r, c + 1))
            return [
              [r, c],
              [r, c + 1],
            ];
          if (r + 1 < N && trySwapCheck(r, c, r + 1, c))
            return [
              [r, c],
              [r + 1, c],
            ];
        }
      }
      return null;
    }

    function spawnPopFX(r, c, beam = null) {
      const cx = OX + c * CELL + CELL / 2;
      const cy = OY + r * CELL + CELL / 2;
      for (let i = 0; i < (reduced ? 2 : 5) && effects.length < 230; i++) {
        const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
        const spd = 2 + Math.random() * 3.5;
        effects.push({
          type: 'spark',
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1,
          col: ['#fde047', '#f472b6', '#67e8f9', '#a7f3d0'][i % 4],
          life: 1,
        });
      }
      if (beam && beam !== 'rainbow') {
        effects.push({ type: 'beam', r, c, beam, life: 1 });
      }
    }

    // Player-triggered powers and dropped matches use the same queue. Every
    // special touched in this step fires exactly once, even across two beams.
    function resolveCascades(chainStep = 1, triggers = [], color = null) {
      if (!running || s.done()) return;
      const { matched, count, groupCount, newBombs } = findMatches();
      if (!count && !triggers.length && !color) {
        if (!findValidMove()) {
          dealBoard();
          toast('自动洗牌');
        }
        busy = false;
        if (cashPending || timeLeft <= 0) return settleNow(timeLeft <= 0);
        syncPetHud();
        return;
      }
      const queue = [],
        fired = new Set();
      function mark(r, c) {
        matched[r][c] = true;
        if (grid[r][c].bomb && !fired.has(r * N + c)) {
          fired.add(r * N + c);
          queue.push([r, c]);
        }
      }
      function paintKind(kind) {
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (grid[r][c].kind === kind) mark(r, c);
      }
      for (const [r, c] of triggers) mark(r, c);
      if (color) paintKind(color);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (matched[r][c]) mark(r, c);
      const paired = triggers.length === 2;
      while (queue.length) {
        const [r, c] = queue.shift(),
          tile = grid[r][c];
        const manual = triggers.find(([br, bc]) => br === r && bc === c);
        const mode = tile.rainbow ? 'rainbow' : paired && manual ? 'cross' : tile.mode || 'cross';
        spawnPopFX(r, c, mode);
        if (mode === 'rainbow') paintKind(manual?.[2] || tile.kind);
        for (let k = 0; k < N; k++) {
          if (mode === 'cross' || mode === 'row') mark(r, k);
          if (mode === 'cross' || mode === 'col') mark(k, c);
        }
      }
      const bombExtraGroups = 2 * fired.size + (paired ? 1 : 0) + (color ? 1 : 0);
      if (paired) toast('双闪合击！');
      bestChain = Math.max(bestChain, chainStep);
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
      const bombRank = (b) => (b.rainbow ? 3 : b.mode === 'cross' ? 2 : 1);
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
      GAME.recordStat('cascade', chainStep);
      play('cue', 'match', chainStep + Math.min(3, bombExtraGroups));
      syncPetHud();

      const bonusSec = chainStep > 1 ? Math.min(8 - extraSeconds, 1.2, 0.4 * chainStep) : 0;
      if (bonusSec > 0) {
        extraSeconds += bonusSec;
        timeLeft += bonusSec;
      }
      if (groups >= passGroups && !notifiedPass) {
        notifiedPass = true;
        play('cue', 'full');
        toast('过关了');
      } else if (chainStep > 1) {
        toast(
          chainStep +
            ' 连消 · +' +
            (Math.max(1, groupCount) + bombExtraGroups) +
            ' 组' +
            (bonusSec > 0 ? ' · +' + bonusSec.toFixed(1) + ' 秒' : ''),
        );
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
          grid[r][c] = makeCell(
            PETS[Math.floor(Math.random() * PETS.length)],
            false,
            -(writeR - r + 1.5) * CELL,
          );
        }
      }

      later(
        () => {
          if (running && !s.done()) resolveCascades(chainStep + 1);
        },
        reduced ? 155 : 202,
      );
    }

    function attemptSwap(r1, c1, r2, c2) {
      if (busy || !running || s.done() || timeLeft <= 0) return;
      if (r2 < 0 || r2 >= N || c2 < 0 || c2 >= N) return;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;

      busy = true;
      selected = null;
      hintPair = null;
      lastAct = s.now();

      const a = grid[r1][c1],
        b = grid[r2][c2];
      grid[r1][c1] = b;
      grid[r2][c2] = a;
      b.offsetX = (c2 - c1) * CELL;
      b.offsetY = (r2 - r1) * CELL;
      a.offsetX = (c1 - c2) * CELL;
      a.offsetY = (r1 - r2) * CELL;

      const triggers = [];
      if (a.bomb) triggers.push([r2, c2, b.kind]);
      if (b.bomb) triggers.push([r1, c1, a.kind]);
      if (triggers.length || findMatches().count > 0) {
        play(triggers.length ? 'playCritSpawn' : 'playTap');
        charge = Math.min(powerMax, charge + 1);
        later(() => resolveCascades(1, triggers), 120);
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
          if (cashPending || timeLeft <= 0) {
            cashPending = false;
            if (groups || timeLeft <= 0) settleNow(timeLeft <= 0);
          }
          syncPetHud();
        }, 145);
      }
    }

    function toCell(p) {
      const c = Math.floor((p.x - OX) / CELL);
      const r = Math.floor((p.y - OY) / CELL);
      if (r >= 0 && r < N && c >= 0 && c < N) return { r, c };
      return null;
    }

    canvas.onpointerdown = (e) => {
      if (busy || !running || s.done() || s.paused() || dragStart || timeLeft <= 0) return;
      const p = point(canvas, e);
      if (Math.abs(p.y - orb.y) < 31 && Math.abs(p.x - orb.x) < 126) {
        if (charge < powerMax) return toast('还差 ' + (powerMax - charge) + ' 次三消');
        selecting = !selecting;
        selected = null;
        hintPair = null;
        lastAct = s.now();
        play('playTap');
        syncPetHud();
        return;
      }
      const hit = toCell(p);
      if (selecting && hit) {
        const kind = grid[hit.r][hit.c].kind;
        selecting = false;
        charge = 0;
        paws++;
        busy = true;
        lastAct = s.now();
        play('playCritSpawn');
        resolveCascades(1, [], kind);
        return;
      }
      canvas.setPointerCapture(e.pointerId);
      if (!hit) {
        selected = null;
        return;
      }
      dragStart = { id: e.pointerId, x: p.x, y: p.y, r: hit.r, c: hit.c, swapped: false };

      if (selected && Math.abs(selected.r - hit.r) + Math.abs(selected.c - hit.c) === 1) {
        dragStart.swapped = true;
        attemptSwap(selected.r, selected.c, hit.r, hit.c);
      } else {
        selected = hit;
        if (grid[hit.r][hit.c]) grid[hit.r][hit.c].scale = 1.16;
        play('playTap');
      }
    };

    canvas.onpointermove = (e) => {
      if (!dragStart || e.pointerId !== dragStart.id || dragStart.swapped || busy) return;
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
    canvas.onpointerup =
      canvas.onpointercancel =
      canvas.onlostpointercapture =
        (e) => {
          if (!e || dragStart?.id === e.pointerId) dragStart = null;
        };
    s.onHold = () => {
      dragStart = null;
    };
    s.preview = () => draw(s.now());

    if (settleBtn) settleBtn.onclick = () => settleNow(false);

    shuffleBtn.onclick = () => {
      if (busy || !running || s.done() || s.paused() || selecting || timeLeft <= shuffleCost) return;
      timeLeft -= shuffleCost;
      dealBoard();
      syncPetHud();
      play('playTap');
    };

    cleanupFn = () => {
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onlostpointercapture =
          null;
    };

    let lastDraw = s.now();
    function draw(now) {
      const frames = clamp((now - lastDraw) * 0.06, 0, 3);
      lastDraw = now;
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
      ctx.fillText(
        `已消 ${groups} / ${passGroups} 组　体力 +${GAME.arcadePayout(game.key, curStam)}`,
        34,
        65,
      );
      rounded(ctx, 34, 77, 204, 11, 6, 'rgba(255,255,255,0.18)');
      rounded(ctx, 34, 77, 204 * ratio, 11, 6, ratio >= 1 ? '#4ade80' : '#f472b6');

      ctx.textAlign = 'right';
      ctx.fillStyle = urgent ? '#fda4af' : '#fef08a';
      ctx.font = 'bold 18px system-ui';
      ctx.fillText(`${timeLeft.toFixed(1)} 秒`, 354, 73);

      const helper = selecting ? '点一只，清同类' : hintPair ? '交换亮起的两只' : !groups ? '滑动凑三只' : '';
      if (helper) {
        rounded(ctx, 98, 111, 194, 31, 14, '#123c45d9');
        ctx.fillStyle = '#fff5cf';
        ctx.font = 'bold 14px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(helper, 195, 132);
      }
      // 木栈道半透明柔和棋盘外框
      rounded(ctx, OX - 9, OY - 9, N * CELL + 18, N * CELL + 18, 22, 'rgba(28, 52, 64, 0.62)');

      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const x = OX + c * CELL;
          const y = OY + r * CELL;
          const isSel = selected && selected.r === r && selected.c === c;
          const isHint =
            hintPair &&
            ((hintPair[0][0] === r && hintPair[0][1] === c) ||
              (hintPair[1][0] === r && hintPair[1][1] === c));

          rounded(
            ctx,
            x + 2,
            y + 2,
            CELL - 4,
            CELL - 4,
            13,
            isSel
              ? 'rgba(254, 240, 138, 0.48)'
              : isHint
                ? 'rgba(88,255,208,.75)'
                : (r + c) % 2
                  ? 'rgba(255, 250, 240, 0.28)'
                  : 'rgba(255, 255, 255, 0.18)',
          );

          const cell = grid[r][c];
          if (!cell) continue;

          // 弹簧平滑归位动画
          cell.offsetX *= 0.72 ** frames;
          cell.offsetY *= 0.74 ** frames;
          cell.scale += (1 - cell.scale) * (1 - 0.78 ** frames);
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
            const mark =
              cell.mode === 'rainbow' ? '🌈' : cell.mode === 'row' ? '↔' : cell.mode === 'col' ? '↕' : '✚';
            ctx.fillText(mark, cx + sz * 0.48, cy + sz * 0.44);
          }
        }
      }

      // 绘制十字闪电光束与爆裂星光特效
      effects = effects.filter((fx) => {
        fx.life -= (fx.type === 'beam' ? 0.08 : 0.055) * frames;
        if (fx.life <= 0) return false;
        ctx.save();
        ctx.globalAlpha = fx.life;
        if (fx.type === 'beam') {
          const by = OY + fx.r * CELL + CELL / 2;
          const bx = OX + fx.c * CELL + CELL / 2;
          ctx.fillStyle = '#fef08a';
          if (fx.beam !== 'col') ctx.fillRect(OX, by - 9 * fx.life, N * CELL, 18 * fx.life);
          if (fx.beam !== 'row') ctx.fillRect(bx - 9 * fx.life, OY, 18 * fx.life, N * CELL);
        } else {
          fx.x += fx.vx * frames;
          fx.y += fx.vy * frames;
          fx.vy += 0.14 * frames;
          ctx.fillStyle = fx.col;
          ctx.beginPath();
          ctx.arc(fx.x, fx.y, 4.2 * fx.life, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return true;
      });

      ctx.textAlign = 'center';
      const ready = charge === powerMax;
      rounded(ctx, 69, 523, 252, 58, 24, ready ? '#ffde83' : '#123d4ce8');
      rounded(ctx, 72, 526, 246, 52, 22, ready ? '#9c4561' : '#205164');
      ctx.fillStyle = ready ? '#fff4b0' : '#fffcf0';
      ctx.font = 'bold 17px system-ui';
      ctx.fillText(
        selecting ? '取消选取' : ready ? '使用彩虹爪' : '彩虹爪  ' + charge + ' / ' + powerMax,
        195,
        550,
      );
      for (let k = 0; k < powerMax; k++)
        rounded(
          ctx,
          112 + 43 * k,
          560,
          37,
          7,
          4,
          k < charge ? ['#ffbb69', '#ff96a6', '#80f4de', '#f9e98b'][k] : '#112f46',
        );
    }

    dealBoard(true);
    syncPetHud();

    function loop(now) {
      if (!running || s.done()) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      timeLeft -= dt;
      syncPetHud();

      if (!selecting && !busy && now - lastAct > 2900 && !hintPair) {
        hintPair = findValidMove();
      }

      if (timeLeft <= 0 && !busy) {
        timeLeft = 0;
        settleNow(true);
        return;
      }

      draw(now);
      rafId = s.frame(loop);
    }
    loop(last);
  }

  const grillCount = (level) => (level < 3 ? 3 : level < 6 ? 4 : level < 10 ? 5 : 6);
  const grillDuration = (level) => (level < 3 ? 17 : level < 10 ? 18 : 19);
  function grill(level, game) {
    const count = grillCount(level),
      duration = grillDuration(level);
    const s = stage(
      '绿区翻面，双面烤好后点顾客。',
      game,
      level,
      '⚡ +0',
      '炭火烤串',
      '准备开炉',
      '<button class="arcade-action" id="grill-fire">切旺火</button>',
    );
    const { canvas, ctx, stat, finish, toast } = s;
    const dishes = [
      { name: '虾串', cust: 'cust_chef', speed: 0.216 },
      { name: '鱿鱼串', cust: 'cust_surfer', speed: 0.184, sprite: 'reef7' },
      { name: '玉米串', cust: 'cust_kid', speed: 0.161, sprite: 'reef6' },
    ];
    const difficulty = Math.min(10, level - 1);
    const fire = $('grill-fire');
    const heatLow = 0.54,
      heatHigh = 0.925 - 0.005 * difficulty;
    const sweet = 0.731 - 0.002 * difficulty,
      band = 0.075 - 0.002 * difficulty;
    let served = 0,
      created = 0,
      rescues = 0,
      streak = 0,
      best = 0,
      perfect = 0,
      drag = null,
      high = false;
    let left = duration,
      last = s.now(),
      running = true,
      notice = '',
      until = 0;
    const lanes = level >= 3 ? 3 : 2;
    const other = Math.random() < 0.5 ? 1 : 2;
    function order(i) {
      const index = [0, other, 3 - other][created % 3];
      created++;
      const taste = level < 3 ? 0 : level < 6 ? index - 1 : Math.floor(rand(0, 3)) - 1;
      return {
        item: dishes[index],
        y: (lanes === 3 ? 202 : 238) + i * (lanes === 3 ? 118 : 143),
        row: i,
        taste,
        target: sweet + taste * 0.09,
        heat: rand(0.08, 0.21) + i * 0.055,
        side: 0,
        ready: false,
        done: false,
        resetAt: 0,
        perfect: true,
        opened: false,
        flipAt: -1000,
        servedAt: -1000,
        coolUntil: 0,
      };
    }
    const stations = Array.from({ length: lanes }, (_, i) => order(i));
    const heatState = (st) =>
      st.heat < heatLow
        ? 'raw'
        : st.heat > heatHigh
          ? 'late'
          : Math.abs(st.heat - st.target) <= band
            ? 'gold'
            : 'good';
    const reward = () =>
      served ? Math.max(1, Math.floor((GAME_DATA.grillReward(level, rescues, best) * served) / count)) : 0;
    function hud() {
      const text = '上桌 ' + served + '/' + count + ' · ' + Math.ceil(left) + ' 秒';
      if (stat.textContent !== text) stat.textContent = text;
      s.setReward('⚡ +' + GAME.arcadePayout(game.key, reward()));
    }
    function say(msg) {
      notice = msg;
      until = s.now() + 1050;
    }
    function settle() {
      if (!running || s.done()) return;
      running = false;
      finish(
        served === count,
        '上桌 ' + served + '/' + count + ' 份 · 完美 ' + perfect + ' 份',
        reward(),
        'water',
        level + Number(served === count),
        best,
        { best },
      );
    }
    fire.onclick = () => {
      if (!running || s.paused()) return;
      high = !high;
      fire.textContent = high ? '切文火' : '切旺火';
      fire.setAttribute('aria-pressed', String(high));
      play('playTap');
      hud();
    };
    function burn(st) {
      st.heat = 0.31;
      st.perfect = false;
      st.flipAt = s.now();
      st.opened = false;
      st.coolUntil = s.now() + 250;
      streak = 0;
      rescues++;
      say(st.item.name + ' 烤过了，补救一次');
      play('playError');
    }
    function flip(st) {
      if (st.coolUntil > s.now()) return;
      const point = heatState(st);
      if (point === 'raw') {
        say('等指针进入绿区');
        st.coolUntil = s.now() + 160;
        return;
      }
      if (point === 'late') {
        burn(st);
        return;
      }
      st.perfect = st.perfect && point === 'gold';
      st.side++;
      st.opened = false;
      st.flipAt = s.now();
      st.coolUntil = s.now() + 200;
      if (st.side === 1) {
        st.heat = 0.08;
        if (point === 'gold') say('正好！');
      } else {
        st.ready = true;
        if (st.perfect) say('双面金黄');
      }
      play('cue', 'grill', st.side === 1 ? 0 : st.perfect ? 3 : 1);
    }
    function serve(st) {
      if (!running || st.done || !st.ready) return;
      st.done = true;
      served++;
      if (st.perfect) {
        perfect++;
        streak++;
        best = Math.max(streak, best);
      } else streak = 0;
      st.servedAt = s.now();
      say(st.perfect ? '完美上桌 · ' + streak + ' 连击' : st.item.name + ' 已上桌');
      play(st.perfect ? 'playCritSpawn' : 'playPickup');
      if (created < count) st.resetAt = s.now() + 470;
      hud();
      if (served >= count) settle();
    }
    function down(e) {
      if (!running || s.done() || s.paused() || drag) return;
      const p = point(canvas, e);
      const st = stations.find((st) => !st.done && Math.abs(p.y - st.y) < 51);
      if (!st || p.x < 24 || p.x > 365) return;
      if (p.x > 250) {
        if (st.ready) serve(st);
        else say(st.item.name + ' 还没烤好');
      } else if (st.ready) {
        canvas.setPointerCapture(e.pointerId);
        drag = { st, id: e.pointerId, ...p };
      } else flip(st);
    }
    canvas.onpointerdown = down;
    canvas.onpointermove = (e) => {
      if (drag?.id === e.pointerId) Object.assign(drag, point(canvas, e));
    };
    canvas.onpointerup = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const p = point(canvas, e),
        st = drag.st;
      drag = null;
      if (p.x > 247 && p.x < 390 && Math.abs(p.y - st.y) < 57) serve(st);
      else say('点右边的客人');
    };
    s.onHold =
      canvas.onpointercancel =
      canvas.onlostpointercapture =
        () => {
          drag = null;
        };
    cleanupFn = () => {
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onlostpointercapture =
          null;
      fire.onclick = null;
    };
    function label(t, x, y, size = 15, fill = '#fff7dc', w = 332) {
      ctx.font = 'bold ' + size + 'px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = fill;
      ctx.fillText(t, x, y, w);
    }
    function drawDish(st, x, y, at) {
      const flipPhase = clamp((at - st.flipAt) / 350, 0, 1);
      ctx.save();
      ctx.translate(x, y - 17 * Math.sin(flipPhase * Math.PI));
      ctx.scale(1, 0.56 + 0.44 * Math.cos(flipPhase * 2 * Math.PI));
      if (!st.item.sprite) {
        for (const side of [-1, 1]) {
          drawSprite(ctx, 'shrimp_raw', side * 41 - 45, -25, 90, 50);
          ctx.globalAlpha = clamp(st.side * 0.52 + st.heat * 0.62, 0, 1);
          drawSprite(ctx, 'shrimp_cooked', side * 41 - 45, -25, 90, 50);
          ctx.globalAlpha = 1;
        }
      } else {
        ctx.rotate(0.785);
        drawSprite(ctx, st.item.sprite, -57, -57, 114, 114);
      }
      ctx.restore();
    }
    function draw(now) {
      if (!drawSprite(ctx, 'grill_scene', 0, 0, 390, 620)) bg(ctx, '#322737', '#943a1d');
      const heat = high ? '旺火 ×1.65' : '文火';
      const chain = streak ? '　' + streak + ' 连击' : '';
      rounded(ctx, 89, 58, 212, 40, 17, '#331b13df');
      label(heat + chain, 195, 78, 17, high ? '#ffac6a' : '#ffe6bd');
      stations.forEach((st) => {
        const y = st.y;
        rounded(ctx, 22, y - 54, 346, 108, 18, st.done ? '#12433bd4' : st.ready ? '#104944db' : '#26170eb8');
        if (st.done) {
          label(st.perfect ? '完美上桌！' : '已上桌', 195, y, 20, '#c4ffe0');
          return;
        }
        const temp = heatState(st),
          ready = st.ready;
        rounded(ctx, 253, y - 46, 103, 91, 15, ready ? '#ffdf91' : '#472a20e0');
        drawSprite(ctx, st.item.cust, 275, y - 44, 60, 60);
        const taste = level < 3 ? '' : ['鲜嫩', '适中', '焦香'][st.taste + 1];
        label(ready ? '点我上桌' : taste + st.item.name, 304, y + 30, 15, ready ? '#67321e' : '#ffeaca', 96);
        if (!drag || drag.st !== st) drawDish(st, 137, y - 6, now);
        if (!ready) {
          const pos = (x) => 46 + 182 * x;
          rounded(ctx, 46, y + 26, 182, 13, 7, '#9a7256');
          rounded(ctx, pos(heatLow), y + 26, 182 * (heatHigh - heatLow), 13, 4, '#45d998');
          rounded(ctx, pos(st.target - band), y + 24, 364 * band, 17, 4, '#ffbf2f');
          rounded(ctx, pos(heatHigh), y + 26, 182 * (1 - heatHigh), 13, 4, '#ec634f');
          rounded(ctx, pos(st.heat) - 3, y + 21, 6, 22, 3, 'white');
        }
        const action = ready
          ? st.perfect
            ? '双面金黄'
            : '可以上桌'
          : temp === 'late'
            ? '快补救'
            : temp === 'raw'
              ? st.side
                ? '第二面'
                : '第一面'
              : (temp === 'gold' ? '金区 · ' : '') + (st.side ? '收火' : '翻面');
        rounded(
          ctx,
          72,
          y - 50,
          130,
          23,
          10,
          ready
            ? '#146456'
            : temp === 'raw'
              ? '#201a17c9'
              : temp === 'late'
                ? '#a13220'
                : temp === 'gold'
                  ? '#8e4d19'
                  : '#12624a',
        );
        label(action, 137, y - 38, 14);
      });
      const tip = now < until ? notice : !served && !stations.some((st) => st.side) ? '进绿区，点串翻面' : '';
      if (tip) {
        rounded(ctx, 66, 536, 258, 40, 16, '#361e16e6');
        label(tip, 195, 556, 16);
      }
      if (drag) drawDish(drag.st, drag.x, drag.y - 24, now);
    }
    function loop(now) {
      if (!running || s.done()) return;
      const dt = clamp((now - last) / 1000, 0, 0.15);
      last = now;
      left = Math.max(0, left - dt);
      for (const [i, st] of stations.entries()) {
        if (st.done && st.resetAt && now >= st.resetAt) {
          stations[i] = order(i);
          continue;
        }
        if (st.done || st.ready) continue;
        st.heat += dt * (st.item.speed + difficulty * 0.004) * (high ? 1.65 : 1);
        if (st.heat >= heatLow && !st.opened) {
          st.opened = true;
          play('playTap');
        }
        if (st.heat >= 1) burn(st);
      }
      hud();
      draw(now);
      if (left <= 0) return settle();
      s.frame(loop);
    }
    loop(last);
  }

  return { renderLobby, stopActive, rest: (key) => (key ? remainingCooldown(key) : 0), cooldownKey: COOLDOWN_KEY };
})();
