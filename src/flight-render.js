// 海空纵向射击场景渲染器。逻辑画布固定为 390 × 620。
window.drawFlight = function drawFlight(ctx, v, drawSprite) {
  if (!ctx || !v) return;
  const W = 390,
    H = 620;
  const t = Number(v.t) || 0;
  const time = t;
  const player = v.player || { x: 195, y: 520, hp: 1, inv: 0 };
  const mods = v.mods || {};
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const rr = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  };
  const glow = (x, y, r, color, alpha) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  };

  ctx.save();
  const shake = Math.max(0, Number(v.shake) || 0);
  if (shake)
    ctx.translate(
      Math.sin(time * 73) * shake,
      Math.cos(time * 61) * shake * 0.65,
    );

  // Twilight sky and deep blue sea, with a soft horizon haze.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#10264b');
  sky.addColorStop(0.39, '#23648a');
  sky.addColorStop(0.51, '#58b8c3');
  sky.addColorStop(0.58, '#176681');
  sky.addColorStop(1, '#071d3e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  glow(194, 330, 235, '#a2f6e7', 0.12);
  // Distant cloud banks drift against the scrolling water.
  for (let i = 0; i < 6; i++) {
    const x =
      ((((i * 91 + 30 - time * (8 + (i % 3) * 2)) % (W + 150)) + W + 150) %
        (W + 150)) -
      75;
    const y = 55 + ((i * 47) % 185);
    ctx.globalAlpha = 0.11 + (i % 2) * 0.035;
    ctx.fillStyle = i % 2 ? '#d5f6ed' : '#92c9de';
    ctx.beginPath();
    ctx.ellipse(x, y, 48 + (i % 3) * 12, 8 + (i % 2) * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Sunlit horizon band.
  const horizon = ctx.createLinearGradient(0, 300, 0, 380);
  horizon.addColorStop(0, 'rgba(255,235,178,0)');
  horizon.addColorStop(0.5, 'rgba(255,230,170,.2)');
  horizon.addColorStop(1, 'rgba(255,235,178,0)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, 300, W, 80);
  // Scrolling sea streaks and foam. Their phase wraps smoothly.
  for (let i = 0; i < 42; i++) {
    const baseY = 360 + ((i * 37) % 290);
    const y = 360 + ((baseY - 360 + time * (24 + (i % 5) * 7)) % 300);
    const x =
      ((i * 67 + Math.sin(i * 12.7) * 25 + Math.sin(time * 0.7 + i) * 9) %
        (W + 42)) -
      21;
    const len = 8 + ((i * 17) % 40);
    ctx.globalAlpha = 0.08 + (i % 4) * 0.025;
    ctx.strokeStyle = i % 5 === 0 ? '#c4fff1' : '#78d5dc';
    ctx.lineWidth = i % 5 === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.45, y - 2, x + len, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Subtle vignette frames the playfield.
  const vignette = ctx.createRadialGradient(
    W / 2,
    H / 2,
    180,
    W / 2,
    H / 2,
    440,
  );
  vignette.addColorStop(0, 'rgba(0,8,31,0)');
  vignette.addColorStop(1, 'rgba(1,9,29,.53)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  // Ships and hostile craft.
  for (const e of v.foes || []) {
    const x = Number(e.x) || 0,
      y = Number(e.y) || 0,
      r = Math.max(8, Number(e.r) || 16);
    const boss = e.kind === 'boss',
      elite = e.kind === 'elite',
      turret = e.kind === 'turret';
    const pulse = 0.5 + 0.5 * Math.sin(time * 5 + x * 0.04);
    glow(
      x,
      y + r * 0.3,
      r * (boss ? 2.8 : 1.8),
      boss ? '#ff4f9a' : '#ff714d',
      boss ? 0.22 : 0.14,
    );
    if (turret) {
      ctx.strokeStyle = '#efbb56';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.66, r * 0.76, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff7754';
      ctx.beginPath();
      ctx.arc(x, y, 3 + pulse * 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const width = boss ? 190 : r * (elite ? 3.2 : 2.6);
      const height = boss ? 94 : width * 0.91;
      drawSprite(
        ctx,
        boss ? 'boss' : 'enemy',
        x - width / 2,
        y - height / 2,
        width,
        height,
      );
    }
    if(e.warning){
      const dx=Math.cos(e.warning.angle),dy=Math.sin(e.warning.angle);
      ctx.save();ctx.strokeStyle='#ffd9aa';ctx.globalAlpha=.7;ctx.setLineDash([3,4]);ctx.beginPath();
      ctx.moveTo(x+dx*r,y+dy*r);ctx.lineTo(x+dx*(r+32),y+dy*(r+32));ctx.stroke();ctx.restore();
    }
    if (e.flash > 0) {
      ctx.globalAlpha = clamp(e.flash, 0, 1) * 0.65;
      ctx.fillStyle = '#fff4dd';
      ctx.beginPath();
      ctx.arc(x, y, r * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if ((boss || elite) && e.maxHp > 0) {
      const bw = boss ? 74 : 42,
        by = y - r - 10;
      rr(x - bw / 2, by, bw, 4, 2);
      ctx.fillStyle = 'rgba(8,14,35,.72)';
      ctx.fill();
      rr(x - bw / 2, by, bw * clamp(e.hp / e.maxHp, 0, 1), 4, 2);
      ctx.fillStyle = boss ? '#ff5b9b' : '#ffc266';
      ctx.fill();
    }
  }

  // Player wingmen orbit slightly and fire cyan escort shots.
  const wingCount = mods.wing ? 2 : 0;
  for (let i = 0; i < wingCount; i++) {
    const side = i === 0 ? -1 : 1,
      wx = player.x + side * (27 + Math.sin(time * 4 + i * Math.PI) * 3),
      wy = player.y + 9 + Math.sin(time * 5 + i * Math.PI) * 4;
    glow(wx, wy, 17, '#5ffff2', 0.23);
    ctx.fillStyle = '#b9fff4';
    ctx.strokeStyle = '#36d8e2';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(wx, wy - 10);
    ctx.lineTo(wx - 8, wy + 7);
    ctx.lineTo(wx, wy + 4);
    ctx.lineTo(wx + 8, wy + 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Friendly projectiles: warm standard bolts, green piercing lances, violet missiles.
  for (const s of v.shots || []) {
    const x = Number(s.x) || 0,
      y = Number(s.y) || 0;
    const kind = s.kind || 'bolt';
    if (kind === 'missile') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(Number(s.vy) || -1, Number(s.vx) || 0));
      glow(0, 0, 15, '#dba0ff', 0.5);
      ctx.fillStyle = '#d49aff';
      ctx.strokeStyle = '#fff0ff';
      ctx.lineWidth = 1;
      rr(-9, -3.5, 18, 7, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffb957';
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(-17, -4);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-17, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (kind === 'pierce') {
      glow(x, y, 17, '#75ffbc', 0.48);
      ctx.strokeStyle = '#b7ffd7';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y + 13);
      ctx.lineTo(x, y - 13);
      ctx.stroke();
      ctx.strokeStyle = '#35ff9b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 18);
      ctx.lineTo(x, y - 18);
      ctx.stroke();
    } else if (kind === 'wing') {
      glow(x, y, 13, '#65faff', 0.42);
      ctx.fillStyle = '#baffff';
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x - 4, y + 5);
      ctx.lineTo(x, y + 2);
      ctx.lineTo(x + 4, y + 5);
      ctx.closePath();
      ctx.fill();
    } else {
      glow(x, y, 12, '#ffd46c', 0.45);
      ctx.fillStyle = '#fff3a7';
      ctx.strokeStyle = '#ff9d40';
      ctx.lineWidth = 1;
      rr(x - 3, y - 9, 6, 18, 3);
      ctx.fill();
      ctx.stroke();
    }
  }
  // Hostile rounds are sharp hot-red diamonds with a visible trail.
  for (const b of v.bullets || []) {
    const x = Number(b.x) || 0,
      y = Number(b.y) || 0;
    const angle = Math.atan2(Number(b.vy) || 1, Number(b.vx) || 0);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    glow(0, 0, 13, '#ff496b', 0.35);
    ctx.strokeStyle = 'rgba(255,104,119,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, -9);
    ctx.stroke();
    ctx.fillStyle = '#ff526a';
    ctx.strokeStyle = '#ffd1bb';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(4, 0);
    ctx.lineTo(0, 7);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Player exhaust plumes, thruster cores, then aircraft.
  const px = Number(player.x) || 195,
    py = Number(player.y) || 520;
  const flicker =
    0.82 + Math.sin(time * 31) * 0.12 + Math.sin(time * 19) * 0.06;
  for (const dx of [-10, 10]) {
    const ex = px + dx,
      ey = py + 21;
    const flame = ctx.createLinearGradient(ex, ey - 1, ex, ey + 31 * flicker);
    flame.addColorStop(0, '#f3fff1');
    flame.addColorStop(0.18, '#69f8ff');
    flame.addColorStop(0.53, '#338aff');
    flame.addColorStop(1, 'rgba(116,87,255,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(ex - 4, ey);
    ctx.quadraticCurveTo(ex - 2, ey + 20 * flicker, ex, ey + 31 * flicker);
    ctx.quadraticCurveTo(ex + 5, ey + 15 * flicker, ex + 4, ey);
    ctx.closePath();
    ctx.fill();
    glow(ex, ey + 4, 10, '#49eaff', 0.45);
  }
  glow(px, py, 30, '#38bfff', 0.22);
  if (drawSprite) drawSprite(ctx, 'fighter', px - 24, py - 25, 48, 53);
  if (player.inv > 0) {
    ctx.strokeStyle = `rgba(130,239,255,${0.33 + 0.24 * Math.sin(time * 22)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, py, 31, 36, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Expanding shock rings, ember sparks, and chained explosion labels.
  for (const b of v.bursts || []) {
    const x = Number(b.x) || 0,
      y = Number(b.y) || 0,
      age = Math.max(0, Number(b.age) || 0);
    const radius = Math.max(2, Number(b.r) || 24),
      life = clamp(1 - age, 0, 1);
    const expand = radius * (0.38 + (1 - life) * 1.15);
    glow(x, y, expand * 1.7, '#ff8d43', life * 0.72);
    ctx.lineWidth = 1.5 + life * 2;
    ctx.strokeStyle = `rgba(255,232,164,${life * 0.78})`;
    ctx.beginPath();
    ctx.arc(x, y, expand, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,117,76,${life * 0.48})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, expand * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + age * 3.2,
        dist = expand * (0.42 + (i % 3) * 0.14);
      const sx = x + Math.cos(a) * dist,
        sy = y + Math.sin(a) * dist;
      ctx.globalAlpha = life;
      ctx.fillStyle = i % 3 === 0 ? '#fff6b0' : i % 2 ? '#ffb14f' : '#ff6655';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (b.chain > 1 && age < 0.9) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, life * 1.5);
      ctx.textAlign = 'center';
      ctx.font = '900 16px system-ui, sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(28,25,57,.8)';
      const label = `连爆 ×${b.chain}`;
      ctx.strokeText(label, x, y - expand - 10 - age * 14);
      ctx.fillStyle = '#fff2a0';
      ctx.shadowColor = '#ff864a';
      ctx.shadowBlur = 12;
      ctx.fillText(label, x, y - expand - 10 - age * 14);
      ctx.restore();
    }
  }

  // Small HUD accent for active spread / pierce upgrades, kept within the playfield.
  if (mods.spread || mods.pierce || mods.missile || mods.wing) {
    const active = [
      mods.spread && '散射',
      mods.pierce && '贯穿',
      mods.missile && '追踪',
      mods.wing && '僚机',
    ].filter(Boolean);
    ctx.font = '700 8px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    let hx = 12;
    for (const label of active) {
      const width = ctx.measureText(label).width + 12;
      rr(hx, 12, width, 18, 8);
      ctx.fillStyle = 'rgba(5,24,52,.65)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(110,232,245,.42)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#bbfaff';
      ctx.fillText(label, hx + 6, 21);
      hx += width + 5;
    }
  }
  ctx.restore();
};
