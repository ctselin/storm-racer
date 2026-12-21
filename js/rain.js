/* 魔王關的下雨：只改畫面和聲音，比賽計算完全不動。
   室外：雨絲跟著鏡頭、天色變暗、偶爾打雷。室內（文具店、教室）：不下雨絲，改成暗一點的暴風雨夜，打雷閃光加雨聲。
   雨絲全部在顯示卡裡動（著色器算位置），每一格不用重算，手機也跑得動。 */
(function () {
  const T3 = THREE, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const INDOOR = { shop: true, storm: true };
  const BOX = [14, 9, 14], FALL = 13, WIND = 0.2; // 雨絲範圍（以鏡頭為中心）、落下速度、風吹的斜度

  function streaks(n) {
    const pos = new Float32Array(n * 6), tip = new Float32Array(n * 2), R = Math.random;
    for (let i = 0; i < n; i++) { const x = (R() - 0.5) * BOX[0], y = R() * BOX[1], z = (R() - 0.5) * BOX[2], o = i * 6; pos.set([x, y, z, x, y, z], o); tip[i * 2 + 1] = 1; }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(pos, 3)); g.setAttribute('tip', new T3.BufferAttribute(tip, 1));
    const m = new T3.ShaderMaterial({
      uniforms: { t: { value: 0 }, eye: { value: new T3.Vector3() }, color: { value: new T3.Color('#e4eefa') } },
      vertexShader: `attribute float tip; uniform float t; uniform vec3 eye; varying float a;
        void main() {
          vec3 p = position; float h = ${BOX[1].toFixed(1)};
          p.y = mod(p.y - t * ${FALL.toFixed(1)}, h) - h * 0.45;              // 一直往下掉，掉到底從上面再來
          p.x += (p.y) * ${WIND.toFixed(2)};                                    // 被風吹斜
          p.y -= tip * 0.9; p.x -= tip * 0.9 * ${WIND.toFixed(2)};           // 雨絲的長度
          vec3 w = p + vec3(floor(eye.x), eye.y, floor(eye.z)); // 跟著鏡頭，對齊格子才不會跟著抖
          vec4 v = modelViewMatrix * vec4(w, 1.0); a = (1.0 - tip * 0.7) * clamp(1.0 - length(v.xyz) / 14.0, 0.0, 1.0);
          gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform vec3 color; varying float a; void main() { gl_FragColor = vec4(color, min(1.0, a * 1.1)); }`,
      transparent: true, depthWrite: false, fog: false
    });
    const s = new T3.LineSegments(g, m); s.frustumCulled = false; s.renderOrder = 25; return s; // 畫在暗幕後面，雨絲才不會被壓暗
  }

  // 蓋在鏡頭前的一片：平常把畫面壓暗偏藍，打雷時變亮
  function veil(tint, dark) {
    const dim = new T3.Mesh(new T3.PlaneGeometry(4, 4), new T3.MeshBasicMaterial({ color: tint, transparent: true, opacity: dark, depthTest: false, depthWrite: false, fog: false }));
    const flash = new T3.Mesh(new T3.PlaneGeometry(4, 4), new T3.MeshBasicMaterial({ color: '#dfe8ff', blending: T3.AdditiveBlending, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
    for (const m of [dim, flash]) { m.frustumCulled = false; m.renderOrder = 20; }
    flash.renderOrder = 21; flash.visible = false; return { dim, flash };
  }

  // 雨聲：一段會循環的雜訊，濾掉刺耳的高音；打雷：低沉的雜訊慢慢變小
  function sound() {
    const n = window.SOUND && SOUND.node(); if (!n) return null; const { ac, out } = n, len = 2 * ac.sampleRate, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = last; }
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = b; src.loop = true; f.type = 'lowpass'; f.frequency.value = 2600; g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(out); src.start(); g.gain.setTargetAtTime(0.06, ac.currentTime, 0.8); // 機車人：雨聲太大
    return {
      thunder(k) { const t = ac.currentTime, s = ac.createBufferSource(), lp = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = b; lp.type = 'lowpass'; lp.frequency.value = 160; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(0.3 * k, t + 0.08); v.gain.exponentialRampToValueAtTime(0.001, t + 2.6); s.connect(lp); lp.connect(v); v.connect(out); s.start(t); s.stop(t + 2.7); },
      stop() { try { g.gain.setTargetAtTime(0, ac.currentTime, 0.3); src.stop(ac.currentTime + 1.2); } catch (e) { /* 已經停了 */ } }
    };
  }

  function make(view, race) {
    const sc = view.stage.scene, id = race.def.id, inside = !!INDOOR[id], n = window.LITE ? 900 : 1400;
    const rain = inside ? null : streaks(n), v = inside ? veil('#060a14', 0.56) : veil('#16202c', 0.34); if (rain) sc.add(rain); sc.add(v.dim, v.flash);
    // 室內：像晚上九、十點只開幾盞燈的店面和教室。燈光調弱（會發光的燈、招牌不受影響），再整體壓暗一層
    if (inside) sc.traverse(o => { if (o.isLight) o.intensity *= o.isHemisphereLight || o.isAmbientLight ? 0.38 : 0.5; });
    // 霧和背景也一起變灰，遠處才不會還是大晴天
    const grey = new T3.Color('#4a5868'); if (sc.background && sc.background.isColor) sc.background = sc.background.clone().lerp(grey, 0.55); if (sc.fog) sc.fog.color = sc.fog.color.clone().lerp(grey, 0.5);
    const extra = RAIN.add[id] ? RAIN.add[id](view, race, { inside }) : null;
    let audio = null, next = 4 + Math.random() * 5, glow = 0, rumble = -1; const fwd = new T3.Vector3();
    return RAIN.now = { // RAIN.now 給測試看
      view, rain, veil: v,
      tick(dt) {
        if (extra && extra.tick) extra.tick(dt);
        const cam = view.cam; if (rain) { const u = rain.material.uniforms; u.t.value += dt; u.eye.value.copy(cam.position); }
        cam.getWorldDirection(fwd); for (const m of [v.dim, v.flash]) { m.position.copy(cam.position).addScaledVector(fwd, 0.2); m.quaternion.copy(cam.quaternion); }
        if (!audio && !race.over && race.elapsed > -3) audio = sound(); // 比完不要再重建雨聲
        if (race.over && audio) { audio.stop(); audio = null; } if (race.over) return;
        next -= dt; if (next < 0) { next = 7 + Math.random() * 9; glow = calm.matches ? 0 : 1; rumble = 0.25 + Math.random() * 0.6; }
        if (rumble >= 0 && (rumble -= dt) < 0 && audio) audio.thunder(0.6 + Math.random() * 0.4);
        // 閃兩下再慢慢暗掉；設定「減少動態」的人不閃，只有雷聲
        glow = Math.max(0, glow - dt * 2.2); const k = glow > 0.75 ? (glow - 0.75) * 4 : glow > 0.45 && glow < 0.6 ? 0.5 : glow * 0.4;
        v.flash.visible = k > 0.01; v.flash.material.opacity = Math.min(0.32, k * 0.32);
      },
      stop() { if (audio) audio.stop(); audio = null; if (extra && extra.stop) extra.stop(); }
    };
  }

  window.RAIN = { make, add: window.RAIN_ADD || {}, // 各賽道檔案先載入時放在 RAIN_ADD
    boss: race => race.entrants.some(e => e.id === 'boss') };
})();
