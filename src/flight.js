// 海隼突击 - 渐进升压的无尽弹幕生存战与周期旗舰战
window.startFlight = function startFlight(arena, level, reward, drawSprite) {
  const { canvas, ctx } = arena;
  const maxHp = 4;
  const hud = window.flightUI(arena, level, reward, maxHp);
  const bossTime = 42;
  const difficulty = Math.max(0, level - 1);
  const survivalTier = () => Math.floor(v.t / 75);
  const player = { x: 195, y: 510, hp: maxHp, inv: 0 };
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
    pierce: ['贯穿光矛', '主炮变为蓝白光矛，每级增加穿透数与直线伤害。'],
    missile: ['寻敌蜂群', '发射追踪导弹，连续击落可追加齐射，间隔至少 1 秒。'],
    wing: ['护航僚机', '两翼出动僚机，交叉火线覆盖两侧，每级提升僚机射速。'],
  };
  let kills = 0,
    score = 0,
    nextWave = 0.35,
    wave = 0,
    nextShot = 0,
    nextMissile = 0,
    nextEnemyShot = 2.2,
    nextBossEscort = 64,
    bossPattern = 0;
  let draftStart = 0,
    draftKills = 0,
    lastSalvo = -2,
    nextWing = 0,
    nextDraft = 10,
    draftCount = 0,
    bossStarted = false,
    bossRound = 0,
    nextBossTime = bossTime,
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
      .filter((e) => e.hp > 0 && e.y > 0 && !(e.kind === 'boss' && v.foes.some((f) => f.kind === 'turret' && f.hp > 0)))
      .reduce(
        (pick, e) =>
          !pick || Math.hypot(x - e.x, y - e.y) < Math.hypot(x - pick.x, y - pick.y)
            ? e
            : pick,
        null,
      );

  function steer(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX,
      y = e.clientY;
    if (pointer) {
      player.x = limit(player.x + ((x - pointer.x) * 390) / rect.width, 17, 373);
      player.y = limit(player.y + ((y - pointer.y) * 620) / rect.height, 55, 590);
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
    choosing = true;SFX.cue('draft');
    pointer = null;
    keys.clear();
    const choices = Object.keys(perks).filter((k) => mods[k] < 4);
    if (!choices.length) {
      choosing = false;
      return;
    }
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    hud.draft(choices.slice(0, 3), mods, perks, (k) => {
      if (!choosing || !choices.slice(0, 3).includes(k)) return;
      mods[k]++;
      draftCount++;SFX.cue('upgrade');
      draftStart = v.t;
      draftKills = kills;
      nextDraft = v.t + 13.5;
      choosing = false;
      previous = undefined;
      player.inv = Math.max(player.inv, 0.75);
    });
  }

  function foe(kind, x, y, hp, r, slot = 0, driftVx = 0) {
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
      driftVx,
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
      life: 2.2,
    });
  }

  function missiles(x, y) {
    if (!mods.missile || v.shots.length > 220) return;
    for (let i = 0; i < mods.missile; i++)
      shoot(x, y, (i - (mods.missile - 1) / 2) * 150, -250, 'missile', 1.85);
  }

  function burst(x, y, r, chain) {
    v.bursts.push({ x, y, r, age: 0, chain });
    v.shake = Math.max(v.shake, Math.min(6, r / 13));
  }

  let chains = [];
  let lastImpactSound = -1;

  function damage(e, n) {
    if (e.hp <= 0) return;
    if (e.kind === 'boss' && v.foes.some((f) => f.kind === 'turret' && f.hp > 0)) return;
    e.hp -= n;
    e.flash = 0.1;
    if (e.hp > 0) return;
    kills++;
    score += e.kind === 'turret' ? 8 : e.kind === 'elite' ? 3 : 1;
    v.combo = v.t - lastBlast < 0.8 ? v.combo + 1 : 1;
    lastBlast = v.t;
    if (v.t - lastImpactSound > 0.12) {
      window.SFX?.cue('impact',v.combo);
      lastImpactSound = v.t;
    }
    burst(e.x, e.y, e.kind === 'boss' ? 105 : e.r * 2, v.combo);
    if (e.kind === 'boss') {
      bossStarted = false;
      bossRound++;SFX.cue('full');
      nextBossTime = v.t + Math.max(24, 48 - bossRound * 2.5);
      v.bullets = [];
      player.inv = Math.max(player.inv, 1.25);
      arena.toast(`旗舰击破！第 ${bossRound} 波首领结束，生存战继续！`);
      return;
    }
    if (e.kind === 'turret') {
      if (!v.foes.some((f) => f.kind === 'turret' && f.hp > 0)) {
        arena.toast('护盾瓦解！旗舰进入狂暴弹幕！');
      }
      return;
    }
    if (v.t - lastSalvo >= 1.15 && mods.missile) {
      missiles(e.x, e.y);
      lastSalvo = v.t;
    }
    chains.push({ x: e.x, y: e.y, at: v.t + 0.095 });
  }

  function hitPlayer() {
    if (player.inv > 0 || Number.isFinite(finishAt)) return;
    player.hp--;
    player.inv = 1.05;
    v.shake = 6;
    window.SFX?.playError();
    burst(player.x, player.y, 34, 0);
  }

  // 坚持越久奖励越高：按全程存活秒数 + 击坠战果实时递增体力。
  function calcLiveReward(beatBoss = false) {
    const timeBonus = Math.floor(v.t * 0.65) + Math.floor(v.t / 30) * 6;
    const killBonus = Math.min(14, Math.floor(kills / 7) + Math.floor(score / 18));
    const zoneBonus = Math.round(Math.min(12, v.t / 40) * (difficulty + 1) * 0.35);
    const bossJackpot = bossRound*16;
    return Math.max(v.t >= 2.5 ? 1 : 0, timeBonus + killBonus + zoneBonus + bossJackpot);
  }

  const cashBtn = document.getElementById('flight-cashout');
  if (cashBtn) {
    cashBtn.onclick = () => {
      if (ended) return;
      if (v.t < 3) {
        arena.toast('至少坚持 3 秒再返航结算哦！');
        return;
      }
      finish(false, true);
    };
  }

  function finish(win, manualExit = false) {
    if (ended) return;
    ended = true;
    win=bossRound>0;
    const survivedSec = Math.floor(v.t);
    const earned = calcLiveReward(win);
    const title = win
      ? `旗舰击破！鏖战 ${survivedSec} 秒`
      : manualExit
        ? `安全返航！坚持了 ${survivedSec} 秒`
        : `坚持了 ${survivedSec} 秒 · 击落 ${kills} 架`;
    arena.finish(
      win,
      title,
      earned,
      'flight',
      level + Number(win),
      survivedSec,{kills,bossRound,manualExit},
    );
  }

  function update(dt) {
    v.t += dt;
    player.inv = Math.max(0, player.inv - dt);
    v.shake = Math.max(0, v.shake - dt * 13);
    for (const b of v.bursts) b.age += dt;
    v.bursts = v.bursts.filter((b) => b.age < 0.75);
    if (Number.isFinite(finishAt)) return;

    player.x = limit(
      player.x + (+keys.has('ArrowRight') - +keys.has('ArrowLeft')) * 290 * dt,
      17,
      373,
    );
    player.y = limit(
      player.y + (+keys.has('ArrowDown') - +keys.has('ArrowUp')) * 290 * dt,
      55,
      590,
    );

    if (!bossStarted && v.t >= nextBossTime) {
      bossStarted = true;SFX.cue('boss');
      v.foes = [];
      v.bullets = [];
      chains = [];
      nextBossEscort = v.t + 4.2;
      foe('boss', 195, -70, 98 + difficulty * 16 + bossRound * 22, 33 + Math.min(8,bossRound));
      for (const side of [-1, 1])
        foe('turret', 195 + side * 56, -45, 25 + difficulty * 5 + bossRound * 6, 19, side);
      arena.toast(`警告：第 ${bossRound + 1} 波旗舰登场！先拆两翼炮塔！`);
    }

    // 旗舰战期间侧翼持续刷新护卫突袭机施压
    if (bossStarted && v.t >= nextBossEscort) {
      nextBossEscort = v.t + 4.4;
      const fromLeft = Math.random() < 0.5;
      foe('scout', fromLeft ? 34 : 356, -18, 3 + Math.floor(difficulty / 2), 15, 0, fromLeft ? 48 : -48);
    }

    if (!bossStarted && v.t >= nextWave) {
      wave++;
      const heat = Math.min(3, v.t / bossTime); // 持续升温，无固定时限
      nextWave = v.t + Math.max(0.74, 1.48 - heat * 0.62 - difficulty * 0.04);
      const x = wave === 1 ? 195 : 70 + Math.random() * 250;
      const lanes =
        wave % 4 === 2
          ? [[0, 0], [0, -36], [0, -72], [0, -108]]
          : wave % 4 === 3
            ? [[-72, 0], [0, -18], [72, 0]]
            : [[0, 0], [-42, -20], [42, -20]];
      const scoutHp = (v.t > 24 ? 2.4 : 1.7) + difficulty * 0.35 + survivalTier() * 0.65;
      for (const [dx, dy] of lanes) {
        const armored = v.t > 7 && dx === 0 && wave % 2 === 0;
        const hp = armored ? 7.5 + heat * 4 + difficulty * 1.8 : scoutHp;
        foe(armored ? 'elite' : 'scout', limit(x + dx, 28, 362), -24 + dy, hp, armored ? 21 : 15);
      }
      // 14秒后追加斜向切入拦截机，逼迫玩家走位！
      if (v.t > 14 && wave % 2 === 1) {
        const leftSide = wave % 4 === 1;
        foe('scout', leftSide ? 26 : 364, -16, scoutHp + 1.2, 16, 0, leftSide ? 64 : -64);
      }
    }

    const core = v.foes.find((e) => e.kind === 'boss');
    const turretsAlive = v.foes.some((f) => f.kind === 'turret' && f.hp > 0);

    for (const e of v.foes) {
      e.flash = Math.max(0, e.flash - dt);
      if (e.kind === 'boss') {
        e.y = Math.min(108, e.y + dt * 72);
        const sweepSpeed = turretsAlive ? 1.15 : 1.55;
        e.x = 195 + Math.sin(v.t * sweepSpeed) * (turretsAlive ? 88 : 108);
      } else if (e.kind === 'turret' && core) {
        e.x = core.x + 56 * e.slot;
        e.y = core.y + 16;
      } else {
        const fallSpeed = 88 + Math.min(95, v.t * 1.15) + (difficulty + survivalTier()) * 5 - (e.kind === 'elite' ? 18 : 0);
        e.y += dt * fallSpeed;
        if (e.driftVx) {
          e.home += e.driftVx * dt;
          if (e.home < 26 || e.home > 364) e.driftVx = -e.driftVx;
        }
        e.x = limit(e.home + Math.sin(e.y * 0.018 + wave * 0.3) * 18, 20, 370);
      }
      if (e.hp > 0 && Math.hypot(e.x - player.x, e.y - player.y) < e.r + 8)
        hitPlayer();
    }

    // 敌机密集火力压制系统
    if (v.t >= nextEnemyShot) {
      const heat = Math.min(2.3, v.t / bossTime);
      nextEnemyShot = v.t + (bossStarted ? Math.max(0.34, (turretsAlive ? 0.62 : 0.54) - survivalTier() * 0.025) : Math.max(0.38, 1.24 - heat * 0.62 - (difficulty + survivalTier()) * 0.035));
      const shooters = v.foes.filter((e) => e.hp > 0 && e.y > 22 && e.y < 430);
      if (shooters.length) {
        // 优先让炮塔/核心/重甲炮艇开火，中后期可双机齐射
        const fireCount = (!bossStarted && v.t > 22 && shooters.length > 1) ? 2 : 1;
        const shuffled = [...shooters].sort((a, b) => (b.kind !== 'scout') - (a.kind !== 'scout') || Math.random() - 0.5);
        for (let sIdx = 0; sIdx < Math.min(fireCount, shuffled.length); sIdx++) {
          const gun = shuffled[sIdx];
          if (!gun.warning) {
            gun.warning = {
              at: v.t + 0.34,
              angle: Math.atan2(player.y - gun.y, player.x - gun.x),
            };
          }
        }
      }
    }

    for (const gun of v.foes) {
      if (gun.warning && v.t >= gun.warning.at && gun.hp > 0) {
        const aim = gun.warning.angle;
        delete gun.warning;
        if (gun.kind === 'boss') {
          bossPattern++;
          if (bossPattern % 2 === 1) {
            // 狂暴5连扇形高速狙击弹幕
            for (const off of [-0.46, -0.23, 0, 0.23, 0.46]) {
              v.bullets.push({
                x: gun.x,
                y: gun.y + 14,
                vx: 232 * Math.cos(aim + off),
                vy: 232 * Math.sin(aim + off),
              });
            }
          } else {
            // 10向旋转环形弹幕
            const spin = v.t * 0.9;
            for (let k = 0; k < 10; k++) {
              const a = spin + (k * Math.PI * 2) / 10;
              v.bullets.push({
                x: gun.x,
                y: gun.y + 10,
                vx: 185 * Math.cos(a),
                vy: 185 * Math.sin(a),
              });
            }
          }
        } else if (gun.kind === 'turret') {
          for (const off of [-0.28, 0, 0.28]) {
            v.bullets.push({
              x: gun.x,
              y: gun.y + 8,
              vx: 218 * Math.cos(aim + off),
              vy: 218 * Math.sin(aim + off),
            });
          }
        } else if (gun.kind === 'elite') {
          for (const off of [-0.22, 0, 0.22]) {
            v.bullets.push({
              x: gun.x,
              y: gun.y + 8,
              vx: 205 * Math.cos(aim + off),
              vy: 205 * Math.sin(aim + off),
            });
          }
        } else {
          const spd = 195 + Math.min(35, v.t * 0.5);
          v.bullets.push({
            x: gun.x,
            y: gun.y + 6,
            vx: spd * Math.cos(aim),
            vy: spd * Math.sin(aim),
          });
        }
      }
    }

    if (v.t >= nextShot) {
      nextShot = v.t + 0.225;
      for (let i = -mods.spread; i <= mods.spread; i++) {
        const a = i * 0.14;
        shoot(
          player.x,
          player.y - 17,
          Math.sin(a) * 440,
          -Math.cos(a) * 440,
          mods.pierce ? 'pierce' : 'bolt',
          (i === 0 ? 1 : 0.68) + mods.pierce * (i === 0 ? 0.5 : 0.2),
          1 + mods.pierce,
        );
      }
    }
    if (mods.wing && v.t >= nextWing) {
      nextWing = v.t + 0.52 / (1 + 0.32 * (mods.wing - 1));
      for (const side of [-1, 1])
        shoot(player.x + side * 32, player.y - 1, -side * 43, -430, 'wing', 1.1);
    }
    if (mods.missile && v.t >= nextMissile) {
      nextMissile = v.t + 1.35;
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
        if (e.hp <= 0 || b.hit.has(e.id) || Math.hypot(e.x - b.x, e.y - b.y) > e.r + 4)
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
          if (Math.hypot(e.x - c.x, e.y - c.y) < 46) damage(e, 1.3);
        }

    for (const b of v.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Math.hypot(b.x - player.x, b.y - player.y) < 10.5) {
        b.spent = true;
        hitPlayer();
      }
    }

    v.foes = v.foes.filter((e) => e.hp > 0 && e.y < 655);
    v.shots = v.shots.filter(
      (b) => b.passes > 0 && b.life > 0 && b.y > -45 && b.y < 650 && b.x > -35 && b.x < 425,
    );
    v.bullets = v.bullets.filter(
      (b) => !b.spent && b.y < 650 && b.y > -20 && b.x > -10 && b.x < 400,
    );

    if (player.hp <= 0) finish(false);
    else if (
      !bossStarted &&
      draftCount < 4 &&
      (v.t >= nextDraft || (v.t - draftStart >= 8 && kills - draftKills >= 12 + draftCount * 4))
    )
      draft();

    if (v.t - lastBlast > 1) v.combo = 0;
    const remainSec = Math.max(0, Math.ceil(nextBossTime - v.t));
    const stageName = v.t < 18 ? '前哨编队' : v.t < 40 ? '高压机群' : '生存压制';
    const phase = bossStarted
      ? (turretsAlive ? `已撑 ${Math.floor(v.t)}s · 拆两翼炮塔` : `已撑 ${Math.floor(v.t)}s · 核心决战`)
      : `已撑 ${Math.floor(v.t)}s · ${stageName} (${remainSec}s后第${bossRound + 1}波旗舰)`;
    const progress = bossStarted ? 1 : Math.min(1, v.t / nextBossTime);
    const liveReward = calcLiveReward(false);
    hud.update(player.hp, kills, phase, progress, liveReward);
    if(cashBtn)cashBtn.textContent="返航结算";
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
    hud.close();
  };
};
