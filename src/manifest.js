// The manifest is a live view of the board. Inventory changes only on
// explicit retrieval or delivery. A customer never claims a piece in advance.
const seatNames = ['快单', '常规单', '挑战单'];
function itemFits(tile, r) {
  return tile?.kind === 'item' && tile.chainId === r.chainId && tile.level === r.level;
}
function pullList(i, status) {
  const taken = new Set(),
    hits = [];
  if (i < 0) return hits;
  for (const [j, r] of state.orders[i].reqs.entries()) {
    if (status.reqMatches[j] !== -1) continue;
    const k = state.warehouse.findIndex(
      (t, k) => !taken.has(k) && t.chainId === r.chainId && t.level === r.level,
    );
    if (k >= 0) {
      taken.add(k);
      hits.push(k);
    }
  }
  return hits;
}
function pullForOrder(id) {
  const seat = state.orders.findIndex((o) => o.id === id);
  if (seat < 0 || state.orders[seat].id !== id || state.night) return;
  const list = pullList(seat, computeOrderMatches().orderStatuses[seat]);
  const empty = state.board.flatMap((t, i) => (!t ? [i] : []));
  if (!list.length) return showToast('仓库里没有缺的货');
  if (!empty.length) return showToast('先腾出一个棋盘空位');
  const pulled = list.slice(0, empty.length).sort((a, b) => b - a);
  for (const k of pulled) {
    const [t] = state.warehouse.splice(k, 1);
    state.board[empty.shift()] = {
      kind: 'item',
      uid: nextUid(),
      level: t.level,
      chainId: t.chainId,
      shiny: !!t.shiny,
      justSpawned: true,
    };
  }
  SFX.playPickup();
  showToast('取回 ' + pulled.length + ' 件商品');
  saveState();
  renderAll();
}
// Try each group, largest first. A single item cannot fulfil two tables.
function shipment(statuses = computeOrderMatches().orderStatuses) {
  if (state.night || state.coach || activeProp) return null;
  const ready = [0, 1, 2].filter((i) => !servingLocks[i] && statuses[i].allMet);
  if (ready.length < 2) return null;
  const p = SHIFT.peak(state);
  // Follow the visible relay,
  // and outside it let the conductor wait for the other tables.
  const route = p && SHIFT.peaks[p.i].seats;
  const rank = (i) =>
    route ? (route.indexOf(i) - (p.progress % 3) + 3) % 3 : state.orders[i].customerId === 'maestro' ? 3 : i;
  const order = ready.sort((a, b) => rank(a) - rank(b));
  for (const group of [order, [order[0], order[1]], [order[0], order[2]], [order[1], order[2]]]) {
    if (group.includes(undefined)) continue;
    const used = new Set();
    if (
      !group.every((i) =>
        state.orders[i].reqs.every((r) => {
          const k = state.board.findIndex((t, j) => !used.has(j) && itemFits(t, r));
          if (k < 0) return false;
          used.add(k);
          return true;
        }),
      )
    )
      continue;
    const xp = group.reduce((n, i) => n + D.orderXP(state.orders[i].reqs), 0);
    return {
      seats: group,
      ids: group.map((i) => state.orders[i].id),
      bonus: Math.min(60, Math.max(1, Math.round(xp * (group.length === 3 ? 0.2 : 0.1)))),
    };
  }
  return null;
}
function shipTogether(plan) {
  const current = shipment();
  if (
    !current ||
    !plan ||
    current.ids.length !== plan.ids.length ||
    current.ids.some((id, i) => id !== plan.ids[i])
  )
    return false;
  const before = state.ordersDone;
  for (const seat of current.seats) serveOrder(seat);
  if (state.ordersDone - before !== current.seats.length) return false;
  state.harbor.combined++;
  state.shift.batches = (state.shift.batches || 0) + 1;
  addXp(current.bonus);
  saveState();
  renderAll();
  showToast('拼送 ' + current.seats.length + ' 桌 · 经验再加 ' + current.bonus);
  return true;
}
function openManifest() {
  if (!state.night && !activeProp) page('配货');
}
function manifestPage() {
  const { orderStatuses } = computeOrderMatches();
  const plan = shipment(orderStatuses);
  const batch = plan
    ? '<div class="ship-now">' +
      button('拼送 ' + plan.seats.length + ' 桌 · 额外 ' + plan.bonus + ' 经验', () => {
        closeAllModals();
        if (!shipTogether(plan)) showToast('订单有变化，请重新确认');
      }) +
      '<small>送餐顺序　' +
      plan.seats.map((i) => seatNames[i]).join(' → ') +
      '</small></div>'
    : '<p class="dispatch-tip">拼送两桌经验 +10%，三桌 +20%，最多加 60 点</p>';
  return (
    '<section class="dispatch">' +
    batch +
    state.orders
      .map((o, i) => {
        const t = orderStatuses[i];
        const stored = pullList(i, t).length;
        const guest = requestTerms(state, o);
        return (
          '<article>' +
          '<header>' +
          pic('cust_' + o.customerId) +
          '<div><b>' +
          seatNames[i] +
          ' · ' +
          getCustomerCfg(o.customerId).name +
          '</b><small>' +
          timeText(Math.ceil(o.left)) +
          '　' +
          D.orderXP(o.reqs) +
          ' 经验' +
          (stored ? '　仓库有 ' + stored + ' 件' : '') +
          '</small></div>' +
          (servingLocks[i]
            ? '<small>换客中</small>'
            : t.allMet
              ? button('交付', () => {
                  if (o === state.orders[i]) {
                    closeAllModals();
                    serveOrder(i);
                  }
                })
              : '<small>缺 ' + t.reqMatches.filter((x) => x === -1).length + ' 件</small>') +
          '</header>' +
          (guest ? '<p>' + guest.text + '</p>' : '') +
          '<div class="cargo">' +
          o.reqs
            .map((r, j) =>
              button(
                pic(r.chainId + '_' + r.level) +
                  '<span>' +
                  D.CHAINS[r.chainId].items[r.level - 1].name +
                  ' · ' +
                  r.level +
                  '级</span><b>' +
                  (t.reqMatches[j] === -1 ? '找材料' : '已齐') +
                  '</b>',
                () => {
                  closeAllModals();
                  hintOrder(r.chainId, r.level, o);
                },
              ),
            )
            .join('') +
          '</div>' +
          (stored && !servingLocks[i]
            ? '<footer>' + button('从仓库取缺货 ×' + stored, () => pullForOrder(o.id)) + '</footer>'
            : '') +
          '</article>'
        );
      })
      .join('') +
    '</section>'
  );
}
function paintManifest(statuses) {
  const plan = shipment(statuses);
  const b = $('manifest-open');
  b.hidden = !!(state.night || state.coach || activeProp);
  if (b.hidden) return;
  b.textContent = plan ? '拼送 ×' + plan.seats.length : '配货';
  b.classList.toggle('can-ship', !!plan);
}
