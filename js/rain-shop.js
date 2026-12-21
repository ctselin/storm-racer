/* shop 魔王關下雨的賽道特色。由 RAIN.make 在魔王賽開賽時呼叫。 */
(function () {
  const G = THREE;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // 雨絲只在開賽時畫一次。跨過下緣的部分補回上緣，縮小時用 mipmap 柔化細線。
  function rainMap() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < 176; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      const len = 13 + Math.random() * 30, w = .8 + Math.random() * 2;
      const grad = ctx.createLinearGradient(0, 0, 0, len);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(.87, 'white');
      grad.addColorStop(1, 'transparent');
      ctx.globalAlpha = .45 + Math.random() * .55;
      ctx.setTransform(1, 0, 0, 1, x, y);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, len);
      if (y + len > 512) {
        ctx.translate(0, -512);
        ctx.fillRect(0, 0, w, len);
      }
    }
    const map = new G.CanvasTexture(canvas);
    map.wrapS = map.wrapT = G.RepeatWrapping;
    return map;
  }

  function material(uniforms, vertexShader, fragmentShader) {
    return new G.ShaderMaterial({
      uniforms, vertexShader, fragmentShader,
      transparent: true, depthWrite: false, fog: false
    });
  }

  // 兩層雨速和斜度略有不同；背光透過街景，原本的木框、紗網仍在最前面。
  function street(uniforms) {
    return material(uniforms, `
      varying vec2 pane;
      void main() {
        pane = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`, `
      uniform float time, flash;
      uniform sampler2D rain;
      varying vec2 pane;
      void main() {
        vec2 p = pane / 12.0;
        float farRain = texture2D(rain, vec2(p.x - .12*p.y, p.y + .78*time)*1.37).a;
        float nearRain = texture2D(rain, vec2(p.x - .18*p.y, p.y + 1.19*time)).a;
        float light = min(.94, .43*farRain + .79*nearRain + flash);
        // 把冷色薄霧與亮雨絲合成一次透明繪製。
        float alpha = .35 + .65*light;
        vec3 color = mix(vec3(.15,.26,.36)*.35, vec3(.86,.94,1.0), light);
        gl_FragColor = vec4(color / alpha, alpha);
      }`);
  }

  // 每顆水珠只佔一個小四邊形。flow 是窗格下緣、上緣、起始相位和流速。
  function beads(uniforms) {
    return material(uniforms, `
      uniform float time;
      attribute vec4 flow;
      varying vec2 q;
      varying float strength;
      void main() {
        float f = fract(flow.z + time * flow.w);
        float travel = f - .1*sin(6.283185*f);
        float head = mix(flow.y, flow.x, travel);
        vec3 p = position;
        p.y = clamp(head + position.y, flow.x, flow.y);
        q = vec2(uv.x, (p.y-head) * uv.y);
        strength = flow.w == 0.0 ? .68 : smoothstep(0.0,.09,min(f,1.0-f));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`, `
      varying vec2 q;
      varying float strength;
      void main() {
        float tail = smoothstep(.3, 1.2, q.y);
        float x = q.x + .19*sin(.83*q.y)*tail;
        float d = length(vec2(x, q.y*.78));
        float drop = 1.0 - smoothstep(.68, 1.0, d);
        float trace = (1.0-smoothstep(.05,.44,abs(x))) * (1.0-smoothstep(.6,8.0,q.y))*tail;
        float glint = 1.0-smoothstep(.08,.53,length(q.xy-vec2(-.24,.45)));
        float rim = smoothstep(.04,.82,-q.y);
        vec3 c = mix(vec3(.07,.18,.25),vec3(.94,.99,1.0),max(max(glint,rim),tail));
        gl_FragColor = vec4(c, strength * (.83*drop + .36*trace));
      }`);
  }

  function geometry(pos, index) {
    const g = new G.BufferGeometry();
    g.setAttribute('position', new G.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    return g;
  }

  // 對應 room-shop.js 的 panes() 和街景圖裡的木格。局部 +z 朝店內，
  // 雨層和水珠均在街景前、紗網後。兩片拉門沿各自的門軌錯開 .23。
  function panes(door) {
    const cols = door ? [[.53,3.94],[4.26,7.46],[8,11.5]]
                      : [[.53,3.84],[4.14,7.36],[7.68,11.06]];
    const rows = door ? [[2.07,5.76],[6.15,10.24]]
                      : [[3.63,7.63],[8.08,11.98],[12.39,14.85]];
    const glass = [], faces = [], drops = [], indices = [], uv = [], flow = [];
    for (const side of [-1,1]) for (const [a,b] of cols) for (const [lo,hi] of rows) {
      const left = side < 0 ? -b : a, right = side < 0 ? -a : b;
      const z = (door && side > 0 ? .23 : 0) + .025;
      const k = glass.length / 3;
      glass.push(left,lo,z, right,lo,z, right,hi,z, left,hi,z);
      faces.push(k,k+1,k+2, k,k+2,k+3);
      const count = Math.round((right-left)*(hi-lo)*2.3);
      for (let i = 0; i < count; i++) {
        const run = i % 5 === 0;
        const r = run ? .066 + Math.random()*.044 : .027 + Math.random()*.042;
        const x = left+r + Math.random()*(right-left-2*r);
        const phase = Math.random(), speed = run ? .12 + Math.random()*.26 : 0;
        const n = drops.length / 3, top = run ? 8*r : 1.3*r;
        for (const dx of [-r,r]) for (const dy of [-1.3*r,top]) {
          drops.push(x+dx,dy,z+.018);
          uv.push(dx/r,1/r);
          flow.push(lo,hi,phase,speed);
        }
        indices.push(n,n+2,n+1, n+1,n+2,n+3);
      }
    }
    const pane = geometry(glass, faces), water = geometry(drops, indices);
    water.setAttribute('uv', new G.Float32BufferAttribute(uv, 2));
    water.setAttribute('flow', new G.Float32BufferAttribute(flow, 4));
    // 水珠的高度在頂點著色器內決定，裁切範圍要涵蓋整扇窗。
    pane.computeBoundingSphere();
    water.boundingSphere = pane.boundingSphere.clone();
    water.boundingSphere.radius += .02;
    return [pane, water];
  }

  // 門檻前的薄水。用原有街景的局部倒影代替第二次場景渲染。
  function puddle(uniforms) {
    return material(uniforms, `
      varying vec3 world;
      varying vec2 p;
      void main() {
        p = position.xy;
        world = (modelMatrix * vec4(position,1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.0);
      }`, `
      uniform sampler2D streetMap;
      uniform float time, flash;
      varying vec3 world;
      varying vec2 p;
      void main() {
        vec2 q = p * vec2(.255,.81);
        float edge = length(q) + .072*sin(3.1*p.x + p.y) + .051*sin(6.3*p.y - 1.5*p.x)
                   + .024*sin(9.2*p.x + 5.1*p.y);
        edge = min(edge, length((p-vec2(3.3,.92))*vec2(2.9,5.8)));
        edge = min(edge, length((p-vec2(-2.54,1.15))*vec2(4.5,9.0)));
        float wet = 1.0 - smoothstep(.96,1.0,edge);
        float rim = smoothstep(.90,.97,edge);

        vec3 ray = world - cameraPosition;
        float depth = (10.8-world.z) / max(1.0, -ray.z);
        float wave = sin(p.y*26.0 + p.x*2.3 + time*1.9) + .5*sin(p.x*5.0-p.y*17.0+time);
        float u = .5 - .0395*(world.x-8.0 + ray.x*depth) + .004*wave;
        float v = .25 + .12*p.y - ray.y*depth*.043 + .013*wave;
        vec3 reflected = texture2D(streetMap, clamp(vec2(u,v),.03,.96)).rgb;
        float light = 1.0 - smoothstep(.41,.51,abs(u-.5));
        light *= smoothstep(.006,.021,abs(u-.5));
        vec3 color = mix(vec3(.10,.22,.24), reflected*vec3(.63,.78,.87)+vec3(.15,.21,.25), light);
        color += vec3(.61,.78,.88) * (rim*.38 + flash*.52);
        gl_FragColor = vec4(color, wet*(.56+.26*rim));
      }`);
  }

  RAIN.add.shop = (view, race, o) => {
    const room = view.stage.scene.getObjectByName('巷口文具店');
    if (!o.inside || !room) return null;
    const door = room.getObjectByName('店門'), windowWall = room.getObjectByName('臨街窗');
    if (!door || !windowWall) return null;
    // room-shop 的街景在第 16 順位合批，貼圖可能晚於開賽才載好，所有權仍在場景。
    const backdrop = room.children.find(obj => obj.isMesh && obj.renderOrder === 16);
    const uniforms = {
      time: { value: 0 }, flash: { value: 0 },
      rain: { value: rainMap() }, streetMap: { value: null }
    };
    const sky = street(uniforms), drops = beads(uniforms), pool = puddle(uniforms);
    const objects = [];
    // 共用雨效在本模組 tick 之後才更新閃光，繪製前讀取才能同步。
    function syncLight() {
      const flash = view.rain && view.rain.veil.flash;
      uniforms.flash.value = !calm.matches && flash && flash.visible ? flash.material.opacity * 1.75 : 0;
    }
    function add(parent, geo, mat, x, y, z) {
      const mesh = new G.Mesh(geo, mat);
      mesh.position.set(x,y,z);
      mesh.renderOrder = mat === drops ? 1 : 0;
      if (mat !== drops) mesh.onBeforeRender = syncLight;
      parent.add(mesh);
      objects.push(mesh);
      return mesh;
    }
    // 直接掛在牆的群組下，空拍切牆時連同雨效一起隱藏。
    function install(parent, x, y, z, angle) {
      const [glass, water] = panes(parent === door);
      add(parent, glass, sky, x,y,z).rotation.y = angle;
      add(parent, water, drops, x,y,z).rotation.y = angle;
    }
    install(door, 8,0,10.94, Math.PI);
    install(windowWall, 43,3.6,-14, -Math.PI/2);
    add(room, new G.PlaneGeometry(9.6,3.2), pool, 8.9,.012,8.32).rotation.x = -Math.PI/2;
    return {
      tick(dt) {
        if (!calm.matches) uniforms.time.value += dt;
        if (backdrop && !uniforms.streetMap.value) uniforms.streetMap.value = backdrop.material.map;
      },
      stop() {
        if (!objects.length) return;
        for (const mesh of objects) {
          mesh.parent.remove(mesh);
          mesh.geometry.dispose();
        }
        objects.length = 0;
        sky.dispose();
        drops.dispose();
        pool.dispose();
        uniforms.rain.value.dispose();
        uniforms.streetMap.value = null;
      }
    };
  };
})();
