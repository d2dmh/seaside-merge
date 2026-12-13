// 海域、敌群与拾取物都使用本局的时钟，暂停或选技能时不会消耗时间。
window.FLIGHT_SEA = (() => {
  const bosses = [
    ['crab', '赤潮巨蟹', 0.875, 1, '双钳夹击'],
    ['ray', '逐浪飞鳐', 0.777, 0.91, '掠海飞浪'],
    ['jelly', '霓光水母', 0.946, 1.06, '旋转星环'],
    ['kraken', '深渊巨章', 0.882, 0.96, '深海裂隙'],
    ['manta', '铁翼旗舰', 0.495, 0.75, '铁翼星环'],
    ['sun', '日冕金乌', 0.917, 1.05, '日轮绽放'],
    ['dragon', '苍澜海龙', 0.866, 1.1, '双龙摆尾'],
  ];
  const mobs = {
    puffer: [0.818, 18, 1.7],
    skate: [0.818, 16, 1.14],
    wisp: [0.948, 17, 1.62],
    imp: [0.74, 16, 1.3],
  };
  const names = { power: '强能', chest: '宝箱', ward: '护盾', magnet: '磁吸', heart: '修复', hour: '缓时' };
  const drops = Object.keys(names);
  const colors = {
    power: '#ffbb63',
    chest: '#ffdf67',
    ward: '#87d7ff',
    magnet: '#d2adff',
    heart: '#ff97ae',
    hour: '#77ffe1',
  };
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  function bossAt(level) {
    const index = (level - 1) % bosses.length,
      cycle = Math.floor((level - 1) / bosses.length);
    const [id, name, ratio, hp, move] = bosses[index];
    // 后续海域会借用另一位首领的招式。相邻关卡始终换首领。
    const echo = cycle ? bosses[(index + 1 + ((cycle - 1) % (bosses.length - 1))) % bosses.length] : null;
    return {
      id,
      name,
      ratio,
      hp,
      move,
      cycle,
      echo: echo?.[0],
      echoMove: echo?.[4],
      sprite: id === 'manta' ? 'falcon_manta' : 'sky-boss-' + id,
    };
  }
  const isMob = (e) => e.kind !== 'turret' && e.kind !== 'boss';
  function school(spawn, kind, x, y, hp, side = 0) {
    if (!mobs[kind]) return spawn(kind, x, y, hp, kind === 'elite' ? 21 : 15, 0, side * 53);
    const [ratio, r, weight] = mobs[kind];
    const e = spawn(kind, x, y, hp * weight, r, 0, side * 55);
    e.sprite = 'sky-mob-' + kind;
    e.shielded = true;
    e.ratio = ratio;
    return e;
  }
  function swim(e, dt, speed, p) {
    e.age = (e.age || 0) + dt;
    const a = e.age;
    let stride = 1,
      wobble = 16,
      phase = e.y * 0.018 + e.phase;
    if (e.kind === 'skate') {
      wobble = 64;
      phase = a * 3.55 + e.phase;
      stride = 1.13;
    }
    if (e.kind === 'puffer') {
      stride = e.y < 132 ? 0.87 : a < 3.05 ? 0.23 : 1.23;
      wobble = 25;
    }
    if (e.kind === 'wisp') {
      stride = 0.86;
      wobble = 28;
      phase = a * 4;
      e.home += clamp((p.x - e.home) * 0.78, -69, 69) * dt;
    }
    if (e.kind === 'imp') {
      if (e.y >= 90 && e.dive == null) e.dive = clamp((p.x - e.x) / Math.max(150, p.y - e.y), -0.63, 0.63);
      if (e.dive != null) {
        wobble = 0;
        stride = 1.38;
        e.home += speed * stride * e.dive * dt;
      }
    }
    e.y += dt * speed * stride;
    if (e.sprite) e.shielded = e.y < 52;
    if (e.driftVx) {
      e.home += e.driftVx * dt;
      if (e.home < 26 || e.home > 364) e.driftVx = -e.driftVx;
    }
    e.home = clamp(e.home, 20, 370);
    e.x = clamp(e.home + Math.sin(phase) * wobble, 20, 370);
  }
  function moveBoss(e, dt, shielded, difficulty) {
    e.shielded = shielded;
    e.rage = e.hp <= e.maxHp * 0.5;
    const entered = e.age > 1.85;
    e.age += dt;
    const rate = 1 + difficulty * 0.17 + (e.rage ? 0.19 : 0);
    const t = (e.orbit += dt * rate);
    const id = e.type.id;
    let x,
      y = 109;
    switch (id) {
      case 'crab':
        x = 100 * Math.sin(t * 0.95) ** 3;
        y += 12 * Math.cos(2 * t);
        break;
      case 'ray':
        x = 114 * Math.sin(t * 1.47);
        y += 58 * Math.sin(t * 1.47) ** 2;
        break;
      case 'jelly':
        x = 73 * Math.cos(t * 0.89);
        y += 21 * Math.sin(t * 2.65);
        break;
      case 'kraken':
        x = 91 * Math.tanh(Math.sin(t * 0.87) * 3);
        y += 18 * Math.cos(t * 1.74);
        break;
      case 'manta':
        x = (shielded ? 74 : 100) * Math.sin(t * (shielded ? 0.81 : 1.06));
        break;
      case 'sun':
        x = 67 * Math.cos(t * 1.3);
        y += 25 * Math.sin(t * 1.3);
        break;
      case 'dragon':
        x = 103 * Math.sin(t * 1.21);
        y += 32 + 49 * Math.cos(t * 2.42);
        break;
    }
    e.x = 195 + x * Math.min(1, e.age);
    e.y = entered ? e.y + (y - e.y) * Math.min(1, dt * 12) : -70 + (y + 70) * Math.min(1, e.age / 1.85);
  }
  // 先按当时的位置画出扇面或通道，再沿同一组路径放出红点。预警后不再追踪玩家。
  function warn(e, v, delay) {
    const marks = [],
      boss = e.kind === 'boss',
      n = (e.pattern = (e.pattern || 0) + 1);
    const rage = e.rage,
      echo = boss && e.type.echo && n % 3 === 0;
    const kind = boss ? (echo ? e.type.echo : e.type.id) : e.kind;
    const x = e.x,
      y = e.y + (boss ? 24 : 7),
      p = v.player;
    const aim = Math.atan2(p.y - y, p.x - x);
    function dot(angle, speed, dx = 0, dy = 0, turn = 0) {
      marks.push({
        x: clamp(x + dx, 7, 383),
        y: y + dy,
        vx: speed * Math.cos(angle),
        vy: speed * Math.sin(angle),
        turn,
      });
    }
    function fan(count, gap, speed, center = aim, dx = 0, turn = 0) {
      for (let i = 0; i < count; i++) dot(center + (i - (count - 1) / 2) * gap, speed, dx, 0, turn);
    }
    const down = Math.PI / 2;
    switch (kind) {
      case 'crab':
        for (const side of [-1, 1])
          fan(rage ? 3 : 2, 0.23, 202, aim + side * (n % 2 ? 0.16 : -0.36), side * 48);
        if (rage && n % 2 === 0) dot(aim, 252);
        break;
      case 'ray': {
        const opening = (n * 3) % 7;
        for (let i = 0; i < 7; i++)
          if (i !== opening && (i + 3) % 7 !== opening) dot(down, 194 + (i % 2) * 21, 29 + i * 55 - x);
        if (rage && n % 2 === 0) fan(2, 0.43, 230);
        break;
      }
      case 'jelly':
        fan(rage ? 12 : 9, (Math.PI * 2) / (rage ? 12 : 9), 176, n * 0.55, 0, n % 2 ? 0.42 : -0.42);
        if (rage && n % 2) dot(aim, 236);
        break;
      case 'kraken':
        for (const side of [-1, 1])
          fan(rage ? 3 : 2, 0.31, 182, down + side * (n % 2 ? 0.42 : 0.68), side * 170 + 195 - x);
        if (n % 2 === 0) dot(aim, 224);
        break;
      case 'manta':
        if (n % 2 === 1) fan(rage ? 7 : 5, 0.24, 219);
        else fan(10, Math.PI / 5, 185, n * 0.33);
        break;
      case 'sun':
        fan(7, 0.45, 186, down + Math.sin(n) * 0.29);
        if (rage || n % 2 === 0) fan(3, 0.33, 257);
        break;
      case 'dragon':
        for (const side of [-1, 1]) fan(rage ? 3 : 2, 0.31, 222, aim + side * 0.43, side * 29, -side * 0.44);
        if (rage && n % 2 === 0) dot(aim, 261);
        break;
      case 'turret':
        fan(3, 0.28, 218);
        break;
      case 'elite':
        fan(3, 0.24, 205);
        break;
      case 'puffer':
        fan(7, (Math.PI * 2) / 7, 157);
        break;
      case 'wisp':
        fan(2, 0.55, 183, aim - 0.34, 0, 0.32);
        break;
      case 'skate':
        fan(2, 0.4, 213);
        break;
      case 'imp':
        dot(aim, 241);
        break;
      default:
        dot(aim, 195 + Math.min(35, v.t * 0.5));
    }
    e.warning = { at: v.t + delay, marks, kind, echo };
  }
  function drift(b, dt) {
    if (b.turn) {
      const a = b.turn * dt,
        c = Math.cos(a),
        s = Math.sin(a);
      [b.vx, b.vy] = [b.vx * c - b.vy * s, b.vx * s + b.vy * c];
    }
    b.x += dt * b.vx;
    b.y += dt * b.vy;
  }
  function supplies(v, maxHp) {
    let nextDrop = 4.2,
      earned = 0,
      index = 0;
    const p = v.player;
    v.loot = [];
    v.buffs = { ward: 0, hour: 0, magnet: 0, power: 0 };
    v.chests = v.pickups = 0;
    function drop(e, xp) {
      earned += xp;
      const win = e.kind === 'boss';
      if (!win && (v.t < nextDrop || earned < 7)) return;
      const kind = win ? 'chest' : drops[index++ % drops.length];
      if (!win) {
        earned = 0;
        nextDrop = v.t + 6.9;
      }
      v.loot.push({ kind, x: clamp(e.x, 25, 365), y: clamp(e.y, 24, 540), age: 0, bonus: win });
    }
    function take(kind) {
      v.pickups++;
      const buffs = v.buffs;
      if (kind === 'chest') v.chests++;
      else if (kind === 'heart' && p.hp < maxHp) p.hp++;
      else if (kind === 'heart' || kind === 'ward') {
        if (buffs.ward) p.inv = Math.max(p.inv, 2);
        else buffs.ward = 1;
        kind = 'ward';
      } else buffs[kind] = { power: 5, hour: 4, magnet: 12 }[kind];
      v.picked = { kind, until: v.t + 0.82, x: p.x, y: p.y };
      window.SFX?.cue('upgrade');
    }
    function step(dt) {
      for (const k of ['hour', 'power', 'magnet']) v.buffs[k] = Math.max(0, v.buffs[k] - dt);
      for (const d of v.loot) {
        d.age += dt;
        const dx = p.x - d.x,
          dy = p.y - d.y,
          dist = Math.hypot(dx, dy);
        if (dist < 31) {
          take(d.kind);
          d.used = true;
          continue;
        }
        if (d.bonus || v.buffs.magnet || dist < 64) {
          const speed = Math.min(465 * dt, dist);
          d.x += (dx * speed) / dist;
          d.y += (dy * speed) / dist;
        } else d.y += dt * 87;
      }
      if (v.loot.length) v.loot = v.loot.filter((d) => !d.used && d.y < 646 && d.age < 8);
    }
    return { drop, step };
  }
  return {
    bossAt,
    school,
    swim,
    isMob,
    moveBoss,
    warn,
    drift,
    supplies,
    names,
    colors,
    mobKinds: Object.keys(mobs),
  };
})();
