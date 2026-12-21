/* 百貨頂樓魔王賽。只在屋面疊色，不重畫場景或改動跑道材質。 */
(function () {
  const G = THREE, calm = matchMedia('(prefers-reduced-motion: reduce)');

  // 開賽時烘一張可重複的水紋。紅色是積水範圍，綠、藍是不同尺度的起伏。
  function waterMap(rand) {
    const size = 256, pixels = new Uint8Array(size * size * 4);
    const grid = new Float32Array(size * size);
    for (let i = 0; i < grid.length; i++) grid[i] = rand();
    function noise(x, z, step) {
      const a = x - x % step, b = z - z % step;
      const c = (a + step) % size, d = (b + step) % size;
      const u = (x - a) / step, v = (z - b) / step;
      const lo = grid[b * size + a] * (1 - u) + grid[b * size + c] * u;
      const hi = grid[d * size + a] * (1 - u) + grid[d * size + c] * u;
      return lo * (1 - v) + hi * v;
    }
    for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
      const i = z * size + x, fine = noise(x, z, 4);
      const depth = .42 * noise(x,z,32) + .29 * noise(x,z,16) +
        .16 * noise(x,z,8) + .09 * fine + .04 * grid[i];
      pixels[i*4] = 255 * Math.min(1, Math.max(0, (depth - .515) * 15));
      pixels[i*4+1] = 255 * fine;
      pixels[i*4+2] = 255 * grid[i];
      pixels[i*4+3] = 255;
    }
    const map = new G.DataTexture(pixels, size, size, G.RGBAFormat);
    map.wrapS = map.wrapT = G.RepeatWrapping;
    map.magFilter = G.LinearFilter;
    map.minFilter = G.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  }

  const water = `
    uniform sampler2D surface;
    uniform float time;
    varying vec2 floorXZ;
    vec3 wetness() {
      vec2 tile = mat2(.039, .019, -.015, .049) * floorXZ;
      vec3 n = texture2D(surface, tile).rgb;
      vec2 wave = texture2D(surface, floorXZ * vec2(.13, .31) + vec2(time * .014, 0.0)).gb;
      return vec3(n.r, n.g - .5, dot(wave - .5, vec2(.72, .28)));
    }`;

  function puddles(uniforms) {
    const geo = new G.PlaneGeometry(143, 82).rotateX(-Math.PI / 2).translate(-5, 0, -28);
    return new G.Mesh(geo, new G.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: `
        varying vec2 floorXZ;
        void main() {
          floorXZ = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: water + `
        uniform float level;
        void main() {
          vec3 w = wetness();
          vec3 ray = normalize(vec3(floorXZ.x, level, floorXZ.y) - cameraPosition);
          float grazing = 1.0 - abs(ray.y);
          float west = max(0.0, dot(ray.xz, vec2(-.939, -.344)));
          float sky = smoothstep(.035, .26, -ray.y + .11*w.y + .13*w.z);
          vec3 dusk = mix(vec3(.47,.57,.73), vec3(1.0,.66,.39), west*west*west);
          vec3 reflection = mix(vec3(.22,.23,.34), dusk, .32 + .68*sky);
          reflection += .12*w.y + .21*w.z;
          float strength = .30 + .34*grazing*grazing;
          gl_FragColor = vec4(mix(vec3(.12,.15,.22), reflection, w.x),
                              mix(.19, strength, w.x));
        }`
    }));
  }

  // 用屋面下方的虛像投影到水面。攤位沿用原本的招牌貼圖，彩旗和燈泡只取色塊。
  function reflections(uniforms) {
    const pos = [], uv = [], tint = [], idx = [];
    function panel(x, z, dx, dz, bottom, top, color, kind) {
      const i = pos.length / 3;
      pos.push(x,bottom,z, x+dx,bottom,z+dz, x+dx,top,z+dz, x,top,z);
      uv.push(0,0, 1,0, 1,1, 0,1);
      for (let j = 0; j < 4; j++) tint.push(...color, kind);
      idx.push(i,i+1,i+2, i,i+2,i+3);
    }
    panel(21,-17.75,0,-16.5,0,11,[1,1,1],0);
    const flags = [[.94,.19,.17],[1,.93,.81],[.18,.38,.81],[.18,.54,.87],[1,.7,.24]];
    // 與 room-roof.js 的旗繩端點、下垂量一致。
    for (const [x,z,X,Z,h,count,sag] of [
      [1,-5,1,5,6.5,7,.98], [21,-5,21,6,6.64,7,1.06], [33,-3.1,33,10.4,7.25,8,1.42],
      [37,10.4,55,10.4,7.9,10,1.58], [42,-30,42,-20,6.8,6,1.05], [-71,-17,-59,-17,7.6,7,1.4]
    ]) {
      const dx = (X-x)/count, dz = (Z-z)/count;
      for (let i = 0; i < count; i++) {
        const u = (i+.5)/count, top = h - sag*4*u*(1-u);
        panel(x+i*dx,z+i*dz,dx,dz,top-2.18,top,flags[i%5],1);
      }
    }
    for (let i = 0; i < 32; i++) {
      const a = i*Math.PI/16, s = Math.sin(a), c = Math.cos(a);
      for (const h of [2.08,11.22,13.61]) {
        const r = h < 3 ? 12.5 : 12.64;
        panel(-4+r*s-.53*c,-29+r*c+.53*s,1.06*c,-1.06*s,h-1.18,h+1.18,[1,.78,.33],2);
      }
    }
    const geo = new G.BufferGeometry();
    geo.setAttribute('position', new G.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new G.Float32BufferAttribute(uv, 2));
    geo.setAttribute('tint', new G.Float32BufferAttribute(tint, 4));
    geo.setIndex(idx);
    const mesh = new G.Mesh(geo, new G.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, side: G.DoubleSide,
      vertexShader: `
        uniform float level, signReady;
        attribute vec4 tint;
        varying vec2 floorXZ;
        varying vec3 st;
        varying vec4 dye;
        void main() {
          if (tint.a < .5 && (signReady < .5 || cameraPosition.x <= 21.0)) {
            gl_Position = vec4(2.0,2.0,2.0,1.0);
            return;
          }
          float height = max(.01, cameraPosition.y - level);
          float k = height / (height + position.y);
          floorXZ = mix(cameraPosition.xz, position.xz, k);
          // 保留投影前的深度比例，斜看時招牌才不會沿三角形對角線折斷。
          st = vec3(uv, 1.0) * k;
          dye = tint;
          if (tint.a > 1.5 && dot(position.xz + vec2(4.0,29.0), cameraPosition.xz - position.xz) < 0.0)
            dye.rgb = vec3(0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(floorXZ.x, level, floorXZ.y, 1.0);
        }`,
      fragmentShader: water + `
        uniform sampler2D signMap;
        varying vec3 st;
        varying vec4 dye;
        void main() {
          vec3 w = wetness();
          vec2 p = st.xy / st.z;
          float a = (.08 + .47*w.x) * (.85 + .54*w.z);
          vec3 col = dye.rgb;
          if (dye.a < .5) {
            p += vec2(.027*w.y, .09*w.z);
            col = texture2D(signMap, clamp(p, .001, .999)).rgb;
            a *= smoothstep(21.0, 22.0, cameraPosition.x);
          } else {
            p = 2.0*p - 1.0 + vec2(.38*w.y, .8*w.z);
            if (dye.a > 1.5) {
              a *= 1.5 * dye.r * max(0.0, 1.0 - dot(p,p));
            } else {
              a *= 1.0 - smoothstep(-.15, .18, abs(p.x) - .46*(1.0+p.y));
            }
          }
          vec2 edge = abs(floorXZ - vec2(-5.0,-28.0));
          if (edge.x > 71.5 || edge.y > 41.0) a = 0.0;
          gl_FragColor = vec4(col, a);
        }`
    }));
    mesh.frustumCulled = false; // 虛像的包圍盒不等於投影位置
    return mesh;
  }

  // 每個落點共用一個時間種子，四邊形畫水圈，兩個三角形畫彈起的水珠。
  function splashes(uniforms, rand) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < 480; i++) {
      const x = rand()*20, z = rand()*20, seed = rand(), j = pos.length/3;
      for (let k = 0; k < 10; k++) pos.push(x, seed, z);
      uv.push(-1,-1, 1,-1, 1,1, -1,1, -2,-1, -2,1, -3,0, 2,-1, 2,1, 3,0);
      idx.push(j,j+1,j+2, j,j+2,j+3, j+4,j+5,j+6, j+7,j+8,j+9);
    }
    const geo = new G.BufferGeometry();
    geo.setAttribute('position', new G.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new G.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mesh = new G.Mesh(geo, new G.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, side: G.DoubleSide,
      vertexShader: `
        uniform float level, time;
        varying vec2 ring;
        varying float alpha;
        void main() {
          float cycle = time * (.83 + .42*position.y) + position.y;
          float age = fract(cycle) * 2.4;
          vec2 offset = position.xz + floor(cycle)*vec2(7.37,11.53);
          vec2 delta = mod(offset - cameraPosition.xz + 10.0, 20.0) - 10.0;
          vec2 center = cameraPosition.xz + delta;
          vec2 edge = abs(center - vec2(-5.0,-28.0));
          float dist = length(vec3(delta, cameraPosition.y - level));
          if (age >= 1.0 || dist >= 10.0 || edge.x > 71.25 || edge.y > 40.75) {
            gl_Position = vec4(2.0,2.0,2.0,1.0);
            return;
          }
          alpha = (1.0 - smoothstep(5.0,10.0,dist)) * (1.0 - age);
          vec3 p = vec3(center.x,level,center.y);
          if (abs(uv.x) < 1.5) {
            ring = uv;
            p.xz += uv * (.045 + age * (.15 + position.y*.09));
          } else {
            ring = vec2(2.0);
            float flight = min(1.0, age * 2.3);
            float side = sign(uv.x);
            float rise = 4.0 * flight * (1.0-flight);
            vec3 right = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
            p += right * (side*(.016 + flight*.105) + uv.y*.012);
            p.y += rise * (.066 + .017*side + .04*(abs(uv.x)-2.0));
            alpha *= rise;
          }
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying vec2 ring;
        varying float alpha;
        void main() {
          float shape = ring.x > 1.5 ? 1.0 : .69*(1.0-smoothstep(.025,.23,abs(length(ring)-.73)));
          gl_FragColor = vec4(.81,.9,1.0,alpha*shape);
        }`
    }));
    mesh.frustumCulled = false;
    return mesh;
  }

  RAIN.add.roof = (view, race, o) => {
    if (o.inside) return null;
    const scene = view.stage.scene;
    const floor = scene.children.find(m => m.isMesh && m.position.x === -5 && m.position.z === -28);
    // 停車場上還有高 .051 的石板，水膜略高於石板、低於跑道底座。
    const level = (floor ? floor.position.y : -.305) + .061;
    const isKiosk = c => c.isGroup && c.position.x === 16 && c.position.z === -26;
    const roof = scene.children.find(g => g.isGroup && g.children.some(isKiosk));
    const kiosk = roof && roof.children.find(isKiosk);
    const front = kiosk && kiosk.children.find(m => m.isMesh && m.geometry.attributes.position.count === 4);
    const rand = SIM.rng(51827), map = waterMap(rand);
    const uniforms = {
      time: { value: 0 }, level: { value: level },
      surface: { value: map }, signMap: { value: null }, signReady: { value: 0 }
    };
    const wet = puddles(uniforms), images = reflections(uniforms), drops = splashes(uniforms, rand);
    wet.position.y = level;
    wet.renderOrder = 3;
    images.renderOrder = 4;
    drops.renderOrder = 5;
    drops.visible = !calm.matches;
    scene.add(wet, images, drops);
    return {
      tick(dt) {
        drops.visible = !calm.matches;
        if (drops.visible) uniforms.time.value += dt;
        // 攤位圖非同步載入，由原場景持有及釋放。
        if (front && !uniforms.signReady.value && front.material.map) {
          uniforms.signMap.value = front.material.map;
          uniforms.signReady.value = 1;
        }
      },
      stop() {
        for (const mesh of [wet, images, drops]) {
          scene.remove(mesh);
          mesh.geometry.dispose();
          mesh.material.dispose();
        }
        map.dispose();
      }
    };
  };
})();
