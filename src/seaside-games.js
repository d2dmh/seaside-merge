// 海滨游乐场。沿用 stage 的暂停时钟、音效、关卡和体力结算。
const seasideDuration = 38000;
function memoryRules(level) {
  const tier = Math.floor((level - 1) / 2);
  return {
    count: Math.min(6, 4 + tier),
    goal: Math.min(8, 5 + tier),
    // Keep a readable gap between flashes, including repeated taps on one pad.
    beat: Math.max(380, 560 - (level - 1) * 26),
  };
}

function memoryGame(level, game) {
  const { count, goal, beat } = memoryRules(level);
  const s = stage(
    '记住顺序。第 3 轮起可选倒序，全对多得一颗。',
    game,
    level,
    '⚡ +0',
    '珍珠记忆 · 完成 ' + goal + ' 轮',
    '观察亮起顺序',
    '<button class="arcade-action" id="memory-cash">收下珍珠</button>' +
      '<button class="arcade-exit" id="memory-replay">重播 ×1</button>',
  );
  const {canvas, ctx, stat, setReward, finish, toast} = s;
  const replay = $('memory-replay'), cash = $('memory-cash');
  const pads = Array.from({length:count}, (_, i) => {
    const cols = count === 4 ? 2 : 3;
    const row = Math.floor(i / cols), columns = Math.min(cols, count - row * cols);
    return {
      x: 195 + (i % cols - (columns - 1) / 2) * (cols === 2 ? 151 : 119),
      y: 220 + row * 151,
      radius: cols === 2 ? 59 : 50,
      key: 'reef' + i,
    };
  });
  for (const pad of pads) drawSprite(ctx, pad.key, -500, -500, 1, 1);

  const seq = [];
  let end = s.now() + seasideDuration, score = 0, input = 0, shown = 0;
  let mode = 'show', running = true, protection = true, replayLeft = true, mistakes = 0;
  let flash = -1, flashAt = 0, flashDuration = 0, lastPad = 0;
  let reverse = false, perfect = true, extra = 0;
  const bonusRound = () => score >= 2 && score % 2 === 0;
  const canChoose = () => bonusRound() && !input && perfect && (mode === 'show' || mode === 'input');
  const expected = () => seq[reverse ? seq.length-1-input : input];
  const stamina = () => GAME_DATA.progressReward(score + extra, goal);
  function hud(now) {
    const label = score + '/' + goal + ' 轮 · ' + (score+extra) + ' 颗 · ' + (Math.max(0, end-now)/1000).toFixed(1) + 's';
    if (stat.textContent !== label) stat.textContent = label;
    const disabled = mode !== 'input' || !replayLeft;
    if (replay.disabled !== disabled) replay.disabled = disabled;
  }
  function settle(timeout) {
    if (!running || s.done() || s.paused()) return;
    if (!timeout && !score) return toast('先完成一轮');
    running = false;
    const win = score >= goal;
    const detail = extra ? '倒序加赏 ' + extra + ' 颗' : mistakes ? '失误 ' + mistakes + ' 次' : score ? '全对' : '';
    finish(win, score + ' 轮'+(detail?' · '+detail:''),
      stamina(), game.key, level + Number(win), score, {manualExit:!timeout, mistakes, goal, extra});
  }
  function active() {
    if (!running || s.done()) return false;
    if (s.now() < end) return true;
    settle(true);
    return false;
  }
  function light(i, ms) {
    flash = i;
    flashAt = s.now();
    flashDuration = ms;
  }
  function demonstrate() {
    if (!active()) return;
    mode = 'show';
    input = shown = 0;
    flash = -1;
    // Chain the flashes instead of dispatching several unseen notes together
    // after a slow frame. The same clock stops both the countdown and the notes.
    function note() {
      if (!active() || mode !== 'show') return;
      if (shown === seq.length) {
        mode = 'input';
        flash = -1;
        play('playTubeDone');
        hud(s.now());
        return;
      }
      const pad = seq[shown++];
      light(pad, beat * .7);
      play('cue', 'star', pad + 1);
      later(note, beat);
    }
    hud(s.now());
    later(note, 300);
  }
  function nextRound() {
    if (!active()) return;
    reverse = false;
    perfect = true;
    // Four-round phrases grow 2–5, then 4–7 notes. After the goal, keep
    // progressively longer challenges without ever giving points for waiting.
    if (score % 4 === 0) seq.length = 0;
    const length = Math.min(9, 2 + 2 * Math.floor(score / 4) + score % 4);
    while (seq.length < length) {
      const last = seq.at(-1);
      const choices = pads.map((_,i)=>i).filter(i =>
        !(i === last && (count === 4 || seq.at(-2) === last)) &&
        !(bonusRound() && seq.length === length-1 && i === seq[0]));
      seq.push(choices[Math.floor(Math.random()*choices.length)]);
    }
    demonstrate();
  }
  replay.onclick = () => {
    if (s.paused() || !active() || mode !== 'input' || !replayLeft) return;
    replayLeft = false;
    replay.textContent = '已重播';
    demonstrate();
  };
  cash.onclick = () => settle(s.now() >= end);
  function down(e) {
    if (s.paused() || !active() || e.isPrimary === false) return;
    const p = point(canvas,e);
    if (canChoose() && p.x >= 55 && p.x <= 335 && p.y >= 545 && p.y <= 604) {
      reverse = !reverse;
      play('cue','star',reverse ? 6 : 2);
      return;
    }
    if (mode !== 'input') return;
    const i = pads.findIndex(a => Math.abs(p.x-a.x) <= a.radius+5 && Math.abs(p.y-a.y) <= a.radius+5);
    if (i < 0) return;
    if (i !== expected()) {
      mistakes++;
      perfect=false;
      const protectedTap = protection;
      protection = false;
      mode = protectedTap ? 'save' : 'retry';
      light(i, 430);
      play('playError');
      if (!protectedTap) end -= 1000;
      if (!active()) return;
      later(() => {
        if (!active()) return;
        if (!protectedTap) return demonstrate();
        flash = -1;
        mode = 'input';
        hud(s.now());
      }, 520);
    } else {
      lastPad = i;
      light(i, 190);
      play('cue', 'star', i+1);
      if (++input === seq.length) {
        if (reverse && perfect) extra++;
        score++;
        mode = 'won';
        setReward('⚡ +' + GAME.arcadePayout(game.key, stamina()));
        if (score === goal) play('cue', 'full');
        else play('playDiamond');
        later(nextRound, 500);
      }
    }
    hud(s.now());
  }
  canvas.addEventListener('pointerdown',down);
  cleanupFn = () => {
    running = false;
    canvas.removeEventListener('pointerdown',down);
    replay.onclick = cash.onclick = null;
  };
  function draw(now) {
    if (!active()) return;
    const wrong = mode === 'save' || mode === 'retry';
    if (now > flashAt + flashDuration) flash = -1;
    hud(now);
    if (!drawSprite(ctx, 'lagoon', 0, 0, 390, 620)) bg(ctx, '#8ee4df', '#147a91');
    const t = now / 1000;
    for (let i = 0; i < 19; i++) {
      const x = ((i * 113) % 390) + Math.sin(t + i) * 6;
      const y = 620 - ((t * (24 + (i % 8)) + i * 41) % 650);
      ctx.beginPath();
      ctx.arc(x, y, 1 + (i % 4), 0, Math.PI * 2);
      ctx.strokeStyle = '#edffff80';
      ctx.stroke();
    }
    const shade = ctx.createLinearGradient(0, 0, 0, 218);
    shade.addColorStop(0, '#032e47ef');
    shade.addColorStop(1, '#03446800');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 390, 218);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff8df';
    ctx.shadowColor = '#033451';
    ctx.shadowBlur = 5;
    ctx.font = 'bold 25px system-ui';
    const title = mode === 'show' ? (reverse ? '倒序' : '记住顺序') :
      mode === 'input' ? (reverse ? '倒着点' : '轮到你了') :
      mode === 'save' ? '从这里继续' : mode === 'retry' ? '重来 −1 秒' :
      reverse && perfect ? '珍珠 +2' : score === goal ? '过关' : '珍珠 +1';
    ctx.fillText(title, 195, 76);
    ctx.font = 'bold 16px system-ui';
    const number = mode === 'won' ? score : score + 1;
    ctx.fillText((number > goal ? '加赛 ' + (number-goal) : '第 ' + number + ' 轮') +
      '　·　' + seq.length + ' 步', 195, 37);
    ctx.shadowBlur = 0;
    const progress = mode === 'show' ? shown : input;
    seq.forEach((_, j) => {
      const x = 195 + (j - (seq.length - 1) / 2) * 27;
      ctx.beginPath();
      ctx.arc(x, 111, 8, 0, Math.PI * 2);
      const filled = reverse && mode !== 'show' ? j >= seq.length-progress : j < progress;
      ctx.fillStyle = filled ? (mode === 'show' ? '#ffdb7c' : '#8affda') : '#123f59c9';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#fffce4e0';
      ctx.stroke();
    });
    pads.forEach((a,i) => {
      const on = flash === i, hint = mode === 'save' && i === expected();
      const lift = on ? Math.max(0,Math.sin(Math.PI * (now-flashAt) / flashDuration)) : 0;
      const {radius} = a;
      ctx.save();
      ctx.translate(a.x, a.y + Math.sin(t*1.8+i)*2);
      const color = hint ? '#ffe585' : !on ? '#d5fffcc4' : wrong ? '#ff7762' :
        mode === 'show' ? '#ffdc6b' : '#65fbd1';
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI*2);
      ctx.fillStyle = on || hint ? color : '#07374e85';
      ctx.fill();
      ctx.lineWidth = on || hint ? 5 : 1.7;
      ctx.strokeStyle = on || hint ? '#fffbdc' : color;
      ctx.stroke();
      if (on || hint) {
        ctx.beginPath();
        ctx.arc(0, 0, radius+5+lift*5, 0, Math.PI*2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      const r = radius * (.76 + .13 * lift);
      drawSprite(ctx, a.key, -r, -r-lift*7, 2*r, 2*r);
      if (on || hint) {
        rounded(ctx,-15,radius-20,30,28,14,'#07374e');
        ctx.fillStyle = '#fffde0';
        ctx.font = 'bold 19px system-ui';
        ctx.fillText(hint ? String(reverse ? seq.length-input : input+1) : wrong ? '×' : mode === 'show' ? String(shown) : '✓', 0, radius+1);
      }
      ctx.restore();
    });
    rounded(ctx,42,465,306,canChoose()?145:68,27,'#052f49d6');
    const pearlX = i => 195 + (i - (goal-1)/2)*29;
    for (let j=0; j<goal; j++) {
      const x = pearlX(j);
      const grad = ctx.createRadialGradient(x-4,494,0,x,498,11);
      grad.addColorStop(0,'#fff');
      grad.addColorStop(.67,'#ffe9bb');
      grad.addColorStop(1,'#efa78a');
      ctx.fillStyle = j < score ? grad : '#052336';
      ctx.beginPath();
      ctx.arc(x,498,10,0,Math.PI*2);
      ctx.fill();
      ctx.strokeStyle = '#fff1b4';
      ctx.stroke();
    }
    ctx.fillStyle = '#fffbd7';
    ctx.font = 'bold 17px system-ui';
    if (canChoose()) {
      rounded(ctx,55,545,280,53,19,reverse?'#ffe18b':'#117a83');
      ctx.fillStyle=reverse?'#704118':'#fff7d4';
      ctx.font='bold 17px system-ui';
      ctx.fillText(reverse?'取消倒序':'倒序全对 +1 颗',195,578);
    }
    if (mode === 'won' && score <= goal) {
      const u = clamp((now-flashAt)/480,0,1), a=pads[lastPad];
      ctx.fillStyle = '#fffceb';
      ctx.beginPath();
      ctx.arc(a.x*(1-u)+pearlX(score-1)*u, a.y*(1-u)+498*u-85*Math.sin(Math.PI*u), 10, 0, Math.PI*2);
      ctx.fill();
    }
    rafId = s.frame(draw);
  }
  nextRound();
  rafId = s.frame(draw);
}

// Each wave has one safe fruit and a single catch window. A gold alternative
// is an intentional detour. The star can never cover either landing point.
function catchRules(level) {
  const goal = Math.min(45, 25 + Math.floor((level-1)*1.5));
  const count = 30 + Math.floor((goal-25)*.85);
  return {goal, count, tier:Math.min(14,level-1)};
}
function fruitWaves({count,tier}) {
  const lanes = [47,121,195,269,343];
  const fruits = ['fresh5','fresh6','fresh7','farm2'];
  const pick = choices => choices[Math.floor(Math.random()*choices.length)];
  let last = 195, lastGold;
  return Array.from({length:count}, (_,i) => {
    const u = i/(count-1);
    const at = 2400 + Math.round(35100 * (u + .12*u*(1-u)));
    const flight = 2300 - 35*tier - 330*u;
    const x = pick(lanes.filter(v => v!==last && v!==lastGold && Math.abs(v-last)<=148));
    lastGold = undefined;
    const options = [{x, key:pick(fruits), value:1}];
    if ((i+1)%5===0) {
      const detour = lanes.filter(v=>Math.abs(v-x)>=148 && v!==last);
      const far = detour.filter(v=>Math.abs(v-last)>=148);
      lastGold = pick(far.length?far:detour);
      options.push({x:lastGold, key:'farm4', value:2});
    }
    if (i>=2 && (options.length===2 || i%(tier<5?3:2)===0)) {
      const free = lanes.filter(v=>!options.some(a=>a.x===v));
      const neighbor = options.at(-1).x;
      const close = free.filter(v=>Math.abs(v-neighbor)===74);
      options.push({x:pick(close.length?close:free),key:'reef4',value:0});
    }
    last = x;
    return {at,flight,options};
  });
}
function catchGame(level, game) {
  const rules=catchRules(level);
  const {goal} = rules;
  const s = stage(
    '点按或拖篮接果，金果 2 分。五连加 1 分，开磁吸扩大范围、抵挡海星。',
    game,
    level,
    '⚡ +0',
    '海湾接果子 · ' + goal + ' 分过关',
    '点按或拖动果篮',
    '<button class="arcade-action" id="catch-cash">收好果篮</button>' +
      '<button class="arcade-exit" id="catch-power" disabled>磁吸 0/5</button>',
  );
  const {canvas,ctx,stat,setReward,finish,toast}=s;
  const cash=$('catch-cash'), power=$('catch-power');
  const waves=fruitWaves(rules);
  const start=s.now(), rim=512;
  let score=0, combo=0, best=0, misses=0, stars=0, reached=false, running=true;
  let basketX=195, target=195, last=0, cursor=0, armedUntil=-1, pointer=null;
  let fx=null, shield=true, moved=false;
  let charged=false, magnetic=0, powers=0;
  const stamina = () => GAME_DATA.progressReward(score,goal);
  for (const key of ['fresh5','fresh6','fresh7','farm2','farm4','reef4','tide_basket']) {
    drawSprite(ctx,key,-500,-500,1,1);
  }
  function hud(t) {
    const label = score+'/'+goal+' 分 · '+combo+' 连 · '+(Math.max(0,seasideDuration-t)/1000).toFixed(1)+'s';
    if (stat.textContent!==label) stat.textContent=label;
    const skill = magnetic ? '磁吸 ×'+magnetic : charged ? '开磁吸' : '磁吸 '+combo%5+'/5';
    if (power.textContent!==skill) power.textContent=skill;
    const disabled = !charged || magnetic>0;
    if (power.disabled!==disabled) power.disabled=disabled;
  }
  function settle(timeout) {
    if (!running || s.done() || s.paused()) return;
    if (!score && !timeout) return toast('篮子还是空的');
    running=false;
    finish(reached, '收获 '+score+' 分 · 最高 '+best+' 连击', stamina(),
      game.key, level+Number(reached),score,{manualExit:!timeout,misses,stars,best,goal,powers});
  }
  function collect(option,t) {
    armedUntil=-1;
    const before=score;
    if (!option.value) {
      stars++;
      if (!shield) {
        combo=0;
        score=Math.max(reached?goal:0,score-2);
      }
      fx={at:t,x:basketX,bad:!shield,text:shield?'护盾保连':score<before?'−'+(before-score):'连击中断'};
      shield=false;
      play('playError');
    } else {
      combo++;
      best=Math.max(best,combo);
      const bonus=combo%5===0;
      if (bonus) charged=true;
      const points=option.value+Number(bonus);
      score+=points;
      fx={at:t,x:basketX,text:(bonus?'连击 ':'')+'+'+points,gold:option.value===2||bonus};
      play('cue', option.value===2?'rare':'match',combo);
      if (!reached && score>=goal) {
        reached=true;
        play('cue','full');
        toast('过关，分数保底');
      }
    }
    setReward('⚡ +'+GAME.arcadePayout(game.key,stamina()));
  }
  function magnetTarget(wave) {
    if (!magnetic || armedUntil<wave.at) return;
    // Gold takes priority when both routes converge within range.
    for (let i=wave.options.length-1;i>=0;i--) {
      const a=wave.options[i];
      if (a.value && Math.abs(basketX-a.x)<112) return a;
    }
  }
  // Resolve by clock time instead of frame count. The whole wave is consumed
  // on contact, so catching both fruit from one fork is impossible.
  function update(t) {
    if (!running || s.done() || s.paused()) return false;
    const step=Math.max(0,t-last)*.95;
    basketX+=clamp(target-basketX,-step,step);
    last=t;
    while (cursor<waves.length && waves[cursor].at<=t) {
      const wave=waves[cursor];
      const hit=magnetic ? magnetTarget(wave) : armedUntil>=wave.at &&
        wave.options.find(a=>Math.abs(basketX-a.x)<(a.value?42:30));
      if (hit) {
        collect(hit,t);
      } else {
        if (t<wave.at+130) break;
        misses++;
        combo=0;
      }
      if (magnetic) magnetic--;
      cursor++;
    }
    if (t>=seasideDuration) {
      settle(true);
      return false;
    }
    return true;
  }
  function aim(e,press) {
    const t=s.now()-start;
    if (!update(t)) return;
    const x=clamp(point(canvas,e).x,43,347);
    if (!press && Math.abs(x-target)<5) return;
    target=x;
    moved=true;
    // Renew once per deliberate placement, not for an idle finger or a parked basket.
    armedUntil=t+2400;
  }
  function down(e) {
    if (!running || s.done() || s.paused() || e.isPrimary===false || pointer!==null) return;
    pointer=e.pointerId;
    canvas.setPointerCapture?.(pointer);
    aim(e,true);
  }
  function move(e) {
    if (e.pointerId===pointer) aim(e,false);
  }
  function release(e) {
    if (e.pointerId===pointer) pointer=null;
  }
  cash.onclick=()=>{
    if (update(s.now()-start)) settle(false);
  };
  power.onclick=()=>{
    const t=s.now()-start;
    if (!charged || magnetic || !update(t)) return;
    charged=false;
    magnetic=3;
    powers++;
    play('cue','upgrade');
    hud(t);
  };
  s.onHold=()=>{pointer=null};
  const handlers={pointerdown:down,pointermove:move,pointerup:release,pointercancel:release,lostpointercapture:release};
  for (const [type,fn] of Object.entries(handlers)) canvas.addEventListener(type,fn);
  cleanupFn=()=>{
    running=false;
    cash.onclick=power.onclick=null;
    for (const [type,fn] of Object.entries(handlers)) canvas.removeEventListener(type,fn);
  };

  function drawFruit(a,y,t,x=a.x) {
    const gold=a.value===2, bad=!a.value;
    const radius=gold?29:bad?26:24;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.sin(t*.004+a.x)*.15);
    ctx.beginPath();
    ctx.arc(0,0,radius,0,Math.PI*2);
    ctx.fillStyle=bad?'#9d203bbb':gold?'#ffc441b3':'#fffcd650';
    ctx.fill();
    ctx.lineWidth=bad||gold?3:1.5;
    ctx.strokeStyle=bad?'#ff495b':gold?'#ffed8b':'#fffcdfb3';
    ctx.stroke();
    drawSprite(ctx,a.key,-radius+2,-radius+2,2*radius-4,2*radius-4);
    if (bad || gold) {
      rounded(ctx,4,8,32,20,10,bad?'#b72140':'#ffe683');
      ctx.fillStyle=bad?'#fff':'#72390f';
      ctx.font='900 15px system-ui';
      ctx.fillText(bad?'×':'+2',20,23);
    }
    ctx.restore();
  }
  function draw(now) {
    const t=now-start;
    if (!update(t)) return;
    hud(t);
    if (!drawSprite(ctx,'meadow',0,0,390,620)) bg(ctx,'#93dfed','#227e92');
    const shade=ctx.createLinearGradient(0,0,0,620);
    shade.addColorStop(0,'#042c47b8');
    shade.addColorStop(.4,'#16475552');
    shade.addColorStop(1,'#123a4aaa');
    ctx.fillStyle=shade;
    ctx.fillRect(0,0,390,620);
    ctx.textAlign='center';
    ctx.lineWidth=1.4;
    for (const x of [47,121,195,269,343]) {
      ctx.beginPath();
      ctx.moveTo(x,87);ctx.lineTo(x,rim);
      ctx.strokeStyle='#ffffff25';ctx.stroke();
      ctx.beginPath();ctx.ellipse(x,rim,30,7,0,0,Math.PI*2);
      ctx.strokeStyle=Math.abs(x-target)<38 && t<armedUntil?'#fff6ae':'#fffcdd69';
      ctx.stroke();
    }
    if (magnetic) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(basketX,rim,112,24+4*Math.sin(t*.012),0,0,Math.PI*2);
      ctx.fillStyle='#30cbd560';
      ctx.fill();
      ctx.strokeStyle='#96fff9';
      ctx.lineWidth=3;
      ctx.stroke();
      ctx.fillStyle='#edffff';
      for(let n=0;n<12;n++) {
        const u=(t/620+n/12)%1, angle=n*2.4;
        ctx.globalAlpha=Math.sin(Math.PI*u);
        ctx.beginPath();
        ctx.arc(basketX+Math.cos(angle)*(114-79*u),rim+Math.sin(angle)*19-53*(1-u),2+n%3,0,Math.PI*2);
        ctx.fill();
      }
      ctx.restore();
    }
    for (let i=cursor; i<waves.length; i++) {
      const wave=waves[i], u=(t-wave.at)/wave.flight+1;
      if (u<0) break;
      const y=-12+(rim+12)*(.65*u+.35*u*u);
      const pulled=wave.at-t<230 && magnetTarget(wave);
      for (const a of wave.options) if (a!==pulled) drawFruit(a,y,t);
      if (pulled) {
        const pull=clamp(1-(wave.at-t)/230,0,1);
        drawFruit(pulled,y,t,pulled.x+(basketX-pulled.x)*pull*pull);
      }
    }
    const age=fx?(t-fx.at)/520:2;
    const bounce=age<1?Math.sin(age*Math.PI)*6:0;
    ctx.save();
    ctx.translate(basketX,536+bounce);
    ctx.rotate(clamp((target-basketX)/270,-.135,.135));
    if (t<armedUntil) {
      ctx.beginPath();ctx.ellipse(0,-22,44,12,0,0,Math.PI*2);
      ctx.strokeStyle='#ffffc6';ctx.lineWidth=3;ctx.stroke();
    }
    drawSprite(ctx,'tide_basket',-52,-52,104,104);
    ctx.restore();
    if (age<1) {
      ctx.save();
      ctx.globalAlpha=1-age*age;
      ctx.font='900 22px system-ui';
      ctx.shadowBlur=4;ctx.shadowColor='#052b39';
      ctx.fillStyle=fx.bad?'#ffd3c9':fx.gold?'#ffeb76':'#fff';
      ctx.fillText(fx.text,clamp(fx.x,61,329),452-age*58);
      ctx.restore();
    }
    if(!moved || magnetic){
      rounded(ctx,104,576,182,35,16,'#073c45ce');
      ctx.fillStyle='#fffce7';
      ctx.font='bold 16px system-ui';
      ctx.fillText(!moved?'拖篮子，躲海星':'磁吸还剩 '+magnetic+' 波',195,598);
    }
    rafId=s.frame(draw);
  }
  rafId=s.frame(draw);
}
