/* 學校泳池盃。沿用 room-pool 的局部座標，地磚為零，朝更衣室為 +z。 */
(function () {
  const T3 = THREE, calm = matchMedia('(prefers-reduced-motion: reduce)');

  // 開賽時合成一次可重複的積水紋理。不同尺度的雜訊讓水窪有碎邊，
  // 遠處交給 mipmap 濾掉細紋，追車時地面才不會閃爍。
  function filmMap(rnd) {
    const n = 128, pixels = new Uint8Array(n * n * 4);
    const field = new Float32Array(n * n);
    for (let size = 4; size <= 64; size *= 2) {
      const grid = new Float32Array(size * size), mask = size - 1;
      for (let i = 0; i < grid.length; i++) grid[i] = rnd() - .5;
      const weight = Math.sqrt(4 / size);
      for (let y = 0; y < n; y++) {
        const v = y * size / n, row = Math.floor(v), f = v - row;
        const a = row * size, b = ((row + 1) & mask) * size;
        for (let x = 0; x < n; x++) {
          const u = x * size / n, l = Math.floor(u), r = (l + 1) & mask, t = u - l;
          field[y * n + x] += weight * ((1 - f) * ((1 - t) * grid[a+l] + t * grid[a+r])
            + f * ((1 - t) * grid[b+l] + t * grid[b+r]));
        }
      }
    }
    for (let i = 0; i < field.length; i++) {
      pixels[4*i] = Math.max(0, Math.min(255, 128 + 210 * field[i]));
      pixels[4*i+1] = rnd() * 255;
      pixels[4*i+3] = 255;
    }
    const map = new T3.DataTexture(pixels, n, n, T3.RGBAFormat);
    map.wrapS = map.wrapT = T3.RepeatWrapping;
    map.magFilter = T3.LinearFilter;
    map.minFilter = T3.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  }

  function wetDeck(tiles, map) {
    // 原地磚網格也包含看台的五個踏面，直接沿用其輪廓與高度。
    const m = new T3.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { film: { value: map } },
      vertexShader: `
        varying vec3 p, eye;
        void main() {
          p = position;
          vec4 w = modelMatrix * vec4(p, 1.0);
          eye = cameraPosition - w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform sampler2D film;
        varying vec3 p, eye;
        void main() {
          vec2 wet = texture2D(film, p.xz / 18.0).rg;
          // 更衣室和帆布下方收乾。地磚原圖每 14 單位有 12 格。
          float roof = max(abs(p.x - 10.0) - 22.7, 8.0 - p.z);
          float tent = max(abs(p.x - 60.5) - 13.5, abs(p.z - 12.0) - 6.2);
          float exposed = smoothstep(-0.4, 0.9, min(roof, tent));
          vec2 tile = abs(fract(p.xz * (12.0 / 14.0)) - 0.5);
          float dist = length(eye);
          float grout = smoothstep(0.443, 0.495, max(tile.x, tile.y)) * (1.0 - smoothstep(5.0, 16.0, dist));
          float pool = smoothstep(0.51, 0.68, wet.r);
          // 低角度時水膜映出冷白天光，積水之間仍透出原本的磁磚紋理。
          vec3 v = normalize(eye);
          float grazing = 1.0 - abs(v.y);
          float sky = 0.5 + 0.5 * dot(v.xz, vec2(0.8, -0.6));
          float gloss = (0.35 + 0.65 * grazing) * (0.60 + 0.40 * sky);
          float shine = gloss * (0.17 + pool * 0.83) * (1.0 - 0.55 * grout);
          vec3 tint = mix(vec3(0.12, 0.22, 0.31), vec3(0.83, 0.94, 1.0),
                          min(1.0, shine * 1.48 + 0.10 * wet.g));
          float alpha = (0.24 + 0.32 * shine) * exposed * (1.0 - smoothstep(26.0, 54.0, dist));
          gl_FragColor = vec4(tint, alpha);
        }`
    });
    const deck = new T3.Mesh(tiles.geometry.clone(), m);
    deck.position.y = .009;
    deck.renderOrder = -2; // 先鋪反光，讓場景原有的樹影和接觸陰影蓋在上方
    return deck;
  }

  // 每個落點共用一組時序和偏移量。水平的波紋與朝向鏡頭的水珠共用一批四邊形。
  function impacts(waterY, rnd, time, spray) {
    const centers = [], cycles = [], arcs = [];
    function hit(x, z, size) {
      const phase = rnd(), rate = .88 + rnd() * .48;
      const add = (dx, h, dz) => {
        centers.push(x, waterY + .012, z);
        cycles.push(phase, rate, size);
        arcs.push(dx, h, dz);
      };
      add(0, 0, 0);
      if (size < .66) return;
      const a = rnd() * Math.PI * 2;
      for (let i = 0; i < 3; i++) {
        const angle = a + i * 2.09 + rnd() * .6, r = .10 + rnd() * .17;
        add(Math.cos(angle) * r, .065 + rnd() * .15, Math.sin(angle) * r);
      }
    }
    // 池壁留出每次換落點的偏移和最大波半徑，左下角避開內縮的岸邊。
    for (let z = -62.5; z < -11.4; z += 1.5) {
      for (let x = -14.5; x < 74.6; x += 1.5) {
        if (x < -10.6 && z > -19.4) continue;
        hit(x, z, .36 + rnd() * .46);
      }
    }
    const g = new T3.InstancedBufferGeometry();
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('position', new T3.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
    g.setAttribute('centerHit', new T3.InstancedBufferAttribute(new Float32Array(centers), 3));
    g.setAttribute('cycle', new T3.InstancedBufferAttribute(new Float32Array(cycles), 3));
    g.setAttribute('arc', new T3.InstancedBufferAttribute(new Float32Array(arcs), 3));
    g.instanceCount = centers.length / 3;
    const m = new T3.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { time, spray },
      vertexShader: `
        attribute vec3 centerHit, cycle, arc;
        uniform float time, spray;
        varying vec2 q;
        varying float alpha, width, drop;
        void main() {
          float life = cycle.x + time * cycle.y;
          float age = fract(life);
          vec3 p = centerHit;
          p.xz += (fract(vec2(cycle.x, cycle.y) * vec2(71.3, 53.7)
                    + floor(life) * vec2(0.618, 0.414)) - 0.5) * 1.32;
          vec4 v = modelViewMatrix * vec4(p, 1.0);
          float dist = length(v.xyz);
          q = position.xy;
          drop = step(0.001, arc.y);
          width = 0.0;
          if (drop > 0.5) {
            float t = min(1.0, age / (0.16 + arc.y * 0.45));
            v.xyz += mat3(modelViewMatrix) * (arc * vec3(t, 4.0*t*(1.0-t), t));
            v.xy += q * vec2(0.022, 0.037) * (1.0 - 0.55*t);
            alpha = spray * 0.9 * (1.0 - smoothstep(0.48, 1.0, t)) * (1.0 - smoothstep(10.0, 22.0, dist));
          } else {
            float radius = cycle.z * (0.07 + age * (1.52 - 0.59 * age));
            v.xyz += mat3(modelViewMatrix) * vec3(q.x, 0.0, -q.y) * radius;
            width = min(0.19, (0.017 + 0.0023 * dist) / radius);
            alpha = smoothstep(0.0, 0.085, age) * (1.0 - smoothstep(0.22, 1.0, age))
                    * (1.0 - smoothstep(16.0, 35.0, dist)) * (0.47 + 0.37 * cycle.z);
          }
          gl_Position = alpha > 0.001 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        varying vec2 q;
        varying float alpha, width, drop;
        void main() {
          float d = length(q);
          vec3 light = vec3(0.86, 0.98, 1.0);
          if (drop > 0.5) {
            gl_FragColor = vec4(light, alpha * (1.0 - smoothstep(0.4, 1.0, d)));
          } else {
            float rim = 1.0 - smoothstep(0.0, width, abs(d - 0.81));
            float echo = 1.0 - smoothstep(0.0, width * 0.82, abs(d - 0.49));
            float trough = 1.0 - smoothstep(0.0, width, abs(d - 0.81 + width));
            float crest = rim * (0.85 + 0.18*q.y) + 0.46 * echo;
            gl_FragColor = vec4(mix(light, vec3(0.04, 0.32, 0.44), trough),
                                alpha * (crest + 0.37 * trough));
          }
        }`
    });
    const mesh = new T3.Mesh(g, m);
    mesh.renderOrder = -1;
    mesh.frustumCulled = false;
    return mesh;
  }

  RAIN.add.school = (view, race, o) => {
    if (o.inside) return;
    let water, tiles, glints;
    view.stage.scene.traverse(obj => {
      if (obj.isMesh && obj.renderOrder === -3 && obj.geometry.parameters &&
          obj.geometry.parameters.width === 92 && obj.geometry.parameters.height === 54) water = obj;
    });
    if (!water) return;
    const parent = water.parent;
    // 地磚在固定群組，晴天光點則在泳池根節點下的另一個群組。
    parent.parent.traverse(obj => {
      if (!obj.isMesh) return;
      const a = obj.geometry.attributes, m = obj.material;
      if (obj.renderOrder === 30 && a.normal && a.normal.getY(0) > .99) tiles = obj;
      if (m.transparent && m.blending === T3.AdditiveBlending && m.opacity > .7) glints = m;
    });
    const rnd = SIM.rng(7319), time = { value: 0 }, spray = { value: calm.matches ? 0 : 1 };
    const map = tiles && filmMap(rnd), deck = tiles && wetDeck(tiles, map);
    const drops = impacts(water.position.y, rnd, time, spray);
    const sunny = glints && glints.color.clone();
    if (glints) glints.color.multiplyScalar(.12);
    if (deck) parent.add(deck);
    parent.add(drops);
    return {
      tick(dt) {
        const quiet = calm.matches;
        time.value += dt * (quiet ? .22 : 1);
        spray.value = quiet ? 0 : 1;
      },
      stop() {
        if (glints) glints.color.copy(sunny);
        for (const mesh of [drops, deck]) {
          if (!mesh) continue;
          parent.remove(mesh);
          mesh.geometry.dispose();
          mesh.material.dispose();
        }
        if (map) map.dispose();
      }
    };
  };
})();
