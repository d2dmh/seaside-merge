// Included inside the game closure by build.py. SHIFT owns the daily rules.
const shopfronts = [
  { id: 'cafe', name: '海风小摊', lv: 1 },
  { id: 'cafe-terrace', name: '晴湾露台', lv: 5 },
  { id: 'cafe-bakery', name: '丰收街坊', lv: 10 },
  { id: 'cafe-marina', name: '金霞海湾', lv: 15 },
  { id: 'cafe-beacon', name: '灯塔港', lv: 20 },
  { id: 'cafe-hotspring', name: '星霞温泉湾', spot: 'cafe-hotspring', spotGo: 'spring', spotHint: '前往海岛 · 星霞温泉泡汤解锁' },
  { id: 'cafe-nightmarket', name: '灯塔星夜市', spot: 'cafe-nightmarket', spotGo: 'market', spotHint: '前往海岛 · 灯塔夜市放飞许愿灯解锁' },
  { id: 'lighthouse-sea', name: '灯塔群岛', lights: 8 },
  { id: 'cafe-festival', name: '星灯庆典', album: true },
];
function viewUnlocked(v) {
  if (v.spot) return !!state.harbor?.spots?.unlocked?.includes(v.spot);
  if (v.album) return !!state.album?.claimed.includes(3);
  return v.lights ? state.lights >= v.lights : state.playerLv >= v.lv;
}
function currentView() {
  return (
    shopfronts.find((v) => v.id === state.shopView && viewUnlocked(v)) ||
    shopfronts.filter((v) => v.lv && viewUnlocked(v)).slice(-1)[0] ||
    shopfronts[0]
  );
}
function applyShopView() {
  const stage = $('cafe-header-scene');
  const view = currentView();
  if (stage.dataset.vista !== view.id) {
    stage.style.backgroundImage = 'url("' + (ART.getSrc(view.id) || ART.getSrc('cafe')) + '")';
    stage.dataset.vista = view.id;
  }
  const phase = state.night
    ? 'night'
    : state.openSeconds >= 330
      ? 'sunset'
      : state.openSeconds >= 120
        ? 'noon'
        : 'morning';
  if (stage.dataset.phase !== phase) stage.dataset.phase = phase;
}
function viewShopfronts() {
  const active = currentView();
  return (
    '<div class="vista-options"><span>当前 · ' +
    active.name +
    '</span>' +
    (state.shopView
      ? button('恢复自动换景', () => {
          delete state.shopView;
        })
      : '<small>随店铺升级换景</small>') +
    '</div>' +
    '<div class="vista-list">' +
    shopfronts
      .map((v) => {
        const has = viewUnlocked(v),
          chosen = state.shopView === v.id;
        const hint = v.spot
          ? v.spotHint
          : v.album
            ? '纪念册全收集 · ' + state.album.found.length + '/12'
            : v.lights
              ? '完成 8 天主目标 · ' + state.lights + '/8'
              : v.lv + ' 级店铺开放';
        return (
          '<article class="vista-card">' +
          pic(v.id) +
          '<div><section><b>' +
          v.name +
          '</b><small>' +
          (has ? (v.spot ? '海岛秘境限定 · 已开放' : v.album ? '全收藏限定' : v.lights ? '灯塔纪念景色' : 'Lv.' + v.lv + ' · 已开放') : hint) +
          '</small></section>' +
          (!has
            ? v.spot
              ? button('去看看', () => openIslandSpot(v.spotGo))
              : v.album
                ? button('看纪念册', () => page('纪念册'))
                : '<span>未开放</span>'
            : chosen
              ? '<span>使用中</span>'
              : button('换上', () => {
                  if (!viewUnlocked(v)) return;
                  state.shopView = v.id;
                  closeAllModals();
                  SFX.cue('upgrade');
                  showToast('已换上' + v.name);
                })) +
          '</div></article>'
        );
      })
      .join('') +
    '</div>'
  );
}
function bindShift() {
  SHIFT.forecast(state);
  saveState();
  $('shift-toggle').onclick = () => page('手记');
  $('skip-coach').onclick = () => {
    state.coach = null;
    saveState();
    renderAll();
  };
}
let shiftMarks = [];
function coachingStep() {
  const c = state.coach,
    ready = document.querySelector('.order-card .serve-btn[data-serve-idx]');
  const source = state.board.findIndex((t) => t?.kind === 'generator');
  const gen = getCellEl(source);
  const actions = Number(c.made) + Number(c.merged) + Number(c.served);
  const step = { icon: 'ui_book', mode: 'guide', progress: actions + 1 + ' / 3', ratio: actions / 3 };
  if (!c.made && state.stamina) return { ...step, title: '点珊瑚捡贝壳', marks: [gen] };
  if (!c.merged) {
    const first = state.board.findIndex(
      (t, i) => t?.kind === 'item' && state.board.some((other, j) => i !== j && canMerge(t, other)),
    );
    if (first >= 0) {
      const other = state.board.findIndex((t, i) => i !== first && canMerge(t, state.board[first]));
      return { ...step, title: '双击贝壳合成', marks: [getCellEl(first), getCellEl(other)] };
    }
  }
  if (!c.served && ready) return { ...step, title: '点「交付」', marks: [ready] };
  if (!state.stamina) return { ...step, title: '去游乐场补体力', marks: [$('pill-stamina')] };
  return { ...step, title: '再捡几枚贝壳', marks: [gen] };
}
function shiftMessage() {
  if (state.night)
    return {
      icon: 'ui_book',
      mode: 'closed',
      title: '今日账单',
      progress: SHIFT.report(state).grade,
      ratio: 1,
    };
  if (state.coach) return coachingStep();
  const p = SHIFT.peak(state);
  if (p)
    return {
      icon: 'extra2',
      mode: 'rush',
      title: p.name.slice(0, 2) + ' · ' + p.lane + ' +' + p.coins,
      progress: Math.max(0, (state.shift.rushGoal || 4) - state.shift.rush[0] - state.shift.rush[1])
        ? state.shift.rush[0] +
          state.shift.rush[1] +
          '/' +
          (state.shift.rushGoal || 4) +
          ' · ' +
          p.left +
          '秒'
        : '加赏 · ' + p.left + '秒',
      ratio: p.left / SHIFT.duration(state.shift),
      slot: p.slot,
    };
  const request = currentRequest();
  if (request && !request.expired && activeProp !== 'royal_bell') {
    return {
      icon: 'cust_' + request.c.id,
      mode: 'guest',
      title: request.c.short + ' · ' + request.title,
      progress: '+' + request.reward + ' 金',
      ratio: request.met ? 1 : 0,
    };
  }
  const [a, b] = SHIFT.goals(state.shift);
  const r = state.shift.rush[0] + state.shift.rush[1];
  const needed = state.shift.rushGoal || 4;
  if (a.met && b.met && needed > 4 && r < needed) {
    const next = SHIFT.nextRush(state);
    return {
      mode: 'next',
      title: next
        ? '冲 S · ' + next.name + ' ' + timeText(next.start - state.openSeconds) + ' 后'
        : '接力结束',
      progress: r + '/' + needed,
      ratio: r / needed,
      icon: 'sailboat',
    };
  }
  if (a.met && b.met) {
    const upcoming = SHIFT.peaks.find((x) => x.start > state.openSeconds);
    return {
      icon: 'ui_crown_star',
      mode: 'done',
      title: upcoming ? upcoming.name : '今日目标完成',
      progress: upcoming
        ? timeText(upcoming.start - state.openSeconds)
        : '+' + (a.reward + b.reward) + ' 金币',
      ratio: 1,
    };
  }
  const next = SHIFT.peaks.find((x) => x.start > state.openSeconds);
  if (
    a.met &&
    b.key === 'rush' &&
    next &&
    b.done + SHIFT.waveLimit(state.shift) * SHIFT.peaks.filter((x) => x.start > state.openSeconds).length >=
      b.goal
  ) {
    return {
      icon: 'sailboat',
      mode: 'next',
      title: next.name + ' · 接力 ' + b.done + '/' + b.goal,
      progress: timeText(next.start - state.openSeconds) + ' 后',
      ratio: state.openSeconds / next.start,
    };
  }
  if (a.met && b.key === 'rush') {
    return {
      icon: 'sailboat',
      mode: 'done',
      title: next ? '加赛未达标 · 落日仍有奖金' : '今日接力结束',
      progress: b.done + '/' + b.goal,
      ratio: b.done / b.goal,
    };
  }
  const task = a.met ? b : a;
  return {
    icon: a.met ? 'ui_crown_star' : 'ui_book',
    mode: 'target',
    title: (a.met ? '加赛 · ' : '今日 · ') + task.label,
    progress: task.done + '/' + task.goal,
    ratio: task.done / task.goal,
  };
}
function timeText(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
function paintShift() {
  applyShopView();
  const bar = $('shift-bar'),
    ui = shiftMessage(),
    marks = ui.marks || [];
  if (bar.dataset.mode !== ui.mode || bar.dataset.icon !== ui.icon) {
    bar.dataset.icon = ui.icon;
    bar.dataset.mode = ui.mode;
    $('shift-icon').src = ART.getSrc(ui.icon);
    $('skip-coach').hidden = ui.mode !== 'guide';
  }
  if ($('shift-title').textContent !== ui.title) $('shift-title').textContent = ui.title;
  if ($('shift-progress').textContent !== ui.progress) $('shift-progress').textContent = ui.progress;
  const pct = Math.min(100, Math.round(100 * ui.ratio)) + '%';
  if (bar.style.getPropertyValue('--filled') !== pct) bar.style.setProperty('--filled', pct);
  for (const el of shiftMarks) if (!marks.includes(el)) el?.classList.remove('coach-mark');
  for (const el of marks) el?.classList.add('coach-mark');
  shiftMarks = marks;
  [...$('customer-bar').children].forEach((el, i) => el.classList.toggle('rush-seat', i === ui.slot));
}
function returnHome() {
  arranging = null;
  if (state.garden) state.garden.tab = 0;
  page('家园');
}
function nightReceipt() {
  const r = SHIFT.report(state);
  const details = r.partial ? '更新后 ' + r.total + ' 单' : r.total + ' 单 · 营业额 ' + r.revenue;
  return (
    '<aside class="night-receipt">' +
    button(
      '<strong>' +
        r.grade +
        '</strong><span><b>第 ' +
        state.day +
        ' 天已打烊 · 奖金 +' +
        r.reward +
        '</b><small>' +
        details +
        '</small></span><em>看账单 ›</em>',
      () => page('手记'),
    ) +
    '</aside>'
  );
}
function closeTradingDay() {
  if (state.night) return returnHome();
  state.coach = null;
  state.night = true;
  state.shift.closeCoins = state.coins;
  saveState();
  renderAll();
  returnHome();
}
const signed = (n) => (n > 0 ? '+' : '') + n;
function journalPage() {
  const s = state,
    r = SHIFT.report(s);
  const selection = sheet === '故事' ? '故事' : sheet === '往日' ? '往日' : '今日';
  const nav =
    '<nav class="ledger-nav">' +
    [
      ['今日', s.night ? '打烊结算' : '今日营业'],
      ['故事', '海岛故事'],
      ['往日', '往日账单'],
    ]
      .map(
        ([id, name]) =>
          '<div class="' +
          (selection === id ? 'selected' : '') +
          '">' +
          button(name, () => {
            sheet = id;
            $('shop-modal-body').scrollTop = 0;
          }) +
          '</div>',
      )
      .join('') +
    '</nav>';
  if (selection === '故事') return nav + storyCard();
  if (selection === '往日') {
    return (
      nav +
      '<section class="ledger-history">' +
      (s.reports
        .map(
          (x) =>
            '<article><strong>' +
            x.grade +
            '</strong><section><b>第 ' +
            x.day +
            ' 天 · ' +
            (x.total + (x.priorOrders || 0)) +
            ' 单</b><small>' +
            (x.partial ? '仅统计更新后 · ' : '') +
            '营业额 ' +
            x.revenue +
            ' · 流失 ' +
            x.lost +
            ' 位 · 好评 ' +
            x.positive +
            '%</small></section><em>+' +
            x.reward +
            ' 金</em></article>',
        )
        .join('') || '<p>还没有账单</p>') +
      '<small>保留最近 7 天的结算记录</small></section>'
    );
  }
  const guest = s.night ? null : currentRequest();
  const request = guest
    ? '<section class="request-note">' +
      pic('cust_' + guest.c.id) +
      '<div><b>' +
      guest.c.name +
      ' · ' +
      guest.badge +
      '</b><p>“' +
      guest.text +
      '”</p><small>照常交单也行。免单和替交无加赏。</small></div></section>'
    : '';
  const forecast = SHIFT.weather[SHIFT.forecast(s)] || '晴';
  const goalRow = (task, label) =>
    '<li class="' +
    (task.met ? 'fulfilled' : '') +
    '"><span>' +
    label +
    '</span><b>' +
    task.label +
    '</b><em>' +
    task.done +
    ' / ' +
    task.goal +
    '</em><strong>' +
    pic('ui_coin') +
    '+' +
    task.reward +
    '</strong></li>';
  const lines = [
    ['营业额', r.revenue],
    ['金币净变化', signed(r.delta)],
    ['完成订单', r.total + ' 单'],
    ['流失顾客', r.lost + ' 位'],
    ['好评率', r.positive + '%'],
    ['连续好评', r.best + ' 单'],
  ];
  const metric = ([name, value]) => '<div><small>' + name + '</small><b>' + value + '</b></div>';
  const lamps = Math.min(8, s.lights + Number(r.main.met));
  const extra = s.night ? '结算时到账' : '预计奖金';
  const phase = s.night ? '今日评级' : '当前评级';
  const ungraded = (!s.night || r.partial) && !r.total && !r.lost;
  return (
    nav +
    '<section class="journal daily-ledger">' +
    request +
    '<header style="background-image:linear-gradient(90deg,#093e4bc9,#07375522),url(' +
    ART.getSrc(currentView().id) +
    ')">' +
    '<div><small>第 ' +
    s.day +
    ' 天　·　' +
    (s.night ? '已打烊' : s.awaitOpening ? '开店准备' : '剩余 ' + timeText(s.seconds)) +
    '</small><h3>' +
    currentView().name +
    '</h3></div>' +
    '<div class="ledger-grade"><small>' +
    phase +
    '</small><b>' +
    (ungraded ? '—' : r.grade) +
    '</b></div></header>' +
    (r.partial
      ? '<div class="ledger-fine">更新前已完成 ' + r.priorOrders + ' 单。只计更新后的数据。</div>'
      : '') +
    '<div class="ledger-totals">' +
    lines.map(metric).join('') +
    '</div>' +
    '<ul class="ledger-goals">' +
    goalRow(r.main, '主目标') +
    goalRow(r.bonus, '加赛') +
    '</ul>' +
    '<div class="ledger-bonus"><span>高峰接力 ' +
    r.rush +
    (r.rushGoal ? ' / ' + r.rushGoal + ' 单' : ' 单') +
    ' · 已赚 ' +
    r.tips +
    ' 金</span><b>' +
    extra +
    ' +' +
    r.reward +
    ' 金</b></div>' +
    (r.rushGoal > 4
      ? '<div class="ledger-guest">' +
        (r.rush >= r.rushGoal
          ? '✓ 冲 S 接力已完成'
          : (s.night || s.openSeconds >= 330 + SHIFT.duration(s.shift) ? '接力结束 · 差 ' : '冲 S 还差 ') +
            (r.rushGoal - r.rush) +
            ' 单') +
        ' · 每波至多 ' +
        SHIFT.waveLimit(s.shift) +
        ' 单</div>'
      : '') +
    (s.shift.breakfast
      ? '<div class="ledger-guest">' +
        packs[s.shift.breakfast].label +
        ' · ' +
        packs[s.shift.breakfast].effect +
        '</div>'
      : '') +
    (s.shift.batches || r.rescues
      ? '<div class="ledger-guest">拼送 ' +
        (s.shift.batches || 0) +
        ' 次 · 邻桌多等 ' +
        r.rescues +
        ' 次</div>'
      : '') +
    (r.fulfilled
      ? '<div class="ledger-guest">满足特别要求 ' +
        r.fulfilled +
        ' 次 · 额外赚到 ' +
        r.extraGold +
        ' 金</div>'
      : '') +
    '<div class="ledger-lights"><div><b>灯塔修复　' +
    lamps +
    '/8</b><small>' +
    (s.lights >= 8 ? '已解锁灯塔群岛' : r.main.met ? '睡醒点亮一盏灯' : '完成主目标点灯') +
    '</small></div>' +
    '<div class="light-steps">' +
    Array.from(
      { length: 8 },
      (_, i) => '<i class="' + (i < s.lights ? 'lit' : i < lamps ? 'pending' : '') + '"></i>',
    ).join('') +
    '</div></div>' +
    '<div class="ledger-weather">' +
    pic('sailboat') +
    '明日 · ' +
    forecast +
    '</div>' +
    (s.awaitOpening && s.day > 1 ? morningBrief(s) : '') +
    (s.awaitOpening && s.day > 1
      ? ''
      : sheet === '确认打烊'
        ? '<div class="early-close">提前打烊？订单会保留。<div class="ledger-acts">' +
          button('确定打烊', closeTradingDay) +
          button('取消', () => {
            sheet = '';
          }) +
          '</div></div>'
        : '<div class="ledger-acts">' +
          (s.night
            ? button('回家园', returnHome)
            : button('继续营业', closeAllModals) +
              (s.openSeconds >= 240
                ? button('提前打烊', () => {
                    sheet = '确认打烊';
                  })
                : '')) +
          '</div>') +
    '<details class="ledger-help"><summary>评分与延时</summary>' +
    '<div>午市 2:00，落日 5:30。跟着金框交单，每波 ' +
    SHIFT.duration(s.shift) +
    ' 秒，最多 ' +
    SHIFT.waveLimit(s.shift) +
    ' 单。第四单起加赏减半。</div>' +
    '<div>主目标完成一半得 B，完成得 A。再完成加赛和当天的接力要求，好评率达到 85% 得 S。</div>' +
    '<div>8 分起算好评，流失也计入总人数。亲手交出 9 分以上的订单，最急的邻桌多等 8 秒，每桌限一次。</div>' +
    '<div>奖金过夜到账。延时不增加高峰。</div>' +
    extendOffer(true) +
    '</details></section>'
  );
}
