// Each sortie owns its simulation, draft choices and input listeners.
window.startFlight = function startFlight(arena, level, reward, drawSprite) {
  const { canvas, ctx } = arena;
  const hud = window.flightUI(arena, level, reward);
  const bossTime = 60;
  const difficulty = Math.min(5, Math.max(0,level-1));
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
    pierce: ['贯穿光矛', '主炮变为蓝白光矛，每级增加穿透数与直线伤害。'],
    missile: ['寻敌蜂群', '发射追踪导弹，连续击落可追加齐射，间隔至少 1 秒。'],
    wing: ['护航僚机', '两翼出动僚机，交叉火线覆盖两侧，每级提升僚机射速。'],
  };
  let kills = 0,
    score = 0,
    nextWave = 0.4,
    wave = 0,
    nextShot = 0,
    nextMissile = 0,
    nextEnemyShot = 5;
  let draftStart = 0,
    draftKills = 0,
    lastSalvo = -2,
    nextWing = 0,
    nextDraft = 8,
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
      .filter((e) => e.hp > 0 && e.y>0 && !(e.kind==='boss' && v.foes.some(f=>f.kind==='turret'&&f.hp>0)))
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
    const choices = Object.keys(perks).filter((k) => mods[k] < 4);
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    hud.draft(choices.slice(0,3),mods,perks,(k)=>{
      if(!choosing || !choices.slice(0,3).includes(k))return;
      mods[k]++;
      draftCount++;
      draftStart=v.t;draftKills=kills;nextDraft=v.t+12;
      choosing = false;
      previous = undefined;
      player.inv = Math.max(player.inv, 0.9);
    });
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
    if(v.t-lastSalvo>=1 && mods.missile){missiles(e.x,e.y);lastSalvo=v.t;}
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
    if (!bossStarted && v.t >= bossTime) {
      bossStarted = true;
      v.foes = [];
      v.bullets = [];
      chains = [];
      foe('boss', 195, -70, 52 + difficulty*5, 32);
      for (const side of [-1, 1])
        foe('turret', 195 + side * 55, -45, 10+difficulty, 19, side);
      arena.toast('先拆两翼炮塔，再攻击核心');
    }
    if (!bossStarted && v.t >= nextWave) {
      wave++;
      nextWave=v.t+Math.max(1.1,2.1-v.t*.007-difficulty*.045);
      const x=wave===1?195:82+Math.random()*226;
      // Tight wedges reward splash; columns reward piercing; wide pairs reward lateral coverage.
      const lanes=wave%4===2 ? [[0,0],[0,-38],[0,-76]]
        : wave%4===3 ? [[-65,0],[65,-12]]
        : [[0,0],[-38,-19],[38,-19]];
      for(const [dx,dy] of lanes){
        const armored=v.t>12 && dx===0 && wave%3===0;
        foe(armored?'elite':'scout',x+dx,-24+dy,armored?4+difficulty:1,armored?20:15);
      }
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
        e.y += dt * (60 + Math.min(35,v.t*.30) + difficulty*2);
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
        gun.warning = {at:v.t+.45, angle:Math.atan2(player.y-gun.y,player.x-gun.x)};
      }
    }
    for(const gun of v.foes){
      if(gun.warning && v.t>=gun.warning.at && gun.hp>0){
        const aim=gun.warning.angle;delete gun.warning;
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
          (i===0 ? 1 : .72) + mods.pierce*(i===0?.55:.22),
          1 + mods.pierce,
        );
      }
    }
    if(mods.wing && v.t>=nextWing){
      nextWing=v.t+ .50/(1+.34*(mods.wing-1));
        for (const side of [-1, 1])
          shoot(
            player.x + side * 32,
            player.y - 1,
            -side * 43,
            -430,
            'wing',
            1.2,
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
    else if (!bossStarted && draftCount < 6 && (v.t>=nextDraft || (v.t-draftStart>=6 && kills-draftKills>=8+draftCount*2))) draft();
    if (v.t - lastBlast > 1) v.combo = 0;
    const remainSec = Math.max(0, Math.ceil(bossTime - v.t));
    const stageName = v.t < 18 ? '前哨编队' : v.t < 40 ? '拦截机群' : '旗舰前卫';
    const phase = bossStarted
      ? (v.foes.some(e=>e.kind==='turret') ? '击破两翼炮塔' : '攻击旗舰核心')
      : `${stageName} · ${remainSec}s`;
    const progress = bossStarted ? 1 : v.t / bossTime;
    hud.update(player.hp,kills,phase,progress);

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
