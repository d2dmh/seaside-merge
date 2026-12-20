const cast = [
  [
    'post',
    '邮差阿梨',
    '总把没寄出的信叠成小船。',
    '今天的邮袋里有海风。|你收到蓝色信封了吗？|桥头那只猫又跟我跑了半条街。',
    '赶上最后一班船啦！|我给你留一枚海星邮戳。',
    '糟糕，邮船快开了！',
  ],
  [
    'keeper',
    '守灯人老岑',
    '每晚多亮一盏灯，等一艘迟归的船。',
    '灯塔上能看见你开门。|昨夜有鲸鱼经过。|别急，潮汐比钟表准。',
    '我给你留了看日落的位置。|带回去配壶热茶。',
    '雾要起来了，得回塔上。',
  ],
  [
    'green',
    '植物学家南星',
    '随身带着一本压满花瓣的航海日志。',
    '今天的芽长高两毫米。|沙子里也能开花。|你的草莓叶子真精神。',
    '刚好拿来做野餐！|送你一片四叶草。',
    '苗圃该浇水了……',
  ],
  [
    'jazz',
    '歌手米娅',
    '曾在远洋邮轮巡演，最喜欢小店打烊时的铃声。',
    '门铃是个漂亮的降B。|新歌还少一句副歌。|听，浪在打拍子。',
    '这份快乐值得返场！|今晚唱给你听。',
    '乐队已经在调音了。',
  ],
];
const chats = [
  ['我把饼干埋在沙里了。', '昨天那颗贝壳，在我口袋里。', '我只闻一闻，真的。'],
  ['潮湿天，记得晒被子。', '小时候这里还是片盐田。', '给你织了个杯垫。'],
  ['浪花拍糊了我的镜头。', '晚霞是草莓汽水色。', '借我窗边的位置好吗？'],
  ['今天最长的浪有十秒！', '我在礁石边捡到一块旧招牌。', '摔了三次，总算站稳了。'],
  ['晚宴的花换成了栀子。', '宝石也怕海风呢。', '银餐具刚擦亮。'],
  ['风向变了，明天有雨。', '船员们都惦记你的手艺。', '小船要靠岸喽！'],
  ['一撮海盐就够了。', '能闻到刚出炉的香气。', '我有一张旧食谱给你看。'],
  ['我在沙上画了一条鲸。', '寄居蟹也会搬家吗？', '我攒了七颗漂亮石子。'],
];
D.CUSTOMERS.forEach((c, i) => c.hello.push(...chats[i]));
cast.forEach(([id, name, bio, lines, thanks, angry], i) => {
  D.CUSTOMERS.push({
    id,
    name,
    bio,
    hello: lines.split('|'),
    readySay: ['是给我的吗？', thanks.split('|')[0]],
    thanks: thanks.split('|'),
    angry: [angry],
    face: i,
  });
  SPRITES['cust_' + id] = SPRITES['face' + i * 4];
});
// 普通来客独立于贵宾名额。瓷面客仅在限时事件中出现。
const visitors = [
  [
    'bun',
    '栗子师傅',
    '小熊猫面包师，尾巴上总沾着面粉。',
    '有烤箱能借我五分钟吗？|这袋红豆怎么少了一半？|小心，我的面包还烫着。',
    '开炉了，第一只给你！|明早留个菠萝包给你。',
    '面团要发过头啦！',
  ],
  [
    'owl',
    '白羽船长',
    '只在夜间掌舵的雪鸮。',
    '昨夜有条鲸来借路。|嘘，白天是我的睡觉时间。|我把北极星画在船帆上了。',
    '今晚顺风，谢了。|留个窗边的座，下次还来。',
    '快起雾了，得走。',
  ],
  [
    'cyclops',
    '大眼泡泡',
    '独眼海怪，喜欢收集瓶盖。',
    '老板，你看见我的眼镜了吗？|我只有一只眼，眨一下就天黑。|这里的玻璃瓶能带走吗？',
    '这个瓶盖正好当帽子！|嘿，我看见啦！',
    '眼睛都等干啦。',
  ],
  [
    'jelly',
    '灯灯',
    '海月水母精，紧张时会闪光。',
    '我没有脸红，那是灯。|能把灯关小点吗？|水里下雨是什么样？',
    '给你照到门口吧。|今天亮到天明！',
    '我的光要用完了。',
  ],
  [
    'unicorn',
    '月桂',
    '会把月光酿成糖的独角兽。',
    '角上那点亮光是糖霜。|我想打包一小片海。|闻到桂花香了吗？',
    '这一口像满月。|留一粒糖在你手心。',
    '月亮要下山了。',
  ],
  [
    'moss',
    '苔团',
    '住在老石阶缝里的山精。',
    '我在等一场很小的雨。|你鞋底有一粒种子。|我能在窗台上扎根吗？',
    '长出一片新叶子了！|手心给我，送你一颗松子。',
    '叶子蔫啦，先回去了。',
  ],
  ['mask', '瓷面客', '影子比本人早半拍。', '我……上次是怎么笑的？', '又见面了。', '咔嚓。'],
  [
    'imp',
    '雷豆',
    '收集雷声的小魔怪，打嗝会冒电。',
    '刚才那声雷是我打嗝。|借个罐子装乌云。|我的闪电藏哪儿了？',
    '噼啪！我说的是谢谢！|明天送你一场太阳雨。',
    '有点憋不住雷了！',
  ],
];
visitors.forEach(([id, name, bio, hello, thanks, angry], i) => {
  if (id === 'mask') return;
  D.CUSTOMERS.push({
    id,
    name,
    bio,
    hello: hello.split('|'),
    readySay: ['是我的那份吗？', thanks.split('|')[0]],
    thanks: thanks.split('|'),
    angry: [angry],
    face: 4 + i,
  });
  SPRITES['cust_' + id] = SPRITES['face' + (16 + i * 4)];
});

const chapters = [
  [
    0,
    '一封没有地址的信',
    '信封上只写着「给还记得灯塔歌声的人」。我绕了半座岛，只有你这家店的门铃，和信里的音符一模一样。',
    '把信放在窗边',
    '去问守灯人',
  ],
  [
    1,
    '缺了一页的歌谱',
    '信是我写的。许多年前，每逢船只归港，岛上就一起唱这首歌。后来台风掀了屋顶，最后一页被吹走了。',
    '请他哼一段',
    '沿海滩找找',
  ],
  [
    2,
    '叶脉里的音符',
    '我的标本册里夹着一张奇怪的纸。你看，透着光才能看见五线谱。背面那朵花，只在退潮时开。',
    '收下残谱',
    '带上花种',
  ],
  [
    3,
    '只有一半的旋律',
    '这首我会！小时候妈妈只唱到这里就停下。她说，剩下的得等另一个人接着唱。',
    '用店铃伴奏',
    '邀请全岛合唱',
  ],
  [
    0,
    '退回的明信片',
    '寄往外海的明信片退回来了，背面多了一行小字。「听见歌声时，请把灯转向北边。」',
    '挂起明信片',
    '把口信送上山',
  ],
  [
    1,
    '雾里的小灯',
    '看，北边有一点光！闪三下，停一下。这是当年乐队的暗号。可今晚灯塔的雾笛偏偏坏了。',
    '敲响门铃',
    '请米娅唱歌',
  ],
  [
    3,
    '潮汐音乐会',
    '第一句才唱完，海面就传来口琴声。老岑的妹妹站在小船上，接上了那句失传的副歌。今夜谁也不想先回家。',
    '为团聚干杯',
    '留下合照',
  ],
  [
    2,
    '风留下的种子',
    '昨晚灯塔下落了一地小白花。我带来几粒种子，以后每到这一天，花就替大家唱歌。',
    '种在店门口',
    '种在灯塔下',
  ],
];
const petLines = [
  [
    '你把手藏到背后了！我猜是好吃的。',
    '刚刚那阵风闻起来像新朋友。',
    '门口有我的脚印，也有你的。',
    '明天我来叫你起床！',
  ],
  [
    '那只杯子离桌边太近，我替你看着。',
    '太阳晒暖的那块垫子，分你一半。',
    '今天可以摸下巴。只许三下。',
    '你睡吧，我去巡视窗台。',
  ],
  ['我把烦恼挖个坑埋掉好不好？', '胡萝卜叶子也很香。', '听见了吗？小芽在顶土。', '我的耳朵借你当小毯子。'],
  [
    '猜猜谁把贝壳藏进了鞋子？',
    '我给自己的尾巴取了个名字。',
    '我们来比赛，谁先眨眼。',
    '月亮知道我的秘密。你也可以知道。',
  ],
  [
    '再坐一会儿吧，竹影在跳舞。',
    '刚才我没睡，我在认真听。',
    '有一口点心想留给你。',
    '晚安。梦里见面别忘了带竹子。',
  ],
  ['今天只吐了一个小泡泡。', '我长大后能驮你飞过海吗？', '我在学用尾巴写你的名字。', '我会守住梦里的灯塔。'],
  [
    '捡到一颗刚好握在手心的石头。',
    '你看我仰泳，肚皮可以当餐桌。',
    '我们牵着手就不会漂散啦。',
    '今晚要不要听海螺讲故事？',
  ],
  [
    '走慢点，我的步子很小。',
    '冰块里藏着夏天的声音。',
    '今天没摔跤，值得表扬吧？',
    '我把最圆的鹅卵石放在你枕边。',
  ],
];
function talk(p) {
  const lines = petLines[p.i],
    g = state.garden;
  const pool = [
    ...lines.slice(0, 3),
    ...(state.night ? [lines[3], '今天辛苦啦，靠着我歇一会儿。'] : ['我在等你收工。']),
    g.plots.some((t) => t && !remain(t.end)) ? '菜地有东西熟了，我们去看看？' : '海风把你的围裙吹得鼓鼓的。',
    ...['你会一直陪我长大吗？', '我今天又长高了一点！', '以前是你照顾我，现在轮到我啦。', '海湾里大家都认得我们的默契拍档！', '一起走过这么多海风与星空，真好呀！'].slice(
      petAge(p),
      petAge(p) + 1,
    ),
  ];
  p.say = pickLine(pool.filter((x) => x !== p.say));
  react(p, 2, 1);
}
function storyCard() {
  const s = state,
    d = s.day,
    chapter = chapters[d - 1],
    i = chapter?.[0] ?? d % 4,
    c = cast[i];
  const done = escapeName(s.diary[d] || '');
  const last = s.diary[d - 1]?.split(' · ')[0];
  const echoes = {
    把信放在窗边: '晨光透过信封，映出了灯塔的轮廓。',
    去问守灯人: '老岑早早等在门口，手里攥着半张谱子。',
    收下残谱: '你把谱子铺在柜台上，米娅忽然跟着哼了起来。',
    带上花种: '米娅认出了你掌心的种子。那是她母亲最爱的花。',
    敲响门铃: '海雾中，门铃清脆地响了三次。',
    请米娅唱歌: '米娅站在灯塔下，歌声穿过浓雾。',
  };
  return (
    '<section class="journal"><h3>第 ' +
    d +
    ' 天 · ' +
    (chapter?.[1] || '海岛日常') +
    '</h3>' +
    (echoes[last] ? '<p>' + echoes[last] + '</p>' : '') +
    row(
      'face' + (i * 4 + (done ? 1 : 0)),
      c[1],
      chapter?.[2] || c[3].split('|')[Math.floor(d / 4) % 3] + ' 今天也留一会儿吧。',
    ) +
    (done
      ? '<p>' + done + '</p>'
      : (chapter ? chapter.slice(3) : ['招待点心', '交换见闻'])
          .map((t, j) =>
            button(t, () => {
              s.diary[d] = t + (j ? ' · 幸运 +3' : ' · 获得 4 金币');
              if (j) s.luck = Math.min(100, s.luck + 3);
              else s.coins += 4;
              SFX.playOrderBell();
            }),
          )
          .join('')) +
    '<p>今天完成 ' +
    s.today +
    ' 单 · ' +
    escapeName(s.special) +
    '</p>' +
    (s.awaitOpening && s.day>1 ? morningBrief(s):'') +
    (s.night ? button('回家园', returnHome) : '') +
    (!s.awaitOpening?extendOffer(true):'') +
    '<details><summary>翻看往日手记</summary>' +
    Object.keys(s.diary)
      .reverse()
      .map(
        (k) =>
          '<p>第 ' +
          Number(k) +
          ' 天 · ' +
          (chapters[k - 1]?.[1] || '海岛日常') +
          '　' +
          escapeName(s.diary[k]) +
          '</p>',
      )
      .join('') +
    '</details></section>'
  );
}
function sleepEnergy(lv=furnitureRank('room0')) {
  return 50 + 5 * (state.playerLv - 1) + bonus('sleep') + (lv-1)*5 + (ownsBlue(19)?30:0);
}
function sleepLabel() {
  return '睡到明天 · 体力 +' + sleepEnergy();
}
function sleepNight() {
  if (!state.night || current !== '家园' || state.garden?.tab !== 5) return;
  const s = state;
  const summary=SHIFT.settle(s);
  if(!summary) return;
  const nextWeather=SHIFT.forecast(s);
  // The night contributes two minutes of growth once; collecting is still manual.
  const dawn=Date.now();
  s.garden.plots.forEach(t=>{if(t && t.end>dawn)t.end=Math.max(dawn,t.end-120000)});
  s.garden.tab=0;
  s.day++;
  s.today = 0;
  s.vipToday = 0;
  s.night = false;
  s.awaitOpening=true;
  s.seconds = 480;
  s.stamina += sleepEnergy();
  s.openSeconds = 0;
  s.event = null;
  s.free = 0;
  s.festival = 0;
  s.special = '风平浪静';
  if (nextWeather>=0) {
    const n=nextWeather;
    s.special=SHIFT.weather[n];
    if (n === 0) {
      s.garden?.plots.forEach((t) => {
        if (t) t.end = Date.now();
      });
      s.stamina += 10;
    }
    if (n === 1) s.coins += 6;
    if (n === 3) s.festival = 30;
    if (n === 2) s.luck = Math.min(100, s.luck + 8);
  }
  const oldTea=s.shift.breakfast==='tea';
  s.coach=null;
  SHIFT.setup(s);
  s.orders.forEach((o) => {
    if(oldTea)o.left-=12;
    o.patience = patience(o);
    o.left = Math.max(o.left, o.patience);
  });
  SHIFT.forecast(s);
  SFX.playWinStage();
  saveState();
  renderAll();
  page('手记','全部','故事');
  showToast('早安 · 体力 +'+(sleepEnergy()+(nextWeather===0?10:0))+(summary.reward?' · 昨日奖金 +'+summary.reward:''));

}
function dayClock() {
  $('day-label').dataset.short = state.day + '日';
  const s = state;
  $('day-label').textContent = '第' + s.day + '天';
  $('time-label').textContent = s.awaitOpening ? '待开店' : s.night
    ? '夜晚'
    : Math.floor(s.seconds / 60) + ':' + String(s.seconds % 60).padStart(2, '0');
  $('day').classList.toggle('unread', !s.diary[s.day]);
  document.body.classList.toggle('night', s.night);
}
function face(o, i) {
  const c = getCustomerCfg(o.customerId);
  if (c.face == null) return;
  const img = $('customer-bar').children[i]?.querySelector('.cust-sp-img');
  if (!img) return;
  const mood = servingLocks[i] ? 1 : orderUrgency(o)!=='normal' ? 2 : prevReadyFlags[i] ? 3 : 0;
  if (img.dataset.mood != mood) {
    img.src = SPRITES['face' + (4 * c.face + mood)];
    img.dataset.mood = mood;
  }
}
