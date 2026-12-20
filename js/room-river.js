/* 河堤公園盃。x 沿起跑直線，+z 朝河；高度以賽道路面為零。 */
(function () {
  CIRCUIT.ROOMS.river = (sc, T, y, env) => {
    const lite = !!window.LITE;
    T = T.raw || T;
    const k = CIRCUIT.tools(sc, 'river'), { T3, tex, lin } = k;
    const { sin, cos, PI, hypot, abs, min, max } = Math, tau = 2 * PI;
    const rand = SIM.rng(4107), range = (a, b) => a + (b - a) * rand();
    const smooth = t => (t = max(0, min(1, t)), t * t * (3 - 2 * t));
    const V = (x, h, z) => new T3.Vector3(x, h, z);
    const basic = opt => new T3.MeshBasicMaterial({ side: T3.FrontSide, vertexColors: true, ...opt });
    const solid = new T3.MeshLambertMaterial({ side: T3.FrontSide, vertexColors: true });
    const colour = basic({side:T3.DoubleSide}), group = new T3.Group(), updates = [];
    sc.add(group);
    // 同一材質的曲面、條帶和小零件直接寫入同一份緩衝區。
    const bins = new Map(), textured = new Set();
    function texture(name, options) {
      const mat = tex(name, options);
      textured.add(mat);
      return mat;
    }
    function batch(mat, parent = group, shadow = false, order = 1) {
      const key = mat.uuid + parent.uuid + shadow + '/' + order;
      if (!bins.has(key)) bins.set(key, { mat, parent, shadow, order, p: [], uv: textured.has(mat) ? [] : null, c: [], idx: [] });
      return bins.get(key);
    }
    // 雙面批次只放花、落葉、橋面薄板等兩側都可見的面。
    const plain = batch(solid), thin = batch(new T3.MeshLambertMaterial({side:T3.DoubleSide,vertexColors:true}));
    const ink = batch(basic()), petals = batch(colour), near = batch(solid, group, true);
    const detail = lite ? plain : near;
    // 依幾何類型排遠近。賽道使用原本的 0，最後才填滿遠景和天空。
    const layer = (mat, order) => batch(mat, group, false, order);
    const front = (n, opt) => texture(n, { ...opt, side:T3.FrontSide });
    function vertex(b, p, u, v, c) {
      const i = b.p.length / 3;
      b.p.push(...p);
      if (b.uv) b.uv.push(u, v);
      if (b.mat.vertexColors) b.c.push(c.r, c.g, c.b);
      return i;
    }
    function quad(b, a, d, e, f, c, u = 0, v = 0, U = 1, W = 1) {
      const i = vertex(b, a, u, v, c);
      vertex(b, d, U, v, c); vertex(b, e, U, W, c); vertex(b, f, u, W, c);
      b.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    // 翻索引而不改 UV。從上方看的地面與貼花，其外積的 y 分量應為正。
    function upQuad(b, ...args) {
      quad(b, ...args);
      for (let i=b.idx.length-6; i<b.idx.length; i+=3) {
        const a=b.idx[i]*3, d=b.idx[i+1]*3, e=b.idx[i+2]*3, p=b.p;
        if ((p[d+2]-p[a+2])*(p[e]-p[a]) < (p[d]-p[a])*(p[e+2]-p[a+2]))
          [b.idx[i+1], b.idx[i+2]] = [b.idx[i+2], b.idx[i+1]];
      }
    }
    function strip(b, left, right, z, h, Z, H, scale, v = 0, w = hypot(Z - z, H - h) / scale) {
      upQuad(b, [left,h,z], [right,h,z], [right,H,Z], [left,H,Z], null, left / scale, v, right / scale, w);
    }
    function finish() {
      for (const b of bins.values()) {
        const {mat,parent,shadow,order,p,uv,c,idx} = b;
        if (!p.length) continue;
        const g = new T3.BufferGeometry();
        for (const [key, data, n] of [['position',p,3], ['uv',uv,2], ['color',c,3]])
          if (data && data.length) g.setAttribute(key, new T3.Float32BufferAttribute(data, n));
        g.setIndex(idx); if (!mat.isMeshBasicMaterial) g.computeVertexNormals();
        const o = new T3.Mesh(g, mat);
        o.renderOrder = order;
        o.castShadow = shadow; o.receiveShadow = !mat.isMeshBasicMaterial;
        parent.add(o);
      }
      bins.clear();
    }
    const tile = (n, tint, extra) => front(n, { lit: '#16101a', tint, mirror: true, ...extra });
    const { ground, lane, sun, fill } = env;
    sc.fog = new T3.Fog(lin('#ffc89e'), 23, 152);
    sc.background = lin('#ffa56d');
    const sunDistance=max(13,sun.position.distanceTo(sun.target.position));
    sun.position.copy(sun.target.position).addScaledVector(V(10,5,7).normalize(),sunDistance);
    sun.color.copy(lin('#ffce87')); sun.intensity = 1.53;
    fill.position.copy(fill.target.position).add(V(-6, 4, -8));
    fill.color.copy(lin('#bed5ff')); fill.intensity = .32;
    const sky = layer(front('sky', { fog: false, mirror: true }), 100);
    const far = layer(front('far', { cut: true, fog: false, tint: '#eec3ab', mirror: true }), 99);
    function horizon(b, r, lo, hi, repeat, vMax=1) {
      const pt = (a, h) => [env.x + r * cos(a), h, env.z + r * sin(a)];
      for (let j = 0; j < 72; j++) {
        const a = tau * j / 72, d = tau * (j + 1) / 72;
        quad(b, pt(a,lo), pt(d,lo), pt(d,hi), pt(a,hi), null, j*repeat/72, 0, (j+1)*repeat/72, vMax);
      }
    }
    horizon(sky, 292, -22, 234, 4);
    horizon(far, 182, -12, -12+43*.81, 8, .81);
    const floorSize = ground.geometry.parameters || {};
    ground.scale.set(520/(floorSize.width||200),270/(floorSize.height||200),1);
    ground.position.set(env.x, y, 6 - 135);
    ground.material = tile('bank', '#e5bd75', { repeat: [40, 21] });
    ground.receiveShadow = true; ground.renderOrder = 40;
    const grass = layer(tile('bank', '#e5bd75'), 39);
    const water = front('water', { mirror: true, tint: '#9f889e', fog: true });
    strip(layer(water, 70), -230, 280, 14, -4, 188, -4, 47, 0, 7);
    // 步道正下方的草皮不可見，僅保留兩端露出的部分。
    for (const [a,b] of [[-230,-175],[218,280]]) strip(grass,a,b,6,y,7,y,13);
    strip(batch(tile('wall', '#d2ad8b')), -230, 280, 14, -2.86, 14+.5*1.14/1.44, -4, 15, .12, .12+.27*1.14/1.44);
    // 外部提供的賽道包含朝向不同的開放條帶，保留原來的雙面設定。
    const stone = tex('stone', {lit:'#16101a',tint:'#efd7d0',mirror:true,repeat:[.45,.45]});
    lane.traverse(o => {
      if (!o.isMesh || !o.geometry.attributes.uv || !o.material.color) return;
      const c = o.material.color;
      if (c.b > c.r * 1.4) o.material = stone;
      else if (c.r>.94 && c.g>.94 && c.b>.94) o.material.color.copy(lin('#dcb898'));
    });

    // 草坡中段沿實際路面取樣，兩翼緩緩收回草坪。
    const top = SIM.pose(T, 1, 113), ridge = T.x[T.idx[1130]];
    function height(x, z) {
      const s = 113 - top.y - z;
      if (s < 94 || s > 130) return y;
      const dx = abs(x-ridge);
      const slope = abs(SIM.pose(T,1,s+1).h-SIM.pose(T,1,s-1).h)/2;
      return y + SIM.pose(T,1,s).h * smooth((14-dx)/11.8)
        - max(0, slope * 2.18 - .24) * smooth((2.03-dx)/.85);
    }
    // 草坡中間貼合賽道，兩翼曲率小，橫向採樣可拉開。
    const step = lite ? 2 : 1;
    const columns=[];
    for(let i=0;i<=56;i++) {
      const dx=abs(i-28);
      if(dx<=6 ? i%step===0 : i%(lite?4:2)===0) columns.push(i);
    }
    const rowWidth=columns.length;
    for (let j = 0; j <= 48; j+=step) {
      const z = -13 - j * .8;
      for (const i of columns) {
        const x = ridge + i/2 - 14;
        const a = vertex(grass, [x,height(x,z)+.008,z], (x-env.x)/13+20, (6-z)/13);
        if (i && j) grass.idx.push(a-rowWidth-1,a-rowWidth,a, a-rowWidth-1,a,a-1);
      }
    }
    const gravel = layer(tile('gravel', '#ffd8a4'), 38);
    for (let i = 0; i < 54; i++) {
      const row = x => [x, y+.024, -45 + sin(x*.35)*1.2 + sin(x*.14)];
      const l = row(i-10), r = row(i-9);
      const point = (p,s) => [p[0],p[1],p[2]+s*7];
      quad(gravel,point(l,1),point(r,1),point(r,-1),point(l,-1),null,l[0]/10,0,r[0]/10,1.4);
    }
    updates.push((t, cam) => {
      const lift = max(0, cam.position.y - 8);
      sc.fog.near = 28 + lift;
      sc.fog.far = 181 + lift * 1.7;
    });
    // 路基只露出石板底下的窄側緣。
    for (const side of [-1,1]) {
      const pt = (j,h) => [ridge+side*1.73, SIM.pose(T,1,94+j*.5).h+h, -top.y+19-j*.5];
      for (let j=0;j<72;j+=step) {
        const a=side>0?j:j+step, b=side>0?j+step:j;
        quad(plain,pt(a,-.74),pt(b,-.74),pt(b,-.26),pt(a,-.26),lin('#836b64'));
      }
    }
    // 用圓周截面連接兩點，可做錐形樹枝、鑄鐵、橋樑桁架。
    function rod(b, a, d, r, R, col, n = 7, caps = false) {
      const axis = V(...d).sub(V(...a)).normalize();
      const u = V(0,1,0);
      if (abs(axis.y) > .97) u.set(1,0,0);
      u.cross(axis).normalize();
      const v = axis.clone().cross(u), first = b.p.length/3;
      for (let i=0;i<=n;i++) {
        const t = tau*i/n, offset = u.clone().multiplyScalar(cos(t)).addScaledVector(v,sin(t));
        const j = vertex(b,V(...a).addScaledVector(offset,r).toArray(),i/n,0,col);
        vertex(b,V(...d).addScaledVector(offset,R).toArray(),i/n,1,col);
        if (i) b.idx.push(j-2,j,j+1,j-2,j+1,j-1);
        if (caps && i>1 && i<n) b.idx.push(first,j,j-2,first+1,j-1,j+1);
      }
    }
    function box(b, x, h, z, w, l, d, col, house=false) {
      const p = Array.from({length:8}, (_,i) =>
        [x + (i&1 ? w : -w)/2, h + (i&2 ? l : -l)/2, z + (i&4 ? d : -d)/2]);
      // 對岸房身的背牆、屋頂下方和水面下的底面皆不外露。
      const faces=[[0,2,3,1],[0,4,6,2],[1,3,7,5]];
      if (!house) {
        faces.push([4,5,7,6],[2,6,7,3]);
        if (p[0][1] > (z>14 ? -4 : z>7 ? -2.86 : y)) faces.push([4,0,1,5]);
      }
      for (const face of faces) quad(b,...face.map(i=>p[i]),col);
    }
    // 堤頂散步道、沿河的石砌護坡與下層親水平臺。
    const paving = batch(tile('path','#dbbaa1')), masonry = batch(tile('wall','#d5c4ad'));
    strip(paving,-175,218,4.5,y+.025,7,y+.025,12);
    for (let x=-165; x<210; x+=5) {
      const u = (x/5)%2 ? .35 : .015;
      upQuad(masonry,[x,y,7],[x+5,y,7],[x+5,-2.86,11],[x,-2.86,11],null,u,.97,.365-u,.055);
    }
    strip(paving,-165,210,11,-2.86,14,-2.86,10);
    const metal = lin('#424442'), coping = lin('#c8ad8d');
    for (let x=-57;x<=134;x+=3.6) {
      const steps = abs(x-11.4)<.1 || abs(x-65.4)<.1;
      if (steps) {
        for (let j=0;j<9;j++) box(plain,x+1.8,y-.145-j*.284,7.2+j*.45,3.65,.32,.51,coping);
        continue;
      }
      if (lite && (x<-32 || x>102)) continue;
      box(plain,x+1.8,y+.075,6.95,3.61,.18,.43,coping);
      rod(plain,[x,y,6.91],[x,y+1.5,6.91],.085,.07,metal,lite?3:6,true);
      for (const h of [.64,1.42]) rod(plain,[x,y+h,6.91],[x+3.6,y+h,6.91],.057,.057,metal,lite?3:5);
    }
    // 鐵橋的車道、橋墩、兩排拱肋和斜撐。
    const truss = layer(new T3.MeshLambertMaterial({side:T3.FrontSide,vertexColors:true,fog:false,emissive:lin('#492a2d')}), 50);
    const red = lin('#ca512d'), edge = lin('#ff9846'), pier = lin('#d6bf9f');
    const bridge = (x,h,z) => [x,h,66+.32*x+z];
    for (let i=-3; i<=4; i++) {
      const x = i*32;
      const [px,,pz] = bridge(x,0,0);
      box(plain,px,-.95,pz,2.5,6.4,6,pier);
      box(plain,px,1.94,pz,3.35,.78,7,red);
      for (const side of [-2.7,2.7]) {
        const arch = j => bridge(x+2*j,3+7.6*sin(PI*j/16),side);
        rod(truss,bridge(x,2.62,side),bridge(x+32,2.62,side),.49,.49,red,5);
        const span=lite?2:1;
        for (let j=0;j<16;j+=span) {
          const a = arch(j), d = arch(j+span), foot = bridge(x+2*j,2.9,side);
          rod(truss,a,d,.34,.34,red,lite?3:5);
          if(lite && side>0) continue;
          if (j) rod(truss,foot,a,.108,.108,red,lite?3:4);
          if ((j/span)%2) rod(truss,foot,arch(j<8?j+span:j-span),.09,.09,edge,lite?3:4);
        }
      }
      quad(thin,bridge(x,2.7,-2.7),bridge(x+32,2.7,-2.7),bridge(x+32,2.7,2.7),bridge(x,2.7,2.7),metal);
    }
    // 兩側張開的鑄鐵腳，內側圓弧托架全部避開車道。
    const bench = SIM.pose(T, 1, T.def.bench), bx = bench.x, bz = -bench.y;
    const iron = lin('#30383c'), brass = lin('#c28a4d'), foot = lin('#776d66');
    const boards = batch(tile('bark','#ffcc88',{vertexColors:true,lit:'#5a2f13'}), group, true);
    for (let j=-3;j<=3;j++) {
      const x = bx + .69*j, w = .608;
      const start = boards.uv.length;
      box(boards,x,3.79,bz,w,.28,11.4,lin(['#f6d694','#fff4ca','#ddbc91'][Math.abs(j)%3]));
      for (let i=start;i<boards.uv.length;i+=2) {
        boards.uv[i] = boards.uv[i]*.12 + .12*(j+3);
        boards.uv[i+1] = boards.uv[i+1]*.83 + .02*(j+3);
      }
      for (const side of [-1,1]) {
        const z = bz+4.41*side;
        rod(detail,[x,3.92,z],[x,3.99,z],.075,.065,iron,lite?5:7,true);
        if(!lite) rod(near,[x,3.988,z],[x,4,z],.044,.044,brass,6,true);
      }
    }
    for (const side of [-1,1]) {
      const z = bz+4.41*side;
      box(near,bx,3.46,z,4.58,.38,.38,iron);
      box(near,bx,3.49,z,4.61,.085,.41,brass);
      for (const face of [-1,1]) {
        const x = bx+face*1.68;
        box(near,x,y+.13,z,1.12,.32,1.16,foot);
        box(near,x,y+.36,z,.82,.18,.89,iron);
        const leg = (h,o) => [x+face*o,h,z+side*o];
        const sections = [[y+.42,.07,.36],[.36,.04,.265],[2.26,-.19,.21],[2.89,-.21,.27],[3.31,-.08,.44]];
        for (let i=1;i<sections.length;i++) {
          const a = sections[i-1], b = sections[i];
          rod(near,leg(...a),leg(...b),a[2],b[2],iron,8);
        }
        for (let i=0;i<6;i++) {
          const p = n=>[x-face*(.17+1.1*(1-cos(n*PI/12))),2.03+1.26*sin(n*PI/12),z];
          rod(near,p(i),p(i+1),.106,.106,iron,6);
        }
        for (const h of [.25,2.96,3.45]) rod(near,[x,h,z],[x+.36*face,h,z],.1,.074,brass,6,true);
      }
    }
    for (const side of [-1,1]) box(near,bx+side*1.71,3.46,bz,.27,.34,9.57,iron);
    for (let i=0;i<2;i++) for(let j=0;j<14;j++)
      upQuad(ink,[i*.22,.013,-1.54+j*.22],[(i+1)*.22,.013,-1.54+j*.22],[(i+1)*.22,.013,-1.32+j*.22],[i*.22,.013,-1.32+j*.22],lin((i+j)%2?'#ffefd6':'#302d36'));
    // 接觸影落在碎石或草皮表面，省力模式只保留外圈。
    const shade = batch(basic({ transparent:true, depthWrite:false, opacity:lite ? .28 : .26 }));
    function patch(b,x,h,z,rx,rz,c,angle=0,n=12) {
      const first = b.p.length/3;
      for (let i=0;i<n;i++) {
        const dx = rx*cos(tau*i/n), dz = rz*sin(tau*i/n);
        vertex(b,[x+dx*cos(angle)-dz*sin(angle),h,z+dx*sin(angle)+dz*cos(angle)],0,0,c);
        if(i>1) b.idx.push(first,first+i,first+i-1);
      }
    }
    const dark = lin('#251637');
    function shadow(x,z,w,d,h=y+.042) {
      patch(shade,x-.22*w,h,z-.16*d,w,d,dark,0,lite?8:12);
      if(!lite) patch(shade,x-.07*w,h+.003,z-.04*d,w*.65,d*.71,dark);
    }
    quad(gravel,[20,y+.03,4.48],[31,y+.03,4.48],[32,y+.03,-6.3],[22,y+.03,-6.8],null,0,0,1,1);
    for (const s of [-1,1]) for (const j of [-1,1]) shadow(bx+1.68*s,bz+4.41*j,1.12,.86);
    for (let j=-3;j<=3;j++) {
      const x=bx+.69*j-3.15;
      for(const [z,Z,h] of [[-8,-1.78,y+.05],[1.78,2.6,y+.05],[-1.56,1.56,.021]])
        upQuad(shade,[x+z*.12,h,z],[x+z*.12+.55,h,z],[x+Z*.12+.55,h,Z],[x+Z*.12,h,Z],dark);
    }
    // 樹幹和根部有實體截面，枝冠使用相互錯開的樹梢，留出樹下視線。
    const trunks=new T3.Group(); sc.add(trunks);
    const bark = batch(tile('bark','#966b48'),trunks,false,3), leaves = texture('tree',{cut:true,vertexColors:true});
    const forest = new T3.Group(); sc.add(forest);
    const outer = batch(leaves,forest,false,45), crowns=[];
    const canopy = new T3.Group();
    if (lite) sc.add(canopy);
    const shared = lite && batch(leaves,canopy,false,6);
    function foliage(b,x,h,z,w,d,a,low,c) {
      const point=(u,v)=>[x+(u-.5)*cos(a)*w-sin(a)*d*.36*v,h+d*v,
        z+(u-.5)*sin(a)*w+cos(a)*d*.36*v];
      // 沿去背圖的透明角落收窄輪廓，保持原有的平面與 UV 映射。
      const band=(l,r,f,L,R,F)=>{
        const i=vertex(b,point(l,f),l,low+(1-low)*f,c);
        vertex(b,point(r,f),r,low+(1-low)*f,c);
        vertex(b,point(R,F),R,low+(1-low)*F,c);
        vertex(b,point(L,F),L,low+(1-low)*F,c);
        b.idx.push(i,i+1,i+2,i,i+2,i+3);
      };
      if(lite && low!==.245) {
        quad(b,point(0,0),point(1,0),point(1,1),point(0,1),c,0,low,1,1);
        return;
      }
      if(low===.245) {
        // 避開樹冠中央的樹幹，兩側仍留著下垂的枝葉。
        for(const [l,r,f] of [[0,.38,0],[.38,.62,.25],[.62,1,0]])
          band(l,r,f,l,r,.56);
      } else {
        if(low===0) band(.33,.64,0,.33,.64,.185);
        band(0,1,low===0?.185:0,0,1,.56);
      }
      band(0,1,.56,.076,.956,(.793-low)/(1-low));
      band(.076,.956,(.793-low)/(1-low),.27,.74,1);
    }
    const treeSites=[];
    function tree(x,z,size,close=false) {
      if(close) treeSites.push([x,z,size/16]);
      const crown = close && !lite ? new T3.Group() : null;
      if(crown) sc.add(crown);
      const b = close ? shared || batch(leaves,crown,false,6) : outer;
      const start=b.idx.length;
      const s=size/16, p=(a,h,d)=>[x+a*s,y+h*s,z+d*s], lean=range(-1,1);
      rod(bark,p(0,-.08,0),p(.23,2.1,.08),1.13*s,.69*s,null,lite?6:9);
      rod(bark,p(.23,2,.08),p(lean,8,.4),.7*s,.46*s,null,lite?5:8);
      const branches = close ? (lite?4:5) : (lite?2:3);
      for (let j=0;j<branches;j++) {
        const a=j*2.4+x, dx=cos(a), dz=sin(a);
        rod(bark,p(.15,1.4,0),p(dx*1.98,0,dz*1.98),.44*s,.105*s,null,lite?3:close?5:4);
        const fork=p(dx*2.68,7.6+j*.42,dz*2.68);
        rod(bark,p(lean*.6,4.6+j*.47,.2),fork,.46*s,.28*s,null,lite?4:close?6:4);
        if(!lite || close) rod(bark,fork,p(dx*5,10+j*.66,dz*5),.29*s,.09*s,null,lite?3:close?5:4);
      }
      if(!lite || close) shadow(x,z,2.62*s,1.96*s);
      for(let j=0;j<5;j++) {
        const a=j*1.93+x;
        const w=range(13,17)*s, h=range(8.7,11)*s;
        if(lite && (j===1 || j===3 || (!close && j===2))) continue;
        foliage(b,x+cos(a)*2.65*s,y+s*(6.3+j*.56),z+sin(a)*2.65*s,
          w,h,a+1.28,.245,lin(['#c68e5d','#b2a775','#ffda83','#ffe99c','#fff2a6'][j]));
      }
      if(close) crowns.push({crown,x,z,start,end:b.idx.length});
    }
    for (const [x,z,s] of [[-4,-7,15],[11,-10,17],[32,-15,16],[51,-12,16],[56,-19,14],
      [5,-24,15],[16,-19,14],[26,-22,16],[40,-15,14],[61,-48,10],[-2,-33,13],
      [-21,-15,18],[-20,-34,16],[10,-65,15],[27,-65,14],[85,-13,15],[83,-44,15]])
      tree(x,z,s,true);
    for(let i=0;i<13;i++) tree(-38+i*12,range(-87,-70),i===9?9:range(14,22));
    for(let i=0;i<7;i++) for(const x of [-39,96]) tree(x+range(-5,5),-i*12-4,range(15,23));
    for(let i=0;i<64;i++) {
      const x = range(-102,144), z = range(-135,-94);
      if(abs(x-69)<16) continue;
      const w=range(25,52), h=range(14,24), a=range(-.55,.55);
      if(!lite || i%2===0) foliage(outer,x,y-.75,z,w,h,a,0,lin('#d6b477'));
    }
    for (const side of [-1,1]) for(let i=0;i<31;i++) {
      const x=28+side*range(89,126), z=range(-112,-2), w=range(25,46), h=range(14,25), a=1.57+range(-.4,.4);
      if(!lite || i%2===0) foliage(outer,x,y-.6,z,w,h,a,0,lin('#d2bb83'));
    }
    
    // 省力模式的近樹合成一批。只有鏡頭進出樹冠時才重排可見的索引。
    let hiddenMask=0, fullIndex;
    updates.push((t,cam)=>{
      const p=cam.position, over=smooth((p.y-20)/46), f=1-.28*over;
      forest.scale.y=trunks.scale.y=canopy.scale.y=1-.3*over;
      let mask=0;
      for(let i=0;i<crowns.length;i++) {
        const {crown,x,z}=crowns[i], d2=(p.x-x)**2+(p.z-z)**2;
        const hide=p.y>=6 && p.y<=29 && d2<=64;
        if(lite) { if(hide) mask|=1<<i; continue; }
        crown.scale.set(f,1-.3*over,f); crown.position.set(x*(1-f),0,z*(1-f));
        crown.visible=!hide;
        crown.children[0].renderOrder=6+min(30,d2*.003);
      }
      if(lite && mask!==hiddenMask) {
        const g=canopy.children[0].geometry, index=g.index;
        if(!fullIndex) fullIndex=index.array.slice();
        let count=0;
        crowns.forEach(({start,end},i)=>{
          if(mask & (1<<i)) return;
          index.array.set(fullIndex.subarray(start,end),count);
          count+=end-start;
        });
        g.setDrawRange(0,count); index.needsUpdate=true; hiddenMask=mask;
      }
    });
    // 不把草種進內彎。以附近路線樣點篩選草根，另留葉尖搖動的餘量。
    const cells = new Map(), cell = (a,b) => a*1000+b;
    for(let i=0;i<T.n;i+=2) {
      const a=Math.floor(T.x[i]/5), b=Math.floor(-T.y[i]/5);
      for(let u=a-1;u<=a+1;u++) for(let v=b-1;v<=b+1;v++) {
        const key=cell(u,v);
        if(!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(i);
      }
    }
    function clearance(x,z) {
      let d=100;
      for(const i of cells.get(cell(Math.floor(x/5),Math.floor(z/5)))||[])
        d=min(d,(x-T.x[i])**2+(z+T.y[i])**2);
      return Math.sqrt(d);
    }
    const bush = layer(texture('bush',{cut:true,vertexColors:true}), 4);
    let tuftIndex=0;
    function tuft(x,z,w,h,a) {
      const dx=cos(a)*w/2, dz=sin(a)*w/2;
      for(let i=-1;i<1.05;i+=.2) if(clearance(x+i*dx,z+i*dz)<2.06) return;
      const c=lin(rand()<.5?'#ffea97':'#e2cd74');
      if(lite && clearance(x,z)>5.4 && ++tuftIndex%2!==0) return;
      const l=height(x-dx,z-dz)-.09, r=height(x+dx,z+dz)-.09;
      const point=(u,v)=>[x+(2*u-1)*dx,l+(r-l)*u+h*v,z+(2*u-1)*dz];
      // 草尖上方與兩側全透明，裁掉後不必做紋理取樣或 alpha test。
      const j=bush.p.length/3;
      for(const [u,v] of [[0,0],[1,0],[1,.60],[.79,.71],[.74,.96],[.21,.96],[0,.56]])
        vertex(bush,point(u,v),u,v,c);
      for(let i=1;i<6;i++) bush.idx.push(j,j+i,j+i+1);
    }
    for(let i=0;i<8;i++) for(const side of [-1,1]) {
      const z=-16-i*4.25;
      for(const d of [3.42,5.21,7.65,10.8])
        tuft(ridge+side*d,z,range(5,7),range(1.6,3.09),PI/2+range(-.18,.18));
    }
    for(let x=-18;x<92;x+=4.4) {
      if(x<20||x>29) tuft(x,3.66,range(5,6.7),range(1.1,2.2),range(-.17,.17));
      if(x<17) tuft(x,-4.38,6,range(1.4,2.45),range(-.23,.23));
    }
    for(let i=0;i<280;i++) {
      const x=range(-46,102), z=range(-82,-4);
      if(clearance(x,z)<5.4 || (x>-11&&x<44&&abs(z+45)<8)) continue;
      tuft(x,z,7.4,range(1.6,3),range(0,PI));
    }
    // 一叢由幾片彎折的葉片組成。只動共用模型的葉尖，根部不移動。
    const clumps = [[],[],[]];
    function plant(x,z,h,w) {
      if(clearance(x,z)<2.12+w*.52) return;
      clumps[Math.floor(rand()*3)].push([x,height(x,z)-.043,z,h,w,range(0,tau)]);
    }
    for(let j=0;j<325;j++) {
      const z=range(-50,-14), side=j%2?1:-1;
      plant(ridge+side*range(2.46,4.64),z,range(1.12,2.34),range(.53,1.08));
    }
    for(let j=0;j<690;j++) {
      const i=Math.floor(rand()*T.n), a=T.th[i], d=(rand()<.5?1:-1)*range(2.35,4.45);
      const x=T.x[i]+sin(a)*d, z=-T.y[i]+cos(a)*d;
      if ((x>-9&&x<43&&abs(z+45)<6.6)||z>4.4||(x>21&&x<31&&abs(z)<6)) continue;
      plant(x,z,range(.43,1.37),range(.38,.9));
    }
    // 即使省略物件，也按原順序取樣，避免後面的燈、樹及落葉被重新洗牌。
    const kept=[];
    clumps.forEach((items,index)=>{
      const pos=[], colors=[], idx=[];
      for(let i=0;i<6;i++) {
        const a=tau*i/6, dx=cos(a), dz=sin(a), h=range(.6,1.13), w=range(.033,.071), j=pos.length/3;
        if(lite && i%3===2) continue;
        for(const [s,t,f,c] of [[-.85,0,.1,'#3f5d20'],[.85,0,.13,'#5b7016'],
          [-1,.54,.21,'#a5b933'],[1,.54,.22,'#cfcc35'],[0,1,.61,'#fff3a4']]) {
          pos.push(f*dx-s*w*dz,h*t,f*dz+s*w*dx);
          colors.push(...lin(c).toArray());
        }
        idx.push(j,j+1,j+2,j+2,j+1,j+3,j+2,j+3,j+4);
      }
      items.forEach((item,i)=>{
        const tint=lin(['#ffeda7','#a6c26e','#eaec89'][Math.floor(rand()*3)]);
        if(!lite || clearance(item[0],item[2])<3.15 || i%3===0) kept.push([...item,tint]);
      });
      if(lite && index!==2) return;
      const geo=new T3.BufferGeometry(), p=new T3.Float32BufferAttribute(pos,3);
      geo.setAttribute('position',p); geo.setAttribute('color',new T3.Float32BufferAttribute(colors,3));
      geo.setIndex(idx);
      const o=new T3.InstancedMesh(geo,colour,kept.length), tmp=new T3.Object3D();
      kept.forEach(([x,h,z,l,w,a,tint],i)=>{
        tmp.position.set(x,h,z); tmp.rotation.y=a; tmp.scale.set(w,l,w); tmp.updateMatrix();
        o.setMatrixAt(i,tmp.matrix); o.setColorAt(i,tint);
      });
      kept.length=0; o.renderOrder=2; sc.add(o);
      if(!lite) updates.push(t=>{
        const wind=.117*sin(t*2.4+index*1.9)+.047*sin(t*4+index);
        for(let i=0;i<p.count;i++) p.setZ(i,pos[i*3+2]+wind*pos[i*3+1]**2);
        p.needsUpdate=true;
      });
    });
    // 六角玻璃燈罩，錐頂、腰環、角柱和帶腳座的燈桿。
    const lanterns=[];
    const glow=lin('#ffbd50'), light=lin('#fffbd1');
    function lamp(x,z,H) {
      const pt=(h,dx=0,dz=0)=>[x+dx,y+h,z+dz], top=H-2.18;
      const post=(a,d,r,R,c,b=plain,n=8)=>rod(b,pt(a),pt(d),r,R,c,lite?min(n,5):n,true);
      box(plain,x,y+.13,z,1.3,.3,1.3,foot);
      post(.27,.51,.69,.54,iron);
      if(lite) post(.49,2.29,.46,.29,metal);
      else { post(.49,2,.46,.34,metal); post(2,2.29,.44,.29,iron); }
      post(2.25,top,.225,.142,iron);
      if(!lite) for(const h of [.53,2.27,top-.39]) post(h,h+.09,h<3?.45:.265,h<3?.44:.255,brass);
      post(top-.25,top+.1,.2,.79,iron,plain,6);
      post(top+.09,top+1.37,.701,.92,light,ink,6);
      for(let i=0;i<6;i++) {
        const a=i*tau/6;
        rod(plain,pt(top,.72*sin(a),.72*cos(a)),pt(top+1.42,.95*sin(a),.95*cos(a)),.049,.057,iron,4);
      }
      if(!lite) post(top+.66,top+.714,.831,.834,brass,plain,6);
      post(top+1.35,top+1.46,1.088,1.05,brass,plain,6);
      post(top+1.45,top+2.03,1.1,.155,iron,plain,6);
      if(!lite) post(top+2,top+2.39,.172,.045,brass,plain,6);
      shadow(x,z,1.45,1.02);
      if(!lite) lanterns.push(pt(top+.74));
    }
    for(const p of [[-5,-15,10],[5,-4.3,9.8],[35,-7.6,9],[60,-8.6,11],
      [39,-50,10],[17,-49.6,8.1],[-6,-35.7,10],[46,-27,10],[63,-58,10],[-18,-29,11]]) lamp(...p);
    // 十盞燈共用一個朝鏡頭的漸層圓盤。把兩圈加色的和寫進頂點色。
    if(!lite) {
      const haloMat=basic({transparent:true,depthWrite:false,blending:T3.AdditiveBlending,opacity:.46,fog:false});
      const disk={mat:haloMat,p:[],c:[],idx:[]};
      glowDisk(disk,3.55,glow,20,1.92,light);
      const geo=new T3.BufferGeometry();
      geo.setAttribute('position',new T3.Float32BufferAttribute(disk.p,3));
      geo.setAttribute('color',new T3.Float32BufferAttribute(disk.c,3));
      geo.setIndex(disk.idx);
      const halos=new T3.InstancedMesh(geo,haloMat,lanterns.length), tmp=new T3.Object3D();
      sc.add(halos);
      updates.push((t,cam)=>{
        halos.visible=cam.position.y<28;
        if(!halos.visible) return;
        tmp.quaternion.copy(cam.quaternion);
        lanterns.forEach((p,i)=>{
          tmp.position.set(...p); tmp.updateMatrix(); halos.setMatrixAt(i,tmp.matrix);
        });
        halos.instanceMatrix.needsUpdate=true;
      });
    }
    // 以手繪鴿子的側面座標定位橫截面，兩面共用羽紋。胸頸、翼、尾各有厚度。
    const plumage = batch(front('pigeon',{cut:true,lit:'#2a2230',tint:'#fffaff'}),group,!lite);
    function pigeon(x,z,scale,a) {
      const p=(u,v,d=0)=>[x+scale*((u-121)*sin(a)+d*cos(a)),y+.04+scale*(252-v),
        z+scale*((u-121)*cos(a)-d*sin(a))];
      function loft(rows,offset,n=14) {
        if(lite) n=n===14?8:6;
        const start=plumage.p.length/3;
        for(const [v,l,r,w] of rows) for(let j=0;j<n;j++) {
          const t=tau*j/n, u=(r+l+(r-l)*cos(t))/2;
          const i=vertex(plumage,p(u,v,offset+w*sin(t)),u/900,1-v/300);
          if(i>=start+n) {
            const next = j+1<n ? i+1 : i+1-n;
            plumage.idx.push(i-n,i,next-n, next-n,i,next);
          }
        }
      }
      loft([[36,94,99,2],[39,86,105,11],[46,80,113,17],[57,79,119,21],[66,85,122,20],
        [81,80,123,22],[99,67,126,29],[116,57,138,36],[140,51,158,43],[157,53,175,46],
        [179,67,188,41],[194,83,175,34],[211,109,156,21],[220,121,142,11],[223,130,135,2]],0);
      loft([[153,136,170,15],[181,140,198,26],[203,160,226,29],[216,193,244,28],[232,239,249,15],[235,248,249,1]],0,10);
      const legs=lin('#bc5060'), beak=lin('#373442');
      rod(detail,p(87,53),p(64,57),7*scale,.8*scale,beak,8);
      rod(detail,p(85,51),p(74,51),4.6*scale,3*scale,lin('#ead9bd'),7);
      for(const side of [-1,1]) {
        loft([[112,112,125,1],[121,95,144,10],[139,86,164,16],[158,91,182,17],
          [174,104,194,15],[187,122,207,12],[200,171,220,7],[215,214,242,2],[217,235,242,.5]],side*34,10);
        for(const [d,r,c] of [[16,4,'#ff992c'],[17,2.5,'#251c21'],[18,1.1,'#ffffff']])
          rod(detail,p(97,48,side*(d-3)),p(d===18?96:97,d===18?47:48,side*d),r*scale,r*scale,lin(c),lite?5:9,true);
        const ankle=p(117+side*12,248,side*16);
        rod(detail,p(130+side*8,213,side*15),ankle,4.1*scale,2.6*scale,legs,6);
        for(const toe of [-1,0,1,2]) rod(detail,ankle,p(117+side*12+(toe===2?17:-28),251,
          side*16+(toe===2?0:toe*10)),2.65*scale,.9*scale,legs,5);
      }
      shadow(x,z,scale*73,scale*99);
    }
    pigeon(22,-39,.016,.23);
    pigeon(30.35,-42.94,.013,.52);
    // 夕陽與霞光按固定方位跟隨視點；河面碎光隨視線沿河移動。
    const amber=basic({transparent:true,depthWrite:false,fog:false,blending:T3.AdditiveBlending});
    const dusk = new T3.Group(); sc.add(dusk);
    const solar=batch(basic({fog:false}),dusk,false,80), haze=batch(amber,dusk);
    function glowDisk(b,r,c,n,inner,hot) {
      const j=vertex(b,[0,0,-.12],.5,.5,c.clone().add(hot));
      const mid=c.clone().multiplyScalar(1-inner/r), black=lin('#000000');
      for(let i=0;i<n;i++) {
        const dx=cos(tau*i/n), dy=sin(tau*i/n);
        vertex(b,[inner*dx,inner*dy,-.12],0,0,mid);
        vertex(b,[r*dx,r*dy,-.12],0,0,black);
        const a=j+1+2*i, d=j+1+2*((i+1)%n);
        b.idx.push(j,a,d, a,a+1,d+1, a,d+1,d);
      }
    }
    const horizonSun=.61;
    dusk.position.set(128*cos(horizonSun),22,128*sin(horizonSun));
    dusk.rotation.y=-PI/2-horizonSun;
    for(let i=0;i<36;i++) {
      const rim=j=>[3.32*cos(j*tau/36),3.32*sin(j*tau/36),0];
      const j=vertex(solar,[0,0,0],.5,.5,light);
      vertex(solar,rim(i),0,0,light); vertex(solar,rim(i+1),0,0,light);
      solar.idx.push(j,j+1,j+2);
    }
    glowDisk(haze,43,lin('#ff8925'),lite?20:40,12,lin('#ffbd41'));
    const sparkles=new T3.Group(); sc.add(sparkles);
    const flash=batch(amber,sparkles), sheen=!lite && batch(amber);
    for(let i=0;i<440;i++) {
      const z=range(15,109), x=z/Math.tan(horizonSun)+range(-1,1)*range(2,20);
      const w=range(.28,3.6), d=range(.06,.48);
      const tint=lin(rand()<.3?'#ffdf88':'#bc7139');
      if(lite && i%3!==0) continue;
      upQuad(flash,[x-w,-3.96,z],[x,-3.96,z+d],[x+w,-3.96,z],[x+.8,-3.96,z-d],
        tint);
    }
    for(let i=0;i<320;i++) {
      const x=range(-96,140), z=range(14,92), w=range(.3,2);
      if(!lite) upQuad(sheen,[x-w,-3.97,z],[x,-3.97,z+.13],[x+w,-3.97,z],[x,-3.97,z-.12],lin('#baa985'));
    }
    updates.push((t,cam)=>{
      const p=cam.position;
      dusk.position.set(p.x+128*cos(horizonSun),p.y+22, p.z+128*sin(horizonSun));
      dusk.visible=p.y<19;
      sparkles.position.x=p.x-p.z/Math.tan(horizonSun)+(lite?0:sin(t*.68)*.6);
      if(!lite && water.map) water.map.offset.x=.015*sin(.83*t);
    });
    // 橋台接入對岸林帶，橋頂交錯的亮面橫梁。
    const distant = layer(texture('tree',{cut:true,tint:'#968873',fog:false}), 60);
    for (const [x,z] of [[-96,35.28],[157,112.2]]) {
      box(plain,x,-.9,z,15,6.45,22,pier);
      for(let i=0;i<20;i++) {
        const args=[x+range(-12,12),-5,z+range(-12,9),range(19,32),range(10,23),range(0,PI),0];
        if(!lite || i%2===0) foliage(distant,...args);
      }
    }
    for(let i=0;i<48;i++) {
      const x=range(-98,155), z=range(104,119);
      const w=range(17,28), h=range(8,16), a=range(-.7,.7);
      if(!lite || i%2===0) foliage(distant,x,-4,z,w,h,a,.24);
    }
    // 斜陽下的長影與樹葉間透出的碎光。樹幹影子在草地，樹冠投影沿路面彎折。
    const penumbra=lite ? shade : batch(basic({transparent:true,opacity:.185,depthWrite:false}));
    const umbra=lin('#1c1643');
    for(const [x,z,r] of treeSites) {
      const h=y+.054;
      const tip=[x-8*r,h,z-6*r];
      upQuad(shade,[x-.53*r,h,z+.45*r],[x+.53*r,h,z-.45*r],
        [tip[0]+.22*r,h,tip[2]-.2*r],[tip[0]-.22*r,h,tip[2]+.2*r],umbra);
      patch(penumbra,tip[0],h,tip[2],7*r,4.5*r,umbra,.67,lite?8:12);
      for(let j=0;j<17;j++) {
        const X=tip[0]+range(-6,6)*r, Z=tip[2]+range(-4,4)*r;
        const w=range(1.1,3.4)*r, d=range(.42,1.64)*r;
        if(!lite) patch(penumbra,X,h+.002,Z,w,d,umbra,.67,7);
      }
    }
    function onLane(s,o) {
      s=(s+T.len)%T.len; const i=T.idx[Math.floor(s*10)], a=T.th[i], ds=s-T.s[i];
      return [T.x[i]+sin(a)*o+cos(a)*ds,T.h[i]+.026+SIM.raise(T,1,s)-SIM.slant(T,s)*o,-T.y[i]+cos(a)*o-sin(a)*ds];
    }
    for(const s of [3,10,16,31,36,70,82,91,131,146,159,171,187,199,211,222,237,245,252,262,273,288,301]) {
      for(let j=0;j<17;j++) {
        const a=s+range(-2.9,2.9), d=range(-1.44,1.44), w=range(.11,.69), l=range(.09,.47);
        if(lite && j%3) continue;
        const lft=max(-1.55,d-w), rgt=min(1.55,d+w);
        const mid=(lft+rgt)/2;
        upQuad(penumbra,onLane(a-.4,lft),onLane(a+l*.85,mid),onLane(a+.43,rgt),onLane(a-l,mid),umbra);
      }
    }
    if(!lite) for(let i=0;i<10;i++) {
      const a=bx-5.8+i*.71;
      for(const z of [-1.55,-.48,.55])
        upQuad(penumbra,[a+z*.18,.023,z],[a+.46+z*.18,.023,z],[a+.61+z*.18,.023,z+.92],[a+.15+z*.18,.023,z+.92],umbra);
    }
    // 無標誌的橘色鋁罐，捲邊、凹下去的罐頂與拉環。
    function can(x,z,a) {
      const p=(u,v=0,w=0)=>[x+u*cos(a)-w*sin(a),y+.303+v,z+u*sin(a)+w*cos(a)];
      const aluminium=lin('#e7e3d5'), orange=lin('#d34822');
      const ring=(l,r,R,S,c)=>rod(detail,p(l),p(r),R,S,c,lite?7:12,true);
      ring(-.44,.44,.26,.26,orange);
      for(const s of [-1,1]) {
        ring(.43*s,.5*s,.26,.217,aluminium);
        ring(.5*s,.528*s,.227,.227,aluminium);
        if(!lite) ring(.35*s,.38*s,.262,.262,light);
      }
      ring(-.28,-.17,.262,.262,lin('#ffbb32'));
      rod(detail,p(.526,.084),p(.533,.084),.075,.073,iron,9,true);
      rod(detail,p(.536,.014),p(.537,-.093),.042,.033,foot,6,true);
      shadow(x,z,.72,.43);
    }
    can(27.9,-49.35,-.52);
    can(28.65,2.63,2.69);
    // 折起的葉脈與兩瓣葉肉。
    const leafColors=['#e8ac32','#c44b1a','#eb7826','#9d5d22','#ffcf47'].map(c=>lin(c));
    for(let i=0;i<310;i++) {
      const j=Math.floor(rand()*T.n), a=T.th[j], d=range(2.02,5)*(rand()<.5?-1:1);
      const x=T.x[j]+sin(a)*d, z=-T.y[j]+cos(a)*d;
      if(clearance(x,z)<1.99||height(x,z)>y+.01) continue;
      const r=range(.134,.372), th=range(0,tau), c=leafColors[i%5];
      if(lite && abs(d)>3.36) continue;
      const pt=(u,h,v)=>[x+r*(u*cos(th)-v*sin(th)),y+.045+r*h,z+r*(v*cos(th)+u*sin(th))];
      for(const side of [-1,1])
        quad(thin,pt(-1,.05,0),pt(-.12,.02,side*.46),pt(1,.16,0),pt(.04,.28,0),c);
    }
    const flowers=['#fff8cd','#ffbc22','#ff9162','#ffee8e','#ffd9c5'].map(c=>lin(c));
    for(let j=0;j<73;j++) {
      const i=Math.floor(rand()*T.n), a=T.th[i], d=range(3,5.5)*(j%2?1:-1);
      const X=T.x[i]+sin(a)*d, Z=-T.y[i]+cos(a)*d;
      if((X>20&&X<32&&abs(Z)<6)||clearance(X,Z)<3.05 || (X<43&&X>-10&&abs(Z+45)<6.75) || Z>4.3) continue;
      for(let f=0;f<6;f++) {
        const x=X+range(-.62,.62), z=Z+range(-.6,.6), h=height(x,z)+range(.26,.66);
        const r=range(.06,.128), c=flowers[j%5];
        if(lite && f>=(d<4.2?4:2)) continue;
        quad(thin,[x-.018,height(x,z),z],[x+.018,height(x,z),z],[x+.047,h,z],[x+.026,h,z],lin('#667c23'));
        for(let k=0;k<5;k++) {
          const angle=tau*k/5, p=t=>[x+.035+cos(t)*r,h+r*(.33+.66*sin(t)),z+.77*r*sin(t)];
          const start=vertex(petals,[x+.035,h,z],0,0,glow);
          vertex(petals,p(angle-.53),0,0,c); vertex(petals,p(angle+.53),0,0,c);
          petals.idx.push(start,start+1,start+2);
        }
      }
    }
    // 木條側緣反光、鉚釘與椅下散落的卵石。
    for(let j=-3;j<=3;j++) {
      const x=bx+.69*j;
      for(const side of [-1,1])
        box(near,x+side*.289,3.656,bz,.029,.024,11.38,lin('#c1773d'));
    }
    for(let i=0;i<143;i++) {
      const x = i<64 ? range(21.8,30.4) : range(-8,37);
      const z = i<64 ? range(2.04,4.3)*(i%2?1:-1) : range(-49,-40.5);
      if(clearance(x,z)<1.93) continue;
      const size = range(.04,.15), h=y+.032;
      if(lite && (i<64 ? i%3===0 : i%3!==0)) continue;
      const rock=lin(['#bc8a61','#d6b998','#71605a','#ad7956','#f2ce94'][i%5]);
      for(let j=0;j<5;j++) {
        const p=a=>[x+size*cos(a*tau/5),h,z+size*.77*sin(a*tau/5)];
        const idx=vertex(plain,p(j),0,0,rock);
        vertex(plain,p(j+1),0,0,rock);
        vertex(plain,[x+.24*size,h+.66*size,z],0,0,rock);
        plain.idx.push(idx,idx+2,idx+1);
      }
    }
    // 河岸有前後兩排小樓，深色屋面、迎光窗帶和挑出的簷口。
    const homes=layer(basic({fog:false}),55), rooftops=lin('#816066');
    const walls=['#b18c85','#ffcb8d','#d4926c','#dbc39f','#9692a3'].map(c=>lin(c));
    for(let j=0;j<46;j++) {
      const x=-82+j*4.9+range(-1.5,1.5), z=range(106,122), w=range(2.5,6.4);
      if(hypot(x-env.x,z-env.z)>178) continue;
      const h=range(2,10.6), d=range(3,6);
      const keep=!lite || j%2===0;
      if(keep) box(homes,x,h*.5-2,z,w,h+4,d,walls[j%5],true);
      if(keep) box(homes,x,h+.1,z,w+.35,.25,d+.26,rooftops);
      for(let floor=1;floor<h-.3;floor+=1.7) {
        const l=x-w*.36, r=x+w*.36, Z=z-d/2-.04;
        const tint=rand()<.3 ? lin('#ffe895'):lin('#856774');
        if(keep) quad(homes,[r,floor,Z],[l,floor,Z],[l,floor+.65,Z],[r,floor+.65,Z],
          tint);
      }
    }

    // 從車道仰看橫梁，可見壓條、端板與成對固定螺栓。
    for(const s of [-1,1]) {
      const x=bx+1.71*s, plate=lin('#535254');
      box(near,x,3.46,bz,.286,.185,7.88,lin('#754225'));
      box(near,x,3.33,bz,.284,.038,7.9,brass);
      for(const j of [-1,1]) {
        const z=bz+j*3.63;
        box(near,x,3.46,z,.322,.344,.61,plate);
        for(const offset of [-.16,.16])
          rod(near,[x-.164,3.47,z+offset],[x-.218,3.47,z+offset],.069,.059,brass,6,true);
      }
    }
    finish();
    return (t, cam) => { for (const update of updates) update(t, cam); };
  };
})();
