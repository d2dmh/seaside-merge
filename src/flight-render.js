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
  const shake = v.calm ? 0 : Math.max(0, Number(v.shake) || 0);
  if (shake)
    ctx.translate(
      Math.sin(time * 73) * shake,
      Math.cos(time * 61) * shake * 0.65,
    );

  // Fade tile edges into open water so the lighthouse always stays upright.
  ctx.fillStyle='#073354';
  ctx.fillRect(-12,-12,W+24,H+24);
  const tileH=660, travel=time*32;
  const offset=travel%tileH, drift=(195-player.x)*.072;
  for(let i=-1;i<=1;i++){
    const y=offset+tileH*i;
    if(y>H+10 || y+tileH < -10) continue;
    ctx.save();
    ctx.translate(W/2+drift,y+tileH/2);

    drawSprite(ctx,'falcon_sea',-220,-tileH/2-0.5,440,tileH+1);
    const edge=ctx.createLinearGradient(0,-tileH/2,0,tileH/2);
    edge.addColorStop(0,'#023453');
    edge.addColorStop(.095,'rgba(2,52,83,0)');
    edge.addColorStop(.905,'rgba(2,52,83,0)');
    edge.addColorStop(1,'#023453');
    ctx.fillStyle=edge;
    ctx.fillRect(-220,-tileH/2-1,440,tileH+2);
    ctx.restore();
  }
  ctx.fillStyle='rgba(0,19,46,.19)';
  ctx.fillRect(-12,-12,W+24,H+24);
  for(let i=0;i<36;i++){
    const x=(i*139)%W, y=(i*97+time*(75+i%5*19))%(H+35)-24;
    ctx.fillStyle='rgba(183,246,255,'+(.065+.045*Math.cos(time*3+i))+')';
    ctx.fillRect(x,y,1,6+i%12);
  }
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
      glow(x, y, r * 1.4, '#ffbc55', 0.65);
      ctx.fillStyle = '#4e173e';
      ctx.beginPath();
      ctx.arc(x, y, r * .74, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#efbb56';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r * .78, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(e.hp / e.maxHp, 0, 1));
      ctx.stroke();
      ctx.fillStyle = '#ffe479';
      ctx.beginPath();
      ctx.arc(x, y, 4 + pulse * 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const width = boss ? (e.type.id==='manta'?190:e.type.id==='ray'?163:144) : r * (elite ? 3.2 : e.sprite ? 2.9 : 2.6);
      const height = width * (e.ratio || .91);
      drawSprite(
        ctx,
        e.sprite || 'enemy',
        x - width / 2,
        y - height / 2,
        width,
        height,
      );
      if(e.shielded && !boss){
        ctx.strokeStyle='#7deeff';ctx.lineWidth=1.65;
        ctx.beginPath();ctx.arc(x,y,r+4,0,Math.PI*2);ctx.stroke();
      }
      if (boss && e.shielded) {
        ctx.fillStyle = '#64caff33';
        ctx.strokeStyle = '#92dfffcd';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(x, y, r + 4, r + 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    if (e.warning) {
      const lead=boss?.42:.24;
      const pulse=clamp(1-(e.warning.at-t)/.5,0,1);
      ctx.save();
      ctx.lineWidth=1.65;
      ctx.strokeStyle='#ffccb3';
      ctx.setLineDash([4,5]);
      ctx.globalAlpha=v.calm?.83:.58+.4*pulse;
      ctx.beginPath();
      for (const m of e.warning.marks) {
        ctx.moveTo(m.x,m.y);
        ctx.lineTo(m.x+m.vx*lead,m.y+m.vy*lead);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      for(const m of e.warning.marks){
        ctx.fillStyle='#b92956';
        ctx.beginPath();
        ctx.arc(m.x,m.y,v.calm?5:4+(1-pulse)*5,0,Math.PI*2);
        ctx.fill();ctx.stroke();
      }
      ctx.restore();
    }
    if (e.flash > 0) {
      ctx.globalAlpha = clamp(e.flash * 10, 0, 1) * 0.4;
      ctx.fillStyle = '#fff4dd';
      ctx.beginPath();
      ctx.arc(x, y, r * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if ((boss || elite) && e.maxHp > 0) {
      const bw = boss ? 182 : 42,bh=boss?7:4,
        by = boss ? 12 : y - r - 10, bx=(boss?W-102:x)-bw/2;
      rr(bx, by, bw, bh, 2);
      ctx.fillStyle = 'rgba(8,14,35,.72)';
      ctx.fill();
      rr(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), bh, 2);
      ctx.fillStyle = e.shielded ? '#81dfff' : e.rage ? '#ff694c' : boss ? '#ff80bf' : '#ffc266';
      ctx.fill();
    }
  }

  // Player wingmen orbit slightly and fire cyan escort shots.
  const wingCount = mods.wing >= 3 ? 4 : mods.wing ? 2 : 0;
  for (let i = 0; i < wingCount; i++) {
    const side = i % 2 ? 1 : -1,
      wx = player.x + side * ((i < 2 ? 28 : 49) + Math.sin(time * 4 + i * Math.PI) * 2),
      wy = player.y + (i < 2 ? 6 : 23) + Math.sin(time * 5 + i * Math.PI) * 3;
    glow(wx, wy, 17, '#5ffff2', 0.23);
    drawSprite(ctx, 'falcon_hero', wx - 12, wy - 12, 24, 24);
    ctx.fillStyle = '#7ef5ff';
    ctx.fillRect(wx - 1, wy + 7, 2, 6 + Math.sin(time * 35) * 2);
  }

  // Friendly projectiles: warm standard bolts, green piercing lances, violet missiles.
  const trails = !v.calm && (v.shots?.length || 0) < 64;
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
      const norm = Math.max(1, Math.hypot(s.vx, s.vy));
      const dx = s.vx / norm, dy = s.vy / norm;
      if (trails) glow(x, y, 15, '#75ffbc', 0.38);
      ctx.strokeStyle = '#b7ffd7';
      ctx.lineWidth = 3 + 0.4 * mods.pierce;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 12 * dx, y - 12 * dy);
      ctx.lineTo(x + 8 * dx, y + 8 * dy);
      ctx.stroke();
      ctx.strokeStyle = '#35ff9b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - (17 + mods.pierce * 2) * dx, y - (17 + mods.pierce * 2) * dy);
      ctx.lineTo(x + 10 * dx, y + 10 * dy);
      ctx.stroke();
    } else if (kind === 'wing') {
      if (trails) glow(x, y, 13, '#65faff', 0.42);
      ctx.fillStyle = '#baffff';
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x - 4, y + 5);
      ctx.lineTo(x, y + 2);
      ctx.lineTo(x + 4, y + 5);
      ctx.closePath();
      ctx.fill();
    } else {
      if (trails) glow(x, y, 12, '#ffd46c', 0.45);
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#fff3a7';
      ctx.beginPath();
      ctx.moveTo(x - s.vx * 0.015, y - s.vy * 0.015);
      ctx.lineTo(x + s.vx * 0.015, y + s.vy * 0.015);
      ctx.stroke();
    }
  }
  v.magic.draw(ctx);
  // Expanding shock rings, ember sparks, and chained explosion labels.
  for (const b of v.bursts || []) {
    const x = Number(b.x) || 0,
      y = Number(b.y) || 0,
      age = Math.max(0, Number(b.age) || 0);
    const radius = Math.max(2, Number(b.r) || 24),
      life = clamp(1 - age / .75, 0, 1);
    const expand = radius * (0.38 + (1 - life) * .86);
    glow(x, y, expand * 1.6, b.echo ? '#aa83ff' : '#ff8d43', life * 0.75);
    ctx.lineWidth = 1.5 + life * 2;
    ctx.strokeStyle = b.echo ? `rgba(214,184,255,${life})` : `rgba(255,232,164,${life * 0.78})`;
    ctx.beginPath();
    ctx.arc(x, y, expand, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,117,76,${life * 0.48})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, expand * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < (v.calm ? 0 : 8); i++) {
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
    if (b.xp && age < .65 && Math.hypot(player.x - x, player.y - y) > 55) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, life * 1.5);
      ctx.textAlign = 'center';
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(28,25,57,.8)';
      const combo = b === v.bursts[v.bursts.length - 1] && b.chain >= 3;
      const label = combo ? `${b.chain} 连击  +${b.xp}` : '+' + b.xp;
      const tx = clamp(x, combo ? 48 : 18, W - (combo ? 48 : 18));
      const ty = Math.max(18, y - 13 - age * 40);
      ctx.strokeText(label, tx, ty);
      ctx.fillStyle = combo ? '#ffe791' : '#bffff0';
      ctx.fillText(label, tx, ty);
      ctx.restore();
    }
  }

  // 道具始终在危险红点下方。小钟和护盾用不同的边框提示。
  const sea=window.FLIGHT_SEA;
  for (const d of v.loot) {
    const {x,y,kind}=d;
    const color=sea.colors[kind];
    const size=19+(v.calm?0:1.6*Math.sin(t*7));
    glow(x,y,size*1.8,color,.67);
    ctx.fillStyle='#092d4bcc';
    ctx.strokeStyle=color;
    ctx.lineWidth=2;
    ctx.beginPath();
    ctx.arc(x,y,size,0,Math.PI*2);
    ctx.fill();ctx.stroke();
    drawSprite(ctx,'sky-loot-'+kind,x-15,y-15,30,30);
  }
  if(v.picked?.until>t){
    const {kind,until}=v.picked;
    const text=kind==='chest'?'+'+GAME_DATA.flightChest+' 金币':sea.names[kind];
    const x=clamp(v.picked.x,43,W-43),y=Math.max(35,v.picked.y-69+(until-t)*20);
    ctx.save();ctx.textAlign='center';ctx.font='800 15px system-ui';
    ctx.lineWidth=4;ctx.strokeStyle='#14304a';ctx.fillStyle=sea.colors[kind];
    ctx.strokeText(text,x,y);ctx.fillText(text,x,y);ctx.restore();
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
    ctx.strokeStyle = 'rgba(255,104,119,.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.fillStyle = '#ff526a';
    ctx.strokeStyle = '#ffd1bb';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(0, -5);
    ctx.lineTo(-7, 0);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Player exhaust plumes, thruster cores, then aircraft.
  const px = Number(player.x) || 195,
    py = Number(player.y) || 520;
  const bank=player.bank||0;
  if (v.surge > 0 || v.powered > 0) {
    const age = v.surge > 0 ? 3 - v.surge : .8 - v.powered;
    const color = v.surge > 0 ? '#6efffb' : '#ffe997';
    glow(px, py + 15, 61, color, .42);
    if (age < .65 && !v.calm) {
      ctx.save();
      ctx.globalAlpha = 1 - age / .65;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, 18 + age * (v.surge ? 480 : 115), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.save();
  ctx.translate(px,py);
  ctx.rotate(bank*.22);
  ctx.scale(1-Math.abs(bank)*.13,1);
  ctx.translate(-px,-py);
  const flicker =
    0.82 + Math.sin(time * 31) * 0.12 + Math.sin(time * 19) * 0.06;
  for (const dx of [-6.5, 6.5]) {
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
  ctx.shadowColor='rgba(0,10,30,.68)';
  ctx.shadowOffsetY=6;
  ctx.shadowBlur=6;
  drawSprite(ctx,'falcon_hero',px-28,py-28,56,56);
  ctx.restore();
  // Core marker remains fixed at the actual collision centre while banking.
  ctx.beginPath();
  ctx.arc(px,py,3.3,0,Math.PI*2);
  ctx.fillStyle='#ebffff';
  ctx.strokeStyle='#008ba7';
  ctx.lineWidth=1.4;
  ctx.fill();ctx.stroke();
  if (player.inv > 0) {
    ctx.strokeStyle = `rgba(130,239,255,${0.33 + 0.24 * Math.sin(time * 22)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, py, 31, 36, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  let left=8;
  for (const [kind,seconds] of Object.entries(v.buffs)) {
    if (!seconds) continue;
    const color=sea.colors[kind];
    if (kind==='ward') {
      ctx.strokeStyle=color;ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(px,py,34,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle='#a4f8ff20';ctx.fill();
      continue;
    }
    rr(left,8,53,25,9);ctx.fillStyle='#092d4bd9';ctx.fill();
    drawSprite(ctx,'sky-loot-'+kind,left+3,10,20,20);
    ctx.save();ctx.fillStyle=color;ctx.font='800 13px system-ui';
    ctx.textAlign='right';ctx.fillText(Math.ceil(seconds)+'s',left+48,25);ctx.restore();
    left+=56;
  }
  if (v.hurt > 0) {
    ctx.strokeStyle = 'rgba(255,92,77,' + v.hurt * 2 + ')';
    ctx.lineWidth = 8;
    ctx.strokeRect(3, 3, W - 6, H - 6);
  }
  ctx.restore();
};
