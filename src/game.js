// 海滨假日集市 - 全动态鲜活角色动画 + 7×9核心合成棋盘 + 严密数值平衡引擎
window.GAME = (function () {
  const SAVE_KEY = 'seaside_merge_holiday_v5';
  const COLS = GAME_DATA.BOARD_COLS; // 7
  const ROWS = GAME_DATA.BOARD_ROWS; // 9
  const TOTAL_CELLS = COLS * ROWS;   // 63

  let uidSeed = Date.now();
  const nextUid = () => (++uidSeed).toString(36);

  let state = null;
  let selectedIdx = 0;
  let activeProp = null;
  let lastSoldBackup = null;
  let toastTimer = null;
  let idleHintTimer = null;

  // 顾客动画生命周期锁（防止交单欢呼退场途中被重绘打断）
  const servingLocks = [false, false, false];
  const speechTimers = [null, null, null];
  const prevReadyFlags = [false, false, false];

  let drag = {
    active: false,
    moved: false,
    pointerId: null,
    srcIdx: -1,
    startX: 0,
    startY: 0,
    hoverCell: -1,
    hoverWarehouse: false
  };

  function pickLine(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function getCustomerCfg(custId) {
    return GAME_DATA.CUSTOMERS.concat(GAME_DATA.MYSTERY_CUSTOMERS,visitingGuests).find((c) => c.id === custId) || GAME_DATA.CUSTOMERS[0];
  }

  function createInitialState() {
    const board = new Array(TOTAL_CELLS).fill(null);
    board[0] = { uid: nextUid(), kind: 'generator', chainId: 'shell', level: 1 };
    board[8] = { uid: nextUid(), kind: 'item', chainId: 'shell', level: 1 };
    board[9] = { uid: nextUid(), kind: 'item', chainId: 'shell', level: 1 };
    board[15] = { uid: nextUid(), kind: 'item', chainId: 'shell', level: 2 };
    board[16] = { uid: nextUid(), kind: 'item', chainId: 'shell', level: 3 };

    const s = {
      stamina: 24,
      coins: 20,
      diamonds: 1,
      playerLv: 1,
      xp: 0,
      multiplier: 1,
      frenzyCharges: 0,
      bossOrderCooldown: 0,
      unlockedChains: ['shell'],
      genLevels: { shell: 1, drink: 1, bakery: 1, jewelry: 1, seafood: 1 },
      board,
      warehouseSlots: GAME_DATA.INITIAL_WAREHOUSE_SLOTS,
      warehouse: [],
      propsBag: { upgrade_star: 0, copy_mirror: 0, split_scissors: 0, frenzy_card: 0, royal_bell: 0 },
      discovered: { shell: [1, 2, 3] },
      orders: [],
      ordersDone: 0,
      tickets: 0,ticketProgress:0,
      ticketRound: null,
      miniLevels: { bubble: 1, water: 1, flight: 1 }
    };
    for (let slot = 0; slot < 3; slot++) {
      s.orders.push(generateOrder(s, slot));
    }
    return s;
  }

  /* ISLAND */
  function computeOrderMatches() {
    const availableByKey = {};
    state.board.forEach((tile, idx) => {
      if (tile && tile.kind === 'item') {
        const k = `${tile.chainId}_${tile.level}`;
        if (!availableByKey[k]) availableByKey[k] = [];
        availableByKey[k].push(idx);
      }
    });

    const highlightedCells = new Set();
    const orderStatuses = state.orders.map((ord) => {
      const tempUsed = new Set();
      const reqMatches = ord.reqs.map((r) => {
        const k = `${r.chainId}_${r.level}`;
        const list = availableByKey[k] || [];
        const foundIdx = list.find((cellIdx) => !tempUsed.has(cellIdx));
        if (foundIdx !== undefined) {
          tempUsed.add(foundIdx);
          highlightedCells.add(foundIdx);
          return foundIdx;
        }
        return -1;
      });
      return {
        allMet: reqMatches.every((idx) => idx !== -1),
        reqMatches
      };
    });

    return { highlightedCells, orderStatuses };
  }

  function markDiscovered(chainId, level, anchorEl = null) {
    if (!state.discovered[chainId]) state.discovered[chainId] = [];
    if (!state.discovered[chainId].includes(level)) {
      state.discovered[chainId].push(level);
      // A one-time discovery bonus bridges the first big order without
      // making every subsequent tier-4 delivery the best XP strategy.
      if (level === 4) {
        addXp(1);
        if (anchorEl) spawnFloatingText(anchorEl, '新图鉴 · 经验 +1', '#ffdd69');
      }
      state.discovered[chainId].sort((a, b) => a - b);
      const bonusTable = { 5: 12, 6: 20, 7: 35, 8: 60, 9: 100, 10: 180, 11:320, 12:520 };
      const bonus = Math.floor((bonusTable[level] || 0)/4);
      if (bonus > 0) {
        state.coins += bonus;
        const gemGift = level >= 10 ? level-8 : level === 9 ? 1 : 0;
        state.diamonds += gemGift;
        const itemName = GAME_DATA.CHAINS[chainId].items[level - 1].name;
        showToast(`新发现　${itemName}　+${bonus} 金币${gemGift ? `　+${gemGift} 红钻` : ''}`);
        if (anchorEl) spawnFloatingText(anchorEl, `新图鉴 +${bonus}`, '#ffd54f');
      }
    }
  }

  function addXp(amount) {
    const goal=D.xpGoal(state.playerLv);
    if(state.xp<goal&&state.xp+amount>=goal)showToast(gate(state)?'经验已满，扩店条件见海图':'经验已满');
    state.xp+=amount;
  }
  function upgradeShop(){
    const lv=state.playerLv,goal=D.xpGoal(lv),fee=D.shopFee(lv,state.quotedLevel);
    if(state.xp<goal)return showToast('还差 '+(goal-state.xp)+' 经验');
    if(gate(state))return showToast('扩店还需 · '+gate(state).label,{btnText:'看海图',onClick:()=>openRoute()});
    pay(fee,0,()=>{state.xp-=goal;state.playerLv++;state.harbor.served=0;milestones();SFX.playWinStage()});
  }
  function findNearestEmptyCell(originIdx) {
    const r0 = Math.floor(originIdx / COLS);
    const c0 = originIdx % COLS;
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < TOTAL_CELLS; i++) {
      if (!state.board[i]) {
        const r = Math.floor(i / COLS);
        const c = i % COLS;
        const dist = Math.hypot(r - r0, c - c0) + Math.random() * 0.15;
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      }
    }
    return best;
  }

  function tapGenerator(cellIdx) {
    if(state.night)return page('手记');
    const gen = state.board[cellIdx];
    if (!gen || gen.kind !== 'generator') return;

    // 母体Q弹果冻挤压反馈（哪怕满盘也给灵动弹跳！）
    const srcEl = getCellEl(cellIdx);
    const genItemDiv = srcEl && srcEl.querySelector('.tile-item');
    if (genItemDiv) {
      genItemDiv.classList.remove('gen-tap-boing');
      void genItemDiv.offsetWidth;
      genItemDiv.classList.add('gen-tap-boing');
    }

    const emptyIdx = findNearestEmptyCell(cellIdx);
    if (emptyIdx === -1) {
      SFX.playError();
      showToast('棋盘已满，先合成或入库');
      return;
    }

    let mult = state.multiplier;
    if (state.stamina <= 0) {
      SFX.playError();
      pulsePill('pill-stamina');
      const ready=readySupplies()[0];
      showToast(ready?'体力用完了，家园有补给':'体力用完了', {
        btnText: ready ? (ready.tab===4?'去厨房':'去'+ready.label):'去游乐场',
        onClick: () => ready ? openSupply(ready.tab) : openArcadeModal()
      });
      return;
    }
    openForBusiness(state);
    SHIFT.coach(state,'made');
    const free=(state.free>0 || state.event==='免费体力') && state.freeUses>0;
    if (free) {
      mult=1;
      if (!--state.freeUses) {
        state.free=0;
        if (state.event==='免费体力') state.event=null;
      }
    }
    if (!free&&state.stamina < mult) {
      mult = state.stamina >= 4 ? 4 : state.stamina >= 2 ? 2 : 1;
      state.multiplier = mult;
      showToast(`体力不足，改用 ×${mult}`);
    }

    if(!free)state.stamina -= mult;
    let baseLv = mult===8?4:mult === 4 ? 3 : mult === 2 ? 2 : 1;
    let critJump = 0;

    // 平衡后的健康暴击率：1星5% -> 2星10% -> 3星16%；狂暴卡期间 42% (其中8%跳2级)
    const genLv = state.genLevels[gen.chainId] || 1;
    const critTable = [0, 0.05, 0.10, 0.16];
    let critChance = critTable[genLv] || 0.05;
    critChance+=talent('crit_boost')+bonus('crit')+(state.event==='暴击时刻'?.4:0);
    if (state.frenzyCharges > 0) {
      state.frenzyCharges -= 1;
      if (Math.random() < 0.45) {
        critJump = Math.random() < 0.19 ? 2 : 1;
      }
    } else if (Math.random() < critChance) {
      critJump = 1;
    }

    const spawnLv = Math.min(8, baseLv + critJump);
    const spawnedItem = {
      uid: nextUid(),
      kind: 'item',
      chainId: gen.chainId,
      level: spawnLv,
      inFlight: true
    };
    state.board[emptyIdx] = spawnedItem;

    const dstEl = getCellEl(emptyIdx);
    spawnBurstParticles(srcEl, GAME_DATA.CHAINS[gen.chainId].badgeColor, 6);
    const landCallback = () => {
      if (state.board[emptyIdx] && state.board[emptyIdx].uid === spawnedItem.uid) {
        state.board[emptyIdx].inFlight = false;
        state.board[emptyIdx].justLanded = true;
        renderAll();
      }
    };

    if (critJump > 0) {
      SFX.playCritSpawn();
      animateFlySVG(srcEl, dstEl, ART.renderItem(gen.chainId, spawnLv), 220, landCallback);
      spawnBurstParticles(dstEl, '#ffd54f', 12);
      spawnFloatingText(dstEl, critJump >= 2 ? '超级跳级 +2!' : '幸运跳级!', '#ffeb3b');
    } else {
      SFX.playSpawn(mult);
      animateFlySVG(srcEl, dstEl, ART.renderItem(gen.chainId, spawnLv), 195, landCallback);
    }

    markDiscovered(gen.chainId, spawnLv, dstEl);
    saveState();
    renderAll();
  }

  function canMerge(a, b) {
    return a && b && !a.inFlight && !b.inFlight && a.kind === 'item' && b.kind === 'item' &&
      a.chainId === b.chainId && a.level === b.level && a.level < cap(a.chainId);
  }

  function performMerge(srcIdx, dstIdx) {
    const a = state.board[srcIdx];
    const b = state.board[dstIdx];
    if (!canMerge(a, b)) return;

    const newLv = Math.min(cap(b.chainId),b.level+1+(Math.random()<.025+bonus('crit')?1:0));
    openForBusiness(state);
    SHIFT.coach(state,'merged');
    state.merges++;
    if(state.merges%100===0){state.diamonds++;showToast('合成 100 次 · 红钻 +1')}
    if(Math.random()<talent('merge_gold') + gardenBonus('mergeGold'))state.coins+=1;

    state.board[srcIdx] = null;
    state.board[dstIdx] = {
      uid: nextUid(),
      kind: 'item',
      chainId: b.chainId,
      level: newLv, shiny: Math.random()<.05,
      justMerged: true
    };
    selectedIdx = dstIdx;

    SFX.playMerge(newLv);
    const dstEl = getCellEl(dstIdx);
    spawnShockwave(dstEl);
    spawnBurstParticles(dstEl, newLv >= 8 ? '#ffd54f' : GAME_DATA.CHAINS[b.chainId].badgeColor, newLv === 10 ? 26 : 14);

    showMergeCombo(dstIdx);

    markDiscovered(b.chainId, newLv, dstEl);
    if(newLv>=4)addXp(1);
    saveState();
    renderAll();
  }

  // ==================== 顾客气泡对话与完整“收货欢呼 -> 说话冒爱心 -> 转身走开 -> 新客进店”剧场动画 ====================
  function showCustomerSpeech(slotIdx, text, isLove = false, duration = 2300) {
    const bar = document.getElementById('customer-bar');
    const card = bar && bar.children[slotIdx];
    if (!card) return;
    const rail=$('speech');
    if(!isLove&&state.board[selectedIdx]?.kind==='item')return;
    if(!isLove && rail.classList.contains('love'))return;
    const name=document.createElement('b');
    name.textContent=card.dataset.person;
    rail.replaceChildren(name,document.createTextNode(text));
    rail.classList.toggle('love',isLove);
    clearTimeout(speechTimers[0]);
    speechTimers[0]=setTimeout(()=>{rail.classList.remove('love');rail.replaceChildren()},duration);
  }

  function spawnCustomerHearts(anchorEl) {
    if (!anchorEl?.offsetWidth) return;
    const rect = anchorEl.querySelector('.cust-stage').getBoundingClientRect();
    const layer = document.getElementById('fx-layer');
    const symbols = ['♥','✦'];
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        const h = document.createElement('div');
        h.textContent = symbols[i % symbols.length];
        h.style.position = 'fixed';
        h.style.fontSize = `${14 + (i % 3) * 3}px`;
        h.style.color=['#ff7585','#ffe981'][i%2];
        h.style.left = (rect.left+rect.width*.84)+'px';
        h.style.top=(rect.top+rect.height*.75)+'px';
        h.style.zIndex = '1155';
        layer.appendChild(h);
        h.animate([
          { transform: 'translate(-50%, 0) scale(0.5)', opacity: 0 },
          { transform: 'translate(-50%, -18px) scale(1.15)', opacity: 1, offset: 0.3 },
          { transform: `translate(calc(-50% + ${(Math.random() - 0.5) * 10}px), -32px) scale(0.85)`, opacity: 0 }
        ], { duration: 780, easing: 'ease-out' });
        setTimeout(() => h.remove(), 800);
      }, i * 85);
    }
  }

  function serveOrder(orderIdx, isRoyalBellFree = false, substitute = false) {
    if(state.night)return page('手记');
    if (servingLocks[orderIdx]) return;
    const ord = state.orders[orderIdx];
    if (!ord) return;

    const { orderStatuses } = computeOrderMatches();
    const status = orderStatuses[orderIdx];
    if(substitute&&!status.allMet){
      const repl=replacement(ord,status);
      if(!repl||!spendSkill('substitute'))return;
      status.reqMatches[repl.j]=repl.index;status.allMet=true;
    }
    if (!isRoyalBellFree && (!status || !status.allMet)) {
      SFX.playError();
      showToast('货还没齐');
      return;
    }

    openForBusiness(state);
    if(!isRoyalBellFree) SHIFT.coach(state,'served');
    servingLocks[orderIdx] = true;
    const bar = document.getElementById('customer-bar');
    const cardEl = bar.children[orderIdx];
    const custCfg = getCustomerCfg(ord.customerId);

    const special=requestTerms(state,ord);
    const extraPay=!isRoyalBellFree && !substitute && special?.met ? special.reward : 0;
    const shine=status.reqMatches.some(i=>state.board[i]?.shiny);
    // 1. 棋盘物品飞入顾客托盘
    if (!isRoyalBellFree) {
      status.reqMatches.forEach((cellIdx, i) => {
        const tile = state.board[cellIdx];
        if (tile) {
          const fromEl = getCellEl(cellIdx);
          animateFlySVG(fromEl, cardEl.querySelector(".order-tray"), ART.renderItem(tile.chainId, tile.level), 280 + i * 60);
          state.board[cellIdx] = null;
        }
      });
    }

    // 皇冠免单铃给双倍金币，但额外惊喜钻石仅限真实交付物品获得（严防刷钻漏洞）
    const rushTip = isRoyalBellFree ? 0 : SHIFT.tip(state,ord);
    const finalCoins = Math.round(payout(ord)*(isRoyalBellFree?2:shine?1.5:1)) + rushTip + extraPay;
    if(!isRoyalBellFree) requestSale(state,ord,extraPay);
    const rescued=state.shift.rescues||0;
    complete(ord,finalCoins,isRoyalBellFree);
    const helped=(state.shift.rescues||0)>rescued;
    const stars=state.reviews[0].stars;
    const finalGems = isRoyalBellFree ? 0 : ord.diamonds;

    state.coins += finalCoins;
    state.diamonds += finalGems;
    state.ordersDone += 1;
    if (issueTicket(state)) {
      $('nav').children[3].animate([{transform:'scale(.9)'},{transform:'scale(1.18)'},{transform:'scale(1)'}], 600);
      showToast('购票机会 +1');
    }
    const earnedXP = D.orderXP(ord.reqs) + (isRoyalBellFree ? 0 : Math.round(gardenBonus('orderXp')));
    addXp(earnedXP);
    const welcome=orderIdx===0&&state.welcomeChain;
    state.orders[orderIdx] = generateOrder(state, ord.slotRole ?? orderIdx,welcome||null);
    if(welcome)state.welcomeChain=null;
    saveState();

    // 先刷新棋盘与顶栏数值（锁住的这位顾客卡片不重置，安心演完庆祝退场剧场！）
    renderAll();

    // The coins and hearts may finish flying after the next guest arrives.
    cardEl.classList.remove('ready', 'entering');
    cardEl.classList.add('celebrating');
    cardEl.querySelector('.serve-btn')?.remove();
    setTimeout(() => {
      SFX.playOrderBell();
      showCustomerSpeech(orderIdx, (helped?'邻桌 +8秒 · ':'')+(extraPay?'加赏 +'+extraPay+' · ':'')+(rushTip?'接力 +'+rushTip+' 金币 · ':'')+'经验 +'+earnedXP+' · '+stars+' 分'+(ord.vip&&!isRoyalBellFree?' · 蓝钻 +1':''), stars>=8, 1000);
      if(stars>=8)spawnCustomerHearts(cardEl);
      if(stars>=9 || extraPay>0 || rushTip>0) spawnBurstParticles(cardEl.querySelector('.order-tray'), '#ffd54f', 12);
      flyCoinsToTop(cardEl.querySelector('.reward-stack'), finalCoins);
      if(ord.vip&&!isRoyalBellFree)parcel('azure0',centerOf(cardEl.querySelector('.order-tray')),$('nav').children[4].querySelector('img'),150,1);
      if(finalGems)parcel('ui_gem',centerOf(cardEl.querySelector('.reward-stack')),$('pill-diamond'),120,finalGems);
      if (finalGems > 0) {
        SFX.playDiamond();
        pulsePill('pill-diamond');

      }
    }, isRoyalBellFree ? 40 : 110);

    // 3. 顾客心满意足转身小步离开吧台
    setTimeout(() => {
      if (cardEl) {
        cardEl.classList.remove('celebrating');
        cardEl.classList.add('leaving');
      }
    }, D.SEAT_MS - 175);

    // 4. 下一位新顾客迈着小碎步走过来放托盘并打招呼！
    setTimeout(() => {
      prevReadyFlags[orderIdx] = false;
      servingLocks[orderIdx] = false;
      renderAll();
    }, D.SEAT_MS);
  }

  function sellSelected() {
    const tile = state.board[selectedIdx];
    if (!tile) return;
    if (tile.kind === 'generator') {
      SFX.playError();
      showToast('生成器不能卖');
      return;
    }
    const price = GAME_DATA.getSellPrice(tile.level,1+.4*(state.talents.wh_discount||0));
    lastSoldBackup = { tile: Object.assign({}, tile), cellIdx: selectedIdx, price };
    state.board[selectedIdx] = null;
    state.coins += price;
    SFX.playCoinTick(2);
    const cellEl = getCellEl(selectedIdx);
    spawnFloatingText(cellEl, `+${price}`, '#ffe082');
    pulsePill('pill-coin');

    const name = GAME_DATA.CHAINS[tile.chainId].items[tile.level - 1].name;
    showToast(`已卖出 ${name} (+${price}金币)`, {
      btnText: '撤回',
      onClick: () => undoSell()
    });
    saveState();
    renderAll();
  }

  function undoSell() {
    if (!lastSoldBackup) return;
    if (state.coins < lastSoldBackup.price) {
      showToast('金币不足，无法撤回');
      return;
    }
    let target = !state.board[lastSoldBackup.cellIdx] ? lastSoldBackup.cellIdx : findNearestEmptyCell(lastSoldBackup.cellIdx);
    if (target === -1) {
      showToast('棋盘没空位');
      return;
    }
    state.coins -= lastSoldBackup.price;
    state.board[target] = lastSoldBackup.tile;
    selectedIdx = target;
    lastSoldBackup = null;
    SFX.playTap();
    saveState();
    renderAll();
  }

  function storeToWarehouse(cellIdx) {
    const tile = state.board[cellIdx];
    if (!tile) return;
    if (tile.kind === 'generator') {
      SFX.playError();
      showToast('生成器不能入库');
      return;
    }
    if (state.warehouse.length >= state.warehouseSlots) {
      SFX.playError();
      showToast('仓库已满', {
        btnText: '去扩容',
        onClick: () => openWarehouseModal()
      });
      return;
    }
    const fromEl = getCellEl(cellIdx);
    const whBtn = document.getElementById('warehouse-dock-btn');
    animateFlySVG(fromEl, whBtn, ART.renderItem(tile.chainId, tile.level), 250);
    setTimeout(() => {
      whBtn.classList.remove('gulp-anim');
      void whBtn.offsetWidth;
      whBtn.classList.add('gulp-anim');
    }, 220);
    state.warehouse.push({ chainId: tile.chainId, level: tile.level, shiny:!!tile.shiny });
    state.board[cellIdx] = null;
    SFX.playDrop();
    saveState();
    renderAll();
  }

  function retrieveFromWarehouse(whIndex) {
    const item = state.warehouse[whIndex];
    if (!item) return;
    const emptyIdx = findNearestEmptyCell(31);
    if (emptyIdx === -1) {
      SFX.playError();
      showToast('先腾一格再取货');
      return;
    }
    state.warehouse.splice(whIndex, 1);
    state.board[emptyIdx] = {
      uid: nextUid(),
      kind: 'item',
      chainId: item.chainId,
      level: item.level,shiny:!!item.shiny,
      justSpawned: true
    };
    selectedIdx = emptyIdx;
    SFX.playSpawn(1);
    saveState();
    renderWarehouseModal();
    renderAll();
  }

  function expandWarehouseSlot() {
    const cost = GAME_DATA.getWarehouseExpandCost(state.warehouseSlots,talent('wh_discount'));
    if (state.coins < cost) {
      SFX.playError();
      showToast(`还差 ${cost - state.coins} 金币`);
      return;
    }
    state.coins -= cost;
    state.warehouseSlots += 1;
    SFX.playOrderBell();
    showToast(`仓库已扩到 ${state.warehouseSlots} 格`);
    saveState();
    renderWarehouseModal();
    renderAll();
  }

  function unlockNewGenerator(chainId) {
    const cfg = GAME_DATA.CHAINS[chainId].generator;
    if (state.unlockedChains.includes(chainId)) return;
    if (state.coins < cfg.unlockCost) {
      SFX.playError();
      showToast(`还差 ${cfg.unlockCost - state.coins} 金币`);
      return;
    }
    const emptyIdx = findNearestEmptyCell(0);
    if (emptyIdx === -1) {
      SFX.playError();
      showToast('先给生成器腾一格');
      return;
    }
    state.coins -= cfg.unlockCost;
    state.unlockedChains.push(chainId);
    if(state.unlockedChains.length>5)state.warehouseSlots+=2;
    state.genLevels[chainId] = 1;
    state.board[emptyIdx] = {
      uid: nextUid(),
      kind: 'generator',
      chainId,
      level: 1,
      justMerged: true
    };
    // 新品留给下一位顾客，保留手头的订单。
    state.welcomeChain=chainId;
    selectedIdx = emptyIdx;
    SFX.playWinStage();
    closeAllModals();
    const cellEl = getCellEl(emptyIdx);
    spawnShockwave(cellEl);
    spawnBurstParticles(cellEl, '#ffd54f', 22);
    spawnFloatingText(cellEl, `新解锁 ${cfg.name}!`, '#ffd54f');
    showToast(`${cfg.name}到店，下一单卖新品`);
    saveState();
    renderAll();
  }

  function upgradeGenerator(chainId) {
    const curLv = state.genLevels[chainId] || 1;
    if (curLv >= 3) return;
    const cost = GAME_DATA.starFee(chainId,curLv);
    if (state.coins < cost) {
      SFX.playError();
      showToast(`还差 ${cost - state.coins} 金币`);
      return;
    }
    state.coins -= cost;
    state.genLevels[chainId] = curLv + 1;
    state.board.forEach((t) => {
      if (t && t.kind === 'generator' && t.chainId === chainId) t.level = curLv + 1;
    });
    SFX.playCritSpawn();
    showToast(`${GAME_DATA.CHAINS[chainId].generator.name}升到 ${curLv + 1} 星`);
    saveState();
    renderWorkshopModal();
    renderAll();
  }

  function activatePropTargeting(propId) {
    if ((state.propsBag[propId==='chain_wand'?'upgrade_star':propId] || 0) <= 0) return;
    if (propId === 'frenzy_card') {
      state.propsBag[propId] -= 1;
      state.multiplier = 4;
      state.frenzyCharges += 22;
      SFX.playPropMagic('frenzy_card');
      showToast('暴击已开启');
      saveState();
      renderAll();
      return;
    }
    activeProp = propId;
    SFX.playTap();
    renderAll();
  }

  function isCellValidForProp(tile, propId) {
    if (!tile || tile.kind !== 'item' || tile.inFlight) return false;
    if(propId==='golden_dice')return true;
    if(propId==='chain_wand')return tile.level<=8;
    if(propId==='mythic_catalyst')return cap(tile.chainId)===12&&tile.level>=9&&tile.level<12;
    if (propId === 'upgrade_star') return tile.level >= 1 && tile.level <= 9;
    if (propId === 'copy_mirror') return tile.level >= 1 && tile.level <= 9;
    if (propId === 'split_scissors') return tile.level >= 2 && tile.level <= 12;
    return false;
  }

  function applyPropOnCell(cellIdx) {
    const tile = state.board[cellIdx];
    if (!activeProp || !isCellValidForProp(tile, activeProp)) {
      SFX.playError();
      showToast('点发光的物品');
      return;
    }
    const cellEl = getCellEl(cellIdx);

    if(['golden_dice','chain_wand','mythic_catalyst'].includes(activeProp))return specialTarget(tile);
    if (activeProp === 'upgrade_star') {
      state.propsBag.upgrade_star -= 1;
      tile.level += 1;
      tile.justMerged = true;
      SFX.playPropMagic('upgrade_star');
      spawnShockwave(cellEl);
      spawnBurstParticles(cellEl, '#ffd54f', 20);
      spawnFloatingText(cellEl, `直升 Lv.${tile.level}!`, '#ffd54f');
      markDiscovered(tile.chainId, tile.level, cellEl);
      activeProp = null;
    } else if (activeProp === 'copy_mirror') {
      const emptyIdx = findNearestEmptyCell(cellIdx);
      if (emptyIdx === -1) {
        SFX.playError();
        showToast('先腾一格再复制');
        return;
      }
      state.propsBag.copy_mirror -= 1;
      state.board[emptyIdx] = {
        uid: nextUid(),
        kind: 'item',
        chainId: tile.chainId,
        level: tile.level,
        justMerged: true
      };
      SFX.playPropMagic('copy_mirror');
      const dstEl = getCellEl(emptyIdx);
      animateFlySVG(cellEl, dstEl, ART.renderItem(tile.chainId, tile.level));
      spawnBurstParticles(dstEl, '#ce93d8', 18);
      spawnFloatingText(dstEl, '完美复制!', '#f3e5f5');
      activeProp = null;
    } else if (activeProp === 'split_scissors') {
      const emptyIdx = findNearestEmptyCell(cellIdx);
      if (emptyIdx === -1) {
        SFX.playError();
        showToast('先腾一格再拆分');
        return;
      }
      state.propsBag.split_scissors -= 1;
      const lowerLv = tile.level - 1;
      tile.level = lowerLv;
      tile.justSpawned = true;
      state.board[emptyIdx] = {
        uid: nextUid(),
        kind: 'item',
        chainId: tile.chainId,
        level: lowerLv,
        justSpawned: true
      };
      SFX.playPropMagic('split_scissors');
      const dstEl = getCellEl(emptyIdx);
      animateFlySVG(cellEl, dstEl, ART.renderItem(tile.chainId, lowerLv));
      spawnFloatingText(cellEl, `拆成2个 Lv.${lowerLv}!`, '#80deea');
      activeProp = null;
    }

    selectedIdx = cellIdx;
    saveState();
    renderAll();
  }

  function applyRoyalBellOnOrder(orderIdx) {
    if(state.night)return page('手记');
    if (activeProp !== 'royal_bell' || (state.propsBag.royal_bell || 0) <= 0) return;
    if (servingLocks[orderIdx]) return;
    state.propsBag.royal_bell -= 1;
    activeProp = null;
    SFX.playPropMagic('royal_bell');
    serveOrder(orderIdx, true);
    showToast('免单铃　金币翻倍');
  }

  function arcadePayout(key,base){
    const mult=1+talent('arcade_stam')+(state.playerLv>=9?.1:0)+bonus('arcade')+(key==='bubble'?bonus('sea'):0);
    // Shop expansions need a night at home. A busy shift should not force
    // a fast player into twice as many arcade trips while waiting to move.
    const pace=Math.min(17,2+Math.floor((state.shift?.manual||0)/16));
    const merit=D.arcadeMerit(key,base,state.miniLevels?.[key]||1);
    return merit>0 ? Math.max(1,Math.round(merit*mult*D.arcadeScale(key,Math.max(state.playerLv,pace)))) : 0;
  }
  function flightCoins(stats,seconds=0){
    const coins=D.flightCoins(stats,state.miniLevels?.flight||1,state.playerLv);
    return coins+(seconds>(state.records.flight||0)?3:0);
  }
  function grantStaminaFromMinigame(gameKey, earnedStamina, clearedLevel = false,record=0,stats={}) {
    const full=arcadePayout(gameKey,earnedStamina);
    const reward=gameKey==='bubble' && stats.washed && full>0 ? Math.max(1,Math.round(full*.35)) : full;
    state.stamina+=reward;
    const best=record>(state.records[gameKey]||0);
    state.coins+=gameKey==='flight' ? flightCoins(stats,record) : best?3:0;
    if(best) state.records[gameKey]=record;

    if (clearedLevel) {
      D.recordArcadeFeat(state.records,gameKey,stats);
      const advance=gameKey==='flight' ? Math.max(1,stats.bossRound||0) : 1;
      state.miniLevels[gameKey] = (state.miniLevels[gameKey] || 1) + advance;
    }
    if(reward>0 && gameKey!=='flight')SFX.playWinStage();
    pulsePill('pill-stamina');
    saveState();
    renderAll();return reward;
  }

  // ==================== 特效系统 ====================
  function getCellEl(idx) {
    return document.querySelector(`.cell[data-idx="${idx}"]`);
  }

  function pulsePill(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    setTimeout(() => el.classList.remove('pop'), 220);
  }

  function spawnFloatingText(anchorEl, text, color = '#fff59d') {
    if (!anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const layer = document.getElementById('fx-layer');
    const div = document.createElement('div');
    div.className = 'float-pop juicy-num';
    div.style.left = `${rect.left + rect.width / 2}px`;
    div.style.top = `${rect.top + rect.height / 3}px`;
    div.style.color = color;
    div.textContent = text;
    layer.appendChild(div);
    setTimeout(() => div.remove(), 980);
  }

  function spawnShockwave(anchorEl) {
    if (!anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const ring = document.createElement('div');
    ring.className = 'shockwave-ring';
    ring.style.left = `${rect.left + rect.width / 2}px`;
    ring.style.top = `${rect.top + rect.height / 2}px`;
    document.getElementById('fx-layer').appendChild(ring);
    setTimeout(() => ring.remove(), 450);
  }

  function spawnBurstParticles(anchorEl, mainColor = '#ffd54f', count = 14) {
    if (!anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const layer = document.getElementById('fx-layer');
    const colors = [mainColor, '#ffffff', '#ffe082', '#ff80ab', '#80deea'];

    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'fx-particle';
      const size = 5 + Math.random() * 6;
      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      p.style.background = colors[i % colors.length];
      p.style.left = `${cx}px`;
      p.style.top = `${cy}px`;
      layer.appendChild(p);

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 26 + Math.random() * 44;
      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist;
      p.animate([
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0.15)`, opacity: 0 }
      ], { duration: 460 + Math.random() * 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
      setTimeout(() => p.remove(), 660);
    }
  }

  // 纯GPU合成层 translate3d 抛物线飞行引擎（fill: forwards + onfinish 同帧无缝交接，0残影、0回闪！）
  function animateFlySVG(fromElOrPt, toElOrPt, htmlContent, duration = 210, onLand = null, arcHeight = 32) {
    if (!fromElOrPt || !toElOrPt) {
      if (onLand) onLand();
      return;
    }
    const getPt = (target) => {
      if (typeof target.x === 'number') return target;
      const r = target.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
    };
    const p1 = getPt(fromElOrPt);
    const p2 = getPt(toElOrPt);
    const size = Math.min(58, p2.w || p1.w || 52);

    const flyer = document.createElement('div');
    flyer.className = 'flyer-gpu';
    flyer.style.width = `${size}px`;
    flyer.style.height = `${size}px`;
    flyer.innerHTML = htmlContent;
    document.getElementById('fx-layer').appendChild(flyer);

    const half = size / 2;
    const midX = (p1.x + p2.x) / 2;
    const midY = Math.min(p1.y, p2.y) - arcHeight;
    const tilt = Math.max(-14, Math.min(14, (p2.x - p1.x) * 0.08));

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      flyer.remove();
      if (onLand) onLand();
    };

    const anim = flyer.animate([
      { transform: `translate3d(${p1.x - half}px, ${p1.y - half}px, 0) scale(0.72) rotate(0deg)` },
      { transform: `translate3d(${midX - half}px, ${midY - half}px, 0) scale(1.15) rotate(${tilt}deg)`, offset: 0.52 },
      { transform: `translate3d(${p2.x - half}px, ${p2.y - half}px, 0) scale(0.98) rotate(0deg)` }
    ], {
      duration,
      easing: 'cubic-bezier(0.22, 0.88, 0.34, 1)',
      fill: 'forwards'
    });

    anim.onfinish = finish;
    setTimeout(finish, duration + 60);
  }

  function flyCoinsToTop(fromEl, totalCoins) {
    const toEl = document.getElementById('pill-coin');
    if (!fromEl || !toEl) return;
    const r1 = fromEl.getBoundingClientRect();
    const r2 = toEl.getBoundingClientRect();
    if(!fromEl.offsetWidth)return;

    const coinHtml = ART.renderUI('ui_coin');
    const count = Math.min(12, Math.max(5, Math.round(totalCoins / 16)));
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const coin = document.createElement('div');
        coin.className = 'flyer-gpu';
        coin.innerHTML = coinHtml;
        coin.style.width = '24px';
        coin.style.height = '24px';
        coin.style.zIndex = '1160';
        const sx = r1.left + r1.width / 2 + (Math.random() - 0.5) * 15;
        const sy = r1.top - 5;
        const ex = r2.left + r2.width/2;
        const ey = r2.top + 14;
        document.getElementById('fx-layer').appendChild(coin);

        const anim = coin.animate([
          { transform: `translate3d(${sx - 12}px, ${sy - 12}px, 0) scale(0.55)` },
          { transform: `translate3d(${sx + (Math.random() - 0.5) * 36 - 12}px, ${sy - 38}px, 0) scale(.8)`, offset: 0.26 },
          { transform: `translate3d(${ex - 12}px, ${ey - 12}px, 0) scale(0.75)` }
        ], { duration: 450, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' });

        let cleaned = false;
        const endCoin = () => {
          if (cleaned) return;
          cleaned = true;
          SFX.playCoinTick(i);
          pulsePill('pill-coin');
          coin.remove();
        };
        anim.onfinish = endCoin;
        setTimeout(endCoin, 510);
      }, i * 42);
    }
  }

  function showToast(msg, action = null) {
    const box = document.getElementById('toast-box');
    if(!action&&document.querySelector('.scene-page.open .field')&&!sheet){
      farmMessage={text:msg,until:Date.now()+2300};
      document.querySelector('.farm-hint').textContent=msg;
      return;
    }
    box.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'toast-msg';
    const span = document.createElement('span');
    span.textContent = msg;
    el.appendChild(span);
    if (action && action.btnText) {
      const btn = document.createElement('button');
      btn.textContent = action.btnText;
      btn.onclick = () => {
        box.innerHTML = '';
        action.onClick();
      };
      el.appendChild(btn);
    }
    box.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.innerHTML = ''; }, action || msg.length>22 ? 3600 : 1800);
  }

  // ==================== 无闪烁持续呼吸界面渲染 ====================
  function renderAll() {

    document.getElementById('ui-lv').textContent = state.playerLv;
    document.getElementById('ui-stamina').textContent = state.stamina;
    document.getElementById('ui-coins').textContent = state.coins;
    document.getElementById('ui-diamonds').textContent = state.diamonds;
    for(const k of ['stamina','diamonds','coins']){
      const value=state[k], el=$('ui-'+k);
      el.textContent=value>=100000000?Number((value/1e8).toFixed(1))+'亿':value>=10000?Number((value/10000).toFixed(1))+'万':value;
      el.parentElement.setAttribute('aria-label',({stamina:'体力',coins:'金币',diamonds:'红钻'})[k]+value)
    }

    document.querySelector('.top-bar').classList.toggle('dense',state.day>99||[state.stamina,state.coins,state.diamonds].reduce((a,n)=>a+String(n).length,0)>8);
    $('rating-number').textContent=(Math.floor(state.rating * 10) / 10).toFixed(1);
    $('lv-crest-btn').classList.toggle('can-level',shopReady(state));
    $('mult-label').textContent='×'+state.multiplier;
    const nextLockedChain = GAME_DATA.CHAIN_ORDER.find((cid) => !state.unlockedChains.includes(cid));
    const canAffordNextGen = nextLockedChain && state.coins >= GAME_DATA.CHAINS[nextLockedChain].generator.unlockCost;
    const wkDot = document.getElementById('workshop-red-dot');
    if (wkDot) wkDot.style.display = canAffordNextGen ? 'flex' : 'none';

    const banner = document.getElementById('board-banner');
    const boardFrame = document.getElementById('board-frame');
    boardFrame.classList.toggle('frenzy-active', state.frenzyCharges > 0);

    if (activeProp) {
      const pInfo = GAME_DATA.DIAMOND_SHOP_ITEMS.find((p) => p.id === activeProp);
      const hint = activeProp==='refresh_watch'?'点击顾客换单':activeProp === 'royal_bell' ? '点选上方顾客免单领双倍金币' : `点选发光棋子使用【${pInfo.name}】`;
      banner.style.display = 'flex';
      banner.innerHTML = `<span>✨ ${hint}</span><button id="cancel-prop-btn">收起</button>`;
      document.getElementById('cancel-prop-btn').onclick = () => { activeProp = null; renderAll(); };
    } else if (state.frenzyCharges > 0) {
      banner.style.display = 'flex';
      banner.innerHTML = `<span>暴击还剩 ${state.frenzyCharges} 次</span>`;
    } else {
      banner.style.display = 'none';
    }

    const { highlightedCells, orderStatuses } = computeOrderMatches();
    renderCustomerOrders(orderStatuses);
    paintManifest(orderStatuses);
    renderBoard(highlightedCells);
    $('route-open').classList.toggle('next-port',!!gate(state)&&state.xp>=D.xpGoal(state.playerLv));
    renderBottomInfo(nextLockedChain, canAffordNextGen);
    islandHUD();
    resetIdleMergeHint();
  }

  // 增量持久化更新顾客卡片：不打断呼吸、走入、欢呼与对话气泡！
  function renderCustomerOrders(orderStatuses) {
    const bar = document.getElementById('customer-bar');
    while (bar.children.length < 3) {
      const div = document.createElement('div');
      div.className = 'order-card';
      bar.appendChild(div);
    }

    const coinIco = ART.renderUI('ui_coin');
    const gemIco = ART.renderUI('ui_gem');
    const checkIco = ART.renderUI('ui_check');

    state.orders.forEach((ord, idx) => {
      if (servingLocks[idx]) return; // 正在演庆祝与转身离开动画，不打断！

      const card = bar.children[idx];
      const st = orderStatuses[idx];
      const isBellTarget = activeProp === 'royal_bell';
      const isNewOrder = card.dataset.ordId !== ord.id;

      // A late landing should not replace a button between touchstart and click.
      const canSubstitute = !activeProp && !st.allMet && replacement(ord, st);
      const special=requestTerms(state,ord);
      const shiny=st.reqMatches.some(i=>state.board[i]?.shiny);
      const shownCoins = isBellTarget ? payout(ord)*2 : Math.round(payout(ord)*(shiny?1.5:1))+
        SHIFT.tip(state,ord)+(special?.met && (st.allMet || !canSubstitute)?special.reward:0);
      const layout = [ord.id, shownCoins, activeProp, canSubstitute ? usesLeft('substitute') : 0,
        ...st.reqMatches.map(i => i !== -1)].join('|');
      if (!isNewOrder && card.dataset.layout === layout) return;
      card.dataset.layout = layout;

      if (isNewOrder) {
        card.dataset.ordId = ord.id;
        const cfg = getCustomerCfg(ord.customerId);
        card.dataset.orderIdx = idx;
        card.dataset.person=cfg.name;
        card.className = `order-card entering${st.allMet ? ' ready' : ''}${isBellTarget ? ' target-highlight' : ''}`;
        card.innerHTML = `
          <div class="order-value"><span class="wait"></span><div class="reward-stack"></div></div>
          <div class="cust-stage">
            <div class="cust-avatar" data-chat-idx="${idx}">${ART.renderCustomer(ord.customerId)}</div>

            <div class="serve-btn-holder"></div>
          </div>
          <div class="order-tray"></div>
        `;
        setTimeout(() => { if (card.dataset.ordId === ord.id) card.classList.remove('entering'); }, 250);

        const avatar = card.querySelector('.cust-avatar');
        avatar.setAttribute('aria-label',cfg.name);
        if(cfg.bio) avatar.title=cfg.bio;
        avatar.onclick = (e) => {
          if (activeProp === 'royal_bell'||activeProp==='refresh_watch') return;
          e.stopPropagation();
          SFX.playPickup();
          spring(avatar);
          if(ord.requestLeft!=null) return page('手记','全部','客人');
          const pool = card.classList.contains('ready') ? cfg.readySay : orderUrgency(ord)!=='normal'&&cfg.angry?cfg.angry:cfg.hello;
          const line=orderUrgency(ord)!=='normal' && !card.classList.contains('ready') ? errandLine(ord) : null;
          showCustomerSpeech(idx, line || pickLine(pool), false, 2000);
        };
        card.onclick = () => { if(activeProp==='refresh_watch')return refreshOrder(idx);
          if (activeProp === 'royal_bell') {if(state.night)return page('手记');applyRoyalBellOnOrder(idx)}
        };
      } else {
        if(st.allMet&&!card.classList.contains('ready')&&motionAllowed()){
          card.querySelector('.cust-avatar').animate([{translate:'0 0'},{translate:'0 -9px',rotate:'-3deg'},{translate:'0 0'},{translate:'0 -4px',rotate:'2deg'},{translate:'0 0'}],{duration:580});
        }
        card.classList.toggle('ready', st.allMet);
        card.classList.toggle('target-highlight', isBellTarget);
      }

      // 刚刚凑齐订单的那一刻，客人主动冒气泡欢呼提醒！
      if (st.allMet && !prevReadyFlags[idx] && !isNewOrder) {
        const cfg = getCustomerCfg(ord.customerId);
        showCustomerSpeech(idx, pickLine(cfg.readySay), false, 2200);
      }
      prevReadyFlags[idx] = st.allMet;

      // 更新奖励显示
      const rewardStack = card.querySelector('.reward-stack');
      rewardStack.innerHTML = `
        <div class="reward-tag"><span class="tag-ico">${coinIco}</span>+${shownCoins}</div>
        ${ord.diamonds > 0 ? `<div class="reward-tag gem-tag"><span class="tag-ico">${gemIco}</span>+${ord.diamonds}</div>` : ''}
      `;

      // 更新上菜按钮（位于客人肩侧下方、托盘正上方，完全不遮挡托盘物品！）
      const btnHolder = card.querySelector('.serve-btn-holder');
      if (isBellTarget) {
        btnHolder.innerHTML = `<button class="serve-btn" data-bell-idx="${idx}">免单双倍!</button>`;
        btnHolder.querySelector('button').onclick = (e) => { e.stopPropagation(); applyRoyalBellOnOrder(idx); };
      } else if (st.allMet) {
        btnHolder.innerHTML = `<button class="serve-btn" data-serve-idx="${idx}">交付</button>`;
        btnHolder.querySelector('button').onclick = (e) => { e.stopPropagation(); serveOrder(idx, false); };
      } else if(canSubstitute){
        btnHolder.innerHTML='<button class="serve-btn flex-order" title="用低一级商品补齐，剩余 '+usesLeft('substitute')+' 次">替交</button>';
        btnHolder.querySelector('button').onclick=e=>{e.stopPropagation();serveOrder(idx,false,true)};
      } else {
        btnHolder.innerHTML = '';
      }

      // 更新托盘需求槽
      const tray = card.querySelector('.order-tray');
      card.classList.toggle('vip-order',!!ord.vip);
      tray.dataset.count=ord.reqs.length;
      tray.setAttribute('role','button');
      tray.tabIndex=0;
      tray.setAttribute('aria-label','查找材料 · '+seatNames[idx]);
      tray.onclick=e=>{
        if(activeProp)return;
        e.stopPropagation();
        const slot=e.target.closest('.req-slot');
        const missing=st.reqMatches.indexOf(-1);
        const r=slot?{chainId:slot.dataset.chain,level:+slot.dataset.lv}:ord.reqs[Math.max(0,missing)];
        hintOrder(r.chainId,r.level,ord);
      };
      tray.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();tray.click();}
      };
      tray.innerHTML = ord.reqs.map((r, rIdx) => {
        const met = st.reqMatches[rIdx] !== -1;
        return `
          <div class="req-slot ${met ? 'met' : ''}" data-chain="${r.chainId}" data-lv="${r.level}" title="轻点查找材料和对应生成器">
            <span class="req-lv-dot">${r.level}</span>
            <div style="width:34px;height:34px">${ART.renderItem(r.chainId, r.level)}</div>
            ${met ? `<span class="req-check-ico">${checkIco}</span>` : ''}
          </div>
        `;
      }).join('');

    });
  }

  // 增量持久化更新 7×9 棋盘：未发生变化的棋子保持丝滑常驻呼吸动画！
  function renderBoard(highlightedCells) {
    const frame = document.getElementById('board-frame');
    if (frame.children.length !== TOTAL_CELLS) {
      frame.innerHTML = '';
      for (let i = 0; i < TOTAL_CELLS; i++) {
        const r = Math.floor(i / COLS);
        const c = i % COLS;
        const cell = document.createElement('div');
        cell.className = `cell ${(r + c) % 2 === 1 ? 'alt' : ''}`;
        cell.dataset.idx = i;
        frame.appendChild(cell);
      }
    }

    const boltIco = ART.renderUI('ui_bolt');
    const crownIco = ART.renderUI('ui_crown_star');
    const checkIco = ART.renderUI('ui_check');

    for (let i = 0; i < TOTAL_CELLS; i++) {
      const r = Math.floor(i / COLS);
      const c = i % COLS;
      const cell = frame.children[i];
      const tile = state.board[i];
      const isAlt = (r + c) % 2 === 1;
      const isOrderMet = highlightedCells.has(i);
      const isSel = selectedIdx === i && !!tile;
      const isPropValid = activeProp && isCellValidForProp(tile, activeProp);

      cell.className = `cell${isAlt ? ' alt' : ''}${isOrderMet ? ' order-needed' : ''}${isSel ? ' selected' : ''}${isPropValid ? ' prop-valid' : ''}`;

      if(tile?.kind==='crack'){
        if(tile.captive){
          cell.classList.add('siphoned');
          if(cell.dataset.rkey!=='captive'){cell.dataset.rkey='captive';cell.innerHTML=pic('face40')}
          continue;
        }
        cell.classList.add('cracked');
        if(cell.dataset.rkey!=='crack'){cell.dataset.rkey='crack';cell.innerHTML=pic('charm2')}
        continue;
      }
      if (!tile) {
        if (cell.dataset.rkey) {
          cell.innerHTML = '';
          cell.dataset.rkey = '';
        }
        continue;
      }

      const rkey = `${tile.uid}_${tile.kind}_${tile.chainId}_${tile.level}_${tile.shiny ? 1 : 0}_${isOrderMet ? 1 : 0}_${tile.inFlight ? 1 : 0}`;
      const needAnim = tile.justMerged || tile.justSpawned || tile.justLanded;
      if (cell.dataset.rkey === rkey && !needAnim) {
        const itemEl = cell.querySelector('.tile-item');
        if (itemEl && !(drag.active && drag.moved && drag.srcIdx === i)) itemEl.style.opacity = '1';
        continue;
      }

      cell.dataset.rkey = rkey;
      const animCls = tile.inFlight
        ? ' in-flight'
        : tile.justMerged
          ? ' merge-burst'
          : tile.justLanded
            ? ' jelly-land'
            : tile.justSpawned
              ? ' pop-in'
              : '';
      tile.justMerged = false;
      tile.justSpawned = false;
      tile.justLanded = false;

      if (tile.kind === 'generator') {
        cell.innerHTML = `
          <div class="tile-item${animCls}">${ART.renderGenerator(tile.chainId)}</div>
          <span class="gen-ambient-spark s1"></span>
          <span class="gen-ambient-spark s2"></span>
          <span class="gen-crown-ico">${crownIco}</span>
          <span class="gen-bolt-ico">${boltIco}</span>
        `;
      } else {
        cell.innerHTML = `
          <div class="tile-item${animCls}">${ART.renderItem(tile.chainId, tile.level)}</div>
          ${tile.shiny?'<b class=shine>✦</b>':''}${tile.level === 12 ? `<span class="max-crown-ico">${crownIco}</span>` : ''}
          ${isOrderMet ? `<span class="tile-check-ico">${checkIco}</span>` : ''}
        `;
      }
    }
  }

  function renderBottomInfo(nextLockedChain, canAffordNextGen) {
    document.getElementById('wh-cap-txt').textContent = `${state.warehouse.length}/${state.warehouseSlots}`;

    const tile = state.board[selectedIdx]?.kind==='crack'?null:state.board[selectedIdx];
    $('inspect').disabled=!tile;
    $('inspect').textContent=tile?(tile.kind==='item'?D.CHAINS[tile.chainId].items[tile.level-1].name+'  ·  Lv.'+tile.level:D.CHAINS[tile.chainId].generator.name)+'  ›':'';
    $('inspect').hidden=!tile;
    const tidyBtn = $('tidy-board');
    if (tidyBtn) {
      const movableCount = state.board.filter((t) => t && t.kind === 'item' && !t.inFlight).length;
      tidyBtn.hidden = !!(state.night || state.awaitOpening || activeProp || state.coach || movableCount < 5);
    }
    if(!tile)document.querySelector('.info-card').classList.remove('show');
    const nameEl = document.getElementById('info-name');
    const descEl = document.getElementById('info-desc');
    const btnsEl = document.getElementById('info-btns');
    const iBtn = document.getElementById('info-codex-btn');

    if (!tile) {
      nameEl.textContent = nextLockedChain
        ? `待解锁：${GAME_DATA.CHAINS[nextLockedChain].generator.name}`
        : '海滨假日集市';
      descEl.textContent = nextLockedChain
        ? `工坊解锁　${GAME_DATA.CHAINS[nextLockedChain].generator.unlockCost} 金币`
        : '拖动同款合成';
      iBtn.style.display = 'none';
      btnsEl.innerHTML = `
        <button class="mini-act-btn workshop-btn" id="btn-open-workshop">
          <span>工坊${canAffordNextGen ? '!' : ''}</span>
          <span>新品</span>
        </button>
      `;
      document.getElementById('btn-open-workshop').onclick = () => openWorkshopModal();
      return;
    }

    const chain = GAME_DATA.CHAINS[tile.chainId];
    iBtn.style.display = 'inline-flex';
    iBtn.onclick = () => openCodexModal(tile.chainId);

    if (tile.kind === 'generator') {
      const gLv = state.genLevels[tile.chainId] || 1;
      nameEl.textContent = `${chain.generator.name}　${gLv} 星`;
      descEl.textContent = `${chain.name}　每次 ${state.multiplier} 体力`;
      btnsEl.innerHTML = `
        <button class="mini-act-btn workshop-btn" id="btn-open-workshop">
          <span>工坊</span>
          <span>解锁/升星</span>
        </button>
      `;
      document.getElementById('btn-open-workshop').onclick = () => openWorkshopModal();
    } else {
      const itemCfg = chain.items[tile.level - 1];
      const sellCoins = GAME_DATA.getSellPrice(tile.level,1+.4*(state.talents.wh_discount||0));
      nameEl.textContent = `${itemCfg.name} (等级 ${tile.level})`;
      descEl.textContent = tile.level === 12 ? '已满级' : itemCfg.desc;
      btnsEl.innerHTML = `
        <button class="mini-act-btn store-btn" id="btn-quick-store">
          <span>存入</span>
          <span>冰柜</span>
        </button>
        <button class="mini-act-btn" id="btn-sell-item">
          <span>卖出</span>
          <span>+${sellCoins}金币</span>
        </button>
      `;
      document.getElementById('btn-quick-store').onclick = () => storeToWarehouse(selectedIdx);
      document.getElementById('btn-sell-item').onclick = () => sellSelected();
    }
  }


  function tidyBoard() {
    if (state.night || activeProp || drag.active || state.board.some((t) => t?.inFlight)) return;
    const orderMap = new Map(GAME_DATA.CHAIN_ORDER.map((id, i) => [id, i]));
    const openSlots = [];
    const items = [];
    for (let i = 0; i < TOTAL_CELLS; i++) {
      const t = state.board[i];
      if (!t) openSlots.push(i);
      else if (t.kind === 'item') {
        openSlots.push(i);
        items.push({ tile: t, from: i });
      }
    }
    if (items.length < 2) return;
    items.sort((a, b) => {
      const ca = orderMap.get(a.tile.chainId) ?? 99;
      const cb = orderMap.get(b.tile.chainId) ?? 99;
      if (ca !== cb) return ca - cb;
      if (b.tile.level !== a.tile.level) return b.tile.level - a.tile.level;
      return (b.tile.shiny ? 1 : 0) - (a.tile.shiny ? 1 : 0);
    });
    let changed = false;
    const nextBoard = state.board.slice();
    for (const slot of openSlots) nextBoard[slot] = null;
    items.forEach((entry, idx) => {
      const dst = openSlots[idx];
      if (dst !== entry.from) {
        changed = true;
        entry.tile.justLanded = true;
      }
      nextBoard[dst] = entry.tile;
    });
    if (!changed) {
      SFX.playTap();
      showToast('棋盘已经很整齐啦');
      return;
    }
    state.board = nextBoard;
    selectedIdx = openSlots[0];
    SFX.playDrop();
    saveState();
    renderAll();
    showToast('已整理同类商品，方便快速连合');
  }

  function resetIdleMergeHint() {
    clearTimeout(idleHintTimer);
    idleHintTimer = setTimeout(() => {
      if (drag.active || activeProp) return;
      const seen = {};
      for (let i = 0; i < TOTAL_CELLS; i++) {
        const t = state.board[i];
        if (t && t.kind === 'item' && t.level < cap(t.chainId)) {
          const k = `${t.chainId}_${t.level}`;
          if (seen[k] !== undefined) {
            const el1 = getCellEl(seen[k])?.querySelector('.tile-item');
            const el2 = getCellEl(i)?.querySelector('.tile-item');
            [el1, el2].forEach((el) => {
              if (el) {
                el.classList.remove('hint-nudge');
                void el.offsetWidth;
                el.classList.add('hint-nudge');
              }
            });
            break;
          }
          seen[k] = i;
        }
      }
      resetIdleMergeHint();
    }, 4500);
  }

  // 120FPS 物理弹簧跟手拖拽 + 惯性微倾角 + 顾客实时招手 + 磁吸落盘 + 双击极速飞合
  function bindBoardPointerEvents() {
    const frame = document.getElementById('board-frame');
    const ghost = document.getElementById('drag-ghost');

    let ghostRAF = null;
    let targetX = 0, targetY = 0;
    let curX = 0, curY = 0;
    let tiltDeg = 0;

    function highlightWantingCustomers(tile) {
      const bar = document.getElementById('customer-bar');
      if (!bar) return;
      state.orders.forEach((ord, idx) => {
        const card = bar.children[idx];
        if (!card || servingLocks[idx]) return;
        const wants = tile && tile.kind === 'item' && ord.reqs.some((r) => r.chainId === tile.chainId && r.level === tile.level);
        card.classList.toggle('drag-want', !!wants);
        if (wants && !card.querySelector('.cust-speech')) {
          showCustomerSpeech(idx, '我点的！', false, 1500);
        }
      });
    }

    function clearWantingCustomers() {
      document.querySelectorAll('.order-card.drag-want').forEach((c) => c.classList.remove('drag-want'));
    }

    function highlightMergePartners(srcIdx) {
      const srcTile = state.board[srcIdx];
      if (!srcTile || srcTile.kind !== 'item') return;
      for (let i = 0; i < TOTAL_CELLS; i++) {
        if (i !== srcIdx && canMerge(srcTile, state.board[i])) {
          getCellEl(i)?.classList.add('merge-partner');
        }
      }
    }

    function clearMergePartners() {
      frame.querySelectorAll('.cell.merge-partner').forEach((c) => c.classList.remove('merge-partner'));
    }

    function updateGhostLoop() {
      if (!drag.active || !drag.moved) {
        ghostRAF = null;
        return;
      }
      const vx = targetX - curX;
      curX += vx * 0.62;
      curY += (targetY - curY) * 0.62;
      const desiredTilt = Math.max(-13, Math.min(13, vx * 0.55));
      tiltDeg += (desiredTilt - tiltDeg) * 0.35;
      ghost.style.transform = `translate3d(${curX - 32}px, ${curY - 38}px, 0) rotate(${tiltDeg.toFixed(2)}deg) scale(1.15)`;
      ghostRAF = requestAnimationFrame(updateGhostLoop);
    }

    frame.addEventListener('pointerdown', (e) => {
      if (drag.active || e.isPrimary === false) return;
      SFX.unlock();
      const cell = e.target.closest('.cell');
      if (!cell) return;
      const idx = Number(cell.dataset.idx);
      const tile = state.board[idx];
      if(tile?.captive){showToast('商品被吸走了，赶走伪人即可夺回');return}
      if(tile?.kind==='crack'){repairIndex=idx;page('修理');return}
      if (!tile || tile.inFlight) {
        if (!tile) {
          selectedIdx = -1;
          SFX.playTap();
          renderAll();
        }
        return;
      }

      if (activeProp) {
        applyPropOnCell(idx);
        return;
      }

      drag.active = true;
      drag.moved = false;
      drag.pointerId = e.pointerId;
      drag.srcIdx = idx;
      drag.prevSelected = selectedIdx;
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      targetX = curX = e.clientX;
      targetY = curY = e.clientY;
      tiltDeg = 0;
      drag.hoverCell = -1;
      drag.hoverWarehouse = false;
      try { frame.setPointerCapture(e.pointerId); } catch (_) {}
    });

    frame.addEventListener('pointermove', (e) => {
      if (!drag.active || e.pointerId !== drag.pointerId) return;
      targetX = e.clientX;
      targetY = e.clientY;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;

      if (!drag.moved && Math.hypot(dx, dy) > 6) {
        drag.moved = true;
        const srcTile = state.board[drag.srcIdx];
        if (!srcTile) { drag.active = false; return; }
        SFX.playPickup();
        ghost.innerHTML = srcTile.kind === 'generator'
          ? ART.renderGenerator(srcTile.chainId)
          : ART.renderItem(srcTile.chainId, srcTile.level);
        ghost.style.transform = `translate3d(${curX - 32}px, ${curY - 38}px, 0) scale(1.12)`;
        ghost.style.display = 'block';
        const srcItemEl = getCellEl(drag.srcIdx)?.querySelector('.tile-item');
        if (srcItemEl) srcItemEl.style.opacity = '0';
        highlightWantingCustomers(srcTile);
        highlightMergePartners(drag.srcIdx);
        if (!ghostRAF) ghostRAF = requestAnimationFrame(updateGhostLoop);
      }
      if (!drag.moved) return;

      if (drag.hoverCell !== -1) {
        getCellEl(drag.hoverCell)?.classList.remove('merge-hover');
        drag.hoverCell = -1;
      }
      const whBtn = document.getElementById('warehouse-dock-btn');
      whBtn.classList.remove('drag-target');
      drag.hoverWarehouse = false;

      const hit = document.elementFromPoint(e.clientX, e.clientY);
      if (!hit) return;
      if (hit.closest('#warehouse-dock-btn')) {
        whBtn.classList.add('drag-target');
        drag.hoverWarehouse = true;
        return;
      }
      const targetCell = hit.closest('.cell');
      if (targetCell) {
        const dstIdx = Number(targetCell.dataset.idx);
        drag.hoverCell = dstIdx;
        if (dstIdx !== drag.srcIdx && canMerge(state.board[drag.srcIdx], state.board[dstIdx])) {
          targetCell.classList.add('merge-hover');
        }
      }
    });

    const finishPointer = (e) => {
      if (!drag.active || e.pointerId !== drag.pointerId) return;
      const srcIdx = drag.srcIdx;
      const wasMoved = drag.moved;
      const wasAlreadySelected = drag.prevSelected === srcIdx;
      drag.active = false;
      drag.moved = false;
      if (ghostRAF) { cancelAnimationFrame(ghostRAF); ghostRAF = null; }
      ghost.style.display = 'none';
      clearWantingCustomers();
      clearMergePartners();
      document.getElementById('warehouse-dock-btn').classList.remove('drag-target');
      if (drag.hoverCell !== -1) getCellEl(drag.hoverCell)?.classList.remove('merge-hover');

      const srcItemEl = getCellEl(srcIdx)?.querySelector('.tile-item');
      if (srcItemEl) srcItemEl.style.opacity = '1';

      const srcTile = state.board[srcIdx];
      if (e.type==='pointercancel' || !srcTile) { renderAll(); return; }

      if (!wasMoved) {
        selectedIdx = srcIdx;
        if(srcTile.kind==='item')$('speech').replaceChildren();
        if (srcTile.kind === 'generator') {
          tapGenerator(srcIdx);
        } else {

          // 灵动交互：如果该棋子已被选中，再次轻点直接把棋盘上的同级伙伴磁吸飞过来极速合成！
          if (wasAlreadySelected && srcTile.level < cap(srcTile.chainId)) {
            const partnerIdx = state.board.findIndex((t, idx) => idx !== srcIdx && t && !t.inFlight && canMerge(t, srcTile));
            if (partnerIdx !== -1) {
              const pTile = state.board[partnerIdx];
              const pEl = getCellEl(partnerIdx);
              const targetEl = getCellEl(srcIdx);
              // Resolve once per gesture. Later taps see the new level immediately.
              SFX.playPickup();
              animateFlySVG(pEl, targetEl, ART.renderItem(pTile.chainId, pTile.level), 140, null, 26);
              performMerge(partnerIdx, srcIdx);
              return;
            }
          }
          SFX.playTap();
          renderAll();
          const tappedEl = getCellEl(srcIdx)?.querySelector('.tile-item');
          if (tappedEl) {
            tappedEl.classList.remove('tap-select-bounce');
            void tappedEl.offsetWidth;
            tappedEl.classList.add('tap-select-bounce');
          }
        }
        return;
      }

      const releasePt = { x: curX, y: curY - 6, w: 56, h: 56 };
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      if (hit && hit.closest('#warehouse-dock-btn')) {
        storeToWarehouse(srcIdx);
        return;
      }
      const hitOrder = hit && hit.closest('.order-card.ready');
      if (hitOrder) {
        serveOrder(Number(hitOrder.dataset.orderIdx), false);
        return;
      }
      const targetCell = hit && hit.closest('.cell');
      if (targetCell) {
        const dstIdx = Number(targetCell.dataset.idx);
        if (dstIdx !== srcIdx) {
          const dstTile = state.board[dstIdx];
          const dstEl = getCellEl(dstIdx);
          const srcEl = getCellEl(srcIdx);
          const renderSprite = (t) => t.kind === 'generator' ? ART.renderGenerator(t.chainId) : ART.renderItem(t.chainId, t.level);

          if (!dstTile) {
            // 丝滑磁吸落入空格，不再0帧生硬瞬移！
            srcTile.inFlight = true;
            state.board[dstIdx] = srcTile;
            state.board[srcIdx] = null;
            selectedIdx = dstIdx;
            SFX.playDrop();
            saveState();
            renderAll();
            animateFlySVG(releasePt, dstEl, renderSprite(srcTile), 115, () => {
              srcTile.inFlight = false;
              srcTile.justLanded = true;
              renderAll();
            }, 8);
            return;
          } else if (canMerge(srcTile, dstTile)) {
            performMerge(srcIdx, dstIdx);
            return;
          } else if (dstTile.kind!=='crack'&&!dstTile.inFlight) {
            // 双棋子丝滑交叉换位滑行！
            srcTile.inFlight = true;
            dstTile.inFlight = true;
            state.board[dstIdx] = srcTile;
            state.board[srcIdx] = dstTile;
            selectedIdx = dstIdx;
            SFX.playDrop();
            saveState();
            renderAll();
            animateFlySVG(releasePt, dstEl, renderSprite(srcTile), 125, () => {
              srcTile.inFlight = false;
              srcTile.justLanded = true;
              renderAll();
            }, 8);
            animateFlySVG(dstEl, srcEl, renderSprite(dstTile), 175, () => {
              dstTile.inFlight = false;
              dstTile.justLanded = true;
              renderAll();
            }, 22);
            return;
          }
        } else {
          // 拖回原格也丝滑回弹归位
          srcTile.inFlight = true;
          renderAll();
          const srcEl = getCellEl(srcIdx);
          const html = srcTile.kind === 'generator' ? ART.renderGenerator(srcTile.chainId) : ART.renderItem(srcTile.chainId, srcTile.level);
          animateFlySVG(releasePt, srcEl, html, 110, () => {
            srcTile.inFlight = false;
            srcTile.justLanded = true;
            renderAll();
          }, 6);
          return;
        }
      }
      renderAll();
    };

    frame.addEventListener('pointerup', finishPointer);
    frame.addEventListener('pointercancel', finishPointer);
  }

  // ==================== 弹窗面板 ====================
  let closeLotteryView;
  function closeAllModals() {
    stopExploring?.();
    document.querySelectorAll('.delivery-fx').forEach(el=>el.getAnimations().forEach(a=>a.cancel()));
    closeLotteryView?.();
    closeLotteryView = null;
    document.querySelectorAll('.modal-mask,.scene-page').forEach(m=>m.classList.remove('open'));
    document.querySelector('.info-card').classList.remove('show');
    $('toast-box').replaceChildren();
    markScene(0);
    requestAnimationFrame(fitBoardToStage);
    if (window.MINIGAMES) window.MINIGAMES.stopActive();
    if($('shop-modal-body'))$('shop-modal-body').replaceChildren();
  }

  function openWarehouseModal() {
    SFX.playTap();
    renderWarehouseModal();
    document.getElementById('modal-warehouse').classList.add('open');
  }

  function renderWarehouseModal() {
    const body = document.getElementById('warehouse-modal-body');
    const nextCost = GAME_DATA.getWarehouseExpandCost(state.warehouseSlots,talent('wh_discount'));
    let slotsHtml = '';
    for (let i = 0; i < state.warehouseSlots; i++) {
      const it = state.warehouse[i];
      if (it) {
        const itemName = GAME_DATA.CHAINS[it.chainId].items[it.level - 1].name;
        slotsHtml += `
          <div class="wh-slot occupied" data-wh-idx="${i}">
            <div style="width:52px;height:52px">${ART.renderItem(it.chainId, it.level)}</div>
            <div style="font-size:9.5px;font-weight:800;color:#3e2723;text-align:center;line-height:1.1">Lv.${it.level} ${itemName}</div>
          </div>
        `;
      } else {
        slotsHtml += `<div class="wh-slot"><span style="font-size:11px;color:#9e886b;font-weight:800">空位</span></div>`;
      }
    }
    slotsHtml += `
      <div class="wh-slot locked-expand" id="btn-wh-expand">
        <div style="font-size:18px;font-weight:900;color:#6d3800">＋新格</div>
        <div style="font-size:11px;font-weight:900;color:#bf360c;margin-top:2px">${nextCost} 金币</div>
      </div>
    `;

    body.innerHTML = `
      <div style="font-size:12px;color:#5d4037;margin-bottom:10px;font-weight:700">
        拖入仓库，轻点取出
      </div>
      <div class="warehouse-grid">${slotsHtml}</div>
    `;
    body.querySelectorAll('[data-wh-idx]').forEach((el) => {
      el.onclick = () => retrieveFromWarehouse(Number(el.dataset.whIdx));
    });
    document.getElementById('btn-wh-expand').onclick = () => expandWarehouseSlot();
  }

  function openDiamondShopModal(){ page('道具') }
  function openWorkshopModal(){ page('工坊') }
  function renderWorkshopModal(){refreshPage()}
  function renderDiamondShopModal(){refreshPage()}
  function openCodexModal(initialChain = 'shell') {
    SFX.playTap();
    renderCodexModal(initialChain);
    closeAllModals();enterScene('codex',4);
  }

  function renderCodexModal(activeChain) {
    const body = document.getElementById('codex-modal-body');
    const tabs = GAME_DATA.CHAIN_ORDER.map((cid) => {
      const ch = GAME_DATA.CHAINS[cid];
      return `<button class="codex-tab ${cid === activeChain ? 'active' : ''}" data-codex-tab="${cid}">${pic("gen_"+cid)}<span>${ch.name}</span></button>`;
    }).join('');

    const disc = state.discovered[activeChain] || [];
    const ch = GAME_DATA.CHAINS[activeChain];
    const grid = ch.items.map((it) => {
      const isUnlocked = disc.includes(it.level);
      return `
        <div class="codex-cell ${isUnlocked ? '' : 'locked'}">
          <div class="c-img">${ART.renderItem(activeChain, it.level)}</div>
          <div class="c-name">Lv.${it.level}<br/>${isUnlocked ? it.name : '???'}</div>
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <div class="codex-tabs">${tabs}</div>
      <div style="display:flex;align-items:center;gap:8px;background:#fff;padding:8px 10px;border-radius:12px;border:1.5px solid #e0cfa9;margin-bottom:10px">
        <div style="width:46px;height:46px;flex-shrink:0">${ART.renderGenerator(activeChain)}</div>
        <div style="font-size:12px;color:#4e342e">
          <b>产出源头：${ch.generator.name}</b><br/>
          已点亮图鉴：<b>${disc.length} / 12</b>（首次发现 4 级得 1 经验，5 级起得金币，9 级起另得红钻）
        </div>
      </div>
      <div class="codex-grid">${grid}</div>
    `;
    requestAnimationFrame(()=>{const active=body.querySelector('.codex-tab.active');if(active)active.parentElement.scrollLeft=active.offsetLeft-(active.parentElement.clientWidth-active.offsetWidth)/2});
    body.querySelectorAll('[data-codex-tab]').forEach((b) => {
      b.onclick = () => renderCodexModal(b.dataset.codexTab);
    });
  }

  let ticketApi;
  function openTickets(){
    closeAllModals();
    enterScene('lottery',3);
    closeLotteryView=Lottery.render($('lottery-body'),ticketApi);
  }
  function openArcadeModal() {
    SFX.playTap();
    closeAllModals(); enterScene('arcade',3);
    if (window.MINIGAMES) {
      window.MINIGAMES.renderLobby(state.miniLevels);
    }
  }

  function mountShellArt() {
    const scene = document.getElementById('cafe-header-scene');
    applyShopView();
    // 注入7颗灵动飘浮的海滨咖啡馆暖光萤火微尘
    for (let i = 0; i < 7; i++) {
      const m = document.createElement('div');
      m.className = 'cafe-mote';
      const sz = 6 + (i % 4) * 3;
      m.style.width = `${sz}px`;
      m.style.height = `${sz}px`;
      m.style.left = `${10 + i * 13}%`;
      m.style.top = `${18 + (i % 3) * 22}%`;
      m.style.animationDelay = `${-i * 0.9}s`;
      m.style.animationDuration = `${4.5 + (i % 3) * 1.4}s`;
      scene.appendChild(m);
    }
    document.getElementById('top-bolt-icon').innerHTML = ART.renderUI('ui_bolt');
    document.getElementById('top-coin-icon').innerHTML = ART.renderUI('ui_coin');
    document.getElementById('top-gem-icon').innerHTML = ART.renderUI('ui_gem');
    $('dock-fridge-icon').innerHTML=pic('hud1');

    $('lv-crest-btn').style.backgroundImage='url("'+SPRITES.hud0+'")';
  }

  // 餐厅暖光环境萤火微粒 & 顾客偶发闲聊气泡，让画面充满生命力
  function startAmbientLifeLoop() {
    setInterval(() => {
      if (document.hidden || document.querySelector('.modal-mask.open,.scene-page.open')) return;
      // 偶尔让一位在等餐的客人冒一句可爱台词
      if (state.night || state.awaitOpening) return;
      if (Math.random() < 0.45) {
        const slot = Math.floor(Math.random() * 3);
        if (!servingLocks[slot] && state.orders[slot]) {
          const card = document.getElementById('customer-bar')?.children[slot];
          if (card && !$('speech').textContent) {
            const cfg = getCustomerCfg(state.orders[slot].customerId);
            const isReady = card.classList.contains('ready');
            const order=state.orders[slot];
            const line=!isReady && orderUrgency(order)!=='normal' ? errandLine(order) : null;
            showCustomerSpeech(slot, line || pickLine(isReady ? cfg.readySay : cfg.hello), false, 2200);
          }
        }
      }
    }, 6500);
  }

  function fitBoardToStage() {
    const stage = document.querySelector('.board-stage');
    const frame = document.getElementById('board-frame');
    if (!stage || !frame) return;
    if (!stage.clientHeight || !stage.clientWidth) return;
    const columns = stage.clientWidth / stage.clientHeight > 1 ? 9 : 7;
    frame.style.setProperty('--columns', columns);
    frame.style.setProperty('--rows',TOTAL_CELLS/columns);
    // Column flow transposes the same 63 cells, preserving neighbours and saved IDs.
    frame.style.gridAutoFlow=columns===COLS?'row':'column';
  }

  function init() {
    loadState(); setupIsland(); bindShift();
    ticketApi=TicketModule.create({state,saveState,renderAll,pickLine});

    mountShellArt();sceneLife($('cafe-header-scene'));
    bindBoardPointerEvents();
    if(window.ResizeObserver) new ResizeObserver(fitBoardToStage).observe(document.querySelector('.board-stage'));
    fitBoardToStage();
    requestAnimationFrame(fitBoardToStage);
    window.addEventListener('resize', fitBoardToStage);
    window.addEventListener('orientationchange', () => setTimeout(fitBoardToStage, 120));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', fitBoardToStage);

    window.addEventListener('pointerdown', () => SFX.unlock(), { passive: true });

    document.getElementById('pill-stamina').onclick = () => openArcadeModal();
    document.getElementById('pill-diamond').onclick = () => page('道具','合成');
    document.getElementById('pill-coin').onclick = () => openWorkshopModal();
    const info=document.querySelector('.info-card');
    $('inspect').onclick=()=>info.classList.toggle('show');
    if ($('tidy-board')) $('tidy-board').onclick = tidyBoard;
    document.addEventListener('pointerdown',e=>{if(!e.target.closest('.info-card,#inspect'))info.classList.remove('show')});
    $('shop-rating').onclick=()=>page('评分');
    $('lv-crest-btn').onclick=()=>openRoute();
    $('route-open').onclick=()=>openRoute();
    $('manifest-open').onclick=()=>openManifest();
    document.getElementById('warehouse-dock-btn').onclick = () => openWarehouseModal();

    document.getElementById('btn-mult').onclick = () => {
      const cycle = [1,2,4,8].filter((v,i)=>state.playerLv>=[1,2,4,7][i]); if(cycle.length===1)return showToast("升到 2 级开启双倍产出");
      const next = cycle[(cycle.indexOf(state.multiplier) + 1) % cycle.length];
      state.multiplier = next;
      SFX.playTap();
      const desc = next===8?4:next===4?3:next===2?2:1;
      showToast(`${next} 体力　出 ${desc} 级货`);
      saveState();
      renderAll();
    };


    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.onclick = () => {
        SFX.playTap();
        if(btn.closest('#modal-lottery'))openArcadeModal();
        else if(btn.closest('#modal-codex'))page('背包');
        else if(state.night && current==='手记' && btn.closest('#modal-shop')) returnHome();
        else closeAllModals();
      };
    });

    renderAll();
    if(state.night)returnHome();
    else if(!state.harbor.introduced && !blocked)openRoute(true);
    if (state.marketReceipt && !state.marketReceipt.notified) {
      const note=state.marketReceipt;
      showToast('旧存档已更新 · 合并 '+note.moved+' 件道具，返还 '+note.refund+' 颗红钻');
      note.notified=true;
      saveState();
    }
    startAmbientLifeLoop();
    // 进店第一秒首位客人热情打招呼！
    setTimeout(() => {
      if (!state.night&&!state.awaitOpening&&state.ordersDone>0&&state.orders[0]&&!document.querySelector(".modal-mask.open,.scene-page.open")) {
        showCustomerSpeech(0, pickLine(getCustomerCfg(state.orders[0].customerId).hello), false, 2600);
      }
    }, 500);
  }

  return {
    sceneLife,
    init,
    recordStat:(key,value)=>{if(value>(state.records[key]||0)){state.records[key]=value;saveState()}},
    celebrateJackpot:()=>celebrate(),grantStaminaFromMinigame, arcadePayout, flightCoins,
    energy:()=>state.stamina,readySupplies,openSupply,
    restSeconds:()=>120-talent('shortbreak'),openPoker, pokerLabel:()=>state.table?'继续牌局':'德州扑克',openTickets, ticketLabel:()=>state.ticketRound?'继续开奖':state.tickets+' 张可用',
    bestScore:key=>state.records[key]||0,
    gameUnlocked:key=>!!state.gamesOpen?.includes(key),
    unlockGame(key,lv,cost){
      if(state.playerLv<lv)return showToast('小店升到 '+lv+' 级就能解锁');
      if(state.gamesOpen?.includes(key))return;
      pay(cost,0,()=>{(state.gamesOpen??=[]).push(key);saveState();renderAll();showToast('已解锁')});
    },
    getMiniLevels: () => state.miniLevels,
    showAchievements:()=>page('成就','游乐场'),
    showToast,
    closeAllModals
  };
})();
