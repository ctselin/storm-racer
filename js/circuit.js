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
    school: { floor: 'school', tile: 8 },
    river: { floor: 'river', tile: 9 },
    roof: { floor: 'roof', tile: 9 },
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
  river: { fix: [], at: [['tree', 24, 25, 14], ['reed', 7, 22, 6.5], ['bike', 8, 27, -15], ['reed', 7, 8, -24], ['lamp', 19, 38, 8], ['tree', 24, 60, -30, 1], ['tree', 24, -27, -20], ['reed', 7, -19, -38, 1], ['lamp', 19, 18, -50], ['bench', 6, -7, 7, 1], ['reed', 7, 46, -36]], arch: 17 },
  roof: { fix: [], at: [['ac', 9, 14, 8.5], ['rocket', 9, 14, -14], ['pot', 5.5, 24, 6.5], ['kiosk', 16, 66, -5], ['tower', 25, 9, -46], ['pot', 5.5, 46, -12], ['ac', 9, -21, -14, 1], ['rocket', 9, 72, -35], ['tower', 25, 90, -8], ['pot', 5.5, -2, -15], ['kiosk', 16, -20, -38, 1], ['ac', 9, 40, -33, 1], ['pot', 5.5, 79, -41]], rope: [[9, 0, 17, 4.8, 0], [21, 0, 17, 4.8, 0], [72, -21.9, 17, 4.6, 0], [34, -48.9, 17, 4.6, 0]], bed: true } };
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
  // 河堤的大公園椅：立體的，椅腳跨在起跑直線兩側，車從椅面下面穿過。px 是椅子中心，車往 +x 跑；照比例椅面 45 公分＝3.5 單位，比追車鏡頭高
  function bench(sc, px, y) {
    const g = new T3.Group(), K = 0.66, W = 12 / K, wood = new T3.MeshLambertMaterial({ color: lin('#ffffff'), emissive: lin('#5a3520') }), iron = new T3.MeshLambertMaterial({ color: lin('#3f6a5c'), emissive: lin('#12241f') }); g.name = 'bench'; g.position.set(px, y, 0); g.scale.setScalar(K);
    let gone = false; const t = pic('floor-shop', () => { if (gone) return; wood.map = t; wood.needsUpdate = true; }); wood.addEventListener('dispose', () => { gone = true; if (!wood.map) t.dispose(); });
    // 木條：一條用木紋圖裡的一塊板子，長邊沿著椅子
    const plank = (x, h, w, d, tilt, n) => { const b = new T3.BoxGeometry(w, d, W), u = b.attributes.uv, q = b.attributes.position, row = (n * 3 + 1) % 10; for (let i = 0; i < u.count; i++) { const side = Math.abs(b.attributes.normal.getX(i)) > 0.5; u.setXY(i, q.getZ(i) / W + 0.5, (row + 0.14 + 0.72 * (side ? q.getY(i) / d + 0.5 : q.getX(i) / w + 0.5)) / 10); } const o = new T3.Mesh(b, wood); o.position.set(x, h, 0); o.rotation.z = tilt; o.castShadow = true; g.add(o); };
    for (let i = 0; i < 5; i++) plank(-1.9 + i * 0.88, 5.6 - i * 0.04, 0.74, 0.34, 0, i);
    for (let i = 0; i < 3; i++) plank(2.35 + i * 0.27, 6.9 + i * 1.18, 0.98, 0.3, Math.PI / 2 - 0.23, i + 5);
    // 鑄鐵椅腳、扶手和椅背架，兩端各一組
    const bar = (z, r, ...P) => { const o = new T3.Mesh(new T3.TubeGeometry(new T3.CatmullRomCurve3(P.map(([x, h]) => new T3.Vector3(x, h, z))), 20, r, 8), iron); o.castShadow = true; g.add(o); };
    for (const z of [-5.2 / K, 5.2 / K]) {
      bar(z, 0.24, [-2.7, 0.1], [-2.15, 0.35], [-2.3, 2.6], [-2, 5.3], [-2.3, 6.6], [-1.6, 7.5], [0.6, 7.45], [2.5, 7.3]); bar(z, 0.24, [3.3, 0.1], [2.7, 0.4], [2.2, 2.7], [1.9, 5.2], [2.5, 7.2], [3.15, 10]); bar(z, 0.2, [-2.1, 5.28], [0, 5.2], [2, 5.22]); bar(z, 0.16, [-2.2, 2.3], [0, 4], [2.2, 2.5]);
      for (const x of [-2.4, 3]) spot(sc, 1.3, 0.9, [px + x * K, z * K], y);
    }
    sc.add(g); return cam => { const over = cam.position.y > 3.4 && Math.abs(cam.position.x - px) < 14 && Math.abs(cam.position.z) < 12; g.visible = !over; }; // 空拍時椅面會蓋住車，先收起來
  }
  // 頂樓的大花台：紅陶磚牆圍著土，賽道爬上花台、從兩排花中間穿過，再從另一頭俯衝。位置照賽道的平台算，賽道一改就跟著走
  function bed(sc, T, y, turn) {
    const [a, b] = T.hills[0], A = SIM.pose(T, 1, a), B = SIM.pose(T, 1, b), q = SIM.pose(T, 1, (a + b) / 2), top = q.h - 1.15 - y, L = b - a - 21, W = 13, g = new T3.Group(); g.position.set((A.x + B.x) / 2, y, -(A.y + B.y) / 2); g.rotation.y = q.th; g.name = 'bed';
    const m = new T3.MeshBasicMaterial({ color: lin('#c8743c') }), leaf = new T3.MeshBasicMaterial({ alphaTest: 0.5, side: T3.DoubleSide }), soil = new T3.MeshLambertMaterial({ color: lin('#6b4630'), emissive: lin('#2a1a10') }); let gone = false;
    const bush = [], t = pic('roof-pot', () => { if (gone) return; m.map = leaf.map = t; m.color.set(0xffffff); m.needsUpdate = leaf.needsUpdate = true; bush.forEach(o => { o.visible = true; }); }); m.addEventListener('dispose', () => { gone = true; if (!m.map) t.dispose(); });
    // 牆面和花都取自同一張盆栽圖：下半是紅陶、中間一圈是盆口、上半是花
    const patch = (w, h, u0, u1, v0, v1, mat) => { const G = new T3.PlaneGeometry(w, h), u = G.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) ? u1 : u0, u.getY(i) ? v1 : v0); return new T3.Mesh(G, mat); };
    for (const [len, off, rot] of [[L, W / 2, 0], [L, W / 2, Math.PI], [W, L / 2, Math.PI / 2], [W, L / 2, -Math.PI / 2]]) { const n = Math.round(len / 3.4), w = len / n, side = new T3.Group(); side.rotation.y = rot; g.add(side);
      for (let i = 0; i < n; i++) { const x = (i + 0.5) * w - len / 2, flip = i % 2; const p = patch(w, top, flip ? 0.68 : 0.3, flip ? 0.3 : 0.68, 0.07, 0.23, m); p.position.set(x, top / 2, off); side.add(p); const r = patch(w + 0.02, 0.8, flip ? 0.76 : 0.24, flip ? 0.24 : 0.76, 0.262, 0.332, m); r.position.set(x, top - 0.35, off + 0.18); side.add(r); } }
    const dirt = new T3.Mesh(new T3.PlaneGeometry(L, W).rotateX(-Math.PI / 2), soil); dirt.position.y = top - 0.12; dirt.receiveShadow = true; g.add(dirt); sc.add(g);
    const sh = spot(sc, W * 1.25, L * 1.2, [g.position.x, g.position.z], y); sh.rotation.y = q.th - Math.PI / 2;
    const rnd = SIM.rng(9), c = Math.cos(q.th), k = Math.sin(q.th); for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const h = 2.7 + rnd() * 1, u = (i + 0.5) / 6 * (L - 2) - L / 2 + 1, v = e * (4.5 + rnd() * 0.5), o = patch(h * 1.44, h, i % 2 ? 1 : 0, i % 2 ? 0 : 1, 0.335, 1, leaf); o.geometry.translate(0, h / 2, 0); o.position.set(g.position.x + u * c + v * k, y + top - 0.2, g.position.z - u * k + v * c); o.visible = false; sc.add(o); bush.push(o); turn.push(o); }
  }
  function plaza(sc, id, y, x, z, r, T) {
    if (id !== 'shop') dapple(sc, x, z, r, y); // 室內沒有樹蔭
    const L = PLAZA[id], turn = [], tex = {}; // 同一種物件共用一份材質
    const card = (n, h, px, py, pz, flip, smoke) => { const K = tex[n] = tex[n] || (() => { const k = { m: new T3.MeshBasicMaterial({ alphaTest: smoke ? 0.08 : 0.5, transparent: !!smoke, side: T3.DoubleSide, fog: false }), on: [] }; let gone = false; const t = pic(`${id}-${n}`, () => { if (gone) return; k.m.map = t; k.m.needsUpdate = true; k.r = t.image.width / t.image.height; k.on.forEach(f => f(k.r)); }); k.m.addEventListener('dispose', () => { gone = true; if (!k.m.map) t.dispose(); }); return k; })();
      const o = new T3.Mesh(new T3.PlaneGeometry(1, 1).translate(0, 0.5, 0), K.m); o.name = 'giant'; o.position.set(px, py, pz); o.visible = false; sc.add(o); K.on.push(r => { o.scale.set((flip ? -1 : 1) * h * r, h, 1); o.visible = true; }); return [o, K]; };
    for (const [n, h, px, pz] of L.fix) { const [o, K] = card(n, h, px, y, pz); o.rotation.y = -Math.PI / 2; const f = spot(sc, 1, 1, [px - 0.6, pz], y); K.on.push(r => f.scale.set(4, 1, h * r * 0.95)); }
    for (const [n, h, px, pz, flip] of L.at) { const [o, K] = card(n, h, px, y, pz, flip, n === 'censer'), tree = n === 'banyan' || n === 'tree', f = spot(sc, 1, 1, [px, pz], y); K.on.push(r => { const w = h * r * (tree ? 0.9 : 1.05); f.scale.set(w, 1, w * (tree ? 0.8 : 0.6)); }); turn.push(o); }
    const wood = new T3.MeshBasicMaterial({ color: lin('#5b2a22') });
    for (const [px, pz, w, h, deg] of L.rope || []) { const g = new T3.Group(); g.position.set(px, y, pz); g.rotation.y = -Math.PI / 2 + deg * Math.PI / 180; sc.add(g); const [o, K] = card('rope', 1, 0, h, 0); g.add(o); K.on.push(r => { const k = w / r; o.scale.set(w, k, 1); for (const s of [-1, 1]) { const p = new T3.Mesh(new T3.CylinderGeometry(0.11, 0.14, h + k, 8).translate(s * w / 2, (h + k) / 2, 0), wood); g.add(p); } }); }
    if (L.bed && T) bed(sc, T, y, turn);
    const lift = L.arch ? bench(sc, L.arch, y) : null;
    return (t, cam) => { if (lift) lift(cam); for (const o of turn) o.rotation.y = Math.atan2(cam.position.x - o.position.x, cam.position.z - o.position.z); };
  }
  // 背景牆：圖貼在圓柱內側，左右鏡射，重複偶數次接成一圈。圖的下緣就是地面
  function wall(sc, id, x, z, r, foot, turn, copies = 4) {
    if (PLAZA[id]) return ring(sc, id, x, z, r, foot);
    const geo = new T3.CylinderGeometry(r, r, 1, 96, 1, true).translate(0, 0.5, 0), m = new T3.MeshBasicMaterial({ side: T3.DoubleSide, fog: false, color: sc.background.clone() }), o = new T3.Mesh(geo, m); o.name = 'backdrop'; o.position.set(x, foot, z); o.rotation.y = turn; o.scale.y = 2 * Math.PI * r / copies / 3; o.frustumCulled = false; sc.add(o);
    let gone = false; const t = pic('bg-' + id, () => { if (gone) return; o.scale.y = 2 * Math.PI * r / copies * t.image.height / t.image.width; m.map = t; m.color.set(0xffffff); m.needsUpdate = true; }); t.wrapS = T3.MirroredRepeatWrapping; t.repeat.x = copies; m.addEventListener('dispose', () => { gone = true; if (!m.map) t.dispose(); }); return o;
  }
  /* 擺巨型物件：靠著背景牆、面向場地中央，各用一張去背圖。x z 中心、r 背景牆半徑、y 地面高度 */
  function dress(sc, id, x, z, r, y, T) {
    if (PLAZA[id]) return plaza(sc, id, y, x, z, r, T);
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
