// Persistent expansion requirements. Only the transition into a new port
// checks these, so existing stores never lose a level or an unlocked district.
const ports = [
  { name: '海风小摊', level: 1, line: '在栈桥摆好小摊，迎接第一位客人。' },
  { name: '晴湾露台', level: 5, goods: 2, lamps: 1, line: '从一张小桌，到能接待船客的露台。' },
  { name: '丰收街坊', level: 10, goods: 3, lamps: 2, supply: 1, line: '让农场给店里供货，开出自己的厨房。' },
  { name: '金霞海湾', level: 15, goods: 4, lamps: 4, supply: 2, line: '开到码头，接游轮客，去珍珠湾育贝。' },
  { name: '灯塔港', level: 20, goods: 5, lamps: 6, supply: 4, line: '点亮八盏灯，换上灯塔群岛纪念店景。' },
];
function setUpHarbor(s, existing) {
  if (!s.harbor) {
    const credit = existing && s.ordersDone > 0;
    s.harbor = {
      sold: credit ? [...new Set(s.unlockedChains)] : [],
      supplied: 0,
      combined: 0,
      served: existing ? serviceTarget(s.playerLv) : 0,
      introduced: false,
    };
  }
  delete s.harbor.pin;
  s.harbor.served ??= serviceTarget(s.playerLv);
}
function validHarbor(s) {
  const h = s.harbor;
  if (h === undefined) return true;
  if (
    !h ||
    !Array.isArray(h.sold) ||
    new Set(h.sold).size !== h.sold.length ||
    h.sold.some((id) => !D.CHAIN_ORDER.includes(id) || !s.unlockedChains.includes(id)) ||
    ![h.supplied, h.combined, h.served ?? 0].every((x) => Number.isSafeInteger(x) && x >= 0) ||
    typeof h.introduced !== 'boolean'
  )
    return false;
  const b = h.box;
  return (
    b === undefined ||
    (b &&
      !!s.garden &&
      [s.day, s.day + 1].includes(b.day) &&
      (b.day !== s.day || (s.awaitOpening && !s.shift?.breakfast)) &&
      ['tea', 'basket'].includes(b.kind) &&
      Number.isInteger(b.crop) &&
      b.crop >= 0 &&
      b.crop < GARDEN_CROPS.length)
  );
}
function portIndex(s) {
  return ports.filter((p) => s.playerLv >= p.level).length - 1;
}
function portTasks(s, port = ports[portIndex(s) + 1]) {
  if (!port) return [{ key: 'lamps', label: '灯塔修复', now: s.lights, goal: 8 }];
  if (port.level <= 1) return [];
  const list = [
    { key: 'goods', label: '卖出品类', now: s.harbor.sold.length, goal: port.goods },
    { key: 'lamps', label: '点亮灯塔', now: s.lights, goal: port.lamps },
  ];
  if (port.supply) list.push({ key: 'supply', label: '家园供货', now: s.harbor.supplied, goal: port.supply });
  return list;
}
function serviceTarget(level) {
  return level < 5 ? 0 : level < 10 ? 6 : level < 20 ? 10 : 14;
}
function gate(s) {
  const port = ports.find((p) => p.level === s.playerLv + 1);
  const milestone = port && portTasks(s, port).find((task) => task.now < task.goal);
  const target = serviceTarget(s.playerLv);
  return (
    milestone ||
    (s.harbor.served < target
      ? { label: '本级交单', key: 'served', now: s.harbor.served, goal: target }
      : null)
  );
}
function shopReady(s) {
  return s.xp >= D.xpGoal(s.playerLv) && s.coins >= D.shopFee(s.playerLv, s.quotedLevel) && !gate(s);
}
function recordGoods(s, o) {
  if (!s.harbor) return;
  s.harbor.served += o.slotRole === 2 ? 3 : 1;
  for (const r of o.reqs)
    if (s.unlockedChains.includes(r.chainId) && !s.harbor.sold.includes(r.chainId))
      s.harbor.sold.push(r.chainId);
}
function needsDebut(s) {
  return s.unlockedChains.find((id) => !s.harbor.sold.includes(id));
}
function homeSupply(s) {
  s.harbor.supplied++;
}
// A crop is set aside explicitly, at most once. Switching or cancelling a
// reservation restores the same crop. The delivery counts when the shop opens.
const packs = {
  tea: { label: '迎客果茶', effect: '今天每桌多等 12 秒', icon: 'farm12' },
  basket: { label: '码头餐篮', effect: '两次接力各延长 10 秒', icon: 'tide_basket' },
};
function packDay(s) {
  return s.night ? s.day + 1 : s.awaitOpening ? s.day : 0;
}
function packFor(s, kind, crop) {
  const day = packDay(s),
    h = s.harbor,
    g = s.garden;
  if (!day || !g || (!s.night && s.shift.breakfast)) return false;
  const old = h.box;
  if (old && old.day !== day) return false;
  if (
    kind &&
    (!Object.prototype.hasOwnProperty.call(packs, kind) ||
      !Number.isInteger(crop) ||
      crop < 0 ||
      crop >= GARDEN_CROPS.length ||
      !(g.stock[crop] > 0 || old?.crop === crop))
  )
    return false;
  if (old) g.stock[old.crop] = (g.stock[old.crop] || 0) + 1;
  delete h.box;
  if (kind) {
    g.stock[crop]--;
    h.box = { day, kind, crop };
  }
  return true;
}
function openForBusiness(s) {
  if (!s.awaitOpening || s.night) return;
  s.awaitOpening = false;
  const box = s.harbor?.box;
  if (!box || box.day !== s.day) return;
  s.shift.breakfast = box.kind;
  if (box.kind === 'tea')
    for (const o of s.orders) {
      o.left += 12;
      o.patience += 12;
    }
  delete s.harbor.box;
  homeSupply(s);
}
function toFarm() {
  if (!state.garden) gardenHTML();
  const g = state.garden;
  const ripe = readySupplies(g).find((x) => x.tab === 1);
  g.tab = 1;
  g.fieldPage = ripe?.fieldPage ?? 0;
  page('家园');
}
function toCottage() {
  if (!state.garden) gardenHTML();
  state.garden.tab = 5;
  arranging = null;
  page('家园');
}
function packPanel(g) {
  const h = state.harbor,
    box = h.box;
  const choices = GARDEN_CROPS.map((_, i) => i)
    .filter((i) => g.stock[i] > 0 || box?.crop === i)
    .sort((a, b) => seedPrices[a] - seedPrices[b]);
  const i = choices.includes(chosen) ? chosen : choices[0];
  return popup(
    '小屋备餐 · 第 ' + packDay(state) + ' 天',
    '<section class="pantry"><p>食材 ×1，开店前可退换</p>' +
      (choices.length
        ? '<div class="pantry-shelf">' +
          choices
            .map(
              (j) =>
                '<span class="' +
                (i === j ? 'chosen' : '') +
                '">' +
                button(
                  pic(produceKey(j)) + cropName(j) + ' ×' + ((g.stock[j] || 0) + Number(box?.crop === j)),
                  () => {
                    chosen = j;
                  },
                ) +
                '</span>',
            )
            .join('') +
          '</div>' +
          '<div class="pantry-options">' +
          Object.entries(packs)
            .map(([k, b]) =>
              button(
                pic(b.icon) +
                  '<span><b>' +
                  b.label +
                  '</b><small>' +
                  b.effect +
                  '</small></span><em>备一份</em>',
                () => {
                  if (!packFor(state, k, i)) return showToast('食材不足');
                  sheet = '';
                  SFX.cue('harvest');
                  showToast(cropName(i) + ' ×1 已留给' + b.label);
                },
              ),
            )
            .join('') +
          '</div>' +
          (box
            ? button('取消备餐，退回' + cropName(box.crop), () => {
                packFor(state, null);
                sheet = '';
              })
            : '')
        : '<div class="pantry-help">' + pic('farm0') + '没有食材，去农场看看</div>') +
      button('去农场', toFarm) +
      '</section>',
  );
}
function packLink(g, room = false) {
  const day = packDay(state);
  if (!day || (state.day === 1 && !state.night)) return '';
  const box = state.harbor.box;
  const title = box ? packs[box.kind].label : state.night ? '明早备餐' : '开店备餐';
  const note = box
    ? cropName(box.crop) + ' ×1 · 可更换'
    : g?.stock.some((x) => x > 0)
      ? '用 1 份作物备餐'
      : '到农场收食材';
  return (
    '<div class="pack-link">' +
    button(
      pic(box ? packs[box.kind].icon : 'tide_basket') +
        '<span><b>' +
        title +
        '</b><small>' +
        note +
        '</small></span> ›',
      () => {
        if (!room) return toCottage();
        chosen = box?.crop ?? -1;
        sheet = '小屋备餐';
      },
    ) +
    '</div>'
  );
}
