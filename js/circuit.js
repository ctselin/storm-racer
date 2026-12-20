/* 環形賽道的動畫風場景：手繪背景牆、地面、巨型物件。圖在 theme/scene/（bg-*、floor-*、giant-*）。不放人：人一入鏡，四驅車就會看起來像真車那麼大。
   theme/stages.js 的 stage 和 portStage 呼叫這裡；只管看得到的東西，不影響比賽 */
(function () {
  const T3 = THREE, lin = c => new T3.Color(c).convertSRGBToLinear(), load = new T3.TextureLoader();
  const DIR = new URL('../theme/scene/', document.currentScript.src).href, pic = (n, done) => { const t = load.load(DIR + n + '.webp', done, undefined, () => { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.fillStyle = '#b9a58c'; g.fillRect(0, 0, 1, 1); t.image = c; t.needsUpdate = true; /* 圖載不到就用素色 */ }); t.encoding = T3.sRGBEncoding; t.anisotropy = 4; return t; };
  /* 比例（使用者指定）：車長 15 公分＝1.15 單位、車高約 0.38 單位。場邊只有 2～3 個巨型物件，其餘留白。
     地面貼圖與一格多大；big：[圖檔編號, 高度, 離起跑直線正前方幾度, 左右反轉]；圖是 giant-<場地>-<編號> */
  const LOOK = {
    shop: { floor: 'shop', tile: 9 },
    temple: { floor: 'temple', tile: 9 },
    school: { floor: 'run', tile: 5, big: [[0, 20, 14], [1, 15, 112], [0, 20, 236, 1]], tint: '#fff0dc' },
    river: { floor: 'lawn', tile: 5, big: [[0, 25, 16], [1, 22, 112], [2, 9, 236]], tint: '#fff0dc' },
    roof: { floor: 'slab', tile: 6, big: [[0, 22, 14], [1, 13, 112], [2, 11, 236]], tint: '#ffe6d4' },
    storm: { floor: 'wet', tile: 6, big: [[0, 6, 60], [1, 6, 170], [2, 6, 270]], tint: '#9fb4dc' }
  };
  /* 照概念圖做的場景（文具店、廟埕、操場、河堤、頂樓）：一圈四面不同的背景，加上真的擺在場內外、遠近不同的物件，車一動就看得出景深。
     at：[圖名, 高度, x, z, 左右反轉]，座標跟賽道同一組，起跑直線沿 x 往前、右手邊是 +z；fix 是不跟著鏡頭轉的正面物件，朝起跑點
     rope：燈籠串橫跨賽道 [x, z, 寬, 掛多高, 轉幾度] */
  const PLAZA = { temple: {
    fix: [['gate', 13.5, 54, 0.5]],
    at: [['lion', 7.2, 13, 6.2], ['censer', 5.2, 23, -8.5], ['stools', 2.5, 29, -11], ['banyan', 17, 27, 13], ['stall', 8.5, 25, -38], ['stall', 8.5, 11, -39, 1], ['banyan', 17, -22, -33, 1], ['lion', 7.2, -19.5, -13, 1], ['stools', 2.5, 44, -26], ['stools', 2.5, -7.5, -24], ['censer', 5.2, 3, -20]],
    rope: [[9, 0, 17, 4.6, 0], [21, 0, 17, 4.8, 0], [16, -30.6, 17, 4.6, 0], [-13, -17, 17, 4.6, 90]] },
  shop: { fix: [], at: [['capsule', 11, 24, 8.5], ['books', 6, 11, 6], ['stool', 5.5, 10, -13], ['boxes', 6, 21, -9], ['jar', 4.5, -6, -15], ['books', 6, 39, -13], ['capsule', 11, -11, 9, 1], ['stool', 5.5, 22, -33], ['boxes', 6, -24, -14, 1], ['jar', 4.5, 1, -33]] },
  school: { fix: [], at: [['hoop', 19, 34, 10], ['cone', 3.4, 14, -8], ['ball', 1.8, 21, -6], ['slide', 13, 5, -28], ['tree', 24, 42, -36], ['tree', 24, 72, 8, 1], ['tree', 24, -27, -14, 1], ['cone', 3.4, -4, 6], ['ball', 1.8, 47, -10], ['hoop', 19, -25, -42, 1], ['cone', 3.4, 28, -27]], rope: [[9, 0, 17, 4.8, 0], [24, 0, 17, 4.8, 0], [-13, -22, 17, 4.6, 90], [44, -21, 17, 4.6, 0]] },
  river: { fix: [], at: [['tree', 24, 25, 14], ['bench', 6, 12, -8], ['reed', 7, 22, 6.5], ['bike', 8, 27, -15], ['reed', 7, 8, -24], ['lamp', 19, 38, 8], ['tree', 24, 60, -30, 1], ['tree', 24, -27, -20], ['reed', 7, -19, -38, 1], ['lamp', 19, 18, -50], ['bench', 6, -7, 7, 1], ['reed', 7, 46, -36]] },
  roof: { fix: [], at: [['ac', 9, 14, 8.5], ['rocket', 9, 14, -14], ['pot', 5.5, 24, 6.5], ['kiosk', 16, 52, -5], ['tower', 25, 9, -45], ['pot', 5.5, 48, -31], ['ac', 9, -21, -14, 1], ['rocket', 9, 58, -32, 1], ['tower', 25, 84, -20], ['pot', 5.5, -2, -15], ['kiosk', 16, -20, -38, 1]], rope: [[9, 0, 17, 4.8, 0], [21, 0, 17, 4.8, 0], [52, -21, 17, 4.6, 0], [52, -42, 17, 4.6, 0]] } };
  // 新圖還沒放進來的場地先用舊場景。放好圖就從這裡拿掉，再把上面 LOOK 的地面換成 floor-<場地>（格子 8～9）、stages.js 的顏色換成跟廟埕一樣
  for (const k of ['school', 'river', 'roof']) delete PLAZA[k];
  const spot = (sc, w, h, at, y) => { const f = new T3.Mesh(new T3.CircleGeometry(0.5, 32).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ color: 0x1c0c1c, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); f.position.set(at[0], y + 0.02, at[1]); f.scale.set(w, 1, h); f.renderOrder = 2; sc.add(f); return f; };
  function ring(sc, id, x, z, r, foot) {
    const a0 = Math.asin(Math.max(-1, Math.min(1, z / r))), q = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const n = 24, P = [], U = [], I = []; for (let k = 0; k <= n; k++) { const u = k / n, a = a0 - i * q + q / 2 - u * q; for (const v of [0, 1]) { P.push(Math.cos(a) * r, v, -Math.sin(a) * r); U.push(u, v); } if (k < n) I.push(2 * k, 2 * k + 2, 2 * k + 1, 2 * k + 1, 2 * k + 2, 2 * k + 3); }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(U, 2)); g.setIndex(I);
      const m = new T3.MeshBasicMaterial({ side: T3.DoubleSide, fog: false, color: sc.background.clone() }), o = new T3.Mesh(g, m); o.name = 'backdrop'; o.position.set(x, foot, z); o.scale.y = q * r / 1.5 * 0.7; /* 壓低一點，天空才看得到 */ o.frustumCulled = false; sc.add(o);
      let gone = false; const t = pic(`pano-${id}-${i}`, () => { if (gone) return; m.map = t; m.color.set(0xffffff); m.needsUpdate = true; }); m.addEventListener('dispose', () => { gone = true; if (!m.map) t.dispose(); });
    }
  }
  // 樹蔭漏下來的夕陽光斑：一張會重複的明暗圖，用乘法蓋在地面上
  function dapple(sc, x, z, r, y) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), rnd = SIM.rng(31); c.width = c.height = 512; g.fillStyle = '#b9c2d2'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 230; i++) { const px = rnd() * 512, py = rnd() * 512, a = 8 + rnd() * 30, b = 5 + rnd() * 13; g.fillStyle = `rgba(255,${226 + rnd() * 20 | 0},190,${0.28 + rnd() * 0.5})`; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { g.beginPath(); g.ellipse(px + dx, py + dy, a, b, 0.35, 0, 7); g.fill(); } }
    const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(r / 11, r / 11); t.anisotropy = 4; const o = new T3.Mesh(new T3.CircleGeometry(r, 64).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ map: t, blending: T3.MultiplyBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1 })); o.position.set(x, y + 0.01, z); o.renderOrder = 2; sc.add(o);
  }
  function plaza(sc, id, y, x, z, r) {
    if (id !== 'shop') dapple(sc, x, z, r, y); // 室內沒有樹蔭
    const L = PLAZA[id], turn = [], tex = {}; // 同一種物件共用一份材質
    const card = (n, h, px, py, pz, flip, smoke) => { const K = tex[n] = tex[n] || (() => { const k = { m: new T3.MeshBasicMaterial({ alphaTest: smoke ? 0.08 : 0.5, transparent: !!smoke, side: T3.DoubleSide, fog: false }), on: [] }; let gone = false; const t = pic(`${id}-${n}`, () => { if (gone) return; k.m.map = t; k.m.needsUpdate = true; k.r = t.image.width / t.image.height; k.on.forEach(f => f(k.r)); }); k.m.addEventListener('dispose', () => { gone = true; if (!k.m.map) t.dispose(); }); return k; })();
      const o = new T3.Mesh(new T3.PlaneGeometry(1, 1).translate(0, 0.5, 0), K.m); o.name = 'giant'; o.position.set(px, py, pz); o.visible = false; sc.add(o); K.on.push(r => { o.scale.set((flip ? -1 : 1) * h * r, h, 1); o.visible = true; }); return [o, K]; };
    for (const [n, h, px, pz] of L.fix) { const [o, K] = card(n, h, px, y, pz); o.rotation.y = -Math.PI / 2; const f = spot(sc, 1, 1, [px - 0.6, pz], y); K.on.push(r => f.scale.set(4, 1, h * r * 0.95)); }
    for (const [n, h, px, pz, flip] of L.at) { const [o, K] = card(n, h, px, y, pz, flip, n === 'censer'), tree = n === 'banyan' || n === 'tree', f = spot(sc, 1, 1, [px, pz], y); K.on.push(r => { const w = h * r * (tree ? 0.9 : 1.05); f.scale.set(w, 1, w * (tree ? 0.8 : 0.6)); }); turn.push(o); }
    const wood = new T3.MeshBasicMaterial({ color: lin('#5b2a22') });
    for (const [px, pz, w, h, deg] of L.rope || []) { const g = new T3.Group(); g.position.set(px, y, pz); g.rotation.y = -Math.PI / 2 + deg * Math.PI / 180; sc.add(g); const [o, K] = card('rope', 1, 0, h, 0); g.add(o); K.on.push(r => { const k = w / r; o.scale.set(w, k, 1); for (const s of [-1, 1]) { const p = new T3.Mesh(new T3.CylinderGeometry(0.11, 0.14, h + k, 8).translate(s * w / 2, (h + k) / 2, 0), wood); g.add(p); } }); }
    return (t, cam) => { for (const o of turn) o.rotation.y = Math.atan2(cam.position.x - o.position.x, cam.position.z - o.position.z); };
  }
  // 背景牆：圖貼在圓柱內側，左右鏡射，重複偶數次接成一圈。圖的下緣就是地面
  function wall(sc, id, x, z, r, foot, turn, copies = 4) {
    if (PLAZA[id]) return ring(sc, id, x, z, r, foot);
    const geo = new T3.CylinderGeometry(r, r, 1, 96, 1, true).translate(0, 0.5, 0), m = new T3.MeshBasicMaterial({ side: T3.DoubleSide, fog: false, color: sc.background.clone() }), o = new T3.Mesh(geo, m); o.name = 'backdrop'; o.position.set(x, foot, z); o.rotation.y = turn; o.scale.y = 2 * Math.PI * r / copies / 3; o.frustumCulled = false; sc.add(o);
    let gone = false; const t = pic('bg-' + id, () => { if (gone) return; o.scale.y = 2 * Math.PI * r / copies * t.image.height / t.image.width; m.map = t; m.color.set(0xffffff); m.needsUpdate = true; }); t.wrapS = T3.MirroredRepeatWrapping; t.repeat.x = copies; m.addEventListener('dispose', () => { gone = true; if (!m.map) t.dispose(); }); return o;
  }
  /* 擺巨型物件：靠著背景牆、面向場地中央，各用一張去背圖。x z 中心、r 背景牆半徑、y 地面高度 */
  function dress(sc, id, x, z, r, y) {
    if (PLAZA[id]) return plaza(sc, id, y, x, z, r);
    const L = LOOK[id], R = r - 2.2, front = Math.asin(Math.max(-1, Math.min(1, z / r))); // front：起跑直線撞到背景牆的方向
    for (const [n, h, deg, flip] of L.big) {
      const a = front + deg * Math.PI / 180, m = new T3.MeshBasicMaterial({ color: lin(L.tint), alphaTest: 0.5, side: T3.DoubleSide, fog: false }), o = new T3.Mesh(new T3.PlaneGeometry(1, 1).translate(0, 0.5, 0), m);
      o.name = 'giant'; o.position.set(x + Math.cos(a) * R, y, z - Math.sin(a) * R); o.rotation.y = a - Math.PI / 2; o.visible = false; sc.add(o);
      const foot = new T3.Mesh(new T3.CircleGeometry(0.5, 32).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ color: 0x0a0c16, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); foot.position.set(o.position.x, y + 0.02, o.position.z); foot.rotation.y = o.rotation.y; foot.visible = false; sc.add(foot);
      let gone = false; const t = pic('giant-' + id + '-' + n, () => { if (gone) return; const w = h * t.image.width / t.image.height; o.scale.set(flip ? -w : w, h, 1); foot.scale.set(w * 0.95, 1, 3.4); m.map = t; m.needsUpdate = true; o.visible = foot.visible = true; }); m.addEventListener('dispose', () => { gone = true; if (!m.map) t.dispose(); });
    }
    return null;
  }
  const floor = (id, size) => { const L = LOOK[id], t = pic('floor-' + L.floor); t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(size / L.tile, size / L.tile); t.anisotropy = 4; return t; };
  window.CIRCUIT = { wall, dress, floor, PLAZA };
})();
