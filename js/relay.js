/* 接力賽的場景佈置：交棒點與終點的拱門、地上的交棒區。規則在 sim.js 和 race.js */
(function () {
  const T3 = THREE, S = SIM, lin = c => new T3.Color(c).convertSRGBToLinear();
  const mat = o => new T3.MeshStandardMaterial({ roughness: 0.5, envMapIntensity: 0.25, ...o });
  const pic = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 4; return t; };
  // 拱門：立在最外側車道外面，高度讓追車鏡頭從下面過得去
  function gate(T, s, text, color) {
    const g = new T3.Group(), p = S.pose(T, 0, s), W = T.open + 0.5, H = 5, post = mat({ color: lin('#262b36') }), red = mat({ color: lin(color) });
    const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; g.add(m); };
    for (const k of [-1, 1]) { add(new T3.Mesh(new T3.BoxGeometry(0.22, H + 0.3, 0.22), post), 0, H / 2 - 0.15, k * W); add(new T3.Mesh(new T3.BoxGeometry(0.5, 0.22, 0.5), red), 0, -0.18, k * W); }
    const map = pic(1024, 192, (c, w, h) => { c.fillStyle = color; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, 12); c.fillRect(0, h - 12, w, 12); c.font = 'italic 900 112px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 4); });
    const face = mat({ map }); add(new T3.Mesh(new T3.BoxGeometry(0.14, 0.75, W * 2 + 0.22), [red, post, red, red, red, red]), 0, H, 0);
    const board = new T3.Mesh(new T3.PlaneGeometry(W * 2 + 0.1, 0.74), face); board.rotation.y = -Math.PI / 2; board.position.set(-0.08, H, 0); g.add(board);
    g.position.set(p.x, p.h, -p.y); g.rotation.y = p.th; return g;
  }
  // 一段貼在三條車道上的地面標示
  function floor(T, a, b, map) {
    const w = T.open - 0.5, p = [], uv = [], ix = [], n = Math.ceil((b - a) / 0.4); { const k = 0, j0 = p.length / 3; for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n, q = S.pose(T, k, s); for (const o of [w, -w]) p.push(q.x - Math.sin(q.th) * o, q.h + S.tilt(T, s) * o + 0.012, -(q.y + Math.cos(q.th) * o)); uv.push(0, i / n, 1, i / n); if (i) { const j = j0 + i * 2; ix.push(j - 2, j - 1, j, j, j - 1, j + 1); } } }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new T3.Mesh(g, mat({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.receiveShadow = true; return m;
  }
  // 起跑台：路面從 s=0 開始，車身後半要有地方站
  function grid(T) {
    const g = new T3.Group(), p = S.pose(T, 0, 0), W = T.open, L = 4, deck = mat({ color: lin('#333d4d'), roughness: 0.9 }), edge = mat({ color: lin('#c8182c') }), add = (w, h, d, m, x, y, z) => { const o = new T3.Mesh(new T3.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); };
    add(L, 0.3, W * 2, deck, -L / 2, -0.152, 0); for (const k of [-1, 1]) add(L, 0.6, 0.06, edge, -L / 2, 0, k * W); add(0.06, 0.6, W * 2 + 0.06, edge, -L, 0, 0);
    g.position.set(p.x, p.h, -p.y); g.rotation.y = p.th; return g;
  }
  function decor(T) {
    // 追車鏡頭看不到拱門上的字，所以路面也印一次（字直排，沿行車方向拉長）
    const zone = (text, rgb, ink) => pic(512, 1024, (c, w, h) => { const r = c.createLinearGradient(0, h, 0, 0); r.addColorStop(0, `rgba(${rgb},0)`); r.addColorStop(0.6, `rgba(${rgb},.85)`); c.fillStyle = r; c.fillRect(0, 0, w, h); c.fillStyle = ink; c.font = '900 300px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; [...text].forEach((t, i) => { c.save(); c.translate(w / 2, 190 + i * 290); c.scale(1, 0.95); c.fillText(t, 0, 0); c.restore(); }); });
    const g = new T3.Group(), hand = zone('交棒', '255,212,0', '#14161c'), check = pic(128, 64, c => { for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#111' : '#fff'; c.fillRect(i * 16, j * 16, 16, 16); } });
    T.marks.forEach((s, i) => g.add(gate(T, s, ['第二棒', '第三棒'][i], '#1b4fb8'), floor(T, s - 9, s, hand), floor(T, s, s + 0.35, check)));
    g.add(grid(T), gate(T, T.goal, '終點', '#c8182c'), floor(T, T.goal - 9, T.goal, zone('終點', '200,24,44', '#ffffff')), floor(T, T.goal, T.goal + 0.8, check)); return g;
  }
  window.RELAY = { decor };
})();

