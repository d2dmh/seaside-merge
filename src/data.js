// 海滨假日集市 - 核心数值、8大钻石奇物、永久天赋、金币棋盘/摆件装扮与多物品复杂订单体系
window.GAME_DATA = {
  BOARD_COLS: 7,
  BOARD_ROWS: 9,

  INITIAL_WAREHOUSE_SLOTS: 6,
  progressReward(score,goal){
    if(score<=0)return 0;
    return Math.max(1,Math.floor(55*score/goal));
  },
  flightReward(seconds,kills,waves){
    return Math.max(waves?55:0,Math.floor(seconds*1.3)+Math.floor(kills/4)+waves*8);
  },
  grillReward(level,rescues,streak){
    return 50+Math.max(0,level-1)+Math.max(0,15-rescues*5)+streak*5;
  },
  xpGoal(lv){return 80+45*(lv-1)},
  shopFee(lv){return lv<=5 ? 30*2**(lv-1):480+160*(lv-5)},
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
    const base = [0, 2, 4, 7, 12, 19, 32, 53, 86, 135, 212, 345, 550];
    const chainBonus = 1 + chainUnlockIndex * 0.05;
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
        desc: '点击消耗体力，源源不断冲刷出海滩贝壳珍宝。',
        unlockCost: 0,
        upgradeBaseCost: 180
      },
      items: [
        { level: 1, name: '灰扑扑碎贝壳', desc: '海浪冲上岸的普通小碎壳，毫不起眼。' },
        { level: 2, name: '细纹小沙螺', desc: '带着浅褐色螺旋纹路的小海螺。' },
        { level: 3, name: '暖橘海扇贝', desc: '色泽温暖的扇形贝壳，纹路整齐。' },
        { level: 4, name: '斑点虎斑螺', desc: '外壳光滑如瓷，点缀着可爱的斑点。' },
        { level: 5, name: '粉彩鹦鹉螺', desc: '泛着淡淡粉紫色珠光的螺旋奇贝。' },
        { level: 6, name: '月光珍珠贝', desc: '轻轻张开的贝母中孕育着温润白珍珠。' },
        { level: 7, name: '鎏金号角螺', desc: '镶嵌金丝纹理的礼仪海螺，光彩照人。' },
        { level: 8, name: '紫晶珊瑚宝贝', desc: '与深海紫水晶共生的梦幻珊瑚珍贝。' },
        { level: 9, name: '人鱼双珠圣贝', desc: '流转极光色泽，托起粉金双色宝珠。' },
        { level: 10, name: '深海海神皇冠巨贝', desc: '10级传说珍宝！商店解锁突破后可继续向12级进化！' },
        { level: 11, name: '极光琉璃龙宫圣螺', desc: '11级神话秘宝！悬浮星河宝珠与金纹雕花的琉璃圣螺！' },
        { level: 12, name: '亚特兰蒂斯创世神殿贝', desc: '12级终极传世神话！内蕴微缩海底黄金宫殿与海王圣冠！' }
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
        desc: '浓香四溢的吧台机器，调制从冰饮到皇家下午茶。',
        unlockCost: 140,
        upgradeBaseCost: 240
      },
      items: [
        { level: 1, name: '纸杯凉白开', desc: '最朴素的一次性纸杯饮用水。' },
        { level: 2, name: '意式浓缩黑咖', desc: '小巧瓷杯盛着浓郁提神的黑咖啡。' },
        { level: 3, name: '鲜榨冰柠水', desc: '冰块叮当响，插着新鲜黄柠檬片。' },
        { level: 4, name: '拉花卡布奇诺', desc: '绵密奶泡上画着精致的爱心拉花。' },
        { level: 5, name: '焦糖冰玛奇朵', desc: '玻璃梅森杯淋满香甜焦糖酱。' },
        { level: 6, name: '草莓云顶奶昔', desc: '高脚杯顶着粉嫩奶油山与鲜红草莓。' },
        { level: 7, name: '抹茶雪顶冰沙', desc: '翠绿宇治抹茶配脆皮威化卷。' },
        { level: 8, name: '落日热带果茶桶', desc: '插着小阳伞与菠萝片的缤纷假日特调。' },
        { level: 9, name: '极光星空微醺饮', desc: '紫蓝星空渐变水晶杯，星光闪烁。' },
        { level: 10, name: '皇家金箔下午茶圣爵', desc: '10级传说特调！商店解锁突破后可继续向12级进化！' },
        { level: 11, name: '月神甘露水晶喷泉塔', desc: '11级神话佳酿！三层金玫瑰水晶塔流淌璀璨星光甘露！' },
        { level: 12, name: '奥林匹斯众神琼浆圣樽', desc: '12级终极传世神话！环绕金色星轨的镶钻神王双耳圣爵！' }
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
        desc: '热气腾腾的红砖烤炉，烤出令人幸福的甜点。',
        unlockCost: 340,
        upgradeBaseCost: 320
      },
      items: [
        { level: 1, name: '粗麦小面团', desc: '刚发酵好的朴素原味小餐包。' },
        { level: 2, name: '黄金切片吐司', desc: '烤得外酥里嫩的金黄切片吐司。' },
        { level: 3, name: '法式黄油可颂', desc: '层层起酥、黄油香气扑鼻的牛角包。' },
        { level: 4, name: '草莓糖霜甜甜圈', desc: '淋满粉红草莓酱与彩虹糖针。' },
        { level: 5, name: '樱桃纸杯蛋糕', desc: '螺旋奶油顶上放着一颗红樱桃。' },
        { level: 6, name: '莓果千层慕斯', desc: '丝滑奶油夹着草莓的精致拿破仑酥。' },
        { level: 7, name: '法式马卡龙花塔', desc: '粉绿金三色堆叠的少女心甜点塔。' },
        { level: 8, name: '焦糖布丁圣代盅', desc: '水晶碗盛着焦糖布丁、鲜果与脆卷。' },
        { level: 9, name: '鲜果双层庆典蛋糕', desc: '铺满草莓奇异果与金丝带的双层蛋糕。' },
        { level: 10, name: '皇家天鹅三层婚礼蛋糕', desc: '10级传说甜品！商店解锁突破后可继续向12级进化！' },
        { level: 11, name: '童话旋转木马城堡巨糕', desc: '11级神话甜点！粉金尖顶糖艺城堡配黄金旋转木马！' },
        { level: 12, name: '凡尔赛金翼圣冕盛宴塔', desc: '12级终极传世神话！黄金羽翼拱卫钻石皇冠的五层宫廷圣糕！' }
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
        desc: '精致的粉色化妆珠宝匣，雕琢皇室级璀璨珠宝。',
        unlockCost: 680,
        upgradeBaseCost: 440
      },
      items: [
        { level: 1, name: '蒙尘粗原石', desc: '灰扑扑的未打磨矿石，隐约透出一丝微光。' },
        { level: 2, name: '素雅细银戒', desc: '打磨光滑的简约纯银指环。' },
        { level: 3, name: '贝母月牙耳坠', desc: '随海风轻晃的月牙形珍珠耳饰。' },
        { level: 4, name: '海风珍珠手链', desc: '圆润白珍珠串联金扣的优雅手链。' },
        { level: 5, name: '蜜蜡琥珀胸针', desc: '复古铜托镶嵌着温暖透亮的金琥珀。' },
        { level: 6, name: '海洋之心蓝宝坠', desc: '深邃心形切割蓝宝石金项链。' },
        { level: 7, name: '帝王翠玉金镯', desc: '通透翠绿玉镯镶嵌纯金雕花纹。' },
        { level: 8, name: '绯红鸽血宝项链', desc: '华贵夺目的红宝石珍珠宫廷项链。' },
        { level: 9, name: '星辰钻石黄金胸权', desc: '璀璨巨钻绽放太阳星芒的皇家佩饰。' },
        { level: 10, name: '永恒女王璀璨皇冠', desc: '10级传说珠宝！商店解锁突破后可继续向12级进化！' },
        { level: 11, name: '太阳神阿波罗星耀权杖', desc: '11级神话国宝！黄金天使双翼托起炽阳巨钻的皇室神杖！' },
        { level: 12, name: '永恒星河女皇圣冕礼台', desc: '12级终极传世神话！银翼蓝宝帝冠与星辰钻链至高圣物！' }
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
        desc: '满载冰鲜海产的木桶，烹制顶级海岸海鲜大餐。',
        unlockCost: 1180,
        upgradeBaseCost: 580
      },
      items: [
        { level: 1, name: '盐渍小鱼干', desc: '海边晒干的一条小小银鱼。' },
        { level: 2, name: '铁板烤鱿鱼串', desc: '刷满秘制酱汁、滋滋冒香的鱿鱼串。' },
        { level: 3, name: '柠香鲜虾轻食碗', desc: 'Q弹大虾配鲜嫩生菜与柠檬角。' },
        { level: 4, name: '黄金炸鱼薯条', desc: '酥脆金黄炸鱼柳配现炸粗薯条。' },
        { level: 5, name: '蒜蓉粉丝蒸扇贝', desc: '蒜香扑鼻的海扇贝三拼圆盘。' },
        { level: 6, name: '奶油芝士焗蟹斗', desc: '红亮蟹壳里盛满浓香金黄芝士蟹肉。' },
        { level: 7, name: '极上三文鱼刺身船', desc: '桧木船满载厚切三文鱼与晶莹鱼籽。' },
        { level: 8, name: '金汤鲍鱼佛跳墙', desc: '官窑青瓷盅慢炖鲜鲍与浓醇金汤。' },
        { level: 9, name: '火焰黄油波士顿龙虾', desc: '整只鲜红大龙虾配香草柠檬银盘。' },
        { level: 10, name: '至尊海王满汉海鲜塔', desc: '10级传说盛宴！商店解锁突破后可继续向12级进化！' },
        { level: 11, name: '鎏金龙船鱼子酱御宴', desc: '11级神话御膳！纯金龙头宝船满载金鱼子酱、海胆与刺身玫瑰！' },
        { level: 12, name: '波塞冬水晶宫海神祭坛', desc: '12级终极传世神话！三叉戟冰晶神殿托起金帝王蟹与红龙虾王！' }
      ],
      mythicUnlock: { coins: 1350, gems: 10, title: '海鲜神话突破秘卷' }
    }
  },

  CHAIN_ORDER: ['shell', 'drink', 'bakery', 'jewelry', 'seafood'],

  CUSTOMERS: [
    {
      id: 'raccoon',
      name: '吃货小浣熊',
      hello: ['闻到香味跑来啦~', '今天有什么亮晶晶的？'],
      readySay: ['哇！全部凑齐啦！', '口水都要流下来啦！'],
      thanks: ['太香啦！给你大红包！', '抱走咯，下次还来！']
    },
    {
      id: 'grandma',
      name: '慈祥梅奶奶',
      hello: ['来挑一桌好礼带回家~', '小店今天真热闹呀！'],
      readySay: ['看着真精致呀~', '正好凑齐啦，真棒！'],
      thanks: ['手艺真好，辛苦啦孩子！', '孩子们一定超喜欢！']
    },
    {
      id: 'girl',
      name: '海岛女孩莉莉',
      hello: ['海滩姐妹派对大采购！', '想点几样超好看的招牌~'],
      readySay: ['哇，颜值满分！', '快给我打包吧~'],
      thanks: ['拍照太出片啦，爱你！', '满分好评，超开心！']
    },
    {
      id: 'surfer',
      name: '冲浪少年阿杰',
      hello: ['刚冲完大浪来大补给！', '老板，来套拿手好货！'],
      readySay: ['酷！就是这几样！', '速度真快呀！'],
      thanks: ['满血复活！太爽啦！', '谢啦老板，冲浪去咯！']
    },
    {
      id: 'lady',
      name: '贵妇薇薇安',
      hello: ['准备办一场海滨晚宴。', '把店里的精品都配齐吧~'],
      readySay: ['嗯，成色非常完美！', '深得我心，快呈上来~'],
      thanks: ['品味绝佳，重重有赏！', '果然没让我失望~']
    },
    {
      id: 'captain',
      name: '老船长胡克',
      hello: ['水手们靠岸开庆功宴咯！', '哈哈，老朋友我来啦！'],
      readySay: ['好家伙，真丰盛！', '快端上来吧！'],
      thanks: ['痛快！赏金拿好咯！', '跑遍七大洋数你最棒！']
    },
    {
      id: 'chef',
      name: '主厨皮埃尔',
      hello: ['来品鉴一下全套出品~', '今天想找点灵感！'],
      readySay: ['喔！大师级的色泽！', '火候太到位了！'],
      thanks: ['无可挑剔的杰作！致敬！', '太惊艳了，完美！']
    },
    {
      id: 'kid',
      name: '度假少女小葵',
      hello: ['哇～每样都好想要呀！', '老板你好呀，想点这些~'],
      readySay: ['耶！终于等到了！', '好漂亮呀，快给我~'],
      thanks: ['好开心呀，谢谢老板！', '太喜欢啦，拜拜～']
    }
  ],

  // 神秘皇室贵宾（小店好评度越高，出现概率越高，给予双倍以上金币+必掉钻石+概率掉奇物！）
  MYSTERY_CUSTOMERS: [
    {
      id: 'mystery_king',
      name: '蒙面皇室收藏家',
      hello: ['听闻贵店好评如潮，特来寻宝~', '按时备齐珍品，皇室重金双倍奉上！'],
      readySay: ['妙极！这成色果真名不虚传！', '快呈上来，黄金美钻都归你！'],
      thanks: ['痛快！巨额赏金与美钻彩券请收好！', '满分名店！本王还会再临！'],
      angry: ['久等无果，实在有负盛名，差评！']
    },
    {
      id: 'mystery_mermaid',
      name: '深海人鱼贵妃',
      hello: ['慕名浮上海湾，想品鉴店里招牌~', '若能准时献上，必赠深海秘宝！'],
      readySay: ['哇～连珊瑚宫都难得一见呢！', '太美啦，快把珍珠美钻收下~'],
      thanks: ['太惊艳啦！收下人鱼的祝福！', '不愧是海湾口碑第一名店~'],
      angry: ['潮水都要退了还没做好，差评咯…']
    },
    {
      id: 'mystery_pirate',
      name: '黄金宝藏船王',
      hello: ['整片七大洋都在夸你家口碑！', '准点交货，老子的宝石箱任你拿！'],
      readySay: ['哈哈！手脚真麻利，成色绝佳！', '好家伙，准备接我的大宝箱吧！'],
      thanks: ['豪爽！这份谢礼请收下！', '好口碑名不虚传，痛快！'],
      angry: ['磨磨蹭蹭误了老子船期，差评！']
    }
  ],

  // 票亭刮卡神器与幸运值道具（让手抠彩票更丝滑解压、中大奖率暴涨）
  LOTTERY_SCRAPERS: [
    { lv: 0, name: '指甲细抠', radius: 16, costCoins: 0, costGems: 0, desc: '默认细笔触，需要耐心一点点抠开涂层' },
    { lv: 1, name: '贝母宽刮片', radius: 30, costCoins: 160, costGems: 0, desc: '刮痕宽度翻倍，手抠顺滑省力' },
    { lv: 2, name: '纯金宽刃铲', radius: 48, costCoins: 380, costGems: 0, desc: '宽大金铲带金粉轨迹，横扫超解压' },
    { lv: 3, name: '海神镶钻金铲', radius: 68, costCoins: 0, costGems: 3, desc: '至尊超宽黄金刮铲，两三下丝滑抠净全卡！' }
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
      desc: '立即提升 +30 点幸运值，显著提高刮刮乐高倍、老虎机三连与寻宝成功率！'
    },
    {
      id: 'luck_clover',
      name: '皇家四叶草圣徽',
      icon: 'tool_luck_clover',
      costCoins: 0,
      costGems: 2,
      luckAdd: 65,
      ticketAdd: 0,
      desc: '立即暴涨 +65 点幸运值！提升金贝三连和钻石大奖机会。'
    },
    {
      id: 'xray_lens',
      name: '深海透视放大镜',
      icon: 'tool_xray_lens',
      costCoins: 120,
      costGems: 0,
      xrayAdd: 1,
      desc: '抵达第一座灯塔后使用，可安全通过下一段航线。'
    }
  ],

  // 16款皇家奇物道具（可购买即刻发动或存入个人背包随时使用）
  DIAMOND_SHOP_ITEMS: [
    {
      id: 'refresh_watch',
      name: '皇家换单怀表',
      cost: 1,
      tag: '免差评换单+体力',
      tagColor: '#5c6bc0',
      desc: '点选任意一位顾客免差评礼貌换单，立刻招来满耐心且赏金 +25% 的新客人，并恢复 10 点体力！',
      needTarget: 'order'
    },
    {
      id: 'time_hourglass',
      name: '琥珀定格沙漏',
      cost: 2,
      tag: '全员延时',
      tagColor: '#d97706',
      desc: '立即为吧台所有等候顾客延长 +150秒 耐心时间。',
      needTarget: 'instant'
    },
    {
      id: 'stamina_feast',
      name: '海神能量圣杯',
      cost: 2,
      tag: '秒充⚡6体力',
      tagColor: '#0284c7',
      desc: '立即恢复 60 点体力。',
      needTarget: 'instant'
    },
    {
      id: 'magnet_cube',
      name: '磁力整理魔方',
      cost: 2,
      tag: '一键连合整理',
      tagColor: '#00897b',
      desc: '立即将棋盘上所有可合成的 1～7 级散落棋子自动连环合并，并按系列与等级整齐归位！',
      needTarget: 'instant'
    },
    {
      id: 'split_scissors',
      name: '时光金剪刀',
      cost: 2,
      tag: '合过头救星',
      tagColor: '#00acc1',
      desc: '点选棋盘上任意 2～12 级物品，咔嚓无损拆回 2 个低一级的物品，救急交单！',
      needTarget: 'item_splittable'
    },
    {
      id: 'golden_dice',
      name: '幻变点金骰',
      cost: 2,
      tag: '同级定向变身',
      tagColor: '#7c3aed',
      desc: '点选棋盘上任意物品，将其同等级精准变身为当前顾客订单最急需系列的同级精品！',
      needTarget: 'item_any'
    },
    {
      id: 'vip_perfume',
      name: '皇室招客香氛',
      cost: 3,
      tag: '必招神秘贵宾',
      tagColor: '#db2777',
      desc: '评分和剩余名额允许时，召唤一位神秘顾客。',
      needTarget: 'instant'
    },
    {
      id: 'rain_horn',
      name: '丰饶海螺号角',
      cost: 3,
      tag: '狂喷6件素材',
      tagColor: '#0d9488',
      desc: '吹响丰饶号角，在棋盘空位一口气喷涌出 6 件已解锁系列的 2～4 级合成素材！',
      needTarget: 'instant'
    },
    {
      id: 'ticket_bundle',
      name: '黄金彩券礼匣',
      cost: 3,
      tag: '幸运 +55',
      tagColor: '#ca8a04',
      desc: '开启后增加 55 点票亭幸运值。',
      needTarget: 'instant'
    },
    {
      id: 'mystery_box',
      name: '深海盲盒宝箱',
      cost: 3,
      tag: '爆2~3件高阶',
      tagColor: '#1e88e5',
      desc: '在棋盘空位惊喜开出 2～3 件已解锁系列的 4～7 级精品（优先命中订单需求）！',
      needTarget: 'instant'
    },
    {
      id: 'frenzy_card',
      name: '狂暴暴击卡',
      cost: 4,
      tag: '×4喷发+跳级',
      tagColor: '#f44336',
      desc: '立即激活 ×4 高倍率并充能 22 次狂暴产出：点击生成器 45% 超高概率免费跳级暴击！',
      needTarget: 'instant'
    },
    {
      id: 'chain_wand',
      name: '同源升华法杖',
      cost: 5,
      tag: '批量群体升1级',
      tagColor: '#2563eb',
      desc: '点选棋盘上任意 1～8 级物品，棋盘上所有与它同款同级的物品（最多 3 件）同时免费升 1 级！',
      needTarget: 'item_wand'
    },
    {
      id: 'upgrade_star',
      name: '万能升级星',
      cost: 5,
      tag: '冲10级神技',
      tagColor: '#ff9800',
      desc: '点选棋盘上任意 1～9 级物品，直接无消耗升 1 级！（对8-9级使用狂省上百体力）',
      needTarget: 'item_upgradeable'
    },
    {
      id: 'copy_mirror',
      name: '复制魔镜',
      cost: 6,
      tag: '高阶秒凑一对',
      tagColor: '#9c27b0',
      desc: '点选棋盘上任意 1～9 级物品，立即在空格复制出一件同款同级物品！',
      needTarget: 'item_upgradeable'
    },
    {
      id: 'royal_bell',
      name: '皇冠免单铃',
      cost: 8,
      tag: '秒单+双倍金币',
      tagColor: '#e69500',
      desc: '点选当前任意一位顾客（含3~4件豪华或传说大单！），免消耗物品直接秒杀完成并领双倍金币！',
      needTarget: 'order'
    },
    {
      id: 'mythic_catalyst',
      name: '神话突破圣晶',
      cost: 9,
      tag: '直升11~12神品',
      tagColor: '#be123c',
      desc: '传世至宝！点选任意已解锁12级上限系列的 9～11 级珍宝，直接突破升 1 级（直达11或12级神话）！',
      needTarget: 'item_mythic'
    }
  ],

  // 玩家名店等级里程碑（升级既有丰厚礼包领取，又持续解锁新倍率、新玩法与经营特权！）
  LEVEL_MILESTONES: [
    {
      lv: 1,
      title: '海风启航小摊',
      unlockDesc: '开启 7×9 合成棋盘、海滨保鲜仓库、街机赚体力与票亭刮刮乐/老虎机/大轮盘',
      rewards: { stamina: 0, coins: 0, diamonds: 0, tickets: 0 }
    },
    {
      lv: 2,
      title: '新秀阳光甜水铺',
      unlockDesc: '解锁【×2 翻倍体力档（直出2级）】+ 票亭解锁【幽灵船灯塔寻宝】。可购买珍珠记忆（90 金币）。',
      rewards: { stamina: 30, coins: 5, diamonds: 1, tickets: 0 }
    },
    {
      lv: 3,
      title: '海湾口碑人气店',
      unlockDesc: '正式开启【神秘皇室贵宾造访特权】+ 全店顾客耐心时间永久 +15秒。',
      rewards: { stamina: 35, coins: 8, diamonds: 1, tickets: 0, prop: 'refresh_watch' }
    },
    {
      lv: 4,
      title: '金龙潮音游艺馆',
      unlockDesc: '解锁【×4 极速喷发档（直出3级）】+ 票亭解锁高额【月夜岔路】。可购买海湾接果子（180 金币）。',
      rewards: { stamina: 40, coins: 10, diamonds: 1, tickets: 0, prop: 'magnet_cube' }
    },
    {
      lv: 5,
      title: '星耀假日名厨坊',
      unlockDesc: '解锁【名店星级分红：所有订单金币永久 +10%】+ 免费赠送 1 个保鲜仓库槽位！可用 80 金币开放宠物间。',
      rewards: { stamina: 45, coins: 12, diamonds: 1, tickets: 0, prop: 'mystery_box', whSlot: 1 }
    },
    {
      lv: 6,
      title: '碧海皇家珍宝阁',
      unlockDesc: '解锁【神秘贵宾概率额外 +3%】+ 票亭等级幸运加成达到 +10。',
      rewards: { stamina: 50, coins: 15, diamonds: 1, tickets: 0, prop: 'upgrade_star' }
    },
    {
      lv: 7,
      title: '深海狂飙传奇店',
      unlockDesc: '解锁【×8 神话狂飙档（耗8体力直出4级棋子！）】+ 免费再赠 1 个仓库槽位！',
      rewards: { stamina: 55, coins: 18, diamonds: 2, tickets: 0, prop: 'copy_mirror', whSlot: 1 }
    },
    {
      lv: 8,
      title: '亚特兰蒂斯商会',
      unlockDesc: '解锁【双神秘贵宾同台特权（吧台可同时坐2位神秘皇室土豪！）】+ 订单金币再 +15%！',
      rewards: { stamina: 60, coins: 20, diamonds: 2, tickets: 0, prop: 'royal_bell' }
    },
    {
      lv: 9,
      title: '黄金海王盛宴厅',
      unlockDesc: '解锁【街机大师荣耀：所有小游戏结算体力额外 +10%】！',
      rewards: { stamina: 65, coins: 24, diamonds: 2, tickets: 0, prop: 'chain_wand' }
    },
    {
      lv: 10,
      title: '四海至尊海王圣殿',
      unlockDesc: '解锁【海王金冕终极特权：全店订单金币再 +25% & 票亭等级幸运加成达到 +18】！可用 150 金币开放厨房。',
      rewards: { stamina: 70, coins: 30, diamonds: 2, tickets: 0, prop: 'mythic_catalyst' }
    }
  ],

  getLevelMilestone(lv) {
    const found = this.LEVEL_MILESTONES.find((m) => m.lv === lv);
    if (found) return found;
    return {
      lv,
      title: `海王巅峰殿堂 · ${lv}阶`,
      unlockDesc: lv===15?"可用 280 金币开放珍珠湾。":lv===20?"可用 480 金币开放观星台。":"订单金币累计加成 +50%。",
      rewards: { stamina: 20 + 5 * lv, coins: 30, diamonds: 2, tickets: 0 }
    };
  },

  // 永久天赋（钻石升级，永久生效，跨版本存档永久保留！）
  PERMANENT_TALENTS: [
    ...[
      ['reroll','换个客人','prop_refresh_watch',[1,2,3,4,5],[1,3,5,8,12],n=>'每天免费换单 '+n+' 次，点棋盘上方「道具」使用'],
      ['substitute','灵活交付','prop_chain_wand',[1,2,3,4,5],[3,5,8,12,18],n=>'每天 '+n+' 次，用同系列低一级商品补最后一件，最高可替代 8 级'],
      ['ward','守夜镜','charm1',[1,2,3,4,5],[2,4,6,9,14],n=>n?'阻止吸取并保护 '+Math.min(n,3)+' 格'+(n>3?'，并找回 '+(n-3)+' 粒速生种子':''):'减少伪人吸走的商品和损坏的格子'],
      ['irrigate','晨露喷淋','supply1',[2,4,6,8,12],[1,2,4,6,9],n=>'每天自动浇水 '+n+' 块田，优先于道具'],
      ['shortbreak','快速返场','extra0',[10,20,30,40,60],[2,4,7,10,15],n=>'每局后休息 '+(120-n)+' 秒']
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
      formatEffect: (lv) => `所有顾客订单金币赏金永久 +${Math.round(lv * 10)}%`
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
      formatEffect: (lv) => `所有街机闯关结算体力永久 +${Math.round(lv * 10)}%`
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
      formatEffect: (lv) => `全部生成器点击免费跳级概率永久 +${lv * 4}%`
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
      formatEffect: (lv) => `每次合成有 ${lv*4}% 概率当场爆出额外金币`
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
      ['patience','海风茶座','extra0','经营','新订单等待时间',6,' 秒',[2,3,5,7,10]],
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
      desc: '经典温润的海滨翡翠青绿棋盘，清新护眼。'
    },
    {
      id: 'coral',
      name: '珊瑚珍珠粉晶盘',
      icon: 'skin_coral',
      cost: 390,
      desc: '梦幻樱花粉珍珠母贝格纹，搭配玫瑰金海星边框。'
    },
    {
      id: 'bamboo',
      name: '椰林假日原木盘',
      icon: 'skin_bamboo',
      cost: 630,
      desc: '阳光海岛暖木竹编质感棋盘，热带度假风情。'
    },
    {
      id: 'sapphire',
      name: '深海琉璃星夜盘',
      icon: 'skin_sapphire',
      cost: 870,
      desc: '静谧深海蓝宝石水晶棋盘，流转璀璨鎏金光泽。'
    },
    {
      id: 'royal',
      name: '皇室鎏金琥珀盘',
      icon: 'skin_royal',
      cost: 1380,
      desc: '尊贵暖金琥珀大理石纹棋盘，尽显皇家奢华气派。'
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
      desc: '摆在吧台笑眯眯招手，收藏后所有顾客小费永久 +5%！'
    },
    {
      id: 'pineapple',
      name: '扶桑菠萝花灯',
      icon: 'orn_pineapple',
      cost: 340,
      tipBonus: 0.05,
      say: '暖洋洋的海岛花香飘满屋~',
      desc: '温馨闪烁的热带花环灯，收藏后顾客小费再永久 +5%！'
    },
    {
      id: 'jelly',
      name: '幻海荧光水母球',
      icon: 'orn_jelly',
      cost: 480,
      tipBonus: 0.06,
      say: '咕噜噜~ 梦幻水母在发光呢！',
      desc: '晶莹剔透的深海水母水晶球，收藏后顾客小费再 +6%！'
    },
    {
      id: 'helm',
      name: '领航黄金罗盘舵',
      icon: 'orn_helm',
      cost: 660,
      tipBonus: 0.07,
      say: '顺风满帆，黄金万两！',
      desc: '镶嵌蓝宝石罗盘的船长金舵，收藏后顾客小费再 +7%！'
    },
    {
      id: 'mermaid',
      name: '人鱼珍珠八音盒',
      icon: 'orn_mermaid',
      cost: 880,
      tipBonus: 0.08,
      say: '叮咚~ 听，大海的祝福旋律！',
      desc: '镇店之宝鎏金人鱼八音盒，收藏后顾客小费再 +8%！'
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
 items:line.map((item,i)=>({level:i+1,name:item,desc:i===11?'已达本系列最高级':(i>=9?'在工坊解锁后，':'')+'两件可合成'+line[i+1]+'。'}))};
 GAME_DATA.CHAIN_ORDER.push(id)
}
