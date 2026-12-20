/* 學校泳池盃。局部座標以池畔地磚為零，z 向更衣室。 */
(function () {
  CIRCUIT.ROOMS.pool = (sc, T, y, env) => {
    const lite = !!window.LITE;
    const k = CIRCUIT.tools(sc, 'pool'), { T3, lin } = k;
    const tex = (name, options) => k.tex(name, { side: T3.FrontSide, ...options });
    const { sin, cos, PI, hypot } = Math, rnd = SIM.rng(722);
    const V = (x, h, z) => new T3.Vector3(x, h, z);
    const root = new T3.Group();
    root.position.y = y;
    sc.add(root);
    const group = () => { const g = new T3.Group(); root.add(g); return g; };
    const fixed = group();
    const mesh = (g, m, parent = fixed) => {
      const o = new T3.Mesh(g, m);
      o.receiveShadow = !!m.isMeshLambertMaterial;
      parent.add(o);
      return o;
    };
    // 每一組的靜態平面以材質共用頂點緩衝，長條物件共用單位模型。
    const surfaces = new Map(), instances = new Map();
    const white = new T3.MeshLambertMaterial({ color: 0xffffff, side: T3.FrontSide });
    const cube = new T3.BoxGeometry(), pole = new T3.CylinderGeometry(1, 1, 1, lite ? 5 : 8, 1, true);
    function bucket(map, parent, key, make) {
      if (!map.has(parent)) map.set(parent, new Map());
      const b = map.get(parent);
      if (!b.has(key)) b.set(key, make());
      return b.get(key);
    }
    function face(m, a, b, c, d, uv = [0, 0, 1, 1], parent = fixed, reverse = false) {
      const f = bucket(surfaces, parent, m, () => ({ p: [], u: [], i: [] }));
      const n = f.p.length / 3, [l, v, r, t] = uv;
      f.p.push(...a, ...b, ...c, ...d);
      f.u.push(l,v, r,v, r,t, l,t);
      if (reverse) f.i.push(n,n+2,n+1, n,n+3,n+2);
      else f.i.push(n,n+1,n+2, n,n+2,n+3);
    }
    function rect(m, x, z, w, d, h, uv, parent) {
      face(m,[x,h,z+d],[x+w,h,z+d],[x+w,h,z],[x,h,z],uv,parent);
    }
    function put(geo, color, x, h, z, w, a, d, rot, parent = fixed) {
      const arr = bucket(instances, parent, geo, () => []);
      const q = typeof rot === 'number' ? new T3.Quaternion().setFromAxisAngle(V(0,1,0),rot) : rot;
      arr.push([new T3.Matrix4().compose(V(x,h,z), q || new T3.Quaternion(), V(w,a,d)), lin(color)]);
    }
    const box = (c,x,h,z,w,a,d,rot,parent) => put(cube,c,x,h,z,w,a,d,rot,parent);
    const rod = (c,r,a,b,parent) => {
      const v = V(...b).sub(V(...a)), len = v.length();
      if (len < .001) return;
      const q = new T3.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize());
      put(pole,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,q,parent);
    };
    // 按相同顯隱範圍合併不同形狀的實色件，保留各自的顏色及法線。
    // 大量相同的浮球和樹冠仍共用原始幾何。
    const solids = new Map();
    const paint = new T3.MeshLambertMaterial({ vertexColors:true, side:T3.FrontSide });
    function bake(parent,geo,matrix,color,keepFace) {
      if (!solids.has(parent)) solids.set(parent,{p:[],n:[],c:[],i:[]});
      const f=solids.get(parent), base=f.p.length/3;
      const {position,normal}=geo.attributes, v=V(0,0,0);
      const nm=new T3.Matrix3().getNormalMatrix(matrix);
      for(let i=0;i<position.count;i++){
        v.fromBufferAttribute(position,i).applyMatrix4(matrix);
        f.p.push(v.x,v.y,v.z);
        v.fromBufferAttribute(normal,i).applyNormalMatrix(nm);
        f.n.push(v.x,v.y,v.z);
        f.c.push(color.r,color.g,color.b);
      }
      const idx=geo.index && geo.index.array;
      for(let j=0;j<(idx?idx.length:position.count);j+=3){
        const a=base+(idx?idx[j]:j);
        if(keepFace && !keepFace(f.n[3*a],f.n[3*a+1],f.n[3*a+2])) continue;
        if(geo===cube && f.n[3*a+1]<-.999 && f.p[3*a+1]<=.001) continue;
        f.i.push(a,base+(idx?idx[j+1]:j+1),base+(idx?idx[j+2]:j+2));
      }
    }
    function finish() {
      for (const [parent, list] of surfaces) {
        const batch = new T3.Group();
        for (const [m, f] of list) {
          const g = new T3.BufferGeometry();
          g.setAttribute('position',new T3.Float32BufferAttribute(f.p,3));
          g.setAttribute('uv',new T3.Float32BufferAttribute(f.u,2));
          g.setIndex(f.i);
          g.computeVertexNormals();
          mesh(g,m,batch);
        }
        parent.add(MODELS.batch(batch));
      }
      for (const [parent, list] of instances) for (const [geo, items] of list) {
        const combine=lite || parent===guard || parent===goggles || parent===rooms || parent===shade;
        if(combine && geo!==crown && !(parent===fixed && geo===buoy)){
          const flat=lite && (parent===goggles || parent.userData.staticRing);
          if(flat) parent.updateMatrix();
          for(const [m,c] of items) bake(flat?fixed:parent,geo,flat?m.premultiply(parent.matrix):m,c);
          continue;
        }
        const o = new T3.InstancedMesh(geo,geo===crown?foliage:white,items.length);
        items.forEach(([m,c],i) => { o.setMatrixAt(i,m); o.setColorAt(i,c); });
        o.frustumCulled = false;
        o.receiveShadow = true;
        parent.add(o);
      }
      for(const [parent,f] of solids){
        const g=new T3.BufferGeometry();
        for(const [key,data] of [['position',f.p],['normal',f.n],['color',f.c]])
          g.setAttribute(key,new T3.Float32BufferAttribute(data,3));
        g.setIndex(f.i);
        mesh(g,paint,parent).castShadow=parent===guard || (!lite && parent===goggles);
      }
      // 賽道由外層繪製（預設順序 0）。先寫入近物深度，再測去背網片、樹列和天空。
      root.traverse(o=>{
        if(!o.isMesh || o.material.transparent) return;
        const m=o.material;
        o.renderOrder=m===sky?90:m===grass?80:m===trees?70:m===fence?60:
          m===foliage?50:m===bed?40:m===tile||m===stucco||m===poolWall?30:10;
      });
    }
    const cream = '#fff0cf', blue = '#247bd0', steel = '#c6d9df', dark = '#425973';
    env.ground.visible = false;
    sc.background = lin('#4395ef');
    sc.fog = new T3.Fog(lin('#c2e6fa'),54,310);
    env.sun.position.set(-6.1,9.4,4.4);
    env.sun.color.copy(lin('#ffebcc'));
    env.sun.intensity = .92;
    env.fill.color.copy(lin('#b4dcff'));
    env.fill.intensity = .38;
    const sky = tex('sky',{side:T3.BackSide,fog:false,mirror:true,repeat:[5,1]});
    const panorama=mesh(new T3.CylinderGeometry(181,181,134,64,1,true),sky);
    panorama.position.set(8,38,-25);
    const trees = tex('treeline',{cut:true,mirror:true,fog:false});
    function wall(m,x,z,X,Z,base,top,u=1,parent=fixed,uv) {
      face(m,[x,base,z],[X,base,Z],[X,top,Z],[x,top,z],uv || [0,0,u,1],parent);
    }
    const tile = tex('tile',{lit:'#150f09',tint:'#dbbfad',mirror:true});
    function deck(x,z,X,Z,h=0) {
      rect(tile,x,z,X-x,Z-z,h,[x/14,-Z/14,X/14,-z/14]);
    }
    deck(-60,-74,86,-64);
    // 看台下方不鋪地磚。
    deck(-60,-6,86,26);
    deck(-60,-64,-16,-41);
    deck(-60,-41,-54,-6);
    deck(-30,-41,-16,-10);
    deck(-30,-10,86,-6);
    deck(76,-64,86,-10);
    deck(-16,-18,-12,-10);
    const poolWall = tex('wall',{mirror:true,lit:'#1b3446'});
    const waterY = -.76;
    const edges = [[-16,-64],[76,-64],[76,-10],[-12,-10],[-12,-18],[-16,-18],[-16,-64]];
    for (let i=1;i<edges.length;i++) {
      const [x,z] = edges[i-1], [X,Z] = edges[i], l = hypot(X-x,Z-z);
      wall(poolWall,x,z,X,Z,-6,0,l/18);
      const a = -Math.atan2(Z-z,X-x), cx=(X+x)/2, cz=(Z+z)/2;
      box(cream,cx+.32*sin(a),-.12,cz-.32*cos(a),l,.33,.83,a);
      box(dark,cx+.98*sin(a),.006,cz-.98*cos(a),l,.02,.43,a);
    }
    const bed = tex('tile',{mirror:true,tint:'#27a1b6'});
    rect(bed,-16,-64,92,46,-6,[0,4.7*8/54,8,4.7]);
    rect(bed,-12,-18,88,8,-6,[8*4/92,0,8,4.7*8/54]);
    for (let z=-58;z<-10;z+=12) {
      box('#003c76',30,-5.97,z,84,.045,.68);
      for (const x of [-12,72]) box('#003c76',x,-5.96,z,.7,.04,3);
    }
    // 把第二層加色反光換算為主水面頂點色，兩者共用一次貼圖取樣。
    const reflection = lin('#9ce1ff').multiplyScalar(.125/.74);
    const tint = lin('#53acc8');
    const water = tex('water',{transparent:true,depthWrite:false,opacity:.74,mirror:true,vertexColors:true,tint:'#53acc8',repeat:[7.3,4.3]});
    // 池壁旁的天空倒影較暗，沿日照方向留一道斜向的淺色帶。
    const sheet=new T3.PlaneGeometry(92,54,lite?16:27,lite?10:16).rotateX(-PI/2);
    const color=[], pos=sheet.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i), z=pos.getZ(i);
      const edge=Math.min(1,(46-Math.abs(x))/6,(27-Math.abs(z))/5);
      const sun=Math.exp(-(((x+z*.69+19)/5.8)**2));
      const level=.45+.23*edge+.072*cos(.68*x+.41*z)+sun*.47;
      color.push(.21+sun*.73+reflection.r/tint.r,level+reflection.g/tint.g,level+.11+reflection.b/tint.b);
    }
    sheet.setAttribute('color',new T3.Float32BufferAttribute(color,3));
    const surface=mesh(sheet,water);
    surface.position.set(30,waterY,-37);

    surface.renderOrder=-3;

    // 混凝土基座、網片與獨立的圓管框。近側兩面可分開退讓場外鏡頭。
    const rim = [], fence = tex('fence',{side:T3.DoubleSide,cut:true,tint:'#c1d6da'});
    const stucco = tex('tile',{lit:'#24190d',mirror:true,tint:'#cdc6b8'});
    function boundary(x,z,X,Z) {
      const farSide = (z===Z && z===-74) || (x===X && x===86);
      const part = farSide ? fixed : group(), len=hypot(X-x,Z-z), n=Math.round(len/10);
      const ax=(X-x)/len, az=(Z-z)/len, angle=-Math.atan2(az,ax);
      if(part!==fixed) rim.push([part,x,z,ax,az]);
      const along = (s,h,off=0) => [x+s*ax-az*off,h,z+s*az+ax*off];
      // 底座與上橫桿之間才看得到牆。近側牆在高空鏡頭也會露出外側。
      const v0=.29/3.8, v1=.29*3.57/3.8;
      wall(stucco,x,z,X,Z,.8,3.37,len/13,part,[0,v0,len/13,v1]);
      if(!farSide) wall(stucco,X+.13*az,Z-.13*ax,x+.13*az,z-.13*ax,.8,3.37,1,part,[len/13,v0,0,v1]);
      // 下緣藏在牆與橫桿後，沿用原本的 UV 比例。
      wall(fence,x,z,X,Z,3.73,10,n/2,part,[0,.48/6.75,n/2,1]);
      for (const [h,size,c] of [[.4,.8,'#779cb0'],[3.55,.36,cream],[9.43,.16,steel]]) {
        box(c,...along(len/2,h),len,size,size+.22,angle,part);
      }
      for(let j=0;j<=n;j++) {
        const s=j*len/n;
        box('#dbcbb6',...along(s,1.93),.74,3.86,.81,angle,part);
        box(cream,...along(s,3.9),.96,.2,1,angle,part);
        rod(steel,.134,along(s,3.7),along(s,9.6),part);
      }
    }
    boundary(-60,-74,86,-74);
    boundary(86,-74,86,26);
    boundary(86,26,-60,26);
    boundary(-60,26,-60,-74);
    const grass = tex('tile',{tint:'#789651',mirror:true});
    // 只留池區外圍的草地，預留邊界給斜視鏡頭。
    for(const [x,z,X,Z] of [[-144,-142,156,-68],[-144,20,156,98],[-144,-68,-54,20],[80,-68,156,20]])
      rect(grass,x,z,X-x,Z-z,-6.5,[(x+144)*11/300,(98-Z)*9/240,(X+144)*11/300,(98-z)*9/240]);
    for(const [x,z,X,Z] of [[-78,-82,100,-82],[98,-84,98,42],[98,39,-76,39],[-72,42,-72,-84]]) {
      wall(trees,x,z,X,Z,-1,16,hypot(X-x,Z-z)/52);
    }

    wall(trees,-97,-90,110,-90,-3,29,2.2);
    wall(trees,110,-90,110,53,-3,29,1.5);
    wall(trees,110,53,-97,53,-3,29,2.2);
    wall(trees,-97,53,-97,-90,-3,29,1.5);

    // 看台沿 x 向西升高。以每個支腳所踩的踏面高度決定柱長。
    const stair = tex('steps',{lit:'#241e12',tint:'#ffdaa8',mirror:true});
    const rise=.78, run=3.25, start=-30, top=5*rise;
    const tread = x => Math.max(0,Math.min(5,Math.ceil((start-x)/run)))*rise;
    for(let i=0;i<5;i++){
      const x=start-i*run, h=(i+1)*rise, w=i===4?11:run;
      // 踏面及立面已有貼圖。每階只封左右兩端，最後一階另封背牆。
      const step=new T3.Matrix4().makeScale(w,h+.005,35).setPosition(x-w/2,(h+.005)/2,-23.5);
      bake(fixed,cube,step,lin('#d1ad80'),(nx,ny,nz)=>nz!==0 || (i===4 && nx<0));
      wall(stair,x,-6,x,-41,h-rise,h+.005,3,fixed,[0,.15+(h-rise)/4,3,.15+(h+.005)/4]);
      deck(x-w,-41,x,-6,h+.005);
      box('#ffedc3',x,h-.055,-23.5,.22,.135,35.1);
      box('#ab8266',x+.018,h-.17,-23.5,.05,.085,35.1);
    }
    const rail = (a,b,n,g=fixed) => {
      const at=(u,lift)=>[a[0]+u*(b[0]-a[0]),a[1]+u*(b[1]-a[1])+lift,a[2]+u*(b[2]-a[2])];
      for(let j=0;j<=n;j++){
        rod(steel,.115,at(j/n,-.34),at(j/n,3.45),g);
        box(dark,...at(j/n,.07),.48,.15,.48,0,g);
      }
      for(const h of [1.4,3.4]) rod(steel,h===3.4? 0.145: 0.081,at(0,h),at(1,h),g);
    };
    for(const z of [-40.7,-6.3]){
      rail([-30.25,.78,z],[-43.25,top,z],4);
      rail([-43.25,top,z],[-53.5,top,z],3);
    }
    rail([-53.5,top,-40.7],[-53.5,top,-6.3],10);
    // 支架跟隨全寬路基，不隨換道車輛的橫向偏移移動。
    const pose = s => {
      const i=T.idx[Math.floor(s*10)];
      return {x:T.x[i],y:T.y[i],h:T.h[i],th:T.th[i]};
    };
    const trackAt = (p,r,h) => [p.x-r*sin(p.th),h,-p.y-r*cos(p.th)];
    for(let s=T.hills[0][0]+2.35; s<T.hills[0][1]-.9;s+=2.6){
      const p=pose(s), roof=p.h-y-.28 - Math.min(.5,Math.abs(pose(s+.8).h-pose(s-.8).h)*.68);
      for(const r of [-1.55,1.55]){
        const [x,,z]=trackAt(p,r,0), h=tread(x);
        if(roof-h<.16) continue;
        box(dark,x,h+.065,z,.74,.13,.77,p.th);
        rod('#7195a9',.19,[x,h+.08,z],[x,roof,z]);
        box('#b1c9cf',x,roof-.083,z,.35,.16,.36,p.th);
      }
      box('#3a648d',p.x,roof-.067,-p.y,.22,.14,3.32,p.th);
    }

    // 浮箱按波相分組。省力模式固定在水線，與池畔實色件合併。
    const floats=lite?[fixed]:[group(),group(),group()];
    const [begin,end]=T.def.float;
    for(let i=0,s=begin;s<=end;s+=2.85,i++){
      const p=pose(s), over=p.x>-15.7 && -p.y<-10.25;
      const mount=over?floats[i%floats.length]:fixed;
      const h=over?waterY+.19: 0.105;
      box('#4a7596',p.x,over?-.21:-.07,-p.y,.34,.16,4.85,p.th);
      for(const r of [-1,1]){
        const block=(c,distance,height,w,a,d)=>box(c,...trackAt(p,distance*r,height),w,a,d,p.th,mount);
        block(i%4===3?'#deeff5':'#1474d9',2.24,h,1.66,over? 0.94: 0.21,1.03);
        block(i%4===3?'#ffffff':'#399ff8',2.24,h+(over? 0.46: 0.09),1.52,.083,.92);
        block('#f0f5e8',2.24,h+(over? 0.5: 0.13),.21,.058,.94);
        block('#264f76',1.96,h+(over? 0.56: 0.17),.31,.086,.56);
        if(!lite) block(steel,2.1,h+(over? 0.62: 0.22),.13,.075,.14);
      }
    }

    const glitter = group();
    const shine = new T3.MeshBasicMaterial({color:lin('#fff4cb'),side:T3.FrontSide,
      transparent:true,opacity: lite ? .91 : .77,depthWrite:false,blending:T3.AdditiveBlending});
    function glint(x,z,w,d,h=waterY+.035) {
      face(shine,[x-w,h,z],[x-.13*w,h,z+d],[x+w,h,z],[x+.23*w,h,z-d],undefined,glitter);
    }
    for(let i=0;i<1580;i++) {
      const z=-63.7+rnd()*53.35, x=i<1100?-15.5+rnd()*91:8-(z+32)*.69+(rnd()+rnd()-1)*10;
      const w=.04+rnd()**3*(i<1100? 0.43: 0.76);
      const d=w*(.19+.31*rnd());
      if(lite && (i%3 || w<.15)) continue;
      glint(x,z,w,d);
      if(!lite && i%12===0) glint(x,z,w*.15,w*1.23);
    }
    // 比賽浮繩只跨沒有浮橋的區域。
    const buoy = new T3.SphereGeometry(1,lite?5:7,lite?3:4);
    for(const [a,b,z] of [[-16,76,-52],[-16,76,-40],[-16,38.4,-22],[43.6,76,-22]]) {
      rod('#d8f3ec',.047,[a,waterY+.07,z],[b,waterY+.07,z]);
      for(let j=0,x=a+.7;x<b-.26;x+=1.45,j++) {
        const c=(j%6<3)?(x<a+7 || x>b-7?'#f34425':z===-52?'#1684cb':'#ffad22'):'#fff8e3';
        if(lite && z!==-22 && j%2) continue;
        put(buoy,c,x,waterY+.065,z,lite && z!==-22 ? .88 : .58,.273,.273);
      }
    }
    for(const z of [-58,-46,-34,-22]) {
      box(dark,78.35,.12,z,3.4,.24,3.3);
      box('#9ebcc8',78.35,1.87,z,1.85,3.6,2.15);
      box(cream,77.84,3.73,z,4.5,.47,4.3);
      box(blue,77.84,4,z,4.43,.15,4.23);
      for (const e of [-1,1]) rod(steel,.105,[77,2.6,z+e],[75.9,2.6,z+e]);
      rod(steel,.117,[75.9,2.6,z-1],[75.9,2.6,z+1]);
    }

    // 更衣室。門與玻璃氣窗退到粉刷牆後，沿原畫的接縫分割立面。
    const rooms=group(), hut=tex('locker',{lit:'#282222',tint:'#ede8da'});
    const front=10.6, width=43, H=23.5;
    // 正面由門窗覆蓋，上方緊貼屋頂。
    const shell=new T3.Matrix4().makeScale(width,H,12.7).setPosition(10,H/2,18.5);
    bake(rooms,cube,shell,lin('#d6bd9e'),(nx,ny,nz)=>nx!==0 || nz>0);
    const facade = (u,v,z) => wall(hut,31.5-width*u,z,31.5-width*v,z,0,H,1,rooms,[u,0,v,1]);
    for(const [a,b] of [[0,.135],[.318,.682],[.865,1]]) facade(a,b,front);
    for(const u of [.135,.682]) {
      facade(u,u+.183,front+.99);
      const x=31.5-width*(u+.0915);
      wall(hut,x+3.94,front,x-3.94,front,17.05,H,1,rooms,[u,.726,u+.183,1]);
      for(const r of [-1,1]) {
        box('#8f897a',x+r*3.94,8.5,front+.51,.21,17,1.08,0,rooms);
        box('#f8e7c2',x+r*4.1,8.62,front-.12,.27,17.24,.3,0,rooms);
      }
      box(cream,x,17.1,front+.13,8.45,.44,1.8,0,rooms);
      box('#827a66',x,16.72,front+.43,8,.2,1.1,0,rooms);
      box('#2b6e70',x,14.03,front+.94,7.6,.28,.28,0,rooms);
      box(steel,x,14.98,front+.92,.16,2.2,.14,0,rooms);
      box('#7194a1',x,.13,front,8.24,.26,2.52,0,rooms);
      const r=x>10?-1:1;
      rod(steel,.095,[x+r*2.1,7.69,front+.62],[x+r*3.2,7.69,front+.62],rooms);
      box(dark,x+r*3.1,7.66,front+.8,.31,.63,.44,0,rooms);
    }
    for(const x of [-11.52,31.52]){
      box(cream,x,11.62,front+.25,.92,23.24,2.95,0,rooms);
      box('#5089a2',x,2.75,front,.98,5.5,2.72,0,rooms);
    }
    box(cream,10,H-.2,16.52,46.3,.96,18.2,0,rooms);
    box('#598596',10,H+.37,16.52,46.75,.32,18.56,0,rooms);
    box('#728275',10,17.38,front-.39,43.8,.24,1,0,rooms);
    const pipe=(a,b,r=.125)=>rod(steel,r,a,b,rooms);
    pipe([10,4.8,9.94],[10,16.15,9.94]);
    pipe([6,16.15,9.94],[14,16.15,9.94]);
    pipe([7.03,5.44,9.88],[12.97,5.44,9.88]);
    for(const r of [-1,1]){
      const x=10+4*r;
      pipe([x,16.15,9.94],[x,15.85,7.9]);
      pipe([x,15.85,7.9],[x,15.29,7.9],.24);
      pipe([x,15.55,7.9],[x,15.26,7.9],.72);
      box('#57777a',x,15.25,7.9,1.07,.1,1.04,0,rooms);
      put(buoy,r===1?'#248bd7':'#ef593a',10+3*r,5.43,9.56,.28,.28,.35,0,rooms);
    }
    box('#648387',10,.09,8.25,12,.18,3.5);
    for(let i=0;i<18;i++) box('#d7ad79',4.3+i*.67,.23,8.25,.56,.18,3.43);

    // 兩坡帆布、垂邊和支撐框。
    const shade=group(), canvas=tex('awning',{side:T3.DoubleSide,lit:'#1a2028',mirror:true});
    for(const z of [5.8,18.2]){
      face(canvas,[47,14,z],[74,14,z],[74,16.2,12],[47,16.2,12],[0,0,1.5,1],shade);
      wall(canvas,47,z,74,z,12.86,14,1.5,shade,[0,0,1.5,.19]);
      rod(cream,.16,[47,13.82,z],[74,13.82,z],shade);
      for(const x of [47.4,60.5,73.6]){
        box('#5c8497',x,.16,z,.96,.32,.96,0,shade);
        rod(steel,.18,[x,.2,z],[x,14,z],shade);
        rod(cream,.12,[x,11,z],[x,14,z+(12-z)*.4],shade);
        rod(cream,.15,[x,13.9,z],[x,16.1,12],shade);
      }
    }
    function seat(x,z,parent) {
      for(const r of [-1,1]){
        box(dark,x+4*r,1.53,z,.51,3.06,2.31,0,parent);
        box(steel,x+4*r,3.01,z,.59,.31,3.58,0,parent);
      }
      for(let j=-2;j<=2;j++) box('#d89b54',x,3.37,z+j*.69,10.8,.37,.59,0,parent);
    }
    seat(54,13,shade); seat(67,13,shade);
    // 高椅向著池面，後腳撐開，前側階桿直通紅色座板。
    const guard=group();
    guard.position.set(-24,0,-45);
    guard.rotation.y=-PI/2;
    const bar=(a,b,r=.154)=>rod('#edf2e7',r,a,b,guard);
    for(const j of [-1,1]){
      for(const r of [-1,1]){
        bar([j*3,0,r*4.4],[j*2.18,12,r*1.86],.19);
        box(dark,j*3,.09,r*4.4,.77,.18,.77,0,guard);
      }
      bar([j*2.9,1,-4.18],[j*2.9,1,4.18]);
      bar([j*2.18,12,-1.86],[j*2.18,14.06,-1.86]);
      bar([j*2.18,14.06,-1.86],[j*2.18,14.06,2]);
      bar([j*2.18,11.8,1.86],[j*2.18,16.5,2.28]);
    }
    for(let j=1;j<=7;j++){
      const h=j*1.52, w=3-.82*h/12, z=-4.4+2.54*h/12;
      bar([-w,h,z],[w,h,z],.17);
    }
    bar([-2.8,2.7,3.83],[2.8,2.7,3.83]);
    box('#a1271d',0,11.89,0,4.8,.49,4.5,0,guard);
    box('#ff542d',0,12.21,0,4.53,.28,4.28,0,guard);
    box('#e5381e',0,14.68,2.19,4.24,3.65,.43,new T3.Quaternion().setFromAxisAngle(V(1,0,0),.1),guard);
    // 不鏽鋼梯，圓拱跨過池邊溝槽。
    function ladder(x,z,dir){
      for(const j of [-1,1]){
        const X=x+j*1.91;
        const arc=i=>[X,3.24+1.71*sin(i*PI/10),z+dir*(.65+1.71*cos(i*PI/10))];
        rod(steel,.145,[X,0,z+dir*2.36],arc(0));
        rod(steel,.145,[X,-5.4,z-dir*1.06],arc(10));
        for(let i=0;i<10;i++) rod(steel,.15,arc(i),arc(i+1));
        box(dark,X,.068,z+dir*2.36,.65,.13,.65);
      }
      for(let j=0;j<4;j++) box(steel,x,-.69-j*1.43,z-dir*1.06,3.96,.18,.67);
    }
    ladder(26,-10,1);
    ladder(60,-64,-1);
    ladder(-4,-64,-1);

    // 救生圈的布紋沿圓周展開，外緣另繫一道抓繩。
    const band=tex('ring',{lit:'#311804',tint:'#ffe0ba'});
    const cord=new T3.MeshLambertMaterial({color:lin('#efca85')});
    function lifering(x,h,z,angle) {
      const holder=group();
      holder.position.set(x,h,z);
      holder.rotation.set(angle,.17,-.27);
      holder.scale.setScalar(.84); // 救生圈外徑約 75 公分
      mesh(new T3.TorusGeometry(2.47,.79,lite?7:12,lite?28:48),band,holder);
      if(lite){
        holder.userData.staticRing=true;
        holder.updateMatrix();
        bake(fixed,new T3.TorusGeometry(3.36,.092,4,28),holder.matrix,cord.color);
      } else mesh(new T3.TorusGeometry(3.36,.092,6,48),cord,holder);
      for(let i=0;i<4;i++) {
        const a=PI*(i*.5+.19);
        rod('#ffead4',.117,[3.14*cos(a),3.14*sin(a),0],[3.42*cos(a),3.42*sin(a),0],holder);
      }
      return holder;
    }
    const ring=lifering(18,waterY+.27,-18,-PI/2);
    lifering(5.34,2.92,4.78,.19);
    // 泡棉浮板，包括兩個貫穿的握孔和薄的藍綠底層。
    const board=group(), outline=new T3.Shape();
    board.position.set(46.65,waterY+.37,-27.4);
    board.rotation.y=-.44;
    outline.moveTo(-2,-2.5);
    outline.quadraticCurveTo(-2,-3.45,-1.24,-3);
    outline.quadraticCurveTo(0,-2.45,1.24,-3);
    outline.quadraticCurveTo(2,-3.45,2,-2.5);
    outline.lineTo(2,1.34);
    outline.bezierCurveTo(2,3.86,-2,3.86,-2,1.34);
    outline.closePath();
    for(const x of [-1.32,1.32]){
      const hole=new T3.Path();
      hole.absellipse(x,0,.26,.87,0,2*PI,true,0);
      outline.holes.push(hole);
    }
    const foam=new T3.ExtrudeGeometry(outline,{depth: 0.54,bevelThickness: 0.078,bevelSize: 0.086,bevelSegments:lite?1:2,curveSegments:lite?4:6});
    foam.rotateX(-PI/2).translate(0,-.27,0);
    if(lite){
      board.updateMatrix();
      bake(fixed,foam,board.matrix,lin('#ffca1c'));
    } else mesh(foam,new T3.MeshLambertMaterial({color:lin('#ffca1c')}),board);
    const skin=tex('board',{cut:true});
    rect(skin,-2.1,-3.22,4.2,6.44,.359,[.047,.032,.282,.97],board);
    // 俯看時切開屋頂及前牆，露出更衣隔間與座椅。
    const inside=group();
    for(const x of [-11,-1,7,15,23,31]) {
      box('#81aeba',x,3.05,20,.44,6.1,10,0,inside);
      box(cream,x,6.1,20,.59,.19,10.1,0,inside);
    }
    box('#91bbc5',10,3.1,25,42.5,6.2,.45,0,inside);
    for(const x of [-6,3,11,19,27]) {
      box('#49a29c',x,2.97,15,5.9,5.9,.25,0,inside);
      box('#b6dfe0',x,2.91,22,6.4,.4,2.42,0,inside);
      box('#567780',x,1.35,22,5.4,2.7,1.42,0,inside);
    }

    // 蛙鏡：橡膠圈、淺色鏡片、扣環和繞回地面的頭帶。
    const goggles=group();
    goggles.position.set(3.73,.03,-4.23);
    goggles.rotation.y=-1.12; goggles.scale.setScalar(.25); // 成人蛙鏡總寬約 14～16 公分
    const rubber='#007e8d', aqua='#1fc5c7';
    const rimGeo=new T3.TorusGeometry(.697,.122,lite?5:8,lite?16:32);
    const glassGeo=new T3.SphereGeometry(1,lite?10:20,lite?5:10);
    for(const r of [-1,1]){
      const x=r*1.02;
      put(rimGeo,rubber,x,.726,0,1.23,.88,1.84,0,goggles);
      put(rimGeo,aqua,x,.731,.174,1.13,.82,.77,0,goggles);
      if(!lite) put(glassGeo,'#114963',x,.721,.107,.816,.578,.204,0,goggles);
      put(glassGeo,'#3098bb',x,.75,.172,.719,.5,.167,0,goggles);
      put(buoy,'#e4ffff',x-.2,.99,.308,.24,.062,.038,0,goggles);
      put(buoy,'#e4ffff',x-.52,.82,.301,.052,.11,.021,0,goggles);
      box(rubber,x+r*.93,.71,-.05,.36,.48,.28,0,goggles);
      box(aqua,x+r*.97,.71,.053,.165,.41,.18,0,goggles);
    }
    rod(rubber,.098,[-.26,.81,.02],[0,.96,.02],goggles);
    rod(rubber,.098,[.26,.81,.02],[0,.96,.02],goggles);
    for(let i=0;i<22;i++){
      const a=(i+.5)*PI/22;
      box('#007782',1.99*cos(a),.67-.46*sin(a),-.17-2*sin(a),.32,.405,.092,PI/2-a,goggles);
    }
    // 直線段起跑格，略低於賽道頂面，從接縫可見。
    for(let i=0;i<16;i++) box(i%2?dark:'#fffde9',-.105,-y-.022,(i-7.5)*.2,.29,.04,.2);
    // 溝槽上方是窄縫的止滑蓋板。每條片僅需兩個三角形。
    const grate=new T3.MeshLambertMaterial({color:lin('#d6dad3'),side:T3.FrontSide});
    for(let i=1;i<edges.length;i++){
      const [x,z]=edges[i-1], [X,Z]=edges[i], l=hypot(X-x,Z-z);
      const pt=(a,b)=>[x+(X-x)*a/l+(Z-z)*b/l,.021,z+(Z-z)*a/l-(X-x)*b/l];
      const pitch=lite ? .428 : .214;
      for(let j=0;j<l-.15;j+=pitch) face(grate,pt(j,.75),pt(j+pitch*.64,.75),pt(j+pitch*.64,1.22),pt(j,1.22));
    }

    // 依主光方向投在磁磚上的剪影；接觸面疊上小一圈，讓陰影邊緣有深淺。
    const shadow=new T3.MeshBasicMaterial({color:lin('#28375d'),transparent:true,
      opacity: 0.32,depthWrite:false,side:T3.FrontSide});
    function soft(x,z,w,d,h=.024,steps=3) {
      const segments=lite?8:16;
      for(let j=1;j<=(lite?1:steps);j++) {
        const s=1-.16*(j-1);
        for(let n=0;n<segments;n+=2) {
          const at=a=>[x+cos(a*2*PI/segments)*w*s*.5,h,z+sin(a*2*PI/segments)*d*s*.5];
          face(shadow,[x,h,z],at(n+2),at(n+1),at(n));
        }
      }
    }
    function stroke(x,z,X,Z,r,h=.025) {
      const l=hypot(X-x,Z-z)||1, a=r*(Z-z)/l, b=r*(x-X)/l;
      face(shadow,[x-a,h,z-b],[X-a,h,Z-b],[X+a,h,Z+b],[x+a,h,z+b]);
    }
    soft(3.8,-4.34,1.3,1.35,.027,2);
    if(!lite) soft(3.73,-4.23,.6,1.3);
    soft(5.76,4.47,4.8,2.33);
    for(let j=0;j<26;j++){
      const a=j*PI/13, b=(j+1)*PI/13;
      const at=t=>[5.34+2.47*cos(t)+.62*(3.34+2.47*sin(t)),4.72-.49*(3.34+2.47*sin(t))];
      stroke(...at(a),...at(b),.66);
    }
    for(const x of [24.09,27.91]) {
      soft(x,-7.64,1.1,.8);
      stroke(x,-7.64,x+2.72,-9.64,.155);
    }
    for(const x of [47.4,60.5,73.6]) for(const z of [5.8,18.2]){
      soft(x,z,2,1.26);
      stroke(x,z,x+8.4,z-6.1,.19);
    }
    rect(shadow,55.4,-.34,27,12.4,.018);
    for(const x of [54,67]) soft(x+1,12.3,13,5,.018,2);
    for(const z of [-58,-46,-34,-22]) {
      soft(78.5,z,5.5,4.7);
      rect(shadow,78,z-3.85,4.68,4.33,.019);
    }
    for(const x of [-28.4,-19.6]) for(const z of [-48,-42]){
      soft(x,z,1.65,1.23);
      stroke(x,z,-24+(x+24)*.42+7.2,-45+(z+45)*.72-5.24,.19);
    }
    rect(shadow,-19,-52.5,4.4,4.66,.025);
    for(let j=1;j<=7;j++){
      const h=j*1.52, x=-19.6+.39*h;
      stroke(x,-48-.37*h,x,-42-.506*h,.16);
    }
    // 賽道投影貼著池面與踏面，沿路面曲線取樣。
    const stride=lite?6:3;
    for(let i=0;i<T.n;i+=stride){
      const j=(i+stride)%T.n;
      const at=(b,r)=>{
        const x=T.x[b]-sin(T.th[b])*r, z=-T.y[b]-cos(T.th[b])*r;
        const inPool=x>-16 && x<76 && z<-10 && (x>-12 || z<-18);
        const h=inPool?waterY:x<-30?tread(x):0, dy=T.h[b]+.45-h;
        return [x+.61*dy,h+.031,z-.44*dy];
      };
      face(shadow,at(i,-1.86),at(j,-1.86),at(j,1.86),at(i,1.86));
    }
    for(let i=0;i<5;i++) {
      const x=start-i*run;
      rect(shadow,x,-41,.39,35,i*rise+.019);
    }
    soft(18.42,-18.38,7.6,6.9,waterY+.027,2);
    soft(47.15,-27.72,5.7,7.2,waterY+.027,2);
    for(const [a,b] of [[-11,31],[47,74]]) {
      face(shadow,[a,.026,10.5],[b,.026,10.5],[b+4.5,.026,6],[a+4.5,.026,6]);
    }

    // 校樹的樹冠由多個不規則球面組成，只取遠景原畫裡的枝葉。
    const nearTrees=group();
    const foliage=tex('treeline',{lit:'#122817',cut:true,tint:'#dff2b9'});
    const crown=new T3.SphereGeometry(1,lite?7:9,lite?4:6);
    const leafUV=crown.attributes.uv, leafP=crown.attributes.position;
    for(let i=0;i<leafUV.count;i++){
      const u=leafUV.getX(i),v=leafUV.getY(i);
      // 極點向葉叢中央收攏，單面樹冠頂端不取到透明的天空。
      const tx=.59+.129*sin(PI*2*u);
      const left=.55-.49*(1-v), right=.625+.23*(1-v);
      leafUV.setXY(i,Math.max(left,Math.min(right,tx)),.06+.73*v);
      const s=1+.11*cos(u*6*PI+v*10)*sin(v*PI);
      leafP.setXYZ(i,leafP.getX(i)*s,leafP.getY(i)*s,leafP.getZ(i)*s);
    }
    function tree(x,z,height,base=0){
      const parent=x<0 && z>0?nearTrees:fixed;
      const brown='#805436', h=height;
      rod(brown,.71,[x,base,z],[x+.64,h*.67,z],parent);
      for(let i=0;i<5;i++){
        const a=i*PI*.4+.42, d=h*(.14+rnd()*.16);
        const X=x+cos(a)*d,Z=z+sin(a)*d, Y=h*(.63+rnd()*.18);
        // 保持亂數序列一致，遠方樹冠只留對側兩枝，場內多留一枝。
        const sy=.199+.11*rnd();
        if(lite){
          const sideTree=base<0 && z>-74;
          if(sideTree ? i!==1 && i!==3 : i%2 || (base<0 && i===4)) continue;
        }
        rod(brown,.32,[x+.4,h*.36,z],[X,Y,Z],parent);
        put(crown,'#ffffff',X,Y,Z,h*.318,h*sy,h*.308,a,parent);
      }
      put(crown,'#ffffcd',x+.51,h*.94,z,h*.34,h*.27,h*.32,0,parent);
    }
    for(const [x,z,h] of [[-51,13,17],[-24,17,17],[39,14,19],[79,4,19],
      [-45,-58,23],[-28,-63,17],[64,-3,16]]) {
      box('#af946e',x,.84,z,8.3,1.68,7.6);
      box('#ead3ae',x,1.76,z,8.74,.33,8);
      box('#507a45',x,1.96,z,7.73,.15,7);
      tree(x,z,h,1.9);
      soft(x+.8,z-.79,13,11,.022,2);
      stroke(x,z,x+h*.46,z-h*.34,.76);
    }
    for(const [x,z,h] of [[-62,-37,24],[-63,-17,19],[-2,-76,20],[34,-77,26],[72,-78,22],[89,-28,23]]) tree(x,z,h,-6.5);
    seat(-37,1.9,fixed); seat(-26,5.7,fixed); seat(-38,-49,fixed);
    for(const [x,z] of [[-37,1.9],[-26,5.7],[-38,-49]]) soft(x+1,z-.89,13,5,.019,2);
    // 樹冠投下的疏密葉影。看台上的斑點跟著每階起伏。
    function dapple(x,z,r) {
      for(let j=0;j<54;j++){
        const a=rnd()*2*PI, b=r*Math.sqrt(rnd());
        const X=x+cos(a)*b,Z=z+sin(a)*b;
        for(let n=0;n<9;n++){
          const u=X+(rnd()-.5)*3,v=Z+(rnd()-.5)*3;
          if(u> -16.5 && u<76 && v<-9.4) continue;
          const h=(v<-6&&v>-41&&u>-54?tread(u):0)+.028;
          const w=.21+rnd()*.91, d=.48*w;
          if(lite && (n%3 || w<.42 || (z<-45 && n>0))) continue;
          face(shadow,[u-w,h,v+d],[u+.64*w,h,v+.28*d],[u+w,h,v-d],[u-.39*w,h,v-.67*d]);
        }
      }
    }
    for(const q of [[-20,1,10],[-36,-7,9],[46,2,10],[-43,-27,11],[-28,-49,11],[70,-6,8],[-37,-60,10]]) dapple(...q);

    // 池壁與軌道側裙上一條會滑動的水光，沿原始賽道取樣以免跨過彎道。
    const bounce=!lite && tex('water',{mirror:true,transparent:true,depthWrite:false,
      opacity: 0.32,tint:'#8dd5f6',blending:T3.AdditiveBlending});
    const skinAt=(i,r,level)=>[T.x[i]-sin(T.th[i])*r,T.h[i]-y+level,-T.y[i]-cos(T.th[i])*r];
    if(!lite) for(let i=T.idx[begin*10];i<T.idx[end*10];i+=2){
      for(const r of [-1.761,1.761]){
        face(bounce,skinAt(i,r,-.27),skinAt(i+2,r,-.27),skinAt(i+2,r,.212),skinAt(i,r,.212),
          [T.s[i]/7,0,T.s[i+2]/7,.16],fixed,r>0);
      }
    }
    if(!lite) for(let i=1;i<edges.length;i++){
      const [x,z]=edges[i-1], [X,Z]=edges[i], l=hypot(X-x,Z-z);
      const dx=(z-Z)/l*.022, dz=(X-x)/l*.022;
      wall(bounce,x+dx,z+dz,X+dx,Z+dz,-3,-.255,1,fixed,[0,0,l/9,.41]);
    }
    // 浮箱的止滑上蓋和四周水線。
    const pad=tex('float',{lit:'#0d1a35',tint:'#c1deff'});
    for(let i=0,s=begin;s<=end;s+=2.85,i++){
      const p=pose(s);
      if (p.x<=-15.7 || -p.y>=-10.25) continue;
      for(const sign of [-1,1]){
        const pt=(a,b,h)=>{
          const q=trackAt(p,sign*2.24+b,h);
          return [q[0]+a*cos(p.th),h,q[2]-a*sin(p.th)];
        };
        if(i%4!==3){
          const cap=(a,b)=>pt(a,b,waterY+.697);
          face(pad,cap(-.75,-.45),cap(.75,-.45),cap(.75,.45),cap(-.75,.45),[.001,.833,.166,.999],floats[i%floats.length]);
        }
        for(let j=0;j<6;j++) {
          const [x,,z]=pt(rnd()*2.06-1.03,sign*(.53+rnd()*.25),0);
          const w=.055+rnd()*.21;
          if(!lite || j%3===0) glint(x,z,w,.035);
        }
      }
    }
    // 水濺上岸的散光和積水。
    const wet=!lite && new T3.MeshBasicMaterial({color:lin('#99e7ff'),side:T3.FrontSide,
      transparent:true,opacity: 0.28,depthWrite:false});
    if(!lite) for(const [x,z] of [[2,-4.9],[5.6,-3.24],[25,-6.1],[41.4,-6.9],[-10,-6.5],[9,5.2]]){
      for(let j=0;j<32;j++){
        const X=x+(rnd()-.5)*4.6, Z=z+(rnd()-.5)*2.97, w=rnd()**3*.4+.064,d=w*.78;
        face(wet,[X-w,.037,Z],[X,.037,Z+d],[X+w,.037,Z],[X,.037,Z-d]);
        glint(X-w*.57,Z+.04,.048,.025,.042);
      }
    }

    // 斜坡段橫梁以外側托片接到軌底。
    for(let s=T.hills[0][0]+2.35;s<T.hills[0][1]-.9;s+=2.6) {
      const p=pose(s), m=Math.min(.5,Math.abs(pose(s+.8).h-pose(s-.8).h)*.68);
      if(m<.001) continue;
      for(const side of [-1,1]) {
        box('#7896a9',...trackAt(p,side*1.61,p.h-y-.286-m*.5),.21,m+.06,.16,p.th);
      }
    }
    // 長斜光透過上方枝葉，落在更衣室的牆腳和踏面。
    if(!lite) for(let i=0;i<220;i++) {
      const X=-11+rnd()*42, h=1+7*rnd(), w=.22+rnd()*.89;
      const u=(31.5-X)/width;
      if((u>.1&&u<.34)||(u>.65&&u<.89)) continue;
      const Z=front-.025;
      face(shadow,[X-w,h,Z],[X,h-.24,Z],[X+w,h+.56,Z],[X+.16,h+.58,Z],undefined,rooms,true);
    }
    for(let j=0;j<5;j++) {
      const X=start-j*run+.031, h=rise*j;
      for(let i=0;i<(lite?10:34);i++) {
        const z=-37+rnd()*25,w=.27+rnd()*.91;
        face(shadow,[X,h+.1,z-w],[X,h+.005,z+.3],[X,h+.41,z+w],[X,h+.72,z],undefined,fixed,true);
      }
    }
    for(let i=0;i<(lite?52:104);i++){
      const x=rnd()*14-2, z=(rnd()<.5?-1:1)*(2.05+rnd()*4.3);
      const w=rnd()*.57+.15,d=.51*w;
      face(shadow,[x-w,.02,z],[x,.02,z+d],[x+w,.02,z-d],[x-.29*w,.02,z-.86*d]);
    }

    // 池畔救生圈斜放在可移動的雙腳架上。
    for(const r of [-1,1]){
      const x=5.34+r*1.59;
      rod(steel,.115,[x,.14,6.19],[x,4.88,4.98]);
      rod(steel,.12,[x,.14,3.91],[x,2.46,5.48]);
      box(dark,x,.098,5.04,.41,.19,2.72);
      soft(x,5.04,.87,3.4,.034,2);
    }
    rod(steel,.126,[3.75,4.86,4.98],[6.93,4.86,4.98]);
    // 前方兩座花台的低灌木在空拍收起大樹時仍保留。
    for(const x of [-51,-24]){
      const z=x===-51?13:17;
      for(const r of [-1,1]) put(crown,'#bbdb7e',x+r*1.76,2.37,z,2.07,1.49,3.26,.14*r);
    }
    finish();
    return (t, cam) => {
      const {x:cx,y:cy,z:cz} = cam.position;
      for (const [o,x,z,dx,dz] of rim)
        o.visible = cy > 24 || (cz-z)*dx-(cx-x)*dz > 1;

      rooms.visible = cz<front-1;
      shade.visible = cy>30 || cz<5.3 || cx<43;
      guard.visible = cy>19 || hypot(cx+24,cz+45)>5;
      inside.visible = !rooms.visible && cy>9;
      nearTrees.visible=cy<8 || cz<10 || cx>-16 || cy>42;
      if(lite) return;
      if(water.map) water.map.offset.set(.014*t,.009*t);
      floats.forEach((o,i)=>{o.position.y=.075*sin(t*1.95+i*2*PI/floats.length);});
      glitter.position.set(.13*sin(t*1.3),0,.1*cos(t));
      shine.opacity=.91+.09*sin(t*3);
      ring.position.y=waterY+.25+.088*sin(1.76*t);
      ring.rotation.x=-PI/2+.046*cos(1.6*t);
      board.position.y=waterY+.32+.06*cos(t*1.67);
      board.rotation.z=.055*sin(t*1.48);
      if (bounce.map) bounce.map.offset.set(.039*t,.033*t);
      bounce.opacity=.22+.065*sin(t*2.3);
    };
  };
})();
