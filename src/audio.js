// 海滨假日集市 - 高级木琴/拇指琴合成音效 + Q弹“咚咚/啵啵”触感音 + 治愈海滨咖啡馆背景音乐引擎
window.SFX = (function () {
  let ctx = null;
  let masterGain = null;
  let sfxBus = null;
  let bgmBus = null;
  let reverbNode = null;

  let sfxMuted = false;
  let bgmMuted = false;
  let bgmStarted = false;
  let bgmTimer = null;
  let bgmStep = 0;

  let mergeCombo = 0;
  let lastMergeTime = 0;

  // 欢快治愈的连击五声+大调音阶 (C5 -> D5 -> E5 -> G5 -> A5 -> C6 -> D6 -> E6 -> G6 -> A6 -> C7)
  const COMBO_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];

  // 生成温暖柔和的木质房间混响脉冲，彻底告别干瘪电子音
  function createWarmReverb(c) {
    const len = Math.floor(c.sampleRate * 0.85);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 2.8);
        data[i] = (Math.random() * 2 - 1) * decay * 0.45;
      }
    }
    const conv = c.createConvolver();
    conv.buffer = buf;
    return conv;
  }

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      comp.connect(ctx.destination);

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.92;
      masterGain.connect(comp);

      reverbNode = createWarmReverb(ctx);
      const revGain = ctx.createGain();
      revGain.gain.value = 0.24;
      reverbNode.connect(revGain);
      revGain.connect(masterGain);

      sfxBus = ctx.createGain();
      sfxBus.gain.value = sfxMuted ? 0 : 1.0;
      sfxBus.connect(masterGain);
      sfxBus.connect(reverbNode);

      bgmBus = ctx.createGain();
      bgmBus.gain.value = bgmMuted ? 0 : 0.42;
      bgmBus.connect(masterGain);
      bgmBus.connect(reverbNode);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!bgmStarted && !bgmMuted) {
      startCozyBGM();
    }
    return ctx;
  }

  function vibrate(pattern) {
    if (!sfxMuted && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  // 圆润可爱的“咚~”木鼓/手鼓敲击合成器
  function cuteDong(startFreq, endFreq, startOffset = 0, duration = 0.12, vol = 0.28) {
    if (sfxMuted) return;
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + startOffset;

    const osc = c.createOscillator();
    const filt = c.createBiquadFilter();
    const g = c.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + duration * 0.85);

    // 叠加一点温暖的木腔共鸣泛音
    const woody = c.createOscillator();
    const wg = c.createGain();
    woody.type = 'triangle';
    woody.frequency.setValueAtTime(startFreq * 2.35, t0);
    woody.frequency.exponentialRampToValueAtTime(endFreq * 1.8, t0 + duration * 0.45);
    wg.gain.setValueAtTime(vol * 0.28, t0);
    wg.gain.exponentialRampToValueAtTime(0.0001, t0 + duration * 0.45);

    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1600, t0);
    filt.frequency.exponentialRampToValueAtTime(420, t0 + duration);

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(filt);
    woody.connect(wg);
    wg.connect(filt);
    filt.connect(g);
    g.connect(sfxBus);

    osc.start(t0);
    woody.start(t0);
    osc.stop(t0 + duration + 0.02);
    woody.stop(t0 + duration + 0.02);
  }

  // 清澈圆润的玫瑰木马林巴琴 + 八音盒泛音
  function marimbaNote(freq, startOffset = 0, duration = 0.34, vol = 0.22, targetBus = null) {
    const c = ensureCtx();
    if (!c) return;
    const bus = targetBus || sfxBus;
    if (bus === sfxBus && sfxMuted) return;
    const t0 = c.currentTime + startOffset;

    const osc1 = c.createOscillator();
    const osc2 = c.createOscillator();
    const filt = c.createBiquadFilter();
    const g = c.createGain();
    const g2 = c.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, t0);

    // 马林巴标志性4倍频清脆敲击瞬态
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 3.98, t0);
    g2.gain.setValueAtTime(vol * 0.32, t0);
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);

    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(Math.min(5200, freq * 5.2), t0);
    filt.frequency.exponentialRampToValueAtTime(Math.max(600, freq * 1.8), t0 + duration);

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc1.connect(filt);
    osc2.connect(g2);
    g2.connect(filt);
    filt.connect(g);
    g.connect(bus);

    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(t0 + duration + 0.03);
    osc2.stop(t0 + 0.08);
  }

  // Q弹水滴“啵~”音效
  function cuteBloop(f1, f2, startOffset = 0, duration = 0.11, vol = 0.2) {
    if (sfxMuted) return;
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + startOffset;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f1, t0);
    osc.frequency.exponentialRampToValueAtTime(f2, t0 + duration);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(sfxBus);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  // ==================== 治愈海滨假日咖啡馆 BGM ====================
  // 温暖和弦进行: Cmaj9 -> Am9 -> Fmaj7 -> G13 (拇指琴主旋律 + 暖调电钢伴奏 + 轻柔木鼓咚哒)
  const BGM_CHORDS = [
    [261.63, 329.63, 392.00, 493.88], // Cmaj7
    [220.00, 261.63, 329.63, 392.00], // Am7
    [174.61, 220.00, 261.63, 329.63], // Fmaj7
    [196.00, 246.94, 293.66, 349.23]  // G7
  ];
  const BGM_MELODY = [
    659.25, 0, 783.99, 880.00, 783.99, 0, 659.25, 523.25,
    587.33, 659.25, 0, 523.25, 440.00, 0, 523.25, 0,
    698.46, 0, 659.25, 587.33, 523.25, 0, 659.25, 783.99,
    880.00, 783.99, 659.25, 0, 587.33, 0, 523.25, 0
  ];

  function playWarmPadNote(freq, dur = 1.1, vol = 0.055) {
    if (!ctx || bgmMuted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    filt.type = 'lowpass';
    filt.frequency.value = 950;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(bgmBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function playSoftBongo(freq, vol = 0.05) {
    if (!ctx || bgmMuted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.35, t0);
    osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.075);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);
    osc.connect(g);
    g.connect(bgmBus);
    osc.start(t0);
    osc.stop(t0 + 0.095);
  }

  function startCozyBGM() {
    if (bgmStarted) return;
    bgmStarted = true;
    const stepMs = 275; // ~109 BPM 轻快悠闲海风节奏
    bgmTimer = setInterval(() => {
      if (!ctx || bgmMuted || ctx.state !== 'running') return;
      const idx = bgmStep % 32;
      const chord = BGM_CHORDS[Math.floor(idx / 8)];

      // 每小节首拍柔和电钢和弦铺底
      if (idx % 8 === 0) {
        chord.forEach((f, i) => setTimeout(() => playWarmPadNote(f, 1.9, 0.05), i * 28));
      }
      // 轻巧可爱的手鼓“咚…哒…”律动
      if (idx % 4 === 0) playSoftBongo(125, 0.055);
      else if (idx % 4 === 2 && idx % 8 !== 6) playSoftBongo(185, 0.032);

      // 拇指琴清脆主旋律
      const mel = BGM_MELODY[idx];
      if (mel > 0) {
        marimbaNote(mel, 0, 0.42, 0.085, bgmBus);
      }
      bgmStep++;
    }, stepMs);
  }

  return {
    unlock() { ensureCtx(); },
    isMuted() { return sfxMuted && bgmMuted; },
    isBgmMuted() { return bgmMuted; },
    isSfxMuted() { return sfxMuted; },

    toggleBgm() {
      ensureCtx();
      bgmMuted = !bgmMuted;
      if (bgmBus && ctx) {
        bgmBus.gain.setTargetAtTime(bgmMuted ? 0 : 0.42, ctx.currentTime, 0.05);
      }
      if (!bgmMuted && !bgmStarted) startCozyBGM();
      return bgmMuted;
    },

    toggleMute() {
      ensureCtx();
      const nextMute = !(sfxMuted && bgmMuted);
      sfxMuted = nextMute;
      bgmMuted = nextMute;
      if (ctx) {
        sfxBus.gain.setTargetAtTime(sfxMuted ? 0 : 1.0, ctx.currentTime, 0.03);
        bgmBus.gain.setTargetAtTime(bgmMuted ? 0 : 0.42, ctx.currentTime, 0.05);
      }
      if (!sfxMuted) this.playTap();
      return nextMute;
    },

    // 可爱圆润的“咚~”点击音效
    playTap() {
      cuteDong(240, 155, 0, 0.085, 0.22);
      cuteBloop(460, 650, 0.01, 0.06, 0.1);
    },

    // 拿起棋子：“啵~”
    playPickup() {
      cuteDong(195, 275, 0, 0.075, 0.2);
    },

    // 放下棋子：“咚~”
    playDrop() {
      cuteDong(225, 138, 0, 0.095, 0.25);
    },

    // 点击生成器吐棋子：超可爱的“咚~啵！”双重Q弹反馈
    playSpawn(mult = 1) {
      const pitchBoost = mult >= 4 ? 1.22 : mult >= 2 ? 1.1 : 1.0;
      cuteDong(210 * pitchBoost, 122, 0, 0.1, 0.28);
      cuteBloop(310 * pitchBoost, 690 * pitchBoost, 0.028, 0.11, 0.22);
      marimbaNote(523.25 * pitchBoost, 0.04, 0.16, 0.11);
      vibrate(10);
    },

    // 暴击跳级产出：“咚咚~叮✨”闪亮滑音
    playCritSpawn() {
      cuteDong(220, 140, 0, 0.09, 0.26);
      cuteDong(290, 185, 0.055, 0.09, 0.26);
      marimbaNote(659.25, 0.04, 0.24, 0.2);
      marimbaNote(987.77, 0.09, 0.28, 0.22);
      marimbaNote(1318.51, 0.14, 0.36, 0.24);
      vibrate([15, 25, 20]);
    },

    // 核心爽点：圆润“咚”撞击 + 玫瑰木琴音阶连击节节攀升！
    playMerge(newLevel) {
      const nowMs = Date.now();
      if (nowMs - lastMergeTime < 3800) {
        mergeCombo = Math.min(COMBO_FREQS.length - 1, mergeCombo + 1);
      } else {
        mergeCombo = 0;
      }
      lastMergeTime = nowMs;

      const root = COMBO_FREQS[mergeCombo];
      // 第一层：Q弹可爱的双木块“咚-咚”碰撞底音
      cuteDong(195, 120, 0, 0.09, 0.26);
      cuteDong(265, 175, 0.035, 0.08, 0.2);

      // 第二层：温暖通透的马林巴主音 + 八音盒晶莹泛音
      marimbaNote(root, 0.02, 0.36, 0.26);
      marimbaNote(root * 2, 0.035, 0.26, 0.12);

      if (newLevel >= 5) {
        marimbaNote(root * 1.25, 0.075, 0.34, 0.18);
        marimbaNote(root * 1.5, 0.125, 0.4, 0.2);
      }
      if (newLevel === 10) {
        const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
        fanfare.forEach((f, idx) => {
          marimbaNote(f, 0.08 + idx * 0.06, 0.55, 0.22);
        });
        vibrate([25, 35, 25, 35, 60]);
      } else {
        vibrate(newLevel >= 7 ? [18, 25, 22] : 14);
      }
      return mergeCombo + 1;
    },

    // 顾客上菜清脆银铃 + 欢快木琴叮咚
    playOrderBell() {
      cuteDong(230, 145, 0, 0.09, 0.22);
      marimbaNote(1046.5, 0.01, 0.3, 0.22);
      marimbaNote(1318.5, 0.07, 0.35, 0.24);
      marimbaNote(1567.98, 0.13, 0.45, 0.25);
      vibrate([18, 30, 25]);
    },

    playCoinTick(index = 0) {
      const f = 1046.5 + Math.min(index, 10) * 78;
      marimbaNote(f, 0, 0.14, 0.14);
    },

    playDiamond() {
      [987.77, 1318.51, 1567.98, 1975.53].forEach((f, i) => {
        marimbaNote(f, i * 0.055, 0.34, 0.19);
      });
      vibrate([15, 25, 15]);
    },

    playPropMagic(propId) {
      if (propId === 'split_scissors') {
        cuteDong(320, 180, 0, 0.07, 0.22);
        cuteDong(360, 200, 0.08, 0.07, 0.22);
        marimbaNote(880, 0.09, 0.22, 0.16);
      } else {
        [587.33, 783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
          marimbaNote(f, i * 0.05, 0.36, 0.2);
        });
      }
      vibrate([20, 30, 30]);
    },

    playError() {
      cuteDong(165, 115, 0, 0.11, 0.25);
      cuteDong(140, 95, 0.09, 0.13, 0.25);
      vibrate([25, 40, 25]);
    },

    // 小游戏专属Q弹音效
    playBubbleShoot() {
      cuteDong(210, 135, 0, 0.07, 0.2);
      cuteBloop(330, 680, 0.015, 0.09, 0.18);
    },
    playBubblePop(idx = 0) {
      const f = 523.25 + Math.min(idx, 12) * 75;
      cuteBloop(f * 0.7, f * 1.35, 0, 0.09, 0.2);
      marimbaNote(f, 0.01, 0.15, 0.14);
      vibrate(8);
    },
    playWaterPour() {
      [350, 410, 480, 560].forEach((f, i) => cuteBloop(f, f * 1.22, i * 0.048, 0.085, 0.14));
    },
    playTubeDone() {
      cuteDong(240, 150, 0, 0.09, 0.24);
      [587.33, 739.99, 880, 1174.66].forEach((f, i) => marimbaNote(f, i * 0.055, 0.3, 0.2));
      vibrate([15, 20, 25]);
    },
    playBlockPlace() {
      cuteDong(225, 135, 0, 0.09, 0.26);
      vibrate(8);
    },
    playLineClear(lines = 1) {
      const base = lines >= 2 ? 659.25 : 523.25;
      cuteDong(190, 110, 0, 0.11, 0.28);
      [base, base * 1.25, base * 1.5, base * 2].forEach((f, i) => {
        marimbaNote(f, i * 0.045, 0.34, 0.22);
      });
      vibrate([20, 25, 35]);
    },
    playWinStage() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
      const times = [0, 0.08, 0.16, 0.24, 0.35, 0.43, 0.52];
      notes.forEach((f, i) => marimbaNote(f, times[i], i === 6 ? 0.6 : 0.25, 0.24));
      vibrate([25, 35, 25, 50]);
    }
  };
})();
