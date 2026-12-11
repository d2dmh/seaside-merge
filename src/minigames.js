// 海滨假日集市 - 三款高爽感闯关赚体力益智游戏 (缤纷泡泡龙 / 彩色倒水排序 / 方块拼图消除)
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rad = Math.min(typeof r === 'number' ? r : 6, w / 2, h / 2);
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    this.closePath();
    return this;
  };
}
window.MINIGAMES = (function () {
  let rafId = null;
  let cleanupFn = null;

  function stopActive() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (cleanupFn) {
      cleanupFn();
      cleanupFn = null;
    }
  }

  // ==================== 游乐场大厅 ====================
  function renderLobby(levels = { bubble: 1, water: 1, block: 1 }) {
    stopActive();
    document.getElementById('arcade-modal-title').textContent = '🎮 益智闯关赚体力乐园';
    const body = document.getElementById('arcade-modal-body');

    const games = [
      {
        key: 'bubble',
        name: '缤纷泡泡龙',
        lv: levels.bubble || 1,
        reward: 25 + Math.min(18, (levels.bubble || 1) * 2),
        bg: 'linear-gradient(135deg, #ff5252, #ff9800)',
        iconKey: 'icon_bubble',
        fallback: '🫧',
        desc: '瞄准反弹发射彩珠，连成3颗爆裂消除，悬空整串掉落超解压！'
      },
      {
        key: 'water',
        name: '彩色倒水排序',
        lv: levels.water || 1,
        reward: 24 + Math.min(18, (levels.water || 1) * 2),
        bg: 'linear-gradient(135deg, #26c6da, #7e57c2)',
        iconKey: 'icon_water',
        fallback: '🧪',
        desc: '把混色玻璃管倒成同色满管封装，附赠无限撤销与加管神器！'
      },
      {
        key: 'block',
        name: '宝石方块消除',
        lv: levels.block || 1,
        reward: 26 + Math.min(18, (levels.block || 1) * 2),
        bg: 'linear-gradient(135deg, #66bb6a, #00897b)',
        iconKey: 'icon_block',
        fallback: '🧩',
        desc: '拖拽宝石方块填满整行或整列爽快爆破，连消暴击极速充能！'
      }
    ];

    body.innerHTML = `
      <div style="font-size:12.5px;color:#b2ebf2;margin-bottom:12px;font-weight:700;text-align:center">
        ⚡ 体力无限畅刷！任选一款喜欢的小游戏闯关，过关立得大量体力回棋盘狂点合成！
      </div>
      <div class="arcade-cards">
        ${games.map((g) => `
          <div class="arcade-card" data-start-mg="${g.key}">
            <div class="arcade-emoji" style="background:${g.bg}">
              ${window.ART && window.ART.renderUI ? window.ART.renderUI(g.iconKey, g.fallback) : g.fallback}
            </div>
            <div style="flex:1;min-width:0">
              <div style="display:flex;align-items:center;gap:6px">
                <span style="font-size:16px;font-weight:900;color:#fff">${g.name}</span>
                <span style="font-size:11px;background:rgba(255,255,255,0.2);padding:1px 7px;border-radius:99px;font-weight:800">第 ${g.lv} 关</span>
              </div>
              <div style="font-size:11.5px;color:#cfd8dc;margin-top:3px;line-height:1.35">${g.desc}</div>
            </div>
            <div class="arcade-play-pill">⚡+${g.reward}<br/><span style="font-size:10px">开玩</span></div>
          </div>
        `).join('')}
      </div>
    `;

    body.querySelectorAll('[data-start-mg]').forEach((card) => {
      card.onclick = () => {
        SFX.playTap();
        const k = card.dataset.startMg;
        const lv = (window.GAME.getMiniLevels()[k] || 1);
        if (k === 'bubble') startBubbleGame(lv);
        else if (k === 'water') startWaterSortGame(lv);
        else startBlockBlastGame(lv);
      };
    });
  }

  function showResultOverlay(wrap, { win, title, earned, gameKey, nextLv }) {
    window.GAME.grantStaminaFromMinigame(gameKey, earned, win);
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute;inset:0;background:rgba(10,22,30,0.88);backdrop-filter:blur(4px);
      display:flex;flex-direction:column;align-items:center;justify-content:center;
      border-radius:14px;padding:18px;text-align:center;z-index:30;animation:elasticPop 0.3s ease-out;
    `;
    overlay.innerHTML = `
      <div style="font-size:44px;margin-bottom:4px">${win ? '🏆' : '⚡'}</div>
      <div class="juicy-title" style="font-size:22px;margin-bottom:6px">${title}</div>
      <div style="font-size:14px;color:#b2ebf2;margin-bottom:14px">
        已为你充入 <b style="color:#ffee58;font-size:20px">⚡ +${earned}</b> 点体力！
      </div>
      <div style="display:flex;gap:10px;width:100%;max-width:290px">
        <button id="mg-back-board" class="buy-btn" style="flex:1;padding:10px">回棋盘合成</button>
        <button id="mg-next-round" class="buy-btn gem-buy" style="flex:1;padding:10px">${win ? '下一关继续赚' : '再玩一局'}</button>
      </div>
    `;
    wrap.appendChild(overlay);
    document.getElementById('mg-back-board').onclick = () => {
      window.GAME.closeAllModals();
      window.GAME.showToast(`⚡ 已带着 +${earned} 新体力回到棋盘，尽情点击产出吧！`);
    };
    document.getElementById('mg-next-round').onclick = () => {
      const lv = window.GAME.getMiniLevels()[gameKey] || nextLv;
      if (gameKey === 'bubble') startBubbleGame(lv);
      else if (gameKey === 'water') startWaterSortGame(lv);
      else startBlockBlastGame(lv);
    };
  }

  // =========================================================================
  // 小游戏 1：缤纷泡泡龙 (Bubble Shooter - 墙壁反弹瞄准 + 悬空整串爆落)
  // =========================================================================
  function startBubbleGame(level) {
    stopActive();
    document.getElementById('arcade-modal-title').textContent = `🫧 缤纷泡泡龙 · 第 ${level} 关`;
    const body = document.getElementById('arcade-modal-body');
    const baseReward = 25 + Math.min(18, level * 2);

    body.innerHTML = `
      <div id="minigame-stage">
        <div class="mg-hud">
          <span>🎯 目标：清空顶层彩珠</span>
          <span id="bs-shots">剩余弹珠：24</span>
          <span style="color:#ffee58">过关 ⚡+${baseReward}</span>
        </div>
        <div id="mg-canvas-wrap">
          <canvas id="bs-canvas" width="352" height="460"></canvas>
        </div>
        <div class="mg-tools">
          <button class="mg-tool-btn" id="bs-swap">🔄 切换备用球</button>
          <button class="mg-tool-btn" id="bs-lobby">🏠 返回大厅</button>
        </div>
      </div>
    `;

    const canvas = document.getElementById('bs-canvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const COLS = 8;
    const R = 21.5; // 半径 -> 8 * 43 = 344 <= 352
    const ROW_H = R * 1.74;
    const MAX_ROWS = 11;
    const PALETTE = ['#ff5252', '#29b6f6', '#ffca28', '#66bb6a', '#ab47bc'];
    const colorCount = Math.min(PALETTE.length, 3 + Math.floor((level + 1) / 2));
    const COLORS = PALETTE.slice(0, colorCount);

    let grid = Array.from({ length: MAX_ROWS }, () => new Array(COLS).fill(null));
    const initRows = Math.min(6, 4 + Math.floor(level / 2));
    for (let r = 0; r < initRows; r++) {
      const maxC = r % 2 === 1 ? COLS - 1 : COLS;
      for (let c = 0; c < maxC; c++) {
        // 聚簇涂色让连消超爽快
        const neighbor = (c > 0 && Math.random() < 0.42) ? grid[r][c - 1] : null;
        grid[r][c] = neighbor || COLORS[Math.floor(Math.random() * COLORS.length)];
      }
    }

    let shotsLeft = 22 + level * 2;
    let poppedTotal = 0;
    let finished = false;

    function pickExistingColor() {
      const present = new Set();
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < COLS; c++) if (grid[r][c]) present.add(grid[r][c]);
      }
      const arr = present.size ? Array.from(present) : COLORS;
      return arr[Math.floor(Math.random() * arr.length)];
    }

    let curColor = pickExistingColor();
    let nextColor = pickExistingColor();
    let bullet = null;
    let aimAngle = -Math.PI / 2;
    let isAiming = false;
    let fallingBubbles = [];
    let popParticles = [];

    const LAUNCH_X = W / 2;
    const LAUNCH_Y = H - 36;

    function cellCenter(r, c) {
      const offset = (r % 2 === 1) ? R : 0;
      return {
        x: 4 + R + c * (R * 2) + offset,
        y: 6 + R + r * ROW_H
      };
    }

    function getNeighbors(r, c) {
      const odd = r % 2 === 1;
      const deltas = odd
        ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
        : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
      const res = [];
      for (const [dr, dc] of deltas) {
        const nr = r + dr, nc = c + dc;
        const maxC = nr % 2 === 1 ? COLS - 1 : COLS;
        if (nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < maxC) {
          res.push([nr, nc]);
        }
      }
      return res;
    }

    function drawGlossyBubble(x, y, rad, color) {
      const g = ctx.createRadialGradient(x - rad * 0.32, y - rad * 0.35, rad * 0.1, x, y, rad);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.28, color);
      g.addColorStop(0.88, color);
      g.addColorStop(1, 'rgba(0,0,0,0.45)');
      ctx.beginPath();
      ctx.arc(x, y, rad - 1, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();

      // 玻璃高光月牙
      ctx.beginPath();
      ctx.ellipse(x - rad * 0.3, y - rad * 0.32, rad * 0.28, rad * 0.15, -0.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fill();
    }

    function snapAndResolve(bx, by, col) {
      let best = null, bestD = Infinity;
      for (let r = 0; r < MAX_ROWS; r++) {
        const maxC = r % 2 === 1 ? COLS - 1 : COLS;
        for (let c = 0; c < maxC; c++) {
          if (!grid[r][c]) {
            const pos = cellCenter(r, c);
            const d = Math.hypot(pos.x - bx, pos.y - by);
            if (d < bestD) { bestD = d; best = [r, c]; }
          }
        }
      }
      if (!best) return;
      const [sr, sc] = best;
      grid[sr][sc] = col;

      // 同色BFS消除
      const cluster = [[sr, sc]];
      const visited = new Set([`${sr}_${sc}`]);
      for (let i = 0; i < cluster.length; i++) {
        const [cr, cc] = cluster[i];
        for (const [nr, nc] of getNeighbors(cr, cc)) {
          const key = `${nr}_${nc}`;
          if (!visited.has(key) && grid[nr][nc] === col) {
            visited.add(key);
            cluster.push([nr, nc]);
          }
        }
      }

      if (cluster.length >= 3) {
        cluster.forEach(([cr, cc], idx) => {
          const pos = cellCenter(cr, cc);
          grid[cr][cc] = null;
          poppedTotal++;
          for (let k = 0; k < 5; k++) {
            popParticles.push({
              x: pos.x, y: pos.y,
              vx: (Math.random() - 0.5) * 6,
              vy: (Math.random() - 0.5) * 6,
              color: col, life: 1
            });
          }
          if (idx < 6) setTimeout(() => SFX.playBubblePop(idx), idx * 35);
        });

        // 悬空整串坠落检测
        const anchored = new Set();
        const q = [];
        for (let c = 0; c < COLS; c++) {
          if (grid[0][c]) { anchored.add(`0_${c}`); q.push([0, c]); }
        }
        while (q.length) {
          const [cr, cc] = q.shift();
          for (const [nr, nc] of getNeighbors(cr, cc)) {
            const k = `${nr}_${nc}`;
            if (grid[nr][nc] && !anchored.has(k)) {
              anchored.add(k);
              q.push([nr, nc]);
            }
          }
        }
        let dropIdx = 0;
        for (let r = 0; r < MAX_ROWS; r++) {
          const maxC = r % 2 === 1 ? COLS - 1 : COLS;
          for (let c = 0; c < maxC; c++) {
            if (grid[r][c] && !anchored.has(`${r}_${c}`)) {
              const pos = cellCenter(r, c);
              fallingBubbles.push({
                x: pos.x, y: pos.y,
                vx: (Math.random() - 0.5) * 2.5,
                vy: -1.5,
                color: grid[r][c]
              });
              grid[r][c] = null;
              poppedTotal++;
              dropIdx++;
            }
          }
        }
        if (dropIdx > 0) setTimeout(() => SFX.playCritSpawn(), 120);
      } else {
        SFX.playTap();
      }

      // 检查胜负
      let remain = 0;
      let hitBottom = false;
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (grid[r][c]) {
            remain++;
            if (r >= MAX_ROWS - 1) hitBottom = true;
          }
        }
      }

      document.getElementById('bs-shots').textContent = `剩余弹珠：${shotsLeft}`;

      if (remain === 0) {
        finished = true;
        const bonus = Math.min(6, Math.floor(shotsLeft / 3));
        showResultOverlay(document.getElementById('mg-canvas-wrap'), {
          win: true,
          title: '🎉 彩珠全清大满贯！',
          earned: baseReward + bonus,
          gameKey: 'bubble',
          nextLv: level + 1
        });
      } else if (shotsLeft <= 0 || hitBottom) {
        finished = true;
        const partial = Math.max(0, Math.min(16, Math.floor(poppedTotal * 0.45)));
        showResultOverlay(document.getElementById('mg-canvas-wrap'), {
          win: false,
          title: '本局结束 · 体力已到账！',
          earned: partial,
          gameKey: 'bubble',
          nextLv: level
        });
      } else {
        curColor = pickExistingColor();
        nextColor = pickExistingColor();
      }
    }

    function shoot() {
      if (finished || bullet || shotsLeft <= 0) return;
      shotsLeft--;
      SFX.playBubbleShoot();
      const speed = 12.5;
      bullet = {
        x: LAUNCH_X,
        y: LAUNCH_Y,
        vx: Math.cos(aimAngle) * speed,
        vy: Math.sin(aimAngle) * speed,
        color: curColor
      };
      curColor = nextColor;
      nextColor = pickExistingColor();
      document.getElementById('bs-shots').textContent = `剩余弹珠：${shotsLeft}`;
    }

    function updateAngleFromEvent(e) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = W / rect.width;
      const scaleY = H / rect.height;
      const px = (e.clientX - rect.left) * scaleX;
      const py = (e.clientY - rect.top) * scaleY;
      let ang = Math.atan2(py - LAUNCH_Y, px - LAUNCH_X);
      if (ang > -0.22) ang = -0.22;
      if (ang < -Math.PI + 0.22) ang = -Math.PI + 0.22;
      aimAngle = ang;
    }

    const onDown = (e) => {
      if (finished) return;
      const rect = canvas.getBoundingClientRect();
      const py = (e.clientY - rect.top) * (H / rect.height);
      if (py > H - 62 && Math.abs((e.clientX - rect.left) * (W / rect.width) - (LAUNCH_X - 58)) < 34) {
        const t = curColor; curColor = nextColor; nextColor = t;
        SFX.playTap();
        return;
      }
      isAiming = true;
      updateAngleFromEvent(e);
    };
    const onMove = (e) => { if (isAiming) updateAngleFromEvent(e); };
    const onUp = (e) => {
      if (!isAiming) return;
      updateAngleFromEvent(e);
      isAiming = false;
      shoot();
    };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    document.getElementById('bs-swap').onclick = () => {
      const t = curColor; curColor = nextColor; nextColor = t;
      SFX.playTap();
    };
    document.getElementById('bs-lobby').onclick = () => renderLobby(window.GAME.getMiniLevels());

    cleanupFn = () => {
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    function loop() {
      ctx.clearRect(0, 0, W, H);

      // 瞄准反射虚线
      if (!bullet && !finished) {
        let sx = LAUNCH_X, sy = LAUNCH_Y;
        let vx = Math.cos(aimAngle) * 10, vy = Math.sin(aimAngle) * 10;
        ctx.save();
        ctx.fillStyle = curColor;
        for (let step = 0; step < 26; step++) {
          sx += vx; sy += vy;
          if (sx < R) { sx = R; vx = -vx; }
          if (sx > W - R) { sx = W - R; vx = -vx; }
          if (sy < R) break;
          let hit = false;
          for (let r = 0; r < MAX_ROWS && !hit; r++) {
            const maxC = r % 2 === 1 ? COLS - 1 : COLS;
            for (let c = 0; c < maxC; c++) {
              if (grid[r][c]) {
                const pos = cellCenter(r, c);
                if (Math.hypot(pos.x - sx, pos.y - sy) < R * 1.85) { hit = true; break; }
              }
            }
          }
          if (hit) break;
          if (step % 2 === 0) {
            ctx.globalAlpha = 0.75 - step * 0.02;
            ctx.beginPath();
            ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 更新飞行弹珠
      if (bullet) {
        bullet.x += bullet.vx;
        bullet.y += bullet.vy;
        if (bullet.x < R) { bullet.x = R; bullet.vx = -bullet.vx; }
        if (bullet.x > W - R) { bullet.x = W - R; bullet.vx = -bullet.vx; }

        let landed = bullet.y <= R + 6;
        for (let r = 0; r < MAX_ROWS && !landed; r++) {
          const maxC = r % 2 === 1 ? COLS - 1 : COLS;
          for (let c = 0; c < maxC; c++) {
            if (grid[r][c]) {
              const pos = cellCenter(r, c);
              if (Math.hypot(pos.x - bullet.x, pos.y - bullet.y) < R * 1.82) {
                landed = true;
                break;
              }
            }
          }
        }
        if (landed) {
          const b = bullet;
          bullet = null;
          snapAndResolve(b.x, b.y, b.color);
        }
      }

      // 绘制顶层彩珠阵列
      for (let r = 0; r < MAX_ROWS; r++) {
        const maxC = r % 2 === 1 ? COLS - 1 : COLS;
        for (let c = 0; c < maxC; c++) {
          if (grid[r][c]) {
            const pos = cellCenter(r, c);
            drawGlossyBubble(pos.x, pos.y, R, grid[r][c]);
          }
        }
      }

      if (bullet) drawGlossyBubble(bullet.x, bullet.y, R, bullet.color);

      // 坠落悬空球动画
      fallingBubbles = fallingBubbles.filter((fb) => {
        fb.vy += 0.45;
        fb.x += fb.vx;
        fb.y += fb.vy;
        drawGlossyBubble(fb.x, fb.y, R * 0.92, fb.color);
        return fb.y < H + 25;
      });

      // 爆裂火花粒子
      popParticles = popParticles.filter((p) => {
        p.x += p.vx; p.y += p.vy; p.life -= 0.045;
        if (p.life <= 0) return false;
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4 * p.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        return true;
      });

      // 底部发射台与备用珠
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(LAUNCH_X, LAUNCH_Y, 27, 0, Math.PI * 2);
      ctx.stroke();
      if (!finished) {
        drawGlossyBubble(LAUNCH_X, LAUNCH_Y, R, curColor);
        drawGlossyBubble(LAUNCH_X - 58, LAUNCH_Y + 6, R * 0.68, nextColor);
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('下颗', LAUNCH_X - 69, LAUNCH_Y + 29);
      }

      rafId = requestAnimationFrame(loop);
    }
    loop();
  }

  // =========================================================================
  // 小游戏 2：彩色倒水排序 (Water Sort Puzzle - 保底可解 + 无限撤销 + 免费加空管)
  // =========================================================================
  function startWaterSortGame(level) {
    stopActive();
    document.getElementById('arcade-modal-title').textContent = `🧪 彩色倒水排序 · 第 ${level} 关`;
    const body = document.getElementById('arcade-modal-body');
    const baseReward = 24 + Math.min(18, level * 2);

    const LIQUID_COLORS = [
      { main: '#ff5252', top: '#ff8a80' },
      { main: '#29b6f6', top: '#80d8ff' },
      { main: '#ffca28', top: '#ffe57f' },
      { main: '#66bb6a', top: '#b9f6ca' },
      { main: '#ab47bc', top: '#ea80fc' },
      { main: '#ff7043', top: '#ffab91' }
    ];

    const numColors = Math.min(6, 4 + Math.floor((level - 1) / 2));
    const CAP = 4;

    function createScrambledTubes() {
      let pool = [];
      for (let c = 0; c < numColors; c++) {
        for (let k = 0; k < CAP; k++) pool.push(c);
      }
      // 充分洗牌且避免开局直接整管同色
      for (let attempt = 0; attempt < 20; attempt++) {
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        const tubes = [];
        let allTrivial = false;
        for (let t = 0; t < numColors; t++) {
          const seg = pool.slice(t * CAP, (t + 1) * CAP);
          if (seg.every((v) => v === seg[0])) allTrivial = true;
          tubes.push(seg);
        }
        if (!allTrivial) {
          tubes.push([], []); // 附带2支空试管，保底顺畅可解
          return tubes;
        }
      }
      const fallback = [];
      for (let t = 0; t < numColors; t++) fallback.push(pool.slice(t * CAP, (t + 1) * CAP));
      fallback.push([], []);
      return fallback;
    }

    let initialTubes = createScrambledTubes();
    let tubes = initialTubes.map((t) => [...t]);
    let history = [];
    let selectedTube = -1;
    let extraAdded = false;
    let finished = false;

    body.innerHTML = `
      <div id="minigame-stage">
        <div class="mg-hud">
          <span>🧪 同色装满4层即可封管</span>
          <span style="color:#ffee58">过关奖励 ⚡+${baseReward}</span>
        </div>
        <div id="mg-canvas-wrap" style="flex-direction:column;justify-content:center;background:rgba(15,32,43,0.85);border-radius:14px;padding:12px">
          <div id="ws-tubes-box" style="display:flex;flex-wrap:wrap;justify-content:center;gap:14px 16px;width:100%"></div>
        </div>
        <div class="mg-tools">
          <button class="mg-tool-btn" id="ws-undo">↩️ 撤销</button>
          <button class="mg-tool-btn" id="ws-add-tube">➕ 免费加空管</button>
          <button class="mg-tool-btn" id="ws-reset">🔄 重来</button>
          <button class="mg-tool-btn" id="ws-lobby">🏠 大厅</button>
        </div>
      </div>
    `;

    function isTubeSolved(t) {
      return t.length === CAP && t.every((c) => c === t[0]);
    }

    function checkAllSolved() {
      return tubes.every((t) => t.length === 0 || isTubeSolved(t));
    }

    function tapTube(idx) {
      if (finished) return;
      if (selectedTube === -1) {
        if (tubes[idx].length === 0 || isTubeSolved(idx ? tubes[idx] : tubes[0])) {
          if (tubes[idx].length === 0) return;
          if (isTubeSolved(tubes[idx])) return;
        }
        selectedTube = idx;
        SFX.playTap();
        renderTubes();
        return;
      }
      if (selectedTube === idx) {
        selectedTube = -1;
        SFX.playTap();
        renderTubes();
        return;
      }

      const src = tubes[selectedTube];
      const dst = tubes[idx];
      const topColor = src[src.length - 1];
      if (dst.length < CAP && (dst.length === 0 || dst[dst.length - 1] === topColor)) {
        history.push(tubes.map((t) => [...t]));
        let moved = 0;
        while (src.length > 0 && src[src.length - 1] === topColor && dst.length < CAP) {
          dst.push(src.pop());
          moved++;
        }
        selectedTube = -1;
        if (isTubeSolved(dst)) {
          SFX.playTubeDone();
        } else if (moved > 0) {
          SFX.playWaterPour();
        }
        renderTubes();
        if (checkAllSolved()) {
          finished = true;
          setTimeout(() => {
            showResultOverlay(document.getElementById('mg-canvas-wrap'), {
              win: true,
              title: '🎉 全部彩水完美归位！',
              earned: baseReward,
              gameKey: 'water',
              nextLv: level + 1
            });
          }, 260);
        }
      } else {
        // 直接改选点击的新试管
        if (tubes[idx].length > 0 && !isTubeSolved(tubes[idx])) {
          selectedTube = idx;
          SFX.playTap();
        } else {
          selectedTube = -1;
          SFX.playError();
        }
        renderTubes();
      }
    }

    function renderTubes() {
      const box = document.getElementById('ws-tubes-box');
      box.innerHTML = tubes.map((tube, idx) => {
        const isSel = selectedTube === idx;
        const solved = isTubeSolved(tube);
        const layersHtml = [0, 1, 2, 3].map((slot) => {
          const cIdx = tube[slot];
          if (cIdx === undefined) return `<div style="flex:1"></div>`;
          const col = LIQUID_COLORS[cIdx];
          const isTop = slot === tube.length - 1;
          const radius = slot === 0 ? '0 0 18px 18px' : '0';
          return `<div style="
            flex:1;width:100%;
            background:linear-gradient(90deg, ${col.main}, ${col.top} 45%, ${col.main});
            border-top:${isTop ? '3px solid ' + col.top : 'none'};
            border-radius:${radius};
          "></div>`;
        }).reverse().join('');

        return `
          <div data-tube-idx="${idx}" style="
            width:52px;height:142px;cursor:pointer;position:relative;
            display:flex;flex-direction:column;justify-content:flex-end;
            border:3px solid ${solved ? '#ffd54f' : isSel ? '#80deea' : 'rgba(255,255,255,0.68)'};
            border-top:none;border-radius:4px 4px 23px 23px;
            padding:2px;background:rgba(255,255,255,0.08);
            box-shadow:${isSel ? '0 0 15px #4dd0e1' : 'inset 6px 0 10px rgba(255,255,255,0.18)'};
            transform:translateY(${isSel ? '-16px' : '0'});
            transition:transform 0.16s cubic-bezier(0.34,1.56,0.64,1), border-color 0.2s;
          ">
            <div style="position:absolute;top:-5px;left:-5px;right:-5px;height:6px;border:2.5px solid rgba(255,255,255,0.75);border-radius:99px"></div>
            ${solved ? '<div style="position:absolute;top:-22px;left:50%;transform:translateX(-50%);font-size:16px">👑</div>' : ''}
            <div style="width:100%;height:126px;display:flex;flex-direction:column;overflow:hidden;border-radius:0 0 18px 18px">
              ${layersHtml}
            </div>
          </div>
        `;
      }).join('');

      box.querySelectorAll('[data-tube-idx]').forEach((el) => {
        el.onclick = () => tapTube(Number(el.dataset.tubeIdx));
      });
    }

    document.getElementById('ws-undo').onclick = () => {
      if (!history.length || finished) return;
      tubes = history.pop();
      selectedTube = -1;
      SFX.playTap();
      renderTubes();
    };
    document.getElementById('ws-add-tube').onclick = (e) => {
      if (extraAdded || finished) return;
      extraAdded = true;
      tubes.push([]);
      e.target.disabled = true;
      e.target.style.opacity = '0.45';
      SFX.playCritSpawn();
      renderTubes();
    };
    document.getElementById('ws-reset').onclick = () => {
      if (finished) return;
      tubes = initialTubes.map((t) => [...t]);
      if (extraAdded) tubes.push([]);
      history = [];
      selectedTube = -1;
      SFX.playTap();
      renderTubes();
    };
    document.getElementById('ws-lobby').onclick = () => renderLobby(window.GAME.getMiniLevels());

    renderTubes();
  }

  // =========================================================================
  // 小游戏 3：宝石方块消除 (Block Puzzle 8x8 - 拇指防遮挡拖拽 + 整行整列爆破)
  // =========================================================================
  function startBlockBlastGame(level) {
    stopActive();
    document.getElementById('arcade-modal-title').textContent = `🧩 宝石方块消除 · 第 ${level} 关`;
    const body = document.getElementById('arcade-modal-body');
    const baseReward = 26 + Math.min(18, level * 2);
    const targetScore = 270 + (level - 1) * 65;

    const SHAPES = [
      { cells: [[0,0]], col: '#ffca28' },
      { cells: [[0,0],[0,1]], col: '#29b6f6' },
      { cells: [[0,0],[1,0]], col: '#29b6f6' },
      { cells: [[0,0],[0,1],[0,2]], col: '#ff7043' },
      { cells: [[0,0],[1,0],[2,0]], col: '#ff7043' },
      { cells: [[0,0],[0,1],[1,0],[1,1]], col: '#66bb6a' },
      { cells: [[0,0],[1,0],[1,1]], col: '#ab47bc' },
      { cells: [[0,1],[1,0],[1,1]], col: '#ab47bc' },
      { cells: [[0,0],[0,1],[0,2],[1,1]], col: '#ec407a' },
      { cells: [[0,0],[0,1],[0,2],[0,3]], col: '#ef5350' },
      { cells: [[0,0],[1,0],[2,0],[2,1]], col: '#26c6da' }
    ];

    body.innerHTML = `
      <div id="minigame-stage">
        <div class="mg-hud">
          <span>💎 能量进度：<b id="bb-score">0</b> / ${targetScore}</span>
          <span style="color:#ffee58">达标立得 ⚡+${baseReward}</span>
        </div>
        <div id="mg-canvas-wrap">
          <canvas id="bb-canvas" width="344" height="456"></canvas>
        </div>
        <div class="mg-tools">
          <button class="mg-tool-btn" id="bb-refresh">🎲 换一批候选块(限1次)</button>
          <button class="mg-tool-btn" id="bb-lobby">🏠 返回大厅</button>
        </div>
      </div>
    `;

    const canvas = document.getElementById('bb-canvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const N = 8;
    const CELL = 38;
    const BOARD_X = (W - N * CELL) / 2; // 20
    const BOARD_Y = 12;

    let board = Array.from({ length: N }, () => new Array(N).fill(null));
    let score = 0;
    let finished = false;
    let rerollUsed = false;
    let tray = [];
    let dragging = null; // { trayIdx, piece, px, py, snapR, snapC }
    let shards = [];

    function refillTray() {
      tray = [0, 1, 2].map(() => {
        const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
        return { cells: s.cells, col: s.col };
      });
    }
    refillTray();

    function canPlace(piece, r0, c0) {
      for (const [dr, dc] of piece.cells) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || r >= N || c < 0 || c >= N || board[r][c]) return false;
      }
      return true;
    }

    function anyMovePossible() {
      for (const p of tray) {
        if (!p) continue;
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            if (canPlace(p, r, c)) return true;
          }
        }
      }
      return false;
    }

    function drawJewelCell(x, y, size, color, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x + 1.5, y + 1.5, size - 3, size - 3, 6);
      ctx.fill();
      // 立体宝石斜面高光
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 3.5, size - 8, (size - 8) * 0.36, 3);
      ctx.fill();
      ctx.restore();
    }

    function placePiece(trayIdx, r0, c0) {
      const p = tray[trayIdx];
      for (const [dr, dc] of p.cells) {
        board[r0 + dr][c0 + dc] = p.col;
      }
      tray[trayIdx] = null;
      score += p.cells.length * 4;
      SFX.playBlockPlace();

      // 检查整行与整列满格消除
      const fullRows = [];
      const fullCols = [];
      for (let r = 0; r < N; r++) if (board[r].every(Boolean)) fullRows.push(r);
      for (let c = 0; c < N; c++) if (board.every((row) => !!row[c])) fullCols.push(c);

      const clearedSet = new Set();
      fullRows.forEach((r) => { for (let c = 0; c < N; c++) clearedSet.add(`${r}_${c}`); });
      fullCols.forEach((c) => { for (let r = 0; r < N; r++) clearedSet.add(`${r}_${c}`); });

      const linesCount = fullRows.length + fullCols.length;
      if (linesCount > 0) {
        clearedSet.forEach((key) => {
          const [r, c] = key.split('_').map(Number);
          const col = board[r][c];
          board[r][c] = null;
          for (let k = 0; k < 4; k++) {
            shards.push({
              x: BOARD_X + c * CELL + CELL / 2,
              y: BOARD_Y + r * CELL + CELL / 2,
              vx: (Math.random() - 0.5) * 7,
              vy: (Math.random() - 0.6) * 7,
              col, life: 1
            });
          }
        });
        score += linesCount * 45 + (linesCount > 1 ? (linesCount - 1) * 35 : 0);
        SFX.playLineClear(linesCount);
      }

      document.getElementById('bb-score').textContent = score;

      if (score >= targetScore) {
        finished = true;
        showResultOverlay(document.getElementById('mg-canvas-wrap'), {
          win: true,
          title: '🎉 宝石能量满格通关！',
          earned: baseReward + (linesCount >= 2 ? 4 : 0),
          gameKey: 'block',
          nextLv: level + 1
        });
        return;
      }

      if (tray.every((item) => item === null)) refillTray();
      if (!anyMovePossible()) {
        finished = true;
        const partial = Math.max(0, Math.min(16, Math.floor((score / targetScore) * 16)));
        showResultOverlay(document.getElementById('mg-canvas-wrap'), {
          win: false,
          title: partial > 0 ? '棋盘放满啦 · 积分体力已结算！' : '差一点点，再试一局！',
          earned: partial,
          gameKey: 'block',
          nextLv: level
        });
      }
    }

    function toCanvasPos(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (W / rect.width),
        y: (e.clientY - rect.top) * (H / rect.height)
      };
    }

    const onDown = (e) => {
      if (finished) return;
      const pos = toCanvasPos(e);
      if (pos.y > 328) {
        const slotIdx = Math.floor(pos.x / (W / 3));
        if (tray[slotIdx]) {
          dragging = { trayIdx: slotIdx, piece: tray[slotIdx], px: pos.x, py: pos.y - 56, snapR: -1, snapC: -1 };
          SFX.playTap();
        }
      }
    };
    const onMove = (e) => {
      if (!dragging) return;
      const pos = toCanvasPos(e);
      dragging.px = pos.x;
      dragging.py = pos.y - 58; // 拇指上方悬浮偏移，绝不挡视线！

      const maxR = Math.max(...dragging.piece.cells.map((c) => c[0])) + 1;
      const maxC = Math.max(...dragging.piece.cells.map((c) => c[1])) + 1;
      const topX = dragging.px - (maxC * CELL) / 2;
      const topY = dragging.py - (maxR * CELL) / 2;
      const c0 = Math.round((topX - BOARD_X) / CELL);
      const r0 = Math.round((topY - BOARD_Y) / CELL);
      if (canPlace(dragging.piece, r0, c0)) {
        dragging.snapR = r0;
        dragging.snapC = c0;
      } else {
        dragging.snapR = -1;
        dragging.snapC = -1;
      }
    };
    const onUp = () => {
      if (!dragging) return;
      if (dragging.snapR !== -1) {
        placePiece(dragging.trayIdx, dragging.snapR, dragging.snapC);
      }
      dragging = null;
    };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    document.getElementById('bb-refresh').onclick = (e) => {
      if (rerollUsed || finished) return;
      rerollUsed = true;
      refillTray();
      e.target.disabled = true;
      e.target.style.opacity = '0.45';
      SFX.playCritSpawn();
    };
    document.getElementById('bb-lobby').onclick = () => renderLobby(window.GAME.getMiniLevels());

    cleanupFn = () => {
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    function loop() {
      ctx.clearRect(0, 0, W, H);

      // 绘制 8x8 棋盘底格
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const x = BOARD_X + c * CELL;
          const y = BOARD_Y + r * CELL;
          ctx.fillStyle = (r + c) % 2 === 0 ? '#1b3544' : '#162c39';
          ctx.beginPath();
          ctx.roundRect(x + 1, y + 1, CELL - 2, CELL - 2, 5);
          ctx.fill();
          if (board[r][c]) drawJewelCell(x, y, CELL, board[r][c]);
        }
      }

      // 拖拽落点预览
      if (dragging && dragging.snapR !== -1) {
        for (const [dr, dc] of dragging.piece.cells) {
          const x = BOARD_X + (dragging.snapC + dc) * CELL;
          const y = BOARD_Y + (dragging.snapR + dr) * CELL;
          drawJewelCell(x, y, CELL, dragging.piece.col, 0.45);
        }
      }

      // 底部3个候选块托盘
      const slotW = W / 3;
      for (let i = 0; i < 3; i++) {
        const p = tray[i];
        if (!p || (dragging && dragging.trayIdx === i)) continue;
        const sCell = 21;
        const maxR = Math.max(...p.cells.map((c) => c[0])) + 1;
        const maxC = Math.max(...p.cells.map((c) => c[1])) + 1;
        const ox = i * slotW + (slotW - maxC * sCell) / 2;
        const oy = 390 - (maxR * sCell) / 2;
        for (const [dr, dc] of p.cells) {
          drawJewelCell(ox + dc * sCell, oy + dr * sCell, sCell, p.col);
        }
      }

      // 正在拖拽悬浮块
      if (dragging) {
        const maxR = Math.max(...dragging.piece.cells.map((c) => c[0])) + 1;
        const maxC = Math.max(...dragging.piece.cells.map((c) => c[1])) + 1;
        const ox = dragging.px - (maxC * CELL) / 2;
        const oy = dragging.py - (maxR * CELL) / 2;
        for (const [dr, dc] of dragging.piece.cells) {
          drawJewelCell(ox + dc * CELL, oy + dr * CELL, CELL, dragging.piece.col, 0.92);
        }
      }

      // 爆破碎片
      shards = shards.filter((s) => {
        s.x += s.vx; s.y += s.vy; s.vy += 0.25; s.life -= 0.04;
        if (s.life <= 0) return false;
        ctx.globalAlpha = s.life;
        ctx.fillStyle = s.col;
        ctx.fillRect(s.x, s.y, 7 * s.life, 7 * s.life);
        ctx.globalAlpha = 1;
        return true;
      });

      rafId = requestAnimationFrame(loop);
    }
    loop();
  }

  return {
    renderLobby,
    stopActive
  };
})();
