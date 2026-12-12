// Capture the previous positions only for the duration of a user action.
// Rewards and inventory remain independent of the animation timeline.
function motionAllowed() {
  return !state.eco && !matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function centerOf(el) {
  if (!el?.isConnected) return null;
  const r = el.getBoundingClientRect();
  return r.width && r.height ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
}
function spring(el, delay = 0) {
  if (el && motionAllowed())
    el.animate([{ scale: 1 }, { scale: 1.14, offset: 0.42 }, { scale: 0.96, offset: 0.75 }, { scale: 1 }], {
      duration: 390,
      delay,
    });
}
function parcel(key, origin, target, delay = 0, amount = 0) {
  const end = centerOf(target);
  if (!origin || !end || !motionAllowed()) return;
  const token = document.createElement('div');
  token.className = 'delivery-fx';
  token.innerHTML = pic(key) + (amount ? '<b>+' + amount + '</b>' : '');
  document.body.append(token);
  const x = end.x - origin.x,
    y = end.y - origin.y;
  token.style.left = origin.x + 'px';
  token.style.top = origin.y + 'px';
  const fly = token.animate(
    [
      { transform: 'translate(-50%,-50%) scale(.45)', opacity: 0 },
      { transform: 'translate(-50%,-105%) scale(1.12)', opacity: 1, offset: 0.23 },
      {
        transform:
          'translate(calc(-50% + ' + x * 0.44 + 'px),calc(-50% + ' + (y * 0.44 - 68) + 'px)) scale(.95)',
        offset: 0.58,
      },
      { transform: 'translate(calc(-50% + ' + x + 'px),calc(-50% + ' + y + 'px)) scale(.33)', opacity: 1 },
    ],
    { duration: 790, delay, fill: 'both', easing: 'ease-in-out' },
  );
  fly.onfinish = () => {
    token.remove();
    if (target.isConnected) spring(target);
  };
  fly.oncancel = () => token.remove();
}
function rememberAction(b) {
  if (!motionAllowed()) return;
  const g = state.garden;
  return {
    page: current,
    oyster: b.closest('.oyster-row') != null,
    meal: !!g?.cooking && !!b.closest('.cook-bottom'),
    star: b.closest('.sky-point') != null,
    skyCount: g?.sky?.n,
    source: centerOf(b.closest('.detail')?.querySelector('img') || b),
    key: detailIndex,
    energy: state.stamina,
    money: state.coins,
    diamonds: state.diamonds,
    blue: state.blue,
    book: state.diary[state.day],
    plots: current === '家园' && g?.tab === 1 ? g.plots.map((t) => t && { ...t }) : null,
    furniture: g?.decor.map((d) => d.stored),
    builds: g?.builds.length,
    bag: ['金币','红钻'].includes(current) ? { ...state.propsBag } : null,
  };
}
function actionFeedback(before, host) {
  if (!before || before.page !== current || !host.isConnected || !motionAllowed()) return;
  const g = state.garden;
  if (before.oyster || before.meal) {
    const delta = state.stamina - before.energy;
    if (delta > 0)
      parcel(
        'ui_bolt',
        before.meal ? centerOf(host.querySelector('.worktop')) : before.source,
        $('garden-energy'),
        50,
        delta,
      );
    if (state.coins > before.money)
      parcel(
        'ui_coin',
        before.source,
        $('shop-modal-title').querySelector('small'),
        210,
        state.coins - before.money,
      );
  }
  if (before.star) {
    if (g.sky.n !== before.skyCount) {
      host.querySelectorAll('.starfield line').forEach((line, i) => {
        if (i >= before.skyCount - 1) {
          const box = line.getBoundingClientRect();
          const length = Math.ceil(Math.hypot(box.width, box.height)) + 2;
          line.animate(
            [{ strokeDasharray: String(length), strokeDashoffset: length }, { strokeDasharray: String(length), strokeDashoffset: 0 }],
            {duration: 430, delay: (i - before.skyCount + 1) * 360, easing: 'ease-out', fill: 'backwards'},
          );
        }
      });
      host.querySelectorAll('.sky-point')[g.sky.n - 1]?.classList.add('just-lit');
      if (state.blue > before.blue) parcel('azure0', before.source, $('sky-gems'), 480, 1);
    } else spring(host.querySelector('.sky-point.beacon'));
    return;
  }
  if (before.plots && g.tab === 1) {
    const store = host.querySelector('.farm-tools .scenic-action:last-child img');
    const watered = [];
    let collected = 0,
      planted = 0;
    before.plots.forEach((old, i) => {
      const now = g.plots[i],
        cell = host.querySelector('[data-soil="'+i+'"]');
      if (!cell) return;
      if (old && !now) {
        if (!collected)
          parcel('ui_bolt', centerOf(cell), $('garden-energy'), 120, state.stamina - before.energy);
        parcel(produceKey(old.i), centerOf(cell), store, collected++ * 42);
        return;
      }
      if (!old && now) {
        const delay = planted++ * 85;
        const bag = document.createElement('span');
        bag.className='seed-pour';
        bag.innerHTML=pic('supply3');
        cell.append(bag);
        bag.animate([
          {transform:'translate(40%,-60%) rotate(-12deg)',opacity:0},
          {transform:'translate(12%,-30%) rotate(-65deg)',opacity:1,offset:.34},
          {transform:'translate(5%,-24%) rotate(-115deg)',opacity:1,offset:.66},
          {transform:'translate(50%,-55%) rotate(-40deg)',opacity:0}
        ],{duration:650,delay,fill:'both'}).onfinish=()=>bag.remove();
        for(let j=-1;j<=1;j++){
          const grain=document.createElement('i');
          grain.className='seed-grain';
          cell.append(grain);
          grain.animate([{transform:'translate(10px,-32px)',opacity:0},{opacity:1,offset:.15},
            {transform:'translate('+j*8+'px,0)',opacity:1,offset:.78},
            {transform:'translate('+j*10+'px,-4px)',opacity:0}],
            {duration:350,delay:delay+215+j*55,fill:'both'}).onfinish=()=>grain.remove();
        }
        cell.querySelector('.earth img')?.animate([{scale:1},{scale:'1.08 .88'},{scale:1}],{duration:240,delay:delay+470});
        cell
          .querySelector('.sprout')
          ?.animate(
            [
              { transform: 'translateY(16%) scale(.05)', opacity: 0 },
              { transform: 'scale(1.1)', opacity: 1, offset: 0.78 },
              { transform: 'scale(1)' },
            ],
            { duration: 480, delay: delay + 535, fill: 'backwards' },
          );
      }
      if (old && now && !old.water && now.water) watered.push(cell);
    });
    if (watered.length) {
      const layer = host.querySelector('.field');
      const can = document.createElement('div');
      can.className = 'pour-can';
      can.innerHTML = pic('action4');
      layer.append(can);
      const base = layer.getBoundingClientRect();
      const line = [];
      const pace = watered.length === 1 ? 820 : Math.max(180, 1800 / watered.length);
      watered.sort((a, b) => a.offsetTop - b.offsetTop || a.offsetLeft - b.offsetLeft);
      watered.forEach((cell, i) => {
        const { x, y } = centerOf(cell);
        const px = Math.min(base.width - 40, x - base.left + 30),
          py = y - base.top - 64;
        const position = 'translate(' + px + 'px,' + py + 'px) ';
        line.push({ transform: position + 'rotate(-5deg)' }, { transform: position + 'rotate(-38deg)' });
        const rain = document.createElement('span');
        rain.className = 'rainfall';
        cell.append(rain);
        for (let j = 0; j < 6; j++) {
          const drop = document.createElement('i');
          rain.append(drop);
          const fall = drop.animate(
            [
              { opacity: 0, transform: 'translate(9px,-46px)' },
              { opacity: 1, offset: 0.25 },
              { opacity: 0, transform: 'translate(' + (j * 5 - 12) + 'px,8px)' },
            ],
            { duration: 410, delay: pace * (i + 0.22) + j * 52, fill: 'both' },
          );
          if (j === 5) fall.onfinish = () => rain.remove();
        }
      });
      const anim = can.animate(line, { duration: pace * watered.length, fill: 'both' });
      anim.onfinish = () => can.remove();
      if (watered.length > 1) SFX.playWaterPour();
    }
    if (collected > 1) SFX.cue('full');
  }
  if (current === '家园' && g.tab === 6) {
    g.decor.forEach((d, i) => {
      if (!d.stored && (before.furniture?.[i] || i >= before.furniture?.length))
        spring(host.querySelector('[data-move="' + i + '"]'));
    });
    if (g.builds.length > before.builds) spring(host.querySelector('.landmark:last-of-type'));
  }
  if (current === '手记' && !before.book && state.diary[state.day])
    spring(host.querySelector('.journal .is-row img'));
  if (before.bag) {
    const product = products.find((t) => state.propsBag[t.id] > (before.bag[t.id] || 0));
    if (product)
      parcel(
        product.icon || 'prop_' + product.id,
        before.source,
        $('nav').lastElementChild.querySelector('img'),
      );
  }
  if (before.money !== state.coins || before.diamonds !== state.diamonds || before.blue !== state.blue) {
    spring($('shop-modal-title').querySelector('small'));
    if (before.key >= 0) spring(host.querySelector('[data-detail="' + before.key + '"] img'));
    if (state.diamonds > before.diamonds)
      parcel('ui_gem', before.source, $('shop-modal-title').querySelector('small'));
  }
}

// 动画取绝对时间，切换菜单或领取奖励重绘时，风和水不会从头开始。
function sceneLife(stage) {
  if (!stage || stage.querySelector('.scene-life')) return;
  const shop = stage.matches('.cafe-header-scene'),
    night = stage.matches('.sky'),
    bay = stage.matches('.map-inner'),
    shore = stage.matches('.gd-island,.pier') || shop || bay,
    water = stage.matches('.outing-scene:not(.sky)'),
    garden = stage.matches('.field,.gd-island,.map-inner'),
    inside = stage.matches('.cottage,.petroom,.kitchen');
  const layer = document.createElement('canvas');
  layer.className = 'scene-life';
  layer.setAttribute('aria-hidden', 'true');
  stage.append(layer);
  const ctx = layer.getContext('2d');
  const tau = Math.PI * 2;
  let w,
    h,
    last = 0;
  function oval(x, y, a, b, color, opacity, angle = 0) {
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, a, b, angle, 0, tau);
    ctx.fill();
  }
  function paint(ms) {
    if (!stage.isConnected || (!shop && !stage.closest('.open'))) return;
    if (ms - last < 32) {
      requestAnimationFrame(paint);
      return;
    }
    last = ms;
    if (
      document.hidden ||
      !motionAllowed() ||
      (shop && document.querySelector('.scene-page.open,.modal-mask.open'))
    ) {
      ctx.clearRect(0, 0, w || 1, h || 1);
      setTimeout(() => requestAnimationFrame(paint), 450);
      return;
    }
    const width = stage.clientWidth,
      height = stage.clientHeight;
    if (w !== width || h !== height) {
      w = width;
      h = height;
      const d = Math.min(1.5, devicePixelRatio || 1);
      layer.width = w * d;
      layer.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    ctx.clearRect(0, 0, w, h);
    const t = ms / 1000;
    if (night || shore) {
      const horizon = night ? 0.74 : shop ? 0.47 : bay ? 0.102 : 0.15;
      for (let i = 0; i < 62; i++) {
        const x = ((i * 0.618) % 1) * w + 5 * Math.sin(t + i),
          y = (horizon + (((i * 0.371) % 1) - 0.5) * (shop ? 0.23 : 0.06)) * h;
        const glint = Math.max(0, Math.sin(t * 2.9 + i * 19)) ** 3;
        oval(x, y, 1 + glint * 5, 0.8, '#fff9c4', glint * 0.85);
      }
    }
    if (night) {
      for (let i = 0; i < 56; i++) {
        const x = w * ((i * 0.618) % 1),
          y = h * 0.58 * ((i * 0.727) % 1);
        const k = (0.5 + 0.5 * Math.sin(t * (1 + (i % 3)) + i)) ** 3;
        oval(x, y, 0.8 + k, 0.8 + k, '#fff5ca', k * 0.96);
        if (i % 4 === 0) {
          oval(x, y, 4 * k, 0.55, '#fff', k);
          oval(x, y, 0.55, 5 * k, '#fff', k);
        }
      }
      const u = (t % 6.5) / 1.25;
      if (u < 1) {
        const x = w * (0.97 - 0.76 * u),
          y = h * (0.04 + 0.28 * u);
        const tail = ctx.createLinearGradient(x, y, x + w * 0.24, y - h * 0.09);
        tail.addColorStop(0, '#fffee0');
        tail.addColorStop(1, '#c6ffff00');
        ctx.globalAlpha = Math.sin(u * Math.PI);
        ctx.strokeStyle = tail;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + w * 0.24, y - h * 0.09);
        ctx.stroke();
        oval(x, y, 2, 2, '#fff', Math.sin(u * Math.PI));
      }
    }
    if (shore) {
      for (let i = 0; i < 3; i++) {
        const x = w * (((t / 16 + i * 0.047) % 1.4) - 0.18);
        const y = h * (shop ? 0.37 : bay ? 0.073 : 0.13) + Math.sin(t * 0.89 + i) * 6 + i * 5;
        const flap = Math.sin(t * 6 + i * 0.6) * 4 - 2;
        ctx.globalAlpha = 0.91;
        ctx.strokeStyle = '#fffefa';
        ctx.lineWidth = 1.65;
        ctx.beginPath();
        ctx.moveTo(x - 10, y + flap);
        ctx.quadraticCurveTo(x - 4, y - 4, x, y + 1);
        ctx.quadraticCurveTo(x + 4, y - 4, x + 10, y + flap);
        ctx.stroke();
      }
    }
    if (garden || inside) {
      for (let i = 0; i < (inside ? 24 : 11); i++) {
        const f = (t / (9 + (i % 5)) + i * 0.718) % 1;
        const x = w * ((i * 0.381 + f * 0.29) % 1) + Math.sin(t * 1.5 + i) * 14;
        const y = h * (inside ? 0.6 - f * 0.49 : f);
        const k = Math.sin(f * Math.PI);
        if (inside) oval(x, y, 1.4, 1.4, '#fff9bd', k * 0.75);
        else
          oval(
            x,
            y,
            4.6,
            0.8 + Math.abs(Math.sin(i + t * 3)) * 1.7,
            i % 3 ? '#ffc2bd' : '#fff2bd',
            k * 0.94,
            t * 1.7 + i,
          );
      }
    }
    if (water) {
      for (let i = 0; i < 28; i++) {
        const f = (t / (6 + (i % 5)) + i * 0.213) % 1,
          x = w * ((i * 0.618) % 1) + Math.sin(t * 2 + i) * 7,
          y = h * (1 - f);
        ctx.globalAlpha = Math.sin(f * Math.PI) * 0.62;
        ctx.strokeStyle = '#e4ffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, 2 + (i % 6), 0, tau);
        ctx.stroke();
        oval(x - 1, y - 2, 1, 1, 'white', 0.67);
      }
    }
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
}
