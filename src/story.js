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
    ...['你会一直陪我长大吗？', '我今天又长高了一点！', '以前是你照顾我，现在轮到我啦。'].slice(
      petAge(p),
      petAge(p) + 1,
    ),
  ];
  p.say = pickLine(pool.filter((x) => x !== p.say));
  react(p, 2, 2);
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
              s.diary[d] = t + (j ? ' · 获得幸运票' : ' · 获得 35 金币');
              if (j) s.tickets++;
              else s.coins += 35;
              SFX.playOrderBell();
            }),
          )
          .join('')) +
    '<p>今天完成 ' +
    s.today +
    ' 单 · ' +
    escapeName(s.special) +
    '</p>' +
    (s.night
      ? button('回家聊聊', () => {
          if (s.garden) s.garden.tab = 0;
          page('家园');
        }) + button('睡到明天 · 体力 +60', sleepNight)
      : '<p>小店营业时计时，入夜后订单保留。</p>') +
    button('延时沙漏 · 80 金币', () =>
      pay(80, 0, () => {
        s.seconds += 180;
        s.night = false;
        closeAllModals();
        showToast('已延长营业 3 分钟');
      }),
    ) +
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
function sleepNight() {
  if (!state.night) return;
  const s = state;
  s.day++;
  s.today = 0;
  s.night = false;
  s.seconds = 480;
  s.stamina += 60;
  s.special = '风平浪静';
  if (Math.random() < 0.4 || s.day === 2) {
    const n = Math.floor(Math.random() * 4);
    s.special = [
      '清晨细雨 · 作物提前成熟',
      '邮船来信 · 赠票 3 张',
      '海星潮 · 幸运 +35',
      '岛民节 · 今日订单多付 20%',
    ][n];
    if (n === 0) {
      s.garden?.plots.forEach((t) => {
        if (t) t.end = Date.now();
      });
      s.stamina += 10;
    }
    if (n === 1) s.tickets += 3;
    if (n === 2) s.luck = Math.min(100, s.luck + 35);
  }
  s.orders.forEach((o) => (o.left = Math.max(o.left, patience(o))));
  SFX.playWinStage();
  saveState();
  page('手记');
  showToast('早安！体力 +60 · ' + s.special);
}
function dayClock() {
  $('day-label').dataset.short = state.day + '日';
  const s = state;
  $('day-label').textContent = '第' + s.day + '天';
  $('time-label').textContent = s.night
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
  const mood = servingLocks[i] ? 1 : o.left < 30 ? 2 : prevReadyFlags[i] ? 3 : 0;
  if (img.dataset.mood != mood) {
    img.src = SPRITES['face' + (4 * c.face + mood)];
    img.dataset.mood = mood;
  }
}
