/* 3D 模型：車、賽道、場景道具。設計稿算圖與遊戲共用（需先載入 three r128 與 sim.js） */
(function () {
  const T3 = THREE, LW = SIM.LW;
  const lin = c => new T3.Color(c).convertSRGBToLinear();
  const mat = (color, o) => { o = Object.assign({ roughness: 0.35, metalness: 0, side: T3.DoubleSide }, o); if (o.emissive) o.emissive = lin(o.emissive); return new T3.MeshPhysicalMaterial(Object.assign(o, { color: lin(color) })); };
  const mesh = (g, m, x, y, z) => { const o = new T3.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; return o; };
  const box = (w, h, d, m, x, y, z) => mesh(new T3.BoxGeometry(w, h, d), m, x, y, z);
  const cyl = (r, h, m, x, y, z, n) => mesh(new T3.CylinderGeometry(r, r, h, n || 28), m, x, y, z);
  function text(str, w, h, fg, bg, font) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${font || h * 0.8}px "Noto Sans TC","Microsoft JhengHei",sans-serif`;
    g.fillText(str, w / 2, h * 0.54, w * 0.94); const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 8; return t;
  }
  // 07 系列。所有尺寸皆為模型空間，前方 +X，輪軸沿 Z。
  const SHELL = {
    b1: {name:'小旋風', num:'07', nose:.565, rear:-.06, span:.60, height:.391, flare:1},
    b2: {name:'赤兔', num:'12', nose:.594, rear:-.13, span:.53, height:.36, flare:.85, fin:true},
    b3: {name:'鐵犀牛', num:'33', nose:.514, rear:.012, span:.71, height:.426, flare:1.19, wide:true},
    b4: {name:'銀燕', num:'04', nose:.55, rear:.035, span:.56, height:.33, flare:.77, swept:true},
    b5: {name:'黑潮', num:'95', nose:.562, rear:-.09, span:.75, height:.433, flare:1.05, fin:true}
  };

  function graphic(w,h,draw) {
    const c=document.createElement('canvas');
    c.width=w; c.height=h; draw(c.getContext('2d'),w,h);
    const t=new T3.CanvasTexture(c);
    t.encoding=T3.sRGBEncoding; t.anisotropy=4;
    return t;
  }

  // 固定部件以材質分批，輪子各自保留可旋轉的群組。
  function batch(group) {
    const sets=new Map();
    group.traverse(o=>{
      if (!o.isMesh) return;
      if (!sets.has(o.material)) sets.set(o.material,[]);
      sets.get(o.material).push(o);
    });
    group.updateMatrixWorld(true);
    const inverse=group.matrixWorld.clone().invert();
    for(const [m,items] of sets){
      if(items.length===1) continue;
      const pos=[],normal=[],uv=[],idx=[];
      for(const part of items){
        const geo=part.geometry.clone().applyMatrix4(new T3.Matrix4().multiplyMatrices(inverse,part.matrixWorld));
        const a=geo.attributes, base=pos.length/3;
        for(const v of a.position.array) pos.push(v);
        for(const v of a.normal.array) normal.push(v);
        if(a.uv) for(const v of a.uv.array) uv.push(v);
        else for(let i=0;i<a.position.count;i++) uv.push(0,0);
        if(geo.index) for(const v of geo.index.array) idx.push(v+base);
        else for(let i=0;i<a.position.count;i++) idx.push(i+base);
        part.parent.remove(part);
      }
      const merged=new T3.BufferGeometry();
      for(const [attr,arr,n] of [['position',pos,3],['normal',normal,3],['uv',uv,2]])
        merged.setAttribute(attr,new T3.Float32BufferAttribute(arr,n));
      merged.setIndex(idx);
      const combined=mesh(merged,m);
      combined.castShadow=items.some(o=>o.castShadow);
      group.add(combined);
    }
    return group;
  }

  // 以展開圖繪製車貼。貼花跟著曲面彎折，不疊第二層幾何。
  function livery(L,S,kind) {
    return graphic(512,256,(ctx,w,h)=>{
      const gold='#efb64e', dark='#121721';
      ctx.fillStyle=L.color;ctx.fillRect(0,0,w,h);
      function poly(fill,points,stroke,line=3) {
        ctx.beginPath();
        points.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
        ctx.closePath();ctx.fillStyle=fill;ctx.fill();
        if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
      }
      if(kind==='pod'){
        poly(L.stripe,[[0,106],[190,51],[340,66],[515,18],[515,238],[340,190],[190,205],[0,150]],gold,4);
        for(const s of [-1,1]){
          ctx.save();ctx.translate(0,128);ctx.scale(1,s);
          poly(L.accent,[[65,69],[272,84],[364,74],[212,118]],gold);
          poly(gold,[[405,55],[492,0],[426,49],[397,54]]);
          ctx.restore();
        }
        ctx.save();ctx.translate(390,128);ctx.rotate(-Math.PI/2);
        ctx.font='italic 900 59px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.strokeStyle='rgba(10,12,22,.55)';ctx.lineWidth=4;ctx.strokeText(S.num,0,0);
        ctx.fillStyle=lin(L.stripe).getHSL({}).l>.64?dark:'#ffffff';ctx.fillText(S.num,0,0);ctx.restore();
      } else if(kind==='arch'){
        poly(L.accent,[[5,105],[192,59],[142,103],[348,85],[468,130],[218,122],[74,147]],gold,4);
        poly(L.stripe,[[39,143],[200,94],[169,132],[352,105],[498,151],[353,139],[116,188],[158,140]],gold,4);
        poly(dark,[[315,32],[406,38],[446,89],[348,72]]);
        for(let i=0;i<3;i++) poly('#333b48',[[346+i*22,42],[353+i*22,42],[370+i*22,73],[363+i*22,71]]);
      } else {
        for (const s of [-1,1]){
          ctx.save();ctx.translate(0,128);ctx.scale(1,s);
          poly(L.stripe,[[20,128],[195,128],[390,25],[139,94]],gold);
          poly(L.accent,[[181,128],[405,128],[460,49],[366,81]],gold);
          ctx.restore();
        }
      }
    });
  }

  // 每一列控制 x、高、半寬、離中心的距離。Hermite 插值讓輪拱和車鼻連續。
  function panel(rows,base,m,side=1,round=.62) {
    const p=[],uv=[],idx=[],N=(rows.length-1)*4,M=16;
    for(let i=0;i<=N;i++){
      const k=Math.min(rows.length-2,Math.floor(i/4)),t=i/4-k;
      const [x,h,w,z]=[0,1,2,3].map(j=>{
        const a=rows[k][j]||0,b=rows[k+1][j]||0;
        const prev=rows[Math.max(0,k-1)][j]||0,next=rows[Math.min(rows.length-1,k+2)][j]||0;
        return a+(b-a)*t+.5*t*(1-t)*((2*a-b-prev)*(1-t)+(2*b-a-next)*t);
      });
      for(let j=0;j<=M;j++){
        const a=j/M*Math.PI, u=-Math.cos(a);
        p.push(x,base+(h-base)*Math.pow(Math.sin(a),round),side*(z+w*Math.sign(u)*Math.pow(Math.abs(u),round)));
        uv.push((x-rows[0][0])/(rows[rows.length-1][0]-rows[0][0]),1-j/M);
        if(i&&j){
          const d=i*(M+1)+j,b=d-M-1;
          idx.push(b-1,b,d-1,b,d,d-1);
        }
      }
    }
    if(side<0)idx.reverse();
    const g=new T3.BufferGeometry();
    g.setAttribute('position',new T3.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    return mesh(g,m);
  }
  function car(look) {
    const L={body:'b1',tire:'t4',roller:'r3',color:'#f6f6f2',stripe:'#c20e28',accent:'#1649a7',...look};
    const S=SHELL[L.body]||SHELL.b1, g=new T3.Group(), fixed=new T3.Group();
    g.name=S.name+' / '+S.num;
    const lacquer={roughness:.24,metalness:.13,clearcoat:1,clearcoatRoughness:.13};
    const coat=kind=>mat('#ffffff',{...lacquer,map:livery(L,S,kind)});
    const white=mat(L.color,lacquer), stripe=mat(L.stripe,{...lacquer,metalness:.36}), arch=coat('arch');
    const tint=mat('#151c28',{roughness:.105,metalness:.32,clearcoat:1});
    const gold=mat('#edb347',{metalness:.57,roughness:.26}), steel=mat('#cbd1dd',{metalness:.62,roughness:.25});
    const dark=mat('#20222a',{roughness:.62}), rubber=mat(L.tire==='t2'?'#393942':'#1a1b20',{roughness:L.tire==='t2'?.98:.72});
    const carbon=graphic(256,64,c=>{
      for(let i=0;i<64;i++) for(let j=0;j<16;j++){
        c.fillStyle=['#25252a','#404148','#17181c','#121318'][(i+j)%4];
        c.fillRect(i*4,j*4,4,4);
      }
    });
    const plate=mat('#ffffff',{map:carbon,roughness:.39,metalness:.21});
    const R=({t1:.138,t2:.138,t3:.164,t4:.127})[L.tire]||.138;
    const y=R-.127;
    const add=(...objects)=>fixed.add(...objects);
    const frame=mat(({c2:'#124baf',c3:'#b21221',c4:'#191c24'})[L.chassis]||'#242733',{roughness:.48});
    add(box(.94,.083,.367,frame,0,.105+y,0),box(.54,.053,.545,frame,0,.096+y,0));
    if(L.chassis==='c4')add(cyl(.059,.42,steel,0,.124+y,0).rotateX(Math.PI/2));
    if(L.extra==='x1'||L.extra==='x3'){
      add(box(.088,.021,.475,plate,-.563,.066+y,0),
          box(.083,.026,.456,mat('#c22a3a',{roughness:1}),-.563,.043+y,0));
    }
    const rims=L.tire==='t4'?gold:mat(({t1:'#f1f1ed',t2:'#c4142a',t3:'#174da9'})[L.tire]||'#eeeeee',lacquer);
    // 四組獨立輪軸，胎面和輪緣各用一個連續截面。
    g.wheels=[];
    for(const x of [-.331,.331]) for(const s of [1,-1]){
      const wheel=new T3.Group(), rim=R*(L.tire==='t4'?.79:.689);
      wheel.position.set(x,R,s*.333);
      const profile=[[rim,-.074],[R-.009,-.074],[R-.002,-.069],[R,-.058],[R,.058],[R-.002,.069],[R-.009,.074],[rim,.074],[rim,-.074]];
      wheel.add(mesh(new T3.LatheGeometry(profile.map(a=>new T3.Vector2(...a)),40),rubber).rotateX(Math.PI/2));
      wheel.add(mesh(new T3.TorusGeometry(rim-.004,.006,6,32),rims,0,0,s*.073),
        cyl(rim,.016,dark,0,0,s*.036).rotateX(Math.PI/2),
        cyl(.029,.065,rims,0,0,s*.05,12).rotateX(Math.PI/2),
        cyl(.013,.008,steel,0,0,s*.086,6).rotateX(Math.PI/2));
      const spokes=L.tire==='t4'?8:6;
      for(let i=0;i<spokes;i++){
        const a=i*Math.PI*2/spokes;
        wheel.add(box(rim*.82,spokes===6?.021:.011,.025,rims,Math.cos(a)*rim*.59,Math.sin(a)*rim*.59,s*.061).rotateZ(a+.14));
      }
      g.add(batch(wheel));g.wheels.push(wheel);
    }

    // 碳板、墊片、螺帽、水平導輪。
    const roller=mat(({r1:'#f0f0ed',r2:'#b5bac4',r3:'#c40d29',r4:'#1c52c3'})[L.roller]||'#c40d29',
      {roughness:.28,metalness:L.roller==='r1'?.08:.51});
    function bolt(x,h,z){
      add(cyl(.014,.009,steel,x,h,z,8),box(.017,.002,.003,dark,x,h+.005,z),box(.003,.002,.017,dark,x,h+.005,z));
    }
    for(const sign of [-1,1]){
      const x=sign*.584, level=(sign>0?.075:.111)+y, top=level+.105;
      add(box(.073,.021,.814,plate,x,level,0),box(.194,.023,.257,plate,x*.87,level,0));
      for(const side of [-1,1]){
        const z=side*.401;
        add(cyl(.037,.021,plate,x,level,z,16),cyl(.017,.149,steel,x,level+.052,z,12));
        for(const o of [.102,.191,.361])bolt(x,level+.015,o*side);
        for(const o of [.233,.272,.311])add(cyl(.011,.002,dark,x,level+.011,o*side,10));
        const rollerAt=(h,r)=>{
          add(cyl(r,.023,roller,x,h,z,28),cyl(r*.77,.003,dark,x,h+.012,z,24),
            cyl(.029,.032,steel,x,h,z,16),cyl(.017,.015,steel,x,h+.023,z,6));
          for(let i=0;i<6;i++){
            const a=i*Math.PI/3;
            add(box(r*.54,.005,.009,roller,x+Math.cos(a)*r*.58,h+.015,z+Math.sin(a)*r*.58).rotateY(-a));
          }
        };
        rollerAt(top,.069);
        if(L.roller==='r2')add(cyl(.071,.014,rubber,x,top,z,28));
        if(L.roller==='r4'){
          add(cyl(.013,.09,steel,x,top+.057,z,10));
          rollerAt(top+.095,.057);
        }
      }
      const z=sign*.303;
      add(box(.213,.018,.153,plate,0,.076+y,sign*.262));
      if(!L.extra||L.extra==='x2'||L.extra==='x3'){
        add(cyl(.043,.072,gold,0,.126+y,z,24),cyl(.04,.011,gold,0,.171+y,z,24),cyl(.014,.05,steel,0,.189+y,z,12));
        bolt(0,.215+y,z);
      }else bolt(0,.09+y,z);
    }

    const rear=S.rear,H=S.height+y,F=R*2+.043;
    const base=.124+y, W=S.wide?.09:.009;
    add(panel([[-.525,base+.025,.028],[-.40,H*.68,.079],[-.249,H*.79,.129],
      [0,H*.795,.144],[.23,H*.71,.121],[.392,H*.55,.075+W*.4],[S.nose,base+.012,W]],base,coat('pod')));
    add(panel([[rear-.25,base+.048,.01],[rear-.178,H*.86,.077],[rear-.066,H,.104],
      [rear+.065,H*.97,.10],[rear+.172,H*.852,.078],[rear+.271,H*.64,.01]],base,tint,1,.87));
    for(const s of [-1,1]){
      const Z=.218, w=.082*S.flare;
      for(const x of [-.331,.331]){
        add(panel([[x-.205,base+.024,.009,Z-.046],[x-.106,F-.012,w*.76,Z],
          [x-.028,F+.01,w,Z+.019],[x+.076,F,w*.93,Z+.022],[x+.152,base+.086,w*.65,Z],[x+.201,base+.013,.004,Z-.028]],base,arch,s));
      }
      add(panel([[-.432,base+.017,.013,.133],[-.245,F-.027,.041,.146],[-.033,F-.054,.073,.18],
        [.146,F-.035,.049,.155],[.32,base+.059,.032,.125],[.433,base+.009,.005,.101]],base,white,s));
      add(panel([[-.27,base+.05,.002,.173],[-.081,base+.099,.028,.208],[.064,base+.08,.037,.204],[.151,base+.043,.003,.181]],base,dark,s));
      if(S.fin) add(panel([[-.505,base+.035,.008,.138],[-.44,H+.03,.009,.138],[-.32,H*.77,.006,.138],[-.198,base+.12,.003,.14]],base,stripe,s));
      const wingH=H+.025;
      add(box(.043,wingH-base,.022,white,-.459,(base+wingH)/2,s*.115).rotateZ(.18));
      add(box(.163,.085,.011,stripe,-.498,wingH+.007,s*S.span/2).rotateZ(-.18));
    }
    const wing=box(S.swept?.088:.141,.018,S.span,coat('wing'),-.495,H+.025,0);
    wing.rotation.z=-.14;add(wing);
    const ao=graphic(256,256,c=>{
      const patch=(x,y,w,h)=>{
        c.save();c.translate(x,y);c.scale(w,h);
        const v=c.createRadialGradient(0,0,0,0,0,1);
        v.addColorStop(0,'#000000eb');v.addColorStop(.58,'#00000098');v.addColorStop(1,'#00000000');
        c.fillStyle=v;c.fillRect(-1,-1,2,2);c.restore();
      };
      patch(128,128,124,116);
      for(const i of [-1,1])for(const j of [-1,1])patch(128+i*65,128+j*91,24,33);
    });
    const contact=new T3.Mesh(new T3.PlaneGeometry(1.3,.94),
      new T3.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
    contact.rotation.x=-Math.PI/2;contact.position.y=.002;
    g.add(batch(fixed),contact);return g;
  }

  // 賽道：三條車道各自一條帶子，換道橋自然交錯。c = {floor, wall, alt, skirt}
  function track(T, c, base) {
    const g = new T3.Group(), n = T.n, b = base == null ? -.3 : base, H = .3, th = .05;
    const strip = (fa,fb,m,shadow) => {
      const p=[],idx=[],uv=[];
      for(let i=0;i<=n;i++){
        const v=(i===n?T.len:T.s[i])/4.8;
        p.push(...fa(i%n,i),...fb(i%n,i));uv.push(0,v,1,v);
        const j=i*2;
        if(i<n) idx.push(j,j+1,j+2,j+2,j+1,j+3);
      }
      const q=new T3.BufferGeometry();
      q.setAttribute('position',new T3.Float32BufferAttribute(p,3));
      q.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));q.setIndex(idx);q.computeVertexNormals();
      const o=mesh(q,m);o.castShadow=!!shadow;g.add(o);
    };
    const plastic=type=>{
      const tex=graphic(256,1024,ctx=>{
        const grad=ctx.createLinearGradient(0,0,256,0);
        grad.addColorStop(0,'#696b70');grad.addColorStop(.1,'#dadce0');
        grad.addColorStop(.22,'#f8f8f8');grad.addColorStop(.78,'#f8f8f8');
        grad.addColorStop(.9,'#dadce0');grad.addColorStop(1,'#707174');
        ctx.fillStyle=grad;ctx.fillRect(0,0,256,1024);
        const rnd=SIM.rng(57);
        for(let i=0;i<960;i++){
          ctx.fillStyle=rnd()<.5?'#25273316':'#ffffff33';
          ctx.fillRect(rnd()*256,rnd()*1024,1,2+rnd()*63);
        }
        ctx.fillStyle='#47484a';ctx.fillRect(0,0,256,3);
        ctx.fillStyle='#ffffff';ctx.fillRect(0,3,256,2);
        if(type==='lip'){
          for(let j=0;j<2;j++){
            ctx.fillStyle=j?'#164da5':'#ce1729';ctx.fillRect(0,512*j,256,98);
            ctx.fillStyle='#ffffff75';ctx.fillRect(18,512*j,12,98);
          }
        }
      });
      tex.wrapT=T3.RepeatWrapping;return tex;
    };
    const fm=mat(c.floor,{map:plastic('floor'),roughness:.44});
    const wall=mat(c.wall,{map:plastic('wall'),roughness:.42}), lip=mat('#eeeeee',{map:plastic('lip'),roughness:.38});
    const ms=[wall,wall,wall],sk=mat(c.skirt||c.wall,{roughness:.63});
    for (let k = 0; k < 3; k++) {
      const P = (i, full, o, y) => { const s = full === n ? T.len - 1e-4 : T.s[i], off = SIM.offset(T, k, s) + o, t = T.th[i]; return [T.x[i] - Math.sin(t) * off, y(i, s), -(T.y[i] + Math.cos(t) * off)]; };
      const gy = (i, s) => T.h[i] + SIM.lift(T, k, s), w = LW / 2;
      strip((i, f) => P(i, f, -w, gy), (i, f) => P(i, f, w, gy), fm);
      for (const s of [-1, 1]) {
        strip((i, f) => P(i, f, s * (w - th), gy), (i, f) => P(i, f, s * (w - th), (a, q) => gy(a, q) + H), ms[k], 1);
        strip((i, f) => P(i, f, s * (w - th), (a, q) => gy(a, q) + H), (i, f) => P(i, f, s * w, (a, q) => gy(a, q) + H), lip);
        strip((i, f) => P(i, f, s * w, (a, q) => gy(a, q) + H), (i, f) => P(i, f, s * w, (a, q) => q > T.cs && q < T.ce ? gy(a, q) - .07 : b), sk, 1);
      }
    }
    // 起跑線
    const c2 = document.createElement('canvas'); c2.width = 128; c2.height = 32; const x = c2.getContext('2d'); for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(i * 8, j * 8, 8, 8); }
    const l = new T3.Mesh(new T3.PlaneGeometry(3 * LW, .8), new T3.MeshStandardMaterial({ map: new T3.CanvasTexture(c2) })); l.rotation.set(-Math.PI / 2, 0, Math.PI / 2); l.position.set(.4, .012, 0); g.add(l);
    batch(g);
    for(const part of g.children) part.receiveShadow=true;
    return g;
  }
  const place = (o, T, slot, s) => { const p = SIM.pose(T, slot, s), e = .3, q = SIM.ground(T, slot, s + e) - SIM.ground(T, slot, s - e); o.rotation.order = 'YZX'; o.position.set(p.x, p.h, -p.y); o.rotation.set(0, p.th, Math.atan2(q, 2 * e)); return o; };
  window.MODELS = { lin, car, track, place, mat, mesh, box, cyl, text, SHELL, graphic, batch };
  window.ART = Object.assign(window.ART || {}, { car });
})();
