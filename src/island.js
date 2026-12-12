const $ = (id) => document.getElementById(id),
  D = GAME_DATA,
  backup = SAVE_KEY + '.previous';
let blocked = false,
  current = '',
  lastSave = '',
  ticks = 0;
const cap = (id, s = state) => s?.caps?.[id] || 10;
const bonus = (k) => (state?.garden ? gardenBonus(k) || 0 : 0);
function talentLevel(t) {
  const n = state?.talents?.[t.id];
  return Number.isInteger(n) ? Math.max(0, Math.min(t.maxLv, n)) : 0;
}
function talent(id) {
  const t = D.PERMANENT_TALENTS.find((t) => t.id === id);
  return t.values[talentLevel(t)];
}
const ownsBlue = (i) => !!state?.blueOwned?.includes(i);
function upgradeTalent(t, expected) {
  const lv = talentLevel(t);
  if (lv !== expected || lv >= t.maxLv || state.diamonds < t.costs[lv]) return false;
  state.diamonds -= t.costs[lv];
  state.talents[t.id] = lv + 1;
  return true;
}
function talentPanel() {
  const groups = {
    全部: null,
    经营: ['order_gold', 'wh_discount', 'vip_gem', 'patience', 'tips'],
    合成: ['crit_boost', 'merge_gold'],
    家园: ['farm_time', 'harvest', 'cooking', 'pearls'],
    伙伴: ['trail', 'treasure'],
    游乐场: ['arcade_stam'],
  };
  return (
    filters(Object.keys(groups)) +
    '<div class="talent-list">' +
    D.PERMANENT_TALENTS.filter((t) => !groups[shopGroup] || groups[shopGroup].includes(t.id))
      .map((t) => {
        const n = talentLevel(t),
          max = n === t.maxLv,
          cost = t.costs[n];
        return (
          '<article data-skill="' +
          t.id +
          '">' +
          pic(t.icon) +
          '<section><b>' +
          t.name +
          '</b> <small>' +
          n +
          ' / ' +
          t.maxLv +
          '</small><div class="notches">' +
          t.costs.map((_, j) => '<i class="' + (j < n ? 'lit' : '') + '"></i>').join('') +
          '</div><div>' +
          t.formatEffect(n) +
          '</div>' +
          (max ? '' : '<small>下一级　' + t.formatEffect(n + 1) + '</small>') +
          '</section>' +
          (max
            ? '<strong>已满级</strong>'
            : button(pic('ui_gem') + cost + '<span>升级</span>', () => {
                if (!upgradeTalent(t, n))
                  return showToast('还差 ' + Math.max(0, cost - state.diamonds) + ' 颗红钻');
                SFX.cue('upgrade');
                showToast(t.name + ' · ' + t.formatEffect(n + 1));
              })) +
          '</article>'
        );
      })
      .join('') +
    '</div>'
  );
}
function filters(names) {
  return '<div class="groups">' + names.map((t) => button(t, () => (shopGroup = t))).join('') + '</div>';
}
const blueGoods = [
  ...[
    '海龟夜灯',
    '水晶灯塔',
    '珍珠睡床',
    '绣球花门',
    '海风秋千',
    '海豚喷泉',
    '月光旋木',
    '玻璃花房',
    '星帆小船',
  ].map((name, i) => ({
    name,
    group: '花园',
    icon: 'azure' + (i + 1),
    cost: [3, 5, 8, 4, 6, 9, 14, 12, 10][i],
    desc: '花园摆件，收藏后到花园的家具箱摆放。繁荣度 +10。',
  })),
  {
    name: '潮汐怀表',
    group: '常用器具',
    icon: 'azure10',
    cost: 8,
    desc: '新订单多等 15 秒。购买后永久生效。',
  },
  {
    name: '珍珠炖锅',
    group: '常用器具',
    icon: 'azure11',
    cost: 12,
    desc: '所有料理多补 10% 体力，与私房菜谱相加。',
  },
  {
    name: '水晶花洒',
    group: '常用器具',
    icon: 'azure12',
    cost: 15,
    desc: '新播种的作物生长时间缩短 10%，与园艺手册相加。',
  },
  {
    name: '春播包',
    group: '补给',
    icon: 'supply3',
    cost: 1,
    desc: '获得 8 粒速生种子和 8 次自动浇水，播种时使用。',
    apply: (g) => {
      g.seeds += 8;
      g.spray = (g.spray || 0) + 8;
    },
  },
  {
    name: '丰收包',
    group: '补给',
    icon: 'supply2',
    cost: 2,
    desc: '接下来 12 块田各多收 1 份作物。',
    apply: (g) => (g.extraHarvest = (g.extraHarvest || 0) + 12),
  },
  {
    name: '海岛礼篮',
    group: '补给',
    icon: 'ui_chest',
    cost: 3,
    desc: '背包增加 2 份双倍赏金和 2 个好评护盾。',
    apply: () => {
      give('double');
      give('double');
      give('shield');
      give('shield');
    },
  },
];
function buyBlue(i) {
  const item = blueGoods[i];
  if (!item || (!item.apply && ownsBlue(i)) || state.blue < item.cost) return false;
  if (!state.garden) gardenHTML();
  state.blue -= item.cost;
  if (item.apply) item.apply(state.garden);
  else {
    state.blueOwned.push(i);
    if (item.group === '花园') {
      state.garden.decor.push({ i: 16 + i, stored: true });
      state.garden.xp += 10;
    }
  }
  return true;
}
function bluePanel() {
  return (
    '<article class="blue-guide">' +
    pic('azure0') +
    '<div><b>蓝钻收藏馆</b><p>亲手完成神秘订单、观星或探险各得 1 颗。伙伴长到少年、成年分别得 1、2 颗。</p></div></article>' +
    filters(['全部', '常用器具', '花园', '补给']) +
    [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 13, 14]
      .map((i) => {
        const t = blueGoods[i];
        if (shopGroup !== '全部' && shopGroup !== t.group) return '';
        return row(
          t.icon,
          t.name,
          t.desc + (t.apply ? ' 可重复购买。' : ''),
          ownsBlue(i)
            ? t.group === '花园'
              ? '已收藏'
              : '已生效'
            : button(t.cost + ' 蓝钻', () => {
                if (!buyBlue(i)) return showToast('还差 ' + Math.max(0, t.cost - state.blue) + ' 颗蓝钻');
                SFX.playDiamond();
                showToast(
                  t.name + (t.group === '花园' ? '已放入花园家具箱' : t.apply ? '已收到' : '已永久生效'),
                );
              }),
        );
      })
      .join('')
  );
}
function validate(s) {
  if (!s || typeof s !== 'object') throw Error('没有备份');
  const safe = (v) => {
    if (v && typeof v === 'object')
      for (const [k, x] of Object.entries(v)) {
        if (['__proto__', 'constructor', 'prototype'].includes(k)) throw Error('字段无效');
        safe(x);
      }
    else if (typeof v === 'string' && /[<>"\x00]/.test(v)) throw Error('字符无效');
  };
  safe(s);
  const valid = (r) =>
    r && D.CHAIN_ORDER.includes(r.chainId) && Number.isInteger(r.level) && r.level > 0 && r.level <= 12;
  if (
    !s ||
    s.board?.length !== TOTAL_CELLS ||
    !s.board.every((t) => !t || valid(t)) ||
    s.orders?.length !== 3 ||
    !s.orders.every(
      (o) =>
        o?.reqs?.length &&
        o.reqs.every(valid) &&
        [...D.CUSTOMERS, ...D.MYSTERY_CUSTOMERS].some((c) => c.id === o.customerId),
    ) ||
    ![s.coins, s.diamonds, s.stamina, s.playerLv].every(Number.isSafeInteger) ||
    s.playerLv < 1 ||
    s.playerLv > 100000 ||
    s.schema > 4
  )
    throw Error('无法识别存档');
  if (
    !Array.isArray(s.unlockedChains) ||
    !s.unlockedChains.length ||
    !s.unlockedChains.every((id) => D.CHAIN_ORDER.includes(id)) ||
    !Array.isArray(s.warehouse) ||
    !s.warehouse.every(valid) ||
    !s.board.some((t) => t?.kind === 'generator') ||
    s.orders.some((o) => !Number.isFinite(o.coins) || !Number.isFinite(o.diamonds) || o.reqs.length > 5) ||
    (s.garden &&
      (!Array.isArray(s.garden.pets) ||
        !Array.isArray(s.garden.plots) ||
        !Array.isArray(s.garden.decor) ||
        !Array.isArray(s.garden.stock) ||
        s.garden.pets.some((p) => !Number.isInteger(p.i) || p.i < 0 || p.i > 7))) ||
    (s.ticketRound && !TicketModule.TYPES.includes(s.ticketRound.type))
  )
    throw Error('存档不完整');
  return s;
}
function loadState() {
  state = Object.assign(createInitialState(), {
    schema: 4,
    blue: 0,
    blueOwned: [],
    day: 1,
    seconds: 480,
    night: false,
    diary: {},
    today: 0,
    special: '晴朗的开业日',
    rating: 75,
    streak: 0,
    merges: 0,
    earned: 0,
    paidLv: 0,
    tipJar: 0,
    regulars: {},
    records: {},
    caps: {},
    talents: {},
    badges: [],
    owned: ['jade'],
    skin: 'jade',
    luck: 0,
    free: 0,
    freeze: 0,
    volume: [65, 78, 25],
  });
  try {
    let raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const old = validate(JSON.parse(raw));
      lastSave = raw;
      if (!old.schema) localStorage.setItem(SAVE_KEY + '.original', raw);
      Object.assign(state, old);
      state.tickets = old.tickets ?? Math.floor(old.ordersDone / 3);
      if (!old.schema) state.earned = Math.max(old.coins, old.earned || 0);
      state.board.forEach((t) => {
        if (t) t.inFlight = t.justLanded = t.justMerged = t.justSpawned = false;
      });
    }
  } catch (e) {
    blocked = true;
    setTimeout(() => showToast('读取异常，已暂停写入。请到「我的 · 存档」恢复备份。'), 600);
  }
  state.orders.forEach((o) => (o.left ??= patience(o)));
  if (state.garden) {
    state.garden.pets.forEach(growthGems);
    gardenRewards();
  }
  milestones();
  saveState();
}
function saveState() {
  if (blocked) return;
  try {
    const raw = JSON.stringify(state);
    if (raw === lastSave) return;
    if (lastSave && localStorage.getItem(SAVE_KEY) !== lastSave) throw Error('另一个窗口正在玩');
    if (lastSave) localStorage.setItem(backup, lastSave);
    localStorage.setItem(SAVE_KEY, raw);
    lastSave = raw;
  } catch (e) {
    blocked = true;
    showToast('保存暂停，请先导出进度 · ' + e.message);
  }
}
function restore(raw) {
  try {
    const s = validate(JSON.parse(raw));
    if (!confirm('恢复到 Lv.' + s.playerLv + '，金币 ' + s.coins + ' 的进度？当前进度会另存备份。')) return;
    localStorage.setItem(SAVE_KEY + '.restore', localStorage.getItem(SAVE_KEY) || '');
    localStorage.setItem(SAVE_KEY, raw);
    blocked = true;
    location.reload();
  } catch {
    showToast('存档不完整，原进度未改动');
  }
}
function milestones() {
  let n = 0;
  while (state.paidLv < state.playerLv) {
    const r = D.getLevelMilestone(++state.paidLv).rewards;
    for (const k of ['coins', 'diamonds', 'stamina', 'tickets']) state[k] += r[k];
    if (r.prop) give(r.prop);
    state.warehouseSlots += r.whSlot || 0;
    n++;
  }
  if (n && state.playerLv > 1)
    setTimeout(() => showToast('Lv.' + state.playerLv + ' · ' + n + ' 份等级礼已到账，点等级查看'), 180);
}
function give(id) {
  state.propsBag[id] = (state.propsBag[id] || 0) + 1;
}
function patience(o) {
  return (
    D.getOrderPatienceSeconds(o.reqs, o.vip) +
    (state?.playerLv >= 3 ? 15 : 0) +
    bonus('patience') +
    talent('patience') +
    (ownsBlue(9) ? 15 : 0)
  );
}
function generateOrder(s, i = 0, force = null, vip = false) {
  const lv = s.playerLv,
    pool = s.unlockedChains,
    first = !s.ordersDone && !i && !force;
  const cruise = i === 2 && lv >= 5 && Math.random() < 0.08 + bonus('cruise');
  // Keep a low-cost lane. Limit the other requests by their base energy equivalents.
  const limits = [
    Math.min(5, 3 + Math.floor(lv / 5)),
    Math.min(7, 4 + Math.floor(lv / 4)),
    Math.min(10, 4 + Math.floor(lv / 3)),
  ];
  const premium = i === 2 && lv >= 14 && Math.random() < 0.12;
  const maxLines = [1, 2, 3][i];
  const count =
    first || force || !s.ordersDone
      ? 1
      : cruise
        ? 5
        : 1 + Math.floor(Math.random() * Math.min([2, 3, 5][i], 1 + Math.floor(lv / 3)));
  const active = new Set(s.orders.filter((o, k) => k !== i).flatMap((o) => o.reqs.map((r) => r.chainId)));
  const available = pool.filter((id) => active.has(id));
  const choice = () => (available.length && Math.random() < 0.5 ? pickLine(available) : pickLine(pool));
  const line = force || choice();
  const picked = [line];
  const reqs = [];
  for (let j = 0; j < count; j++) {
    const fresh = pool.filter((id) => !picked.includes(id));
    if (j && fresh.length && picked.length < maxLines && Math.random() < 0.66) picked.push(pickLine(fresh));
    const chainId = !j ? line : pickLine(picked);
    const upper = Math.min(cap(chainId, s), limits[i]);
    let level =
      j === 0
        ? Math.max(2, upper - Math.floor(Math.random() * (1 + i)))
        : Math.max(2, Math.min(5, upper - 2) - Math.floor(Math.random() * 2));
    if (j === 0 && premium && cap(chainId, s) > 10) {
      const peak = Math.max(
        0,
        ...[...(s.board || []), ...(s.warehouse || [])]
          .filter((t) => t?.chainId === chainId && t.kind !== 'generator')
          .map((t) => t.level),
      );
      if (peak >= 9)
        level = Math.min(cap(chainId, s), lv >= 18 && peak >= 11 && Math.random() < 0.4 ? 12 : 11);
    }
    if (first || force) level = 3;
    else if (!s.ordersDone) level = i === 1 ? 2 : 4;
    reqs.push({ chainId, level });
  }
  const others = s.orders.filter((o, k) => k !== i);
  vip =
    vip ||
    (!force &&
      lv >= 3 &&
      others.filter((o) => o.vip).length < (lv >= 8 ? 2 : 1) &&
      Math.random() < D.getMysteryChanceByRating(s.rating) + (lv >= 6 ? 0.1 : 0) + bonus('vip'));
  const list = vip ? D.MYSTERY_CUSTOMERS : D.CUSTOMERS;
  const customerId =
    !s.ordersDone && i === 1 && !force
      ? cast[0][0]
      : first
        ? 'raccoon'
        : pickLine(
            list.filter(
              (c) => !others.some((o) => o.customerId === c.id) && !(c.id === 'raccoon' && !s.ordersDone),
            ),
          ).id;
  const coins = Math.round(
    reqs.reduce((a, r) => a + D.getOrderItemValue(r.level, D.CHAINS[r.chainId].index), 0) *
      (1 + 0.1 * (count - 1)) *
      (cruise ? 2 : 1) *
      (vip ? 2 + Math.floor(Math.random() * 4) : 1),
  );
  const o = {
    id: nextUid(),
    slotRole: i,
    customerId,
    reqs,
    coins,
    diamonds: reqs.reduce((a, r) => a + Math.max(0, r.level - 7), vip ? 2 : 0),
    vip,
    cruise,
  };
  o.left = patience(o);
  return o;
}
function payout(o) {
  const base = basePayout(o);
  return base + (state.trays ? Math.min(250, Math.round(0.3 * base)) : 0);
}
function basePayout(o) {
  const l = state.playerLv;
  return Math.round(
    o.coins *
      (state.special?.startsWith('岛民节') ? 1.2 : 1) *
      (1 +
        talent('order_gold') +
        (l >= 5 ? 0.1 : 0) +
        (l >= 8 ? 0.15 : 0) +
        (l >= 10 ? 0.25 + 0.04 * (l - 10) : 0) +
        (o.reqs.some((r) => r.chainId === 'drink') ? bonus('drink') : 0)) *
      (state.double > 0 || state.event === '双倍金币' ? 2 : 1),
  );
}
function growthGems(p) {
  const age = petAge(p);
  while ((p.gemStage || 0) < age) {
    p.gemStage = (p.gemStage || 0) + 1;
    state.blue += p.gemStage;
  }
}
function complete(o, c, free = false) {
  state.today++;
  if (state.trays) state.trays--;
  state.earned += c;
  state.rating = Math.min(100, state.rating + 3);
  state.streak++;
  const visits = (state.regulars[o.customerId] = (state.regulars[o.customerId] || 0) + 1);
  state.tipJar += Math.ceil(
    c *
      (0.04 +
        Math.min(visits, 10) * 0.01 +
        talent('tips') +
        bonus('tip') +
        D.COUNTER_ORNAMENTS.reduce((a, t) => a + (state.owned.includes(t.id) ? t.tipBonus : 0), 0)),
  );
  if (visits % 5 === 0) {
    give('mystery_box');
    showToast('熟客赠送了一只礼盒');
  }
  if (state.double > 0) state.double--;
  if (o.vip) {
    if (!free) state.blue++;
    state.tickets++;
    if (Math.random() < 0.3) give('magnet_cube');
  }
  if (!free && o.reqs.some((r) => r.level >= 5) && Math.random() < talent('vip_gem')) {
    state.diamonds++;
    state.tickets++;
  }
  if ([3, 5, 10].includes(state.streak) || state.streak % 10 === 0) {
    state.coins += state.streak * 5;
    state.tickets++;
    showToast('连续好评 ' + state.streak + ' 次 · 金币 +' + state.streak * 5 + '，彩票 +1');
  }
  if (o.reqs.some((r) => r.level >= 10) || o.cruise || state.streak % 10 === 0) celebrate();
  if (Math.random() < 0.12) {
    give('mystery_box');
    showToast('漂流瓶送来一只神秘宝箱');
  }
  if (!state.event && Math.random() < 0.12) {
    state.event = pickLine(['免费体力', '双倍金币', '暴击时刻']);
    state.eventTime = 60;
    showToast('黄金时刻 · ' + state.event + ' 60 秒');
  }
}
function celebrate(count = 72) {
  SFX.playCrowdCheer();
  for (let i = 0; i < (state.eco ? Math.min(15, count) : count); i++) {
    const e = document.createElement('i');
    e.className = 'rain';
    if (i % 3 === 0) e.innerHTML = pic('ui_coin');
    else e.style.background = pickLine(['#f56172', '#ffe035', '#41efd2', '#af84ff']);
    e.style.left = Math.random() * 100 + '%';
    document.body.append(e);
    e.animate([{ transform: 'translateY(-10vh)' }, { transform: 'translateY(115vh) rotate(720deg)' }], {
      duration: 1200 + Math.random() * 1350,
      delay: Math.random() * 700,
    }).onfinish = () => e.remove();
  }
}
function hintOrder(id, lv) {
  state.board.forEach((t, i) => {
    if (t?.chainId === id && t.level <= lv)
      getCellEl(i).animate(
        [{ filter: 'brightness(1)' }, { filter: 'brightness(1.75)' }, { filter: 'brightness(1)' }],
        { duration: 550, iterations: 4 },
      );
  });
  showToast(D.CHAINS[id].items[lv - 1].name + ' · ' + lv + '级', {
    btnText: '图鉴',
    onClick: () => openCodexModal(id),
  });
}
function clocks() {
  dayClock();
  state.orders.forEach((o, i) => {
    face(o, i);
    const el = $('customer-bar').children[i]?.querySelector('.wait');
    if (!el || servingLocks[i]) return;
    const s = Math.ceil(o.left);
    el.closest('.order-card').dataset.rank = o.vip
      ? '贵宾'
      : o.cruise
        ? '游轮'
        : state.regulars[o.customerId] >= 3
          ? '熟客'
          : '';
    el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    el.classList.toggle('urgent', s < 30);
  });
  $('buff').textContent = state.freeze
    ? '冻结 ' + state.freeze
    : state.free
      ? '免费 ' + state.free
      : state.event
        ? state.event + ' ' + state.eventTime
        : '';
}
function tick() {
  if (document.hidden || document.querySelector('.modal-mask.open,.scene-page.open')) return;
  if (state.night) return;
  if (--state.seconds === 60) showToast('还有一分钟入夜，点天数可以延时');
  if (state.seconds <= 0) {
    state.night = true;
    saveState();
    dayClock();
    page('手记');
    return;
  }
  let redraw = false;
  if (state.free) state.free--;
  if (state.event && !--state.eventTime) {
    state.event = null;
    redraw = true;
  }
  if (state.freeze) state.freeze--;
  else
    state.orders.forEach((o, i) => {
      if (servingLocks[i] || --o.left > 0) return;
      if (state.shield) {
        state.shield--;
        showToast('保护卡抵消了一次差评');
      } else {
        state.rating = Math.max(0, state.rating - 8);
        state.streak = 0;
        SFX.playBadReview();
        showToast(getCustomerCfg(o.customerId).name + ' 等太久离开了 · 好评度 −8');
      }
      state.orders[i] = generateOrder(state, i);
      redraw = true;
    });
  ticks++;
  if (ticks % 30 === 0 && state.garden) {
    gardenRewards();
    redraw = true;
  }
  if (redraw) renderAll();
  else clocks();
  if (redraw || ticks % 10 === 0) saveState();
}
const extra = [
  ['freeze', '冰晶时钟', '暂停等待倒计时 90 秒'],
  ['double', '双倍赏金', '接下来三单金币翻倍'],
  ['wish', '许愿贝壳', '选择一类商品替换首单'],
  ['shield', '好评护盾', '免除下一次差评'],
  ['free', '活力汽水', '60 秒免费产出'],
  ['sort', '整理扫帚', '按品类和等级整理棋盘'],
].map(([id, name, desc], i) => ({ id, name, desc, icon: 'extra' + i, cost: [2, 4, 1, 1, 3, 1][i] }));
const supplies = [
  ['肥沃花土', 70, '当前生长中的作物剩余时间缩短 25%。'],
  ['自动喷淋', 80, '接下来 8 株播种时自动浇水，减少 20% 等待。'],
  ['丰收篮', 150, '接下来 4 次收获各额外得到一份作物。'],
  ['金色种袋', 120, '获得 4 颗速生种子，下次播种自动使用。'],
  ['骨头饼干', 90, '为当前作伴的宠物增加 8 点亲密度。'],
  ['花朵领结', 180, '当前宠物亲密度增加 15 点。'],
  ['探险罗盘', 160, '当前探险中的伙伴提前 10 分钟回来。'],
  ['归家哨', 320, '让正在探险的伙伴立即带着收获回家。'],
  ['岛民票夹', 240, '补充 2 张购票机会。'],
  ['银色托盘', 190, '下一单额外增加 30% 金币，最高加 250 金币。'],
  ['绯红沙漏', 110, '最着急的一位顾客多等 90 秒。'],
  ['轻快鞋', 140, '恢复 25 体力，再增加 5 次狂暴产出。'],
].map(([name, costCoins, desc], i) => ({
  id: 'supply' + i,
  name,
  costCoins,
  desc,
  icon: 'supply' + i,
  group: ['农场', '伙伴', '经营'][i >> 2],
}));
let shopGroup = '全部';
const propGroup = (p) =>
  p.group ||
  (['luck_star', 'luck_clover', 'xray_lens', 'ticket_bundle'].includes(p.id)
    ? '票亭'
    : [
          'sort',
          'magnet_cube',
          'chain_wand',
          'upgrade_star',
          'copy_mirror',
          'split_scissors',
          'golden_dice',
          'mythic_catalyst',
          'rain_horn',
          'mystery_box',
        ].includes(p.id)
      ? '合成'
      : '经营');
function useSupply(id) {
  const g = state.garden,
    p = g?.pets[g.pet],
    i = Number(id.slice(6));
  if (i < 8 && !g) return showToast('请先到家园开启庭院');
  if (i >= 4 && i < 6 && (!p || p.end)) return showToast('请先在家园选一只在家的宠物');
  if (i >= 6 && i < 8 && !g.pets.some((x) => x.end)) return showToast('还没有伙伴在探险');
  switch (i) {
    case 0:
      if (!g.plots.some((t) => t && remain(t.end))) return showToast('先种下作物再施肥');
      for (const t of g.plots) if (t && remain(t.end)) t.end -= remain(t.end) * 250;
      break;
    case 1:
      g.spray = (g.spray || 0) + 8;
      break;
    case 2:
      g.extraHarvest = (g.extraHarvest || 0) + 4;
      break;
    case 3:
      g.seeds += 4;
      break;
    case 4:
    case 5:
      if (!canPlay(p)) return;
      react(p, 2, i === 4 ? 8 : 15);
      spendVisit(p, i === 4 ? '喂食' : '送礼');
      break;
    case 6:
    case 7: {
      const x = g.pets.find((q) => q.end);
      x.end = i === 7 ? 1 : x.end - 600000;
      gardenRewards();
      break;
    }
    case 8:
      state.tickets += 2;
      break;
    case 9:
      state.trays = (state.trays || 0) + 1;
      break;
    case 10:
      state.orders.reduce((a, b) => (a.left < b.left ? a : b)).left += 90;
      break;
    case 11:
      state.stamina += 25;
      state.frenzyCharges += 5;
      break;
  }
  state.propsBag[id]--;
  SFX.cue('upgrade');
  showToast(supplies[i].name + ' · ' + supplies[i].desc);
}
const products = [...D.DIAMOND_SHOP_ITEMS, ...extra, ...D.LOTTERY_BOOSTERS, ...supplies];
function refreshOrder(i) {
  if (servingLocks[i]) return;
  const o = generateOrder(state, i);
  o.coins = Math.round(o.coins * 1.25);
  state.orders[i] = o;
  state.stamina += 15;
  state.propsBag.refresh_watch--;
  activeProp = null;
  saveState();
  renderAll();
}
function specialTarget(t) {
  if (activeProp === 'golden_dice') {
    const choices = state.orders
      .flatMap((o) => o.reqs)
      .filter((r) => r.chainId !== t.chainId && cap(r.chainId) >= t.level)
      .sort((a, b) => Math.abs(a.level - t.level) - Math.abs(b.level - t.level));
    if (!choices.length) return showToast('暂时没有其他可转换的订单品类');
    t.chainId = choices[0].chainId;
  } else if (activeProp === 'chain_wand') {
    [t, ...state.board.filter((x) => x !== t && canMerge(t, x))].slice(0, 3).forEach((x) => x.level++);
  } else t.level++;
  markDiscovered(t.chainId, t.level);
  state.propsBag[activeProp]--;
  activeProp = null;
  saveState();
  renderAll();
  SFX.playCritSpawn();
}
function sortTiles(merge) {
  const items = state.board
    .filter((t) => t?.kind === 'item')
    .sort((a, b) => a.chainId.localeCompare(b.chainId) || a.level - b.level);
  if (merge)
    for (let i = 0; i < items.length - 1; ) {
      const t = items[i];
      if (t.level < 8 && canMerge(t, items[i + 1])) {
        t.shiny ||= items[i + 1].shiny;
        t.level++;
        items.splice(i + 1, 1);
        markDiscovered(t.chainId, t.level);
        items.sort((a, b) => a.chainId.localeCompare(b.chainId) || a.level - b.level);
        i = 0;
      } else i++;
    }
  state.board = state.board.map((t) => (t?.kind === 'generator' ? t : items.shift() || null));
  selectedIdx = -1;
}
function use(id) {
  if (!state.propsBag[id]) return;
  if (id.startsWith('supply')) return useSupply(id);
  if (D.LOTTERY_BOOSTERS.some((p) => p.id === id)) {
    showToast(ticketApi.useBooster(id) ? '已用于票亭' : '请先完成票局');
    return;
  }
  switch (id) {
    case 'freeze':
      state.freeze += 90;
      break;
    case 'double':
      state.double = (state.double || 0) + 3;
      break;
    case 'shield':
      state.shield = (state.shield || 0) + 1;
      break;
    case 'free':
      state.free += 60;
      break;
    case 'wish':
      return page('许愿');
    case 'sort':
    case 'magnet_cube':
      sortTiles(id === 'magnet_cube');
      break;
    case 'time_hourglass':
      state.orders.forEach((o) => (o.left += 150));
      state.rating = Math.min(100, state.rating + 8);
      break;
    case 'stamina_feast':
      state.stamina += 60;
      break;
    case 'vip_perfume':
      state.rating = Math.min(100, state.rating + 10);
      state.orders[2] = generateOrder(state, 2, null, true);
      break;
    case 'ticket_bundle':
      state.tickets += 5;
      state.luck = Math.min(100, state.luck + 55);
      break;
    case 'rain_horn':
    case 'mystery_box': {
      const box = id === 'mystery_box',
        n = box ? 2 + Math.round(Math.random()) : 6;
      if (state.board.filter((t) => !t).length < n) return showToast('请先腾出 ' + n + ' 个空格');
      for (let i = 0; i < n; i++) {
        const chainId = pickLine(state.orders).reqs[0].chainId,
          level = box ? 4 + Math.floor(Math.random() * 4) : 2 + Math.floor(Math.random() * 3);
        state.board[state.board.indexOf(null)] = { uid: nextUid(), kind: 'item', chainId, level };
        markDiscovered(chainId, level);
      }
      if (box && Math.random() < 0.7) state.tickets++;
      break;
    }
    default:
      closeAllModals();
      activatePropTargeting(id);
      return;
  }
  state.propsBag[id]--;
  SFX.playWinStage();
  showToast('已使用 ' + products.find((p) => p.id === id).name);
}
const pic = (k) => '<img draggable="false" alt="" src="' + SPRITES[k] + '">';
const shopTabs = ['道具', '天赋', '装饰', '工坊', '蓝钻'],
  myTabs = ['背包', '成长', '成就', '图鉴', '存档'];
let handlers = [],
  details = [],
  sheet = '',
  detailIndex = -1;
function popup(title, html) {
  return (
    '<div class="veil"><section class="sheet"><header><b>' +
    title +
    '</b>' +
    button('关闭', () => {
      sheet = '';
      detailIndex = -1;
    }) +
    '</header>' +
    html +
    '</section></div>'
  );
}
function button(label, fn) {
  return '<button data-do="' + (handlers.push(fn) - 1) + '">' + label + '</button>';
}
function row(icon, name, desc, action = '') {
  if (['天赋', '道具', '背包', '装饰', '工坊'].includes(current)) {
    const info =
      '<div class="detail">' + pic(icon) + '<h3>' + name + '</h3><p>' + desc + '</p>' + action + '</div>';
    return (
      '<button class="merch" data-detail="' +
      (details.push(info) - 1) +
      '">' +
      pic(icon) +
      '<span>' +
      name +
      '</span><small>' +
      action
        .replace(/<[^>]+>/g, '')
        .replace(/^(\d+) (金币|钻石)$/, (_, n, unit) => pic(unit === '金币' ? 'ui_coin' : 'ui_gem') + n) +
      '</small></button>'
    );
  }
  return (
    '<article class="is-row">' +
    pic(icon) +
    '<div><strong>' +
    name +
    '</strong><small>' +
    desc +
    '</small></div>' +
    action +
    '</article>'
  );
}
function pay(c, d, fn) {
  if (state.coins < c || state.diamonds < d)
    return showToast(
      '余额不足，还差 ' + (state.coins < c ? c - state.coins + ' 金币' : d - state.diamonds + ' 钻石'),
    );
  state.coins -= c;
  state.diamonds -= d;
  fn();
  SFX.playDiamond();
}
function content() {
  const s = state;
  if (current === '蓝钻') return bluePanel();
  if (current === '手记') return storyCard();
  if (current === '家园') return gardenHTML();
  if (current === '许愿')
    return s.unlockedChains
      .map((id) =>
        row(
          'gen_' + id,
          D.CHAINS[id].name,
          '更换左侧订单',
          button('许愿', () => {
            s.orders[0] = generateOrder(s, 0, id);
            s.propsBag.wish--;
            closeAllModals();
          }),
        ),
      )
      .join('');
  if (current === '道具' || current === '背包') {
    const bag = current === '背包';
    return (
      '<div class="groups">' +
      ['全部', '经营', '合成', '农场', '伙伴', '票亭'].map((t) => button(t, () => (shopGroup = t))).join('') +
      '</div>' +
      (!['全部', '经营'].includes(shopGroup)
        ? ''
        : bag
          ? row(
              'skin_coral',
              '我的装扮',
              '更换棋盘和吧台装饰。',
              button('去装扮', () => page('装饰')),
            ) +
            row(
              'hud1',
              '保鲜仓库',
              '存入棋子，或把物品放回棋盘。',
              button('打开仓库', () => {
                closeAllModals();
                openWarehouseModal();
              }),
            )
          : row(
              'prop_time_hourglass',
              '延时沙漏',
              '立即延长今天的营业时间 3 分钟。',
              button('80 金币', () =>
                pay(80, 0, () => {
                  state.seconds += 180;
                  state.night = false;
                  showToast('营业时间 +3 分钟');
                }),
              ),
            ) +
            row(
              'ui_gem',
              '兑换钻石',
              '用 100 金币兑换 1 颗钻石。',
              button('100 金币', () => exchangeCoinsForDiamonds(1)),
            )) +
      (products
        .filter((p) => (shopGroup === '全部' || propGroup(p) === shopGroup) && (!bag || s.propsBag[p.id]))
        .map((p) => {
          const c = p.costCoins || 0,
            d = p.costGems || p.cost || 0;
          return row(
            p.icon || 'prop_' + p.id,
            p.name + (s.propsBag[p.id] ? ' ×' + s.propsBag[p.id] : ''),
            p.desc,
            bag
              ? button('使用', () => use(p.id))
              : button(c ? c + ' 金币' : d + ' 钻石', () =>
                  pay(c, d, () => {
                    give(p.id);
                    showToast('已放入背包 · ' + p.name);
                  }),
                ),
          );
        })
        .join('') || '<p>购买的道具会放在这里。</p>')
    );
  }
  if (current === '天赋') return talentPanel();
  if (current === '装饰')
    return [...D.BOARD_SKINS, ...D.COUNTER_ORNAMENTS]
      .map((t) => {
        const k = t.tipBonus ? 'orn' : 'skin',
          has = s.owned.includes(t.id);
        return row(
          t.icon,
          t.name,
          t.desc,
          s[k] === t.id
            ? '使用中'
            : button(has ? '换上' : t.cost + ' 金币', () =>
                pay(has ? 0 : t.cost, 0, () => {
                  if (!has) s.owned.push(t.id);
                  s[k] = t.id;
                }),
              ),
        );
      })
      .join('');
  if (current === '工坊')
    return D.CHAIN_ORDER.map((id) => {
      const ch = D.CHAINS[id],
        g = ch.generator,
        l = s.genLevels[id],
        has = s.unlockedChains.includes(id),
        m = cap(id),
        c = m === 10 ? 850 : 1600;
      return (
        row(
          'gen_' + id,
          g.name,
          has
            ? l + ' 星 · 上限 ' + m + ' 级'
            : '购买后放在棋盘空格。解锁第六个及以后的品类，每次赠送 2 个仓位。',
          !has
            ? button(g.unlockCost + ' 金币', () => unlockNewGenerator(id))
            : l < 3
              ? button('升星 ' + Math.round(g.upgradeBaseCost * l), () => upgradeGenerator(id))
              : '满星',
        ) +
        (has && m < 12
          ? row(
              id + '_' + (m + 1),
              ch.items[m].name,
              '永久解锁 ' + (m + 1) + ' 级合成',
              button(c + ' 金币', () => pay(c, 0, () => (s.caps[id] = m + 1))),
            )
          : '')
      );
    }).join('');
  if (current === '成长')
    return (
      '<p>好评 ' +
      s.rating +
      '%　·　' +
      (s.playerLv >= 3
        ? '贵宾基础概率 ' +
          Math.round(
            Math.min(1, D.getMysteryChanceByRating(s.rating) + (s.playerLv >= 6 ? 0.1 : 0) + bonus('vip')) *
              100,
          ) +
          '%'
        : '3 级开启神秘顾客') +
      '</p>' +
      '<p>Lv.' +
      s.playerLv +
      '　经验 ' +
      s.xp +
      ' / ' +
      (30 + (s.playerLv - 1) * 24) +
      '　连续好评 ' +
      s.streak +
      '</p>' +
      row(
        'ui_coin',
        '小费罐 · ' + s.tipJar,
        '累计 50 金币即可领取',
        button('领取', () => {
          if (s.tipJar < 50) return showToast('还差 ' + (50 - s.tipJar) + ' 金币');
          s.coins += s.tipJar;
          s.tipJar = 0;
          celebrate();
        }),
      ) +
      Array.from({ length: Math.max(10, Math.min(15, s.playerLv + 1)) }, (_, i) =>
        D.getLevelMilestone(i + 1 + Math.max(0, s.playerLv - 14)),
      )
        .map((m) =>
          row(
            'ui_crown_star',
            'Lv.' + m.lv + ' ' + m.title,
            m.unlockDesc +
              '<br>金币 ' +
              m.rewards.coins +
              ' · 体力 ' +
              m.rewards.stamina +
              ' · 钻石 ' +
              m.rewards.diamonds +
              ' · 票 ' +
              m.rewards.tickets,
            m.lv <= s.playerLv ? '已发放' : '',
          ),
        )
        .join('')
    );
  if (current === '成就') {
    const r = s.records;
    return (
      '<p>最高纪录 · 赶海 ' +
      (r.bubble || 0) +
      '　飞机 ' +
      (r.flight || 0) +
      ' 秒<br>三消 ' +
      (r.pets || 0) +
      ' 组　烤串 ' +
      (r.water || 0) +
      ' 连击</p>' +
      [
        ['赚取一万金币', s.earned >= 10000],
        ['合成十二级', Object.values(s.discovered).some((a) => a.includes(12))],
        ['飞行 180 秒', r.flight >= 180],
        ['赶海连续拾取 15 件', r.streak >= 15],
        ['一次触发五连消', r.cascade >= 5],
        ['接待三位贵宾', D.MYSTERY_CUSTOMERS.every((c) => s.regulars[c.id])],
        ['集齐一条合成线', Object.values(s.discovered).some((a) => a.length >= 12)],
        ['服务 10 位顾客', s.ordersDone >= 10],
        ['赶海满载 30 分', r.bubble >= 30],
      ]
        .map(([n, ok], i) =>
          row(
            'ui_crown_star',
            n,
            '奖励 3 钻石',
            s.badges.includes(i)
              ? '已领取'
              : ok
                ? button('领取', () => {
                    s.badges.push(i);
                    s.diamonds += 3;
                    celebrate();
                  })
                : '进行中',
          ),
        )
        .join('')
    );
  }
  if (current === '存档')
    return (
      '<section class="saves"><p>本机自动保存 · ' +
      (blocked ? '写入暂停' : '已启用') +
      '<br>换设备或更换网址前请导出进度。</p>' +
      button('导出存档', () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' }));
        a.download = '海滨集市-' + Date.now() + '.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      }) +
      button('导入存档', () => $('import-save').click()) +
      '<input hidden type=file id=import-save accept=".json">' +
      [
        [backup, '上一份'],
        [SAVE_KEY + '.original', '更新前'],
        [SAVE_KEY + '.restore', '导入前'],
      ]
        .map(([k, n]) => button('恢复' + n, () => restore(localStorage.getItem(k))))
        .join('') +
      button('游戏设置', () => page('设置')) +
      '</section>'
    );
  if (current === '设置') {
    const toggle = (title, on, fn) =>
      '<div class="option"><strong>' + title + '</strong>' + button(on ? '已开启' : '已关闭', fn) + '</div>';
    const range = (i, title) =>
      '<label class="volume">' +
      title +
      '<input type="range" min="0" max="100" data-volume="' +
      i +
      '" value="' +
      s.volume[i] +
      '"><output>' +
      s.volume[i] +
      '%</output></label>';
    return (
      '<div class="options"><h3>声音</h3>' +
      toggle('背景音乐', s.musicOn, () => (s.musicOn = !SFX.toggleBgm())) +
      range(0, '音乐音量') +
      toggle('操作音效', !s.soundOff, () => (s.soundOff = SFX.toggleMute())) +
      range(1, '音效音量') +
      range(2, '海浪声') +
      '<h3>画面与操作</h3>' +
      toggle('显示帧率', s.showFPS, () => {
        $('fps-pill').hidden = !(s.showFPS = !s.showFPS);
      }) +
      toggle('省电模式', s.eco, () => {
        s.eco = !s.eco;
        document.body.classList.toggle('eco', s.eco);
      }) +
      toggle('触感反馈', !s.noHaptics, () => (s.noHaptics = !s.noHaptics)) +
      '<div class="option"><strong>本地存档</strong>' +
      button('导入与备份', () => page('存档')) +
      '</div></div>'
    );
  }
  return '';
}
function page(name) {
  closeAllModals();
  sheet = '';
  detailIndex = -1;
  current = name;
  shopGroup = '全部';
  if (name === '图鉴') return openCodexModal();
  const shop = shopTabs.includes(name);
  const route = name === '家园' ? 1 : shop ? 3 : 4;
  const mask = $('modal-shop');
  mask.dataset.page = name;
  if (name === '设置' || name === '手记') {
    mask.className = 'modal-mask open';
    document.body.append(mask);
  } else enterScene('shop', route);

  $('shop-modal-body').scrollTop = 0;
  refreshPage();
}
function refreshPage() {
  if (!$('modal-shop').classList.contains('open')) return;
  const host = $('shop-modal-body'),
    top = host.scrollTop,
    shop = shopTabs.includes(current);
  handlers = [];
  details = [];
  $('shop-modal-title').innerHTML =
    (shop ? '集市' : current === '家园' ? '海滨家园' : current === '手记' ? '海岛手记' : '我的') +
    '<small>' +
    (current === '家园' ? '<span id="garden-energy">' + pic('ui_bolt') + state.stamina + '</span>' : '') +
    pic('ui_coin') +
    state.coins +
    pic('ui_gem') +
    state.diamonds +
    (shop || current === '背包' ? pic('azure0') + state.blue : '') +
    '</small>';
  if (current === '设置') $('shop-modal-title').textContent = '游戏设置';
  host.innerHTML =
    (['家园', '手记', '设置'].includes(current)
      ? ''
      : '<nav class="is-tabs">' +
        (shop ? shopTabs : myTabs).map((n) => button(n, () => page(n))).join('') +
        '</nav>') + content();
  if (details.length) {
    const grid = document.createElement('div');
    grid.className = 'merch-grid';
    host.querySelectorAll('.merch').forEach((b) => grid.append(b));
    host.append(grid);
    if (details[detailIndex]) host.insertAdjacentHTML('beforeend', popup('详情', details[detailIndex]));
    host.querySelectorAll('[data-detail]').forEach(
      (b) =>
        (b.onclick = () => {
          detailIndex = +b.dataset.detail;
          refreshPage();
        }),
    );
  }
  host.querySelectorAll('.veil').forEach(
    (v) =>
      (v.onclick = (e) => {
        if (e.target === v) {
          sheet = '';
          detailIndex = -1;
          refreshPage();
        }
      }),
  );
  host.querySelectorAll('[data-do]').forEach((b) => {
    b.classList.toggle('chosen', b.textContent === current);
    const fn = handlers[b.dataset.do];
    b.onclick = () => {
      const skill = b.closest('[data-skill]')?.dataset.skill;
      const before = rememberAction(b);
      detailIndex = -1;
      fn();
      saveState();
      renderAll();
      if (host.contains(b)) refreshPage();
      actionFeedback(before, host);
      if (skill && before?.diamonds > state.diamonds)
        spring(host.querySelector('[data-skill="' + skill + '"] > img'));
    };
  });
  host
    .querySelectorAll('.groups button')
    .forEach((b) => b.classList.toggle('current', b.textContent === shopGroup));
  const icons = {
    蓝钻: 'azure0',
    道具: 'prop_mystery_box',
    天赋: 'talent_order_gold',
    装饰: 'orn_mermaid',
    工坊: 'hud2',
    背包: 'ui_chest',
    成长: 'extra2',
    成就: 'ui_crown_star',
    图鉴: 'ui_book',
    存档: 'action8',
  };
  host.querySelectorAll(':scope > .is-tabs button').forEach((b) => {
    const name = b.textContent;
    b.innerHTML = pic(icons[name]) + '<span>' + name + '</span>';
    b.setAttribute('aria-current', name === current ? 'page' : 'false');
  });
  if (current === '家园') {
    gardenBind(host);
    saveState();
  }
  if (current === '存档') {
    $('import-save').onchange = async (e) => {
      if (e.target.files[0]) restore(await e.target.files[0].text());
    };
  }
  if (current === '设置') {
    host.querySelectorAll('.option button').forEach((b) => {
      if (b.textContent.startsWith('已')) {
        b.classList.add('switch');
        b.setAttribute('aria-pressed', String(b.textContent === '已开启'));
        b.setAttribute('aria-label', b.previousElementSibling.textContent);
      }
    });
    host.querySelectorAll('[data-volume]').forEach(
      (v) =>
        (v.oninput = () => {
          state.volume[v.dataset.volume] = +v.value;
          v.nextElementSibling.textContent = v.value + '%';
          SFX.volume(state.volume);
          saveState();
        }),
    );
  }
  host.scrollTop = top;
  $('modal-shop').classList.toggle('subwindow', !!host.querySelector('.veil'));
  if (current === '家园') $('modal-shop').dataset.area = state.garden.tab;
}
function islandHUD() {
  clocks();
  document.body.classList.toggle('quiet-touch', !!state.noHaptics);
  $('board-frame').dataset.skin = state.skin;
  $('nav').lastElementChild.classList.toggle(
    'notify',
    state.tipJar >= 50 || (state.ordersDone >= 10 && !state.badges.includes(7)),
  );
  const el = $('counter-ornament-spot');
  if (state.orn) {
    el.style.display = 'block';
    el.innerHTML = pic('orn_' + state.orn);
    el.onclick = () => showToast(D.COUNTER_ORNAMENTS.find((t) => t.id === state.orn).say);
  }
}
function markScene(index) {
  $('app-shell').dataset.scene = index;
  [...$('nav').children].forEach((b, i) => b.setAttribute('aria-current', i === index ? 'page' : 'false'));
}
function enterScene(id, index) {
  const scene = $('modal-' + id);
  scene.className = 'scene-page open';
  if (id === 'codex' || id === 'lottery') scene.querySelector('.close-x').textContent = '返回';
  $('nav').before(scene);
  markScene(index);
}
function setupIsland() {
  for (const k of ['yard', 'panel', 'board', 'dock', 'plank', 'meadowWide', 'petroom', 'loft'])
    document.documentElement.style.setProperty('--' + k, 'url("' + SPRITES[k] + '")');
  $('settings').innerHTML = pic('gear');
  $('settings').onclick = () => page('设置');
  $('fps-pill').hidden = !state.showFPS;
  $('day').onclick = () => page('手记');
  $('nav').innerHTML = ['小店', '家园', '游乐场', '商店', '我的']
    .map(
      (n, i) => '<button>' + pic(['extra6', 'extra7', 'extra8', 'ui_chest', 'ui_book'][i]) + n + '</button>',
    )
    .join('');
  [...$('nav').children].forEach(
    (b, i) =>
      (b.onclick = [
        closeAllModals,
        () => page('家园'),
        openArcadeModal,
        openDiamondShopModal,
        () => page('背包'),
      ][i]),
  );
  markScene(0);
  document.body.classList.toggle('eco', !!state.eco);
  document.body.classList.toggle('night', state.night);
  if (state.musicOn || state.soundOff) {
    const resume = () => {
      if (state.musicOn && SFX.isBgmMuted()) SFX.toggleBgm();
      if (state.soundOff && !SFX.isSfxMuted()) SFX.toggleMute();
    };
    window.addEventListener('pointerdown', resume, { capture: true, once: true });
  }
  SFX.volume(state.volume);
  let start = performance.now(),
    num = 0;
  function fps(t) {
    num++;
    if (t - start >= 1000) {
      $('fps-pill').textContent = Math.round((num * 1000) / (t - start)) + ' FPS';
      num = 0;
      start = t;
    }
    requestAnimationFrame(fps);
  }
  requestAnimationFrame(fps);
  setInterval(tick, 1000);
  window.addEventListener('pagehide', saveState);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveState();
  });
}
