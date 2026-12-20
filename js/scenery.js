/* 接力賽的沿途風景。forest：山林長路；coast：海邊公路、山路、田野小鎮；city：商店街、高架道路、跨河大橋。
   樹、草是照片去背看板，地面、大樓、天空是照片貼圖（theme/scene/）。依位置分區，看不到的區不畫 */
(function () {
  const T3 = THREE, S = SIM, { lin, graphic } = MODELS, GROUND = -0.34, CELL = 70;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const std = o => new T3.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.12, ...o });
  const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif', WHITE = '#ffffff';

  // 多個零件併成一個帶頂點色的形狀：[幾何, 顏色, x, y, z, 旋轉 [x,y,z]]
  function merge(parts) {
    const pos = [], col = [], nor = [], m = new T3.Matrix4(), q = new T3.Quaternion(), v = new T3.Vector3(), nm = new T3.Matrix3();
    for (const [geo, color, x = 0, y = 0, z = 0, r = [0, 0, 0]] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo, c = lin(color), P = g.attributes.position, N = g.attributes.normal; m.compose(new T3.Vector3(x, y, z), q.setFromEuler(new T3.Euler(...r)), new T3.Vector3(1, 1, 1)); nm.getNormalMatrix(m);
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyNormalMatrix(nm); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
      if (g !== geo) g.dispose(); geo.dispose();
    }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); return g;
  }
  const box = (w, h, d) => new T3.BoxGeometry(w, h, d), cone = (r, h, n = 7) => new T3.ConeGeometry(r, h, n), cyl = (a, b, h, n = 7) => new T3.CylinderGeometry(a, b, h, n), ball = (r, n = 0) => new T3.IcosahedronGeometry(r, n);
  const V = () => std({ vertexColors: true, flatShading: true });

  // ---- 照片圖材 ----
  const DIR = 'theme/scene/', loader = new T3.TextureLoader(), TILE = ['grass', 'forest', 'asphalt', 'rock', 'sand', 'paving'];
  const photo = (name, wrap, srgb = true) => { const t = loader.load(DIR + name + '.webp', x => { if (x.fit) x.fit.forEach(f => f(x.image)); }); if (wrap) t.wrapS = t.wrapT = T3.RepeatWrapping; if (srgb) t.encoding = T3.sRGBEncoding; t.anisotropy = !window.LITE ? 4 : wrap ? 2 : 1; return t; };
  // 看板：永遠面向鏡頭的去背照片。圖集每格的底邊中央是腳下
  const ATLAS = { trees: [4, 2, 2 / 3], plants: [4, 2, 1], 'forest-near': [4, 2, 1], 'beach-near': [4, 2, 1], 'city-near': [4, 2, 1], trunks: [4, 1, 0.5], boulders: [4, 1, 0.75], 'stream-near': [4, 2, 1], 'glow-near': [4, 2, 1], 'meadow-near': [4, 2, 1], 'lone-tree': [1, 1, 1] }; // near：四驅車視角，1 單位約 15 公分
  // 每格圖案切成 ROWS 段，各段只留有圖的寬度，空白的地方就不用算。回傳每格 (ROWS+1) 個 [左, 右, 高]
  const ROWS = 5;
  function outline(img, nx, ny) {
    const w = Math.min(160, img.width / nx | 0), h = Math.round(w * (img.height / ny) / (img.width / nx)), cv = document.createElement('canvas'); cv.width = w * nx; cv.height = h * ny; const c = cv.getContext('2d'); c.drawImage(img, 0, 0, cv.width, cv.height);
    const px = c.getImageData(0, 0, cv.width, cv.height).data, out = [], pad = 0.015;
    for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) { // gy 從圖的下排算起，和 aCell 一樣
      const L = [], Q = []; let top = 0; for (let y = 0; y < h; y++) { let a = 1, b = 0; const at = ((ny - gy) * h - 1 - y) * cv.width + gx * w; for (let x = 0; x < w; x++) if (px[(at + x) * 4 + 3] > 50) { a = Math.min(a, x / w); b = Math.max(b, (x + 1) / w); } L.push(a); Q.push(b); if (b > a) top = (y + 1) / h; }
      top = Math.min(1, top + pad); for (let j = 0; j <= ROWS; j++) { let a = 1, b = 0; const y0 = Math.max(0, Math.floor(((j - 1) / ROWS * top - pad) * h)), y1 = Math.min(h, Math.ceil(((j + 1) / ROWS * top + pad) * h)); for (let y = y0; y < y1; y++) { a = Math.min(a, L[y]); b = Math.max(b, Q[y]); } if (b > a) { a = Math.max(0, a - pad); b = Math.min(1, b + pad); } else a = b = 0.5; out.push(new T3.Vector3(a, b, j / ROWS * top)); }
    }
    return out;
  }
  // 減量：離路近的一半全留，遠的隔一棵留一棵，留下的放寬補滿空隙。大樹不減，它們擋得住後面，減了反而露出空洞
  function thin(list) { const far = list.map(p => p.d).sort((a, b) => a - b)[list.length * 0.5 | 0]; let n = 0; return list.filter(p => p.d <= far || n++ % 2 === 0).map(p => p.d <= far ? p : { ...p, w: (p.w || 1) * 1.2 }); }
  function cards(W, kind, list, o = {}) {
    if (window.LITE && o.thin && list.length) list = thin(list);
    if (list.length && list[0].k !== undefined) list.sort((a, b) => a.k - b.k); // 照路線先後排：近的先畫，後面被擋住的就不用算
    const [nx, ny, ratio] = ATLAS[kind], zone = new Map(), out = []; for (const p of list) { const k = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL); if (!zone.has(k)) zone.set(k, []); zone.get(k).push(p); }
    const mat = new T3.ShaderMaterial({ fog: true, side: T3.DoubleSide, uniforms: T3.UniformsUtils.merge([T3.UniformsLib.fog, { map: { value: null }, tint: { value: lin(o.tint || '#ffffff') }, t: { value: 0 }, sway: { value: o.sway || 0 }, base: { value: o.base === undefined ? 0.55 : o.base }, fit: { value: Array.from({ length: nx * ny * (ROWS + 1) }, (_, i) => new T3.Vector3(0, 1, i % (ROWS + 1) / ROWS)) } }]),
      vertexShader: `attribute vec3 aCell; varying vec2 vU; varying float vY, vS; uniform float t, sway; uniform vec3 fit[${nx * ny * (ROWS + 1)}];
      #include <common>
      #include <fog_pars_vertex>
      void main() { vec4 c = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz); vec3 d = cameraPosition - c.xyz; float steep = clamp(d.y / (length(d.xz) + 1.) - .6, 0., 1.); vec3 r = normalize(vec3(d.z, 0., -d.x) + 1e-5), up = normalize(mix(vec3(0., 1., 0.), vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), steep * .8));
      vec3 e = fit[int((aCell.y * ${nx}. + aCell.x) * ${ROWS + 1}. + position.y * ${ROWS}. + .5)]; vec2 q = vec2(mix(e.x, e.y, uv.x), e.z), o = vec2((aCell.z > 1. ? 1. - q.x : q.x) - .5, q.y);
      vec3 p = c.xyz + r * (o.x * sx + sin(t * 1.3 + c.x + c.z) * sway * o.y * o.y * sy) + up * o.y * sy; q = mix(vec2(.004), vec2(.996), q); vU = (aCell.xy + q) / vec2(${nx}., ${ny}.); vY = o.y; vS = fract(aCell.z); vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 tint; uniform float base; varying vec2 vU; varying float vY, vS;
      #include <common>
      #include <fog_pars_fragment>
      void main() { vec4 c = texture2D(map, vU); if ((c.a - .42) / max(fwidth(c.a), .0001) + .5 < .5) discard; vec3 k = pow(c.rgb, vec3(2.2)) * tint * (.88 + vS * .24) * mix(base, 1., smoothstep(0., .55, vY)); gl_FragColor = vec4(k, 1.);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
      #include <fog_fragment>
      }` });
    if (o.sway) W.tick.push(t => { mat.uniforms.t.value = t; }); mat.extensions.derivatives = true; mat.uniforms.map.value = W.tex(kind); const o3 = new T3.Object3D(), quad = new T3.PlaneGeometry(1, 1, 1, ROWS).translate(0, 0.5, 0), map = W.tex(kind);
    (map.fit = map.fit || []).push(img => { try { mat.uniforms.fit.value = outline(img, nx, ny); } catch (e) { /* 讀不到圖就用整片 */ } });
    for (const L of zone.values()) { const g = new T3.BufferGeometry(); for (const n in quad.attributes) g.setAttribute(n, quad.attributes[n]); g.setIndex(quad.index); const a = new Float32Array(L.length * 3), m = new T3.InstancedMesh(g, mat, L.length); L.forEach((p, i) => { a.set([p.cell % nx, ny - 1 - (p.cell / nx | 0), (p.flip ? 2 : 0) + Math.min(0.98, p.v === undefined ? 0.5 : p.v)], i * 3); o3.position.set(p.x, p.y, p.z); o3.scale.set(p.s * ratio * (p.w || 1), p.s, 1); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); }); g.setAttribute('aCell', new T3.InstancedBufferAttribute(a, 3));
      const box = new T3.Box3(), v = new T3.Vector3(); for (const p of L) { const k = p.s * Math.max(1, ratio * (p.w || 1)) + 1.5; box.expandByPoint(v.set(p.x - k, p.y - k, p.z - k)).expandByPoint(v.set(p.x + k, p.y + k, p.z + k)); } g.boundingSphere = box.getBoundingSphere(new T3.Sphere()); m.userData.near = true; /* 整區在畫面外就不送；區與區之間近的先畫 */ W.sc.add(m); out.push(m); W.keep(m, (Math.floor(L[0].x / CELL) + 0.5) * CELL, (Math.floor(L[0].z / CELL) + 0.5) * CELL, CELL * 0.72, o.reach); }
    return { out, mat };
  }
  // 地面：草地、林地、岩石、沙四種照片依權重混合；遠近兩種倍率疊在一起，看不出重複
  function soil(W, vertexColors) {
    const m = std({ vertexColors, roughness: 1, envMapIntensity: 0 }), u = {}; m.userData.late = true; /* 地面的計算最重，等樹和軌道畫完再畫，被擋住的就不用算 */ for (const n of ['grass', 'forest', 'rock', 'sand']) u[n] = { value: W.tex(W.soil && W.soil[n] || n, true) };
    m.onBeforeCompile = q => { Object.assign(q.uniforms, u); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSplat; varying vec3 vSp; varying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSp = aSplat; vW = position.xz;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D grass, forest, rock, sand; varying vec3 vSp; varying vec2 vW; vec3 two(sampler2D s, vec2 p) { vec3 a = pow(texture2D(s, p * .19).rgb, vec3(2.2)), b = pow(texture2D(s, p.yx * .037 + .3).rgb, vec3(2.2)); return a * (.45 + 1.1 * b / max(dot(b, vec3(.333)), .04) * .5) ; }').replace('#include <map_fragment>', 'vec3 gr = two(grass, vW); float lum = dot(gr, vec3(.333)); vec3 k = mix(gr, two(forest, vW), smoothstep(.25, .75, vSp.x + (lum - .12) * 1.2)); k = mix(k, two(rock, vW * .6), smoothstep(.3, .7, vSp.y)); k = mix(k, two(sand, vW), smoothstep(.3, .7, vSp.z)); diffuseColor.rgb *= k;'); };
    return m;
  }
  // 水面：兩層波紋、菲涅耳反光、太陽碎光
  function water(W, o) {
    const m = new T3.ShaderMaterial({ fog: true, uniforms: T3.UniformsUtils.merge([T3.UniformsLib.fog, { t: { value: 0 }, deep: { value: lin(o.deep) }, sky: { value: lin(o.sky) }, sun: { value: new T3.Vector3(...o.dir).normalize() }, glint: { value: lin(o.glint) } }]),
      vertexShader: 'varying vec3 vP;\n#include <fog_pars_vertex>\nvoid main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `uniform float t; uniform vec3 deep, sky, sun, glint; varying vec3 vP;
      #include <common>
      #include <fog_pars_fragment>
      float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
      float wv(vec2 p) { return ns(p * .55 + t * vec2(.5, .3)) * .6 + ns(p * 1.6 - t * vec2(.7, .4)) * .28 + ${window.LITE ? '.06' : 'ns(p * 4.1 + t * vec2(.9, -.8)) * .12'}; }
      void main() { vec3 v = cameraPosition - vP; float far = length(v), e = .12 + far * .004; v /= far; vec2 p = vP.xz; float a = wv(p), k = 1.1 / (1. + far * .02); vec3 n = normalize(vec3((a - wv(p + vec2(e, 0.))) * k / e, 1., (a - wv(p + vec2(0., e))) * k / e)); float f = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.); vec3 c = mix(deep * (.75 + a * .5), sky, clamp(f, 0., .85)); float s = pow(max(dot(reflect(-v, n), sun), 0.), 140.); gl_FragColor = vec4(c + glint * s * .8, 1.);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
      #include <fog_fragment>
      }` }); W.tick.push(t => { m.uniforms.t.value = t; }); return m;
  }
  // 天空：照片全景，左右鏡射接成一圈。地平線在圖片由上往下 80% 的地方
  function panorama(sc, name, top, gain = '#ffffff', times = 2) {
    sc.background = lin(top); const map = photo(name); map.wrapS = T3.MirroredRepeatWrapping; map.repeat.x = times; const H = 300;
    const m = new T3.Mesh(new T3.CylinderGeometry(300, 300, H, 64, 1, true), new T3.MeshBasicMaterial({ map, color: lin(gain), side: T3.BackSide, fog: false, depthWrite: false })); m.renderOrder = 100; // 最後畫，被樹擋住的天空就不用算
    m.material.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = gl_Position.w;'); }; m.frustumCulled = false;
    m.onBeforeRender = (_r, _s, cam) => { const e = m.matrixWorld.elements; e[12] = cam.position.x; e[13] = cam.position.y + H * 0.3 - 3; e[14] = cam.position.z; }; sc.add(m); return m;
  }

  // 場景共用的工具：路線取樣、離賽道多遠、地面高度、擺放
  function site(T, seed, far) {
    const sc = new T3.Scene(), r = S.rng(seed), pts = [], cells = [], tick = [], texs = {}, o3 = new T3.Object3D(), mid = T.open ? 0 : 1; const tex = (n, wrap) => texs[n] = texs[n] || photo(n, wrap, wrap === 'map');
    for (let i = 0; i < T.n; i += 12) if (T.kind[i] !== 'O') { pts.push([T.x[i], -T.y[i], T.e[i], T.s[i]]); const z = S.zoneAt(T, T.s[i]); if (z && z.kind === 'fork') for (const l of [1, -1]) { const q = S.pose(T, l * S.LANE, T.s[i]); pts.push([q.x, -q.y, T.e[i], T.s[i]]); } } // 三岔路的兩條岔路旁邊也不能種東西
    const at = (s, o = 0) => { const q = Math.max(0, Math.min(T.len - 0.01, s)), p = S.pose(T, mid, q), d = s < 0 ? s : Math.max(0, s - T.len), x = (p.loop ? p.bx : p.x) + Math.cos(p.th) * d, y = (p.loop ? p.by : p.y) + Math.sin(p.th) * d; return { x: x - Math.sin(p.th) * o, z: -(y + Math.cos(p.th) * o), th: p.th, loop: p.loop, e: T.e[S.locate(T, q)[0]] }; };
    const dist = (x, z) => { let m = 1e9; for (const p of pts) { const a = p[0] - x, b = p[1] - z, d = a * a + b * b; if (d < m) m = d; } return Math.sqrt(m); };
    // 離賽道多遠，和那附近的路面高度（靠近兩段路之間時平順過渡）
    const near = (x, z) => { let m = 1e9, w = 0, h = 0, s = 0; for (const p of pts) { const a = p[0] - x, b = p[1] - z, d = a * a + b * b, k = 1 / ((d + 1) * (d + 1) * (d + 1)); if (d < m) { m = d; s = p[3]; } w += k; h += k * p[2]; } return [Math.sqrt(m), h / w, s]; };
    const used = new Map(), key = (x, z) => Math.floor(x / 20) + ',' + Math.floor(z / 20); // 圓形佔位，東西不互相重疊，也不靠近賽道
    const claim = (x, z, rad, clear) => { if (dist(x, z) < clear) return false; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const u of used.get(key(x + i * 20, z + j * 20)) || []) if (Math.hypot(u[0] - x, u[1] - z) < u[2] + rad) return false; const k = key(x, z); if (!used.has(k)) used.set(k, []); used.get(k).push([x, z, rad]); return true; };
    const keep = (m, x, z, rad, reach = far) => cells.push([m, x, z, rad + reach]);
    // list：{ x, y, z, ry, s, sx, sy, sz, c }，依位置分區各自成一個 InstancedMesh。reach 是多遠以內要畫
    const put = (geo, mat, list, reach) => {
      const zone = new Map(); for (const p of list) { const k = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL); if (!zone.has(k)) zone.set(k, []); zone.get(k).push(p); } const out = [];
      for (const L of zone.values()) { const m = new T3.InstancedMesh(geo, mat, L.length), c = new T3.Color(); L.forEach((p, i) => { const k = p.s || 1; o3.position.set(p.x, p.y || 0, p.z); o3.rotation.set(0, p.ry || 0, 0); o3.scale.set(k * (p.sx || 1), k * (p.sy || 1), k * (p.sz || 1)); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); if (list[0].c) m.setColorAt(i, c.copy(lin(p.c || WHITE))); }); m.frustumCulled = false; sc.add(m); out.push(m); keep(m, (Math.floor(L[0].x / CELL) + 0.5) * CELL, (Math.floor(L[0].z / CELL) + 0.5) * CELL, CELL * 0.72, reach); } if (!out.length) geo.dispose(); return out;
    };
    // 大網格依三角形位置切開，共用同一份頂點
    const split = m => { const g = m.geometry, P = g.attributes.position, ix = g.index.array, zone = new Map(); for (let i = 0; i < ix.length; i += 3) { const k = Math.floor(P.getX(ix[i]) / CELL) + ',' + Math.floor(P.getZ(ix[i]) / CELL); if (!zone.has(k)) zone.set(k, []); zone.get(k).push(ix[i], ix[i + 1], ix[i + 2]); } const box = new T3.Group(); for (const [k, L] of zone) { const q = new T3.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(L); const [a, b] = k.split(',').map(Number), y = P.getY(L[0]); q.boundingSphere = new T3.Sphere(new T3.Vector3((a + 0.5) * CELL, y, (b + 0.5) * CELL), CELL); const o = new T3.Mesh(q, m.material); o.castShadow = m.castShadow; o.receiveShadow = m.receiveShadow; if (m.material.userData.late) o.renderOrder = 50; box.add(o); keep(o, (a + 0.5) * CELL, (b + 0.5) * CELL, CELL * 0.72); } return box; };
    // 沿著路線拉一條帶子；a、b 是 [離中線多遠, 比路面高多少]
    const ribbon = (s0, s1, a, b, mat, per = 8) => { const p = [], uv = [], ix = []; let j = 0, last = null; for (let s = s0; s <= s1 + 1e-6; s += 1) { const u = typeof a === 'function' ? a(s) : a, v = typeof b === 'function' ? b(s) : b, A = at(s, u[0]), B = at(s, v[0]); if (A.loop) { last = 'O'; continue; } p.push(A.x, A.e + u[1], A.z, B.x, B.e + v[1], B.z); uv.push(0, s / per, 1, s / per); if (j) { const n = j * 2; ix.push(n - 2, n, n - 1, n, n + 1, n - 1); } last = s; j++; } if (j < 2) return; const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new T3.Mesh(g, mat); m.receiveShadow = true; sc.add(split(m)); };
    // 傾斜彎低的那一側，地面要跟著路面降下去，不然會蓋住車道
    const dip = (x, z, d, q) => { if (d > 18 || !T.bank) return 0; const i = S.locate(T, q)[0], a = T.th[i], o = -(x - T.x[i]) * Math.sin(a) + (-z - T.y[i]) * Math.cos(a); return Math.min(0, T.bank[i] * Math.max(-7, Math.min(7, o))) * (1 - ss(10, 18, d)); };
    // 地形：height(x, z, 離路多遠, 路面高) 回傳高度，tint(顏色, x, z, 高度, 離路多遠) 上色
    const terrain = ([x0, x1, z0, z1], height, tint) => {
      const G = 4, nx = Math.round((x1 - x0) / G), nz = Math.round((z1 - z0) / G), p = [], col = [], sp = [], ix = [], c = new T3.Color(), w = [0, 0, 0];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * G, z = z0 + j * G, [d, e, q] = near(x, z), h = height(x, z, d, e, q) - (1 - ss(6, 10, d)) * 0.4 + dip(x, z, d, q); p.push(x, h, z); c.set(WHITE); w[0] = w[1] = w[2] = 0; tint(c, w, x, z, h - e, d, q); col.push(c.r, c.g, c.b); sp.push(...w); if (i && j) { const a = j * (nx + 1) + i; ix.push(a - nx - 2, a - 1, a - nx - 1, a - nx - 1, a - 1, a); } }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); g.setAttribute('aSplat', new T3.Float32BufferAttribute(sp, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new T3.Mesh(g, soil(W, true)); m.receiveShadow = true; sc.add(split(m));
      const verge = soil(W, false); const cuts = [-60, ...(W.gaps || []).flat(), T.len + 90]; for (let i = 0; i < cuts.length; i += 2) for (const k of [-1, 1]) { const A = s => { const o = k * Math.max(8.5, S.half(T, s) + 5.5); return [o, GROUND - 0.35 + Math.min(0, lean(s) * o * 0.82)]; }, B = s => { const o = k * (S.half(T, s) + 1.35); return [o, lean(s) * o - 0.1]; }; ribbon(cuts[i], cuts[i + 1], k > 0 ? B : A, k > 0 ? A : B, verge); } // 路肩外的草坡，兩邊都讓正面朝上
    };
    const lean = s => T.bank ? T.bank[S.locate(T, Math.max(0, Math.min(T.len - 0.01, s)))[0]] : 0;
    const line = (p, color) => { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); sc.add(new T3.LineSegments(g, new T3.LineBasicMaterial({ color: lin(color) }))); };
    const low = []; // 俯視時要藏起來的東西：隧道、高架橋
    sc.onBeforeRender = (_r, _s, cam) => { const { x, y, z } = cam.position; for (const [m, a, b, d] of cells) { const q = Math.hypot(a - x, b - z); m.visible = q < d; if (m.userData.near) m.renderOrder = 1 + q / 1000; } const here = W.here = near(x, z), e = here[1]; const up = y - e >= 6; for (const g of low) if (up) g.visible = false; else if (!cells.some(c => c[0] === g)) g.visible = true; };
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]), area = [Math.min(...xs) - 130, Math.max(...xs) + 150, Math.min(...zs) - 120, Math.max(...zs) + 120];
    const floor = (x, z, d, e, height, q) => { const t = height(x, z, d, e, q) - (1 - ss(6, 10, d)) * 0.4 + dip(x, z, d, q); return d < 8.5 ? Math.max(t, e - 0.12 - 0.57 * Math.max(0, Math.min(1, (d - 3.7) / 4.8)) + dip(x, z, d, q)) : t; };
    const W = { floor, sc, r, at, dist, near, claim, put, ribbon, terrain, line, low, area, split, keep, tex, tick, drop: () => { for (const k in texs) { texs[k].fit = null; texs[k].dispose(); } } }; return W;
  }
  const noise = (x, z) => Math.sin(x * 0.071 + 1) * Math.cos(z * 0.083) * 0.5 + Math.sin(x * 0.19 + z * 0.13) * 0.22 + Math.sin(x * 0.037 - z * 0.051 + 2) * 0.45;
  const day = (sc, ground, sunColor, dir, sunI, hemi) => { const sun = ART.lights(sc, { ground, hemi, sun: sunColor, sunI }); sun.position.set(...dir); const k = window.LITE ? 2.5 : 1; sun.shadow.normalBias = 0.01 * k; sun.shadow.bias = -0.0003 * k; return sun; }; // 影子圖變小一半，偏移要跟著放大，側牆才不會有細紋
  // 沿路種東西。pick(位置, s, 離路多遠) 回傳 [圖集格, 高度] 或 null；near0 是離路最近距離，wide 是往外多遠
  function plant(W, T, n, height, [near0, wide], gap, pick) { const { r, at, near, claim } = W, out = []; for (let i = 0; i < n; i++) { const s = -50 + r() * (T.len + 130), q = r(), k = r() < 0.5 ? 1 : -1, p = at(s, k * (near0 + q * q * wide)), [d, e, sn] = near(p.x, p.z); if (d < near0 - 0.3) continue; const L = pick(p, s, d, k); if (!L || gap && !claim(p.x, p.z, gap, near0 - 0.3)) continue; out.push({ k: sn, d, x: p.x, y: W.floor(p.x, p.z, d, e, height, sn) - 0.03 * L[1], z: p.z, cell: L[0], s: L[1] * (0.75 + r() * 0.5), w: 0.9 + r() * 0.25, flip: r() < 0.5, v: r() }); } return out; }
  // 草叢：貼著路肩長，遮掉路邊的硬邊
  function tufts(W, T, n, height, tint, cells, ok) { const { r, at, near } = W, out = []; for (let i = 0; i < n; i++) { const g = r() * (T.len + 90) / 6.5 | 0, k = r() < 0.5 ? 1 : -1, s = -40 + g * 6.5 + (k > 0 ? 2.4 : 0) + (r() + r() - 1) * 2.6, p = at(s, k * (3.35 + r() * r() * 7)), [d, e, sn] = near(p.x, p.z); if (d < 3.25 || p.loop || ok && !ok(p, s, d)) continue; const y = W.floor(p.x, p.z, d, e, height, sn); out.push({ k: sn, d, x: p.x, y: y - 0.05, z: p.z, cell: cells[r() * cells.length | 0], s: 0.5 + r() * 0.75, flip: r() < 0.5, v: r() }); } cards(W, 'forest-near', out, { reach: 45, tint, sway: 0.03, base: 0.6, thin: true }); }
  // 隧道：裡面有燈；俯視時隱藏，才看得到車。s0 到 s1 要是平的直線
  function tunnel(W, s0, s1, title) {
    const a = W.at(s0), g = new T3.Group(), len = s1 - s0, R = 6.2, half = (rad, b, m) => { const o = new T3.Mesh(new T3.CylinderGeometry(rad, rad, b, 22, 1, true, 0, Math.PI), m); o.rotation.z = Math.PI / 2; o.rotation.x = 0; o.position.x = len / 2; o.castShadow = true; return o; };
    g.add(half(R, len, std({ color: lin('#8d9199'), side: T3.DoubleSide })), half(R + 2.6, len - 0.6, std({ color: lin('#8a8f78'), map: W.tex('forest', 'map'), side: T3.DoubleSide })));
    const stone = graphic(512, 256, c => { const q = S.rng(8); c.fillStyle = '#a49a8a'; c.fillRect(0, 0, 512, 256); for (let y = 0; y < 8; y++) for (let x = -1; x < 9; x++) { c.fillStyle = ['#b3a998', '#968c7d', '#a79d8c'][q() * 3 | 0]; c.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } }); stone.wrapS = stone.wrapT = T3.RepeatWrapping; stone.repeat.set(0.12, 0.12);
    const shape = new T3.Shape(); shape.moveTo(-12, -1); shape.lineTo(-12, 8.8); shape.lineTo(12, 8.8); shape.lineTo(12, -1); shape.lineTo(R, -1); shape.lineTo(R, 0); shape.absarc(0, 0, R, 0, Math.PI, false); shape.lineTo(-R, -1); shape.closePath(); const wall = std({ map: stone });
    for (const x of [0, len]) { const o = new T3.Mesh(new T3.ExtrudeGeometry(shape, { depth: 0.7, bevelEnabled: false, curveSegments: 20 }), wall); o.rotation.y = Math.PI / 2; o.position.x = x - 0.35; g.add(o); }
    const name = new T3.Mesh(new T3.PlaneGeometry(5.6, 1.2), std({ map: graphic(512, 112, c => { c.fillStyle = '#1c5a3a'; c.fillRect(0, 0, 512, 112); c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(8, 8, 496, 96); c.fillStyle = '#fff'; c.font = '900 64px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(title, 256, 60); }) })); name.rotation.y = -Math.PI / 2; name.position.set(-0.4, 7.6, 0); g.add(name);
    const lamp = new T3.MeshBasicMaterial({ color: lin('#ffd98a') }), lg = box(1.3, 0.12, 0.3); for (let x = 1.5; x < len; x += 4) for (const k of [-1, 1]) { const o = new T3.Mesh(lg, lamp); o.position.set(x, 4.6, k * 3.95); g.add(o); }
    g.position.set(a.x, a.e + GROUND, a.z); g.rotation.y = a.th; W.sc.add(g); W.low.push(g);
    return (x, z) => { const dx = x - a.x, dz = z - a.z, u = dx * Math.cos(a.th) - dz * Math.sin(a.th), v = dx * Math.sin(a.th) + dz * Math.cos(a.th); return u > 0.5 && u < len - 0.5 ? Math.abs(v) : 1e9; }; // 離隧道中線多遠
  }
  // ---- 黑森林長路：林間起跑、巨木分岔、小溪獨木橋、樹洞與石縫、草原決戰。1 單位約 15 公分，鏡頭貼地 ----
  // 沿著一串點拉出一根有粗細的圓木（樹幹、樹根、樹枝）。ref 是不和行進方向平行的參考方向
  function bole(P, R, mat, ref, seg = 14, per = 5, inside = false) {
    const p = [], uv = [], ix = [], t = new T3.Vector3(), a = new T3.Vector3(), b = new T3.Vector3(); let len = 0;
    P.forEach((c, i) => { t.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); a.crossVectors(t, ref).normalize(); b.crossVectors(a, t); if (i) len += c.distanceTo(P[i - 1]);
      for (let j = 0; j <= seg; j++) { const g = j / seg * Math.PI * 2, k = R[i] * (1 + 0.05 * Math.sin(g * 5 + len * 0.35) + 0.035 * Math.sin(g * 9 - len * 0.8)); p.push(c.x + (a.x * Math.cos(g) + b.x * Math.sin(g)) * k, c.y + (a.y * Math.cos(g) + b.y * Math.sin(g)) * k, c.z + (a.z * Math.cos(g) + b.z * Math.sin(g)) * k); uv.push(j / seg * Math.max(1, Math.round(R[i] * 6.28 / per)), len / per); if (i && j) { const n = i * (seg + 1) + j, m = n - seg - 1; if (inside) ix.push(m - 1, m, n - 1, n - 1, m, n); else ix.push(m - 1, n - 1, m, n - 1, n, m); } } });
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new T3.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
  function forest(T) {
    const W = site(T, 4303, 170), { sc, r, at, near, claim } = W, Z = n => T.zones.find(z => z.tag === n), LOGZ = Z('log'), BR = Z('bridge'), HO = Z('hollow'), CL = Z('cleft'), mead = T.wides[0].a - 26, V3 = (x, y, z) => new T3.Vector3(x, y, z), UP = V3(0, 1, 0);
    W.soil = { rock: 'streambed', sand: 'meadow' };
    const woods = { fog: lin('#7fb58a'), sky: lin('#679232'), near: 20, far: 150 }, field = { fog: lin('#cfe0c4'), sky: lin('#5aa7e0'), near: 45, far: 230 }; sc.fog = new T3.Fog(woods.fog.clone(), woods.near, woods.far);
    const wood0 = panorama(sc, 'back-forest', '#679232'), far = panorama(sc, 'back-meadow', '#679232'); far.material.transparent = true; far.renderOrder = -9;
    const sun = day(sc, '#486793', '#fff1ca', [7, 12, -9], 1.25, 0.56), hemi = sc.children.filter(o => o.isLight && o !== sun), power = hemi.map(o => o.intensity), sunI = sun.intensity, bark = std({ map: W.tex('bark', 'map') }), bark2 = std({ map: W.tex('bark', 'map'), side: T3.DoubleSide }), rings = std({ map: W.tex('logend', 'map') });
    const reach = (m, s, d) => { const p = at(s); W.keep(m, p.x, p.z, d, 130); sc.add(m); return m; };
    // 小溪：從獨木橋下垂直穿過，彎彎曲曲
    const mid = (BR.a + BR.b) / 2, b0 = at(mid), cs = Math.cos(b0.th), sn = Math.sin(b0.th), creek = (x, z) => { const dx = x - b0.x, dz = z - b0.z, u = dx * cs - dz * sn, v = dx * sn + dz * cs; return [Math.abs(u - Math.sin(v * 0.07) * 7 * ss(6, 30, Math.abs(v))), v, u]; };
    const dug = (x, z) => { const [u, v] = creek(x, z); return (1 - ss(6.5, 13, u)) * (1 - ss(75, 95, Math.abs(v))); };
    const height = (x, z, d, e, q) => { const k = ss(5, 20, d), n = noise(x, z), m = ss(mead - 10, mead + 40, q); return e + GROUND + k * ((1 - m) * (ss(9, 95, d) * 22 + n * 4) + m * (ss(40, 130, d) * 9 + n * 0.9) + noise(x * 2.1, z * 1.9) * 0.9) * (1 - dug(x, z)) - dug(x, z) * 4.2; };
    W.gaps = [[mid - 13, mid + 13]];
    W.terrain(W.area, height, (c, w, x, z, h, d, q) => { const m = ss(mead - 10, mead + 30, q); c.setRGB(0.56, 1.3, 1.1).lerp(new T3.Color(1.35, 1.56, 0.65), ss(0.1, 0.9, noise(z * 1.7, x * 1.3)) * 0.5); c.multiplyScalar((0.68 + 0.47 * ss(-0.15, 0.32, noise(x * 3, z * 3))) * (1 - 0.31 * ss(7, 13, d))); c.lerp(new T3.Color(1.2, 1.15, 0.85), m); w[0] = (1 - m) * (0.45 + 0.5 * ss(-0.3, 0.4, noise(x * 1.9, z * 2.2))); w[2] = m; const k = dug(x, z); if (k > 0.05) { w[1] = k; w[0] *= 1 - k; c.lerp(new T3.Color(1, 1, 1), k); } });
    const wood = (p, s) => s < mead - 4 && dug(p.x, p.z) < 0.1, tint = '#fffdf3', inHole = s => s > HO.a - 4 && s < HO.b + 4, inCleft = s => s > CL.a - 2 && s < CL.b + 2;
    // 大樹：樹幹是車長的 5 到 10 倍，賽道在它們之間繞
    const giants = plant(W, T, 2600, height, [13, 60], 6.5, (p, s, d) => !wood(p, s) || inHole(s) && d < 30 || inCleft(s) && d < 24 ? null : [r() * 4 | 0, 38]);
    cards(W, 'trunks', giants, { tint: '#e9efdc', reach: 150, base: 0.8 });
    cards(W, 'forest-near', plant(W, T, 5200, height, [6.4, 55], 1.4, (p, s, d) => { if (!wood(p, s) || (inHole(s) || inCleft(s)) && d < 17) return null; const q = r(); return q < 0.42 ? [0, 3.4] : q < 0.78 ? [2, 4.2] : q < 0.9 ? [3, 4] : [6, 3.6]; }), { tint, reach: 105, base: 0.5, sway: 0.02, thin: true });
    cards(W, 'forest-near', plant(W, T, 620, height, [4.4, 7], 0.6, (p, s, d) => { if (!wood(p, s) || inHole(s) || inCleft(s)) return null; const q = r(); return q < 0.34 ? [5, 1.5] : q < 0.5 ? [4, 0.9] : q < 0.76 ? [7, 1] : q < 0.84 ? [3, 2.2] : q < 0.94 ? [6, 2.4] : [1, 1.2]; }), { tint, reach: 70, base: 0.7 });
    tufts(W, T, 4600, height, tint, [0, 0, 1], (p, s) => wood(p, s) && !inHole(s) && !inCleft(s));
    { // 樹冠縫隙的光束。省力模式隔一道留一道
      let beam = 0;
      const m = new T3.MeshBasicMaterial({ map: graphic(64, 256, c => { const g = c.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, '#000'); g.addColorStop(0.5, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 256); const h = c.createLinearGradient(0, 0, 0, 256); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = h; c.fillRect(0, 0, 64, 256); }), color: lin('#ffe9a8'), transparent: true, opacity: 0.2, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, fog: false }), g = new T3.PlaneGeometry(1, 1);
      for (let s = 20; s < mead - 20; s += 34) { const p = at(s, (r() < 0.5 ? -1 : 1) * (7 + r() * 8)); if (p.loop || inHole(s)) continue; const o = new T3.Mesh(g, m); o.scale.set(3 + r() * 4, 30, 1); if (window.LITE && beam++ % 2) continue; o.position.set(p.x, p.e + 12, p.z); o.rotation.set(0, p.th - Math.PI / 2, 0.32); W.keep(o, p.x, p.z, 4, 90); sc.add(o); }
    }
    { // 倒下的巨木：左線的軌道鋪在樹幹上，到斷口飛出去，落在後半截
      const cut = LOGZ.a + S.LOG.cut * (LOGZ.b - LOGZ.a), path = (a, b, most) => { const P = [], R = []; for (let s = a; s <= b + 0.01; s += (b - a) / Math.ceil((b - a) / 1.5)) { const q = S.pose(T, S.LANE, s, 1), k = Math.max(0.45, Math.min(most, S.branch(T, 1, s).o + 0.25)); P.push(V3(q.x, q.h - k * 1.06 - 0.06, -q.y)); R.push(k); } return [P, R]; };
      const cap = (c, t, k) => { const m = new T3.Mesh(new T3.CircleGeometry(k, 18), rings), u = m.geometry.attributes.uv; m.position.copy(c); m.lookAt(c.clone().add(t)); u.needsUpdate = true; reach(m, cut, 4); };
      let [P, R] = path(LOGZ.a + 14, cut, 3.5); reach(bole(P, R, bark, UP, 18), cut - 25, 40); const t = P[P.length - 1].clone().sub(P[P.length - 2]).normalize(); cap(P[P.length - 1], t, R[R.length - 1]);
      [P, R] = path(cut + S.LOG.drop, LOGZ.b - 11, 2.7); reach(bole(P, R, bark, UP, 18), cut + 20, 30); cap(P[0], P[0].clone().sub(P[1]).normalize(), R[0]);
      // 地面兩條線從樹根拱門下面鑽過去
      for (const [l, s, k] of [[0, LOGZ.a + 44, 0.75], [-1, LOGZ.a + 50, 0.6], [0, LOGZ.a + 66, 0.55], [-1, LOGZ.a + 72, 0.8]]) { const q = S.pose(T, l * S.LANE, s, l), n = V3(-Math.sin(q.th), 0, -Math.cos(q.th)), d = V3(Math.cos(q.th), 0, -Math.sin(q.th)), A = [], B = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI, w = 2.9 + 0.5 * Math.sin(i); A.push(V3(q.x, q.h - 1, -q.y).addScaledVector(n, -Math.cos(a) * w).addScaledVector(d, Math.sin(i * 0.8 + s) * 0.35).add(V3(0, Math.sin(a) * 6.2, 0))); B.push(k * (1.25 - 0.45 * Math.sin(a))); } reach(bole(A, B, bark, d, 9, 3), s, 6); }
    }
    { // 獨木橋、溪水、水花
      const P = [], R = []; for (let s = mid - 19; s <= mid + 19.1; s += 2) { const q = at(s); P.push(V3(q.x, q.e - 1.5, q.z)); R.push(1.32 + 0.08 * Math.sin(s)); } reach(bole(P, R, bark, UP, 14), mid, 20);
      const o = new T3.Mesh(new T3.PlaneGeometry(34, 190), water(W, { deep: '#1c6f74', sky: '#a9e6d8', dir: [0.42, 0.6, 0.5], glint: '#fffbe6' })); o.rotation.order = 'YXZ'; o.rotation.set(-Math.PI / 2, b0.th, 0); o.position.set(b0.x, b0.e + GROUND - 2.5, b0.z); reach(o, mid, 95);
      const L = []; for (let i = 0; i < 260; i++) { const v = (r() - 0.5) * 130, u = (r() - 0.5) * 22, x = b0.x + u * cs + v * sn, z = b0.z - u * sn + v * cs, [c] = creek(x, z), [d, e, q] = near(x, z); if (d < 3.2 || !claim(x, z, 0.9, 3)) continue; const rim = c > 6, y = rim ? W.floor(x, z, d, e, height, q) : b0.e + GROUND - 2.65, k = r(); const [cell, s] = rim ? k < 0.4 ? [1, 4.2] : k < 0.7 ? [2, 4.6] : [7, 3.4] : k < 0.35 ? [0, 1.8] : k < 0.65 ? [4, 2.6] : k < 0.88 ? [5, 1.3] : [6, 2.6]; L.push({ k: q, d, x, z, y: y - 0.06, cell, s: s * (0.75 + r() * 0.5), flip: r() < 0.5, v: r() }); } cards(W, 'stream-near', L, { tint, reach: 95, base: 0.75 });
      const sp = cards(W, 'stream-near', [-5.5, -2.6, 2.4, 5].map((v, i) => { const u = [-3, 3.6, -4.2, 2][i]; return { x: b0.x + u * cs + v * sn, z: b0.z - u * sn + v * cs, y: b0.e + GROUND - 2.6, cell: 3, s: 2.4, flip: i % 2, v: 0.9 }; }), { tint: '#ffffff', reach: 80, base: 1 }); W.tick.push(t => { for (const m of sp.out) m.position.y = -1.1 + 1.1 * Math.abs(Math.sin(t * 2.6)); }); // 濺起來的水花
    }
    { // 空心樹洞：裡面昏暗，苔蘚和香菇自己發光
      const a = HO.a + 5, b = HO.b - 5, P = [], Q = [], p0 = at((a + b) / 2), inner = std({ map: W.tex('hollowin', 'map'), side: T3.DoubleSide, emissiveMap: W.tex('hollowin', 'map'), emissive: lin('#ffffff'), emissiveIntensity: 0.85 });
      for (let s = a; s <= b + 0.1; s += 2) { const q = at(s); P.push(V3(q.x, q.e - 0.6, q.z)); } const n = P.length; W.low.push(reach(bole(P, P.map((_, i) => 5.5 + 0.35 * Math.sin(i * 1.7)), inner, UP, 22, 6, true), (a + b) / 2, 14)); const shell = bole(P, P.map((_, i) => 9.5 + Math.sin(i)), bark2, UP, 18, 7); reach(shell, (a + b) / 2, 14); W.low.push(shell);
      const face = std({ map: W.tex('hollow'), alphaTest: 0.5, side: T3.DoubleSide }), H = 30; for (const [s, k] of [[a - 0.3, 1], [b + 0.3, -1]]) { const q = at(s), m = new T3.Mesh(new T3.PlaneGeometry(H, H), face); m.position.set(q.x, q.e + GROUND - 0.5 + H / 2, q.z); m.rotation.y = q.th - k * Math.PI / 2; reach(m, s, 16); W.low.push(m); }
      const L = [], G = []; for (let s = a + 1; s < b; s += 0.9) for (const k of [-1, 1]) { const q = at(s, k * (2.6 + r() * 1.9)), c = [0, 0, 1, 2, 2, 6][r() * 6 | 0]; G.push({ x: q.x, z: q.z, y: q.e + GROUND, cell: c, s: [1.5, 1.9, 1.1, 0, 0, 0, 0.8][c] * (0.8 + r() * 0.5), flip: r() < 0.5, v: r() }); if (r() < 0.45) { const h = 1.3 + r() * 1.2, w = at(s, k * (1 + r() * 2.6)); L.push({ x: w.x, z: w.z, y: q.e + 4.7 - h, cell: r() < 0.5 ? 3 : 7, s: h, flip: r() < 0.5, v: r() }); } } cards(W, 'glow-near', G, { tint: '#ffffff', reach: 70, base: 1 }); cards(W, 'glow-near', L, { tint: '#8fa79a', reach: 70, base: 1 });
      W.dark = s => ss(a - 3, a + 5, s) * (1 - ss(b - 3, b + 6, s));
    }
    { // 兩塊巨石的縫隙
      const stone = std({ map: W.tex('boulder', 'map') }), rock = (s, k, w, h, d) => { const g = new T3.BoxGeometry(w, h, d, 9, 8, 6), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { let x = p.getX(i) / w, y = p.getY(i) / h + 0.5, z = p.getZ(i) / d; const c = 1 - 0.34 * y * y, f = 1 - 0.2 * (2 * x) * (2 * x), n = noise(x * 60 + s, y * 50 + z * 70) * 0.5; p.setXYZ(i, x * w * (1 - 0.18 * y), y * h * (1 - 0.35 * x * x) + n, (z * c * f) * d + n * 0.8); u.setXY(i, u.getX(i) * 2.4, u.getY(i) * 2); } g.computeVertexNormals(); const q = at(s, k * (2.35 + d / 2)), m = new T3.Mesh(g, stone); m.position.set(q.x, q.e + GROUND - 0.6, q.z); m.rotation.y = q.th; m.castShadow = m.receiveShadow = true; reach(m, s, w); };
      rock(CL.a + 10, 1, 20, 15, 11); rock(CL.a + 14, -1, 22, 18, 12); rock(CL.b - 6, 1, 15, 11, 9); rock(CL.b - 3, -1, 12, 9, 8);
      cards(W, 'boulders', plant(W, T, 260, height, [8, 26], 3.6, (p, s, d) => !wood(p, s) || inHole(s) && d < 18 || inCleft(s) && d < 15 || !(Math.abs(s - (CL.a + CL.b) / 2) < 60 || r() < 0.12) ? null : [r() * 4 | 0, 6 + r() * 4]), { tint, reach: 120, base: 0.7 });
    }
    { // 草原：兩邊的草像峽谷，風吹草浪
      const L = []; for (let s = mead + 4; s < T.len + 95; s += 1.5) for (const k of [-1, 1]) for (const [o, h] of [[2.3, 3.4], [4.6, 5.2], [8.5, 6.6], [14, 7.4], [22, 7.6]]) { if (o > 10 && r() < 0.35) continue; const p = at(s + r() * 1.4, k * (S.half(T, Math.min(T.len - 1, s)) + o + r() * 1.6)), [d, e, q] = near(p.x, p.z); if (d < S.half(T, q) + 2 || q < mead) continue; const c = r(); L.push({ k: q, d, x: p.x, z: p.z, y: W.floor(p.x, p.z, d, e, height, q) - 0.12, cell: c < 0.2 ? 0 : c < 0.42 ? 1 : c < 0.66 ? 2 : c < 0.75 ? 3 : c < 0.81 ? 4 : c < 0.87 ? 5 : c < 0.92 ? 6 : 7, s: h * (0.8 + r() * 0.45) * ss(mead - 8, mead + 24, s), w: 1.1, flip: r() < 0.5, v: r() }); }
      cards(W, 'meadow-near', L, { tint: '#fff8e2', reach: 95, base: 0.45, sway: 0.07, thin: true });
      const p = at(T.len + 75, 0), [d, e, q] = near(p.x, p.z); cards(W, 'lone-tree', [{ x: p.x, z: p.z, y: W.floor(p.x, p.z, d, e, height, q) - 1, cell: 0, s: 58, v: 0.6 }], { tint: '#fffaf0', reach: 250, base: 0.9 }); // 終點後面的孤樹
    }
    signs(W, [[52, 1, '黑森林', '#175a3a'], [LOGZ.a - 46, 1, '巨木分岔', '#9a1f28'], [BR.a - 40, -1, '獨木橋', '#1c4d94'], [CL.a - 46, 1, '小心落石', '#c99a14'], [mead + 8, -1, '草原決戰', '#9a1f28']]);
    const draw = sc.onBeforeRender; let last = -1; sc.onBeforeRender = (a, b, cam) => { // 走出森林：天空、霧、光線換成草原；樹洞裡變暗
      draw(a, b, cam); const s = W.here[2] + 5, k = ss(mead - 34, mead + 22, s), dark = W.dark(s); if (Math.abs(k + dark * 2 - last) < 1e-4) return; last = k + dark * 2;
      far.material.opacity = k; far.visible = k > 0.001; wood0.visible = k < 0.999; const f = sc.fog; f.color.copy(woods.fog).lerp(field.fog, k).multiplyScalar(1 - 0.75 * dark); f.near = woods.near + (field.near - woods.near) * k; f.far = woods.far + (field.far - woods.far) * k; sc.background.copy(woods.sky).lerp(field.sky, k); sun.intensity = sunI * (1 - 0.85 * dark) * (1 + 0.12 * k); hemi.forEach((o, i) => { o.intensity = power[i] * (1 - 0.55 * dark); });
    };
    return { scene: sc, sun, drop: W.drop, update(t) { if (!calm.matches) W.tick.forEach(f => f(t)); } };
  }
  // 手寫紙牌：厚紙板插在兩根冰棒棍上
  const signs = (W, list) => list.forEach(([s, k, text, ink]) => { const p = W.at(s, k * 4.7), g = new T3.Group(), wood = std({ color: lin('#e2bd84') }), card = std({ color: lin('#b98a55') }), m = new T3.Mesh(box(2.7, 1.15, 0.07), [card, card, card, card, std({ map: graphic(512, 218, c => { const q = S.rng(text.length * 7 + s); c.fillStyle = '#f3e3bd'; c.fillRect(0, 0, 512, 218); for (let y = 6; y < 218; y += 12) { c.fillStyle = 'rgba(150,104,52,.1)'; c.fillRect(0, y, 512, 4); } c.strokeStyle = ink; c.lineWidth = 9; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 4, e = a | 0, f = a - e, x = e === 0 ? f : e === 1 ? 1 : e === 2 ? 1 - f : 0, y = e === 0 ? 0 : e === 1 ? f : e === 2 ? 1 : 1 - f; c[i ? 'lineTo' : 'moveTo'](18 + x * 476 + q() * 5, 18 + y * 182 + q() * 5); } c.stroke(); c.fillStyle = ink; c.font = '900 96px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(256, 114); c.rotate(-0.025); c.fillText(text, 0, 0, 430); }) }), card]); m.position.y = 1.9; m.rotation.z = (s % 3 - 1) * 0.03; m.castShadow = true; g.add(m); for (const x of [-0.8, 0.8]) { const q = new T3.Mesh(box(0.3, 2.6, 0.06), wood); q.position.set(x, 1.1, -0.07); q.castShadow = true; g.add(q); } g.position.set(p.x, p.e - 0.2, p.z); g.rotation.y = p.th - Math.PI / 2 + k * 0.25; if (window.LITE) g.traverse(o => { o.castShadow = false; }); W.sc.add(g); W.keep(g, p.x, p.z, 4, 90); });

  // ---- 海岸山路 ----
  function coast(T) {
    const W = site(T, 4101, 220), { sc, r, at, near, claim, put } = W, [m1, m2] = T.marks, haze = '#a9d8f2', xa = at(m1).x, tunA = m2 + 18, tunB = m2 + 58, town = m2 + 330, xt = at(town).x; sc.fog = new T3.Fog(lin(haze), 50, 225); panorama(sc, 'back-beach', '#005be2'); const sun = day(sc, '#486793', '#fff1ca', [6, 11, 9], 1.25, 0.58);
    const inTun = tunnel(W, tunA, tunB, '旋風隧道'), area = W.area, base = at(0).e; area[3] += 60;
    // 海岸線：附近路線最靠海的位置（z 最大），抹平後才順
    const lx = at(m1 * 0.62).x, rim = []; for (let x = area[0]; x <= area[1]; x += 4) { let m = -1e9; for (let s = -100; s < T.len + 120; s += 4) { const p = at(s); if (Math.abs(p.x - x) < 18) m = Math.max(m, p.z); } rim.push(m); } const edge = x => { const f = Math.max(0, Math.min(rim.length - 1.001, (x - area[0]) / 4)), i = f | 0; return rim[i] + (rim[i + 1] - rim[i]) * (f - i); };
    const height = (x, z, d, e) => {
      const tun = inTun(x, z), n = noise(x, z); if (tun < 70 && tun > 10.4) return e + GROUND + 9.5 + ss(8, 40, tun) * 8 + n * 3 * ss(9, 20, tun);
      const mt = ss(xa - 30, xa + 70, x) * (1 - ss(xt - 60, xt + 40, x)), field = ss(xt - 40, xt + 40, x), out = z - edge(x), k = ss(6.5, 20, d), far = ss(9, 85, d);
      const cape = out > 0 ? Math.exp(-(((x - lx) / 24) ** 2 + ((out - 46) / 15) ** 2)) : 0; // 突出的海岬，燈塔在上面
      if (out > 0) { const sea = 1 - ss(xa - 10, xa + 70, x); const land = mt * (-5 * ss(10, 40, d) + 13 * ss(45, 110, d) + n * 4) + field * ss(60, 110, d) * 12 + n * 0.5; return e + GROUND + k * land * (1 - sea) - sea * (ss(7, 15, out) * (1.5 + e - base) + ss(15, 36, out) * 6) + sea * cape * (13 + n * 2.5); }
      const wall = (1 - mt) * (1 - field) * ss(6.4, 10.5, d) * ss(-0.35, 0.1, Math.sin(x * 0.23) + n * 0.5) * 4.2; // 陸側岩壁，隔一段留凹口
      return e + GROUND + wall + k * Math.max(-0.2, (1 - field) * (3 + 17 * far + n * 5) * (0.7 + mt * 0.5) + field * (ss(52, 110, d) * 16 + n * 0.3));
    };
    W.terrain(area, height, (c, w, x, z, h, d) => { const shore = x < xa + 20 && z > edge(x); c.setRGB(0.56, 1.48, 1.27).lerp(new T3.Color(1.35, 1.56, 0.65), (x > xt - 20 ? 0.75 : 0.4) * ss(-0.2, 0.8, noise(z * 1.7, x * 1.3))); c.multiplyScalar(0.68 + 0.47 * ss(-0.15, 0.32, noise(x * 3, z * 3))); if (shore) { c.lerp(new T3.Color(1.12, 1.08, 1), ss(6, 9, d)); w[2] = ss(6, 9, d); if (h > -3 && Math.abs(x - lx) < 60 && z - edge(x) > 22) { w[2] = 0; w[1] = 1 - ss(2, 5, h); if (h > 3) c.setRGB(0.62, 1.4, 1.1); } } else { if (x < xa && d > 6.4 && d < 13 && h > 1.2) w[1] = 1; w[0] = ss(3, 9, h) * (x > xt ? 0.2 : 0.45); if (h > 3) w[1] = ss(0.5, 0.8, noise(x * 2.3, z * 2.1)); } });
    const ocean = new T3.Mesh(new T3.PlaneGeometry(1050, 820), water(W, { deep: '#0f7fb4', sky: '#8fdcf5', dir: [0.42, 0.5, 0.63], glint: '#fffbe6' })); ocean.rotation.x = -Math.PI / 2; ocean.position.set(xa - 390, base - 1.35, edge(100) + 400); sc.add(ocean);
    const tint = '#fffdf3', view = s => (s % 60 + 60) % 60 < 20; // 山路彎外每隔一段開一扇海景窗
    const sandy = p => p.x < xa + 20 && p.z > edge(p.x);
    cards(W, 'forest-near', plant(W, T, 4600, height, [7.2, 60], 1.5, (p, s, d, k) => { if (inTun(p.x, p.z) < 9 || sandy(p) || p.x > xt - 12 && d < 16 || p.x > xa - 20 && k > 0 && view(s) && d < 40) return null; const q = r(); return q < 0.55 ? [0, 3.4] : q < 0.8 ? [2, 3.6] : q < 0.92 ? [3, 3.9] : [1, 2.2]; }), { tint, reach: 130, base: 0.5, sway: 0.02 });
    cards(W, 'beach-near', plant(W, T, 2200, height, [4.8, 22], 1.5, (p, s, d) => { if (!sandy(p) || s > m1) return null; const q = r(); return q < 0.2 ? [0, 0.9] : q < 0.36 ? [1, 0.9] : q < 0.5 ? [5, 1] : q < 0.64 ? [7, 1.5] : d < 7 ? null : q < 0.78 ? [2, 2.6] : q < 0.87 ? [3, 2.1] : q < 0.94 ? [4, 2.9] : [6, 2]; }).filter(o => o.y > base - 1.2), { tint, reach: 110, base: 0.8 }); // 泡在海裡的不放
    cards(W, 'forest-near', plant(W, T, 700, height, [4.8, 10], 0.6, (p, s, d) => { if (inTun(p.x, p.z) < 9 || sandy(p) || p.x > xt - 12) return null; const q = r(); return q < 0.4 ? [3, 2] : q < 0.6 ? [1, 1.2] : q < 0.8 ? [5, 1.3] : [7, 0.9]; }), { tint, reach: 80, base: 0.7 });
    cards(W, 'city-near', plant(W, T, 420, height, [4.6, 3.6], 1.3, (p, s) => s < town ? null : [[7, 2.6], [5, 2.2], [0, 0.85], [2, 2.8], [6, 1.1], [3, 5.6]][r() * 6 | 0]), { tint, reach: 90, base: 0.75 });
    tufts(W, T, 5200, height, tint, [0, 0, 1], p => inTun(p.x, p.z) > 9 && !(p.x < xa && p.z > edge(p.x)) && p.x < xt - 10);
    // 燈塔
    put(merge([[cyl(0.95, 1.4, 7, 24), '#e9e6dc', 0, 4.8, 0], [cyl(1.16, 1.26, 1.4, 24), '#a8342f', 0, 4.8, 0], [cyl(1.5, 1.5, 0.2, 24), '#3a4048', 0, 8.4, 0], [cyl(0.7, 0.7, 1.1, 18), '#d9d2b4', 0, 9, 0], [cone(1, 0.9, 24), '#8e2f2b', 0, 10, 0]]), std({ vertexColors: true }), [lx].map(x => { const z = edge(x) + 46, [d, e] = near(x, z); return { x, z, y: height(x, z, d, e) - 0.5, s: 0.95 }; }));
    // 小鎮：照片立面的透天厝、電線桿
    const shops = [0, 1, 2, 3].map(n => ({ n, list: [] })); for (let s = town; s < T.len + 30; s += 4) for (const k of [-1, 1]) { const p = at(s, k * 13.5), [d] = near(p.x, p.z); if (d > 12.8 && claim(p.x, p.z, 5.9, 12.8)) shops[r() * 4 | 0].list.push({ x: p.x, y: p.e + GROUND - 0.3, z: p.z, ry: p.th + (k > 0 ? 0 : Math.PI), sy: 0.9 + r() * 0.25 }); }
    const walls = ['#3f7fc4', '#d9674f', '#e3bd3a', '#46b58c'].map(w => std({ map: graphic(256, 320, c => { c.fillStyle = w; c.fillRect(0, 0, 256, 320); c.fillStyle = 'rgba(20,30,90,.16)'; for (let y = 8; y < 320; y += 14) c.fillRect(0, y, 256, 2); c.fillRect(196, 0, 60, 320); for (const [x, y] of [[40, 44], [150, 44], [40, 150], [150, 150], [94, 244]]) { c.fillStyle = 'rgba(20,30,90,.35)'; c.fillRect(x + 5, y + 6, 58, 64); c.fillStyle = '#fff8ea'; c.fillRect(x, y, 58, 64); c.fillStyle = '#4d93c9'; c.fillRect(x + 6, y + 6, 46, 52); c.fillStyle = '#a5dcf5'; c.beginPath(); c.moveTo(x + 6, y + 6); c.lineTo(x + 36, y + 6); c.lineTo(x + 6, y + 44); c.fill(); c.fillStyle = '#fff8ea'; c.fillRect(x + 27, y, 4, 64); } }) })), roof = std({ color: lin('#b5563f') }); for (const q of shops) put(box(11.6, 15, 9).translate(0, 7.5, 0), [walls[q.n], walls[q.n], roof, roof, std({ map: W.tex('shop' + q.n), color: lin('#ffffff') }), walls[q.n]], q.list);
    for (const k of [-1, 1]) W.ribbon(town - 4, T.len + 34, [k * 6.4, -0.06], [k * 2.75, -0.06], std({ map: W.tex('paving', 'map'), side: T3.DoubleSide }), 4);
    signs(W, [[60, 1, '海岸公路', '#1c4d94'], [m1 + 22, 1, '連續上坡', '#9a1f28'], [tunB + 12, 1, '連續下坡', '#c99a14']]);
    return { scene: sc, sun, drop: W.drop, update(t) { if (!calm.matches) W.tick.forEach(f => f(t)); } };
  }

  // ---- 夜城大橋 ----
  function city(T) {
    const W = site(T, 4202, 175), { sc, r, at, dist, claim, put, ribbon } = W, [m1, m2] = T.marks, sb = m2 + 96, B = at(sb), xb = B.x, zb = B.z, haze = '#2b2478', base = T.e[0] + GROUND, high = s => at(s).e - T.e[0] > 0.9;
    const rgb = ['#ff4f7b', '#36e0ff', '#ffd23f', '#7dff8e', '#ff8a3c', '#c28bff']; sc.fog = new T3.Fog(lin(haze), 22, 170);
    panorama(sc, 'back-city', '#402f86');
    const sun = ART.lights(sc, { ground: '#4a3f86', hemi: 0.62, sun: '#b9b6ff', sunI: 0.6 }); sun.position.set(-6, 14, -8); sun.shadow.normalBias = 0.01; sun.shadow.bias = -0.0003;
    // 地面：橋頭以前是市區，之後是河
    const pave = photo('paving', true); pave.repeat.set(150, 60);
    const land = new T3.Mesh(box(xb + 160, 9, 460), std({ map: pave, color: lin('#6a6592'), roughness: 0.7 })); land.position.set((xb - 160) / 2, base - 4.52, zb); land.receiveShadow = true; sc.add(land);
    const river = new T3.Mesh(new T3.PlaneGeometry(680, 480), water(W, { deep: '#151a5c', sky: '#6a45b8', dir: [0.6, 0.35, 0.1], glint: '#ffb070' })); river.rotation.x = -Math.PI / 2; river.position.set(xb + 335, base - 5, zb); sc.add(river);
     const walk = std({ map: W.tex('paving', 'map'), color: lin('#8d86b4'), side: T3.DoubleSide }), curb = std({ color: lin('#8f8c88'), side: T3.DoubleSide }); let run = null; const flats = []; for (let s = -60; s <= sb; s += 2) { const ok = !high(s) && s < sb - 2; if (ok && run === null) run = s; if (!ok && run !== null) { if (s - run > 6) flats.push([run, s - 2]); run = null; } }
    for (const [a, b] of flats) for (const k of [-1, 1]) { ribbon(a, b, [k * 8.3, -0.02], [k * 2.7, -0.02], walk, 4); ribbon(a, b, [k * 8.3, -0.02], [k * 8.3, GROUND], curb); }
    // 大樓：照片立面，窗光自己發亮。樓高照真實比例（1 單位約 2 公尺）
    const face = (n, glow) => std({ map: W.tex('facade' + n), emissiveMap: W.tex('facade' + n + '-lit'), emissive: new T3.Color(glow, glow, glow), color: lin('#ffffff') });
    const tower = (w, h, d) => { const g = box(w, h, d), u = g.attributes.uv, n = g.attributes.normal; g.translate(0, h / 2, 0); for (let i = 0; i < u.count; i++) if (Math.abs(n.getY(i)) > 0.5) u.setXY(i, 0.01, 0.995); return g; };
    const KIND = [[14, 30, 12, 0], [15, 42, 13, 1], [16, 55, 14, 2], [15, 64, 13, 3], [18, 48, 14, 1]].map(([w, h, d, n]) => ({ w, h, d, m: face(n, 0.7), list: [] }));
    const SHOP = [0, 1, 2, 3].map(n => ({ m: std({ map: W.tex('shopup' + n), emissiveMap: W.tex('shopup' + n), emissive: new T3.Color(0.42, 0.42, 0.42) }), list: [] }));
    const signs = ['模型', '拉麵', '電玩', '卡拉', '飲茶', '書店', '火鍋', '修車'].map((t, i) => ({ t, c: ['#e76548', '#40b7b5'][i % 2], list: [] })), lanterns = [], side = KIND[2].m, roofs = std({ color: lin('#2f2a5e') });
    for (const k of [-1, 1]) for (let s = -50; s < sb - 6; s += 1.5) { // 靠路第一排：商店街是店面，商業區夾雜大樓
      const up = high(s), shop = !up, K = KIND[up ? 1 + (r() * 4 | 0) : r() * KIND.length | 0], w = shop ? 11.5 : K.w, d = shop ? 8 : K.d, gap = (shop ? 8.6 : 9) + d / 2, p = at(s, k * (gap + 0.1)); if (p.loop || p.x > xb - 6 || !claim(p.x, p.z, w * 0.52, gap - 0.15)) continue; const e = { x: p.x, y: base, z: p.z, ry: p.th + (k > 0 ? 0 : Math.PI) };
      if (shop) { SHOP[r() * 4 | 0].list.push({ ...e, sy: 0.9 + r() * 0.3 }); if (s - (W.sign || -99) > 26) { W.sign = s; const q = at(s + 5.75, k * 7.4); if (dist(q.x, q.z) > 6.8) signs[r() * 8 | 0].list.push({ x: q.x, y: base + 9.5, z: q.z, s: 1.7, ry: p.th - Math.PI / 2 }); } } else K.list.push(e);
    }
    for (let i = 0; i < 1200; i++) { const s = -60 + r() * (sb + 55), p = at(s, (r() < 0.5 ? 1 : -1) * (32 + r() * 80)), K = KIND[1 + (r() * 4 | 0)]; if (p.x > xb - 8 || !claim(p.x, p.z, 10.5, 28)) continue; K.list.push({ x: p.x, y: base, z: p.z, ry: (r() * 2 | 0) * Math.PI / 2, sy: 0.8 + r() * 0.7 }); }
    for (let i = 0; i < 130; i++) { const K = KIND[1 + (r() * 4 | 0)], x = xb + r() * 480, z = zb + (r() < 0.5 ? -1 : 1) * (64 + r() * 70); if (claim(x, z, 10.5, 56)) K.list.push({ x, y: base - 5.2, z, ry: 0, sy: 0.8 + r() * 0.8 }); } // 兩岸
    for (const K of KIND) put(tower(K.w, K.h, K.d), K.m, K.list); const shopBox = box(11.5, 15.8, 8).translate(0, 7.9, 0), su = shopBox.attributes.uv, sn = shopBox.attributes.normal; for (let i = 0; i < su.count; i++) if (Math.abs(sn.getX(i)) > 0.5 || sn.getZ(i) < -0.5) su.setXY(i, 0.02 + su.getX(i) * 0.5, 0.06 + su.getY(i) * 0.37); /* 側牆貼公寓牆面的一角 */ for (const q of SHOP) put(shopBox, [side, side, roofs, roofs, q.m, side], q.list);
    for (const q of signs) put(box(1.1, 2.7, 0.16), new T3.MeshBasicMaterial({ map: graphic(64, 160, c => { c.fillStyle = '#14121f'; c.fillRect(0, 0, 64, 160); c.strokeStyle = q.c; c.lineWidth = 5; c.strokeRect(4, 4, 56, 152); c.fillStyle = q.c; c.font = '900 46px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; [...q.t].forEach((t, i) => c.fillText(t, 32, 46 + i * 66)); }) }), q.list);
    // 路燈和地上的光、行道樹、停在路邊的車、斑馬線、紅燈籠
    const lamp = [], pool = []; for (let s = -50; s < T.len + 60; s += 26) for (const k of [-1, 1]) { const a = s + (k > 0 ? 0 : 13), p = at(a, k * 4.2); if (p.loop) continue; lamp.push({ x: p.x, y: p.e + GROUND, z: p.z, ry: p.th + (k > 0 ? 0 : Math.PI), s: 2.4 }); const q = at(a, k * 1.5); pool.push({ x: q.x, y: q.e + 0.03, z: q.z }); }
    put(merge([[cyl(0.06, 0.09, 4.4, 6), '#34363e', 0, 2.2, 0], [box(0.08, 0.08, 1.5), '#34363e', 0, 4.4, 0.7]]), std({ vertexColors: true }), lamp); put(box(0.3, 0.12, 0.6).translate(0, 4.32, 1.3), new T3.MeshBasicMaterial({ color: lin('#ffe9b8') }), lamp);
    const glow = graphic(128, 128, c => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(255,210,153,.42)'); g.addColorStop(1, 'rgba(255,214,140,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }); put(new T3.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }), pool, 80);
    { const out = []; for (let s = -40; s < sb - 4; s += 3.2) for (const k of [-1, 1]) { if (high(s) || r() < 0.45) continue; const c = [[0, 0.85], [0, 0.85], [1, 0.75], [2, 2.9], [3, 5.8], [4, 1.5], [5, 2.6], [6, 1.15], [7, 2.8]][r() * 9 | 0], p = at(s + r() * 2, k * (3.7 + c[1] * 0.35 + r() * 2.6)); if (p.loop || dist(p.x, p.z) < 3.6 + c[1] * 0.3 || !claim(p.x, p.z, c[1] * 0.4, 3.4)) continue; out.push({ x: p.x, y: p.e - 0.05, z: p.z, cell: c[0], s: c[1], flip: r() < 0.5, v: r() }); } cards(W, 'city-near', out, { tint: '#c9c2f2', reach: 100, base: 0.75 }); } // 路邊的罐子、椅子、紙箱
    const wires = []; for (let s = 22; s < m1; s += 54) { const a = at(s, 6), b = at(s, -6); if (a.loop || T.loops.some(l => s > l.s - 12 && s < l.s + l.len + 12)) continue; for (let i = 0; i <= 10; i++) { const t = i / 10, y = base + 8.6 - Math.sin(Math.PI * t) * 1.2, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; wires.push(x, y + 0.25, z); if (i && i < 10 && i % 2) { wires.push(x, y + 0.25, z); lanterns.push({ x, y, z }); } } } W.line(wires, '#20202c'); put(ball(0.5, 1).scale(1, 0.85, 1), new T3.MeshBasicMaterial({ color: lin('#e8663c') }), lanterns, 90);
    // 高架道路：路面抬高的地方，底下有橋墩、兩側有護牆
    const conc = std({ color: lin('#85848c'), map: W.tex('asphalt', 'map'), side: T3.DoubleSide }), pier = []; run = null; const lifts = []; for (let s = -10; s <= sb; s += 2) { const ok = high(s) && s < sb; if (ok && run === null) run = s; if (!ok && run !== null) { lifts.push([run, s]); run = null; } }
    const deck = (a, b) => { for (const k of [-1, 1]) ribbon(a, b, [k * 2.95, GROUND + 0.7], [k * 2.95, GROUND - 1.1], conc); ribbon(a, b, [2.95, GROUND - 0.03], [-2.95, GROUND - 0.03], conc); ribbon(a, b, [-2.95, GROUND - 1.1], [2.95, GROUND - 1.1], conc); const dots = []; for (let s = a; s < b; s += 6) for (const k of [-1, 1]) { const p = at(s, k * 2.95); dots.push({ x: p.x, y: p.e + GROUND + 0.78, z: p.z, ry: p.th }); } put(box(0.22, 0.05, 0.06), new T3.MeshBasicMaterial({ color: lin('#ffd9a0') }), dots, 120); };
    for (const [a, b] of lifts) { deck(a, b); for (let s = a + 4; s < b; s += 13) { const p = at(s), h = p.e + GROUND - 1 - base; if (h > 0.6) pier.push({ x: p.x, y: base + h / 2, z: p.z, ry: p.th, sy: h }); } } put(box(1.6, 1, 3), conc, pier);
    // 電車：從路上方的軌道橋橫越；俯視時隱藏
    const over = new T3.Group(), rs = m1 - 26, rail = at(rs), dm = std({ color: lin('#77788c') }); { const o = new T3.Mesh(box(4, 0.8, 240), dm); o.position.set(rail.x, base + 8.4, zb); over.add(o); for (let z = zb - 117; z < zb + 118; z += 14) { if (dist(rail.x, z) < 7.5) continue; const p = new T3.Mesh(box(1.4, 8.4, 1.4), dm); p.position.set(rail.x, base + 4.2, z); over.add(p); } sc.add(over); W.low.push(over); }
    const train = new T3.Group(); { const m = std({ map: graphic(256, 64, c => { c.fillStyle = '#e8ecf2'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#1f6ad8'; c.fillRect(0, 44, 256, 8); c.fillStyle = '#ffe6a8'; for (let x = 8; x < 250; x += 31) c.fillRect(x, 12, 22, 22); }), emissive: new T3.Color(0.25, 0.22, 0.16) }), g = box(2.2, 2, 11); for (let i = 0; i < 4; i++) { const o = new T3.Mesh(g, m); o.position.set(rail.x, base + 9.9, i * 11.6); train.add(o); } over.add(train); }
    // 跨河大橋：主塔、斜張鋼索、橋墩
    deck(sb - 1, T.len + 88); { const legs = [], cab = [], feet = []; for (let s = sb + 34; s < T.len + 60; s += 78) { const p = at(s), y = p.e + GROUND; for (const k of [-1, 1]) { legs.push({ x: p.x, y: y + 4.5, z: p.z + k * 3.7, sx: 1.3, sy: 27, sz: 1 }); for (let i = 1; i < 10; i++) for (const q of [-1, 1]) { const u = at(s + q * i * 3.9); cab.push(p.x, y + 17.8 - i * 0.6, p.z + k * 3.7, u.x, u.e + GROUND + 0.7, u.z + k * 2.95); } } legs.push({ x: p.x, y: y + 13.5, z: p.z, sx: 1, sy: 1, sz: 7.2 }); feet.push({ x: p.x, y: base - 4.6, z: p.z, sx: 4, sy: 2.4, sz: 11 }); } const steel = std({ color: lin('#e6e2f2'), emissive: new T3.Color(0.1, 0.09, 0.16) }); put(box(1, 1, 1), steel, legs); put(box(1, 1, 1), conc, feet); W.line(cab, '#ffe2b0'); }
    return { scene: sc, sun, drop: W.drop, update(t) { train.position.z = calm.matches ? zb - 20 : zb - 125 + (t * 16 + 60) % 210; if (calm.matches) return; W.tick.forEach(f => f(t)); } };
  }

  function stage(T, def) {
    const W = { forest, coast, city }[def.scene](T), dispose = ART.studio(W.scene), road = HIGHWAY.build(T, { night: def.scene === 'city', bare: def.scene === 'city', shade: def.scene === 'forest', road: { forest: '#dfe9f7', coast: '#e8effa', city: '#b9bfd0' }[def.scene], photos: DIR });
    W.scene.add(road); return { ...W, dispose() { dispose(); if (W.drop) W.drop(); } };
  }
  window.SCENERY = { stage };
})();




