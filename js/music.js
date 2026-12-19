/* 比賽配樂：原創曲，全部即時合成，不用音檔。16 小節循環（前 8 段落、後 8 副歌）。
   level：0 一般、1 最後一圈（鼓加快、主旋律加和聲）、2 絕招中（主旋律升高八度、全部打開）。每個十六分音符重看一次，反應才會快 */
(function () {
  const BPM = 168, STEP = 60 / BPM / 4, hz = n => 440 * Math.pow(2, (n - 69) / 12);
  // 每小節的和弦根音（MIDI）；段落用短切節奏，副歌放長
  const ROOT = [40, 40, 36, 38, 40, 43, 45, 47, 36, 38, 40, 43, 36, 38, 47, 40];
  // 和聲：E 小調音階往下三度；D# 是屬和弦的導音，另外處理
  const KEY = [4, 6, 7, 9, 11, 0, 2], below = n => { if (n % 12 === 3) return -4; let k = 0, m = n; while (k < 2) if (KEY.includes(--m % 12)) k++; return m - n; };
  const CHUG = 'x.xxx.xxx.xxx.x.', OPEN = 'x..x..x.x..x..x.';
  // 主旋律：每格一個十六分音符，數字是 MIDI 音高，0 休止，- 延長
  const LEAD = `
    76 - - 79 - - 76 - 74 - 71 - 74 - - - | 76 - - 79 - - 83 - 81 - 79 - 76 - - - | 72 - - 76 - - 79 - 76 - 74 - 72 - - - | 74 - - 78 - - 81 - 78 - 74 - 78 - - -
    76 - 76 - 79 - 81 - 83 - - 81 - - 79 - | 79 - - 83 - - 86 - 83 - 81 - 79 - - - | 81 - 81 - 84 - 83 - 81 - - 79 - - 76 - | 78 - - 81 - - 83 - - - 87 - 83 - - -
    88 - - - - - 86 - 84 - - 83 - - 84 - | 86 - - - - - 84 - 83 - - 81 - - 83 - | 83 - - - 79 - - - 76 - 79 - 83 - 88 - | 86 - - 83 - - 79 - 83 - - - 86 - - -
    88 - - - - - 91 - 90 - - 88 - - 86 - | 86 - - - 88 - 86 - 81 - - 83 - - 86 - | 87 - - 83 - - 87 - 90 - - 87 - - 83 - | 88 - - - - - - - 83 - 86 - 88 - 91 -`
    .trim().split(/[|\n]/).map(s => s.trim()).filter(Boolean).map(b => b.split(/\s+/));
  const NOTES = LEAD.map(b => b.map((x, i) => { if (x === '-' || x === '0') return null; let n = 1; while (b[i + n] === '-') n++; return [+x, n]; }));
  function rig(ac, dest) { // 各聲部的匯流排
    const bus = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; }, filt = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.16; comp.connect(dest); const mix = ac.createGain(); mix.gain.value = 0.5; mix.connect(comp);
    const curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 5) * 0.9; }
    const shape = ac.createWaveShaper(); shape.curve = curve; shape.oversample = '2x'; const gtr = bus(0.36, mix), cab = filt('lowpass', 3400, 0.6, gtr), mid = filt('peaking', 1100, 0.8, cab); mid.gain.value = 5; const low = filt('highpass', 95, 0.5, mid); shape.connect(low); const drive = bus(0.55, shape);
    const lead = bus(0.75, mix), echo = ac.createDelay(1), fb = bus(0.28, echo), wet = bus(0.3, lead); echo.delayTime.value = STEP * 3; echo.connect(fb); echo.connect(wet); const ltone = filt('lowpass', 4200, 0.7, lead); ltone.connect(echo);
    const n = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = n.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
    return { ac, drive, lead: ltone, bass: filt('lowpass', 900, 1.2, bus(0.2, mix)), drum: bus(0.85, mix), noise: n, hat: filt('highpass', 7200, 0.7, bus(0.17, mix)), snare: filt('highpass', 1300, 0.6, bus(0.42, mix)), crash: filt('highpass', 4200, 0.5, bus(0.2, mix)) };
  }
  const env = (R, to, t, v, len, a = 0.004) => { const g = R.ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, len * 0.6)); g.gain.exponentialRampToValueAtTime(0.0008, t + len); g.connect(to); return g; };
  const osc = (R, type, f, t, len, to, det = 0) => { const o = R.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(to); o.start(t); o.stop(t + len + 0.02); return o; };
  const hiss = (R, to, t, v, len) => { const s = R.ac.createBufferSource(), g = R.ac.createGain(); s.buffer = R.noise; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(g); g.connect(to); s.start(t, t * 1.7 % 0.5, len + 0.02); };
  const kick = (R, t, v = 1) => { const g = R.ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); g.connect(R.drum); const o = osc(R, 'sine', 155, t, 0.2, g); o.frequency.exponentialRampToValueAtTime(46, t + 0.09); };
  const snare = (R, t, v = 1) => { hiss(R, R.snare, t, v, 0.16); const g = R.ac.createGain(); g.gain.setValueAtTime(0.4 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.11); g.connect(R.drum); osc(R, 'triangle', 205, t, 0.11, g).frequency.exponentialRampToValueAtTime(150, t + 0.1); };
  function chord(R, t, root, len, open) { const g = env(R, R.drive, t, open ? 0.34 : 0.4, len); for (const [n, d] of [[12, -6], [19, 4], [24, 7]]) osc(R, 'sawtooth', hz(root + n), t, len, g, d); }
  function play(R, t, n, len, v, third) { for (const [a, d, k] of third ? [[0, -7, 1], [0, 8, 0.8], [third, 3, 0.55]] : [[0, -7, 1], [0, 8, 0.8]]) { const g = env(R, R.lead, t, v * k, len, 0.008), o = osc(R, 'sawtooth', hz(n + a), t, len, g, d); if (len > 0.3) { o.detune.setValueAtTime(d, t + 0.16); for (let i = 0; i < len * 12; i++) o.detune.linearRampToValueAtTime(d + (i % 2 ? -16 : 16), t + 0.2 + i / 12); } } }
  // 排一個十六分音符
  function step(R, n, t, level) {
    const bar = Math.floor(n / 16) % 16, i = n % 16, root = ROOT[bar], chorus = bar >= 8, hot = level > 0, fill = (bar === 7 || bar === 15) && i >= 8;
    if (i === 0 && (bar % 8 === 0)) hiss(R, R.crash, t, 1, 1.4);
    if (fill && i >= 10) snare(R, t, 0.4 + (i - 10) * 0.1); else if (i === 4 || i === 12) snare(R, t);
    if (chorus || hot ? i % 4 === 0 || i === 6 || i === 14 : 'x..x..x.x.x...x.'[i] === 'x') kick(R, t);
    if (level === 2 || i % 2 === 0) hiss(R, R.hat, t, i % 4 === 2 ? 1 : 0.55, i % 4 === 2 ? 0.09 : 0.035);
    if (i % 2 === 0) { const l = STEP * 1.8, g = env(R, R.bass, t, 0.8, l); osc(R, 'sawtooth', hz(root + (i === 14 ? 12 : 0)), t, l, g); osc(R, 'square', hz(root), t, l, g, 5); }
    const pat = chorus || level === 2 ? OPEN : CHUG; if (pat[i] === 'x') { let k = 1; while (pat[i + k] === '.') k++; chord(R, t, root, STEP * (pat === OPEN ? Math.min(k, 3) * 0.96 : 0.85), pat === OPEN); }
    const m = NOTES[bar][i]; if (m) { const len = STEP * m[1] * 0.97, third = hot || chorus ? below(m[0]) : 0; play(R, t, m[0] + (level === 2 ? 12 : 0) - (level === 2 && m[0] > 86 ? 12 : 0), len, chorus ? 0.36 : 0.3, third); }
  }
  const VOL = [0.72, 0.84, 1.05]; // 各強度的音量
  let R = null, gain = null, n = 0, next = 0, timer = 0, lv = 0, want = false;
  const on = () => STORE.d.sound && STORE.d.music;
  function pump() { if (!R || R.ac.state !== 'running') return; const now = R.ac.currentTime; if (next < now) next = now + 0.06; while (next < now + 0.22) { step(R, n++, next, lv); next += STEP; } }
  window.MUSIC = {
    BPM, STEP, NOTES, LEAD, rig, step, bars: 16,
    start() { want = true; if (!on() || timer) return; const a = SOUND.node(); if (!a) return; if (!R || R.ac !== a.ac) { gain = a.ac.createGain(); gain.connect(a.out); R = rig(a.ac, gain); } gain.gain.cancelScheduledValues(0); gain.gain.setTargetAtTime(VOL[0], a.ac.currentTime, 0.02); n = 0; lv = 0; next = a.ac.currentTime + 0.08; timer = setInterval(pump, 50); pump(); },
    stop() { want = false; if (!timer) return; clearInterval(timer); timer = 0; gain.gain.setTargetAtTime(0, R.ac.currentTime, 0.18); },
    level(v) { if (v === lv) return; if (v === 2 && R && timer) { hiss(R, R.crash, R.ac.currentTime, 1.2, 1.2); } lv = v; if (gain && timer) gain.gain.setTargetAtTime(VOL[v], R.ac.currentTime, 0.04); },
    toggle() { STORE.d.music = !STORE.d.music; STORE.save(); if (want) { if (on()) this.start(); else { this.stop(); want = true; } } return STORE.d.music; },
    get playing() { return !!timer; }, get now() { return { n, lv }; }
  };
})();
