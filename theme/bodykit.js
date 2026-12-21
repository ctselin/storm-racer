/* 車殼工具。遊戲和出圖共用。單位：遊戲單位（車長約 1.3）。車頭朝 +X，上是 +Y，左右是 Z。
   前輪中心 x=+.331、後輪 x=-.331，輪胎半徑 .115，輪胎左右佔 |z| .268–.370。 */
(function (root) {
  const T3 = root.THREE, BOX = { top: [-.75, .75, -.42, .42], side: [-.75, .75, 0, .56], front: [-.42, .42, 0, .56] };
  // paint：{ base, proj:'top'|'side'|'front', shapes:[[顏色, [[u,v]…]]…] }；top 的 v 是離中線距離（左右自動對稱），side 的 v 是高度
  const uvOf = (proj, x, y, z) => { const b = BOX[proj], [u, v] = proj === 'top' ? [x, z] : proj === 'side' ? [x, y] : [z, y]; return [(u - b[0]) / (b[1] - b[0]), (v - b[2]) / (b[3] - b[2])]; };
  /* 比例校正：車殼照真車比例畫好後，再一起縮短前後懸、壓低車頂、收窄車身，輪子才顯得大。輪子附近（|x|<.40、高度<.245）不變形。
     目標（軸距為 1）：車長約 1.6、車高約 .5、車寬約 1.0。底盤和輪子的對應數字在 theme/models.js 的 WZ。 */
  const FITZ = .846, soft = (d, k) => d <= 0 ? [0, 1] : [d / (1 + d / k), 1 / (1 + d / k) ** 2], fitX = x => { const s = Math.sign(x), [g, f] = soft(Math.abs(x) - .40, .40); return Math.abs(x) <= .40 ? [x, 1] : [s * (.40 + g), f]; }, fitY = y => { const [g, f] = soft(y - .245, .48); return y <= .245 ? [y, 1] : [.245 + g, f]; };
  function fit(g, tall) { g.userData.raw = g.attributes.position.clone(); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const [x, a] = fitX(p.getX(i)), [y, b] = tall && p.getY(i) > .245 ? [.245 + (p.getY(i) - .245) * tall, tall] : fitY(p.getY(i)); p.setXYZ(i, x, y, p.getZ(i) * FITZ); const u = n.getX(i) / a, v = n.getY(i) / b, w = n.getZ(i) / FITZ, l = Math.hypot(u, v, w) || 1; n.setXYZ(i, u / l, v / l, w / l); } }
  /* 貼紙字：回傳可以直接放進 paint.shapes 的多邊形，遊戲和出圖工具畫出來一樣。只有大寫英文、數字、減號、空白。
     text('07', { proj:'top', at:[x, z], h:字高, from:'front'|'rear', fill, line, edge, bold, slant, turn })
     單位千分之一；at 是字的中心。proj 'top'：from 是從車頭還是車尾看過來是正的。proj 'side'：at 是 [x, 高度]，左右兩側都會讀得通。 */
  const FONT = { A: '0,6 2,0 4,6|1,4 3,4', B: '0,0 0,6 3.4,6 4,5 4,3.8 3,3 0,3|3,3 3.8,2.2 3.8,.8 3.2,0 0,0', C: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5', D: '0,0 0,6 2.8,6 4,4.8 4,1.2 2.8,0 0,0', E: '4,0 0,0 0,6 4,6|0,3 3.2,3', F: '4,0 0,0 0,6|0,3 3.2,3', G: '4,1 3,0 1,0 0,1 0,5 1,6 4,6 4,3.2 2.2,3.2', H: '0,0 0,6|4,0 4,6|0,3 4,3', I: '0,0 0,6', J: '4,0 4,5 3,6 1,6 0,5', K: '0,0 0,6|4,0 0,3.4|1.2,2.6 4,6', L: '0,0 0,6 4,6', M: '0,6 0,0 2.5,3.6 5,0 5,6', N: '0,6 0,0 4,6 4,0', O: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0', P: '0,6 0,0 3.2,0 4,.8 4,2.6 3.2,3.4 0,3.4', Q: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0|2.4,4.2 4.4,6.6', R: '0,6 0,0 3.2,0 4,.8 4,2.4 3.2,3.2 0,3.2|2,3.2 4,6', S: '4,.8 3.2,0 .8,0 0,.8 0,2.2 .8,3 3.2,3 4,3.8 4,5.2 3.2,6 .8,6 0,5.2', T: '0,0 4,0|2,0 2,6', U: '0,0 0,5 1,6 3,6 4,5 4,0', V: '0,0 2,6 4,0', W: '0,0 1.2,6 2.5,2 3.8,6 5,0', X: '0,0 4,6|4,0 0,6', Y: '0,0 2,3 4,0|2,3 2,6', Z: '0,0 4,0 0,6 4,6', '0': '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0', '1': '.6,1.2 2,0 2,6', '2': '0,1 1,0 3,0 4,1 4,2.2 0,6 4,6', '3': '0,0 4,0 2,2.5 3.2,2.7 4,3.6 4,5 3,6 1,6 0,5.2', '4': '3,6 3,0 0,4.2 4.4,4.2', '5': '4,0 .4,0 .2,2.6 3,2.5 4,3.4 4,5 3,6 1,6 0,5.2', '6': '3.8,.6 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,3.6 3,2.7 0,2.9', '7': '0,0 4,0 1.6,6', '8': '1,0 3,0 3.8,.9 3.8,2 3,2.9 1,2.9 .2,2 .2,.9 1,0|1,2.9 0,3.8 0,5.1 1,6 3,6 4,5.1 4,3.8 3,2.9', '9': '.2,5.4 1,6 3,6 4,5 4,1 3,0 1,0 0,1 0,2.4 1,3.3 4,3.1', '-': '.6,3 3.4,3' };
  function text(str, o = {}) {
    const { proj = 'top', at = [0, 0], h = 60, from = 'front', fill = '#ffffff', line = null, edge = .55, bold = 1.15, slant = .18, gap = 1.5, turn = 0 } = o, u = h / 6, lines = []; let cur = 0;
    for (const ch of String(str).toUpperCase()) { if (ch === ' ') { cur += 3; continue; } const g = FONT[ch]; if (!g) throw new Error('貼紙字只支援大寫英文和數字：' + ch); const P = g.split('|').map(s => s.split(' ').map(q => q.split(',').map(Number))), w = Math.max(...P.flat().map(q => q[0])); for (const s of P) lines.push(s.map(([a, b]) => [a + cur, b])); cur += w + gap; }
    const W = cur - gap, put = (a, b) => { const X = (a - W / 2 + (3 - b) * slant) * u, Y = (3 - b) * u, c = Math.cos(turn), s = Math.sin(turn), r = X * c - Y * s, t = X * s + Y * c; return proj === 'side' ? [at[0] + r, at[1] + t] : proj === 'front' ? [at[0] - r, at[1] + t] : from === 'front' ? [at[0] - t, at[1] - r] : [at[0] + t, at[1] + r]; };
    const stroke = (c, k) => lines.flatMap(s => s.slice(1).map((b, i) => { const a = s[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[0] - a[0]) / d * k / 2, y = (b[1] - a[1]) / d * k / 2, e = .42; return [c, [[a[0] - x - y * e, a[1] - y + x * e], [a[0] - x * e - y, a[1] - y * e + x], [b[0] + x * e - y, b[1] + y * e + x], [b[0] + x - y * e, b[1] + y + x * e], [b[0] + x + y * e, b[1] + y - x * e], [b[0] + x * e + y, b[1] + y * e - x], [a[0] - x * e + y, a[1] - y * e - x], [a[0] - x + y * e, a[1] - y - x * e]].map(q => put(...q)), { one: true, cx: at[0] }]; }));
    return [...(line ? stroke(line, bold + edge * 2) : []), ...stroke(fill, bold)];
  }
  const key = (L, c) => c === 'c' ? L.color : c === 'r' ? L.stripe : c === 'b' ? L.accent : c;
  function kit(o) { // o：{ add, L, hi, far, y, paintMat(paint), plain(color, 選項) }
    const { add, hi, far, y } = o, n0 = hi ? 6 : far ? 1 : 3;
    const put = (g, m, shade = true) => { if (!g.attributes.normal) g.computeVertexNormals(); const p = g.attributes.position, proj = m.userData && m.userData.proj; if (proj) { const uv = []; for (let i = 0; i < p.count; i++) uv.push(...uvOf(proj, p.getX(i), p.getY(i), p.getZ(i)));
      if (proj === 'side') { let z = 0; for (let i = 0; i < p.count; i++) z += p.getZ(i); for (let i = 0; i < p.count; i++) uv[i * 2 + 1] = (Math.max(.002, Math.min(.998, uv[i * 2 + 1])) + (z < 0 ? 1 : 0)) / 2; } g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); } else if (!g.attributes.uv) g.setAttribute('uv', new T3.Float32BufferAttribute(new Float32Array(p.count * 2), 2)); if (o.fit) fit(g, o.tall); /* tall：車身高的車用固定比例縮放，不會越高壓得越扁 */ g.translate(0, y, 0); const e = new T3.Mesh(g, m); e.castShadow = e.receiveShadow = shade; add(e); return e; };
    /* 曲面：rows 由車頭到車尾，每列 [x, z1,h1, z2,h2, …]，單位是千分之一。縱向平滑、橫向保留折線。
       opt.side：1 或 -1（鏡射）；'both' 兩邊都做；0 表示列裡已經包含左右兩側。opt.thick 殼厚（千分之一）。opt.smooth 橫向也平滑。 */
    function loft(rows, m, opt = {}) {
      const { side = 'both', thick = 8, smooth = false } = opt; if (side === 'both') { loft(rows, m, { ...opt, side: 1 }); loft(rows, m, { ...opt, side: -1 }); return; }
      const sgn = side || 1, cub = (p, a, b, n, t) => { const l = (b - p) / 2, r = (n - a) / 2; return a + (b - a) * t * t * (3 - 2 * t) + t * (1 - t) * ((1 - t) * l - t * r); };
      if (smooth && !far) rows = rows.map(r => { const q = [r[0]], k = (r.length - 1) / 2, at = (j, d) => r[1 + 2 * Math.max(0, Math.min(k - 1, j)) + d]; for (let j = 0; j < k; j++) { q.push(at(j, 0), at(j, 1)); if (j < k - 1) for (const t of hi ? [.33, .67] : [.5]) q.push(...[0, 1].map(d => cub(at(j - 1, d), at(j, d), at(j + 1, d), at(j + 2, d), t))); } return q; });
      const k = (rows[0].length - 1) / 2, n = (rows.length - 1) * n0, p = [], ix = [];
      for (const r of rows) if (r.length !== rows[0].length) throw new Error('loft 每一列的點數要一樣');
      for (let i = 0; i <= n; i++) { const a = Math.min(rows.length - 2, Math.floor(i / n0)), t = i / n0 - a, r = rows[a].map((v, j) => cub(rows[Math.max(0, a - 1)][j], v, rows[a + 1][j], rows[Math.min(rows.length - 1, a + 2)][j], t)); r[0] = rows[a][0] + (rows[a + 1][0] - rows[a][0]) * t; for (let j = 0; j < k; j++) { p.push(r[0] / 1000, r[2 + 2 * j] / 1000, sgn * r[1 + 2 * j] / 1000); if (i && j) { const q = i * k + j; ix.push(q - k - 1, q - 1, q, q - k - 1, q, q - k); } } }
      if (sgn < 0) ix.reverse(); const surf = (v, f) => { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(v, 3)); g.setIndex(f); put(g, m); }; surf(p, ix);
      if (!thick || far) return; const e = [], f = [], bind = (a, b) => { const j = e.length / 3; for (const q of [a, b]) for (const d of [0, thick]) e.push(p[q * 3], p[q * 3 + 1] - d / 1000, p[q * 3 + 2]); f.push(j, j + 1, j + 2, j + 2, j + 1, j + 3); };
      for (let i = 0; i < n; i++) for (const j of [0, k - 1]) bind(i * k + j, i * k + k + j); for (let j = 1; j < k; j++) for (const a of [0, n * k]) bind(a + j - 1, a + j); surf(e, f);
    }
    // 側面輪廓擠出：pts [[x,h]…] 千分之一，z 中心、w 厚度；side 同上。做尾翼立板、支架、鰭片、犀牛角的骨架
    function blade(pts, z, w, m, side = 'both') { for (const s of side === 'both' ? [1, -1] : [side || 1]) { const g = new T3.ExtrudeGeometry(new T3.Shape(pts.map(([a, b]) => new T3.Vector2(a / 1000, b / 1000))), { depth: w / 1000, bevelEnabled: hi, bevelSize: .0015, bevelThickness: .0015, bevelSegments: 1 }); g.translate(0, 0, (s * z - w / 2) / 1000); put(g, m); } }
    // 俯視輪廓擠出：pts [[x,z]…]，h 底面高、t 厚度
    function plate(pts, h, t, m, side = 'both') { for (const s of side === 'both' ? [1, -1] : [side || 1]) { const g = new T3.ExtrudeGeometry(new T3.Shape(pts.map(([a, b]) => new T3.Vector2(a / 1000, -s * b / 1000))), { depth: t / 1000, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, h / 1000, 0); put(g, m); } }
    // 尾翼片：stations [[z, x 前緣, x 後緣, 高度, 後緣抬高]…] 由左到右（或只給一側加 side:'both'），t 厚度
    function foil(stations, t, m, side = 0) {
      for (const s of side === 'both' ? [1, -1] : [side || 1]) { const M = far ? 3 : 8, p = [], ix = [], k = M * 2; for (const [z, a, b, h, up = 0] of stations) for (let j = 0; j < k; j++) { const v = j < M ? j / M : 2 - j / M, top = j > 0 && j < M, c = Math.sin(Math.PI * Math.pow(v, .7)) * t * (top ? .75 : j === 0 || j === M ? 0 : -.35); p.push((a + (b - a) * v) / 1000, (h + up * v + c) / 1000, s * z / 1000); }
        for (let i = 1; i < stations.length; i++) for (let j = 0; j < k; j++) { const a = (i - 1) * k + j, b = (i - 1) * k + (j + 1) % k; ix.push(a, b, a + k, b, b + k, a + k); } for (const e of [0, (stations.length - 1) * k]) for (let j = 1; j < k - 1; j++) ix.push(e, e + j, e + j + 1); const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setIndex(ix); put(g, m); }
    }
    // 圓錐鏈：沿 pts [[x,h,z,半徑]…] 做出彎曲的角或管子
    function horn(pts, m, n = hi ? 14 : far ? 5 : 8) { const p = [], ix = []; pts.forEach(([x, h, z, r], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let j = 0; j < n; j++) { const q = j / n * 2 * Math.PI, u = Math.cos(q) * r, w = Math.sin(q) * r; p.push((x - Math.sin(d) * u) / 1000, (h + Math.cos(d) * u) / 1000, (z + w) / 1000); if (i) { const c = i * n + j, e = i * n + (j + 1) % n; ix.push(c - n, e - n, c, e - n, e, c); } } }); const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setIndex(ix); put(g, m); }
    const box = (w, h, d, m, x, yy, z, rz = 0) => { const g = new T3.BoxGeometry(w / 1000, h / 1000, d / 1000); g.rotateZ(rz); g.translate(x / 1000, yy / 1000, z / 1000); return put(g, m); };
    const rivet = (x, h, z, r, m) => { if (far) return; for (const s of z ? [1, -1] : [1]) { const g = new T3.SphereGeometry(r / 1000, hi ? 10 : 6, hi ? 6 : 4); g.translate(x / 1000, h / 1000, s * z / 1000); put(g, m); } };
    return { T3, hi, far, text, L: o.L, loft, blade, plate, foil, horn, box, rivet, put: (g, m) => put(g, m), paint: p => o.paintMat({ base: 'c', proj: 'top', shapes: [], ...p }), plain: (c, q) => o.plain(key(o.L, c), q, 'crb'.includes(c) ? c : null), glass: o.glass, dark: o.dark, steel: o.steel };
  }
  // 遊戲裡把 paint 畫成貼圖；出圖工具改用逐點判斷，兩邊結果一樣
  function drawPaint(ctx, w, h, P, L) {
    const b = BOX[P.proj], two = P.proj === 'side', H = two ? h / 2 : h, X = u => (u / 1000 - b[0]) / (b[1] - b[0]) * w, Y = v => H - (v / 1000 - b[2]) / (b[3] - b[2]) * H;
    for (const half of two ? [1, -1] : [1]) { ctx.save(); ctx.beginPath(); ctx.rect(0, two && half === 1 ? H : 0, w, H); ctx.clip(); if (two && half === 1) ctx.translate(0, H); ctx.fillStyle = key(L, P.base); ctx.fillRect(0, 0, w, H);
      for (const [c, pts, o = {}] of P.shapes) for (const s of two || o.one ? [1] : [1, -1]) { ctx.beginPath(); pts.forEach(([u, v], i) => { const q = P.proj === 'top' ? [u, s * v] : P.proj === 'front' ? [s * u, v] : [o.one && half < 0 ? 2 * o.cx - u : u, v]; ctx[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1])); }); ctx.closePath(); ctx.fillStyle = key(L, c); ctx.fill(); }
      ctx.restore(); }
  }
  root.CARKIT = { kit, FITZ, fit, drawPaint, key, BOX, bodies: root.CARKIT ? root.CARKIT.bodies : {} };
})(typeof window === 'undefined' ? globalThis : window);
