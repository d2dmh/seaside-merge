const $ = (id) => document.getElementById(id),
  D = GAME_DATA,
  backup = SAVE_KEY + '.previous',
  resetBackup = SAVE_KEY + '.beforeReset';
let blocked = false,
  current = '',
  lastSave = '',
  ticks = 0,
  syncFpsLoop = () => {};
const cap = (id, s = state) => s?.caps?.[id] || 10;
const bonus = k => (state?.garden ? gardenBonus(k) || 0 : 0) + decorBonus(k);
function talentLevel(t) {
  const n = state?.talents?.[D.trackFor[t.id]];
  return Number.isInteger(n) ? Math.max(0, Math.min(t.maxLv, n)) : 0;
}
function talent(id) {
  const t = D.effectById[id];
  return t.values[talentLevel(t)];
}
const ownsBlue = (i) => !!state?.blueOwned?.includes(i);
function upgradeTalent(t, expected) {
  const lv = talentLevel(t);
  if (D.trackFor[t.id] !== t.id || lv !== expected || lv >= t.maxLv || state.diamonds < t.costs[lv]) return false;
  state.diamonds -= t.costs[lv];
  state.talents[t.id] = lv + 1;
  return true;
}
function usesLeft(id) {
  const used = state.skillDay === state.day ? state.skillsUsed?.[id] || 0 : 0;
  return Math.max(0, talent(id) - used);
}
function spendSkill(id) {
  if (!usesLeft(id)) return false;
  if (state.skillDay !== state.day) {
    state.skillDay = state.day;
    state.skillsUsed = {};
  }
  state.skillsUsed[id] = (state.skillsUsed[id] || 0) + 1;
  return true;
}
function replacement(order, status) {
  if (!usesLeft('substitute') || status.reqMatches.filter((x) => x === -1).length !== 1) return null;
  const j = status.reqMatches.indexOf(-1),
    req = order.reqs[j];
  if (req.level < 2 || req.level > 8) return null;
  const index = state.board.findIndex(
    (t, i) =>
      t?.kind === 'item' &&
      !t.inFlight &&
      t.chainId === req.chainId &&
      t.level === req.level - 1 &&
      !status.reqMatches.includes(i),
  );
  return index < 0 ? null : { j, index };
}
function talentPanel() {
  const groups = ['全部',...new Set(D.PERMANENT_TALENTS.map(t=>t.group))];
  return (
    filters(groups) +
    (shopGroup==='伙伴'?'<div class="bag-links">'+button('伙伴能力',()=>page('蓝钻','伙伴'))+button('回家园',()=>page('家园'))+'</div>':'') +
    (['全部','经营'].includes(shopGroup)?'<p class="talent-note">耐心加成合计超过 20 秒后，额外收益递减。</p>':'') +
    '<div class="talent-list">' +
    D.PERMANENT_TALENTS.filter(t=>shopGroup==='全部' || t.group===shopGroup)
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
          (n && ['reroll', 'farm_time', 'substitute'].includes(t.id)
            ? '<br><b>今日剩余 ' + usesLeft(t.id==='farm_time'?'irrigate':t.id) + '</b>'
            : '') +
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
    desc: '永久'+effectText(yardEffects[16+i])+'，收纳后仍生效。繁荣度 +10。',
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
  ...[
    ['见习店员','care5',8,'在岗伙伴从 3 级就能送货，原本需要 6 级。'],
    ['寻珍嗅觉','care7',16,'送货时优先挑选订单缺少的最高级商品。'],
    ['双倍巡田','care4',7,'在岗伙伴每次巡田最多照料两株作物。'],
    ['再等一会','care3',12,'有伙伴在岗时，每天第一位即将离开的顾客再等 60 秒。'],
  ].map(([name,icon,cost,desc])=>({name,icon,cost,desc,group:'伙伴'})),
  {name:'月光枕',icon:'indoor0',cost:10,group:'常用器具',desc:'每次睡到明天额外恢复 30 体力。'},
  {name:'蜜糖温度计',icon:'pan0',cost:12,group:'常用器具',desc:'烹饪金区从 24% 扩大到 36%，更容易做出完美料理。'},
  ...[
    ['四位同岗','care5',14,'同时上岗帮忙的伙伴上限从 3 只提升到 4 只。'],
    ['闪光快递','ui_crown_star',15,'伙伴送货有 35% 概率自带闪光 ✦（与 Lv.12 闪光巧爪叠加），交单金币 ×1.5。'],
    ['极速小跑','care2',11,'伙伴送货冷却额外缩短 10 秒，农田巡田冷却再缩短 25%。'],
    ['亲密伴行','care8',10,'陪伙伴互动与探险获得的亲密度翻倍，每日互动上限额外 +2 次。'],
  ].map(([name,icon,cost,desc])=>({name,icon,cost,desc,group:'伙伴'})),
];
// One purchase per product and game day, regardless of entry point.
function soldToday(id) {
  return state.dailyPurchases?.day === state.day && state.dailyPurchases.ids.includes(id);
}
function purchaseOnce(id, coins, red, blue, deliver) {
  if (soldToday(id) || state.coins < coins || state.diamonds < red || state.blue < blue) return false;
  if (state.dailyPurchases?.day !== state.day) state.dailyPurchases = { day: state.day, ids: [] };
  state.dailyPurchases.ids.push(id);
  state.coins -= coins;
  state.diamonds -= red;
  state.blue -= blue;
  deliver();
  return true;
}
function dailyOffer(id, label, coins, red, deliver) {
  if (soldToday(id)) return '<span class="sold-today">今日已购</span>';
  return button(label, () => {
    if (purchaseOnce(id, coins, red, 0, deliver)) return SFX.playDiamond();
    if (soldToday(id)) return showToast('今日已购，明天再来');
    showToast(
      state.coins < coins
        ? '还差 ' + (coins - state.coins) + ' 金币'
        : '还差 ' + (red - state.diamonds) + ' 红钻',
    );
  });
}
function extendOffer(journal = false) {
  if (journal && soldToday('extend')) return '<p>延时沙漏 · 今日已购</p>';
  return dailyOffer('extend', journal ? '延时沙漏 · 160 金币' : '160 金币', 160, 0, () => {
    state.seconds += 180;
    state.night = false;
    delete state.shift.closeCoins;
    if (journal) closeAllModals();
    showToast('营业时间 +3 分钟');
  });
}
function buyBlue(i) {
  const item = blueGoods[i];
  if (!item || (!item.apply && ownsBlue(i)) || state.blue < item.cost) return false;
  if (!state.garden) gardenHTML();
  if (item.apply) return purchaseOnce('blue-' + i, 0, 0, item.cost, () => item.apply(state.garden));
  state.blue -= item.cost;
  {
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
    '<div><b>蓝钻 · 永久加成</b><p>补给为消耗品，伙伴能力全员共享。</p></div></article>' +
    filters(['全部','伙伴','贵宾','常用器具','花园','补给']) +
    (shopGroup==='伙伴'?'<div class="bag-links">'+button('伙伴天赋',()=>page('天赋','伙伴'))+button('回家园',()=>page('家园'))+'</div>':'') +
    (['全部', '贵宾'].includes(shopGroup) ? vipRows(state) : '') +
    [15,16,17,18,21,22,23,24,19,20,9,10,11,0,1,2,3,4,5,6,7,8,12,13,14]
      .map((i) => {
        const t = blueGoods[i];
        if (shopGroup !== '全部' && shopGroup !== t.group) return '';
        return row(
          t.icon,
          t.name,
          (t.group==='花园' && ownsBlue(i) ? '永久'+effectText(yardEffect(i+16))+' · 家具箱中可升级' : t.desc) + (t.apply ? ' 每天限购一份。' : ''),
          t.apply && soldToday('blue-' + i)
            ? '<span class="sold-today">今日已购</span>'
            : ownsBlue(i)
              ? t.group === '花园'
                ? '已收藏'
                : '已生效'
              : button(t.cost + ' 蓝钻', () => {
                  if (t.apply && soldToday('blue-' + i)) return showToast('今日已购，明天再来');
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
    !s.board.every((t) => !t || valid(t) || (t.kind === 'crack' && (!t.inside || valid(t.inside)))) ||
    s.orders?.length !== 3 ||
    !s.orders.every(
      (o) =>
        o?.reqs?.length &&
        o.reqs.every(valid) &&
        validRequest(o) && [...D.CUSTOMERS, ...D.MYSTERY_CUSTOMERS,...visitingGuests].some((c) => c.id === o.customerId),
    ) ||
    ![s.coins, s.diamonds, s.stamina, s.playerLv].every(Number.isSafeInteger) ||
    s.playerLv < 1 ||
    s.playerLv > 100000 ||
    s.schema !== 5
  )
    throw Error('无法识别存档');
  if (
    !SHIFT.valid(s) ||
    !Array.isArray(s.unlockedChains) ||
    !s.unlockedChains.length ||
    !validHarbor(s) ||
    !validAlbum(s.album) ||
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
        s.garden.decor.some(d=>!Number.isInteger(d?.i)||d.i<0||d.i>=yardEffects.length) ||
        s.garden.plots.some(t=>t!=null&&(!GARDEN_CROPS[t.i]||!Number.isInteger(t.i)||!Number.isFinite(t.end))) ||
        (s.garden.builds!=null&&(!Array.isArray(s.garden.builds)||s.garden.builds.some(i=>!Number.isInteger(i)||!builds[i]))) ||
        (s.garden.tab!=null && (!Number.isInteger(s.garden.tab)||s.garden.tab<0||s.garden.tab>8)) ||
        (s.garden.opened!=null && !Array.isArray(s.garden.opened)) ||
        (s.garden.oysters!=null && !Array.isArray(s.garden.oysters)) ||
        s.garden.stock.some(n=>n!==null&&(!Number.isSafeInteger(n)||n<0)) ||
        s.garden.pets.some((p) => !Number.isInteger(p.i) || p.i < 0 || p.i > 7))) ||
    (s.ticketRound && !TicketModule.TYPES.includes(s.ticketRound.type))
  )
    throw Error('存档不完整');
  return s;
}
// The input is a validated save. Legacy keys disappear once, including from
// today's purchase ledger. Preserve the best rank, return unneeded red gems.
const combinedItems = {
  free:['stamina_feast',1],
  chain_wand:['upgrade_star',1], time_hourglass:['freeze',2], supply10:['freeze',1],
  supply6:['supply7',1], supply8:['luck_star',1], ticket_bundle:['luck_clover',1],
};
function migrateMarket(s) {
  if(s.marketVersion>=1) return;
  const rank=t=>Number.isSafeInteger(s.talents?.[t.id]) ? Math.max(0,Math.min(t.maxLv,s.talents[t.id])) : 0;
  const spent=(t,n)=>t.costs.slice(0,n).reduce((a,b)=>a+b,0);
  let refund=0, moved=0;
  const next={};
  for (const t of D.PERMANENT_TALENTS) {
    const members=t.ids.map(id=>D.effectById[id]);
    const level=Math.max(...members.map(rank));
    if (level) next[t.id]=level;
    const paid=members.reduce((total,x)=>total+spent(x,rank(x)),0);
    // Keep only one fully paid rank. Never charge a player the price difference
    // when the old skill that supplied this rank cost less than the merged one.
    const retained=Math.min(spent(t,level),...members.filter(x=>rank(x)===level).map(x=>spent(x,level)));
    refund+=paid-retained;
  }
  for (const old of D.TALENT_EFFECTS) {
    if(!D.trackFor[old.id]) refund+=spent(old,rank(old));
  }
  s.talents=next;
  s.propsBag ||= {};
  for (const [old,[id,rate]] of Object.entries(combinedItems)) {
    const n=s.propsBag[old];
    if(Number.isSafeInteger(n) && n>0){
      s.propsBag[id]=(s.propsBag[id]||0)+n*rate;
      moved+=n;
    }
    delete s.propsBag[old];
  }
  if (Array.isArray(s.dailyPurchases?.ids)) {
    s.dailyPurchases.ids=[...new Set(s.dailyPurchases.ids.map(id=>combinedItems[id]?.[0]||id))];
  }
  // Carry the same percentage of the current level through the new XP curve.
  if(s.playerLv>=10) s.quotedLevel=s.playerLv;
  const oldGoal = 80 + 45 * (s.playerLv - 1);
  s.xp = Math.round(s.xp * D.xpGoal(s.playerLv) / oldGoal);
  s.diamonds+=refund;
  s.marketVersion=1;
  if (refund || moved) s.marketReceipt={refund,moved};
}
function initialProgress() {
  return Object.assign(createInitialState(), {
    schema: 5,
    vipToday: 0,
    invites: 0,
    seats: 0,
    openSeconds: 0,
    reviews: [],
    blue: 0,
    blueOwned: [],
    day: 1,
    seconds: 480,
    night: false,
    diary: {},
    today: 0,
    special: '晴朗的开业日',
    rating: 8,
    ratingScale: 10,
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
}
function loadState() {
  state = initialProgress();
  try {
    let raw = localStorage.getItem(SAVE_KEY);
    if (!raw) state.awaitOpening=true;
    if (raw) {
      const old = validate(JSON.parse(raw));
      lastSave = raw;
      Object.assign(state, old);
      if (!old.marketVersion && !localStorage.getItem(SAVE_KEY+'.preMarket')) {
        try { localStorage.setItem(SAVE_KEY+'.preMarket',raw); }
        catch (_) { blocked=true;setTimeout(()=>showToast('空间不足，存档暂未改写，请先导出备份'),500); }
      }
      if (old.ratingScale === 5) {
        state.rating = old.rating * 2;
        if (old.legacyScore) state.legacyScore = old.legacyScore * 2;
        state.reviews.forEach(r => r.stars *= 2);
      } else if (old.ratingScale !== 10) {
        state.rating = Math.max(1, Math.min(10, (old.rating ?? 80) / 10));
        state.reviews = [];
        state.legacyScore = state.rating;
      }
      state.ratingScale = 10;

      state.board.forEach((t) => {
        if (t) t.inFlight = t.justLanded = t.justMerged = t.justSpawned = false;
      });
    }
  } catch (e) {
    blocked = true;
    setTimeout(() => showToast('读取异常，已暂停写入。请到「我的 · 存档」恢复备份。'), 600);
  }
  prepareProgress(!!lastSave);
  saveState();
}
function prepareProgress(existing) {
  setUpHarbor(state, existing);
  migrateMarket(state);
  SHIFT.setup(state);
  state.orders.forEach((o) => {
    o.left ??= patience(o);
    o.patience ??= Math.max(o.left, patience(o));
  });
  if (state.garden) {
    state.garden.builds ??= [];
    state.garden.pets.forEach(growthGems);
    gardenRewards();
  }
  milestones();
  syncAlbum(state);
}
function saveState() {
  if (blocked) return;
  try {
    const added=syncAlbum(state);
    const raw = JSON.stringify(state);
    if (raw === lastSave) return;
    if (lastSave && localStorage.getItem(SAVE_KEY) !== lastSave) throw Error('另一个窗口正在玩');
    if (lastSave) localStorage.setItem(backup, lastSave);
    localStorage.setItem(SAVE_KEY, raw);
    lastSave = raw;
    if(added.length)announceFind(added);
  } catch (e) {
    blocked = true;
    showToast('保存暂停，请先导出进度 · ' + e.message);
  }
}
function restartProgress() {
  const previous = state;
  try {
    // Starting orders read global patience bonuses. Build them with no old shop attached.
    state = null;
    state = initialProgress();
    state.awaitOpening = true;
    for (const key of ['volume', 'musicOn', 'soundOff', 'showFPS', 'eco', 'noHaptics']) {
      if (previous[key] !== undefined) state[key] = previous[key];
    }
    prepareProgress(false);
    return JSON.stringify(validate(state));
  } finally {
    state = previous;
  }
}
function storeOrRemove(key, value) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
}
function replaceProgress(raw, backupKey, rest) {
  const resetting = backupKey === resetBackup;
  const timersKey = MINIGAMES.cooldownKey;
  const currentSave = localStorage.getItem(SAVE_KEY);
  if ((lastSave && lastSave !== currentSave) || (resetting && (blocked || !lastSave))) {
    showToast('存档已变化或写入暂停，请重新打开游戏');
    return;
  }
  const priorBackup = localStorage.getItem(backupKey);
  const timers = localStorage.getItem(timersKey);
  // Keep one independent reset backup. Commit the active slot last so a
  // failed write never replaces the player's game with an incomplete save.
  const copy = resetting ? JSON.stringify({ raw: currentSave, rest: timers }) : currentSave || '';
  localStorage.setItem(backupKey, copy);
  try {
    if (rest !== undefined) storeOrRemove(timersKey, rest);
    localStorage.setItem(SAVE_KEY, raw);
  } catch (error) {
    storeOrRemove(backupKey, priorBackup);
    if (rest !== undefined) storeOrRemove(timersKey, timers);
    throw error;
  }
  blocked = true; // Ignore the old page's autosave and pagehide callbacks.
  location.reload();
}
function resetProgress() {
  if (current !== '设置' || sheet !== '重置') return;
  try {
    replaceProgress(restartProgress(), resetBackup, null);
  } catch {
    showToast('无法保存，进度未重置');
  }
}
function restore(raw, rest) {
  try {
    const s = validate(JSON.parse(raw));
    if (!confirm('恢复到 Lv.' + s.playerLv + '，金币 ' + s.coins + ' 的进度？当前进度会另存备份。')) return;
    replaceProgress(raw, SAVE_KEY + '.restore', rest);
  } catch {
    showToast('恢复失败，原进度未改动');
  }
}
function restoreResetButton() {
  try {
    if (!localStorage.getItem(resetBackup)) return '';
  } catch { return ''; }
  return button('恢复重置前进度', () => {
    try {
      const snapshot = JSON.parse(localStorage.getItem(resetBackup));
      restore(snapshot.raw, snapshot.rest);
    } catch { showToast('无法读取重置前的备份'); }
  });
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
    setTimeout(() => {
      const vista = shopfronts.find(v=>v.lv>1&&v.lv===state.playerLv);
      if (vista) showToast('新店景 · '+vista.name,{btnText:'查看',onClick:()=>page('店景')});
      else showToast('Lv.'+state.playerLv+' · '+n+' 份升级礼已到账');
    }, 180);
}
function give(id) {
  const [key,amount]=combinedItems[id]||[id,1];
  state.propsBag[key] = (state.propsBag[key] || 0) + amount;
}
const vipTools = [
  {
    id: 'invites',
    name: '烫金请柬',
    icon: 'ui_book',
    costs: [4, 8, 14],
    effect: (lv) => '到访率 +' + 2 * lv + '%',
  },
  {
    id: 'seats',
    name: '留座铜铃',
    icon: 'prop_royal_bell',
    costs: [10, 20],
    effect: (lv) => '每日最多 ' + (1 + lv) + ' 位',
  },
];
function vipLimit(s) {
  return 1 + (s.seats || 0);
}
function vipRate(s) {
  return s.playerLv < 3 || s.rating < 5
    ? 0
    : Math.min(
        0.22,
        D.getMysteryChanceByRating(s.rating * 10) +
          (s.playerLv >= 6 ? 0.03 : 0) +
          bonus('vip') +
          0.02 * (s.invites || 0),
      );
}
function vipChance(s) {
  return (s.vipToday || 0) >= vipLimit(s) || s.orders.filter((o) => o.vip).length >= (s.playerLv >= 8 ? 2 : 1)
    ? 0
    : vipRate(s);
}
function buyVip(s, t) {
  const lv = s[t.id] || 0,
    price = t.costs[lv];
  if (!price || s.blue < price) return false;
  s.blue -= price;
  s[t.id] = lv + 1;
  return true;
}
function vipRows(s) {
  return vipTools
    .map((t) => {
      const n = s[t.id] || 0,
        c = t.costs[n];
      return row(
        t.icon,
        t.name + ' · Lv.' + n,
        t.effect(n) + (c ? ' → ' + t.effect(n + 1) : ''),
        !c
          ? '已满级'
          : button(c + ' 蓝钻', () => {
              if (!buyVip(s, t)) return showToast('还差 ' + (c - s.blue) + ' 蓝钻');
              SFX.cue('upgrade');
              showToast(t.name + ' · ' + t.effect(n + 1));
            }),
      );
    })
    .join('');
}
function issueTicket(s) {
  if (++s.ticketProgress < 10) return false;
  s.ticketProgress = 0;
  s.tickets++;
  return true;
}
function budgetRate(score = 8) {
  const n = Math.min(5, Math.max(1, score / 2));
  return 1 + (n - 4) * (n > 4 ? 0.2 : 0.1);
}
function weightedStars(log, legacy) {
  let sum = 0,
    total = 0;
  for (const [i, r] of log.entries()) {
    const weight = r.weight * (i < 5 ? 2 : 1);
    sum += r.stars * weight;
    total += weight;
  }
  if (legacy && log.length < 20) {
    sum += legacy;
    total++;
  }
  return total ? Math.round((sum / total) * 10) / 10 : 8;
}
function review(o, delivered) {
  const left = o.left ?? o.patience ?? 1;
  const ratio = left / Math.max(1, o.patience ?? left);
  const stars = !delivered ? 1 : ratio >= 0.65 ? 10 : ratio >= 0.5 ? 9 : ratio >= 0.35 ? 8 : ratio >= 0.12 ? 6 : 4;
  const weight = 1 + 0.1 * Math.min(4, o.reqs.length - 1);
  const log = (state.reviews ??= []);
  log.unshift({ day: state.day, customer: o.customerId, stars, weight });
  if (log.length > 20) log.pop();
  const target = weightedStars(log, state.legacyScore);
  // Keep fractional progress. A low review cannot raise the score, even after a strong streak.
  const delta = stars >= 8 ? Math.max(0, Math.min(0.05, target - state.rating))
    : -Math.min(0.3, Math.max(0, state.rating - stars) * 0.035 * weight);
  state.rating = Math.round(Math.max(1, Math.min(10, state.rating + delta)) * 100) / 100;
  return stars;
}
function ratingPage(s) {
  const chance = Math.round(vipChance(s) * 100);
  const adjustment = Math.round((budgetRate(s.rating) - 1) * 100);
  const full = s.orders.filter((o) => o.vip).length >= (s.playerLv >= 8 ? 2 : 1);
  return (
    '<section class="ratings"><h2>★ ' +
    s.rating.toFixed(2) +
    ' / 10.0</h2><p><b>新客预算 ' +
    (adjustment > 0 ? '+' : '') +
    adjustment +
    '%</b></p><p>' +
    (s.playerLv < 3
      ? '3 级迎来神秘顾客'
      : '今日贵宾 ' + s.vipToday + '/' + vipLimit(s) +
        (s.vipToday >= vipLimit(s) ? '　今日已满' : full ? '　贵宾席已满' : '　到访率 ' + chance + '%')) +
    '</p><details class="rating-rules"><summary>评分规则</summary>' +
    '<p>8 分按原价，已接订单不变。最近 20 条评价计分，最新 5 条权重翻倍，每多一件商品加权 10%。</p>' +
    '<p>好评最多涨 0.05 分。超时记 1 分，护盾可挡一次。</p>' +
    (s.legacyScore && s.reviews.length < 20 ? '<p>历史评分 ' + s.legacyScore.toFixed(1) + '，按一条计。</p>':'') +
    (s.playerLv>=3?'<p>贵宾基础到访率 '+Math.round(vipRate(s)*100)+'%，好评可提高到访率。</p>':'') +
    '</details>' +
    '<h3>最近评价</h3>' +
    (s.reviews
      .map((r) => {
        const c = getCustomerCfg(r.customer);
        return row(
          c.face == null
            ? 'cust_' + c.id
            : 'face' + (c.face * 4 + (r.stars >= 8 ? 1 : r.stars === 6 ? 0 : 2)),
          c.name,
          '第 ' +
            r.day +
            ' 天 · ' +
            (r.stars <= 2 ? '等到超时' : r.stars <= 4 ? '临近超时' : r.stars <= 6 ? '等得有点久' : r.stars <= 8 ? '按时收到' : '很快就收到了'),
          '<b style="white-space:nowrap;color:#92571e">★ ' + r.stars + '</b>',
        );
      })
      .join('') || '<p>暂无评价</p>') +
    '</section>'
  );
}
function patience(o) {
  // Keep the unmodified early tutorial. At high levels, bonuses share a curve
  // instead of multiplying the patience of a quick buyer several times over.
  const base = D.getOrderPatienceSeconds(o.reqs, o.vip);
  const lv = state?.playerLv || 1;
  const extra = bonus('patience') + talent('patience') + (ownsBlue(9) ? 15 : 0);
  const effective = Math.min(20,extra) + 35*(1-Math.exp(-Math.max(0,extra-20)/45));
  const seats = [28, 46, 68];
  const need = o.reqs.reduce((n,r) => n + 2 ** (r.level - 1), 0);
  const prep = o.slotRole===2 ? Math.min(60, Math.ceil(Math.max(0,need-64)/4)) : 0;
  const limit = lv<4 ? base : (seats[o.slotRole] || base) + prep + Math.ceil(Math.max(0, need-320)/11);
  const hotSpringBonus = state?.harbor?.spots?.day === state?.day && state?.harbor?.spots?.bathBrewed ? 12 : 0;
  return Math.round(Math.min(base, limit) + (lv>=3 ? 15 : 0) + effective + (state?.shift?.breakfast==='tea'?12:0) + hotSpringBonus);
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
    Math.min(9, 4 + Math.floor(lv / 3)),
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
    if (j === 0 && premium) {
      const peak = Math.max(
        0,
        ...[...(s.board || []), ...(s.warehouse || [])]
          .filter((t) => t?.chainId === chainId && t.kind !== 'generator')
          .map((t) => t.level),
      );
      // A special request can ask for one more merge, never a jump of two tiers.
      if (peak >= 9) level = Math.min(peak + 1, cap(chainId, s), lv >= 18 ? 12 : 11);
    }
    if (first || force) level = 3;
    else if (!s.ordersDone) level = i === 1 ? 2 : 4;
    reqs.push({ chainId, level });
  }
  const others = s.orders.filter((o, k) => k !== i);
  vip = !force && vipChance(s) > 0 && (vip || Math.random() < vipChance(s));
  if (vip) s.vipToday = (s.vipToday || 0) + 1;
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
  // Pay every item in full. Only the packing premium has a ceiling.
  const goods=reqs.reduce((a,r)=>a+D.getOrderItemValue(r.level,D.CHAINS[r.chainId].index),0);
  const coins = Math.round(
    (goods + 0.055 * Math.min(80,goods) * (count-1)) *
      (cruise ? 1.18 : 1) *
      (vip ? 1.6 : 1),
  );
  const o = {
    id: nextUid(),
    slotRole: i,
    customerId,
    reqs,
    coins: Math.round(coins * budgetRate(s.rating)),
    diamonds: reqs.reduce((a, r) => a + Math.max(0, r.level - 7), vip ? 1 : 0),
    vip,
    cruise,
  };
  if(!force)offerRequest(s,o);
  o.left = o.patience = Math.round(patience(o));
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
      (state.festival > 0 ? 1.1 : 1) *
      (1 +
        talent('order_gold') + bonus('gold') +
        (l >= 5 ? 0.1 : 0) +
        (l >= 8 ? 0.15 : 0) +
        (l >= 10 ? 0.25 : 0) +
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
  if(!free)recordGoods(state,o);
  state.today++;
  if (state.trays) state.trays--;
  state.earned += c;
  const stars = review(o, true);
  SHIFT.sale(state,o,c,stars,free);
  state.streak = stars >= 8 ? state.streak + 1 : 0;
  const visits = (state.regulars[o.customerId] = (state.regulars[o.customerId] || 0) + 1);
  state.tipJar += Math.ceil(
    c *
      (0.04 +
        Math.min(visits, 10) * 0.01 +
        talent('tips') +
        bonus('tip') +
        D.COUNTER_ORNAMENTS.reduce((a, t) => a + (state.owned.includes(t.id) ? t.tipBonus : 0), 0)),
  );
  if (visits % 12 === 0) {
    give('mystery_box');
    showToast('熟客赠送了一只礼盒');
  }
  if (state.double > 0) state.double--;
  if (o.vip) {
    if (!free) state.blue++;

    if (Math.random() < 0.3) give('magnet_cube');
  }
  if (!free && o.reqs.some((r) => r.level >= 5) && Math.random() < talent('vip_gem')) {
    state.diamonds++;
  }
  if ([3, 5, 10].includes(state.streak) || (state.streak > 0 && state.streak % 10 === 0)) {
    state.coins += 4;

    showToast('连续好评 ' + state.streak + ' 次 · 金币 +4');
  }
  if (o.reqs.some((r) => r.level >= 10) || o.cruise || (state.streak > 0 && state.streak % 10 === 0))
    celebrate();
  if (Math.random() < 0.035) {
    give('mystery_box');
    showToast('漂流瓶送来一只神秘宝箱');
  }
  if (!state.event && Math.random() < 0.035) {
    state.event = pickLine(['免费体力', '双倍金币', '暴击时刻']);
    state.eventTime = 12;
    if (state.event === '免费体力') state.freeUses = 4;
    showToast('黄金时刻 · ' + state.event + ' 12 秒');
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
function hintOrder(id, lv, order) {
  state.board.forEach((t, i) => {
    if (t?.chainId === id && t.level <= lv)
      getCellEl(i).animate(
        [{ filter: 'brightness(1)' }, { filter: 'brightness(1.75)' }, { filter: 'brightness(1)' }],
        { duration: 550, iterations: 4 },
      );
  });
  const kind = ['快单','常规单','挑战单'][order.slotRole] || '订单';
  showToast(D.CHAINS[id].items[lv - 1].name + ' · '+ kind +'经验 +' + D.orderXP(order.reqs), {
    ...(state.warehouse.some(t=>t.chainId===id && t.level===lv) && !state.night ?
      {btnText:'去配货',onClick:openManifest} : {btnText:'图鉴',onClick:()=>openCodexModal(id)}),
  });
}
function clocks() {
  dayClock();
  paintShift();
  showShopPet();
  state.orders.forEach((o, i) => {
    face(o, i);
    const el = $('customer-bar').children[i]?.querySelector('.wait');
    if (!el || servingLocks[i]) return;
    const s = Math.ceil(o.left);
    const guest=requestTerms(state,o);
    const risk=orderUrgency(o);
    const card=el.closest('.order-card');
    card.classList.toggle('particular',!!guest);
    card.dataset.rank = guest ? guest.badge : o.vip
      ? '贵宾'
      : o.cruise
        ? '游轮'
        : risk!=='normal' && routes[o.customerId] ? routes[o.customerId]
        : state.regulars[o.customerId] >= 3
          ? '熟客'
          : '';
    el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    el.classList.toggle('urgent',risk==='late');
    el.classList.toggle('soon',risk==='soon');
    el.title=risk==='soon'?'尽快交付，还能拿好评':risk==='late'?'已低于好评线，离开前仍可交付':'等待中';
  });
  $('buff').textContent = state.freeze
    ? '冻结 ' + state.freeze
    : state.free
      ? '免费 ' + state.free
      : state.event
        ? state.event + ' ' + state.eventTime
        : '';
}
const swordPrice = () => Math.min(240,30*state.playerLv);
const repairPrice = () => Math.min(480,20*state.playerLv);
function captiveCells() {
  return state.board.flatMap((t,i) => t?.kind === 'crack' && t.captive ? [i] : []);
}
function siphon(i, item, returning = false) {
  const cell = getCellEl(i), face = $('mask-guest')?.querySelector('img');
  if (!cell || !face || !motionAllowed()) return;
  const a = cell.getBoundingClientRect(), b = face.getBoundingClientRect();
  const sprite = document.createElement('div');
  sprite.className = 'stolen-goods';
  sprite.innerHTML = ART.renderItem(item.chainId, item.level);
  Object.assign(sprite.style, {left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px'});
  document.body.append(sprite);
  const dx = b.left+b.width/2-a.left-a.width/2, dy = b.top+b.height/2-a.top-a.height/2;
  sprite.animate([
    {transform:'scale(1)',opacity:1},
    {transform:'translate('+ (dx/2+36)+'px,'+(dy/2-45)+'px) rotate(135deg) scale(1.25)',opacity:1},
    {transform:'translate('+dx+'px,'+dy+'px) rotate(360deg) scale(.1)',opacity:0}
  ],{duration:690,direction:returning?'reverse':'normal',easing:'ease-in-out'}).onfinish=()=>sprite.remove();
}
function stealItem() {
  if (captiveCells().length >= 3 - Math.min(3,talent('ward'))) return;
  const pool = state.board.flatMap((t,i) =>
    t?.kind==='item' && !t.inFlight && i!==drag.srcIdx && i!==selectedIdx ? [i] : []);
  if (!pool.length) return;
  const i = pool[Math.floor(Math.random()*pool.length)], item = state.board[i];
  state.board[i] = {kind:'crack',uid:nextUid(),inside:item,captive:true};
  saveState();
  siphon(i,item);
  SFX.playBadReview();
  renderAll();
}
function intruderXp() {
  return Math.round(D.xpGoal(state.playerLv) * 0.4);
}
function wardOff() {
  if (!state.intruder) return showToast('现在没有伪人，照影剑已保留');
  if (state.propsBag.moon_sword > 0) state.propsBag.moon_sword--;
  else if (soldToday('moon_sword')) return showToast('照影剑今日已购，明天补货');
  else if (!purchaseOnce('moon_sword', swordPrice(), 0, 0, () => {}))
    return showToast('还差 ' + (swordPrice() - state.coins) + ' 金币，可在道具铺购买');
  const held = captiveCells();
  for (const i of held) {
    state.board[i] = state.board[i].inside;
    siphon(i,state.board[i],true);
  }
  state.intruder = 0;
  const xp = intruderXp();
  addXp(xp);
  state.diamonds++;
  saveState();
  SFX.cue('upgrade');
  const node = $('mask-guest');
  if (node && motionAllowed()) {
    node.querySelector('button').disabled = true;
    node.classList.add('banishing');
    setTimeout(() => node.remove(), 680);
  } else node?.remove();
  renderAll();
  spring($('lv-crest-btn'));
  spring($('pill-diamond'), 120);
  showToast((held.length ? '夺回 ' + held.length + ' 件商品' : '击败伪人') + ' · 经验 +' + xp + ' · 红钻 +1');
}
function showIntruder() {
  if (!state.intruder) return;
  let node = $('mask-guest');
  if (!node) {
    node = document.createElement('div');
    node.id = 'mask-guest';
    node.innerHTML =
      pic('face40') +
      '<span><b></b><small>超时将损坏棋盘</small></span>' +
      pic('charm0') +
      '<button></button>';
    $('app-shell').append(node);
    node.querySelector('button').onclick = wardOff;
  }
  const protectedCount = Math.min(3, talent('ward'));
  node.querySelector('small').textContent =
    protectedCount === 3
      ? '守夜镜将自动保护全部格子'
      : '已吸走 '+captiveCells().length+' 件 · 驱散可夺回，超时裂 '+(3-protectedCount)+' 格';
  node.querySelector('small').append(document.createElement('br'), '击败奖励 · 经验 +' + intruderXp() + ' · 红钻 +1');
  node.querySelector('b').textContent = '伪人现身　' + state.intruder + ' 秒';
  node.querySelector('img').src = SPRITES['face' + (state.intruder % 4 === 1 ? 42 : 40)];
  node.querySelector('button').textContent = state.propsBag.moon_sword
    ? '使用照影剑'
    : soldToday('moon_sword')
      ? '今日已购'
      : swordPrice() + ' 金币驱散';
}
function tickIntruder() {
  if (!state.intruder) {
    if (
      state.playerLv < 3 ||
      state.maskDay === state.day ||
      state.seconds < 40 ||
      state.openSeconds % 60 ||
      Math.random() >= 0.1 ||
      state.board.some((t) => t?.kind === 'crack')
    )
      return;
    state.maskDay = state.day;
    state.intruder = 25;
    SFX.playBadReview();
    saveState();
  } else state.intruder--;
  if (state.intruder) {
    if ([20,13,6].includes(state.intruder)) stealItem();
    showIntruder();
    return;
  }
  $('mask-guest')?.remove();
  const cells = state.board
    .map((t, i) => ({ t, i }))
    .filter(
      ({ t, i }) => (!t || (t.kind === 'item' && !t.inFlight)) && i !== drag.srcIdx && i !== selectedIdx,
    );
  const protectedCount = Math.min(3, talent('ward'));
  const held = captiveCells();
  const lost = held.splice(Math.max(0,3-protectedCount));
  for (const i of lost) state.board[i] = state.board[i].inside;
  for (const i of held) delete state.board[i].captive;
  const chosen = cells
    .filter((c) => !c.t)
    .concat(cells.filter((c) => c.t))
    .slice(0, 3 - protectedCount - held.length);
  if (!chosen.length && !held.length) {
    const seeds = Math.max(0, talent('ward') - 3);
    if (seeds) {
      if (!state.garden) gardenHTML();
      state.garden.seeds += seeds;
    }
    SFX.cue('upgrade');
    if (lost.length) renderAll();
    showToast('守夜镜挡住了伪人' + (seeds ? ' · 速生种子 +' + seeds : '，棋盘完好'));
    saveState();
    return;
  }
  for (const { i, t } of chosen) state.board[i] = { kind: 'crack', uid: nextUid(), inside: t || null };
  SFX.playError();
  saveState();
  renderAll();
  showToast('伪人损坏了 ' + (chosen.length+held.length) + ' 格，修复可取回商品');
}
let repairIndex = -1;
function repairPanel() {
  const tile = state.board[repairIndex];
  if (tile?.kind !== 'crack') return '';
  return row(
    'charm3',
    '修复裂格',
    tile.inside ? '原棋子仍在格内，修好即可拿回。' : '修复后可重新放置棋子。',
    button(repairPrice() + ' 金币', () => {
      if (state.board[repairIndex] !== tile) return;
      pay(repairPrice(), 0, () => {
        state.board[repairIndex] = tile.inside;
        closeAllModals();
        spring(getCellEl(repairIndex));
        SFX.cue('upgrade');
      });
    }),
  );
}

function tick() {
  if (document.hidden || document.querySelector('.modal-mask.open,.scene-page.open')) return;
  if (state.night || state.awaitOpening) return;
  state.openSeconds++;
  if (state.festival && !--state.festival) {
    state.special = '风平浪静';
    renderAll();
  }
  if (--state.seconds === 60) showToast('还有一分钟入夜，点天数可以延时');
  if (state.seconds <= 0) {
    return closeTradingDay();
  }
  if (state.coach && state.openSeconds >= 30) state.coach=null;
  let redraw = SHIFT.peaks.some(p=>p.start===state.openSeconds || p.start+SHIFT.duration(state.shift)===state.openSeconds);
  if (state.free) state.free--;
  if (state.event && !--state.eventTime) {
    state.event = null;
    redraw = true;
  }
  if (state.freeze) state.freeze--;
  else if (!state.coach)
    state.orders.forEach((o, i) => {
      if (servingLocks[i]) return;
      if(o.customerId==='swift' && o.requestLeft>0 && !--o.requestLeft)redraw=true;
      if (--o.left > 0) return;
      const helper=state.garden?.pets.find(p=>p.active && !p.end);
      if (ownsBlue(18) && helper && state.rescueDay!==state.day) {
        state.rescueDay=state.day;
        o.left=60;
        SFX.pet(helper.i,2);
        showToast(helper.name+' 留住了客人 · 再等 60 秒');
        saveState();
        redraw=true;
        return;
      }
      SHIFT.miss(state,!!state.shield);
      if (state.shield) {
        state.shield--;
        showToast('保护卡抵消了一次差评');
      } else {
        review(o, false);
        state.streak = 0;
        SFX.playBadReview();
        showToast(getCustomerCfg(o.customerId).name + ' 等太久离开了 · 1 分');
      }
      state.orders[i] = generateOrder(state, i);
      redraw = true;
    });
  tickIntruder();
  petShift();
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
  ['free', '活力汽水', '12 秒内免费产出 4 次，每次 1 倍'],
  ['sort', '整理扫帚', '按品类和等级整理棋盘'],
].map(([id, name, desc], i) => ({ id, name, desc, icon: 'extra' + i, cost: [2, 4, 1, 1, 3, 1][i] }));
const supplies = [
  ['肥沃花土', 70, '当前生长中的作物剩余时间缩短 25%。'],
  ['自动喷淋', 80, '接下来 8 株播种时自动浇水，减少 20% 等待。'],
  ['丰收篮', 150, '接下来 4 次收获各额外得到一份作物。'],
  ['金色种袋', 120, '获得 4 颗速生种子，下次播种自动使用。'],
  ['骨头饼干', 90, '为当前作伴的宠物增加 3 点亲密度。'],
  ['花朵领结', 180, '当前宠物亲密度增加 15 点。'],
  ['探险罗盘', 160, '当前探险中的伙伴提前 10 分钟回来。'],
  ['归家哨', 320, '让正在探险的伙伴立即带着收获回家。'],
  ['岛民票夹', 240, '幸运值 +20，不增加票数。'],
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
  (['luck_star', 'luck_clover', 'xray_lens'].includes(p.id)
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
      react(p, 2, i === 4 ? 3 : 15);
      spendVisit(p, i === 4 ? '喂食' : '送礼');
      break;
    case 7: {
      const x = g.pets.find((q) => q.end);
      x.end = 1;
      gardenRewards();
      break;
    }
    case 9:
      state.trays = (state.trays || 0) + 1;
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
const products = [
  {
    id: 'moon_sword',
    name: '照影剑',
    icon: 'charm0',
    group: '经营',
    get costCoins() { return swordPrice() / 1.5; },
    desc: '击败伪人，夺回商品，获得本级升级所需经验的 40% 和 1 颗红钻。未遇到伪人时不消耗。',
  },
  ...D.DIAMOND_SHOP_ITEMS.filter(p=>!combinedItems[p.id]),
  ...extra.filter(p=>!combinedItems[p.id]),
  ...D.LOTTERY_BOOSTERS,
  ...supplies.filter(p=>!combinedItems[p.id]),
];
function refreshOrder(i) {
  if (servingLocks[i]) return;
  const o = generateOrder(state, i);
  o.coins = Math.round(o.coins * 1.25);
  state.orders[i] = o;
  state.stamina += 10;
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
  state.propsBag[activeProp==='chain_wand'?'upgrade_star':activeProp]--;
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
  state.board = state.board.map((t) =>
    ['generator', 'crack'].includes(t?.kind) ? t : items.shift() || null,
  );
  selectedIdx = -1;
}
function use(id) {
  if (!state.propsBag[id]) return;
  if (id === 'moon_sword') return wardOff();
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
    case 'wish':
      return page('许愿');
    case 'sort':
    case 'magnet_cube':
      if (state.board.some(t=>t?.inFlight)) return showToast('商品落稳后再整理，道具已保留');
      sortTiles(id === 'magnet_cube');
      break;
    case 'stamina_feast':
      state.stamina += 60;
      break;
    case 'vip_perfume':
      if (servingLocks[2] || state.orders[2].vip || !vipChance(state)) return showToast('请先确认贵宾名额、好评度和第三位席位');

      state.orders[2] = generateOrder(state, 2, null, true);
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
const shopSections = [
  { name:'道具铺', pages:['道具'], icon:'ui_chest' },
  { name:'升级', pages:['工坊','天赋'], icon:'hud2' },
  { name:'收藏', pages:['装饰','店景','蓝钻','纪念册'], icon:'orn_mermaid' },
  { name:'我的', pages:['背包','成长','成就','图鉴','存档'], icon:'ui_book' },
];
const shopTabs = shopSections.flatMap(t=>t.pages),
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
function row(icon, name, desc, action = '', preview = action) {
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
      preview
        .replace(/<[^>]+>/g, '')
        .replace(/^(\d+) (金币|钻石|红钻)$/, (_, n, unit) => pic(unit === '金币' ? 'ui_coin' : 'ui_gem') + n) +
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
function wishChoices() {
    return state.unlockedChains
      .map((id) =>
        row(
          'gen_' + id,
          D.CHAINS[id].name,
          '更换左侧订单',
          button('许愿', () => {
            if(servingLocks[0] || !state.propsBag.wish) return showToast('请等新客就座');
            state.orders[0] = generateOrder(state, 0, id);
            state.propsBag.wish--;
            closeAllModals();
          }),
        ),
      )
      .join('');
}
function useButtons(p, quick=false) {
  if (!state.propsBag[p.id]) return '';
  const apply = (batch=false) => {
    if (quick && p.id==='wish') {sheet='许愿';return;}
    if (quick || batch) closeAllModals();
    if (batch) activatePropTargeting('chain_wand');
    else use(p.id);
  };
  if (p.id==='upgrade_star') {
    return '<div class="use-pair">'+button('单件',()=>apply())+button('批量',()=>apply(true))+'</div>';
  }
  return button('使用',()=>apply());
}
function productRow(p, bag) {
  const held=state.propsBag[p.id]||0;
  const name=p.name+(held?' ×'+held:'');
  const icon=p.icon||'prop_'+p.id;
  if(bag) return row(icon,name,p.desc,useButtons(p),'使用');
  const coins=Math.ceil((p.costCoins||0)*1.5), red=Math.ceil((p.costGems||p.cost||0)*1.5);
  const price=coins?coins+' 金币':red+' 红钻';
  const purchase=useNow=>{
    if(!purchaseOnce(p.id,coins,red,0,()=>give(p.id))) {
      return showToast(soldToday(p.id)?'今天已买过':coins?'还差 '+(coins-state.coins)+' 金币':'还差 '+(red-state.diamonds)+' 红钻');
    }
    SFX.playDiamond();
    if(useNow) use(p.id);
    else showToast('已放入背包 · '+p.name);
  };
  const sold=soldToday(p.id);
  const buttons=(held?useButtons(p):'')+(sold?'':button('买入背包',()=>purchase(false))+
    (!held && p.id!=='upgrade_star'?button('购买并使用',()=>purchase(true)):''));
  const terms=sold?'今日已购':price+' · 每天限购一件';
  return row(icon,name,p.desc+'<br><b>'+terms+'</b>',buttons,sold?'今日已购':price);
}
function shopNav(){
  const section=shopSections.find(t=>t.pages.includes(current))||shopSections[0];
  return '<nav class="is-tabs market-tabs">'+
    shopSections.map(t=>button(t.name,()=>page(t.pages[0]))).join('')+'</nav>'+
    (section.pages.length===1?'':'<div class="market-switch">'+
      section.pages.map(n=>button(n,()=>page(n))).join('')+'</div>');
}
function content() {
  const s = state;
  if (current === '修理') return repairPanel();
  if (current === '随身道具') {
    if (sheet === '许愿') return wishChoices();
    const items = products.filter((p) => s.propsBag[p.id] > 0);
    const reroll = talent('reroll')
      ? row(
          'prop_refresh_watch',
          '换个客人 · 今日剩余 ' + usesLeft('reroll'),
          '免差评，不消耗换单怀表。',
          usesLeft('reroll')
            ? button('选订单', () => {
                sheet = '换单';
              })
            : '今日用完',
        )
      : '';
    if (sheet === '换单')
      return s.orders
        .map((o, i) =>
          row(
            'cust_' + o.customerId,
            getCustomerCfg(o.customerId).name,
            o.reqs.map((r) => D.CHAINS[r.chainId].items[r.level - 1].name).join('、'),
            servingLocks[i]
              ? '交付中'
              : button('免费换单', () => {
                  if (servingLocks[i] || s.orders[i] !== o || !spendSkill('reroll')) return;
                  s.orders[i] = generateOrder(s, i);
                  sheet = '';
                  closeAllModals();
                  SFX.playOrderBell();
                  showToast('已换单，今天还可换 ' + usesLeft('reroll') + ' 次');
                }),
          ),
        )
        .join('');
    return (
      reroll +
      (items.length
        ? items
            .map((p) =>
              row(
                p.icon || 'prop_' + p.id,
                p.name + ' ×' + s.propsBag[p.id],
                p.desc,
                useButtons(p,true),
              ),
            )
            .join('')
        : (reroll ? '' : '<p>暂无道具</p>'))
    );
  }
  if (current === '评分') return ratingPage(s);
  if (current === '蓝钻') return bluePanel();
  if (current === '纪念册')return albumPage();
  if (current === '配货')return manifestPage();
  if (current === '手记') return journalPage();
  if (current === '店景') return viewShopfronts();
  if (current === '家园') return gardenHTML();
  if (current === '许愿') return wishChoices();
  if (current==='道具'||current==='背包') {
    const bag=current==='背包';
    const items=products.filter(p=>
      (!bag || s.propsBag[p.id]) && (shopGroup==='全部' || propGroup(p)===shopGroup)
    );
    const categories=bag ? ['全部','经营','合成','农场','伙伴','票亭'] : ['经营','合成','农场','伙伴','票亭','全部'];
    const offer=!bag && ['全部','经营'].includes(shopGroup)
      ? row('prop_time_hourglass','延长营业','立即延长营业 3 分钟。与海岛手记共用每日额度。',extendOffer()) : '';
    return filters(categories) +
      (bag ? '<div class="bag-links">'+button('保鲜仓库',()=>{ closeAllModals(); openWarehouseModal(); })+
        button('我的装扮',()=>page('装饰'))+button('去补货',()=>page('道具'))+'</div>' :
        '<div class="daily-note">第 '+s.day+' 天 · 每种限购一件，睡醒后补货</div>')+
      (offer+items.map(p=>productRow(p,bag)).join('')||'<p>暂无道具</p>');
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
          '装备后'+effectText(shopEffects[t.id])+'。'+t.desc,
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
        c = m === 10 ? 1700 : 3400;
      return (
        row(
          'gen_' + id,
          g.name,
          has
            ? l +
                ' 星 · 上限 ' +
                m +
                ' 级 · 基础跳级率 ' +
                [0, 5, 10, 16][l] +
                '%' +
                (l < 3 ? ' → ' + [0, 5, 10, 16][l + 1] + '%' : '')
            : '占一格。第六个品类起，每次加 2 个仓位。',
          !has
            ? button(g.unlockCost + ' 金币', () => unlockNewGenerator(id))
            : l < 3
              ? button('升星 ' + D.starFee(id, l)+' 金币', () => upgradeGenerator(id))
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
      (s.marketReceipt ? '<p>旧存档已合并 '+s.marketReceipt.moved+' 件道具，返还 '+s.marketReceipt.refund+' 颗红钻。</p>' : '') +
      '<p>好评 ' +
      s.rating.toFixed(2) +
      ' / 10.0　·　' +
      (s.playerLv >= 3 ? '贵宾当前概率 ' + Math.round(vipChance(s) * 100) + '%' : '3 级开启神秘顾客') +
      '</p>' +
      '<p>Lv.' +
      s.playerLv +
      '　经验 ' +
      s.xp +
      ' / ' +
      D.xpGoal(s.playerLv) +
      '　连续好评 ' +
      s.streak +
      '</p>' +
      row(
        'ui_crown_star',
        '升级小店',
        gate(s)?'扩建还需 · '+gate(s).label+' '+gate(s).now+'/'+gate(s).goal+(gate(s).key==='served'?'，挑战单抵 3 单。':''):'升级保留多余经验',
        gate(s)?button('查看海图',()=>openRoute()):button(D.shopFee(s.playerLv,s.quotedLevel) + ' 金币升级', upgradeShop),
      ) +
      row(
        'ui_coin',
        '小费罐 · ' + s.tipJar,
        '满 50 金币可领',
        button('领取', () => {
          if (s.tipJar < 50) return showToast('还差 ' + (50 - s.tipJar) + ' 金币');
          s.coins += s.tipJar;
          s.tipJar = 0;
          celebrate();
        }),
      ) +
      [
        // Next level first, then the levels already reached, newest first.
        ['即将解锁', Array.from({ length: Math.max(10 - s.playerLv, 2) }, (_, i) => s.playerLv + 1 + i)],
        ['已达成', Array.from({ length: Math.min(13, s.playerLv) }, (_, i) => s.playerLv - i)],
      ].map(([title, levels]) => '<h3>' + title + '</h3>' + levels.map(lv=>D.getLevelMilestone(lv))
        .map((m) =>
          row(
            'ui_crown_star',
            'Lv.' + m.lv + ' ' + m.title,
            // Older saves were paid under earlier tables, so past rows list no amounts.
            m.lv <= s.playerLv ? m.unlockDesc.replace(/^下一份.*/, '升级礼已领取。') : m.unlockDesc +
              '<br>金币 ' + m.rewards.coins +
              ' · 体力 ' + m.rewards.stamina +
              ' · 红钻 ' + m.rewards.diamonds +
              (m.rewards.whSlot ? ' · 仓位 +1' : '') +
              (m.rewards.prop ? ' · ' + (products.find(p => p.id === m.rewards.prop)?.name || '道具') : ''),
            m.lv <= s.playerLv ? '已发放' : m.lv===s.playerLv+1 ? '下一级' : '',
          ),
        )
        .join('')).join('')
    );
  if (current === '成就') {
    const r = s.records;
    const feats=Object.entries(D.arcadeFeats).map(([key,name])=>[name,!!r['master_'+key]]);
    const complete=feats.filter(([,ok])=>ok).length;
    const focusArcade=shopGroup==='游乐场';
    const claim=(n,ok,i,all=false)=>row(
      all?'azure0':'ui_crown_star',n,all?'奖励 6 蓝钻':'奖励 3 红钻',
      s.badges.includes(i)?'已领取':!ok?'进行中':button('领取',()=>{
        if (blocked || s.badges.includes(i)) return;
        s.badges.push(i);
        if(all)s.blue+=6;
        else s.diamonds+=3;
        celebrate();
      }),
    );
    // Preserve badge IDs 0–8 (shop), 9–14 (original six), 15 (all-master), 16–19 (new boutique four).
    const arcadeRows=()=>'<h3>游乐场挑战 · '+complete+'/'+feats.length+'</h3>'+
      feats.map(([n,ok],i)=>claim(n,ok,i<6?i+9:i+10)).join('')+
      claim('游乐场全能奖 · '+complete+'/'+feats.length,complete===feats.length,15,true);
    return (
      albumLink()+'<p>最高纪录 · 赶海 ' +
      (r.bubble || 0) +
      '　飞机 ' +
      (r.flight || 0) +
      ' 秒<br>三消 ' +
      (r.pets || 0) +
      ' 组　烤串 ' +
      (r.water || 0) +
      ' 连击<br>记忆 '+(r.memory||0)+' 轮　接果 '+(r.catch||0)+' 分<br>垂钓 '+(r.fishing||0)+' 分　合果 '+(r.fruit||0)+' 分<br>打靶 '+(r.target||0)+' 分　冲浪 '+(r.surf||0)+' 分</p>' +
      (focusArcade?arcadeRows()+'<h3>小店与海岛</h3>':'')+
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
        .map(([n,ok],i)=>claim(n,ok,i)).join('')+(focusArcade?'':arcadeRows())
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
      restoreResetButton() +
      [
        [backup, '上一份'],
        [SAVE_KEY + '.preMarket', '合并前进度'],

        [SAVE_KEY + '.restore', '导入前'],
      ]
        .map(([k, n]) => button('恢复' + n, () => restore(localStorage.getItem(k))))
        .join('') +
      button('游戏设置', () => page('设置')) +
      '</section>'
    );
  if (current === '设置') {
    if (sheet === '重置') {
      return (
        '<section class="reset-check" role="group" aria-labelledby="reset-heading">' +
        pic('ui_book') +
        '<h3 id="reset-heading">从第 1 天重新开始？</h3>' +
        '<strong>第 ' + s.day + ' 天　·　小店 Lv.' + s.playerLv + '　·　已交 ' + s.ordersDone + ' 单</strong>' +
        '<p>小店、家园和小游戏都会重置。</p>' +
        '<p>保留设置，可从「导入与备份」恢复。</p>' +
        '<div>' + button('确认重置', resetProgress) + button('取消', () => page('设置')) +
        '</div></section>'
      );
    }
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
        syncFpsLoop();
      }) +
      toggle('省电模式', s.eco, () => {
        s.eco = !s.eco;
        document.body.classList.toggle('eco', s.eco);
      }) +
      toggle('触感反馈', !s.noHaptics, () => (s.noHaptics = !s.noHaptics)) +
      '<h3>本地存档</h3><div class="save-actions">' +
      button('导入与备份', () => page('存档')) +
      button('重置进度', () => page('设置', null, '重置')) +
      '</div></div>'
    );
  }
  return '';
}
function page(name, group, view='') {
  closeAllModals();
  sheet = view;
  detailIndex = -1;
  current = name;
  shopGroup = group || (name==='道具'?'经营':'全部');
  if (name === '图鉴') return openCodexModal();
  const route = name === '家园' ? 1 : 4;
  const mask = $('modal-shop');
  mask.dataset.page = name;
  if (['配货','修理', '随身道具', '评分', '设置', '手记'].includes(name)) {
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
    (current === '家园' ? '海滨家园' : current === '手记' ? '海岛手记' : myTabs.includes(current) ? '我的' : '集市') +
    '<small>' +
    (current === '家园' ? '<span id="garden-energy">' + pic('ui_bolt') + state.stamina + '</span>' : '') +
    pic('ui_coin') +
    state.coins +
    pic('ui_gem') +
    state.diamonds +
    (shop ? pic('azure0') + state.blue : '') +
    '</small>';
  if (current === '手记') $('shop-modal-title').textContent = state.night?'打烊手记':'海岛手记';
  if(current==='配货')$('shop-modal-title').textContent='配货台';
  if (current === '修理') $('shop-modal-title').textContent = '棋盘修理';
  if (current === '随身道具') {
    $('shop-modal-title').innerHTML = sheet
      ? '<button id="pocket-back">‹ 道具</button>' + (sheet === '换单' ? '选一位顾客' : '选择许愿品类')
      : '随身道具';
    if (sheet) $('pocket-back').onclick = () => { sheet = ''; refreshPage(); };
  }
  if (current === '评分') $('shop-modal-title').textContent = '店铺评分';
  $('modal-shop').classList.toggle('resetting', current === '设置' && sheet === '重置');
  if (current === '设置') $('shop-modal-title').textContent = sheet === '重置' ? '重置进度' : '游戏设置';
  host.innerHTML =
    (['配货','家园', '手记', '设置', '评分', '随身道具', '修理'].includes(current)
      ? ''
      : shopNav()) + content();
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
      if (!host.contains(b)) return;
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
    金币: 'ui_coin',
    红钻: 'ui_gem',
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
    const section=shopSections.find(t=>t.name===name);
    const active=section?section.pages.includes(current):name===current;
    b.classList.toggle('chosen',active);
    b.innerHTML = pic(section?.icon || icons[name]) + '<span>' + name + '</span>';
    b.setAttribute('aria-current', active ? 'page' : 'false');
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
  showIntruder();
  document.body.classList.toggle('quiet-touch', !!state.noHaptics);
  $('route-open').classList.toggle('album-ready',!!hasAlbumPrize(state));
  const frame = $('board-frame');
  if (frame.dataset.skin !== state.skin) {
    frame.dataset.skin = state.skin;
    if (state.skin === 'jade') frame.style.removeProperty('--surface');
    else frame.style.setProperty('--surface', 'url("' + SPRITES['skin_' + state.skin] + '")');
  }
  $('nav').children[4].classList.toggle(
    'notify',
    hasAlbumPrize(state) || state.tipJar >= 50 || (state.ordersDone >= 10 && !state.badges.includes(7)),
  );
  const el = $('counter-ornament-spot');
  if (state.orn) {
    el.style.display = 'block';
    el.innerHTML = pic('orn_' + state.orn);
    el.onclick = () => { spring(el); showToast(D.COUNTER_ORNAMENTS.find(t=>t.id===state.orn).name+' · '+effectText(shopEffects[state.orn])); };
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
  $('quick-props').innerHTML = pic('ui_chest');
  $('quick-props').onclick = () => {
    const rect = $('quick-props').getBoundingClientRect();
    $('modal-shop').style.setProperty('--pocket-top', rect.bottom + 5 + 'px');
    page('随身道具');
  };
  $('modal-shop').addEventListener('click', e => {
    if (current === '随身道具' && e.target === $('modal-shop')) closeAllModals();
  });
  $('settings').onclick = () => page('设置');
  $('fps-pill').hidden = !state.showFPS;
  $('day').onclick = () => page('手记','全部',state.night?'':'故事');
  $('nav').innerHTML = ['小店', '家园', '海岛', '游乐场', '集市']
    .map(
      (n, i) => '<button' + (i === 2 ? ' class="nav-island"' : '') + '>' + pic(['extra6', 'extra7', 'souvenir3', 'extra8', 'ui_chest'][i]) + n + '</button>',
    )
    .join('');
  [...$('nav').children].forEach(
    (b, i) =>
      (b.onclick = [
        closeAllModals,
        () => page('家园'),
        openExplore,
        openArcadeModal,
        openDiamondShopModal,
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
  let fpsRaf = 0,
    start = performance.now(),
    num = 0;
  function fps(t) {
    if (!state.showFPS || document.hidden) {
      fpsRaf = 0;
      return;
    }
    num++;
    if (t - start >= 1000) {
      $('fps-pill').textContent = Math.round((num * 1000) / (t - start)) + ' FPS';
      num = 0;
      start = t;
    }
    fpsRaf = requestAnimationFrame(fps);
  }
  syncFpsLoop = () => {
    if (state.showFPS && !document.hidden) {
      if (!fpsRaf) {
        start = performance.now();
        num = 0;
        fpsRaf = requestAnimationFrame(fps);
      }
    } else if (fpsRaf) {
      cancelAnimationFrame(fpsRaf);
      fpsRaf = 0;
    }
  };
  syncFpsLoop();
  setInterval(tick, 1000);
  window.addEventListener('pagehide', saveState);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveState();
    syncFpsLoop();
  });
}
