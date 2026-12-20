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
// Each sowing buys one seed. Speed seeds are separate growth boosters.
const seedPrices = [40,65,100,150,210,320,600,70,55,115,90,135,165,125,245,175,285,50,85];
function landPrice(count) {
  const n = Math.max(0,count-4);
  return 1500 + n * 350 + n * n * 25;
}
function grantHome(amount) {
 state.stamina+=amount;
 return amount;
}
const PET_MAX_LV = 30,
  PET_MAX_AFF = (PET_MAX_LV - 1) * 30;
function petLevel(p) {
  return Math.min(PET_MAX_LV, 1 + Math.floor((p?.aff || 0) / 30));
}
function petPower(p) {
  return +(1 + (petLevel(p) - 1) * 0.08).toFixed(2);
}
function activePetLimit() {
  return ownsBlue(21) ? 4 : 3;
}
function petVisitLimit(p) {
  return 8 + (ownsBlue(24) ? 2 : 0) + (p && petLevel(p) >= 25 ? 2 : 0);
}

function harvestPrize(i, count = 1) {
  const factor = 1 + (count - 1) * 0.25;
  return [
    Math.floor(Math.round(harvestEnergy[i] * factor * (1 + talent('harvest') + bonus('harvest'))) * 0.45),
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
const petEliteSkills = [
  '寻宝金币翻倍并有概率带回红钻',
  '订单金币额外 +4%',
  '农场收获体力额外 +15%',
  '合成掉落金币概率额外 +4%',
  '厨房料理体力额外 +12%',
  '游乐场体力奖励额外 +10%',
  '珍珠湾收益额外 +15%',
  '睡醒恢复体力额外 +15',
];
const petMilestones = [
  [6, '自动送货', '在岗定期送来订单缺货（见习店员 Lv.3 提前开启）'],
  [12, '闪光巧爪', '送货提速 4 秒，且有 25% 概率送来闪光 ✦ 商品'],
  [18, '默契协奏', '订单金币 +6%、亲手交单经验 +1，巡田秒熟将熟作物'],
  [25, '双份奇迹', '送货有 35% 概率一次送两件缺货，每日互动上限 +2'],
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
const decorKey = (i) => i===5 && SPRITES['swing-coast'] ? 'swing-coast' : (i >= 16 ? 'azure' + (i - 15) : 'decor' + i);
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
const mealCoins = i => Math.ceil(mealEnergy[i] / 4);
const menuGroups = { 饮品: [0, 2, 8, 12], 轻食: [1, 5, 9, 15], 热菜: [4, 6, 13, 14], 甜点: [3, 7, 10, 11] };
const cropName = (i) => GARDEN_CROPS[i].n;
const petAge = (p) => (p.aff >= 720 ? 4 : p.aff >= 510 ? 3 : p.aff >= 270 ? 2 : p.aff >= 90 ? 1 : 0);
const ageName = (p) => ['幼崽', '少年', '成年', '精英', '传奇'][petAge(p)];
const petFrame = (p, n = 0) => (petAge(p) >= 2 ? 'adult' : 'cub') + (p.i * 4 + n);
const escapeName = (t) => String(t).replace(/[<>&"']/g, '');
const remain = (t) => Math.max(0, Math.ceil((t - Date.now()) / 1000));
const effectLabels = {
  patience:'新客耐心', tip:'小费率', crit:'暴击率', harvest:'收获体力', cooking:'料理体力',
  arcade:'小游戏体力', sea:'赶海体力', sleep:'睡醒体力', gold:'订单金币', pearls:'珍珠收益',
  farm:'生长加速', delivery:'送货提速'
};
const shopEffects = {
  jade:['patience',5], coral:['crit',.03], bamboo:['harvest',.12], sapphire:['arcade',.12], royal:['gold',.1],
  cat:['gold',.04], pineapple:['cooking',.10], jelly:['patience',18], helm:['sea',.18], mermaid:['pearls',.15]
};
const yardEffects = [
  ['tip',.01],['sleep',12],['gold',.06],['harvest',.06],['farm',.05],['patience',8],
  ['patience',4],['tip',.01],['sea',.05],['sleep',4],['sea',.04],['cooking',.04],
  ['arcade',.08],['harvest',.03],['arcade',.04],['delivery',2],
  ['patience',10],['crit',.02],['sleep',20],['tip',.03],['arcade',.06],['pearls',.12],
  ['gold',.05],['harvest',.15],['sea',.15]
];
function effectText([key,value]) {
  return effectLabels[key]+' +'+(value<1?Math.round(value*100)+'%':value+(key==='sleep'?'':'秒'));
}
function furnitureRank(key) {
  return state?.garden?.ranks?.[key] || 1;
}
function yardEffect(i,lv=furnitureRank('yard'+i)) {
  const [key,base]=yardEffects[i];
  return [key, base+(lv-1)*(base<1?.01:key==='sleep'?3:1)];
}
function rankUp(key,lv) {
  if (lv>=10 || lv!==furnitureRank(key)) return;
  if (state.blue<lv) return showToast('还差 '+(lv-state.blue)+' 颗蓝钻');
  state.blue-=lv;
  (state.garden.ranks??={})[key]=lv+1;
  SFX.cue('upgrade');
  showToast('家具升到 '+(lv+1)+' 级');
}
function rankPanel(key,label) {
  const lv=furnitureRank(key);
  return '<div class="rank-panel"><b>Lv.'+lv+' · '+label(lv)+'</b>'+
    (lv===10?'已满级':'<small>下一级 · '+label(lv+1)+'</small>'+button('升级 · '+lv+' 蓝钻',()=>rankUp(key,lv)))+'</div>';
}
function yardRank(i) {
  return rankPanel('yard'+i,lv=>effectText(yardEffect(i,lv)));
}
function decorBonus(key) {
  const value = effect => effect?.[0]===key ? effect[1] : 0;
  let total=value(shopEffects[state?.skin])+value(shopEffects[state?.orn]);
  const seen=new Set();
  for (const d of state?.garden?.decor || []) {
    if (d.sample || d.stored || seen.has(d.i) || d.i>=16) continue;
    seen.add(d.i);
    total+=value(yardEffect(d.i));
  }
  for (const i of state?.blueOwned||[]) if(i<9) total+=value(yardEffect(16+i));
  return total;
}
function gardenBonus(k) {
  const g = state.garden;
  if (!g) return 0;
  let v = builds.reduce((a, b, i) => a + (g.builds.includes(i) && b[2] === k ? b[3] : 0), 0);
  for (const p of g.pets) {
    if (!p.active || p.end) continue;
    const f = petPower(p),
      lv = petLevel(p);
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
    if (lv >= 15) {
      if (k === 'treasureGold' && p.i === 0) v += 1;
      if (k === 'gold' && p.i === 1) v += 0.04;
      if (k === 'harvest' && p.i === 2) v += 0.15;
      if (k === 'mergeGold' && p.i === 3) v += 0.04;
      if (k === 'cooking' && p.i === 4) v += 0.12;
      if (k === 'arcade' && p.i === 5) v += 0.1;
      if (k === 'pearls' && p.i === 6) v += 0.15;
      if (k === 'sleep' && p.i === 7) v += 15;
    }
    if (lv >= 18) {
      if (k === 'gold') v += 0.06;
      if (k === 'orderXp') v += 1;
    }
  }
  return v + (k === 'crit' && g.salad > Date.now() ? 0.1 : 0);
}
function mealReward(i, perfect=false) {
  const base=Math.round(mealEnergy[i]*1.25*(1+talent('cooking')+bonus('cooking')+(ownsBlue(10)?0.1:0)));
  return perfect ? Math.round(base*1.5) : base;
}
function pearlReward(i) {
  const f = 1 + talent('pearls') + bonus('pearls');
  return [Math.round([15,30,60][i]*f), Math.round([2, 5, 12][i] * f)];
}
function cropSeconds(i) {
  const reduction = Math.min(0.5, gardenBonus('farm') + talent('farm_time') + (ownsBlue(11) ? 0.1 : 0));
  return Math.round(GARDEN_CROPS[i].t * (1 - reduction) * (1-decorBonus('farm')) * (1-.05*(state.garden?.facilities?.water||0)));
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
    const goldMult = gardenBonus('treasureGold') ? 2 : 1;
    state.coins += Math.round(2 * n * gardenBonus('treasure') * goldMult);
    grantHome(Math.round(n * gardenBonus('energy')));
    if (gardenBonus('treasureGold') && Math.random() < 0.08 * n) {
      state.diamonds++;
      showToast('金毛寻宝顺手衔回 1 颗红钻！');
    }
    if (gardenBonus('treasure') && Math.random() < 0.01 * n) give('mystery_box');
  }
  for (const p of g.pets)
    if (p.end && now >= p.end) {
      p.end = 0;
      trailFinish(g,p);
      p.aff = Math.min(PET_MAX_AFF, p.aff + (ownsBlue(24) ? 10 : 5));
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
// Use the same readiness check on the island map and in the arcade.
// Following a shortcut never grants energy. The normal harvest action does.
function readySupplies(g=state.garden) {
  if(!g) return [];
  const cards=[];
  const ripe=g.plots.flatMap((t,i)=>t && !remain(t.end) ? [i] : []);
  if(ripe.length) {
    const pages=ripe.map(i=>g.plotPages?.[i] || 0);
    const fieldPage=pages.includes(g.fieldPage) ? g.fieldPage : pages[0];
    cards.push({tab:1,icon:'farm0',label:'收菜',count:ripe.length,fieldPage});
  }
  if(g.opened?.includes(4) && g.cooking && !remain(g.cooking.end))
    cards.push({tab:4,icon:dishKey(g.meal||0),label:'料理',count:1});
  const pearls=g.opened?.includes(7) && g.oysters?.filter(t=>t && !remain(t)).length;
  if(pearls) cards.push({tab:7,icon:'shell_9',label:'开贝',count:pearls});
  return cards;
}
function openSupply(tab) {
  const route=readySupplies().find(card=>card.tab===tab);
  if(!route) return openArcadeModal();
  const g=state.garden;
  if(tab===1) g.fieldPage=route.fieldPage;
  g.tab=tab;
  page('家园');
}
function ensureGarden() {
  const g = (state.garden ??= {
    tab: 0,
    opened: [],
    xp: 0,
    last: Date.now(),
    plots: [null, null, null, null],
    crop: 0,
    stock: [],
    decor: [{ i: 0, x: 75, y: 50, zoom: 65 }],
    pets: [],
    builds: [],
    pet: 0,
    seeds: 0,
  });
  // Only relocate the untouched default cottage. Keep player-arranged positions.
  const first=g.decor[0];
  if(!g.yardVersion) {
    if(first?.i===0 && first.x===30 && first.y===40 && !first.zoom && !first.facing && !first.stored)
      Object.assign(first,{x:75,y:50,zoom:65});
    g.yardVersion=1;
  }
  g.opened ??= [3, 4];
  while (g.stock.length < GARDEN_CROPS.length) g.stock.push(0);
  return g;
}
function gardenHTML() {
  const g=ensureGarden();
  gardenRewards();
  if(g.tab===6 && sheet==='庭院布置' && yardDraft?.owner===g)return yardEditor(g);
  yardDraft=null;
  function enter(tab) {
    // Stop old harvest icons from covering the cottage or another district.
    document.querySelectorAll('.delivery-fx').forEach(el=>el.getAnimations().forEach(a=>a.cancel()));
    sheet = '';
    g.tab = tab;
    arranging = null;
    document.querySelector('.meal-gift')?.remove();
    $('toast-box').replaceChildren();
    $('shop-modal-body').scrollTop = 0;
  }
  if (!g.tab) {
    const supplies=readySupplies(g);
    const places = districts
      .map(([tab, name, level, price]) => {
        const locked = price && !g.opened.includes(tab);
        const pending = supplies.find(card=>card.tab===tab);
        const hint = tab===1 && g.ducks?.nest && !remain(g.ducks.nest.end) ? '鸭蛋可收取' : tab===6 && g.workshop?.job && !remain(g.workshop.job.end) ? '工坊可收获' : pending ? '可领取 ×'+pending.count :
          state.night && tab===5 ? '过夜 +'+sleepEnergy()+' 体力' :
          state.night && tab===1 ? (state.shift.tomorrow===0?'雨后全熟':'过夜生长 +2 分钟') :
          state.night && tab===3 && !locked && !g.pets.length ? '可免费领养' : '';
        return button(
          '<span>' +
            name +
            (locked
              ? '<small>Lv.' + level + ' · ' + price + ' 金币</small>'
              : hint
                ? '<small>' + hint + '</small>'
                : '') +
            '</span>',
          () => {
            if (!locked) {
              if(tab===1 && pending) g.fieldPage=pending.fieldPage;
              return enter(tab);
            }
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
      (state.night ? SPRITES['baymap-night'] : SPRITES.baymap) +
      ');--sign:url(' +
      SPRITES.baysign +
      ')"><div class="map-inner">' +
      places +
      '</div>' + (state.night ? nightReceipt() : '') + '</div>' +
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
    ([6,8].includes(g.tab) ? fortuneView(g) : '') +
    '</section>'
  );
}
function lagoonView(g) {
  const shells = (g.oysters ??= [0, 0, 0]);
  return (
    '<div class="outing-scene" style="background-image:url(' +
    SPRITES.lagoon +
    ')"><h2>珍珠湾</h2><div class="oyster-row">' +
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
            g.pearlPicked=true;
            homeSupply(state);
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
const fortunes = [
  [0,'初识','小店主',5,['水晶球里只有几片叶子。先种下去，明天再来看。','我还认不出你家的屋顶。窗边种一簇花吧。']],
  [40,'熟悉','老街坊',10,['我认得那条小路了。昨晚有只小螃蟹，沿路爬到了你家门口。','我路过你家时闻到了花香。明天给我留把椅子？']],
  [120,'信任','好朋友',18,['你把这片荒地照顾得这么好，我那袋月光种子也放心交给你了。','水晶球里有个人提着灯回家。你猜怎么着？那是我，正去找你喝茶呢。']],
  [300,'知己','我的知己',30,['来，把手放到水晶球上。这次换你告诉我，明年的海湾是什么模样。','今天我没带星盘。坐在你家花园里，听听风就知道明天是好天气。']]
];
function fortuneTier(g) {
  return fortunes.filter(f=>g.xp>=f[0]).length-1;
}
function fortuneView(g) {
  const level=fortuneTier(g), [,bond,title,luck,lines]=fortunes[level];
  const claimed=g.fortuneDay===state.day;
  const next=fortunes[level+1];
  const icon='<div class="seer-link '+(g.tab===8?'by-sky':'')+'">'+button(pic('tide_oracle')+'<span>占卜</span>',()=>{sheet='占卜';SFX.cue('star',1);})+'</div>';
  if (sheet!=='占卜') return icon;
  const gift='幸运 +'+luck+(level>=2?' · 速生种子 +'+(level-1):'');
  return icon+popup('占卜师 · 潮汐婆婆','<div class="seer-card">'+pic('tide_oracle')+
    '<b>'+bond+' · 繁荣度 '+g.xp+'</b><p>“'+title+'，'+lines[state.day%lines.length]+'”</p>'+
    '<small>'+(next?'繁荣度到 '+next[0]+' 时成为「'+next[1]+'」':'已是最亲近的朋友')+'</small>'+
    (claimed?'<p>今日已领</p>':button('领取祝福 · '+gift,()=>{
      if(g.fortuneDay===state.day) return;
      if(state.luck>=100 && level<2) return showToast('幸运已满，稍后再来吧');
      g.fortuneDay=state.day;
      state.luck=Math.min(100,state.luck+luck);
      g.seeds+=Math.max(0,level-1);
      SFX.cue('rare');
      showToast('潮汐婆婆的祝福 · '+gift);
    }))+'</div>');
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
    '<button class="actor' +
    (petAge(p) >= 4 ? ' pet-legend' : petAge(p) >= 3 ? ' pet-elite' : '') +
    '" data-actor="' +
    i +
    '" style="width:' +
    ((room ? 25 : 15) + Math.min(2, petAge(p)) * (room ? 6 : 3)) +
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
// Editing is transactional. New expedition finds may arrive while a layout is open.
let yardDraft;
function yardBackdrop() {
  return state.night ? SPRITES.nightyard : SPRITES['yard-coast'] || SPRITES.yard;
}
function yardPath(path={}) {
  return '<div class="y-path">'+yardTiles(path)+'</div>';
}
function yardTiles(path) {
  return Object.entries(path).map(([cell,k])=>{
    const x=Number(cell)%20,y=Math.floor(Number(cell)/20);
    if(!Number.isInteger(x)||x<0||y<6||y>=17||![3,5,7].includes(k))return '';
    return '<i data-path="'+Number(cell)+'" style="left:'+x*5+'%;top:'+y*5+'%">'+pic('shell_'+k)+'</i>';
  }).join('');
}
function startYard(g) {
  const items = g.decor.map(d => ({...d}));
  if (!items.some(d => d.sample)) {
    for (const [i,x,y] of [[5,55,62],[7,80,70],[3,16,55],[4,20,70],[9,85,60]]) {
      items.push({i,x,y,zoom:i===5?150:100,sample:true,stored:g.decor.length>1});
    }
  }
  yardDraft = {owner:g, items, path:{...g.pathTiles}, brush:3, original:g.decor.length, undo:[], group:0, index:items.findIndex(d=>d.sample)};
  sheet = '庭院布置';
}
function openYardEditor() {
  const g = ensureGarden();
  g.tab = 6;
  startYard(g);
  page('家园', undefined, '庭院布置');
}
function yardTurn(d) {
  // Render four facing directions from each single-view sprite, keeping its base upright.
  return ['none','scaleX(-.82) skewY(-6deg)','scaleX(-1)','scaleX(.82) skewY(6deg)'][d.facing || 0];
}
// Alternate layouts reference the same inventory. Never restore inventory quantities
// from a layout, even when new pieces have been bought since its creation.
function layoutPicker(g,draft) {
  if(!draft.picker)return '';
  const plans=g.layouts||[];
  function save(i) {
    if(plans[i] && draft.overwrite!==i){draft.overwrite=i;return;}
    (g.layouts??=[])[i]={
      tiles:{...draft.path},
      positions:draft.items.map(({i,x,y,zoom,facing,stored,sample})=>({i,x,y,zoom,facing,stored,sample}))
    };
    draft.overwrite=null;
    showToast('已保存方案 '+(i+1));
  }
  function apply(plan) {
    draft.checkpoint();
    const positions=new Map();
    for(const pos of plan.positions) {
      const key=pos.i+':'+!!pos.sample;
      if(!positions.has(key))positions.set(key,[]);
      positions.get(key).push(pos);
    }
    draft.items=draft.items.map(d=>{
      const pos=positions.get(d.i+':'+!!d.sample)?.shift();
      if(!pos || pos.i!==d.i || !!pos.sample!==!!d.sample)return {...d,stored:true};
      return {...d,x:pos.x,y:pos.y,zoom:pos.zoom,facing:pos.facing,stored:pos.stored};
    });
    draft.path={...plan.tiles};
    const visible=draft.items.findIndex(d=>!d.stored);
    draft.index=visible<0?0:visible;
    draft.group=0;
    draft.picker=false;
    draft.overwrite=null;
  }
  return '<aside class="y-plans"><b>我的庭院方案</b><p>保存会立即记录当前布置。套用后可以撤销，点击完成才会改动庭院。新增家具留在家具箱。</p>'+
    [0,1,2].map(i=>{
      const plan=plans[i];
      return '<div><span>方案 '+(i+1)+'<small>'+(plan?plan.positions.filter(p=>!p.stored).length+' 件 · '+Object.keys(plan.tiles).length+' 格路':'空位')+'</small></span>'+
        (plan?button('套用',()=>apply(plan)):'')+
        button(!plan?'保存':draft.overwrite===i?'确认覆盖':'覆盖',()=>save(i))+'</div>';
    }).join('')+button('继续布置',()=>{draft.picker=false;draft.overwrite=null;})+'</aside>';
}
function gardenBulletin(g) {
  if(g.ordersDay?.day!==state.day)g.ordersDay={day:state.day,claimed:[],crafted:0};
  return g.ordersDay;
}
function plotLevel(g,i) {
  const n=g.soil?.[i]||0;
  return n>=18?3:n>=8?2:n>=3?1:0;
}
function homeBoard(g) {
  const jobs=gardenBulletin(g);
  const plans=g.plans||0;
  const nav='<div class="y-sections">'+['邻里委托','建设图纸','田地成长'].map(n=>button(n,()=>sheet=n).replace('<button','<button aria-pressed="'+(n===sheet)+'"')).join('')+'</div>';
  const head=nav+'<p>第 '+state.day+' 天 · 图纸 '+plans+' 张 · 繁荣度 '+g.xp+'</p>';
  if(sheet==='田地成长') {
    const ids=plotIds(g);
    return head+'<p>每块地收获 3、8、18 次后升级，下一轮起生长时间分别缩短 5%、10%、15%。</p>'+
      '<div class="y-sections">'+fieldNames.map((n,i)=>button(n,()=>g.fieldPage=i).replace('<button','<button aria-pressed="'+((g.fieldPage||0)===i)+'"')).join('')+'</div>'+
      row('garden_spade','已开垦 '+ids.length+' / 16 块','可使用图纸开垦新地',button('去田里',()=>{g.tab=1;sheet='';}))+
      ids.map((i,j)=>{
        const lv=plotLevel(g,i),n=g.soil?.[i]||0;
        return row('soil','田地 '+(j+1)+' · Lv.'+lv,'已收 '+n+' 次 · '+(lv===3?'满级':'再收 '+([3,8,18][lv]-n)+' 次升级'),'加速 '+lv*5+'%');
      }).join('');
  }
  if(sheet==='建设图纸') {
    const structures=[
      ['extra4','蓄水塔','新播种作物生长时间 −5% / 级','water'],
      ['duck-coast','保温鸭舍','每窝产蛋时间 −5 秒 / 级','duck'],
      ['tide_basket','烘焙炉','工坊生产时间 −4 秒 / 级','oven']
    ];
    const ids=plotIds(g);
    return head+'<p>每份委托奖励一张图纸。设施永久生效，下次生产起享受加成。</p>'+
      structures.map(([icon,n,desc,key])=>{
        const level=g.facilities?.[key]||0, cost=level+1;
        return row(icon,n+' · Lv.'+level,desc,level===3?'满级':button((level?'升级 ':'建造 ')+cost+' 张',()=>{
          if((g.plans||0)<cost)return showToast('还需 '+(cost-plans)+' 张图纸');
          g.plans-=cost;
          (g.facilities??={})[key]=level+1;
          g.xp+=5;
          SFX.cue('upgrade');
          showToast(n+' Lv.'+(level+1)+' · 繁荣度 +5');
        }));
      }).join('')+
      row('garden_spade','扩建'+fieldNames[g.fieldPage||0],'当前 '+ids.length+'/16 块 · 可到田地成长切换区域',ids.length===16?'已满':button('开垦 4 张',()=>{
        if((g.plans||0)<4)return showToast('还需 '+(4-plans)+' 张图纸');
        g.plans-=4;
        (g.plotPages??={})[g.plots.length]=g.fieldPage||0;
        g.plots.push(null);
        g.xp+=8;
        SFX.cue('plant');
        showToast('已开垦一块田 · 繁荣度 +8');
      }))+
      [7,5,4].map((i,j)=>row(decorKey(i),furniture[i],effectText(yardEffect(i))+' · 制作后进入家具箱',button('制作 '+(2+j)+' 张',()=>{
        if((g.plans||0)<2+j)return showToast('还需 '+(2+j-plans)+' 张图纸');
        g.plans-=2+j;
        g.decor.push({i,stored:true});
        g.xp+=10;
        SFX.cue('upgrade');
        showToast(furniture[i]+' 已入箱 · 繁荣度 +10');
      }))).join('');
  }
  const commissionCoins = Math.max(6, Math.round(6 + (state.playerLv - 1) * 4));
  function finish(i) {
    if(jobs.claimed.includes(i)||jobs.day!==state.day)return;
    jobs.claimed.push(i);
    g.plans=(g.plans||0)+1;
    g.xp+=3;
    state.coins+=commissionCoins;
    SFX.cue('upgrade');
    showToast('图纸 +1 · 金币 +'+commissionCoins+' · 繁荣度 +3');
  }
  const crops=g.stock.flatMap((n,i)=>n>0?[i]:[]);
  if(sheet==='委托选货')return head+'<p>选一份作物交给邻居，交货后将扣除库存。</p>'+
    crops.map(i=>row(produceKey(i),cropName(i),'库存 '+g.stock[i],button('交 1 份',()=>{
      if(g.stock[i]<1||jobs.claimed.includes(0))return;
      g.stock[i]--;
      finish(0);sheet='邻里委托';
    }))).join('');
  const egg=g.ducks?.eggs>0;
  return head+'<p>每天刷新三份委托。每份奖励 1 张图纸、'+commissionCoins+' 金币和 3 繁荣度。</p>'+
    row('farm0','菜摊补货','交出任意一种农产品 1 份',jobs.claimed.includes(0)?'已完成':button(crops.length?'挑选作物':'去农场',()=>{
      if(crops.length)sheet='委托选货';
      else {g.tab=1;sheet='';}
    }))+
    row('duck-coast','早餐店备货','交出鸭蛋 1 枚 · 库存 '+(g.ducks?.eggs||0),jobs.claimed.includes(1)?'已完成':button(egg?'交 1 枚':'去鸭舍',()=>{
      if(!egg){g.tab=1;sheet='海湾鸭舍';return;}
      if(g.ducks.eggs<1||jobs.claimed.includes(1))return;
      g.ducks.eggs--;
      finish(1);
    }))+
    row('tide_basket','工坊帮手','今天收取任意一件工坊成品 '+Math.min(1,jobs.crafted)+'/1',jobs.claimed.includes(2)?'已完成':button(jobs.crafted?'领奖':'去工坊',()=>{
      if(!jobs.crafted){sheet='海风工坊';return;}
      finish(2);
    }));
}

function yardEditor(g) {
  const draft = yardDraft, {items,index,group} = draft, selected=items[index];
  const name=d=>d.i<16?furniture[d.i]:blueGoods[d.i-16].name;
  const groupOf=d=>[3,7].includes(d.i)?2:[4,12,13].includes(d.i)?3:1;
  const pet=[g.pets[g.pet],...g.pets].find(p=>p&&!p.end)||{i:0,aff:0};
  const cheering=draft.cheer && Date.now()-draft.cheer<1200;
  const checkpoint=()=>{
    draft.undo.push({index,path:{...draft.path},items:items.map(d=>({...d}))});
    if(draft.undo.length>40)draft.undo.shift();
  };
  draft.checkpoint=checkpoint;
  const done=()=>{
    g.pathTiles=draft.path;
    g.decor=items.concat(g.decor.slice(draft.original));
    yardDraft=null;
    sheet='';
    SFX.cue('upgrade');
    showToast('庭院已保存');
  };
  const pieces=items.map((d,i)=>{
    if(d.stored)return '';
    const depth=Math.max(0,Math.min(1,(Number(d.y)-30)/50));
    return `<button class="y-piece" data-yard="${i}" aria-label="${name(d)}" aria-pressed="${i===index}" style="left:${Number(d.x)}%;top:${Number(d.y)}%;--yaw:${yardTurn(d)};--depth:${depth.toFixed(2)};--size:${yardWidths[d.i]*(d.zoom||100)/100};z-index:${i===index?120:Math.round(d.y)}">${pic(decorKey(d.i))}</button>`;
  }).join('');
  const halo=group!==4 && selected && !selected.stored ?
    `<div class="y-halo" style="left:${Math.max(18,Math.min(82,Number(selected.x)))}%;top:${Math.max(22,Number(selected.y)-13)}%">`+
    button('↻',()=>{checkpoint();selected.facing=((selected.facing||0)+1)%4;draft.cheer=Date.now();SFX.playTap();}).replace('<button','<button class="y-act-rot" aria-label="旋转" title="旋转"')+
    button('✕',()=>{checkpoint();selected.stored=true;draft.cheer=Date.now();SFX.playDrop();}).replace('<button','<button class="y-act-store" aria-label="收纳" title="收纳"')+
    button('✓',done).replace('<button','<button class="y-act-ok" aria-label="确认摆放" title="完成保存"')+
    '</div>' : '';
  const companions=group===4 ? '' :
    `<div class="y-companions${cheering?' cheering':''}" aria-hidden="true">`+
    `<i class="y-girl" style="background-image:url('${SPRITES['walker-coast']}')"></i>`+
    `<span class="y-buddy">${pic(petFrame(pet,cheering?2:0))}</span>`+
    (cheering?'<em>✦</em>':'')+
    '</div>';
  const strip=group===4 ? [3,5,7,0].map((k,j)=>button((k?pic('shell_'+k):pic('care0'))+'<span>'+['珊瑚','金砂','珍珠','擦除'][j]+'</span>',()=>draft.brush=k).replace('<button','<button aria-pressed="'+(draft.brush===k)+'"')).join('') : items.map((d,i)=> group && groupOf(d)!==group?'':button(pic(decorKey(d.i))+'<span>'+(d.stored?'摆放':i===index?'✓':name(d))+'</span>',()=>{
    if(d.stored) {
      checkpoint();
      place({decor:items},d);
      draft.cheer=Date.now();
    }
    draft.index=i;
  }).replace('<button','<button aria-pressed="'+(i===index)+'"')).join('');
  const topExtra=group===4 ? button('清空小径',()=>{checkpoint();draft.path={};}) : selected && selected.stored ?
    button('摆放',()=>{checkpoint();place({decor:items},selected);draft.cheer=Date.now();}) : '';
  return `<section class="garden y-layout" style="background-image:url(${yardBackdrop()})">
    <div class="y-canvas ${group===4?"y-paint":""}"><div class="y-grid"></div>${yardPath(draft.path)}${companions}${pieces}${halo}</div>
    <div class="y-controls">${button('取消',()=>{sheet='';yardDraft=null;})}${topExtra}${button('撤销',()=>{
      const last=draft.undo.pop();
      if(last)Object.assign(draft,last);
      else showToast('还没有改动');
    })}${button('方案',()=>draft.picker=true)}</div>
    ${layoutPicker(g,draft)}
    <footer><nav>${['全部','家具','植物','水景','道路'].map((n,j)=>button(n,()=>draft.group=j).replace('<button','<button aria-pressed="'+(group===j)+'"')).join('')}</nav>
    <div class="y-rack"><div>${strip || '<small>到花园购买家具</small>'}</div>${button('完成 ›',done)}</div>
    <small>${group===4?'沿草地拖动，铺出贝壳小径':name(selected)+' · '+(selected.sample?'装饰品':effectText(yardEffect(selected.i)))+' · 拖动或点地格摆放'}</small></footer>
    </section>`;
}
function bindYardEditor(root) {
  const draft=yardDraft, canvas=root.querySelector('.y-canvas');
  const strip=root.querySelector('.y-rack > div');
  const active=strip.querySelector('[aria-pressed=true]');
  if(active)strip.scrollLeft=active.offsetLeft-strip.clientWidth/2+active.offsetWidth/2;
  if(draft.picker)return;
  if(draft.group===4){
    canvas.onpointerdown=e=>{
      if(!e.isPrimary)return;
      canvas.setPointerCapture(e.pointerId);
      const r=canvas.getBoundingClientRect(), path=canvas.querySelector('.y-path');
      let changed=false;
      const draw=p=>{
        if(p.pointerId!==e.pointerId)return;
        const x=Math.floor(20*(p.clientX-r.left)/r.width),y=Math.floor(20*(p.clientY-r.top)/r.height);
        const id=y*20+x;
        if(x<0||x>=20||y<6||y>=17||(draft.path[id]||0)===draft.brush)return;
        if(!changed)draft.checkpoint();
        changed=true;
        if(draft.brush)draft.path[id]=draft.brush;
        else delete draft.path[id];
        path.querySelector('[data-path="'+id+'"]')?.remove();
        if(draft.brush)path.insertAdjacentHTML('beforeend',yardTiles({[id]:draft.brush}));
      };
      draw(e);
      canvas.onpointermove=draw;
      canvas.onpointerup=canvas.onpointercancel=()=>{
        canvas.onpointermove=null;
        if(changed)SFX.playDrop();
      };
    };
    return;
  }
  const selected=canvas.querySelector('[aria-pressed=true] img');
  if(selected && motionAllowed())selected.animate([{scale:'.94'},{scale:'1.06'},{scale:'1'}],{duration:280});
  function move(node,x,y) {
    const r=canvas.getBoundingClientRect();
    const snap=(value,lo,hi)=>Math.min(hi,Math.max(lo,Math.round(value/5)*5));
    const dx=Math.min(40,Math.ceil(node.offsetWidth*9/r.width)*5);
    const dy=Math.min(24,node.offsetHeight*45/r.height);
    node.style.left=snap(x,dx,100-dx)+'%';
    node.style.top=snap(y,Math.max(28,14+dy),Math.floor(Math.min(80,100-100*root.querySelector('footer').offsetHeight/r.height-dy)/5)*5)+'%';
  }
  function commit(node) {
    const d=draft.items[draft.index], x=parseFloat(node.style.left),y=parseFloat(node.style.top);
    if(x!==d.x||y!==d.y) {
      draft.checkpoint();
      Object.assign(d,{x,y});
      draft.cheer=Date.now();
      SFX.playDrop();
    }
    refreshPage();
  }
  canvas.onclick=e=>{
    if(e.target!==canvas)return;
    const node=canvas.querySelector('[aria-pressed=true]');
    if(!node)return;
    const r=canvas.getBoundingClientRect();
    move(node,100*(e.clientX-r.left)/r.width,100*(e.clientY-r.top)/r.height);
    commit(node);
  };
  canvas.querySelectorAll('[data-yard]').forEach(node=>{
    node.onpointerdown=e=>{
      if(!e.isPrimary)return;
      node.setPointerCapture(e.pointerId);
      node.style.zIndex=140;
      const r=canvas.getBoundingClientRect(), i=+node.dataset.yard,d=draft.items[i];
      node.onpointermove=p=>{
        if(p.pointerId!==e.pointerId || Math.hypot(p.clientX-e.clientX,p.clientY-e.clientY)<4)return;
        const haloEl=canvas.querySelector('.y-halo');
        if(haloEl)haloEl.hidden=true;
        move(node,d.x+100*(p.clientX-e.clientX)/r.width,d.y+100*(p.clientY-e.clientY)/r.height);
      };
      node.onpointercancel=()=>refreshPage();
      node.onpointerup=p=>{
        if(p.pointerId!==e.pointerId)return;
        draft.index=i;
        commit(node);
      };
    };
    node.onclick=e=>{if(!e.detail){draft.index=+node.dataset.yard;refreshPage();}};
  });
}
// One clutch at a time. Absolute timestamps keep production running between sessions.
function duckHouse(g) {
  const flock=g.ducks??={eggs:0,rounds:0};
  const level=Math.min(3,1+Math.floor(flock.rounds/3));
  const current=flock.nest;
  const feed=(i)=>{
    if(flock.nest)return;
    if(i===undefined){
      if(flock.day===state.day)return;
      flock.day=state.day;
    }else{
      if(!(g.stock[i]>0))return;
      g.stock[i]--;
    }
    const eggs=(i===7?3:2)+(level===3?1:0);
    flock.nest={eggs,end:Date.now()+((level===1?90:70)-5*(g.facilities?.duck||0))*1000};
    SFX.cue('plant');
    showToast('小鸭吃饱了，离线也会下蛋');
  };
  const banner='<div class="y-ducks" style="background-image:url('+yardBackdrop()+')">'+
    pic('duck-coast')+'<b>鸭舍 Lv.'+level+' · 库存 '+flock.eggs+' 枚</b></div>';
  const eggPrice = Math.max(4, Math.round(4 + (state.playerLv - 1) * 1.5));
  const actions=button('去工坊加工',()=>{g.tab=6;sheet='海风工坊';})+
    (flock.eggs?button('卖 1 枚 · '+eggPrice+' 金币',()=>{
      if(!flock.eggs)return;
      flock.eggs--;
      state.coins+=eggPrice;
      SFX.playCoinTick();
    }):'');
  let content='';
  if(current) {
    content=row('pet_duck','本窝 '+current.eggs+' 枚鸭蛋','关掉游戏也会继续生产',button('<span data-end="'+current.end+'"></span>',()=>{
      if(flock.nest!==current||remain(current.end))return showToast('鸭蛋还没下齐');
      flock.eggs+=current.eggs;
      flock.rounds++;
      g.xp+=2;
      delete flock.nest;
      SFX.cue('harvest');
      showToast('鸭蛋 +'+current.eggs+' · 繁荣度 +2');
    }));
    if(!current.cleaned && remain(current.end))content+=row('extra4','给鸭池换水','每窝一次，节省 20 秒',button('换水',()=>{
      if(current.cleaned||!remain(current.end))return;
      current.cleaned=true;
      current.end-=20000;
      SFX.playWaterPour();
    }));
  }else{
    const free=flock.day!==state.day;
    const stock=g.stock.map((n,i)=>n>0?row(produceKey(i),cropName(i)+' ×'+n,'消耗 1 份 · 产蛋 '+((i===7?3:2)+(level===3?1:0))+' 枚',button('喂食',()=>feed(i))):'').join('');
    content=(free?row('farm7','今日青草','免费喂一次 · 产蛋 '+(level===3?3:2)+' 枚',button('喂青草',()=>feed())):'')+
      (stock||row('garden_spade','农场补给','可喂任意作物，甜玉米多产 1 枚',button('去种植',()=>sheet='')));
  }
  return banner+'<p>已收 '+flock.rounds+' 窝 · '+(level===1?'收满 3 窝，产蛋从 90 秒缩短到 70 秒':level===2?'收满 6 窝，每窝多产 1 枚':'满级，每窝多产 1 枚')+'</p>'+
    content+'<div class="y-duck-actions">'+actions+'</div>';
}
function yardWorkshop(g) {
  const work=g.workshop??={count:0};
  const tier=Math.min(3,1+Math.floor(work.count/4));
  const crops=g.stock.flatMap((n,i)=>n>0?[i]:[]);
  const bonus=g.decor.some(d=>!d.sample&&!d.stored&&[3,4,7].includes(d.i));
  const paved=Object.keys(g.pathTiles||{}).length>=10;
  const seconds=(bonus?45:60)-(paved?5:0)-4*(g.facilities?.oven||0);
  const heading='<p>工坊 Lv.'+tier+' · 已完成 '+work.count+' 件'+(tier<3?' · 再做 '+(tier*4-work.count)+' 件升级':'')+'</p>';
  const bouquetCoins = Math.round((8 + tier * 2) * (1 + Math.min(2.4, (state.playerLv - 1) * 0.14)));
  const basketEnergy = Math.round((6 + tier * 2) * (1 + Math.min(1.6, (state.playerLv - 1) * 0.1)));
  const goods=[
    ['decor7','海风花束','金币',bouquetCoins],
    ['tide_basket','野餐篮','体力',basketEnergy],
    ['extra4','速生肥','速生种子',1],
    [dishKey(3),'海盐蛋糕','双倍订单',1],
  ];
  if(work.job) {
    const job=work.job,[icon,title,label]=goods[job.kind];
    const progress='<progress class="y-progress" aria-label="制作进度" max="'+(job.duration||60)+'" value="0"></progress>';
    return heading+row(icon,title,label+' +'+job.amount+progress,button('<span data-end="'+job.end+'"></span>',()=>{
      if(work.job!==job||remain(job.end))return showToast('还在制作中');
      if(job.kind===0)state.coins+=job.amount;
      if(job.kind===1)grantHome(job.amount);
      if(job.kind===2)g.seeds+=job.amount;
      if(job.kind===3)state.double=(state.double||0)+1;
      g.xp+=3;
      work.count++;
      gardenBulletin(g).crafted++;
      delete work.job;
      SFX.cue('harvest');
      showToast(title+' · '+label+' +'+job.amount+' · 繁荣度 +3');
    }));
  }
  const forage=work.day!==state.day;
  function start(kind,i) {
    if(work.job)return;
    if(kind===3){
      if(!(g.ducks?.eggs>=2))return;
      g.ducks.eggs-=2;
    }else if(i===undefined){
      if(work.day===state.day)return;
      work.day=state.day;
    }else{
      if(!(g.stock[i]>0))return;
      g.stock[i]--;
    }
    const duration=seconds-(tier-1)*5;
    work.job={kind,duration,amount:goods[kind][3],end:Date.now()+duration*1000};
    SFX.cue('plant');
  }
  if(sheet==='选择原料') {
    return heading+row(goods[work.kind][0],goods[work.kind][1],'消耗 1 份作物，任选其一',button('返回',()=>sheet='海风工坊'))+
      crops.map(i=>row(produceKey(i),cropName(i),'库存 '+g.stock[i],button('使用',()=>{start(work.kind,i);sheet='海风工坊';}))).join('');
  }
  const eggs=g.ducks?.eggs||0;
  const cake=row(goods[3][0],goods[3][1],'鸭蛋 '+eggs+'/2 · 下一单金币翻倍 · '+(seconds-(tier-1)*5)+' 秒',
    button(eggs>=2?'用 2 枚蛋':'去鸭舍',()=>{
      if(eggs>=2)return start(3);
      g.tab=1;sheet='海湾鸭舍';
    }));
  return heading+cake+'<p>以下三款每天可免费采花制作一次，之后每次消耗 1 份农场作物。摆放购买的花坛、樱花树或喷泉可缩短 15 秒。铺满 10 格贝壳小径再省 5 秒。</p>'+
    goods.slice(0,3).map(([icon,title,label,amount],kind)=>row(icon,title,label+' +'+amount+' · '+(seconds-(tier-1)*5)+' 秒',button(forage?'采花制作':crops.length?'选作物':'去农场',()=>{
      if(forage)return start(kind);
      if(!crops.length){g.tab=1;sheet='';return;}
      work.kind=kind;
      sheet='选择原料';
    }))).join('');
}

function yardView(g) {
  return (
    '<div class="gd-island" style="background-image:url(' +
    yardBackdrop() +
    ')"><span>椰风湾　繁荣度 ' +
    g.xp +
    '</span>' +
    yardPath(g.pathTiles)+g.builds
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
            '%;--yaw:'+yardTurn(d)+';--out-size:' +
            (yardWidths[d.i] * (d.zoom || 100)) / 100 +
            '">' +
            pic(decorKey(d.i)) +
            '</div>',
      )
      .join('') +
    g.pets.map((p, i) => (p.active && !p.end ? petActor(p, i) : '')).join('') +
    '</div>' +
    '<div class="y-entry">'+button('布置庭院',()=>startYard(g))+button('委托与建设',()=>sheet='邻里委托')+button('海风工坊'+(g.workshop?.job?' · <span data-end="'+g.workshop.job.end+'"></span>':''),()=>sheet='海风工坊')+'</div>'+
    '<div class="yard-tools">' +
    button('家具箱', () => (sheet = '家具箱')) +
    button('购买家具', () => (sheet = '建设')) +
    (g.opened.includes(3)
      ? button(g.pets.length ? '照顾伙伴' : '免费领养', () => {
          if (g.pets.length) g.tab = 3;
          else sheet = '领养';
        })
      : '') +
    (state.night ? button('回小屋',goToBed) : button('今日手记', () => page('手记'))) +
    '</div>' +
    (['邻里委托','建设图纸','田地成长','委托选货'].includes(sheet)?popup('椰风湾 · 家园中心',homeBoard(g)):['海风工坊','选择原料'].includes(sheet)?popup('海风工坊',yardWorkshop(g)):sheet === '家具箱'
      ? popup(
          sheet,
          '<p>蓝钻余额 '+state.blue+' · 同款共享等级，效果不叠加</p>' +
            g.decor
              .map((d, i) =>
                row(decorKey(d.i), (d.i<16?furniture[d.i]:blueGoods[d.i-16].name)+(d.sample?' · 装饰':d.i>=16?' · 永久':' · 摆放生效'),d.sample?'仅供欣赏':yardRank(d.i),button(d.stored?'摆放':'收回', () => {
                  if (d.stored) place(g, d);
                  else d.stored = true;
                  sheet = '';
                })),
              )
              .join(''),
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
                  g.decor[chosen].sample?'仅供欣赏':yardRank(g.decor[chosen].i),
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
                    active: g.pets.filter((p) => p.active).length < activePetLimit(),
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
    ' · 家具 +10，建筑 +40。摆放后生效，同款只算一次。</p><div class="gd-grid">' +
    furniture
      .map((n, i) => {
        const cost = [80, 480, 950, 180, 260, 160, 70, 60, 90, 65, 75, 90, 350, 50, 210, 95][i],
          need = i === 2 ? 80 : i === 1 || i === 12 ? 30 : 0;
        return button(
          pic('decor' + i) + n + '<small>'+effectText(yardEffect(i))+'<br>' + (need > g.xp ? '需繁荣度 ' + need : cost + ' 金币') + '</small>',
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
const fieldNames = ['晨露田','海风田','晚霞田'];
const careJobs = {
  water: ['浇水',20,'extra4'],
  weed: ['拔草',10,'farm7'],
  feed: ['施肥',15,'supply0'],
};
function tendCrop(t,job,now = Date.now()) {
  if (!t || t[job] || t.end <= now) return 0;
  const saved = Math.ceil((t.end-now)*careJobs[job][1]/100);
  t.end -= saved;
  t[job] = true;
  return saved;
}
function plotIds(g) {
  return g.plots.flatMap((_,i) => (g.plotPages?.[i] || 0) === (g.fieldPage || 0) ? [i] : []);
}
function farmEffect(i, job, pet) {
  if (!motionAllowed()) return;
  requestAnimationFrame(() => {
    const cell = document.querySelector('[data-soil="'+i+'"]');
    if (!cell) return;
    const art = document.createElement('span');
    art.className = 'care-fx ' + job;
    art.innerHTML = pic(job==='dig'?'garden_spade':careJobs[job][2]);
    cell.append(art);
    if (pet && document.querySelector('.field-helper')) {
      const actor = document.createElement('span');
      actor.className='farm-runner';
      actor.innerHTML=pic(petFrame(pet,1));
      cell.append(actor);
      const start = document.querySelector('.field-helper').getBoundingClientRect(), end=cell.getBoundingClientRect();
      const from='translate('+(start.left-end.left)+'px,'+(start.top-end.top)+'px)';
      actor.animate([{transform:from},{transform:'translate(0,-12px)',offset:.28},{transform:'translate(0,0)',offset:.7},{transform:from}],{duration:1800}).onfinish=()=>actor.remove();
      [0,1,2,1,0].forEach((n,k)=>setTimeout(()=>actor.firstChild.src=SPRITES[petFrame(pet,n)],k*310));
      art.style.animationDelay='.42s';
    }
    for (let n=0;n<9;n++) {
      const fleck=document.createElement('i');
      fleck.className='soil-fleck '+job;
      cell.append(fleck);
      const x=(n-4)*9;
      fleck.animate([{opacity:0},{opacity:1,transform:'translate('+x/2+'px,'+(-20-n%3*9)+'px)'},{opacity:0,transform:'translate('+x+'px,12px)'}],{duration:600,delay:(pet?780:350)+n*28,fill:'both'}).onfinish=()=>fleck.remove();
    }
    setTimeout(()=>art.remove(),1700);
  });
}
function careFor(g,i,job,pet) {
  const saved=tendCrop(g.plots[i],job);
  if (!saved) return;
  if (job==='water') SFX.playWaterPour(); else SFX.cue('plant');
  farmEffect(i,job,pet);
  const seconds=Math.ceil(saved/1000);
  showToast((pet?pet.name+'帮忙':'')+careJobs[job][0]+' · 提前 '+(seconds>=60?Math.floor(seconds/60)+'分':'')+seconds%60+'秒');
}
function tendPage(g, now=Date.now()) {
  let count=0;
  for (const i of plotIds(g)) {
    let saved=0;
    for (const task of ['water','weed','feed']) saved+=tendCrop(g.plots[i],task,now);
    if (saved) count++;
  }
  return count;
}
  function plantCrop(g,i) {
    if (g.plots[i]) return;
    let delay = cropSeconds(g.crop) * 1000 * (1 - .05*plotLevel(g,i));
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
function harvestCrop(g,i) {
    const t = g.plots[i];
    if (!t || remain(t.end)) return 0;
    const r = Math.random(),
      n = r < 0.04 ? 5 : r < 0.15 ? 3 : 1;
    const total = n + (g.extraHarvest > 0 ? 1 : 0);
    const [e, c] = harvestPrize(t.i, total);
    grantHome(e);
    state.coins += c;
    g.stock[t.i] += total;
    g.soil??={};
    g.soil[i]=(g.soil[i]||0)+1;
    if (g.extraHarvest > 0) g.extraHarvest--;
    g.plots[i] = null;
    g.xp += 2;
    SFX.cue(n > 1 ? 'rare' : 'harvest');
    return {t,n,total,e,c};
}

function farmView(g) {
  const C = GARDEN_CROPS;
  const pageIndex=g.fieldPage || 0, ids=plotIds(g);
  const helper=g.pets.find(p=>p.active && !p.end);
  function turn(dir) {
    g.fieldPage=(pageIndex+dir+fieldNames.length)%fieldNames.length;
    sheet='';
    SFX.playTap();
    requestAnimationFrame(()=>{
      if (motionAllowed()) document.querySelector('.furrows')?.animate([{translate:dir*65+'% 0',opacity:0},{translate:'0 0',opacity:1}],{duration:310,easing:'ease-out'});
    });
  }
  function seedOffer(targets) {
    const crop=g.crop, count=targets.length, cost=count*seedPrices[crop];
    if (!count) return '<p>本页没有空地。</p>';
    return row(produceKey(crop),cropName(crop)+' ×'+count,
      '每粒 '+seedPrices[crop]+' 金币 · 余额 '+state.coins+
      (g.seeds?'<br>自动使用 '+Math.min(count,g.seeds)+' 粒速生种子加速':''),
      button('购买并播种<br>'+cost+' 金币',()=>{
        if (g.crop!==crop || targets.some(i=>g.plots[i])) return;
        pay(cost,0,()=>{
          targets.forEach(plant);
          sheet='';
          SFX.playSpawn();
        });
      }));
  }
  function plant(i){plantCrop(g,i);}
  let units = 0,
    energy = 0,
    coins = 0,
    fields = 0;
  function harvest(i) {
    const result=harvestCrop(g,i);
    if(!result)return 0;
    const {e,c,n,t,total}=result;
    units += total;
    energy += e;
    coins += c;
    fields++;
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
  let panel = '';
  if (sheet==='海湾鸭舍')panel=duckHouse(g);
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
                ' 分 · '+seedPrices[i]+' 金币/粒<br>体力 +' +
                harvestPrize(i)[0] +
                '<br>金币 +' +
                harvestPrize(i)[1] +
                '</small>',
              () => {
                g.crop = i;
                sheet = chosen === -1 ? '购买种子' : '';
                SFX.playSpawn();
              },
            ),
      ).join('') +
      '</div>';
  if (sheet === '购买种子') panel=seedOffer(chosen===-1 ? ids.filter(i=>!g.plots[i]) : [chosen]);
  if (sheet === '照料') {
    const t = g.plots[chosen];
    panel = Object.entries(careJobs).map(([key,[name,percent,icon]]) =>
      row(icon,name,'剩余时间缩短 '+percent+'%',t[key]?'已完成':button(name,()=>{
        sheet='';
        if (!harvest(chosen)) careFor(g,chosen,key);
      }))).join('');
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
      ).join('') || '<p>还没收成</p>';
  const order = [5, 6, 9, 10, 1, 2, 4, 7, 8, 11, 13, 14, 0, 3, 12, 15];
  const plots = ids
    .map((i, slot) => {
      const t=g.plots[i], cell = order[slot],
        label = t ? cropName(t.i) : '播种' + cropName(g.crop);
      const action = () => {
        if (!t) {
          chosen=i;
          sheet='购买种子';
          return;
        }
        if (harvest(i)) return;
        if (!t.water) return careFor(g,i,'water');
        chosen = i;
        sheet = '照料';
      };
      return (
        '<div class="plot" data-soil="' + i + '" style="grid-area:' +
        (1 + Math.floor(cell / 4)) +
        ' / ' +
        (1 + (cell % 4)) +
        '">' +
        button(
          '<span class="earth' +
            (t?.water ? ' damp' : '') +
            '">' +
            pic('soil') + (plotLevel(g,i)?'<em class="soil-level">Lv.'+plotLevel(g,i)+'</em>':'') +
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
            (t && remain(t.end) && !t.weed ? '<span class="weed-mark">'+pic('farm7')+'</span>' : '') +
            '<span class="sr-only">' +
            label +
            '</span>',
          action,
        ) +
        '</div>'
      );
    })
    .join('');
  const next = order[ids.length];
  const unlock =
    next == null
      ? ''
      : '<div class="plot new-land" style="grid-area:' +
        (1 + Math.floor(next / 4)) +
        ' / ' +
        (1 + (next % 4)) +
        '">' +
        button(pic('garden_spade')+'开垦', () => (sheet = '开垦')) +
        '</div>';
  if (sheet === '开垦')
    panel = row(
      'garden_spade',
      '开垦'+fieldNames[pageIndex],
      '永久增加 1 块地 · 余额 '+state.coins+' 金币。',
      button(landPrice(g.plots.length) + ' 金币', () =>
        pay(landPrice(g.plots.length), 0, () => {
          (g.plotPages ??= {})[g.plots.length] = pageIndex;
          g.plots.push(null);
          farmEffect(g.plots.length-1,'dig');
          SFX.cue('plant');
          sheet = '';
        }),
      ),
    );
  return (
    '<div class="field" style="background-image:url(' +
    SPRITES.meadow +
    ')">' +
    '<div class="y-duck-link">'+button(pic('pet_duck')+'鸭舍'+(g.ducks?.nest?' · <span data-end="'+g.ducks.nest.end+'"></span>':''),()=>sheet='海湾鸭舍')+'</div>'+
    '<div class="field-pages">'+button('‹',()=>turn(-1))+'<span>'+fieldNames[pageIndex]+' · '+(pageIndex+1)+'/3</span>'+button('›',()=>turn(1))+'</div>'+
    (helper?'<div class="field-helper">'+button(pic(petFrame(helper,0))+'<span>巡田</span>',()=>patrol(g,helper,true))+'</div>':'')+
    '<div class="furrows">' +
    plots +
    unlock +
    '</div>' +
    '<div class="seed-choice">' +
    button(pic(produceKey(g.crop)) + '<span>'+seedPrices[g.crop]+' 金币/粒<b>' + cropName(g.crop) + ' ▾</b></span>', () => {
      chosen = -2;
      sheet = '选种';
    }) +
    '</div>' +
    '<div class="farm-hint" aria-live="polite">点空地播种</div></div>' +
    '<div class="farm-tools">' +
    button(pic('farm7') + '一键播种', () => {
      if (!ids.length) { sheet='开垦'; return; }
      if(ids.every(i=>g.plots[i])) return showToast('本页没有空地');
      chosen = -1;
      sheet = '选种';
    }) +
    button(pic('extra4') + '一键照料', () => {
      const n=tendPage(g);
      if (n) SFX.playWaterPour();
      showToast(n ? '已为本页 '+n+' 株作物完成浇水、拔草和施肥' : '本页暂时不用照料');
    }) +
    button(pic('tide_basket') + '全部收获', () => {
      if (!ids.map(harvest).some(Boolean)) showToast('还没有成熟的作物');
    }) +
    button(pic('ui_chest') + '仓库', () => (sheet = '仓库')) +
    '</div>' +
    (panel ? popup(sheet, panel) : '')
  );
}
function patrol(g,pet,manual=false) {
  const now=Date.now();
  if (g.patrolAt>now) {
    if (manual) showToast('再过 '+remain(g.patrolAt)+' 秒就能巡田');
    return;
  }
  const ids=plotIds(g).filter(i=>g.plots[i] && remain(g.plots[i].end));
  const jobs=Object.keys(careJobs);
  for(let j=0;j<jobs.length;j++){
    const k=((g.careIndex||0)+j)%jobs.length, job=jobs[k];
    const i=ids.find(i=>!g.plots[i][job]);
    if (i===undefined) continue;
    g.careIndex=k+1;
    const patrolCd=Math.max(8,Math.round(Math.max(12,40-1.5*petLevel(pet))*(ownsBlue(23)?0.75:1)));
    g.patrolAt=now+patrolCd*1000;
    careFor(g,i,job,pet);
    if(petLevel(pet)>=18 && g.plots[i] && g.plots[i].end-now<=15000) g.plots[i].end=now;
    if (ownsBlue(17)) {
      const second=ids.find(j=>j!==i && jobs.some(k=>!g.plots[j][k]));
      if (second!==undefined) {
        const task=jobs.find(k=>!g.plots[second][k]);
        careFor(g,second,task);
        if(petLevel(pet)>=18 && g.plots[second] && g.plots[second].end-now<=15000) g.plots[second].end=now;
        showToast(pet.name+' 照料了两株 · '+careJobs[job][0]+'和'+careJobs[task][0]);
      }
    }
    saveState();
    if (!manual) refreshPage();
    return;
  }
  if (manual) showToast('这片田暂时不用照料');
}
function bindField(root,g) {
  const field=root.querySelector('.field');
  const arrows=field.querySelectorAll('.field-pages button');
  let start=null;
  field.addEventListener('pointerdown',e=>{ start=[e.clientX,e.clientY]; });
  field.addEventListener('pointercancel',()=>start=null);
  field.addEventListener('pointerup',e=>{
    if(!start) return;
    const dx=e.clientX-start[0],dy=e.clientY-start[1];
    start=null;
    if(Math.abs(dx)>42 && Math.abs(dx)>Math.abs(dy)*1.4) {
      arrows[dx<0?1:0].click();
    }
  });
}
function plantStage(t) {
  if (!remain(t.end)) return t.i < 7 ? 'plant' + t.i : 'grow' + (t.i - 7);
  const duration = t.end - (t.planted || t.end - GARDEN_CROPS[t.i].t * 1000);
  return t.end - Date.now() > duration * 0.55 ? 'plant7' : 'plant8';
}
function react(p, mood, amount) {
  const age = petAge(p);
  const gain = amount > 0 && ownsBlue(24) ? amount * 2 : amount;
  p.aff = Math.min(PET_MAX_AFF, p.aff + gain);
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
const mealInterval = 5 * 60 * 1000;
// 薄荷柠檬水、薄荷茶保留原来的轻食菜单位置。
const isDrink = i => menuGroups.饮品.includes(i) || i === 9 || i === 15;
// 沿用旧存档的时间戳，四类料理共用同一个计时器。
function mealWait(g, now = Date.now()) {
  return Math.max(0, Math.ceil(((g.nextDrinkAt || 0) - now) / 1000));
}
function kitchenView(g) {
  const i = g.meal || 0,
    [name, ids, tip] = recipes[i];
  const mix = g.cooking,
    ready = mix && mix.end <= Date.now();
  const needed = j => j === ids[0] ? 2 : 1;
  const missing = ids.filter(j => g.stock[j] < needed(j));
  const timing = ready && mix.interactive && !mix.quality;
  const perfect = mix?.quality === '完美';
  const machine = [0, 1, 0, 2, 3, 1, 6, 2, 0, 4, 5, 2, 0, 3, 2, 4][i];
  const group = Object.keys(menuGroups).find((k) => menuGroups[k].includes(i));
  const first = g.tastingDay !== state.day && i === 3;
  const bonus = (mix?.quality ? mix.quality+' · ' : '')+'体力 +' + mealReward(i,perfect) + ' · 金币 +' + mealCoins(i) + (first ? ' · 今日首份红钻 +1' : '');
  const caption = timing ? (isDrink(i)?'停在金区 · 装杯':'停在金区 · 出锅') : ready ? '享用料理' : missing.length ? '去种' + cropName(missing[0]) : '开始制作';
  function cook() {
    if (!timing && mealWait(g)) return;
    if (g.cooking) {
      if (g.cooking.end > Date.now()) return;
      if (timing) {
        const marker=document.querySelector('.heat-track i').getBoundingClientRect();
        const zone=document.querySelector('.heat-track b').getBoundingClientRect();
        const hit=marker.left+marker.width/2;
        const won=hit>=zone.left && hit<=zone.right;
        mix.quality=won?'完美':'家常';
        SFX.cue(won?'rare':'harvest');
        return;
      }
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
      g.nextDrinkAt = Date.now() + mealInterval;
      homeSupply(state);
      grantHome(mealReward(i,perfect));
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
    ids.forEach(j => g.stock[j] -= needed(j));
    SFX.cue(['blend', 'stir', 'oven', 'soup', 'stir', 'stir', 'grill'][machine]);
    g.cooking = { end: Date.now() + 3400, interactive:true };
    SFX.playWaterPour();
  }
  return (
    '<section class="kitchen ' +
    (timing ? 'mixing finishing' : ready ? 'served'+(perfect?' masterpiece':'') : mix ? 'mixing' : 'prep') +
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
    (mix ? (mix.quality ? (perfect?'金区命中 · 体力多得 50%':'料理完成') : '命中金区可得 '+mealReward(i,true)+' 体力') : ids.map(j => pic(produceKey(j)) + cropName(j) + ' ' + g.stock[j]+'/'+needed(j)).join(' ')) +
    '</div></div>' +
    '<div class="worktop tool' +
    machine +
    '">' +
    (ready && !timing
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
    (timing ? '<div class="heat-track"><b style="inset-inline:'+(ownsBlue(20)?32:38)+'%"></b><i></i></div>' : '') +
    (mix && !ready ? '<progress max="3400" value="0"></progress>' : button(caption, cook)) +
    (!timing ? '<small class="meal-rule">全厨房每 5 分钟可享用一份</small>' : '') +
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

const dailyPetLimit = 8;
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
  if (petDay(p).used < petVisitLimit(p)) return true;
  showToast('睡着了');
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
    showToast('达成心愿 · 额外亲密度 +' + (ownsBlue(24) ? 4 : 2));
  } else if (wish && v.used === 3) p.say = wish[2];
  if (v.used >= petVisitLimit(p) && !p.end) p.say = '今天一起玩了好多次，明天见呀。';
}
// A voyage shares the original end timestamp and reward path. Only its field
// notes are new. Older saves and the return whistle need no extra settlement.
const petTrails = [
  ['月牙滩','小蟹拖着发亮的东西躲进了礁缝。附近的沙丘上，还有一串脚印。','沿脚印找','等小蟹出来','shell',[3,5,6,7]],
  ['风铃林','山风送来一阵花香，林子另一边传来蜜蜂的嗡嗡声。','追着花香','跟着蜜蜂','flora',[3,7,4,8]],
  ['星灯塔','灯塔的窗台闪着微光，旧船长也在招手。先去哪里？','爬上塔楼','拜访船长','jewelry',[3,6,4,5]],
  ['鲸歌湾','浪花在打拍子，鲸群在远处唱歌。想带哪一段旋律回来？','听浪花','听鲸歌','music',[2,3,4,7]],
];
const trailTraits = [
  ['热心',0,'我最会沿着沙滩上的脚印找东西啦。'],['好奇',2,'塔顶那扇小窗，我一定要去看看！'],
  ['细心',1,'风里有一丝花香。闻到了吗？'],['机灵',2,'船长摸胡子的时候，准有好故事。'],
  ['悠闲',1,'树荫下歇一会儿，说不定能等到蜜蜂。'],['爱唱歌',3,'我能跟鲸鱼对上调！'],
  ['爱收藏',0,'礁缝里藏着亮晶晶的小宝贝。'],['勇敢',3,'浪再高，我也能听见远处的歌声。'],
];
function trailItem(id) {
  const route=petTrails[Math.floor(id/4)], chain=route[4], level=route[5][id%4];
  return {icon:chain+'_'+level,name:GAME_DATA.CHAINS[chain].items[level-1].name};
}
function trailBook(g){
  return Array.isArray(g.trailBook)?g.trailBook.filter((v,i,a)=>Number.isInteger(v)&&v>=0&&v<16&&a.indexOf(v)===i):[];
}
function trailFinish(g,p){
  const trip=p.voyage;
  delete p.voyage;
  if(!trip || !Number.isInteger(trip.fork) || trip.fork<0 || trip.fork>=8)return;
  const book=g.trailBook=trailBook(g), found=[];
  function collect(id){
    if(!book.includes(id)){book.push(id);found.push(id)}
  }
  const base=trip.fork*2, other=base^2;
  collect(book.includes(base)?base+1:base);
  // Skills are fixed at departure. No boost to income, time or daily actions.
  if(trip.scout)collect(base+1);
  if(trip.native)collect(book.includes(other)?other+1:other);
  if(trip.master)collect(book.includes(other)?other+1:other);
  if(Number.isInteger(trip.post)&&trip.post>=0&&trip.post<16)collect(trip.post);
  p.trailNote={fork:trip.fork,found};
  const route=petTrails[trip.fork>>1];
  p.say=route[0]+'回来啦！'+(found.length?'我发现了'+found.map(id=>trailItem(id).name).join('、')+'。':'这条小路我已经很熟啦。');
}
function trailJournal(g,p,launch){
  const [trait,home,line]=trailTraits[p.i], book=trailBook(g), lv=petLevel(p);
  const intro='<div class="pt-intro">'+pic(petFrame(p,2))+'<div><b>'+escapeName(p.name)+' · '+trait+'</b><small>'+line+'</small></div></div>';
  const progress=(ids)=>ids.filter(id=>book.includes(id)).length;
  const skills='<div class="pt-skills">'+
    ['擅长'+petTrails[home][0]+'，顺路探访另一支线','Lv.4 细察，找齐所选支线的两件纪念物','Lv.10 领航，额外探访另一支线一次'].map((s,i)=>
      '<div class="'+(lv>=[1,4,10][i]?'earned':'')+'">'+(lv>=[1,4,10][i]?'✓ ':'○ ')+s+'</div>').join('')+'</div>';
  const tiles=ids=>'<div class="pt-tiles">'+ids.map(id=>{
    const t=trailItem(id);
    return '<div class="'+(book.includes(id)?'found':'')+'">'+pic(t.icon)+'<small>'+t.name+'</small></div>';
  }).join('')+'</div>';
  const tip='出发消耗 1 次互动，途中暂停帮忙，走完三分之一路程可回信。'+expeditionMinutes()+' 分钟后带回 '+expeditionGold()+' 金币、1 蓝钻、种子和家具，亲密 +5。';
  const page=(title,body)=>popup(title,'<div class="pt-journal">'+body+'</div>');
  if(sheet==='海鸥来信' && p.end && p.voyage){
    const trip=p.voyage, island=trip.fork>>1;
    const visitors=[(island+1)%4,(island+3)%4];
    return page('海鸥来信',intro+'<p>两位旅行家在码头等船，都愿意送我一件纪念物。船就要开了，先去找谁呢？</p>'+
      '<div class="pt-routes">'+visitors.map(i=>{
        const id=[0,1,2,3].map(k=>i*4+k).find(k=>!book.includes(k))??i*4;
        const t=trailItem(id);
        return button(pic(t.icon)+petTrails[i][0]+'的旅人<small>'+t.name+(book.includes(id)?' · 已有':' · 新')+'</small>',()=>{
          if(p.end>Date.now()&&p.voyage===trip&&trip.post===undefined){trip.post=id;SFX.cue('star',2)}
          sheet='';
        });
      }).join('')+'</div><p>回信可以额外收下一件纪念物。没有回信也会照常回家。</p>');
  }
  if(sheet==='探险手册'){
    const note=p.trailNote, r=Number.isInteger(note?.fork)&&petTrails[note.fork>>1];
    const report=r&&Array.isArray(note.found)?'<p>上次 · '+r[0]+' / '+r[2+note.fork%2]+'<br>'+
      (note.found.length?'新发现 '+note.found.filter(id=>book.includes(id)).map(id=>trailItem(id).name).join('、'):'这条支线已经收齐啦')+'</p>':'';
    return page('探险手册 · '+book.length+'/16',intro+report+skills+petTrails.map((r,j)=>
      '<h4>'+r[0]+' · '+r[2]+' / '+r[3]+'</h4>'+tiles([0,1,2,3].map(k=>j*4+k))).join(''));
  }
  if(sheet==='出发'){
    const routes=petTrails.map((r,i)=>{
      const ids=[0,1,2,3].map(k=>i*4+k);
      return button(pic(trailItem(ids[1]).icon)+r[0]+'<small>'+(i===home?'擅长 · ':'')+progress(ids)+'/4</small>',()=>sheet='探路'+i);
    }).join('');
    return page('选择探险路线',intro+'<div class="pt-routes">'+routes+'</div>'+skills+'<p>'+tip+'</p>'+button('探险手册 · '+book.length+'/16',()=>sheet='探险手册'));
  }
  if(/^探路[0-3]$/.test(sheet)){
    const i=Number(sheet.slice(-1)), r=petTrails[i];
    return page(r[0]+' · 岔路口',intro+'<p>'+r[1]+'</p><div class="pt-forks">'+[0,1].map(j=>{
      const fork=i*2+j, ids=[fork*2,fork*2+1];
      return '<div>'+tiles(ids)+button(r[2+j]+' · 出发',()=>{
        if(p.end||!canPlay(p))return;
        p.voyage={fork,duration:expeditionMinutes()*60000,native:i===home,scout:lv>=4,master:lv>=10};
        launch();
      })+'</div>';
    }).join('')+'</div><p>每条支线优先发现一件未收集的纪念物。灰色表示尚未找到。</p><p>'+tip+'</p>'+button('换条路线',()=>sheet='出发'));
  }
  return '';
}
function petView(g) {
  const p = g.pets[g.pet];
  const visit = p && petDay(p),
    wish = petWishes[visit?.wish];
  const playLink='<div class="y-play">'+button('萌宠庭院陪玩 ›',()=>openPetLife())+
    (p?button('出海探险',()=>petAction('探险'))+button('手册 '+trailBook(g).length+'/16',()=>sheet='探险手册'):'')+'</div>';
  const room =
    '<div class="petroom">' + (p ? petActor(p, g.pet, true) : '') + '<div class="pet-effects"></div></div>';
  if (!p)
    return room + playLink + button('免费领养', () => (sheet = '领养')) + (sheet ? popup('领养', adoption(g)) : '');
  const lv = petLevel(p),
    limit = petVisitLimit(p),
    target = Math.min(PET_MAX_AFF, lv * 30);
  const name = escapeName(p.name);
  const profile =
    '<div class="pet-profile">' +
    button(name + ' <i>✎</i>', () => (sheet = '改名')) +
    '<small>' +
    ageName(p) +
    ' · Lv.' +
    lv +
    '/' +
    PET_MAX_LV +
    ' · 帮忙 ×' +
    petPower(p) +
    '</small><small class="pet-mind">' +
    (visit.used >= limit
      ? '休息中'
      : wish
        ? wish[0] + ' · 想' + wish[1]
        : visit.happy
          ? '心花怒放'
          : '心情不错') +
    '<br>' +
    (lv >= deliveryLevel()
      ? p.end
        ? '探险中'
        : p.active
          ? '送货 ' + Math.max(0,deliveryInterval() - (g.shift || 0)) + ' 秒'
          : '休息中'
      : 'Lv.'+deliveryLevel()+' 送货') +
    ' · 互动 ' +
    visit.used +
    ' / ' +
    limit +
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
    (p.end ? (p.voyage?.post!=null?'收到回信，给你捎上礼物啦！':'我去寻宝啦，等我回来！') : escapeName(p.say || petLines[p.i][0])) +
    '</div>';
  const menu =
    button('聊天', () => petAction('聊天')) +
    button(caring ? '收起' : '照顾', () => (caring = !caring)) +
    button('能力', () => (sheet = '能力')) +
    button('伙伴们', () => (sheet = '伙伴们')) +
    button('领养', () => (sheet = '领养')) +
    (state.night ? button('回小屋',goToBed) : '');
  const tools = [
    ['摸摸头', 0],
    ['喂食', 1],
    ['散步', 2],
    ['睡觉', 3],
    [p.active ? '休息' : '帮忙', 5],
    ['探险', 4],
  ];
  const voyage=p.voyage, route=Number.isInteger(voyage?.fork)&&petTrails[voyage.fork>>1];
  const tray = p.end
    ? '<div class="outing pt-out">'+pic('care7')+'<span>'+
      (route?route[0]+' · '+route[2+voyage.fork%2]:'海岸探险')+
      '<progress class="pt-time" max="'+(Number.isFinite(voyage?.duration)?voyage.duration:expeditionMinutes()*60000)+'" value="0"></progress>'+
      '归来倒计时 <b data-end="'+p.end+'"></b></span>'+
      (route&&voyage.post===undefined?'<div class="pt-mail">'+button('来信',()=>{
        if(p.end>Date.now() && p.end-Date.now()<=voyage.duration*2/3)sheet='海鸥来信';
      })+'</div>':'')+button('手册',()=>sheet='探险手册')+'</div>'
    : caring
      ? '<div class="care-tray">' +
        tools
          .map(([label, n]) => button(pic('care' + n) + '<span>' + label + '</span>', () => petAction(label)))
          .join('') +
        '</div>'
      : '';
  const card = room + profile + say + menu + tray + (!caring && !p.end ? playLink:'');
  function petAction(action) {
    if (p.end) return;
    if (!['休息', '帮忙'].includes(action) && !canPlay(p)) return;
    if (action === '探险') {
      sheet = '出发';
      return;
    }
    if (action === '帮忙' && g.pets.filter((x) => x.active).length >= activePetLimit()) {
      p.say = '已经有 ' + activePetLimit() + ' 位小伙伴帮忙啦，先让一位休息吧。';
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
      if (p.visit.used >= petVisitLimit(p)) return;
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
  if(sheet==='海鸥来信' && !p.end)sheet='';
  if(sheet==='海鸥来信'||sheet==='出发'||sheet==='探险手册'||/^探路[0-3]$/.test(sheet))
    return card+trailJournal(g,p,()=>act('探险'));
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
  if (sheet === '能力')
    return (
      card +
      popup(
        escapeName(p.name) + ' · Lv.' + lv + '/' + PET_MAX_LV,
        '<div class="pt-journal">' +
          '<p><b>' + ageName(p) + '期</b> · 基础技能倍率 ×' + petPower(p) + ' · 上岗名额 ' + g.pets.filter((x) => x.active).length + '/' + activePetLimit() + '</p>' +
          '<div class="pt-skills">' +
          '<div class="earned">✓ 专属天赋：' + petSkills[p.i] + '</div>' +
          '<div class="' + (lv >= 15 ? 'earned' : '') + '">' + (lv >= 15 ? '✓ ' : '○ ') + 'Lv.15 进阶秘技：' + petEliteSkills[p.i] + '</div>' +
          petMilestones
            .map(([reqLv, title, desc]) => {
              const need = reqLv === 6 ? deliveryLevel() : reqLv;
              const ok = lv >= need;
              return '<div class="' + (ok ? 'earned' : '') + '">' + (ok ? '✓ ' : '○ ') + 'Lv.' + need + ' ' + title + '：' + desc + '</div>';
            })
            .join('') +
          '</div>' +
          '<div class="bag-links">' +
          button('伙伴天赋', () => page('天赋', '伙伴')) +
          button('蓝钻伙伴能力', () => page('蓝钻', '伙伴')) +
          '</div></div>',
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
        '<div class="bag-links">'+button('伙伴天赋',()=>page('天赋','伙伴'))+
          button('伙伴能力',()=>page('蓝钻','伙伴'))+'</div>'+
        g.pets
          .map((x, i) =>
            row(
              petFrame(x),
              escapeName(x.name) + ' · Lv.' + petLevel(x),
              ageName(x) + ' · ' + petSkills[x.i] + (petLevel(x) >= 15 ? ' · ' + petEliteSkills[x.i] : '') + (x.end ? ' · 探险中' : x.active ? ' · 帮忙中' : ''),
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
      if (p.visit.used >= petVisitLimit(p)) {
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
    回小屋: 'indoor0',
    一键播种: 'action6',
    一键照料: 'action4',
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
  if(root.classList.contains('y-layout'))bindYardEditor(root);
  if (g.tab===1) bindField(root,g);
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
      if (document.hidden) return;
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
  const supplyStamp=!g.tab?JSON.stringify(readySupplies(g)):null;
  const mealButton = root.querySelector('.cook-bottom .meal-rule')?.closest('.cook-bottom')?.querySelector('button');
  const mealCaption = mealButton?.textContent;
  function update() {
    if (mealButton) {
      const t = mealWait(g);
      mealButton.disabled = t > 0;
      mealButton.textContent = t ? '下一份 ' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') : mealCaption;
    }
    const trail=root.querySelector('.pt-time');
    if(trail){
      trail.value=Math.max(0,trail.max-Math.max(0,g.pets[g.pet].end-Date.now()));
      const letter=root.querySelector('.pt-mail button');
      if(letter){
        letter.disabled=trail.value<trail.max/3;
        letter.textContent=letter.disabled?'等来信':'读来信';
      }
    }
    const crafting=root.querySelector('.y-progress');
    if(crafting && g.workshop?.job)crafting.value=Math.max(0,crafting.max-remain(g.workshop.job.end));
    const hint = root.querySelector('.farm-hint');
    if (hint) hint.textContent = farmMessage.until > Date.now() ? farmMessage.text : g.plots.some(Boolean) ? '' : '点空地播种';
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
    if (document.hidden) return;
    update();
    if (!g.tab && !sheet && supplyStamp!==JSON.stringify(readySupplies(g))) return refreshPage();
    if (g.tab===1 && !sheet && !document.hidden) {
      const pet=g.pets.find(p=>p.active&&!p.end);
      if (pet) {
        const badge=root.querySelector('.field-helper span');
        if(badge) badge.textContent=remain(g.patrolAt||0)?remain(g.patrolAt)+'秒':'巡田';
        if (!g.patrolAt) {g.patrolAt=Date.now()+6000;saveState();}
        if (g.patrolAt<=Date.now()) patrol(g,pet);
      }
    }
    if (g.pets.some((p) => p.end && !remain(p.end))) {
      gardenRewards();
      saveState();
      refreshPage();
    }
  }, 1000);
}

// 百分比坐标随视窗缩放；旧版的六个格位仅在迁移时使用。
function furnitureEnergy(i,lv=furnitureRank('room'+i)) {
  const base={1:8,5:10,8:6,11:15}[i];
  return base ? base+2*Math.floor(state.playerLv/5)+(lv-1)*3 : 0;
}
function roomYield(i,lv=furnitureRank('room'+i)) {
  const n=lv-1;
  return [sleepEnergy(lv),0,10+2*n,3+n,1+n,0,3+n,5+n,0,10+3*n,2+n,0,5*n][i];
}
function furnitureLabel(i,lv=furnitureRank('room'+i)) {
  const energy=furnitureEnergy(i,lv);
  const n=roomYield(i,lv);
  const label=energy?'体力 +'+energy:['体力 +'+n,'','幸运 +'+n,'金币 +'+n,'速生种子 +'+n,'','幸运 +'+n,'幸运 +'+n,'','全员耐心 +'+n+' 秒','金币 +'+n,'','红钻 +1'+(n?'、体力 +'+n:'')][i];
  return roomItems[i][2].split(' · ')[0]+' · '+label;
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
      (state.night ? button(sleepLabel(),passNight) : '<span>按住拖动</span>') +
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

function goToBed() {
  if(!state.night) return;
  arranging=null;
  state.garden.tab=5;
  sheet='';
}
function passNight() {
  if (!state.night && state.openSeconds < 240)
    return showToast('再营业 ' + (240 - state.openSeconds) + ' 秒可打烊');
  if (!state.night) return closeTradingDay();
  const curtain = document.createElement('div');
  curtain.className = 'goodnight';
  const pet = state.garden.pets[state.garden.pet];
  curtain.innerHTML =
    pic('indoor0') + (pet && !pet.end ? '<span>' + pic(petFrame(pet, 3)) + '</span>' : '') + '晚安，明天见';
  document.body.append(curtain);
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
    (state.night ? SPRITES['cottage-night'] : SPRITES.cottage) +
    ')"><div class="house-floor">' +
    pieces +
    '</div><div class="house-bar">' +
    arrangeTray(home) +
    '</div>' + (arranging==null?packLink(g,true):'')+'</section>' +
    (sheet==='小屋备餐'?packPanel(g):sheet === '睡到明天'
      ? popup(
          '睡到明天',
          row(
            'indoor0',
            '结束第 ' + state.day + ' 天',
            '满 4 分钟可打烊。过夜 +' + sleepEnergy() + ' 体力，订单保留。',
            button('打烊回家园', passNight),
          ),
        )
      : sheet === '屋内家具'
        ? popup(
            '小屋家具 · '+state.blue+' 蓝钻',
            roomItems
              .map(([name, price, , , x, y], i) => {
                const pos = home.positions[i];
                return row(
                  'indoor' + i,
                  name,
                  pos ? rankPanel('room'+i, lv=>furnitureLabel(i,lv)) : furnitureLabel(i),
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
    const n=roomYield(i);
    if ([2,6,7].includes(i)) state.luck=Math.min(100,state.luck+n);
    if (i===3 || i===10) state.coins+=n;
    if (i===4) g.seeds+=n;
    if (i===9) state.orders.forEach(o=>o.left+=n);
    if (i===12) {state.diamonds++;grantHome(n);}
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
function deliveryLevel(){ return ownsBlue(15)?3:6; }
function deliveryInterval(){
  const eliteCouriers = (state?.garden?.pets || []).filter((p) => p.active && !p.end && petLevel(p) >= 12).length;
  return Math.max(15, 60 - talent('courier') - decorBonus('delivery') - (ownsBlue(23) ? 10 : 0) - Math.min(12, eliteCouriers * 4));
}
function showShopPet() {
  const dock=$('shop-pet'), g=state.garden;
  if (!dock) return;
  const staff=g?.pets.filter(p=>p.active && !p.end) || [];
  dock.hidden=!staff.length;
  if (!staff.length) return;
  const eligible=staff.filter(p=>petLevel(p)>=deliveryLevel());
  const pet=eligible.length ? eligible[(g.helperIndex||0)%eligible.length] : staff[0];
  const wait=Math.max(0,deliveryInterval()-(g.shift||0));
  const status=!eligible.length ? 'Lv.'+deliveryLevel()+' 送货' : wait ? wait+'秒送货' :
    !state.board.includes(null) ? '等空格' : '等缺货';
  const icon=petFrame(pet,motionAllowed() && state.openSeconds%5===1 ? 2 : 0);
  if(dock.dataset.icon!==icon) {
    dock.dataset.icon=icon;
    dock.querySelector('img').src=SPRITES[icon];
  }
  dock.querySelector('span').textContent=status;
  dock.onclick=()=>{
    SFX.pet(pet.i,2);
    spring(dock);
    const pLv = petLevel(pet);
    const perks = [pLv >= 12 ? '闪光巧爪' : '', pLv >= 18 ? '默契协奏' : '', pLv >= 25 ? '双份奇迹' : ''].filter(Boolean).join('/');
    showToast(pet.name+' · Lv.'+pLv+(perks?' ('+perks+')':'')+' · '+(!eligible.length?'正在迎客，升到 '+deliveryLevel()+' 级开始送货':wait?'再营业 '+wait+' 秒，送来订单缺货':!state.board.includes(null)?'请腾出一格':'订单暂时不缺货，随时可以送'));
  };
}
function petShift() {
  const g = state.garden;
  if (!g) return;
  const helpers = g.pets.filter((p) => p.active && !p.end && petLevel(p) >= deliveryLevel());
  if (!helpers.length) return;
  const interval = deliveryInterval();
  g.shift = Math.min(interval, (g.shift || 0) + 1);
  if (g.shift < interval) return;
  const index = findNearestEmptyCell(3);
  if (index < 0) return;
  const missing = computeOrderMatches().orderStatuses.flatMap((status, i) =>
    servingLocks[i]
      ? []
      : status.reqMatches.flatMap((cell, j) => (cell < 0 ? [state.orders[i].reqs[j]] : [])),
  );
  const sortedMissing = missing.sort((a,b) => ownsBlue(16)?b.level-a.level:a.level-b.level);
  const item = sortedMissing[0];
  if (!item) return;
  const pet = helpers[(g.helperIndex || 0) % helpers.length];
  const pLv = petLevel(pet);
  g.helperIndex = (g.helperIndex || 0) + 1;
  g.shift = 0;
  const shinyChance = (pLv >= 12 ? 0.25 : 0) + (ownsBlue(22) ? 0.35 : 0);
  const isShiny = shinyChance > 0 && Math.random() < shinyChance;
  const moving = motionAllowed();
  const tile = (state.board[index] = {
    kind: 'item',
    uid: nextUid(),
    chainId: item.chainId,
    level: item.level,
    shiny: isShiny,
    inFlight: moving,
  });
  markDiscovered(tile.chainId, tile.level);
  // Legend Lv.25+ Awakening: 35% chance to bring a second missing order item at once!
  let bonusName = '';
  if (pLv >= 25 && sortedMissing.length > 1 && Math.random() < 0.35) {
    const secondIdx = findNearestEmptyCell(index);
    if (secondIdx >= 0) {
      const item2 = sortedMissing[1];
      state.board[secondIdx] = {
        kind: 'item',
        uid: nextUid(),
        chainId: item2.chainId,
        level: item2.level,
        shiny: shinyChance > 0 && Math.random() < shinyChance,
        justLanded: true,
      };
      markDiscovered(item2.chainId, item2.level);
      bonusName = ' 和 ' + D.CHAINS[item2.chainId].items[item2.level - 1].name;
    }
  }
  showToast(
    (bonusName ? '传奇双份惊喜！' : isShiny ? '闪光快递！' : '') +
      pet.name +
      ' 送来了' +
      (isShiny ? '闪光✦' : '') +
      D.CHAINS[item.chainId].items[item.level - 1].name +
      bonusName +
      '！',
  );
  renderAll();
  saveState();
  if (!moving) return;
  const actor = document.createElement('div');
  actor.className = 'counter-helper';
  actor.innerHTML = pic(petFrame(pet, 1));
  const img = actor.firstChild;
  const bubble=document.createElement('b');
  bubble.textContent='接好！';
  actor.append(bubble);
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
