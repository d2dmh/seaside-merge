  // Four handcrafted boutique minigames with bespoke illustrated backdrops and authentic sprites.
  function boutiqueGoal(key, level) {
    return (
      { fishing: 16, fruit: 45, target: 26, surf: 18 }[key] +
      Math.min(14, (level - 1) * (key === 'fruit' ? 2 : 1))
    );
  }
  function boutiqueDuration(key) {
    return key === 'fruit' ? 40 : 35;
  }
  function boutiquePlay(level, game) {
    const key = game.key;
    const goal = boutiqueGoal(key, level);
    const totalSec = boutiqueDuration(key);
    const s = stage(game.guide, game, level, '⚡ +0', game.goal(level), '准备出发', '');
    const { ctx: c, canvas } = s;
    const difficulty = Math.min(10, level - 1);
    let time = 0,
      last = s.now(),
      score = 0,
      bursts = [],
      ripples = [];
    const merit = () => (score * 55) / goal;
    const stats = { best: 0, tier: 0, bulls: 0, rings: 0 };

    function label(text, x, y, size = 17, color = '#fff7dc', outline = '#10273acc') {
      c.font = '900 ' + size + 'px system-ui';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.strokeStyle = outline;
      c.lineWidth = 3.5;
      c.strokeText(text, x, y);
      c.fillStyle = color;
      c.fillText(text, x, y);
    }
    function disk(x, y, r, color) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    function line(x, y, u, v, width, color) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.lineCap = 'round';
      c.stroke();
    }
    function addRipple(x, y, color = '#e4ffff') {
      ripples.push({ x, y, t: time, color });
    }
    function burst(x, y, value, color = '#ffee7c') {
      bursts.push({ x, y, t: time, value, color });
      if (typeof value === 'number' && value > 0) {
        score += value;
        play('cue', value >= 3 ? 'rare' : 'star', Math.min(7, value + 2));
      } else {
        play('playError');
      }
    }
    function panel(hint) {
      rounded(c, 14, 552, 362, 54, 20, '#072a3ce8');
      c.strokeStyle = '#ffe59c80';
      c.lineWidth = 1.5;
      c.beginPath();
      c.roundRect(14, 552, 362, 54, 20);
      c.stroke();
      label(hint, 195, 579, 16);
    }
    function tensionBar(value, safeMax, caption) {
      rounded(c, 14, 544, 362, 64, 20, '#072a3cf0');
      c.strokeStyle = '#ffe59c90';
      c.lineWidth = 1.5;
      c.beginPath();
      c.roundRect(14, 544, 362, 64, 20);
      c.stroke();
      label(caption, 195, 564, 15.5, value > 0.72 ? '#ffb899' : '#fff7dc');
      rounded(c, 36, 583, 318, 12, 6, '#385266');
      rounded(c, 36, 583, 318 * safeMax, 12, 6, '#4ae3b5');
      rounded(c, 36 + 318 * safeMax, 583, 318 * (1 - safeMax), 12, 6, '#f25749');
      const px = 36 + 318 * clamp(value, 0, 1);
      disk(px, 589, 10, '#fff');
      disk(px, 589, 6, value > safeMax ? '#f25749' : '#139cb5');
    }

    // 1. 珊瑚湾垂钓 (scene-fishing)
    function fishingRound() {
      let hooked = null,
        held = false,
        tension = 0,
        progress = 0,
        chain = 0,
        hookedAt = 0;
      const speciesPool = [
        { points: 2, art: 'seafood_1', sz: 66, facesLeft: true },
        { points: 3, art: 'sky-mob-puffer', sz: 58 },
        { points: 2, art: 'sky-mob-wisp', sz: 56 },
        { points: 4, art: 'sky-mob-skate', sz: 68 },
        { points: 5, art: 'sky-loot-chest', sz: 68 },
      ];
      const fish = speciesPool.map((sp, i) => ({
        ...sp,
        lane: i,
        x: rand(64, 326),
        y: 158 + 78 * i,
        speed: (i % 2 ? -1 : 1) * (38 + sp.points * 12 + difficulty * 2),
        wait: 0,
      }));
      function press(p) {
        if (!hooked) {
          const hit = fish.find((f) => time >= f.wait && Math.hypot(p.x - f.x, p.y - f.y) < 48);
          if (!hit) {
            addRipple(p.x, clamp(p.y, 120, 530), '#ffffffaa');
            play('cue', 'splash');
            return;
          }
          hooked = hit;
          hookedAt = time;
          progress = 0;
          tension = 0.14;
          addRipple(hit.x, hit.y, '#fff5a6');
          play('cue', 'splash');
        }
        held = true;
      }
      function update(dt) {
        for (const f of fish) {
          if (f === hooked || time < f.wait) continue;
          f.x += f.speed * dt;
          if (f.x < 48 || f.x > 342) f.speed *= -1;
          f.x = clamp(f.x, 48, 342);
          f.y = 158 + 78 * f.lane + 8 * Math.sin(2.2 * time + f.lane * 1.4);
        }
        if (!hooked) return;
        const f = hooked,
          age = time - hookedAt,
          tug = age % 1.85 > 1.25;
        tension = clamp(tension + dt * (held ? 0.48 + f.points * 0.042 + difficulty * 0.012 + (tug ? 0.46 : 0) : -1.16), 0, 1);
        progress = clamp(progress + dt * (held ? (tension < 0.78 ? 1.05 : 0.54) / (1.02 + f.points * 0.34) : -0.06), 0, 1);
        f.x = clamp(f.x + (tug ? 120 : 48) * Math.sin(age * 6.5) * dt, 44, 346);
        f.y = (158 + 78 * f.lane) * (1 - progress) + 92 * progress;
        if (Math.random() < dt * (tug ? 7 : 3)) addRipple(f.x, f.y, tug ? '#ffd888' : '#e0ffff');
        if (tension >= 1 || progress >= 1 || age > 8.5) {
          const ok = progress >= 1 && tension < 1;
          chain = ok ? chain + 1 : 0;
          stats.best = Math.max(stats.best, chain);
          burst(f.x, Math.max(f.y, 130), ok ? f.points + (chain >= 3 ? 1 : 0) : age > 8.5 ? '游走了' : '断线了');
          f.wait = time + 0.7;
          f.x = f.speed > 0 ? 48 : 342;
          hooked = null;
          held = false;
        }
      }
      function draw() {
        bg(c, '#46ccd4', '#084e73');
        drawSprite(c, 'scene-fishing', 0, 0, 390, 620);
        // Subtle sunlit caustic drift
        for (let i = 0; i < 16; i++) {
          const y = 550 - ((time * 26 + i * 79) % 440),
            x = 195 + 165 * Math.sin(i * 19 + time * 0.35);
          disk(x, y, 2 + (i % 3), '#e8ffff66');
        }
        // Flexible wooden fishing rod from pier top
        const tipX = 195 + (hooked ? (hooked.x - 195) * 0.14 : Math.sin(time * 1.6) * 5);
        const tipY = 88 + (hooked ? tension * 22 : 0);
        c.beginPath();
        c.moveTo(195, 22);
        c.quadraticCurveTo(195, 62, tipX, tipY);
        c.lineWidth = 6;
        c.strokeStyle = '#6c3e1d';
        c.stroke();
        c.lineWidth = 3;
        c.strokeStyle = '#e7b16a';
        c.stroke();

        if (hooked) {
          c.beginPath();
          c.moveTo(tipX, tipY);
          c.quadraticCurveTo((tipX + hooked.x) / 2, (tipY + hooked.y) / 2 + (held ? 0 : 18), hooked.x, hooked.y);
          c.lineWidth = 2.6;
          c.strokeStyle = tension > 0.78 ? '#ff5740' : '#fffce6';
          c.stroke();
          rounded(c, 260, 14, 116, 32, 16, '#073b4ed6');
          label('收线 ' + Math.floor(progress * 100) + '%', 318, 30, 15);
        } else {
          rounded(c, 266, 14, 110, 32, 16, '#073b4ed6');
          label('连钓 ×' + chain, 321, 30, 15, chain >= 3 ? '#ffe073' : '#fff7dc');
        }
        for (const f of [...fish.filter((o) => o !== hooked), hooked]) {
          if (!f || time < f.wait) continue;
          const sz = f.sz;
          c.save();
          c.translate(f.x, f.y);
          disk(0, 6, sz * 0.44, '#04384e38');
          if (f === hooked) {
            disk(0, 0, sz * 0.58, '#fff5a660');
            c.strokeStyle = '#fff5a6';
            c.lineWidth = 2.5;
            c.beginPath();
            c.arc(0, 0, sz * 0.56, 0, Math.PI * 2);
            c.stroke();
          }
          c.scale(f.speed < 0 !== !!f.facesLeft ? -1 : 1, 1);
          c.rotate(0.12 * Math.sin(time * (f === hooked ? 18 : 4.2) + f.lane));
          if (!drawSprite(c, f.art, -sz / 2, -sz / 2, sz, sz)) label('🐠', 0, 0, 36);
          c.restore();
          label('+' + f.points, f.x + 25, f.y + 20, 15.5, '#ffea91');
        }
        if (hooked) {
          tensionBar(tension, 0.78, tension > 0.72 ? '快松手！张力偏高' : (time - hookedAt) % 1.85 > 1.25 ? '鱼在挣扎 · 松手缓一缓' : '按住收线 · 保持绿区');
        } else {
          panel('点击鱼群或宝箱抛钩 · 按住收线');
        }
      }
      return { press, update, draw, release: () => (held = false), note: () => '最高连钓 ' + stats.best + ' 条' };
    }

    // 2. 水果碰碰乐 (scene-fruit-drop)
    function fruitRound() {
      const keys = ['fresh8', 'farm2', 'fresh6', 'fresh4', 'fresh3', 'farm4', 'farm3', 'farm6'];
      const tints = ['#897ce8', '#ff6b81', '#ffdc52', '#ffaa7b', '#ff8f4a', '#ffc845', '#6bc953', '#ffe26a'];
      const balls = [];
      const radius = (i) => 17 + i * 5.8;
      const pick = () => Math.floor(rand(0, 3));
      let x = 195,
        next = pick(),
        kind = 0,
        ready = 0,
        danger = 0;
      function aim(p) {
        x = clamp(p.x, 22 + radius(kind), 368 - radius(kind));
      }
      function fire() {
        if (time < ready) return;
        balls.push({ x, y: 102, vx: 0, vy: 70, k: kind, r: radius(kind), born: time, pop: 1 });
        kind = next;
        next = pick();
        ready = time + 0.38;
        play('playTap');
      }
      function update(dt) {
        for (const b of balls) {
          b.vy += 1160 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.pop > 0) b.pop = Math.max(0, b.pop - dt * 4.5);
        }
        for (let pass = 0; pass < 4; pass++) {
          for (let i = 0; i < balls.length; i++) {
            const a = balls[i];
            for (let j = i + 1; j < balls.length; j++) {
              const b = balls[j],
                dx = b.x - a.x,
                dy = b.y - a.y,
                d = Math.hypot(dx, dy) || 0.001,
                overlap = a.r + b.r - d;
              if (overlap <= 0) continue;
              if (a.k === b.k) {
                const nk = a.k + 1;
                balls.splice(j, 1);
                stats.tier = Math.max(stats.tier, nk);
                addRipple((a.x + b.x) / 2, (a.y + b.y) / 2, tints[Math.min(nk, tints.length - 1)]);
                burst((a.x + b.x) / 2, (a.y + b.y) / 2, nk + (nk >= 4 ? 2 : 0), tints[Math.min(nk, tints.length - 1)]);
                if (nk >= keys.length) balls.splice(i--, 1);
                else Object.assign(a, { k: nk, r: radius(nk), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (a.vx + b.vx) * 0.25, vy: -115, born: time, pop: 1 });
                break;
              }
              const nx = dx / d,
                ny = dy / d,
                w = (b.r * b.r) / (a.r * a.r + b.r * b.r);
              const imp = 1.14 * Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny);
              a.x -= w * nx * overlap;
              a.y -= w * ny * overlap;
              b.x += (1 - w) * nx * overlap;
              b.y += (1 - w) * ny * overlap;
              a.vx -= w * nx * imp;
              a.vy -= w * ny * imp;
              b.vx += (1 - w) * nx * imp;
              b.vy += (1 - w) * ny * imp;
            }
            if (a.x < 22 + a.r || a.x > 368 - a.r) {
              a.x = clamp(a.x, 22 + a.r, 368 - a.r);
              a.vx *= -0.32;
            }
            if (a.y > 532 - a.r) {
              a.y = 532 - a.r;
              a.vy *= -0.14;
              a.vx *= 0.9;
            }
          }
        }
        danger = balls.some((b) => time - b.born > 0.75 && b.y - b.r < 142) ? danger + dt : 0;
        if (danger > 2.1) {
          balls.length = 0;
          danger = 0;
          burst(195, 260, '换新果箱');
        }
      }
      function drawFruit(k, fx, fy, r, pop = 0) {
        const sc = 1 + pop * 0.16;
        c.save();
        c.translate(fx, fy);
        c.scale(sc, sc);
        const g = c.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#fffdf4');
        g.addColorStop(0.55, tints[k]);
        g.addColorStop(1, '#5e321455');
        disk(0, 0, r, g);
        c.strokeStyle = '#fff9dfcc';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0, 0, r - 1, 0, Math.PI * 2);
        c.stroke();
        drawSprite(c, keys[k], -r * 0.88, -r * 0.88, r * 1.76, r * 1.76);
        c.restore();
      }
      function draw() {
        bg(c, '#f8be72', '#8f5228');
        drawSprite(c, 'scene-fruit-drop', 0, 0, 390, 620);
        // Honey-wood seaside crate
        rounded(c, 12, 68, 366, 474, 18, '#c5803ee6');
        rounded(c, 16, 72, 358, 466, 15, '#ffe5ab');
        rounded(c, 22, 78, 346, 454, 12, '#0c3b49b8');
        // Header preview pill
        rounded(c, 14, 10, 362, 50, 18, '#fff7e0eb');
        for (let i = 0; i < 7; i++) drawFruit(i, 36 + i * 33, 35, 13);
        label('下个', 298, 35, 13.5, '#6b3e15', '#fff7e0');
        drawFruit(next, 346, 35, 18);

        c.setLineDash([7, 6]);
        line(22, 142, 368, 142, 2.5, danger ? '#ff4f5a' : '#ff9f8899');
        if (time >= ready) line(x, 106, x, 526, 2, '#fff7b588');
        c.setLineDash([]);
        for (const b of balls) drawFruit(b.k, b.x, b.y, b.r, b.pop);
        if (time >= ready) drawFruit(kind, x, 100, radius(kind));
        panel(danger ? '果箱快满了！' + (2.1 - danger).toFixed(1) + ' 秒' : '左右拖动瞄准 · 松手落果 · 同类合成大水果');
      }
      return { press: aim, move: aim, fire, update, draw, note: () => '最高合成 ' + Math.min(stats.tier + 1, keys.length) + ' 级水果' };
    }

    // 3. 夜市星光打靶 (scene-carnival-target)
    function targetRound() {
      const rails = [
        { y: 176, speed: 78 + difficulty * 6 },
        { y: 286, speed: -(92 + difficulty * 7) },
        { y: 396, speed: 108 + difficulty * 8 },
      ];
      const kinds = [
        { art: 'pet_duck', pts: 2, bg: '#ffe38c', rim: '#f0942b' },
        { art: 'shell_9', pts: 2, bg: '#d4f6ff', rim: '#2ba5c4' },
        { art: 'ui_crown_star', pts: 3, bg: '#fff5b5', rim: '#ffad28', star: true },
        { art: 'sky-boss-crab', pts: 0, bg: '#5d6b76', rim: '#37424c', bad: true },
      ];
      const targets = [0, 1, 2, 0, 1, 2].map((rail, idx) => {
        const k = idx === 4 ? kinds[3] : kinds[idx % 3];
        return { rail, x: 70 + (idx % 3) * 115, y: rails[rail].y, ...k, hidden: 0 };
      });
      let aim = null,
        shot = null,
        ready = 0,
        streak = 0;
      const pointAt = (p) => {
        if (!shot && time >= ready) aim = { x: clamp(p.x, 42, 348), y: clamp(p.y, 120, 460) };
      };
      function fire() {
        if (!aim) return;
        shot = { ...aim, t: time };
        aim = null;
        play('playTap');
      }
      function update(dt) {
        for (const t of targets) {
          t.x += rails[t.rail].speed * dt;
          if (t.x > 348) t.x = 42;
          if (t.x < 42) t.x = 348;
        }
        if (!shot || time - shot.t < 0.16) return;
        const hit = targets.find((o) => o.hidden <= time && Math.hypot(o.x - shot.x, o.y - shot.y) < 38);
        if (hit?.bad) {
          streak = 0;
          burst(hit.x, hit.y, '螃蟹停射', '#ff8c7a');
          ready = time + 0.9;
        } else if (hit) {
          const center = Math.hypot(hit.x - shot.x, hit.y - shot.y) < 17;
          streak++;
          if (hit.star || center) stats.bulls++;
          const pts = hit.pts + (center ? 1 : 0) + (streak >= 3 ? 1 : 0);
          addRipple(hit.x, hit.y, '#ffe888');
          burst(hit.x, hit.y, pts, hit.star ? '#ffe066' : '#8ef5d4');
          hit.hidden = time + 1.15;
          const nextK = kinds[Math.random() < 0.28 ? 2 : Math.random() < 0.55 ? 0 : 1];
          if (!hit.bad) Object.assign(hit, nextK);
        } else {
          streak = 0;
          play('playError');
        }
        shot = null;
        ready = Math.max(ready, time + 0.24);
      }
      function draw() {
        bg(c, '#1c3a57', '#0c1f35');
        drawSprite(c, 'scene-carnival-target', 0, 0, 390, 620);
        // Three wooden carnival target rails
        for (const r of rails) {
          rounded(c, 36, r.y + 34, 318, 10, 5, '#6b3b1e');
          rounded(c, 36, r.y + 34, 318, 4, 2, '#c78144');
        }
        for (const t of targets) {
          if (t.hidden > time) continue;
          const bob = Math.sin(time * 5 + t.x * 0.04) * 3;
          const ty = t.y + bob;
          line(t.x, ty + 14, t.x, t.y + 36, 7, '#cfa062');
          disk(t.x, ty, 33, t.rim);
          disk(t.x, ty, 28, t.bg);
          if (!drawSprite(c, t.art, t.x - 23, ty - 23, 46, 46)) label(t.bad ? '×' : String(t.pts), t.x, ty);
          if (t.bad) label('×', t.x, ty, 22, '#ff6454');
          else label('+' + t.pts, t.x + 22, ty - 22, 13.5, '#fff3a1');
        }
        if (aim) {
          c.setLineDash([6, 6]);
          line(195, 520, aim.x, aim.y, 2.5, '#fff6a6b8');
          c.setLineDash([]);
          c.strokeStyle = '#fff59c';
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(aim.x, aim.y, 20, 0, Math.PI * 2);
          c.stroke();
          disk(aim.x, aim.y, 4, '#ff684a');
        }
        if (shot) {
          const f = clamp((time - shot.t) / 0.16, 0, 1);
          const bx = 195 + (shot.x - 195) * f,
            by = 520 + (shot.y - 520) * f - 45 * f * (1 - f);
          disk(bx, by, 13 - 5 * f, '#ffd84d');
          disk(bx - 2, by - 2, 4, '#fffef0');
        }
        rounded(c, 118, 92, 154, 30, 15, '#072a3cd6');
        label('金星红心 ×' + stats.bulls + (streak >= 3 ? ' · 连中!' : ''), 195, 107, 14.5, '#ffe88a');
        panel(time < ready ? '装填软木弹…' : '拖动准星瞄准 · 松手发射 · 避开螃蟹');
      }
      return { press: pointAt, move: pointAt, fire, release: () => (aim = null), update, draw, note: () => '金星红心 ' + stats.bulls + ' 次' };
    }

    // 4. 逐浪冲浪 (scene-surf-bay)
    function surfRound() {
      let y = 320,
        vy = 0,
        held = false,
        scroll = 0,
        chain = 0;
      const gates = [];
      let nextSpawn = 0.25;
      function spawnGate() {
        const gy = rand(155, 455);
        const haz = gy > 300 ? gy - rand(112, 145) : gy + rand(112, 145);
        gates.push({
          x: 425,
          y: gy,
          hazard: clamp(haz, 130, 485),
          bonus: Math.random() < 0.42 ? { x: 425 + 95, y: clamp(gy + rand(-70, 70), 145, 465), taken: false } : null,
          hit: false,
          zapped: false,
        });
      }
      spawnGate();
      function update(dt) {
        const speed = 152 + time * 2.1 + difficulty * 5;
        scroll += speed * dt;
        vy = clamp(vy + (held ? -760 : 720) * dt, -305, 305);
        y = clamp(y + vy * dt, 118, 502);
        if (y === 118 || y === 502) vy *= -0.25;
        nextSpawn -= dt;
        if (nextSpawn <= 0) {
          spawnGate();
          nextSpawn = Math.max(1.05, 1.52 - difficulty * 0.035);
        }
        for (const g of gates) {
          g.x -= speed * dt;
          if (g.bonus) {
            g.bonus.x -= speed * dt;
            if (!g.bonus.taken && Math.hypot(g.bonus.x - 102, g.bonus.y - y) < 38) {
              g.bonus.taken = true;
              addRipple(102, y, '#ffe98a');
              burst(102, y - 16, 2, '#ffe98a');
            }
          }
          if (!g.hit && Math.abs(g.x - 102) < 30 && Math.abs(g.y - y) < 54) {
            g.hit = true;
            chain++;
            stats.rings = Math.max(stats.rings, chain);
            addRipple(g.x, g.y, '#ffe47a');
            burst(102, y - 20, chain >= 3 ? 2 : 1, '#fff099');
          }
          if (!g.zapped && Math.abs(g.x - 102) < 28 && Math.abs(g.hazard - y) < 34) {
            g.zapped = true;
            chain = 0;
            vy = y < g.hazard ? -260 : 260;
            burst(102, y, '刺豚！', '#ff8c7a');
          }
        }
        while (gates.length && gates[0].x < -120) gates.shift();
      }
      function draw() {
        bg(c, '#2bbbd4', '#06558a');
        drawSprite(c, 'scene-surf-bay', 0, 0, 390, 620);
        // Sparkling sunlit ocean wave ribbons
        for (let r = 0; r < 7; r++) {
          c.beginPath();
          for (let x = 0; x <= 390; x += 8) {
            c.lineTo(x, 128 + r * 62 + 11 * Math.sin((x + scroll) * 0.024 + r * 1.9));
          }
          c.strokeStyle = r % 2 ? '#ffffff45' : '#9efbff4d';
          c.lineWidth = 3.5;
          c.stroke();
        }
        for (const g of gates) {
          c.save();
          c.globalAlpha = g.hit ? 0.3 : 1;
          for (const [w, col] of [[12, '#a85224'], [8, '#ffc83b'], [3.5, '#fff6bd']]) {
            c.beginPath();
            c.ellipse(g.x, g.y, 26, 50, 0, 0, Math.PI * 2);
            c.strokeStyle = col;
            c.lineWidth = w;
            c.stroke();
          }
          c.restore();
          if (!drawSprite(c, 'sky-mob-puffer', g.x - 24, g.hazard - 24, 48, 48)) label('⚠', g.x, g.hazard, 24);
          if (g.bonus && !g.bonus.taken) {
            disk(g.bonus.x, g.bonus.y, 21, '#fff3a866');
            drawSprite(c, 'shell_9', g.bonus.x - 18, g.bonus.y - 18, 36, 36);
          }
        }
        // Foamy water wake spray
        for (let i = 0; i < 14; i++) {
          const dx = (scroll * 1.2 + i * 11) % 92;
          disk(94 - dx, y + 14 - (vy * dx) / 280 + Math.sin(i * 17) * dx * 0.14, 3 + (i % 5), '#f2ffffaa');
        }
        c.save();
        c.translate(102, y);
        c.rotate(vy * 0.0014);
        rounded(c, -42, 8, 86, 15, 8, '#ff7340');
        rounded(c, -36, 11, 74, 5, 3, '#fff7cc');
        if (!drawSprite(c, 'cust_surfer', -34, -50, 68, 65)) label('🏄', 0, -12, 34);
        c.restore();
        rounded(c, 122, 16, 146, 32, 16, '#073b4ed6');
        label('连穿金环 ×' + chain, 195, 32, 16, chain >= 3 ? '#ffe073' : '#fff7dc');
        panel('按住向上冲浪 · 松手滑落 · 穿金环拾珍珠');
      }
      return { press: () => (held = true), release: () => (held = false), update, draw, note: () => '最高连穿 ' + stats.rings + ' 环' };
    }

    const round = { fishing: fishingRound, fruit: fruitRound, target: targetRound, surf: surfRound }[key]();
    canvas.onpointerdown = (e) => {
      if (s.paused() || s.done() || s.inputId != null) return;
      s.inputId = e.pointerId;
      canvas.setPointerCapture?.(e.pointerId);
      round.press(point(canvas, e));
    };
    canvas.onpointermove = (e) => {
      if (!s.paused() && !s.done() && e.pointerId === s.inputId) round.move?.(point(canvas, e));
    };
    s.onHold = () => {
      s.inputId = null;
      round.release?.();
    };
    canvas.onpointerup =
      canvas.onpointercancel =
      canvas.onlostpointercapture =
        (e) => {
          if (e.pointerId !== s.inputId) return;
          if (e.type === 'pointerup' && !s.paused() && !s.done()) round.fire?.(point(canvas, e));
          s.onHold();
        };

    function loop(now) {
      if (s.done()) return;
      let elapsed = Math.min(0.15, (now - last) / 1000);
      last = now;
      while (elapsed > 0) {
        const dt = Math.min(0.016, elapsed);
        time += dt;
        round.update(dt);
        elapsed -= dt;
      }
      const lineTxt = Math.max(0, Math.ceil(totalSec - time)) + ' 秒　·　' + score + ' / ' + goal + ' 分';
      if (s.stat.textContent !== lineTxt) s.stat.textContent = lineTxt;
      s.setReward('⚡ +' + GAME.arcadePayout(key, merit()));
      round.draw();
      ripples = ripples.filter((r) => time - r.t < 0.55);
      for (const r of ripples) {
        const u = (time - r.t) / 0.55;
        c.save();
        c.globalAlpha = 1 - u;
        c.strokeStyle = r.color;
        c.lineWidth = 3 - 2 * u;
        c.beginPath();
        c.arc(r.x, r.y, 10 + 36 * u, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      bursts = bursts.filter((b) => time - b.t < 0.8);
      for (const b of bursts) {
        const u = (time - b.t) / 0.8;
        c.save();
        c.globalAlpha = 1 - u * u;
        for (let i = 0; i < 8; i++) {
          disk(b.x + Math.cos(i * 0.785) * 52 * u, b.y + Math.sin(i * 0.785) * 48 * u, 4 - 3 * u, b.color);
        }
        label(typeof b.value === 'number' && b.value > 0 ? '+' + b.value : String(b.value), b.x, b.y - 54 * u, 24, b.color);
        c.restore();
      }
      if (time >= totalSec) {
        stats.note = round.note?.() || '';
        return s.finish(score >= goal, score + ' / ' + goal + ' 分', merit(), key, level + 1, score, stats);
      }
      s.frame(loop);
    }
    loop(last);
  }
