/* 環形賽道的動畫風場景：手繪背景牆、地面、場邊道具和觀眾。圖在 theme/scene/（bg-*、floor-*、props-*、people）。
   theme/stages.js 的 stage 和 portStage 呼叫這裡；只管看得到的東西，不影響比賽 */
(function () {
  const T3 = THREE, lin = c => new T3.Color(c).convertSRGBToLinear(), load = new T3.TextureLoader();
  const DIR = new URL('../theme/scene/', document.currentScript.src).href, pic = (n, done) => { const t = load.load(DIR + n + '.webp', done); t.encoding = T3.sRGBEncoding; t.anisotropy = 4; return t; };
  /* 天空頂色、地面貼圖與染色、地面一格多大、道具（圖集、格子、高度…）、觀眾染色 */
  const LOOK = {
    shop: { floor: 'wood', tile: 7, props: ['a', [0, 1.9], [1, 1.5], [2, 1.5], [3, 1.7]], n: 34, people: 34, tint: '#fff4e2' },
    temple: { floor: 'stone', tile: 7, props: ['a', [4, 2], [5, 3.2], [6, 2.4], [7, 2.1]], n: 34, people: 70, tint: '#e2c4c0' },
    school: { floor: 'run', tile: 9, props: ['b', [0, 5.4], [1, 2], [2, 1.2], [3, 1.4]], n: 34, people: 70, tint: '#ffffff' },
    river: { floor: 'lawn', tile: 9, props: ['b', [4, 5.2], [5, 1.8], [6, 1.2], [7, 1.4]], n: 40, people: 50, tint: '#ffffff' },
    roof: { floor: 'slab', tile: 7, props: ['c', [0, 3.6], [1, 1.5], [2, 2.6], [3, 1.4]], n: 34, people: 56, tint: '#ffdcc4' },
    storm: { floor: 'wet', tile: 9, props: ['c', [4, 5], [5, 1.3], [6, 1.1]], n: 32, people: 80, tint: '#9fb4dc' }
  };
  // 背景牆：圖貼在圓柱內側，左右鏡射，重複偶數次接成一圈。圖的下緣就是地面
  function wall(sc, id, x, z, r, foot, turn, copies = 6) {
    const geo = new T3.CylinderGeometry(r, r, 1, 96, 1, true).translate(0, 0.5, 0), m = new T3.MeshBasicMaterial({ side: T3.DoubleSide, fog: false, color: sc.background.clone() }), o = new T3.Mesh(geo, m); o.name = 'backdrop'; o.position.set(x, foot, z); o.rotation.y = turn; o.scale.y = 2 * Math.PI * r / copies / 3; o.frustumCulled = false; sc.add(o);
    const t = pic('bg-' + id, () => { o.scale.y = 2 * Math.PI * r / copies * t.image.height / t.image.width; m.map = t; m.color.set(0xffffff); m.needsUpdate = true; }); t.wrapS = T3.MirroredRepeatWrapping; t.repeat.x = copies; m.addEventListener('dispose', () => t.dispose()); return o;
  }
  // 看板：一格一種，只繞直軸面向鏡頭；同一種合成一批
  function boards(sc, name, nx, ny, list, tint, shade) {
    const map = pic(name), kinds = new Map(); for (const p of list) { if (!kinds.has(p.cell)) kinds.set(p.cell, []); kinds.get(p.cell).push(p); }
    const d = new T3.Object3D(), sets = [];
    for (const [cell, L] of kinds) {
      const g = new T3.PlaneGeometry(1, 1).translate(0, 0.5, 0), u = g.attributes.uv, cx = cell % nx, cy = ny - 1 - (cell / nx | 0), e = 0.004; for (let i = 0; i < 4; i++) u.setXY(i, (cx + e + u.getX(i) * (1 - 2 * e)) / nx, (cy + e + u.getY(i) * (1 - 2 * e)) / ny);
      const o = new T3.InstancedMesh(g, new T3.MeshBasicMaterial({ map, color: lin(tint), alphaTest: 0.5, side: T3.DoubleSide }), L.length); o.frustumCulled = false; sc.add(o); sets.push([o, L]);
    }
    const blob = new T3.InstancedMesh(new T3.CircleGeometry(0.5, 18).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ color: 0x0a0c16, transparent: true, opacity: shade, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), list.length);
    list.forEach((p, i) => { d.position.set(p.x, p.y + 0.02, p.z); d.rotation.set(0, 0, 0); d.scale.set(p.s * p.w * 0.8, 1, p.s * p.w * 0.38); d.updateMatrix(); blob.setMatrixAt(i, d.matrix); }); blob.frustumCulled = false; sc.add(blob);
    return (cam, t) => { for (const [o, L] of sets) { L.forEach((p, i) => { d.position.set(p.x, p.y + (p.hop && t ? Math.max(0, Math.sin(t * 6 + p.x * 3 + p.z)) * 0.12 : 0), p.z); d.rotation.set(0, Math.atan2(cam.position.x - p.x, cam.position.z - p.z), 0); d.scale.set(p.s * p.w * (p.flip ? -1 : 1), p.s, 1); d.updateMatrix(); o.setMatrixAt(i, d.matrix); }); o.instanceMatrix.needsUpdate = true; } };
  }
  /* 佈置一個場地：T 賽道、x z 中心、r 背景牆半徑、y 地面高度 */
  function dress(sc, T, id, x, z, r, y) {
    const L = LOOK[id], rand = SIM.rng(1207), far = (a, b) => { let m = 1e9; for (let i = 0; i < T.n; i += 2) { const q = (T.x[i] - a) ** 2 + (T.y[i] + b) ** 2; if (q < m) m = q; } return Math.sqrt(m); }, spots = [], free = (a, b, gap) => spots.every(p => Math.hypot(p.x - a, p.z - b) > gap);
    const calm = matchMedia('(prefers-reduced-motion: reduce)'), put = (n, make) => { for (let k = 0, got = 0; k < n * 40 && got < n; k++) { const p = make(); if (p) { spots.push(p); got++; } } };
    // 起跑直線兩側先放人群，其他沿著場地外圈；道具離車道 5 以上，鏡頭才不會被擋住
    const ring = (a, b) => { const q = rand() * Math.PI * 2, R = r * (a + (b - a) * Math.sqrt(rand())); return [x + Math.sin(q) * R, z + Math.cos(q) * R]; };
    put(L.n, () => { const [a, b] = ring(0.3, 0.94), [cell, s] = L.props[1 + (rand() * (L.props.length - 1) | 0)], gap = s > 3 ? 6.2 : 5; return far(a, b) > gap && free(a, b, s * 0.8 + 0.6) && { x: a, y, z: b, cell, s: s * (0.9 + rand() * 0.25), w: 1, flip: rand() > 0.5 }; }); const props = spots.slice();
    put(L.people, () => { const [a, b] = ring(0.2, 0.92), q = far(a, b); return q > 5 && q < 8.5 && free(a, b, 1) && { x: a, y, z: b, cell: rand() * 8 | 0, s: 1.5 + rand() * 0.3, w: 0.4, flip: rand() > 0.5, hop: 1 }; });
    const a = boards(sc, 'props-' + L.props[0], 4, 2, props, L.tint, 0.3), b = boards(sc, 'people', 8, 1, spots.slice(props.length), L.tint, 0.3);
    return (t, cam) => { if (cam) { a(cam); b(cam, calm.matches ? 0 : t); } };
  }
  const floor = (id, size) => { const L = LOOK[id], t = pic('floor-' + L.floor); t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(size / L.tile, size / L.tile); t.anisotropy = 8; return t; };
  window.CIRCUIT = { wall, dress, floor };
})();
