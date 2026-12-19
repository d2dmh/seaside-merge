// Buildings on the original 2:3 illustration. Anchors include space for the signs.
const berths = [
  [24, 84],
  [76, 65],
  [24, 51],
  [77, 36],
  [46, 20],
];
function routeAction(s, task) {
  if (!task) return null;
  if (task.key === 'goods') {
    const id = needsDebut(s);
    if (id)
      return {
        title: '卖出' + D.CHAINS[id].name,
        tip: '亲手卖出一份' + D.CHAINS[id].name,
        go: () => {
          if (!s.orders.some((o) => o.reqs.some((r) => r.chainId === id))) s.welcomeChain = id;
          closeAllModals();
          saveState();
          showToast('下一单试试' + D.CHAINS[id].name);
        },
      };
    return { title: '去工坊', tip: '去工坊添新品', go: () => page('工坊') };
  }
  if (task.key === 'lamps')
    return {
      title: s.night ? '回家园' : '看目标',
      tip: '完成主目标，过夜点灯',
      go: () => (s.night ? returnHome() : page('手记')),
    };
  const stocked = s.garden?.stock.some((n) => n > 0) || s.harbor.box;
  return {
    title: packDay(s) && stocked ? '去备餐' : '去农场',
    tip: '带餐开店、吃料理或收珍珠都算供货',
    go: packDay(s) && stocked ? toCottage : toFarm,
  };
}
function openRoute(intro = false) {
  closeAllModals();
  const root = $('modal-route');
  root.hidden = false;
  enterScene('route', 9);
  let selected = portIndex(state);
  function enter() {
    state.harbor.introduced = true;
    saveState();
    if (state.night) returnHome();
    else closeAllModals();
  }
  function draw() {
    const s = state,
      currentPort = portIndex(s);
    const active = ports[currentPort],
      port = ports[selected];
    const next = ports[currentPort + 1];
    const future = selected > currentPort;
    const target = future ? port : next;
    const showing = currentPort === selected;
    const tasks = portTasks(s, target);
    const todo = tasks.find((t) => t.now < t.goal);
    const action = routeAction(s, todo);
    const fee = D.shopFee(s.playerLv, s.quotedLevel);
    const costXP = D.xpGoal(s.playerLv);
    const ready = shopReady(s);
    const service = gate(s)?.key === 'served' ? gate(s) : null;
    const newbie = intro && s.day === 1 && !s.ordersDone && s.awaitOpening;
    const title = showing ? active.name : port.name;
    const note =
      showing && service
        ? '本级交单 ' + service.now + '/' + service.goal + '　挑战单抵 3 单'
        : showing && !newbie && action && gate(s)
          ? action.tip
          : '';
    root.innerHTML = `<div class="route-world" style="--coast:url('${SPRITES['harbor-route']}')">
      <div class="route-chart"><header><h1>海滨假日集市</h1></header>
        ${ports
          .map(
            (
              p,
              i,
            ) => `<button class="port ${i === currentPort ? 'here' : i < currentPort ? 'done' : 'future'}" data-port="${i}" aria-pressed="${i === selected}" style="--x:${berths[i][0]}%;--y:${berths[i][1]}%">
        <span>${i === currentPort ? '<i>◆</i>' : i < currentPort ? '✓ ' : ''}${p.name}${i > currentPort ? '<small>Lv.' + p.level + '</small>' : ''}</span></button>`,
          )
          .join('')}
        <button id="go-explore">海岛漫步 ›</button>
        <button id="route-album" class="route-lamps ${hasAlbumPrize(s) ? 'ready' : ''}">${pic('ui_book')}<span><b>${hasAlbumPrize(s) ? '开宝箱' : '纪念册'} ${s.album.found.length}/12</b><small>灯塔 ${s.lights}/8</small></span></button>
      </div>
      <section class="port-desk"><div class="port-sheet">
        <header><div><small>第 ${s.day} 天　·　${future ? '第 ' + (selected + 1) + ' 站' : showing ? '当前店铺' : '已到达'}</small>
          <h2>${title}<em>Lv.${showing ? s.playerLv : port.level}</em></h2></div>
          <button id="route-grow">${pic('ui_coin')} ${s.coins} <span>成长 ›</span></button></header>
        <div class="route-xp"><span style="width:${Math.min(100, (s.xp / costXP) * 100)}%"></span><b>经验 ${s.xp} / ${costXP}</b></div>
        ${note ? '<p>' + note + '</p>' : ''}
        ${!showing && !future ? '' : `<div class="route-goals"><small>${target ? 'Lv.' + target.level + ' ' + target.name : '纪念店景'}</small>${tasks.map((t) => `<button data-task="${t.key}" class="${t.now >= t.goal ? 'met' : ''}">${t.label}<b>${t.now >= t.goal ? '✓' : t.now + '/' + t.goal}</b></button>`).join('')}</div>`}
        <footer>
          ${!showing ? '<button id="route-current">当前站点</button>' : ready ? '<button class="expand" id="route-upgrade">' + fee + ' 金币升级</button>' : action && !newbie ? '<button id="route-task">' + action.title + ' ›</button>' : '<span class="next-fee">升至 Lv.' + (s.playerLv + 1) + '<b>' + pic('ui_coin') + ' ' + fee + '</b></span>'}
          <button id="route-enter">${s.night ? '回家园' : newbie ? '开始摆摊' : s.awaitOpening ? '进店准备' : '继续营业'} ›</button>
        </footer>
      </div></section></div>`;
    root.querySelectorAll('[data-port]').forEach(
      (b) =>
        (b.onclick = () => {
          selected = +b.dataset.port;
          SFX.playTap();
          draw();
        }),
    );
    const leave = (fn) => () => {
      state.harbor.introduced = true;
      saveState();
      fn();
    };
    root.querySelectorAll('[data-task]').forEach(
      (b) =>
        (b.onclick = leave(() => {
          const item = tasks.find((t) => t.key === b.dataset.task);
          if (item.now >= item.goal) {
            if (item.key === 'goods')
              showToast('已交付 · ' + s.harbor.sold.map((id) => D.CHAINS[id].name).join('、'));
            else showToast('已经完成 · ' + item.label);
            return;
          }
          const link = routeAction(s, item);
          link.go();
        })),
    );
    $('route-enter').onclick = enter;
    $('go-explore').onclick = leave(openExplore);
    $('route-album').onclick = leave(() => page('纪念册'));
    $('route-grow').onclick = leave(() => page('成长'));
    if ($('route-task')) $('route-task').onclick = leave(action.go);
    if ($('route-current'))
      $('route-current').onclick = () => {
        selected = currentPort;
        draw();
      };
    if ($('route-upgrade'))
      $('route-upgrade').onclick = () => {
        if (!shopReady(s)) return draw();
        upgradeShop();
        s.harbor.introduced = true;
        saveState();
        renderAll();
        selected = portIndex(s);
        draw();
        if (selected !== currentPort) celebrate();
      };
  }
  draw();
}
function morningBrief(s) {
  const ripe = readySupplies().find((c) => c.tab === 1);
  const [a, b] = SHIFT.goals(s.shift);
  return (
    '<div class="dawn-brief"><b>' +
    ports[portIndex(s)].name +
    '</b><p>' +
    a.label +
    ' ' +
    a.goal +
    '　·　' +
    b.label +
    ' ' +
    b.goal +
    '</p>' +
    (s.shift.rushGoal > 4 && b.key !== 'rush'
      ? '<small>冲 S 需接力 ' + s.shift.rushGoal + ' 单</small>'
      : '') +
    (ripe ? button('农场收获 ×' + ripe.count, toFarm) : '') +
    packLink(s.garden) +
    button('回小店', closeAllModals) +
    '</div>'
  );
}
