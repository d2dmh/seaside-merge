// 海滨假日集市 - 精调数值平衡体系 (体力 <-> 订单金币 <-> 100金币兑1钻石 <-> 道具与解锁严密闭环，零刷钱漏洞)
window.GAME_DATA = {
  BOARD_COLS: 7,
  BOARD_ROWS: 9,
  COIN_PER_DIAMOND: 100,
  INITIAL_WAREHOUSE_SLOTS: 6,

  // 仓库扩容费用：第7格75金币起平滑递增，无上限
  getWarehouseExpandCost(currentSlots) {
    const extra = Math.max(0, currentSlots - 6);
    return Math.round(75 + extra * 45 + Math.pow(extra, 1.32) * 12);
  },

  // 卖出物品金币回报（约为订单价值的12%~15%，用于满盘应急清格，不替代正常交单）
  getSellPrice(level) {
    const table = [0, 1, 2, 3, 5, 9, 15, 25, 42, 70, 120];
    return table[level] || 1;
  },

  // 订单单项基础金币价值（~1.60倍平滑递增曲线：兼顾暴击跳级收益，严防高阶道具套利刷钻）
  getOrderItemValue(level, chainUnlockIndex = 0) {
    const base = [0, 7, 12, 20, 34, 56, 92, 150, 235, 370, 580];
    const chainBonus = 1 + chainUnlockIndex * 0.05;
    return Math.round((base[level] || 12) * chainBonus);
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
        { level: 10, name: '深海海神皇冠巨贝', desc: '满级传说珍宝！璀璨夺目的海洋王冠巨贝！' }
      ]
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
        { level: 10, name: '皇家金箔下午茶圣爵', desc: '满级传说特调！金箔茶点与水晶茶壶套组！' }
      ]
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
        { level: 10, name: '皇家天鹅三层婚礼蛋糕', desc: '满级传说甜品！糖艺双天鹅与玫瑰皇冠巨型蛋糕！' }
      ]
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
        { level: 10, name: '永恒女王璀璨皇冠', desc: '满级传说珠宝！镶满钻石红蓝宝的至尊女王冠冕！' }
      ]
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
        { level: 10, name: '至尊海王满汉海鲜塔', desc: '满级传说盛宴！三层冰雕鎏金帝王蟹生蚝鱼子酱宝塔！' }
      ]
    }
  },

  CHAIN_ORDER: ['shell', 'drink', 'bakery', 'jewelry', 'seafood'],

  CUSTOMERS: [
    {
      id: 'raccoon',
      name: '吃货小浣熊',
      hello: ['闻到香味跑来啦~', '今天有什么亮晶晶的？'],
      readySay: ['哇！做好啦！', '口水都要流下来啦！'],
      thanks: ['太香啦！给你大红包！', '抱走咯，下次还来！']
    },
    {
      id: 'grandma',
      name: '慈祥梅奶奶',
      hello: ['来挑点礼物带给孙女~', '小店今天真热闹呀！'],
      readySay: ['看着真精致呀~', '正好凑齐啦，真棒！'],
      thanks: ['手艺真好，辛苦啦孩子！', '孩子们一定超喜欢！']
    },
    {
      id: 'girl',
      name: '海岛女孩莉莉',
      hello: ['准备去海滩派对咯！', '想点个超好看的招牌~'],
      readySay: ['哇，颜值满分！', '快给我打包吧~'],
      thanks: ['拍照太出片啦，爱你！', '五星好评，超开心！']
    },
    {
      id: 'surfer',
      name: '冲浪少年阿杰',
      hello: ['刚冲完大浪来补给！', '老板，来份拿手好货！'],
      readySay: ['酷！就是这个！', '速度真快呀！'],
      thanks: ['满血复活！太爽啦！', '谢啦老板，冲浪去咯！']
    },
    {
      id: 'lady',
      name: '贵妇薇薇安',
      hello: ['只挑最上乘的精品哦。', '让我看看今天的新款~'],
      readySay: ['嗯，成色非常完美！', '深得我心，快呈上来~'],
      thanks: ['品味绝佳，重重有赏！', '果然没让我失望~']
    },
    {
      id: 'captain',
      name: '老船长胡克',
      hello: ['刚靠岸就想念这口啦！', '哈哈，老朋友我来啦！'],
      readySay: ['好家伙，真地道！', '快端上来吧！'],
      thanks: ['痛快！赏金拿好咯！', '跑遍七大洋数你最棒！']
    },
    {
      id: 'chef',
      name: '主厨皮埃尔',
      hello: ['同行来品鉴一下手艺~', '今天想找点灵感！'],
      readySay: ['喔！大师级的色泽！', '火候太到位了！'],
      thanks: ['无可挑剔的杰作！致敬！', '太惊艳了，完美！']
    },
    {
      id: 'kid',
      name: '度假少女小葵',
      hello: ['哇～每样都好可爱呀！', '老板你好呀，想要这个~'],
      readySay: ['耶！终于等到了！', '好漂亮呀，快给我~'],
      thanks: ['好开心呀，谢谢老板！', '太喜欢啦，拜拜～']
    }
  ],

  // 钻石商店5款特殊爽感道具（严格匹配 100金币=1钻石 经济尺度，杜绝无限套利）
  DIAMOND_SHOP_ITEMS: [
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
      id: 'split_scissors',
      name: '时光金剪刀',
      cost: 2,
      tag: '合过头救星',
      tagColor: '#00acc1',
      desc: '点选棋盘上任意 2～10 级物品，咔嚓拆回 2 个低一级的物品，救急交单！',
      needTarget: 'item_splittable'
    },
    {
      id: 'frenzy_card',
      name: '狂暴暴击卡',
      cost: 4,
      tag: '×4喷发+跳级',
      tagColor: '#f44336',
      desc: '立即激活 ×4 高倍率并充能 20 次狂暴产出：点击生成器 42% 高概率免费跳级暴击！',
      needTarget: 'instant'
    },
    {
      id: 'royal_bell',
      name: '皇冠免单铃',
      cost: 8,
      tag: '秒单+双倍金币',
      tagColor: '#fbc02d',
      desc: '点选当前任意一位顾客订单，无需消耗棋盘物品直接秒杀完成，并领双倍金币！',
      needTarget: 'order'
    }
  ]
};
