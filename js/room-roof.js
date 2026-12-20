/* 百貨頂樓總冠軍賽。場內座標以屋面為零，只有跑道高度使用世界座標。 */
(function () {
  CIRCUIT.ROOMS.roof = (sc, T, y, env) => {
    const lite = !!window.LITE;
    const { T3: G, tex, lin } = CIRCUIT.tools(sc, 'roof');
    // 立面按朝外的繞序建造。賽道薄板、旗布、馬匹剪影及網片仍用原有雙面材質。
    const outer = (name, options) => tex(name, { ...options, side: G.FrontSide });
    const { sin, cos, PI, hypot } = Math, tau = PI * 2, rand = SIM.rng(518);
    const group = (parent, x = 0, h = 0, z = 0) => {
      const q = new G.Group(); q.position.set(x, h, z); parent.add(q); return q;
    };
    const roof = group(sc, 0, y), city = group(roof), sky = group(sc);
    const paint = new G.MeshLambertMaterial({ color: 0xffffff, emissive: lin('#21192e'), side: G.FrontSide });
    const glow = new G.MeshBasicMaterial({ side: G.FrontSide });
    const cube = new G.BoxGeometry(), shapes = new Map(), batches = new Map();
    const round = (n, ratio = 1) => {
      const key = n + '/' + ratio;
      if (!shapes.has(key)) shapes.set(key, new G.CylinderGeometry(ratio, 1, 1, n));
      return shapes.get(key);
    };
    // 貼著屋面或埋進屋面的底蓋不會露出。保留傾斜樑與懸空物的底面。
    const openBases = new Map();
    function withoutBase(shape) {
      if (!openBases.has(shape)) {
        const g = shape.clone(), index = [], src = g.index.array, n = g.attributes.normal;
        for (let i=0; i<src.length; i+=3) {
          if (n.getY(src[i]) > -.999) index.push(src[i],src[i+1],src[i+2]);
        }
        g.clearGroups(); g.setIndex(index); openBases.set(shape,g);
      }
      return openBases.get(shape);
    }
    const dummy = new G.Object3D(), up = new G.Vector3(0, 1, 0);
    // 同一區域內，依幾何與材質分批。可單獨收起近鏡的整座建物。
    function put(g, shape, m, c, x, h, z, w, height, d, angle = 0) {
      if (!batches.has(g)) batches.set(g, new Map());
      const list = batches.get(g), key = shape.id + '/' + m.id;
      if (!list.has(key)) list.set(key, { shape, m, data: [] });
      dummy.position.set(x, h, z); dummy.scale.set(w, height, d);
      if (typeof angle === 'number') dummy.rotation.set(0, angle, 0);
      else dummy.quaternion.setFromUnitVectors(up, angle);
      dummy.updateMatrix(); list.get(key).data.push([dummy.matrix.clone(), lin(c)]);
    }
    const box = (g, c, x, h, z, w, height, d, a, m = paint) =>
      put(g, h-height/2<=0 && g!==city ? withoutBase(cube) : cube, m, c, x, h, z, w, height, d, a);
    const drum = (g, c, x, h, z, r, height, n = 16, ratio = 1, m = paint) =>
      put(g, h-height/2<=0 ? withoutBase(round(n,ratio)) : round(n,ratio), m, c, x, h, z, r, height, r, 0);
    function beam(g, c, a, b, w, d = w, m = paint, shape = cube) {
      const v = new G.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      put(g, shape, m, c, (a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2, w, v.length(), d, v.normalize());
    }
    // 連續立面直接共用頂點資料緩衝，保留每面獨立的 UV 和色溫。
    function surface(g, mat, order = 0, facing = '') {
      const geo = new G.BufferGeometry(), obj = new G.Mesh(geo, mat);
      g.add(obj); obj.renderOrder = order; mat.vertexColors = true;
      const p = [], uv = [], colors = [], idx = [];
      function quad(a,b,c,d, color = '#ffffff', u = 1, v = 1, u0 = 0, v0 = 0) {
        const i = p.length / 3;
        p.push(...a,...b,...c,...d); uv.push(u0,v0,u,v0,u,v,u0,v);
        for (let j = 0; j < 4; j++) colors.push(...lin(Array.isArray(color) ? color[j] : color).toArray());
        // 地面陰影、反光的兩半及轉彎處可能反向，逐三角形確保法線朝上。
        function tri(j,k,B,C) {
          const reverse = facing === 'in' || (facing === 'up' &&
            (B[2]-a[2])*(C[0]-a[0]) < (B[0]-a[0])*(C[2]-a[2]));
          if (reverse) idx.push(i,i+k,i+j);
          else idx.push(i,i+j,i+k);
        }
        if (a!==b) tri(1,2,b,c);
        if (a!==d && c!==d) tri(2,3,c,d);
      }
      function finish() {
        const attr = (name, a, size) => geo.setAttribute(name, new G.Float32BufferAttribute(a, size));
        attr('position', p, 3); attr('uv', uv, 2); attr('color', colors, 3);
        geo.setIndex(idx); geo.computeVertexNormals(); return obj;
      }
      return { quad, finish };
    }
    sc.background = lin('#ffae72');
    sc.fog = new G.Fog(lin('#bc8a9b'), 64, 355);
    env.sun.position.set(-11, 6, -4); env.sun.color.copy(lin('#ffba78')); env.sun.intensity = 1.58;
    env.fill.position.set(6, 5, 9); env.fill.color.copy(lin('#9cafff')); env.fill.intensity = .54;
    const horizon = surface(sky, outer('sky', { fog: false, mirror: true }), 100);
    const ray = (j,h) => [280*cos(j*tau/72),h,280*sin(j*tau/72)], apex = [0,290,0];
    const sunDir = new G.Vector3(-240,40,-88);
    const skySun = sunDir.clone().multiplyScalar(280/hypot(sunDir.x,sunDir.z));
    const azimuth = (Math.atan2(skySun.z,skySun.x)+tau)*72/tau;
    for (let i=0; i<72; i++) {
      // 只在日輪附近細分天空，讓省力模式的光暈與天空一次完成。
      const rows = lite && Math.abs(i+.5-azimuth)<3 ? [-17,4,22,34,44,54,66,84,106,164] : [-17,164];
      for (let j=1; j<rows.length; j++) {
        const b=rows[j-1], h=rows[j];
        horizon.quad(ray(i,b),ray(i+1,b),ray(i+1,h),ray(i,h),'#ffffff',(i+1)/12,(h+17)/181,i/12,(b+17)/181);
      }
      horizon.quad(ray(i,164),ray(i+1,164),apex,apex,'#ffffff',(i+1)/12,.999,i/12,.996);
    }
    const skyGeo = horizon.finish().geometry;
    if (lite) {
      const {position,color}=skyGeo.attributes;
      const point=new G.Vector3();
      for (let i=0; i<position.count; i++) {
        const r=point.fromBufferAttribute(position,i).distanceTo(skySun);
        const f=Math.max(0,1-r/60);
        color.setXYZ(i,1+1.7*f,1+1.25*f*f+Math.max(0,1-r/24),1+.16*f);
      }
    }
    const sunFace = new G.Mesh(new G.CircleGeometry(10, lite ? 24 : 40), new G.MeshBasicMaterial({ color: lin('#fffac2'), fog:false, side:G.FrontSide }));
    sunFace.renderOrder = 90; sunFace.position.copy(sunDir); sunFace.lookAt(0,0,0); sky.add(sunFace);
    if (!lite) {
      const halo = surface(sunFace, new G.MeshBasicMaterial({ transparent:true, opacity:.85, depthWrite:false, fog:false, side:G.FrontSide, blending:G.AdditiveBlending }));
      for (let i=0; i<36; i++) {
        const p = (j,r) => [cos(j*tau/36)*r,sin(j*tau/36)*r,.02];
        for (const [r,s,a,b] of [[9,20,'#ffac40','#c65c18'],[20,55,'#c65c18','#000000']])
          halo.quad(p(i,r),p(i,s),p(i+1,s),p(i+1,r),[a,b,b,a]);
      }
      halo.finish();
    }
    const ground = env.ground;
    ground.geometry.dispose(); ground.geometry = new G.PlaneGeometry(145,84,52,32);
    ground.position.set(-5,y,-28); ground.rotation.x = -PI/2;
    ground.material = outer('parking', { lit:'#382738', vertexColors:true, repeat:[13,8], mirror:true });
    const groundColors = [], pts = ground.geometry.attributes.position;
    for(let i=0;i<pts.count;i++) {
      const x=pts.getX(i), z=-pts.getY(i), stripe=sin(.26*x-.62*z+.76*sin(.54*x+.19*z));
      const sun=.5+.22*stripe+.17*cos(.8*z+.3*x)+.11*sin(1.23*x-.86*z);
      const c=lin('#a69ac7').lerp(lin('#ffad68'),sun).multiplyScalar(1.25+sun*3.1);
      groundColors.push(...c.toArray());
    }
    ground.geometry.setAttribute('color',new G.Float32BufferAttribute(groundColors,3));
    ground.receiveShadow = true;
    // 先用近物與賽道寫入深度，再畫鋪面、外牆、街區、山稜和天空。
    ground.renderOrder = 10;
    const foundation = surface(city, new G.MeshLambertMaterial({emissive:paint.emissive,side:G.FrontSide}), 55);
    for (const [x,z,a,len] of [[-5,13.5,0,144],[-77,-28,-PI/2,83],[-5,-69.5,PI,144],[67,-28,PI/2,83]]) {
      const p=(u,h)=>[x+u*cos(a),h,z-u*sin(a)];
      foundation.quad(p(-len/2,-83.99),p(len/2,-83.99),p(len/2,-.01),p(-len/2,-.01),'#655875');
    }
    foundation.quad([-305,-85.5,272],[295,-85.5,272],[295,-85.5,-328],[-305,-85.5,-328],'#544467');
    foundation.finish();
    // 街廓留出巷弄，近圈以低樓為主，越遠越靠近天際線。
    const towers = ['tower-a','tower-b'].map(n => surface(city,outer(n, { lit:'#292646' }), 45));
    const windows = surface(city,new G.MeshBasicMaterial({side:G.FrontSide}), 35);
    for (let ring=0; ring<3; ring++) {
      const ax = [94,126,165][ring], az = [60,94,136][ring], step = [24,28,34][ring];
      for (let side=0; side<4; side++) {
        const across = side%2 === 0, sign = side<2 ? -1 : 1, reach = across ? ax : az;
        for (let l=-reach+(across ? 0 : step); l<reach-(across ? 0 : step*.6); l+=step) {
          const shift = (rand()-.5)*9;
          const x = -5+(across ? l : sign*(ax+shift)), z = -28+(across ? sign*(az+shift) : l);
          const w = step*(.57+rand()*.34), d = step*(.55+rand()*.33);
          const top = [-28,-14,-10][ring] + rand()*[30,28,40][ring], type = rand()>.55 ? 0 : 1;
          const tint = ['#9785a5','#b7a3b6','#86789b','#e8b28b','#b28d91'][Math.floor(rand()*5)];
          for (let j=0;j<4;j++) {
            const a = j*PI/2, L = j%2 ? d : w, D = j%2 ? w : d, cols = type ? 6 : 8;
            const at = (u,h,extra=0) => [x+cos(a)*(u-.5)*L+sin(a)*(D/2+extra), h, z-sin(a)*(u-.5)*L+cos(a)*(D/2+extra)];
            // 即使在外側空拍，鏡頭也在最外兩圈的外牆內側。裁掉朝外且永遠背向鏡頭的立面。
            const outward = sin(a)*(x+5)+cos(a)*(z+28);
            if (outward + D/2 > 94) continue;
            towers[type].quad(at(0,-85.5),at(1,-85.5),at(1,top),at(0,top),tint,2,1,0,1-(top+85.5)/8);
            if (outward>1) continue;
            for(let row=0; row<9; row++) for(let col=0;col<cols;col++) {
              if(rand()>.27) continue;
              const u=(col+.16)/cols, v=(col+.82)/cols, h=top-row*4-.85;
              const light=rand()>.45?'#ffcf79':'#ff9554';
              // 留住原本的亂數序列，不讓後方街廓與植栽換位置。
              if (lite && (col+row)%(ring+2)) continue;
              windows.quad(at(u,h-1.7,.06),at(v,h-1.7,.06),at(v,h,.06),at(u,h,.06),light);
            }
          }
          box(city,'#73667b',x,top,z,w+.5,.7,d+.5);
          if (!lite || ring===0 || l%3===0) box(city,'#888396',x+2,top+1.8,z-1,w*.47,3.4,d*.5);
        }
      }
    }
    towers.forEach(t=>t.finish());

    // 鋼板沿行進方向拉絲，以亮暗相鄰的窄邊表現反光。
    const metal = tex('metal',{ lit:'#302843', mirror:true, vertexColors:true });
    env.lane.traverse(o => {
      if (!o.isMesh || Array.isArray(o.material)) return;
      o.renderOrder = -5;
      const geo = o.geometry, p = geo.attributes.position, uv = geo.attributes.uv;
      if (!uv || !p || !o.material.color) return;
      const base = o.material.color, edge = base.r>.7 && base.g>.7 && base.b>.7;
      if (!edge && base.b < base.r*1.1) return;
      const colors = [];
      for(let i=0;i<p.count;i++){
        const x=p.getX(i), z=p.getZ(i), h=p.getY(i);
        const spark = Math.pow(.5+.5*sin(.43*x+.36*z+.9*h+sin(.76*z)),6);
        const c = lin(edge ? '#ffeed2' : '#a09cbd').lerp(lin(edge?'#fffaf0':'#ffca97'),spark);
        if (lite && !edge && geo.attributes.normal && geo.attributes.normal.getY(i)>.7)
          c.multiplyScalar(1.04+.2*spark);
        if(edge) c.multiplyScalar((i%2 ? .87 : 1.5)+spark*1.6);
        colors.push(...c.toArray()); uv.setXY(i,uv.getY(i)*.65,uv.getX(i)*1.4);
      }
      geo.setAttribute('color',new G.Float32BufferAttribute(colors,3)); o.material = metal;
    });
    const walls = [], wallMat = outer('parapet',{lit:'#291e30',tint:'#b2a0a2'}), net = tex('fence',{cut:true,tint:'#736a7a'});
    const wall=surface(roof,wallMat,3), fence=surface(roof,net,18);
    for (const [x,z,a,len] of [[-5,-69.6,0,145],[67,-28,-PI/2,84],[-5,13.6,PI,145],[-77,-28,PI/2,84]]) {
      const g = group(roof,x,0,z); g.rotation.y=a; walls.push([g,x,z,a]);
      const n = Math.round(len/10), h = 2.17;
      box(g,'#ad8f82',0,h/2,0,len,h,.66);
      box(g,'#d8b799',0,h+.07,0,len,.16,.88);
      const at=(u,b,f)=>[x+cos(a)*u+sin(a)*f,b,z-sin(a)*u+cos(a)*f];
      const panel=(s,b,t,f)=>s.quad(at(-len/2,b,f),at(len/2,b,f),at(len/2,t,f),at(-len/2,t,f),'#ffffff',n,1,.25);
      panel(wall,0,h,.34); panel(fence,h+.12,h+5.65,0);
      box(g,'#646074',0,h+5.31,0,len,.12,.14);
      for (let j=0;j<=n;j++) {
        const u = len*(j/n-.5);
        box(g,'#675969',u,h+2.8,0,.17,5.5,.2);
        box(g,'#bba090',u,h/2,.2,.55,h,.7);
      }
    }

    // 四邊共用兩次繪製。跨越牆面時才同步更新牆與網的索引。
    const panels = [wall.finish(),fence.finish()].map(o=>o.geometry.index);
    const panelIndices = panels[0].array.slice();

    // 雲霄飛車。縱樑下緣跟著曲線取樣，兩側分層交叉拉桿。
    const steel = group(roof), red = '#d44932', darkRed = '#7f2932', silver = '#ffcea1';
    for (const [begin,end] of T.hills) {
      const count = Math.ceil((end-begin)/3.9);
      let prev;
      for (let i=0; i<=count; i++) {
        const p = SIM.pose(T,1,begin+(end-begin)*i/count), top = p.h-y-.32;
        const at = (side,h) => [p.x-sin(p.th)*side,h,-p.y-cos(p.th)*side];
        if (top>.88) {
          beam(steel,darkRed,at(-1.68,top-.73),at(1.68,top-.73),.23,.28);
          if(top>3 && !lite) beam(steel,red,at(-1.4,.45),at(1.4,top-.3),.13);
        }
        for (const side of [-1.63,1.63]) {
          const foot = at(side,0);
          if (top>.38) {
            box(steel,'#998080',foot[0],.14,foot[2],.87,.28,.87);
            if (!lite) box(steel,darkRed,foot[0],.31,foot[2],.63,.1,.63);
            beam(steel,red,at(side,.3),at(side,top-.14),.23);
            if (!lite) beam(steel,silver,at(side*1.075,.32),at(side*1.075,top),.07,.05);
          }
          if (!prev) continue;
          beam(steel,red,prev.at(side,prev.top-.22),at(side,top-.22),.24,.21);
          if (Math.min(prev.top,top)<.6) continue;
          const tiers=Math.ceil(Math.max(prev.top,top)/5.2);
          for(let j=0;j<tiers;j++) {
            const a=.32+(top-.55)*j/tiers, b=.32+(prev.top-.55)*j/tiers;
            const c=.32+(top-.55)*(j+1)/tiers, d=.32+(prev.top-.55)*(j+1)/tiers;
            beam(steel,darkRed,prev.at(side,b),at(side,a),.14);
            beam(steel,red,prev.at(side,b),at(side,c),.14);
            if (!lite || j===tiers-1) beam(steel,'#ef7352',prev.at(side+.05,d),at(side+.05,a),.115);
          }
        }
        prev={ at,top };
      }
    }


    // 停車格與路緣。白漆止於彎道外，輪擋朝向車格內側。
    const stone = outer('floor',{lit:'#261c32',tint:'#c8ac9e',mirror:true});
    const ivory = '#ffefda';
    // 省力模式只保留漆線和薄格柵的上表面，沿用原來的頂面高度。
    const decal = lite ? new G.PlaneGeometry().rotateX(-PI/2) : null;
    function marking(c,x,h,z,w,t,d) {
      if (lite) put(roof,decal,paint,c,x,h+t/2,z,w,1,d);
      else box(roof,c,x,h,z,w,t,d);
    }
    function bays(x,z,n,w,d) {
      const dir = Math.sign(d);
      marking(ivory,x+w*n/2,.018,z,n*w,.026,.19);
      for (let i=0;i<=n;i++) {
        marking(ivory,x+i*w,.018,z+d/2,.21,.028,Math.abs(d));
        if(i===n) break;
        const u=x+(i+.5)*w,v=z+dir*1.42;
        box(roof,'#d4bba1',u,.245,v,3.85,.49,.76);
        box(roof,'#f3d5ad',u,.54,v,3.62,.11,.57);
        if (!lite) for (const a of [-1.15,1.15]) box(roof,'#ffe4a1',u+a,.32,v+.391*dir,.53,.18,.035);
      }
    }
    bays(-20,-14.3,5,9,11.45); bays(29,-13.7,2,10,10.9);
    bays(12,-53.7,4,9.25,15.4); bays(-58,10.2,7,9,-5);
    bays(-59,-51.3,2,9,5);
    for(const [x,z] of [[-62,4],[52,3],[24,-5],[-28,-53],[16,-36],[-60,-25],[50,-45],[-7,6],[21,-63]]) {
      box(roof,'#a89891',x,.023,z,1.85,.038,1.39);
      marking('#332b3c',x,.047,z,1.71,.022,1.26);
      for (let i=-5;i<=5;i+=lite?2:1) marking('#90828a',x+i*.15,.066,z,.064,.025,1.3);
    }
    for(let i=-7;i<7;i++) marking('#544451',i*10,.005,-28,.035,.009,82);
    for(let i=-6;i<=1;i++) marking('#534352',-5,.005,i*10,143,.009,.033);
    const paving=surface(roof,stone, 8);
    paving.quad([-53,.051,-18],[10,.051,-18],[10,.051,-41],[-53,.051,-41],'#ffffff',5.5,2);
    paving.finish();

    const polar = (a,r,h) => [r*sin(a),h,r*cos(a)];
    const gold = '#f9ac42', ruby = '#bd2436', brass = '#a85c27', blue = '#274563';
    const orb = new G.SphereGeometry(1,lite?6:8,lite?3:5), lamp = new G.OctahedronGeometry();
    const ride = group(roof,-4,0,-29);
    const varnish = surface(ride,outer('carousel',{lit:'#522511'}));
    const cloth = surface(ride,new G.MeshLambertMaterial({side:G.DoubleSide,emissive:lin('#311722')}));
    function frieze(s,r,h,b,n,repeat) {
      for(let i=0;i<n;i++) {
        const a=tau*i/n, t=tau*(i+1)/n;
        s.quad(polar(a,r,h),polar(t,r,h),polar(t,r,b),polar(a,r,b),'#ffffff',repeat*(i+1)/n,1,repeat*i/n);
      }
    }
    const sides=lite?24:40;
    drum(roof,brass,-4,.21,-29,12.8,.42,sides);
    for(const [h,r,b,c] of [[.52,12.6,.24,gold],[1.28,12.34,1.36,ruby],[2.05,12.46,.22,gold],
      [2.25,12.3,.22,'#f7cd91'],[6.7,3.1,9,ruby],[10.97,12.28,.32,brass],[11.22,12.58,.23,gold],
      [13.6,12.6,.24,gold],[18.96,1.35,.48,gold]]) drum(ride,c,0,h,0,r,b,sides);
    frieze(varnish,12.39,.62,1.94,48,14);
    frieze(varnish,12.49,11.3,13.56,48,10);
    frieze(varnish,3.14,2.35,10.95,24,2);
    varnish.finish();
    for(let i=0;i<32;i++) {
      const a=i*tau/32,b=(i+1)*tau/32;
      for(const [r1,h1,r2,h2] of [[12.6,13.69,5.8,15.88],[5.8,15.88,1,19.1]])
        cloth.quad(polar(a,r1,h1),polar(b,r1,h1),polar(b,r2,h2),polar(a,r2,h2),i%2?ivory:ruby);
      if (!lite || i%2===0) beam(ride,gold,polar(a,12.35,10.83),polar(a,2.9,10.83),.105);
      for(const [h,r] of [[11.22,12.63],[13.61,12.65],[2.08,12.5]]) {
        for(let j=0;j<3;j+=lite?3:1) put(ride,lamp,glow,j||lite?'#fff6bd':'#ffd65b',...polar(a+j*tau/96,r,h),.154,.166,.154);
      }
      if (!(i%2)) {
        if (!lite || i%4===0) put(ride,orb,paint,gold,...polar(a,12.51,13.74),.32,.47,.32);
        beam(ride,gold,polar(a,3.23,2.33),polar(a,3.23,10.9),.22);
      }
    }
    cloth.finish();
    put(ride,orb,paint,gold,0,19.89,0,.87,.96,.87);
    drum(ride,gold,0,21,0,.34,1.67,12,.015);
    // 透光燈罩外的金色光暈，隨著轉盤一起走。
    if (!lite) {
      const bulbs = surface(ride,new G.MeshBasicMaterial({side:G.DoubleSide,transparent:true,depthWrite:false,opacity:.61,blending:G.AdditiveBlending,fog:false}));
      for(let j=0;j<96;j++) {
        const a=j*tau/96;
        for(const h of [11.22,13.61]) {
          const p=(u,v)=>polar(a+u*.048,12.79,h+v*.65);
          for(const u of [-1,1]) for(const v of [-1,1])
            bulbs.quad(p(0,0),p(u,0),p(u,v),p(0,v),['#ffae33',0,0,0]);
        }
      }
      bulbs.finish();
    }
    const mounts = surface(ride,tex('horse',{cut:true,lit:'#582d13'}));
    for(let i=0;i<9;i++) {
      const a=tau*i/9, h=5.44+sin(a*4)*.53;
      const horse=(x,up,r=9.44)=>[r*sin(a)+x*cos(a),h+up,r*cos(a)-x*sin(a)];
      drum(ride,gold,...polar(a,9.45,6.5),.127,8.4,10);
      if (!lite) for(const b of [2.65,10.55]) drum(ride,brass,...polar(a,9.45,b),.32,.53,10);
      put(ride,orb,paint,'#f7dfbb',...horse(-.08,-.07),1.52,.62,.68,a);
      put(ride,orb,paint,'#167e8d',...horse(.05,.22),1,.67,.71,a);
      beam(ride,'#ffe5bd',horse(-1.12,.1),horse(-1.62,1.39),.47,.4,paint,round(8));
      put(ride,orb,paint,ivory,...horse(-1.92,1.41),.64,.44,.38,a);
      for (const r of (lite ? [10] : [8.9,10])) mounts.quad(horse(-3.15,-2.26,r),horse(3.51,-2.26,r),horse(3.51,2.18,r),horse(-3.15,2.18,r));
    }
    mounts.finish();

    // 雙冷卻塔：鋁皮筒身、環形百葉、頂層護欄及外露的回水管。
    const plant = group(roof,-39,0,-37);
    const aluminium = surface(plant,outer('tank',{lit:'#241f32',tint:'#decdbf'}));
    const grilles = surface(plant,new G.MeshLambertMaterial({side:G.FrontSide}));
    // 百葉斜片的下緣從跑道可見，與封閉筒身分批。
    const slats = surface(plant,new G.MeshLambertMaterial({side:G.DoubleSide}));
    const segments=lite?16:24;
    const zinc = '#a59aa0', iron = '#4a495e', chrome = '#c6bac0';
    box(plant,'#a58779',0,.45,0,29,.9,15);
    for (const [x,z,H] of [[-7.45,1,19],[7,-1,22]]) {
      const at=(a,r,h)=>[x+r*sin(a),h,z+r*cos(a)];
      const belt=(s,r,b,R,t,c,repeats=1,v=1)=>{
        for(let i=0;i<segments;i++) {
          const a=i*tau/segments,e=(i+1)*tau/segments;
          s.quad(at(a,r,b),at(e,r,b),at(e,R,t),at(a,R,t),c,(i+1)*repeats/segments,v,i*repeats/segments);
        }
      };
      belt(aluminium,6.05,.9,6.05,H-10,ivory,3,1.1);
      belt(grilles,5.94,H-10,5.94,H-2.5,iron);
      for(let j=0;j<10;j+=lite?2:1) {
        const h=H-10+j*.79;
        belt(slats,6.32,h,5.98,h+(lite ? .75 : .39),zinc);
        belt(grilles,6.32,h-.095,6.32,h,chrome);
      }
      belt(aluminium,6.25,H-2.7,4.99,H-1.44,ivory,3,.24);
      belt(aluminium,4.99,H-1.44,4.99,H+.45,ivory,3,.23);
      // 上端實心鋅蓋完整遮住原先重疊的內蓋。
      for(const b of [1.09,H-10.04,H-2.65,H+.45])
        drum(plant,zinc,x,b,z,b>H?5.1:6.34,.25,segments);
      for(let j=0;j<12;j++) {
        const a=tau*j/12, b=tau*(j+1)/12;
        if (!lite || j%2===0) beam(plant,chrome,at(a,6.29,H-10.1),at(a,6.29,H-2.6),.21);
        if (!lite || j%2===0) beam(plant,iron,at(a,5,H+.35),at(a,5,H+2),.098);
        for(const h of (lite ? [H+2] : [H+.98,H+2])) beam(plant,zinc,at(a,5,h),at(b,5,h),.097);
      }
      for(const sign of [-1,1]) {
        const u=x+sign*1.43;
        box(plant,iron,u,4.22,z+5.89,2.16,2.25,.48);
        beam(plant,zinc,[u,4.25,z+6],[u,4.25,z+8.48],.58,.58,paint,round(10));
        put(plant,orb,paint,zinc,u,4.25,z+8.48,.62,.62,.62);
        drum(plant,zinc,u,2.12,z+8.48,.58,4.26,10);
        for(const h of [.42,3.61]) drum(plant,chrome,u,h,z+8.48,.68,.22,10);
      }
      for(const u of [x-.76,x+.76]) box(plant,iron,u,H/2+1,z-6.57,.14,H+1.7,.16);
      for(let h=1;h<H+1.6;h+=lite?1.7:.85) box(plant,zinc,x,h,z-6.58,1.57,.11,.13);
    }
    aluminium.finish(); grilles.finish(); slats.finish();

    // 機房的門在雨庇內側，側牆有立柱、散熱片和落水管。
    const house=group(roof,-35,0,-14.6), kiosk=group(roof,16,0,-26);
    kiosk.rotation.y=PI/2;
    const jade='#3a807c', cream='#ffd394';
    function shop(g,name,w,d,H,c) {
      const front=surface(g,outer(name,{lit:'#382337'}));
      front.quad([-w/2,0,d/2],[w/2,0,d/2],[w/2,H,d/2],[-w/2,H,d/2]);
      front.finish();
      box(g,c,0,H/2,-.04,w,H,d);
      box(g,iron,0,H+.14,0,w+.74,.29,d+.73);
      box(g,cream,0,H+.55,0,w+1.04,.55,d+1);
      box(g,zinc,0,H+.91,0,w-.18,.18,d-.14);
      for(const s of [-1,1]) {
        for (const t of [-1,1]) box(g,cream,s*(w/2-.06),H/2,t*d/2,.39,H,.46);
        box(g,'#967570',s*w/2,.53,0,.38,1.06,d);
        box(g,iron,s*(w/2+.04),H*.59,0,.15,H*.36,d*.59);
        for(let j=0;j<9;j+=lite?2:1) box(g,zinc,s*(w/2+.21),H*(.43+.04*j),0,.38,.135,d*.62);
      }
    }
    shop(house,'house',26,11,19,'#d3a775');
    box(house,jade,-5.53,16.14,6.64,10.7,.27,2.65);
    box(house,blue,-5.53,15.94,7.87,10.75,.28,.23);
    for(const x of [-10.23,-.93]) {
      beam(house,jade,[x,13.5,5.69],[x,16,7.7],.22);
      box(house,'#675349',x,7.88,5.61,.26,15.76,.24);
    }
    for(let j=0;j<9;j++) box(house,zinc,5.08,8.42+.59*j,5.79,8.9,.14,.58);
    for(const x of [-12.3,12.3]) drum(house,zinc,x,9,5.86,.19,18,10);
    box(house,zinc,2,20.62,-.85,10,2.12,4.2);
    box(house,iron,2,20.68,1.28,9.6,1.65,.14);
    for(let j=0;j<5;j++) box(house,chrome,2,20+j*.33,1.37,9.7,.07,.21);
    if (!lite) put(house,orb,glow,'#fff2a2',2.67,15.75,5.99,.44,.42,.44);
    shop(kiosk,'kiosk',16.5,10,11,jade);
    box(kiosk,cream,0,3.13,5.87,16,.34,2.1);
    for(let i=0;i<16;i++) {
      const u=-7.72+i*1.03, c=i%2?ivory:'#e54939';
      beam(kiosk,c,[u,8.23,5],[u,7.14,7.29],1.04,.15);
      box(kiosk,c,u,6.95,7.28,1.035,.58,.16);
    }
    for(const u of [-7.31,7.31]) box(kiosk,cream,u,5.27,5.16,.27,4.13,.42);

    // 旗繩垂度固定，布面的自由端逐面錯相擺動。
    const pennants = surface(roof,new G.MeshLambertMaterial({side:G.DoubleSide,emissive:lin('#46202a')}));
    const badge = surface(roof,tex('flag',{lit:'#332033'})), wind = [[],[]];
    function bunting(x,z,X,Z,h,n,sag) {
      const point = u => [x+(X-x)*u,h-sag*4*u*(1-u),z+(Z-z)*u];
      for (const u of [0,1]) {
        const [px,,pz]=point(u);
        const n=lite ? 6 : 10;
        drum(roof,zinc,px,h/2,pz,.106,h,n);
        drum(roof,iron,px,.16,pz,.58,.32,n);
        drum(roof,gold,px,.38,pz,.35,.13,n);
        put(roof,orb,paint,gold,px,h+.19,pz,.27,.31,.27);
      }
      for(let i=0;i<n;i++) {
        beam(roof,brass,point(i/n),point((i+1)/n),.052);
        const a=point((i+.065)/n), b=point((i+.935)/n), p=point((i+.5)/n);
        p[1]-=Math.min(2.18,h-sag-3.77);
        const j=i%5===2 ? 1 : 0;
        if (lite) {
          const f=.53+.38*sin(i+x+z)+.17*sin(2*(i+x+z));
          p[0]+=f; p[1]+=.3*f*f; p[2]+=.28*sin(i+x+z);
        } else wind[j].push(i+x+z);
        (j?badge:pennants).quad(p,p,b,a,j?'#ffffff':['#f42c37',ivory,'#254fb9','#2276de','#ffae29'][i%5]);
      }
    }
    bunting(1,-5,1,5,6.5,7,.98);
    bunting(21,-5,21,6,6.64,7,1.06);
    bunting(33,-3.1,33,10.4,7.25,8,1.42);
    bunting(37,10.4,55,10.4,7.9,10,1.58);
    bunting(42,-30,42,-20,6.8,6,1.05);
    bunting(-71,-17,-59,-17,7.6,7,1.4);
    const fabric=[pennants,badge].map(s=>{
      const {position:pos,uv}=s.finish().geometry.attributes;
      for(let i=0;i<uv.count;i+=4) {
        uv.setXY(i,.5,0); uv.setXY(i+1,.5,0);
      }
      return {pos, base:lite ? null : pos.array.slice()};
    });
    for(let i=0;i<12;i++) for(let j=0;j<3;j++)
      marking((i+j)%2 ? ivory:'#262238',.13+j*.22,.32,(i-5.5)*.26,.222,.012,.26);

    // 百貨外立面有伸出的簷口、直柱及凹進去的暖光玻璃幕牆。
    // 櫥窗與遠樓燈光同為不受光的單面頂點色。
    const glass=windows;
    for (const [x,z,a,len] of [[-5,13.53,0,144],[-77.03,-28,-PI/2,83],[-5,-69.53,PI,144],[67.03,-28,PI/2,83]]) {
      const at=(u,h,f)=>[x+u*cos(a)+f*sin(a),h,z-u*sin(a)+f*cos(a)];
      const count=Math.round(len/8), w=len/count;
      for(const b of (lite ? [0,-15,-28,-41] : [0,-2,-15,-28,-41])) {
        box(city,'#cc9b80',...at(0,b-.4,0),len+.93,.7,1.16,a);
        if (!lite) box(city,'#825569',...at(0,b-.98,0),len+.48,.47,.81,a);
      }
      for(let i=0;i<count;i++) {
        const u=w*(i+.5)-len/2;
        box(city,'#c99981',...at(u-w/2,-21,.18),.81,41.4,.68,a);
        for (let j=0;j<3;j++) {
          const h=-8.42-13*j;
          const half=(w-1.47)/2, bright=rand()>.27;
          const floor=bright?'#c46032':'#484060', light=bright?'#ffd676':'#9582a1';
          glass.quad(at(u-half,h-4.74,.14),at(u+half,h-4.74,.14),at(u+half,h+4.74,.14),at(u-half,h+4.74,.14),[floor,floor,light,light]);
          if (!lite) box(city,'#613b46',...at(u,h,.28),.22,9.62,.17,a);
          if (!lite) box(city,'#5c3943',...at(u,h+2.75,.29),w-.88,.24,.21,a);
        }
      }
    }

    glass.finish();
    // 斜陽投下的長影留在屋面，補足手機關閉陰影時的接地感。
    const shadeMat = opacity=>new G.MeshBasicMaterial({ transparent:true, opacity, depthWrite:false, side:G.FrontSide, fog:false });
    const shadows=surface(roof,shadeMat(.32),0,'up'), soft=lite ? null : surface(roof,shadeMat(.14),1,'up');
    function cast(s,x,z,w,d,dx=0,dz=0,h=.063) {
      if (!w) s.quad([x,h,z],[x,h,z+d],[x+dx,h,z+d+dz],[x+dx,h,z+dz],'#191531');
      else s.quad([x,h,z],[x+w,h,z],[x+w+dx,h,z+d+dz],[x+dx,h,z+d+dz], '#191531');
    }
    function ellipse(s,x,z,w,d,h,rim=false) {
      const center=[x,h,z], p=(a,t)=>[x+(w+t*.52)*cos(a),h,z+(d+t*.48)*sin(a)];
      const n=lite?8:12;
      for(let i=0;i<n;i++) {
        const a=i*tau/n,b=(i+1)*tau/n;
        if (rim) s.quad(p(a,0),p(b,0),p(b,1),p(a,1),'#261733');
        else s.quad(center,p(a,0),p(b,0),center,'#261733');
      }
    }
    // 三次 14% 疊色的中心約為 36%，改用主影與不重疊的外圈。
    for(const [x,z,w,d] of [[-4,-29,13,13],[-39,-37,17,9],[-35,-14.6,16.6,8.2],[16,-26,6.8,10.1]]) {
      ellipse(shadows,x+.43,z+.16,w+.52,d+.48,.067);
      if (soft) ellipse(soft,x+.43,z+.16,w+.52,d+.48,.067,true);
    }
    ellipse(shadows,9,-24,12.9,12.4,.07);
    cast(shadows,-48,-9,26,0,15,6);
    cast(shadows,-22,-20,0,11,15,6);
    cast(shadows,11,-17.75,10,0,10,3.6);
    cast(shadows,21,-34.25,0,16.5,10,3.6);
    cast(shadows,-53.5,-29.5,29,0,15,5.6);
    cast(shadows,-24.5,-44.5,0,15,15,5.6);
    cast(shadows,-77,-69,144,0,3.6,1.28);
    cast(shadows,-77,-69,0,81,3.64,1.35);
    for(const {data} of batches.get(roof).values()) for(const [m] of data) {
      const e=m.elements, x=e[12], z=e[14];
      if(Math.abs(e[5]-.49)<.001) {
        cast(shadows,x-1.95,z-.4,3.94,.83,.86,.36);
        if (soft) cast(soft,x-2.06,z-.52,4.12,1.05,.55,.23);
      }
      if(e[5]>5 && Math.abs(e[0]-.106)<.001) {
        if (!lite) ellipse(shadows,x+.24,z+.09,.8,.58,.055);
        cast(shadows,x-.145,z,.29,0,e[5]*1.35,e[5]*.49);
      }
    }
    for(const [a,b] of T.hills) {
      const projected = (s,r,f) => {
        const p=SIM.pose(T,1,s);
        return [p.x+p.h*1.3*f,.035,-p.y+r+p.h*.49*f];
      };
      const n=Math.ceil((b-a)/3.9);
      for(let i=0;i<n;i++) {
        const l=a+(b-a)*i/n, r=a+(b-a)*(i+1)/n;
        shadows.quad(projected(l,-1.76,1),projected(r,-1.76,1),projected(r,1.76,1),projected(l,1.76,1),'#27193c');
        for(const s of [-1.63,1.63]) {
          shadows.quad(projected(l,s-.13,0),projected(l,s+.13,0),projected(l,s+.13,1),projected(l,s-.13,1),'#241735');
          if (soft) soft.quad(projected(l,s-.09,0),projected(l,s+.09,0),projected(r,s+.09,1),projected(r,s-.09,1),'#241735');
        }
      }
    }

    // 在拉絲鋼板上疊窄的反光帶。迴圈和換線橋保留原本的立體路面。
    if (!lite) {
      const shine = surface(sc, new G.MeshBasicMaterial({
        side:G.FrontSide,transparent:true,depthWrite:false,opacity:.52,blending:G.AdditiveBlending,fog:false
      }),2,'up');
      const stripPoint = (i,u) => [T.x[i]-sin(T.th[i])*u, T.h[i]+.018, -T.y[i]-cos(T.th[i])*u];
      const reflected = (i,u) => {
        const phase=.51*T.s[i]+u*1.6+.72*sin(T.s[i]*.67+u);
        return lin('#483a63').lerp(lin('#ffbf67'),Math.pow(.5+.5*cos(phase),5)).convertLinearToSRGB().getHex();
      };
      for(let i=0;i<T.n-1;i+=5) {
        const j=Math.min(i+5,T.n-1);
        if (T.loops.some(l=>T.s[j]>l.s-.5 && T.s[i]<l.s+l.len+.5) || (T.s[j]>T.cs && T.s[i]<T.ce)) continue;
        for(const u of [-1.42,-.52,.52,1.42]) {
          const a=reflected(i,u),b=reflected(j,u);
          for (const w of [-.206,.206])
            shine.quad(stripPoint(i,u),stripPoint(j,u),stripPoint(j,u+w),stripPoint(i,u+w),[a,b,0,0]);
        }
      }
      shine.finish();
    }

    // 天際線後方的兩層山稜只留低彩度剪影，不跟著近樓一起移動。
    const hills=surface(sky,new G.MeshBasicMaterial({side:G.FrontSide,fog:false}), 80);
    for(let j=1;j>=0;j--) {
      const edge=(i,base)=>{
        const a=tau*i/156, r=251-j*15;
        const h=5+8*sin(a*4+.6*j)+4*cos(a*10+j)+2.6*sin(a*21)+1.9*cos(a*39)-j*9;
        return [r*cos(a),base?-65:h,r*sin(a)];
      };
      const c=j?'#866884':'#bf7981';
      for(let i=0;i<156;i++) hills.quad(edge(i,true),edge(i+1,true),edge(i+1),edge(i),['#725a7c','#725a7c',c,c]);
    }
    hills.finish();
    // 邊角的植栽槽，沿著牆留維修通道。
    const leaf = lite ? new G.OctahedronGeometry(1.05) : new G.IcosahedronGeometry(.98,0);
    for(const [x,z,a] of [[-64,10,0],[-18,11.6,0],[11,11.6,0],[60,-25,0],[62.5,-42,PI/2],[-73,-37,PI/2],[-72,-9,PI/2]]) {
      const at=(u,h,d)=>[x+cos(a)*u+sin(a)*d,h,z-sin(a)*u+cos(a)*d];
      const pt=(u,d,r)=>{const p=at(u,.056,d); p[0]+=r; p[2]+=.36*r; return p;};
      for(const s of [-1,1]) {
        shadows.quad(pt(s*5,-1,0),pt(s*5,1,0),pt(s*5,1,2.4),pt(s*5,-1,2.4),'#231936');
        if (soft) soft.quad(pt(-5,s,0),pt(5,s,0),pt(5,s,2.4),pt(-5,s,2.4),'#231936');
      }
      box(roof,'#b0816c',x,.64,z,9.85,1.28,2.04,a);
      box(roof,'#e8bd96',x,1.29,z,10.1,.19,2.23,a);
      box(roof,'#503641',x,1.41,z,9.78,.1,1.92,a);
      let near=false;
      if (lite) for (let i=0;i<T.n;i+=5) {
        if (hypot(T.x[i]-x,T.y[i]+z)<7) { near=true; break; }
      }
      const step=lite ? (near ? 2 : 3) : 1;
      for(let i=0;i<11;i++) {
        const u=i*.84-4.2, offset=rand()-.5, height=.55+rand()*.73, angle=rand()*4;
        const blooms=[2.2+rand()*.56,2.2+rand()*.56];
        if (i%step && i!==10) continue;
        put(roof,leaf,paint,['#537242','#769341','#92913b','#526942'][i%4],...at(u,1.91,offset),lite ? (near ? 1.55 : 1.9) : .97,height,lite ? 1.02 : .84,lite ? a+.25*angle : angle);
        for(const t of [-1,1]) put(roof,lamp,paint,i%3?'#ffbf41':'#ff8350',...at(u+.16*t,blooms[t<0?0:1],t*.64),.21,.22,.235);
      }
    }

    // 遠街區的屋頂輪廓填補街口，降低遠近建物之間的明度跳差。
    const distant=surface(city,new G.MeshBasicMaterial({side:G.FrontSide}), 60, 'in');
    for(let i=0;i<104;i++) {
      const a=i*tau/104, r=197+rand()*18, w=4.5+rand()*3.2, h=-13+rand()*26;
      const p=(u,b)=>[-5+r*sin(a)+u*cos(a),b,-28+r*cos(a)-u*sin(a)];
      const c=rand()>.5?'#6e567d':'#a47378';
      distant.quad(p(-w,-61),p(w,-61),p(w,h),p(-w,h),c);
      if (i%2) distant.quad(p(-w*.26,h),p(w*.6,h),p(w*.6,h+2),p(-w*.26,h+2),c);
      for(let j=0;j<4;j++) {
        const b=h-2-j*3, u=rand()*(2*w-4)-w;
        if (!lite || j===0) distant.quad(p(u,b-1),p(u+2.4,b-1),p(u+2.4,b),p(u,b),'#ffbd74');
      }
    }
    distant.finish();
    shadows.finish(); if (soft) soft.finish();

    // 相同幾何大量重複時用實例。零散的不同幾何合併到各自可隱藏／旋轉的群組。
    const solid = paint.clone(); solid.vertexColors = true;
    function mergeSolid(g, parts) {
      const p=[], normals=[], colors=[], indices=[];
      const v=new G.Vector3(), nm=new G.Matrix3();
      for (const {shape,data} of parts) {
        const {position,normal}=shape.attributes;
        for (const [matrix,c] of data) {
          const offset=p.length/3;
          nm.getNormalMatrix(matrix);
          for (let i=0; i<position.count; i++) {
            v.fromBufferAttribute(position,i).applyMatrix4(matrix); p.push(v.x,v.y,v.z);
            v.fromBufferAttribute(normal,i).applyNormalMatrix(nm); normals.push(v.x,v.y,v.z);
            colors.push(c.r,c.g,c.b);
          }
          if (shape.index) for (const i of shape.index.array) indices.push(offset+i);
          else for (let i=0; i<position.count; i++) indices.push(offset+i);
        }
      }
      const geo=new G.BufferGeometry();
      geo.setAttribute('position',new G.Float32BufferAttribute(p,3));
      geo.setAttribute('normal',new G.Float32BufferAttribute(normals,3));
      geo.setAttribute('color',new G.Float32BufferAttribute(colors,3));
      geo.setIndex(indices);
      const mesh=new G.Mesh(geo,solid);
      // 牆面貼圖比牆體略向內凸，先畫貼圖可擋掉後方整片混凝土。
      if (walls.some(([wallGroup])=>wallGroup===g)) mesh.renderOrder=4;
      mesh.receiveShadow=true; g.add(mesh);
    }
    for (const [g,list] of batches) {
      const parts=[];
      for (const part of list.values()) {
        const {shape,m,data}=part;
        if (m===paint && list.size>1 && g!==steel && (lite || data.length<80)) {
          parts.push(part); continue;
        }
        const mesh = new G.InstancedMesh(shape,m,data.length);
        data.forEach(([matrix,c],i)=>{ mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,c); });
        mesh.castShadow = g === steel && (!lite || shape===cube);
        mesh.receiveShadow = g !== city;
        mesh.renderOrder = g===city ? 30 : g===steel ? -2 : 0;
        g.add(mesh);
      }
      if (parts.length) mergeSolid(g,parts);
    }
    return (t, cam) => {
      sky.position.copy(cam.position);
      sky.scale.setScalar(Math.min(1,(cam.far || 600)/340));
      const eye = cam.position;
      house.visible = eye.y>23 || Math.abs(eye.x+35)>14 || Math.abs(eye.z+14.6)>8.5;
      kiosk.visible = eye.y>13 || Math.abs(eye.x-16)>7.6 || Math.abs(eye.z+26)>9;
      plant.visible = eye.y>25 || Math.abs(eye.x+39)>15.5 || Math.abs(eye.z+37)>9;
      ride.visible = eye.y>22 || hypot(eye.x+4,eye.z+29)>13.2;
      if (!lite) ride.rotation.y = -.115*t;
      if (!lite) fabric.forEach(({pos,base},j)=>{
        wind[j].forEach((seed,i)=>{
          const f=.53+.38*sin(5*t+seed)+.17*sin(10*t+seed*2);
          const k=i*12;
          for(let b=0;b<2;b++) pos.setXYZ(4*i+b,base[k]+f,base[k+1]+.3*f*f,base[k+2]+.28*sin(6*t+seed));
        });
        pos.needsUpdate=true;
      });
      for (let i=0; i<walls.length; i++) {
        const [g,x,z,a]=walls[i];
        const visible = eye.y>24 || (eye.x-x)*sin(a)+(eye.z-z)*cos(a) > .5;
        if (g.visible===visible) continue;
        g.visible=visible;
        for (const index of panels) {
          if (visible) index.array.set(panelIndices.subarray(i*6,i*6+6),i*6);
          else index.array.fill(0,i*6,i*6+6);
          index.needsUpdate=true;
        }
      }
    };
  };
})();
