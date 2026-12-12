// 海滨假日集市 · 三款触屏街机小游戏
window.MINIGAMES = (() => {
  let rafId = 0;
  let cleanupFn = null;
  let timers = new Set();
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
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    timers.forEach(clearTimeout);
    timers.clear();
    if (cleanupFn) cleanupFn();
    cleanupFn = null;
  }
  function stage(title, game, level, reward, goal, sub, controls) {
    stopActive();
    $('arcade-modal-title').textContent =
      `${game.icon} ${game.name} · 第 ${level} 关`;
    $('arcade-modal-body').innerHTML = `
      <section class="arcade-game" id="minigame-stage">
        <div class="arcade-hud"><div><span class="arcade-kicker">${goal}</span><b id="mg-stat">${sub}</b></div><span class="arcade-reward">⚡ ${reward}</span></div>
        <div class="arcade-canvas-wrap" id="mg-canvas-wrap"><canvas id="arcade-canvas" width="390" height="620" aria-label="${game.name}"></canvas><div class="arcade-toast" id="mg-toast"></div></div>
        <div class="arcade-controls">${controls}<button class="arcade-exit" id="mg-lobby">‹ 大厅</button></div>
        <div class="arcade-hint">${title}</div>
      </section>`;
    const canvas = $('arcade-canvas');
    const density = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(390*density);
    canvas.height = Math.round(620*density);
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width/390, canvas.height/620);
    const wrap = $('mg-canvas-wrap');
    const stat = $('mg-stat');
    let finished = false;
    const toast = (msg) => {
      const el = $('mg-toast');
      if (el) {
        el.textContent = msg;
        el.classList.add('show');
        later(() => el && el.classList.remove('show'), 800);
      }
    };
    $('mg-lobby').onclick = () => renderLobby(levels());
    return {
      canvas,
      ctx,
      wrap,
      stat,
      toast,
      done: () => finished,
      finish: (win, text, earned, key, next) => {
        if (finished) return;
        finished = true;
        if (window.GAME && GAME.grantStaminaFromMinigame)
          GAME.grantStaminaFromMinigame(key, earned, win);
        const overlay = document.createElement('div');
        overlay.className = 'arcade-result';
        overlay.innerHTML = `<div class="arcade-result-icon">${win ? '🏆' : '🌊'}</div><h2>${text}</h2><p>已获得 <b>⚡ +${earned}</b> 体力</p><div class="arcade-result-actions"><button class="arcade-exit" data-back>回棋盘</button><button class="arcade-again" data-again>${win ? '下一关' : '再玩一次'}</button></div>`;
        wrap.appendChild(overlay);
        overlay.querySelector('[data-back]').onclick = () => {
          stopActive();
          GAME.closeAllModals();
          GAME.showToast(`⚡ +${earned} 体力已到账！`);
        };
        overlay.querySelector('[data-again]').onclick = () =>
          start(key, levels()[key] || next);
      },
    };
  }
  const GAMES = [
    {
      key: 'bubble',
      name: '潮汐赶海',
      icon: '🦀',
      color: 'sea',
      desc: '规划采集路线，赶在涨潮前满载返岸。',
      reward: (l) => 20 + Math.min(12, (l-1)*2),
    },
    {
      key: 'water',
      name: '炭火烤串',
      icon: '🍢',
      color: 'fire',
      desc: '盯住火候翻面，把不同食材烤到恰好。',
      reward: (l) => 20 + Math.min(12, (l-1)*2),
    },
    {
      key: 'block',
      name: '码头套圈',
      icon: '🛟',
      color: 'sun',
      desc: '蓄力出手，瞄准来回移动的码头奖品。',
      reward: (l) => 20 + Math.min(12, (l-1)*2),
    },
  ];
  function renderLobby(lv = levels()) {
    stopActive();
    $('arcade-modal-title').textContent = '🏖️ 海滨街机 · 赢取体力';
    $('arcade-modal-body').innerHTML =
      `<div class="arcade-lobby"><p class="arcade-intro">海风正好，来玩一局！完成挑战即可领取体力奖励。</p><div class="arcade-cards">${GAMES.map(
        (g) => {
          const n = lv[g.key] || 1;
          return `<button class="arcade-card ${g.color}" data-game="${g.key}"><span class="arcade-card-icon" style="background-image:url('${ART.getSrc({ sea: 'tide_scene', fire: 'grill_scene', sun: 'ring_scene' }[g.color])}')" aria-hidden="true"></span><span class="arcade-card-copy"><b>${g.name}</b><small>第 ${n} 关 · ${g.desc}</small></span><span class="arcade-card-cta">⚡ +${g.reward(n)}<small>开玩 →</small></span></button>`;
        },
      ).join(
        '',
      )}</div><div class="arcade-footnote">手指就能玩 · 随时可以返回大厅</div></div>`;
    $('arcade-modal-body')
      .querySelectorAll('[data-game]')
      .forEach(
        (el) =>
          (el.onclick = () => start(el.dataset.game, lv[el.dataset.game] || 1)),
      );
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
  function start(key, level) {
    const game = GAMES.find((x) => x.key === key) || GAMES[0];
    const reward = game.reward(level);
    if (key === 'bubble') tide(level, game, reward);
    else if (key === 'water') grill(level, game, reward);
    else ring(level, game, reward);
  }

  // 潮汐赶海：踩格采货，路线消耗潮汐时间，返岸结算。
  function tide(level, game, reward) {
    const s = stage(
      '划过相邻浅滩拾贝，走回底排后点返岸结算',
      game,
      level,
      reward,
      '涨潮倒计时',
      '点地图探索',
      `<button class="arcade-action" id="tide-return">⛵ 返岸结算</button>`,
    );
    const { canvas, ctx, stat, finish, toast } = s,
      cols = 5,
      rows = 6,
      size = 62,
      ox = 34,
      oy = 142;
    const tideMax = Math.max(32, 45 - level),
      target = Math.min(8, 4 + Math.floor(level / 2));
    let time = tideMax,
      cargo = 0,
      steps = 0,
      pos = { r: 5, c: 2 },
      running = true,
      last = performance.now();
    const loot = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) =>
        r < 4 && Math.random() < 0.35 + Math.min(0.18, level * 0.015)
          ? ['🦀', '🐚', '🦐', '⭐'][Math.floor(Math.random() * 4)]
          : '',
      ),
    );
    // 远处潮池固定刷新一枚金贝，值得多走几步，但会消耗返岸时间。
    const gold = { r: 0, c: Math.random() < 0.5 ? 0 : 4 };
    loot[gold.r][gold.c] = '🟡';
    loot[4][2] = '🐚';
    loot[3][level % 2 ? 1 : 3] = '🦐';
    const empty = [];
    let supply = 3;
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < cols; c++) {
        if (!loot[r][c]) empty.push([r, c]);
        else if (loot[r][c] !== '🟡') supply++;
      }
    while (supply < target && empty.length) {
      const [r, c] = empty.splice(
        Math.floor(Math.random() * empty.length),
        1,
      )[0];
      loot[r][c] = '🐚';
      supply++;
    }
    let basketX = pos.c,
      basketY = pos.r,
      drawTime = performance.now();
    let pickup;
    function draw() {
      drawSprite(ctx, 'tide_scene', 0, 0, 390, 620);
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const x = ox + c * size,
            y = oy + r * size;
          rounded(
            ctx,
            x + 2,
            y + 2,
            size - 6,
            size - 6,
            (r + c) % 2 ? 14 : 21,
            (r + c) % 2 ? 'rgba(222,246,219,.10)' : 'rgba(255,255,255,.06)',
          );
          if (loot[r][c] === '🟡') {
            ctx.save();
            ctx.shadowColor = '#ffe36b';
            ctx.shadowBlur = 18;
            ctx.beginPath();
            ctx.arc(x + 28, y + 28, 19, 0, Math.PI * 2);
            ctx.fillStyle = '#f8d35d';
            ctx.fill();
            ctx.restore();
            ctx.font = '26px system-ui';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🐚', x + 28, y + 28);
            ctx.font = 'bold 9px system-ui';
            ctx.fillStyle = '#704923';
            ctx.fillText('金贝', x + 28, y + 48);
          } else if (loot[r][c]) {
            if (
              !drawSprite(
                ctx,
                {
                  '🐚': 'shell_2',
                  '⭐': 'shell_5',
                  '🦀': 'seafood_3',
                  '🦐': 'seafood_2',
                }[loot[r][c]] || 'shell_1',
                x + 7,
                y + 7,
                43,
                43,
              )
            ) {
              ctx.font = '27px system-ui';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(loot[r][c], x + 28, y + 28);
            }
          }
        }
      const now = performance.now();
      const follow = 1 - Math.exp(-(now - drawTime) / 75);
      drawTime = now;
      basketX += (pos.c - basketX) * follow;
      basketY += (pos.r - basketY) * follow;
      const front =
        130 + (1 - time / tideMax) * 365 + 22 * Math.sin(now / 1100);
      ctx.beginPath();
      for (let x = 0; x <= 390; x += 3) {
        const y =
          front +
          7 * Math.sin(x / 36 + now / 530) +
          2 * Math.sin(x / 12 - now / 390);
        if (!x) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const shoreline = imageCache.get('tide_scene');
      if (shoreline?.naturalWidth) {
        ctx.save();
        ctx.lineTo(390, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = 0.68;
        ctx.drawImage(
          shoreline,
          0,
          0,
          shoreline.width,
          shoreline.height * 0.14,
          -3,
          0,
          396,
          front + 8,
        );
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(232,255,251,.85)';
      ctx.lineWidth = 3;
      ctx.lineTo(390, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      const wash = ctx.createLinearGradient(0, front - 80, 0, front + 10);
      wash.addColorStop(0, 'rgba(21,121,133,.62)');
      wash.addColorStop(0.82, 'rgba(114,209,199,.49)');
      wash.addColorStop(1, 'rgba(255,254,227,.76)');
      ctx.fillStyle = wash;
      ctx.fill();
      for (let i = 0; i < 100; i++) {
        const x = (i * 63.41 + now * 0.009) % 390;
        const y =
          front +
          7 * Math.sin(x / 36 + now / 530) +
          2 * Math.sin(x / 12 - now / 390) -
          (i % 9) * 1.8;
        ctx.fillStyle =
          'rgba(255,255,241,' + (0.23 + 0.22 * Math.sin(i + now / 330)) + ')';
        ctx.beginPath();
        ctx.ellipse(x, y, 1 + (i % 5), 1 + (i % 2), 0, 0, 7);
        ctx.fill();
      }
      const bx = ox + basketX * size + 28,
        by = oy + basketY * size + 28;
      ctx.font = '30px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.fillText('🧺', bx, by + 2 * Math.sin(now / 280));
      if (pickup) {
        const t = Math.min(1, (now - pickup.start) / 480);
        ctx.globalAlpha = 1 - t;
        ctx.fillText(pickup.icon, bx, by - 14 - 42 * t);
        ctx.globalAlpha = 1;
      }
      rounded(ctx, 24, 43, 342, 48, 16, 'rgba(3,57,75,.55)');
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.font = 'bold 14px system-ui';
      ctx.fillText('🧺 海货 ' + cargo + ' / ' + target, 42, 72);
      ctx.textAlign = 'right';
      ctx.fillStyle = time < 9 ? '#ffe278' : '#fff';
      ctx.fillText('🌊 ' + Math.ceil(time) + '秒', 349, 72);
      ctx.textAlign = 'center';
      ctx.font = '12px system-ui';
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.fillText('每走一步水位上涨 · 靠近浅滩更容易发现海货', 195, 570);
    }
    function step(r, c) {
      if (!running || s.done()) return;
      if (Math.abs(r - pos.r) + Math.abs(c - pos.c) > 1) {
        toast('沿相邻浅滩走哦');
        return;
      }
      pos = { r, c };
      steps++;
      time -= 0.5;
      if (loot[r][c]) {
        pickup = {
          icon: loot[r][c] === '🟡' ? '🐚' : loot[r][c],
          start: performance.now(),
        };
        cargo += loot[r][c] === '🟡' ? 3 : 1;
        loot[r][c] = '';
        play('playCritSpawn');
        toast(
          cargo >= 3 && r === gold.r && c === gold.c
            ? '捡到远处金贝！+3'
            : '收获 ' + cargo + ' 件海货！',
        );
      } else play('playTap');
      stat.textContent = `海货 ${cargo}/${target} · 已走 ${steps} 步`;
      if (time <= 0)
        finish(false, '潮水涨上来啦', Math.min(5, cargo), 'bubble', level);
    }
    function trace(e) {
      const p = point(canvas, e);
      const c = Math.floor((p.x - ox) / size);
      const r = Math.floor((p.y - oy) / size);
      if (
        r >= 0 &&
        r < rows &&
        c >= 0 &&
        c < cols &&
        (r !== pos.r || c !== pos.c)
      )
        step(r, c);
    }
    function returnHome() {
      if (!running || s.done()) return;
      if (pos.r < rows - 1) {
        toast('先沿浅滩走回最下方的岸边');
        return;
      }
      running = false;
      const win = cargo >= target && time > 0;
      finish(
        win,
        win ? '满载返岸！' : '已安全返岸',
        win
          ? reward + Math.min(3, Math.floor(time / 10))
          : Math.min(8, cargo * 2),
        'bubble',
        level + Number(win),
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
    function loop(now) {
      if (!running || s.done()) return;
      time -= Math.min(.15, (now-last)/1000);
      last = now;
      if (time <= 0) {
        time = 0;
        finish(false, '潮水涨上来啦', Math.min(5, cargo), 'bubble', level);
      }
      draw();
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
          for (let j = 0; j < 3; j++) {
            ctx.font = '32px system-ui';
            ctx.textAlign = 'center';
            ctx.fillText(st.item.icon, 93 + j * 56, y + 8);
          }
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
        else ctx.fillText(drag.item.icon, drag.x, drag.y);
        ctx.globalAlpha = 1;
      }
    }
    function complete(st) {
      st.done = true;
      served++;
      play('playCritSpawn');
      toast(`${st.item.name}上桌！`);
      stat.textContent = `已上桌 ${served}/${stations.length}`;
      if (served === stations.length) {
        running = false;
        finish(
          true,
          '火候精准，顾客吃得开心！',
          reward + Math.max(0,3-rescues),
          'water',
          level + 1,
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
        st.flipAt = performance.now();
        st.side++;
        if (st.side === 1) st.heat = 0.08;
        play('playBlockPlace');
        toast(st.side === 1 ? '翻面！另一面继续烤' : '熟度正好，准备出炉');
      } else if (st.heat > heatHigh) {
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

  // 码头套圈：按住蓄力，松手投掷；瞄准移动奖品并完成连中目标。
  function ring(level, game, reward) {
    const target = Math.min(5, 2 + Math.floor(level / 3));
    const missLimit = level < 4 ? 6 : 5;
    const depthTolerance = Math.max(18,28-level);
    const travelSpeed = 65+Math.min(10,level-1)*6;
    const s = stage(
      '按住蓄力，松手投出 · 按住画面左/右侧选择横向落点',
      game,
      level,
      reward,
      '累计套中奖品',
      '0 次命中',
      `<button class="arcade-action" id="ring-throw">按住蓄力 · 松手投掷</button>`,
    );
    const { canvas, ctx, stat, finish, toast } = s;
    let impact;
    let hits = 0,
      miss = 0,
      power = 0,
      charging = false,
      flight = null,
      last = performance.now(),
      targetX = 195,
      targetDir = 1,
      aimX = 195;
    function draw() {
      drawSprite(ctx, 'ring_scene', 0, 0, 390, 620);
      rounded(ctx, 40, 115, 310, 18, 9, 'rgba(255,255,255,.16)');
      rounded(
        ctx,
        40,
        115,
        310 * power,
        18,
        9,
        power > 0.76 ? '#ff8368' : '#ffe079',
      );
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px system-ui';
      const near = 40 + 310 * (71-depthTolerance)/105;
      const far = 40 + 310 * (71+depthTolerance)/105;
      ctx.fillStyle='rgba(154,241,177,.55)';ctx.fillRect(near,116,far-near,16);
      ctx.fillStyle='#fff';ctx.fillText('蓄力 · 绿色区间松手', 195, 101);
      rounded(ctx, 25, 40, 340, 52, 18, 'rgba(3,54,75,.42)');
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.font = 'bold 15px system-ui';
      ctx.fillText('🎯 命中 ' + hits + ' / ' + target, 45, 72);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffe581';
      ctx.fillText('失手 ' + miss + '/' + missLimit, 344, 72);
      // 随目标一起移动的奖品摊和中心环靶
      const elapsed = impact ? (last - impact.start) / 1000 : 2;
      const wobble = impact?.contact
        ? Math.exp(-elapsed * 7) * Math.sin(elapsed * 32) * impact.dir
        : 0;
      ctx.save();
      ctx.translate(targetX, 358);
      ctx.rotate(wobble * 0.24);
      drawSprite(ctx, 'ui_chest', -37, -63, 74, 67);
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(195, 425, 19, 7, 0, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#ffb844';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(195, 425, 13, 4, 0, 0, 7);
      ctx.stroke();
      // 虚线瞄准线终点就是实际投掷落点。
      if (charging || flight) {
        const lx = flight ? flight.x : 195,
          ly = flight ? flight.y : 416,
          ex = flight ? flight.tx : aimX,
          ey = flight ? flight.ty : 416 - power * 105;
        ctx.strokeStyle = 'rgba(255,255,255,.58)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(195, 420);
        ctx.quadraticCurveTo((lx + ex) / 2, Math.min(ey, ly) - 26, ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (flight) {
        ctx.strokeStyle = '#ffe071';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(flight.x, flight.y, flight.r, flight.r * 0.43, 0, 0, 7);
        ctx.stroke();
      }
      if (impact) {
        const t = Math.min(1, (last - impact.start) / 620);
        const bounce = Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t);
        const x = impact.good ? targetX : impact.x + impact.dir * t * 30;
        const y = impact.y - bounce * (impact.contact ? 26 : 5);
        ctx.save();
        ctx.globalAlpha = 1 - t * t;
        ctx.strokeStyle = '#ffe497';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(x, y, 16, 6, impact.dir * bounce * 0.42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = impact.good ? '#fff3b3' : '#b3edea';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, impact.y + 4, 18 + t * 25, 5 + t * 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (charging) {
        ctx.strokeStyle = 'rgba(255,236,151,.8)';
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(aimX, 402);
        ctx.lineTo(aimX, 416 - power * 105);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.font = '12px system-ui';
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.fillText('圈落在金色靶心附近才算命中', 195, 565);
    }
    function throwRing() {
      if (!charging || s.done() || flight) return;
      charging = false;
      const released = power;
      power = 0;
      flight = {
        x: 195,
        y: 416,
        tx: aimX,
        ty: 416 - released * 105,
        r: 12,
        t: 0,
        duration: 0.56,
      };
      play('playTap');
    }
    function down(e) {
      if (s.done() || flight || (impact && last - impact.start < 620)) return;
      e.preventDefault();
      const p = point(canvas, e);
      if (e.currentTarget === canvas) aimX = clamp(p.x, 50, 340);
      charging = true;
      canvas.setPointerCapture?.(e.pointerId);
    }
    function up() {
      if (charging) throwRing();
    }
    function move(e) {
      if (charging) aimX = clamp(point(canvas, e).x, 50, 340);
    }
    const btn = $('ring-throw');
    btn.onpointerdown = down;
    btn.onpointerup = up;
    btn.onpointercancel = up;
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    cleanupFn = () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      btn.onpointerdown = null;
      btn.onpointerup = null;
      btn.onpointercancel = null;
    };
    function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      targetX += targetDir * travelSpeed * dt;
      if (targetX > 320 || targetX < 70) targetDir *= -1;
      if (charging) power = clamp(power + dt * 0.72, 0, 1);
      if (flight) {
        flight.t += dt;
        const t = clamp(flight.t / flight.duration, 0, 1);
        flight.x = 195 + (flight.tx - 195) * t;
        flight.y = 416 + (flight.ty - 416) * t - 80 * Math.sin(t * Math.PI);
        flight.r = 12 + Math.sin(t * Math.PI) * 10;
        if (t >= 1) {
          const landingX = flight.tx,
            landingY = flight.ty;
          const good =
            Math.abs(landingX - targetX) < 39 && Math.abs(landingY - 345) < depthTolerance;
          impact = {
            start: now,
            contact:
              Math.abs(landingX - targetX) < 48 &&
              Math.abs(landingY - 345) < 31,
            good,
            x: landingX,
            y: landingY,
            dir: landingX < targetX ? -1 : 1,
          };
          flight = null;
          if (good) {
            hits++;
            play('playCritSpawn');
            toast('稳稳套中！');
          } else {
            miss++;
            play('playError');
            toast(
              Math.abs(landingY - 345) >= depthTolerance
                ? '力度不合适'
                : '目标移动了，再瞄准！',
            );
          }
          stat.textContent = `命中 ${hits}/${target} · 失手 ${miss}`;
          if (hits >= target)
            finish(
              true,
              '连中好礼，满载而归！',
              reward + Math.max(0,3-miss),
              'block',
              level + 1,
            );
          else if (miss >= missLimit)
            finish(
              false,
              '再练练手感，下局必中',
              Math.min(14, hits * 3),
              'block',
              level,
            );
        }
      }
      draw();
      rafId = requestAnimationFrame(loop);
    }
    loop(last);
  }

  return { renderLobby, stopActive };
})();
