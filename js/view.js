/* 3D 顯示。外觀全部向 window.ART 要，這裡只管算圖器、鏡頭、車子擺放。 */
(function () {
  const T3 = THREE, S = SIM, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const CAMS = ['追車', '空拍', '遠景'];
  // 遠景視角：az 是鏡頭在賽道的哪個方向（0 = 南邊往北看，90 = 東邊往西看），el 是俯角，pad 留邊
  const OVERVIEW = { shop: { az: 0, el: 80 }, temple: { az: 0, el: 45, pel: 72 }, school: { az: 0, el: 45 }, river: { az: 0, el: 45, near: 1.05 }, storm: { az: 0, el: 80 }, roof: { az: 0, el: 45 } }; // 機車人：文具店、教室用鳥瞰，其他 45 度，盡量看得到全局 // 機車人：鏡頭不要太遠，一小段看不到車沒關係
  const NEAR = 110, FAR = 85; // 車子在畫面上的長度（像素）：大於 NEAR 用細緻版，小於 FAR 用簡單版，中間維持原狀才不會閃
  // 坡頂會擋住視線時，鏡頭要多高才看得到車
  const PEEK = [1, 1.7, 2.5, 3.4];
  function crest(T, c, b) { let top = -1e9; const y = c.y + 0.3; for (const d of PEEK) top = Math.max(top, y + (S.ground(T, c.slot, Math.max(0, c.s - d)) + 0.35 - y) * b / d); return top; }
  /* 大家的畫質都一樣，以手機跑得順為準：場景檔看 window.LITE 決定擺多少東西，一律用減量版。慢的機器只會自動降解析度 */
  if (window.LITE === undefined) window.LITE = true;
  const RATIO = () => Math.min(devicePixelRatio || 1, 1.5);
  let loading = false; { const L = T3.DefaultLoadingManager; L.onStart = () => { loading = true; }; L.onLoad = () => { loading = false; }; }
  class View {
    constructor(canvas) {
      const R = this.R = new T3.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
      R.outputEncoding = T3.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFShadowMap;
      this.canvas = canvas; this.ratio = this.best = RATIO(); this.cam = new T3.PerspectiveCamera(50, 1, 0.05, 500); this.mode = null; this.camMode = 0; this.slow = 0; this.thumbs = new Map();
      View.now = this; /* 給測試看 */ this.ro = new ResizeObserver(() => this.size()); this.ro.observe(canvas.parentElement); this.size(); this.turnable();
    }
    // 車庫的車由玩家左右拖曳來轉，不會自己轉；放手後順勢滑一小段
    turnable() {
      const c = document.getElementById('ui'); this.drag = null; this.glide = 0; if (!c) return; // 介面層蓋在畫布上面，拖曳要從它收
      c.addEventListener('pointerdown', e => { if (e.target !== c || this.mode !== 'garage' || document.body.dataset.screen !== 'garage' || this.drag || e.button) return; this.drag = { id: e.pointerId, x: e.clientX, t: e.timeStamp }; this.glide = 0; c.classList.add('turning'); try { c.setPointerCapture(e.pointerId); } catch (x) { /* 有些瀏覽器不支援 */ } });
      c.addEventListener('pointermove', e => { const d = this.drag; if (!d || d.id !== e.pointerId) return; const a = (e.clientX - d.x) / Math.max(260, Math.min(this.canvas.clientWidth, 700)) * Math.PI * 1.6, dt = Math.max(1, e.timeStamp - d.t) / 1000; this.spin += a; this.glide = Math.max(-6, Math.min(6, this.glide * 0.4 + a / dt * 0.6)); d.x = e.clientX; d.t = e.timeStamp; });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(n, e => { const d = this.drag; if (!d || d.id !== e.pointerId) return; if (calm.matches || n === 'pointercancel' || e.timeStamp - d.t > 90) this.glide = 0; this.drag = null; c.classList.remove('turning'); });
    }
    size() { const b = this.canvas.parentElement, w = b.clientWidth || 1, h = b.clientHeight || 1; this.R.setPixelRatio(this.ratio); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    free(root) { if (root) root.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); if (o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); } }); }
    clear() { if (this.rain) { this.rain.stop(); this.rain = null; } this.drag = null; if (this.manga) this.manga.stop(); if (this.stage) { this.free(this.stage.scene); if (this.stage.dispose) this.stage.dispose(); } this.arms = null; this.sparks = []; this.dusts = []; this.stage = this.teams = this.race = this.mode = this.fx = this.moves = this.models = null; if (this.cam.fov !== 50) { this.cam.fov = 50; this.cam.updateProjectionMatrix(); } }
    garage(look) {
      const key = JSON.stringify(look); if (this.mode !== 'garage') { this.clear(); this.stage = ART.garage(); this.mode = 'garage'; this.key = null; this.spin = -2.073; this.drag = null; this.glide = 0; }
      // 拉顏色時只換顏色：新車重畫貼圖就好；其他車要整台重做，所以停手一下才做。真正動手在 frame()
      const bare = JSON.stringify({ ...look, color: 0, stripe: 0, accent: 0 }); if (this.key && this.key !== key && this.bare === bare) { this.tint = { look, key, at: performance.now() }; return; }
      this.tint = null; this.bare = bare;
      if (this.key !== key) { if (this.show) { this.stage.scene.remove(this.show); this.free(this.show); } this.show = ART.car(look, 'garage'); this.stage.scene.add(this.show); this.key = key; }
    }
    startRace(race) {
      this.clear(); this.show = null; this.slow = 0; if (this.ratio < this.best) { this.ratio = Math.min(this.best, this.ratio / 0.75); this.size(); } /* 每場先試著調回一級解析度；同一級失敗兩次就不再試 */ this.mode = 'race'; this.race = race; this.primed = false; this.stage = race.T.line ? SCENERY.stage(race.T, race.def) : race.T.open ? ROAD.stage(race.T, race.def) : ART.stage(S.flatTrack(race.T), race.def); this.camD = null; this.sparks = []; this.dusts = []; this.arms = null; this.gaze = 0;
      if (race.T.line) { this.stage.scene.add(RELAY.decor(race.T)); }
      if (this.stage.sun) this.stage.sun.shadow.mapSize.set(512, 512);
      ART.cheap(this.stage.scene); // 場景用輕量材質，要在車子放進來之前換
      if (!race.T.line) for (const l of race.T.loops) this.stage.scene.add(ART.cheap(LOOP.build(race.T, l)));
      this.teams = race.entrants.map((e, i) => e.team ? e.team.map((m, n) => { const o = this.raceCar(m.look, m.spec.sk.color); if (n) this.park(o, race.cars[i].slot, race.T.marks[n - 1]); return o; }) : null);
      this.models = race.entrants.map((e, i) => e.team ? this.teams[i][0] : this.raceCar(e.look, e.spec.sk.color)); this.time = 0; this.moves = new MOVES(this); this.fx = new SKILLFX(this); this.manga = this.manga || new MANGA(this); this.mark = this.marker(); this.stage.scene.add(this.mark); this.ov = null; this.rain = window.RAIN && RAIN.boss(race) ? RAIN.make(this, race) : null; /* 魔王關下雨，只有畫面 */ this.R.compile(this.stage.scene, this.cam); this.manga.warm(); // 先編譯好，切換時才不會頓
    }
    marker() { // 遠景時標出自己的車：小小的白邊黃色三角形，不跳動（原本那個太大又一直跳，很干擾）
      const g = new THREE.Group(), tri = (r, c, o) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, r * 1.6, 3), new THREE.MeshBasicMaterial({ color: c, depthTest: false, fog: false, transparent: true, opacity: o })); m.rotation.x = Math.PI; m.frustumCulled = false; return m; };
      const a = tri(0.5, '#ffd400', 0.95), b = tri(0.68, '#ffffff', 0.85); b.renderOrder = 30; a.renderOrder = 31; g.add(b, a); g.visible = false; return g;
    }
    // 接力賽：還沒輪到的車停在交棒點，跑完的車停在交棒點後面的護欄外
    park(m, slot, s) { const p = S.pose(this.race.T, slot, s); m.visible = true; m.fx.visible = false; m.rotation.set(0, p.th, 0); m.position.set(p.x, p.h, -p.y); }
    relay(i) { const c = this.race.cars[i], old = this.models[i]; old.side = 0; this.park(old, (i % 2 ? -1 : 1) * (this.race.T.open + 0.85), c.from - 1.6 - i * 1.4); c.errD = 0; this.models[i] = this.teams[i][c.leg]; this.moves.swap(i); this.fx.swap(i); }
    // 兩種精細度開賽前一次建好，放在同一個外框裡，之後只切換顯示
    raceCar(look, color) {
      const m = new T3.Group(), near = ART.car(look, 'race'), far = ART.car(look, 'far'); m.add(near, far); far.visible = false;
      m.wheels = [...near.wheels || [], ...far.wheels || []]; m.lod = { near, far }; m.fx = this.makeFx(color); m.fx.traverse(o => { o.frustumCulled = false; }); m.add(m.fx); m.rotation.order = 'YZX'; this.stage.scene.add(m); return m;
    }
    detail() {
      const own = this.race.mine < 0 ? 0 : this.race.mine, k = 1.3 * this.canvas.clientHeight / (2 * Math.tan(this.cam.fov * Math.PI / 360));
      for (const m of this.teams && this.teams.some(t => t) ? this.teams.flat() : this.models) { const far = this.cam.position.distanceTo(m.position), px = k / Math.max(0.5, far), l = m.lod; if (!this.models.includes(m)) m.visible = far < 70; /* 等交棒的車很遠就不畫 */ const big = m === this.models[own] ? 1 : 1.6; /* 對手很靠近才用細緻版 */ if (l.near.visible ? px < FAR * big : px > NEAR * big) { l.near.visible = !l.near.visible; l.far.visible = !l.near.visible; } }
    }
    thumb(look, w = 600, lod = 'far') { // 房間與對手卡片用的小圖
      const key = JSON.stringify(look) + w + (lod === 'far' ? '' : lod), out = w; if (this.thumbs.has(key)) return this.thumbs.get(key); w *= 2; const h = w / 1.5; // 先畫兩倍大再縮小，邊緣才不會有鋸齒
      const s = new T3.Scene(), c = ART.car(look, lod), cam = new T3.PerspectiveCamera(26, 1.5, 0.1, 50); s.add(c, new T3.HemisphereLight(0xffffff, 0x999999, 0.75)); const l = new T3.DirectionalLight(0xffffff, 0.75); l.position.set(2, 5, 3); s.add(l); cam.position.set(1.95, 1.15, 2); cam.lookAt(0.02, 0.22, 0);
      const rt = new T3.WebGLRenderTarget(w, h, { encoding: T3.sRGBEncoding }), R = this.R, old = new T3.Color(), al = R.getClearAlpha(); R.getClearColor(old); R.setClearColor(0, 0); R.setRenderTarget(rt); R.clear(); R.render(s, cam);
      const px = new Uint8Array(w * h * 4); R.readRenderTargetPixels(rt, 0, 0, w, h, px); R.setRenderTarget(null); R.setClearColor(old, al); rt.dispose(); if (this.warm) this.free(s); else this.warm = s; // 留著第一張的材質，之後不用重新編譯著色器
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); g.putImageData(im, 0, 0);
      if (this.thumbs.size > 90) this.thumbs.clear(); const sm = document.createElement('canvas'); sm.width = out; sm.height = out / 1.5; const q = sm.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(cv, 0, 0, sm.width, sm.height); const url = sm.toDataURL(); this.thumbs.set(key, url); return url;
    }
    placeCar(i, dt) {
      const r = this.race, c = r.cars[i], m = this.models[i], T = r.T; if (this.moves.place(i, dt)) return; c.err *= Math.pow(0.02, dt); let s = c.s + c.err, slot = c.slot; if (T.open) { c.errD = (c.errD || 0) * Math.pow(0.005, dt); slot += c.errD; }
      if (s < 0) { if (c.lap > 0) { s += T.len; if (!T.open) slot = (slot + 2) % 3; } else s = 0; } else if (s >= T.len) { s -= T.len; if (!T.open) slot = (slot + 1) % 3; }
      if (T.line && c.done) { c.coast = (c.coast || 0) + dt; s += 8 * (1 - Math.exp(-c.coast * 2)); } // 衝線後往前滑一段
      const p = S.pose(T, slot, s);
      if (p.loop && !(T.line && c.wait > 0)) return this.placeLoop(i, p, dt);
      const e = 0.3, at = q => { q = Math.min(T.len - 0.01, Math.max(0, q)); return S.ground(T, slot, q) + S.raise(T, slot, q); }, up = S.raise(T, slot, s), pitch = c.air ? Math.atan2(c.vy, Math.max(4, c.v)) * 0.6 : Math.atan2(at(s + e) - at(s - e), 2 * e);
      m.visible = true; m.rotation.set(Math.atan(T.line ? S.tilt(T, s) : S.slant(T, s)), p.th, pitch); m.position.set(p.x, Math.max(p.h, Math.abs(c.err) < 0.5 ? c.y : p.h) + up, -p.y);
      if (T.open && !c.air) { m.rotation.y += Math.max(-0.3, Math.min(0.3, c.u * 0.05)); }
      if (!c.air && c.w > 0.15 && !calm.matches) { m.rotation.x += Math.sin(this.time * 45 + i) * c.w * 0.12; m.rotation.y += Math.sin(this.time * 31) * c.w * 0.1; }
      if (T.line) { if (c.wait > 0) return this.tumble(i, p, dt); m.fly = null; }
      if (c.wait > 0 || (c.dnf && c.outs >= 3)) { // 出軌：沿切線飛出去翻滾，最後閃爍回到賽道
        const t = c.dnf ? 1.3 : (1 - c.wait / T.wait) * 3, v = (c.outV || 12) * 0.32, side = T.open ? (c.slot < 0 ? -1 : 1) : p.k > 0 ? -1 : 1;
        if (t < 2.1) { const u = Math.min(t, 1.2), d = v * u; m.position.x += Math.cos(p.th) * d - Math.sin(p.th) * side * (1.4 + d * 0.35) * Math.min(1, u * 2); m.position.z -= Math.sin(p.th) * d + Math.cos(p.th) * side * (1.4 + d * 0.35) * Math.min(1, u * 2); m.position.y = Math.max(-0.1, p.h + 5 * u - 6 * u * u); if (!calm.matches) { m.rotation.x = u * 7 * side; m.rotation.z = u * 4; } else m.rotation.x = Math.PI; if (u >= 1.2) { m.rotation.x = Math.PI * side; m.rotation.z = 0; m.position.y = 0.25; } }
        else m.visible = Math.floor(t * 10) % 2 === 0;
      }
      for (const w of m.wheels || []) w.rotation.z -= c.wait > 0 ? 0.1 : this.race.elapsed < 0 ? 0 : Math.min(0.9, c.v * dt / 0.19);
    }
    // 接力大路的出軌：翻過護欄飛出去，落地彈跳翻滾，最後閃爍回到路上
    tumble(i, p, dt) {
      const r = this.race, c = r.cars[i], m = this.models[i], T = r.T, t = T.wait - c.wait, l = c.log[c.log.length - 1];
      if (!m.fly) { const k = p.k, side = c.why === 'hit' || c.why === 'rail' || !k ? (c.slot < 0 ? -1 : 1) : -Math.sign(k), v = Math.min(26, Math.max(9, c.outV || 12)), tx = Math.cos(p.th), tz = -Math.sin(p.th), nx = -Math.sin(p.th) * side, nz = -Math.cos(p.th) * side, drop = p.loop ? p.h - (p.loop.h || 0) : 0; m.fly = { x: p.x, y: p.h + 0.2, z: -p.y, v: [tx * v * 0.62 + nx * 5.5, drop ? 0 : 5 + v * 0.16, tz * v * 0.62 + nz * 5.5], r: [0, p.th, p.pit || 0], s: [side * 9, 2.5, 6 + v * 0.2], g: T.e[S.locate(T, c.s)[0]] + 0.12 }; this.dust(m.fly, 6); }
      const f = m.fly; m.visible = true;
      if (t < 1.9) {
        f.v[1] -= 17 * dt; f.x += f.v[0] * dt; f.y += f.v[1] * dt; f.z += f.v[2] * dt; if (f.y < f.g) { f.y = f.g; if (f.v[1] < -1.5) { this.dust(f, 7); f.v[1] *= -0.42; } else f.v[1] = 0; f.v[0] *= 0.62; f.v[2] *= 0.62; f.s = f.s.map(x => x * 0.6); }
        if (!calm.matches) f.r = f.r.map((x, n) => x + f.s[n] * dt); m.position.set(f.x, f.y, f.z); m.rotation.set(...f.r);
      } else { m.position.set(p.x, p.loop ? (p.loop.h || 0) : p.h, -p.y); m.rotation.set(0, p.th, 0); m.visible = Math.floor(t * 12) % 2 === 0; }
    }
    // 揚塵：幾團會散開的煙
    dust(f, n) {
      if (!this.puff) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), q = x.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,.8)'); q.addColorStop(0.5, 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); this.puff = cv; }
      const g = new T3.Group(); g.position.set(f.x, f.y, f.z); for (let i = 0; i < n; i++) { const s = new T3.Sprite(new T3.SpriteMaterial({ map: new T3.CanvasTexture(this.puff), color: new T3.Color('#b9ab90').convertSRGBToLinear(), transparent: true, opacity: 0.7, depthWrite: false })), a = Math.random() * 7; s.userData = [Math.cos(a) * (0.5 + Math.random() * 1.6), 0.5 + Math.random(), Math.sin(a) * (0.5 + Math.random() * 1.6)]; s.scale.setScalar(0.5); g.add(s); }
      g.userData.t = 0; this.stage.scene.add(g); (this.dusts = this.dusts || []).push(g);
    }
    settle(dt) { this.dusts = (this.dusts || []).filter(g => { const t = g.userData.t += dt; if (t > 0.9) { this.stage.scene.remove(g); this.free(g); return false; } for (const s of g.children) { const [x, y, z] = s.userData, k = 1 - Math.exp(-t * 3); s.position.set(x * k, y * k, z * k); s.scale.setScalar(0.5 + k * 1.7); s.material.opacity = 0.6 * (1 - t / 0.9); } return true; }); }
    placeLoop(i, p, dt) {
      const c = this.race.cars[i], m = this.models[i]; m.visible = true; m.rotation.set(0, p.th, p.pit); const up = 0.07, f = Math.sin(p.pit) * up; m.position.set(p.x - Math.cos(p.th) * f, p.h + Math.cos(p.pit) * up, -p.y + Math.sin(p.th) * f); // 抬一點，車底才不會穿出彎曲的路面
      if (c.wait > 0 || (c.dnf && c.outs >= 3)) { // 從迴圈掉下來：直直落地，翻過來躺著，最後閃爍
        const t = c.dnf ? 1.3 : 3 - c.wait, y = p.h - 14 * t * t, fall = Math.sqrt(Math.max(0, p.h - 0.25) / 14), u = Math.min(1, t / Math.max(0.05, fall));
        m.position.set(p.x + (p.bx - p.x) * u, Math.max(0.25, y), -p.y + (p.y - p.by) * u); m.rotation.set(0, p.th, p.pit + (Math.PI - p.pit) * u); if (t > 2.1) m.visible = Math.floor(t * 10) % 2 === 0;
      } else if (c.w > 0.15 && !calm.matches) m.rotation.x = Math.sin(this.time * 45 + i) * c.w * 0.1;
      for (const w of m.wheels || []) w.rotation.z -= c.wait > 0 ? 0.1 : this.race.elapsed < 0 ? 0 : Math.min(0.9, c.v * dt / 0.19);
    }
    // 絕招特效：車後的光束、地面光暈、發動時的光圈，跟著車走
    makeFx(color) {
      const g = new T3.Group(), tint = new T3.Color(color).convertSRGBToLinear(), mat = o => new T3.MeshBasicMaterial({ color: tint, transparent: true, opacity: o, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, toneMapped: false });
      const p = [], col = [], r = S.rng(9); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, d = 0.3 + r() * 0.2, w = 0.02 + r() * 0.03, x = -0.1 - r() * 0.35, l = 0.6 + r() * 0.9, y = Math.sin(a) * d, z = Math.cos(a) * d, dy = Math.cos(a) * w, dz = -Math.sin(a) * w; p.push(x, y + dy, z + dz, x, y - dy, z - dz, x - l, y, z); col.push(1, 1, 1, 1, 1, 1, 1, 1, 1); }
      const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); q.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); const sm = mat(0.9); sm.vertexColors = true; sm.blending = T3.NormalBlending; const beams = new T3.Mesh(q, sm); beams.position.y = 0.2;
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
      const gm = mat(0.7); gm.alphaMap = new T3.CanvasTexture(cv); gm.blending = T3.NormalBlending; const glow = new T3.Mesh(new T3.PlaneGeometry(2.2, 1.3), gm); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03; const ring = new T3.Mesh(new T3.RingGeometry(0.86, 1, 40), mat(0.9)); ring.material.blending = T3.NormalBlending; ring.rotation.y = Math.PI / 2; ring.position.y = 0.2;
      g.add(beams, glow, ring); g.userData = { beams, glow, ring }; return g;
    }
    // 碰撞火花
    spark(i, j, p) {
      const a = this.models[i].position, b = this.models[j].position, n = Math.min(14, 5 + Math.round(p * 2)), q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(new Float32Array(n * 6), 3));
      const o = new T3.LineSegments(q, new T3.LineBasicMaterial({ color: new T3.Color('#ffd27a'), transparent: true })); o.frustumCulled = false; o.position.set((a.x + b.x) / 2, Math.max(a.y, b.y) + 0.15, (a.z + b.z) / 2);
      o.userData = { t: 0, v: Array.from({ length: n }, () => { const k = Math.random() * 7, e = 2 + Math.random() * 3; return [Math.cos(k) * e, 1 + Math.random() * 3, Math.sin(k) * e]; }) }; this.stage.scene.add(o); this.sparks.push(o);
    }
    sparkle(dt) {
      this.sparks = this.sparks.filter(o => { const u = o.userData, P = o.geometry.attributes.position; u.t += dt; if (u.t > 0.35) { this.stage.scene.remove(o); this.free(o); return false; } u.v.forEach(([x, y, z], i) => { for (const e of [0, 1]) { const t = Math.max(0, u.t - e * 0.05); P.setXYZ(i * 2 + e, x * t, y * t - 8 * t * t, z * t); } }); P.needsUpdate = true; o.material.opacity = 1 - u.t / 0.35; return true; });
    }
    // 防禦護罩、被鎖定的紅圈
    combat(i, dt) {
      const c = this.race.cars[i], m = this.models[i]; if (!this.race.T.zones.length) return;
      if (!this.arms) this.arms = []; let a = this.arms[i]; if (!a) { const mat = (color, o) => new T3.MeshBasicMaterial({ color: new T3.Color(color).convertSRGBToLinear(), transparent: true, opacity: o, depthWrite: false, side: T3.DoubleSide, toneMapped: false }); a = this.arms[i] = { dome: new T3.Mesh(new T3.SphereGeometry(0.72, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#5fd8ff', 0.32)), ring: new T3.Mesh(new T3.RingGeometry(0.62, 0.78, 4, 1), mat('#ff2c3c', 0.95)) }; a.ring.rotation.x = -Math.PI / 2; this.stage.scene.add(a.dome, a.ring); }
      a.dome.visible = c.guard > 0 && m.visible; a.dome.position.copy(m.position); a.dome.scale.set(1.1, 0.95, 1.1); const on = this.race.cars.find(o => o.aim && o.aim.j === i); a.ring.visible = !!on; if (on) { a.ring.position.copy(m.position); a.ring.position.y += 0.05; a.ring.scale.setScalar(1 + on.aim.t * 1.8); if (!calm.matches) a.ring.rotation.z += dt * 5; }
    }
    skillFx(i, dt) {
      const c = this.race.cars[i], e = c.sp.sk, m = this.models[i], g = m.fx, on = c.sk > 0 && !(c.wait > 0); g.visible = on && !S.flying(c); if (!on) { m.airT = 0; return; }
      const t = e.dur - c.sk, main = c.sk > e.tail && !(e.turn && !e.both && !S.pose(this.race.T, c.slot, c.s).k), pow = (main ? 1 : 0.35) * Math.min(1, c.sk / 0.3), u = g.userData, flick = calm.matches ? 1 : 0.85 + Math.sin(this.time * 50 + i) * 0.15;
      u.beams.material.opacity = 0.9 * pow * flick; u.beams.scale.x = (0.6 + pow * 0.6) * flick; if (!calm.matches) u.beams.rotation.x += dt * (e.spin ? 16 : 3); u.glow.material.opacity = 0.7 * pow; u.ring.visible = t < 0.45; u.ring.scale.setScalar(0.3 + t * 2.6); u.ring.material.opacity = Math.max(0, 0.9 - t * 2);
      // 空中旋轉：估算還有多久落地，剛好轉滿一圈
      if (!e.spin || !c.air || calm.matches) { m.airT = 0; return; }
      m.airT = (m.airT || 0) + dt; let y = c.y, vy = c.vy, s = c.s, left = 0; while (left < 2 && y > S.ground(this.race.T, c.slot, s)) { vy -= 45 * e.g / 60; y += vy / 60; s += c.v / 60; left += 1 / 60; }
      if (m.airT + left > 0.22) { // 子彈式翻滾，落地剛好轉正；同一個龍捲風包著車
        const all = m.airT + left, a = S.ease(m.airT / all) * Math.PI * 2 * Math.max(1, Math.round(all / 0.3)), up = 0.25, th = m.rotation.y; m.rotation.x = a; m.position.x -= Math.sin(th) * up * Math.sin(a); m.position.z -= Math.cos(th) * up * Math.sin(a); m.position.y += up * (1 - Math.cos(a));
        const d = this.moves.set[i]; if (d) this.moves.drill(d, m.position.x + Math.sin(th) * up * Math.sin(a), m.position.y + up * Math.cos(a), m.position.z + Math.cos(th) * up * Math.sin(a), th, m.rotation.z, Math.min(1, m.airT * 8), dt);
      }
    }
    /* 遠景視角：從斜上方看整條賽道。每條賽道的方向和高度在 OVERVIEW 裡調；距離依畫面長寬自動算到剛好裝得下 */
    overview(T) {
      const a = this.cam.aspect, key = T.len + ':' + a.toFixed(3); if (this.ov && this.ov.key === key) return this.ov;
      const o = OVERVIEW[this.race.def.id] || {}, near = o.near || 0.95, az = (o.az || 0) * Math.PI / 180, el = ((a < 1 && o.pel) || o.el || 50) * Math.PI / 180 /* pel：直拿手機用的俯角 */, pad = o.pad || 1.06;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.n; i += 3) { x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, -T.y[i]); z1 = Math.max(z1, -T.y[i]); }
      const top = (T.loops.length ? 2.2 : 0.6) + (T.e ? Math.max(...T.e) : 0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, look = [cx, top * 0.3, cz];
      const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), up = new THREE.Vector3(0, 1, 0), fwd = dir.clone().negate(), right = new THREE.Vector3().crossVectors(fwd, up).normalize(), vup = new THREE.Vector3().crossVectors(right, fwd);
      const tv = Math.tan(50 * Math.PI / 360) /* 距離照 50 度算，畫面用 60 度：機車人覺得放絕招拉遠的寬度剛好 */, th = tv * a, pts = []; for (const x of [x0, x1]) for (const z of [z0, z1]) for (const y of [0, top]) pts.push(new THREE.Vector3(x - cx, y - look[1], z - cz));
      const fits = d => pts.every(p => { const q = p.clone().sub(dir.clone().multiplyScalar(d)), depth = q.dot(fwd); return depth > 0.1 && Math.abs(q.dot(right)) / depth <= th / pad && Math.abs(q.dot(vup)) / depth <= tv / pad; });
      let lo = 5, hi = 600; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; }
      hi *= near; return this.ov = { key, to: [cx + dir.x * hi, look[1] + dir.y * hi, cz + dir.z * hi], look, dist: hi };
    }
    camera() {
      const r = this.race, i = r.mine < 0 ? 0 : r.mine, c = r.cars[i], T = r.T, lane = T.open ? this.camD = this.camD == null ? c.slot : this.camD + (c.slot - this.camD) * 0.12 : c.slot, p = S.flying(c) && S.flyPose(T, c) || S.pose(T, T.line && this.camMode===0 ? lane*(this.cam.aspect<.8?.12:.34) : lane, c.s, S.laneOf(c.slot)), x = p.x, z = -p.y, dx = Math.cos(p.th), dz = -Math.sin(p.th), tall = this.cam.aspect < 0.8, eye = T.line ? (tall ? 2.6 : 1.95) : tall ? 2.1 : 1.45; let to, look; // eye：鏡頭離路面多高，約 3 台車高
      let near = -1; // 0 在車後，1 在迴圈側面，-1 附近沒有迴圈。出迴圈後要再跑 7 到 15 單位才繞回車後，太早會穿過軌道
      for (const l of T.loops) { const u = (c.s - l.s) / l.len, e = c.s - l.s - l.len; if (u >= 0 && e < 15) near = Math.max(near, S.ease(Math.min(1, u / 0.3, e > 7 ? (15 - e) / 8 : 1))); }
      if (this.camMode === 1) { to = [x, 15, z + 7]; look = [x, 0, z]; }
      else if (this.camMode === 2) { const f = this.overview(T); to = f.to; look = f.look; } // 遠景：每條賽道一個固定的斜上方視角，看得到整條賽道
      const cast = !T.line && !T.open && this.camMode === 0 && T.loops.some(l => c.s >= l.s + l.len + 7 && c.s < l.s + l.len + 15) && near >= 0; let sideTo, sideLook;
      if (this.camMode === 1 || this.camMode === 2) { /* 上面算好了 */ }
      else if (near >= 0) { // 進迴圈時鏡頭繞到右側（迴圈往左平移，右側是開的），出迴圈再回到車後
        const b = tall ? 5.6 : 4.3, side = near * (tall ? 11 : 8.5), gx = p.loop ? p.bx : x, gz = p.loop ? -p.by : z, d = b * (1 - near), up = this.models[i].position.y;
        const mx = this.models[i].position.x, mz = this.models[i].position.z; to = [gx - dx * d - dz * side, eye + near * 1.5, gz - dz * d + dx * side]; const lp = T.loops.find(l => c.s > l.s + l.len + 7 && c.s < l.s + l.len + 15); if (lp && c.s > b) { const q = S.pose(T, lane, c.s - b, S.laneOf(c.slot)), f = (1 - near) * (1 - near) * 0.5; to[0] += (q.x - (x - dx * b)) * f; to[2] += (-q.y - (z - dz * b)) * f; to[1] += (Math.max(c.y * 0.85 + eye, q.loop ? 0 : q.h + eye) - eye) * f * 2; } look = [gx + (mx - gx) * 0.5 + dx * 2.2 * (1 - near), up * 0.6 + 0.3 + near * 0.8, gz + (mz - gz) * 0.5 + dz * 2.2 * (1 - near)];
      }
      const beside = near; if (cast) { sideTo = to; sideLook = look; near = -1; } // 出迴圈 7 到 15 單位：兩個鏡頭都算，再漸漸換過去
      if (near < 0 && this.camMode === 0) { const b = T.line ? (tall ? 6.1 : 5.25) : tall ? 5.6 : 4.3; let bs = c.s - b, slot = T.line ? lane*(tall ? .085 : .04) : lane; if (bs < 0) { if (c.lap > 0) { bs += T.len; if (!T.open) slot = (slot + 2) % 3; } else bs = null; } const r0 = bs === null ? null : S.pose(T, slot, bs, S.laneOf(c.slot)), bx = r0 ? r0.x * 0.5 + (x - dx * b) * 0.5 : x - dx * b, bz = r0 ? -r0.y * 0.5 + (z - dz * b) * 0.5 : z - dz * b; to = [bx, Math.max(c.y - Math.min(c.y * 0.15, 0.3) + eye, r0 && !r0.loop && !T.line ? r0.h + eye : 0, T.line || T.loops.some(l => c.s > l.s - 3 && c.s < l.s + l.len + 8) ? 0 : Math.min(c.y + eye + 2.4, crest(T, c, b))), bz]; look = [x + dx * 2.2, c.y - Math.min(c.y * 0.4, 0.7) + 0.3, z + dz * 2.2]; } // 高台上鏡頭要跟到同樣高度，不然會往下看到路面底
      const lv = T.e ? T.e[S.locate(T, c.s)[0]] : 0; if (lv && this.camMode === 1) { to[1] += lv; look[1] += lv; } // 俯視：跟著地勢升降
      if (T.line && this.camMode === 0 && near < 0) { const g = T.g[S.locate(T, c.s)[0]]; to[1] = c.y + eye - g * (tall ? 5.6 : 4.3) * 0.6; look[1] = c.y + 0.3 + g * 2.2; } // 坡上鏡頭跟著路面傾斜
      if (!T.line && !T.open && this.camMode === 0 && near < 0 && c.slot !== 2) { const u = (c.s - T.cs + 3) / (T.ce - T.cs + 6); if (u > 0 && u < 1) to[1] += 2.1 * Math.min(1, Math.sin(u * Math.PI) * 1.5); } // 別的車道從頭頂跨過去，鏡頭抬高才不會被橋擋住
      if (this.camMode === 0 && near < 0 && !T.line && !T.open) { // 連續 S 彎會暈：鏡頭看前後一段路的平均位置和方向，左右小彎互相抵消，只有車在畫面裡扭
        let w = 11; for (const l of T.loops) w = Math.min(w, c.s <= l.s ? l.s - c.s : c.s >= l.s + l.len ? c.s - l.s - l.len : 0); if (!c.lap) w = Math.min(w, c.s);
        if (w > 1) {
          const at = d => { const s = (c.s + d + T.len) % T.len, q = S.pose(T, 1, s), m = S.offset(T, 1, s); return { x: q.x + Math.sin(q.th) * m, y: q.y - Math.cos(q.th) * m }; }, /* 賽道中線：車道跨過起跑線會換位置，中線不會 */ f = at(w), r = at(-w), len = Math.hypot(f.x - r.x, f.y - r.y) || 1, hx = (f.x - r.x) / len, hy = (f.y - r.y) / len, o = S.offset(T, c.slot, c.s), b = tall ? 5.6 : 4.3;
          let ax = 0, ay = 0; for (let k = -4; k <= 4; k++) { const q = at(w * k / 4); ax += q.x / 9; ay += q.y / 9; } ax -= hy * o; ay += hx * o;
          const lim = Math.min(0.8, this.cam.aspect * 0.45), off = Math.max(-lim, Math.min(lim, ((x - ax) * -hy + (-z - ay) * hx) * 0.45)); ax = x + hy * off; ay = -z - hx * off; // 方向平穩、位置跟車：車在畫面中間附近小幅左右移動，不會出框
          const u = S.ease(Math.min(1, (w - 1) / 6)), mix = (a, b) => a + (b - a) * u; to[0] = mix(to[0], ax - hx * b); to[2] = mix(to[2], -(ay - hy * b)); look[0] = mix(look[0], ax + hx * 2.2); look[2] = mix(look[2], -(ay + hy * 2.2));
        }
      }
      if (this.camMode === 0 && near < 0) { const up = S.raise(T, c.slot, c.s); to[1] += up; look[1] += up * 0.8; } // 彎道墊高時鏡頭一起抬
      if (cast) { near = beside; to = to.map((v, n) => v + (sideTo[n] - v) * near); look = look.map((v, n) => v + (sideLook[n] - v) * near); }
      if (this.camMode === 0) [to, look] = this.moves.camera(c, to, look);
      if (T.line && this.camMode === 0) look[1] += (T.line ? (tall ? .48 : .68) : (tall ? 0.35 : 0.85)) * (1 - Math.max(0, near)); // 一條路有風景可看，鏡頭抬高一點
      if (!T.line && this.camMode === 0) look[1] += (tall ? .35 : .6) * (1 - Math.max(0, near)); // 環形賽道也抬高一點，看得到背景
      if (T.line || !T.open && this.camMode === 0) { const out = c.wait > 0 && T.wait - c.wait < Math.min(1.9, T.wait - 0.5), m = this.models[i]; this.gaze += ((out ? 0.85 : 0) - this.gaze) * (out ? 0.16 : 0.1); if (out) this.gazeAt = m.position.toArray(); if (this.gaze > 0.01 && this.gazeAt) look = look.map((v, n) => v + (this.gazeAt[n] - v) * this.gaze); } // 飛出去時鏡頭看向車子
      this.cam.userData.far = this.camMode === 2; this.cam.position.set(...to); this.cam.lookAt(...look); // 不做位置平滑：車速快或幀率低時會跟丟
      const sun = this.stage.sun; if (sun) { if (!sun.userData.off) sun.userData.off = sun.position.clone().sub(sun.target.position); sun.target.position.set(x + dx * 6, lv, z + dz * 6); sun.position.copy(sun.target.position).add(sun.userData.off); sun.target.updateMatrixWorld(); }
    }
    markTick() { const g = this.mark, r = this.race; if (!g) return; const m = this.models[r.mine < 0 ? 0 : r.mine], on = this.camMode === 2 && !!m; g.visible = on; if (!on) return; const k = (this.ov ? this.ov.dist : 60) * 0.04; g.scale.setScalar(k); g.position.set(m.position.x, m.position.y + 1.3 * k, m.position.z); g.quaternion.copy(this.cam.quaternion); }
    zoom(dt) { const c = this.race.cars[this.race.mine], base = this.race.T.line && this.camMode === 0 ? (this.cam.aspect < 1 ? 62 : 58) : this.camMode === 2 ? 60 : 50, to = this.camMode !== 2 && c && c.sk > c.sp.sk.tail && c.sp.sk.vm > 1 && !calm.matches ? base + 10 : base, f = this.cam.fov + (to - this.cam.fov) * Math.min(1, dt * 6); if (Math.abs(f - this.cam.fov) > 0.01) { this.cam.fov = f; this.cam.updateProjectionMatrix(); } } // 自己衝刺時視野拉開
    // 倒數時先把整個場景（連藏起來的特效）用 1 個點的大小畫一次，貼圖和著色器都備好，跑到一半才不會頓一下
    ready() {
      const R = this.R, sc = this.stage.scene, old = [], hook = sc.onBeforeRender, size = R.getSize(new T3.Vector2()); sc.onBeforeRender = () => {};
      sc.traverse(o => { if (o.isLight || o === sc) return; old.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
      R.setViewport(0, 0, 1, 1); try { R.render(sc, this.cam); } finally { R.setViewport(0, 0, size.x, size.y); for (const [o, v, f] of old) { o.visible = v; o.frustumCulled = f; } sc.onBeforeRender = hook; }
    }
    // 比賽每秒算 120 格，螢幕可能是 60、90、120、165 次，對不齊就會一頓一頓。
    // 畫之前先把車往前補不到一格的距離，畫完立刻還原，比賽結果和連線完全不受影響
    smooth() {
      const r = this.race, f = r.elapsed * 120, u = Math.max(0, Math.min(1, f - Math.floor(f))), old = [];
      for (const c of r.cars) { const m = c.mv; if (!m || c.done || c.wait > 0 || c.hold > 0 || r.elapsed < 0 || c.tick !== Math.floor(f)) continue; old.push([c, c.s, c.y, c.slot]); c.s = Math.min(c.s + m[0] * u, (r.T.line ? r.T.goal || r.T.len : r.T.len) - 1e-4); c.y += m[1] * u; if (r.T.open) c.slot += m[2] * u; }
      return () => { for (const [c, s, y, o] of old) { c.s = s; c.y = y; c.slot = o; } };
    }
    frame(dt) {
      if (!this.stage) return; this.time = (this.time || 0) + dt;
      if (this.mode === 'garage' && this.tint) { const t = this.tint, f = this.show.userData.repaint; if (f) { this.tint = null; f(t.look); this.key = t.key; } else if (performance.now() - t.at > 160) { this.bare = null; this.garage(t.look); } }
      if (this.mode === 'garage') { if (!this.drag && this.glide) { this.spin += this.glide * dt; this.glide *= Math.exp(-5 * dt); if (Math.abs(this.glide) < 0.02) this.glide = 0; } this.show.rotation.y = this.spin; const a = this.cam.aspect, side = document.body.dataset.screen === 'title', d = Math.max(side ? 2.1 : 1.6, 2.05 / a), x = side && a > 1 ? -0.3 * a : 0, y = side && a <= 1 ? -0.1 : 0.19; this.cam.position.set(x, d * 0.52, d); this.cam.lookAt(x, y, 0); }
      else { if (!this.primed && (this.race.elapsed > -1.5 || this.race.elapsed > -3 && !loading)) { this.primed = true; this.ready(); } const back = this.smooth(); this.race.cars.forEach((c, i) => { this.placeCar(i, dt); this.skillFx(i, dt); this.combat(i, dt); }); this.fx.tickAll(dt); this.moves.aim(); this.sparkle(dt); this.settle(dt); this.zoom(dt); this.camera(); this.detail(); back(); this.markTick(); if (this.rain) this.rain.tick(dt); }
      if (this.stage.update) this.stage.update(this.time, dt, this.cam); const fog = this.mode === 'race' && this.camMode === 2 && this.ov && this.stage.scene.fog, fn = fog && fog.near, ff = fog && fog.far; if (fog) { fog.near += this.ov.dist; fog.far += this.ov.dist; } /* 遠景鏡頭離得遠，霧往後推，畫完還原 */ if (this.mode !== 'race' || !this.manga.render()) this.R.render(this.stage.scene, this.cam); if (fog) { fog.near = fn; fog.far = ff; }
      // 連續偏慢就降低解析度
      if (this.mode !== 'race') this.slow = 0; else if (dt > 0.023 && dt < 0.2) this.slow++; else if (this.slow > 0) this.slow -= 0.5; if (this.slow > 60) { this.slow = 0; if (this.ratio > 0.8) { const f = this.fails = this.fails || {}, k = this.ratio.toFixed(2); f[k] = (f[k] || 0) + 1; this.ratio = Math.max(0.75, this.ratio * 0.75); if (f[k] > 1) this.best = this.ratio; this.size(); } }
    }
  }
  window.View = View; window.CAM_NAMES = CAMS;
})();


