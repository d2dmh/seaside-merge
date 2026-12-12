// 海滨家园模块。由 game.js 闭包提供 state/saveState/showToast/SFX。
const GARDEN_CROPS = [
  { id: 'carrot', n: '蜜糖胡萝卜', e: '🥕', t: 120, p: 8, xp: 4 },
  { id: 'tomato', n: '日光番茄', e: '🍅', t: 300, p: 17, xp: 8 },
  { id: 'strawberry', n: '海盐草莓', e: '🍓', t: 600, p: 38, xp: 17 },
  { id: 'watermelon', n: '蜜糖西瓜', e: '🍉', t: 1200, p: 84, xp: 35 },
  { id: 'pineapple', n: '凤梨', e: '🍍', t: 1800, p: 185, xp: 75 },
  { id: 'pumpkin', n: '月光南瓜', e: '🎃', t: 3600, p: 410, xp: 160 },
  { id: 'golden', n: '黄金奇迹果', e: '🌟', t: 10800, p: 980, xp: 360, gold: true },
];
const cropsMore = [
  ['corn', '甜玉米', 6, 20],
  ['cucumber', '青瓜', 4, 12],
  ['eggplant', '紫茄', 12, 38],
  ['pepper', '彩椒', 9, 30],
  ['peach', '水蜜桃', 18, 54],
  ['grape', '紫葡萄', 24, 72],
  ['lemon', '柠檬', 15, 45],
  ['coconut', '椰子', 40, 120],
  ['berry', '蓝莓', 25, 75],
  ['pitaya', '火龙果', 50, 150],
  ['mint', '薄荷', 3, 10],
  ['mushroom', '香菇', 8, 26],
];
for (const [id, n, minutes, p] of cropsMore)
  GARDEN_CROPS.push({ id, n, t: minutes * 60, p, xp: Math.ceil(p / 2) });
for (const c of GARDEN_CROPS) c.p = Math.max(1, Math.round(Math.sqrt(c.p) * 1.25));
const harvestEnergy = [12,20,30,45,60,95,180,22,16,34,26,40,52,36,75,56,85,16,26];
function grantHome(amount) {
 state.stamina+=amount;
 return amount;
}
function petLevel(p) {
  return Math.min(12, 1 + Math.floor(p.aff / 30));
}
function petPower(p) {
  return +(1 + (petLevel(p) - 1) * 0.08).toFixed(2);
}

function harvestPrize(i, count = 1) {
  const factor = 1 + (count - 1) * 0.25;
  return [
    Math.round(harvestEnergy[i] * factor * (1 + talent('harvest'))),
    Math.ceil(GARDEN_CROPS[i].p * 0.9 * factor),
  ];
}
const produceKey = (i) => (i < 7 ? 'farm' + i : 'fresh' + (i - 7));
const dishKey = (i) => ['farm', 'fresh', 'grow', 'supply'][Math.floor(i / 4)] + (12 + (i % 4));
const seedGroups = {
  快熟: [0, 1, 2, 7, 8, 10, 17, 18],
  蔬菜: [0, 1, 5, 7, 8, 9, 10, 17, 18],
  水果: [2, 3, 4, 6, 11, 12, 13, 14, 15, 16],
};
let seedsTab = '快熟';
const species = ['金毛', '布偶猫', '垂耳兔', '赤狐', '熊猫', '海龙', '海獭', '企鹅'];
const petSkills = [
  '每五分钟寻宝',
  '小费 +5%',
  '作物加速 10%',
  '暴击 +3%',
  '每五分钟恢复体力',
  '贵宾概率 +5%',
  '赶海奖励 +10%',
  '耐心 +20 秒',
];
const builds = [
  ['海滨遮阳伞', '耐心 +30 秒', 'patience', 30],
  ['星光招牌', '贵宾概率 +5%', 'vip', 0.05],
  ['冰淇淋屋', '饮品订单 +15%', 'drink', 0.15],
  ['海滨喷泉', '小费 +5%', 'tip', 0.05],
  ['豪华游艇', '游轮团购概率 +12%', 'cruise', 0.12],
  ['摩天轮', '小游戏奖励 +15%', 'arcade', 0.15],
];
const furniture =
  '海风木屋 椰林别墅 海景庄园 樱花树 花园喷泉 藤编秋千 复古路灯 花坛 遮阳伞 躺椅 沙堡 篝火 泳池 泳圈 滑梯 宠物窝'.split(
    ' ',
  );
const decorKey = (i) => (i >= 16 ? 'azure' + (i - 15) : 'decor' + i);
const recipes = [
  ['草莓奶昔', [2], ''],
  ['田园沙拉', [0, 1], '暴击 +10% 持续 45 秒'],
  ['热带果汁', [3, 4], '全体顾客耐心 +30 秒'],
  ['黄金蛋糕', [6], '幸运 +50'],
];
recipes.push(
  ['玉米浓汤', [7, 0], ''],
  ['清脆青瓜', [8, 17], '全员耐心 +15 秒'],
  ['炭烤彩蔬', [9, 10], '暴击产出 8 次'],
  ['蜜桃挞', [11, 2], '双倍订单 1 次'],
  ['鲜榨葡萄汁', [12], '幸运 +12'],
  ['薄荷柠檬水', [13, 17], '全员耐心 +25 秒'],
  ['椰香布丁', [14], '速生种子 +4'],
  ['蓝莓芝士蛋糕', [15, 2], '幸运 +8'],
  ['火龙果冰沙', [16, 14], ''],
  ['奶油菌菇汤', [18, 7], ''],
  ['南瓜派', [5, 7], '双倍订单 2 次'],
  ['薄荷茶', [17], ''],
);
const mealEnergy = [78,55,112,240,65,50,80,92,85,66,105,115,185,82,145,40];
const mealCoins = i => Math.ceil(mealEnergy[i] / 5);
const menuGroups = { 饮品: [0, 2, 8, 12], 轻食: [1, 5, 9, 15], 热菜: [4, 6, 13, 14], 甜点: [3, 7, 10, 11] };
const cropName = (i) => GARDEN_CROPS[i].n;
const petAge = (p) => (p.aff >= 270 ? 2 : p.aff >= 90 ? 1 : 0);
const ageName = (p) => ['幼崽', '少年', '成年'][petAge(p)];
const petFrame = (p, n = 0) => (petAge(p) === 2 ? 'adult' : 'cub') + (p.i * 4 + n);
const escapeName = (t) => String(t).replace(/[<>&"']/g, '');
const remain = (t) => Math.max(0, Math.ceil((t - Date.now()) / 1000));
function gardenBonus(k) {
  const g = state.garden;
  if (!g) return 0;
  let v = builds.reduce((a, b, i) => a + (g.builds.includes(i) && b[2] === k ? b[3] : 0), 0);
  for (const p of g.pets) {
    if (!p.active || p.end) continue;
    const f = petPower(p);
    v +=
      {
        treasure: [0, 1],
        tip: [1, 0.05],
        farm: [2, 0.1],
        crit: [3, 0.03],
        energy: [4, 1],
        vip: [5, 0.05],
        sea: [6, 0.1],
        patience: [7, 20],
      }[k]?.[0] === p.i
        ? [1, 0.05, 0.1, 0.03, 1, 0.05, 0.1, 20][p.i] * f
        : 0;
  }
  return v + (k === 'crit' && g.salad > Date.now() ? 0.1 : 0);
}
function mealReward(i) {
  return Math.round(mealEnergy[i] * (1 + talent('cooking') + (ownsBlue(10) ? 0.1 : 0)));
}
function pearlReward(i) {
  const f = 1 + talent('pearls');
  return [Math.round([15,30,60][i]*f), Math.round([2, 5, 12][i] * f)];
}
function cropSeconds(i) {
  const reduction = Math.min(0.5, gardenBonus('farm') + talent('farm_time') + (ownsBlue(11) ? 0.1 : 0));
  return Math.round(GARDEN_CROPS[i].t * (1 - reduction));
}
function expeditionMinutes() {
  return 30 - talent('trail');
}
function expeditionGold() {
  return 18 + talent('treasure');
}
function gardenRewards() {
  const g = state.garden;
  if (!g) return;
  const now = Date.now(),
    n = Math.min(4, Math.floor((now - g.last) / 300000));
  if (n > 0) {
    g.last = now;
    state.coins += Math.round(2 * n * gardenBonus('treasure'));
    grantHome(Math.round(n * gardenBonus('energy')));
    if (gardenBonus('treasure') && Math.random() < 0.01 * n) give('mystery_box');
  }
  for (const p of g.pets)
    if (p.end && now >= p.end) {
      p.end = 0;
      p.aff = Math.min(330, p.aff + 5);
      state.blue++;
      growthGems(p);
      state.coins += expeditionGold();
      g.seeds += 1;
      const i = Math.floor(Math.random() * 16);
      g.decor.push({ i, stored: true });
      showToast(p.name + ' 探险归来 · 1 蓝钻、' + expeditionGold() + ' 金币、1 粒种子和' + furniture[i]);
      SFX.playWinStage();
    }
}
const districts = [
  [1, '农场', 1, 0, '种菜、浇水和收获'],
  [5, '小屋', 1, 0, '布置家具，睡到明天'],
  [3, '宠物间', 5, 80, '领养伙伴，陪伴成长'],
  [4, '厨房', 10, 150, '用收获烹饪 16 道料理'],
  [6, '花园', 1, 0, '自由布置庭院和地标'],
  [7, '珍珠湾', 15, 280, '养育珍珠贝，收获金币和体力'],
  [8, '观星台', 20, 480, '连起每天的星图，领取蓝钻'],
];
function gardenHTML() {
  const g = (state.garden ??= {
    tab: 0,
    opened: [],
    xp: 0,
    last: Date.now(),
    plots: [null, null, null, null],
    crop: 0,
    stock: [],
    decor: [{ i: 0, x: 30, y: 40 }],
    pets: [],
    builds: [],
    pet: 0,
    seeds: 0,
  });
  g.opened ??= [3, 4];
  while (g.stock.length < GARDEN_CROPS.length) g.stock.push(0);
  gardenRewards();
  function enter(tab) {
    sheet = '';
    g.tab = tab;
    arranging = null;
    document.querySelector('.meal-gift')?.remove();
    $('toast-box').replaceChildren();
    $('shop-modal-body').scrollTop = 0;
  }
  if (!g.tab) {
    const places = districts
      .map(([tab, name, level, price]) => {
        const locked = price && !g.opened.includes(tab);
        const ready =
          tab === 1
            ? g.plots.filter((t) => t && !remain(t.end)).length
            : tab === 4 && g.cooking && !remain(g.cooking.end)
              ? 1
              : tab === 7
                ? g.oysters?.filter((t) => t && !remain(t)).length
                : 0;
        return button(
          '<span>' +
            name +
            (locked
              ? '<small>Lv.' + level + ' · ' + price + ' 金币</small>'
              : ready
                ? '<small>可领取 ×' + ready + '</small>'
                : '') +
            '</span>',
          () => {
            if (!locked) return enter(tab);
            chosen = tab;
            sheet = '开放区域';
          },
        );
      })
      .join('');
    let panel = '';
    if (sheet === '开放区域') {
      const [tab, name, level, price, desc] = districts.find((d) => d[0] === chosen);
      panel = popup(
        '开放' + name,
        row(
          { 3: 'action2', 4: 'action7', 7: 'shell_8', 8: 'ui_crown_star' }[tab],
          name,
          desc + ' · 小店 Lv.' + level + ' · ' + price + ' 金币',
          state.playerLv < level
            ? '当前 Lv.' + state.playerLv
            : button('永久开放', () => {
                if (g.opened.includes(tab) || state.playerLv < level) return;
                pay(price, 0, () => {
                  g.opened.push(tab);
                  enter(tab);
                  SFX.cue('upgrade');
                });
              }),
        ),
      );
    }
    return (
      '<section class="garden"><div class="baymap ' +
      (state.night ? 'dusk' : '') +
      '" style="--map:url(' +
      SPRITES.baymap +
      ');--sign:url(' +
      SPRITES.baysign +
      ')"><div class="map-inner">' +
      places +
      '</div></div>' +
      panel +
      '</section>'
    );
  }
  const view = [null, farmView, buildView, petView, kitchenView, cottageView, yardView, lagoonView, skyView][
    g.tab
  ];
  return (
    '<section class="garden"><nav class="map-back">' +
    button('‹ 庭院', () => enter(0)) +
    '</nav>' +
    view(g) +
    '</section>'
  );
}
function lagoonView(g) {
  const shells = (g.oysters ??= [0, 0, 0]);
  return (
    '<div class="outing-scene" style="background-image:url(' +
    SPRITES.lagoon +
    ')"><h2>珍珠湾</h2><p>挑一只贝，等一颗珍珠</p><div class="oyster-row">' +
    shells
      .map((end, i) => {
        const mins = [3, 10, 30][i],
          [energy, gold] = pearlReward(i);
        return button(
          '<span class="oyster" data-kind="' +
            i +
            '">' +
            pic(['shell_6', 'shell_9', 'shell_12'][i]) +
            pic(['shell_3', 'shell_5', 'shell_4'][i]) +
            '</span>' +
            '<b>' +
            ['晨露贝', '月光贝', '金霞贝'][i] +
            '</b><small>' +
            (end ? '<span data-end="' + end + '"></span>' : mins + ' 分钟育成') +
            '</small><small>体力 +' +
            energy +
            '<br>金币 +' +
            gold +
            '</small>',
          () => {
            if (!shells[i]) {
              shells[i] = Date.now() + mins * 60000;
              SFX.cue('fish');
              return;
            }
            if (remain(shells[i])) return showToast('珍珠正在长大，等它开壳吧');
            grantHome(energy);
            state.coins += gold;
            shells[i] = 0;
            SFX.playDiamond();
            SFX.cue('fish');
            showToast('珍珠换得 ' + energy + ' 体力、' + gold + ' 金币');
          },
        );
      })
      .join('') +
    '</div></div>'
  );
}
function skyView(g) {
  const constellations = [
    [
      [15, 44],
      [32, 30],
      [50, 46],
      [68, 30],
      [85, 44],
    ],
    [
      [14, 37],
      [36, 25],
      [83, 48],
      [83, 26],
      [36, 49],
      [23, 44],
    ],
    [
      [14, 29],
      [27, 35],
      [41, 40],
      [56, 39],
      [63, 52],
      [80, 48],
      [85, 34],
    ],
  ];
  const points = constellations[state.day % 3],
    sky = g.sky?.day === state.day ? g.sky : (g.sky = { day: state.day, n: 0 });
  const done = sky.n === points.length;
  const route = points.slice(0, sky.n);
  if (done && state.day % 3 === 1) route.push(points[0]);
  if (done && state.day % 3 === 2) route.push(points[3]);
  const lines = route
    .slice(1)
    .map(([x, y], i) => {
      const [a, b] = points[i];
      return '<line x1="' + a + '" y1="' + b + '" x2="' + x + '" y2="' + y + '"/>';
    })
    .join('');
  const name = ['海鸥', '小鱼', '北斗'][state.day % 3];
  return (
    '<div class="outing-scene sky ' +
    (done ? 'complete' : '') +
    '" style="background-image:url(' +
    SPRITES.starlight +
    ')">' +
    '<div class="sky-title"><small>第 ' +
    state.day +
    ' 天 · 星图</small><h2>' +
    name +
    '</h2><span>' +
    (done ? '明晚再来，星图会不一样。' : sky.n ? '' : '轻触最亮的星') +
    '</span></div>' +
    '<div class="starfield"><svg viewBox="0 0 100 100" preserveAspectRatio="none">' +
    lines +
    '</svg>' +
    points
      .map(
        ([x, y], i) =>
          '<div class="sky-point ' +
          (i < sky.n ? 'lit' : i === sky.n ? 'beacon' : '') +
          '" style="left:' +
          x +
          '%;top:' +
          y +
          '%">' +
          button('<span class="sr-only">第 ' + (i + 1) + ' 颗星</span>', () => {
            if (done || i !== sky.n) return;
            sky.n++;
            SFX.cue('star', sky.n);
            if (sky.n === points.length) state.blue++;
          }) +
          '</div>',
      )
      .join('') +
    '</div></div>'
  );
}
function petActor(p, i, room = false) {
  const mood = p.until > Date.now() ? p.mood : 0;
  return (
    '<button class="actor" data-actor="' +
    i +
    '" style="width:' +
    ((room ? 25 : 15) + petAge(p) * (room ? 6 : 3)) +
    '%;left:' +
    (room ? 50 : 25 + (i % 3) * 23) +
    '%;top:' +
    (room ? 64 : 66 + (i % 2) * 10) +
    '%">' +
    (room ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 1, 2, 3])
      .map(
        (n) =>
          '<img draggable=false class="' +
          (mood === n ? 'pose' : '') +
          '" src="' +
          SPRITES[n < 4 ? petFrame(p, n) : 'motion' + (p.i * 4 + n - 4)] +
          '">',
      )
      .join('') +
    '<small>' +
    escapeName(p.name) +
    '</small></button>'
  );
}
const yardWidths = [
  40, 46, 53, 34, 27, 27, 21, 16, 23, 18, 17, 15, 39, 13, 25, 17, 14, 29, 22, 32, 30, 34, 42, 41, 36,
];
function sizeTools(pos) {
  const change = (n) => {
    pos.zoom = Math.max(60, Math.min(150, n));
  };
  return (
    '<div class="scale-tools">' +
    button('−', () => change((pos.zoom || 100) - 10)) +
    button((pos.zoom || 100) + '%', () => change(100)) +
    button('＋', () => change((pos.zoom || 100) + 10)) +
    '</div>'
  );
}
function yardView(g) {
  return (
    '<div class="gd-island" style="background-image:url(' +
    (state.night ? SPRITES.nightyard : SPRITES.yard) +
    ')"><span>椰风湾　繁荣度 ' +
    g.xp +
    '</span>' +
    g.builds
      .map(
        (i, k) => '<div class="landmark" style="left:' + (12 + k * 15) + '%">' + pic('build' + i) + '</div>',
      )
      .join('') +
    g.decor
      .map((d, i) =>
        d.stored
          ? ''
          : '<div class="furn" data-move="' +
            i +
            '" style="left:' +
            d.x +
            '%;top:' +
            d.y +
            '%;--out-size:' +
            (yardWidths[d.i] * (d.zoom || 100)) / 100 +
            '">' +
            pic(decorKey(d.i)) +
            '</div>',
      )
      .join('') +
    g.pets.map((p, i) => (p.active && !p.end ? petActor(p, i) : '')).join('') +
    '</div>' +
    '<div class="yard-tools">' +
    button('家具箱', () => (sheet = '家具箱')) +
    button('购买家具', () => (sheet = '建设')) +
    (g.opened.includes(3)
      ? button(g.pets.length ? '照顾伙伴' : '免费领养', () => {
          if (g.pets.length) g.tab = 3;
          else sheet = '领养';
        })
      : '') +
    (state.night ? button(sleepLabel(), sleepNight) : button('今日手记', () => page('手记'))) +
    '</div>' +
    (sheet === '家具箱'
      ? popup(
          sheet,
          '<div class="gd-grid">' +
            g.decor
              .map((d, i) =>
                button(pic(decorKey(d.i)) + (d.stored ? '摆放' : '收回'), () => {
                  if (d.stored) place(g, d);
                  else d.stored = true;
                  sheet = '';
                }),
              )
              .join('') +
            '</div>',
        )
      : sheet === '建设'
        ? popup(sheet, buildView(g))
        : sheet === '领养'
          ? popup(sheet, adoption(g))
          : sheet === '家具'
            ? popup(
                sheet,
                row(
                  decorKey(g.decor[chosen].i),
                  [...furniture, ...blueGoods.slice(0, 9).map((t) => t.name)][g.decor[chosen].i],
                  '拖动摆放，点百分比恢复原大小',
                  button('收回', () => {
                    g.decor[chosen].stored = true;
                    sheet = '';
                  }),
                ) + sizeTools(g.decor[chosen]),
              )
            : '')
  );
}
let chosen = 0;
function place(g, d) {
  for (let y of [50, 40, 60, 70, 30, 80])
    for (let x of [50, 30, 70, 10, 90]) {
      if (!g.decor.some((a) => a !== d && !a.stored && a.x === x && a.y === y)) {
        Object.assign(d, { x, y, stored: false });
        return;
      }
    }
  d.stored = true;
  showToast('庭院已满，家具已收纳');
}
function adoption(g) {
  return (
    '<h3>' +
    (g.pets.length ? '领养伙伴' : '选一只免费带回家') +
    '</h3><div class="gd-grid">' +
    species
      .map((n, i) =>
        g.pets.some((p) => p.i === i)
          ? ''
          : button(
              pic('cub' + i * 4) +
                n +
                '<small>' +
                petSkills[i] +
                '</small>' +
                (g.pets.length ? '360 金币' : ''),
              () =>
                pay(g.pets.length ? 360 : 0, 0, () => {
                  sheet = '';
                  g.pet = g.pets.length;
                  g.pets.push({
                    i,
                    name: n,
                    aff: 0,
                    active: g.pets.filter((p) => p.active).length < 3,
                    mood: 2,
                    until: Date.now() + 1800,
                  });
                  g.last = Date.now();
                  SFX.playWinStage();
                }),
            ),
      )
      .join('') +
    '</div>'
  );
}
function buildView(g) {
  return (
    '<p>繁荣度 ' +
    g.xp +
    ' · 每添一件家具 +10，每座建筑 +40</p><div class="gd-grid">' +
    furniture
      .map((n, i) => {
        const cost = [80, 480, 950, 180, 260, 160, 70, 60, 90, 65, 75, 90, 350, 50, 210, 95][i],
          need = i === 2 ? 80 : i === 1 || i === 12 ? 30 : 0;
        return button(
          pic('decor' + i) + n + '<small>' + (need > g.xp ? '需繁荣度 ' + need : cost + ' 金币') + '</small>',
          () => {
            if (need > g.xp) return showToast('先提升繁荣度');
            pay(cost, 0, () => {
              let d = { i };
              place(g, d);
              g.decor.push(d);
              g.xp += 10;
              sheet = '';
              g.tab = 6;
              $('shop-modal-body').scrollTop = 0;
            });
          },
        );
      })
      .join('') +
    '</div><h3>海岛建设</h3>' +
    builds
      .map(([n, desc], i) =>
        row(
          'build' + i,
          n,
          desc,
          g.builds.includes(i)
            ? '已建成'
            : button((i + 1) * 260 + ' 金币', () =>
                pay((i + 1) * 260, 0, () => {
                  g.builds.push(i);
                  sheet = '';
                  g.xp += 40;
                }),
              ),
        ),
      )
      .join('')
  );
}
let farmMessage = { text: '', until: 0 };
const farmHint = '点泥土播种，点幼苗浇水，成熟后轻点收获';
function farmView(g) {
  const C = GARDEN_CROPS;
  function plant(i) {
    if (g.plots[i]) return;
    let delay = cropSeconds(g.crop) * 1000;
    if (g.seeds) {
      delay *= 0.5;
      g.seeds--;
    }
    const auto=spendSkill('irrigate');
    const spray = auto||g.spray > 0;
    if (spray) {
      delay *= 0.8;
      if(!auto)g.spray--;
    }
    SFX.cue('plant');
    g.plots[i] = { i: g.crop, planted: Date.now(), end: Date.now() + delay, water: spray };
  }
  let units = 0,
    energy = 0,
    coins = 0,
    fields = 0;
  function harvest(i) {
    const t = g.plots[i];
    if (!t || remain(t.end)) return 0;
    const r = Math.random(),
      n = r < 0.04 ? 5 : r < 0.15 ? 3 : 1;
    const total = n + (g.extraHarvest > 0 ? 1 : 0);
    const [e, c] = harvestPrize(t.i, total);
    grantHome(e);
    state.coins += c;
    units += total;
    energy += e;
    coins += c;
    fields++;
    g.stock[t.i] += total;
    if (g.extraHarvest > 0) g.extraHarvest--;
    g.plots[i] = null;
    g.xp += 2;
    SFX.cue(n > 1 ? 'rare' : 'harvest');
    showToast(
      (fields > 1 ? fields + ' 块田' : (n > 1 ? '丰收！' : '') + cropName(t.i)) +
        ' ×' +
        units +
        ' · 体力 +' +
        energy +
        ' · 金币 +' +
        coins,
    );
    return total;
  }
  function water(t) {
    if (t && !t.water && remain(t.end)) {
      t.end -= remain(t.end) * 200;
      t.water = true;
      return 1;
    }
    return 0;
  }
  let panel = '';
  if (sheet === '选种')
    panel =
      '<div class="seed-tabs">' +
      Object.keys(seedGroups)
        .map((n) => button(n, () => (seedsTab = n)))
        .join('') +
      '</div><div class="gd-grid">' +
      C.map((c, i) =>
        !seedGroups[seedsTab].includes(i)
          ? ''
          : button(
              pic(produceKey(i)) +
                c.n +
                '<small>' +
                +(cropSeconds(i) / 60).toFixed(2) +
                ' 分<br>体力 +' +
                harvestPrize(i)[0] +
                '<br>金币 +' +
                harvestPrize(i)[1] +
                '</small>',
              () => {
                g.crop = i;
                if (chosen === -1) g.plots.forEach((_, j) => plant(j));
                else if (chosen >= 0) plant(chosen);
                sheet = '';
                SFX.playSpawn();
              },
            ),
      ).join('') +
      '</div>';
  if (sheet === '照料') {
    const t = g.plots[chosen];
    panel = row(
      produceKey(t.i),
      cropName(t.i),
      '<span data-end="' + t.end + '"></span> ' + (t.water ? '已浇水' : ''),
      button('浇水 / 收获', () => {
        if (!harvest(chosen) && !water(t)) showToast('已浇过水');
        sheet = '';
      }),
    );
  }
  if (sheet === '仓库')
    panel =
      C.map((c, i) =>
        !g.stock[i]
          ? ''
          : row(
              produceKey(i),
              c.n + ' ×' + g.stock[i],
              '每份 ' + c.p + ' 金币',
              g.stock[i]
                ? button('卖出 ' + g.stock[i] * c.p, () => {
                    state.coins += g.stock[i] * c.p;
                    g.stock[i] = 0;
                    SFX.playCoinTick();
                  })
                : '',
            ),
      ).join('') || '<p>还没有收成，先去田里种些作物吧。</p>';
  const order = [5, 6, 9, 10, 1, 2, 4, 7, 8, 11, 13, 14, 0, 3, 12, 15];
  const plots = g.plots
    .map((t, i) => {
      const cell = order[i],
        label = t ? cropName(t.i) : '播种' + cropName(g.crop);
      const action = () => {
        if (!t) {
          plant(i);
          SFX.playSpawn();
          return;
        }
        if (harvest(i)) return;
        if (water(t)) {
          SFX.playWaterPour();
          showToast(cropName(t.i) + ' 已浇水，生长加快');
          return;
        }
        chosen = i;
        sheet = '照料';
      };
      return (
        '<div class="plot" style="grid-area:' +
        (1 + Math.floor(cell / 4)) +
        ' / ' +
        (1 + (cell % 4)) +
        '">' +
        button(
          '<span class="earth' +
            (t?.water ? ' damp' : '') +
            '">' +
            pic('soil') +
            '</span>' +
            (t
              ? '<img class="sprout" src="' +
                SPRITES[plantStage(t)] +
                '"><small data-plot="' +
                i +
                '" data-end="' +
                t.end +
                '"></small>'
              : '') +
            '<span class="sr-only">' +
            label +
            '</span>',
          action,
        ) +
        '</div>'
      );
    })
    .join('');
  const next = order[g.plots.length];
  const unlock =
    next == null
      ? ''
      : '<div class="plot new-land" style="grid-area:' +
        (1 + Math.floor(next / 4)) +
        ' / ' +
        (1 + (next % 4)) +
        '">' +
        button('＋ 开垦', () => (sheet = '开垦')) +
        '</div>';
  if (sheet === '开垦')
    panel = row(
      'farm7',
      '扩建田地',
      '永久增加 1 块可种植土地',
      button(g.plots.length * 50 + ' 金币', () =>
        pay(g.plots.length * 50, 0, () => {
          g.plots.push(null);
          sheet = '';
        }),
      ),
    );
  return (
    '<div class="field" style="background-image:url(' +
    SPRITES.meadow +
    ')">' +
    '<div class="furrows">' +
    plots +
    unlock +
    '</div>' +
    '<div class="seed-choice">' +
    button(pic(produceKey(g.crop)) + '<span>当前种子<b>' + cropName(g.crop) + ' ▾</b></span>', () => {
      chosen = -2;
      sheet = '选种';
    }) +
    '</div>' +
    '<div class="farm-hint" aria-live="polite">点泥土播种，点幼苗浇水，成熟后轻点收获</div></div>' +
    '<div class="farm-tools">' +
    button(pic('farm7') + '一键播种', () => {
      chosen = -1;
      sheet = '选种';
    }) +
    button(pic('extra4') + '浇水', () =>
      showToast(g.plots.map(water).reduce((a, b) => a + b, 0) ? '剩余时间缩短 20%' : '每株可浇水一次'),
    ) +
    button(pic('tide_basket') + '全部收获', () => {
      if (!g.plots.map((_, i) => harvest(i)).some(Boolean)) showToast('还没有成熟的作物');
    }) +
    button(pic('ui_chest') + '仓库', () => (sheet = '仓库')) +
    '</div>' +
    (panel ? popup(sheet, panel) : '')
  );
}
function plantStage(t) {
  if (!remain(t.end)) return t.i < 7 ? 'plant' + t.i : 'grow' + (t.i - 7);
  const duration = t.end - (t.planted || t.end - GARDEN_CROPS[t.i].t * 1000);
  return t.end - Date.now() > duration * 0.55 ? 'plant7' : 'plant8';
}
function react(p, mood, amount) {
  const age = petAge(p);
  p.aff = Math.min(330, p.aff + amount);
  p.mood = mood;
  p.until = Date.now() + (mood === 3 ? 7000 : 2100);
  SFX.pet(p.i, mood);
  if (age !== petAge(p)) {
    growthGems(p);
    celebrate();
    showToast(p.name + ' 长大了！进入' + ageName(p) + '期 · 蓝钻 +' + petAge(p));
  }
}
let caring = false,
  pendingPet = null;
const drinkInterval = 5 * 60 * 1000;
// 薄荷柠檬水、薄荷茶保留原来的轻食菜单位置。
const isDrink = i => menuGroups.饮品.includes(i) || i === 9 || i === 15;
function drinkWait(g, i, now = Date.now()) {
  return isDrink(i) ? Math.max(0, Math.ceil(((g.nextDrinkAt || 0) - now) / 1000)) : 0;
}
function kitchenView(g) {
  const i = g.meal || 0,
    [name, ids, tip] = recipes[i];
  const mix = g.cooking,
    ready = mix && mix.end <= Date.now();
  const missing = ids.filter((j) => !g.stock[j]);
  const machine = [0, 1, 0, 2, 3, 1, 6, 2, 0, 4, 5, 2, 0, 3, 2, 4][i];
  const group = Object.keys(menuGroups).find((k) => menuGroups[k].includes(i));
  const first = g.tastingDay !== state.day && i === 3;
  const bonus = '体力 +' + mealReward(i) + ' · 金币 +' + mealCoins(i) + (first ? ' · 今日首份红钻 +1' : '');
  const caption = ready ? '享用料理' : missing.length ? '去种' + cropName(missing[0]) : '开始制作';
  function cook() {
    if (drinkWait(g, i)) return;
    if (g.cooking) {
      if (g.cooking.end > Date.now()) return;
      [
        null,
        () => (g.salad = Date.now() + 45000),
        () => state.orders.forEach((o) => (o.left += 30)),
        () => (state.luck = Math.min(100, state.luck + 50)),
        null,
        () => state.orders.forEach(o=>o.left+=15),
        () => (state.frenzyCharges += 8),
        () => (state.double = (state.double || 0) + 1),
        () => (state.luck = Math.min(100, state.luck + 12)),
        () => state.orders.forEach((o) => (o.left += 25)),
        () => (g.seeds += 4),
        () => (state.luck = Math.min(100, state.luck + 8)),
        null,
        null,
        () => (state.double = (state.double || 0) + 2),
        null,
      ][i]?.();
      if (isDrink(i)) g.nextDrinkAt = Date.now() + drinkInterval;
      grantHome(mealReward(i));
      state.coins += mealCoins(i);
      if (first) {
        if (g.tastingDay !== state.day) g.tasted = [];
        g.tastingDay = state.day;
        (g.tasted ??= []).push(i);
        state.diamonds++;
      }
      g.cooking = null;
      SFX.playWinStage();
      const thanks = document.createElement('span');
      thanks.className = 'meal-gift';
      thanks.textContent = bonus + (tip ? ' · ' + tip : '');
      $('app-shell').append(thanks);
      setTimeout(() => thanks.remove(), 1800);
      return;
    }
    if (missing.length) {
      g.crop = missing[0];
      g.tab = 1;
      return;
    }
    $('toast-box').replaceChildren();
    ids.forEach((j) => g.stock[j]--);
    SFX.cue(['blend', 'stir', 'oven', 'soup', 'stir', 'stir', 'grill'][machine]);
    g.cooking = { end: Date.now() + 3400 };
    SFX.playWaterPour();
  }
  return (
    '<section class="kitchen ' +
    (ready ? 'served' : mix ? 'mixing' : 'prep') +
    '" style="background-image:url(' +
    SPRITES.kitchen +
    ')">' +
    '<div class="cook-menu"><div class="menu-tabs">' +
    Object.entries(menuGroups)
      .map(([n, ids]) =>
        button(n, () => {
          if (!mix) g.meal = ids[0];
        }),
      )
      .join('') +
    '</div><div class="recipe-book">' +
    recipes
      .map(([n], j) =>
        !menuGroups[group].includes(j)
          ? ''
          : button(pic(dishKey(j)) + '<small>' + n + '</small>', () => {
              if (!mix) g.meal = j;
            }),
      )
      .join('') +
    '</div>' +
    '</div><div class="recipe-note"><b>' +
    name +
    '</b>' +
    (tip ? ' · ' + tip : '') +
    '<div class="meal-reward">' +
    bonus +
    '</div>' +
    '<div>' +
    ids.map((j) => pic(produceKey(j)) + cropName(j) + ' ×' + g.stock[j]).join(' ') +
    '</div></div>' +
    '<div class="worktop tool' +
    machine +
    '">' +
    (ready
      ? pic(dishKey(i)) + ([2, 3, 4, 6].includes(machine) ? '<i></i><i></i><i></i>' : '')
      : pic(machine <= 2 ? 'cook' + machine : 'pan' + (machine - 3)) +
        (mix
          ? '<div class="ingredients">' +
            (machine <= 2 ? pic(dishKey(i)) : '') +
            '</div>' +
            ids.map((j, k) => '<span style="--i:' + k + '">' + pic(produceKey(j)) + '</span>').join('') +
            ([1, 3].includes(machine) ? '<em>' + pic('cook3') + '</em>' : '')
          : '')) +
    '</div><div class="cook-bottom">' +
    (mix && !ready ? '<progress max="3400" value="0"></progress>' : button(caption, cook)) +
    (isDrink(i) ? '<small class="drink-rule">所有饮品每 5 分钟可喝一杯</small>' : '') +
    '</div></section>'
  );
}
function kitchenBind(el, g) {
  const group = Object.keys(menuGroups).find((k) => menuGroups[k].includes(g.meal || 0));
  el.querySelectorAll('.menu-tabs button').forEach((b) => {
    b.classList.toggle('current', b.textContent === group);
    b.disabled = !!g.cooking;
  });
  el.querySelectorAll('.recipe-book button').forEach((b, j) => {
    b.classList.toggle('current', menuGroups[group][j] === (g.meal || 0));
    b.disabled = !!g.cooking;
  });
  const meter = el.querySelector('.cook-bottom progress');
  if (!meter) return;
  const delay = 3400 - (g.cooking.end - Date.now());
  el.querySelectorAll('.worktop *').forEach((node) =>
    node.getAnimations().forEach((anim) => (anim.currentTime = delay)),
  );

  const timer = setInterval(() => {
    if (!meter.isConnected || !g.cooking) return clearInterval(timer);
    const ms = g.cooking.end - Date.now();
    meter.value = 3400 - ms;
    if (ms <= 0) {
      clearInterval(timer);
      SFX.playTubeDone();
      refreshPage();
    }
  }, 65);
}

const dailyPetLimit = 5;
const petWishes = [
  ['有点失落', '摸摸头', '梦见你坐船走了……摸摸我的头好吗？', '原来你一直在，心里暖暖的。'],
  ['肚子饿', '喂食', '闻到厨房的香味了，能分我一小口吗？', '吃饱了！留一口给你……咦，吃完了。'],
  ['闷闷不乐', '散步', '今天海风真好，带我出去走走吧。', '刚才那只小螃蟹，跑得比我还快！'],
  ['困倦', '睡觉', '昨晚数浪花数得太晚，想睡一觉。', '呼……这次梦见了星星。'],
  ['想你了', '聊天', '有好多话想告诉你，陪我聊聊吧。', '说出来舒服多了，谢谢你听我讲。'],
];
function petDay(p) {
  if (p.visit?.day !== state.day) {
    const code = ((state.day - 1) * 7 + 3 + p.i * 5) % 9;
    p.visit = { day: state.day, used: 0, wish: code < 5 ? code : -1 };
    p.say = petWishes[code]?.[2] || petLines[p.i][state.day % petLines[p.i].length];
  }
  return p.visit;
}
function canPlay(p) {
  if (petDay(p).used < dailyPetLimit) return true;
  showToast('它睡着了，明天再来吧。');
  return false;
}
function spendVisit(p, action) {
  const v = petDay(p),
    wish = petWishes[v.wish];
  v.used++;
  if (wish && wish[1] === action) {
    v.wish = -1;
    v.happy = true;
    p.say = wish[3];
    react(p, action === '睡觉' ? 3 : 2, 2);
    SFX.cue('upgrade');
    showToast('达成心愿 · 额外亲密度 +2');
  } else if (wish && v.used === 3) p.say = wish[2];
  if (v.used >= dailyPetLimit && !p.end) p.say = '今天一起玩了好多次，明天见呀。';
}
function petView(g) {
  const p = g.pets[g.pet];
  const visit = p && petDay(p),
    wish = petWishes[visit?.wish];
  const room =
    '<div class="petroom">' + (p ? petActor(p, g.pet, true) : '') + '<div class="pet-effects"></div></div>';
  if (!p)
    return room + button('免费领养', () => (sheet = '领养')) + (sheet ? popup('领养', adoption(g)) : '');
  const target = Math.min(330, petLevel(p) * 30);
  const name = escapeName(p.name);
  const profile =
    '<div class="pet-profile">' +
    button(name + ' <i>✎</i>', () => (sheet = '改名')) +
    '<small>' +
    ageName(p) +
    ' · Lv.' +
    petLevel(p) +
    ' · 帮忙 ×' +
    petPower(p) +
    '</small><small class="pet-mind">' +
    (visit.used >= dailyPetLimit
      ? '休息中'
      : wish
        ? wish[0] + ' · 想' + wish[1]
        : visit.happy
          ? '心花怒放'
          : '心情不错') +
    '<br>' +
    (petLevel(p) >= 6
      ? p.end
        ? '探险中'
        : p.active
          ? '送货 ' + (60 - (g.shift || 0)) + ' 秒'
          : '休息中'
      : 'Lv.6 送货') +
    ' · 互动 ' +
    visit.used +
    ' / ' +
    dailyPetLimit +
    '</small><div class="bond"><progress value="' +
    p.aff +
    '" max="' +
    target +
    '"></progress><span>♥ ' +
    p.aff +
    ' / ' +
    target +
    '</span></div></div>';
  const say =
    '<div class="petline">' +
    (p.end ? '我去寻宝啦，等我回来！' : escapeName(p.say || petLines[p.i][0])) +
    '</div>';
  const menu =
    button('聊天', () => petAction('聊天')) +
    button(caring ? '收起' : '照顾', () => (caring = !caring)) +
    button('伙伴们', () => (sheet = '伙伴们')) +
    button('领养', () => (sheet = '领养')) +
    (state.night ? button(sleepLabel(), sleepNight) : '');
  const tools = [
    ['摸摸头', 0],
    ['喂食', 1],
    ['散步', 2],
    ['睡觉', 3],
    [p.active ? '休息' : '帮忙', 5],
    ['探险', 4],
  ];
  const tray = p.end
    ? '<div class="outing">' + pic('care7') + '<span>探险中 <b data-end="' + p.end + '"></b></span></div>'
    : caring
      ? '<div class="care-tray">' +
        tools
          .map(([label, n]) => button(pic('care' + n) + '<span>' + label + '</span>', () => petAction(label)))
          .join('') +
        '</div>'
      : '';
  const card = room + profile + say + menu + tray;
  function petAction(action) {
    if (p.end) return;
    if (!['休息', '帮忙'].includes(action) && !canPlay(p)) return;
    if (action === '探险') {
      sheet = '出发';
      return;
    }
    if (action === '帮忙' && g.pets.filter((x) => x.active).length >= 3) {
      p.say = '已经有三位小伙伴帮忙啦，先让一位休息吧。';
      return;
    }
    let food;
    if (action === '喂食') {
      const i = g.stock.findIndex((n) => n > 0);
      if (i < 0) {
        if (state.coins < 5) {
          p.say = '肚子咕噜咕噜，去农场摘点吃的吧。';
          return;
        }
        sheet = '点心';
        return;
      }
      g.stock[i]--;
      food = produceKey(i);
    }
    act(action, food);
  }
  function act(action, food) {
    if (action === '探险') p.end = Date.now() + expeditionMinutes() * 60000;
    if (action === '休息' || action === '帮忙') {
      p.active = action === '帮忙';
      if (p.visit.used >= dailyPetLimit) return;
    }
    if (action === '聊天') talk(p);
    else {
      p.say = {
        摸摸头: '再挠挠耳朵后面，好舒服呀！',
        喂食: '好香！最后一口也吃掉啦。',
        散步: '跟上我，去追那只球！',
        睡觉: '呼……梦里也要一起玩。',
        休息: '我在垫子上歇会儿。',
        帮忙: '交给我吧！' + petSkills[p.i],
        探险: '出发！给你带件礼物回来。',
      }[action];
      react(
        p,
        ['睡觉', '休息'].includes(action) ? 3 : 2,
        { 摸摸头: 1, 喂食: 3, 散步: 2, 睡觉: 1 }[action] || 0,
      );
    }
    sheet = '';
    if (!['休息', '帮忙'].includes(action)) spendVisit(p, action);
    pendingPet = { action, food };
  }
  if (sheet === '出发')
    return (
      card +
      popup(
        '海岸探险',
        row(
          'care4',
          '出发 ' + expeditionMinutes() + ' 分钟',
          '途中暂停帮忙。归来带回 ' + expeditionGold() + ' 金币、1 蓝钻、种子和家具。',
          button('出发', () => act('探险')),
        ),
      )
    );
  if (sheet === '点心')
    return (
      card +
      popup(
        '喂食',
        row(
          'care1',
          '没有收获的作物',
          '可以去农场种菜，也可以购买一份点心。',
          button('5 金币', () => pay(5, 0, () => act('喂食', 'care1'))),
        ),
      )
    );
  if (sheet === '改名')
    return (
      card +
      popup(
        '伙伴名牌',
        '<input id="nickname" maxlength=10 value="' +
          name +
          '">' +
          button('保存', () => {
            p.name = escapeName($('nickname').value.trim()) || species[p.i];
            sheet = '';
          }) +
          '<p>' +
          petSkills[p.i] +
          ' · 能力 ×' +
          petPower(p) +
          '</p>',
      )
    );
  if (sheet === '领养') return card + popup(sheet, adoption(g));
  if (sheet === '伙伴们')
    return (
      card +
      popup(
        sheet,
        g.pets
          .map((x, i) =>
            row(
              petFrame(x),
              escapeName(x.name),
              ageName(x) + ' · ' + petSkills[x.i] + (x.end ? ' · 探险中' : x.active ? ' · 帮忙中' : ''),
              button('作伴', () => {
                g.pet = i;
                sheet = '';
                caring = false;
              }),
            ),
          )
          .join(''),
      )
    );
  return card;
}
function animateCompanion(b, p, frames) {
  const room = b.parentElement,
    fx = room.querySelector('.pet-effects');
  const command = pendingPet;
  pendingPet = null;
  let started = performance.now(),
    action = command?.action || '等待',
    last = -1,
    next = started + 5000;
  const duration = {
    摸摸头: 2200,
    喂食: 2800,
    散步: 3900,
    睡觉: 7100,
    休息: 5000,
    帮忙: 2000,
    聊天: 1900,
    探险: 2100,
    等待: 0,
    伸展: 2400,
  };
  function pose(n) {
    if (n === last) return;
    last = n;
    b.dataset.pose = n;
    frames.forEach((img, i) => img.classList.toggle('pose', i === n));
  }
  const prop = (key, cls) => {
    const obj = document.createElement('span');
    obj.className = cls;
    obj.innerHTML = pic(key);
    fx.appendChild(obj);
    return obj;
  };
  const leap = [{ translate: '0 0' }, { translate: '0 -25px' }, { translate: '0 0' }];
  function play(a) {
    const t = duration[a];
    b.dataset.move = a;
    if (a === '摸摸头') prop('care0', 'brush');
    if (a === '喂食') SFX.cue('snack');
    if (a === '喂食') prop(command.food, 'snack');
    if (a === '散步') {
      prop('care2', 'toy');
      b.animate(
        [
          { left: '50%' },
          { left: '73%', offset: 0.23 },
          { left: '70%', offset: 0.32 },
          { left: '24%', offset: 0.68 },
          { left: '50%' },
        ],
        { duration: t, easing: 'ease-in-out' },
      );
    }
    if (a === '探险') {
      prop('care4', 'packing');
      b.animate(
        [
          { left: '50%', opacity: 1 },
          { left: '56%', opacity: 1, offset: 0.4 },
          { left: '115%', opacity: 0 },
        ],
        { duration: t, fill: 'forwards' },
      );
    }
    if (a === '帮忙') prop('care5', 'medallion');
    if (['聊天', '帮忙'].includes(a)) b.animate(leap, { duration: 440, iterations: 2 });
    if (['摸摸头', '喂食', '聊天', '帮忙'].includes(a))
      for (let i = 0; i < 4; i++) {
        const heart = prop('care8', 'affection');
        heart.style.setProperty('--drift', -45 + i * 29 + 'px');
        heart.style.animationDelay = i * 0.24 + (a === '喂食' ? 1 : 0) + 's';
      }
  }
  if (p.end && action !== '探险') {
    b.hidden = true;
    return;
  }
  play(action);
  b.onclick = () => {
    if (p.end || !canPlay(p)) return;
    caring = true;
    react(p, 2, 1);
    p.say = '嗯，就是这里！';
    spendVisit(p, '摸摸头');
    pendingPet = { action: '摸摸头' };
    saveState();
    refreshPage();
  };
  function step() {
    const now = performance.now(),
      dt = now - started,
      t = duration[action];
    if (dt >= t) {
      if (action === '探险') {
        b.hidden = true;
        return;
      }
      if (p.visit.used >= dailyPetLimit) {
        pose(3);
        return;
      }
      if (p.visit.wish >= 0) {
        pose(now % 4800 < 1400 ? 6 : 0);
        return;
      }
      if (now > next && !document.hidden) {
        action = '伸展';
        started = now;
        next = now + 5800 + Math.random() * 4300;
        play(action);
      } else {
        pose(0);
        return;
      }
    }
    let n = 0;
    if (action === '散步' || action === '探险') {
      b.style.setProperty('--dir', action === '散步' && dt > 1040 && dt < 2740 ? -1 : 1);
      n = [1, 7, 1, 0][Math.floor(dt / 155) % 4];
    } else if (action === '喂食') n = dt < 450 ? 0 : dt < 2150 ? [5, 5, 0][Math.floor(dt / 210) % 3] : 2;
    else if (action === '休息' || action === '睡觉') n = dt < 480 ? 6 : 3;
    else if (action === '伸展') n = dt < 650 ? 4 : dt < 1650 ? 6 : 2;
    else n = dt < 500 ? 4 : 2;
    pose(n);
  }
  step();
  const timer = setInterval(() => {
    if (!b.isConnected) return clearInterval(timer);
    step();
  }, 85);
}
function gardenBind(el) {
  const sky = el.querySelector('.sky');
  if (sky) {
    $('shop-modal-title').innerHTML =
      '<span class="sky-name">观星台</span><small id="sky-gems">' + pic('azure0') + state.blue + '</small>';
    document.querySelectorAll('.rain').forEach((e) => e.remove());
  }
  const stage = el.querySelector(
    '.sky,.map-inner,.field,.gd-island,.cottage,.outing-scene,.petroom,.kitchen',
  );
  if (stage) sceneLife(stage);
  el.querySelectorAll('.house-piece').forEach((piece) => {
    const type = { 2: 'disc', 3: 'tank', 5: 'hot-tea', 7: 'lamp', 11: 'keys' }[piece.dataset.piece];
    if (!type) return;
    const motion = document.createElement('div');
    motion.className = 'house-motion ' + type;
    motion.innerHTML = '<i></i><i></i><i></i>';
    piece.append(motion);
  });
  const g = state.garden;
  if (g.tab === 5) cottageBind(el, g);
  if (g.tab === 4) kitchenBind(el, g);
  el.querySelectorAll('.seed-tabs button').forEach((b) =>
    b.classList.toggle('current', b.textContent === seedsTab),
  );
  const actions = {
    收起: 'action1',
    聊天: 'action0',
    照顾: 'action1',
    伙伴们: 'action2',
    领养: 'action3',
    免费领养: 'action3',
    家具箱: 'ui_chest',
    购买家具: 'decor0',
    照顾伙伴: 'action2',
    今日手记: 'action8',
    睡到明天: 'cub3',
    一键播种: 'action6',
    浇水: 'action4',
    全部收获: 'action5',
    仓库: 'ui_chest',
    厨房: 'action7',
  };
  el.querySelectorAll('.garden > button,.farm-tools > button,.yard-tools > button').forEach((b, i) => {
    const name = b.textContent.trim();
    b.className = 'scenic-action';
    b.style.setProperty('--slot', i === 4 ? 2 : Math.floor(i / 2));
    b.classList.add(i % 2 ? 'east' : 'west');
    if (g.tab === 3)
      (b.classList.toggle('east', i >= 2 && i < 4),
        b.classList.toggle('west', i < 2 || i === 4),
        b.style.setProperty('--slot', i === 4 ? 2 : i % 2));
    b.innerHTML = pic(actions[name]) + '<span>' + name + '</span>';
  });
  el.querySelectorAll('[data-move]').forEach((b) => {
    const d = g.decor[b.dataset.move];
    bindFurniture(b, d, () => {
      chosen = +b.dataset.move;
      sheet = '家具';
      refreshPage();
    });
  });
  const root = el.querySelector('.garden');
  root.querySelectorAll('[data-actor]').forEach((b) => {
    const p = g.pets[b.dataset.actor],
      frames = b.querySelectorAll('img'),
      room = !!b.closest('.petroom');
    if (room) {
      animateCompanion(b, p, frames);
      return;
    }
    let next = 0,
      walk = 0,
      x = parseInt(b.style.left),
      pose = -1;
    b.onclick = () => {
      g.pet = +b.dataset.actor;
      g.tab = 3;
      petDay(p);
      sheet = room ? '照顾' : '';
      saveState();
      refreshPage();
    };
    const timer = setInterval(() => {
      if (!b.isConnected || !$('modal-shop').classList.contains('open')) return clearInterval(timer);
      const now = Date.now();
      if (now > next && (now > (p.until || 0) || !next)) {
        next = now + 4200 + Math.random() * 3400;
        if (!room && Math.random() < 0.76) {
          const dest = 16 + Math.random() * 68;
          b.style.setProperty('--dir', dest < x ? -1 : 1);
          x = dest;
          b.style.left = x + '%';
          b.style.top = 48 + Math.random() * 32 + '%';
          walk = now + 2450;
        } else if (now > p.until) {
          p.mood = Math.random() < 0.4 ? 3 : 2;
          p.until = now + 2300;
        }
      }
      const n =
        p.until > now && p.mood !== 1
          ? p.mood
          : walk > now || (p.until > now && p.mood === 1)
            ? Math.floor(now / 240) % 2
            : 0;
      if (n !== pose) {
        pose = n;
        frames.forEach((f, i) => f.classList.toggle('pose', i === n));
        b.dataset.pose = n;
      }
    }, 140);
  });
  const drinkButton = root.querySelector('.cook-bottom:has(.drink-rule) button');
  const drinkCaption = drinkButton?.textContent;
  function update() {
    if (drinkButton) {
      const t = drinkWait(g, g.meal || 0);
      drinkButton.disabled = t > 0;
      drinkButton.textContent = t ? '下一杯 ' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') : drinkCaption;
    }
    const hint = root.querySelector('.farm-hint');
    if (hint) hint.textContent = farmMessage.until > Date.now() ? farmMessage.text : farmHint;
    root.querySelectorAll('[data-end]').forEach((e) => {
      const t = remain(+e.dataset.end);
      e.textContent = t ? Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') : '收获';
      if (e.closest('.oyster-row')) {
        const item = e.closest('button').querySelector('.oyster');
        if (!t && !item.classList.contains('open')) item.classList.add('open');
      }
      if (e.dataset.plot !== undefined) {
        const item = g.plots[+e.dataset.plot],
          img = e.previousElementSibling;
        const stage = plantStage(item);
        if (img.dataset.phase && img.dataset.phase !== stage && motionAllowed()) {
          img.animate(
            [
              { scale: 0.65, translate: '0 12px' },
              { scale: 1.22, translate: '0 -7px', offset: 0.64 },
              { scale: 1, translate: '0 0' },
            ],
            { duration: 510 },
          );
        }
        if (img.dataset.phase !== stage) {
          img.src = SPRITES[stage];
          img.dataset.phase = stage;
        }
        e.classList.toggle('ripe', !t);
      }
    });
  }
  update();
  const timer = setInterval(() => {
    if (!root.isConnected || !$('modal-shop').classList.contains('open')) return clearInterval(timer);
    update();
    if (g.pets.some((p) => p.end && !remain(p.end))) {
      gardenRewards();
      saveState();
      refreshPage();
    }
  }, 1000);
}

// 百分比坐标随视窗缩放；旧版的六个格位仅在迁移时使用。
function furnitureEnergy(i) {
  const base = {1: 8, 5: 10, 8: 6, 11: 15}[i];
  return base ? base + 2 * Math.floor(state.playerLv / 5) : 0;
}
function furnitureLabel(i) {
  if (i === 0) return sleepLabel();
  const amount = furnitureEnergy(i);
  return roomItems[i][2] + (amount ? ' · 体力 +' + amount : '');
}
const roomItems = [
  ['贝壳床', 0, '睡到明天', 44, 22, 23],
  ['珊瑚沙发', 0, '歇脚', 39, 64, 49],
  ['留声机', 125, '听唱片 · 幸运 +10', 17, 70, 24],
  ['小海湾鱼缸', 180, '喂鱼 · 金币 +3', 19, 15, 53],
  ['散尾葵', 60, '浇花 · 速生种子 +1', 25, 87, 15],
  ['午茶桌', 95, '下午茶', 23, 58, 67],
  ['橡木书柜', 210, '读游记 · 幸运 +3', 29, 51, 14],
  ['暖光落地灯', 80, '开灯 · 幸运 +5', 28, 42, 36],
  ['花织毯', 75, '伸展', 58, 58, 64],
  ['鎏金穿衣镜', 245, '整理仪容 · 全员耐心 +10 秒', 26, 89, 39],
  ['绣球花篮', 90, '摘花 · 金币 +2', 13, 32, 59],
  ['海风钢琴', 320, '弹奏', 33, 19, 80],
  ['童梦宝箱', 390, '寻宝 · 红钻 +1', 18, 83, 81],
];
let roomEffect = null,
  arranging = null;
function arrangeTray(home) {
  const visible = roomItems.map((_, i) => i).filter((i) => home.positions[i] && !home.positions[i].stored);
  if (arranging == null)
    return (
      '<span>按住拖动</span>' +
      button('布置', () => (arranging = 0)) +
      button('家具箱', () => (sheet = '屋内家具'))
    );
  if (!visible.includes(arranging)) arranging = 0;
  const i = arranging;
  return (
    button(roomItems[i][0] + ' ›', () => (arranging = visible[(visible.indexOf(i) + 1) % visible.length])) +
    sizeTools(home.positions[i]) +
    button('完成', () => (arranging = null))
  );
}

function passNight() {
  if (state.openSeconds < 240)
    return showToast('今天还需营业 ' + (240 - state.openSeconds) + ' 秒才能提前打烊');
  const curtain = document.createElement('div');
  curtain.className = 'goodnight';
  const pet = state.garden.pets[state.garden.pet];
  curtain.innerHTML =
    pic('indoor0') + (pet && !pet.end ? '<span>' + pic(petFrame(pet, 3)) + '</span>' : '') + '晚安，明天见';
  document.body.append(curtain);
  state.night = true;
  sleepNight();
  setTimeout(() => curtain.remove(), motionAllowed() ? 1850 : 100);
}
function cottageView(g) {
  const home = (g.home ??= { used: [], positions: {} });
  if (!home.positions) {
    home.positions = {};
    (home.slots || []).forEach((slot, i) => {
      if (slot != null) home.positions[i] = { x: 25 + (slot % 2) * 50, y: 17 + Math.floor(slot / 2) * 32 };
    });
    delete home.slots;
  }
  for (const i of [0, 1, 4, 8]) home.positions[i] ??= { x: roomItems[i][4], y: roomItems[i][5] };
  if (home.day !== state.day) {
    home.day = state.day;
    home.used = [];
  }
  const pieces = roomItems
    .map(([name, , , size], i) => {
      const pos = home.positions[i];
      if (!pos || pos.stored) return '';
      const label = i && home.used.includes(i) ? '今日已领' : furnitureLabel(i);
      return (
        '<button class="house-piece" aria-label="' +
        name +
        ' ' +
        label +
        '" title="' +
        name +
        ' · ' +
        label +
        '" aria-pressed="' +
        (arranging === i) +
        '" data-piece="' +
        i +
        '" style="left:' +
        pos.x +
        '%;top:' +
        pos.y +
        '%;--size:' +
        (size * (pos.zoom || 100)) / 100 +
        ';z-index:' +
        (i === 8 ? 0 : 1 + Math.round(pos.y)) +
        '">' +
        pic('indoor' + i) +
        '</button>'
      );
    })
    .join('');
  return (
    '<section class="cottage ' +
    (state.night ? 'moon' : '') +
    '" style="background-image:url(' +
    SPRITES.cottage +
    ')"><div class="house-floor">' +
    pieces +
    '</div><div class="house-bar">' +
    arrangeTray(home) +
    '</div></section>' +
    (sheet === '睡到明天'
      ? popup(
          '睡到明天',
          row(
            'indoor0',
            '结束第 ' + state.day + ' 天',
            '营业满 4 分钟可提前打烊。睡醒补充 ' + sleepEnergy() + ' 体力，订单保留。',
            button('睡到明天', passNight),
          ),
        )
      : sheet === '屋内家具'
        ? popup(
            '小屋家具',
            roomItems
              .map(([name, price, , , x, y], i) => {
                const pos = home.positions[i];
                return row(
                  'indoor' + i,
                  name,
                  furnitureLabel(i),
                  pos
                    ? button(i === 0 ? '床归位' : pos.stored ? '摆放' : '收回', () => {
                        if (!i || pos.stored) {
                          Object.assign(pos, { x, y, stored: false });
                          roomEffect = i;
                        } else pos.stored = true;
                        sheet = '';
                      })
                    : button(price + ' 金币', () =>
                        pay(price, 0, () => {
                          home.positions[i] = { x, y };
                          g.xp += 10;
                          sheet = '';
                          roomEffect = i;
                        }),
                      ),
                );
              })
              .join(''),
          )
        : '')
  );
}
function bindFurniture(b, position, tap) {
  let start;
  b.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    start = [e.clientX, e.clientY];
    b.setPointerCapture(e.pointerId);
    b.style.zIndex = 150;
  };
  b.onpointermove = (e) => {
    if (!start || !e.isPrimary) return;
    b.style.translate = e.clientX - start[0] + 'px ' + (e.clientY - start[1]) + 'px';
  };
  b.onpointercancel = () => refreshPage();
  b.onpointerup = (e) => {
    if (!start || !e.isPrimary) return;
    const dx = e.clientX - start[0],
      dy = e.clientY - start[1];
    start = null;
    b.style.translate = '';
    b.style.zIndex = '';
    if (Math.hypot(dx, dy) < 6) return tap();
    const r = b.parentElement.getBoundingClientRect();
    const clampPos = (v, m) => Math.max(m, Math.min(100 - m, v));
    if (arranging != null && b.dataset.piece !== undefined) arranging = +b.dataset.piece;
    position.x = clampPos(
      parseFloat(b.style.left) + (100 * dx) / r.width,
      Math.min(45, (b.offsetWidth * 43) / r.width),
    );
    position.y = clampPos(
      parseFloat(b.style.top) + (100 * dy) / r.height,
      Math.min(45, (b.offsetHeight * 43) / r.height),
    );
    SFX.playDrop();
    saveState();
    refreshPage();
  };
  b.onclick = (e) => {
    if (e.detail === 0) tap();
  };
}
function cottageBind(el, g) {
  const home = g.home,
    floor = el.querySelector('.house-floor');
  function animate(b, i) {
    if (!motionAllowed()) return;
    b.querySelectorAll(':scope > i,.visiting-pet').forEach((n) => n.remove());
    const pet = g.pets[g.pet];
    if (i < 2 && pet && !pet.end) {
      const guest = document.createElement('span');
      guest.className = 'visiting-pet';
      guest.innerHTML = [1, 2, 3].map((n) => pic(petFrame(pet, n))).join('');
      b.append(guest);
      guest.animate(
        [
          { translate: '-65% 30%', opacity: 0 },
          { translate: '-24% -45%', opacity: 1, offset: 0.13 },
          { translate: '0 0', offset: 0.22 },
          { opacity: 1, offset: 0.87 },
          { opacity: 0 },
        ],
        { duration: 3300 },
      ).onfinish = () => guest.remove();
      setTimeout(() => (guest.dataset.pose = '1'), 520);
      if (i === 0) setTimeout(() => (guest.dataset.pose = '2'), 1150);
    }
    const item = b.querySelector('img');
    b.classList.add('using');
    setTimeout(() => b.classList.remove('using'), 2150);
    if (i === 2)
      item.animate([{ rotate: '-5deg' }, { rotate: '5deg' }, { rotate: '-5deg' }], {
        duration: 380,
        iterations: 5,
      });
    else spring(item);
    if (i === 3)
      for (let j = 0; j < 6; j++) {
        const grain = document.createElement('i');
        grain.className = 'feed-grain';
        b.append(grain);
        grain.animate(
          [
            { translate: '0 -55px' },
            { translate: (j - 3) * 6 + 'px 0', opacity: 1, offset: 0.52 },
            { translate: (j - 3) * 8 + 'px 32px', opacity: 0 },
          ],
          { duration: 1250, delay: j * 85, fill: 'both' },
        ).onfinish = () => grain.remove();
      }
    const chars = (['Z z z', '♡ ♡ ♡', '♫ ♪ ♬', '○ ◯ ○'][i] || (i === 11 ? '♪ ♫ ♬' : '✧ ✦ ✧')).split(' ');
    chars.forEach((c, j) => {
      const node = document.createElement('i');
      node.textContent = c;
      b.append(node);
      node.animate(
        [
          { opacity: 0, transform: 'translateY(0) scale(.5)' },
          { opacity: 1, offset: 0.25 },
          { opacity: 0, transform: 'translate(' + (j - 1) * 32 + 'px,-85px) scale(1.35)' },
        ],
        { duration: 1500, delay: j * 240, fill: 'both' },
      ).onfinish = () => node.remove();
    });
  }
  function use(i, b) {
    if (!i) {
      if (state.night) passNight();
      else {
        sheet = '睡到明天';
        refreshPage();
      }
      return;
    }
    SFX.cue(
      [
        'nap',
        'sofa',
        'record',
        'fish',
        'fish',
        'nap',
        'upgrade',
        'upgrade',
        'sofa',
        'upgrade',
        'fish',
        'record',
        'upgrade',
      ][i],
    );
    if (home.used.includes(i)) {
      animate(b, i);

      return;
    }
    home.used.push(i);
    if (furnitureEnergy(i)) grantHome(furnitureEnergy(i));
    if (i === 2) state.luck = Math.min(100, state.luck + 10);
    if (i === 3) state.coins += 3;
    if (i === 4) g.seeds++;
    if (i === 6) state.luck = Math.min(100, state.luck + 3);
    if (i === 7) state.luck = Math.min(100, state.luck + 5);
    if (i === 9) state.orders.forEach(o=>o.left+=10);
    if (i === 10) state.coins += 2;
    if (i === 12) state.diamonds++;
    roomEffect = i;
    saveState();
    renderAll();
    refreshPage();
    const anchor = el.querySelector('[data-piece="' + i + '"]');
    if (anchor) {
      const hint = document.createElement('strong');
      hint.className = 'room-hint';
      hint.textContent = furnitureLabel(i).split(' · ').pop();
      const wrap = anchor.parentElement;
      wrap.append(hint);
      hint.style.left = Math.max(18, Math.min(82, home.positions[i].x)) + '%';
      hint.style.top = home.positions[i].y + '%';
      setTimeout(() => hint.remove(), 1700);
    }
  }
  function fit() {
    const r = floor.getBoundingClientRect();
    if (!r.width || !r.height) return;
    floor.querySelectorAll('[data-piece]').forEach((b) => {
      const pos = home.positions[b.dataset.piece];
      const constrain = (v, radius) => Math.min(100 - radius, Math.max(radius, v)) + '%';
      b.style.left = constrain(pos.x, (b.offsetWidth * 44) / r.width);
      b.style.top = constrain(pos.y, (b.offsetHeight * 44) / r.height);
    });
  }
  fit();
  floor.querySelectorAll('[data-piece]').forEach((b) => {
    const i = +b.dataset.piece;
    if (i === roomEffect) {
      roomEffect = null;
      animate(b, i);
    }
    bindFurniture(b, home.positions[i], () => {
      b.style.zIndex = i === 8 ? 0 : 1 + Math.round(home.positions[i].y);
      if (arranging != null) {
        arranging = i;
        refreshPage();
        return;
      }
      use(i, b);
    });
  });
}

// Track only seconds in the open shop. Keep one pending delivery until a cell is free.
function petShift() {
  const g = state.garden;
  if (!g) return;
  const helpers = g.pets.filter((p) => p.active && !p.end && petLevel(p) >= 6);
  if (!helpers.length) return;
  g.shift = Math.min(60, (g.shift || 0) + 1);
  if (g.shift < 60) return;
  const index = findNearestEmptyCell(3);
  if (index < 0) return;
  const missing = computeOrderMatches().orderStatuses.flatMap((status, i) =>
    servingLocks[i]
      ? []
      : status.reqMatches.flatMap((cell, j) => (cell < 0 ? [state.orders[i].reqs[j]] : [])),
  );
  const item = missing.sort((a, b) => a.level - b.level)[0];
  if (!item) return;
  const pet = helpers[(g.helperIndex || 0) % helpers.length];
  g.helperIndex = (g.helperIndex || 0) + 1;
  g.shift = 0;
  const moving = motionAllowed();
  const tile = (state.board[index] = {
    kind: 'item',
    uid: nextUid(),
    chainId: item.chainId,
    level: item.level,
    inFlight: moving,
  });
  markDiscovered(tile.chainId, tile.level);
  renderAll();
  saveState();
  if (!moving) return;
  const actor = document.createElement('div');
  actor.className = 'counter-helper';
  actor.innerHTML = pic(petFrame(pet, 1));
  const img = actor.firstChild;
  $('app-shell').append(actor);
  const board = $('board-frame').getBoundingClientRect(),
    shell = $('app-shell').getBoundingClientRect();
  actor.style.top = board.top - shell.top - 54 + 'px';
  actor.animate(
    [
      { transform: 'translateX(-115%)' },
      { transform: 'translateX(7vw) translateY(-8px)', offset: 0.24 },
      { transform: 'translateX(7vw) scale(.91)', offset: 0.37 },
      { transform: 'translateX(7vw) translateY(-9px) scale(1.09)', offset: 0.45 },
      { transform: 'translateX(7vw)', offset: 0.72 },
      { transform: 'translateX(-115%)' },
    ],
    { duration: 1950, fill: 'both' },
  ).onfinish = () => actor.remove();
  const frames = [0, 1, 0, 1, 5, 5, 2, 2, 0, 1, 0];
  frames.forEach((n, j) =>
    setTimeout(() => {
      img.src = SPRITES[n >= 4 ? 'motion' + (pet.i * 4 + n - 4) : petFrame(pet, n)];
    }, j * 160),
  );
  const land = () => {
    if (state.board[index] !== tile || !tile.inFlight) return;
    tile.inFlight = false;
    tile.justLanded = true;
    renderAll();
    spring(getCellEl(index));
    saveState();
  };
  setTimeout(() => {
    if (state.board[index] !== tile || !tile.inFlight) return;
    const pos = centerOf(actor);
    if (!pos || document.querySelector('.scene-page.open,.modal-mask.open')) return land();
    SFX.pet(pet.i, 2);
    animateFlySVG(pos, getCellEl(index), ART.renderItem(tile.chainId, tile.level), 510, land, 54);
  }, 790);
  setTimeout(land, 1850);
}
