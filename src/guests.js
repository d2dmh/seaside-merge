// One optional request at a time. A missed bonus never cancels the ordinary sale.
// These customers are scheduled separately from the ordinary and VIP pools.
const visitingGuests = [
  {
    id: 'swift',
    name: '快递员阿梭',
    short: '阿梭',
    face: 12,
    lv: 2,
    hello: ['船笛响了，我还差最后一份！', '跑完这趟，我就能歇一会儿。'],
    readySay: ['装好了吗？船在等我！'],
    thanks: ['赶上啦！我去码头了！', '一秒都没耽误！'],
    angry: ['慢一班船也得送到。'],
  },
  {
    id: 'coral',
    name: '收藏家绯钳',
    short: '绯钳',
    face: 13,
    lv: 4,
    hello: ['两件放一起，我才挑得准。', '左钳比一比，右钳掂一掂。'],
    readySay: ['容我再看一眼。'],
    thanks: ['就这件！另一件替我留着。', '好眼光，老板！'],
    angry: ['拍卖会快开场啦。'],
  },
  {
    id: 'maestro',
    name: '指挥家白浪',
    short: '白浪',
    face: 14,
    lv: 6,
    hello: ['先上两道，轮到我压轴。', '前奏，间奏，然后才是我！'],
    readySay: ['到我的拍子了吗？'],
    thanks: ['收尾漂亮！', '好，正好赶上彩排。'],
    angry: ['大家都在等我挥棒。'],
  },
];
for (const guest of visitingGuests) SPRITES['cust_' + guest.id] = SPRITES['face' + guest.face * 4];
function validRequest(o) {
  if (!visitingGuests.some((c) => c.id === o.customerId)) return o.requestLeft === undefined;
  return (
    Number.isInteger(o.requestLeft) &&
    o.requestLeft >= 0 &&
    o.requestLeft <= { swift: 24, coral: 0, maestro: 2 }[o.customerId]
  );
}
function offerRequest(s, o) {
  const d = s.shift;
  if (
    !d ||
    o.slotRole === 0 ||
    o.vip ||
    o.cruise ||
    s.night ||
    s.seconds < 25 ||
    d.manual < (d.nextRequestOrder ?? 6) ||
    s.openSeconds < (d.nextRequestTime ?? 0) ||
    s.orders.some((x) => x.requestLeft !== undefined)
  )
    return;
  const weight = o.reqs.reduce((sum, r) => sum + 2 ** (r.level - 1), 0);
  const eligible = visitingGuests.filter((c) => s.playerLv >= c.lv);
  if (!eligible.length) return;
  const n = d.invited || 0;
  const guest = eligible[(n + d.day - 1) % eligible.length];
  if (guest.id === 'swift' && weight > 96) return;
  if (guest.id === 'coral' && o.reqs.every((r) => r.level > 4)) return;
  o.customerId = guest.id;
  o.requestLeft =
    guest.id === 'swift' ? Math.min(24, 10 + Math.ceil(weight / 6)) : guest.id === 'maestro' ? 2 : 0;
  d.invited = n + 1;
  d.nextRequestTime = s.openSeconds + 35;
  d.nextRequestOrder = d.manual + 4;
}
function requestTerms(s, o) {
  if (o?.requestLeft == null) return null;
  const c = visitingGuests.find((x) => x.id === o.customerId);
  const reward = Math.min(125, 6 + Math.round(0.4 * o.coins));
  const n = o.requestLeft;
  if (c.id === 'swift')
    return {
      c,
      reward,
      met: n > 0,
      expired: n === 0,
      badge: n ? '赶船 ' + n + '秒' : '已误船',
      title: n ? n + ' 秒内交单' : '错过快船，仍可原价交付',
      text: n
        ? '还剩 ' + n + ' 秒！赶上船，多给你 ' + reward + ' 金。'
        : '船开了，我坐下一班。照常付你钱！',
    };
  if (c.id === 'coral') {
    const r = o.reqs.reduce((a, b) => (a.level <= b.level ? a : b));
    const same = (x) => x?.chainId === r.chainId && x.level === r.level;
    const have = s.board.filter((x) => x?.kind === 'item' && same(x)).length;
    const needed = o.reqs.filter(same).length + 1;
    const name = D.CHAINS[r.chainId].items[r.level - 1].name;
    return {
      c,
      reward,
      met: have >= needed,
      r,
      needed,
      badge: have >= needed ? '已成对' : '挑同款',
      title: '摆 ' + needed + ' 件' + name,
      text: '摆 ' + needed + ' 件' + name + '让我挑。多的你留着，我加 ' + reward + ' 金。',
    };
  }
  return {
    c,
    reward,
    met: !n,
    badge: '压轴 ' + (2 - n) + '/2',
    title: n ? '先给别桌交 ' + n + ' 单' : '轮到我压轴了',
    text: n
      ? '先给别桌送 ' + n + ' 单，我加 ' + reward + ' 金。'
      : '正好轮到我！加付 ' + reward + ' 金。',
  };
}
function requestSale(s, o, bonus) {
  for (const other of s.orders) {
    if (other !== o && other.customerId === 'maestro' && other.requestLeft > 0) other.requestLeft--;
  }
  if (!bonus) return;
  const d = s.shift;
  d.fulfilled = (d.fulfilled || 0) + 1;
  d.extraGold = (d.extraGold || 0) + bonus;
}
function currentRequest() {
  return requestTerms(
    state,
    state.orders.find((o) => o.requestLeft != null),
  );
}
// The same thresholds drive the cards, the simulation and the customer review.
function orderUrgency(o) {
  if (o.left < Math.ceil(o.patience * 0.35)) return 'late';
  const work = o.slotRole === 2 ? o.reqs.reduce((n, r) => n + 2 ** (r.level - 1), 0) : 0;
  const warning = Math.min(0.7, 0.5 + Math.max(0, work - 64) / 950);
  return o.left <= Math.ceil(o.patience * warning) ? 'soon' : 'normal';
}

// Tell the player what each regular is hurrying off to when patience turns orange.
const errands = {
  raccoon: '野餐垫都铺好了，就差我啦！',
  grandma: '孩子们快放学了，我还得去接人。',
  girl: '太阳要落山了，得赶上合照！',
  surfer: '下一波浪就要来了！',
  lady: '客人都到齐了，等我开席。',
  captain: '水手们在码头等我装船！',
  chef: '后厨还等着我回去出菜。',
  kid: '游船在叫我的名字啦！',
  post: '船快开了，还有两封信要送！',
  keeper: '我要赶回去换灯芯了！',
  green: '苗圃的小苗都等着喝水呢。',
  jazz: '乐手们已经在数拍了！',
  bun: '还得赶回去看炉火！',
  owl: '该去码头接班了。',
  cyclops: '赶集的摊子还得我去收！',
  jelly: '船队在等我回去引路。',
  unicorn: '还得赶回糖坊收糖！',
  moss: '我要赶在涨潮前回石阶！',
  imp: '雷雨要来啦，得去收雷声！',
  mystery_king: '拍卖会快开场了！',
  mystery_mermaid: '潮水快退了，得赶回深海。',
  mystery_pirate: '这阵顺风错过就可惜了！',
};
const routes = {
  raccoon: '去野餐',
  grandma: '接孩子',
  girl: '赶合照',
  surfer: '追浪',
  lady: '开席',
  captain: '装船',
  chef: '回后厨',
  kid: '赶游船',
  post: '送信',
  keeper: '换灯芯',
  green: '浇苗',
  jazz: '赶演出',
  bun: '看炉火',
  owl: '接班',
  cyclops: '收摊',
  jelly: '引航',
  unicorn: '煮糖',
  moss: '赶潮',
  imp: '追雷雨',
};
function errandLine(o) {
  return errands[o.customerId] || getCustomerCfg(o.customerId).angry?.[0];
}
