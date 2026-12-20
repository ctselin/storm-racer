/* 廟埕夜市。以地坪為零點，建物的局部正面朝 +z。 */
(function () {
  CIRCUIT.ROOMS.temple = (sc, T, y, env) => {
    const { T3: G, lin, tex: texture } = CIRCUIT.tools(sc, 'temple');
    const pi = Math.PI, sin = Math.sin, cos = Math.cos, rnd = SIM.rng(712);
    // 預設只畫外側。只有懸空的薄片需要從兩邊看。
    const tex = (name, options) => texture(name, { side: G.FrontSide, ...options });
    const root = new G.Group();
    root.position.y = y;
    sc.add(root);
    sc.background = lin('#8f6ba4');
    sc.fog = new G.Fog(lin('#92687a'), 25, 170);
    env.sun.color.copy(lin('#ffbc82'));
    env.sun.intensity = .96;
    env.sun.position.set(9, 6, -5);
    env.fill.color.copy(lin('#bcacff'));
    env.fill.intensity = .29;
    const ground = env.ground;
    ground.geometry.computeBoundingBox();
    const size = ground.geometry.boundingBox.getSize(new G.Vector3()).multiply(ground.scale);
    ground.material = tex('floor', { lit: '#24192b', tint: '#80697b', repeat: [size.x / 10, (size.y || size.z) / 10] });
    ground.receiveShadow = true;
    const sky = new G.Mesh(new G.CylinderGeometry(135, 135, 82, 48, 1, true),
      tex('sky', { side: G.BackSide, fog: false, mirror: true, repeat: [6, 1] }));
    sky.position.set(env.x, 35, env.z);
    root.add(sky);
    // 同一群組內由近到遠，先讓賽道和前景寫入深度。
    env.lane.traverse(o => { if (o.isMesh && !o.material.transparent) o.renderOrder = -10; });
    ground.renderOrder = 30;
    sky.renderOrder = 40;

    // 靜態零件先按材質拼接。只保留繪製所需的頂點，顏色烘在頂點上。
    const paint = new G.MeshLambertMaterial({ vertexColors: true, side: G.FrontSide });
    const light = new G.MeshBasicMaterial({ vertexColors: true, side: G.FrontSide });
    const cube = new G.BoxGeometry(), plane = new G.PlaneGeometry();
    const thin = new G.MeshLambertMaterial({ vertexColors: true, side: G.DoubleSide });
    // BoxGeometry 六面依序為 +X、-X、+Y、-Y、+Z、-Z，保留原本向外的繞序。
    function faces(...ids) {
      const g = new G.BufferGeometry();
      for (const [name, attr] of Object.entries(cube.attributes)) {
        const stride = 4 * attr.itemSize;
        const data = ids.flatMap(i => Array.from(attr.array.subarray(i * stride, (i + 1) * stride)));
        g.setAttribute(name, new G.Float32BufferAttribute(data, attr.itemSize));
      }
      g.setIndex(ids.flatMap((_, i) => [0, 2, 1, 2, 3, 1].map(j => i * 4 + j)));
      return g;
    }
    const post = faces(0, 1, 4, 5), raised = faces(0, 1, 2, 4, 5);
    const ledge = faces(2, 3, 4), skirt = faces(2, 4), rail = faces(2, 3, 4, 5);
    const trimPost = faces(0, 1, 4);
    const horizontal = (x,h,z,w,d,c,m,uv) => put(plane,c,x,h,z,w,d,1,-pi/2,0,0,m,uv);

    const vec = new G.Vector3(), normal = new G.Matrix3(), local = new G.Matrix4();
    let group, buffers, frame;
    const setFrame = (x = 0, z = 0, a = 0, h = 0) => {
      frame = new G.Matrix4().makeRotationY(a).setPosition(x, h, z);
    };
    function begin(name, order = 0) {
      group = new G.Group();
      group.name = name;
      group.userData.order = order;
      buffers = new Map();
      setFrame();
    }
    function put(geo, color, x, h, z, w = 1, b = 1, d = 1, rx = 0, ry = 0, rz = 0, mat = paint, uv) {
      if (!buffers.has(mat)) buffers.set(mat, { p: [], n: [], u: [], c: [], i: [] });
      const dst = buffers.get(mat), base = dst.p.length / 3;
      const { position: P, normal: N, uv: U, color: C } = geo.attributes;
      const tint = lin(color);
      local.makeRotationFromEuler(new G.Euler(rx, ry, rz, 'YXZ')).scale(vec.set(w, b, d)).setPosition(x, h, z).premultiply(frame);
      normal.getNormalMatrix(local);
      for (let j = 0; j < P.count; ++j) {
        vec.fromBufferAttribute(P, j).applyMatrix4(local).toArray(dst.p, dst.p.length);
        vec.fromBufferAttribute(N, j).applyNormalMatrix(normal).toArray(dst.n, dst.n.length);
        const s = U ? U.getX(j) : 0, t = U ? U.getY(j) : 0;
        dst.u.push(uv ? uv[0] + s * uv[2] : s, uv ? uv[1] + t * uv[3] : t);
        if (C) dst.c.push(tint.r * C.getX(j), tint.g * C.getY(j), tint.b * C.getZ(j));
        else dst.c.push(tint.r, tint.g, tint.b);
      }
      const index = geo.index;
      for (let j = 0; j < (index ? index.count : P.count); ++j) dst.i.push(base + (index ? index.getX(j) : j));
    }
    function finish(placements, segmented = false) {
      for (const [m, a] of buffers) {
        const g = new G.BufferGeometry();
        for (const [attr, data, n] of [['position', a.p, 3], ['normal', a.n, 3], ['uv', a.u, 2], ['color', a.c, 3]])
          g.setAttribute(attr, new G.Float32BufferAttribute(data, n));
        g.setIndex(a.i);
        m.vertexColors = true;
        const mesh = placements ? new G.InstancedMesh(g, m, placements.length) : new G.Mesh(g, m);
        if (placements) {
          placements.forEach((v, i) => mesh.setMatrixAt(i, v));
          mesh.frustumCulled = false;
        }
        mesh.receiveShadow = m.isMeshLambertMaterial;
        mesh.renderOrder = group.userData.order;
        group.add(mesh);
      }
      root.add(placements || segmented ? group : MODELS.batch(group));
      return group;
    }
    const box = (x, h, z, w, b, d, c, m, uv) => put(cube, c, x, h, z, w, b, d, 0, 0, 0, m, uv);
    const panel = (x, h, z, w, b, m, c = '#ffffff', uv) => put(plane, c, x, h, z, w, b, 1, 0, 0, 0, m, uv);
    const pebble = new G.IcosahedronGeometry(1, 0);
    const bead = new G.OctahedronGeometry(1, 0);
    const stem = new G.CylinderGeometry(1, 1, 1, 5, 1, true);
    // 石獅用平滑法線保留圓潤的明暗。
    const smooth = pebble.clone();
    smooth.setAttribute('normal', smooth.attributes.position.clone());
    const orb = new G.SphereGeometry(1, 6, 4), small = new G.SphereGeometry(1, 6, 3);
    const tube = new G.CylinderGeometry(1, 1, 1, 8);
    const ball = (x, h, z, a, b, d, color, g = orb, m) => put(g, color, x, h, z, a, b, d, 0, 0, 0, m);
    const cyl = (x, h, z, r, b, c, m) => put(tube, c, x, h, z, r, b, r, 0, 0, 0, m);
    const slab = tex('floor', { lit: '#2b2330' });
    const stone = '#a58b80', brick = '#a04b3e', wood = '#512532', gold = '#e59142';
    const uvRect = (x, y, w, h) => [x / 1024, 1 - (y + h) / 1024, w / 1024, h / 1024];
    const urban = tex('urban'), menu = tex('menu');
    // 同材質共用頂點緩衝。只有跨過分區邊界才重排可見部分的索引。
    function partition(name, order) {
      begin(name, order);
      const parts = [];
      let starts;
      return {
        open() { starts = new Map([...buffers].map(([m,b]) => [m,b.i.length])); },
        close() { parts.push(new Map([...buffers].map(([m,b]) => [m,[starts.get(m)||0,b.i.length]]))); },
        build() {
          const obj = finish(null,true);
          const sources = obj.children.map(o => o.geometry.index.array.slice());
          let previous = (1 << parts.length) - 1;
          return mask => {
            if (previous === mask) return;
            obj.children.forEach((mesh,j) => {
              const idx = mesh.geometry.index;
              const ranges = parts.map(s => s.get(mesh.material));
              if (!ranges.some((r,i) => r && r[1] > r[0] && ((mask ^ previous) & (1 << i)))) return;
              let count = 0;
              ranges.forEach((range,i) => {
                if (!range || !(mask & (1 << i))) return;
                const [a,b] = range;
                idx.array.set(sources[j].subarray(a,b), count);
                count += b-a;
              });
              // 遊戲只提交可見的三角形。簡化出圖工具不讀 drawRange，尾端也清空。
              idx.array.fill(0, count);
              mesh.geometry.setDrawRange(0, count);
              idx.needsUpdate = true;
            });
            previous = mask;
          };
        }
      };
    }
    const street = partition('街屋', 20);
    const blocks = [[22,-55,0,7],[22,26,pi,7],[86,-14,-pi/2,5],[-46,-14,pi/2,5]];
    const wallBox = faces(0,1,2,3,4);
    let bay = 0;
    for (const [x, z, a, bays] of blocks) {
      street.open();
      setFrame(x, z, a);
      for (let i = 0; i < bays; ++i, ++bay) {
        const u = (i - (bays - 1) / 2) * 22, top = bay%3 === 1 ? 38 : 27;
        const trim = ['#34868b','#9b423a','#445477','#47615f'][bay%4];
        const tint = ['#aaa7c2','#f9cab1','#beb9da','#d0d4da'][bay%4];
        // 騎樓內的門窗已整面封住下層，牆體只留凸出天際線的屋頂和側牆。
        horizontal(u,top,-11,22,7,'#58475a');
        put(skirt, stone, u, .22, -3, 22, .44, 9);
        put(ledge, '#615569', u, 15, -3.4, 22, 1, 8.6);
        for (let j = 0; j < 2; j++) {
          const open = (bay+j)%3;
          panel(u-5.5+j*11,7.5,-7.39,11,14.4,urban,open ? '#f2ab8c' : '#b7adc7',
            open ? uvRect(514,404,505,615) : uvRect(4,405,503,375));
        }
        put(post, '#aa9191', u-10.25,7.4,0,1.53,14.8,1.8);
        put(raised, trim, u-10.25,1.82,0,1.64,3.64,1.98);
        if (top > 27) {
          for (const side of [-1,1])
            put(plane,'#7f6b6c',u + side*11,32.5,-7.3,14.4,11,1,0,side*pi/2);
        }
        for(let h = 21; h < top; h += 11) {
          panel(u,h,0,22,11.95,urban,tint,uvRect(3,3,1018,391));
          put(ledge, '#b99886', u,h-4,.45,21.96,.45,1.35);
          if (h > 21) continue;
          put(wallBox, '#81777a', u+5,h-2,1.2,5.5,2.8,2.4);
          panel(u+5,h-2,2.42,5.4,2.7,urban,'#f5d3bf',uvRect(2,786,505,230));
        }
        put(ledge, trim, u,top+.30,-5,22,.68,11.5);
        put(ledge,trim,u,14.3,2,22,.32,5.6,.24);
        panel(u,13.35,4.805,22,.76,paint,trim);
        panel(u,13.05,4.82,14,.13,menu,'#fff9ab',uvRect(322,60,3,3));
        if (bay%3 !== 2) {
          const v = u-8, s = uvRect((bay%8)*128+2,922,124,100);
          put(wallBox,'#2c2939',v,18,4.9,4.5,10.8,1.25);
          panel(v,18,5.55,4.28,10.54,menu,'#ffffff',s);
        }
      }
      // 吊線用短帶組成垂弧，街角保留電桿和橫擔。
      for(let i=-1;i<=1;i++){
        const step=22*Math.floor(bays/2), u=i*step;
        put(trimPost, '#625661', u,14,7.1,.62,28,.62);
        box(u,26.77,7.1,.48,.37,5,'#372c3c');
        put(trimPost, '#d48d37', u,2,7.1,.78,4,.78);
        for(let k=0;k<4;k++) panel(u,.5+k,7.5,.78,.48,paint,'#312332');
        if(i===1) continue;
        for(let j=0;j<5;j++){
          const curve=s=>27-4*sin(pi*s/5);
          const h=curve(j),b=curve(j+1);
          put(plane,'#281d2c',u+(j+.5)*step/5,(h+b)/2,9.1,Math.hypot(step/5,b-h),.103,1,0,0,Math.atan2(b-h,step/5),thin);
        }
      }
      street.close();
    }

    const showBlocks = street.build();
    const west = (x = -26) => setFrame(x, -17, pi / 2);
    begin('三川殿', 12);
    west();
    frame.scale(vec.set(1, .87, 1));
    const hall = tex('hall'), eave = tex('eave'), pillar = tex('pillar', { lit: '#372531' });
    box(0, 10, -10, 43, 20, 12, wood);
    // 正門開一線，門後是退進去的供桌和長明燈。
    for (const side of [-1, 1]) {
      panel(side * 9.52, 11, -3.95, 11.96, 17.5, hall, '#ebb995', [side < 0 ? 0 : .614, 0, .386, 1]);
      box(side * 3.47, 9.1, -3.62, .26, 13.65, .8, gold);
      box(side * 3.76, 9.1, -3.55, .38, 13.65, .78, '#761f14');
      for (let i = 0; i < 5; ++i) {
        const x = side * (2.18 + .18 * (i % 2));
        put(stem, '#c73820', x, 6.2 + i * 1.03, -3.24, .21, .83, .21);
        ball(x, 6.77 + i * 1.03, -3.24, .16, .32, .16, '#fff2a5', bead, light);
      }
    }
    panel(0, 17.77, -3.85, 7.1, 3.9, hall, '#f9d78e', [.386, .777, .228, .223]);
    panel(0, 9.1, -3.98, 7.1, 13.49, eave, '#82412b', [.33, 0, .34, 1]);
    box(0, 4.09, -2.79, 6.2, 3.2, 2, '#872719');
    panel(0, 4.12, -1.77, 5.9, 2.5, eave, '#ffa558');
    box(0, 5.76, -2.67, 6.6, .3, 2.3, gold);
    for (let i = 0; i < 3; ++i) cyl(0, 6.22 + i * .48, -2.73, 1.42 - i * .31, .45, gold);
    ball(0, 8.38, -2.76, .81, 1.16, .81, '#ffc553', orb, light);
    put(new G.RingGeometry(1.612, 1.768, 20), '#ffe494', 0, 8.5, -3.1, 1, 1, 1, 0, 0, 0, light);
    for (let i = 0; i < 5; i++) box(0, .25 + i * .5, -3.8 - i * .48, 44 - i * .45, .5, 24 - i * .96, i % 2 ? '#9a7871' : stone);
    for (let i = 0; i < 5; ++i) {
      const z = 8.2 - i * .96;
      box(0, i * .5 + .44, z - .48, 44.2 - i * .45, .12, 1.17, '#bc9990', slab, [0, .05, 4, .09]);
      panel(0, i * .5 + .2, z + .014, 44 - i * .45, .39, slab, '#93797b', [0, .14, 4, .05]);
    }
    const collar = new G.CylinderGeometry(1,1,1,8,1,true);
    for (const u of [-20, -13.5, -6.4, 6.4, 13.5, 20]) {
      box(u, 3.5, 2, 3.2, 2, 3.2, '#b49b91', slab, [0, 0, .36, .24]);
      box(u, 2.71, 2, 3.47, .4, 3.47, '#826c70');
      box(u, 4.18, 2, 3.38, .17, 3.38, '#d7af96');
      put(new G.CylinderGeometry(1.1, 1.2, 13, 12, 1, true), '#ffffff', u, 11, 2, 1, 1, 1, 0, 0, 0, pillar);
      for (const [h, r, b, c] of [[4.4, 1.74, .4, stone], [4.74, 1.45, .3, '#734041'], [4.97, 1.32, .15, gold], [17, 1.36, .3, gold]]) put(collar,c,u,h,2,r,b,r);
      box(u, 18, 2, 3, 1.4, 3, brick);
    }
    box(0, 19, 0, 45, 3, 8, wood);
    panel(0, 19, 4.07, 45, 3.5, eave, '#ffffff', [0, 0, 4, 1]);
    const tiles = tex('roof', { side: G.DoubleSide, lit: '#3d1620', tint: '#ed9a78' });
    const crest = tex('ridge', { side: G.DoubleSide, cut: true });
    function roof(width, depth, level, lift) {
      const half = width / 2;
      for (const side of [-1, 1]) {
        const g = new G.PlaneGeometry(width, 1, 10, 3);
        const P = g.attributes.position, U = g.attributes.uv;
        for (let i = 0; i < P.count; ++i) {
          const u = U.getX(i) * 2 - 1, v = U.getY(i);
          const rise = (1.1 + 2.8 * (1 - v)) * Math.pow(Math.abs(u), 6);
          P.setXYZ(i, u * (half - 3 * v), level + rise + lift * v * v, -4 + side * depth * (1 - v));
          U.setXY(i, (u + 1) * half / 5, v * depth / 5);
        }
        g.computeVertexNormals();
        put(g, '#ffffff', 0, 0, 0, 1, 1, 1, 0, 0, 0, tiles);
        for (let i = 0; i < 8; i++) {
          const u = i / 4 - 1, v = u + 1 / 4;
          const a = level + 3.9 * u ** 6, b = level + 3.9 * v ** 6;
          put(rail, '#82342a', (u + v) * half / 2, (a + b) / 2 - .32, -4 + side * depth,
            Math.hypot(half / 4, b - a) + .1, .65, .65, 0, 0, Math.atan2(b - a, half / 6));
        }
      }
      // 簷下封板、斗拱與山牆，讓側面也能看見屋面厚度。
      for (const side of [-1, 1]) {
        const gable = new G.BufferGeometry();
        const end = half - 3.1;
        const p = [], idx = [];
        for (let i = -6; i <= 6; i++) {
          const v = 1 - Math.abs(i / 6), z = -4 + i * depth / 6;
          const u = end / (half - v * 3);
          const h = level + lift * v * v + (1.1 + 2.8 * (1 - v)) * u ** 6;
          p.push(side * end, level - 1.3, z, side * end, h, z);
          const k = 2 * (i + 6);
          if (i > -6) {
            if (side > 0) idx.push(k-2,k-1,k, k,k-1,k+1);
            else idx.push(k-2,k,k-1, k,k+1,k-1);
          }
        }
        gable.setAttribute('position', new G.Float32BufferAttribute(p, 3));
        gable.setIndex(idx);
        gable.computeVertexNormals();
        put(gable, '#91281f', 0, 0, 0);
      }
      box(0, level - .48, -4, width - 6.1, .63, depth * 2 - .3, '#5a2722');
      for (let i = -4; i <= 4; i++) {
        const x = i * width * .091, h = level - 1.28;
        box(x, h, depth - 5.9, 1.05, 1.19, 3.44, '#1e5251');
        box(x, h + .31, depth - 5.9, 1.62, .23, 3.64, gold);
      }
      box(0, level + lift, -4, width - 5, .8, 1, '#264659');
      panel(0, level + lift + width / 6 - .5, -3.48, width, width / 3, crest);
    }
    roof(50, 12, 20.7, 4.5);
    box(0, 25, -4, 26, 4.5, 9, wood);
    panel(0, 25.4, .55, 26, 3.3, eave, '#f0cda5', [0, 0, 3, 1]);
    roof(32, 7.5, 27, 3.8);
    // 正脊燕尾的雙層剪黏與寶珠。
    for (const side of [-1,1]) for (const [w,h,z] of [[22,22.1,7.75],[13.2,28.4,3.3]]) {
      for(let j=0;j<5;j++){
        put(cube, ['#ecad46','#268879','#e85632'][j%3],side*(w+j*.68),h+j*j*.24,z-j*.24,
          1.18,.56,.61,0,0,side*(.18+j*.24));
        ball(side*(w+j*.68),h+.57+j*j*.24,z-j*.24,.32,.49,.34,'#f1aa42',bead);
      }
    }
    for (const side of [-1, 1]) {
      panel(side * 18.4, 11, -3.88, 5.7, 17.5, hall, '#cf9579', [.055, 0, .19, 1]);
      cyl(side * 5.6, 10.4, -3.3, .63, 15.8, '#ce3222');
      for (const h of [3.5, 16.8]) cyl(side * 5.6, h, -3.3, .72, .35, gold);
    }
    // 石獅在階梯兩側，後腿蹲坐，前爪探出石座。
    function lion(side) {
      setFrame(-18.5, -17 + side * 20, pi / 2 + side * .36);
      const ash = '#b0a1a0', dark = '#645561', edge = '#d0b8a5';
      for (const [h, b, r, c] of [[.25, .5, 5, dark], [1.16, 1.4, 4.5, ash], [1.9, .32, 4.94, edge], [2.18, .28, 4.72, ash]])
        box(0, h, 0, r, b, r, c);
      panel(0, 1.15, 2.27, 4.15, 1.18, pillar, '#d9c4b9', [0, .3, 1, .16]);
      ball(0, 3.8, -.48, 1.58, 1.7, 1.77, ash, smooth);
      ball(0, 4.95, .42, 1.54, 1.96, 1.36, ash, smooth);
      ball(0, 5.39, .58, 1.65, .44, 1.54, dark, smooth);
      ball(0, 5.49, .58, 1.67, .33, 1.57, edge, smooth);
      ball(0, 6.76, .64, 1.8, 1.54, 1.68, ash);
      for (const sign of [-1, 1]) {
        ball(sign * 1.1, 3.37, -.94, .87, 1.03, 1.16, ash, smooth);
        put(smooth, ash, sign * .99, 3.8, 1.21, .61, 1.36, .65, -.26);
        ball(sign * 1.07, 2.69, 1.65, .77, .43, .8, edge, smooth);
        for (let i = -1; i <= 1; i++) ball(sign * 1.07 + i * .38, 2.61, 2.17, .23, .29, .35, ash, bead);
        ball(sign * .8, 7.06, 2, .38, .4, .32, dark, smooth);
        ball(sign * .8, 7.11, 2.22, .22, .25, .16, edge, bead);
        put(smooth, edge, sign * .81, 7.45, 1.92, .79, .27, .38, 0, 0, sign * .24);
        ball(sign * .57, 6.54, 2.21, .76, .4, .42, edge, smooth);
        ball(sign * 1.53, 7.63, .32, .51, .63, .54, ash, smooth);
        for (let i = 0; i < 6; ++i) {
          const a = i * .55;
          ball(sign * (1.1 + .65 * sin(a)), 6.65 + 1.4 * cos(a), .63, .52, .54, .6, i % 2 ? ash : edge, bead);
        }
      }
      ball(0, 6.72, 2.57, .51, .28, .28, dark, smooth);
      ball(0, 6.11, 2.15, 1.04, .27, .54, '#413444', smooth);
      ball(0, 5.86, 2.09, 1.05, .25, .55, edge, smooth);
      for (let i = -2; i <= 2; i++) ball(i * .6, 8.1 - .12 * i * i, 1.16, .47, .5, .45, edge, bead);
    }
    lion(-1);
    lion(1);
    const temple = finish();
    const place = ([x, z, a = 0, h = 0]) => new G.Matrix4().makeRotationY(a).setPosition(x, h, z);
    const carts = [
      [6, -6.4, .09, 0], [21.5, -7.65, -.29, 1], [37.6, -10, -.04, 2], [51.2, -19.9, pi - .06, 7],
      [6.8, 9.2, pi + .15, 5], [23, 10, pi + .21, 6], [41.8, 8.8, pi - .12, 4], [57, 10, -2.67, 3],
      [72, -3, -1.28, 8], [73, -23.4, -1.8, 0], [58.7, -36, -.3, 5],
      [40.6, -39.2, .02, 1], [23, -36.5, 0, 3], [5.4, -37.2, .21, 6]
    ];
    const coal = '#302332', brass = '#ca8041', steel = '#dadce7', pin = new G.CylinderGeometry(1, 1, 1, 6);
    const ring = (profile, n) => new G.LatheGeometry(profile.map(([r, h]) => new G.Vector2(r, h)), n);
    // 食材圖集右側留了一塊徑向透明度，接地陰影和蒸氣共用這組 UV。
    const soft = uvRect(785,513,222,222);
    const shadow = tex('goods', { tint:'#100d26', transparent:true, opacity:.57, depthWrite:false, fog:false });
    const pool = new G.MeshBasicMaterial({ transparent: true, opacity: .52, blending: G.AdditiveBlending, depthWrite: false, fog: false, side: G.DoubleSide });
    const disc = new G.CircleGeometry(1, 8);
    const horizontalDisc = (x,h,z,r,c) => put(disc,c,x,h,z,r,r,1,-pi/2);
    const fade = disc.clone();
    const weights = new Float32Array(fade.attributes.position.count * 3);
    weights.fill(1, 0, 3);
    fade.setAttribute('color', new G.BufferAttribute(weights, 3));
    const shade = (x, z, w, d, h = .014) => put(plane,'#ffffff',x,h,z,w*2,d*2,1,-pi/2,0,0,shadow,soft);
    const glow = (x, z, w, d, c, h = .024) => put(fade, c, x, h, z, w, d, 1, -pi / 2, 0, 0, pool);
    const inox = tex('inox', {lit: '#30253a'});
    const bulbs = tex('bulbs', { side: G.DoubleSide, cut: true, fog: false });
    const snacks = tex('snack', { lit: '#401418' });
    const title = id => uvRect(512 * (id % 2) + 2, Math.floor(id / 2) * 128 + 2, 508, 124);
    const label = id => uvRect(9 + 42 * id, 770, 40, 148);
    const halo = new G.CircleGeometry(1, 4);
    halo.setAttribute('color', new G.Float32BufferAttribute(weights.slice(0, 18), 3));
    const goods = tex('goods');
    const sheen = tex('goods', { side:G.DoubleSide, transparent:true, opacity:.48, depthWrite:false });
    const food = id => uvRect(id % 4 * 256 + 3, Math.floor(id / 4) * 256 + 3, 250, 250);
    const bowls = ring([[.39,0],[.65,1.08],[0,1.08]],5);
    const pot = ring([[1,0],[1.08,1.55],[.95,1.55],[.95,1.43]], 8);
    // 共用同一批高度，保留水果攤的圓弧，也讓路旁零件沿用原始的隨機序列。
    const heights = Array.from({length:24},()=>rnd());
    function tray(cols, rows) {
      const g = new G.PlaneGeometry(1,1,cols,rows);
      const mp = g.attributes.position;
      for(let j=0;j<mp.count;j++) {
        const u=mp.getX(j), v=mp.getY(j);
        mp.setZ(j,.14 + (.66 + heights[j]*.58)*(1-3.8*u*u)*(1-3.8*v*v));
      }
      g.computeVertexNormals();
      return g;
    }
    const mound = tray(3,2), fruit = tray(5,3);

    // 獨立合併靠近賽道的櫃體，只讓這一批大件投影。
    const cabinets = tex('inox', {lit:'#30253a', vertexColors:true});
    const prices = tex('menu', {side:G.DoubleSide});
    const market = partition('夜市');
    market.open();

    const dish = ring([[.45,0],[.81,.63]],6);
    function table(x,z,a) {
      setFrame(x,z,a);
      box(0,5.34,0,9.2,.32,5.38,'#c7ae85');

      for (const i of [-1,1]) for(const j of [-1,1])
        put(post,steel,i*3.5,2.53,0,.18,6.5,.18,j*.66);
      shade(0,0,6.3,3.69);
      for(const i of [-1,1]) {
        put(dish,'#f6f5e6',i*1.87,5.5,i);
        put(disc,'#984623',i*1.87,6.115,i,.78,.78,1,-pi/2);
      }
    }
    const dining = [[-3,15,.2],[22,17,-.06],[53,18,.08],[25,-46.8,-.17],[59,-46,.1],[39,-18,.1]];
    dining.forEach(row=>table(...row));
    // 套圈圈的階梯獎品架。
    setFrame(16,-20.9,pi);
    for(let j=0;j<3;j++){
      box(0,.51+j*.5,-j*1.8,6.5,1+j,1.85,'#952837');
      for(let k=-2;k<=2;k++) {
        const c=['#f3b748','#78d5cd','#ef5855'][(k+j+2)%3];
        put(stem,c,k*1.21,1.58+j,-j*1.8,.34,1.1,.34);
        put(raised, steel, k*1.21,2.21+j,-j*1.8,.35,.21,.35);
      }
    }
    panel(0,.53,.95,4.4,.96,menu,'#ffffff',title(11));
    const hoop = ring([[.8,0],[.8,.1],[.7,.1]],9);
    for(let j=0;j<4;j++) put(hoop,'#f5b92f',-2+j*1.25,.045,2.6+.44*sin(j*4));
    // 攤側的塑膠籃、藍桶與保麗龍箱。
    const bins = [[-1.6,7,.35],[15.4,-13.8,.25],[32,11,.19],[49.5,12.5,-.24],[68,-8,.1],
      [69,-33,.34],[50,-41,.24],[31.7,-42,-.25],[14,-41,.08],[-6.5,-36,-.4],[36,-23,.06]];
    bins.forEach(([x,z,a],i)=>{
      setFrame(x,z,a);
      shade(0,0,2.65,2.1);
      if (i%3===0) {
        put(raised, '#ebebe2', 0,1.09,0,3.84,2.17,3);
        put(raised, '#fffaef', 0,2.26,0,4,.26,3.18);
        put(post, '#a2bec0', 0,1.92,0,3.86,.15,3.02);
      } else {
        for(let j=0;j<1+i%2;j++) {
          box(0,1.1+j*2.23,0,3.42,2.17,2.77,'#f9dcca',goods,uvRect((i+j)%3*256+2,514,250,219));
          put(raised,['#158cab','#e64a28','#197e68','#e2a134'][(i+j)%4],0,2.12+j*2.23,0,3.55,.2,2.92);
        }
      }
    });
    // 桶壁上下不同色，外翻桶緣與向內的暗面連成同一圈。
    const bucket = ring([[.89,0],[1.08,2.42],[1.16,2.46],[1.16,2.67],[1,2.67],[1,2.38]],10);
    const blues = ['#093e82','#178edf','#1065ae','#56baff','#2699e6','#123e72'].map(c=>lin(c));
    const shades = [];
    for(let i=0;i<bucket.attributes.position.count;i++) blues[i%blues.length].toArray(shades,shades.length);
    bucket.setAttribute('color',new G.Float32BufferAttribute(shades,3));
    const handle = new G.TorusGeometry(1.21,.052,3,8,pi);
    for(const [x,z] of [[-4.3,10],[14.5,8],[27,-11.8],[66.9,-18.8],[62,-31.6],[12,-39.6],[-6.1,-7.3]]) {
      // 提把斜靠在向著賽道的一側。
      setFrame(x,z,x > 60 ? 2.1 : x < 0 ? 1.6 : z < -20 ? pi : z < 0 ? 0 : .4);
      put(bucket,'#ffffff',0,0,0);
      horizontalDisc(0,2.40,0,1.02,'#123762');
      put(handle,'#b8d6e2',0,2.26,0,1,1,1,-2.10,0,0);
      for(const s of [-1,1]) put(bead,'#84caff',s*1.12,2.26,0,.17,.15,.14);

      shade(0,0,1.71,1.34);
    }
    // 水池放在兩排之間，留出通往廟口的走道。
    setFrame(6,-18.2,pi);
    put(raised, '#087ccc', 0,1.04,0,12.6,2.08,6.1);
    put(plane,'#ffffff',0,2.1,0,12,5.7,1,-pi/2,0,0,goods,uvRect(3,746,505,270));
    for (const side of [-1,1]) {
      box(0,2.32,side*3,12.7,.55,.42,'#24b4fa');
      box(side*6.1,2.32,0,.52,.55,6,'#24b4fa');
    }
    for(let i=0;i<17;i++){
      const u=rnd()*10-5,v=rnd()*4-2;
      put(bead,i%3?'#ff6322':'#ffcc4d',u,2.12,v,.38,.13,.17,0,i*2.4);
    }
    panel(0,1.16,3.075,6.1,1.6,menu,'#ffffff',title(9));
    shade(0,0,8,4.5);
    // 彈珠台的斜釘板與回珠槽。
    setFrame(27,-18.7,pi+.1);
    for(const u of [-3.1,3.1]){
      put(raised, '#9e243b', u,1.9,0,5.75,3.8,6.2);
      put(cube,'#efaa32',u,4.45,0,5.8,.43,6.6,.3);
      put(plane,'#ffffff',u,4.72,0,5.5,6.22,1,-1.27,0,0,goods,uvRect(516,746,504,270));
      for(const d of [-1,1]) put(cube,'#b83237',u+2.77*d,4.82,0,.23,.68,6.66,.3);
      box(u,3.8,3.2,5.76,.55,.42,'#ea6835');
      panel(u,2,3.12,5.5,1.69,menu,'#ffffff',title(10));
      for(let i=0;i<5;i++) ball(u-2+i,4,2.45,.18,.19,.19,steel,bead);
    }
    // 騎樓邊斜停的機車。車輪、踏板、座墊和車把各有自己的輪廓。
    const wheel = new G.CylinderGeometry(1,1,1,7);
    for(const [x,z,a,color] of [[-10.3,22.3,.05,'#86c0bb'],[74.5,11.5,-.44,'#f36242'],
      [5,-47,.25,'#58afb5']]) {
      setFrame(x,z,a);
      shade(0,0,6.6,2.3);
      for(const sign of [-1,1]){
        put(wheel,'#1a1722',sign*4.2,1.53,0,1.54,1.04,1.54,pi/2);
        for (const side of [-1,1]) put(disc,'#a3abb4',sign*4.2,1.53,side*.55,.78,.78,1,side*pi/2);
        put(cube,steel,3.85,3.06,sign*.58,.24,3.5,.24,0,0,.22);
        if (x < 0 || x > 70) {
          put(post,steel,2.89,7.82,sign*1.55,.12,1.65,.12,sign*.43);
          ball(2.89,8.55,sign*1.89,.24,.37,.54,coal,bead);
        }
      }
      box(.6,1.96,0,6.6,.59,2.57,coal);
      ball(-2.84,3.49,0,3.73,1.86,1.54,color,smooth);
      ball(-2.65,5.19,0,3.61,.68,1.66,'#231f2c',smooth);
      put(cube,color,3.05,4.42,0,1.21,4.8,2.73,0,0,.22);
      box(2.53,6.78,0,.32,.26,4.88,coal);
      ball(2.89,6.83,0,1.08,.75,1.42,color,smooth);
      ball(3.65,6.91,0,.45,.47,.91,'#fff2bd',bead,light);
      box(-5.75,4.03,0,.48,.55,2.04,'#ff4337',light);
    }
    // 嵌在地磚縫間的排水蓋與水窪裡破碎的燈光倒影。
    for(const [x,z,a] of [[9,3.7,0],[26,3.7,0],[49,2.9,0],[65.6,-13,pi/2],[53,-31.2,0],
      [24,-31.6,0],[-6,-33,-.18],[-15.45,-13,pi/2],[-3,3.9,0]]) {
      setFrame(x,z,a);
      horizontal(0,.044,0,5.05,1.32,'#4c4855');
      put(plane,'#716e81',0,.055,0,1.1,4.82,1,-pi/2,pi/2,0,inox,uvRect(9,788,490,228));
      for(const s of [-1,1]) horizontal(0,.091,s*.59,4.94,.065,'#a39794');
    }
    for(const [x,z,a] of [[9,-2.95,.1],[18,3.6,-.03],[30,-3,.2],[39,.64,.14],[56,4,0],[66,-19,1.5],
      [46,-25.3,-.17],[33,-33.7,.45],[8,-32,.07],[-14.9,-9,1.57],[-7,3,-.41]]) {
      setFrame(x,z,a);

      for(let j=0;j<12;j++){
        const u=(rnd()-.5)*3.5, v=.44*sin(j*6.99);
        put(plane,['#ffde96','#fd8f4a','#765774','#f6b6a4'][j%4],u,.033+j*.0005,v,
          .25+rnd()*.92,.045+.11*rnd(),1,-pi/2,0,0,sheen,soft);
      }
      glow(0,0,2.9,.98,'#ad592b',.049);
    }
    // 低角度經過糖葫蘆和維修用的小零件。
    const berry = new G.SphereGeometry(1,6,3);
    for (const [x,z,a] of [[30,2.87,.06],[66.15,-5.86,1.28],[46.3,-33.07,-.63],[9,-25.32,.02]]) {
      setFrame(x,z,a);
      box(-.46,.28,0,4.41,.07,.07,'#f2bf65');
      for(let j=0;j<5;j++) put(berry,'#ffffff',-1.12+j*.6,.32,0,.309,.32,.32,0,0,0,snacks,[.14,.588,.053,.066]);
      shade(0,0,2.26,.42);
    }
    const spare = ring([[.22,0],[.22,.12],[.12,.12],[.12,.01]],7);

    for(let j=0;j<20;j++) {
      const p = SIM.pose(T,1,97+j*1.04);
      const d = (j%2?-1:1)*(2.16+rnd()*.9);
      setFrame(p.x+sin(p.th)*d,-p.y+cos(p.th)*d,rnd()*pi);
      put(spare,[coal,'#ffaf2a','#218fd5','#e13842'][j%4],0,0,0);
      shade(0,0,.35,.25);
    }
    market.close();
    // 車輪位置轉到世界座標後，沿實際中心線挑出最近的七顆。
    function nearTrack(u, z, radius) {
      vec.set(u, 0, z).applyMatrix4(frame);
      for (let i = 0; i < T.n; i++) {
        if ((vec.x-T.x[i])**2 + (vec.z+T.y[i])**2 < radius*radius) return true;
      }
      return false;
    }
    const roller = new G.CylinderGeometry(1,1,1,6);
    const roundRoller = new G.CylinderGeometry(1,1,1,12);
    const tank = ring([[.85,0],[.85,3.16],[.36,3.84],[.36,4.38]],6);
    const skewer = new G.CylinderGeometry(1,1,1,4);
    const frontUV = uvRect(2,2,1020,380);
    const rearUV = [frontUV[0]+frontUV[2],frontUV[1],-frontUV[2],frontUV[3]];

    for (const [x, z, a, id] of carts) {
      setFrame(x, z, a);
      market.open();
      shade(0, -.45, 7.6, 3.75);
      glow(0, 3.55, 6.1, 2.35, '#ffac4c');
      // 四塊白鐵板直接圍成櫃體，上下由檯面和底座封住。背板反向，UV 保持原方向。
      const body = nearTrack(0,0,8) ? cabinets : inox;
      for (const side of [-1,1]) {
        const turn = side < 0 ? pi : 0;
        put(plane,'#ffffff',0,3.15,side*2.414,11.72,4.4,1,0,turn,0,body,side < 0 ? rearUV : frontUV);
        put(plane,'#ffffff',side*5.86,3.15,0,4.828,4.4,1,0,side*pi/2,0,body,uvRect(3,388,504,391));
        if (id%2===0 || side===1) put(plane, '#ffeecc', side * 5.89, 4.05, 0, 4.15, 1.55, 1, 0, side*pi/2, 0, menu, title(id));
        if (side > 0 && id % 3 !== 1) {
          put(wallBox,coal,0,3.87,2.51,8.15,2.54,.16);
          panel(0, 3.87, 2.61, 8, 2.39, menu, '#fff2cc', title(id));
        }
        put(plane,'#ffe3ac',0,5.6,side*2.74,12.29,.09,1,0,turn,0,light);
      }
      box(0, 5.52, 0, 12.3, .39, 5.45, steel);
      box(0, 1.04, 0, 11.92, .24, 4.96, '#384052');
      box(0, 13.45, 0, 12.85, 3.6, 5.95, '#4c4550');
      box(0, 15.36, 0, 13.15, .23, 6.21, '#354559');
      put(plane,['#c2e6ff','#f9b8a2','#9bc5be'][id%3],0,15.5,0,12.99,5.99,1,-pi/2,0,0,inox,uvRect(514,789,502,226));
      for(const k of [-1,1]) horizontal(k*5.8,15.66,0,.15,6.18,steel);
      for (const side of [-1,1]) {
        for (const u of [-5.5,5.5]) {
          put(post,steel,u,8.58,side*2.32,.16,6.04,.16);
          const tire = nearTrack(u, side*2.08, 5.6) ? roundRoller : roller;
          put(tire,'#211d2b',u,.55,side*2.08,.55,.41,.55,pi/2);

          shade(u,side*2.08,1.02,.61,.019);
          put(plane,steel,u,.77,side*2.31,.42,.76,1,0,side < 0 ? pi : 0);
        }
        put(plane, '#ffffff', 0, 13.45, side * 3, 12.52, 3.33, 1, 0, side < 0 ? pi : 0, 0, menu, title(id));
        put(plane, '#ffffff', side * 6.44, 13.45, 0, 5.84, 3.33, 1, 0, side * pi / 2, 0, menu, title(id));
        put(plane,'#fffde7',0,11.48,side*2.76,10.7,.22,1,0,side<0 ? pi : 0,0,light);
        panel(0, 10.94, side * 2.8, 11.4, 1.56, bulbs);
        if (side===1) put(fade,'#ffbc55',0,11.22,2.94,6.25,1.02,1,0,0,0,pool);
      }
      for (let i = 0; i < 3; i++) panel(2.7 + i * .91, 9.47, 2.85, .85, 3.14, prices, '#ffffff', label(2 * id + i % 2));
      if ([0,1,2,3,6].includes(id)) {
        const u = id===6 ? -6.85 : 6.85;
        put(tank,'#abb6b7',u,0,-.86);
        horizontalDisc(u,4.38,-.86,.36,steel);
        put(stem,brass,u,4.48,-.86,.22,.32,.22);
        panel(u,4.67,-.78,.69,.14,thin,'#c34a31');
        put(plane,coal,u*.92,4.41,-.86,1.13,.09,1,0,0,-Math.sign(u)*.23,thin);
        shade(u,-.86,1.23,1.08);
      }
      if (id === 8) {
        box(0, 8.6, -1.56, 10.95, 5.7, .66, '#813858');
        panel(0,8.6,-1.19,10.68,5.44,goods,'#ffffff',uvRect(514,742,506,278));
        panel(0,1.85,2.44,10.4,1.38,goods,'#ffffff',uvRect(514,742,506,48));
        for (let j = 0; j < 11; j++) {
          ball((j-5)*.94,6.23,1.94,.39,.5,.39,['#ff416d','#ffb41a','#47dbcd','#9590fe'][j%4],small);
          panel((j-5)*.94-.12,6.41,2.31,.106,.145,light);
        }
      } else {
        // 斜鐵盤、起伏的食材表面與伸出盤沿的一排串燒。
        for(let j=0;j<2;j++) {
          const u=-3.58+j*3.97, kind=j && id===7 ? 5 : id;
          put(cube,steel,u,6.36,1.22,3.96,.3,3.9,.32);
          put(kind === 5 ? fruit : mound,'#ffffff',u,6.57,1.22,3.8,3.85,1.6,-1.25,0,0,goods,food(kind));
          for(let n=0;n<5;n++){
            const px=u+(.75*n-1.5);
            if (id===0 || id===2) {
              put(skewer, '#ffffff',px,6.69,2,.336,2.79,.34,1.89,0,0,id===0?snacks:goods,
                id===0 ? [.46,.29,.08,.58] : food(2));
              put(plane,'#f6ca78',px,6.09,3.58,.066,.64,1,.32-pi/2,0,0,thin);
            } else {
              const h = 6.32+rnd()*.25;
              if (n%2 && body !== cabinets) continue;
              ball(px,h,2.86,.41,.37,.45,
                ['#cf532d','#9b4a23','#ffa02a','#ff9824','#d98942','#bad345','#e2832d','#eb4935'][kind],bead);
            }
          }
        }
        put(pot,'#ffffff',4.03,5.7,1.01,1.34,1.23,1.34,0,0,0,inox,uvRect(515,390,504,385));
        put(disc,id===5 || id===7 ? '#e68f26' : '#742c17',4.03,7.49,1.01,1.28,1.28,1,-pi/2);
        if (id%2===1) {
          if (body === cabinets) put(bowls,'#f3efe0',3.17,5.74,-1.28);
          put(stem,'#fff1d9',4.78,6.42,-1.36,.43,1.36,.43);
          put(disc,'#e98536',4.78,7.11,-1.36,.43,.43,1,-pi/2);
        } else {
          for(const i of (body === cabinets ? [-1,1] : [1])){
            box(3.73+.52*i,6.29,-1.24,.65,1.14,.65,i<0?'#b83221':'#ffb53d');
            put(raised,'#fff3d7',3.73+.52*i,7,-1.24,.27,.38,.27);
          }
        }
        for(const i of [-1,1]) put(plane,steel,2.11+i*.15,7,1.83,.091,2.8,1,.29,0,-.23+i*.103,thin);
        if(id%2===0 && body === cabinets) {
          // 檯側塑膠袋捲。
          put(skewer,'#fff4df',-5.63,5.89,-.65,.41,2.14,.41,pi/2);
        }
        if ([0,1,2,6].includes(id)) {
          for(let j=0;j<3;j++) put(plane,'#f2edff',4.03+.28*sin(j*3+x),8.15+.78*j,1.12,
            .87+.32*j,1.45,1,0,0,.36*sin(j*4),sheen,soft);
        }
      }
      market.close();
    }
    market.open();

    west();
    shade(0, 4, 26, 6.1);
    for (const u of [-20, 20]) {
      shade(u, 7.7, 4.4, 3.9);
    }
    glow(0, 9, 7, 5, '#f99539');
    put(fade, '#ffac26', 0, 6.98, -1.53, 5, 6, 1, 0, 0, 0, pool);

    glow(0, 1.7, 6.3, 3.78, '#ff9b33', 2.207);

    // 斜撐的四腳與空心橫檔，從車高看得穿另一側。
    const stools = [[-3.9, -5.2, .15], [14.3, 4.35, -.17], [30.7, -6.65, .2],
      [50.4, 4.2, -.24], [67.2, -10.3, .21], [67.3, -21.7, -.3], [50.6, -32.5, .07],
      [15.2, -33.4, -.25], [-2.5, -19.4, .22]];
    for (const [x,z,a] of dining) {
      for(const side of [-1,1]) stools.push([x+side*5.85,z+side*.32,a+side*.2]);
    }

    const cartons = [[-5, 6, .12], [13.3, -11], [31, 5.35, -.07], [34.15, 5.5, .04], [53.6, 4],
      [68.3, -14, -.1], [68.25, -17.1, -.04], [71.25, -15.2, .12], [66.7, -25.2, .17],
      [49, -36.6], [14.7, -36.9], [-2.8, -39.8], [5.5, -11.8, .18], [48.5, -10, -.16]];

    const stacks = cartons.map(place);
    for (const i of [2, 5, 7, 9, 11, 12]) stacks.push(place([cartons[i][0], cartons[i][1], .08, 2.485]));

    for (const [x,z,a] of stools) {
      setFrame(x,z,a);
      shade(0,0,2.48,2.25);
    }
    for (const matrix of stacks) {
      frame = matrix;
      horizontal(0,2.485,0,.53,2.86,'#cf8846');
    }
    setFrame();
    for (const [x, z] of cartons) shade(x, z, 2.44, 1.95);

    // 三足銅爐與香火。煙帶貼著鏡頭方向，頂點沿高度偏移。
    const burnerX = -6.1, burnerZ = -21.3;

    setFrame(burnerX, burnerZ);
    shade(0, 0, 3.1, 2.25);

    const bronze = '#946138';
    // 雙耳由連續轉折的銅節構成，朝巷口張開。
    setFrame(burnerX,burnerZ,.85);
    for (const side of [-1,1]) {
      const path = [[1.7,2.28],[2.48,2.54],[2.71,3.42],[2.47,4.13],[2.84,4.47],[3.07,4.3]];
      for(let k=1;k<path.length;k++){
        const [a,b]=path[k-1], [c,d]=path[k];
        put(stem,k%2 ? brass : bronze,side*(a+c)/2,(b+d)/2,0,.168,Math.hypot(c-a,d-b)+.14,.168,0,0,-side*Math.atan2(c-a,d-b));
      }
      ball(side*2.42,4.08,0,.29,.26,.3,'#e69336',pebble);
    }
    cyl(0,.12,0,2.18,.24,'#62515a');
    cyl(0,.27,0,1.96,.12,'#b38a66');
    const vessel = ring([[.85, .81], [1.68, 1.14], [2, 1.87], [1.93, 2.62], [1.47, 3.16],
      [1.41, 3.65], [1.63, 3.84], [1.53, 3.99], [1.34, 3.92], [1.28, 3.65]], 14);
    put(vessel, '#c89251', 0, 0, 0, 1,1,1,0,0,0,pillar,[0,0,3,1]);
    for (const [h, r] of [[1.12, 1.68], [3.15, 1.53], [3.76, 1.63], [3.93, 1.63]])
      put(ring([[r, -.056], [r, .056]], 14), brass, 0, h, 0);
    cyl(0, 3.69, 0, 1.3, .08, '#856356');
    for (let i = 0; i < 3; i++) {
      const a = 2 * pi * i / 3;
      setFrame(burnerX, burnerZ, a);
      put(pin, bronze, 0, .64, 1.17, .265, 1.3, .265, .25);
      ball(0, .21, 1.29, .39, .21, .39, brass, small);
      ball(0, 1.12, 1.36, .47, .39, .44, bronze, small);
    }
    for (let i = 0; i < 10; ++i) {
      setFrame(burnerX, burnerZ, i * pi / 5);
      put(cube, brass, 0, 2.29, 1.98, .41, .41, .11, 0, 0, pi / 4);
      const r = .3 + rnd() * .54, h = 1.5 + rnd() * .82;
      put(post, '#c73b20', 0, 3.7 + h / 2, r, .047, h, .047, .14);
      box(0, 3.7 + h, r + h * .07, .052, .088, .052, '#ffba5a', light);
    }
    market.close();
    const mist = new G.MeshBasicMaterial({ color: lin('#eed9ff'), transparent: true, opacity: .18,
      side: G.DoubleSide, depthWrite: false });
    const smoke = new G.Mesh(new G.PlaneGeometry(1, 6, 1, 16), mist);
    smoke.position.set(burnerX, 5.19, burnerZ);

    root.add(smoke);
    const points = smoke.geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const u = 1 - Math.floor(i / 2) / 16;
      const w = (.16 + u * .95) * (1 - u ** 4);
      points.setXYZ(i, u * (1.35 + sin(u * 11)) + (i % 2 ? w : -w), u * 6.5, .25 * sin(u * 8));
    }
    smoke.geometry.computeBoundingSphere();
    // 廟旁與店前的榕樹。分枝、內層暗葉和迎光的新葉分開造型。
    market.open();

    for (const [x, z, h] of [[-14, 11, 21], [-13, -44, 24], [10, 21, 18], [36, 21, 22],
      [67, 19, 19], [80, -13, 24], [73, -39, 22], [45, -49, 20], [12, -47, 23]]) {
      if (x === 80) {
        market.close();
        market.open();
      }
      setFrame(x, z);
      put(new G.CylinderGeometry(.72, 1.42, h * .77, 6, 1, true), '#422935', 0, h * .385, 0);
      shade(0, 0, 9, 6);

      for (let j = 0; j < 5; j++) {
        const a = j * 2.4, d = j ? 5.9 : 0, b = h - (j ? 4 + rnd() * 4 : 0);
        if (j && j%2) put(stem, '#462835', d * cos(a) / 2, b - 3, d * sin(a) / 2, .55, 8.7, .55, 0, -a, j ? -.77 : 0);
        for (let i = 0; i < 2; i++) {
          const dx = (rnd() - .5) * 7, dz = (rnd() - .5) * 7;
          const r = 3.55 + rnd() * 2;
          put(bead, ['#1c323a', '#263e40', '#4a543b', '#756434'][i], d * cos(a) + dx, b + i + rnd() * 1.7,
            d * sin(a) + dz, r*1.11, r * .87, r*1.11, rnd(), rnd(), rnd());
        }
      }
    }
    market.close();
    market.open();

    for (const [x, z, a, h] of [[-11.8, -10, pi / 2, 9], [63, -6, pi / 2, 9.8], [64, -21.5, pi / 2, 10.1],
      [4, -28, 0, 9.5], [38, -1.5, 0, 9.7], [22, 0, 0, 9.3]]) {
      setFrame(x, z, a);
      for (const side of [-1, 1]) {
        put(plane, '#fff6d3', 0, h - .65, side * 4, 8.19, 2.06, 1, 0, pi / 2, -side * .186, bulbs);
      }
    }
    for (const x of [4, 14, 27, 43, 54]) {
      setFrame(x, -27);
      glow(0,4.5,3.84,2.75,'#ae5828');
      glow(0,30.2,3.9,2.1,'#924228');
    }
    // 兩端固定的電線。只在切換可見燈串時更新實例矩陣。
    const paper = tex('lantern', { fog: false, tint: '#ffa984' });
    const lantern = new G.SphereGeometry(1, 6, 3);
    const lp = lantern.attributes.position, lu = lantern.attributes.uv;
    const paperLight = new G.BufferAttribute(new Float32Array(lp.count*3),3);
    lantern.setAttribute('color',paperLight);
    for (let i = 0; i < lu.count; i++) {
      const edge = Math.abs(lp.getY(i));
      paperLight.setXYZ(i,1.5-edge*.94,1.95-edge*1.4,1.25-edge*.83);
      lu.setXY(i, .25 + .154 * sin(4 * pi * lu.getX(i)), .574 + .218 * lp.getY(i));
    }
    const hooks = [];
    const lines = [
      [-1.75, 1, 14.8, 9.5, 0], [13.8, 0, 14, 10, 0], [29.4, 0, 16, 9.5, 0],
      [48.9, -.5, 14, 10.8, 0], [62.8, -14, 15.6, 10, pi / 2],
      [49, -29, 14, 10, 0], [31, -28, 14, 10.5, 0], [13.75, -29, 13, 10, 0], [-.98, -28, 13, 10.8, 0]
    ];
    const across = lines.length*7;
    lines.push([15,-33.32,31,20.25,pi/2],[47,-33.32,33,20.25,pi/2]);
    for (const [x, z, length, height, a] of lines) {
      setFrame(x, z, a);
      if (hooks.length === across) {
        market.close();
        market.open();
      }
      const curve = u => height - 1.96 * (1 - u * u);
      for (const side of [-1, 1]) put(post,coal,0,height/2,side*length/2,.14,height,.14);
      for (let i = 0; i < 8; ++i) {
        const u = i / 4 - 1, v = u + .25, dh = curve(v) - curve(u);
        put(plane, coal, 0, (curve(u) + curve(v)) / 2, (u + v) * length / 4, .06,
          Math.hypot(length / 8, dh), 1, pi/2 - Math.atan2(dh,length/8),0,0,thin);
        if (i > 0) hooks.push(frame.clone().multiply(new G.Matrix4().makeTranslation(0, curve(u), u * length / 2)));
      }
    }
    for (const u of [-18, -14, -10, -6, -2, 2, 6, 10, 14, 18]) {
      west();
      hooks.push(frame.clone().multiply(new G.Matrix4().makeTranslation(u, 15.2, 5.7)).scale(vec.set(1.65, 1.65, 1.65)));
    }
    market.close();
    const showMarket = market.build();
    for (const mesh of group.children) {
      const m = mesh.material;
      mesh.castShadow = m === cabinets;
      if (m === menu || m === prices) mesh.renderOrder = -4;
      if (m === snacks || m === goods) mesh.renderOrder = -3;
      if (m === inox || m === cabinets) mesh.renderOrder = -2;
    }

    begin('宮燈');
    put(plane, coal, 0, -.22, 0, .11, .44, 1, 0, pi / 2, 0, thin);
    ball(0, -1.14, 0, .97, .81, .97, '#ffffff', lantern, paper);
    put(plane, '#ff5225', 0, -2.21, 0, .15, .58, 1, 0, pi / 2, 0, thin);
    put(halo, '#f76b13', .9, -1.19, 0, 1.67, 1.67, 1, 0, pi / 2, 0, pool);
    const lamps = finish(hooks);
    let firstLamp = 0;

    begin('紅塑膠凳', -6);
    const red = '#da2c26';
    box(0, 3.26, 0, 2.64, .44, 2.64, red);
    horizontal(0,3.535,0,2.48,2.48,'#ff4c36');
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        put(post, red, a * 1.22, 1.58, b * 1.22, .48, 3.19, .48, -.137 * b, 0, .137 * a);
      }
      put(rail,red,a*1.31,1.04,0,2.5,.39,.29,0,pi/2);
      put(rail,red,0,1.04,a*1.31,2.5,.39,.29);
    }

    for (const sign of [-1, 1]) {
      put(plane,'#ff9880',0,3.37,sign*1.326,2.55,.045,1,0,sign < 0 ? pi : 0);
      put(plane, '#ff9980', sign * 1.326, 3.37, 0, 2.55, .045, 1, 0, sign * pi / 2);
    }
    finish(stools.map(place));
    begin('紙箱', -5);
    put(raised,'#f0d4ba',0,1.23,0,2.91,2.46,2.86,0,0,0,snacks,[.699,.24,.265,.451]);
    finish(stacks);

    const plaza = 1 << (carts.length + 1);
    const cartAxes = carts.map(([, , a]) => [cos(a),sin(a)]);
    return (t, cam) => {
      const p = cam.position;
      sky.position.x = p.x;
      sky.position.z = p.z;
      sc.fog.near = 25 + Math.max(0, p.y - 6);
      sc.fog.far = sc.fog.near + 145;
      let walls = 0;
      blocks.forEach(([x,z,a],i) => {
        if ((p.x-x)*sin(a)+(p.z-z)*cos(a)>1) walls |= 1 << i;
      });
      showBlocks(walls);
      temple.visible = p.x > -18;
      // 遠眺時收起視線前方的攤車，靠近地面時只移開鏡頭所在的那一座。
      // 第 0 區為固定攤位，接著是攤車、廟埕小物、兩排樹、燈串。
      let mask = 1 | plaza;
      for (let i = 0; i < carts.length; i++) {
        const [x,z] = carts[i], [c,s] = cartAxes[i];
        const dx = p.x - x, dz = p.z - z;
        if (p.y < 16 && Math.abs(dx*c - dz*s) < 6.9 && Math.abs(dx*s + dz*c) < 3.35) continue;
        if (p.y > 6 && p.y < 55 && ((p.z > 17 && z > 3) || (p.z < -44 && z < -33) || (p.x > 71 && x > 67))) continue;
        mask |= 1 << (i+1);
      }
      const showTrees = p.y < 11 || p.y > 40;
      if (showTrees) mask |= plaza << 1;
      if (showTrees || (p.x < 65 && p.z > -41)) mask |= plaza << 2;
      if (p.y < 12) mask |= plaza << 3;
      mask |= plaza << 4; // 廟前較高的懸索
      showMarket(mask);

      // 高視角只留廟簷和遠邊的燈，不讓橫跨賽道的燈籠遮住車。
      const first = p.y < 12 ? 0 : across;
      const end = p.x > -18 ? hooks.length : hooks.length - 10;
      for (const part of lamps.children) {
        if (firstLamp !== first) {
          for (let i = first; i < hooks.length; i++) part.setMatrixAt(i-first, hooks[i]);
          part.instanceMatrix.needsUpdate = true;
        }
        part.count = end-first;
      }
      firstLamp = first;

      smoke.rotation.y = Math.atan2(p.x - burnerX, p.z - burnerZ);
    };
  };
})();

