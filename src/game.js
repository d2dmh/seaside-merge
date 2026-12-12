// 海滨假日集市 - 全动态鲜活角色动画 + 7×9核心合成棋盘 + 严密数值平衡引擎
window.GAME = (function () {
  const SAVE_KEY = 'seaside_merge_holiday_v3';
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
    return GAME_DATA.CUSTOMERS.find((c) => c.id === custId) || GAME_DATA.CUSTOMERS[0];
  }

  function createInitialState() {
    const board = new Array(TOTAL_CELLS).fill(null);
    board[0] = { uid: nextUid(), kind: 'generator', chainId: 'shell', level: 1 };
    board[8] = { uid: nextUid(), kind: 'item', chainId: 'shell', level: 1 };
    board[9] = { uid: nextUid(), kind: 'item', chainId: 'shell', level: 1 };
    board[15] = { uid: nextUid(), kind: 'item', chainId: 'shell', level: 2 };
    board[16] = { uid: nextUid(), kind: 'item', chainId: 'shell', level: 3 };

    const s = {
      stamina: 45,
      coins: 40,
      diamonds: 2,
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
      tickets: 0,
      ticketRound: null,
      miniLevels: { bubble: 1, water: 1, flight: 1 }
    };
    for (let slot = 0; slot < 3; slot++) {
      s.orders.push(generateOrder(s, slot));
    }
    return s;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.board) && parsed.board.length === TOTAL_CELLS) {
          state = Object.assign(createInitialState(), parsed);
          if (parsed.tickets === undefined) state.tickets = Math.min(3, Math.floor(state.ordersDone / 3));
          state.board.forEach((t) => {
            if (t) { t.inFlight = false; t.justLanded = false; t.justMerged = false; t.justSpawned = false; }
          });
          return;
        }
      }
    } catch (_) {}
    state = createInitialState();
  }

  function saveState() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  // ==================== 严密平衡的订单梯度生成器 ====================
  function generateOrder(st, slotRole = 0, forceChain = null) {
    const unlocked = st.unlockedChains;
    const usedCustIds = (st.orders || []).map((o) => o && o.customerId);
    const pool = GAME_DATA.CUSTOMERS.filter((c) => !usedCustIds.includes(c.id));
    const cust = (pool.length ? pool : GAME_DATA.CUSTOMERS)[Math.floor(Math.random() * (pool.length || GAME_DATA.CUSTOMERS.length))];

    if (st.ordersDone === 0 && slotRole === 0) {
      return {
        id: nextUid(),
        slotRole: 0,
        customerId: 'raccoon',
        reqs: [{ chainId: 'shell', level: 3 }],
        coins: 22,
        diamonds: 0
      };
    }

    // 新解锁生成器首单迎宾福利：直接点一个轻松的 Lv.3~4 新品体验！
    if (forceChain) {
      const lv = 3;
      const cIdx = GAME_DATA.CHAINS[forceChain].index;
      return {
        id: nextUid(),
        slotRole,
        customerId: cust.id,
        reqs: [{ chainId: forceChain, level: lv }],
        coins: GAME_DATA.getOrderItemValue(lv, cIdx) + 6,
        diamonds: 0
      };
    }

    // 三槽明确分工 + 循序渐进难度爬升：
    // 槽0：永远保持 Lv.2~4 爽快短单（快速清盘与正反馈）
    // 槽1：主力中单，每6单才提升1级上限（最高 Lv.7）
    // 槽2：高赏挑战单，循序渐进开放至 Lv.8~10；出现过 Lv.9/10 大单后必给3单喘息期！
    let minLv = 2, maxLv = 4, twoItemsProb = 0.25;
    if (slotRole === 1) {
      minLv = 3;
      maxLv = Math.min(7, 4 + Math.floor(st.ordersDone / 6));
      twoItemsProb = 0.45;
    } else if (slotRole === 2) {
      if ((st.bossOrderCooldown || 0) > 0) {
        st.bossOrderCooldown -= 1;
        minLv = 4;
        maxLv = Math.min(7, 5 + Math.floor(st.ordersDone / 8));
        twoItemsProb = 0.4;
      } else {
        minLv = Math.min(7, 4 + Math.floor(st.ordersDone / 8));
        maxLv = Math.min(10, 5 + Math.floor(st.ordersDone / 7));
        twoItemsProb = 0.38;
      }
    }

    const firstLv = minLv + Math.floor(Math.random() * (maxLv - minLv + 1));
    // 铁律：一旦要 Lv.9 或 Lv.10 高阶大件，绝不同时要第2件，且触发后续3单喘息保护！
    let count = (firstLv >= 9) ? 1 : (Math.random() < twoItemsProb ? 2 : 1);
    if (firstLv >= 9) {
      st.bossOrderCooldown = 3;
    }

    // 优先分散不同合成线，让已解锁的多台生成器都有用武之地
    const existingChains = (st.orders || []).flatMap((o) => o ? o.reqs.map((r) => r.chainId) : []);
    const underUsed = unlocked.filter((cid) => !existingChains.includes(cid));

    const reqs = [];
    for (let i = 0; i < count; i++) {
      const pickPool = (i === 0 && underUsed.length > 0) ? underUsed : unlocked;
      const chainId = pickPool[Math.floor(Math.random() * pickPool.length)];
      const lv = i === 0 ? firstLv : Math.max(2, Math.min(firstLv - 1, 2 + Math.floor(Math.random() * 4)));
      reqs.push({ chainId, level: Math.max(2, Math.min(10, lv)) });
    }

    let coins = 0;
    let diamonds = 0;
    reqs.forEach((r) => {
      const cIdx = GAME_DATA.CHAINS[r.chainId].index;
      coins += GAME_DATA.getOrderItemValue(r.level, cIdx);
      if (r.level === 10) diamonds += 3;
      else if (r.level === 9) diamonds += 2;
      else if (r.level === 8) diamonds += 1;
      else if (r.level === 7 && Math.random() < 0.35) diamonds += 1;
    });
    if (reqs.length === 2) coins = Math.round(coins * 1.12);

    return {
      id: nextUid(),
      slotRole,
      customerId: cust.id,
      reqs,
      coins,
      diamonds
    };
  }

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
      state.discovered[chainId].sort((a, b) => a - b);
      const bonusTable = { 5: 12, 6: 20, 7: 35, 8: 60, 9: 100, 10: 180 };
      const bonus = bonusTable[level] || 0;
      if (bonus > 0) {
        state.coins += bonus;
        const gemGift = level === 10 ? 2 : level === 9 ? 1 : 0;
        state.diamonds += gemGift;
        const itemName = GAME_DATA.CHAINS[chainId].items[level - 1].name;
        showToast(`✨ 图鉴新解锁：Lv.${level} ${itemName}！奖 +${bonus}金币${gemGift ? ` & +${gemGift}钻石` : ''}`);
        if (anchorEl) spawnFloatingText(anchorEl, `新图鉴 +${bonus}`, '#ffd54f');
      }
    }
  }

  function addXp(amount) {
    state.xp += amount;
    const need = 30 + (state.playerLv - 1) * 24;
    if (state.xp >= need) {
      state.xp -= need;
      state.playerLv += 1;
      state.stamina += 16;
      state.diamonds += 1;
      SFX.playWinStage();
      showToast(`🎉 升至 ${state.playerLv} 级！获赠 +16 体力 & +1 钻石！`);
      pulsePill('pill-stamina');
      pulsePill('pill-diamond');
    }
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
      showToast('棋盘满啦！快合成、拖入左下角保鲜柜或卖出物品吧～');
      return;
    }

    let mult = state.multiplier;
    if (state.stamina <= 0) {
      SFX.playError();
      pulsePill('arcade-dock-btn');
      showToast('体力用完啦！玩一局益智小游戏立刻赚满体力！', {
        btnText: '去赚体力',
        onClick: () => openArcadeModal()
      });
      return;
    }
    if (state.stamina < mult) {
      mult = state.stamina >= 2 ? 2 : 1;
      state.multiplier = mult;
      showToast(`剩余体力不足高倍，已自动切换为 ×${mult}`);
    }

    state.stamina -= mult;
    let baseLv = mult === 4 ? 3 : mult === 2 ? 2 : 1;
    let critJump = 0;

    // 平衡后的健康暴击率：1星5% -> 2星10% -> 3星16%；狂暴卡期间 42% (其中8%跳2级)
    const genLv = state.genLevels[gen.chainId] || 1;
    const critTable = [0, 0.05, 0.10, 0.16];
    let critChance = critTable[genLv] || 0.05;
    if (state.frenzyCharges > 0) {
      state.frenzyCharges -= 1;
      if (Math.random() < 0.42) {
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
      a.chainId === b.chainId && a.level === b.level && a.level < 10;
  }

  function performMerge(srcIdx, dstIdx) {
    const a = state.board[srcIdx];
    const b = state.board[dstIdx];
    if (!canMerge(a, b)) return;

    const newLv = b.level + 1;
    state.board[srcIdx] = null;
    state.board[dstIdx] = {
      uid: nextUid(),
      kind: 'item',
      chainId: b.chainId,
      level: newLv,
      justMerged: true
    };
    selectedIdx = dstIdx;

    const combo = SFX.playMerge(newLv);
    const dstEl = getCellEl(dstIdx);
    spawnShockwave(dstEl);
    spawnBurstParticles(dstEl, newLv >= 8 ? '#ffd54f' : GAME_DATA.CHAINS[b.chainId].badgeColor, newLv === 10 ? 26 : 14);

    if (newLv === 10) {
      spawnFloatingText(dstEl, '10级满级传说!', '#ffd54f');
    } else if (combo >= 3) {
      spawnFloatingText(dstEl, `连击 ×${combo}!`, '#fff59d');
    } else if (newLv >= 6) {
      spawnFloatingText(dstEl, `Lv.${newLv} 完美合成!`, '#ffe082');
    }

    markDiscovered(b.chainId, newLv, dstEl);
    addXp(Math.max(1, Math.floor(newLv * 1.3)));
    saveState();
    renderAll();
  }

  // ==================== 顾客气泡对话与完整“收货欢呼 -> 说话冒爱心 -> 转身走开 -> 新客进店”剧场动画 ====================
  function showCustomerSpeech(slotIdx, text, isLove = false, duration = 2300) {
    const bar = document.getElementById('customer-bar');
    const card = bar && bar.children[slotIdx];
    if (!card) return;
    const old = card.querySelector('.cust-speech');
    if (old) old.remove();

    const bubble = document.createElement('div');
    bubble.className = `cust-speech${isLove ? ' love-bubble' : ''}`;
    bubble.textContent = text;
    card.appendChild(bubble);

    clearTimeout(speechTimers[slotIdx]);
    speechTimers[slotIdx] = setTimeout(() => {
      if (bubble.parentNode) bubble.remove();
    }, duration);
  }

  function spawnCustomerHearts(anchorEl) {
    if (!anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const layer = document.getElementById('fx-layer');
    const symbols = ['❤️', '✨', '💖', '⭐', '🥰'];
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        const h = document.createElement('div');
        h.textContent = symbols[i % symbols.length];
        h.style.position = 'fixed';
        h.style.fontSize = `${14 + (i % 3) * 3}px`;
        h.style.left = `${rect.left + rect.width * (0.2 + Math.random() * 0.55)}px`;
        h.style.top = `${rect.top + 22}px`;
        h.style.zIndex = '1155';
        layer.appendChild(h);
        h.animate([
          { transform: 'translate(-50%, 0) scale(0.5)', opacity: 0 },
          { transform: 'translate(-50%, -18px) scale(1.15)', opacity: 1, offset: 0.3 },
          { transform: `translate(calc(-50% + ${(Math.random() - 0.5) * 26}px), -48px) scale(0.85)`, opacity: 0 }
        ], { duration: 780, easing: 'ease-out' });
        setTimeout(() => h.remove(), 800);
      }, i * 85);
    }
  }

  function serveOrder(orderIdx, isRoyalBellFree = false) {
    if (servingLocks[orderIdx]) return;
    const ord = state.orders[orderIdx];
    if (!ord) return;

    const { orderStatuses } = computeOrderMatches();
    const status = orderStatuses[orderIdx];
    if (!isRoyalBellFree && (!status || !status.allMet)) {
      SFX.playError();
      showToast('还没有凑齐这位顾客需要的物品哦～');
      return;
    }

    servingLocks[orderIdx] = true;
    const bar = document.getElementById('customer-bar');
    const cardEl = bar.children[orderIdx];
    const custCfg = getCustomerCfg(ord.customerId);

    // 1. 棋盘物品飞入顾客托盘
    if (!isRoyalBellFree) {
      status.reqMatches.forEach((cellIdx, i) => {
        const tile = state.board[cellIdx];
        if (tile) {
          const fromEl = getCellEl(cellIdx);
          animateFlySVG(fromEl, cardEl, ART.renderItem(tile.chainId, tile.level), 280 + i * 60);
          state.board[cellIdx] = null;
        }
      });
    }

    // 皇冠免单铃给双倍金币，但额外惊喜钻石仅限真实交付物品获得（严防刷钻漏洞）
    const finalCoins = isRoyalBellFree ? ord.coins * 2 : ord.coins;
    const finalGems = isRoyalBellFree ? 0 : ord.diamonds;

    state.coins += finalCoins;
    state.diamonds += finalGems;
    state.ordersDone += 1;
    if (state.ordersDone % 3 === 0 && state.tickets < 3) {
      state.tickets++;
      document.getElementById('btn-lottery').animate([{transform:'scale(.9)'},{transform:'scale(1.18)'},{transform:'scale(1)'}], 600);
      showToast('已服务三位顾客，获得一次购票机会！');
    }
    addXp(10 + ord.reqs.reduce((s, r) => s + r.level * 2, 0));
    state.orders[orderIdx] = generateOrder(state, ord.slotRole ?? orderIdx);
    saveState();

    // 先刷新棋盘与顶栏数值（锁住的这位顾客卡片不重置，安心演完庆祝退场剧场！）
    renderAll();

    // 2. 物品落盘瞬间：顾客开心蹦跳 + 说话感谢 + 冒爱心星星 + 飞金币！
    setTimeout(() => {
      SFX.playOrderBell();
      if (cardEl) {
        cardEl.classList.remove('ready', 'entering');
        cardEl.classList.add('celebrating');
        const btn = cardEl.querySelector('.serve-btn');
        if (btn) btn.remove();
      }
      showCustomerSpeech(orderIdx, pickLine(custCfg.thanks), true, 1050);
      spawnCustomerHearts(cardEl);
      flyCoinsToTop(cardEl, finalCoins);
      if (finalGems > 0) {
        SFX.playDiamond();
        pulsePill('pill-diamond');
        spawnFloatingText(cardEl, `钻石 +${finalGems}`, '#f48fb1');
      }
    }, isRoyalBellFree ? 40 : 250);

    // 3. 顾客心满意足转身小步离开吧台
    setTimeout(() => {
      if (cardEl) {
        cardEl.classList.remove('celebrating');
        cardEl.classList.add('leaving');
      }
    }, 1050);

    // 4. 下一位新顾客迈着小碎步走过来放托盘并打招呼！
    setTimeout(() => {
      prevReadyFlags[orderIdx] = false;
      servingLocks[orderIdx] = false;
      saveState();
      renderAll();
      const newCust = getCustomerCfg(state.orders[orderIdx].customerId);
      SFX.playPickup();
      showCustomerSpeech(orderIdx, pickLine(newCust.hello), false, 2300);
    }, 1560);
  }

  function sellSelected() {
    const tile = state.board[selectedIdx];
    if (!tile) return;
    if (tile.kind === 'generator') {
      SFX.playError();
      showToast('生成器是珍贵母体，不能卖出哦！');
      return;
    }
    const price = GAME_DATA.getSellPrice(tile.level);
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
      showToast('金币已花掉，无法撤回啦');
      return;
    }
    let target = !state.board[lastSoldBackup.cellIdx] ? lastSoldBackup.cellIdx : findNearestEmptyCell(lastSoldBackup.cellIdx);
    if (target === -1) {
      showToast('棋盘没有空位放回物品啦');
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
      showToast('生成器常驻棋盘随时点击产出，无需放仓库哦～');
      return;
    }
    if (state.warehouse.length >= state.warehouseSlots) {
      SFX.playError();
      showToast('仓库已满！可花金币解锁更多仓库格～', {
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
    state.warehouse.push({ chainId: tile.chainId, level: tile.level });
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
      showToast('棋盘已满，请先腾出一个空格再取出！');
      return;
    }
    state.warehouse.splice(whIndex, 1);
    state.board[emptyIdx] = {
      uid: nextUid(),
      kind: 'item',
      chainId: item.chainId,
      level: item.level,
      justSpawned: true
    };
    selectedIdx = emptyIdx;
    SFX.playSpawn(1);
    saveState();
    renderWarehouseModal();
    renderAll();
  }

  function expandWarehouseSlot() {
    const cost = GAME_DATA.getWarehouseExpandCost(state.warehouseSlots);
    if (state.coins < cost) {
      SFX.playError();
      showToast(`金币还差 ${cost - state.coins} 枚，完成几个顾客订单就够啦！`);
      return;
    }
    state.coins -= cost;
    state.warehouseSlots += 1;
    SFX.playOrderBell();
    showToast(`保鲜仓库扩容成功！当前拥有 ${state.warehouseSlots} 个槽位！`);
    saveState();
    renderWarehouseModal();
    renderAll();
  }

  function unlockNewGenerator(chainId) {
    const cfg = GAME_DATA.CHAINS[chainId].generator;
    if (state.unlockedChains.includes(chainId)) return;
    if (state.coins < cfg.unlockCost) {
      SFX.playError();
      showToast(`金币还差 ${cfg.unlockCost - state.coins} 枚哦～`);
      return;
    }
    const emptyIdx = findNearestEmptyCell(0);
    if (emptyIdx === -1) {
      SFX.playError();
      showToast('请先在棋盘上腾出 1 个空格来放置新生成器！');
      return;
    }
    state.coins -= cfg.unlockCost;
    state.unlockedChains.push(chainId);
    state.genLevels[chainId] = 1;
    state.board[emptyIdx] = {
      uid: nextUid(),
      kind: 'generator',
      chainId,
      level: 1,
      justMerged: true
    };
    // 贴心平衡：解锁新生成器时，若0号快单槽未锁定，立刻来一位想尝鲜新系列Lv.3的顾客！
    if (!servingLocks[0]) {
      state.orders[0] = generateOrder(state, 0, chainId);
    }
    selectedIdx = emptyIdx;
    SFX.playWinStage();
    closeAllModals();
    const cellEl = getCellEl(emptyIdx);
    spawnShockwave(cellEl);
    spawnBurstParticles(cellEl, '#ffd54f', 22);
    spawnFloatingText(cellEl, `新解锁 ${cfg.name}!`, '#ffd54f');
    showToast(`🎉 新生成器【${cfg.name}】已上盘！已有客人慕名来点单啦！`);
    saveState();
    renderAll();
  }

  function upgradeGenerator(chainId) {
    const curLv = state.genLevels[chainId] || 1;
    if (curLv >= 3) return;
    const cost = Math.round(GAME_DATA.CHAINS[chainId].generator.upgradeBaseCost * curLv);
    if (state.coins < cost) {
      SFX.playError();
      showToast(`金币不足，还需要 ${cost - state.coins} 金币`);
      return;
    }
    state.coins -= cost;
    state.genLevels[chainId] = curLv + 1;
    state.board.forEach((t) => {
      if (t && t.kind === 'generator' && t.chainId === chainId) t.level = curLv + 1;
    });
    SFX.playCritSpawn();
    showToast(`【${GAME_DATA.CHAINS[chainId].generator.name}】升至 ${curLv + 1} 星！跳级暴击率提升！`);
    saveState();
    renderWorkshopModal();
    renderAll();
  }

  function exchangeCoinsForDiamonds(gemCount) {
    const cost = gemCount * GAME_DATA.COIN_PER_DIAMOND;
    if (state.coins < cost) {
      SFX.playError();
      showToast(`兑换 ${gemCount} 颗钻石需要 ${cost} 金币哦～`);
      return;
    }
    state.coins -= cost;
    state.diamonds += gemCount;
    SFX.playDiamond();
    pulsePill('pill-diamond');
    showToast(`成功用 ${cost} 金币兑换了 ${gemCount} 颗钻石！`);
    saveState();
    renderDiamondShopModal();
    renderAll();
  }

  function buyDiamondProp(propId) {
    const item = GAME_DATA.DIAMOND_SHOP_ITEMS.find((p) => p.id === propId);
    if (!item) return;
    if (state.diamonds < item.cost) {
      SFX.playError();
      showToast('钻石不足！可在上方用 100 金币兑换 1 钻石～');
      return;
    }
    state.diamonds -= item.cost;

    if (propId === 'frenzy_card') {
      state.multiplier = 4;
      state.frenzyCharges += 20;
      SFX.playPropMagic('frenzy_card');
      closeAllModals();
      showToast('狂暴暴击卡已激活！开启 ×4 极速产出 + 20次高概率跳级暴击！');
      saveState();
      renderAll();
      return;
    }

    state.propsBag[propId] = (state.propsBag[propId] || 0) + 1;
    SFX.playDiamond();
    closeAllModals();
    activatePropTargeting(propId);
    saveState();
    renderAll();
  }

  function activatePropTargeting(propId) {
    if ((state.propsBag[propId] || 0) <= 0) return;
    if (propId === 'frenzy_card') {
      state.propsBag[propId] -= 1;
      state.multiplier = 4;
      state.frenzyCharges += 20;
      SFX.playPropMagic('frenzy_card');
      showToast('狂暴暴击状态启动！快点击生成器爽快产出！');
      saveState();
      renderAll();
      return;
    }
    activeProp = propId;
    SFX.playTap();
    renderAll();
  }

  function isCellValidForProp(tile, propId) {
    if (!tile || tile.kind !== 'item') return false;
    if (propId === 'upgrade_star') return tile.level >= 1 && tile.level <= 9;
    if (propId === 'copy_mirror') return tile.level >= 1 && tile.level <= 9;
    if (propId === 'split_scissors') return tile.level >= 2 && tile.level <= 10;
    return false;
  }

  function applyPropOnCell(cellIdx) {
    const tile = state.board[cellIdx];
    if (!activeProp || !isCellValidForProp(tile, activeProp)) {
      SFX.playError();
      showToast('请点击发光高亮的 1～9 级有效物品使用道具～');
      return;
    }
    const cellEl = getCellEl(cellIdx);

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
        showToast('棋盘需要至少 1 个空格才能放置复制品哦！');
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
        showToast('拆分需要棋盘至少有 1 个空格哦！');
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
    if (activeProp !== 'royal_bell' || (state.propsBag.royal_bell || 0) <= 0) return;
    if (servingLocks[orderIdx]) return;
    state.propsBag.royal_bell -= 1;
    activeProp = null;
    SFX.playPropMagic('royal_bell');
    serveOrder(orderIdx, true);
    showToast('皇冠免单铃生效！订单直接秒杀并获得双倍金币！');
  }

  function grantStaminaFromMinigame(gameKey, earnedStamina, clearedLevel = false) {
    state.stamina += earnedStamina;
    if (clearedLevel) {
      state.miniLevels[gameKey] = (state.miniLevels[gameKey] || 1) + 1;
    }
    SFX.playWinStage();
    pulsePill('pill-stamina');
    saveState();
    renderAll();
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
    spawnFloatingText(fromEl, `+${totalCoins}`, '#ffd54f');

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
        const sx = r1.left + r1.width / 2 + (Math.random() - 0.5) * 44;
        const sy = r1.top + r1.height / 2 + (Math.random() - 0.5) * 24;
        const ex = r2.left + 14;
        const ey = r2.top + 14;
        document.getElementById('fx-layer').appendChild(coin);

        const anim = coin.animate([
          { transform: `translate3d(${sx - 12}px, ${sy - 12}px, 0) scale(0.55)` },
          { transform: `translate3d(${sx + (Math.random() - 0.5) * 36 - 12}px, ${sy + 16 - 12}px, 0) scale(1.16)`, offset: 0.26 },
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
    toastTimer = setTimeout(() => { box.innerHTML = ''; }, 3600);
  }

  // ==================== 无闪烁持续呼吸界面渲染 ====================
  function renderAll() {
    document.getElementById('btn-lottery').textContent = state.ticketRound ? '继续开奖' :
      state.tickets ? '票亭 ×' + state.tickets : '票亭 ' + state.ordersDone % 3 + '/3';
    document.getElementById('ui-lv').textContent = state.playerLv;
    document.getElementById('ui-stamina').textContent = state.stamina;
    document.getElementById('ui-coins').textContent = state.coins;
    document.getElementById('ui-diamonds').textContent = state.diamonds;

    const multBtn = document.getElementById('btn-mult');
    multBtn.className = `mult-btn m${state.multiplier}`;
    multBtn.innerHTML = `<span class="juicy-num">×${state.multiplier}</span>`;

    const arcadeBtn = document.getElementById('arcade-dock-btn');
    arcadeBtn.classList.toggle('low-energy', state.stamina <= 6);

    const gemDot = document.getElementById('shop-red-dot');
    const canExchange = Math.floor(state.coins / GAME_DATA.COIN_PER_DIAMOND);
    gemDot.style.display = canExchange > 0 ? 'flex' : 'none';
    gemDot.textContent = canExchange > 9 ? '9+' : canExchange;

    const nextLockedChain = GAME_DATA.CHAIN_ORDER.find((cid) => !state.unlockedChains.includes(cid));
    const canAffordNextGen = nextLockedChain && state.coins >= GAME_DATA.CHAINS[nextLockedChain].generator.unlockCost;
    const wkDot = document.getElementById('workshop-red-dot');
    if (wkDot) wkDot.style.display = canAffordNextGen ? 'flex' : 'none';

    const banner = document.getElementById('board-banner');
    const boardFrame = document.getElementById('board-frame');
    boardFrame.classList.toggle('frenzy-active', state.frenzyCharges > 0);

    if (activeProp) {
      const pInfo = GAME_DATA.DIAMOND_SHOP_ITEMS.find((p) => p.id === activeProp);
      const hint = activeProp === 'royal_bell' ? '点选上方顾客免单领双倍金币' : `点选发光棋子使用【${pInfo.name}】`;
      banner.style.display = 'flex';
      banner.innerHTML = `<span>✨ ${hint}</span><button id="cancel-prop-btn">收起</button>`;
      document.getElementById('cancel-prop-btn').onclick = () => { activeProp = null; renderAll(); };
    } else if (state.frenzyCharges > 0) {
      banner.style.display = 'flex';
      banner.innerHTML = `<span>⚡ 狂暴暴击中：剩余 ${state.frenzyCharges} 次超高跳级点击！</span>`;
    } else {
      banner.style.display = 'none';
    }

    const { highlightedCells, orderStatuses } = computeOrderMatches();
    renderCustomerOrders(orderStatuses);
    renderBoard(highlightedCells);
    renderBottomInfo(nextLockedChain, canAffordNextGen);
    renderPropQuickBag();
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

      if (isNewOrder) {
        card.dataset.ordId = ord.id;
        card.dataset.orderIdx = idx;
        card.className = `order-card entering${st.allMet ? ' ready' : ''}${isBellTarget ? ' target-highlight' : ''}`;
        card.innerHTML = `
          <div class="cust-stage">
            <div class="cust-avatar" data-chat-idx="${idx}">${ART.renderCustomer(ord.customerId)}</div>
            <div class="reward-stack"></div>
            <div class="serve-btn-holder"></div>
          </div>
          <div class="order-tray"></div>
        `;
        setTimeout(() => card.classList.remove('entering'), 720);

        // 点击客人头像会开心互动说话！
        card.querySelector('.cust-avatar').onclick = (e) => {
          if (activeProp === 'royal_bell') return;
          e.stopPropagation();
          SFX.playPickup();
          const cfg = getCustomerCfg(ord.customerId);
          const pool = st.allMet ? cfg.readySay : cfg.hello;
          showCustomerSpeech(idx, pickLine(pool), false, 2000);
        };
        card.onclick = () => {
          if (activeProp === 'royal_bell') applyRoyalBellOnOrder(idx);
        };
      } else {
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
        <div class="reward-tag"><span class="tag-ico">${coinIco}</span>+${isBellTarget ? ord.coins * 2 : ord.coins}</div>
        ${ord.diamonds > 0 ? `<div class="reward-tag gem-tag"><span class="tag-ico">${gemIco}</span>+${ord.diamonds}</div>` : ''}
      `;

      // 更新上菜按钮（位于客人肩侧下方、托盘正上方，完全不遮挡托盘物品！）
      const btnHolder = card.querySelector('.serve-btn-holder');
      if (isBellTarget) {
        btnHolder.innerHTML = `<button class="serve-btn" data-bell-idx="${idx}">免单双倍!</button>`;
        btnHolder.querySelector('button').onclick = (e) => { e.stopPropagation(); applyRoyalBellOnOrder(idx); };
      } else if (st.allMet) {
        btnHolder.innerHTML = `<button class="serve-btn" data-serve-idx="${idx}">完成上菜!</button>`;
        btnHolder.querySelector('button').onclick = (e) => { e.stopPropagation(); serveOrder(idx, false); };
      } else {
        btnHolder.innerHTML = '';
      }

      // 更新托盘需求槽
      const tray = card.querySelector('.order-tray');
      tray.innerHTML = ord.reqs.map((r, rIdx) => {
        const met = st.reqMatches[rIdx] !== -1;
        return `
          <div class="req-slot ${met ? 'met' : ''}" data-chain="${r.chainId}" data-lv="${r.level}" title="点击查看合成图鉴">
            <span class="req-lv-dot">${r.level}</span>
            <div style="width:34px;height:34px">${ART.renderItem(r.chainId, r.level)}</div>
            ${met ? `<span class="req-check-ico">${checkIco}</span>` : ''}
          </div>
        `;
      }).join('');

      tray.querySelectorAll('.req-slot').forEach((slot) => {
        slot.onclick = (e) => {
          if (activeProp === 'royal_bell') return;
          e.stopPropagation();
          openCodexModal(slot.dataset.chain);
        };
      });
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

      if (!tile) {
        if (cell.dataset.rkey) {
          cell.innerHTML = '';
          cell.dataset.rkey = '';
        }
        continue;
      }

      const rkey = `${tile.uid}_${tile.level}_${isOrderMet ? 1 : 0}_${tile.inFlight ? 1 : 0}`;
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
          ${tile.level === 10 ? `<span class="max-crown-ico">${crownIco}</span>` : ''}
          ${isOrderMet ? `<span class="tile-check-ico">${checkIco}</span>` : ''}
        `;
      }
    }
  }

  function renderBottomInfo(nextLockedChain, canAffordNextGen) {
    document.getElementById('wh-cap-txt').textContent = `${state.warehouse.length}/${state.warehouseSlots}`;

    const tile = state.board[selectedIdx];
    const nameEl = document.getElementById('info-name');
    const descEl = document.getElementById('info-desc');
    const btnsEl = document.getElementById('info-btns');
    const iBtn = document.getElementById('info-codex-btn');

    if (!tile) {
      nameEl.textContent = nextLockedChain
        ? `待解锁：${GAME_DATA.CHAINS[nextLockedChain].generator.name}`
        : '海滨假日集市';
      descEl.textContent = nextLockedChain
        ? `集齐 ${GAME_DATA.CHAINS[nextLockedChain].generator.unlockCost} 金币即可在工坊开启新合成线！`
        : '点选任意棋子查看详情，拖拽两个相同棋子合成升级。';
      iBtn.style.display = 'none';
      btnsEl.innerHTML = `
        <button class="mini-act-btn workshop-btn" id="btn-open-workshop">
          <span>工坊${canAffordNextGen ? '!' : ''}</span>
          <span>新母体</span>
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
      nameEl.textContent = `${chain.generator.name} (${gLv}星母体)`;
      descEl.textContent = `点击耗 ${state.multiplier} 体力产出【${chain.name}】系列棋子。`;
      btnsEl.innerHTML = `
        <button class="mini-act-btn workshop-btn" id="btn-open-workshop">
          <span>工坊</span>
          <span>解锁/升星</span>
        </button>
      `;
      document.getElementById('btn-open-workshop').onclick = () => openWorkshopModal();
    } else {
      const itemCfg = chain.items[tile.level - 1];
      const sellCoins = GAME_DATA.getSellPrice(tile.level);
      nameEl.textContent = `${itemCfg.name} (等级 ${tile.level})`;
      descEl.textContent = tile.level === 10 ? '已达最高等级！可交付高额订单。' : itemCfg.desc;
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

  function renderPropQuickBag() {
    const bar = document.getElementById('prop-quick-bar');
    const entries = GAME_DATA.DIAMOND_SHOP_ITEMS.filter((p) => (state.propsBag[p.id] || 0) > 0);
    bar.innerHTML = entries.map((p) => `
      <div class="prop-pill-btn" data-prop-id="${p.id}" title="${p.name}">
        ${ART.renderProp(p.id)}
        <span class="cnt">×${state.propsBag[p.id]}</span>
      </div>
    `).join('');
    bar.querySelectorAll('.prop-pill-btn').forEach((el) => {
      el.onclick = () => activatePropTargeting(el.dataset.propId);
    });
  }

  function resetIdleMergeHint() {
    clearTimeout(idleHintTimer);
    idleHintTimer = setTimeout(() => {
      if (drag.active || activeProp) return;
      const seen = {};
      for (let i = 0; i < TOTAL_CELLS; i++) {
        const t = state.board[i];
        if (t && t.kind === 'item' && t.level < 10) {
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
          showCustomerSpeech(idx, '这里这里！我要这个~', false, 1500);
        }
      });
    }

    function clearWantingCustomers() {
      document.querySelectorAll('.order-card.drag-want').forEach((c) => c.classList.remove('drag-want'));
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
      SFX.unlock();
      const cell = e.target.closest('.cell');
      if (!cell) return;
      const idx = Number(cell.dataset.idx);
      const tile = state.board[idx];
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
      document.getElementById('warehouse-dock-btn').classList.remove('drag-target');
      if (drag.hoverCell !== -1) getCellEl(drag.hoverCell)?.classList.remove('merge-hover');

      const srcItemEl = getCellEl(srcIdx)?.querySelector('.tile-item');
      if (srcItemEl) srcItemEl.style.opacity = '1';

      const srcTile = state.board[srcIdx];
      if (!srcTile) { renderAll(); return; }

      if (!wasMoved) {
        selectedIdx = srcIdx;
        if (srcTile.kind === 'generator') {
          tapGenerator(srcIdx);
        } else {
          // 灵动交互：如果该棋子已被选中，再次轻点直接把棋盘上的同级伙伴磁吸飞过来极速合成！
          if (wasAlreadySelected && srcTile.level < 10) {
            const partnerIdx = state.board.findIndex((t, idx) => idx !== srcIdx && t && !t.inFlight && canMerge(t, srcTile));
            if (partnerIdx !== -1) {
              const pTile = state.board[partnerIdx];
              const pEl = getCellEl(partnerIdx);
              const targetEl = getCellEl(srcIdx);
              pTile.inFlight = true;
              SFX.playPickup();
              renderAll();
              animateFlySVG(pEl, targetEl, ART.renderItem(pTile.chainId, pTile.level), 175, () => {
                pTile.inFlight = false;
                performMerge(partnerIdx, srcIdx);
              }, 26);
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
          } else if (!dstTile.inFlight) {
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
    closeLotteryView?.();
    closeLotteryView = null;
    document.querySelectorAll('.modal-mask').forEach((m) => m.classList.remove('open'));
    if (window.MINIGAMES) window.MINIGAMES.stopActive();
  }

  function openWarehouseModal() {
    SFX.playTap();
    renderWarehouseModal();
    document.getElementById('modal-warehouse').classList.add('open');
  }

  function renderWarehouseModal() {
    const body = document.getElementById('warehouse-modal-body');
    const nextCost = GAME_DATA.getWarehouseExpandCost(state.warehouseSlots);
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
        点击已存物品即可放回棋盘；把棋盘物品直接拖到左下角冰柜可快速收纳！槽位可用金币无限扩充。
      </div>
      <div class="warehouse-grid">${slotsHtml}</div>
    `;
    body.querySelectorAll('[data-wh-idx]').forEach((el) => {
      el.onclick = () => retrieveFromWarehouse(Number(el.dataset.whIdx));
    });
    document.getElementById('btn-wh-expand').onclick = () => expandWarehouseSlot();
  }

  function openDiamondShopModal() {
    SFX.playTap();
    renderDiamondShopModal();
    document.getElementById('modal-shop').classList.add('open');
  }

  function renderDiamondShopModal() {
    const body = document.getElementById('shop-modal-body');
    const maxEx = Math.floor(state.coins / GAME_DATA.COIN_PER_DIAMOND);

    const itemsHtml = GAME_DATA.DIAMOND_SHOP_ITEMS.map((p) => {
      const owned = state.propsBag[p.id] || 0;
      return `
        <div class="shop-item-card">
          <div class="shop-icon-wrap">${ART.renderProp(p.id)}</div>
          <div class="shop-info">
            <div class="shop-title-line">
              <span class="shop-name">${p.name}</span>
              <span class="shop-tag" style="background:${p.tagColor}">${p.tag}</span>
              ${owned > 0 ? `<span style="font-size:11px;font-weight:900;color:#00897b">已存:${owned}</span>` : ''}
            </div>
            <div class="shop-desc">${p.desc}</div>
          </div>
          <button class="buy-btn gem-buy" data-buy-prop="${p.id}" ${state.diamonds < p.cost ? 'disabled' : ''}>
            ${p.cost} 钻石<br/><span style="font-size:10px">购买</span>
          </button>
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <div class="shop-exchange-box">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="font-weight:900;font-size:13.5px">金币兑钻柜台（100金币 = 1钻石）</span>
          <span style="font-size:12px;color:#fce4ec">金币:${state.coins} · 钻石:${state.diamonds}</span>
        </div>
        <div class="ex-btn-row">
          <button class="ex-btn" id="ex-1" ${maxEx < 1 ? 'disabled' : ''}>兑1钻 (100金币)</button>
          <button class="ex-btn" id="ex-5" ${maxEx < 5 ? 'disabled' : ''}>兑5钻 (500金币)</button>
          <button class="ex-btn" id="ex-all" ${maxEx < 1 ? 'disabled' : ''}>全兑 +${maxEx}钻</button>
        </div>
      </div>
      <div class="shop-list">${itemsHtml}</div>
    `;

    document.getElementById('ex-1').onclick = () => exchangeCoinsForDiamonds(1);
    document.getElementById('ex-5').onclick = () => exchangeCoinsForDiamonds(5);
    document.getElementById('ex-all').onclick = () => maxEx >= 1 && exchangeCoinsForDiamonds(maxEx);
    body.querySelectorAll('[data-buy-prop]').forEach((btn) => {
      btn.onclick = () => buyDiamondProp(btn.dataset.buyProp);
    });
  }

  function openWorkshopModal() {
    SFX.playTap();
    renderWorkshopModal();
    document.getElementById('modal-workshop').classList.add('open');
  }

  function renderWorkshopModal() {
    const body = document.getElementById('workshop-modal-body');
    const critLabels = [0, 5, 10, 16];
    const cards = GAME_DATA.CHAIN_ORDER.map((cid) => {
      const ch = GAME_DATA.CHAINS[cid];
      const unlocked = state.unlockedChains.includes(cid);
      const gLv = state.genLevels[cid] || 1;
      const upCost = Math.round(ch.generator.upgradeBaseCost * gLv);

      let btnHtml = '';
      if (!unlocked) {
        btnHtml = `<button class="buy-btn" data-unlock-gen="${cid}" ${state.coins < ch.generator.unlockCost ? 'disabled' : ''}>${ch.generator.unlockCost} 金币<br/><span style="font-size:10px">解锁上盘</span></button>`;
      } else if (gLv < 3) {
        btnHtml = `<button class="buy-btn" data-up-gen="${cid}" ${state.coins < upCost ? 'disabled' : ''}>${upCost} 金币<br/><span style="font-size:10px">升至${gLv + 1}星</span></button>`;
      } else {
        btnHtml = `<button class="buy-btn" disabled>已满星<br/><span style="font-size:10px">最高暴击</span></button>`;
      }

      return `
        <div class="shop-item-card">
          <div class="shop-icon-wrap" style="background:${ch.bgTint}">${ART.renderGenerator(cid)}</div>
          <div class="shop-info">
            <div class="shop-title-line">
              <span class="shop-name">${ch.generator.name}</span>
              <span class="shop-tag" style="background:${ch.badgeColor}">${ch.name}线</span>
              ${unlocked ? `<span style="font-size:11px;font-weight:900;color:#e65100">${gLv}星母体</span>` : ''}
            </div>
            <div class="shop-desc">${ch.generator.desc}${unlocked ? ` (免费跳级暴击率: ${critLabels[gLv]}%)` : ''}</div>
          </div>
          ${btnHtml}
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <div style="font-size:12px;color:#5d4037;margin-bottom:10px;font-weight:700">
        每台生成器只纯净产出自己那一条 1→10 级合成线！交付订单攒金币，逐步解锁全部 5 大海滨工坊！
      </div>
      <div class="shop-list">${cards}</div>
    `;
    body.querySelectorAll('[data-unlock-gen]').forEach((b) => {
      b.onclick = () => unlockNewGenerator(b.dataset.unlockGen);
    });
    body.querySelectorAll('[data-up-gen]').forEach((b) => {
      b.onclick = () => upgradeGenerator(b.dataset.upGen);
    });
  }

  function openCodexModal(initialChain = 'shell') {
    SFX.playTap();
    renderCodexModal(initialChain);
    document.getElementById('modal-codex').classList.add('open');
  }

  function renderCodexModal(activeChain) {
    const body = document.getElementById('codex-modal-body');
    const tabs = GAME_DATA.CHAIN_ORDER.map((cid) => {
      const ch = GAME_DATA.CHAINS[cid];
      return `<button class="codex-tab ${cid === activeChain ? 'active' : ''}" data-codex-tab="${cid}">${ch.name}</button>`;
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
          已点亮图鉴：<b>${disc.length} / 10</b>（首次合成5~10级新品直接领金币钻石大奖！）
        </div>
      </div>
      <div class="codex-grid">${grid}</div>
    `;
    body.querySelectorAll('[data-codex-tab]').forEach((b) => {
      b.onclick = () => renderCodexModal(b.dataset.codexTab);
    });
  }

  const ticketApi = {
    read: () => ({
      tickets: state.tickets, progress: state.ordersDone % 3,
      coins: state.coins, gems: state.diamonds, round: state.ticketRound
    }),
    buy(type, bet) {
      if (state.ticketRound || state.tickets < 1 || state.coins < 10) return false;
      if (!['scratch', 'wheel', 'map'].includes(type)) return false;
      if (type === 'wheel' && !['small', 'big', '18'].includes(bet)) return false;
      const palette = ['粉贝', '蓝贝', '紫贝', '金贝'];
      const symbols = Array.from({length: 3}, () => pickLine(palette));
      state.ticketRound = {
        type, bet, number: 1 + Math.floor(Math.random() * 18), symbols,
        stage: 0, done: false, coins: 0, gems: 0
      };
      state.coins -= 10;
      state.tickets--;
      saveState();
      renderAll();
      return true;
    },
    act(action) {
      const r = state.ticketRound;
      if (!r) return false;
      if (r.done) {
        if (action !== 'close') return false;
        state.ticketRound = null;
      } else if (r.type === 'map') {
        if (action === 'claim' && r.stage > 0) r.done = true;
        else if (action === 'advance') {
          if (r.stage > 0 && Math.random() < 0.55) {
            r.coins = r.gems = 0;
            r.done = true;
          } else {
            r.stage++;
            r.coins = [0, 6, 16, 35][r.stage];
            r.gems = r.stage === 3 ? 1 : 0;
            r.done = r.stage === 3;
          }
        } else return false;
      } else if (action === 'reveal') {
        if (r.type === 'scratch') {
          const distinct = new Set(r.symbols).size;
          if (distinct === 1 && r.symbols[0] === '金贝') r.gems = 1;
          else r.coins = distinct === 1 ? 30 : distinct === 2 ? 12 : 0;
        } else {
          if (r.bet === '18' && r.number === 18) r.coins = 160;
          if ((r.bet === 'small' && r.number <= 8) ||
              (r.bet === 'big' && r.number >= 10 && r.number <= 17)) r.coins = 20;
        }
        r.done = true;
      } else return false;
      if (state.ticketRound && r.done) {
        state.coins += r.coins;
        state.diamonds += r.gems;
      }
      saveState();
      renderAll();
      return true;
    }
  };

  function openArcadeModal() {
    SFX.playTap();
    document.getElementById('modal-arcade').classList.add('open');
    if (window.MINIGAMES) {
      window.MINIGAMES.renderLobby(state.miniLevels);
    }
  }

  function mountShellArt() {
    const scene = document.getElementById('cafe-header-scene');
    const bg = ART.getSrc('cozy_bg');
    if (bg) scene.style.backgroundImage = `url('${bg}')`;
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
    document.getElementById('top-book-icon').innerHTML = ART.renderUI('ui_book');
    document.getElementById('top-bolt-icon').innerHTML = ART.renderUI('ui_bolt');
    document.getElementById('top-coin-icon').innerHTML = ART.renderUI('ui_coin');
    document.getElementById('top-gem-icon').innerHTML = ART.renderUI('ui_gem');
    document.getElementById('top-chest-icon').innerHTML = ART.renderUI('ui_chest');
    document.getElementById('dock-fridge-icon').innerHTML = ART.renderUI('ui_fridge');
    document.getElementById('dock-arcade-icon').innerHTML = ART.renderUI('icon_bubble');
  }

  // 餐厅暖光环境萤火微粒 & 顾客偶发闲聊气泡，让画面充满生命力
  function startAmbientLifeLoop() {
    setInterval(() => {
      if (document.querySelector('.modal-mask.open')) return;
      // 偶尔让一位在等餐的客人冒一句可爱台词
      if (Math.random() < 0.45) {
        const slot = Math.floor(Math.random() * 3);
        if (!servingLocks[slot] && state.orders[slot]) {
          const card = document.getElementById('customer-bar')?.children[slot];
          if (card && !card.querySelector('.cust-speech')) {
            const cfg = getCustomerCfg(state.orders[slot].customerId);
            const isReady = card.classList.contains('ready');
            showCustomerSpeech(slot, pickLine(isReady ? cfg.readySay : cfg.hello), false, 2200);
          }
        }
      }
    }, 6500);
  }

  function fitBoardToStage() {
    const stage = document.querySelector('.board-stage');
    const frame = document.getElementById('board-frame');
    if (!stage || !frame) return;
    const sw = stage.clientWidth - 8;
    const sh = stage.clientHeight - 8;
    if (sw <= 40 || sh <= 40) return;
    const w = Math.floor(Math.min(sw, (sh * 7) / 9, 444));
    const h = Math.floor((w * 9) / 7);
    frame.style.width = `${w}px`;
    frame.style.height = `${h}px`;
  }

  function init() {
    loadState();
    document.getElementById('btn-lottery').onclick = () => {
      document.getElementById('modal-lottery').classList.add('open');
      closeLotteryView = Lottery.render(document.getElementById('lottery-body'), ticketApi);
    };
    mountShellArt();
    bindBoardPointerEvents();
    fitBoardToStage();
    requestAnimationFrame(fitBoardToStage);
    window.addEventListener('resize', fitBoardToStage);
    window.addEventListener('orientationchange', () => setTimeout(fitBoardToStage, 120));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', fitBoardToStage);

    window.addEventListener('pointerdown', () => SFX.unlock(), { passive: true });

    document.getElementById('pill-stamina').onclick = () => openArcadeModal();
    document.getElementById('arcade-dock-btn').onclick = () => openArcadeModal();
    document.getElementById('pill-diamond').onclick = () => openDiamondShopModal();
    document.getElementById('btn-shop').onclick = () => openDiamondShopModal();
    document.getElementById('pill-coin').onclick = () => openWorkshopModal();
    document.getElementById('btn-workshop-top').onclick = () => openWorkshopModal();
    document.getElementById('lv-badge-btn').onclick = () => openCodexModal('shell');
    document.getElementById('warehouse-dock-btn').onclick = () => openWarehouseModal();

    document.getElementById('btn-mult').onclick = () => {
      const cycle = [1, 2, 4];
      const next = cycle[(cycle.indexOf(state.multiplier) + 1) % cycle.length];
      state.multiplier = next;
      SFX.playTap();
      const desc = next === 4 ? '×4 极速档：耗4体力直出 3级 棋子！' : next === 2 ? '×2 翻倍档：耗2体力直出 2级 棋子！' : '×1 基础档：耗1体力产出 1级 棋子';
      showToast(`体力倍率已切换 → ${desc}`);
      saveState();
      renderAll();
    };

    document.getElementById('btn-bgm').onclick = (e) => {
      const off = SFX.toggleBgm();
      e.currentTarget.classList.toggle('off', off);
      e.currentTarget.setAttribute('aria-pressed', String(!off));
      showToast(off ? '已暂停海滨咖啡馆背景音乐' : '治愈海滨背景音乐已开启');
    };

    document.getElementById('btn-sound').onclick = (e) => {
      const m = SFX.toggleMute();
      e.currentTarget.classList.toggle('off', m);
      document.getElementById('btn-bgm').classList.toggle('off', SFX.isBgmMuted());
      showToast(m ? '游戏音效已关闭' : '游戏音效已开启');
    };

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.onclick = () => {
        SFX.playTap();
        closeAllModals();
      };
    });

    renderAll();
    startAmbientLifeLoop();
    // 进店第一秒首位客人热情打招呼！
    setTimeout(() => {
      if (state.orders[0]) {
        showCustomerSpeech(0, pickLine(getCustomerCfg(state.orders[0].customerId).hello), false, 2600);
      }
    }, 500);
  }

  return {
    init,
    grantStaminaFromMinigame,
    getMiniLevels: () => state.miniLevels,
    showToast,
    closeAllModals
  };
})();
