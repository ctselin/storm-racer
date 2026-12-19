/* 開放賽道的寬馬路。場景（天空、地面、燈光）沿用 ART.stage，三車道那份沉到地下，路面由這裡畫。
   美術想接手的話，做一個 ART.road(T) 回傳 THREE.Group，就會自動改用那一個 */
(function () {
  const T3 = THREE, S = SIM, lin = c => new T3.Color(c).convertSRGBToLinear();
  function build(T) {
    const g = new T3.Group(), W = T.open, n = T.n, at = (i, o, y) => { const j = i % n, a = T.th[j]; return [T.x[j] - Math.sin(a) * o, T.h[j] + y, -(T.y[j] + Math.cos(a) * o)]; }, dist = i => i < n ? T.s[i] : T.len;
    const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.encoding = T3.sRGBEncoding; t.anisotropy = 8; return t; };
    const mat = o => new T3.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.2, side: T3.DoubleSide, ...o });
    // 沿路鋪一條帶子：兩邊的 [離中線, 高度]，v 用實際距離，整圈取整數次才接得起來
    const strip = (a, b, m, per, low) => { const p = [], uv = [], ix = [], k = per ? Math.max(1, Math.round(T.len / per)) / T.len : 0; for (let i = 0; i <= n; i++) { const A = at(i, ...a), B = at(i, ...b); if (low) B[1] = -0.31; p.push(...A, ...B); uv.push(0, dist(i) * k, 1, dist(i) * k); if (i) { const j = i * 2; ix.push(j - 2, j - 1, j, j, j - 1, j + 1); } } const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); q.setIndex(ix); q.computeVertexNormals(); const o = new T3.Mesh(q, m); o.receiveShadow = true; g.add(o); return o; };
    const r = S.rng(5), asphalt = canvas(512, 512, c => {
      c.fillStyle = '#55585f'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 26000; i++) { c.fillStyle = r() > 0.5 ? '#ffffff12' : '#0000001f'; c.fillRect(r() * 512, r() * 512, 1.5, 1.5); }
      c.fillStyle = '#00000014'; for (const x of [96, 190, 300, 398]) c.fillRect(x, 0, 26, 512); // 輪胎痕
      c.fillStyle = '#f1f1ec'; c.fillRect(16, 0, 9, 512); c.fillRect(487, 0, 9, 512); c.fillStyle = '#f2b92c'; c.fillRect(252, 0, 8, 270); // 邊線與中央虛線
    });
    strip([W, 0], [-W, 0], mat({ map: asphalt }), 5);
    const rail = canvas(64, 256, c => { c.fillStyle = '#e9ebee'; c.fillRect(0, 0, 64, 256); c.fillStyle = '#cf1f30'; c.fillRect(0, 0, 64, 128); }), railM = mat({ map: rail, roughness: 0.5 }), wall = mat({ color: lin('#8d9299') }), top = mat({ color: lin('#d5d8dc'), roughness: 0.5 });
    for (const s of [1, -1]) { strip([s * W, 0.3], [s * W, 0], railM, 3); strip([s * W, 0.3], [s * (W + 0.1), 0.3], top); strip([s * (W + 0.1), 0.3], [s * (W + 0.1), 0], wall, 0, true).castShadow = true; }
    // 起終點格紋
    const check = canvas(256, 64, c => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#111' : '#fff'; c.fillRect(i * 16, j * 16, 16, 16); } }), line = new T3.Mesh(new T3.PlaneGeometry(W * 2, 0.7), mat({ map: check, polygonOffset: true, polygonOffsetFactor: -2 }));
    line.rotation.set(-Math.PI / 2, 0, T.th[0] + Math.PI / 2); line.position.set(T.x[0], T.h[0] + 0.006, -T.y[0]); line.receiveShadow = true; g.add(line);
    // 跳台前的箭頭
    const arrow = new T3.Shape([[-0.5, 0], [0, 0.5], [0.5, 0], [0.5, 0.22], [0, 0.72], [-0.5, 0.22]].map(v => new T3.Vector2(...v))), am = mat({ color: lin('#f2a51d'), polygonOffset: true, polygonOffsetFactor: -2 });
    for (const [a] of T.hills) for (const o of [-1.3, 0, 1.3]) for (const d of [1, 1.9, 2.8]) { const p = S.pose(T, o, a - d), m = new T3.Mesh(new T3.ShapeGeometry(arrow), am); m.rotation.set(-Math.PI / 2, 0, p.th - Math.PI / 2); m.position.set(p.x, p.h + 0.008, -p.y); g.add(m); }
    return g;
  }
  function stage(T, def) {
    const F = Object.create(T); F.h = new Array(T.n).fill(-9); F.hills = []; F.loops = []; F.open = 0; F.cs = T.len; F.ce = T.len + 1;
    const st = ART.stage(F, def); st.scene.add(ART.road ? ART.road(T) : build(T)); return st;
  }
  window.ROAD = { stage, build };
})();
