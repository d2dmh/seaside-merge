// 海隼突击的六种星术。只使用本局模拟时钟，绘图不改变判定或编队随机数。
window.FLIGHT_MAGIC = (() => {
  const storm = '霜雷 · 闪电击中霜冻目标会碎冰增伤';
  const twins = '双星 · 坠星后再落一颗翡翠星';
  const tide = '虹潮 · 折光在旋涡内引发彩虹波';
  const perks = {
    arc: ['鎏金闪电', (n) => '金色闪电连锁至多 ' + (n + 2) + ' 个目标', 'frost', storm],
    frost: ['霜花绽放', (n) => '冰花绽放，周围减速 ' + chill(n + 1).toFixed(1) + ' 秒', 'arc', storm],
    orbit: ['翡翠星环', (n) => '召唤 ' + (n + 2) + ' 颗护星，轮流追敌并挡红点', 'solar', twins],
    solar: ['日曜坠星', (n) => '优先追击强敌，星落波及半径 ' + sunRadius(n + 1), 'orbit', twins],
    vortex: ['引力旋涡', (n) => '旋涡牵引并持续消耗，半径 ' + wellRadius(n + 1), 'prism', tide],
    prism: ['虹彩棱镜', (n) => '棱镜折出 ' + (n + 2) + ' 道彩光，分散追敌', 'vortex', tide],
  };
  const tau = Math.PI * 2;
  const rainbow = ['#ff9bcd', '#ffbf75', '#fff787', '#7affbc', '#65eaff', '#b399ff'];
  const chill = (rank) => 0.5 + 0.2 * rank;
  const sunRadius = (rank) => 45 + 9 * rank;
  const wellRadius = (rank) => 52 + 8 * rank;
  const guardRadius = (rank) => 40 + 3 * rank;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const alive = (e) => e && e.hp > 0 && !e.shielded && e.y >= 0 && e.y <= 620 && e.x >= -10 && e.x <= 400;

  function create(v, { damage, nearest }) {
    const m = v.mods,
      p = v.player;
    const effects = [],
      falling = [];
    const cooldown = {};
    let well = null,
      guard = 0,
      spin = 0,
      nextStar = 0,
      cleared = false;
    // damage() may synchronously clear a scene. Stop this cast and discard
    // even the other effects scheduled for the very same simulation tick.
    function clear() {
      cleared = true;
      effects.length = falling.length = 0;
      well = null;
      for (const e of v.foes) if (e.chill > 0) e.chill = 0;
      guard = nextStar = spin = 0;
      Object.assign(cooldown, {
        frost: 0.02,
        arc: 0.11,
        orbit: 0.19,
        solar: 0.08,
        vortex: 0.04,
        prism: 0.23,
      });
    }
    clear();
    function fx(type, origin, life, extra) {
      if (cleared || effects.length >= (v.calm ? 18 : 36)) return;
      effects.push({ type, x: origin.x, y: origin.y, age: 0, life, ...extra });
    }
    function hurt(e, n, key) {
      if (!cleared && alive(e)) damage(e, n, key);
    }
    function closeTo(center, radius, skip) {
      let best = null,
        d = radius * radius;
      for (const e of v.foes) {
        if (!alive(e) || skip?.includes(e)) continue;
        const q = dist2(e, center);
        if (q <= d) {
          d = q;
          best = e;
        }
      }
      return best;
    }
    function focus() {
      const e = nearest(p.x, p.y);
      return alive(e) ? e : closeTo(p, 800);
    }
    function area(center, radius, first, key, amount, scale, slow = 0) {
      let remaining = 3;
      if (slow) first.chill = Math.max(first.chill || 0, slow);
      hurt(first, amount, key);
      for (const e of v.foes) {
        if (cleared || !remaining) break;
        if (e === first || !alive(e) || dist2(center, e) > radius * radius) continue;
        if (slow) e.chill = Math.max(e.chill || 0, slow);
        hurt(e, amount * scale, key);
        remaining--;
      }
    }

    function frost(first, n) {
      const r = 47 + 10 * n;
      fx('snow', first, 0.52, { r });
      area(first, r, first, 'frost', 2.4 + 0.55 * n, 0.48, chill(n));
    }
    function arc(first, n) {
      let next = first,
        from = { x: p.x, y: p.y - 23 },
        power = 1.5 + 0.46 * n;
      const seen = [];
      for (let i = 0; next && i <= n && !cleared; i++) {
        const ice = m.frost && next.chill > 0;
        fx('bolt', from, 0.245, { tx: next.x, ty: next.y, ice });
        if (ice) fx('shatter', next, 0.38, { r: 26 });
        seen.push(next);
        hurt(next, power + (ice ? (i ? 0.46 : 1.05) : 0), 'arc');
        from = next;
        next = closeTo(from, 114 + 8 * n, seen);
        power *= i ? 0.76 : 0.6;
      }
    }

    // One guarded contact consumes the whole ring's cooldown. A tight group
    // of red points still requires steering away from the remaining ones.
    function shield(n) {
      if (guard > 0) return;
      for (const b of v.bullets) {
        if (b.spent || dist2(b, p) > guardRadius(n) ** 2 || (b.x - p.x) * b.vx + (b.y - p.y) * b.vy > 0)
          continue;
        b.spent = true;
        guard = 3.25 - 0.35 * n;
        fx('ward', b, 0.32, { r: 25 });
        break;
      }
    }
    function satellite(index, n) {
      const a = spin + (index * tau) / (n + 1),
        r = guardRadius(n);
      return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
    }
    function orbit(first, n) {
      const star = satellite(nextStar++ % (n + 1), n);
      fx('vine', star, 0.26, { tx: first.x, ty: first.y });
      hurt(first, 1.15 + 0.18 * n, 'orbit');
    }
    function solar(target, n) {
      if (falling.length > 2) return;
      for (const e of v.foes) if (alive(e) && e.hp > target.hp) target = e;
      const fall = (echo, delay) =>
        falling.push({
          x: target.x,
          y: target.y,
          target,
          echo,
          delay,
          u: 0,
          n,
          r: sunRadius(n) * (echo ? 0.78 : 1),
        });
      fall(false, 0);
      if (m.orbit) fall(true, 0.21);
    }
    function fallStep(dt) {
      for (let i = falling.length - 1; i >= 0 && !cleared; i--) {
        const a = falling[i];
        if (a.delay > 0) {
          a.delay -= dt;
          continue;
        }
        if (alive(a.target) && v.foes.includes(a.target)) {
          a.x = a.target.x;
          a.y = a.target.y;
        }
        a.u += dt / 0.36;
        if (a.u < 1) continue;
        falling.splice(i, 1);
        const first = alive(a.target) && v.foes.includes(a.target) ? a.target : closeTo(a, a.r);
        fx('sun', a, 0.44, { r: a.r, echo: a.echo });
        if (first) area(a, a.r, first, 'solar', (3.15 + 0.94 * a.n) * (a.echo ? 0.39 : 1), 0.44);
      }
    }

    function vortex(first, n) {
      well = { x: first.x, y: first.y, anchor: first, n, r: wellRadius(n), age: 0, ticks: 0 };
    }
    function wellStep(dt) {
      const a = well;
      a.age += dt;
      // Follow the marked foe. A defeated anchor leaves its swirl in place.
      if (alive(a.anchor) && v.foes.includes(a.anchor)) {
        a.x = a.anchor.x;
        a.y = a.anchor.y;
      }
      for (const e of v.foes) {
        if (!alive(e) || e.kind === 'boss' || e.kind === 'turret' || dist2(e, a) > a.r * a.r) continue;
        const dx = clamp((a.x - e.x) * 1.45, -45, 45) * dt;
        e.x += dx;
        if (Number.isFinite(e.home)) e.home = clamp(e.home + dx, 20, 370);
      }
      if (a.ticks < 5 && a.age >= a.ticks * 0.26) {
        const first = closeTo(a, a.r);
        a.ticks++;
        if (first) area(a, a.r, first, 'vortex', 0.66 + 0.19 * a.n, 0.48);
      }
      if (a.age >= 1.23) well = null;
    }
    function prism(first, n) {
      const center = well && closeTo(well, well.r);
      const origin = { x: p.x, y: p.y - 43 };
      const seen = [];
      let next = center || first;
      for (let i = 0; next && i <= n && !cleared; i++) {
        seen.push(next);
        fx('ray', origin, 0.24, { tx: next.x, ty: next.y, hue: i });
        hurt(next, (1.4 + 0.52 * n) * (i ? 0.42 : 1), 'prism');
        next = closeTo(origin, 780, seen);
      }
      if (center && well && !cleared) {
        fx('tide', well, 0.45, { r: well.r });
        const target = closeTo(well, well.r);
        if (target) area(well, well.r, target, 'prism', 1.1, 0.65);
      }
    }

    function cast(key, period, fn, dt) {
      if (cleared || !m[key]) return;
      cooldown[key] -= dt;
      if (cooldown[key] > 0) return;
      const target = focus();
      if (!target) {
        cooldown[key] = 0;
        return;
      }
      cooldown[key] += period;
      fn(target, m[key]);
      v.sound?.('magic',target.x,key);
    }
    function step(dt) {
      if (!(dt > 0)) return;
      cleared = false;
      for (let i = effects.length - 1; i >= 0; i--) {
        const a = effects[i];
        if ((a.age += dt) >= a.life) effects.splice(i, 1);
      }
      const clock = dt * (v.surge > 0 ? 1.36 : 1);
      if (m.orbit) {
        spin = v.calm ? 0 : (spin + clock * 2.3) % tau;
        guard = Math.max(0, guard - clock);
        shield(m.orbit);
      }
      if (falling.length) fallStep(clock);
      cast('frost', 1.5 - 0.08 * m.frost, frost, clock);
      cast('arc', 0.96 - 0.06 * m.arc, arc, clock);
      cast('orbit', 0.66 - 0.06 * m.orbit, orbit, clock);
      cast('solar', 1.88 - 0.12 * m.solar, solar, clock);
      cast('vortex', 2.1 - 0.15 * m.vortex, vortex, clock);
      if (well) wellStep(clock);
      cast('prism', 0.98 - 0.06 * m.prism, prism, clock);
    }

    // Small translucent shapes keep the pilot, red points and their paths legible.
    function draw(ctx) {
      if (cleared || (!effects.length && !falling.length && !well && !m.frost && !m.orbit && !m.prism))
        return;
      const calm = v.calm;
      const time = calm ? 0 : v.t;
      const ring = (x, y, r, color, width, from = 0, to = tau) => {
        ctx.beginPath();
        ctx.arc(x, y, r, from, to);
        stroke(color, width);
      };
      function stroke(color, width) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      function shine(x, y, r, color) {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (tau * i) / 8,
            q = i % 2 ? r * 0.32 : r;
          ctx.lineTo(x + q * Math.cos(a), y + q * Math.sin(a) * 1.22);
        }
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      }
      function halo(x, y, r, color) {
        if (calm) return;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color + '9a');
        g.addColorStop(0.45, color + '46');
        g.addColorStop(1, color + '00');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      function sparks(x, y, r, n, color, angle) {
        if (calm) return;
        for (let i = 0; i < n; i++) {
          const a = angle + (tau * i) / n;
          shine(x + Math.cos(a) * r, y + Math.sin(a) * r, 2 + (i % 3), color);
        }
      }
      function snowflake(x, y, r) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * tau) / 6,
            dx = r * Math.cos(a),
            dy = r * Math.sin(a);
          ctx.moveTo(x + 0.28 * dx, y + 0.28 * dy);
          ctx.lineTo(x + dx, y + dy);
          for (const j of [-1, 1]) {
            ctx.moveTo(x + 0.58 * dx, y + 0.58 * dy);
            ctx.lineTo(x + 0.79 * dx + j * 0.19 * dy, y + 0.79 * dy - j * 0.19 * dx);
          }
        }
        stroke('#499eff86', 5);
        stroke('#cdffff', 1.5);
      }
      function spiral(a) {
        const fade = Math.min(1, a.age * 8, (1.23 - a.age) * 6);
        ctx.globalAlpha = fade * (calm ? 0.48 : 0.76);
        const r = a.r;
        halo(a.x, a.y, r * 0.82, '#8d44ff');
        ring(a.x, a.y, r, '#cca4ff9e', 1.2);
        for (let i = 0; i < 3; i++) {
          const angle = (tau * i) / 3 + time * 2.7;
          ctx.beginPath();
          for (let j = 0; j < 16; j++) {
            const u = j / 15,
              d = (0.12 + 0.85 * u) * r,
              b = angle - u * 3.1;
            ctx.lineTo(a.x + d * Math.cos(b), a.y + d * Math.sin(b));
          }
          if (!calm) stroke('#6e38f35c', 8);
          stroke(i === 1 ? '#eedaff' : '#bf91ff', 1.8);
          shine(a.x + r * 0.97 * Math.cos(angle - 3.1), a.y + r * 0.97 * Math.sin(angle - 3.1), 4, '#ffdfff');
        }
      }
      function gemstone() {
        const x = p.x,
          y = p.y - 43;
        ctx.globalAlpha = 0.92;
        halo(x, y, 19, '#b875ff');
        ctx.beginPath();
        ctx.moveTo(x - 9, y + 6);
        ctx.lineTo(x, y - 10);
        ctx.lineTo(x + 9, y + 6);
        ctx.closePath();
        ctx.fillStyle = '#7defffad';
        ctx.fill();
        stroke('#f5ffff', 1.4);
        ctx.beginPath();
        ctx.moveTo(x, y - 10);
        ctx.lineTo(x, y + 6);
        ctx.lineTo(x + 9, y + 6);
        ctx.fillStyle = '#e3acff';
        ctx.fill();
        if (!calm) shine(x - 5, y + 1, 2 + Math.sin(time * 5), '#fff');
      }
      function starlight(a) {
        if (a.delay > 0) return;
        const u = calm ? 0 : 1 - a.u;
        const x = a.x + u * (a.echo ? -62 : 62),
          y = a.y - u * 126,
          r = a.echo ? 8 : 12;
        const color = a.echo ? '#58ffbc' : '#ffab42';
        ctx.globalAlpha = calm ? 0.55 : 0.88;
        ring(a.x, a.y, 15 + 8 * u, color, 1.3);
        if (!calm) {
          const side = a.echo ? -1 : 1;
          ctx.beginPath();
          ctx.moveTo(x - r, y);
          ctx.quadraticCurveTo(x - r + side * 12, y - 38, x + side * 40, y - 82);
          ctx.quadraticCurveTo(x + r + side * 15, y - 38, x + r, y);
          const trail = ctx.createLinearGradient(x, y, x, y - 82);
          trail.addColorStop(0, '#ffffef');
          trail.addColorStop(0.21, color);
          trail.addColorStop(1, '#ffffee00');
          ctx.fillStyle = trail;
          ctx.fill();
          for (let i = 0; i < 4; i++) {
            const h = 12 + ((time * 80 + i * 15) % 64);
            shine(x + side * h * 0.48 + (i % 2 ? 10 : -12), y - h, 2.8 - h * 0.021, color);
          }
        }
        halo(x, y, r * 2.8, color);
        shine(x, y, r + 3, color);
        shine(x, y, r * 0.63, '#fffde3');
      }
      function strand(a, u) {
        const { x, y, tx, ty } = a;
        const dx = tx - x,
          dy = ty - y;
        ctx.beginPath();
        ctx.moveTo(x, y);
        if (a.type === 'bolt') {
          const steps = calm ? 2 : clamp(Math.ceil(Math.hypot(dx, dy) / 25), 4, 19);
          const scale = calm ? 0 : Math.min(0.16, 11 / (Math.hypot(dx, dy) || 1));
          for (let j = 1; j < steps; j++) {
            const k = Math.sin(j * 2.76 + x) * scale;
            ctx.lineTo(x + (dx * j) / steps - dy * k, y + (dy * j) / steps + dx * k);
          }
          ctx.lineTo(tx, ty);
          if (!calm) stroke(a.ice ? '#72f8ff65' : '#ffa4216b', 8);
          stroke('#ffca42', 3.1);
          stroke('#ffffdb', 1.35);
          halo(tx, ty, 17, '#ffd047');
          shine(tx, ty, 10 - 6 * u, '#ffec84');
        } else if (a.type === 'vine') {
          const cx = (tx + x) / 2 + (x < p.x ? -36 : 36),
            cy = (ty + y) / 2;
          ctx.quadraticCurveTo(cx, cy, tx, ty);
          stroke('#68ffb95c', 5);
          stroke('#acffe0', 1.4);
          if (!calm) shine(x * (1 - u) ** 2 + 2 * cx * u * (1 - u) + tx * u * u, y + dy * u, 5, '#d6ffdf');
        } else {
          ctx.lineTo(tx, ty);
          if (calm) return stroke(rainbow[a.hue], 2);
          const spectrum = ctx.createLinearGradient(x, y, tx, ty);
          for (let i = 0; i < 6; i++) spectrum.addColorStop(i / 5, rainbow[(i + a.hue) % 6]);
          stroke(spectrum, a.hue ? 2 : 4.5);
          stroke('#fffaffc4', 0.85);
          shine(tx, ty, 6, '#fff');
        }
      }
      ctx.save();
      ctx.lineCap = ctx.lineJoin = 'round';
      if (well) spiral(well);
      if (m.frost) {
        let count = 0;
        for (const e of v.foes)
          if (alive(e) && e.chill > 0 && count++ < 6) {
            ctx.globalAlpha = Math.min(0.78, e.chill * 4);
            const r = e.r + 3;
            for (let i = 0; i < 3; i++)
              ring(e.x, e.y, r, '#9aecff', 1.75, (i * tau) / 3, (i * tau) / 3 + 1.05);
          }
      }
      if (m.orbit) {
        const r = guardRadius(m.orbit);
        ctx.globalAlpha = guard > 0 ? 0.42 : 0.94;
        ring(p.x, p.y, r, '#6affbe6b', 1.25);
        for (let i = 0; i < m.orbit + 1; i++) {
          const s = satellite(i, m.orbit),
            a = spin + (i * tau) / (m.orbit + 1);
          if (!calm) ring(p.x, p.y, r, '#68ffbead', 2.5, a - 0.48, a);
          halo(s.x, s.y, 13, '#40ffad');
          shine(s.x, s.y, 7, '#46efaf');
          shine(s.x, s.y, 4, '#e4ffec');
        }
      }
      for (const a of falling) starlight(a);
      for (const a of effects) {
        const life = a.age / a.life,
          u = calm ? 0.65 : 1 - (1 - life) ** 2;
        ctx.globalAlpha = (1 - life * life) * (calm ? 0.46 : 0.9);
        if (a.tx !== undefined) {
          strand(a, u);
          continue;
        }
        const { x, y } = a,
          r = a.r * (0.25 + 0.75 * u);
        if (a.type === 'snow') {
          snowflake(x, y, r * 0.85);
          ring(x, y, r, '#94e7ffaf', 1.6);
        } else if (a.type === 'tide') {
          for (let i = 0; i < 6; i++) ring(x, y, r, rainbow[i], 3, (i * tau) / 6, (i * tau) / 6 + 0.98);
          sparks(x, y, r, 6, '#fffafc', time);
        } else {
          const ice = a.type === 'shatter',
            green = a.type === 'ward' || a.echo;
          const color = ice ? '#a3faff' : green ? '#60fdba' : '#ffc45d';
          ring(x, y, r, color, 2.5);
          if (a.type === 'sun') ring(x, y, r * 0.74, green ? '#d9fff9' : '#fffadd', 1.5);
          sparks(x, y, r * 0.92, ice ? 6 : 9, color, u * 0.5);
        }
      }
      if (m.prism) gemstone();
      ctx.restore();
    }
    return { step, draw, clear };
  }
  return { perks, create };
})();
