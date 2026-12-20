/* 360 度迴圈的基本外觀。美術做好 ART.loop(T, loop) 之後會自動改用那一個。
   T.loops 每一筆：s 起點、len 路長、r 半徑、x y th 入口位置與方向。座標換算：畫面 x = x、畫面 z = -y */
(function () {
  const T3 = THREE, S = SIM, N = 96, H = S.WALL, TH = 0.05;
  // 迴圈上任一點：k 車道、u 進度 0..1、o 離車道中線多遠（左正）、h 離路面多高（往圈內）
  function at(T, l, k, u, o, h) {
    const ph = u * 2 * Math.PI, c = Math.cos(l.th), n = Math.sin(l.th), w = T.shift * S.ease(u) + S.offset(T, k, l.s) + o, f = (l.r - h) * Math.sin(ph);
    return [l.x - n * w + c * f, (l.h || 0) + l.r - (l.r - h) * Math.cos(ph), -(l.y + c * w + n * f)];
  }
  function build(T, l) {
    const g = new T3.Group(), w = S.LW / 2, mat = (color, r) => new T3.MeshStandardMaterial({ color: new T3.Color(color).convertSRGBToLinear(), roughness: r || 0.45, side: T3.DoubleSide });
    const add = (strips, m) => { // strips：[車道, 邊 A(o,h), 邊 B(o,h), 取哪幾格]
      const p = [], idx = [];
      for (const [k, a, b, use] of strips) for (let i = 0; i < N; i++) {
        if (use && !use(i)) continue; const j = p.length / 3; p.push(...at(T, l, k, i / N, ...a), ...at(T, l, k, i / N, ...b), ...at(T, l, k, (i + 1) / N, ...a), ...at(T, l, k, (i + 1) / N, ...b)); idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
      }
      const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); q.setIndex(idx); q.computeVertexNormals();
      const o = new T3.Mesh(q, m); o.castShadow = o.receiveShadow = true; g.add(o);
    };
    const ks = [0, 1, 2], sides = [-1, 1], each = f => ks.flatMap(k => sides.map(s => f(k, s)));
    add(ks.map(k => [k, [-w, 0], [w, 0]]), mat('#c9ccd2'));
    add(each((k, s) => [k, [s * (w - TH), 0], [s * (w - TH), H]]).concat(each((k, s) => [k, [s * w, 0], [s * w, H]])), mat('#a4a7ad'));
    const lip = pick => each((k, s) => [k, [s * (w - TH), H], [s * w, H], i => pick(i % 12)]);
    add(lip(i => i > 1 && i !== 6 && i !== 7), mat('#eeeeee')); add(lip(i => i < 2), mat('#ce1729')); add(lip(i => i === 6 || i === 7), mat('#164da5'));
    // 兩側支架
    const steel = mat('#30343c', 0.5), post = (u, o) => { const [x, y, z] = at(T, l, 1, u, 0, 0), dx = -Math.sin(l.th) * o, dz = -Math.cos(l.th) * o, m = new T3.Mesh(new T3.BoxGeometry(0.1, y + 0.3, 0.1), steel), f = u < 0.5 ? 0.06 : -0.06; m.position.set(x + dx + Math.cos(l.th) * f, (y - 0.3) / 2, z + dz - Math.sin(l.th) * f); m.castShadow = true; g.add(m); };
    for (const u of [0.25, 0.75]) for (const o of sides) post(u, o * 1.6);
    return g;
  }
  window.LOOP = { build: (T, l) => window.ART && ART.loop ? ART.loop(T, l) : build(T, l), at };
})();
