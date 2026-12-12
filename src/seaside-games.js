// 海滨游乐场新增游戏片段。由 minigames.js 闭包内调用，依赖 stage/drawSprite/point/
// rounded/bg/play/later/$/clamp/rafId/cleanupFn 等现有私有工具。
function memoryGame(level, game) {
  const s = stage(
    '跟着亮光依次点选，点错扣 2 秒，保留已得珍珠。',
    game,
    level,
    '⚡ +0',
    '珍珠记忆 · 顺序挑战',
    '观察亮起顺序',
    '<button class="arcade-action" id="memory-cash">🫧 结算带走 (⚡ +0)</button>',
  );
  const { canvas, ctx, stat, setReward, finish, toast } = s;
  const icons = Array.from({ length: 6 }, (_, i) => 'reef' + i);
  const goal = Math.min(8, 5 + Math.floor((level - 1) / 2));
  let flashAt = 0,
    flashDuration = 350,
    wrong = false,
    shown = 0,
    lastPad = 0;
  icons.forEach((key) => drawSprite(ctx, key, -500, -500, 1, 1));
  const count = Math.min(6, 4 + Math.floor((level - 1) / 2));
  const pads = Array.from({ length: count }, (_, i) => {
    const cols = count === 4 ? 2 : 3,
      w = count === 4 ? 116 : 98,
      h = w,
      gap = count === 4 ? 26 : 15,
      x =
        195 -
        (Math.min(cols, count - Math.floor(i / cols) * cols) * (w + gap) - gap) / 2 +
        (i % cols) * (w + gap),
      y = 174 + Math.floor(i / cols) * 154;
    return { x, y, w, h, key: icons[i], phase: 0 };
  });
  const timeMax = Math.max(30, 38 - (level - 1) * 1.2);
  let left = timeMax,
    score = 0,
    seq = [],
    input = 0,
    mode = 'show',
    flash = -1,
    flashUntil = 0,
    running = true;
  let last = performance.now(),
    round = 0;
  const btn = $('memory-cash');
  const stamina = (n) => GAME_DATA.progressReward(n,goal);
  function hud() {
    const v = stamina(score);
    setReward(`⚡ +${GAME.arcadePayout(game.key,v)}`);
    stat.textContent = `珍珠 ${score} 颗 · ${left.toFixed(1)}s`;
    if (btn && btn.textContent !== '收下珍珠') btn.textContent = '收下珍珠';
  }
  function startRound(retry = false) {
    round++;
    shown = 0;
    wrong = false;
    if (!retry) seq.push(Math.floor(Math.random() * count));
    input = 0;
    mode = 'show';
    flash = -1;
    const delay = Math.max(260, 460 - (level - 1) * 16);
    seq.forEach((p, i) =>
      later(
        () => {
          if (!running || s.done() || mode !== 'show') return;
          flash = p;
          flashUntil = performance.now() + delay * 0.72;
          flashAt = performance.now();
          flashDuration = delay * 0.72;
          shown = i + 1;
          play('cue', 'star', p + 1);
        },
        420 + i * delay,
      ),
    );
    later(
      () => {
        if (running && !s.done() && mode === 'show') {
          mode = 'input';
          flash = -1;
          play('playTubeDone');
        }
      },
      420 + seq.length * delay,
    );
  }
  function settle(timeout = false) {
    if (!running || s.done()) return;
    if (!score && !timeout) {
      toast('先完成一轮记忆再结算吧');
      return;
    }
    running = false;
    finish(
      score >= Math.min(8, 5 + Math.floor((level - 1) / 2)),
      timeout ? `时间到！完成 ${score} 轮珍珠记忆` : `收好 ${score} 轮珍珠记忆`,
      stamina(score),
      'memory',
      level + Number(score >= Math.min(8, 5 + Math.floor((level - 1) / 2))),
      score,
      { manualExit: !timeout },
    );
  }
  if (btn) btn.onclick = () => settle(false);
  function down(e) {
    if (!running || mode !== 'input' || s.done()) return;
    const p = point(canvas, e),
      i = pads.findIndex((a) => p.x >= a.x && p.x <= a.x + a.w && p.y >= a.y && p.y <= a.y + a.h);
    if (i < 0) return;
    flash = i;
    flashUntil = performance.now() + 190;
    lastPad = i;
    flashAt = performance.now();
    flashDuration = 190;
    if (i === seq[input]) {
      play('cue', 'star', i + 1);
      input++;
      if (input === seq.length) {
        score++;
        mode = 'pause';
        play('playDiamond');

        later(() => {
          if (running && !s.done()) startRound();
        }, 760);
      }
    } else {
      wrong = true;
      left = Math.max(0, left - 2);
      flashUntil = performance.now() + 600;
      mode = 'pause';
      play('playError');
      later(() => {
        if (running && !s.done()) {
          round--;
          startRound(true);
        }
      }, 1100);
    }
    hud();
  }
  canvas.addEventListener('pointerdown', down);
  cleanupFn = () => canvas.removeEventListener('pointerdown', down);
  function draw(now) {
    if (!running || s.done()) return;
    left = Math.max(0, left - (now - last) / 1000);
    last = now;
    if (flash >= 0 && now > flashUntil) flash = -1;
    hud();
    bg(ctx, '#8ee4df', '#147a91');
    drawSprite(ctx, 'lagoon', 0, 0, 390, 620);
    const t = now / 1000;
    for (let i = 0; i < 27; i++) {
      const x = ((i * 113) % 390) + Math.sin(t + i) * 6,
        y = 620 - ((t * (24 + (i % 8)) + i * 41) % 650);
      ctx.beginPath();
      ctx.arc(x, y, 1 + (i % 4), 0, Math.PI * 2);
      ctx.strokeStyle = '#edffff80';
      ctx.stroke();
    }
    const shade = ctx.createLinearGradient(0, 0, 0, 200);
    shade.addColorStop(0, '#032e47bc');
    shade.addColorStop(1, '#03446800');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 390, 200);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff8df';
    ctx.shadowColor = '#033451';
    ctx.shadowBlur = 5;
    ctx.font = 'bold 26px "Songti SC",serif';
    ctx.fillText(
      mode === 'show'
        ? '记住亮起的顺序'
        : mode === 'input'
          ? '轮到你了'
          : wrong
            ? '再试一次'
            : '一颗珍珠到手',
      195,
      72,
    );
    ctx.font = 'bold 14px system-ui';
    ctx.fillText('第 ' + round + ' 轮', 195, 36);
    ctx.shadowBlur = 0;
    const gap = Math.min(26, 300 / seq.length);
    seq.forEach((_, j) => {
      const x = 195 + (j - (seq.length - 1) / 2) * gap;
      ctx.beginPath();
      ctx.arc(x, 111, 7, 0, Math.PI * 2);
      ctx.fillStyle = mode === 'show' && j < shown ? '#ffdf8a' : j < input ? '#d2fff4' : '#123f59a0';
      ctx.fill();
      ctx.strokeStyle = '#fdf6dfcc';
      ctx.stroke();
    });
    pads.forEach((a, i) => {
      const on = flash === i,
        hint = wrong && i === seq[input],
        hit = on && mode !== 'show';
      const lift = on ? Math.max(0, Math.sin((Math.PI * (now - flashAt)) / flashDuration)) : 0;
      ctx.save();
      ctx.translate(a.x + a.w / 2, a.y + a.h / 2 + Math.sin(t * 1.8 + i) * 3);
      const radius = count === 4 ? 56 : 49;
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, radius + 9);
      glow.addColorStop(0, on || hint ? '#ffefad' : '#133a57a8');
      glow.addColorStop(1, '#15495e00');
      ctx.fillStyle = glow;
      ctx.fillRect(-74, -74, 148, 148);
      ctx.beginPath();
      ctx.arc(0, 0, radius - 3, 0, Math.PI * 2);
      ctx.fillStyle = on ? (wrong ? '#f58978c9' : hit ? '#95ffe9e0' : '#fff3b3ed') : '#07374e70';
      ctx.fill();
      ctx.strokeStyle = hint ? '#ffe091' : on ? '#fffcea' : '#dfffff8c';
      ctx.lineWidth = hint || on ? 4 : 1;
      ctx.stroke();
      if (on || hint) {
        ctx.beginPath();
        ctx.arc(0, 0, radius + lift * 8, 0, Math.PI * 2);
        ctx.strokeStyle = wrong && !hint ? '#ff6b60' : '#fff6bf';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      const r = radius * (0.76 + 0.21 * lift);
      drawSprite(ctx, a.key, -r, -r - lift * 8, 2 * r, 2 * r);
      ctx.restore();
    });
    for (let j = 0; j < goal; j++) {
      const x = 195 + (j - (goal - 1) / 2) * 26;
      const grad = ctx.createRadialGradient(x - 3, 505, 0, x, 508, 10);
      grad.addColorStop(0, '#fff');
      grad.addColorStop(0.66, '#ffe9bb');
      grad.addColorStop(1, '#efa78a');
      ctx.fillStyle = j < score ? grad : '#08425b66';
      ctx.beginPath();
      ctx.arc(x, 508, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff1b4';
      ctx.stroke();
    }
    ctx.fillStyle = '#083949';
    ctx.font = 'bold 14px system-ui';
    ctx.fillText('集齐 ' + goal + ' 颗过关', 195, 545);
    if (mode === 'pause' && !wrong && score <= goal) {
      const u = Math.min(1, (now - flashAt) / 600),
        a = pads[lastPad];
      const x = (a.x + a.w / 2) * (1 - u) + (195 + (score - 1 - (goal - 1) / 2) * 26) * u;
      const y = (a.y + a.h / 2) * (1 - u) + 508 * u - 85 * Math.sin(Math.PI * u);
      ctx.fillStyle = '#fffceb';
      ctx.shadowColor = '#ffe486';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    if (left <= 0) {
      settle(true);
      return;
    }
    rafId = requestAnimationFrame(draw);
  }
  startRound();
  rafId = requestAnimationFrame(draw);
}

function catchGame(level, game) {
  const s = stage(
    '拖动小篮子接住海风送来的果子，避开海星；连串接中提高分数，随时结算。',
    game,
    level,
    '⚡ +0',
    '海湾接果子 · 轻快收集',
    '拖动篮子接果子',
    '<button class="arcade-action" id="catch-cash">🧺 结算收获 (⚡ +0)</button>',
  );
  const { canvas, ctx, stat, setReward, finish, toast } = s,
    btn = $('catch-cash');
  const duration = Math.max(30, 38 - (level - 1) * 1.1);
  let left = duration,
    score = 0,
    miss = 0,
    combo = 0,
    basketX = 195,
    running = true,
    last = performance.now(),
    spawn = 0,
    items = [],
    fx = [];
  const goal=Math.min(45,25+Math.floor((level-1)*1.5));
  const stamina = (n) => GAME_DATA.progressReward(n,goal);
  function hud() {
    const v = stamina(score);
    setReward(`⚡ +${GAME.arcadePayout(game.key,v)}`);
    stat.textContent = `得分 ${score}/${goal} · 连击 ${combo} · ${left.toFixed(1)}s`;
    if (btn && btn.textContent !== '收好果篮') btn.textContent = '收好果篮';
  }
  function settle(timeout = false) {
    if (!running || s.done()) return;
    if (!score && !timeout) {
      toast('先接到几颗果子再结算吧');
      return;
    }
    running = false;
    const win = score >= goal;
    finish(
      win,
      timeout ? `时间到！得分 ${score}` : `满篮收摊！得分 ${score}`,
      stamina(score),
      'catch',
      level + Number(win),
      score,
      { manualExit: !timeout, kills: miss },
    );
  }
  if (btn) btn.onclick = () => settle(false);
  function pos(e) {
    const r = canvas.getBoundingClientRect();
    basketX = clamp(((e.clientX - r.left) * 390) / r.width, 44, 346);
  }
  function down(e) {
    canvas.setPointerCapture?.(e.pointerId);
    pos(e);
  }
  function move(e) {
    if (e.buttons || e.pointerType === 'touch') pos(e);
  }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  cleanupFn = () => {
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
  };
  function draw(now) {
    if (!running || s.done()) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    left = Math.max(0, left - dt);
    spawn -= dt;
    if (spawn <= 0) {
      items.push({
        x: 28 + Math.random() * 334,
        y: -34,
        r: 20 + Math.random() * 5,
        v: 178 + Math.min(120, level * 6) + Math.random() * 48,
        kind:
          Math.random() < 0.22
            ? 'bad'
            : ['fresh5', 'fresh6', 'fresh7', 'farm2', 'farm4'][Math.floor(Math.random() * 5)],
      });
      spawn = Math.max(0.38, 0.82 - (level - 1) * 0.025) + Math.random() * 0.22;
    }
    bg(ctx, '#8de2dc', '#16768b');
    drawSprite(ctx, 'meadow', 0, 0, 390, 620);
    // 海面与远岸
    ctx.fillStyle = 'rgba(10,82,105,.32)';
    ctx.beginPath();
    ctx.moveTo(0, 105);
    for (let x = 0; x <= 390; x += 10) ctx.lineTo(x, 102 + Math.sin(x / 31 + now / 650) * 8);
    ctx.lineTo(390, 620);
    ctx.lineTo(0, 620);
    ctx.fill();
    for (let i = 0; i < 30; i++) {
      const x = (i * 71 + now * 0.018) % 390,
        y = ((i * 37 + now * 0.035) % 560) + 45;
      ctx.fillStyle = `rgba(255,255,255,${0.1 + (i % 3) * 0.05})`;
      ctx.beginPath();
      ctx.arc(x, y, 1 + (i % 2), 0, 7);
      ctx.fill();
    }
    for (let i = items.length - 1; i >= 0; i--) {
      const a = items[i];
      a.y += a.v * dt;
      if (a.y > 516 && a.y < 565 && Math.abs(a.x - basketX) < 49) {
        items.splice(i, 1);
        if (a.kind === 'bad') {
          score = Math.max(0, score - 3);
          combo = 0;
          toast('海星会扎手，小心避开！');
          play('playError');
        } else {
          score += 1 + Math.min(2, Math.floor(combo / 5));
          combo++;
          fx.push({ x: a.x, y: 515, t: 0, points: 1 + Math.min(2, Math.floor((combo - 1) / 5)) });
          play('cue', 'grill', Math.min(3, combo % 4));
        }
        continue;
      }
      if (a.y > 625) {
        items.splice(i, 1);
        if (a.kind !== 'bad') {
          miss++;
          combo = 0;
        }
        continue;
      }
      if (a.kind === 'bad') {
        drawSprite(ctx, 'reef4', a.x - 27, a.y - 27, 54, 54);
        ctx.save();
        ctx.strokeStyle = '#ff6454';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(a.x, a.y, 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (!drawSprite(ctx, a.kind, a.x - 25, a.y - 25, 50, 50)) {
        ctx.font = '32px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('🍊', a.x, a.y + 11);
      }
    }
    // 篮子层次和捕获范围
    drawSprite(
      ctx,
      'tide_basket',
      basketX - 55,
      481 + (fx.length ? Math.sin(fx[fx.length - 1].t * 12) * 5 : 0),
      110,
      110,
    );
    fx = fx.filter((a) => a.t < 0.45);
    fx.forEach((a) => {
      a.t += dt;
      ctx.fillStyle = '#fff8b9';
      ctx.font = 'bold 24px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('+' + a.points, a.x, a.y - 42 - a.t * 96);
      ctx.strokeStyle = `rgba(255,246,183,${1 - a.t / 0.45})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 15 + a.t * 60, 0, 7);
      ctx.stroke();
    });
    hud();
    if (left <= 0) {
      settle(true);
      return;
    }
    rafId = requestAnimationFrame(draw);
  }
  rafId = requestAnimationFrame(draw);
}
