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
    pool: { floor: 'school', tile: 8 },
    river: { floor: 'river', tile: 9 },
    roof: { floor: 'roof', tile: 9 },
    class: { pic: 'cls-floor', tile: 16 }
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
    sc.add(g); return cam => { const over = false && Math.abs(cam.position.x - px) < 14 && Math.abs(cam.position.z) < 12; g.visible = !over; }; // 空拍時椅面會蓋住車，先收起來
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
  const floor = (id, size) => { const L = LOOK[id], t = pic(L.pic || 'floor-' + L.floor); t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(size / L.tile, size / L.tile); t.anisotropy = 4; return t; };
  /* 立體的走廊：右側矮牆、柱子、樑、洗手台，+x 那頭是男女廁所，-x 那頭是樓梯。全部收成一個網格、一張拼圖，明暗先算進頂點顏色，所以只畫一次。
     賽道在走廊裡最靠外到 z=2.7；迴圈的側面鏡頭會退到 z=11（直式手機），x 在 14～58 的地方只能放貼牆的東西 */
  function corridor(g, R, veil) {
    // 拼圖：[x, y, 寬, 高, 一格鋪多寬, 一格鋪多高]，沒寫鋪多大的就是整張貼滿
    const C = { plaster: [0, 0, 512, 256, 26, 13], green: [512, 0, 512, 256, 21, 10.5], stone: [1024, 0, 512, 256, 18, 9], tile: [1536, 0, 256, 256, 6.2, 6.2], mint: [1792, 0, 256, 256, 6.2, 6.2], wood: [0, 256, 256, 256, 9, 9], board: [256, 256, 1024, 256], louver: [1280, 256, 512, 128], window: [1792, 256, 256, 256], mirror: [1280, 384, 256, 128], plain: [1536, 384, 128, 128],
      men: [0, 512, 256, 128], women: [256, 512, 256, 128], c1: [512, 512, 256, 128], c2: [768, 512, 256, 128], water: [1024, 512, 256, 128], slow: [1280, 512, 256, 128], hydrant: [1536, 512, 128, 256], stall: [1664, 512, 128, 256], leaf: [1792, 512, 256, 128], terra: [0, 640, 256, 256, 7, 7] };
    const cv = document.createElement('canvas'), c = cv.getContext('2d'), rnd = SIM.rng(77); cv.width = 2048; cv.height = 1024;
    const fill = (n, color) => { const [x, y, w, h] = C[n]; c.fillStyle = color; c.fillRect(x, y, w, h); };
    for (const [n, k] of [['plaster', '#e6d2b0'], ['green', '#a5cf9c'], ['stone', '#a39a92'], ['wood', '#b06a30'], ['board', '#4b7a66'], ['louver', '#7fa69a'], ['window', '#9cc9a4'], ['plain', '#ffffff'], ['leaf', '#6fa544']]) fill(n, k);
    for (const [n, base, line] of [['tile', [246, 243, 232], '#c9c6b8'], ['mint', [184, 219, 190], '#d9e8d2']]) { const [x, y] = C[n]; fill(n, line); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const d = rnd() * 14 - 7; c.fillStyle = `rgb(${base.map(v => v + d | 0)})`; c.fillRect(x + i * 32 + 1, y + j * 32 + 1, 30, 30); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(x + i * 32 + 4, y + j * 32 + 4, 22, 3); } }
    { const [x, y, w, h] = C.terra; fill('terra', '#e9e0cd'); for (let i = 0; i < 900; i++) { c.fillStyle = ['#b9aa94', '#8f8a82', '#fbf6ea', '#c99f7c', '#a9b3a6'][i % 5]; c.beginPath(); c.ellipse(x + 3 + rnd() * (w - 6), y + 3 + rnd() * (h - 6), 1 + rnd() * 2.4, 0.8 + rnd() * 1.5, rnd() * 3, 0, 7); c.fill(); } }
    { const [x, y, w, h] = C.mirror, q = c.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, '#d9ecec'); q.addColorStop(0.45, '#9fc6c8'); q.addColorStop(0.55, '#e6f3ee'); q.addColorStop(1, '#8fb5b4'); c.fillStyle = q; c.fillRect(x, y, w, h); }
    const FONT = 'px "Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif', sign = (n, bg, fg, s, size, edge) => { const [x, y, w, h] = C[n]; fill(n, edge || fg); c.fillStyle = bg; c.fillRect(x + 7, y + 7, w - 14, h - 14); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 ' + size + FONT; s.forEach((t, i) => c.fillText(t, x + w / 2, y + h * (i + 0.53) / s.length, w - 26)); };
    sign('men', '#2f6fa8', '#ffffff', ['男廁所'], 70); sign('women', '#c9506a', '#ffffff', ['女廁所'], 70); sign('c1', '#fbf6e6', '#27614f', ['三年二班'], 54); sign('c2', '#fbf6e6', '#27614f', ['三年二班'], 54); sign('water', '#fffbe8', '#2f78a8', ['節約用水', '隨手關緊'], 44); sign('slow', '#ffe27a', '#8a3b22', ['走廊慢行', '輕聲細語'], 44);
    { const [x, y, w, h] = C.hydrant; fill('hydrant', '#c93a2c'); c.strokeStyle = '#8f2119'; c.lineWidth = 5; c.strokeRect(x + 8, y + 8, w - 16, h - 16); c.fillStyle = '#fff6ea'; c.font = '900 34' + FONT; c.textAlign = 'center'; ['消', '防', '栓'].forEach((t, i) => c.fillText(t, x + w / 2, y + 62 + i * 46)); c.fillStyle = '#e9dccb'; c.fillRect(x + w - 30, y + 190, 10, 34); }
    { const [x, y, w, h] = C.stall; fill('stall', '#6fa59a'); c.strokeStyle = '#4b8176'; c.lineWidth = 6; c.strokeRect(x + 5, y + 5, w - 10, h - 10); c.strokeStyle = '#8fc0b4'; c.lineWidth = 3; c.strokeRect(x + 20, y + 24, w - 40, h - 48); c.fillStyle = '#e8e2d2'; c.fillRect(x + w - 26, y + 124, 12, 22); }
    const map = new T3.CanvasTexture(cv), m = new T3.MeshBasicMaterial({ map, vertexColors: true, fog: false }); map.encoding = T3.sRGBEncoding; map.anisotropy = 4; let gone = false; m.addEventListener('dispose', () => { gone = true; });
    // 牆面、磨石子、木頭、佈告欄從原本的手繪圖剪一小塊來用，筆觸才會一致
    const cut = (file, ...L) => { const im = new Image(); im.onload = () => { if (gone) return; for (const [n, ...s] of L) { const [x, y, w, h] = C[n]; c.drawImage(im, ...s, x, y, w, h); if (n === 'plaster' || n === 'stone') { c.fillStyle = n === 'plaster' ? 'rgba(255,231,188,.5)' : 'rgba(226,210,188,.22)'; c.fillRect(x, y, w, h); } } map.needsUpdate = true; }; im.src = DIR + 'cls-' + file + '.webp'; };
    cut('hall-end', ['plaster', 560, 200, 380, 190], ['louver', 568, 58, 542, 137], ['window', 153, 80, 317, 188]); cut('divider', ['green', 40, 545, 420, 210]); cut('hall-view', ['stone', 330, 575, 356, 178], ['leaf', 330, 430, 250, 110]); cut('wood', ['wood', 0, 0, 512, 512]); cut('back', ['board', 60, 168, 1098, 270]);
    // 一片面：從 o 出發，沿 u、v 兩個方向，正面是 u×v；照一格的大小切開來鋪，相鄰兩格左右鏡射
    const P = [], U = [], K = [], I = [], tone = {}; let room = null;
    const color = k => tone[k] = tone[k] || lin(k), vert = (x, y, z, s, t, cell, k, f) => { const [cx, cy, w, h] = C[cell], d = f * (0.84 + 0.16 * Math.min(1, Math.max(0, y) / 3.2)) * (room ? room(x, y, z) : 1), q = Math.pow(d, 2.2), e = color(k); P.push(x, y, z); U.push((cx + 3 + s * (w - 6)) / 2048, 1 - (cy + h - 3 - t * (h - 6)) / 1024); K.push(e.r * q, e.g * q, e.b * q); };
    const quad = (o, u, v, cell, k = '#ffffff', f = 1) => { const lu = Math.hypot(...u), lv = Math.hypot(...v), [, , , , tw, th] = C[cell], nu = tw ? Math.ceil(lu / tw - 1e-6) : 1, nv = th ? Math.ceil(lv / th - 1e-6) : 1;
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a0 = tw ? i * tw / lu : 0, a1 = tw ? Math.min(1, (i + 1) * tw / lu) : 1, b0 = th ? j * th / lv : 0, b1 = th ? Math.min(1, (j + 1) * th / lv) : 1, s1 = tw ? (a1 - a0) * lu / tw : 1, t1 = th ? (b1 - b0) * lv / th : 1, n = P.length / 3, fl = i % 2;
        for (const [a, b, s, t] of [[a0, b0, 0, 0], [a1, b0, s1, 0], [a1, b1, s1, t1], [a0, b1, 0, t1]]) vert(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b, fl ? 1 - s : s, t, cell, k, f); I.push(n, n + 1, n + 2, n, n + 2, n + 3); } };
    // 長方塊：faces 用 x y z 表示負向的面、X Y Z 表示正向的面，看不到的不寫。太陽從 -x、+z 斜照進來
    const LIT = { x: 0.97, X: 0.8, Y: 1.05, y: 0.62, z: 0.93, Z: 0.96 }, block = (x0, x1, y0, y1, z0, z1, cell = 'plain', k, faces = 'xXYz') => { const w = x1 - x0, h = y1 - y0, d = z1 - z0, F = { X: [[x1, y0, z1], [0, 0, -d], [0, h, 0]], x: [[x0, y0, z0], [0, 0, d], [0, h, 0]], Z: [[x0, y0, z1], [w, 0, 0], [0, h, 0]], z: [[x1, y0, z0], [-w, 0, 0], [0, h, 0]], Y: [[x0, y1, z1], [w, 0, 0], [0, 0, -d]], y: [[x0, y0, z0], [w, 0, 0], [0, 0, d]] }; for (const f of faces) quad(...F[f], cell, k, LIT[f]); };
    // 圓的東西：水桶、水管、拖把柄
    const round = (geo, x, y, z, k, rot = [0, 0, 0], cell = 'plain') => { const e = new T3.Matrix4().makeRotationFromEuler(new T3.Euler(...rot)), p = new T3.Vector3(), n = new T3.Vector3(), a = geo.attributes, base = P.length / 3; for (let i = 0; i < a.position.count; i++) { p.fromBufferAttribute(a.position, i).applyMatrix4(e); n.fromBufferAttribute(a.normal, i).transformDirection(e); vert(p.x + x, p.y + y, p.z + z, 0.5, 0.5, cell, k, 0.84 + 0.17 * n.y - 0.1 * n.x - 0.03 * n.z); } for (const i of geo.index.array) I.push(i + base); };
    const tube = (x, y, z, r, len, k, rot, r2 = r, n = 8, open = false) => round(new T3.CylinderGeometry(r, r2, len, n, 1, open), x, y, z, k, rot);
    const pail = (x, z, k) => { tube(x, 1.35, z, 1.25, 2.7, k, undefined, 0.95, 12, true); round(new T3.CircleGeometry(1.2, 12), x, 2.35, z, '#5d7f88', [-Math.PI / 2, 0, 0]); round(new T3.TorusGeometry(1.25, 0.1, 5, 12), x, 2.7, z, '#f2efe4', [Math.PI / 2, 0, 0]); veil.blot(x, z, 1.9, 1.5); };
    const H = R.top, W = R.hall, D = R.wall, [w0, w1] = R.end, RAIL = 8, SKIRT = 8.6, BEAM = 23, N = 6, bay = (w1 - w0) / N, at = i => w0 + i * bay, half = 1.8, TEAL = '#4f8f80', WHITE = '#fffaf0';

    /* ── 右側 ── */
    const solid = { 2: 1, 4: 1 };
    for (let i = 0; i <= N; i++) { const x = at(i), a = x - half, b = x + half; block(a, b, 0, H, W - 1, W + 1.6, 'plaster', undefined, 'xXzZ'); block(a - 0.22, b + 0.22, 0, SKIRT, W - 1.25, W, 'mint', undefined, 'xXYz'); block(a - 0.32, b + 0.32, SKIRT, SKIRT + 0.45, W - 1.38, W, 'terra', '#f4ead8', 'xXYzy');
      if (i && i < N) block(x - 1.1, x + 1.1, H - 2.6, H, D, W - 1, 'plaster', undefined, 'xXy'); } // 天花板下的橫樑
    for (let i = 0; i < N; i++) { const a = at(i) + half, b = at(i + 1) - half;
      if (solid[i]) { block(a, b, SKIRT, H, W, W + 1, 'plaster', undefined, 'z'); block(a, b, 0, SKIRT, W - 0.25, W, 'mint', undefined, 'z'); block(a, b, SKIRT, SKIRT + 0.35, W - 0.4, W, 'terra', '#f4ead8', 'Yzy'); }
      else { block(a, b, 0, RAIL, W, W + 1.5, 'stone', undefined, 'zZ'); block(a, b, RAIL, RAIL + 0.6, W - 0.4, W + 1.9, 'terra', '#ffffff', 'yYzZ'); block(a, b, BEAM, H, W - 0.5, W + 1.6, 'plaster', undefined, 'yz'); block(a, b, BEAM - 0.35, BEAM, W - 0.1, W + 1.2, 'plain', TEAL, 'yz'); block(a, b, 0, 0.7, W - 0.15, W, 'mint', undefined, 'Yz');
        // 陽光越過矮牆照在地上：照太陽的方向斜著落下
        const k = [8 / 13, 9 / 13], lo = RAIL + 0.6; veil.light([[a + lo * k[0], W - lo * k[1]], [b + lo * k[0], W - lo * k[1]], [b + BEAM * k[0], W - BEAM * k[1]], [a + BEAM * k[0], W - BEAM * k[1]]]); } }
    veil.edge(w0, W, w1, W, 0, -2.6);
    { // 洗手台：磨石子水槽、一排水龍頭、鏡子、高窗
      const a = at(2) + half + 1.1, b = at(3) - half - 1.1, z = W - 4, n = 6, s = (b - a) / n; for (const x of [a + 0.5, (a + b) / 2, b - 0.5]) block(x - 0.45, x + 0.45, 0, 3.9, z + 0.5, W - 0.25, 'mint', undefined, 'xXz');
      block(a, b, 3.9, 5.8, z, z + 0.45, 'terra', '#ffffff', 'yYzZ'); for (const x of [a, b - 0.45]) block(x, x + 0.45, 3.9, 5.8, z, W - 0.25, 'terra', '#ffffff', 'xXYz'); block(a, b, 4.2, 4.4, z + 0.4, W - 0.25, 'terra', '#cfc8bc', 'Y'); block(a, b, 3.7, 3.9, z, W - 0.25, 'terra', '#b8b0a4', 'y'); block(a, b, 4.2, 9.6, W - 0.55, W - 0.2, 'tile', undefined, 'xXYz');
      tube((a + b) / 2, 2.5, W - 1.2, 0.2, b - a - 1, '#d9d4c6', [0, 0, Math.PI / 2]); tube(a + s * 2, 1.2, W - 1.2, 0.22, 2.6, '#d9d4c6');
      for (let i = 0; i < n; i++) { const x = a + s * (i + 0.5); tube(x, 7.3, W - 1.2, 0.16, 1.4, '#c3c8c8', [Math.PI / 2, 0, 0]); tube(x, 6.95, W - 1.85, 0.15, 0.8, '#d4d8d6'); tube(x, 7.75, W - 1.3, 0.1, 0.7, '#aab0b0'); block(x - 0.42, x + 0.42, 8, 8.16, W - 1.42, W - 1.18, 'plain', '#d8dcda', 'xXYzy'); }
      for (let i = 0; i < 3; i++) { const x0 = a + (b - a) / 3 * i + 0.35, x1 = x0 + (b - a) / 3 - 0.7; block(x0, x1, 10.4, 15.4, W - 0.4, W, 'wood', undefined, 'xXYyz'); quad([x1 - 0.3, 10.7, W - 0.42], [x0 - x1 + 0.6, 0, 0], [0, 4.4, 0], 'mirror'); }
      block(a + 0.4, b - 0.4, 17, 17.4, W - 0.9, W, 'terra', '#ffffff', 'xXYyz'); for (const [x0, x1, y0, y1] of [[a + 1, b - 1, 22, 22.5], [a + 1, a + 1.5, 17.4, 22], [b - 1.5, b - 1, 17.4, 22]]) block(x0, x1, y0, y1, W - 0.6, W, 'plain', TEAL, 'xXYyz'); quad([b - 1.4, 17.4, W - 0.06], [a - b + 2.8, 0, 0], [0, 4.6, 0], 'louver', '#f4fff6');
      block(a + 2.2, a + 3.2, 5.8, 6.15, z + 0.02, z + 0.5, 'plain', '#f29aa8', 'xXYz'); block(b - 4, b - 3, 5.8, 6.15, z + 0.02, z + 0.5, 'plain', '#f4d35e', 'xXYz'); veil.rect(a - 0.6, z - 0.9, b + 0.9, W, 0.42); pail(b + 1.1, z + 0.5, '#3f78b5'); pail(a + 4.2, z + 1.8, '#4da06a');
      { const k = [8 / 13, 9 / 13]; veil.light([[a + 2 + 17.4 * k[0], W - 17.4 * k[1]], [b - 1 + 17.4 * k[0], W - 17.4 * k[1]], [b - 1 + 22 * k[0], W - 22 * k[1]], [a + 2 + 22 * k[0], W - 22 * k[1]]]); } /* 高窗落下的光 */ }
    { // 佈告欄（外框凸出來、板子在裡面）和消防栓箱。迴圈的鏡頭會退到這附近，只能貼牆
      const a = at(4) + half + 1, b = a + 12.2, y0 = 10.6, y1 = 17; quad([b - 0.4, y0 + 0.4, W - 0.14], [a - b + 0.8, 0, 0], [0, y1 - y0 - 0.8, 0], 'board'); for (const [x0, x1, l, h] of [[a, b, y0, y0 + 0.45], [a, b, y1 - 0.45, y1], [a, a + 0.45, y0, y1], [b - 0.45, b, y0, y1]]) block(x0, x1, l, h, W - 0.65, W, 'wood', undefined, 'xXYyzZ');
      block(b + 1.2, b + 4, 2.4, 9.6, W - 1.15, W - 0.2, 'plain', '#b83226', 'xXYy'); quad([b + 4, 2.4, W - 1.15], [-2.8, 0, 0], [0, 7.2, 0], 'hydrant'); round(new T3.SphereGeometry(0.45, 8, 6), b + 2.6, 10.6, W - 0.5, '#ff5a3c'); block(b + 1.1, b + 4.1, 12, 13.6, W - 0.3, W, 'plain', WHITE, 'xXYy'); quad([b + 4.1, 12, W - 0.3], [-3, 0, 0], [0, 1.6, 0], 'slow'); }
    { // 鞋櫃：真的一格一格凹進去；旁邊傘桶和掃具
      const a = at(5) + half + 1, b = a + 12, z = W - 2.6, n = 5, s = (b - a - 0.3) / n; block(a, b, 7, 7.35, z - 0.15, W, 'wood', undefined, 'xXYz'); block(a, b, 0, 0.5, z, W, 'wood', undefined, 'xXYz'); block(a, b, 3.6, 3.85, z, W - 0.3, 'wood', undefined, 'Yyz'); for (let i = 0; i <= n; i++) block(a + i * s, a + i * s + 0.3, 0.5, 7, z, W - 0.2, 'wood', undefined, 'xXz'); quad([b, 0.5, W - 0.3], [a - b, 0, 0], [0, 6.5, 0], 'wood', '#8a6a52');
      const shoe = ['#f5f0e6', '#4a6fa5', '#d05a4a', '#f2c84b', '#f5f0e6']; for (const [i, r] of [[0, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 1]]) for (const e of [0.55, 1.3]) { const x = a + i * s + e, y = r ? 3.85 : 0.5; block(x, x + 0.55, y, y + 0.6, z + 0.3, z + 1.9, 'plain', shoe[(i + r) % 5], 'xXYz'); block(x, x + 0.55, y + 0.6, y + 1, z + 1.1, z + 1.9, 'plain', shoe[(i + r) % 5], 'xXYz'); } veil.rect(a - 0.6, z - 0.9, b + 1, W, 0.4);
      const u = a - 2.2; tube(u, 1.8, W - 2, 0.95, 3.6, '#8d9aa0', undefined, 0.85, 12, true); [['#c8473a', 0.12], ['#3c67a8', -0.16], ['#e0b23a', 0.02]].forEach(([k, r], i) => { const x = u - 0.45 + i * 0.45, z = W - 2.2 + (i % 2) * 0.5, dx = Math.sin(r), dy = Math.cos(r); tube(x, 3.6, z, 0.34, 3.4, k, [0, 0, -r], 0.16, 7); tube(x + dx * 2.2, 3.6 + dy * 2.2, z, 0.09, 1.2, '#5a3a24', [0, 0, -r], 0.22, 6); round(new T3.TorusGeometry(0.28, 0.08, 5, 8, Math.PI), x + dx * 2.8 + 0.28, 3.6 + dy * 2.8, z, '#5a3a24'); }); veil.blot(u, W - 2, 1.6, 1.4); }
    const broom = (x, z, k, lean) => { tube(x, 5.2, z + 0.5, 0.11, 6.6, '#c08a4a', [lean, 0, 0], 0.11, 6); tube(x, 1.1, z - lean * 4.1 + 0.5, 0.32, 2.2, k, [lean, 0, 0], 1, 8); };
    for (const [x, k] of [[at(1) + half + 1, '#d9ab58'], [at(1) + half + 2.6, '#c99a4c']]) { broom(x, W - 1.5, k, 0.16); } pail(at(1) + half + 5.4, W - 2, '#4da06a');
    // 女兒牆上的盆栽
    for (const [i, t] of [[1, 0.42], [1, 0.62], [3, 0.3], [3, 0.55], [3, 0.78]]) { const x = at(i) + bay * t, z = W + 0.75, y = RAIL + 0.6; tube(x, y + 0.75, z, 0.95, 1.5, '#b8623a', undefined, 0.65, 10); for (let j = 0; j < 9; j++) { const q = j * 2.4 + i + t * 9, e = 0.35 + (j % 3) * 0.45; round(new T3.SphereGeometry(0.42 + (j % 2) * 0.14, 5, 4), x + Math.cos(q) * e, y + 2.7 - e * 0.55 + (j % 4) * 0.16, z + Math.sin(q) * e * 0.8, j % 2 ? '#5f9a3e' : '#7db84e'); } for (let j = 0; j < 3; j++) round(new T3.SphereGeometry(0.22, 5, 4), x - 0.7 + j * 0.65, y + 2.75 + (j % 2) * 0.4, z - 0.75, i === 1 ? '#f08a9a' : '#f6c945'); }

    /* ── +x 那頭：男女廁所 ── */
    const door = 16, X = w1, T = 2, men = [-14.2, -6.8], women = [2.2, 9.6], IN = X + 15;
    const skin = (z0, z1) => { block(X, X + T, SKIRT, H, z0, z1, 'plaster', undefined, 'x'); block(X - 0.25, X + T, 0, SKIRT, z0, z1, 'mint', undefined, 'xzZ'); block(X - 0.42, X, SKIRT, SKIRT + 0.4, z0, z1, 'terra', '#f4ead8', 'xYyzZ'); }; skin(D, men[0]); skin(men[1], women[0]); skin(women[1], W);
    [[men, 'men', '#2f6fa8'], [women, 'women', '#c9506a']].forEach(([[a, b], n, k]) => { block(X, X + T, door, H, a, b, 'plaster', undefined, 'xy'); // 門框有深度
      block(X - 0.5, X + T, 0, door + 0.7, a - 0.1, a + 0.6, 'plain', TEAL, 'xzZ'); block(X - 0.5, X + T, 0, door + 0.7, b - 0.6, b + 0.1, 'plain', TEAL, 'xzZ'); block(X - 0.5, X + T, door, door + 0.7, a, b, 'plain', TEAL, 'xYy'); block(X - 0.1, X + T, 0, 0.35, a, b, 'stone', undefined, 'xY');
      const c0 = (a + b) / 2; block(X - 1.5, X - 0.7, 18, 21.2, c0 - 3.2, c0 + 3.2, 'plain', k, 'YyzZ'); quad([X - 1.5, 18, c0 - 3.2], [0, 0, 6.4], [0, 3.2, 0], n); for (const e of [-2.2, 2.2]) block(X - 1.2, X, 21.2, 21.5, c0 + e - 0.15, c0 + e + 0.15, 'plain', '#8b9a94', 'xyzZY'); veil.edge(X, a, X, b, -2.4, 0, 0.3); });
    { // 兩個門中間：公告牌、鏡子、拖把和水桶
      block(X - 0.35, X, 10.6, 14.2, -5.4, 1, 'plain', WHITE, 'YyzZ'); quad([X - 0.35, 10.6, -5.4], [0, 0, 6.4], [0, 3.6, 0], 'water'); pail(X - 2, -4, '#3f78b5'); tube(X - 1.3, 4.6, -0.4, 0.11, 7.4, '#c08a4a', [0, 0, -0.14], 0.11, 6); tube(X - 1.95, 0.8, -0.4, 0.35, 1.6, '#e8dcc4', [0, 0, -0.14], 1.05, 9); veil.blot(X - 2, -0.4, 1.4, 1.4); }
    veil.edge(X, D, X, W, -2.6, 0);
    room = x => x > X + 0.5 ? Math.max(0.62, 1 - (x - X) * 0.016) : 1; // 裡面比走廊暗一點
    for (const [a, b] of [[D + 0.3, -2.6], [-2, W]]) { quad([X, 0.36, b], [IN - X, 0, 0], [0, 0, a - b], 'tile', '#e6efe4', 0.92); block(IN, IN + 1, 0.3, 11, a, b, 'tile', undefined, 'x'); block(IN, IN + 1, 11, 18, a, b, 'plaster', '#fff8ea', 'x'); quad([X + T, 18, a], [IN - X - T, 0, 0], [0, 0, b - a], 'plaster', '#fff8ea', 0.8); quad([X + T, 0.3, a], [IN - X - T, 0, 0], [0, 17.7, 0], 'tile', undefined, 0.92); quad([IN, 0.3, b], [X + T - IN, 0, 0], [0, 17.7, 0], 'tile', undefined, 0.84);
      const c0 = (a + b) / 2, l = c0 - 4.2; for (const [p, q, r, s] of [[12.2, 12.6, l, l + 8.4], [16.4, 16.8, l, l + 8.4]]) block(IN - 0.5, IN, p, q, r, s, 'plain', TEAL, 'xYy'); room = null; quad([IN - 0.1, 12.6, l], [0, 0, 8.4], [0, 3.8, 0], 'louver', '#ffffff', 1.1); room = x => x > X + 0.5 ? Math.max(0.62, 1 - (x - X) * 0.016) : 1; }
    for (let i = 0; i < 3; i++) { const z = -13.6 + i * 3.5, x = IN - 0.9; block(x, IN, 2.2, 8, z - 1.2, z + 1.2, 'plain', '#ffffff', 'xYyzZ'); round(new T3.SphereGeometry(1.15, 10, 7), x - 0.1, 3.5, z, '#ffffff'); round(new T3.SphereGeometry(0.85, 10, 7), x - 0.42, 4.4, z, '#a9bcbc'); block(IN - 2.9, IN, 2.6, 10, z + 1.6, z + 1.8, 'plain', '#8fbdb0', 'xYzZy'); tube(IN - 0.6, 9, z, 0.14, 2, '#c3c8c8'); } // 小便斗和隔板
    block(X + 5, X + 9, 4.8, 5.8, -5.4, -2.6, 'plain', '#ffffff', 'xYyz'); block(X + 4.6, X + 9.4, 8, 12.4, -2.9, -2.6, 'mirror', undefined, 'z'); // 洗手台的一角
    for (let i = 0; i < 3; i++) { const z = 0 + i * 4.4, x = IN - 5; quad([x, 1.5, z + 0.25], [0, 0, 3.9], [0, 11.5, 0], 'stall', i % 2 ? '#fff0f0' : '#ffffff', 0.97); block(x - 0.15, IN, 0.3, 13.3, z - 0.18, z + 0.18, 'plain', '#a8cfc3', 'xYzZ'); block(x - 0.2, x + 0.1, 13, 13.5, z, z + 4.4, 'plain', '#a8cfc3', 'xYy'); } // 隔間門，底下留縫
    room = null;

    /* ── -x 那頭：樓梯 ── */
    const s0 = -5, s1 = 8, rise = 1.3, run = 2.3, steps = 9, flat = steps * rise, Q = w0, back = Q - steps * run - 8;
    for (const [a, b] of [[D, s0], [s1, W]]) { block(Q - 2, Q, SKIRT, H, a, b, 'plaster', undefined, 'XzZ'); block(Q - 2, Q + 0.25, 0, SKIRT, a, b, 'mint', undefined, 'XzZ'); block(Q, Q + 0.42, SKIRT, SKIRT + 0.4, a, b, 'terra', '#f4ead8', 'XYyzZ'); } block(Q - 2, Q, BEAM, H, s0, s1, 'plaster', undefined, 'Xy');
    for (let i = 0; i < steps; i++) { const x = Q - i * run; block(x - run, x, i * rise, (i + 1) * rise, s0, s1, 'stone', undefined, 'XY'); block(x - 0.35, x + 0.04, (i + 1) * rise - 0.02, (i + 1) * rise + 0.05, s0, s1, 'plain', '#e6d9bf', 'XY'); }
    block(back, Q - steps * run, flat - 0.5, flat, s0, s1, 'stone', undefined, 'Y'); block(back - 1, back, flat, H + 4, s0, s1, 'plaster', undefined, 'X'); quad([back + 0.1, flat + 3.6, s1 - 2], [0, 0, s0 - s1 + 4], [0, 8, 0], 'window');
    block(back, back + 0.9, flat + 3.1, flat + 3.6, s0 + 1.5, s1 - 1.5, 'terra', '#ffffff', 'XYyzZ'); quad([back, 0, s0], [Q - back, 0, 0], [0, H + 4, 0], 'green', undefined, 0.92); quad([Q, 0, s1], [back - Q, 0, 0], [0, H + 4, 0], 'green', undefined, 0.86); quad([back, H + 4, s0], [Q - back, 0, 0], [0, 0, s1 - s0], 'plaster', undefined, 0.8);
    for (const z of [s0 + 0.7, s1 - 0.7]) { const l = Math.hypot(steps * run, flat), x = Q - steps * run / 2; tube(x, flat / 2 + 6.8, z, 0.28, l, '#3f9a62', [0, 0, Math.atan2(steps * run, flat)]); for (let i = 0; i <= 4; i++) tube(Q - i * steps * run / 4, i * flat / 4 + 3.4, z, 0.14, 6.8, '#3f9a62', undefined, 0.14, 6); }
    block(Q, Q + 0.4, 10.6, 17, D + 2, s0 - 1.5, 'wood', undefined, 'XYyzZ'); quad([Q + 0.42, 11, s0 - 1.9], [0, 0, D - s0 + 3.8], [0, 5.6, 0], 'board'); veil.edge(Q, D, Q, s0, 2.6, 0); veil.edge(Q, s1, Q, W, 2.6, 0);

    // 班級牌：從教室門上方伸進走廊
    for (const d of R.gates) { const x = d + R.door / 2 + 1.6; block(x - 0.2, x + 0.2, 18.6, 21.2, D + 0.6, D + 5.6, 'plain', '#27614f', 'Yyz'); block(x - 0.2, x + 0.2, 18.6, 21.2, D + 5.5, D + 5.6, 'plain', '#27614f', 'Z'); quad([x - 0.2, 18.6, D + 0.6], [0, 0, 5], [0, 2.6, 0], 'c1'); quad([x + 0.2, 18.6, D + 5.6], [0, 0, -5], [0, 2.6, 0], 'c2'); }

    const q = new T3.BufferGeometry(); for (const [n, v, k] of [['position', P, 3], ['uv', U, 2], ['color', K, 3]]) q.setAttribute(n, new T3.Float32BufferAttribute(v, k)); 
    // 離走廊中央近的先畫，後面的牆被擋住就不用算
    const tri = []; for (let i = 0; i < I.length; i += 3) { let k = -9; for (let j = 0; j < 3; j++) { const x = P[I[i + j] * 3], z = P[I[i + j] * 3 + 2]; k += Math.max((z + 2) / 15, (x - 20) / 62, (20 - x) / 66) / 3; } tri.push([k, I[i], I[i + 1], I[i + 2]]); } tri.sort((a, b) => a[0] - b[0]); q.setIndex(tri.flatMap(t => t.slice(1)));
    const o = new T3.Mesh(q, m); o.name = 'corridor'; o.renderOrder = 0.35; g.add(o);
  }
  // 貼在地上的光和影：窗光是加亮，影子是壓暗，邊緣用頂點漸層變柔，全部合成一片只畫一次
  function veils() {
    const P = [], K = [], I = [], pt = (x, z, light, a) => { P.push(x, 0.02, z); const e = light ? [1, 0.875, 0.604] : [0.11, 0.047, 0.11]; K.push(...e.map(v => Math.pow(v * a, 2.2)), light ? 0 : a); return P.length / 3 - 1; };
    const up = (a, b, c) => { const X = i => P[i * 3], Z = i => P[i * 3 + 2]; (Z(b) - Z(a)) * (X(c) - X(a)) - (X(b) - X(a)) * (Z(c) - Z(a)) > 0 ? I.push(a, b, c) : I.push(a, c, b); };
    const ring = (inner, outer, light, a) => { const n = inner.length, i0 = inner.map(p => pt(...p, light, a)), o0 = outer.map(p => pt(...p, light, 0)); for (let i = 1; i < n - 1; i++) up(i0[0], i0[i], i0[i + 1]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; up(i0[i], o0[i], o0[j]); up(i0[i], o0[j], i0[j]); } };
    const oval = (x, z, w, d, n = 20) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * w, z + Math.sin(i / n * Math.PI * 2) * d]);
    return {
      light: pts => { const x = pts.reduce((n, p) => n + p[0], 0) / 4, z = pts.reduce((n, p) => n + p[1], 0) / 4; ring(pts.map(p => [p[0] + (x - p[0]) * 0.04, p[1] + (z - p[1]) * 0.05]), pts, true, 0.15); },
      blot: (x, z, w, d, a = 0.4) => ring(oval(x, z, w * 0.6, d * 0.6), oval(x, z, w * 1.15, d * 1.15), false, a),
      rect: (x0, z0, x1, z1, a) => ring([[x0 + 0.9, z0 + 0.9], [x1 - 0.9, z0 + 0.9], [x1 - 0.9, z1], [x0 + 0.9, z1]], [[x0, z0], [x1, z0], [x1, z1 + 0.01], [x0, z1 + 0.01]], false, a),
      edge: (x0, z0, x1, z1, dx, dz, a = 0.26) => { const i = [pt(x0, z0, false, a), pt(x1, z1, false, a), pt(x1 + dx, z1 + dz, false, 0), pt(x0 + dx, z0 + dz, false, 0)]; up(i[0], i[1], i[2]); up(i[0], i[2], i[3]); },
      done: g => { const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); q.setAttribute('color', new T3.Float32BufferAttribute(K, 4)); q.setIndex(I); const o = new T3.Mesh(q, new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2 })); o.renderOrder = 2; g.add(o); }
    };
  }
  /* 國小教室和走廊：1 單位約 13 公分，教室約 11×7 公尺。賽道從走廊起跑，後門進、前門出。
     牆的位置寫在 ROOM；門口、講台照賽道算，課桌椅擺在賽道正上方，桌腳留在賽道兩側。改賽道時要重新檢查這裡 */
  const ROOM = { front: -20.5, back: 69, north: -76, wall: -17, hall: 13, end: [-46, 82], top: 27, door: 11.5, lintel: 17, pitch: 8.6,
    // 課桌的位置 [x, z]：under 的車子從桌下穿過，beside 擺在彎道之間
    under: [[40.5, -38], [49.1, -38], [40.5, -52], [49.1, -52], [1.5, -66]], beside: [[41, -45], [49.6, -45], [3, -59], [11.6, -59], [20.2, -59], [28.8, -59], [37.4, -59], [46, -59]] };
  function room(sc, T, y) {
    const R = ROOM, H = R.top, lite = !!window.LITE, g = new T3.Group(), mats = {}; g.name = 'classroom'; g.position.y = y; sc.add(g);
    const paint = (n, o = {}) => mats[n] = mats[n] || (() => { const m = new (o.lit ? T3.MeshLambertMaterial : T3.MeshBasicMaterial)({ side: o.both ? T3.DoubleSide : T3.FrontSide, color: lin(o.color || '#d9c7a8'), fog: !!o.lit, ...(o.cut ? { alphaTest: 0.5 } : {}) }); if (o.lit) m.emissive = lin(o.lit); let gone = false; const t = pic('cls-' + n, () => { if (gone) return; m.map = t; m.color.copy(lin(o.tint || '#ffffff')); m.needsUpdate = true; }); t.wrapS = t.wrapT = T3.RepeatWrapping; m.addEventListener('dispose', () => { gone = true; if (!m.map) t.dispose(); }); return m; })();
    /* 省繪製次數：不會動的東西照材質收進 bulk，最後一種材質只畫一次。part 是第幾組課桌椅（-1 是永遠都在的東西），要收起某一組時只換索引。
       畫的順序：賽道和家具（0）→ 隔間牆 → 其他牆和天花板 → 窗外 → 地板（1，在 stages.js），被擋住的部分就不用算 */
    const bulk = new Map(); let part = -1;
    const pack = (m, geo, px = 0, py = 0, pz = 0, skip = 0) => { // skip：永遠看不到、不用建的面（BoxGeometry 的面序：+x -x +y -y +z -z，一面一個位元）
      let s = bulk.get(m); if (!s) bulk.set(m, s = { p: [], n: [], u: [], i: [] }); const base = s.p.length / 3, { position: P, normal: N, uv: V } = geo.attributes, I = geo.index.array, to = s.i[part + 1] = s.i[part + 1] || [];
      for (let k = 0; k < P.count; k++) { s.p.push(P.getX(k) + px, P.getY(k) + py, P.getZ(k) + pz); s.n.push(N.getX(k), N.getY(k), N.getZ(k)); s.u.push(V.getX(k), V.getY(k)); }
      for (let k = 0; k < I.length; k++) if (!(skip >> Math.floor(k / 6) & 1)) to.push(I[k] + base); };
    const UP = 4, DOWN = 8, flush = (m, into, order = 0, cast = false, get = false) => { const s = bulk.get(m), q = new T3.BufferGeometry(), all = s.i.reduce((n, a) => n + a.length, 0); for (const [k, v, n] of [['position', s.p, 3], ['normal', s.n, 3], ['uv', s.u, 2]]) q.setAttribute(k, new T3.Float32BufferAttribute(v, n)); q.setIndex(new T3.BufferAttribute(new Uint16Array(all), 1));
      s.show = hide => { let n = 0; s.i.forEach((a, k) => { if (k && hide >> (k - 1) & 1) return; q.index.array.set(a, n); n += a.length; }); q.index.needsUpdate = true; q.setDrawRange(0, n); }; s.show(0); const o = new T3.Mesh(q, m); o.renderOrder = order; o.castShadow = cast; o.receiveShadow = get; into.add(o); return s; };
    // 一面牆：從房間裡看，左下角 (x, z) 往右走 (dx, dz)；u0、u1 是用圖的哪一段，lo、hi 是高度。正面朝房間裡
    const face = (m, x, z, dx, dz, u0, u1, lo = 0, hi = H) => { const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute([x, lo, z, x + dx, lo, z + dz, x + dx, hi, z + dz, x, hi, z], 3)); q.setAttribute('uv', new T3.Float32BufferAttribute([u0, lo / H, u1, lo / H, u1, hi / H, u0, hi / H], 2)); q.setIndex([0, 1, 2, 0, 2, 3]); q.computeVertexNormals(); pack(m, q); };
    const deep = R.wall - R.north, long = R.back - R.front, tile = H * 1.5, [w0, w1] = R.end;
    face(paint('front'), R.front, R.wall, 0, -deep, 0, 1); face(paint('back'), R.back, R.north, 0, deep, 0, 1);
    face(paint('window'), R.front, R.north, long, 0, 0, 2);
    // 走廊外面的操場和校舍：放遠一點，從矮牆上面看出去，車一動就看得出前後
    for (let i = 0; i < 4; i++) { const q = new T3.PlaneGeometry(118, 52).rotateY(Math.PI), u = q.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (u.getX(k) > 0.5) !== (i % 2 > 0) ? 0.972 : 0.028, u.getY(k) > 0.5 ? 0.905 : 0.29); pack(paint('hall-view'), q, -95 + i * 118, 34, 40); }
    const veil = veils();
    // 隔間牆：兩個門口讓賽道穿過去，上面留著氣窗
    const screen = new T3.Group(), teal = new T3.MeshLambertMaterial({ color: lin('#5f9a8c'), emissive: lin('#1f3b35') }); g.add(screen);
    const doors = []; for (let i = 0; i < T.n; i++) { const a = -T.y[i], b = -T.y[(i + 1) % T.n]; if ((a - R.wall) * (b - R.wall) <= 0 && a !== b) doors.push(T.x[i]); } doors.sort((a, b) => a - b);
    const divider = paint('divider', { both: true }), box = (w, h, d, m, px, py, pz, skip) => pack(m, new T3.BoxGeometry(w, h, d), px, py, pz, skip);
    const U = x => (x - R.front) / tile, slab = (a, b, lo) => face(divider, a, R.wall, b - a, 0, U(a), U(b), lo); let at = w0;
    for (const d of doors) { const a = d - R.door / 2, b = d + R.door / 2; slab(at, a, 0); slab(a, b, R.lintel); at = b; for (const x of [a, b]) box(0.7, R.lintel + 0.6, 1.5, teal, x, (R.lintel + 0.6) / 2, R.wall, DOWN); box(R.door + 1.5, 0.8, 1.6, teal, d, R.lintel + 0.2, R.wall); }
    slab(at, w1, 0); 
    // 窗框和窗台凸出牆面，兩邊都看得到
    const solid = (a, b) => doors.every(d => b < d - R.door / 2 - 0.4 || a > d + R.door / 2 + 0.4), sill = new T3.MeshLambertMaterial({ color: lin('#c97f3c'), emissive: lin('#3a1d0a') });
    for (let x = R.front - tile; x < w1; x += tile) { const M = [0.033, 0.27, 0.505, 0.736, 0.972].map(u => x + u * tile); M.forEach((c, i) => { if (c > w0 && c < w1 && solid(c - 0.3, c + 0.3)) box(0.42, 15.4, 0.8, teal, c, 16.6, R.wall, UP | DOWN); if (i > 3) return; const a = Math.max(c, w0), b = Math.min(M[i + 1], w1); if (b - a < 1 || !solid(a, b)) return; const w = b - a, m = (a + b) / 2; box(w, 0.42, 0.7, teal, m, 24.3, R.wall); box(w, 0.36, 0.7, teal, m, 21.2, R.wall); box(w, 0.5, 1.7, sill, m, 8.7, R.wall); }); }
    flush(sill, screen, 0, false, true); flush(divider, screen, 0.3); flush(teal, screen, 0, false, true);
    for (const n of ['front', 'back']) flush(mats[n], g, 0.4); for (const n of ['window', 'hall-view']) flush(mats[n], g, 0.5);
    const roof = new T3.Mesh(new T3.PlaneGeometry(w1 - w0, R.hall - R.north).rotateX(Math.PI / 2), paint('ceiling')); roof.position.set((w0 + w1) / 2, H, (R.hall + R.north) / 2); { const u = roof.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (w1 - w0) / 42, u.getY(i) * (R.hall - R.north) / 28); } roof.renderOrder = 0.4; g.add(roof);
    corridor(g, { ...R, gates: doors }, veil);
    // 東西底下的影子，和走廊的光合在同一片
    const blot = (w, h, x, z) => veil.blot(x, z, w / 2, h / 2);
    // 木頭：課桌、椅子、講台共用；木紋順著長邊
    const wood = paint('wood', { lit: '#2c1a0e', color: '#c98a4a', tint: '#d6c9b6' }), steel = new T3.MeshLambertMaterial({ color: lin('#5d7f78'), emissive: lin('#1c2a28') });
    const plank = (w, h, d, px, py, pz, skip) => { const b = new T3.BoxGeometry(w, h, d), p = b.attributes.position, n = b.attributes.normal, u = b.attributes.uv, k = 1 / 9; for (let i = 0; i < u.count; i++) { const a = Math.abs(n.getX(i)) > 0.5, up = Math.abs(n.getY(i)) > 0.5; u.setXY(i, (a || w < d ? p.getZ(i) + pz : p.getX(i) + px) * k, (up ? (w < d ? p.getX(i) : p.getZ(i)) : p.getY(i)) * k + px * 0.13); } pack(wood, b, px, py, pz, skip); };
    // 兩人共用的課桌椅，面向黑板（-x）。桌面高 70 公分＝5.4，椅面 42 公分＝3.3，桌腳和椅腳都在賽道兩側
    const seats = [], set = (x, z) => {
      plank(3.5, 0.26, 8.6, x, 5.4, z); plank(2.9, 0.16, 7.6, x + 0.1, 4.5, z); plank(0.16, 0.8, 7.8, x - 1.4, 4.95, z);
      for (const s of [-1, 1]) { plank(2.9, 0.9, 0.16, x, 4.95, z + s * 3.9); for (const e of [-1.35, 1.35]) box(0.2, 5.3, 0.2, steel, x + e, 2.65, z + s * 3.95, UP | DOWN); box(2.7, 0.2, 0.2, steel, x, 0.6, z + s * 3.95); }
      const c = x + 3.7; plank(2.5, 0.24, 6.6, c, 3.3, z); plank(0.2, 1.5, 6.6, c + 1.35, 6, z);
      for (const s of [-1, 1]) { box(0.18, 3.2, 0.18, steel, c - 1.05, 1.6, z + s * 3.05, UP | DOWN); box(0.18, 6.7, 0.18, steel, c + 1.2, 3.35, z + s * 3.05, DOWN); box(2.3, 0.18, 0.18, steel, c, 0.7, z + s * 3.05); } };
    for (const [x, z] of R.under.concat(R.beside)) { part = seats.length; set(x, z); seats.push([x + 2, z]); } part = -1; for (let i = 0; i < 5; i++) set(8 + i * R.pitch, R.wall - 9.2);
    // 講台：賽道的平台鋪在台面上，兩頭的坡道露在外面
    const [h0, h1] = T.hills[T.hills.length - 1], A = SIM.pose(T, 1, h0), B = SIM.pose(T, 1, h1), q = SIM.pose(T, 1, (h0 + h1) / 2), top = q.h - 0.32 - y, L = h1 - h0 - 13.8, px = T.x[T.idx[Math.floor((h0 + h1) * 5)]], pz = -(A.y + B.y) / 2, x1 = px + 8.5;
    plank(x1 - R.front, 0.3, L, (x1 + R.front) / 2, top - 0.15, pz); plank(x1 - R.front - 0.4, top - 0.3, L - 0.4, (x1 + R.front) / 2 - 0.2, (top - 0.3) / 2, pz, DOWN);
    for (const e of [-1, 1]) blot(5, 2, (x1 + R.front) / 2, pz + e * L / 2);
    // 講桌（正面朝學生）、地球儀和地上的小東西
    box(2.6, 7, 5.6, wood, px + 6.6, top + 3.5, pz - 3, DOWN); const f = new T3.Mesh(new T3.PlaneGeometry(6.4, 7.2).rotateY(Math.PI / 2), paint('podium', { cut: true, both: true })); f.position.set(px + 7.95, top + 3.55, pz - 3); g.add(f);
    const sets = [flush(wood, g, 0, true, true), flush(steel, g, 0, !lite, true)]; // 省力模式只有木板投影子，細鐵腳不投
    const turn = [], prop = (n, h, r, x, up, z, shade = 1) => { const o = new T3.Mesh(new T3.PlaneGeometry(h * r, h).translate(0, h / 2, 0), paint(n, { cut: true })); o.name = 'giant'; o.position.set(x, y + up, z); sc.add(o); turn.push(o); if (shade) blot(h * r * 0.95, h * r * 0.5, x, z); };
    prop('globe', 3.6, 0.63, px + 6.6, top + 7, pz - 3, 0); prop('mop', 7, 0.48, 65.5, 0, -72); prop('bag', 3.4, 1.02, 8, 0, -40); prop('bag', 3.4, 1.02, 29, 0, -20.5); prop('ball', 1.9, 1, 48, 0, 7); if (!lite) { prop('ball', 1.9, 1, -2, 0, -73); prop('mop', 7, 0.48, 78, 0, -13); }
    veil.done(g);
    const was = new T3.Vector3(), every = (1 << seats.length) - 1; let gone = 0; return (t, cam) => { const over = false; /* 機車人：桌椅不要藏，車跑到桌子底下看不到就跟現實一樣 */ let hide = over ? every : 0;
      const still = cam.position.distanceToSquared(was) < 1e-6 && Math.abs(cam.position.y - 2.6) < 0.02; was.copy(cam.position); if (still && !over) seats.forEach(([x, z], i) => { if (Math.hypot(cam.position.x - x, cam.position.z - z) < 10) hide |= 1 << i; }); if (hide !== gone) { gone = hide; for (const s of sets) s.show(hide); } /* 賽道邊的固定鏡頭：收起擋在鏡頭前的那一組 */ screen.visible = !(over && Math.abs(cam.position.z - R.wall - 4) < 13); for (const o of turn) o.rotation.y = Math.atan2(cam.position.x - o.position.x, cam.position.z - o.position.z); };
  }
  /* 立體場景：js/room-<場地>.js 各自登記 CIRCUIT.ROOMS[場地] = (sc, T, y, env) => (t, cam) => {…}，有登記就取代背景圖和物件。
     tools(sc, id)：共用工具。tex 取貼圖（r-<場地>-<名稱>），同名只載一次，場景釋放時一起放掉 */
  const ROOMS = {};
  function tools(sc, id) {
    const mats = {}, tex = (n, o = {}) => { const { lit, cut, tint = '#ffffff', color = '#b9a58c', repeat = [1, 1], mirror, ...rest } = o, key = n + JSON.stringify(o); return mats[key] = mats[key] || (() => { const m = new (lit ? T3.MeshLambertMaterial : T3.MeshBasicMaterial)({ color: lin(color), side: T3.DoubleSide, ...(cut ? { alphaTest: 0.45, visible: false } : {}), ...rest }); if (lit) m.emissive = lin(lit); let gone = false; const t = pic('r-' + id + '-' + n, () => { if (gone) return; m.map = t; m.visible = true; m.color.copy(lin(tint)); m.needsUpdate = true; }); t.wrapS = t.wrapT = mirror ? T3.MirroredRepeatWrapping : T3.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; m.addEventListener('dispose', () => { gone = true; if (!m.map) t.dispose(); }); return m; })(); };
    return { T3, lin, tex, spot: (w, h, at, y) => spot(sc, w, h, at, y), dapple: (x, z, r, y) => dapple(sc, x, z, r, y), bench: (px, y) => bench(sc, px, y), bed: (T, y, turn) => bed(sc, T, y, turn) };
  }
  window.CIRCUIT = { wall, dress, floor, PLAZA, room, ROOMS, tools };
})();
