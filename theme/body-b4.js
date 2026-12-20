/* 銀燕 SWALLOW 24 —— 陰冷的對手車。
   造型：細長的鳥身（低壓尖喙、深色背脊、窄座艙、中段收細）＋四片刀羽輪拱，俯視是一個銳利的 X：
   前兩片前掠，像舉起的鐮刀，尖端超過車鼻；後兩片後掠上揚。刀羽和鳥身之間留 V 形深色空隙，各用一根細骨架斜撐。
   鏤空背鰭撐起 V 形燕尾刀翼（翼尖下垂的小鰭）。
   三色：'c' 冷銀白車身、'r' 墨紫灰（背脊、面罩、背鰭、骨架、刀羽圖案、腰線以下）、'b' 冰青（眼縫、刃口、羽尖的冷光）。 */
CARKIT.bodies.b4 = {
  name: '銀燕', stock: ['#d3d8e0', '#262a3c', '#63e6f2'], rim: '#262a3c',
  build(k) {
    const T = k.T3, lvl = (hi, mid, lo) => k.hi ? hi : k.far ? lo : mid;
    const mix = (a, b, t) => a + (b - a) * t;

    /* ---------- 工具 ---------- */
    // 自然三次樣條（C2）：rows 每列第一格是節點位置（通常是 x），其餘數字一起內插。n 是每段細分數。
    function rail(rows, n) {
      const m = rows.length, K = rows[0].length, u = rows.map(r => r[0]), h = [];
      for (let i = 0; i < m - 1; i++) h.push(u[i + 1] - u[i]);
      const M = Array.from({ length: m }, () => new Array(K).fill(0));
      for (let d = 1; d < K; d++) {
        const a = [], b = [], c = [], r = [];
        for (let i = 1; i < m - 1; i++) { a.push(h[i - 1]); b.push(2 * (h[i - 1] + h[i])); c.push(h[i]);
          r.push(6 * ((rows[i + 1][d] - rows[i][d]) / h[i] - (rows[i][d] - rows[i - 1][d]) / h[i - 1])); }
        for (let i = 1; i < b.length; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; r[i] -= w * r[i - 1]; }
        for (let i = b.length - 1; i >= 0; i--) { const nx = i + 2 < m - 1 ? M[i + 2][d] : 0; M[i + 1][d] = (r[i] - c[i] * nx) / b[i]; }
      }
      const out = [];
      for (let i = 0; i < m - 1; i++) for (let s = 0; s < n; s++) {
        const t = s / n, a = 1 - t, row = [u[i] + h[i] * t];
        for (let d = 1; d < K; d++) row.push(a * rows[i][d] + t * rows[i + 1][d] + ((a * a * a - a) * M[i][d] + (t * t * t - t) * M[i + 1][d]) * h[i] * h[i] / 6);
        out.push(row);
      }
      out.push(rows[m - 1].slice()); return out;
    }
    const grid = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
    function normals(G, center) {
      const R = G.length, W = G[0].length, d = (a, b) => new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const N = G.map((line, i) => line.map((p, j) => {
        const u = d(G[Math.max(0, i - 1)][j], G[Math.min(R - 1, i + 1)][j]), v = d(line[Math.max(0, j - 1)], line[Math.min(W - 1, j + 1)]);
        if (center && !j) v.set(0, 0, 1);
        const n = u.cross(v); return n.length() > 1e-4 ? n.normalize() : null;
      }));
      for (let pass = 0; pass < R + W; pass++) { let miss = 0; for (let i = 0; i < R; i++) for (let j = 0; j < W; j++) if (!N[i][j]) {
        const c = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].map(([a, b]) => N[a] && N[a][b]).find(Boolean);
        if (c) N[i][j] = c.clone(); else miss++; } if (!miss) break; }
      return N.map(r => r.map(n => n || new T.Vector3(0, 1, 0)));
    }
    // 曲面：G[i][j] = [x, y, z]（千分之一）。out 是「外面」的大概方向，自動決定正反面。
    function skin(G, mat, o = {}) {
      const { out = [0, 1, 0], both = true, center = false } = o, N = o.N || normals(G, center), W = G[0].length;
      let s = 0; for (const r of N) for (const n of r) s += n.x * out[0] + n.y * out[1] + n.z * out[2];
      const f = s < 0 ? -1 : 1;
      for (const side of both ? [1, -1] : [1]) {
        const pos = [], ns = [], ix = [];
        G.forEach((line, i) => line.forEach(([x, y, z], j) => {
          pos.push(x * .001, y * .001, side * z * .001); const n = N[i][j]; ns.push(f * n.x, f * n.y, f * side * n.z);
          if (i && j) { const q = i * W + j; ix.push(q - W - 1, q - 1, q - W, q - W, q - 1, q); }
        }));
        if (f * side < 0) ix.reverse();
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(ns, 3)); g.setIndex(ix); k.put(g, mat);
      }
      return { N, f };
    }
    // 有厚度的板片：頂面 G，沿法線往內推 t 做底面，四邊封起來。rim：[i 頭, i 尾, j 頭, j 尾] 的材質（null 不封）。
    function slab(G, t, top, bottom, rim, o = {}) {
      const { N, f } = skin(G, top, o), R = G.length, W = G[0].length;
      const B = G.map((l, i) => l.map((p, j) => { const n = N[i][j], d = typeof t === 'function' ? t(i) : t; return [p[0] - f * n.x * d, p[1] - f * n.y * d, p[2] - f * n.z * d]; }));
      const out = o.out || [0, 1, 0];
      if (!k.far) skin(B, bottom, { ...o, N, out: out.map(v => -v) });
      const cen = [0, 1, 2].map(d => { let s = 0; for (const l of G) for (const p of l) s += p[d]; return s / R / W; });
      const edges = [[G[0], B[0]], [G[R - 1], B[R - 1]], [G.map(l => l[0]), B.map(l => l[0])], [G.map(l => l[W - 1]), B.map(l => l[W - 1])]];
      edges.forEach(([a, b], e) => { if (!rim[e] || (k.far && e < 2)) return; const span = Math.hypot(...[0, 1, 2].map(d => a[a.length - 1][d] - a[0][d])); if (span < 2) return;
        const mid = a[a.length >> 1]; skin([a, b], rim[e], { both: o.both, out: [0, 1, 2].map(d => mid[d] - cen[d]) }); });
      return B;
    }

    /* ---------- 材質（共 12 個） ---------- */
    const body = k.plain('c'), ink = k.plain('r'), glow = k.plain('b'), trim = k.plain('#2b2f38');
    const black = '#0d0f14', paper = '#ffffff';

    /* ---------- 貼紙 ---------- */
    const L2 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
    const quad = (a, c, b, n = 10) => grid(n, t => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
    // 模切邊：往外等距推出，尖角截平
    function grow(p, d) {
      const n = p.length, area = p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % n]; return a + x * v - y * u; }, 0), sg = Math.sign(area) || 1;
      const nm = p.map(([x, y], i) => { const [u, v] = p[(i + 1) % n], l = Math.hypot(u - x, v - y) || 1; return [sg * (v - y) / l, -sg * (u - x) / l]; });
      return p.flatMap(([x, y], i) => { const [a, b] = nm[(i + n - 1) % n], [u, v] = nm[i], m = 1 + a * u + b * v; return m < .45 ? [[x + a * d, y + b * d], [x + u * d, y + v * d]] : [[x + (a + u) * d / m, y + (b + v) * d / m]]; });
    }
    const decal = (c, p, t = 3) => [[paper, grow(p, 2 * t)], [black, grow(p, t)], [c, p]];
    // 刀羽：底邊 A–B，尖端朝 apex，兩刃微凹
    function dagger(apex, A, B, reach) { const M = L2(A, B, .5), tip = L2(M, apex, reach), C = L2(M, tip, .5);
      return [...quad(A, L2(L2(A, tip, .5), C, .4), tip), ...quad(tip, L2(L2(B, tip, .5), C, .4), B).slice(1)]; }
    const ring = (x, z, r, n = 14) => grid(n, t => [x + r * Math.cos(2 * Math.PI * t), z + r * Math.sin(2 * Math.PI * t)]).slice(0, -1);
    const swallow = (x, z, a, sc) => [[24, 0], [11, 7], [-6, 26], [-36, 46], [-19, 22], [-11, 8], [-30, 6], [-74, 16], [-34, 0], [-74, -16], [-30, -6], [-11, -8], [-19, -22], [-36, -46], [-6, -26], [11, -7]].map(([u, v]) => [x + sc * (u * Math.cos(a) - v * Math.sin(a)), z + sc * (u * Math.sin(a) + v * Math.cos(a))]);
    const bolt = (x, z) => [[paper, ring(x, z, 8)], [black, ring(x, z, 6)], [paper, ring(x, z, 3.6)], [black, [[x - 3, z - .9], [x + 3, z - .9], [x + 3, z + .9], [x - 3, z + .9]]]];
    const bar = (x, z) => [[x, z], [x - 7, z + 4], [x + 5, z + 24], [x + 12, z + 20]];
    const T1 = [700, 266], P = s => L2([212, 364], [60, 214], s);        // 前刀羽：羽尖朝前
    const T2 = [-632, 272], Q = s => L2([-262, 374], [-70, 100], s);     // 後刀羽：羽尖朝後
    const sideText = (str, x, z, h, o = {}) => [1, -1].flatMap(sg => k.text(str, { at: [x, sg * z], from: 'rear', turn: sg * Math.PI / 2, h, fill: paper, line: black, bold: 1.3, edge: .5, slant: .28, ...o }));
    // 眼睛：中線從內前到外後，往內下斜；半寬兩頭收尖。p 指向眼的上緣（靠背脊那一側）
    const sstep = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
    const eyeA = [626, 12], eyeB = [492, 76], eyeL = Math.hypot(eyeB[0] - eyeA[0], eyeB[1] - eyeA[1]), eyeP = [-(eyeB[1] - eyeA[1]) / eyeL, -(eyeA[0] - eyeB[0]) / eyeL];
    const eyeH = t => 1.5 + 12.5 * Math.sin(Math.PI * Math.min(1, t * .82 + .03)) ** .8, eyeAt = (t, d) => { const c = L2(eyeA, eyeB, t); return [c[0] + eyeP[0] * d, c[1] + eyeP[1] * d]; };
    const eyeT = grid(10, t => t);
    const topPaint = k.paint({ proj: 'top', shapes: [
      // 鼻尖的深色面罩：瞇起的眼陷在裡面，往後收成背脊，中間放車號
      ...decal('r', [[668, -2], [640, 22], [600, 46], [556, 68], [500, 82], [452, 80], [392, 34], [372, 21], [331, 21], [266, 31], [262, -2]], 2.5),
      ...k.text('24', { at: [426, 0], from: 'front', h: 58, fill: paper, line: black, bold: 1.2, edge: .42, gap: 2.5, slant: .2 }),
      [black, [...eyeT.map(t => eyeAt(t, -eyeH(t) - 4)), ...eyeT.slice().reverse().map(t => eyeAt(t, eyeH(t) + 9))]],
      // 前刀羽：內側刃口發冷光；三支墨色刀羽從後緣指向尖端
      ...decal('b', [[692, 259], [300, 186], [236, 151], [276, 204], [331, 213], [400, 226], [470, 239], [540, 250], [600, 257], [650, 262], [692, 265]], 2),
      ...decal('r', dagger(T1, P(-.14), P(.17), .9)),
      ...decal('b', dagger(T1, P(.28), P(.39), .74), 2.5),
      ...decal('r', dagger(T1, P(.47), P(.7), .52)),
      ...sideText('SWALLOW', 292, 236, 27),
      // 小標記：翼根的燕子徽、鎖點框、斜紋
      ...decal('r', swallow(132, 152, .2, 1.15), 2),
      ...bolt(36, 126), ...bolt(-196, 118),
      // 後刀羽：內緣一道冷光；三支刀羽從前緣指向尾尖；內側三道霜線從尾尖往前散開
      ...decal('b', [[-306, 70], [-612, 266], [-604, 280], [-470, 198], [-380, 141]], 2),
      ...decal('r', dagger(T2, Q(-.14), Q(.17), .9)),
      ...decal('b', dagger(T2, Q(.28), Q(.39), .74), 2.5),
      ...decal('r', dagger(T2, Q(.47), Q(.7), .52)),
      ...[[[-328, 112], [-330, 122], .93], [[-336, 146], [-338, 157], .8], [[-350, 181], [-352, 191], .66]].flatMap(([a, b, r]) => decal('r', dagger([-544, 238], a, b, r), 1.4)),
      // 翼根分件線
      [black, [[150, 127], [-40, 117], [-40, 119.5], [150, 129.5]]], [black, [[-90, 111], [-290, 91], [-290, 93.5], [-90, 113.5]]]
    ] });
    const waist = [[620, 118], [300, 134], [0, 162], [-300, 208], [-570, 262]];
    const sidePaint = k.paint({ proj: 'side', shapes: [
      ...decal('r', [...waist, [-600, 90], [640, 90]], 2.5),
      ['b', [[260, 130], [0, 153], [-300, 199], [-520, 242], [-300, 193], [0, 147]]]
    ] });
    const podPaint = k.paint({ proj: 'side', base: 'r', shapes: k.text('24', { proj: 'side', at: [-55, 142], h: 34, fill: paper, line: black, bold: 1.35, edge: .5, gap: 2.3, slant: .2 }) });
    // 燕尾刀翼：z、前緣 x、後緣 x、高度
    const WG = [[0, -270, -432, 444], [40, -280, -438, 449], [90, -310, -468, 455], [150, -366, -530, 460], [210, -440, -600, 460], [265, -530, -660, 454], [305, -620, -702, 446], [330, -698, -708, 438]], WL = WG;
    const wingPaint = k.paint({ proj: 'top', shapes: [
      ...decal('r', [[-262, -2], ...WL.map(([z, a]) => [a + 14, z + 4]), [-716, 340], [-645, 305], [-572, 265], [-494, 210], [-425, 150], [-392, 94], [-452, 54], [-452, -2]], 2.5),
      ...decal('b', [[-402, 100], [-433, 150], [-502, 210], [-580, 265], [-656, 308], [-722, 344], [-700, 312], [-606, 265], [-528, 210], [-459, 150], [-428, 100]], 2),
      ...[0, 1, 2].flatMap(i => [[paper, grow(bar(-490 - 19 * i, 128 + 16 * i), 2)], [black, bar(-490 - 19 * i, 128 + 16 * i)]]),
      ...k.text('24', { at: [-352, 0], from: 'rear', h: 70, fill: paper, line: black, bold: 1.5, edge: .5, gap: 2.2, slant: .2 })
    ] });

    /* ---------- 鳥身 ---------- */
    // x、背脊頂高、背脊（座艙）半寬、背脊邊高、稜線半寬、稜線高、底緣高
    const FUS = [
      [ 664, 152,  1, 152,   2, 151, 149],
      [ 630, 163,  6, 161,  36, 157, 148],
      [ 580, 176, 10, 173,  64, 165, 147],
      [ 500, 196, 14, 192,  86, 178, 146],
      [ 410, 216, 17, 211,  96, 190, 141],
      [ 331, 236, 20, 229, 100, 200, 134],
      [ 270, 254, 30, 240, 104, 207, 128],
      [ 200, 292, 60, 250, 112, 214, 126],
      [ 110, 328, 82, 256, 122, 218, 126],
      [  20, 344, 86, 260, 122, 222, 126],
      [ -70, 340, 74, 262, 110, 226, 126],
      [-160, 322, 50, 264,  92, 232, 128],
      [-240, 300, 26, 268,  82, 238, 132],
      [-331, 286, 16, 272,  84, 246, 140],
      [-420, 280, 13, 272,  76, 252, 150],
      [-500, 276, 10, 270,  52, 256, 165],
      [-560, 270,  3, 268,  12, 262, 200]
    ], fus = rail(FUS, lvl(8, 4, 1));
    const nA = lvl(12, 7, 3), nS = lvl(7, 4, 2), nF = lvl(3, 2, 1);
    const dome = fus.map(([x, top, zs, ys]) => grid(nA, t => [x, ys + (top - ys) * (1 - t ** 1.7), zs * t]));
    const shoulder = fus.map(([x, , zs, ys, w, yc]) => grid(nS, t => [x, mix(ys, yc, t) + 3 * 4 * t * (1 - t) * Math.min(1, (w - zs) / 40), mix(zs, w, t)]));
    const flank = fus.map(([x, , , , w, yc, yb]) => grid(nF, t => [x, mix(yc, yb, t), w * (1 - .42 * t) + .06 * w * 4 * t * (1 - t)]));
    const seg = fus.length - 1, rowAt = x => { let b = 0; fus.forEach((r, i) => { if (Math.abs(r[0] - x) < Math.abs(fus[b][0] - x)) b = i; }); return b; };
    const c0 = rowAt(270), c1 = rowAt(-240), domeN = normals(dome, true), cut = (A, a, b) => A.slice(a, b + 1);
    skin(cut(dome, 0, c0), topPaint, { N: cut(domeN, 0, c0) });
    skin(cut(dome, c0, c1), k.glass, { N: cut(domeN, c0, c1) });
    skin(cut(dome, c1, seg), ink, { N: cut(domeN, c1, seg) });
    skin(shoulder, topPaint);
    skin(cut(fus, c0, c1).map(([x, , zs, ys]) => [[x, ys - 5, 0], [x, ys - 5, zs]]), k.dark);
    if (!k.far) { // 座艙內裝：座椅、頭枕、儀表罩
      k.box(70, 46, 62, trim, -20, 278, 0, .25); k.box(34, 30, 44, k.dark, -52, 312, 0, .2); k.box(50, 16, 70, trim, 160, 262, 0, -.3);
    }
    skin(flank, sidePaint, { out: [0, 0, 1] });
    skin(flank.map(l => [[l[nF][0], l[nF][1], 0], l[nF]]), k.dark, { out: [0, -1, 0] }); // 封底

    { // 立體的眼：冰青亮面略凸，上緣壓一片深色眼瞼，眼尾往外上挑
      const FC = curve(FUS), surfY = (x, z) => { const [, top, zs, ys, w, yc] = FC(x); z = Math.abs(z); if (z < zs) return ys + (top - ys) * (1 - (z / zs) ** 1.7); const t = Math.min(1, (z - zs) / (w - zs)); return mix(ys, yc, t) + 12 * t * (1 - t) * Math.min(1, (w - zs) / 40); };
      const ts = grid(lvl(10, 6, 3), t => t), at = (t, d, up) => { const [x, z] = eyeAt(t, d); return [x, surfY(x, z) + up, z]; };
      slab(ts.map(t => [at(t, -eyeH(t), 3), at(t, 0, 5.5), at(t, eyeH(t), 3)]), 5, glow, k.dark, [k.dark, k.dark, k.dark, k.dark]);
      slab(ts.map(t => [at(t, eyeH(t) * .15, 9.5), at(t, eyeH(t) * .6 + 3, 8), at(t, eyeH(t) + 9, 1.5)]), 6, ink, k.dark, [ink, ink, ink, ink]);
    }
    { // 側箱：低而窄，從前刀羽根接到後刀羽根；上緣一道冷光，外側直立面放車號
      const pod = rail([[200, 106, 168], [130, 138, 175], [40, 158, 178], [-60, 166, 179], [-160, 158, 181], [-240, 132, 183], [-300, 92, 185]], lvl(6, 3, 1));
      skin(pod.map(([x, zo, yt]) => [[x, yt, 56], [x, yt, zo - 9]]), ink);
      skin(pod.map(([x, zo, yt]) => [[x, yt, zo - 9], [x, yt - 8, zo]]), glow, { out: [0, 1, 1] });
      skin(pod.map(([x, zo, yt]) => [[x, yt - 8, zo], [x, 114, zo]]), podPaint, { out: [0, 0, 1] });
    }

    /* ---------- 刀羽（輪拱） ---------- */
    // 每片刀羽是一張平滑的高度場（刀背線兩側各一個斜面），再用銳利的平面輪廓切出來，所以反光順、邊緣利。
    const poly = pts => x => { const p = pts[0][0] > pts[1][0] ? pts : pts.slice().reverse(); if (x >= p[0][0]) return p[0][1];
      for (let i = 1; i < p.length; i++) if (x >= p[i][0]) return mix(p[i][1], p[i - 1][1], (x - p[i][0]) / (p[i - 1][0] - p[i][0])); return p[p.length - 1][1]; };
    function curve(rows) { const d = rail(rows, 8); return x => { let a = 0, b = d.length - 1; if (d[0][0] > d[b][0]) { while (b - a > 1) { const m = (a + b) >> 1; if (d[m][0] >= x) a = m; else b = m; } } else { while (b - a > 1) { const m = (a + b) >> 1; if (d[m][0] <= x) a = m; else b = m; } }
      const t = Math.max(0, Math.min(1, (x - d[a][0]) / (d[b][0] - d[a][0] || 1))); return d[a].map((v, q) => mix(v, d[b][q], t)); }; }
    function feather({ zi, zo, ctl, kin = .55, kout = .14, cvx = 1.5, t = 8, wrap = null }) {
      const ZI = poly(zi), ZO = poly(zo), C = curve(ctl), step = lvl(9, 17, 80), marks = [...new Set([...zi, ...zo].map(p => p[0]))].sort((a, b) => b - a), xs = [];
      for (let q = 1; q < marks.length; q++) { const n = Math.ceil((marks[q - 1] - marks[q]) / step); for (let e = 0; e < n; e++) xs.push(mix(marks[q - 1], marks[q], e / n)); } xs.push(marks[marks.length - 1]);
      const ZR = x => Math.max(ZI(x), Math.min(ZO(x), C(x)[1])), YR = x => C(x)[2];
      const Hin = (x, z) => YR(x) - kin * (C(x)[1] - z), H0 = (x, z) => { const d = z - C(x)[1]; return YR(x) - kout * d - cvx * d * d / 1e4; };
      // wrap：外側往下收，貼著輪胎的圓弧（離輪心 137 以上），像包住輪子
      const drop = x => { if (wrap === null) return 0; const dx = x - wrap, raw = H0(x, ZO(x)) - (124 + Math.sqrt(Math.max(0, 137 * 137 - dx * dx))); return raw > 0 ? 46 * (1 - Math.exp(-raw / 46)) * sstep((x - 150) / 60) * (1 - sstep((x - 510) / 140)) : 0; };
      const Hout = (x, z) => { const zr = C(x)[1], span = ZO(x) - zr; return H0(x, z) - (span > 4 ? drop(x) * sstep(((z - zr) / span - .25) / .75) : 0); };
      const make = (A, B, H, n) => { const G = xs.map(x => grid(n, v => { const z = mix(A(x), B(x), v); return [x, H(x, z), z]; }));
        return [G, G.map(l => l.map(([x, , z]) => new T.Vector3(-(H(x + 1, z) - H(x - 1, z)) / 2, 1, -(H(x, z + 1) - H(x, z - 1)) / 2).normalize()))]; };
      const [G1, N1] = make(ZI, ZR, Hin, lvl(3, 2, 1)), [G2, N2] = make(ZR, ZO, Hout, lvl(10, 6, 2));
      slab(G1, t, topPaint, ink, [body, body, glow, null], { N: N1 }); slab(G2, t, topPaint, ink, [body, body, null, body], { N: N2 });
    }
    feather({ // 前刀羽：前掠，尖端超過車鼻
      zi: [[684, 262], [300, 190], [140, 104], [-60, 96]],
      zo: [[684, 268], [650, 282], [600, 298], [540, 322], [470, 354], [410, 372], [331, 377], [250, 374], [212, 364], [60, 214], [-60, 100]],
      wrap: 331,
      ctl: [[684, 265, 148], [650, 265, 167], [600, 260, 193], [540, 253, 222], [470, 242, 252], [400, 229, 277], [331, 216, 291], [260, 207, 296], [200, 204, 290], [140, 190, 272], [60, 160, 244], [-60, 100, 228]]
    });
    feather({ // 後刀羽：後掠，尾端上揚
      zi: [[-70, 96], [-300, 70], [-606, 268]],
      zo: [[-70, 100], [-262, 374], [-400, 376], [-470, 358], [-540, 322], [-606, 274]],
      ctl: [[-70, 98, 232], [-150, 150, 250], [-262, 200, 282], [-331, 208, 296], [-400, 214, 308], [-470, 226, 318], [-540, 246, 328], [-606, 271, 338]]
    });
    // 細骨架：斜撐住長刀羽。a 是鳥身端前後兩點，b 是刀羽端前後兩點。
    function bone(a0, a1, b0, b1) { const n = lvl(4, 2, 1), G = [[a0, b0], [a1, b1]].map(([p, q]) => grid(n, v => [mix(p[0], q[0], v), mix(p[1], q[1], v), mix(p[2], q[2], v)])); slab(G, 8, ink, ink, [ink, ink, null, null]); }
    bone([452, 188, 76], [424, 192, 82], [500, 232, 238], [476, 242, 236]);
    k.rivet(438, 196, 80, 5, k.steel); k.rivet(-444, 262, 63, 5, k.steel);
    bone([-432, 256, 66], [-456, 258, 58], [-478, 293, 192], [-498, 297, 204]);

    /* ---------- 背鰭與燕尾刀翼 ---------- */
    { // 背鰭：中間鏤空，只留骨架
      const V = p => p.map(([a, b]) => new T.Vector2(a / 1000, b / 1000)), sh = new T.Shape(V([[-90, 330], [-288, 438], [-440, 452], [-466, 444], [-440, 372], [-466, 304], [-548, 268], [-420, 272], [-240, 292], [-130, 316]]));
      if (!k.far) sh.holes.push(new T.Path(V([[-268, 398], [-330, 316], [-412, 328], [-404, 424]])));
      const g = new T.ExtrudeGeometry(sh, { depth: .01, bevelEnabled: false }); g.translate(0, 0, -.005); k.put(g, ink);
    }
    // z、前緣 x、後緣 x、高度
    const wg = rail(WG, lvl(8, 4, 1));
    const nC = lvl(10, 6, 3);
    const wing = wg.map(([z, a, b, h]) => grid(nC, v => [mix(Math.max(a, b + 3), b, v), h + (9 * Math.sin(Math.PI * v) + 10 * v * v) * Math.min(1, Math.max(0, a - b) / 140), z]));
    k.blade([[-632, 450], [-708, 441], [-716, 398], [-694, 414]], 322, 8, ink);
    slab(wing, i => Math.max(2.5, Math.min(10, (wg[i][1] - wg[i][2]) * .3)), wingPaint, ink, [null, body, glow, body], { center: false });
  }
};
