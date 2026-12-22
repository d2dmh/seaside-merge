// 海滨假日集市 - 高级木琴/拇指琴合成音效 + Q弹“咚咚/啵啵”触感音 + 治愈海滨咖啡馆背景音乐引擎
window.SFX = (function () {
  let ctx = null;
  let masterGain = null;
  let sfxBus = null;
  let bgmBus = null;
  let reverbNode = null;

  let sfxMuted = false;
  let bgmMuted = true;
  let bgmStarted = false;
  let musicLevel = 0.23;
  let fallbackScore = false;
  let harborBuffer, harborStartedAt = 0, harborOffset = 0;
  let ambient,
    harbor,
    effects = 0.78,
    air = 0.25;
  let texture, harborMode, flightMix;
  const lastCue = {};
  function seaside() {
    const c = ctx;
    ambient = c.createGain();
    ambient.connect(masterGain);
    ambient.gain.value = air * 0.14;
    const wave = c.createBufferSource(),
      buf = c.createBuffer(1, c.sampleRate * 5, c.sampleRate),
      a = buf.getChannelData(0);
    let w = 0;
    for (let i = 0; i < a.length; i++) {
      w = 0.965 * w + 0.035 * (Math.random() * 2 - 1);
      a[i] = w * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / a.length));
    }
    wave.buffer = buf;
    wave.loop = true;
    wave.connect(ambient);
    wave.start();
    const hiss = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate);
    const noise = hiss.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
    texture = (when, duration, frequency, level, bus = sfxBus) => {
      const src = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        gain = c.createGain();
      src.buffer = hiss;
      filter.type = 'bandpass';
      filter.frequency.value = frequency;
      filter.Q.value = 0.8;
      gain.gain.setValueAtTime(level, when);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      src.connect(filter).connect(gain).connect(bus);
      src.start(when);
      src.stop(when + duration + 0.01);
    };
    // Each loop has its own meter accents, melody, chord movement and voices.
    const scores = {
      shop: [84, 60, 'bell', [0, 5, 9, 7], [4, 7, 12, 7, 9, 7, 4, null, 2, 4, 7, 9, 7, 4, 2, null]],
      home: [
        72,
        62,
        'bell',
        [0, 7, 9, 5],
        [7, null, 9, 12, null, 7, 4, null, 2, 4, 7, null, 4, null, 2, null],
      ],
      farm: [
        96,
        55,
        'pluck',
        [0, 5, 0, 7],
        [12, 16, 19, null, 21, 19, 16, 14, 12, null, 14, 16, 14, 9, 7, null],
      ],
      kitchen: [
        114,
        60,
        'swing',
        [0, 9, 2, 7],
        [7, 9, null, 12, 16, 15, 14, null, 9, 12, 14, null, 16, 19, 16, null],
      ],
      arcade: [
        120,
        60,
        'pluck',
        [0, 5, 7, 5],
        [7, 12, 16, 19, 21, null, 19, 16, 14, 16, 19, 14, 12, null, 7, null],
      ],
      jazz: [
        108,
        58,
        'swing',
        [0, 5, 2, 7],
        [12, 15, 17, null, 19, 18, 17, 15, 10, null, 12, 15, 14, 12, 10, null],
      ],
      bubble: [
        112,
        62,
        'island',
        [0, 7, 5, 7],
        [
          4,
          null,
          7,
          9,
          12,
          null,
          9,
          7,
          null,
          4,
          2,
          4,
          7,
          null,
          9,
          null,
          12,
          14,
          16,
          null,
          14,
          12,
          9,
          7,
          4,
          null,
          7,
          4,
          2,
          null,
          0,
          null,
        ],
      ],
      pets: [
        134,
        65,
        'pop',
        [0, 9, 5, 7],
        [
          0,
          4,
          7,
          12,
          null,
          9,
          7,
          4,
          2,
          4,
          7,
          null,
          9,
          7,
          4,
          null,
          7,
          9,
          12,
          14,
          16,
          null,
          14,
          12,
          9,
          7,
          4,
          2,
          0,
          null,
          7,
          null,
        ],
      ],
      water: [
        100,
        53,
        'funk',
        [0, 3, 5, 0],
        [
          12,
          null,
          15,
          17,
          null,
          15,
          12,
          null,
          10,
          12,
          null,
          15,
          12,
          null,
          7,
          10,
          12,
          15,
          17,
          null,
          19,
          17,
          15,
          null,
          10,
          null,
          12,
          10,
          7,
          null,
          3,
          null,
        ],
      ],
      memory:[94,57,'bell',[0,5,9,7],[12,null,19,21,24,null,19,null,17,16,null,12,14,null,19,null]],
      catch:[132,53,'pop',[0,7,9,5],[12,16,19,24,null,21,19,16,14,19,23,null,21,19,16,14,12,16,21,24,28,24,21,16,17,21,24,21,19,null,16,null]],
      fishing: [92, 57, 'island', [0, 5, 9, 7], [12, null, 16, 19, null, 16, 14, null, 9, null, 12, 14, null, 12, 7, null]],
      fruit: [126, 60, 'pop', [0, 5, 2, 7], [7, 12, null, 16, 14, 12, null, 9, 14, null, 17, 16, null, 14, 11, null]],
      target: [118, 58, 'swing', [0, 9, 5, 7], [12, null, 16, 12, 19, null, 21, 19, 17, null, 14, 17, 16, 14, 11, null]],
      surf: [138, 62, 'pop', [0, 7, 9, 5], [12, 14, 16, null, 19, 16, 14, 12, 9, null, 12, 16, 21, 19, 16, null]],
      flight: [
        146,
        50,
        'pulse',
        [0, 8, 3, 10],
        [
          12, 19, 24, 19, 15, 19, 22, 19, 12, 19, 24, 26, 27, 26, 24, 19, 10, 17, 22, 17, 14, 17, 22, 24, 15,
          19, 24, 22, 19, 15, 14, 10,
        ],
      ],
    };
    let index = 0,
      scene = '',
      next = 0,
      band;
    function note(m, t, d, vol, type = 'sine', drop = false) {
      const osc = c.createOscillator(),
        env = c.createGain(),
        freq = 440 * 2 ** ((m - 69) / 12);
      osc.type = type;
      osc.frequency.value = freq;
      if (drop) {
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(46, t + 0.095);
      }
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(vol, t + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, t + d);
      osc.connect(env).connect(band);
      osc.start(t);
      osc.stop(t + d + 0.015);
    }
    function beat(mode, t, k) {
      const [bpm, key, voice, chords, mel] = scores[mode] || scores.arcade,
        step = k % 8,
        bar = Math.floor(k / 8),
        root = key + chords[bar % chords.length];
      const pulse = voice === 'pulse',
        funk = voice === 'funk',
        pop = voice === 'pop',
        swing = voice === 'swing' || funk;
      const fast = pulse || pop,
        bright = fast || voice === 'island' || funk;
      const boss=pulse && !!document.querySelector('.flight-instruments.boss-now');
      if (boss && (step===1 || step===5 || step===7)) {
        note(root - 12, t, .16, .27, 'triangle');
        texture(t,.113,810,.19,band);
      }
      const unit = 30 / (boss?bpm+14:bpm),
        lead = mel[k % mel.length];
      const third = pulse || funk ? [3, 4, 3, 4][bar % 4] : [2, 9].includes(chords[bar % 4]) ? 3 : 4;
      if (lead != null) {
        const n = key + lead + (bar % 8 >= 4 && step === 6 ? 12 : 0);
        note(n, t, unit * (fast ? 1.38 : 2.5), pulse ? 0.21 : 0.27, voice === 'bell' ? 'sine' : 'triangle');
        if (pop || voice === 'bell' || voice === 'island') note(n + 12, t + 0.008, 0.16, 0.08);
        if (pulse) note(n - 12, t, 0.095, 0.035, 'square');
      }
      if (step === 0 || step === 4 || (funk && [3, 6].includes(step)) || (pulse && step % 2 === 0)) {
        note(root - 12 + (step === 4 && !pulse ? 7 : 0), t, fast ? 0.27 : 0.51, 0.39, 'triangle');
      }
      if (step === 1 || step === 5 || (!fast && step === 7)) {
        [0, third, 7].forEach((n, i) => note(root + n, t + i * 0.012, swing ? 0.18 : 0.38, 0.095));
      }
      if (bright || mode === 'kitchen' || mode === 'jazz') {
        if (step === 0 || step === 4 || (fast && step % 2 === 0) || (funk && step === 3))
          note(49, t, 0.19, 0.48, 'sine', true);
        if (step === 2 || step === 6) texture(t, 0.145, funk ? 1200 : 2200, 0.27, band);
        if (step % 2) texture(t, step === 7 ? 0.13 : 0.06, 6900, 0.115, band);
      }
      return unit * (swing ? (step % 2 ? 0.76 : 1.24) : 1);
    }
    scoreTimer = setInterval(() => {
      if (!trackClock(c)) return;
      const arcade = document.querySelector('#modal-arcade.open');
      const mode = arcade
        ? arcade.querySelector('.souvenir')
          ? 'result'
          : arcade.querySelector('[data-score]')?.dataset.score || 'arcade'
        : document.querySelector('#modal-lottery.open')
          ? 'jazz'
          : document.querySelector('#modal-shop.open .garden')
            ? document.querySelector('.kitchen')
              ? 'kitchen'
              : document.querySelector('.field')
                ? 'farm'
                : 'home'
            : 'shop';
      if (scene !== mode) {
        scene = mode;
        index = 0;
        next = c.currentTime + 0.02;
        if (band) {
          const prev = band;
          prev.gain.setTargetAtTime(0, c.currentTime, 0.045);
          setTimeout(() => prev.disconnect(), 380);
        }
        band = c.createGain();
        band.connect(bgmBus);
        band.gain.value = 0;
        band.gain.setTargetAtTime(1, c.currentTime, 0.08);
      }
      if (harbor && harborMode !== scene) {
        harborMode = scene;
        harbor.gain.setTargetAtTime(scene === 'shop' ? 1 : 0, c.currentTime, 0.16);
      }
      if (bgmMuted || mode === 'result' || (mode === 'shop' && !fallbackScore)) return;
      if (next < c.currentTime) next = c.currentTime + 0.008;
      while (next < c.currentTime + 0.105) next += beat(scene, next, index++);
    }, 32);
  }

  let mergeCombo = 0;
  let lastMergeTime = 0;

  // 欢快治愈的连击五声+大调音阶 (C5 -> D5 -> E5 -> G5 -> A5 -> C6 -> D6 -> E6 -> G6 -> A6 -> C7)
  const COMBO_FREQS = [
    523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0,
  ];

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

  // One shared output for the score, sea ambience and game effects. WebViews
  // can interrupt this output without changing the visibility of the page.
  let scoreTimer, listening = false, away = false;
  let lastClock = -1, movedAt = 0, retriedAt = 0, attempts = 0, resetting = false;
  const inBackground = () => away || document.hidden;

  function wakeAudio(c, gesture = false) {
    if (c !== ctx || inBackground() || c.state === 'closed' || c.state === 'running') return;
    const now = performance.now();
    // Never keep queuing promises if the host is waiting for a user gesture.
    if (!gesture && (attempts >= 3 || now < retriedAt)) return;
    attempts++;
    retriedAt = now + 650;
    movedAt = now;
    c.resume().catch(() => {}); // A later touch can resume a rejected or pending request.
  }

  function pauseAudio(c) {
    flightMix?.stop();
    // A short app switch may finish before suspend resolves.
    c.suspend().then(() => wakeAudio(c), () => {});
  }

  function trackClock(c) {
    if (c !== ctx || inBackground() || c.state === 'closed') return false;
    if (c.state !== 'running') {
      wakeAudio(c);
      return false;
    }
    const now = performance.now();
    if (lastClock !== c.currentTime) {
      lastClock = c.currentTime;
      movedAt = now;
      attempts = 0;
      resetting = false;
    } else if (!resetting && now - movedAt > 1250) {
      // A WebView can return as "running" with a frozen render clock.
      // Restart the output once, keeping the decoded loop and all volume settings.
      resetting = true;
      pauseAudio(c);
    }
    return !resetting;
  }

  function bindAudioLifecycle() {
    if (listening) return;
    listening = true;
    const hide = () => {
      if (ctx && ctx.state !== 'closed') pauseAudio(ctx);
    };
    const show = () => {
      if (!ctx || inBackground()) return;
      movedAt = performance.now();
      attempts = retriedAt = 0;
      wakeAudio(ctx);
    };
    const touch = () => {
      if (ctx && ctx.state !== 'running') ensureCtx(true);
    };
    document.addEventListener('visibilitychange', () => document.hidden ? hide() : show());
    window.addEventListener('pagehide', () => { away = true; hide(); });
    window.addEventListener('pageshow', () => { away = false; show(); });
    window.addEventListener('focus', show);
    document.addEventListener('WeixinJSBridgeReady', show);
    // Some mobile hosts grant audio at the end of a tap, after pointerdown.
    for (const event of ['touchend','pointerup','keydown']) {
      window.addEventListener(event, touch, { passive:true, capture:true });
    }
  }

  function ensureCtx(gesture = false) {
    if (inBackground()) return null;
    // Replace a dead output only from a gesture. A paused or interrupted
    // context still belongs to the host and may resume normally.
    const stuck = resetting && ctx?.state === 'running' && ctx.currentTime === lastClock &&
      performance.now() - movedAt > 2500;
    if (ctx?.state === 'closed' || stuck) {
      if (!gesture) return null;
      clearInterval(scoreTimer);
      ctx.onstatechange = null;
      flightMix?.stop();
      if (harbor && harborBuffer) {
        harborOffset = (harborOffset + ctx.currentTime - harborStartedAt) % harborBuffer.duration;
      }
      if (stuck) {
        masterGain.disconnect();
        ctx.close().catch(() => {});
      }
      ctx = flightMix = harbor = harborMode = null;
      fallbackScore = bgmStarted = false;
      for (const key of Object.keys(lastCue)) delete lastCue[key];
    }
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch { return null; }
      const c=ctx;
      lastClock = c.currentTime;
      movedAt = performance.now();
      attempts = retriedAt = 0;
      resetting = false;
      c.onstatechange = () => {
        if (c.state === 'closed') clearInterval(scoreTimer);
        else if (c.state !== 'running') wakeAudio(c);
      };
      bindAudioLifecycle();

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
      sfxBus.gain.value = sfxMuted ? 0 : effects;
      sfxBus.connect(masterGain);
      sfxBus.connect(reverbNode);

      bgmBus = ctx.createGain();
      bgmBus.gain.value = bgmMuted ? 0 : musicLevel;
      bgmBus.connect(masterGain);
      seaside();
    }
    wakeAudio(ctx,gesture);
    if (!bgmStarted && !bgmMuted) {
      startCozyBGM();
    }
    return ctx.state === 'running' && !resetting ? ctx : null;
  }

  function vibrate(pattern) {
    if (document.body.classList.contains('quiet-touch')) return;
    if (!sfxMuted && navigator.vibrate && navigator.userActivation?.hasBeenActive) {
      try {
        navigator.vibrate(pattern);
      } catch (_) {}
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

  // The acoustic score is rendered as a single loop so its phrasing is independent of frame rate.
  async function startCozyBGM() {
    if (bgmStarted || !ctx) return;
    bgmStarted = true;
    const c = ctx;
    try {
      const url =
        location.protocol === 'file:' ? '__OFFLINE_HARBOR_MUSIC__' : 'assets/audio/harbor-afternoon.m4a';
      if (location.protocol === 'file:' && !url.startsWith('data:')) {
        fallbackScore = true;
        return;
      }
      if (!harborBuffer) {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Music unavailable');
        const buffer = await c.decodeAudioData(await response.arrayBuffer());
        if (c !== ctx || c.state === 'closed') return;
        harborBuffer = buffer;
      }
      const source = c.createBufferSource();
      source.buffer = harborBuffer;
      source.loop = true;
      harbor = c.createGain();
      harbor.gain.value = 0;
      source.connect(harbor);
      harbor.connect(bgmBus);
      harborStartedAt = c.currentTime;
      source.start(0, harborOffset);
    } catch {
      if (c === ctx) fallbackScore = true;
    }
  }

  function softenMusic() {
    if (!ctx || !bgmBus || bgmMuted || sfxMuted) return;
    const now = ctx.currentTime;
    bgmBus.gain.cancelScheduledValues(now);
    bgmBus.gain.setTargetAtTime(musicLevel * 0.48, now, 0.035);
    bgmBus.gain.setTargetAtTime(musicLevel, now + 0.48, 0.22);
  }

  return {
    flight(kind,x,detail){
      if(kind==='stop'){flightMix?.stop();return}
      if(sfxMuted||document.hidden||!ensureCtx()||ctx.state!=='running')return;
      if(!flightMix) flightMix=window.flightFoley(ctx,sfxBus);
      if(kind==='boss'||kind==='victory'||kind==='surge')softenMusic();
      flightMix.play(kind,x,detail);
    },
    cue(kind, combo = 1) {
      if (sfxMuted || !ensureCtx()) return;
      const t = ctx.currentTime,
        step = Math.min(8, Math.max(0, combo - 1));
      if (t - (lastCue[kind] ?? -1) < (kind === 'impact' ? 0.09 : 0.055)) return;
      lastCue[kind] = t;
      const f = COMBO_FREQS[step];
      const run = (notes, v = 0.14) => notes.forEach((n, i) => marimbaNote(n, i * 0.058, 0.26, v));
      switch (kind) {
        case 'star': {
          const pitch=[392,440,523,587,659,784,880,1046][step];
          marimbaNote(pitch,0,1.05,.11);
          marimbaNote(pitch*2,.09,.65,.035);
          break;
        }
        case 'record':
          [392,494,587,784,740,587,494,440,392].forEach((hz,i)=>marimbaNote(hz,i*.19,.45,.16));
          break;
        case 'nap':run([659,587,494,392],.08);break;
        case 'sofa':cuteDong(235,95,0,.28,.15);break;
        case 'fish':
          [0,1,2,3].forEach(i=>cuteBloop(380+100*i,830+100*i,i*.18,.16,.12));
          break;
        case 'impact':
          texture(t, 0.17, 340, 0.35);
          cuteDong(172, 56, 0, 0.16, 0.24);
          if (combo > 1) marimbaNote(f / 2, 0.018, 0.16, 0.15);
          if (combo >= 4 && combo % 2 === 0) marimbaNote(f, 0.07, 0.2, 0.1);
          break;
        case 'upgrade':
          softenMusic();
          run([330, 494, 660, 988]);
          break;
        case 'draft':
          run([440, 554, 659]);
          break;
        case 'boss':
          softenMusic();
          [0, 0.2].forEach((d) => cuteDong(240, 110, d, 0.18, 0.21));
          break;
        case 'splash':
          texture(t, 0.15, 2500, 0.15);
          cuteBloop(f * 0.48, f, 0, 0.11, 0.17);
          marimbaNote(f, 0.048, 0.19, 0.14);
          break;
        case 'full':
          softenMusic();
          run([523, 659, 784, 1047, 1318], 0.19);
          vibrate([12, 25, 20]);
          break;
        case 'match':
          cuteBloop(f * 0.58, f, 0.005, 0.08, 0.17);
          run([f * 0.5, f * 0.75, f]);
          if (combo > 1) {
            run([f * 0.75, f, 1.25 * f], 0.09);
            vibrate(12);
          }
          break;
        case 'grill':
          texture(t, 0.36, 3500, 0.24);
          texture(t + 0.08, 0.26, 6000, 0.13);
          cuteDong(230, 128, 0, 0.07, 0.2);
          if (combo > 0) run([f * 0.75, f]);
          break;
        case 'stir':
          for (let i = 0; i < 5; i++) texture(t + i * 0.22, 0.16, 1600 + i * 130, 0.14);
          break;
        case 'soup':
          for (let j = 0; j < 6; j++) cuteBloop(170 + j * 32, 320 + j * 45, j * 0.19, 0.13, 0.1);
          break;
        case 'oven':
          cuteDong(240, 90, 0, 0.13, 0.22);
          texture(t, 0.45, 1000, 0.14);
          break;
        case 'blend':
          for (let j = 0; j < 5; j++) texture(t + 0.35 + j * 0.23, 0.43, 440 + 130 * j, 0.23);
          break;
        case 'snack':
          for (let j = 0; j < 3; j++) {
            texture(t + 0.44 + j * 0.34, 0.12, 1700, 0.2);
            cuteDong(280, 130, 0.44 + j * 0.34, 0.09, 0.11);
          }
          break;
        case 'plant':
          cuteDong(236, 112, 0, 0.095, 0.16);
          texture(t, 0.125, 1200, 0.14);
          break;
        case 'harvest':
          run([392, 523, 659, 784]);
          break;
        case 'rare':
          softenMusic();
          run([659, 988, 1318, 1568], 0.19);
          break;
      }
    },
    pet(i, mood) {
      const f = [330, 580, 790, 480, 255, 620, 440, 720][i];
      cuteBloop(f, mood === 3 ? f * 0.6 : f * 1.6, 0, 0.17, 0.17);
      if (mood === 2) cuteBloop(f * 1.3, f, 0.18, 0.14, 0.12);
    },
    volume(v) {
      musicLevel = v[0] * 0.0035;
      effects = v[1] * 0.01;
      air = v[2] * 0.01;
      if (!ctx) return;
      ambient.gain.value = air * 0.14;
      sfxBus.gain.value = sfxMuted ? 0 : effects;
      bgmBus.gain.value = bgmMuted ? 0 : musicLevel;
    },
    unlock() {
      ensureCtx(true);
    },
    isMuted() {
      return sfxMuted && bgmMuted;
    },
    isBgmMuted() {
      return bgmMuted;
    },
    isSfxMuted() {
      return sfxMuted;
    },

    toggleBgm() {
      ensureCtx();
      bgmMuted = !bgmMuted;
      if (bgmBus && ctx) {
        bgmBus.gain.cancelScheduledValues(ctx.currentTime);
        bgmBus.gain.setTargetAtTime(bgmMuted ? 0 : musicLevel, ctx.currentTime, 0.05);
      }
      if (!bgmMuted && !bgmStarted) startCozyBGM();
      return bgmMuted;
    },

    toggleMute() {
      ensureCtx();
      const nextMute = !sfxMuted;
      sfxMuted = nextMute;
      if(sfxMuted)flightMix?.stop();

      if (ctx) {
        sfxBus.gain.setTargetAtTime(sfxMuted ? 0 : effects, ctx.currentTime, 0.03);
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
      if (newLevel >= 10) {
        const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
        fanfare.forEach((f, idx) => {
          marimbaNote(f * (newLevel >= 11 ? 1.12 : 1), 0.07 + idx * 0.055, 0.58, 0.23);
        });
        vibrate([25, 35, 25, 35, 70]);
      } else {
        vibrate(newLevel >= 7 ? [18, 25, 22] : 14);
      }
      return mergeCombo + 1;
    },

    // 顾客上菜清脆银铃 + 欢快木琴叮咚
    playOrderBell() {
      softenMusic();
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
      softenMusic();
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
      const times = [0, 0.08, 0.16, 0.24, 0.35, 0.43, 0.52];
      notes.forEach((f, i) => marimbaNote(f, times[i], i === 6 ? 0.6 : 0.25, 0.24));
      vibrate([25, 35, 25, 50]);
    },

    // 完成10~12级传说大单 / 777头奖：全场人群呐喊欢呼喝彩 + 密集鼓掌 + 皇家礼号盛典！
    playCrowdCheer() {
      if (sfxMuted) return;
      const c = ensureCtx();
      if (!c) return;
      softenMusic();
      const t0 = c.currentTime;

      // 1. 盛大礼炮砰声与号角凯旋和弦
      cuteDong(180, 68, 0, 0.22, 0.36);
      cuteDong(240, 88, 0.12, 0.22, 0.34);
      const brass = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
      brass.forEach((freq, idx) => {
        const osc = c.createOscillator();
        const filt = c.createBiquadFilter();
        const g = c.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t0 + 0.04 + idx * 0.06);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(2600, t0 + 0.04 + idx * 0.06);
        g.gain.setValueAtTime(0.0001, t0 + 0.04 + idx * 0.06);
        g.gain.linearRampToValueAtTime(0.095, t0 + 0.08 + idx * 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.85 + idx * 0.06);
        osc.connect(filt);
        filt.connect(g);
        g.connect(sfxBus);
        osc.start(t0 + 0.04 + idx * 0.06);
        osc.stop(t0 + 0.92 + idx * 0.06);
        marimbaNote(freq, 0.05 + idx * 0.065, 0.65, 0.22);
      });

      // 2. 人群欢呼呐喊声浪（双共振峰人声带通滤波噪声："哇啊啊——耶！！"）
      const dur = 1.85;
      const bufLen = Math.floor(c.sampleRate * dur);
      const noiseBuf = c.createBuffer(2, bufLen, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = noiseBuf.getChannelData(ch);
        let prev = 0;
        for (let i = 0; i < bufLen; i++) {
          const white = Math.random() * 2 - 1;
          prev = prev * 0.72 + white * 0.28;
          const env =
            Math.sin(Math.min(1, i / (c.sampleRate * 0.24)) * (Math.PI / 2)) * Math.pow(1 - i / bufLen, 0.78);
          d[i] = prev * env;
        }
      }
      [720, 1380, 2350].forEach((formant, idx) => {
        const src = c.createBufferSource();
        src.buffer = noiseBuf;
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(formant * 0.86, t0 + 0.06);
        bp.frequency.linearRampToValueAtTime(formant * 1.18, t0 + 0.55);
        bp.frequency.linearRampToValueAtTime(formant * 0.95, t0 + dur);
        bp.Q.value = idx === 2 ? 2.4 : 3.6;
        const g = c.createGain();
        g.gain.setValueAtTime(idx === 0 ? 0.28 : 0.22, t0 + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        src.connect(bp);
        bp.connect(g);
        g.connect(sfxBus);
        src.start(t0 + 0.06);
      });

      // 3. 热烈鼓掌喝彩声（22次错落掌声脉冲）
      for (let k = 0; k < 22; k++) {
        const at = t0 + 0.08 + k * 0.068 + Math.random() * 0.025;
        const clapLen = Math.floor(c.sampleRate * 0.038);
        const cb = c.createBuffer(1, clapLen, c.sampleRate);
        const cd = cb.getChannelData(0);
        for (let i = 0; i < clapLen; i++) {
          cd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / clapLen, 2.1);
        }
        const cs = c.createBufferSource();
        cs.buffer = cb;
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1150 + Math.random() * 650;
        bp.Q.value = 1.6;
        const cg = c.createGain();
        cg.gain.value = 0.17 * (1 - k / 28);
        cs.connect(bp);
        bp.connect(cg);
        cg.connect(sfxBus);
        cs.start(at);
      }
      vibrate([35, 30, 45, 30, 60, 35, 90]);
    },

    // 手抠刮刮卡沙沙金属刮擦声
    playScratchScrape() {
      if (sfxMuted) return;
      const c = ensureCtx();
      if (!c) return;
      const len = Math.floor(c.sampleRate * 0.035);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600 + Math.random() * 900;
      bp.Q.value = 2.2;
      const g = c.createGain();
      g.gain.value = 0.09;
      src.connect(bp);
      bp.connect(g);
      g.connect(sfxBus);
      src.start();
    },

    // 老虎机转轮飞旋与定格落锁音效
    playSlotTick(step = 0) {
      marimbaNote(660 + (step % 8) * 55, 0, 0.055, 0.09);
    },
    playSlotStop(reelIdx = 0) {
      cuteDong(260 + reelIdx * 45, 130, 0, 0.11, 0.3);
      marimbaNote(523.25 * (1 + reelIdx * 0.25), 0.01, 0.18, 0.18);
      vibrate(16);
    },

    // 顾客超时差评音效
    playBadReview() {
      cuteDong(210, 120, 0, 0.16, 0.28);
      cuteDong(155, 82, 0.15, 0.24, 0.32);
      vibrate([40, 50, 60]);
    },
  };
})();
