/* 接力賽的塑膠軌道：一節一節拼起來的白色軌道、實心側牆、寬版迴圈。不畫車道線和公路護欄，才看得出是四驅車。形狀全部跟著 sim.js 的賽道走 */
(function () {
  const T3 = THREE, S = SIM, lin = c => new T3.Color(c).convertSRGBToLinear();
  const std = o => new T3.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.15, side: T3.DoubleSide, ...o });
  const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.encoding = T3.sRGBEncoding; t.anisotropy = 8; return t; };
  // 塑膠軌道面：兩節的接縫、卡榫、防滑細紋、輪胎擦痕。貼圖一次重複 = 兩節軌道
  function plastic(night) {
    return tex(1024, 2048, (c, w, h) => {
      const r = S.rng(5); c.fillStyle = night ? '#c3c8d8' : '#eceff2'; c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) { c.fillStyle = 'rgba(70,86,112,.055)'; c.fillRect(x, 0, 5, h); } // 模具細紋
      for (const [x, k] of [[250, 130], [430, 120], [600, 120], [775, 130]]) { const g = c.createLinearGradient(x - k / 2, 0, x + k / 2, 0); g.addColorStop(0, 'rgba(40,44,54,0)'); g.addColorStop(0.5, 'rgba(40,44,54,.09)'); g.addColorStop(1, 'rgba(40,44,54,0)'); c.fillStyle = g; c.fillRect(x - k / 2, 0, k, h); } // 跑久了的胎痕
      for (let i = 0; i < 46; i++) { c.strokeStyle = `rgba(40,44,54,${0.05 + r() * 0.1})`; c.lineWidth = 2 + r() * 3; const x = 90 + r() * 840, y = r() * h, d = 60 + r() * 220; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - 0.5) * 60, y + d / 2, x + (r() - 0.5) * 90, y + d); c.stroke(); }
      for (const x of [0, w - 26]) { c.fillStyle = 'rgba(60,76,104,.2)'; c.fillRect(x, 0, 26, h); } // 牆腳的陰影
      for (const y of [0, 1024]) {
        c.fillStyle = 'rgba(38,48,70,.62)'; c.fillRect(0, y, w, 7); c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(0, y + 7, w, 5);
        for (const x of [170, 512, 854]) { c.fillStyle = 'rgba(38,48,70,.5)'; c.beginPath(); c.moveTo(x - 46, y + 7); c.lineTo(x - 62, y + 66); c.lineTo(x + 62, y + 66); c.lineTo(x + 46, y + 7); c.fill(); c.fillStyle = night ? '#ced3e2' : '#f7f9fb'; c.beginPath(); c.moveTo(x - 40, y + 7); c.lineTo(x - 54, y + 59); c.lineTo(x + 54, y + 59); c.lineTo(x + 40, y + 7); c.fill(); } // 卡榫
      }
    });
  }
  const SPLIT = 45;
  function build(T, o = {}) {
    const g = new T3.Group(), W = T.open, night = !!o.night, keep = [];
    const edge = i => T.zones.some(z => [z.a, z.b, ...(z.tag === 'log' ? [S.logCut(z), S.logCut(z) + S.LOG.drop] : [])].some(s => Math.abs(T.s[i] - s) < 1e-3)), inFork = i => T.zones.some(z => z.kind === 'fork' && T.s[i] > z.a + 1e-6 && T.s[i] < z.b - 1e-6), hw = i => S.half(T, T.s[i]);
    // 連續的路段（迴圈另外畫），直路取樣放疏一點
    const runs = []; let run = null; for (let i = 0; i < T.n; i++) { if (T.kind[i] === 'O') { if (run) { run.push(i); runs.push(run); } run = null; continue; } if (!run) run = [i]; else if (i === T.n - 1 || i % ('HTB'.includes(T.kind[i]) ? 2 : T.k[i] ? 3 : 5) === 0 || edge(i)) run.push(i); } if (run) runs.push(run);
    const at = (i, x, y, low, lane) => { if (lane) { const b = S.branch(T, lane, T.s[i]); x += b.o; y += b.h; } const O = T.kind[i] === 'O', a = T.th[i], h = low ? T.e[i] : T.h[i]; return [T.x[i] - Math.sin(a) * x, (O ? T.e[i] : h) + T.bank[i] * x + y, -(T.y[i] + Math.cos(a) * x)]; };
    // 沿路一條帶子：pts 是橫切面 [[離中線, 高, 貼地?, u]…]，per 是貼圖多長重複一次；use 決定哪些取樣點要畫
    const strip = (pts, m, per, use, shadow, lane) => {
      for (const R of runs) for (let a = 0; a < R.length - 1; a += SPLIT) {
        const part = R.slice(a, a + SPLIT + 1), p = [], uv = [], ix = [], n = pts.length; let v = 0, was = false;
        for (const i of part) { if (lane === undefined && inFork(i) || use && !use(i)) { was = false; continue; } pts.forEach(([x, y, low, u], k) => { const f = typeof x === 'function' ? x(i) : x; p.push(...at(i, f, typeof y === 'function' ? y(i) : y, low, lane)); uv.push(u === undefined ? k / (n - 1) : u, T.s[i] / (per || 1)); }); if (was) for (let k = 0; k < n - 1; k++) { const b = v - n + k, c = v + k; ix.push(b, b + 1, c, c, b + 1, c + 1); } v += n; was = true; }
        if (!ix.length) continue; const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); q.setIndex(ix); q.computeVertexNormals(); q.computeBoundingSphere(); const e = new T3.Mesh(q, m); e.receiveShadow = true; e.castShadow = !!shadow; g.add(e); keep.push(e);
      }
    };
    const road = std({ map: plastic(night), color: lin(o.road || '#ffffff'), roughness: 0.5, envMapIntensity: night ? 0.3 : 0.2 }); strip([1, 0.5, 0, -0.5, -1].map(u => [i => u * hw(i), 0]), road, W * 4);
    // 樹影灑在路上
    if (o.shade) { const dry = T.wides.length ? T.wides[0].a - 14 : 1e9; const t = tex(512, 2048, (c, w, h) => { const r = S.rng(17); c.clearRect(0, 0, w, h); c.filter = 'blur(7px)'; for (let n = 0; n < 6; n++) { const y = r() * h, side = r() < 0.7 ? 0 : w, reach = w * (0.45 + r() * 0.5); for (let i = 0; i < 130; i++) { const u = r(), x = side ? w - u * reach : u * reach, q = 10 + r() * 26 * (1.2 - u); c.fillStyle = `rgba(14,18,16,${0.35 + r() * 0.35})`; c.beginPath(); c.ellipse(x, y + u * 130 + (r() - 0.5) * 190 * (1.15 - u * 0.6), q * 1.3, q, r() * 3, 0, 7); c.fill(); } } });
      strip([[W, 0.008], [0, 0.008], [-W, 0.008]], new T3.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, side: T3.DoubleSide }), 46, i => T.s[i] < dry); }
    // 軌道邊的土：外緣貼著地勢，跳台兩側才不會懸空
    const span = T.zones.find(z => z.tag === 'bridge'), overWater = i => span && Math.abs(T.s[i] - (span.a + span.b) / 2) < 12.5; // 獨木橋兩側是空的
    if (!o.bare) for (const k of [1, -1]) strip([[i => k * (hw(i) + 0.16), -0.05], [i => k * (hw(i) + 0.5), -0.1], [i => k * (hw(i) + 1.5), -0.1, true]], std(o.photos ? { map: (t => { t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.x = 0.5; t.encoding = T3.sRGBEncoding; return t; })(new T3.TextureLoader().load(o.photos + 'grass.webp')), color: lin(o.dirt || '#c9dfc0') } : { color: lin('#8c8574') }), 3, i => !overWater(i));
    // 側牆：實心塑膠，內側上緣一條色帶。直線藍、彎道紅
    const wall = color => std({ roughness: 0.42, envMapIntensity: 0.3, map: tex(128, 256, (c, w, h) => { c.fillStyle = night ? '#cdd2e2' : '#f2f4f6'; c.fillRect(0, 0, w, h); c.fillStyle = color; c.fillRect(w * 0.3, 0, w * 0.34, h); c.fillStyle = 'rgba(38,48,70,.16)'; c.fillRect(0, 0, w * 0.1, h); c.fillRect(w * 0.82, 0, w * 0.18, h); c.fillStyle = 'rgba(38,48,70,.6)'; c.fillRect(0, 0, w, 4); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(0, 4, w, 4); }) });
    const steel = wall('#1f6fd6'), redWall = wall('#e03a3a'), WALL = [[0, 0], [0, 0.3], [0.02, 0.46], [0.12, 0.46], [0.15, 0.3], [0.15, -0.14]], U = [0, 0.3, 0.5, 0.64, 0.8, 1], bend = i => Math.abs(T.k[i]) > 0.02;
    const near = (i, f) => f(i) || f(Math.max(0, i - 1)) || f(Math.min(T.n - 1, i + 1));
    for (const k of [1, -1]) for (const [m, use] of [[steel, i => near(i, j => !bend(j))], [redWall, bend]]) strip(WALL.map(([x, y], n) => [i => k * (hw(i) + x), y, false, U[n]]), m, W * 2, use, true);
    const posts = []; for (let s = 0.5; s < T.len; s += 2) { const i = S.locate(T, s)[0]; if (T.kind[i] === 'O' || inFork(i)) continue; for (const k of [1, -1]) posts.push([...at(i, k * (hw(i) + 0.17), 0.1), T.th[i]]); } fork(T, { g, at, strip, road, steel, posts, keep, night, photos: o.bare ? null : o.photos });
    const pg = new T3.BoxGeometry(0.34, 0.42, 0.1), pm = std({ color: lin(night ? '#5a6486' : '#3b4a66'), roughness: 0.5 }), o3 = new T3.Object3D(); for (let a = 0; a < posts.length; a += 120) { const L = posts.slice(a, a + 120), m = new T3.InstancedMesh(pg, pm, L.length); L.forEach(([x, y, z, th], i) => { o3.position.set(x, y, z); o3.rotation.set(0, th, 0); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); }); const c = L[L.length >> 1]; m.frustumCulled = false; m.userData.at = [c[0], c[2], 90]; g.add(m); keep.push(m); }
    for (const l of T.loops) g.add(loop(T, l, road, steel));
    // 跳台前的警示箭頭
    const arrow = new T3.Shape([[-0.8, 0], [0, 0.7], [0.8, 0], [0.8, 0.3], [0, 1], [-0.8, 0.3]].map(v => new T3.Vector2(...v))), am = std({ color: lin('#e9b51f'), polygonOffset: true, polygonOffsetFactor: -2 });
    for (const [a] of T.hills) for (const d of [1.5, 3, 4.5]) { if (a < d) continue; const p = S.pose(T, 0, a - d), m = new T3.Mesh(new T3.ShapeGeometry(arrow), am); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, p.th - Math.PI / 2, 0); m.position.set(p.x, p.h + 0.014, -p.y); g.add(m); }
    return g;
  }
  // ---- 分合軌道：隔板、三岔路、飛橋橋墩、路口指示牌 ----
  function fork(T, { g, at, strip, road, steel, posts, keep, night, photos }) {
    if (!T.zones.length) return; const E = S.LANE / 2, W = T.open, A = i => T.s[i], zone = (kind, i) => T.zones.some(z => z.kind === kind && A(i) >= z.a - 1e-6 && A(i) <= z.b + 1e-6), gapOf = i => S.branch(T, 1, A(i)).o, high = i => S.branch(T, 1, A(i)).h;
    const red = std({ roughness: 0.55, map: tex(16, 128, c => { c.fillStyle = '#f2f0ea'; c.fillRect(0, 0, 16, 128); c.fillStyle = '#d52638'; c.fillRect(0, 0, 16, 64); }) }), stone = std({ color: lin('#a3a49f') }), dirt = std(photos ? { map: (q => { q.wrapS = q.wrapT = T3.RepeatWrapping; q.repeat.x = 0.4; q.encoding = T3.sRGBEncoding; return q; })(new T3.TextureLoader().load(photos + 'forest.webp')), color: lin('#b9a58a') } : { color: lin(night ? '#3a3a3c' : '#86795f') });
    const board = (x, use) => strip([[x - 0.05, 0], [x - 0.05, 0.3], [x + 0.05, 0.3], [x + 0.05, 0]], red, 1.6, use, true, 0);
    for (const k of [1, -1]) board(k * E, i => zone('split', i) || k < 0 && zone('dual', i) || zone('fork', i) && gapOf(i) < 0.3);
    if (T.zones.some(z => z.kind === 'fork')) {
      const logOf = i => T.zones.find(z => z.tag === 'log' && A(i) >= z.a && A(i) <= z.b), gapAt = i => { const z = logOf(i); if (!z) return false; const d = A(i) - S.logCut(z); return d > 1e-3 && d < S.LOG.drop - 1e-3; };
      const inz = i => zone('fork', i), wide = i => inz(i) && gapOf(i) >= 0.28, prof = [[0, 0], [0, 0.3], [0.02, 0.46], [0.12, 0.46], [0.14, 0.3], [0.14, -0.1]], PU = [0, 0.3, 0.5, 0.64, 0.8, 1];
      for (const l of [1, 0, -1]) { // lane 0 也要畫，給 0.0001 避免和主路混在一起
        const on = l === 1 ? i => inz(i) && !gapAt(i) : inz, side = l === 1 ? i => wide(i) && !gapAt(i) : wide; strip([1, 0, -1].map(u => [l * S.LANE + u * E, 0]), road, 6.4, on, false, l);
        for (const k of [1, -1]) { const outer = l === k; strip(prof.map(([x, y], n) => [l * S.LANE + k * (E + x), y, false, PU[n]]), steel, 6.4, outer ? on : side, true, l); if (l < 1) strip([[l * S.LANE + k * E, -0.01], [l * S.LANE + k * (E + 0.4), -0.06], [l * S.LANE + k * (E + 1.3), -0.3]], dirt, 3, i => inz(i) && (outer || gapOf(i) > 2.8), false, l); }
      }
      const low = i => inz(i) && !logOf(i) && high(i) > 0.02 && high(i) < 1.25, over = i => inz(i) && !logOf(i) && high(i) >= 1.2, x0 = S.LANE + E + 0.12, x1 = S.LANE - E - 0.12; // 飛橋：引道是實心的，中間架空
      for (const x of [x0, x1]) strip([[x, 0.02], [x, i => -high(i) - 0.35]], stone, 3, low, true, 1);
      strip([[x0, 0.02], [x0, -0.34], [x1, -0.34], [x1, 0.02]], stone, 3, over, true, 1);
      for (const z of T.zones) if (z.kind === 'fork') for (let s = z.a; s < z.b; s += 2) { const i = S.locate(T, s)[0], h = high(i); for (const l of [1, 0, -1]) for (const k of [1, -1]) if (l === 1 && gapAt(i)) continue; else if (l === k || gapOf(i) > 0.3) posts.push([...at(i, l * S.LANE + k * (E + 0.15), 0.16, false, l), T.th[i]]); if (h > 1.3 && z.tag !== 'log' && Math.round((s - z.a) / 2) % 4 === 0) { const [x, y, q] = at(i, S.LANE, -0.34, false, 1), m = new T3.Mesh(new T3.BoxGeometry(0.5, h + 0.2, 1.1), stone); m.position.set(x, y - h / 2 - 0.1, q); m.rotation.y = T.th[i]; m.castShadow = true; g.add(m); keep.push(m); } }
    }
    const nose = new T3.CylinderGeometry(0.1, 0.12, 0.46, 12), yellow = std({ color: lin('#ffc81e'), roughness: 0.4 });
    for (const z of T.zones) { if (z.kind !== 'one' && z.a > 1) for (const k of z.kind === 'dual' ? [-1] : [1, -1]) { const i = S.locate(T, z.a + 0.01)[0], [x, y, q] = at(i, k * E, 0.23), m = new T3.Mesh(nose, yellow); m.position.set(x, y, q); g.add(m); keep.push(m); } if (z.a > 20) { const b = sign(T, z); g.add(b); } }
  }
  // 路口前的門架指示牌：要走哪一條，老遠就看得到
  const SIGNS = { fork: [['飛橋', '較短要爬坡', '#1d62c9'], ['直通', '平穩', '#2b8a4b'], ['斜彎', '近路會甩', '#d0661a']], split: [['左線', '', '#1d62c9'], ['中線', '', '#2b8a4b'], ['右線', '', '#d0661a']], dual: [['雙線', '可以擠車', '#1d62c9'], ['單線', '沒人擋路', '#d0661a']], one: [['單線', '禁止超車', '#c8182c']],
    log: [['巨木', '快，按住更穩', '#9a5a1e'], ['樹根', '平穩', '#2b8a4b'], ['斜彎', '近路會甩', '#d0661a']], bridge: [['獨木橋', '先到先過', '#c8182c']], hollow: [['樹洞', '單線', '#1f7a6a']], cleft: [['石縫', '單線', '#6a6f78']] };
  function sign(T, z) {
    const s = z.a - 13, p = S.pose(T, 0, s), g = new T3.Group(), W = T.open + 0.55, H = 4, post = std({ color: lin('#39414e'), metalness: 0.4, roughness: 0.5 }), L = SIGNS[z.tag] || SIGNS[z.kind];
    for (const k of [-1, 1]) { const m = new T3.Mesh(new T3.BoxGeometry(0.16, H + 0.6, 0.16), post); m.position.set(0, H / 2, k * W); m.castShadow = true; g.add(m); } const bar = new T3.Mesh(new T3.BoxGeometry(0.1, 0.12, W * 2), post); bar.position.y = H + 0.3; g.add(bar);
    const w = [1.6, 1.6, 1.6]; if (z.kind === 'dual') { w.length = 2; w[0] = 3.2; } if (z.kind === 'one') { w.length = 1; w[0] = 2.6; } let x = w.reduce((a, b) => a + b, 0) / 2;
    L.forEach(([a, b, color], n) => { const px = w[n] * 160, t = tex(px, 176, (c, cw, ch) => { c.fillStyle = color; c.fillRect(0, 0, cw, ch); c.strokeStyle = '#fff'; c.lineWidth = 7; c.strokeRect(8, 8, cw - 16, ch - 16); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; const F = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif'; c.font = '900 84px ' + F; c.fillText(a, cw / 2, b ? 70 : 90); if (b) { c.font = '700 38px ' + F; c.fillText(b, cw / 2, 136, cw - 30); } });
      const m = new T3.Mesh(new T3.BoxGeometry(0.06, 1.08, w[n] - 0.08), [post, std({ map: t, roughness: 0.5 }), post, post, post, post]); m.position.set(0, H, -(x - w[n] / 2)); x -= w[n]; g.add(m); });
    g.position.set(p.x, p.h, -p.y); g.rotation.y = p.th; return g;
  }
  function loop(T, l, road, steel) {
    const g = new T3.Group(), N = 120, W = T.open, at = (u, o, h) => LOOP.at(T, l, 0, u, o, h), rib = std({ color: lin('#2a2f38'), metalness: 0.4, roughness: 0.5 });
    const strip = (pts, m, per) => { const p = [], uv = [], ix = [], n = pts.length; for (let i = 0; i <= N; i++) { pts.forEach(([o, h], k) => { p.push(...at(i / N, o, h)); uv.push(k / (n - 1), i / N * l.len / per); if (i && k < n - 1) { const b = (i - 1) * n + k, c = i * n + k; ix.push(b, b + 1, c, c, b + 1, c + 1); } }); } const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); q.setIndex(ix); q.computeVertexNormals(); const m2 = new T3.Mesh(q, m); m2.castShadow = m2.receiveShadow = true; g.add(m2); };
    strip([[W, 0], [0, 0], [-W, 0]], road, W * 4); strip([[W + 0.1, -0.08], [-W - 0.1, -0.08]], rib, 4); for (const k of [1, -1]) strip([[k * (W + 0.1), -0.08], [k * (W + 0.05), 0.42]], steel, 4);
    for (let i = 0; i < N; i += 6) { const a = at(i / N, W + 0.1, -0.16), b = at(i / N, -W - 0.1, -0.16), v = new T3.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), m = new T3.Mesh(new T3.CylinderGeometry(0.07, 0.07, v.length(), 6), rib); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), v.normalize()); g.add(m); } // 外側肋條
    for (const u of [0.25, 0.75]) for (const k of [1, -1]) { const [x, y, z] = at(u, k * (W + 0.3), -0.2), H = y - (l.h || 0) + 0.3, m = new T3.Mesh(new T3.CylinderGeometry(0.12, 0.16, H, 8), rib); m.position.set(x, y - H / 2, z); m.castShadow = true; g.add(m); }
    return g;
  }
  window.HIGHWAY = { build };
})();

