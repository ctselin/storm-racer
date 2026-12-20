/* 七條賽道的即時配樂。每行一小節，和弦後是主旋律。
   斜線後是十六分音符數，省略為八分音符，點是休止。 */
(function () {
  'use strict';
  const pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const pitch = name => pc[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0);
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  const intervals = {
    '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10],
    maj7: [0, 4, 7, 11], add9: [0, 4, 7, 14],
    '6': [0, 4, 7, 9], sus4: [0, 5, 7], dim: [0, 3, 6]
  };
  function chord(name) {
    const root = 34 + (pitch(name) + 2) % 12;
    const tones = intervals[name.replace(/^[A-G][#b]?/, '')];
    if (!tones) throw new Error('未知和弦 ' + name);
    return { name, root, tones };
  }

  function song(BPM, key, score) {
    const chords = [], LEAD = [], NOTES = [];
    for (const row of score.trim().split(/\n/)) {
      const [name, ...phrase] = row.trim().split(/\s+/);
      const cells = [], notes = [];
      chords.push(chord(name));
      for (const token of phrase) {
        const [p, duration = '2'] = token.split('/');
        const len = +duration, rest = p === '.';
        const midi = rest ? 0 : pitch(p) + 12 * (1 + Number(p.slice(-1)));
        cells.push(String(midi));
        notes.push(rest ? null : [midi, len]);
        for (let i = 1; i < len; i++) {
          cells.push(rest ? '0' : '-');
          notes.push(null);
        }
      }
      if (cells.length !== 16) throw new Error(key + ' 第 ' + chords.length + ' 小節長度 ' + cells.length);
      LEAD.push(cells);
      NOTES.push(notes);
    }
    return { BPM, STEP: 15 / BPM, key, bars: LEAD.length, chords, LEAD, NOTES };
  }

  const SONGS = {
    // 短促的上跳，空半拍再溜回來
    shop: song(150, 'C', `
      C    E5 G5/1 ./1 C6/3 G5/1 . E5 D5 C5
      G7   D5 G5/1 ./1 B5/3 A5/1 G5/4 . D5
      Am   E5 A5/1 ./1 C6/3 A5/1 . E5 C5 E5
      F    F5/3 E5/1 F5 A5 C5/4 . C5
      C    E5 G5/1 ./1 C6/3 G5/1 . E5 D5 C5
      Em   B4 E5/1 ./1 G5/3 B5/1 G5 E5 . G5
      Dm7  A5/3 G5/1 F5 D5 . F5 A5 C6
      G7   B5 G5 . D5 F5/3 E5/1 D5 C5/1 B4/1
      F    A5/5 G5/1 F5 . C5 F5 A5
      G    B5/5 A5/1 G5 . D5 G5 B5
      Em   B5 G5/1 ./1 E5/3 D5/1 E5/4 G5 B5
      Am7  C6/4 A5 E5 . C5 E5 G5
      Dm7  F5 A5/1 ./1 C6/3 A5/1 . F5 E5 D5
      G7   D5 F5/1 ./1 B5/3 A5/1 G5 D5 F5 B4
      C    C5/3 E5/1 G5 C6 G5/3 E5/1 C5 .
      G7   . B4 D5 G5 F5/3 D5/1 B4 D5`),

    // 五聲音階，短倚音引出長腔
    temple: song(140, 'D', `
      D     A4/1 B4/1 D5/4 . F#5 E5 D5/4
      Bm    F#5/1 A5/1 B5/4 A5 F#5/4 D5 .
      D     A4/1 B4/1 D5/4 . F#5 A5 F#5/4
      Asus4 E5/3 D5/1 E5/4 A4/4 . A4
      Bm    B4/1 D5/1 F#5/4 . B5 A5 F#5/4
      G6    D5/1 E5/1 B4/4 D5 E5/1 F#5/1 E5 D5/4
      A     E5/3 F#5/1 A5 E5 A5/3 B5/1 A5 E5
      D     F#5 E5 D5/6 ./4 A4/1 B4/1
      G6    B5/6 A5 B5/1 A5/1 F#5 E5 D5
      D     A5/6 F#5 A5/1 F#5/1 E5 D5 F#5
      Bm    B4 D5/1 E5/1 F#5/4 B5/3 A5/1 F#5 D5
      A     E5/1 F#5/1 A5/4 B5 A5/6 .
      G6    B5/6 A5 B5/1 A5/1 F#5 E5 D5
      Bm    F#5/1 A5/1 B5/4 F#5 D5/4 B4 D5
      Asus4 E5/3 F#5/1 A5/4 E5 D5 E5 A4
      D     D5/1 E5/1 F#5 E5 D5/6 ./4`),

    // 兩拍一組，銅管用附點起步
    school: song(160, 'Bb', `
      Bb  Bb4/3 D5/1 F5 F5 D5/3 Bb4/1 D5 F5
      F7  A5/4 F5/3 Eb5/1 C5/4 . F4
      Bb  Bb4/3 D5/1 F5 F5 Bb5/3 A5/1 G5 F5
      Eb  G5/4 Eb5/3 D5/1 Eb5/4 . Bb4
      Cm  C5/3 Eb5/1 G5 G5 Eb5/3 C5/1 Eb5 G5
      F7  A5/4 C6/3 Bb5/1 A5 F5 Eb5 C5
      Bb  D5/3 Eb5/1 F5 D5 Bb4 D5 F5 Bb5
      F   A5/6 F5 C5/4 ./4
      Eb  G5/4 G5/3 F5/1 Eb5 Bb5 G5 Eb5
      Bb  F5/4 F5/3 Eb5/1 D5 Bb5 F5 D5
      Gm  G5/3 A5/1 Bb5 G5 D5/4 G5 D5
      C7  E5/3 F5/1 G5 Bb5 C6/6 G5
      F   A5/4 A5/3 G5/1 F5 C6 A5 F5
      Eb  G5/3 F5/1 Eb5 G5 Bb5/4 G5 Eb5
      F7  C5/3 Eb5/1 F5 A5 C6 A5 F5 Eb5
      Bb  D5/3 F5/1 Bb5/4 Bb4/4 . F4`),

    // 分解和弦留出換氣，長音跨過第三拍
    river: song(132, 'A', `
      Aadd9  . C#5 E5/6 B4 C#5/4
      E      B4/8 . G#4 B4 E5
      F#m7   . C#5 E5/6 A5 G#5 F#5
      Dmaj7  E5 D5/8 . A4 C#5
      Bm7    . D5 F#5/6 C#5 D5/4
      C#m7   E5/8 . B4 C#5 E5
      Dadd9  F#5/6 E5 D5/4 A4 B4
      E7     B4/10 ./4 E5
      F#m7   A5/8 G#5 F#5 E5 C#5
      Aadd9  B4 C#5/6 E5/6 .
      Dmaj7  F#5/8 E5 D5 C#5 A4
      C#m7   B4 C#5/6 G#4/4 . E5
      Bm7    A5/6 F#5 E5 D5/4 F#5
      Dadd9  E5/6 D5 A4/4 B4 D5
      E7     G#5/6 F#5 E5/4 D5 B4
      Aadd9  C#5/8 B4 A4/4 .`),

    // 切分的八度問答，尾端留給短促的電子音
    roof: song(156, 'F#m', `
      F#m  ./1 F#4/1 F#5 F#4/1 ./1 C#5 . A4/1 A5/1 C#5 .
      D    D5/1 D4/1 . A4 D5/1 F#5/1 . A5/3 F#5/1 D5
      A    ./1 A4/1 A5 A4/1 ./1 E5 . C#5/1 A5/1 E5 .
      E    B4/1 B5/1 . G#5 E5/1 B4/1 . E5/3 G#5/1 E5
      F#m  ./1 F#4/1 F#5 F#4/1 ./1 C#5 . A4/1 A5/1 C#5 .
      Bm   B4/1 B5/1 . F#5 D5/1 B4/1 . D5/3 F#5/1 B5
      D    A5/3 F#5/1 . D5 A4/1 A5/1 . F#5 D5
      C#7  G#4/1 G#5/1 . E#5 C#5/1 B4/1 G#4/4 ./4
      A    C#5/3 E5/1 A5 . A4/1 A5/1 . E5 C#5
      E    B4/3 E5/1 G#5 . B4/1 B5/1 . G#5 E5
      Bm   D5/3 F#5/1 B5 . F#4/1 F#5/1 . D5 B4
      F#m  C#5/3 A4/1 F#4/1 F#5/1 . A5/4 C#5 .
      D    D5/3 F#5/1 A5 . A4/1 A5/1 . F#5 D5
      E    E5/3 G#5/1 B5 . E4/1 E5/1 . G#5 B5
      C#7  G#5/1 G#4/1 . B4 C#5 E#5/3 C#5/1 B4 G#4
      F#m  F#4/1 F#5/1 . A5 C#5/1 A4/1 F#5/4 ./4`),

    // 保留原曲的起句和副歌輪廓，加入減和弦與屬七
    storm: song(168, 'Em', `
      Em    E5/3 G5/3 E5 D5 B4 D5 E5
      Em    E5/3 G5/3 B5 A5 G5 E5 B4
      Cmaj7 E5/3 G5/3 C6 B5 G5 E5 C5
      B7    D#5/3 F#5/3 B5 A5 F#5 D#5 B4
      Em    E5 E5 G5 A5 B5/3 A5/3 G5
      D     F#5/3 A5/3 D6 A5 G5 F#5 D5
      F#dim F#5 F#5 A5 C6 A5/3 G5/1 F#5 A5
      B7    F#5/3 A5/3 B5/4 D#6 B5 F#5
      C     E6/6 D6 C6/3 B5/3 C6
      D     D6/6 C6 B5/3 A5/3 F#5
      Em    B5/4 G5/4 E5 G5 B5 E6
      B7    D#6/3 B5/3 F#5 A5/4 B5 D#6
      C     E6/6 G6 F#6/3 E6/3 C6
      Am    C6/4 E6 C6 A5/3 B5/3 C6
      F#dim A5/3 F#5/3 C6 A5/3 F#5/3 C5
      B7    B4/4 F#5 A5 B5/3 A5/1 F#5 D#5`),

    // 半拍重鼓。前半低聲呼應，後半拉寬音域
    black: song(120, 'Gm', `
      Gm    G4/6 . D5/3 C5/1 Bb4/4
      Ebmaj7 ./4 G4 Bb4 D5/4 Bb4/4
      Cm7   C5/6 . G4/3 Bb4/1 Eb5/4
      Gm    ./4 D5 C5 Bb4/6 .
      Gm    G4/6 . D5/3 C5/1 Bb4/4
      Bb    ./4 F4 Bb4 D5/4 F5/4
      F     C5/6 . A4/3 G4/1 F4/4
      D7    F#4/8 . A4 C5 A4
      Gm    G4/6 . D5/3 C5/1 Bb4/4
      Ebmaj7 ./4 G4 Bb4 Eb5/4 D5 Bb4
      Cm7   C5/6 . G4/3 Bb4/1 Eb5/4
      D7    ./4 D5 C5 A4/4 F#4/4
      Ebmaj7 G4/4 Bb4 Eb5/6 D5 Bb4
      Cm    G4/4 C5 Eb5/6 G5 Eb5
      Asus4 E5/6 D5 A4/4 D5 E5
      D7    F#5/8 D5/4 ./4
      Eb    G5/10 F5 Eb5 Bb4
      Bb    D5/6 . F5/3 Eb5/1 D5/4
      F     C5/8 . A4 C5 F5
      Gm    D5/6 . G4/3 A4/1 Bb4/4
      Cm7   Eb5/10 D5 C5 G4
      Eb    Bb4/6 . Eb5/3 F5/1 G5/4
      D7    F#5/6 A5 D5/4 C5 A4
      Gm    Bb4/8 G4/4 ./4
      Eb    G5/10 F5 Eb5 Bb4
      F7    A4/6 . C5/3 Eb5/1 F5/4
      Gm    Bb5/8 . A5 G5 D5
      Bb    F5/6 . D5/3 C5/1 Bb4/4
      Cm7   Eb5/6 G5 Bb5/4 G5 Eb5
      Gm    D5/6 . Bb4/3 C5/1 D5/4
      D7    A4/4 C5 D5 F#5/6 D5
      D7    C5/6 A4 F#4/4 ./4`)
  };
  const resolve = id => typeof id === 'string' && Object.prototype.hasOwnProperty.call(SONGS, id) ? id : 'shop';

  // 主音、疊音、音量、濾波與拍點回聲
  const colors = {
    shop:   { wave: 'triangle', layer: 'sine',     gain: .32, cut: 5100, echo: 2, wet: .09, bass: 1050 },
    temple: { wave: 'sawtooth', layer: 'square',   gain: .23, cut: 3500, echo: 3, wet: .12, bass: 680 },
    school: { wave: 'square',  layer: 'sawtooth', gain: .18, cut: 2900, echo: 2, wet: .07, bass: 850 },
    river:  { wave: 'sine',    layer: 'triangle', gain: .28, cut: 4400, echo: 3, wet: .30, bass: 560 },
    roof:   { wave: 'square',                     gain: .19, cut: 4600, echo: 2, wet: .16, bass: 1600 },
    storm:  { wave: 'sawtooth', layer: 'sawtooth', gain: .27, cut: 4200, echo: 3, wet: .23, bass: 900 },
    black:  { wave: 'triangle',layer: 'sawtooth', gain: .32, cut: 1850, echo: 5, wet: .29, bass: 390 }
  };

  // 固定的 Rudin–Shapiro 序列做鼓皮和鈸的噪聲
  const buffers = new WeakMap();
  function noise(ac) {
    if (buffers.has(ac)) return buffers.get(ac);
    const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = b.getChannelData(0);
    d[0] = 1;
    for (let i = 1; i < d.length; i++) d[i] = (i & 3) === 3 ? -d[i >> 1] : d[i >> 1];
    buffers.set(ac, b);
    return b;
  }

  function rig(ac, dest, id) {
    id = resolve(id);
    const s = SONGS[id], color = colors[id];
    function bus(value, target) {
      const g = ac.createGain();
      g.gain.value = value;
      g.connect(target);
      return g;
    }
    function filter(type, f, target, q = .7) {
      const b = ac.createBiquadFilter();
      b.type = type;
      b.frequency.value = Math.min(f, ac.sampleRate * .46);
      b.Q.value = q;
      b.connect(target);
      return b;
    }
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 8;
    comp.ratio.value = 5;
    comp.attack.value = .003;
    comp.release.value = .15;
    comp.connect(dest);
    // 依各曲全段的平均能量校準，留空間給鼓點和絕招
    const trim = { shop: .68, temple: .55, school: .55, river: .51, roof: .60, storm: .38, black: .46 };
    const mix = bus(trim[id], comp);
    const echo = ac.createDelay(1);
    echo.delayTime.value = s.STEP * color.echo;
    echo.connect(bus(color.wet, mix));
    const lead = filter('lowpass', color.cut, mix);
    lead.connect(echo);
    if (id === 'temple') lead.Q.value = 1.6;
    let backing = filter('lowpass', id === 'black' ? 850 : 3400, mix);
    if (id === 'storm') {
      const shape = ac.createWaveShaper(), curve = new Float32Array(1025);
      for (let i = 0; i < curve.length; i++) curve[i] = .24 * Math.tanh((i - 512) / 120);
      shape.curve = curve;
      shape.oversample = '2x';
      shape.connect(filter('highpass', 100, backing));
      backing = shape;
    }
    return {
      ac, id, lead, backing, mix, noise: noise(ac),
      bass: filter('lowpass', color.bass, mix),
      hat: filter('highpass', id === 'river' ? 5300 : 7200, mix),
      snare: filter('highpass', id === 'black' ? 760 : 1450, mix),
      crash: filter('highpass', 3900, mix)
    };
  }

  // 共用包絡。收尾歸零，撥弦與敲擊聲提早衰減
  function env(R, to, t, len, vol, attack = .005, hold = .60) {
    const g = R.ac.createGain(), a = Math.min(attack, len * .3);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    if (hold * len > a) g.gain.linearRampToValueAtTime(vol * .88, t + hold * len);
    g.gain.exponentialRampToValueAtTime(.0001, t + len);
    g.gain.linearRampToValueAtTime(0, t + len + .002);
    g.connect(to);
    return g;
  }
  function osc(R, to, type, freq, t, len, cents = 0) {
    const o = R.ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.detune.value = cents;
    o.connect(to);
    o.start(t);
    o.stop(t + len + .003);
    return o;
  }
  function hiss(R, to, t, vol, len) {
    const h = R.ac.createBufferSource();
    h.buffer = R.noise;
    h.connect(env(R, to, t, len, vol, .002, .025));
    h.start(t, (t * 1.73) % .16);
    h.stop(t + len + .003);
  }
  function thump(R, t, top, bottom, len, v, type = 'sine') {
    const g = env(R, R.mix, t, len, v, .002, .05);
    const o = osc(R, g, type, top, t, len);
    o.frequency.exponentialRampToValueAtTime(bottom, t + len * .42);
  }
  // 鑼音往下彎，鐘聲則讓非整數泛音先退
  function metal(R, t, note, gong) {
    const f = hz(note), len = gong ? .8 : .54;
    for (const [r, v, l] of [[1, .21, len], [gong ? 1.47 : 2.63, .11, len * .7], [gong ? 2.39 : 4.1, .065, len * .42]]) {
      const o = osc(R, env(R, R.mix, t, l, v, .002, .04), 'sine', f * r, t, l);
      if (gong) o.frequency.exponentialRampToValueAtTime(f * r * .92, t + l);
    }
  }
  // 取下方最近的和弦音，避開二度
  function harmony(n, c) {
    for (let k = 3; k <= 12; k++) if (c.tones.some(x => (n - k - c.root - x) % 12 === 0)) return n - k;
    return n - 12;
  }
  function melody(R, id, c, t, note, beat, B, lv) {
    const color = colors[id], [m, count] = note;
    const n = m + (lv === 2 && m <= 86 ? 12 : 0);
    const gate = id === 'roof' ? .69 : id === 'school' ? .82 : .97;
    const len = beat * count * gate, v = color.gain * (B ? 1.07 : 1) * (lv === 2 ? .90 : 1);
    const attack = id === 'black' ? .047 : id === 'river' ? .028 : .006;
    const hold = id === 'shop' ? .24 : id === 'roof' ? .85 : .72;
    const g = env(R, R.lead, t, len, v, attack, hold);
    const o = osc(R, g, color.wave, hz(n), t, len);
    if (id === 'temple') {
      o.detune.setValueAtTime(-85, t);
      o.detune.linearRampToValueAtTime(0, t + .035);
    }
    if (len > .3 && id !== 'roof' && id !== 'shop') {
      const depth = id === 'temple' ? 25 : 11;
      o.detune.setValueAtTime(0, t + .13);
      for (let k = 0; .18 + k * .08 < len; k++) {
        o.detune.linearRampToValueAtTime(k % 2 ? -depth : depth, t + .18 + k * .08);
      }
    }
    if (color.layer) {
      const octave = id === 'shop' || id === 'river' || id === 'temple';
      const l = id === 'shop' ? Math.min(.13, len) : len;
      const weight = id === 'storm' ? .76 : octave ? .27 : .42;
      const g2 = env(R, R.lead, t, l, v * weight, attack, id === 'shop' ? 0 : .65);
      osc(R, g2, color.layer, hz(n) * (octave ? 2 : 1), t, l, octave ? 0 : -10);
    }
    if (lv || B) {
      const g3 = env(R, R.lead, t, len, v * (lv ? .54 : .34), attack, hold);
      osc(R, g3, id === 'storm' ? 'sawtooth' : 'triangle', hz(harmony(n, c)), t, len);
    }
  }

  // 各曲的低音與伴奏節奏
  const parts = {
    shop(i, B, lv, bass, hit) {
      if (i === 0 || i === 8) bass(0, 2.9, 'triangle', .43);
      if (i === 3 || i === 11) bass(12, 1.35, 'triangle', .32);
      if (i === 6 || i === 14) bass(7, 1.45, 'triangle', .39);
      if (i === 2 || i === 10 || (B && i === 6) || i === 13) hit([1, 2, 3], 1.75, 'sine', .094);
    },
    temple(i, B, lv, bass, hit) {
      if (i === 0 || i === 8 || i === 11) bass(0, i === 0 ? 4 : 2.7, 'sawtooth', .29);
      if (i === 6 || i === 14) bass(7, 1.6, 'triangle', .32);
      if ([0, 3, 6, 10, 12].includes(i)) hit(i === 0 || i === 10 ? [0, 2] : [1, 3], 2.4, 'triangle', .145, .12);
      if (B && i === 15) hit([2], .8, 'square', .058);
    },
    school(i, B, lv, bass, hit) {
      if (i % 4 === 0) bass(i % 8 ? 7 : 0, 3.2, 'square', .185);
      if (i % 4 === 2) hit([0, 1, 2], 1.5, 'sawtooth', .078);
      if (B && i % 8 === 0) hit([1, 2], 1.8, 'triangle', .11);
    },
    river(i, B, lv, bass, hit) {
      if (!i || i === 8) bass(i && B ? 7 : 0, 7.9, 'triangle', .32);
      const line = B ? [0, 2, 4, 3, 1, 2, 4, 2] : [0, 1, 2, 3, 4, 3, 2, 1];
      if (i % 2 === 0) hit([line[i / 2]], 5.7, 'triangle', .18, .16);
      if (lv === 2 && i % 4 === 3) hit([2], 1.8, 'sine', .09, .09);
    },
    roof(i, B, lv, bass, hit) {
      if (i % 4 === 2 || i === 0 || i === 7) bass(i === 7 || i === 14 ? 12 : 0, i === 6 || i === 7 ? .9 : 1.65, 'square', .175);
      const seq = B ? [3, 2, 1, 2] : [0, 2, 1, 3];
      if (i % 4 || lv) hit([seq[i % 4]], .77, 'square', .062, .65);
    },
    storm(i, B, lv, bass, hit, c) {
      if (i % 2 === 0) {
        bass(i === 14 ? 12 : 0, 1.82, 'sawtooth', .19);
        bass(0, 1.82, 'square', .132);
      }
      const open = B || lv === 2;
      const pat = open ? 'x..x..x.x..x..x.' : 'x.xxx.xxx.xxx.x.';
      if (pat[i] === 'x') {
        const len = open ? (pat[i + 2] === 'x' || i === 14 ? 1.9 : 2.85) : .86;
        hit([0, 2, c.tones.length], len, 'sawtooth', .235, .72);
      }
    },
    black(i, B, lv, bass, hit) {
      if (i === 0 || i === 10 || i === 14) {
        const len = i === 0 ? 9.9 : i === 10 ? 3.9 : 1.9;
        bass(i === 10 ? 7 : 0, len, 'sine', .255);
        bass(i === 10 ? 19 : 12, len, 'sawtooth', .145);
      }
      if (!i) hit([0, 1, 2], 15.95, 'triangle', .101, .7, .16);
      if (i === 6 || (B && i === 12)) hit([i === 6 ? 4 : 3], 3.8, 'sine', .123, .28);
    }
  };

  function backing(R, id, c, i, t, dt, B, lv) {
    function bass(offset, steps, wave, v) {
      const len = steps * dt;
      const g = env(R, R.bass, t, len, v, .004, id === 'shop' ? .28 : .76);
      osc(R, g, wave, hz(c.root + offset), t, len);
    }
    // 和弦音依序往上疊，九度已在高八度
    function hit(indices, steps, wave, v, hold = .47, attack = .005) {
      const len = dt * steps, g = env(R, R.backing, t, len, v, attack, hold);
      const tones = c.tones, size = tones.length;
      indices.forEach((k, j) => {
        const offset = tones[k % size] + 12 * Math.floor(k / size);
        const cents = id === 'storm' ? [-6, 4, 7][j] : 0;
        osc(R, g, wave, hz(c.root + 12 + offset), t, len, cents);
      });
    }
    parts[id](i, B, lv, bass, hit, c);
  }

  // 大鼓、小鼓、鈸、最後一圈加鼓、段尾過門
  const beats = {
    shop:   [[0, 6, 8, 11],       [4, 12],    [2, 6, 10, 14],          [3, 14],  [10, 12, 15]],
    temple: [[0, 3, 8, 14],       [6, 10, 12],[0, 3, 6, 8, 11, 14],   [5, 11],  [8, 9, 11, 12, 14, 15]],
    school: [[0, 4, 8, 12],       [2, 6, 10, 14], [0, 4, 8, 12],      [6, 14],  [8, 10, 11, 12, 13, 14, 15]],
    river:  [[0, 7, 10],          [4, 12],    [2, 5, 8, 10, 14],      [6, 13],  [9, 12, 14]],
    roof:   [[0, 4, 8, 12],       [4, 11, 12],[2, 3, 6, 10, 11, 14],  [7, 15],  [10, 11, 14, 15]],
    storm:  [[0, 3, 6, 8, 10, 14],[4, 12],    [0, 2, 4, 6, 8, 10, 12, 14], [4, 12], [10, 11, 12, 13, 14, 15]],
    black:  [[0, 10, 14],         [8],        [0, 3, 6, 10, 12],      [5, 12],  [8, 11, 14, 15]]
  };
  function drums(R, id, bar, i, t, B, lv) {
    const [kick, snare, hat, extra, roll] = beats[id];
    const fill = bar % 8 === 7 && i >= 8;
    const soft = id === 'river', deep = id === 'black', march = id === 'school';
    const temple = id === 'temple', rock = id === 'storm';
    const v = soft ? .65 : march ? .77 : 1;
    if (kick.includes(i) || ((lv || (rock && B)) && extra.includes(i))) {
      if (temple) thump(R, t, 155, 74, .24, .44, 'triangle');
      else if (deep) thump(R, t, 118, 43, .36, .57);
      else thump(R, t, id === 'roof' ? 205 : 150, march ? 68 : 49, rock ? .19 : .165, v * .49);
    }
    const ghost = march && (i === 7 || (bar % 2 && i === 15));
    if (fill ? roll.includes(i) : snare.includes(i) || ghost) {
      const a = v * (fill ? .5 + (i - 8) * .08 : ghost ? .42 : 1);
      hiss(R, R.snare, t, a * (temple ? .115 : .23), deep ? .28 : march ? .088 : .15);
      thump(R, t, temple ? 320 : 215, deep ? 112 : 163, march ? .067 : .104, a * .20, 'triangle');
    }
    if (hat.includes(i) || (lv && i % 2 === 0) || lv === 2) {
      const accent = hat.includes(i);
      hiss(R, R.hat, t, v * (accent ? .092 : .048), accent && i % 4 === 2 ? .096 : .047);
    }
    if (temple) {
      if (!i && bar % 4 === 0) metal(R, t, 50, true);
      if (i === 6 || i === 12 || (i === 3 && B)) hiss(R, R.crash, t, .17, i === 12 ? .37 : .17);
    }
    if (rock && bar % 4 === 0) {
      // E、低四度 B、上行到 G，與 E 小調及 C 大和弦共用
      if (i === 0 || i === 5 || i === 8) metal(R, t, i === 0 ? 88 : i === 5 ? 83 : 91, false);
    }
    if (!i && bar % 8 === 0) hiss(R, R.crash, t, .19 * v, .78);
  }

  function step(R, n, t, level = 0, id = R.id) {
    id = resolve(id);
    const s = SONGS[id], bar = Math.floor(n / 16) % s.bars, i = n % 16;
    const c = s.chords[bar], m = s.NOTES[bar][i], B = bar >= s.bars / 2;
    drums(R, id, bar, i, t, B, level);
    backing(R, id, c, i, t, s.STEP, B, level);
    if (m) melody(R, id, c, t, m, s.STEP, B, level);
  }

  const VOL = [.72, .84, 1.05];
  let current = 'shop', want = false, lv = 0, n = 0, next = 0, startTime = 0;
  let R = null, gain = null, timer = null;
  const on = () => STORE.d.sound && STORE.d.music;
  function pump() {
    if (!R || R.ac.state !== 'running') return;
    const now = R.ac.currentTime;
    if (next < now) next = now + .06;
    while (next < now + .22) {
      step(R, n++, next, lv);
      next += SONGS[current].STEP;
    }
  }
  function fade() {
    if (!R) return;
    clearInterval(timer);
    timer = null;
    const t = R.ac.currentTime, p = gain.gain;
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t);
    else {
      const v = p.value;
      p.cancelScheduledValues(t);
      p.setValueAtTime(v, t);
    }
    p.linearRampToValueAtTime(0, t + .075);
    // 舊音符會自行停止；回聲沒有回授，不會再流入新曲
    R = gain = null;
  }
  function begin() {
    if (!on()) return;
    const a = SOUND.node();
    if (!a) return;
    gain = a.ac.createGain();
    gain.gain.value = 0;
    gain.connect(a.out);
    R = rig(a.ac, gain, current);
    n = 0;
    startTime = a.ac.currentTime + .08;
    next = startTime;
    gain.gain.setTargetAtTime(VOL[lv], a.ac.currentTime, .02);
    timer = setInterval(pump, 50);
    pump();
  }
  function start(id) {
    const name = resolve(id);
    want = true;
    if (R && current === name && on()) return;
    fade();
    current = name;
    lv = 0;
    begin();
  }
  function level(v) {
    if (v === lv || ![0, 1, 2].includes(v)) return;
    lv = v;
    if (!R) return;
    const t = R.ac.currentTime;
    if (v === 2) hiss(R, R.crash, Math.max(t, startTime), .24, .8);
    gain.gain.setTargetAtTime(VOL[v], t, .04);
  }

  window.MUSIC = {
    SONGS, rig, step, start, level,
    stop() { want = false; fade(); },
    toggle() {
      STORE.d.music = !STORE.d.music;
      STORE.save();
      if (want) {
        if (!on()) fade();
        else if (!R) begin();
      }
      return STORE.d.music;
    },
    get playing() { return timer !== null; },
    get now() { return { n, lv, id: current }; },
    get BPM() { return SONGS[current].BPM; },
    get STEP() { return SONGS[current].STEP; },
    get bars() { return SONGS[current].bars; },
    get NOTES() { return SONGS[current].NOTES; },
    get LEAD() { return SONGS[current].LEAD; }
  };
})();
