// One clock for wind-up, contact, and recovery. Drawing, collision, and the test
// pilot all use these same shapes in logical canvas coordinates.
window.FLIGHT_TACTICS = (() => {
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const turn = Math.PI * 2;
  const mix = (a, b, u) => a + (b - a) * u;
  const ease = (u) => u * u * (3 - 2 * u);
  const lane = (x, y, X, Y, r) => ({ x, y, X, Y, r });
  const circle = (x, y, r) => lane(x, y, x, y, r);
  const specs = {
    puffer: ['爆泡', 1.42, 0.35],
    wisp: ['雷池', 1.05, 1.74],
    skate: ['侧切', 0.94, 0.78],
    imp: ['扑袭', 0.86, 0.69],
    crab: ['合钳', 1.08, 0.91],
    ray: ['俯冲', 1.08, 1.13],
    jelly: ['电环', 0.93, 1.84],
    kraken: ['触手', 1.09, 1.2],
    manta: ['扫海', 1.04, 1.36],
    sun: ['日轮', 1.17, 1.35],
    dragon: ['龙息', 1.13, 1.57],
  };
  const length = (x, y) => Math.hypot(x, y);
  function distance(s, x, y) {
    if (s.ring != null) {
      const theta = Math.atan2(y - s.y, x - s.x) - s.angle;
      if (Math.cos(theta) > Math.cos(s.gap)) return Infinity;
      return Math.abs(length(x - s.x, y - s.y) - s.ring) - s.r;
    }
    const dx = s.X - s.x,
      dy = s.Y - s.y;
    const u = clamp(((x - s.x) * dx + (y - s.y) * dy) / (dx * dx + dy * dy || 1));
    return length(x - s.x - u * dx, y - s.y - u * dy) - s.r;
  }
  function shapes(z, u) {
    const { x, y, tx, ty, side, rage } = z;
    const a = clamp(u),
      k = ease(a);
    switch (z.kind) {
      case 'puffer':
        return [circle(tx, ty, 65)];
      case 'wisp':
        return [lane(tx - 39, ty + 21, tx + 39, ty - 21, 18)];
      case 'imp':
        return [circle(mix(x, tx, a * a), mix(y, ty, a * a), 23)];
      case 'skate':
        return [circle(mix(x, tx, a), mix(y, ty, a) + side * 33 * Math.sin(Math.PI * a), 22)];
      case 'crab': {
        const snap = clamp(Math.min(a / 0.31, (1 - a) / 0.24));
        const gap = rage ? 62 : 71;
        return [
          lane(-20, ty, mix(-20, tx - gap, snap), ty, 36),
          lane(410, ty, mix(410, tx + gap, snap), ty, 36),
        ];
      }
      case 'ray': {
        const d = Math.sin(Math.PI * a);
        return [circle(mix(x, tx, d), mix(y, ty, d), 48)];
      }
      case 'jelly':
        return [
          { x, y, ring: 28 + 555 * a, r: 13, angle: z.angle + side * 0.47 * a, gap: rage ? 0.31 : 0.4 },
        ];
      case 'kraken':
        return z.pools.map((p, i) => {
          const f = (a - i * 0.24) / 0.52;
          return circle(p.x, p.y, f < 0 || f > 1 ? 0 : 49 * clamp(Math.min(f, 1 - f) * 7));
        });
      case 'manta':
        return [-1, 1].map((sign) => {
          const xx = tx + sign * (111 - 55 * k) + side * 133 * (k - 0.5);
          return lane(x + sign * 62, y + 7, xx, 648, 14);
        });
      case 'sun': {
        const spokes = [];
        for (let i = -1; i <= 1; i++) {
          const theta = z.angle + side * (k - 0.5) * 0.47 + i * 1.29;
          spokes.push(lane(x, y, x + Math.cos(theta) * 720, y + Math.sin(theta) * 720, 10));
        }
        return spokes;
      }
      case 'dragon': {
        const list = [];
        let px = x,
          py = y;
        for (let i = 1; i <= 16; i++) {
          const s = i / 16;
          const col = mix(x, tx, s) + side * Math.sin(s * 7 - k * 3.4) * s * 81;
          const row = mix(y, 650, s);
          list.push(lane(px, py, col, row, 12 + 9 * s));
          px = col;
          py = row;
        }
        return list;
      }
    }
    return [];
  }
  function create(v, { hit, burst, sound }) {
    v.zones = [];
    let next = 0;
    const p = v.player;
    function cast(e, kind) {
      const boss = e.kind === 'boss',
        rage = !!e.rage;
      const [name, delay, duration] = specs[kind];
      const side = p.x < 195 ? 1 : -1;
      const z = {
        id: ++next,
        owner: e,
        kind,
        boss,
        name,
        rage,
        side,
        age: 0,
        x: e.x,
        y: e.y,
        tx: p.x,
        ty: p.y,
        wind: delay * (rage ? 0.91 : 1),
        duration,
        body: ['ray', 'imp', 'skate'].includes(kind),
      };
      if (kind === 'skate') {
        z.x = e.x < 195 ? 13 : 377;
        z.y = clamp(p.y - side * 68, 85, 533);
        z.tx = 390 - z.x;
        z.ty = clamp(p.y + side * 68, 105, 594);
      } else if (kind === 'imp') {
        const dx = p.x - e.x,
          dy = Math.max(84, p.y - e.y);
        const extend = 128 / length(dx, dy);
        z.tx = p.x + dx * extend;
        z.ty = e.y + dy * (1 + extend);
      } else if (kind === 'ray') {
        z.tx = clamp(p.x, 52, 338);
        z.ty = clamp(p.y + 32, 375, 558);
      } else if (kind === 'kraken') {
        z.pools = [
          { x: p.x, y: p.y },
          { x: clamp(p.x + side * 104, 38, 352), y: clamp(p.y - 26, 80, 580) },
          { x: clamp(p.x - side * 104, 38, 352), y: clamp(p.y + 16, 80, 580) },
        ];
      } else if (kind === 'crab') {
        z.tx = clamp(p.x + side * 99, 87, 303);
        z.ty = clamp(p.y, 71, 559);
      } else if (kind === 'manta' || kind === 'dragon') {
        z.tx = clamp(p.x, 89, 301);
      } else if (kind === 'jelly' || kind === 'sun') {
        z.angle = Math.atan2(Math.max(75, p.y - z.y), p.x - z.x);
      }
      if (kind === 'puffer' || kind === 'wisp') {
        z.tx = clamp(p.x, 48, 342);
        z.ty = clamp(p.y, 85, 546);
      }
      z.forecast = shapes(z, 0);
      if (kind === 'crab') z.forecast = shapes(z, 0.52);
      if (kind === 'kraken') z.forecast = z.pools.map(({ x, y }) => circle(x, y, 49));
      z.preview = z.body
        ? Array.from({ length: 13 }, (_, i) => shapes(z, i / (kind === 'ray' ? 24 : 12))[0])
        : [];
      z.progress = 0;
      z.hot = false;
      z.current = [];
      e.casting = true;
      e.lastX = e.lastY = undefined;
      e.skill = kind;
      e.wind = 0;
      e.issued = true;
      v.zones.push(z);
      if (boss) v.move = name;
      sound(boss ? 'prepare' : 'warning', z.tx, kind);
      return z;
    }
    function move(e, dt, difficulty) {
      if (e.hp <= 0) return;
      const boss = e.kind === 'boss';
      e.open = Math.max(0, (e.open || 0) - dt);
      e.kick = Math.max(0, (e.kick || 0) - dt * 5);
      if (e.casting || e.open > 0) return;
      if (boss) {
        if (e.age < 1.85 || e.age < (e.nextSkill || 0)) return;
        e.cycles = (e.cycles || 0) + 1;
        const borrow = e.type.echo && e.cycles % 2 === 0;
        const z = cast(e, borrow ? e.type.echo : e.type.id);
        e.nextSkill = e.age + z.wind + z.duration + (e.rage ? 2.12 : 2.75) - difficulty * 0.35;
      } else if (e.sprite && !e.issued && e.y >= 46) {
        cast(e, e.kind);
      }
    }
    function step(dt) {
      for (const z of v.zones) {
        const e = z.owner;
        // A launched bubble or storm stays dangerous. A diving creature can be stopped.
        if (e.hp <= 0 && (z.body || z.boss)) {
          z.done = true;
          continue;
        }
        z.age += dt;
        if (z.age < z.wind) {
          e.wind = z.age / z.wind;
          if (z.body) {
            e.x = z.x;
            e.y = z.y;
            if (!z.boss) e.shielded = false;
          }
          if (z.boss) {
            e.x = z.x;
            e.y = z.y;
          }
          continue;
        }
        if (!z.hot) {
          z.hot = true;
          e.wind = 0;
          e.kick = 1;
          sound(z.boss ? 'unleash' : z.body ? 'dive' : 'pop', z.tx, z.kind);
          if (z.kind === 'puffer') {
            burst(z.tx, z.ty, 60, 0, 0, 'bubble');
            for (let i = 0; i < 5; i++) {
              const a = (i * turn) / 5;
              v.bullets.push({ x: z.tx, y: z.ty, vx: Math.cos(a) * 169, vy: Math.sin(a) * 169 });
            }
          }
          if (z.kind === 'crab' || z.kind === 'kraken') v.shake = Math.max(v.shake, 3.2);
        }
        z.progress = clamp((z.age - z.wind) / z.duration);
        z.current = shapes(z, z.progress);
        if (z.body) {
          const pos = z.current[0];
          e.lastX = e.x;
          e.lastY = e.y;
          e.x = pos.x;
          e.y = pos.y;
        } else if (z.boss) {
          e.x = z.x;
          e.y = z.y;
        }
        if (z.kind === 'ray' && z.progress >= 0.49 && !z.splashed) {
          z.splashed = true;
          burst(e.x, e.y, 58, 0, 0, 'wake');
          sound('dive', e.x);
          for (const side of [-1, 1])
            for (const angle of z.rage ? [-0.59, -0.22, 0.15, 0.54] : [-0.43, 0, 0.43]) {
              v.bullets.push({ x: e.x, y: e.y, vx: side * 202 * Math.cos(angle), vy: 202 * Math.sin(angle) });
            }
        }
        if (!z.struck && z.current.some((s) => s.r > 0 && distance(s, p.x, p.y) <= 4)) {
          z.struck = hit();
        }
        if (z.progress >= 1) {
          z.done = true;
          e.casting = false;
          e.wind = 0;
          if (z.boss) {
            v.move = '';
            e.kick = 1;
            if (!e.shielded) {
              e.open = 1.33;
              sound('expose', e.x);
            }
          } else if (z.body) e.escaped = true;
        }
      }
      if (v.zones.length) v.zones = v.zones.filter((z) => !z.done);
    }
    function clear() {
      v.zones.length = 0;
      v.move = '';
    }
    return { move, step, clear, cast };
  }
  return { create, shapes, distance, specs };
})();
