// Animated sea creatures, wake, and environmental attacks. Rendering never
// consumes a gameplay random number. Coordinates are in the 390 x 620 world.
window.FLIGHT_FX = (() => {
  const tau = 2 * Math.PI,
    mix = (a, b, t) => a + (b - a) * t;
  const sat = (x) => Math.min(1, Math.max(0, x));
  const hues = {
    crab: '#ff663b',
    ray: '#48baff',
    jelly: '#fb5acf',
    kraken: '#12e4ca',
    manta: '#ff3469',
    sun: '#ffab23',
    dragon: '#42bffc',
  };
  function path(c, points) {
    c.beginPath();
    c.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
  }
  function stroke(c, color, w) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function fill(c, color) {
    c.fillStyle = color;
    c.fill();
  }
  function arc(c, x, y, r, start = 0, end = tau) {
    c.beginPath();
    c.arc(x, y, Math.max(0.01, r), start, end);
  }
  function line(c, x, y, X, Y, h, w) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    stroke(c, h, w);
  }
  function halo(c, x, y, r, h, alpha = 1) {
    const gradient = c.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, h);
    gradient.addColorStop(0.36, h + 'a8');
    gradient.addColorStop(1, h + '00');
    const a = c.globalAlpha;
    c.globalAlpha = a * alpha;
    c.fillStyle = gradient;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.globalAlpha = a;
  }
  function star(c, x, y, r, color, angle = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    path(c, [
      [-r, 0],
      [-r * 0.16, -r * 0.12],
      [0, -r * 0.73],
      [r * 0.16, -r * 0.12],
      [r, 0],
      [r * 0.16, r * 0.12],
      [0, r * 0.73],
      [-r * 0.16, r * 0.12],
    ]);
    fill(c, color);
    c.restore();
  }
  function field(c, v) {
    const t = v.t,
      b = v.foes.find((e) => e.kind === 'boss');
    if (b) {
      const h = hues[b.type.id];
      c.save();
      const g = c.createLinearGradient(0, 0, 0, 570);
      g.addColorStop(0, h + '83');
      g.addColorStop(0.47, h + '22');
      g.addColorStop(1, '#02082000');
      c.globalAlpha = sat(b.age);
      c.fillStyle = g;
      c.fillRect(-8, -8, 406, 590);
      if (!v.calm) {
        for (let i = 0; i < 13; i++) {
          const y = ((t * 48 + i * 79) % 680) - 60,
            x = i % 2 ? 17 : 373;
          c.beginPath();
          c.ellipse(x, y, 31 + 15 * Math.sin(i + t), 75, 0.3, 0, tau);
          stroke(c, h + '20', 1.4);
        }
      }
      // A reflected caustic and an offset shadow hold the boss above the water.
      c.save();
      c.translate(b.x + 9, b.y + 41);
      c.scale(1, 0.61);
      halo(c, 0, 0, 111, '#000913', 0.73);
      c.restore();
      halo(c, b.x, b.y + 36, 116, h, 0.4);
      if (b.age < 1.8 && !v.calm) {
        const q = b.age / 1.8;
        for (let i = 0; i < 3; i++) {
          const d = (q + i / 3) % 1;
          c.globalAlpha = (1 - d) * 0.65;
          c.beginPath();
          c.ellipse(b.x, b.y + 36, 40 + 160 * d, 24 + 59 * d, 0, 0, tau);
          stroke(c, '#b6fbff', 2);
        }
      }
      c.restore();
    }
    if (v.surge > 0 && !v.calm) {
      c.save();
      for (let i = 0; i < 25; i++) {
        const x = i % 2 ? i * 3 : 390 - i * 3,
          y = ((i * 157 + t * 877) % 780) - 100;
        line(c, x, y, x + (x - 195) * 0.026, y + 25 + i * 2, '#8affff59', 1 + (i % 2));
      }
      c.restore();
    }
  }
  function wake(c, v) {
    const p = v.player,
      t = v.t;
    c.save();
    c.lineCap = 'round';
    for (const side of [-1, 1]) {
      if (!v.calm) {
        const n = v.wake.length;
        for (let i = 1; i < n; i++) {
          const a = v.wake[i - 1],
            b = v.wake[i],
            u = i / n;
          const dx = side * (7 + 5 * (1 - u)),
            offset = (n - i) * (v.surge ? 9 : 5);
          c.globalAlpha = u * u * 0.5;
          line(
            c,
            a.x + dx,
            a.y + offset + 26,
            b.x + dx,
            b.y + offset + 19,
            v.surge ? '#79fff6' : '#4ca2ff',
            u * 6,
          );
          if (u > 0.2) line(c, a.x + dx, a.y + offset + 26, b.x + dx, b.y + offset + 19, '#a6f7ff', u * 2);
        }
      }
    }
    c.globalAlpha = 1;
    if (v.graze && t - v.graze.at < 0.28) {
      const r = (t - v.graze.at) / 0.28,
        x = v.graze.x,
        y = v.graze.y;
      c.globalAlpha = 1 - r;
      halo(c, x, y, 19, '#47ffe2');
      star(c, x, y, 17, '#fffcb1', r);
      arc(c, p.x, p.y, 30 + r * 13, -Math.PI * 0.91, -Math.PI * 0.09);
      stroke(c, '#88ffff', 2);
    }
    if (v.lastFire && t - v.lastFire < 0.1 && !v.calm) {
      const f = 1 - (t - v.lastFire) * 10;
      halo(c, p.x, p.y - 26, f * 15, '#ffcf66', 0.52);
      star(c, p.x, p.y - 26, f * 10, '#fff9be', 1.57);
    }
    c.restore();
  }
  // Rigid pieces clipped from the same artwork share shoulder pivots. The
  // shells, jaws and fins have their own timings, distinct from body motion.
  function puppet(c, e, key, w, h, t, draw, still) {
    const id = e.type?.id || e.kind;
    const wind = e.wind || 0,
      kick = e.kick || 0;
    const picture = () => draw(c, key, -w / 2, -h / 2, w, h);
    if (still || !['crab', 'ray', 'imp', 'skate', 'manta', 'sun', 'dragon'].includes(id)) {
      picture();
      return;
    }
    const crab = id === 'crab',
      imp = id === 'imp';
    const shoulder = crab ? 0.195 : imp ? 0.225 : id === 'dragon' ? 0.29 : 0.185;
    const pivotY = crab ? 0.04 : imp ? -0.12 : id === 'ray' ? 0.03 : -0.05;
    const swing = crab
      ? 0.042 * Math.sin(t * 4) + wind * 0.24 - kick * 0.17
      : (imp ? 0.178 : 0.078) * Math.sin(t * (imp ? 16 : id === 'ray' ? 5 : 3.9)) + 0.15 * wind - 0.13 * kick;
    const outline = (side) => {
      const sx = side * w;
      const a = [sx * (shoulder - 0.045), pivotY * h],
        b = [sx * (shoulder + 0.01), h * 0.55];
      return crab
        ? [
            a,
            [sx * 0.32, -h * 0.03],
            [sx * 0.54, -h * 0.035],
            [sx * 0.54, h * 0.54],
            [sx * 0.016, h * 0.54],
            [sx * 0.03, h * 0.24],
            [sx * 0.138, h * 0.14],
          ]
        : [[sx * (shoulder + 0.026), -h * 0.6], a, b, [sx * 0.61, h * 0.55], [sx * 0.61, -h * 0.62]];
    };
    for (const side of [-1, 1]) {
      c.save();
      const px = shoulder * w * side,
        py = pivotY * h;
      c.translate(px, py);
      c.rotate(side * swing);
      c.translate(-px, -py);
      path(c, outline(side));
      c.closePath();
      c.clip();
      picture();
      c.restore();
    }
    c.save();
    c.beginPath();
    c.rect(-w * 0.6, -h * 0.6, w * 1.2, h * 1.2);
    for (const side of [-1, 1]) {
      const pts = outline(side);
      for (let i = 0; i < pts.length; i++) {
        const [x, y] = pts[i];
        if (!i) c.moveTo(x + side * 1.8, y);
        else c.lineTo(x + side * 1.8, y);
      }
      c.closePath();
    }
    c.clip('evenodd');
    picture();
    c.restore();
  }
  function creature(c, v, e, draw) {
    const boss = e.kind === 'boss',
      id = e.type?.id || e.kind;
    const t = v.calm ? 0 : v.t,
      wind = e.wind || 0;
    const key = e.sprite || 'enemy';
    const size = boss
      ? id === 'manta'
        ? 206
        : id === 'ray'
          ? 182
          : 162
      : e.r * (e.kind === 'elite' ? 3.1 : e.sprite ? 3.07 : 2.57);
    const w = size * (id === 'puffer' ? 1 + 0.29 * wind : 1),
      h = w * (e.ratio || 0.91);
    let angle = (e.bank || 0) * (boss ? 0.115 : 0.26);
    if (e.casting && e.lastY != null && (id === 'imp' || id === 'skate' || e.skill === 'ray')) {
      const dx = e.x - e.lastX,
        dy = e.y - e.lastY;
      if (dx * dx + dy * dy > 0.1) angle = -Math.atan2(dx, Math.max(1, Math.abs(dy))) * 0.71;
    }
    c.save();
    c.translate(e.x, e.y);
    const color = hues[id] || '#ffaa46';
    if (e.open > 0) {
      halo(c, 0, 6, w * 0.71, '#30f4cd', 0.69);
      for (let i = 0; i < 4; i++) {
        const a = (i * tau) / 4 + t * 1.4;
        arc(c, 0, 0, e.r + 20, a, a + 0.61);
        stroke(c, '#92fff1', 2.2);
      }
    }
    if (wind && !v.calm) halo(c, 0, 6, w * 0.68, color, 0.23 + 0.59 * wind);
    if (!v.calm) {
      c.rotate(angle);
      if (boss && !e.casting) c.translate(0, 3 * Math.sin(t * 3.3));
      if (e.kick && !e.casting) c.translate(0, -4 * e.kick);
      if (!boss) {
        halo(c, 4, 10, w * 0.6, '#031024', 0.34);
      }
    }
    if (boss || (e.sprite && !v.calm)) {
      c.shadowColor = '#03091ba3';
      c.shadowBlur = boss ? 7 : 4;
      c.shadowOffsetY = boss ? 8 : 4;
    }
    puppet(c, e, key, w, h, t, draw, v.calm);
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.shadowColor = 'transparent';
    if (e.shielded) {
      for (let i = 0; i < 3; i++) {
        const a = t * 1.87 + (i * tau) / 3;
        arc(c, 0, 0, e.r + 6, a, a + 1.71);
        stroke(c, '#9aeaff', 2);
      }
    }
    if (boss) {
      const y =
        { crab: -0.22, ray: 0.13, kraken: -0.19, jelly: -0.29, dragon: -0.11, manta: -0.06, sun: 0.045 }[id] *
        h;
      const light = e.open > 0 ? '#72fff3' : e.rage ? '#ff5953' : color;
      c.globalCompositeOperation = 'lighter';
      halo(c, 0, y, 11 + wind * 18, light, 0.69);
      star(c, 0, y, 5 + wind * 12, '#fffbe0', t * 0.68);
      if (e.flare && v.t - e.flare < 0.63 && !v.calm) {
        const f = (v.t - e.flare) / 0.63;
        c.globalAlpha = 1 - f;
        arc(c, 0, 0, 34 + f * 95);
        stroke(c, '#ff845f', 3);
        star(c, 0, y, 80 * (1 - f), '#fbad50');
      }
    }
    c.restore();
  }
  function trace(c, segments) {
    c.beginPath();
    let prev;
    for (const s of segments) {
      if (!prev || s.x !== prev.X || s.y !== prev.Y) c.moveTo(s.x, s.y);
      c.lineTo(s.X, s.Y);
      prev = s;
    }
  }
  function teeth(c, s, left, t, draw) {
    c.save();
    c.translate(s.X, s.Y);
    c.scale(left ? 1 : -1, 1);
    const g = c.createLinearGradient(0, -33, 0, 33);
    ['#ffbf69', '#da4840', '#751520', '#391126', '#a31e2c', '#ff622b'].forEach((h, i) =>
      g.addColorStop(i / 5, h),
    );
    c.lineJoin = 'round';
    // Each overlapping plate hinges behind the moving claw tip.
    for (let i = 10; i >= 0; i--) {
      const x = -61 - i * 34,
        y = 3 * Math.sin(t * 6 + i * 0.87);
      path(c, [
        [x - 34, y - 29],
        [x + 4, y - 32],
        [x + 22, y],
        [x + 5, y + 31],
        [x - 36, y + 27],
        [x - 18, y],
      ]);
      fill(c, g);
      stroke(c, '#601522', 2);
      path(c, [
        [x - 26, y - 29],
        [x - 2, y - 32],
        [x + 15, y - 3],
        [x + 8, y + 7],
      ]);
      fill(c, '#280a2c86');
      stroke(c, '#ff9945', 1.2);
      path(c, [
        [x + 6, y - 27],
        [x + 18, y],
        [x + 1, y + 30],
      ]);
      stroke(c, '#ff512d', 4);
      stroke(c, '#ffd684', 1.35);
      path(c, [
        [x - 24, y + 12],
        [x - 15, y + 25],
        [x - 4, y + 24],
      ]);
      stroke(c, '#ff5342', 2);
    }
    c.save();
    c.translate(-40, -4);
    c.rotate(-0.86 + 0.045 * Math.sin(t * 8));
    c.scale(0.47, 0.47);
    c.translate(-92, -243);
    path(c, [
      [31, 246],
      [80, 222],
      [139, 232],
      [200, 291],
      [204, 392],
      [5, 392],
      [5, 295],
    ]);
    c.closePath();
    c.clip();
    draw(c, 'sky-boss-crab', 0, 0, 448, 392);
    c.restore();
    halo(c, -25, -17, 17, '#ff5611', 0.64);
    star(c, -25, -17, 7, '#ffedaf', t);
    c.restore();
  }
  function chargeDisk(c, x, y, r, u, cool, t) {
    const h = cool ? '#ef74ff' : '#ff9c52';
    arc(c, x, y, r);
    fill(c, cool ? '#a3369a45' : '#f12b2b4d');
    stroke(c, h, 1.8);
    arc(c, x, y, r * (1 - u) * 0.87 + 3);
    stroke(c, '#ffedbe', 1.4);
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4 + t * 1.83;
      arc(c, x, y, r + 4, a, a + 0.52);
      stroke(c, '#fff0c4', 2.6);
    }
    star(c, x, y, 9, '#fff3d7', t * 0.9);
  }
  function tendril(c, s, t, draw) {
    if (s.r <= 0.1) return;
    c.save();
    c.translate(s.x, s.y);
    const r = s.r;
    halo(c, 0, 0, r + 13, '#001027', 0.92);
    arc(c, 0, 0, r);
    fill(c, '#102137bb');
    stroke(c, '#ff9b7c', 1.65);
    for (let i = 0; i < 8; i++) {
      const a = t * 5.6 + i * 2.39;
      arc(c, 0, 0, r * (0.57 + i * 0.071), a, a + 0.73);
      stroke(c, i % 2 ? '#3bf3eb' : '#4698b8', i % 2 ? 2.2 : 3.6);
    }
    for (const side of [1, -1]) {
      c.save();
      c.rotate(side * (0.48 + Math.sin(t * 8) * 0.39));
      c.scale((side * r) / 145, -r / 145);
      c.translate(-201, -237);
      path(c, [
        [186, 230],
        [219, 215],
        [225, 394],
        [118, 394],
        [127, 347],
        [163, 320],
        [182, 290],
      ]);
      c.closePath();
      c.clip();
      draw(c, 'sky-boss-kraken', 0, 0, 448, 395);
      c.restore();
    }
    for (let i = 0; i < 7; i++) {
      const a = t * 1.47 + i * 1.95,
        d = r * (0.72 + 0.32 * Math.sin(t * 8 + i));
      star(c, Math.sin(a) * d, Math.cos(a) * d, 4, '#92f9e9', a);
    }
    c.restore();
  }
  function warning(c, z, t) {
    const u = sat(z.age / z.wind);
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (z.body) {
      const lineOfTravel = z.preview.map((s) => [s.x, s.y]);
      path(c, lineOfTravel);
      stroke(c, '#ff5d5740', z.preview[0].r * 2);
      c.setLineDash([10, 7]);
      c.lineDashOffset = -t * 63;
      stroke(c, '#ffe8ac', 2);
      c.setLineDash([]);
      for (let i = 0; i < 3; i++) {
        const k = 1 + Math.floor(((t * 0.83 + i / 3) % 1) * 10);
        const a = z.preview[k - 1],
          b = z.preview[k];
        c.save();
        c.translate(b.x, b.y);
        c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        path(c, [
          [-5, -7],
          [3, 0],
          [-5, 7],
        ]);
        stroke(c, '#fff6c6', 2.5);
        c.restore();
      }
    } else if (z.kind === 'jelly') {
      const s = z.forecast[0],
        a = s.angle + z.side * 0.34;
      for (const side of [-1, 1]) {
        const angle = a + s.gap * side;
        line(c, z.x, z.y, z.x + Math.cos(angle) * 615, z.y + Math.sin(angle) * 615, '#67ffdfa1', 2);
      }
      for (let i = 0; i < 3; i++) {
        const r = 65 + i * 42 + u * 98;
        arc(c, z.x, z.y, r, a + s.gap, a + tau - s.gap);
        stroke(c, '#ff8bdcbd', 2.6);
      }
    } else if (z.kind === 'puffer' || z.kind === 'kraken') {
      for (const s of z.forecast) chargeDisk(c, s.x, s.y, s.r, u, false, t);
      if (z.kind === 'puffer') {
        const x = mix(z.x, z.tx, u),
          y = mix(z.y, z.ty, u) - 50 * Math.sin(u * Math.PI);
        halo(c, x, y, 22, '#ff853a');
        arc(c, x, y, 6 + u * 10);
        fill(c, '#ff8649cd');
        stroke(c, '#ffe091', 2);
        arc(c, x - 3, y - 3, 3);
        fill(c, '#fffadd');
      }
    } else {
      const r = z.forecast[0].r;
      trace(c, z.forecast);
      stroke(c, '#ff615343', r * 2);
      stroke(c, '#ff795739', r * (2 - 1.6 * u));
      c.setLineDash([8, 6]);
      c.lineDashOffset = -t * 35;
      stroke(c, '#ffe5b3', 2);
      c.setLineDash([]);
      if (z.kind === 'crab') {
        for (const s of z.forecast) {
          chargeDisk(c, s.X, s.Y, 28, u, false, t);
        }
        for (let i = 0; i < 2; i++) {
          const x = z.tx + (i ? 1 : -1) * 20;
          line(c, x, z.ty - 30, x, z.ty + 30, '#86ffe2', 2);
        }
      } else if (z.kind === 'wisp') {
        const s = z.forecast[0];
        chargeDisk(c, s.x, s.y, 18, u, true, t);
        chargeDisk(c, s.X, s.Y, 18, u, true, t);
      } else if (z.kind !== 'dragon') {
        trace(c, window.FLIGHT_TACTICS.shapes(z, 1));
        c.setLineDash([3, 10]);
        stroke(c, '#ffa987be', 1.8);
      }
    }
    c.restore();
  }
  function danger(c, v, draw, hot) {
    const t = v.calm ? 0 : v.t;
    for (const z of v.zones) {
      if (z.hot !== hot) continue;
      if (!hot) {
        warning(c, z, t);
        continue;
      }
      const list = z.current;
      if (!list.length) continue;
      const label = z.kind;
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      if (z.body) {
        if (!v.calm) {
          const tip = list[0],
            color = z.kind === 'ray' ? '#3bdbff' : '#ff6c55';
          for (const sign of [-1, 1]) {
            const length = z.kind === 'ray' ? 52 : 19;
            const points = [];
            for (let i = 0; i <= 10; i++) {
              const phase = z.progress - i * 0.019;
              if (phase < 0) break;
              const s = window.FLIGHT_TACTICS.shapes(z, phase)[0];
              points.push([s.x + sign * (length + i * 2), s.y]);
            }
            if (points.length > 1) {
              path(c, points);
              stroke(c, color + '50', 9);
              stroke(c, '#fff8dcaa', 1.7);
              for (let j = 1; j < points.length; j += 2)
                star(c, points[j][0] + sign * 7 * Math.sin(t * 11 + j), points[j][1], 4, '#c8fdff', t);
            }
          }
          halo(c, tip.x, tip.y, tip.r * 2, color, 0.52);
          for (let i = 1; i <= 5; i++) {
            const progress = z.progress - i * 0.032;
            if (progress <= 0) continue;
            const s = window.FLIGHT_TACTICS.shapes(z, progress)[0];
            halo(c, s.x, s.y, s.r * 1.36, color, 0.58 - 0.092 * i);
          }
        }
      } else if (label === 'crab') {
        teeth(c, list[0], true, t, draw);
        teeth(c, list[1], false, t, draw);
      } else if (label === 'jelly') {
        const s = list[0],
          a = s.angle;
        arc(c, s.x, s.y, s.ring, a + s.gap, a + tau - s.gap);
        stroke(c, '#f3368b83', 26);
        stroke(c, '#ff58d4', 8);
        stroke(c, '#fffce6', 2.7);
        for (let i = -1; i <= 1; i += 2) {
          const x = s.x + Math.cos(a + i * s.gap) * s.ring,
            y = s.y + Math.sin(a + i * s.gap) * s.ring;
          halo(c, x, y, 26, '#3dffd6');
          star(c, x, y, 14, '#affff1', t);
        }
      } else if (label === 'kraken') {
        list.forEach((s, i) => {
          if (s.r > 0) tendril(c, s, t, draw);
          else if (z.progress < 0.24 * i) chargeDisk(c, s.x, s.y, 47, 0.95, false, t);
        });
      } else if (label === 'puffer') {
        arc(c, z.tx, z.ty, 65);
        fill(c, '#ff6d464d');
        stroke(c, '#ffb161', 2);
      } else {
        const ice = label === 'dragon',
          arcade = label === 'wisp',
          r = ice ? 18 : list[0].r;
        trace(c, list);
        const outside = ice ? '#168afe' : arcade ? '#e652ff' : label === 'manta' ? '#ff1868' : '#ff6523';
        const inside = ice ? '#4ceaff' : arcade ? '#ffb4fd' : label === 'manta' ? '#ff89cc' : '#ffca44';
        stroke(c, outside + '29', r * 3.6);
        stroke(c, outside + '59', r * 2.34);
        stroke(c, outside + 'c1', r * 1.9);
        stroke(c, inside + 'd0', r * 1.43);
        stroke(c, inside, r * 0.89);
        stroke(c, '#fffde3', r * 0.45);
        if (!v.calm) {
          c.globalCompositeOperation = 'lighter';
          for (let i = 0; i < list.length; i++) {
            const s = list[i],
              len = Math.max(1, Math.hypot(s.X - s.x, s.Y - s.y));
            const vx = (s.X - s.x) / len,
              vy = (s.Y - s.y) / len;
            const steps = Math.ceil(len / 15);
            for (const side of [1, -1]) {
              c.beginPath();
              for (let j = 0; j <= steps; j++) {
                const phase = j / steps;
                const off =
                  side *
                  r *
                  (0.67 + 0.31 * Math.sin(j * 2.5 - t * 21 + i * 3) + 0.16 * Math.cos(t * 15 - j * 3.4));
                const px = mix(s.x, s.X, phase) - vy * off,
                  py = mix(s.y, s.Y, phase) + vx * off;
                if (j) c.lineTo(px, py);
                else c.moveTo(px, py);
              }
              stroke(c, inside + 'c9', 1.7);
              for (let j = 0; j < Math.ceil(len / 44); j++) {
                const u = (j * 0.382 + t * 0.86 + i * 0.172) % 1;
                const off = side * r * (1.17 + 0.55 * Math.sin(j * 52 + i * 15 + 8 * t));
                const px = mix(s.x, s.X, u) - vy * off,
                  py = mix(s.y, s.Y, u) + vx * off;
                line(c, px, py, px + vx * 7, py + vy * 7, inside + 'bb', 1.6);
              }
            }
          }
        }
        if (arcade) {
          const s = list[0];
          for (const [x, y] of [
            [s.x, s.y],
            [s.X, s.Y],
          ]) {
            halo(c, x, y, 26, '#f769ff');
            star(c, x, y, 12, '#fffdef', t);
          }
        }
      }
      c.restore();
    }
  }
  // Separated flash, fragments and lingering smoke. Draw a deterministic set
  // of ballistic arcs, so low refresh rate devices don't lose the strong beats.
  function explosion(c, b, calm) {
    const boss = b.style === 'boss',
      cold = b.style === 'shield' || b.style === 'wake' || b.echo;
    const hue = b.echo ? '#ce7aff' : cold ? '#7acfff' : '#ff832d';
    const age = b.age / (boss ? 1.15 : 0.62),
      r = b.r;
    const theta = b.seed;
    const x = b.x,
      y = b.y;
    c.save();
    c.translate(x, y);
    const q = 1 - (1 - age) ** 3;
    if (!calm) {
      for (let i = 0; i < (boss ? 10 : 4); i++) {
        const a = i * 2.4 + theta,
          dx = Math.cos(a) * q * r * 0.68,
          dy = Math.sin(a) * q * r * 0.54 - age * 17;
        c.globalAlpha = Math.sin(age * Math.PI) * 0.35;
        arc(c, dx, dy, r * (0.17 + age * 0.25));
        fill(c, i % 2 ? '#372038' : '#75617c');
      }
      c.globalAlpha = 1;
      if (age < 0.48) {
        c.beginPath();
        c.ellipse(0, 2, (0.27 + q) * r * 1.35, (0.27 + q) * r * 0.59, 0, 0, tau);
        c.globalAlpha = (1 - age / 0.48) * 0.85;
        stroke(c, cold ? '#acf6ff' : '#ffe29c', 2.6);
      }
    }
    c.globalCompositeOperation = 'lighter';
    if (!calm) {
      c.globalAlpha = 1 - age;
      for (let i = 0; i < (boss ? 32 : 11); i++) {
        const a = theta + i * 2.4,
          dx = Math.cos(a),
          dy = Math.sin(a);
        const d = (0.14 + q * (0.57 + 0.94 * Math.abs(Math.sin(i * 5 + theta)))) * r;
        const px = d * dx,
          py = d * dy + age * age * r * 0.46;
        const len = (1 - age) * r * (i % 2 ? 0.39 : 0.19);
        line(c, px, py, px - dx * len, py - dy * len, i % 3 === 0 ? '#fff3b0' : hue, 1.1 + 1.9 * (1 - age));
      }
    }
    for (let i = 0; i < (calm ? 1 : boss ? 7 : 3); i++) {
      const u = (age - i * (boss ? 0.069 : 0.038)) / (boss ? 0.49 : 0.57);
      if (u < 0 || u >= 1) continue;
      const a = theta + i * 2.43;
      const dx = i ? Math.cos(a) * r * (0.26 + 0.06 * i) : 0,
        dy = i ? Math.sin(a) * r * 0.43 : 0;
      const scale = r * (boss ? 0.74 : 0.97) * (i ? 0.73 : 1);
      c.globalAlpha = (1 - u) ** 1.5;
      halo(c, dx, dy, scale * (0.61 + u), hue, 0.94);
      halo(c, dx, dy, scale * (0.34 + u * 0.35), cold ? '#d8fdff' : '#ffda5e', 0.93);
      if (u < 0.45) star(c, dx, dy, scale * (0.94 - u * 1.66), '#fff4d2', a);
    }
    c.restore();
  }
  function impacts(c, v) {
    c.save();
    for (const s of v.sparks) {
      const f = 1 - s.age / 0.19;
      c.globalAlpha = f;
      halo(c, s.x, s.y, 14 * f, s.open ? '#58ffdb' : '#ffa547', 0.92);
      star(c, s.x, s.y, f * 12, '#fff8df', s.seed);
      if (!v.calm)
        for (let i = 0; i < 4; i++) {
          const a = s.seed + 2.32 * i,
            dx = Math.cos(a),
            dy = Math.sin(a),
            d = 7 + (1 - f) * 22;
          line(c, s.x + dx * d, s.y + dy * d, s.x + dx * (d + 7 * f), s.y + dy * (d + 7 * f), '#ffe095', 1.6);
        }
    }
    c.restore();
    for (const b of v.bursts) explosion(c, b, v.calm);
    const b = v.bursts[v.bursts.length - 1];
    if (!b || b.age > 0.5 || !b.xp || (b.xp < 2 && b.chain < 3)) return;
    const x = Math.max(47, Math.min(343, b.x)),
      y = Math.max(32, b.y - 26 - b.age * 32);
    if (Math.hypot(v.player.x - x, v.player.y - y) < 55) return;
    const label = b.chain >= 3 ? b.chain + ' 连击' : '经验 +' + b.xp;
    c.save();
    c.globalAlpha = sat(1.5 - 3 * b.age);
    c.textAlign = 'center';
    c.font = 'italic 900 15px system-ui';
    c.strokeStyle = '#102239';
    c.lineWidth = 3;
    c.strokeText(label, x, y);
    c.fillStyle = b.chain >= 3 ? '#ffec8d' : '#b3fff2';
    c.fillText(label, x, y);
    c.restore();
  }
  return { field, creature, danger, impacts, wake };
})();
