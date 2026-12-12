// Each sortie owns its simulation, draft choices and input listeners.
window.startFlight = function startFlight(arena, level, reward, drawSprite) {
  const { canvas, ctx, wrap, stat } = arena;
  const player = { x: 195, y: 510, hp: 5, inv: 0 };
  const mods = { spread: 0, pierce: 0, missile: 0, wing: 0 };
  const v = {
    t: 0,
    player,
    mods,
    foes: [],
    shots: [],
    bullets: [],
    bursts: [],
    combo: 0,
    shake: 0,
  };
  const perks = {
    spread: ['扇形机炮', '主炮向两侧展开，每级再增加两道火线。'],
    pierce: ['贯穿光矛', '主炮变为蓝白光矛，可连续穿透更多目标。'],
    missile: ['寻敌蜂群', '周期发射转向导弹，击落敌机还会追加一轮。'],
    wing: ['护航僚机', '两翼出动僚机，交叉火线覆盖主炮两侧。'],
  };
  let kills = 0,
    score = 0,
    nextWave = 0.4,
    wave = 0,
    nextShot = 0,
    nextMissile = 0,
    nextEnemyShot = 5;
  let nextDraft = 12,
    draftCount = 0,
    bossStarted = false,
    ended = false,
    choosing = false;
  let raf,
    previous,
    lastBlast = -10,
    finishAt = Infinity,
    uid = 0,
    pointer = null;
  const keys = new Set();
  const limit = (n, a, b) => Math.max(a, Math.min(b, n));
  const nearest = (x, y) =>
    v.foes
      .filter((e) => e.hp > 0)
      .reduce(
        (pick, e) =>
          !pick ||
          Math.hypot(x - e.x, y - e.y) < Math.hypot(x - pick.x, y - pick.y)
            ? e
            : pick,
        null,
      );

  function steer(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX,
      y = e.clientY;
    if (pointer) {
      player.x = limit(
        player.x + ((x - pointer.x) * 390) / rect.width,
        17,
        373,
      );
      player.y = limit(
        player.y + ((y - pointer.y) * 620) / rect.height,
        55,
        590,
      );
    }
    pointer = { x, y, id: e.pointerId };
  }
  canvas.onpointerdown = (e) => {
    if (!choosing && !ended && !pointer) {
      canvas.setPointerCapture(e.pointerId);
      steer(e);
    }
  };
  canvas.onpointermove = (e) => {
    if (pointer?.id === e.pointerId && !choosing && !ended) steer(e);
  };
  canvas.onpointerup = canvas.onpointercancel = () => {
    pointer = null;
  };
  function keydown(e) {
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      keys.add(e.key);
    }
  }
  function keyup(e) {
    keys.delete(e.key);
  }
  function blur() {
    keys.clear();
    pointer = null;
    previous = undefined;
  }
  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', blur);

  function draft() {
    choosing = true;
    pointer = null;
    keys.clear();
    const panel = document.createElement('div');
    panel.className = 'flight-draft';
    const choices = Object.keys(perks).filter((k) => mods[k] < 4);
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    panel.innerHTML =
      '<h3>选择战机改装</h3>' +
      choices
        .slice(0, 3)
        .map(
          (k) =>
            '<button data-perk="' +
            k +
            '"><b>' +
            perks[k][0] +
            ' · ' +
            (mods[k] + 1) +
            '</b><small>' +
            perks[k][1] +
            '</small></button>',
        )
        .join('');
    wrap.appendChild(panel);
    panel.onclick = (e) => {
      const k = e.target.closest('button')?.dataset.perk;
      if (!choosing || !k) return;
      mods[k]++;
      draftCount++;
      nextDraft = v.t + 20;
      choosing = false;
      previous = undefined;
      player.inv = Math.max(player.inv, 0.9);
      panel.remove();
    };
  }
  function foe(kind, x, y, hp, r, slot = 0) {
    const e = {
      id: uid++,
      kind,
      x,
      y,
      home: x,
      r,
      hp,
      maxHp: hp,
      flash: 0,
      slot,
    };
    v.foes.push(e);
    return e;
  }
  function shoot(x, y, vx, vy, kind, damage, passes = 1) {
    v.shots.push({
      x,
      y,
      vx,
      vy,
      kind,
      damage,
      passes,
      hit: new Set(),
      life: 2.3,
    });
  }
  function missiles(x, y) {
    if (!mods.missile || v.shots.length > 220) return;
    for (let i = 0; i < mods.missile; i++)
      shoot(x, y, (i - (mods.missile - 1) / 2) * 150, -250, 'missile', 2);
  }
  function burst(x, y, r, chain) {
    v.bursts.push({ x, y, r, age: 0, chain });
    v.shake = Math.max(v.shake, Math.min(5, r / 14));
  }
  function damage(e, n) {
    if (e.hp <= 0) return;
    if (
      e.kind === 'boss' &&
      v.foes.some((f) => f.kind === 'turret' && f.hp > 0)
    )
      return;
    e.hp -= n;
    e.flash = 0.1;
    if (e.hp > 0) return;
    kills++;
    score += e.kind === 'turret' ? 6 : 1;
    v.combo = v.t - lastBlast < 0.8 ? v.combo + 1 : 1;
    lastBlast = v.t;
    if (v.t - lastImpactSound > 0.12) {
      if (v.combo > 1) window.SFX?.playBubblePop(Math.min(5, v.combo));
      else window.SFX?.playBlockPlace();
      lastImpactSound = v.t;
    }
    burst(e.x, e.y, e.kind === 'boss' ? 100 : e.r * 2, v.combo);
    if (e.kind === 'boss') {
      finishAt = v.t + 0.85;
      v.bullets = [];
      return;
    }
    if (e.kind === 'turret') return;
    missiles(e.x, e.y);
    // Stagger blast damage so the detonation visibly travels through the formation.
    chains.push({ x: e.x, y: e.y, at: v.t + 0.095 });
  }
  let chains = [];
  let lastImpactSound = -1;
  function hitPlayer() {
    if (player.inv > 0 || Number.isFinite(finishAt)) return;
    player.hp--;
    player.inv = 1.55;
    burst(player.x, player.y, 30, 0);
  }
  function finish(win) {
    ended = true;
    arena.finish(
      win,
      win ? '旗舰核心击破！' : '战机已返航',
      win
        ? reward + Math.min(10, Math.floor(kills / 12))
        : Math.min(15, Math.floor(score / 4)),
      'flight',
      level + Number(win),
    );
  }
  function update(dt) {
    v.t += dt;
    player.inv = Math.max(0, player.inv - dt);
    v.shake = Math.max(0, v.shake - dt * 13);
    for (const b of v.bursts) b.age += dt;
    v.bursts = v.bursts.filter((b) => b.age < 0.75);
    if (v.t >= finishAt) {
      finish(true);
      return;
    }
    if (Number.isFinite(finishAt)) return;
    player.x = limit(
      player.x + (+keys.has('ArrowRight') - +keys.has('ArrowLeft')) * 280 * dt,
      17,
      373,
    );
    player.y = limit(
      player.y + (+keys.has('ArrowDown') - +keys.has('ArrowUp')) * 280 * dt,
      55,
      590,
    );
    if (!bossStarted && v.t >= 145) {
      bossStarted = true;
      v.foes = [];
      v.bullets = [];
      chains = [];
      foe('boss', 195, -70, 60 + Math.min(level, 10) * 2, 32);
      for (const side of [-1, 1])
        foe('turret', 195 + side * 55, -45, 14, 19, side);
      arena.toast('先拆两翼炮塔，再攻击核心');
    }
    if (!bossStarted && v.t >= nextWave) {
      wave++;
      nextWave = v.t + Math.max(0.95, 2.25 - v.t * 0.008);
      const x = wave === 1 ? 195 : 72 + Math.random() * 246;
      for (let i = -1; i <= 1; i++)
        foe(
          wave % 5 === 0 ? 'elite' : 'scout',
          x + i * 38,
          -24 - Math.abs(i) * 17,
          wave % 5 === 0 ? 4 : 1,
          15,
          i,
        );
    }
    const core = v.foes.find((e) => e.kind === 'boss');
    for (const e of v.foes) {
      e.flash = Math.max(0, e.flash - dt);
      if (e.kind === 'boss') {
        e.y = Math.min(106, e.y + dt * 68);
        e.x = 195 + Math.sin(v.t * 1.05) * 85;
      } else if (e.kind === 'turret' && core) {
        e.x = core.x + 55 * e.slot;
        e.y = core.y + 16;
      } else {
        e.y += dt * (64 + Math.min(40, v.t * 0.27));
        e.x = e.home + Math.sin(e.y * 0.014 + wave * 0.02) * 13;
      }
      if (e.hp > 0 && Math.hypot(e.x - player.x, e.y - player.y) < e.r + 7)
        hitPlayer();
    }
    if (v.t >= nextEnemyShot) {
      nextEnemyShot =
        v.t + (bossStarted ? 0.83 : Math.max(0.65, 2.0 - v.t * 0.009));
      const shooters = v.foes.filter((e) => e.hp > 0 && e.y > 25 && e.y < 400);
      const gun = shooters[Math.floor(Math.random() * shooters.length)];
      if (gun) {
        const aim = Math.atan2(player.y - gun.y, player.x - gun.x);
        for (const offset of bossStarted ? [-0.34, 0, 0.34] : [0])
          v.bullets.push({
            x: gun.x,
            y: gun.y,
            vx: 130 * Math.cos(aim + offset),
            vy: 130 * Math.sin(aim + offset),
          });
      }
    }
    if (v.t >= nextShot) {
      nextShot = v.t + 0.215;
      for (let i = -mods.spread; i <= mods.spread; i++) {
        const a = i * 0.14;
        shoot(
          player.x,
          player.y - 17,
          Math.sin(a) * 440,
          -Math.cos(a) * 440,
          mods.pierce ? 'pierce' : 'bolt',
          1,
          1 + mods.pierce,
        );
      }
      if (mods.wing)
        for (const side of [-1, 1])
          shoot(
            player.x + side * 32,
            player.y - 1,
            -side * 43,
            -430,
            'wing',
            mods.wing,
          );
    }
    if (mods.missile && v.t >= nextMissile) {
      nextMissile = v.t + 1.25;
      missiles(player.x, player.y);
    }
    for (const b of v.shots) {
      b.life -= dt;
      if (b.kind === 'missile') {
        const target = nearest(b.x, b.y);
        if (target) {
          const dx = target.x - b.x,
            dy = target.y - b.y,
            d = Math.max(1, Math.hypot(dx, dy));
          b.vx += ((350 * dx) / d - b.vx) * dt * 7;
          b.vy += ((350 * dy) / d - b.vy) * dt * 7;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      for (const e of v.foes) {
        if (
          e.hp <= 0 ||
          b.hit.has(e.id) ||
          Math.hypot(e.x - b.x, e.y - b.y) > e.r + 4
        )
          continue;
        b.hit.add(e.id);
        damage(e, b.damage);
        if (--b.passes <= 0) break;
      }
    }
    const due = chains.filter((c) => c.at <= v.t);
    chains = chains.filter((c) => c.at > v.t);
    for (const c of due)
      for (const e of v.foes)
        if (e.kind === 'scout' || e.kind === 'elite') {
          if (Math.hypot(e.x - c.x, e.y - c.y) < 62) damage(e, 2);
        }
    for (const b of v.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Math.hypot(b.x - player.x, b.y - player.y) < 10) {
        b.spent = true;
        hitPlayer();
      }
    }
    v.foes = v.foes.filter((e) => e.hp > 0 && e.y < 655);
    v.shots = v.shots.filter(
      (b) =>
        b.passes > 0 &&
        b.life > 0 &&
        b.y > -45 &&
        b.y < 650 &&
        b.x > -35 &&
        b.x < 425,
    );
    v.bullets = v.bullets.filter(
      (b) => !b.spent && b.y < 650 && b.y > -20 && b.x > -10 && b.x < 400,
    );
    if (player.hp <= 0) finish(false);
    else if (!bossStarted && draftCount < 7 && v.t >= nextDraft) draft();
    if (v.t - lastBlast > 1) v.combo = 0;
    stat.textContent =
      '装甲 ' +
      player.hp +
      '/5 · 击落 ' +
      kills +
      ' · ' +
      (bossStarted ? '旗舰决战' : Math.ceil(145 - v.t) + ' 秒迎敌旗舰');
  }
  function loop(now) {
    if (!choosing && !ended && !document.hidden)
      update(Math.min(0.045, (now - (previous ?? now)) / 1000));
    previous = now;
    window.drawFlight(ctx, v, drawSprite);
    if (!ended) raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf);
    canvas.onpointerdown =
      canvas.onpointermove =
      canvas.onpointerup =
      canvas.onpointercancel =
        null;
    window.removeEventListener('keydown', keydown);
    window.removeEventListener('keyup', keyup);
    window.removeEventListener('blur', blur);
    wrap.querySelector('.flight-draft')?.remove();
  };
};
