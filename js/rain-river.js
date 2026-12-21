/* 河堤公園盃：堤岸雨圈、遠景雨霧和燈下的斜雨。座標對應 room-river.js。 */
(function () {
  const T3 = THREE, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ground = -.305;
  // 燈罩在原場景中和其他物件合批，這裡沿用燈座的 x、z 及燈高。
  const lamps = [[-5,-15,10], [5,-4.3,9.8], [35,-7.6,9], [60,-8.6,11],
    [39,-50,10], [17,-49.6,8.1], [-6,-35.7,10], [46,-27,10], [63,-58,10], [-18,-29,11]];

  function geometry(pos, uv, data, indices) {
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2));
    if (data) g.setAttribute('seed', new T3.Float32BufferAttribute(data, 3));
    if (indices) g.setIndex(indices);
    return g;
  }

  // 四個頂點共用中心，著色器依用途展開成水平水圈或面向鏡頭的燈暈。
  function quads(count, center) {
    const pos = [], uv = [], data = [], indices = [];
    for (let i = 0; i < count; i++) {
      const [x,y,z,phase,speed,size] = center(i), j = i * 4;
      for (let k = 0; k < 4; k++) {
        pos.push(x,y,z);
        if (size !== undefined) data.push(phase,speed,size);
      }
      uv.push(-1,-1, 1,-1, 1,1, -1,1);
      indices.push(j,j+1,j+2, j,j+2,j+3);
    }
    return geometry(pos, uv, data.length ? data : null, indices);
  }

  function ripples(random, time) {
    // 水面 y=-4，堤頂石板 y=ground+.025。低視角也能從步道看到細小的雨點。
    const g = quads(660, i => {
      const path = i >= 540;
      const x = path ? -20 + random()*108 : -54 + random()*166;
      const z = path ? 4.9 + random()*1.6 : 16.7 + random()**2*60;
      const size = path ? .11 + random()*.14 : .55 + random()*.67;
      return [x, path ? ground+.035 : -3.975, z, random(), .88+random()*.65, size];
    });
    const m = new T3.ShaderMaterial({
      uniforms: { time }, transparent: true, depthWrite: false,
      vertexShader: `
        uniform float time;
        attribute vec3 seed;
        varying vec2 coord;
        varying float opacity;
        void main() {
          float cycle = time * seed.y + seed.x;
          float age = fract(cycle);
          float path = step(-1.0, position.y);
          vec3 p = position;
          // 換落點時已淡出，近岸留出護坡的寬度。
          vec2 jitter = fract(floor(cycle) * vec2(.618, .414) + seed.xy) - .5;
          p.xz += jitter * mix(vec2(4.0, 1.8), vec2(1.4, .2), path);
          float radius = seed.z * (.1 + age * (1.45 - .55 * age));
          p.xz += vec2(uv.x, -uv.y) * radius;
          coord = uv;
          opacity = smoothstep(0.0, .12, age) * (1.0 - smoothstep(.18, 1.0, age));
          opacity *= mix(.68, .38, path) * (1.0 - smoothstep(36.0, 88.0, distance(cameraPosition, position)));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying vec2 coord;
        varying float opacity;
        void main() {
          float r = length(coord);
          float rim = 1.0 - smoothstep(.025, .155, abs(r - .82));
          float echo = 1.0 - smoothstep(.0, .13, abs(r - .49));
          gl_FragColor = vec4(.82, .90, .94, opacity * (rim + .36 * echo) * (.84 + .16 * coord.y));
        }`
    });
    return new T3.Mesh(g, m);
  }

  // 遠橋和天際線本身不吃場景霧。在場地外圍做一圈薄霧，底部貼河漸淡。
  function mist(time) {
    const pos = [], uv = [], indices = [];
    const levels = [[-4,0], [-.4,.16], [3,.34], [9,.24], [17,.1], [29,0]];
    for (let i = 0; i <= 48; i++) {
      const a = i * Math.PI / 24;
      for (const [h, alpha] of levels) {
        const j = pos.length / 3, prev = j - levels.length;
        pos.push(25 + 85*Math.cos(a), h, -25 + 72*Math.sin(a));
        uv.push(a, alpha);
        if (i && j % levels.length) indices.push(prev-1,j-1,j, prev-1,j,prev);
      }
    }
    return new T3.Mesh(geometry(pos, uv, null, indices), new T3.ShaderMaterial({
      uniforms: { time }, transparent: true, depthWrite: false,
      vertexShader: `
        uniform float time;
        varying float density;
        void main() {
          float drift = sin(uv.x * 5.0 + time * .13) + .5 * sin(uv.x * 9.0 - time * .08);
          vec3 p = position;
          p.y += drift * smoothstep(-4.0, 9.0, p.y) * 1.8;
          density = uv.y * (1.0 + .12 * drift);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying float density;
        void main() { gl_FragColor = vec4(.63, .72, .79, density); }`
    }));
  }

  function lampHaze() {
    const g = quads(lamps.length, i => {
      const [x,z,h] = lamps[i];
      return [x, ground+h-1.44, z];
    });
    return new T3.Mesh(g, new T3.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T3.AdditiveBlending,
      vertexShader: `
        varying vec2 coord;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          p.xy += uv * vec2(3.0, 3.6);
          coord = uv;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec2 coord;
        void main() {
          float a = max(0.0, 1.0 - length(coord));
          gl_FragColor = vec4(1.0, .69, .31, .36 * a * a);
        }`
    }));
  }

  function litRain(random, time) {
    const pos = [], uv = [], data = [];
    for (const [x,z,h] of lamps) {
      const height = h - 1.44;
      for (let i = 0; i < 48; i++) {
        const a = random()*Math.PI*2, r = Math.sqrt(random())*2.9;
        const dx = r*Math.cos(a), dz = r*Math.sin(a), phase = random(), len = .23 + random()*.24;
        for (let end = 0; end < 2; end++) {
          pos.push(x,ground+height,z);
          uv.push(end*len, height);
          data.push(dx, dz, phase*height);
        }
      }
    }
    const g = geometry(pos, uv, data);
    return new T3.LineSegments(g, new T3.ShaderMaterial({
      uniforms: { time }, transparent: true, depthWrite: false, blending: T3.AdditiveBlending,
      vertexShader: `
        uniform float time;
        attribute vec3 seed;
        varying float shine;
        void main() {
          // 和共用雨絲同風向、同落速。亮度取決於離燈罩和燈柱的距離。
          float height = uv.y;
          float drop = mod(seed.z + time * 13.0, height);
          vec2 off = seed.xy + vec2((height * .35 - drop) * .2, 0.0);
          vec3 p = position + vec3(off.x, -drop, off.y);
          p -= vec3(.2, 1.0, 0.0) * uv.x;
          float d = distance(cameraPosition, p);
          shine = (1.0 - smoothstep(1.0, 3.3, length(off))) * smoothstep(.0, .6, drop);
          shine *= (1.0 - smoothstep(1.2, height, drop)) * (1.0 - smoothstep(18.0, 45.0, d));
          shine *= (uv.x > 0.0 ? .12 : .48) * smoothstep(1.0, 3.0, d);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying float shine;
        void main() { gl_FragColor = vec4(1.0, .79, .48, shine); }`
    }));
  }

  RAIN.add.river = (view, race, o) => {
    if (o.inside) return null;
    const scene = view.stage.scene, time = { value: 0 }, random = SIM.rng(4108);
    const lines = litRain(random, time);
    const effects = [ripples(random, time), mist(time), lampHaze(), lines];
    effects.forEach((obj, i) => {
      obj.renderOrder = 4 + i; // 共用雨絲與暗幕之前
      obj.geometry.computeBoundingSphere();
      obj.geometry.boundingSphere.radius += 10; // 包含著色器展開的範圍
      scene.add(obj);
    });
    lines.visible = !calm.matches;
    return {
      tick(dt) {
        lines.visible = !calm.matches;
        time.value += dt * (calm.matches ? .15 : 1);
      },
      stop() {
        for (const obj of effects) {
          scene.remove(obj);
          obj.geometry.dispose();
          obj.material.dispose();
        }
        effects.length = 0;
      }
    };
  };
})();
