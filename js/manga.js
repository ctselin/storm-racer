/* 漫畫分鏡：自己放絕招（或飛出去）的瞬間，整個畫面變成黑白網點加集中線，只有自己的車保留彩色。
   發動時場景改用較低解析度畫一次，再加工成漫畫，所以不會比平常慢；開賽前先暖機，第一次放才不會頓。只改畫面，不影響比賽。系統設定「減少動態效果」時不播放 */
(function () {
  const T3 = THREE, calm = matchMedia('(prefers-reduced-motion: reduce)'), SCALE = 0.75;
  const FRAG = `uniform sampler2D map, mask; uniform vec2 size, tex, car; uniform float k, seed, px, gain; varying vec2 vUv;
    float lum(vec2 p) { return pow(dot(texture2D(map, p).rgb, vec3(.299, .587, .114)), gain); }
    float hash(float n) { return fract(sin(n * 91.17 + seed * 13.7) * 43758.5); }
    void main() {
      vec4 src = texture2D(map, vUv); vec2 e = max(px * 1.3 / size, 1. / tex);
      // 墨線：明暗變化大的地方描黑
      float gx = lum(vUv + vec2(e.x, 0.)) - lum(vUv - vec2(e.x, 0.)), gy = lum(vUv + vec2(0., e.y)) - lum(vUv - vec2(0., e.y)), ink = smoothstep(.1, .24, length(vec2(gx, gy)));
      // 網點：斜 45 度，越暗點越大；太暗全黑，太亮全白
      float l = smoothstep(.06, .82, lum(vUv)), cell = 6. * px; vec2 q = vUv * size; q = vec2(q.x + q.y, q.x - q.y) * .7071 / cell; float d = length(fract(q) - .5), r = sqrt(clamp(1. - l, 0., 1.)) * .62, aa = .75 / cell;
      float tone = l < .16 ? 0. : l > .78 ? 1. : smoothstep(r - aa, r + aa, d);
      vec3 c = vec3(mix(.07, 1., tone * (1. - ink)));
      // 集中線：從車子往外放射
      vec2 v = (vUv - car) * vec2(size.x / size.y, 1.); float a = atan(v.y, v.x) / 6.28318 + .5, R = length(v), n = floor(a * 150.), f = abs(fract(a * 150.) - .5), h = hash(n), from = .34 + h * .42;
      float w = h > .42 ? smoothstep(from, from + .55, R) * (.2 + hash(n + 7.) * .34) : 0., aw = .16 / max(R, .1) * px * 900. / size.y * .12, line = (1. - smoothstep(w, w + aw, f)) * step(.001, w);
      c = mix(c, vec3(hash(n + 3.) > .35 ? .05 : 1.), line);
      // 自己的車：彩色，外面一圈白邊
      float m = texture2D(mask, vUv).a, o = 0.; for (int i = 0; i < 8; i++) { float t = float(i) * .7854; o = max(o, texture2D(mask, vUv + vec2(cos(t), sin(t)) * 3.2 * px / size).a); }
      c = mix(c, vec3(1.), clamp(o - m, 0., 1.)); c = mix(c, src.rgb, m); gl_FragColor = vec4(mix(src.rgb, c, k), 1.);
    }`;
  class Manga {
    constructor(view) {
      this.v = view; this.end = this.from = 0; const gl2 = view.R.capabilities.isWebGL2, o = { encoding: T3.sRGBEncoding }, deep = gl2 || view.R.extensions.has('WEBGL_depth_texture');
      this.a = new T3.WebGLRenderTarget(4, 4, o); this.b = new T3.WebGLRenderTarget(4, 4, { depthBuffer: false }); if (deep) this.a.depthTexture = new T3.DepthTexture(4, 4, gl2 ? T3.UnsignedIntType : T3.UnsignedShortType);
      // 遮罩材質：拿場景的深度比對，被別的東西擋住的地方不算自己的車
      this.only = new T3.ShaderMaterial({ side: T3.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { z: { value: this.a.depthTexture || null }, size: { value: new T3.Vector2() }, clip: { value: new T3.Vector2() } }, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: deep ? 'uniform sampler2D z; uniform vec2 size, clip; float far(float d) { return clip.x * clip.y / (clip.y - d * (clip.y - clip.x)); } void main() { float a = far(gl_FragCoord.z), b = far(texture2D(z, gl_FragCoord.xy / size).r); if (a > b + .03 + b * b * ' + (gl2 ? '3e-6' : '6e-4') + ') discard; gl_FragColor = vec4(1.); }' : 'void main() { discard; }' /* 沒有深度貼圖的舊手機：車子就跟著變黑白 */ });
      this.u = { map: { value: this.a.texture }, mask: { value: this.b.texture }, size: { value: new T3.Vector2() }, tex: { value: new T3.Vector2() }, car: { value: new T3.Vector2() }, k: { value: 0 }, seed: { value: 0 }, px: { value: 1 }, gain: { value: 1 } };
      this.sc = new T3.Scene(); this.cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1); const q = new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG })); q.frustumCulled = false; this.sc.add(q); view.R.compile(this.sc, this.cam);
    }
    fire(sec) { const now = performance.now(); if (!calm.matches && now + sec * 1000 > this.end) { this.from = now; this.end = now + sec * 1000; } }
    stop() { this.end = 0; this.a.dispose(); this.b.dispose(); } // 貼圖下次用到時會自動重建
    // 開賽前先畫一次，把著色器和貼圖準備好
    warm() { if (calm.matches) return; this.end = performance.now() + 1000; try { this.render(true); } catch (e) { console.warn('漫畫分鏡暖機失敗', e); } this.end = 0; }
    // 回傳 true 表示這一格已經由這裡畫好
    render(dry) {
      const now = performance.now(), left = (this.end - now) / 1000; if (left <= 0) return false;
      const v = this.v, R = v.R, sc = v.stage.scene, cam = v.cam, m = v.models[Math.max(0, v.race.mine)], u = this.u, s = R.getDrawingBufferSize(u.size.value), w = Math.ceil(s.x * SCALE), h = Math.ceil(s.y * SCALE); if (this.a.width !== w || this.a.height !== h) { this.a.setSize(w, h); this.b.setSize(w, h); }
      const bg = sc.background, night = bg && bg.isColor && bg.r * 0.3 + bg.g * 0.59 + bg.b * 0.11 < 0.06, al = R.getClearAlpha(), fx = m.fx.visible; u.tex.value.set(w, h); this.only.uniforms.size.value.set(w, h); this.only.uniforms.clip.value.set(cam.near, cam.far);
      try {
        R.setRenderTarget(this.a); R.render(sc, cam);
        sc.background = null; R.setClearAlpha(0); R.shadowMap.autoUpdate = false; m.fx.visible = false; m.traverse(o => o.layers.enable(1)); cam.layers.set(1); sc.overrideMaterial = this.only; R.setRenderTarget(this.b); R.render(sc, cam);
      } catch (e) { this.end = 0; console.warn('漫畫分鏡停用', e); }
      finally { sc.overrideMaterial = null; m.traverse(o => o.layers.disable(1)); cam.layers.set(0); m.fx.visible = fx; sc.background = bg; R.shadowMap.autoUpdate = true; R.setClearAlpha(al); R.setRenderTarget(null); }
      if (!this.end || dry) return false;
      const p = m.position.clone(); p.y += 0.25; p.project(cam); u.car.value.set(p.x / 2 + 0.5, p.y / 2 + 0.5); u.px.value = s.y / Math.max(1, v.canvas.clientHeight); u.gain.value = night ? 0.5 : 1; /* 夜景先提亮，才不會黑成一片 */ u.k.value = Math.min(1, left / 0.18); u.seed.value = Math.floor((now - this.from) / 83) % 7;
      R.render(this.sc, this.cam); return true;
    }
  }
  window.MANGA = Manga;
})();
