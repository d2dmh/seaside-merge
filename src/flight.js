// 海隼突击。飞行经验只在本次出发有效，店铺的体力和关卡仍由外壳结算。
window.startFlight = function startFlight(arena, level, reward, drawSprite) {
  const { canvas, ctx } = arena;
  const pad = arena.wrap || canvas;
  const sea = window.FLIGHT_SEA;
  const spells = window.FLIGHT_MAGIC;
  const maxHp = 3;
  const hud = window.flightUI(arena, level, reward, maxHp);
  const bossTime = 30;
  // 旧档关卡没有上限。让首批小飞机始终能被一次击落，高关压力留给后续编队。
  const difficulty = 1 - Math.exp(-Math.max(0, level - 1) / 8);
  const survivalTier = () => Math.min(8, Math.floor(v.t / 60));
  const player = { x: 195, y: 510, hp: maxHp, inv: 0 };
  const mods = { spread: 0, pierce: 0, missile: 0, wing: 0 };
  for (const k of Object.keys(spells.perks)) mods[k] = 0;
  const thresholds = [
    7, 12, 18, 28, 39, 50, 62, 75, 89, 104, 120, 137, 155, 174, 194, 215, 236, 257, 278, 299, 320, 341, 362,
    383,
  ];
  const xpFor = { scout: 1, elite: 3, puffer: 2, skate: 2, imp: 2, wisp: 2, turret: 4, boss: 10 };
  const v = {
    t: 0,
    level,
    leader: sea.bossAt(level),
    coins: 0,
    player,
    mods,
    foes: [],
    shots: [],
    bullets: [],
    bursts: [],
    combo: 0,
    bestCombo: 0,
    bossRound: 0,
    xp: 0,
    totalXP: 0,
    upgrades: 0,
    goal: thresholds[0],
    hasMoved: false,
    idle: false,
    powered: 0,
    hurt: 0,
    charge: 0,
    chargeGoal: 38,
    surge: 0,
    surges: 0,
    shake: 0,
    calm:
      document.body.classList.contains('eco') ||
      !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  };
  // All sound scheduling belongs to this session. Never queue behind a suspended tab.
  const sound = (v.sound = (kind, x = 195, detail = '') => window.SFX?.flight?.(kind, x, detail));
  const tactics = window.FLIGHT_TACTICS.create(v, { hit: hitPlayer, burst, sound });
  v.wake = [];
  v.sparks = [];
  v.grazes = 0;
  const loot = sea.supplies(v, maxHp);
  v.magic = spells.create(v, { damage, nearest });
  const wingCount = (n) => (n >= 3 ? 4 : n ? 2 : 0);
  const wingDelay = (n) => [0, 0.52, 0.36, 0.36, 0.26][n];
  const formation = '雁阵 · 三连击后僚机追加扇形光束';
  const echo = '星环 · 星蜂击落时引发大范围连爆';
  const perks = {
    ...spells.perks,
    spread: ['扇形光阵', (n) => `光束 ${1 + n * 2} → ${3 + n * 2} 道，扩大覆盖`, 'wing', formation],
    pierce: ['极光穿透', (n) => `命中 ${n + 1} → ${n + 2} 架，主光束更强`, 'missile', echo],
    missile: ['寻星蜂群', (n) => `追踪星蜂 ${n} → ${n + 1} 只，连击追加`, 'pierce', echo],
    wing: [
      '护航僚机',
      (n) =>
        wingCount(n) === wingCount(n + 1)
          ? `${wingCount(n)} 架僚机每 ${wingDelay(n + 1)} 秒支援一次`
          : `僚机 ${wingCount(n)} → ${wingCount(n + 1)} 架，两侧支援`,
      'spread',
      formation,
    ],
  };
  let kills = 0,
    nextWave = 0.18,
    wave = 0,
    nextShot = 0,
    nextMissile = 0,
    nextEnemyShot = 3.4,
    nextBossEscort = 64,
    nextSpecial = 5.65,
    specialIndex = (level - 1) % 4,
    lastGraze = -1;
  let lastSalvo = -2,
    nextWing = 0,
    nextDraft = 3.5,
    nextFormation = 0,
    bossStarted = false,
    nextBossTime = bossTime,
    ended = false,
    choosing = false,
    closed = false;
  let lastX = player.x,
    lastHud = -1,
    lastHp = maxHp,
    lastKills = -1,
    lastReward = -1;
  let previous = arena.now(),
    lastBlast = -10,
    uid = 0,
    pointer = null;
  const target = { x: player.x, y: player.y };
  const lastMove = { ...target, at: 0 };
  let ticks = 0;
  const keys = new Set();
  const inactive = () => closed || ended || arena.done();
  const locked = () => inactive() || choosing || arena.paused() || document.hidden;
  const limit = (n, a, b) => Math.max(a, Math.min(b, n));
  function nearest(x, y) {
    let pick = null,
      distance = Infinity;
    for (const e of v.foes) {
      if (e.hp <= 0 || e.y < 0 || e.shielded) continue;
      const d = (x - e.x) ** 2 + (y - e.y) ** 2;
      if (d < distance) {
        pick = e;
        distance = d;
      }
    }
    return pick;
  }

  // 单点、抖动和抵住边界的长按不会累计飞行时长。等待时不再请求下一帧。
  function motion() {
    if (Math.hypot(target.x - lastMove.x, target.y - lastMove.y) < 7) return;
    Object.assign(lastMove, target, { at: v.t });
    v.hasMoved = true;
    if (!v.idle) return;
    v.idle = false;
    previous = arena.now();
    lastHud = -1;
    arena.frame(loop);
  }

  function moveKeys(distance) {
    const dx = +keys.has('ArrowRight') - +keys.has('ArrowLeft');
    const dy = +keys.has('ArrowDown') - +keys.has('ArrowUp');
    if (!dx && !dy) return;
    if (dx && dy) distance /= Math.SQRT2;
    target.x = limit(target.x + dx * distance, 17, 373);
    target.y = limit(target.y + dy * distance, 55, 590);
    motion();
  }

  // 两侧留白也可滑动。按下时不吸到指尖，第二根手指不会打断正在进行的拖动。
  function release(e) {
    if (!pointer || (e && e.pointerId !== pointer.id)) return;
    const { id } = pointer;
    pointer = null;
    if (pad.hasPointerCapture?.(id)) pad.releasePointerCapture(id);
  }
  pad.onpointerdown = (e) => {
    if (locked() || pointer || e.isPrimary === false || e.button > 0) return;
    if (e.target && e.target !== canvas && e.target !== pad) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: 420 / rect.width, sy: 660 / rect.height };
    try {
      pad.setPointerCapture(e.pointerId);
    } catch (_) {
      /* 失焦时指针可能已经抬起。 */
    }
  };
  pad.onpointermove = (e) => {
    if (pointer?.id !== e.pointerId) return;
    if (locked()) return release();
    target.x = limit(target.x + (e.clientX - pointer.x) * pointer.sx, 17, 373);
    target.y = limit(target.y + (e.clientY - pointer.y) * pointer.sy, 55, 590);
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    motion();
  };
  pad.onpointerup = pad.onpointercancel = pad.onlostpointercapture = release;
  const aliases = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' };
  function keydown(e) {
    if (e.code === 'Space' && !e.repeat && !locked() && !e.target?.closest?.('button')) {
      e.preventDefault();
      surge();
      return;
    }
    const key = aliases[e.code] || e.key;
    if (!locked() && key?.startsWith('Arrow')) {
      e.preventDefault();
      keys.add(key);
      if (!e.repeat) moveKeys(10);
    }
  }
  function keyup(e) {
    keys.delete(aliases[e.code] || e.key);
  }
  function blur() {
    keys.clear();
    release();
    target.x = player.x;
    target.y = player.y;
    previous = arena.now();
  }
  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', blur);
  arena.onHold = () => {
    blur();
    sound('stop');
  };

  // 连击把潮汐蓄得更快。保留发动时机，既可脱险也可在旗舰露出核心时加速。
  function surge() {
    if (locked() || v.idle || v.charge < v.chargeGoal || v.surge > 0) return;
    v.surge = 3;
    v.charge = 0;
    v.surges++;
    v.bullets.length = 0;
    player.inv = Math.max(player.inv, 0.92);
    nextShot = nextMissile = nextWing = v.t;
    lastHud = -1;
    sound('surge', player.x);
  }
  hud.bindSurge?.(surge);

  function draft() {
    const slots = Object.keys(mods).filter((k) => mods[k]).length;
    const choices = Object.keys(perks).filter((k) => mods[k] < 4 && (slots < 6 || mods[k]));
    if (!choices.length) return;
    choosing = true;
    blur();
    sound('draft');
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    // 给玩家同时保留升阶和凑组合的机会。第一轮至少有一项基础改装。
    const offers = [];
    const offer = (condition) => {
      const k = choices.find((k) => condition(k) && !offers.includes(k));
      if (k && offers.length < 3) offers.push(k);
    };
    if (!slots) offer((k) => !spells.perks[k]);
    offer((k) => mods[k]);
    offer((k) => !mods[k] && mods[perks[k][2]]);
    offer((k) => !mods[k] && spells.perks[k]);
    for (const k of choices) if (offers.length < 3 && !offers.includes(k)) offers.push(k);
    const round = v.upgrades;
    hud.draft(
      offers,
      mods,
      perks,
      (k) => {
        if (inactive() || !choosing || round !== v.upgrades || !offers.includes(k)) return;
        mods[k]++;
        v.xp -= v.goal;
        v.upgrades++;
        v.goal = thresholds[v.upgrades] || 0;
        v.powered = 0.8;
        nextShot = nextWing = nextMissile = v.t;
        lastHud = -1;
        sound('upgrade', player.x, k);
        nextDraft = v.t + 6;
        choosing = false;
        previous = arena.now();
        player.inv = Math.max(player.inv, 0.64);
        arena.frame(loop);
      },
      v.upgrades + 2,
    );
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
      phase: wave * 0.3,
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

  function burst(x, y, r, chain, xp = 0, style = 'hit') {
    v.bursts.push({ x, y, r, age: 0, chain, xp, style, seed: (uid + ticks) * 0.83 });
    if (!v.calm && r >= 38) v.shake = Math.max(v.shake, Math.min(4, r / 24));
  }

  let chains = [];
  let lastImpactSound = -1;

  function damage(e, n, source) {
    if (e.hp <= 0 || (e.shielded && sea.isMob(e))) return;
    if (e.kind === 'boss' && v.foes.some((f) => f.kind === 'turret' && f.hp > 0)) return;
    if (e.kind === 'boss' && e.age < 1.7) return;
    const scale = e.open > 0 ? 1.55 : e.casting && e.kind === 'boss' ? 0.76 : 1;
    e.hp -= n * scale * (v.buffs.power ? 1.32 : 1);
    if (e.hp > 0 && !e.flash && e.y > 0) {
      v.sparks.push({ x: e.x, y: e.y + e.r * 0.52, age: 0, seed: ticks + e.id, open: e.open > 0 });
      sound(e.open > 0 ? 'critical' : 'strike', e.x);
    }
    e.flash = 0.08;
    if (e.hp > 0) return;
    kills++;
    const xp = xpFor[e.kind];
    loot.drop(e, xp);
    v.totalXP += xp;
    if (v.goal) v.xp += xp;
    v.combo = v.t - lastBlast < 1.1 ? v.combo + 1 : 1;
    v.bestCombo = Math.max(v.combo, v.bestCombo);
    if (v.surge <= 0) v.charge = Math.min(v.chargeGoal, v.charge + Math.min(xp, 4) + (v.combo >= 3 ? 1 : 0));
    lastBlast = v.t;
    if (e.kind !== 'boss' && v.t - lastImpactSound > 0.105) {
      sound(e.sprite || e.kind === 'elite' ? 'burst' : 'pop', e.x, v.combo);
      lastImpactSound = v.t;
    }
    const resonant = source === 'missile' && mods.pierce > 0 && sea.isMob(e);
    burst(e.x, e.y, e.kind === 'boss' ? 98 : resonant ? 65 : e.r * 2, v.combo, xp, e.kind);
    if (resonant) v.bursts[v.bursts.length - 1].echo = true;
    if (e.kind === 'boss') {
      bossStarted = false;
      v.bossRound++;
      v.level = level + v.bossRound;
      v.lastBoss = v.leader.name;
      v.leader = sea.bossAt(v.level);
      v.magic.clear();
      for (const other of v.foes) other.hp = 0;
      chains = [];
      tactics.clear();
      sound('victory', e.x);
      nextSpecial = v.t + 2.65;
      nextBossTime = v.t + Math.max(20, 31 - v.bossRound * 1.8);
      nextWave = v.t + 1.1;
      nextEnemyShot = v.t + 2.8;
      v.bullets = [];
      player.inv = Math.max(player.inv, 1.8);
      if (player.hp === 1) player.hp++;
      nextDraft = Math.max(nextDraft, v.t + 1.1);
      v.victoryUntil = v.t + 2.4;
      return;
    }
    if (e.kind === 'turret') return;
    if (v.combo >= 2 && v.t - lastSalvo >= 1.15 && mods.missile) {
      missiles(e.x, e.y);
      lastSalvo = v.t;
    }
    chains.push({ x: e.x, y: e.y, at: v.t + 0.095, resonant });
  }

  function hitPlayer() {
    if (player.inv > 0 || player.hp <= 0) return false;
    if (v.buffs.ward) {
      v.buffs.ward = 0;
      player.inv = 1.2;
      burst(player.x, player.y, 29, 0, 0, 'shield');
      sound('ward', player.x);
      return true;
    }
    player.hp--;
    player.inv = player.hp === 1 ? 1.8 : 1.45;
    v.hurt = 0.34;
    if (!v.calm) v.shake = 4;
    sound('hurt', player.x);
    burst(player.x, player.y, 34, 0, 0, 'hurt');
    return true;
  }

  // 奖励预览和返航结算使用同一份战果。
  function calcLiveReward() {
    return GAME_DATA.flightReward(v.t, kills, v.bossRound);
  }

  const cashBtn = document.getElementById('flight-cashout');
  if (cashBtn) {
    cashBtn.onclick = () => {
      if (inactive() || arena.paused() || !v.hasMoved || v.t < 3) return;
      finish(true);
    };
  }

  function finish(manualExit = false) {
    if (inactive()) return;
    ended = true;
    const win = v.bossRound > 0;
    const survivedSec = Math.floor(v.t);
    const title = `飞行 ${survivedSec} 秒 · 击落 ${kills} · 首领 ${v.bossRound}`;
    arena.finish(win, title, calcLiveReward(), 'flight', v.level, survivedSec, {
      kills,
      grazes: v.grazes,
      bossRound: v.bossRound,
      chests: v.chests,
      pickups: v.pickups,
      manualExit,
      flightLevel: v.upgrades + 1,
      surges: v.surges,
      upgrades: v.upgrades,
      bestCombo: v.bestCombo,
      xp: v.totalXP,
    });
  }

  function update(dt) {
    const wasCharged = v.charge >= v.chargeGoal;
    v.t = ++ticks / 60;
    player.inv = Math.max(0, player.inv - dt);
    v.shake = Math.max(0, v.shake - dt * 13);
    v.powered = Math.max(0, v.powered - dt);
    v.surge = Math.max(0, v.surge - dt);
    v.hurt = Math.max(0, v.hurt - dt);
    for (const b of v.bursts) b.age += dt;
    v.bursts = v.bursts.filter((b) => b.age < (b.style === 'boss' ? 1.16 : 0.63));
    for (const s of v.sparks) s.age += dt;
    if (v.sparks.length) v.sparks = v.sparks.filter((s) => s.age < 0.19);
    if (!v.calm) {
      v.wake.push({ x: player.x, y: player.y });
      if (v.wake.length > 14) v.wake.shift();
    }
    moveKeys(318 * dt);
    const follow = 1 - Math.exp(-dt * 54);
    player.x += (target.x - player.x) * follow;
    player.y += (target.y - player.y) * follow;

    const lean = limit((player.x - lastX) / Math.max(0.01, dt) / 360, -1, 1);
    player.bank = (player.bank || 0) + (lean - (player.bank || 0)) * (1 - Math.exp(-dt * 12));
    lastX = player.x;
    loot.step(dt);
    const enemyDt = dt * (v.buffs.hour ? 0.54 : 1);

    if (!bossStarted && v.t >= nextBossTime) {
      bossStarted = true;
      tactics.clear();
      sound('boss', 195, v.leader.id);
      v.foes = [];
      v.bullets = [];
      v.shots = [];
      v.sparks.length = 0;
      chains = [];
      v.magic.clear();
      nextBossEscort = v.t + 3.86;
      nextEnemyShot = v.t + 2.74;
      const type = v.leader;
      const hp = (164 + difficulty * 82 + v.bossRound * 87) * type.hp;
      const leader = foe('boss', 195, -70, hp, 39);
      Object.assign(leader, {
        type,
        sprite: type.sprite,
        ratio: type.ratio,
        orbit: 0,
        age: 0,
        shielded: type.id === 'manta',
      });
      if (leader.shielded)
        for (const side of [-1, 1])
          foe('turret', 195 + side * 56, -45, 16 + difficulty * 8 + v.bossRound * 6, 20, side);
    }

    if (
      (bossStarted && v.t >= nextBossEscort) ||
      (!bossStarted && v.t >= nextSpecial && nextBossTime - v.t > 2.2)
    ) {
      const index = specialIndex++;
      const kind = sea.mobKinds[index % 4];
      const side = index % 2 === 0 ? 1 : -1;
      const x = kind === 'skate' ? (index % 8 > 3 ? 370 : 20) : limit(player.x + side * 116, 39, 351);
      const h = 4.8 + 2.3 * difficulty + 0.67 * survivalTier();
      sea.school(foe, kind, x, kind === 'skate' ? 47 : -22, h);
      if (bossStarted) nextBossEscort = v.t + Math.max(4.6, 6.92 - difficulty - v.bossRound * 0.33);
      else nextSpecial = v.t + Math.max(1.85, 3.85 - difficulty * 0.52 - survivalTier() * 0.15 - v.t * 0.008);
    }

    if (!bossStarted && v.t >= nextWave) {
      wave++;
      const heat = Math.min(2.2, v.t / bossTime);
      nextWave = v.t + Math.max(0.85, 1.6 - heat * 0.56 - difficulty * 0.13);
      const x = wave === 1 ? 195 : wave === 2 ? 160 + Math.random() * 70 : 70 + Math.random() * 250;
      const lanes =
        wave % 4 === 2
          ? [
              [0, 0],
              [0, -36],
              [0, -72],
              [0, -108],
            ]
          : wave % 4 === 3
            ? [
                [-72, 0],
                [0, -18],
                [72, 0],
              ]
            : [
                [0, 0],
                [-42, -20],
                [42, -20],
              ];
      const scoutHp = v.t < 7 ? 1 : 1.82 + 0.98 * difficulty + 0.68 * survivalTier();
      for (const [dx, dy] of lanes) {
        const armored = v.t > 9 && dx === 0 && dy === 0 && wave % 3 === 0;
        const hp = armored ? 5 + heat * 2.2 + difficulty * 2 : scoutHp;
        sea.school(foe, armored ? 'elite' : 'scout', limit(x + dx, 28, 362), -24 + dy, hp);
      }
      if (v.t > 16 && wave % 3 === 1) {
        const left = wave % 2;
        sea.school(foe, 'scout', left ? 26 : 364, -16, scoutHp + 1, left ? 1 : -1);
      }
    }

    const core = v.foes.find((e) => e.kind === 'boss');
    const turretsAlive = v.foes.some((f) => f.kind === 'turret' && f.hp > 0);

    for (const e of v.foes) {
      e.flash = Math.max(0, e.flash - dt);
      const prevX = e.x;
      if (e.kind === 'boss' && !e.rage && e.hp <= e.maxHp * 0.5) {
        e.flare = v.t;
        sound('rage', e.x, e.type.id);
      }
      if (e.kind === 'boss') {
        sea.moveBoss(e, enemyDt, turretsAlive, difficulty);
      } else if (e.kind === 'turret' && core) {
        e.x = core.x + 56 * e.slot;
        e.y = core.y + 16;
      } else {
        const fallSpeed =
          82 +
          Math.min(87, v.t * 0.88) +
          difficulty * 18 +
          survivalTier() * 6 -
          (e.kind === 'elite' ? 18 : 0);
        if (!e.casting || !['imp', 'skate'].includes(e.kind))
          sea.swim(e, enemyDt * (e.chill > 0 ? 0.48 : 1), fallSpeed, player);
      }
      if (e.chill > 0) e.chill = Math.max(0, e.chill - dt);
      e.bank = (e.bank || 0) * 0.85 + 0.15 * limit((e.x - prevX) / (dt * 230), -1, 1);
      tactics.move(e, enemyDt, difficulty);
      if (
        e.hp > 0 &&
        !(e.casting && (['imp', 'skate'].includes(e.kind) || e.skill === 'ray')) &&
        Math.hypot(e.x - player.x, e.y - player.y) < e.r + 7
      )
        hitPlayer();
    }
    tactics.step(enemyDt);
    if (player.hp <= 0) return finish();

    if (v.t >= nextEnemyShot) {
      const heat = Math.min(2.3, v.t / bossTime);
      const cadence = bossStarted
        ? Math.max(0.48, (core.rage ? 0.71 : 0.84) - difficulty * 0.16 - survivalTier() * 0.05)
        : Math.max(0.48, 1.45 - heat * 0.59 - difficulty * 0.23 - survivalTier() * 0.04);
      nextEnemyShot = v.t + cadence * (v.buffs.hour ? 1.38 : 1);
      if (core && core.y > 26 && !core.warning && !core.casting && !core.open) sea.warn(core, v, 0.44);
      const shooters = v.foes.filter(
        (e) => e !== core && !e.sprite && !e.shielded && !e.warning && e.y > 22 && e.y < 427 && e.hp > 0,
      );
      if (shooters.length) {
        const count = bossStarted
          ? (turretsAlive && (core.pattern || 0) % 2) || core.rage
            ? 1
            : 0
          : v.t > 36 - 8 * difficulty
            ? 2
            : 1;
        for (let i = 0; i < count && shooters.length; i++) {
          const special = shooters.filter((e) => e.kind !== 'scout');
          const pool = special.length ? special : shooters;
          const gun = pool[Math.floor(Math.random() * pool.length)];
          sea.warn(gun, v, 0.43);
          shooters.splice(shooters.indexOf(gun), 1);
        }
      }
    }

    for (const e of v.foes) {
      if (!e.warning || e.hp <= 0) continue;
      if (v.t + 1e-9 >= e.warning.at) {
        if (!(e.kind === 'boss' && e.casting)) v.bullets.push(...e.warning.marks);
        delete e.warning;
      } else if (sea.isMob(e)) {
        // 小怪移动时提示跟着走，方向保持不变。
        for (const mark of e.warning.marks) {
          mark.x = e.x;
          mark.y = e.y + 7;
        }
      }
    }

    if (v.t >= nextShot) {
      nextShot = v.t + (v.surge > 0 ? 0.115 : 0.19);
      v.lastFire = v.t;
      sound('pulse', player.x, v.surge > 0);
      for (let i = -mods.spread; i <= mods.spread; i++) {
        const a = i * 0.14;
        shoot(
          player.x,
          player.y - 17,
          Math.sin(a) * 440,
          -Math.cos(a) * 440,
          mods.pierce ? 'pierce' : 'bolt',
          (i === 0 ? 1.15 : 0.72) + mods.pierce * (i === 0 ? 0.46 : 0.17),
          1 + mods.pierce,
        );
      }
    }
    if (mods.wing && v.t >= nextWing) {
      nextWing = v.t + wingDelay(mods.wing);
      for (let i = 0; i < wingCount(mods.wing); i++) {
        const side = i % 2 ? 1 : -1;
        shoot(
          player.x + side * (i < 2 ? 28 : 49),
          player.y + (i < 2 ? 6 : 23),
          -side * (i < 2 ? 43 : 83),
          -430,
          'wing',
          1.1,
        );
      }
      if (mods.spread && v.combo >= 3 && v.t >= nextFormation) {
        nextFormation = v.t + 1.1;
        for (const side of [-1, 1])
          for (const slope of [0.18, 0.32])
            shoot(player.x + 28 * side, player.y, side * 430 * slope, -430, 'wing', 1.25);
      }
    }
    if (mods.missile && v.t >= nextMissile) {
      nextMissile = v.t + 1.18;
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
          (e.shielded && sea.isMob(e)) ||
          e.y < 15 ||
          b.hit.has(e.id) ||
          (e.x - b.x) ** 2 + (e.y - b.y) ** 2 > (e.r + 4) ** 2
        )
          continue;
        b.hit.add(e.id);
        damage(e, b.damage, b.kind);
        if (--b.passes <= 0) break;
      }
    }

    const due = chains.filter((c) => c.at <= v.t);
    chains = chains.filter((c) => c.at > v.t);
    for (const c of due)
      for (const e of v.foes)
        if (e.y >= 10 && sea.isMob(e)) {
          if (Math.hypot(e.x - c.x, e.y - c.y) < (c.resonant ? 76 : 46)) damage(e, c.resonant ? 2.6 : 1.3);
        }

    v.magic.step(dt);
    for (const b of v.bullets) {
      if (b.spent) continue;
      sea.drift(b, enemyDt);
      const d = Math.hypot(b.x - player.x, b.y - player.y);
      if (d < 10.5) {
        b.spent = true;
        hitPlayer();
      } else if (
        d < 24 &&
        !b.grazed &&
        !player.inv &&
        !v.surge &&
        (b.x - player.x) * b.vx + (b.y - player.y) * b.vy > 0
      ) {
        b.grazed = true;
        if (v.t - lastGraze > 0.25) {
          lastGraze = v.t;
          v.grazes++;
          v.graze = { x: b.x, y: b.y, at: v.t };
          v.charge = Math.min(v.chargeGoal, v.charge + 2);
          sound('graze', b.x);
        }
      }
    }

    v.foes = v.foes.filter((e) => e.hp > 0 && !e.escaped && e.y < 655);
    v.shots = v.shots.filter(
      (b) => b.passes > 0 && b.life > 0 && b.y > -45 && b.y < 650 && b.x > -35 && b.x < 425,
    );
    v.bullets = v.bullets.filter((b) => !b.spent && b.y < 650 && b.y > -20 && b.x > -10 && b.x < 400);

    if (player.hp <= 0) return finish();
    if (!wasCharged && v.charge >= v.chargeGoal) sound('ready');
    if (v.t - lastBlast > 1.1) v.combo = 0;
    if (v.t - lastMove.at >= (v.hasMoved ? 10 : 3)) {
      v.idle = true;
      sound('stop');
      lastHud = -1;
    } else if (v.goal && v.xp >= v.goal && v.t >= nextDraft) draft();
  }

  function instruments() {
    const rewardNow = v.hasMoved ? calcLiveReward() : 0;
    if (
      v.t - lastHud < 0.085 &&
      lastHp === player.hp &&
      lastKills === kills &&
      lastReward === rewardNow &&
      Math.floor(v.t) === Math.floor(lastHud) &&
      !choosing
    )
      return;
    lastHud = v.t;
    lastHp = player.hp;
    lastKills = kills;
    lastReward = rewardNow;
    const wings = v.foes.filter((e) => e.kind === 'turret').length;
    const boss = v.foes.find((e) => e.kind === 'boss');
    const move = boss?.warning?.echo ? v.leader.echoMove : v.leader.move;
    const phase = bossStarted
      ? v.move
        ? v.leader.name + ' · ' + v.move
        : wings
          ? '护翼 ×' + wings
          : boss?.open
            ? '破绽 · 伤害提升'
            : boss?.rage
              ? '狂暴 · ' + move
              : v.leader.name + ' · ' + move
      : v.victoryUntil > v.t
        ? v.lastBoss + ' · 击破'
        : v.leader.name + ' · ' + Math.ceil(nextBossTime - v.t) + ' 秒';
    v.coins = v.hasMoved
      ? GAME.flightCoins({ kills, bossRound: v.bossRound, chests: v.chests }, Math.floor(v.t))
      : 0;
    hud.update(
      player.hp,
      kills,
      phase,
      v.goal ? Math.min(1, v.xp / v.goal) : 1,
      GAME.arcadePayout('flight', rewardNow),
      Math.floor(v.t),
      bossStarted,
      v,
    );
  }

  // 绘制与模拟分开。低刷新率设备也使用同样的 60 Hz 碰撞步长。
  const step = 1 / 60;
  let carry = 0;
  function loop(now) {
    if (inactive() || choosing) return;
    if (arena.paused() || document.hidden) {
      blur();
      arena.frame(loop);
      return;
    }
    carry += limit((now - previous) / 1000, 0, 0.2);
    previous = now;
    const lastTick = ticks;
    while (carry + 1e-9 >= step && !choosing && !ended && !v.idle) {
      carry -= step;
      update(step);
    }
    if (inactive()) return;
    if (ticks !== lastTick) {
      instruments();
      window.drawFlight(ctx, v, drawSprite);
    }
    if (!choosing && !v.idle) arena.frame(loop);
    else carry = 0;
  }
  instruments();
  window.drawFlight(ctx, v, drawSprite);
  arena.frame(loop);
  return () => {
    if (closed) return;
    closed = true;
    arena.onHold = null;
    sound('stop');
    release();
    keys.clear();
    if (cashBtn) cashBtn.onclick = null;
    pad.onpointerdown =
      pad.onpointermove =
      pad.onpointerup =
      pad.onpointercancel =
      pad.onlostpointercapture =
        null;
    window.removeEventListener('keydown', keydown);
    window.removeEventListener('keyup', keyup);
    window.removeEventListener('blur', blur);
    document.removeEventListener('visibilitychange', blur);
    hud.close();
  };
};
