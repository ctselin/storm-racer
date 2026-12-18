/* 07 系列車殼。輪廓、開孔、貼紙位置描自首頁同系列的俯視圖 studio07/garage-07.png，
   所以座標直接用那張圖的像素（px 往車尾、py 往右側），最後才換成模型尺寸。
   車殼是一整片薄殼：高度由剖面決定，邊緣往下折出厚度，開孔是真的洞。 */
(function () {
  const T3 = THREE, KX = .001371, KZ = .00151, RIM = .02;
  const axis = px => Math.max(467, 495 - (px - 290) * .062); // 原圖車身略斜，這是它的中線
  const X = px => .331 - (px - 457) * KX, Z = o => -o * KZ;

  const OUT = [[288, 470], [288, 496], [303, 506], [335, 520], [358, 531], [368, 534], [363, 560], [359, 584], [340, 592], [320, 599], [315, 622], [311, 648], [319, 649], [345, 637], [370, 628], [395, 627], [415, 635], [427, 648], [431, 662], [470, 664], [520, 668], [560, 678], [580, 682], [598, 676], [615, 660], [624, 653], [650, 657], [690, 659], [750, 668], [800, 682], [812, 679], [832, 660], [845, 641], [870, 631], [905, 623], [960, 611], [990, 600], [1012, 592], [1050, 587], [1049, 574], [1042, 561], [1028, 555], [1000, 550], [950, 541], [957, 506], [1000, 499], [1030, 494], [1030, 440]];
  const HOLES = {
    A: [[386, 546], [398, 552], [408, 566], [404, 577], [384, 584], [377, 583]],
    B: [[483, 548], [498, 549], [508, 552], [520, 562], [531, 577], [515, 578], [500, 572], [487, 565]],
    C: [[539, 556], [557, 558], [584, 567], [578, 573], [562, 580], [555, 572]],
    D: [[587, 590], [605, 581], [625, 580], [640, 586], [652, 600], [658, 620], [655, 635], [648, 641], [632, 643], [629, 626], [615, 612], [600, 603]],
    E: [[731, 603], [745, 600], [762, 606], [766, 622], [759, 642], [748, 651], [722, 651], [731, 635], [734, 618]],
    F: [[803, 553], [825, 544], [850, 543], [868, 552], [881, 564], [878, 572], [865, 575], [850, 577], [830, 573], [815, 566]]
  };
  // 車身剖面：[縱向位置, [[橫向位置, 高度], …]]。高度以輪胎半徑 0.138 為準
  const SECTIONS = [
    [290, [[495, .112], [505, .105], [560, .1], [600, .105], [650, .1], [690, .09]]],
    [330, [[492, .137], [505, .128], [518, .113], [560, .1], [596, .14], [612, .158], [650, .128], [690, .11]]],
    [380, [[489, .168], [508, .155], [530, .128], [560, .115], [588, .19], [605, .25], [630, .236], [690, .21]]],
    [430, [[487, .193], [512, .179], [535, .143], [560, .13], [585, .22], [603, .304], [632, .303], [662, .287], [690, .27]]],
    [480, [[484, .217], [515, .201], [540, .158], [565, .148], [588, .23], [607, .321], [632, .318], [666, .298], [690, .28]]],
    [540, [[479, .243], [520, .226], [545, .182], [570, .167], [594, .232], [616, .306], [640, .3], [676, .272], [690, .26]]],
    [600, [[474, .26], [530, .25], [552, .208], [575, .182], [600, .205], [624, .255], [645, .245], [676, .21], [690, .2]]],
    [650, [[470, .27], [540, .265], [562, .222], [580, .213], [605, .204], [630, .18], [655, .128], [690, .1]]],
    [700, [[467, .28], [548, .275], [566, .238], [590, .241], [618, .232], [645, .19], [660, .128], [690, .1]]],
    [760, [[467, .285], [548, .28], [566, .245], [592, .252], [620, .238], [645, .2], [664, .146], [690, .12]]],
    [820, [[467, .29], [535, .285], [558, .248], [582, .276], [603, .286], [640, .236], [672, .17], [690, .15]]],
    [880, [[467, .297], [500, .29], [535, .252], [558, .262], [588, .311], [606, .294], [640, .23], [690, .2]]],
    [950, [[467, .296], [488, .282], [512, .232], [545, .24], [574, .31], [596, .288], [615, .258], [690, .22]]],
    [1040, [[467, .262], [486, .25], [512, .2], [553, .232], [574, .27], [588, .25], [690, .2]]]
  ];
  // 座艙罩：[縱向位置, 半寬, 隆起]
  const GLASS = [[521, 1, 0], [540, 13, .012], [560, 24, .024], [590, 41, .044], [620, 58, .064], [650, 71, .08], [690, 79, .094], [740, 80, .098], [780, 77, .092], [810, 68, .08], [840, 55, .062], [870, 41, .04], [892, 30, .02], [908, 12, .004], [912, 1, 0]];

  const cub = (a, b, p, n, t) => a + (b - a) * t + .5 * t * (1 - t) * ((2 * a - b - p) * (1 - t) + (2 * b - a - n) * t);
  function row(list, v, soft) { // 一條折線上的值；soft = 0 稜線銳利，1 完全平滑
    if (v <= list[0][0]) return list[0][1]; const n = list.length - 1; if (v >= list[n][0]) return list[n][1];
    let i = 0; while (list[i + 1][0] < v) i++;
    const a = list[i], b = list[i + 1], t = (v - a[0]) / (b[0] - a[0]), l = a[1] + (b[1] - a[1]) * t;
    return l + soft * (cub(a[1], b[1], (list[i - 1] || a)[1], (list[i + 2] || b)[1], t) - l);
  }
  function height(px, o) {
    const py = o + axis(px), at = i => row(SECTIONS[Math.max(0, Math.min(SECTIONS.length - 1, i))][1], py, .55);
    let i = 0; while (i < SECTIONS.length - 2 && SECTIONS[i + 1][0] < px) i++;
    const a = SECTIONS[i][0], b = SECTIONS[i + 1][0], t = Math.max(0, Math.min(1, (px - a) / (b - a)));
    return cub(at(i), at(i + 1), at(i - 1), at(i + 2), t);
  }
  const round = (p, n) => { while (n--) p = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [[a[0] * .8 + b[0] * .2, a[1] * .8 + b[1] * .2], [a[0] * .2 + b[0] * .8, a[1] * .2 + b[1] * .8]]; }); return p; };
  function dist(poly, x, y) { // 到邊界的距離，裡面為正
    let d = 1e9, c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[j], ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))), dx = ax + ex * t - x, dy = ay + ey * t - y;
      d = Math.min(d, dx * dx + dy * dy); if ((ay > y) !== (by > y) && x < ex * (y - ay) / ey + ax) c = !c;
    }
    return (c ? 1 : -1) * Math.sqrt(d);
  }
  const CW = 780, CH = 470; // 貼圖涵蓋的範圍（像素）
  const uv = (px, o) => [(px - 280) / CW, .5 - o / CH];

  const cache = new Map();
  // holes：要開哪些洞；step：格子大小（像素）
  function shell(holes, step) {
    const key = holes + step; if (cache.has(key)) return cache.get(key).clone();
    const rel = p => p.map(([x, y]) => [x, y - axis(x)]), out = round(rel(OUT), step > 12 ? 0 : 1), cut = [...holes].map(k => round(rel(HOLES[k]), step > 12 ? 1 : 2));
    const field = (x, o) => { let d = dist(out, x, o); for (const h of cut) d = Math.min(d, -dist(h, x, o)); return d; };
    const pos = [], nor = [], tex = [], idx = [], nx = Math.ceil(770 / step), ny = Math.ceil(226 / step), D = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) D.push(field(285 + i * step, j * step));
    const put = (x, o, s, drop, n) => {
      const e = 2, hx = (height(x + e, o) - height(x - e, o)) / (2 * e) / -KX, hz = o < 2 ? 0 : (height(x, o + e) - height(x, o - e)) / (2 * e) / -KZ, l = Math.hypot(hx, 1, hz);
      pos.push(X(x), height(x, o) - drop, s * Z(o)); if (n) nor.push(n[0], 0, s * n[1]); else nor.push(-hx / l, 1 / l, -s * hz / l); tex.push(...uv(x, s * o)); return pos.length / 3 - 1;
    };
    const tri = (a, b, c) => { // 面的朝向要和法線一致，否則反光會算成背面
      const P = i => pos.slice(i * 3, i * 3 + 3), A = P(a), B = P(b), C = P(c), u = B.map((v, i) => v - A[i]), w = C.map((v, i) => v - A[i]);
      const d = (u[1] * w[2] - u[2] * w[1]) * nor[a * 3] + (u[2] * w[0] - u[0] * w[2]) * nor[a * 3 + 1] + (u[0] * w[1] - u[1] * w[0]) * nor[a * 3 + 2]; idx.push(a, ...(d < 0 ? [c, b] : [b, c]));
    };
    for (const s of [1, -1]) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [285 + a * step, b * step, D[a * (ny + 1) + b]]); if (c.every(p => p[2] <= 0)) continue;
      const poly = [], edge = [];
      for (let k = 0; k < 4; k++) {
        const a = c[k], b = c[(k + 1) % 4]; if (a[2] > 0) poly.push([a[0], a[1]]);
        if ((a[2] > 0) !== (b[2] > 0)) { const t = a[2] / (a[2] - b[2]), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; poly.push(p); edge.push(p); }
      }
      const v = poly.map(p => put(p[0], p[1], s, 0)); for (let k = 2; k < v.length; k++) tri(v[0], v[k - 1], v[k]);
      if (edge.length === 2) { // 邊緣往下折，做出塑膠厚度
        const [a, b] = edge, mx = (a[0] + b[0]) / 2, mo = (a[1] + b[1]) / 2, gx = field(mx + 1, mo) - field(mx - 1, mo), go = field(mx, mo + 1) - field(mx, mo - 1), l = Math.hypot(gx, go) || 1, n = [gx / l, go / l];
        const q = [put(...a, s, 0, n), put(...b, s, 0, n), put(...b, s, RIM, n), put(...a, s, RIM, n)]; tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]);
      }
    }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(tex, 2)); g.setIndex(idx);
    cache.set(key, g); return g.clone();
  }
  function dome(rise, grow, M, N) { // 座艙罩。grow 讓外圈再大一點，用來做紅色窗框
    const pos = [], idx = [], tex = [], a = GLASS[0][0], b = GLASS[GLASS.length - 1][0], W = GLASS.map(g => [g[0], g[1]]), U = GLASS.map(g => [g[0], g[2]]);
    for (let i = 0; i <= N; i++) {
      const t = i / N, px = a + (b - a) * (t - Math.sin(t * 2 * Math.PI) * .09), w = row(W, px, .8) + grow, h = row(U, px, .8) * rise;
      for (let j = 0; j <= M; j++) { const u = -Math.cos(j / M * Math.PI), o = u * w, e = height(px, w); pos.push(X(px), e + (Math.max(height(px, Math.abs(o) * .999), e) - e) * .4 + h * Math.pow(Math.max(0, 1 - u * u), .62) + (grow ? -.004 : .003), Z(o)); tex.push(t, j / M); if (i && j) { const d = i * (M + 1) + j, c = d - M - 1; idx.push(c - 1, d - 1, c, c, d - 1, d); } }
    }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(tex, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  // ---- 貼紙：照原圖描的色塊。r 紅（stripe）、b 藍（accent） ----
  const DECALS = {
    nose: [['r', [[280, 470], [280, 497], [303, 503], [350, 513], [420, 519], [500, 523], [560, 530], [600, 537], [650, 547], [700, 556], [750, 562], [790, 564], [832, 562], [802, 553], [860, 520], [886, 505], [930, 501], [960, 491], [985, 493], [1040, 489], [1040, 455]]]],
    side: [['b', [[490, 530], [560, 539], [620, 548], [694, 557], [656, 565], [600, 555], [540, 542]]], ['r', [[656, 565], [694, 557], [750, 563], [812, 565], [770, 569], [710, 568]]]],
    fender: [['b', [[330, 604], [380, 602], [420, 594], [460, 592], [500, 594], [550, 601], [600, 612], [628, 619], [630, 628], [612, 640], [580, 663], [555, 657], [575, 640], [593, 623], [560, 619], [500, 612], [450, 606], [400, 606]]],
      ['r', [[345, 607], [400, 607], [450, 607], [500, 613], [541, 618], [552, 627], [520, 627], [480, 627], [450, 630], [432, 632], [415, 624], [390, 616]]], ['r', [[541, 618], [560, 620], [593, 623], [575, 640], [554, 657], [525, 655], [541, 646], [552, 628]]]],
    haunch: [['b', [[812, 591], [850, 585], [900, 576], [950, 572], [1000, 571], [1052, 575], [1052, 580], [990, 585], [930, 593], [870, 602], [850, 604], [830, 597]]],
      ['r', [[797, 591], [822, 598], [850, 605], [880, 601], [930, 593], [990, 585], [1052, 580], [1052, 588], [1010, 590], [985, 598], [950, 603], [900, 612], [875, 622], [855, 635], [834, 657], [800, 658], [815, 640], [828, 620], [833, 610], [815, 600]]]],
    sill: [['b', [[700, 658], [750, 664], [800, 660], [832, 655], [800, 668], [750, 670]]]]
  };
  // 五款車殼共用模具，用開孔、貼紙配色和座艙高度區分
  const STYLE = {
    b1: { holes: 'ABCDEF', rise: .8, parts: { nose: 'rb', side: 'rb', fender: 'rb', haunch: 'rb', sill: 'rb' } },
    b2: { holes: 'ABDEF', rise: .72, parts: { nose: 'rb', side: 'br', haunch: 'br', sill: 'br' }, tip: 'r' },
    b3: { holes: 'ADE', rise: .92, parts: { nose: 'br', fender: 'br', haunch: 'rb' }, tip: 0 },
    b4: { holes: 'ABCDEF', rise: .68, parts: { side: 'rb', fender: 'rb', sill: 'rb' }, spine: 'r' },
    b5: { holes: 'ABCDEF', rise: .78, parts: { nose: 'br', side: 'rb', haunch: 'br', sill: 'rb' }, tip: 'b' }
  };
  function paint(c, L, id, num, scale) { // c 已縮放成：1 單位 = 原圖 1 像素，原點在 (280, 中線)
    const st = STYLE[id] || STYLE.b1, gold = '#d9a441', col = k => k === 'r' ? L.stripe : L.accent;
    const path = (p, s) => { c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x - 280, s * (y - axis(x)))); c.closePath(); };
    c.fillStyle = L.color; c.fillRect(0, -CH / 2, CW, CH); c.lineJoin = 'round';
    for (const s of [-1, 1]) {
      if (st.tip) { c.fillStyle = col(st.tip); path([[300, 590], [420, 590], [520, 596], [632, 620], [632, 690], [440, 690], [300, 690]], s); c.fill(); c.strokeStyle = gold; c.lineWidth = 2.4; c.stroke(); }
      for (const k in st.parts) for (const [w, p] of DECALS[k]) {
        path(round(p, 1), s); c.fillStyle = col(st.parts[k] === 'rb' ? w : w === 'r' ? 'b' : 'r'); c.fill();
        if (k === 'nose') { const g = c.createLinearGradient(0, 0, 0, s * 95); g.addColorStop(0, 'rgba(30,0,6,.22)'); g.addColorStop(.3, 'rgba(20,0,4,.5)'); g.addColorStop(1, 'rgba(0,0,0,.08)'); c.fillStyle = g; c.fill(); }
        c.strokeStyle = gold; c.lineWidth = k === 'nose' ? 1.5 : 2.2; c.stroke();
      }
      if (st.spine) { c.fillStyle = col(st.spine); path([[280, 490], [400, 492], [524, 492], [524, 470], [280, 470]], s); c.fill(); path([[900, 470], [900, 485], [1040, 480], [1040, 470]], s); c.fill(); }
      c.strokeStyle = gold; c.lineWidth = 1.8; // 車鼻金色箭線
      for (const line of [[[300, 494], [386, 489], [414, 508], [444, 514]], [[386, 489], [424, 486]], [[402, 488], [428, 506], [446, 512]]]) { c.beginPath(); line.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x - 280, s * (y - axis(x)))); c.stroke(); }
      if (scale > .9) { // 邊緣受光與開孔陰影，讓薄殼的邊看得清楚
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; path(round(OUT, 1), s); c.stroke();
        for (const h of st.holes) { path(round(HOLES[h], 2), s); c.strokeStyle = 'rgba(30,34,52,.16)'; c.lineWidth = 13; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3.4; c.stroke(); }
      }
    }
    c.save(); c.translate(482 - 280, 0); c.rotate(Math.PI / 2); c.scale(1.04, 1); c.font = 'italic 900 62px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const t = document.createElement('canvas').getContext('2d'); t.fillStyle = st.parts.nose ? col(st.parts.nose === 'rb' ? 'r' : 'b') : st.spine ? col(st.spine) : L.color; const h = t.fillStyle, lum = (parseInt(h.slice(1, 3), 16) * 3 + parseInt(h.slice(3, 5), 16) * 6 + parseInt(h.slice(5, 7), 16)) / 2550;
    c.fillStyle = lum > .62 ? '#161b26' : '#fbfbf8'; c.fillText(num, 0, 2, 66); c.restore();
  }
  window.SHELL07 = { shell, dome, paint, height, axis, X, Z, KX, KZ, CW, CH, STYLE, at: (px, py) => [X(px), height(px, py - axis(px)), Z(py - axis(px))] };
})();
