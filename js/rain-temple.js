/* 廟埕夜雨。座標以 room-temple 的地坪為零點，一單位是一台車長。 */
(function () {
  const G = THREE, calm = matchMedia('(prefers-reduced-motion: reduce)');

  // 同一盞燈的吊繩、燈身、穗子和光暈共用掛點。保留場景切換遠近燈串的實例矩陣。
  function swing(lamps, time, wind) {
    const parts = lamps.children.map(mesh => {
      const original = mesh.material, m = original.clone();
      m.onBeforeCompile = shader => {
        shader.uniforms.rainTime = time;
        shader.uniforms.wind = wind;
        shader.vertexShader = 'uniform float rainTime, wind;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec2 hook = instanceMatrix[3].xz;
            float phase = dot(hook, vec2(0.19, 0.31));
            float a = wind * (0.077 * sin(1.72 * rainTime + phase)
                            + 0.024 * sin(2.53 * rainTime + phase * 1.7));
            float c = 1.0 - 0.5 * a * a;
            transformed.xy = mat2(c, a, -a, c) * transformed.xy;
          #endif`);
      };
      mesh.material = m;
      return { mesh, original, m };
    });
    return {
      // 原場景的宮燈紙貼圖可能在開賽後才載入。只借用，離場由原材質負責釋放。
      sync() {
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          if (p.m.map !== p.original.map) {
            p.m.map = p.original.map;
            p.m.color.copy(p.original.color);
            p.m.needsUpdate = true;
          }
        }
      },
      stop() {
        for (const p of parts) {
          p.mesh.material = p.original;
          p.m.dispose();
        }
      }
    };
  }

  // 一批四邊形只送一次。position 是中心，uv 是四角，data 依效果存放方向與大小。
  function batch(root, time, order, fill, vertexShader, fragmentShader) {
    const positions = [], uv = [], data = [], indices = [];
    fill((x, h, z, a, b, c, d) => {
      const n = positions.length / 3;
      for (let i = 0; i < 4; i++) {
        positions.push(x, h, z);
        uv.push(i & 1 ? 1 : -1, i & 2 ? 1 : -1);
        data.push(a, b, c, d);
      }
      indices.push(n, n+2, n+1, n+1, n+2, n+3);
    });
    const geo = new G.BufferGeometry();
    geo.setAttribute('position', new G.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new G.Float32BufferAttribute(uv, 2));
    geo.setAttribute('data', new G.Float32BufferAttribute(data, 4));
    geo.setIndex(indices);
    const mat = new G.ShaderMaterial({
      uniforms: { t: time }, transparent: true, depthWrite: false, side: G.DoubleSide,
      vertexShader: 'uniform float t; attribute vec4 data;\n' + vertexShader,
      fragmentShader: 'uniform float t;\n' + fragmentShader
    });
    const mesh = new G.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    root.add(mesh);
    return mesh;
  }

  // 攤車已合併成「夜市」。從高度 15.5 的白鐵頂板讀出兩條長邊，外推至摺邊。
  function eaves(market, T, add) {
    for (const mesh of market.children) {
      const p = mesh.geometry.attributes.position;
      for (let i = 0; i + 3 < p.count; i++) {
        if (p.getY(i) !== 15.5 || p.getY(i+1) !== 15.5 || p.getY(i+2) !== 15.5 || p.getY(i+3) !== 15.5) continue;
        const x = (p.getX(i) + p.getX(i+3)) * .5, z = (p.getZ(i) + p.getZ(i+3)) * .5;
        const dx = (p.getX(i+1) - p.getX(i)) / 12.99, dz = (p.getZ(i+1) - p.getZ(i)) / 12.99;
        for (const base of [-6.24, -5.85, -3.1, -.75, 2.7, 5.98]) {
          for (const side of [-1, 1]) {
            const u = base + .19 * Math.sin(x + side*z + base);
            const v = side * 3.13, px = x + dx*u - dz*v, pz = z + dz*u + dx*v;
            // 棚角若探到軌道上，省略這顆水滴，避免穿過路面才濺開。
            let clear = true;
            for (let j = 0; j < T.n; j += 3) {
              if ((T.x[j]-px)**2 + (T.y[j]+pz)**2 < 1.96**2) { clear = false; break; }
            }
            if (clear) add(px, 15.25, pz, x, z, dx, dz);
          }
        }
        i += 3;
      }
    }
  }

  // 一顆水珠先掛在棚邊，加速落下，再把同一片轉到地面展成水圈。
  const dropVertex = `
    varying vec2 q;
    varying float splash, alpha, warm;
    void main() {
      q = uv;
      vec2 eye = cameraPosition.xz - data.xy;
      vec2 axis = data.zw;
      vec2 local = abs(vec2(dot(eye, axis), dot(eye, vec2(-axis.y, axis.x))));
      float seed = fract(dot(position.xz, vec2(0.371, 0.623)));
      float age = mod(t + seed * 2.9, 1.48 + seed * 0.86);
      float fall = clamp((age - 0.26) / 0.83, 0.0, 1.0);
      float h = mix(position.y, 0.057, fall * fall);
      vec3 p = vec3(position.x, h, position.z);
      splash = clamp((age - 1.09) / 0.37, 0.0, 1.0);
      warm = 1.0 - smoothstep(0.0, 3.6, abs(h - 10.9));
      alpha = (1.0 - smoothstep(19.0, 42.0, length(eye))) * (1.0 - smoothstep(12.0, 17.0, cameraPosition.y));
      if (age >= 1.46 || alpha <= 0.0 || (local.x < 6.9 && local.y < 3.35 && cameraPosition.y < 16.0)) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        return;
      }
      if (age < 1.09) {
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        mv.xy += uv * vec2(0.029 + 0.009 * seed, 0.048 + 0.20 * fall);
        alpha *= smoothstep(0.0, 0.19, age) * smoothstep(1.1, 3.1, -mv.z);
        gl_Position = projectionMatrix * mv;
      } else {
        p.xz += uv * (0.09 + 0.42 * splash);
        alpha *= 1.0 - splash;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    }`;
  const dropFragment = `
    varying vec2 q;
    varying float splash, alpha, warm;
    void main() {
      float r = length(q);
      float k = splash > 0.0 ? 1.0 - smoothstep(0.025, 0.18, abs(r - 0.78))
                             : (1.0 - smoothstep(0.38, 1.0, r)) * (0.76 - 0.24 * q.y);
      gl_FragColor = vec4(mix(vec3(0.72, 0.88, 1.0), vec3(1.0, 0.87, 0.61), warm), alpha * k * 0.81);
    }`;

  // 沿護欄外側，讓水窪長邊順著彎道；挑最近的實際宮燈決定紅光的位置。
  function pools(T, lamps, add) {
    const hooks = lamps.children[0].instanceMatrix.array;
    for (let i = 3, side = 1; i < T.n; i += 24 + i % 11, side = -side) {
      const c = Math.cos(T.th[i]), s = Math.sin(T.th[i]), d = side * (2.8 + .32 * Math.sin(i));
      const x = T.x[i] + s*d, z = -T.y[i] + c*d;
      let best = Infinity, lx = 0, lz = 0;
      for (let j = 0; j < hooks.length; j += 16) {
        const dx = hooks[j+12]-x, dz = hooks[j+14]-z, dist = dx*dx + dz*dz;
        if (dist < best) { best = dist; lx = dx; lz = dz; }
      }
      add(x, .041, z, c, -s, lx, lz);
    }
  }
  const poolVertex = `
    varying vec2 q, offset, reflected;
    varying float seed, strength, fade, detail;
    void main() {
      q = uv;
      seed = fract(dot(position.xz, vec2(0.31, 0.59)));
      vec2 along = data.xy, across = vec2(-along.y, along.x);
      offset = along * uv.x * (2.3 + 1.1 * seed) + across * uv.y * (1.28 - 0.46 * seed);
      vec2 eye = cameraPosition.xz - position.xz;
      float dist = length(eye);
      vec2 dir = eye / max(0.01, dist);
      vec2 delta = offset - data.zw * 0.14;
      delta.x -= 0.045 * sin(1.72 * t + dot(position.xz + data.zw, vec2(0.19, 0.31)));
      reflected = vec2(dot(delta, vec2(-dir.y, dir.x)), dot(delta, dir));
      strength = (1.0 - smoothstep(3.0, 10.0, length(data.zw))) * (1.0 - 0.66 * smoothstep(7.0, 12.0, cameraPosition.y));
      fade = 1.0 - smoothstep(21.0, 43.0, dist);
      detail = 1.0 - smoothstep(5.0, 12.0, dist);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(offset.x, 0.0, offset.y), 1.0);
    }`;
  const poolFragment = `
    varying vec2 q, offset, reflected;
    varying float seed, strength, fade, detail;
    void main() {
      float phase = seed * 6.28;
      float edge = dot(q,q) + 0.12 * sin(q.x * 9.0 + phase) + 0.08 * sin(q.y * 12.0 - q.x * 5.0)
                 + 0.04 * sin(q.x * 21.0 + q.y * 7.0 + phase);
      float wet = (1.0 - smoothstep(0.69, 0.92, edge)) * (1.0 - smoothstep(0.88, 1.0, max(abs(q.x), abs(q.y))));
      float age = fract(t * 0.91 + seed);
      float radius = length(offset - vec2(seed - 0.5, 0.12));
      float ring = (1.0 - smoothstep(0.012, 0.055, abs(radius - age * 0.79))) * (1.0 - age) * detail;
      float wave = detail * (sin(25.0 * reflected.y + phase + t * 2.1) + 0.5 * sin(41.0 * reflected.y - t));
      vec2 p = reflected + vec2(0.085 * wave + 0.12 * ring, 0.0);
      float glow = max(0.0, 1.0 - dot(p * vec2(1.42, 0.54), p * vec2(1.42, 0.54)));
      float light = glow * (0.77 + 0.15 * wave) * strength;
      vec3 color = mix(vec3(0.13, 0.15, 0.25), vec3(0.44, 0.51, 0.63), 0.34 + 0.26 * q.y);
      color = mix(color, vec3(1.0, 0.21, 0.095), light);
      color += vec3(0.46, 0.37, 0.13) * light * smoothstep(0.52, 0.93, glow);
      color += vec3(0.49, 0.58, 0.64) * (ring + 0.32 * smoothstep(0.62, 0.8, edge));
      gl_FragColor = vec4(color, fade * wet * (0.51 + 0.34 * light + 0.14 * ring));
    }`;

  RAIN.add.temple = (view, race, o) => {
    const sc = view.stage.scene, lamps = sc.getObjectByName('宮燈'), market = sc.getObjectByName('夜市');
    if (o.inside || !lamps || !market) return null;
    const root = lamps.parent, time = { value: 0 }, wind = { value: calm.matches ? 0 : 1 };
    const water = batch(root, time, 2, add => pools(race.T, lamps, add), poolVertex, poolFragment);
    const drops = batch(root, time, 3, add => eaves(market, race.T, add), dropVertex, dropFragment);
    const lights = swing(lamps, time, wind);
    drops.visible = !calm.matches;
    return {
      tick(dt) {
        lights.sync();
        drops.visible = !calm.matches;
        wind.value = calm.matches ? 0 : 1;
        if (!calm.matches) time.value += dt;
      },
      stop() {
        lights.stop();
        for (const mesh of [water, drops]) {
          root.remove(mesh);
          mesh.geometry.dispose();
          mesh.material.dispose();
        }
      }
    };
  };
})();
