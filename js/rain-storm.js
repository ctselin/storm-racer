/* storm 魔王關下雨的賽道特色。由 RAIN.make 在魔王賽開賽時呼叫。 */
(function () {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // 一張可平鋪的圖。紅、綠是靜止水珠和流動水痕的明暗，藍是遠處雨絲。
  function makeFilm() {
    const size = 512, data = new Uint8Array(size * size * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = data[i + 1] = 128;
      data[i + 3] = 255;
    }
    const rand = Math.random;
    function ink(x, y, channel, value) {
      const i = (((y & 511) * size + (x & 511)) * 4) + channel;
      data[i] = Math.max(0, Math.min(255, data[i] + value));
    }
    for (let i = 0; i < 950; i++) {
      const x = rand() * size | 0, y = rand() * size | 0;
      const moving = i < 48, channel = moving ? 1 : 0;
      const r = moving ? 1.8 + rand() * 1.8 : 0.7 + rand() * 1.4;
      const h = r * (moving ? 1.6 : 1.1);
      if (moving) {
        const len = 22 + rand() * 110, bend = rand() * 2 - 1;
        for (let j = 1; j < len; j++) {
          const px = x + Math.round(bend * (j * 0.04 + Math.sin(j * 0.12)));
          const a = (1 - j / len) * (0.6 + rand() * 0.4);
          ink(px - 1, y + j, 1, -50 * a);
          ink(px, y + j, 1, 82 * a);
          ink(px + 1, y + j, 1, 35 * a);
        }
      }
      // 水珠上緣反射深色樹影，下緣聚光，左上留一點反光。
      for (let dy = -Math.floor(h); dy <= h; dy++) {
        for (let dx = -Math.floor(r); dx <= r; dx++) {
          const u = dx / r, v = dy / h;
          if (u * u + v * v > 1) continue;
          const glint = (u + 0.35) ** 2 + (v - 0.45) ** 2 < 0.1;
          ink(x + dx, y + dy, channel, glint ? 127 : 32 - 138 * v - 38 * u);
        }
      }
    }
    for (let i = 0; i < 390; i++) {
      const x = rand() * size | 0, y = rand() * size | 0, len = 12 + rand() * 42;
      for (let j = 0; j < len; j++) ink(x, y + j, 2, 220 * (1 - j / len));
    }
    const film = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    film.wrapS = film.wrapT = THREE.RepeatWrapping;
    film.magFilter = THREE.LinearFilter;
    film.minFilter = THREE.LinearMipmapLinearFilter;
    film.generateMipmaps = true;
    film.needsUpdate = true;
    return film;
  }

  // cls-window 每張 1152 × 768。依原圖避開橫框、直框、把手及兩側束起的窗簾。
  const glass = `
    vec2 p = vec2(fract(vUv.x), 1.0 - vUv.y) * vec2(1152.0, 768.0);
    float edge = min(p.x, 1152.0 - p.x);
    float curtain = p.y < 340.0 ? 163.0 - 0.12*p.y - 0.00035*p.y*p.y
                                  : 82.0 + 0.20*(p.y-340.0);
    float frame = abs(mod(p.x - 317.0 + 129.25, 258.5) - 129.25);
    bool handle = abs(edge - 308.0) < 10.0 && abs(p.y - 350.0) < 17.0;
    bool pane = (p.y > 48.0 && p.y < 119.0) || (p.y > 152.0 && p.y < 485.0);
    if (pane && frame > 9.5 && edge > curtain && !handle) {
      vec2 uv = stormXY / 16.0;
      float beads = texture2D(stormFilm, uv).r - 0.502;
      float runs = texture2D(stormFilm, uv + vec2(0.0, stormTime * 0.083)).g - 0.502;
      runs += 0.68 * (texture2D(stormFilm, uv * 1.37 + vec2(0.38, stormTime * 0.19)).g - 0.502);
      float rain = texture2D(stormFilm, vec2(uv.x - uv.y * 0.18, uv.y + stormTime * 0.86)).b;
      gl_FragColor.rgb = overcast(gl_FragColor.rgb) + vec3(0.80, 0.93, 1.0)
        * (0.50 * beads + 0.78 * runs + 0.16 * rain);
    } else {
      gl_FragColor.rgb *= vec3(0.81, 0.87, 0.94);
    }`;

  // 走廊外景有鏡射拼接。用房間座標讓雨絲方向一致，前面的柱子和矮牆自然遮雨。
  const yard = `
    vec2 uv = stormXY / 24.0;
    float rain = texture2D(stormFilm, vec2(uv.x - uv.y * 0.18, uv.y + stormTime * 0.74)).b;
    gl_FragColor.rgb = overcast(gl_FragColor.rgb) + rain * vec3(0.18, 0.21, 0.24);`;

  const tubes = `
    vec2 p = fract(vUv) * vec2(768.0, 512.0);
    float dx = min(abs(p.x - 204.0), abs(p.x - 563.0));
    float dy = abs(abs(p.y - 261.0) - 185.0);
    float tube = (1.0 - smoothstep(119.0, 124.0, dx)) * (1.0 - smoothstep(2.0, 5.0, abs(dy - 6.0)));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.94, 0.99, 1.0), tube * 0.68);
    gl_FragColor.rgb *= 1.0 - tube * stormDip;`;

  RAIN.add.storm = (view, race, o) => {
    const room = view.stage.scene.getObjectByName('classroom');
    if (!o.inside || !room) return null;
    let film = makeFilm();
    const restore = [];
    const time = { value: 0 }, dip = { value: 0 };
    // rain.js 在特色 tick 之後才更新雷光，等繪製時再讀同一幀的亮度。
    const flash = { get value() {
      const current = RAIN.now;
      if (calm.matches || race.over || !current || current.view !== view) return 0;
      const light = current.veil.flash;
      return light.visible ? light.material.opacity : 0;
    } };

    // 沿用原材質的非同步載圖、深度測試與繪製順序，不另疊透明面。
    function shade(mesh, key, effect) {
      const m = mesh.material, compile = m.onBeforeCompile, cache = m.customProgramCacheKey;
      const outside = key === 'glass' || key === 'yard';
      m.customProgramCacheKey = () => 'classroom-rain-' + key;
      m.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer);
        shader.uniforms.stormFlash = flash;
        shader.uniforms.stormTime = time;
        shader.uniforms.stormDip = dip;
        shader.uniforms.stormFilm = { value: film };
        if (outside) shader.vertexShader = 'varying vec2 stormXY;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nstormXY = position.xy;');
        const weather = outside ? `
          varying vec2 stormXY;
          uniform sampler2D stormFilm;
          uniform float stormTime;
          vec3 overcast(vec3 c) {
            float luma = dot(c, vec3(0.25, 0.62, 0.13));
            vec3 mist = vec3(0.075, 0.12, 0.17) + vec3(0.52, 0.56, 0.59) * luma;
            return mix(mist, c, 0.17) + stormFlash * vec3(0.74, 0.84, 0.96);
          }` : '';
        const code = key === 'floor' ? effect : '#ifdef USE_MAP\n' + effect + '\n#endif';
        shader.fragmentShader = 'uniform float stormFlash, stormDip;\n' + weather + '\n' +
          shader.fragmentShader.replace('#include <encodings_fragment>', '#include <encodings_fragment>\n' + code + '\n');
      };
      m.needsUpdate = true;
      restore.push(() => {
        m.onBeforeCompile = compile;
        m.customProgramCacheKey = cache;
        m.needsUpdate = true;
      });
    }

    for (const mesh of room.children) {
      if (!mesh.isMesh) continue;
      const attr = mesh.geometry.attributes;
      if (mesh.renderOrder === 0.5) {
        // circuit.room 合併成一片北窗和四片走廊遠景。
        if (attr.position.getZ(0) < 0) shade(mesh, 'glass', glass);
        else shade(mesh, 'yard', yard);
      } else if (mesh.renderOrder === 0.4 && attr.normal && attr.normal.getY(0) < -0.99) {
        shade(mesh, 'tubes', tubes);
      } else if (mesh.renderOrder === 2 && attr.color && attr.color.itemSize === 4) {
        // veils() 只用零 alpha 的加色畫窗光，保留原來的桌椅陰影。
        shade(mesh, 'floor', `
          if (gl_FragColor.a == 0.0)
            gl_FragColor.rgb = gl_FragColor.r * vec3(0.24, 0.35, 0.46) * (1.0 + stormFlash * 8.0);`);
      }
    }
    let nextDip = 6 + Math.random() * 5;
    return {
      tick(dt) {
        if (calm.matches || race.over) { dip.value = 0; return; }
        time.value += dt;
        nextDip -= dt;
        if (nextDip < -0.24) nextDip = 11 + Math.random() * 12;
        dip.value = 0.16 * Math.max(0, 1 - Math.abs(nextDip + 0.12) / 0.12);
      },
      stop() {
        if (!film) return;
        for (const reset of restore) reset();
        restore.length = 0;
        film.dispose();
        film = null;
      }
    };
  };
})();
