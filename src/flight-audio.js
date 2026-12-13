// Short original game cues. Render the layers once, then reuse the sample on
// each hit. This also works offline and never opens a second AudioContext.
window.flightFoley = function flightFoley(c, bus) {
  const cache = new Map(),
    voices = new Set(),
    last = new Map();
  const caps = {
    pulse: 0.133,
    strike: 0.105,
    pop: 0.11,
    burst: 0.13,
    critical: 0.095,
    graze: 0.24,
    magic: 0.34,
    warning: 0.33,
  };
  const tones = {
    crab: 98,
    ray: 165,
    jelly: 329.63,
    kraken: 82.4,
    manta: 130.8,
    sun: 220,
    dragon: 110,
    puffer: 310,
    wisp: 486,
    skate: 210,
    imp: 266,
    arc: 660,
    frost: 988,
    orbit: 554,
    solar: 165,
    vortex: 220,
    prism: 830,
  };
  const rate = 24000,
    TAU = Math.PI * 2;
  let serial = 0,
    quietUntil = 0;
  function bake(key, id) {
    let seed = 47231,
      size = 0;
    const samples = new Float32Array(rate * 1.45);
    // Phase continuous sweeps, soft attack/release and short inharmonic overtones.
    function body(at, span, hz, to, volume, bite = 0, attack = 0.003, tail = 5) {
      let phase = 0;
      const offset = Math.round(at * rate),
        len = Math.floor(span * rate);
      for (let j = 0; j < len; j++) {
        const u = j / len,
          t = j / rate;
        phase += (TAU * (to + (hz - to) * (1 - u) ** 3)) / rate;
        const env = Math.min(1, t / attack, (1 - u) * 28) * Math.exp(-u * tail);
        samples[offset + j] +=
          env *
          volume *
          (Math.sin(phase + bite * (1 - u) * Math.sin(phase * 1.47)) + 0.14 * Math.sin(2.002 * phase));
      }
      size = Math.max(size, offset + len);
    }
    // A moving two pole noise band gives wind, foam, tearing and impact grit.
    function air(at, span, from, to, vol, rise = 0.004, tail = 4) {
      let lp = 0,
        hp = 0;
      const offset = Math.round(at * rate),
        len = Math.floor(span * rate);
      for (let j = 0; j < len; j++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const u = j / len,
          noise = seed / 2147483648 - 1;
        const alpha = from + (to - from) * u;
        lp += alpha * (noise - lp);
        hp += alpha * 0.19 * (lp - hp);
        samples[offset + j] +=
          (lp - hp) * vol * Math.min(1, j / (rate * rise), (1 - u) * 18) * Math.exp(-tail * u);
      }
      size = Math.max(size, offset + len);
    }
    function crash(at, gain) {
      air(at, 0.072, 0.91, 0.28, 0.52 * gain);
      air(at, 0.52, 0.33, 0.044, 0.7 * gain, 0.011, 4);
      body(at, 0.42, 198, 48, 0.49 * gain, 0.84);
      body(at + 0.024, 0.31, 107, 61, 0.33 * gain, 0.18);
      for (let i = 0; i < 4; i++) air(at + 0.057 + i * 0.037, 0.064, 0.52, 0.1, 0.11 * gain);
    }
    const hz = tones[id] || 196;
    switch (key) {
      case 'pulse':
        body(0, 0.083, 1100, 275, 0.076, 0.34, 0.001, 6);
        air(0, 0.061, 0.42, 0.17, 0.052);
        body(0.002, 0.108, 249, 119, 0.045);
        break;
      case 'strike':
        air(0, 0.063, 0.68, 0.13, 0.21);
        body(0, 0.088, 470, 133, 0.103, 1.1);
        break;
      case 'critical':
        body(0, 0.14, 1450, 480, 0.13, 1.23);
        body(0.013, 0.16, 560, 150, 0.15);
        air(0, 0.125, 0.88, 0.32, 0.19);
        break;
      case 'pop':
        air(0, 0.16, 0.89, 0.19, 0.23);
        air(0.02, 0.27, 0.29, 0.058, 0.25, 0.008);
        body(0.003, 0.18, 255, 77, 0.15, 0.8);
        body(0.023, 0.16, 626, 152, 0.041, 1.6);
        break;
      case 'burst':
        crash(0, 0.73);
        air(0.066, 0.34, 0.47, 0.1, 0.36);
        air(0.11, 0.39, 0.13, 0.44, 0.18, 0.064, 3.9);
        body(0.044, 0.2, 541, 184, 0.047, 2.2);
        break;
      case 'land':
        air(0, 0.56, 0.34, 0.055, 0.18, 0.026);
        body(0.006, 0.49, 354, 110, 0.112, 0.72);
        [294, 370, 440, 588].forEach((f, i) => body(0.11 + i * 0.074, 0.46, f, f, 0.136, 0.17));
        break;
      case 'end':
        crash(0, 0.63);
        air(0.14, 0.56, 0.33, 0.034, 0.29);
        [392, 330, 220].forEach((f, i) => body(0.12 + i * 0.12, 0.47, f, f * 0.97, 0.145, 0.3));
        break;
      case 'ready':
        body(0, 0.28, 739, 740, 0.078);
        body(0.095, 0.32, 1109, 1110, 0.081);
        break;
      case 'hurt':
        crash(0, 0.85);
        body(0.015, 0.32, 337, 109, 0.24, 1.67);
        body(0.115, 0.28, 246, 82, 0.21, 1.1);
        break;
      case 'ward':
        [637, 962, 1447, 1912].forEach((h, i) => body(0.018 * i, 0.33, h, h * 0.76, 0.11, 0.16));
        air(0, 0.29, 0.97, 0.25, 0.27);
        break;
      case 'graze':
        air(0, 0.195, 0.24, 0.99, 0.19, 0.032);
        body(0, 0.19, 900, 1700, 0.076, 0.11, 0.02);
        break;
      case 'warning':
        body(0, 0.29, hz * 1.12, hz, 0.13, 0.68, 0.01);
        body(0.115, 0.2, hz * 2, hz * 2.02, 0.073, 0.22);
        air(0.01, 0.28, 0.14, 0.74, 0.113, 0.12, 1.2);
        break;
      case 'dive':
        air(0, 0.43, 0.81, 0.09, 0.45, 0.059);
        body(0, 0.34, 611, 118, 0.16, 1.19, 0.026);
        break;
      case 'magic':
        air(0.006, 0.24, 0.39, 0.75, 0.11, 0.024);
        body(0, 0.28, hz * 0.77, hz, 0.078, id === 'arc' ? 2.7 : 0.32);
        body(0.047, 0.19, hz * 1.5, hz * 1.55, 0.054, 0.34);
        break;
      case 'boss':
      case 'rage':
        air(0, 0.96, 0.064, 0.62, 0.36, 0.41, 1.7);
        crash(0.12, 0.64);
        for (const x of [1, 1.011, 1.5]) {
          body(0.09, 0.94, hz * x * 0.63, hz * x * 0.51, 0.21, 1.23, 0.073, 2.55);
          body(0.35, 0.53, hz * x * 1.31, hz * x * 0.75, 0.084, 2.13, 0.092);
        }
        if (key === 'rage') crash(0.3, 0.67);
        break;
      case 'prepare':
        air(0, 0.84, 0.024, 0.48, 0.295, 0.74, 0.51);
        body(0.006, 0.83, hz, hz * 2.06, 0.148, 0.38, 0.53, 0.84);
        body(0.081, 0.74, hz * 1.51, hz * 3, 0.088, 0.53, 0.55, 0.9);
        for (let i = 0; i < 3; i++) body(0.13 + i * 0.225, 0.12, 566, 456, 0.082, 0.23);
        break;
      case 'unleash':
        crash(0, 0.74);
        if (id === 'crab' || id === 'kraken') {
          [0, 0.16, 0.25].forEach((t, i) => {
            air(t, 0.18, 0.78, 0.12, 0.45);
            body(t, 0.29, 330 - i * 40, 72, 0.19, 2);
          });
        } else if (id === 'ray' || id === 'dragon') {
          air(0, 0.79, 0.58, 0.06, 0.64, 0.22, 1.42);
          body(0.06, 0.74, hz * 3.8, 69, 0.21, 1.67, 0.087, 3);
        } else {
          body(0.02, 0.82, hz * 2.55, hz * 0.49, 0.21, 1.9, 0.02, 3);
          air(0.035, 0.92, 0.26, 0.77, 0.22, 0.07, 2.5);
        }
        break;
      case 'expose':
        [660, 988, 1320].forEach((h, i) => body(0.038 * i, 0.3, h, h, 0.078, 0.26));
        air(0, 0.17, 0.58, 0.2, 0.13);
        break;
      case 'surge':
        air(0, 0.8, 0.11, 0.66, 0.38, 0.18, 2.7);
        body(0, 0.5, 75, 240, 0.26, 0.82, 0.06, 2.1);
        [293.66, 440, 587.33, 880].forEach((f, i) => body(i * 0.07, 0.43, f * 0.76, f, 0.11, 0.48));
        crash(0.22, 0.66);
        break;
      case 'victory':
        crash(0, 0.72);
        crash(0.17, 0.67);
        crash(0.41, 0.97);
        air(0.27, 1, 0.1, 0.036, 0.41, 0.08);
        [220, 330, 440, 554, 660].forEach((f, i) => body(0.38 + i * 0.062, 0.61, f * 0.987, f, 0.145, 0.22));
        break;
      case 'pickup':
      case 'draft':
      case 'upgrade': {
        const chord =
          key === 'pickup' ? [880, 1320] : key === 'draft' ? [330, 494, 660] : [440, 554, 660, 880];
        chord.forEach((f, i) => body(i * 0.047, 0.32, f * 1.053, f, 0.132, 0.36));
        if (key === 'upgrade') air(0, 0.36, 0.05, 0.51, 0.22, 0.069);
        break;
      }
      default:
        return;
    }
    const data = c.createBuffer(1, size, rate),
      out = data.getChannelData(0);
    for (let i = 0; i < size; i++) out[i] = Math.tanh(samples[i] * 1.15) * 0.8;
    return data;
  }
  function stop() {
    for (const node of voices) {
      node.onended = null;
      node.stop();
      node.disconnect();
    }
    voices.clear();
    last.clear();
    quietUntil = 0;
  }
  function play(kind, x = 195, detail = '') {
    const now = c.currentTime;
    if (now - (last.get(kind) ?? -10) < (caps[kind] || 0.052)) return;
    if (voices.size >= 16 || (voices.size >= 10 && caps[kind])) return;
    last.set(kind, now);
    const id = tones[detail] ? detail : '';
    const key = kind + id;
    if (!cache.has(key)) cache.set(key, bake(kind, id));
    const buffer = cache.get(key);
    if (!buffer) return;
    const node = c.createBufferSource();
    const amp = c.createGain();
    node.buffer = buffer;
    const accent = ['boss', 'rage', 'surge', 'victory', 'unleash', 'prepare', 'hurt'].includes(kind);
    if (accent) quietUntil = now + 0.42;
    const amount = kind === 'pulse' && detail ? 1.19 : 1;
    amp.gain.value = amount * (now < quietUntil && !accent ? 0.45 : 0.88);
    const variance = caps[kind] ? (((++serial * 7) % 11) - 5) * 0.013 : 0;
    node.playbackRate.value = 1 + variance + (kind === 'pulse' && detail ? 0.23 : 0);
    node.connect(amp);
    if (c.createStereoPanner) {
      const pan = c.createStereoPanner();
      pan.pan.value = Math.max(-0.62, Math.min(0.62, (x - 195) / 317));
      amp.connect(pan).connect(bus);
    } else amp.connect(bus);
    voices.add(node);
    node.onended = () => {
      voices.delete(node);
      node.disconnect();
    };
    node.start(now);
  }
  return { play, stop };
};
