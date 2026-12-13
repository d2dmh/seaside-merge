// The album records proof, not a second copy of the player's inventory.
const mementos = [
  ['珊瑚胸针', '在棋盘上合成一次商品。', (s) => s.merges, 1, 'shop'],
  [
    '海蓝汽水',
    '在工坊买咖啡机，亲手交付一份饮品。',
    (s) => Number(s.harbor.sold.includes('drink')),
    1,
    'drink',
  ],
  ['麦香提篮', '拼送 3 次，每次至少两桌。', (s) => s.harbor.combined, 3, 'ship'],
  ['晴湾小店', '将小店升到 5 级，开出晴湾露台。', (s) => s.playerLv, 5, 'route'],
  [
    '向阳花盆',
    '花园同时摆出 3 件家具。',
    (s) => s.garden?.decor.filter((d) => !d.stored).length,
    3,
    'yard',
  ],
  ['蜜糖胡萝卜', '从农场收获一份蜜糖胡萝卜。', (s) => s.garden?.stock[0], 1, 'farm'],
  ['月光珍珠', '在珍珠湾亲手打开一次成熟的珍珠贝。', (s) => Number(!!s.garden?.pearlPicked), 1, 'bay'],
  ['蝶舞茶壶', '家园供货 3 次。带餐开店、吃料理或收珍珠。', (s) => s.harbor.supplied, 3, 'home'],
  ['浪花救生圈', '潮汐赶海单局纪录达到 15 分。', (s) => s.records?.bubble, 15, 'play'],
  [
    '彩贝风车',
    '在 3 款小游戏中得分。',
    ['bubble', 'pets', 'flight', 'water', 'memory', 'catch'],
    3,
    'play',
  ],
  [
    '薄荷帆船',
    '在同一个营业日，跟随金框完成四次高峰接力。',
    (s) => Math.max(s.shift.rush[0] + s.shift.rush[1], ...s.reports.map((r) => r.rush || 0)),
    4,
    'shop',
  ],
  ['归航灯塔', '完成 8 天主目标，过夜点灯。', (s) => s.lights, 8, 'route'],
];
const collections = [
  { title: '小店初开', coins: 500, red: 6, slots: 1 },
  { title: '庭院四季', coins: 1500, blue: 10 },
  { title: '潮汐奇遇', coins: 3000, red: 12, slots: 2 },
  { title: '星灯庆典', coins: 10000, red: 30, blue: 20, slots: 2 },
];
function mementoValue(s, i) {
  const check = mementos[i][2];
  return Array.isArray(check) ? check.filter((k) => s.records?.[k] > 0).length : check(s) || 0;
}
function groupCount(a, i) {
  return i === 3 ? a.found.length : a.found.filter((j) => Math.floor(j / 4) === i).length;
}
function unlockedSet(a, i) {
  return groupCount(a, i) === (i === 3 ? 12 : 4);
}
function prizeReady(a, i) {
  return unlockedSet(a, i) && !a.claimed.includes(i);
}
function validAlbum(a) {
  if (a === undefined) return true;
  const validList = (list, max) =>
    Array.isArray(list) &&
    list.length <= max &&
    new Set(list).size === list.length &&
    list.every((i) => Number.isInteger(i) && i >= 0 && i < max);
  return (
    !!a && validList(a.found, 12) && validList(a.claimed, 4) && a.claimed.every((i) => unlockedSet(a, i))
  );
}
function syncAlbum(s) {
  const a = (s.album ??= { found: [], claimed: [] });
  const added = [];
  if (a.found.length < 12)
    mementos.forEach((x, i) => {
      if (!a.found.includes(i) && mementoValue(s, i) >= x[3]) {
        a.found.push(i);
        added.push(i);
      }
    });
  return added;
}
function hasAlbumPrize(s) {
  return s.album && collections.some((_, i) => prizeReady(s.album, i));
}
function claimSet(s, i) {
  if (!Number.isInteger(i) || !collections[i] || !prizeReady(s.album, i)) return null;
  // On the last chest settle any smaller unopened ones in the same write.
  const award = { coins: 0, red: 0, blue: 0, slots: 0 };
  for (const n of i === 3 ? [0, 1, 2, 3] : [i]) {
    if (!prizeReady(s.album, n)) continue;
    s.album.claimed.push(n);
    for (const key of Object.keys(award)) award[key] += collections[n][key] || 0;
  }
  s.coins += award.coins;
  s.diamonds += award.red;
  s.blue += award.blue;
  s.warehouseSlots += award.slots;
  return award;
}
function prizeText(r) {
  return [
    [r.coins, '金币'],
    [r.red, '红钻'],
    [r.blue, '蓝钻'],
    [r.slots, '永久仓位'],
  ]
    .filter(([n]) => n)
    .map(([n, k]) => '<i class="prize-line">' + k + ' +' + n + '</i>')
    .join(' · ');
}
function announceFind(added) {
  if (!added.length || !$('nav')?.children.length) return;
  const box = $('album-note');
  if (!box) return;
  const i = added[0];
  box.innerHTML =
    pic('souvenir' + i) +
    '<div>纪念册 · ' +
    state.album.found.length +
    '/12<b>' +
    mementos[i][0] +
    (added.length > 1 ? ' 等 ' + added.length + ' 件' : '') +
    '</b></div>';
  box.hidden = false;
  clearTimeout(announceFind.timer);
  announceFind.timer = setTimeout(() => {
    box.hidden = true;
  }, 2200);
}
function albumLink() {
  return (
    '<div class="album-link">' +
    button(
      pic('ui_book') +
        '海岛纪念册　' +
        state.album.found.length +
        '/12　' +
        (hasAlbumPrize(state) ? '有宝箱可开' : '查看') +
        ' ›',
      () => page('纪念册'),
    ) +
    '</div>'
  );
}
function albumGo(where) {
  if (where === 'route') return openRoute();
  if (where === 'farm') return toFarm();
  if (where === 'play') return openArcadeModal();
  if (where === 'drink' && !state.unlockedChains.includes('drink')) return page('工坊');
  if (where === 'yard' || where === 'bay' || where === 'home') {
    if (!state.garden) gardenHTML();
    const g = state.garden;
    g.tab = where === 'yard' ? 6 : where === 'bay' && g.opened.includes(7) ? 7 : 0;
    return page('家园');
  }
  if (state.night) return returnHome();
  if (where === 'ship' && !state.coach && !activeProp) return openManifest();
  closeAllModals();
}
let albumGift = null;
function albumPage() {
  const s = state,
    a = s.album;
  const finale = a.claimed.includes(3);
  function collect(i) {
    if (blocked) return showToast('保存暂停，恢复存档后再领宝箱。');
    const award = claimSet(s, i);
    if (!award) return;
    albumGift = { i, award };
    sheet = '宝箱';
    saveState();
    if (blocked) return;
    SFX.playWinStage();
    celebrate();
  }
  const equip = () => {
    if (!s.album.claimed.includes(3)) return;
    s.shopView = 'cafe-festival';
    closeAllModals();
    showToast('已换上星灯庆典');
  };
  const cards = collections
    .slice(0, 3)
    .map((group, i) => {
      const got = a.claimed.includes(i);
      return (
        '<article class="album-group"><header><b>' +
        group.title +
        '</b><span>' +
        groupCount(a, i) +
        ' / 4</span></header>' +
        '<div class="album-grid">' +
        mementos
          .slice(i * 4, i * 4 + 4)
          .map(([name], j) => {
            const k = i * 4 + j,
              found = a.found.includes(k);
            return (
              '<div class="' +
              (found ? 'found' : 'missing') +
              '">' +
              button(
                pic('souvenir' + k) +
                  '<b>' +
                  name +
                  '</b><small>' +
                  (found ? '已收藏' : '查看线索') +
                  '</small>',
                () => {
                  chosen = k;
                  sheet = '纪念品';
                },
              ) +
              '</div>'
            );
          })
          .join('') +
        '</div>' +
        '<footer>' +
        pic('ui_chest') +
        '<span>' +
        prizeText(group) +
        '</span>' +
        (got
          ? '<em>已领取</em>'
          : prizeReady(a, i)
            ? button('开宝箱', () => collect(i))
            : '<em>差 ' + (4 - groupCount(a, i)) + ' 件</em>') +
        '</footer></article>'
      );
    })
    .join('');
  let panel = '';
  if (sheet === '纪念品') {
    const [name, hint, , goal, where] = mementos[chosen];
    const found = a.found.includes(chosen);
    panel = popup(
      name,
      '<section class="keepsake-detail">' +
        pic('souvenir' + chosen) +
        '<b>' +
        collections[Math.floor(chosen / 4)].title +
        '　·　' +
        (found ? '已收藏' : Math.min(mementoValue(s, chosen), goal) + ' / ' + goal) +
        '</b><p>' +
        hint +
        '</p>' +
        (found
          ? ''
          : button(
              {
                route: '看海图',
                ship: '去配货',
                play: '去游乐场',
                yard: '去花园',
                bay: '去珍珠湾',
                farm: '去农场',
                home: '回家园',
                drink: s.unlockedChains.includes('drink') ? '回小店' : '去工坊',
              }[where] || '回小店',
              () => albumGo(where),
            )) +
        '</section>',
    );
  } else if (sheet === '宝箱' && albumGift) {
    const { i, award } = albumGift;
    panel = popup(
      collections[i].title + ' · 已到账',
      '<section class="keepsake-detail">' +
        (i === 3
          ? '<img class="festival-print" src="' + SPRITES['cafe-festival'] + '" alt="星灯庆典店景">'
          : pic('ui_chest')) +
        '<b>' +
        prizeText(award) +
        '</b>' +
        (i === 3
          ? '<p>「星灯庆典」已解锁，宝箱已领齐。</p>' + button('换上庆典店景', equip)
          : button('继续收集', () => {
              sheet = '';
            })) +
        '</section>',
    );
  }
  return (
    '<div class="album-book"><section class="album-cover" style="background-image:linear-gradient(90deg,#101d3dbd,transparent),url(' +
    SPRITES['cafe-festival'] +
    ')"><b>海岛纪念册</b><span>' +
    a.found.length +
    ' / 12</span><small>全集限定店景 · 星灯庆典</small></section>' +
    '<div class="album-final"><span>' +
    prizeText(collections[3]) +
    '</span>' +
    (finale
      ? button(s.shopView === 'cafe-festival' ? '已换上' : '换上店景', equip)
      : prizeReady(a, 3)
        ? button('领取全部大奖', () => collect(3))
        : '<b>差 ' + (12 - a.found.length) + ' 件</b>') +
    '</div>' +
    '<div class="album-sets">' +
    cards +
    '</div>' +
    button('返回海图', () => openRoute()) +
    '</div>' +
    panel
  );
}
