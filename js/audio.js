/* 音效：全部即時合成，不需要音檔 */
(function () {
  let ac, eng, gain, out;
  const on = () => STORE.d.sound;
  function sync() { if (!ac) return; try { Promise.resolve(document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); } catch (e) {} }
  function init() { if (ac || !on()) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination); if (document.hidden) sync(); }
  document.addEventListener('visibilitychange', sync);
  function beep(f, len, type, vol, to) { init(); if (!ac || !on()) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol || 0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len); }
  function noise(len, vol) { init(); if (!ac || !on()) return; const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = vol; s.buffer = b; s.connect(g); g.connect(out); s.start(); }
  window.SOUND = {
    init, node() { init(); return ac && { ac, out }; }, click: () => beep(620, 0.05, 'square', 0.05), count: () => beep(440, 0.16, 'square', 0.12), go: () => beep(880, 0.45, 'square', 0.14), good: () => { beep(660, 0.1); setTimeout(() => beep(990, 0.2), 90); }, bad: () => beep(200, 0.3, 'sawtooth', 0.12, 90),
    hit: p => { noise(0.09, Math.min(0.4, 0.08 + p * 0.04)); beep(210 + Math.random() * 60, 0.07, 'square', Math.min(0.12, 0.03 + p * 0.012), 110); },
    skill: () => { noise(0.7, 0.28); beep(180, 0.55, 'sawtooth', 0.12, 1250); setTimeout(() => beep(990, 0.25, 'square', 0.07, 1500), 120); },
    bite: () => { noise(0.12, 0.3); beep(820, 0.09, 'square', 0.1, 300); setTimeout(() => beep(1200, 0.12, 'square', 0.09, 500), 70); }, hurt: () => beep(520, 0.5, 'triangle', 0.16, 120),
    crash: () => { noise(0.5, 0.5); beep(160, 0.3, 'triangle', 0.3, 50); }, land: h => noise(0.12, Math.min(0.35, h * 0.03)), win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.22), i * 120)),
    engine(v) { // v < 0 表示停止
      if (v < 0 || !on()) { if (eng) { eng.stop(); eng = null; } return; } init(); if (!ac) return;
      if (!eng) { eng = ac.createOscillator(); eng.type = 'sawtooth'; gain = ac.createGain(); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; eng.connect(f); f.connect(gain); gain.connect(out); gain.gain.value = 0; eng.start(); }
      eng.frequency.setTargetAtTime(90 + v * 17, ac.currentTime, 0.05); gain.gain.setTargetAtTime(v > 0.5 ? 0.05 : 0, ac.currentTime, 0.08);
    }
  };
})();
