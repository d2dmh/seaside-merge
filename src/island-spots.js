// Three illustrated interactive island sanctuaries accessible from 海风岛 or the scene switcher.
const ISLAND_SCENES = [
  { id: 'isle', name: '海风岛' },
  { id: 'reef', name: '珊瑚潜湾', bg: 'scene-coral-reef', sub: '潜海寻宝 · 漂流瓶手札' },
  { id: 'spring', name: '星霞温泉', bg: 'scene-hot-spring', sub: '暖汤回体 · 花浴加成' },
  { id: 'market', name: '灯塔夜市', bg: 'scene-night-market', sub: '特惠淘货 · 放飞许愿灯' },
];

const BOTTLE_NOTES = [
  ['老船长阿海', '退潮后珊瑚拱门下总藏着会发光的小贝壳，别忘了去碰碰运气。'],
  ['面包师麦芽', '刚出炉的海盐可颂配温泉花茶最绝，明天小店见！'],
  ['潮汐婆婆', '今晚的星光落在了海面上，顺手放一盏许愿灯，好运会顺着潮水漂回来。'],
  ['冲浪手阿浪', '听说月牙湾外头起了漂亮的好浪，带上浪板去追几个金环吧！'],
  ['花艺师铃兰', '把农场刚摘的水果和香草撒进山崖温泉，整片海湾都会飘着甜香。'],
  ['快递员阿梭', '灯塔夜市的打靶摊换了新木靶，瞄准金星能赢不少好体力！'],
];

function ensureSpots() {
  const h = (state.harbor ??= {});
  const sp = (h.spots ??= { unlocked: [] });
  if (!Array.isArray(sp.unlocked)) sp.unlocked = [];
  if (sp.day !== state.day) {
    sp.day = state.day;
    sp.reefFound = [];
    sp.bottleRead = false;
    sp.soaked = false;
    sp.bathBrewed = false;
    sp.lantern = false;
    sp.bought = [];
  }
  if (!Array.isArray(sp.reefFound)) sp.reefFound = [];
  if (!Array.isArray(sp.bought)) sp.bought = [];
  return sp;
}

function sceneSwitchBar(activeId) {
  return (
    '<nav class="is-scenes" aria-label="海岛场景切换">' +
    ISLAND_SCENES.map(
      (sc) =>
        '<button data-scene-go="' +
        sc.id +
        '" aria-current="' +
        (sc.id === activeId ? 'page' : 'false') +
        '">' +
        sc.name +
        '</button>',
    ).join('') +
    '</nav>'
  );
}

function bindSceneSwitcher(root) {
  root.querySelectorAll('[data-scene-go]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.sceneGo;
      SFX.playTap();
      if (id === 'isle') openExplore();
      else openIslandSpot(id);
    };
  });
}

function openIslandSpot(spotId) {
  const meta = ISLAND_SCENES.find((x) => x.id === spotId && x.bg);
  if (!meta) return openExplore();
  closeAllModals();
  const root = $('modal-explore'),
    s = state,
    g = ensureGarden(),
    sp = ensureSpots(),
    motion = motionAllowed();
  root.hidden = false;
  enterScene('explore', 2);

  const lv = s.playerLv || 1;
  const reefCoin = Math.max(6, Math.round(lv * 4.5));
  const springEnergy = 20 + Math.min(40, lv * 2);
  const lanternCoins = Math.max(12, Math.round(lv * 6));
  const pet = [g.pets[g.pet], ...g.pets].find((p) => p && !p.end) || { i: 0, aff: 0, name: '金毛' };

  let tipTimer = 0;
  let activeDrawer = '';

  function jumpArcade(gameKey) {
    openArcadeModal();
    document.querySelector('[data-game="' + gameKey + '"]')?.click();
  }

  function unlockVista(id, label) {
    if (!sp.unlocked.includes(id)) {
      sp.unlocked.push(id);
      saveState();
      showToast('解锁新店景 · ' + label + '（可在集市 → 收藏 → 店景换上）');
    }
  }

  function showTip(text) {
    clearTimeout(tipTimer);
    const el = root.querySelector('.spot-tip');
    if (!el) return;
    el.textContent = text;
    tipTimer = setTimeout(() => {
      if (el.isConnected) el.textContent = '';
    }, 2800);
  }

  function buildMarketOffers() {
    const seed = s.day * 31 + 7;
    const pool = [
      {
        id: 'prop_deal',
        icon: 'prop_frenzy_card',
        name: '夜市特惠 · 狂暴卡',
        desc: '下 22 次生产大幅提升跳级概率',
        cost: 4,
        gems: true, // 集市原价 6 红钻，金币与红钻不互兑
        apply: () => {
          s.propsBag.frenzy_card = (s.propsBag.frenzy_card || 0) + 1;
          return '已放入背包 · 狂暴卡 ×1';
        },
      },
      {
        id: 'seed_pack',
        icon: 'supply3',
        name: '夜风速生礼袋',
        desc: '速生种子 ×3 + 自动浇水 ×3',
        cost: Math.max(36, Math.min(140, 28 + lv * 8)),
        apply: () => {
          g.seeds = (g.seeds || 0) + 3;
          g.spray = (g.spray || 0) + 3;
          return '速生种子 +3 · 自动浇水 +3';
        },
      },
      {
        id: 'stamina_box',
        icon: 'tide_basket',
        name: '海盐夜宵篮',
        desc: '立刻补充 ' + (24 + Math.min(36, lv * 2)) + ' 点体力',
        cost: Math.max(40, Math.min(160, 32 + lv * 9)),
        apply: () => {
          const add = 24 + Math.min(36, lv * 2);
          s.stamina += add;
          return '体力 +' + add + '，精神满满！';
        },
      },
      {
        id: 'decor_box',
        icon: 'decor' + (seed % 16),
        name: '夜市手工艺 · ' + furniture[seed % 16],
        desc: '放入庭院家具箱，繁荣度 +10',
        cost: Math.max(55, Math.min(220, 45 + lv * 12)),
        apply: () => {
          g.decor.push({ i: seed % 16, stored: true });
          g.xp += 10;
          return furniture[seed % 16] + ' 已入箱 · 繁荣度 +10';
        },
      },
    ];
    return [pool[s.day % 2 === 0 ? 0 : 3], pool[1], pool[2]];
  }

  function render() {
    root.style.setProperty('--island-bg', 'url("' + SPRITES[meta.bg] + '")');

    // Ambient atmosphere layer
    let fxHtml = '';
    if (motion) {
      if (spotId === 'reef') {
        fxHtml =
          '<div class="spot-fx spot-bubbles">' +
          Array.from({ length: 18 }, (_, i) => '<i style="left:' + ((i * 19 + 7) % 94) + '%;animation-delay:-' + (i * 0.43).toFixed(2) + 's;width:' + (6 + (i % 4) * 4) + 'px"></i>').join('') +
          '</div>';
      } else if (spotId === 'spring') {
        fxHtml =
          '<div class="spot-fx spot-steam">' +
          Array.from({ length: 10 }, (_, i) => '<i style="left:' + (18 + (i * 7) % 64) + '%;animation-delay:-' + (i * 0.62).toFixed(2) + 's"></i>').join('') +
          '</div>';
      } else {
        fxHtml =
          '<div class="spot-fx spot-fireflies">' +
          Array.from({ length: 22 }, (_, i) => '<i style="left:' + ((i * 23 + 5) % 95) + '%;top:' + ((i * 37 + 12) % 80) + '%;animation-delay:-' + (i * 0.41).toFixed(2) + 's"></i>').join('') +
          '</div>';
      }
    }

    // Interactive scene hotspots
    let stageHtml = '';
    let dockBtns = [];
    let drawerHtml = '';

    if (spotId === 'reef') {
      const nodes = [
        { id: 0, x: 24, y: 45, icon: 'shell_6', label: '荧光珊瑚', name: '荧光珊瑚簇' },
        { id: 1, x: 21, y: 78, icon: 'shell_9', label: '珍珠母贝', name: '闪光母贝' },
        { id: 2, x: 74, y: 76, icon: 'ui_chest', label: '沉船宝箱', name: '沉船宝箱' },
      ];
      stageHtml =
        nodes
          .map((n) => {
            const done = sp.reefFound.includes(n.id);
            return (
              '<button class="spot-node' +
              (done ? ' claimed' : '') +
              '" data-reef="' +
              n.id +
              '" style="left:' +
              n.x +
              '%;top:' +
              n.y +
              '%">' +
              pic(n.icon) +
              '<span>' +
              (done ? '已拾取' : n.label) +
              '</span></button>'
            );
          })
          .join('') +
        '<button class="spot-node spot-bottle' +
        (sp.bottleRead ? ' claimed' : '') +
        '" data-action="bottle" style="left:52%;top:62%">' +
        pic('souvenir1') +
        '<span>' +
        (sp.bottleRead ? '再读手札' : '捞漂流瓶') +
        '</span></button>';
      dockBtns = [
        ['珊瑚湾垂钓', 'fishing', 'seafood_1'],
        ['逐浪冲浪', 'surf', 'cust_surfer'],
        ['珍珠记忆', 'memory', 'shell_10'],
      ];
      if (activeDrawer === 'bottle') {
        const [author, body] = BOTTLE_NOTES[s.day % BOTTLE_NOTES.length];
        drawerHtml =
          '<div class="spot-drawer"><header><b>漂流瓶手札 · ' +
          author +
          '</b><button data-close-drawer>收起</button></header><p class="spot-letter">「' +
          body +
          '」</p></div>';
      }
    } else if (spotId === 'spring') {
      stageHtml =
        '<button class="spot-pet-soak" data-action="pet-soak" style="left:36%;top:61%" aria-label="轻拍泡汤中的伙伴">' +
        pic(petFrame(pet, 2)) +
        '<span>' +
        escapeName(pet.name) +
        ' 泡汤中</span></button>' +
        '<button class="spot-node spot-primary' +
        (sp.soaked ? ' claimed' : '') +
        '" data-action="soak" style="left:67%;top:65%">' +
        pic('ui_bolt') +
        '<span>' +
        (sp.soaked ? '今日已泡汤 ✓' : '暖汤泡浴 · 体力 +' + springEnergy) +
        '</span></button>' +
        '<button class="spot-node' +
        (sp.bathBrewed ? ' claimed' : '') +
        '" data-action="bath-menu" style="left:50%;top:48%">' +
        pic('flora_3') +
        '<span>' +
        (sp.bathBrewed ? '花浴生效中 ✓' : '调配海风花浴') +
        '</span></button>';
      dockBtns = [
        ['水果碰碰乐', 'fruit', 'farm3'],
        ['萌宠庭院', '__pet__', petFrame(pet)],
        ['海湾接果子', 'catch', 'tide_basket'],
      ];
      if (activeDrawer === 'bath') {
        const stock = g.stock.flatMap((n, i) => (n > 0 ? [{ i, n }] : []));
        drawerHtml =
          '<div class="spot-drawer"><header><b>调配海风花浴</b><button data-close-drawer>收起</button></header>' +
          '<p>投入 1 份农场作物调配花瓣浴，今日所有新客耐心 +12 秒，并解锁「星霞温泉湾」店景。</p>' +
          '<div class="spot-list">' +
          (stock.length
            ? stock
                .slice(0, 6)
                .map(
                  ({ i, n }) =>
                    '<button data-brew="' +
                    i +
                    '">' +
                    pic(produceKey(i)) +
                    '<span><b>' +
                    cropName(i) +
                    '</b><small>库存 ×' +
                    n +
                    '</small></span><em>调配</em></button>',
                )
                .join('')
            : '<button data-brew="-1">' +
              pic('flora_3') +
              '<span><b>海滨野花瓣</b><small>初次免费体验</small></span><em>免费调配</em></button>') +
          '</div></div>';
      }
    } else {
      stageHtml =
        '<button class="spot-node spot-primary' +
        (sp.lantern ? ' claimed' : '') +
        '" data-action="lantern" style="left:65%;top:46%">' +
        pic('ui_crown_star') +
        '<span>' +
        (sp.lantern ? '许愿灯已升空 ✓' : '放飞海风许愿灯') +
        '</span></button>' +
        '<button class="spot-node" data-action="stalls" style="left:28%;top:62%">' +
        pic('ui_chest') +
        '<span>夜市特惠摊 (' +
        (3 - sp.bought.length) +
        '/3)</span></button>' +
        '<button class="spot-node" data-action="tickets" style="left:72%;top:67%">' +
        pic('slot_cabinet') +
        '<span>幸运票亭</span></button>';
      dockBtns = [
        ['夜市打靶', 'target', 'ui_crown_star'],
        ['炭火烤串', 'water', 'award3'],
        ['水果碰碰乐', 'fruit', 'farm3'],
      ];
      if (activeDrawer === 'stalls') {
        const offers = buildMarketOffers();
        drawerHtml =
          '<div class="spot-drawer"><header><b>灯塔夜市 · 今日特惠</b><button data-close-drawer>收起</button></header>' +
          '<div class="spot-list">' +
          offers
            .map((o, idx) => {
              const sold = sp.bought.includes(idx);
              return (
                '<button data-buy="' +
                idx +
                '"' +
                (sold ? ' disabled' : '') +
                '>' +
                pic(o.icon) +
                '<span><b>' +
                o.name +
                '</b><small>' +
                o.desc +
                '</small></span><em>' +
                (sold ? '已购' : o.cost + (o.gems ? ' 红钻' : ' 金币')) +
                '</em></button>'
              );
            })
            .join('') +
          '</div></div>';
      }
    }

    root.innerHTML =
      '<div class="spot-stage" style="background-image:url(\'' +
      SPRITES[meta.bg] +
      '\')">' +
      fxHtml +
      '<div class="spot-top">' +
      '<div class="is-hud"><button data-route>海岛航线 ›</button><span class="is-res">' +
      pic('ui_bolt') +
      '<em>' +
      s.stamina +
      '</em> ' +
      pic('ui_coin') +
      '<b>' +
      s.coins +
      '</b></span></div>' +
      sceneSwitchBar(spotId) +
      '</div>' +
      '<div class="spot-banner"><b>' +
      meta.name +
      '</b><small>' +
      meta.sub +
      '</small></div>' +
      '<div class="spot-canvas">' +
      stageHtml +
      '</div>' +
      drawerHtml +
      '<div class="spot-tip" role="status"></div>' +
      '<div class="spot-dock">' +
      dockBtns
        .map(
          ([label, key, ico]) =>
            '<button data-play="' + key + '">' + pic(ico) + '<span>' + label + '</span></button>',
        )
        .join('') +
      '</div></div>';

    bindSceneSwitcher(root);
    root.querySelector('[data-route]').onclick = () => openRoute();
    root.querySelectorAll('[data-play]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.play;
        if (k === '__pet__') openPetLife();
        else jumpArcade(k);
      };
    });
    const closeBtn = root.querySelector('[data-close-drawer]');
    if (closeBtn) {
      closeBtn.onclick = () => {
        activeDrawer = '';
        render();
      };
    }

    // Reef handlers
    root.querySelectorAll('[data-reef]').forEach((b) => {
      b.onclick = () => {
        const id = +b.dataset.reef;
        if (sp.reefFound.includes(id)) return showTip('这处秘境今天已经拾取过啦，明天再来！');
        sp.reefFound.push(id);
        const allDone = sp.reefFound.length === 3;
        s.coins += reefCoin;
        let bonusMsg = '金币 +' + reefCoin;
        if (allDone) {
          s.stamina += 12;
          if (s.day % 2 === 0) {
            s.blue++;
            bonusMsg += ' · 体力 +12 · 蓝钻 +1';
          } else {
            s.diamonds++;
            bonusMsg += ' · 体力 +12 · 红钻 +1';
          }
        }
        SFX.cue(allDone ? 'upgrade' : 'fish');
        saveState();
        renderAll();
        render();
        showTip((allDone ? '珊瑚潜湾全搜齐！' : '潜海拾宝成功 · ') + bonusMsg);
      };
    });

    const bottleBtn = root.querySelector('[data-action="bottle"]');
    if (bottleBtn) {
      bottleBtn.onclick = () => {
        if (!sp.bottleRead) {
          sp.bottleRead = true;
          s.luck = Math.min(100, (s.luck || 0) + 8);
          s.coins += Math.max(4, lv * 2);
          SFX.cue('star', 3);
          saveState();
          renderAll();
        } else {
          SFX.playTap();
        }
        activeDrawer = 'bottle';
        render();
        showTip('拾获今日漂流瓶 · 幸运 +8');
      };
    }

    // Hot spring handlers
    const petSoak = root.querySelector('[data-action="pet-soak"]');
    if (petSoak) {
      petSoak.onclick = () => {
        SFX.pet(pet.i, 2);
        spring(petSoak);
        showTip(pet.name + ' 眯着眼睛泡温泉，舒服极了！');
      };
    }
    const soakBtn = root.querySelector('[data-action="soak"]');
    if (soakBtn) {
      soakBtn.onclick = () => {
        if (sp.soaked) return showTip('今天已经泡过温泉啦，明天再补充体力吧');
        sp.soaked = true;
        s.stamina += springEnergy;
        SFX.playWaterPour();
        SFX.cue('upgrade');
        unlockVista('cafe-hotspring', '星霞温泉湾');
        saveState();
        renderAll();
        render();
        showTip('暖汤舒缓身心 · 体力 +' + springEnergy);
      };
    }
    const bathMenu = root.querySelector('[data-action="bath-menu"]');
    if (bathMenu) {
      bathMenu.onclick = () => {
        if (sp.bathBrewed) return showTip('今日海风花浴加成已在小店生效');
        activeDrawer = activeDrawer === 'bath' ? '' : 'bath';
        render();
      };
    }
    root.querySelectorAll('[data-brew]').forEach((b) => {
      b.onclick = () => {
        if (sp.bathBrewed) return;
        const idx = +b.dataset.brew;
        if (idx >= 0) {
          if (!(g.stock[idx] > 0)) return showTip('库存不足');
          g.stock[idx]--;
        }
        sp.bathBrewed = true;
        s.orders.forEach((o) => {
          o.patience = (o.patience ?? o.left) + 12;
          o.left += 12;
        });
        g.xp += 4;
        activeDrawer = '';
        SFX.playWaterPour();
        SFX.cue('star', 5);
        unlockVista('cafe-hotspring', '星霞温泉湾');
        saveState();
        renderAll();
        render();
        showTip('海风花浴调配完成 · 顾客耐心 +12 秒 · 繁荣度 +4');
      };
    });

    // Night market handlers
    const lanternBtn = root.querySelector('[data-action="lantern"]');
    if (lanternBtn) {
      lanternBtn.onclick = () => {
        if (sp.lantern) return showTip('今天的许愿灯已经升上星空啦');
        sp.lantern = true;
        s.luck = Math.min(100, (s.luck || 0) + 15);
        s.coins += lanternCoins;
        const gemGift = s.day % 3 === 0 ? 1 : 0;
        if (gemGift) s.diamonds += gemGift;
        SFX.cue('star', 7);
        unlockVista('cafe-nightmarket', '灯塔星夜市');
        saveState();
        renderAll();
        render();
        if (motion) {
          const fly = document.createElement('div');
          fly.className = 'spot-flying-lantern';
          fly.innerHTML = pic('ui_crown_star');
          root.querySelector('.spot-canvas')?.append(fly);
          setTimeout(() => fly.remove(), 2200);
        }
        showTip('许愿灯缓缓升空 · 幸运 +15 · 金币 +' + lanternCoins + (gemGift ? ' · 红钻 +1' : ''));
      };
    }
    const stallsBtn = root.querySelector('[data-action="stalls"]');
    if (stallsBtn) {
      stallsBtn.onclick = () => {
        activeDrawer = activeDrawer === 'stalls' ? '' : 'stalls';
        render();
      };
    }
    const ticketsBtn = root.querySelector('[data-action="tickets"]');
    if (ticketsBtn) {
      ticketsBtn.onclick = () => openTickets();
    }
    root.querySelectorAll('[data-buy]').forEach((b) => {
      b.onclick = () => {
        const idx = +b.dataset.buy;
        const offers = buildMarketOffers();
        const offer = offers[idx];
        if (!offer || sp.bought.includes(idx)) return;
        const purse = offer.gems ? 'diamonds' : 'coins';
        if (s[purse] < offer.cost) return showTip('还差 ' + (offer.cost - s[purse]) + (offer.gems ? ' 红钻' : ' 金币'));
        s[purse] -= offer.cost;
        sp.bought.push(idx);
        const msg = offer.apply();
        SFX.playDiamond();
        saveState();
        renderAll();
        render();
        showTip(msg);
      };
    });
  }

  render();
  stopExploring = () => {
    clearTimeout(tipTimer);
    root.replaceChildren();
    root.hidden = true;
    stopExploring = null;
  };
}
