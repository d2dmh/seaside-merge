// 海滨假日集市 - 核心数值、8大钻石奇物、永久天赋、金币棋盘/摆件装扮与多物品复杂订单体系
window.GAME_DATA = {
  BOARD_COLS: 7,
  BOARD_ROWS: 9,

  INITIAL_WAREHOUSE_SLOTS: 6,
  SEAT_MS: 450,
  // Compare two lower-tier sales with a single, consolidated order. XP per
  // ingredient tapers after tier 4, while cash and rare drops favour large orders.
  orderXP(reqs) {
    const xp = [0, 6, 8, 9, 17, 27, 45, 78, 136, 242, 442, 814, 1520];
    return Math.round(reqs.reduce((sum, r, i) => sum + xp[r.level] * (i ? 0.7 : 1), 0));
  },
  arcadeScale(key, lv) {
    // Short games pay less per run. Marginal gains stay positive beyond the goal.
    const durationWeight = { bubble: .55, pets: .88, flight: .46, water: .36, memory: .95, catch: .95, fishing: .76, fruit: .82, target: .74, surf: .74 };
    return (durationWeight[key] || 1) * (1 + Math.min(9, Math.max(0, lv - 2) * 0.6));
  },
  arcadeMerit(key, base, stage = 1) {
    if (!Number.isFinite(base) || base <= 0) return 0;
    // 过关前按完成比例结算。连锁和长局继续得体力，但越往后增长越慢。
    const slope = { bubble: .52, pets: .28, flight: .65, memory: .62, catch: .62, fishing: .48, fruit: .46, target: .48, surf: .48 }[key];
    const target = key === 'flight' ? 75 : 55;
    const earned = slope && base > target ? target * (1 + slope * Math.log(base / target)) : base;
    const mastery = Math.min(10, Math.max(0, stage - 1)) * .02;
    return earned * (1 + mastery);
  },
  arcadeFeats: {
    bubble: '赶海分别完成深海和浅滩委托并过关',
    pets: '过关时一局用两次彩虹爪',
    flight: '同一局发动潮汐并击退首领',
    water: '烤串过关并完成三次完美连击',
    memory: '记忆过关且两次倒序全对',
    catch: '接果过关、开磁吸并达到十连击',
    fishing: '垂钓过关且连续钓上四条鱼',
    fruit: '合果过关并合成一只凤梨',
    target: '夜市打靶过关并命中六次金星或红心',
    surf: '冲浪过关且连续穿过六个金环',
  },
  recordArcadeFeat(records,key,stats) {
    if (key==='bubble' && stats.bargain==='浅滩') records.tideShore = 1;
    if (key==='bubble' && stats.bargain==='深海') records.tideDeep = 1;
    const achieved = {
      bubble: records.tideShore && records.tideDeep,
      pets: stats.paws >= 2,
      flight: stats.surges > 0,
      water: stats.best >= 3,
      memory: stats.extra >= 2,
      catch: stats.powers > 0 && stats.best >= 10,
      fishing: stats.best >= 4,
      fruit: stats.tier >= 5,
      target: stats.bulls >= 6,
      surf: stats.rings >= 6,
    }[key];
    if (achieved) records['master_'+key] = 1;
  },
  progressReward(score,goal){
    if(score<=0)return 0;
    return Math.max(1,Math.floor(55*score/goal));
  },
  flightReward(seconds,kills,waves){
    return Math.max(waves?55:0,Math.floor(seconds*1.3)+Math.floor(kills/4)+waves*8);
  },
  flightChest: 6,
  flightCoins({kills=0,bossRound=0,chests=0},stage=1,shop=1){
    // 金币看战果，体力天赋不再放大金币。宝箱单独按件计。
    const rate=1+Math.min(14,Math.max(0,stage-1))*.025+Math.min(16,Math.max(0,shop-1))*.025;
    const bounty=Math.floor(Math.min(40,kills)*.45+Math.max(0,kills-40)*.14);
    return Math.floor((bounty+bossRound*15)*rate)+chests*this.flightChest;
  },
  grillReward(level,rescues,streak){
    return 50+Math.min(12, Math.max(0,level-1))+Math.max(0,15-rescues*5)+streak*5;
  },
  // Smooth out the bottleneck when ×8 production starts. Beyond 35 keep
  // the marginal cost linear; do not let the late curve grow without bound.
  xpGoal(lv){
    const n=Math.max(0,lv-6);
    return 80+45*(lv-1)+Math.round(12*Math.min(n,29)**1.5+97*Math.max(0,n-29));
  },
  // No gift or debt. If every unlocked game is resting, an empty shop can
  // play the one closest to returning and must still earn its reward.
  reliefGame(keys, stamina, cooldowns, now){
    if(stamina!==0 || !keys.length || keys.some(k=>!(cooldowns[k]>now))) return null;
    return keys.reduce((a,b)=>cooldowns[a]<=cooldowns[b]?a:b);
  },
  shopFee(lv, quotedLevel){
    if(lv<=5) return 30*2**(lv-1);
    const base=480+160*(lv-5);
    const n=Math.max(0,lv-9);
    return lv===quotedLevel ? base : base+10*Math.round(1.35*n*Math.min(n,25));
  },
  starFee(id,lv){return Math.round(this.CHAINS[id].generator.upgradeBaseCost*2**lv)},

  // 仓库扩容基础费用（受【皇家仓储】永久天赋折扣减免）
  getWarehouseExpandCost(currentSlots, discountRatio = 0) {
    const extra = Math.max(0, currentSlots - 6);
    const raw = Math.round(150 + extra * 90 + Math.pow(extra, 1.32) * 24);
    return Math.max(20, Math.round(raw * (1 - discountRatio)));
  },

  // 卖出物品金币回报（支持 1~12 级，受【皇家仓储】天赋加成）
  getSellPrice(level, bonusMult = 1) {
    const table = [0, 1, 1, 2, 3, 4, 7, 12, 20, 32, 54, 93, 160];
    return Math.max(1, Math.round((table[level] || 1) * bonusMult));
  },

  // 订单单项基础金币价值（支持 1~12 级神话大单）
  getOrderItemValue(level, chainUnlockIndex = 0) {
    // From tier 6 on, merging a pair preserves its combined order value.
    const base = [0, 2, 4, 7, 17, 34, 68, 137, 275, 551, 1163, 2327, 4663];
    const chainBonus = 1 + chainUnlockIndex * 0.035;
    return Math.round((base[level] || 12) * chainBonus);
  },

  // 根据订单复杂度（物品等级与件数）动态计算顾客耐心等待秒数
  getOrderPatienceSeconds(reqs, isMystery = false) {
    const lvSec = [0, 28, 40, 54, 75, 102, 138, 185, 245, 320, 410, 500, 600];
    let total = 48;
    (reqs || []).forEach((r) => {
      total += lvSec[r.level] || 50;
    });
    if ((reqs || []).length >= 3) total += 28;
    if (isMystery) total = Math.round(total * 0.92);
    return Math.max(35, Math.min(320, Math.round(total * 0.45)));
  },

  // 小店好评度 (0~100%) 决定神秘贵宾登场概率
  getMysteryChanceByRating(rating) {
    if (rating < 50) return 0;
    if (rating < 70) return 0.015;
    if (rating < 85) return 0.035;
    if (rating < 95) return 0.06;
    return 0.09;
  },

  // 5条独立单线生成器与各自的 1~10 级物品
  CHAINS: {
    shell: {
      id: 'shell',
      index: 0,
      name: '贝壳珍宝',
      badgeColor: '#ff8a65',
      bgTint: '#fff0e8',
      generator: {
        id: 'gen_shell',
        name: '潮汐珊瑚礁',
        desc: '拾贝',
        unlockCost: 0,
        upgradeBaseCost: 180
      },
      items: [
        { level: 1, name: '灰扑扑碎贝壳', desc: '潮水刚冲上来的。' },
        { level: 2, name: '细纹小沙螺', desc: '螺纹里还藏着沙。' },
        { level: 3, name: '暖橘海扇贝', desc: '像半扇橘子。' },
        { level: 4, name: '斑点虎斑螺', desc: '摸起来像瓷。' },
        { level: 5, name: '粉彩鹦鹉螺', desc: '转一转，里面是粉色的。' },
        { level: 6, name: '月光珍珠贝', desc: '一颗白珠。' },
        { level: 7, name: '鎏金号角螺', desc: '吹一声，码头都听得见。' },
        { level: 8, name: '紫晶珊瑚宝贝', desc: '紫晶长进了珊瑚里。' },
        { level: 9, name: '人鱼双珠圣贝', desc: '一粉一金，刚好一对。' },
        { level: 10, name: '深海海神皇冠巨贝', desc: '工坊可解锁 11 级。' },
        { level: 11, name: '极光琉璃龙宫圣螺', desc: '螺口嵌了一圈金。' },
        { level: 12, name: '亚特兰蒂斯创世神殿贝', desc: '打开来，里面有座小宫殿。' }
      ],
      mythicUnlock: { coins: 520, gems: 5, title: '贝壳神话突破秘卷' }
    },

    drink: {
      id: 'drink',
      index: 1,
      name: '特调饮品',
      badgeColor: '#29b6f6',
      bgTint: '#e6f7ff',
      generator: {
        id: 'gen_drink',
        name: '复古咖啡机',
        desc: '调制饮品',
        unlockCost: 140,
        upgradeBaseCost: 240
      },
      items: [
        { level: 1, name: '纸杯凉白开', desc: '水刚放凉。' },
        { level: 2, name: '意式浓缩黑咖', desc: '浓得只够喝两口。' },
        { level: 3, name: '鲜榨冰柠水', desc: '柠檬多放了一片。' },
        { level: 4, name: '拉花卡布奇诺', desc: '奶泡上有片叶子。' },
        { level: 5, name: '焦糖冰玛奇朵', desc: '杯底留着一层焦糖。' },
        { level: 6, name: '草莓云顶奶昔', desc: '顶上那颗草莓先吃。' },
        { level: 7, name: '抹茶雪顶冰沙', desc: '抹茶粉要现筛。' },
        { level: 8, name: '落日热带果茶桶', desc: '够一桌人喝。' },
        { level: 9, name: '极光星空微醺饮', desc: '搅一搅，星星就浮起来了。' },
        { level: 10, name: '皇家金箔下午茶圣爵', desc: '工坊可解锁 11 级。' },
        { level: 11, name: '月神甘露水晶喷泉塔', desc: '最上面一杯先满。' },
        { level: 12, name: '奥林匹斯众神琼浆圣樽', desc: '两只杯耳，得捧着喝。' }
      ],
      mythicUnlock: { coins: 680, gems: 6, title: '饮品神话突破秘卷' }
    },

    bakery: {
      id: 'bakery',
      index: 2,
      name: '烘焙甜点',
      badgeColor: '#ec407a',
      bgTint: '#ffeaf2',
      generator: {
        id: 'gen_bakery',
        name: '暖心烘焙炉',
        desc: '烘焙甜点',
        unlockCost: 340,
        upgradeBaseCost: 320
      },
      items: [
        { level: 1, name: '粗麦小面团', desc: '还得醒一会儿。' },
        { level: 2, name: '黄金切片吐司', desc: '边烤得脆，心还是软的。' },
        { level: 3, name: '法式黄油可颂', desc: '掰开就掉酥皮。' },
        { level: 4, name: '草莓糖霜甜甜圈', desc: '糖霜没干，别叠着放。' },
        { level: 5, name: '樱桃纸杯蛋糕', desc: '樱桃只有一颗。' },
        { level: 6, name: '莓果千层慕斯', desc: '切开能看见莓果夹层。' },
        { level: 7, name: '法式马卡龙花塔', desc: '最下面一圈卖得最快。' },
        { level: 8, name: '焦糖布丁圣代盅', desc: '焦糖壳一敲就碎。' },
        { level: 9, name: '鲜果双层庆典蛋糕', desc: '上层的水果是今早切的。' },
        { level: 10, name: '皇家天鹅三层婚礼蛋糕', desc: '工坊可解锁 11 级。' },
        { level: 11, name: '童话旋转木马城堡巨糕', desc: '小木马也是糖做的。' },
        { level: 12, name: '凡尔赛金翼圣冕盛宴塔', desc: '第五层放着一顶小王冠。' }
      ],
      mythicUnlock: { coins: 860, gems: 7, title: '烘焙神话突破秘卷' }
    },

    jewelry: {
      id: 'jewelry',
      index: 3,
      name: '璀璨首饰',
      badgeColor: '#ab47bc',
      bgTint: '#f6eaff',
      generator: {
        id: 'gen_jewelry',
        name: '丝绒首饰匣',
        desc: '制作首饰',
        unlockCost: 680,
        upgradeBaseCost: 440
      },
      items: [
        { level: 1, name: '蒙尘粗原石', desc: '得磨开才知道成色。' },
        { level: 2, name: '素雅细银戒', desc: '一圈素银。' },
        { level: 3, name: '贝母月牙耳坠', desc: '薄得透光。' },
        { level: 4, name: '海风珍珠手链', desc: '珠子一颗颗穿的。' },
        { level: 5, name: '蜜蜡琥珀胸针', desc: '琥珀里有一粒气泡。' },
        { level: 6, name: '海洋之心蓝宝坠', desc: '蓝宝石切成了心形。' },
        { level: 7, name: '帝王翠玉金镯', desc: '金边包住了翠玉。' },
        { level: 8, name: '绯红鸽血宝项链', desc: '红宝石贴着锁骨。' },
        { level: 9, name: '星辰钻石黄金胸权', desc: '胸针上有颗小星星。' },
        { level: 10, name: '永恒女王璀璨皇冠', desc: '工坊可解锁 11 级。' },
        { level: 11, name: '太阳神阿波罗星耀权杖', desc: '杖头迎光发亮。' },
        { level: 12, name: '永恒星河女皇圣冕礼台', desc: '银翼托着一枚蓝宝石。' }
      ],
      mythicUnlock: { coins: 1080, gems: 8, title: '首饰神话突破秘卷' }
    },

    seafood: {
      id: 'seafood',
      index: 4,
      name: '海鲜盛宴',
      badgeColor: '#ef5350',
      bgTint: '#ffeceb',
      generator: {
        id: 'gen_seafood',
        name: '深海渔获桶',
        desc: '烹制海鲜',
        unlockCost: 1180,
        upgradeBaseCost: 580
      },
      items: [
        { level: 1, name: '盐渍小鱼干', desc: '晒足了三天。' },
        { level: 2, name: '铁板烤鱿鱼串', desc: '趁热，别放凉了。' },
        { level: 3, name: '柠香鲜虾轻食碗', desc: '柠檬汁另装。' },
        { level: 4, name: '黄金炸鱼薯条', desc: '薯条要蘸醋吗？' },
        { level: 5, name: '蒜蓉粉丝蒸扇贝', desc: '蒜蓉底下还有粉丝。' },
        { level: 6, name: '奶油芝士焗蟹斗', desc: '蟹壳边的芝士最香。' },
        { level: 7, name: '极上三文鱼刺身船', desc: '小船里铺着碎冰。' },
        { level: 8, name: '金汤鲍鱼佛跳墙', desc: '这一盅炖了半天。' },
        { level: 9, name: '火焰黄油波士顿龙虾', desc: '黄油里加了点香草。' },
        { level: 10, name: '至尊海王满汉海鲜塔', desc: '工坊可解锁 11 级。' },
        { level: 11, name: '鎏金龙船鱼子酱御宴', desc: '船头摆着海胆。' },
        { level: 12, name: '波塞冬水晶宫海神祭坛', desc: '冰雕化之前上桌。' }
      ],
      mythicUnlock: { coins: 1350, gems: 10, title: '海鲜神话突破秘卷' }
    }
  },

  CHAIN_ORDER: ['shell', 'drink', 'bakery', 'jewelry', 'seafood'],

  CUSTOMERS: [
    {
      id: 'raccoon',
      name: '吃货小浣熊',
      hello: ['给我来一份。', '这回我带钱了。'],
      readySay: ['轮到我了？', '我闻闻。'],
      thanks: ['两只手刚好够抱。', '我拿走啦。']
    },
    {
      id: 'grandma',
      name: '慈祥梅奶奶',
      hello: ['孩子们马上到。', '给我挑几样吧。'],
      readySay: ['齐了？', '我带了袋子。'],
      thanks: ['辛苦你了。', '这份留给小的。']
    },
    {
      id: 'girl',
      name: '海岛女孩莉莉',
      hello: ['给我留张靠窗的桌。', '朋友在沙滩等我。'],
      readySay: ['先别动，我拍一张。', '能打包吗？'],
      thanks: ['光线刚刚好。', '谢啦，我走了。']
    },
    {
      id: 'surfer',
      name: '冲浪少年阿杰',
      hello: ['板子能搁这儿吗？', '我就歇五分钟。'],
      readySay: ['我的好了？', '正合适。'],
      thanks: ['赶得上下个浪。', '回头见，老板。']
    },
    {
      id: 'lady',
      name: '贵妇薇薇安',
      hello: ['今晚有客人。', '请帮我分开装。'],
      readySay: ['我瞧瞧。', '配得正好。'],
      thanks: ['多谢。', '还是你记性好。']
    },
    {
      id: 'captain',
      name: '老船长胡克',
      hello: ['刚靠岸。', '船上那几个都饿了。'],
      readySay: ['装得下吗？', '都齐了吧？'],
      thanks: ['钱放桌上了。', '下趟给你捎条鱼。']
    },
    {
      id: 'chef',
      name: '主厨皮埃尔',
      hello: ['我今天休息。', '听说你换了菜单。'],
      readySay: ['我猜加了海盐。', '这味道挺熟。'],
      thanks: ['下回换我请。', '这招我记下了。']
    },
    {
      id: 'kid',
      name: '度假少女小葵',
      hello: ['我自己挑！', '我攒够零钱了。'],
      readySay: ['是这份吗？', '我想自己拿。'],
      thanks: ['我要拿给姐姐看。', '明天见！']
    }
  ],

  // 神秘皇室贵宾（小店好评度越高，出现概率越高，给予双倍以上金币+必掉钻石+概率掉奇物！）
  MYSTERY_CUSTOMERS: [
    {
      id: 'mystery_king',
      name: '蒙面皇室收藏家',
      hello: ['我只收成对的。', '这趟别声张。'],
      readySay: ['让我仔细瞧瞧。', '就是这件。'],
      thanks: ['收好，多谢。', '我会再来。'],
      angry: ['太迟了。']
    },
    {
      id: 'mystery_mermaid',
      name: '深海人鱼贵妃',
      hello: ['我得赶在退潮前走。', '这里能看见海底吗？'],
      readySay: ['别沾到海水。', '替我包严些。'],
      thanks: ['我带回海里去。', '改天来听我唱歌。'],
      angry: ['潮退了，我得走了。']
    },
    {
      id: 'mystery_pirate',
      name: '黄金宝藏船王',
      hello: ['船员在外头等。', '给我留个靠门的座。'],
      readySay: ['齐活了？', '都装一箱吧。'],
      thanks: ['这趟没白跑。', '下回靠岸再见。'],
      angry: ['拔锚了，不等了。']
    }
  ],

  // 票亭刮卡神器与幸运值道具（让手抠彩票更丝滑解压、中大奖率暴涨）
  LOTTERY_SCRAPERS: [
    { lv: 0, name: '指甲细抠', radius: 16, costCoins: 0, costGems: 0, desc: '细刮片' },
    { lv: 1, name: '贝母宽刮片', radius: 30, costCoins: 160, costGems: 0, desc: '宽刮片' },
    { lv: 2, name: '纯金宽刃铲', radius: 48, costCoins: 380, costGems: 0, desc: '加宽刮片' },
    { lv: 3, name: '海神镶钻金铲', radius: 68, costCoins: 0, costGems: 3, desc: '最宽刮片' }
  ],

  LOTTERY_BOOSTERS: [
    {
      id: 'luck_star',
      name: '海星幸运符',
      icon: 'tool_luck_clover',
      costCoins: 140,
      costGems: 0,
      luckAdd: 30,
      ticketAdd: 0,
      desc: '幸运 +30'
    },
    {
      id: 'luck_clover',
      name: '皇家四叶草圣徽',
      icon: 'tool_luck_clover',
      costCoins: 0,
      costGems: 2,
      luckAdd: 65,
      ticketAdd: 0,
      desc: '幸运 +65'
    },
    {
      id: 'xray_lens',
      name: '深海透视放大镜',
      icon: 'tool_xray_lens',
      costCoins: 120,
      costGems: 0,
      xrayAdd: 1,
      desc: '首站后使用，保下一段安全。'
    }
  ],

  // 道具定义。批量升阶是升级星的第二种用法。
  DIAMOND_SHOP_ITEMS: [
    {
      id: 'refresh_watch',
      name: '皇家换单怀表',
      cost: 1,
      tag: '换单补体力',
      tagColor: '#5c6bc0',
      desc: '换单不扣评分，新单金币 +25%，体力 +10。',
      needTarget: 'order'
    },
    {
      id: 'stamina_feast',
      name: '海神能量圣杯',
      cost: 2,
      tag: '体力 +60',
      tagColor: '#0284c7',
      desc: '体力 +60',
      needTarget: 'instant'
    },
    {
      id: 'magnet_cube',
      name: '磁力整理魔方',
      cost: 2,
      tag: '自动合成',
      tagColor: '#00897b',
      desc: '自动合成 1～7 级商品并整理棋盘。',
      needTarget: 'instant'
    },
    {
      id: 'split_scissors',
      name: '时光金剪刀',
      cost: 2,
      tag: '拆分',
      tagColor: '#00acc1',
      desc: '把 2～12 级商品拆成两件低一级的。',
      needTarget: 'item_splittable'
    },
    {
      id: 'golden_dice',
      name: '幻变点金骰',
      cost: 2,
      tag: '换品类',
      tagColor: '#7c3aed',
      desc: '换成订单需要的品类，等级不变。',
      needTarget: 'item_any'
    },
    {
      id: 'vip_perfume',
      name: '皇室招客香氛',
      cost: 3,
      tag: '邀请贵宾',
      tagColor: '#db2777',
      desc: '召来一位贵宾，需满足评分和名额。',
      needTarget: 'instant'
    },
    {
      id: 'rain_horn',
      name: '丰饶海螺号角',
      cost: 3,
      tag: '补货 6 件',
      tagColor: '#0d9488',
      desc: '获得 6 件 2～4 级商品。',
      needTarget: 'instant'
    },
    {
      id: 'mystery_box',
      name: '深海盲盒宝箱',
      cost: 3,
      tag: '开出 2～3 件',
      tagColor: '#1e88e5',
      desc: '开出 2～3 件 4～7 级商品。',
      needTarget: 'instant'
    },
    {
      id: 'frenzy_card',
      name: '狂暴暴击卡',
      cost: 4,
      tag: '×4 生产',
      tagColor: '#f44336',
      desc: '切到 ×4。接下来 22 次生产，跳级概率 45%。',
      needTarget: 'instant'
    },
    {
      id: 'chain_wand',
      name: '同源升华法杖',
      cost: 5,
      tag: '批量升级',
      tagColor: '#2563eb',
      desc: '最多 3 件同款同级的 1～8 级商品各升 1 级。',
      needTarget: 'item_wand'
    },
    {
      id: 'upgrade_star',
      name: '升级星',
      cost: 5,
      tag: '升 1 级',
      tagColor: '#ff9800',
      desc: '单件升 1 级，限 1～9 级。批量限 1～8 级同款同级，最多 3 件。',
      needTarget: 'item_upgradeable'
    },
    {
      id: 'copy_mirror',
      name: '复制魔镜',
      cost: 6,
      tag: '复制',
      tagColor: '#9c27b0',
      desc: '复制一件 1～9 级商品，需一个空格。',
      needTarget: 'item_upgradeable'
    },
    {
      id: 'royal_bell',
      name: '皇冠免单铃',
      cost: 8,
      tag: '金币翻倍',
      tagColor: '#e69500',
      desc: '不耗货，订单金币翻倍。无红钻，不计入手动目标。',
      needTarget: 'order'
    },
    {
      id: 'mythic_catalyst',
      name: '神话突破圣晶',
      cost: 9,
      tag: '高阶升级',
      tagColor: '#be123c',
      desc: '9～11 级商品升 1 级。该品类需已解锁 12 级。',
      needTarget: 'item_mythic'
    }
  ],

  // 玩家名店等级里程碑（升级既有丰厚礼包领取，又持续解锁新倍率、新玩法与经营特权！）
  LEVEL_MILESTONES: [
    {
      lv: 1,
      title: '海风小摊',
      unlockDesc: '仓库、游乐场和票亭开放。',
      rewards: { stamina: 0, coins: 0, diamonds: 0, tickets: 0 }
    },
    {
      lv: 2,
      title: '双倍生产',
      unlockDesc: '×2 出 2 级货。灯塔寻宝开放，珍珠记忆 90 金币。',
      rewards: { stamina: 30, coins: 5, diamonds: 1, tickets: 0 }
    },
    {
      lv: 3,
      title: '贵宾来访',
      unlockDesc: '顾客多等 15 秒。',
      rewards: { stamina: 35, coins: 8, diamonds: 1, tickets: 0, prop: 'refresh_watch' }
    },
    {
      lv: 4,
      title: '四倍生产',
      unlockDesc: '×4 出 3 级货。月夜岔路开放，接果子 180 金币。',
      rewards: { stamina: 40, coins: 10, diamonds: 1, tickets: 0, prop: 'magnet_cube' }
    },
    {
      lv: 5,
      title: '晴湾露台',
      unlockDesc: '订单金币 +10%，仓位 +1。宠物间 80 金币。',
      rewards: { stamina: 45, coins: 12, diamonds: 1, tickets: 0, prop: 'mystery_box', whSlot: 1 }
    },
    {
      lv: 6,
      title: '贵宾常来',
      unlockDesc: '贵宾到访率 +3%，票亭幸运加成共 10 点。',
      rewards: { stamina: 50, coins: 15, diamonds: 1, tickets: 0, prop: 'upgrade_star' }
    },
    {
      lv: 7,
      title: '八倍生产',
      unlockDesc: '×8 出 4 级货，仓位 +1。',
      rewards: { stamina: 55, coins: 18, diamonds: 2, tickets: 0, prop: 'copy_mirror', whSlot: 1 }
    },
    {
      lv: 8,
      title: '贵宾双席',
      unlockDesc: '可同时接待两位贵宾，订单金币再加 15%。',
      rewards: { stamina: 60, coins: 20, diamonds: 2, tickets: 0, prop: 'royal_bell' }
    },
    {
      lv: 9,
      title: '游乐场加餐',
      unlockDesc: '小游戏体力 +10%。',
      rewards: { stamina: 65, coins: 24, diamonds: 2, tickets: 0, prop: 'upgrade_star' }
    },
    {
      lv: 10,
      title: '丰收街坊',
      unlockDesc: '订单金币再加 25%，票亭幸运加成共 18 点。厨房 150 金币。',
      rewards: { stamina: 70, coins: 30, diamonds: 2, tickets: 0, prop: 'mythic_catalyst' }
    }
  ],

  getLevelMilestone(lv) {
    const found = this.LEVEL_MILESTONES.find((m) => m.lv === lv);
    if (found) return found;
    // 10 级后每 5 级一份大礼：多一格仓位、5 红钻和一件高级道具，道具轮换。
    const big = lv % 5 === 0;
    const gifts = ['royal_bell', 'mythic_catalyst', 'copy_mirror', 'frenzy_card'];
    return {
      lv,
      title: lv===15?"金霞海湾":lv===20?"灯塔港":big?"五级大礼":"升级奖励",
      unlockDesc: lv===15?"珍珠湾 280 金币。":lv===20?"观星台 480 金币。":big?"仓位、红钻和高级道具一次到账。":"下一份大礼在 "+Math.ceil(lv/5)*5+" 级。",
      rewards: {
        stamina: 20 + 5 * lv,
        coins: Math.min(900, 30 * (lv - 9)),
        diamonds: big ? 5 : 2,
        tickets: 0,
        ...(big && { prop: gifts[(lv / 5 - 3) % gifts.length], whSlot: 1 })
      }
    };
  },

  // 永久天赋（钻石升级，永久生效，跨版本存档永久保留！）
  TALENT_EFFECTS: [
    ...[
      ['reroll','换个客人','prop_refresh_watch',[1,2,3,4,5],[1,3,5,8,12],n=>'每天免费换单 '+n+' 次'],
      ['substitute','灵活交付','prop_chain_wand',[1,2,3,4,5],[3,5,8,12,18],n=>'每天替交 '+n+' 次，最高 8 级'],
      ['ward','守夜镜','charm1',[1,2,3,4,5],[2,4,6,9,14],n=>n?'阻止吸取并保护 '+Math.min(n,3)+' 格'+(n>3?'，并找回 '+(n-3)+' 粒速生种子':''):'减少伪人吸走的商品和损坏的格子'],
      ['irrigate','晨露喷淋','supply1',[2,4,6,8,12],[1,2,4,6,9],n=>'每天自动浇水 '+n+' 块田，优先于道具'],
      ['shortbreak','快速返场','extra0',[10,20,30,40,60],[2,4,7,10,15],n=>'同一项目领奖后休息 '+(120-n)+' 秒']
    ].map(([id,name,icon,levels,costs,describe])=>{
      const values=[0,...levels];
      return {id,name,icon,maxLv:5,costs,values,formatEffect(lv){return describe(this.values[lv])}};
    }),

    {
      id: 'order_gold',
      name: '金杯商盟',
      icon: 'talent_order_gold',
      tag: '订单金币永久加成',
      tagColor: '#e68a00',
      maxLv: 5,
      costs: [3, 5, 8, 12, 18],
      values: [0, 0.1, 0.2, 0.3, 0.4, 0.5],
      formatEffect: (lv) => `订单金币 +${Math.round(lv * 10)}%`
    },
    {
      id: 'arcade_stam',
      name: '潮汐聚能',
      icon: 'talent_arcade_stam',
      tag: '小游戏体力加成',
      tagColor: '#00897b',
      maxLv: 5,
      costs: [3, 5, 8, 12, 16],
      values: [0, 0.1, 0.2, 0.3, 0.4, 0.5],
      formatEffect: (lv) => `游乐场体力 +${Math.round(lv * 10)}%`
    },
    {
      id: 'crit_boost',
      name: '幸运母体',
      icon: 'talent_crit_boost',
      tag: '免费跳级暴击率',
      tagColor: '#43a047',
      maxLv: 5,
      costs: [4, 6, 9, 13, 18],
      values: [0, 0.04, 0.08, 0.12, 0.16, 0.20],
      formatEffect: (lv) => `生成器暴击 +${lv * 4}%`
    },
    {
      id: 'merge_gold',
      name: '点石成金',
      icon: 'talent_merge_gold',
      tag: '合成自动爆金币',
      tagColor: '#f57c00',
      maxLv: 5,
      costs: [3, 5, 7, 10, 14],
      values: [0, 0.04, 0.08, 0.12, 0.16, 0.20],
      formatEffect: (lv) => `合成得金币概率 +${lv*4}%`
    },
    {
      id: 'wh_discount',
      name: '皇家仓储',
      icon: 'talent_wh_discount',
      tag: '扩容打折+卖出溢价',
      tagColor: '#1e88e5',
      maxLv: 5,
      costs: [2, 4, 6, 9, 12],
      values: [0, 0.15, 0.28, 0.40, 0.50, 0.60],
      formatEffect: (lv) => `仓库扩容费立减 ${[0,15,28,40,50,60,65,70,75,80,85][lv]}%，卖出棋子金币 +${lv * 40}%`
    },
    {
      id: 'vip_gem',
      name: '皇室贵宾',
      icon: 'talent_vip_gem',
      tag: '交单赠红钻',
      tagColor: '#ab47bc',
      maxLv: 5,
      costs: [4, 7, 10, 14, 20],
      values: [0, 0.02, 0.04, 0.06, 0.08, 0.10],
      formatEffect: (lv) => `亲手交付含 5 级以上物品的订单，额外获 1 红钻的概率 +${lv * 2}%`
    },
    ...[
      ['patience','海风茶座','extra0','经营','新客耐心基础值',6,' 秒',[2,3,5,7,10]],
      ['tips','熟客小费','supply9','经营','小费率',2,'%',[1,2,3,4,6]],
      ['farm_time','园艺手册','supply1','农场','作物生长用时',-3,'%',[2,4,6,9,12]],
      ['harvest','丰收季','supply2','农场','收获体力',6,'%',[2,4,6,9,12]],
      ['cooking','私房菜谱','pan0','厨房','料理体力',6,'%',[2,4,6,9,12]],
      ['pearls','养珠人','shell_9','海湾','珍珠体力和金币',8,'%',[2,3,5,7,9]],
      ['courier','快爪配送','care5','伙伴','送货伙伴送货间隔',-3,' 秒',[2,4,6,9,12]],
      ['welcome','门口迎宾','care0','伙伴','有伙伴在岗时，新客等待时间',3,' 秒',[1,2,4,6,9]],
      ['charm_tip','招牌卖萌','care2','伙伴','有伙伴在岗时，小费率',1,'%',[2,3,5,7,10]],
      ['comfort','急单安抚','care3','伙伴','送货伙伴每次送货，最急一单续时',2,' 秒',[2,4,6,9,12]],
      ['trail','近海航线','care4','伙伴','每次探险用时',-2,' 分钟',[2,4,6,9,12]],
      ['treasure','寻宝笔记','care7','伙伴','每次探险金币',4,'',[1,2,3,4,6]]
    ].map(([id,name,icon,group,tag,step,unit,costs])=>({
      id,name,icon,group,tag,costs,maxLv:costs.length,
      values:Array.from({length:costs.length+1},(_,i)=>Math.abs(step)*i/(unit==='%'?100:1)),
      formatEffect:lv=>tag+' '+(step<0&&lv?'−':'+')+Math.abs(step)*lv+unit
    }))
  ].map(t => {
    // Keep levels 1–5 and their original prices for existing saves.
    const tail = {
      shortbreak:[66,72,78,84,90],
      irrigate:[15,18,22,26,32],
      wh_discount:[.65,.70,.75,.80,.85]
    }[t.id] || Array.from({length:5}, (_,i) => +(t.values[5]*(6+i)/5).toFixed(3));
    return {...t, maxLv:10, values:[...t.values,...tail],
      costs:[...t.costs,...[1.25,1.55,1.9,2.3,2.8].map(f=>Math.ceil(t.costs[4]*f))]};
  }),

  // 金币装扮精品：5套定制棋盘主题 + 5款动态吧台招财摆件
  BOARD_SKINS: [
    {
      id: 'jade',
      name: '翡翠海岸棋盘',
      icon: 'ui_book',
      cost: 0,
      desc: '翡翠绿'
    },
    {
      id: 'coral',
      name: '珊瑚珍珠粉晶盘',
      icon: 'skin_coral',
      cost: 390,
      desc: '樱花粉'
    },
    {
      id: 'bamboo',
      name: '椰林假日原木盘',
      icon: 'skin_bamboo',
      cost: 630,
      desc: '竹编纹'
    },
    {
      id: 'sapphire',
      name: '深海琉璃星夜盘',
      icon: 'skin_sapphire',
      cost: 870,
      desc: '深海蓝'
    },
    {
      id: 'royal',
      name: '皇室鎏金琥珀盘',
      icon: 'skin_royal',
      cost: 1380,
      desc: '琥珀金'
    }
  ],

  COUNTER_ORNAMENTS: [
    {
      id: 'cat',
      name: '珍珠招财金猫',
      icon: 'orn_cat',
      cost: 220,
      tipBonus: 0.05,
      say: '喵~ 招财进宝，客似云来！',
      desc: '收藏后小费 +5%'
    },
    {
      id: 'pineapple',
      name: '扶桑菠萝花灯',
      icon: 'orn_pineapple',
      cost: 340,
      tipBonus: 0.05,
      say: '暖洋洋的海岛花香飘满屋~',
      desc: '收藏后小费 +5%'
    },
    {
      id: 'jelly',
      name: '幻海荧光水母球',
      icon: 'orn_jelly',
      cost: 480,
      tipBonus: 0.06,
      say: '咕噜噜~ 梦幻水母在发光呢！',
      desc: '收藏后小费 +6%'
    },
    {
      id: 'helm',
      name: '领航黄金罗盘舵',
      icon: 'orn_helm',
      cost: 660,
      tipBonus: 0.07,
      say: '顺风满帆，黄金万两！',
      desc: '收藏后小费 +7%'
    },
    {
      id: 'mermaid',
      name: '人鱼珍珠八音盒',
      icon: 'orn_mermaid',
      cost: 880,
      tipBonus: 0.08,
      say: '叮咚~ 听，大海的祝福旋律！',
      desc: '收藏后小费 +8%'
    }
  ]
};

// New lines use the same unlock, discovery, upgrade and order rules as the original five.
for (const [id,name,source,price,color,names] of [
 ['flora','海岛花艺','鲜花小推车',250,'#de628b','花种 嫩芽 小雏菊 向日葵 郁金香 红玫瑰 薰衣草束 蝴蝶兰 海风花篮 新娘捧花 蔷薇拱门 琉璃花房'],
 ['toy','童趣玩具','彩虹玩具箱',480,'#ffad32','彩色陀螺 木积木 小黄鸭 风车 绒绒兔 红色小车 泰迪熊 彩虹风筝 木摇马 蒸汽小火车 旋转木马 梦幻城堡'],
 ['music','海风乐器','老式留声机',780,'#9679d2','木哨 手摇铃 铃鼓 陶笛 口琴 小军鼓 尤克里里 小提琴 金色萨克斯 天使竖琴 三角钢琴 大教堂管风琴'],
 ['pottery','手作陶艺','海湾拉坯台',1060,'#4998c6','陶泥 素陶杯 彩绘碟 青瓷马克杯 海蓝碗 莲花盘 花枝水壶 繁花茶壶 青花瓶 宫廷茶具 金纹宝罐 玲珑瓷塔']
]){
 const line=names.split(' ');
 GAME_DATA.CHAINS[id]={id,name,index:GAME_DATA.CHAIN_ORDER.length,badgeColor:color,bgTint:'#fff8ed',
 generator:{id:'gen_'+id,name:source,desc:'制作'+name,unlockCost:price,upgradeBaseCost:Math.round(180+price*.35)},
 items:line.map((item,i)=>({level:i+1,name:item,desc:i===11?'已满级':(i>=9?'工坊解锁 · ':'')+'合成'+line[i+1]}))};
 GAME_DATA.CHAIN_ORDER.push(id)
}

// Old price schedules also value ranks in v5 saves. A single upgrade now
// advances all effects in a track; presentation and gameplay read the same rank.
GAME_DATA.effectById = Object.fromEntries(GAME_DATA.TALENT_EFFECTS.map(t => [t.id, t]));
GAME_DATA.trackFor = {};
GAME_DATA.PERMANENT_TALENTS = [
  ['经营','换个客人','reroll'],
  ['经营','海风茶座','patience'],
  ['经营','金杯商盟','order_gold','tips'],
  ['经营','皇家仓储','wh_discount'],
  ['经营','贵宾回礼','vip_gem'],
  ['经营','守夜镜','ward'],
  ['合成','灵活交付','substitute'],
  ['合成','巧手合成','crit_boost','merge_gold'],
  ['家园','园艺手册','farm_time','irrigate'],
  ['家园','丰收宴','harvest','cooking','pearls'],
  ['伙伴','快爪配送','courier'],
  ['伙伴','寻宝航线','trail','treasure'],
  ['游乐场','快速返场','shortbreak'],
  ['游乐场','潮汐聚能','arcade_stam']
].map(([group,name,...ids])=>{
  const effects=ids.map(id=>GAME_DATA.effectById[id]);
  const main=effects[0];
  for(const id of ids) GAME_DATA.trackFor[id]=main.id;
  return {...main,name,group,ids,
    formatEffect:lv=>effects.map(t=>t.formatEffect(lv)).join(' · '),
  };
});
