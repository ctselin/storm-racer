/* 07 系列車殼。輪廓、開孔、貼紙位置描自首頁同系列的俯視圖 studio07/garage-07.png，
   所以座標直接用那張圖的像素（px 往車尾、py 往右側），最後才換成模型尺寸。
   車殼是一整片薄殼：高度由剖面決定，邊緣往下折出厚度，開孔是真的洞。 */
(function () {
  const T3 = THREE, KX = .001371, KZ = .001365, HK = .92, RIM = .018;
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
  function height07(px, o) {
    const py = o + axis(px), at = i => row(SECTIONS[Math.max(0, Math.min(SECTIONS.length - 1, i))][1], py, .55);
    let i = 0; while (i < SECTIONS.length - 2 && SECTIONS[i + 1][0] < px) i++;
    const a = SECTIONS[i][0], b = SECTIONS[i + 1][0], t = Math.max(0, Math.min(1, (px - a) / (b - a)));
    const crown=cub(at(i), at(i + 1), at(i - 1), at(i + 2), t);
    // 依斜前照重建前唇弧面。車鼻兩側向上拱起，兩端落回導流片，下面是開放的風道。
    const smooth=T3.MathUtils.smoothstep;
    const arch=Math.sqrt(Math.max(0,1-((o-76)/47)**2));
    const mouth=.103+.093*arch+.00048*(px-350);
    const mask=smooth(o,21,42)*(1-smooth(o,104,129))*(1-smooth(px,369,467));
    const front=crown-.015*(1-smooth(px,295,408));
    const lip=Math.max(front,mouth);
    const rearVent=smooth(px,573,622)*(1-smooth(px,628,664))*smooth(o,79,147);
    const flare=smooth(o,132,183)*smooth(px,341,405)*(1-smooth(px,518,580));
    const rim=.151+Math.sqrt(Math.max(0,.155**2-((px-457)*.001371)**2));
    return front+(lip-front)*mask+.033*rearVent+flare*Math.max(0,rim-front);
  }
  // 其他車：底面加上幾條稜線。每條是 [[縱向, 離中心, 高度, 半寬]…]，p 越小越尖
  const hump = (pts, px, o, base, p) => {
    const at = k => row(pts.map(v => [v[0], v[k]]), px, .8), h = at(2) - base; if (h <= 0 || px < pts[0][0] || px > pts[pts.length - 1][0]) return base;
    return base + h * Math.max(0, 1 - Math.pow(Math.abs(o - at(1)) / at(3), p));
  };
  function heightOf(D) {
    if (D.h) return (px, o) => D.h(px, o) * HK;
    return (px, o) => {
      o = Math.abs(o); const e = D.soft || .016; let h = D.base || .11;
      for (const m of D.ridges) { const v = hump(m.pts, px, o, D.base || .11, m.p || 1.6); h = .5 * (h + v + Math.sqrt((h - v) * (h - v) + e * e)) - e * .25; }
      h *= HK;
      if (D.cover) for (const a of [457, 941]) { // 蓋住輪胎的車殼，保證不會被輪胎穿過去
        const dx = (px - a) * KX, t = Math.max(0, Math.min(1, (o - 172) / 18)); if (Math.abs(dx) < .139) { const c = .126 + Math.sqrt(.139 * .139 - dx * dx) + .016; h = Math.max(h, h + (c - h) * t * t * (3 - 2 * t)); }
      }
      return h;
    };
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

  function make(D, id) {
  const height = heightOf(D), GLASS = D.glass, cache = new Map();
  // holes：要開哪些洞；step：格子大小（像素）
  function shell(holes, step) {
    const key = holes + step; if (cache.has(key)) return cache.get(key).clone();
    const out = round(D.out, step > 12 ? 0 : D.curve || 1), cut = [...holes].map(k => round(D.holes[k], step > 12 ? 1 : 2));
    const field = (x, o) => { let d = dist(out, x, o); for (const h of cut) d = Math.min(d, -dist(h, x, o)); return d; };
    const pos = [], nor = [], tex = [], idx = [], nx = Math.ceil(770 / step), ny = Math.ceil(258 / step), DD = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) DD.push(field(285 + i * step, j * step));
    const put = (x, o, s, drop, n) => {
      const e = 2, hx = (height(x + e, o) - height(x - e, o)) / (2 * e) / -KX, hz = o < 2 ? 0 : (height(x, o + e) - height(x, o - e)) / (2 * e) / -KZ, l = Math.hypot(hx, 1, hz);
      pos.push(X(x), height(x, o) - drop, s * Z(o)); if (n) nor.push(n[0], 0, s * n[1]); else nor.push(-hx / l, 1 / l, -s * hz / l); tex.push(...uv(x, s * o)); return pos.length / 3 - 1;
    };
    const tri = (a, b, c) => { // 面的朝向要和法線一致，否則反光會算成背面
      const P = i => pos.slice(i * 3, i * 3 + 3), A = P(a), B = P(b), C = P(c), u = B.map((v, i) => v - A[i]), w = C.map((v, i) => v - A[i]);
      const d = (u[1] * w[2] - u[2] * w[1]) * nor[a * 3] + (u[2] * w[0] - u[0] * w[2]) * nor[a * 3 + 1] + (u[0] * w[1] - u[1] * w[0]) * nor[a * 3 + 2]; idx.push(a, ...(d < 0 ? [c, b] : [b, c]));
    };
    for (const s of [1, -1]) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [285 + a * step, b * step, DD[a * (ny + 1) + b]]); if (c.every(p => p[2] <= 0)) continue;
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

  function paint(c, L, num, scale) { // c 已縮放成：1 單位 = 原圖 1 像素，原點在 (280, 中線)
    if (D.art) return D.art(c, L, num, scale); // 整張自己畫
    const col = k => k === 'r' ? L.stripe : k === 'b' ? L.accent : k === 'c' ? L.color : k, line = D.line || '#d9a441';
    const path = (p, s) => { c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x - 280, s * y)); c.closePath(); };
    c.fillStyle = L.color; c.fillRect(0, -CH / 2, CW, CH); c.lineJoin = 'round';
    for (const s of [-1, 1]) {
      for (const [k, p, how] of D.decals) {
        path(round(p, how === 'sharp' ? 0 : 1), s); c.fillStyle = col(k); c.fill();
        if (how === 'nose') { const g = c.createLinearGradient(0, 0, 0, s * 95); g.addColorStop(0, 'rgba(30,0,6,.22)'); g.addColorStop(.3, 'rgba(20,0,4,.5)'); g.addColorStop(1, 'rgba(0,0,0,.08)'); c.fillStyle = g; c.fill(); }
        c.strokeStyle = line; c.lineWidth = how === 'nose' ? 1.5 : 2.2; c.stroke();
      }
      c.strokeStyle = line; c.lineWidth = 1.8; for (const l of D.lines || []) { c.beginPath(); l.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x - 280, s * y)); c.stroke(); }
      if (scale > .9) { // 邊緣受光與開孔陰影，讓薄殼的邊看得清楚
        c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 3; path(round(D.out, D.curve || 1), s); c.stroke();
        for (const h in D.holes) { path(round(D.holes[h], 2), s); c.strokeStyle = 'rgba(30,34,52,.16)'; c.lineWidth = 13; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3.4; c.stroke(); }
      }
    }
    const N = D.num || { px: 482, size: 62, on: 'r' }; c.save(); c.translate(N.px - 280, 0); c.rotate(Math.PI / 2); c.scale(1.04, 1); c.font = `italic 900 ${N.size}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const h = col(N.on), lum = (parseInt(h.slice(1, 3), 16) * 3 + parseInt(h.slice(3, 5), 16) * 6 + parseInt(h.slice(5, 7), 16)) / 2550;
    c.fillStyle = lum > .55 ? '#161b26' : '#fbfbf8'; for (const x of N.side ? [-N.side, N.side] : [0]) c.fillText(num, x, 2, N.size * 1.07); c.restore();
  }
  return { id, D, shell: step => shell(Object.keys(D.holes).join(''), step), dome, paint, height, at: (px, o) => [X(px), height(px, o), -Z(o)] };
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
  const rel = p => p.map(([x, y]) => [x, y - axis(x)]), all = o => Object.fromEntries(Object.entries(o).map(([k, p]) => [k, rel(p)]));
  // 斜前照可見的尖鼻、拱口和輪前小翼，接回俯視圖的車側輪廓。
  const shoulder07=[[275,-22],[275,1],[307,15],[343,36],[359,45],[361,58],
    [357,86],[347,101],[318,115],[310,118],[307,154],[316,156],[350,148],
    [381,154],[412,183],[433,210],[461,215],[498,211],[528,194],
    ...rel(OUT).slice(21).map(([x,o])=>{
    const extra=x<620?12:x<820?2:24;
    const limit=x>615&&x<820?201:194;
    return [x,Math.min(limit,o+extra*T3.MathUtils.smoothstep(o,88,126))];
  })];
  const paint07=(area,p)=>rel(p).map(([x,o])=>{
    if(area==='fender')o+=30*T3.MathUtils.smoothstep(x,335,426)*(1-T3.MathUtils.smoothstep(x,512,609));
    if(area==='haunch')o+=12*T3.MathUtils.smoothstep(x,830,925);
    return [x,o];
  });
  const ducts07={...all(HOLES),
    A:[[400,58],[419,64],[440,95],[406,89]],
    D:[[588,108],[615,101],[643,117],[653,158],[650,178],[627,187],[618,151],[607,130]],
    E:[[711,134],[729,121],[753,128],[764,170],[732,178],[724,151]],
    F:[[790,84],[821,71],[879,85],[858,104],[814,98]]};
  const FLEET = { b1: { h: height07, out: shoulder07, holes: ducts07, glass: GLASS.map(g => [g[0]-12,g[1]*1.06,g[2]*.76]),
    num:{px:480,size:54,on:'r'},
    wing:{x:-.535,h:.304,arch:0,sweep:0,rake:.009,strut:.096,plate:1},
    decals: Object.entries(DECALS).flatMap(([k, a]) => a.map(([c, p]) => [c, paint07(k,p), k === 'nose' ? 'nose' : ''])),
    lines: [[[300, 494], [386, 489], [414, 508], [444, 514]], [[386, 489], [424, 486]], [[402, 488], [428, 506], [446, 512]]].map(rel) } };
  const made = {};
  window.SHELL07 = { FLEET, of: id => { const k = FLEET[id] ? id : 'b1'; return made[k] || (made[k] = make(FLEET[k], k)); }, CW, CH };
})();
