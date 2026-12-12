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

  // ==================== 海风 bossa nova BGM ====================
  // 两小节一个和弦，八小节循环；带转位的扩展和弦让回环保持松弛但不单调。
  const BGM_BARS = [
    { chord: [261.63, 349.23, 392.00, 493.88, 587.33], bass: 130.81 }, // Cmaj9
    { chord: [220.00, 329.63, 392.00, 440.00, 587.33], bass: 110.00 }, // Am9
    { chord: [174.61, 261.63, 329.63, 392.00, 493.88], bass: 87.31 },  // Fmaj9
    { chord: [196.00, 293.66, 349.23, 440.00, 523.25], bass: 98.00 },  // G13
    { chord: [164.81, 246.94, 293.66, 369.99, 440.00], bass: 82.41 },  // Em9
    { chord: [146.83, 220.00, 293.66, 349.23, 440.00], bass: 73.42 },  // Dm9
    { chord: [174.61, 246.94, 329.63, 392.00, 493.88], bass: 87.31 },  // Fmaj7#11
    { chord: [196.00, 246.94, 293.66, 369.99, 440.00], bass: 98.00 }   // G9sus
  ];
  // 16 swung eighth-note slots per bar, 8 bars total. 0 is a breath.
  const BGM_MELODY = [
    587.33, 0, 659.25, 783.99, 0, 880.00, 783.99, 0, 659.25, 587.33, 0, 523.25, 587.33, 0, 0, 0,
    659.25, 0, 783.99, 880.00, 0, 783.99, 659.25, 0, 587.33, 0, 523.25, 587.33, 0, 659.25, 0, 0,
    698.46, 0, 783.99, 880.00, 0, 987.77, 880.00, 0, 783.99, 698.46, 0, 659.25, 698.46, 0, 0, 0,
    587.33, 0, 659.25, 783.99, 0, 880.00, 783.99, 0, 659.25, 0, 587.33, 523.25, 0, 587.33, 0, 0,
    659.25, 0, 783.99, 987.77, 0, 880.00, 783.99, 0, 659.25, 0, 587.33, 659.25, 0, 0, 0, 0,
    587.33, 0, 698.46, 783.99, 0, 880.00, 783.99, 0, 698.46, 659.25, 0, 587.33, 523.25, 0, 0, 0,
    523.25, 0, 659.25, 783.99, 0, 880.00, 987.77, 0, 880.00, 783.99, 0, 659.25, 587.33, 0, 0, 0,
    587.33, 0, 659.25, 783.99, 0, 880.00, 783.99, 0, 659.25, 0, 587.33, 523.25, 0, 0, 0, 0
  ];

  function playElectricPiano(freq, startAt, dur = 0.72, vol = 0.026) {
    if (!ctx || bgmMuted) return;
    const t0 = Math.max(ctx.currentTime, startAt);
    const out = ctx.createGain();
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.setValueAtTime(2400, t0);
    tone.frequency.exponentialRampToValueAtTime(1050, t0 + dur);
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    tone.connect(out);
    out.connect(bgmBus);
    // Soft tine transient plus a mellow fundamental approximates a rounded Rhodes tone.
    [[freq, 'sine', 1], [freq * 2.01, 'triangle', 0.22]].forEach(([hz, type, level]) => {
      const osc = ctx.createOscillator();
      const partial = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(hz, t0);
      partial.gain.setValueAtTime(level, t0);
      osc.connect(partial);
      partial.connect(tone);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    });
  }

  function playPluck(freq, startAt, dur = 0.48, vol = 0.055) {
    if (!ctx || bgmMuted) return;
    const t0 = Math.max(ctx.currentTime, startAt);
    const osc = ctx.createOscillator();
    const body = ctx.createBiquadFilter();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    body.type = 'lowpass';
    body.frequency.setValueAtTime(Math.min(3600, freq * 5), t0);
    body.frequency.exponentialRampToValueAtTime(Math.max(650, freq * 1.7), t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(body);
    body.connect(env);
    env.connect(bgmBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.025);
  }

  function playBass(freq, startAt, vol = 0.052) {
    if (!ctx || bgmMuted) return;
    const t0 = Math.max(ctx.currentTime, startAt);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const low = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    low.type = 'lowpass';
    low.frequency.value = 420;
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
    osc.connect(low);
    low.connect(env);
    env.connect(bgmBus);
    osc.start(t0);
    osc.stop(t0 + 0.37);
  }

  function playShaker(startAt, vol = 0.009) {
    if (!ctx || bgmMuted) return;
    const t0 = Math.max(ctx.currentTime, startAt);
    const length = Math.floor(ctx.sampleRate * 0.055);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    const high = ctx.createBiquadFilter();
    const env = ctx.createGain();
    src.buffer = buffer;
    high.type = 'highpass';
    high.frequency.value = 5200;
    env.gain.setValueAtTime(vol, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);
    src.connect(high);
    high.connect(env);
    env.connect(bgmBus);
    src.start(t0);
  }

  function startCozyBGM() {
    if (bgmStarted) return;
    bgmStarted = true;
    const eighthMs = 300; // 100 BPM with a relaxed, lightly swung bossa feel
    const eighthSec = eighthMs / 1000;
    let nextNoteAt = 0;
    bgmTimer = setInterval(() => {
      if (!ctx || bgmMuted || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (!nextNoteAt || nextNoteAt < now - 0.12) nextNoteAt = now + 0.035;
      // Schedule ahead so browser timer jitter does not disturb the groove.
      while (nextNoteAt < now + 0.18) {
        const slot = bgmStep % 128;
        const bar = Math.floor(slot / 16);
        const beatSlot = slot % 16;
        const chord = BGM_BARS[bar];
        const swing = beatSlot % 2 ? 0.035 : 0;
        const at = nextNoteAt + swing;

        // Syncopated bass and soft chord stabs, with space left in the pattern.
        if (beatSlot === 0 || beatSlot === 6 || beatSlot === 10) playBass(chord.bass, at, beatSlot === 0 ? 0.055 : 0.036);
        if (beatSlot === 0 || beatSlot === 7 || beatSlot === 12) {
          chord.chord.slice(1, 5).forEach((f, i) => playElectricPiano(f, at + i * 0.012, 0.58, 0.019));
        }
        if ([2, 6, 10, 14].includes(beatSlot)) playShaker(at, beatSlot === 6 || beatSlot === 14 ? 0.012 : 0.008);

        const mel = BGM_MELODY[slot];
        if (mel > 0) playPluck(mel, at, 0.42, 0.052);
        bgmStep++;
        nextNoteAt += eighthSec;
      }
    }, 25);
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
