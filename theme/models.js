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
    b1: {name:'小旋風', num:'07'}, b2: {name:'赤兔', num:'12'}, b3: {name:'鐵犀牛', num:'33'},
    b4: {name:'銀燕', num:'04'}, b5: {name:'黑潮', num:'95', fin:true}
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
      // 直接寫入最終緩衝區，避免密集網格先展開成 JS 陣列再複製。
      const vertices=items.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
      const indices=items.reduce((n,o)=>n+(o.geometry.index||o.geometry.attributes.position).count,0);
      const pos=new Float32Array(vertices*3), normal=new Float32Array(vertices*3),uv=new Float32Array(vertices*2);
      const idx=vertices>65535?new Uint32Array(indices):new Uint16Array(indices);
      const matrix=new T3.Matrix4(),nm=new T3.Matrix3(),point=new T3.Vector3();
      let base=0,cursor=0;
      for(const part of items){
        const geo=part.geometry,a=geo.attributes;
        matrix.multiplyMatrices(inverse,part.matrixWorld);nm.getNormalMatrix(matrix);
        for(let i=0;i<a.position.count;i++){
          point.fromBufferAttribute(a.position,i).applyMatrix4(matrix).toArray(pos,(base+i)*3);
          point.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm).toArray(normal,(base+i)*3);
        }
        if(a.uv)uv.set(a.uv.array,base*2);
        if(geo.index)for(const v of geo.index.array)idx[cursor++]=v+base;
        else for(let i=0;i<a.position.count;i++)idx[cursor++]=i+base;
        base+=a.position.count;
        part.parent.remove(part);
      }
      const merged=new T3.BufferGeometry();
      for(const [attr,arr,n] of [['position',pos,3],['normal',normal,3],['uv',uv,2]])
        merged.setAttribute(attr,new T3.BufferAttribute(arr,n));
      merged.setIndex(new T3.BufferAttribute(idx,1));
      const combined=mesh(merged,m);
      combined.castShadow=items.some(o=>o.castShadow);
      group.add(combined);
    }
    return group;
  }

  // 共用的是繪製車漆用的小圖樣，每台車仍可獨立釋放貼圖。
  let flakes;
  function pearl(ctx){
    if(!flakes){
      flakes=document.createElement('canvas');flakes.width=flakes.height=128;
      const c=flakes.getContext('2d'),rand=SIM.rng(707);
      for(let i=0;i<4100;i++){
        c.fillStyle=rand()>.5?'#ffffee29':'#17203c17';
        c.fillRect(Math.floor(rand()*128),Math.floor(rand()*128),1,1);
      }
    }
    ctx.save();ctx.resetTransform();ctx.fillStyle=ctx.createPattern(flakes,'repeat');
    ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);ctx.restore();
  }
  // 車身貼紙由 SHELL07 照原圖描繪，尾翼另外一張。
  function livery(L,id,num,kind,size) {
    if(kind==='body')return graphic(size,size/2,(c,w,h)=>{
      const k=w/SHELL07.CW;c.save();c.scale(k,h/SHELL07.CH);c.translate(0,SHELL07.CH/2);
      SHELL07.paint(c,L,id,num,k);c.restore();if(size>=2048)pearl(c);
    });
    return graphic(size/4,size/2,(c,w,h)=>{ // 橫向是前後，縱向是左右
      c.scale(w/100,h/360);c.fillStyle=L.color;c.fillRect(0,0,100,360);
      const [a,b]=id==='b2'||id==='b5'?[L.accent,L.stripe]:[L.stripe,L.accent];
      const shape=(fill,p)=>{c.beginPath();p.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle='#d9a441';c.lineWidth=1.8;c.stroke();};
      for(const s of [-1,1]){
        c.save();c.translate(0,180);c.scale(1,s);
        shape(a,[[67,10],[68,45],[70,80],[60,91],[42,111],[6,148],[6,119],[30,99],[48,78],[58,56],[64,36]]);
        shape(b,[[68,92],[62,115],[52,143],[44,165],[6,171],[6,152],[42,116]]);
        c.restore();
      }
      if(size>=2048)pearl(c);
    });
  }

  // 鯊魚鰭用：每一列控制 x、高、半寬、離中心的距離。
  function panel(rows,base,m,side=1) {
    const p=[],idx=[],n=rows.length;
    for(const [x,h,w,z] of rows)for(const k of [-1,0,1])p.push(x,k?base:h,side*z+(k||0)*w);
    for(let i=1;i<n;i++)for(const j of [0,1]){const d=i*3+j,b=d-3;idx.push(b,b+1,d,d,b+1,d+1);}
    const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(p,3));
    g.setIndex(idx);g.computeVertexNormals();return mesh(g,m);
  }
  // 碳纖維板：圓角、真的有孔，紋理用實際尺寸鋪，不會拉長。
  function slab(points,holes,t,m,x,y,z){
    const sh=new T3.Shape(points.map(p=>new T3.Vector2(...p)));
    for(const [a,b,r] of holes){const h=new T3.Path();h.absarc(a,b,r,0,Math.PI*2,true);sh.holes.push(h);}
    const g=new T3.ExtrudeGeometry(sh,{depth:t,bevelEnabled:false,curveSegments:8});
    g.rotateX(Math.PI/2);return mesh(g,m,x,y+t/2,z);
  }
  const capsule=(w,l,n=6)=>{ // 兩端圓角的長條：w 半寬、l 半長
    const p=[];for(const e of [0,1])for(let i=0;i<=n;i++){const a=Math.PI*(e+i/n);p.push([w*Math.cos(a),(e?-1:1)*(l-w)+w*Math.sin(a)]);}
    return p;
  };
  function car(look,detail='race') {
    const hi=detail==='garage',far=detail==='far';
    const L={body:'b1',tire:'t4',roller:'r3',color:'#f6f6f2',stripe:'#c20e28',accent:'#1649a7',...look};
    const S=SHELL[L.body]||SHELL.b1, g=new T3.Group(), fixed=new T3.Group();
    g.name=S.name+' / '+S.num;
    const lacquer={roughness:.265,metalness:.22,clearcoat:far?0:1,clearcoatRoughness:.105,envMapIntensity:1.32};
    const id=SHELL[L.body]?L.body:'b1',coat=kind=>mat('#ffffff',{...lacquer,map:livery(L,id,S.num,kind,hi?2048:far?512:1024)});
    const white=mat(L.color,lacquer), stripe=mat(L.stripe,{...lacquer,metalness:.36});
    const tint=mat('#101625',{roughness:.095,metalness:.48,clearcoat:far?0:1,clearcoatRoughness:.08,envMapIntensity:1.65});
    const gold=mat('#ffba39',{metalness:.72,roughness:.21,envMapIntensity:1.85}), steel=mat('#e0e5ed',{metalness:.78,roughness:.19,envMapIntensity:1.6});
    const dark=mat('#10121b',{roughness:.55}), rubber=mat(L.tire==='t2'?'#393942':'#212127',{roughness:L.tire==='t2'?.98:.77});
    if(hi){
      // 沿胎面圓周展開，細小的橡膠顆粒在遠處由 mipmap 濾掉。
      const grain=graphic(512,128,c=>{
        const rand=SIM.rng(702);
        c.fillStyle='#d2d2d2';c.fillRect(0,0,512,128);
        for(let i=0;i<18000;i++){
          c.fillStyle=rand()>.5?'#ffffff80':'#28242e73';
          c.fillRect(rand()*512,rand()*128,1+rand()*1.4,.85);
        }
      });
      rubber.map=grain;rubber.bumpMap=grain;rubber.bumpScale=.00048;
    }
    // 兩種深淺的方格，帶斜向纖維
    const carbon=graphic(128,128,c=>{
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        const odd=(i+j)%2;c.fillStyle=odd?'#4b4e57':'#15171d';c.fillRect(i*32,j*32,32,32);
        c.fillStyle=odd?'#5d606a':'#22252c';for(let k=0;k<32;k+=4)odd?c.fillRect(i*32+k,j*32,1.6,32):c.fillRect(i*32,j*32+k,32,1.6);
      }
    });
    carbon.wrapS=carbon.wrapT=T3.RepeatWrapping;carbon.repeat.set(19,19);
    const plate=mat('#ffffff',{map:carbon,roughness:.3,metalness:.3,clearcoat:far?0:.7,clearcoatRoughness:.2});
    const R=({t1:.138,t2:.138,t3:.164,t4:.127})[L.tire]||.138;
    const y=R-.127;
    const add=(...objects)=>fixed.add(...objects);
    const turned=(profile,n,m,x,h,z)=>mesh(new T3.LatheGeometry(profile.map(v=>new T3.Vector2(...v)),n),m,x,h,z);
    const ring=(r,t,m,x,h,z)=>mesh(new T3.TorusGeometry(r,t,6,r<.018?16:36),m,x,h,z).rotateX(Math.PI/2);
    const frame=mat(({c2:'#124baf',c3:'#b21221',c4:'#191c24'})[L.chassis]||'#242733',{roughness:.48});
    for(const sign of [-1,1]){
      add(box(.198,.036,.156,frame,sign*.47,.094+y,0));
      if(!far)for(const s of [-1,1])add(box(.16,.023,.028,frame,sign*.474,.091+y,s*.13).rotateY(-s*sign*.52));
    }
    add(box(.865,.061,.326,frame,0,.098+y,0),box(.5,.046,.51,frame,0,.096+y,0));
    if(L.chassis==='c4')add(cyl(.059,.42,steel,0,.124+y,0).rotateX(Math.PI/2));
    if(L.extra==='x1'||L.extra==='x3'){
      add(box(.088,.021,.475,plate,-.563,.066+y,0),
          box(.083,.026,.456,mat('#c22a3a',{roughness:1}),-.563,.043+y,0));
    }
    const rims=L.tire==='t4'?gold:mat(({t1:'#f1f1ed',t2:'#c4142a',t3:'#174da9'})[L.tire]||'#eeeeee',lacquer);
    // 四組獨立輪軸，胎面和輪緣各用一個連續截面。
    g.wheels=[];
    for(const s of [1,-1]){
      const x=-.331;
      const wheel=new T3.Group(), rim=R*(L.tire==='t4'?.79:.689);
      wheel.position.set(x,R,s*.333);
      const profile=far?[[rim,-.074],[R,-.074],[R,.074],[rim,.074]]:
        [[rim,-.074],[R-.009,-.074],[R-.002,-.069],[R,-.058],[R,.058],[R-.002,.069],[R-.009,.074],[rim,.074],[rim,-.074]];
      const segments=hi?64:far?16:28;
      wheel.add(turned(profile,segments,rubber).rotateX(Math.PI/2));
      wheel.add(mesh(new T3.TorusGeometry(rim-.004,.006,hi?8:4,segments),rims,0,0,s*.073),
        cyl(.026,.055,rims,0,0,s*.05,far?8:16).rotateX(Math.PI/2));
      // 輪轂背板和軸心固定在底盤批次，轉動由輪輻表現。
      for(const axle of [x,-x])add(cyl(rim,.014,dark,axle,R,s*.365,segments).rotateX(Math.PI/2),
        cyl(.013,.012,steel,axle,R,s*.414,6).rotateX(Math.PI/2));
      if(hi){
        wheel.add(turned([[rim-.009,.045],[rim-.006,.068],[rim,.073],[rim-.003,.077],[rim-.012,.076],[rim-.013,.069],[rim-.01,.045]],48,rims).rotateX(s*Math.PI/2));
        for(const r of [rim+.004,R-.012])wheel.add(mesh(new T3.TorusGeometry(r,.0015,5,48),rubber,0,0,s*.074));
        wheel.add(mesh(new T3.TorusGeometry(.023,.004,6,32),rims,0,0,s*.077));
      }
      const spokes=L.tire==='t4'?8:6;
      for(let i=0;i<spokes;i++){
        const a=i*Math.PI*2/spokes;
        wheel.add(box(rim*.77,spokes===6?.017:.011,.018,rims,Math.cos(a)*rim*.57,Math.sin(a)*rim*.57,s*.061).rotateZ(a+.16*s));
        if(!far)wheel.add(box(rim*.45,.006,.011,rims,Math.cos(a-.135*s)*rim*.73,Math.sin(a-.135*s)*rim*.73,s*.067).rotateZ(a-.39*s));
      }
      batch(wheel);
      const front=wheel.clone();front.position.x=-x;
      g.add(wheel,front);g.wheels.push(wheel,front);
    }
    g.wheels.sort((a,b)=>a.position.x-b.position.x);

    // 碳板、墊片、螺帽、水平導輪。
    const roller=mat(({r1:'#f0f0ed',r2:'#b5bac4',r3:'#c40d29',r4:'#1c52c3'})[L.roller]||'#c40d29',
      {roughness:.22,metalness:L.roller==='r1'?.08:.62,envMapIntensity:1.7});
    function bolt(x,h,z){
      if(far)return;
      add(cyl(.014,.009,steel,x,h,z,hi?16:8),box(.017,.002,.003,dark,x,h+.005,z),box(.003,.002,.017,dark,x,h+.005,z));
      if(hi)add(ring(.015,.002,steel,x,h-.003,z));
    }
    for(const sign of [-1,1]){
      const x=sign*.584, level=(sign>0?.075:.111)+y, top=level+.105;
      const pierce=far?[]:[.1,.15,.2,.25,.3].flatMap(v=>[[0,v,.0105],[0,-v,.0105]]).concat([[0,0,.0105]]);
      add(slab(capsule(.038,.438),pierce,.02,plate,x,level,0),box(.15,.016,.2,dark,x*.88,level-.012,0));
      if(!far)for(const s of [-1,1])add(box(.12,.02,.026,dark,x*.87,level-.01,s*.15).rotateY(s*sign*.5));
      for(const side of [-1,1]){
        const z=side*.401;
        add(cyl(.017,.149,steel,x,level+.052,z,12));
        if(!far)add(cyl(.028,.012,roller,x,level+.017,z,16),cyl(.022,.012,dark,x,level+.027,z,16));
        bolt(x,level+.015,.352*side);
        const rollerAt=(h,r)=>{
          if(far){
            add(cyl(r,.023,roller,x,h,z,14),cyl(.023,.036,steel,x,h,z,8));return;
          }
          add(turned([[r-.014,-.011],[r-.003,-.011],[r,-.008],[r,.007],[r-.003,.012],
            [r-.011,.012],[r-.013,.009],[r-.014,-.011]],hi?48:16,roller,x,h,z),
            cyl(.026,.027,steel,x,h,z,16),cyl(.017,.015,steel,x,h+.023,z,6));
          if(hi){
            add(ring(.021,.003,dark,x,h+.014,z),ring(r-.004,.0018,roller,x,h+.012,z),
              ring(.024,.004,steel,x,h-.021,z),cyl(.01,.002,dark,x,h+.031,z,6));
          }
          for(let i=0;i<6;i++){
            const a=i*Math.PI/3;
            add(box(r*.54,.01,.01,roller,x+Math.cos(a)*r*.58,h+.005,z+Math.sin(a)*r*.58).rotateY(-a));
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
      add(slab(capsule(.027,.155).map(([a,b])=>[b,a]),far?[]:[[.05,0,.009],[-.05,0,.009],[.082,0,.009],[-.082,0,.009]],.016,plate,0,.082+y,sign*.303),box(.1,.02,.1,dark,0,.07+y,sign*.25));
      for(const q of [-.122,.122])bolt(q,.095+y,z);
      if(!L.extra||L.extra==='x2'||L.extra==='x3'){
        add(turned([[.013,-.039],[.038,-.039],[.043,-.033],[.043,.028],[.04,.033],[.035,.033],[.035,.039],[.04,.041],[.04,.046],[.036,.05],[.012,.05]],hi?40:16,gold,0,.126+y,z),cyl(.014,.05,steel,0,.189+y,z,12));
        bolt(0,.215+y,z);
      }else bolt(0,.09+y,z);
    }

    const K=SHELL07,st=K.STYLE[id],body=K.shell(st.holes,hi?5:far?17:9);
    body.translate(0,y,0);add(mesh(body,coat('body')));
    const ds=hi?[26,44]:far?[6,10]:[12,20],glass=(rise,grow,m)=>{const q=K.dome(rise,grow,...ds);q.translate(0,y,0);add(mesh(q,m));};
    glass(st.rise,0,tint);
    if(!far)glass(.2,5,mat(L.stripe,{...lacquer,metalness:.4}));
    const on=(px,py,up=0)=>{const p=K.at(px,py);p[1]+=y+up;return p;};
    // 引擎蓋：兩段折面，後端收窄
    const hood=(a,b,w0,w1,h0,h1,m)=>{
      const p=[],A=on(a,467),B=on(b,467),q=[[A,w0,h0],[B,w1,h1]];
      for(const [c,w,h] of q)for(const [u,v] of [[-1,-.012],[-.55,h],[.55,h],[1,-.012]])p.push(c[0],c[1]+v,w*u);
      const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(p,3));
      g.setIndex([0,1,4,4,1,5,1,2,5,5,2,6,2,3,6,6,3,7,4,5,7,5,6,7,0,3,1,1,3,2]);
      const flat=g.toNonIndexed();flat.computeVertexNormals();add(mesh(flat,m));
    };
    hood(893,962,.046,.04,.004,.026,stripe);hood(962,1030,.04,.026,.026,.016,stripe);
    if(!far){
      // 開孔底下看得到的黑色內構：電池蓋、馬達座與網格導風片
      add(box(.46,.05,.17,dark,.02,.15+y,0),box(.12,.07,.2,dark,-.4,.16+y,0));
      for(const s of [-1,1]){
        for(const [a,b,w,d] of [[640,615,.09,.06],[745,628,.07,.06],[845,560,.1,.04],[515,562,.15,.05]]){const p=on(a,b);add(box(w,.012,d,dark,p[0],p[1]-.06,s*Math.abs(p[2])));}
        if(hi)for(const [a,b] of [[640,615],[745,628]]){const p=on(a,b);for(let i=-3;i<=3;i++)add(box(.005,.014,.056,frame,p[0]+i*.012,p[1]-.05,s*Math.abs(p[2])));}
      }
    }
    // 尾翼：中央高、兩端略低的弧形翼面，兩根前傾支柱，外側立板。
    const big=id==='b5'?1.06:id==='b4'?.86:1,wingY=.362+y+(id==='b5'?.02:0),span=.276*big,cx=-.578;
    {
      const p=[],uv=[],idx=[],N=far?6:16,M=far?2:6,curve=(u,v)=>wingY+.012-.02*u*u+.03*(v-.5)-.014*Math.sin(v*Math.PI);
      for(const top of [1,0])for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
        const u=i/N*2-1,v=j/M,x=cx+.064-v*.128-.014*(1-u*u);
        p.push(x,curve(u,v)-(top?0:.003+.011*Math.sin(Math.min(1,v*1.5+.12)*Math.PI*.8)),u*span);uv.push(v,i/N);
        if(i&&j){const o=top?0:(N+1)*(M+1),d=o+i*(M+1)+j,b=d-M-1;idx.push(...(top?[b-1,d-1,b,b,d-1,d]:[b-1,b,d-1,b,d,d-1]));}
      }
      const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(p,3));
      g.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();add(mesh(g,coat('wing')));
    }
    const blade=(pts,t,m,z)=>{const g=new T3.ExtrudeGeometry(new T3.Shape(pts.map(q=>new T3.Vector2(...q))),{depth:t,bevelEnabled:false});g.translate(0,0,z-t/2);add(mesh(g,m));};
    const foot=K.at(985,560)[1]+y-.03;
    for(const s of [-1,1]){
      blade([[-.395,foot],[-.47,foot-.01],[-.585,wingY-.008],[-.525,wingY+.004]],.017,white,s*.098);
      blade([[cx+.096,wingY+.028],[cx-.062,wingY+.066],[cx-.092,wingY+.052],[cx-.088,wingY-.03],[cx+.05,wingY-.052],[cx+.082,wingY-.036]],.011,stripe,s*(span+.004));
      if(hi)bolt(-.45,foot+.012,s*.135);
    }
    if(S.fin)add(panel([[-.06,.37+y,.004,0],[-.2,.43+y,.005,0],[-.36,.44+y,.005,0],[-.42,.31+y,.004,0]],.27+y,stripe));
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

  // 直道、坡面與迴圈共用相同的塑膠紋理。各場景可獨立釋放 GPU 貼圖。
  const moulds=new Map();
  function trackFinish(c){
    const plastic=type=>{
      if(moulds.has(type)){
        const copy=new T3.CanvasTexture(moulds.get(type));
        copy.encoding=T3.sRGBEncoding;copy.anisotropy=4;copy.wrapT=T3.RepeatWrapping;
        return copy;
      }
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
      tex.wrapT=T3.RepeatWrapping;moulds.set(type,tex.image);return tex;
    };
    const fm=mat(c.floor,{map:plastic('floor'),roughness:.44});
    const wall=mat(c.wall,{map:plastic('wall'),roughness:.42}), lip=mat('#eeeeee',{map:plastic('lip'),roughness:.38});
    return {fm,wall,lip};
  }

  function ribbon(g,n,edges,m,shadow=true){
    const p=[],idx=[],uv=[];
    let previous=false;
    for(let i=0;i<=n;i++){
      const row=edges(i);
      if(!row){previous=false;continue;}
      const [a,b,v]=row,j=p.length/3;
      p.push(...a,...b);uv.push(0,v,1,v);
      if(previous)idx.push(j-2,j-1,j,j,j-1,j+1);
      previous=true;
    }
    if(!idx.length)return;
    const q=new T3.BufferGeometry();
    q.setAttribute('position',new T3.Float32BufferAttribute(p,3));
    q.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));q.setIndex(idx);q.computeVertexNormals();
    const o=mesh(q,m);o.castShadow=shadow;g.add(o);
  }

  // 換道橋自然交錯。flatTrack 以 -9 標出迴圈，必須斷開網格，不能連到地下。
  function track(T, c, base) {
    const g = new T3.Group(), n = T.n, b = base == null ? -.3 : base, H = .3, th = .05;
    const samples=[];
    for(let i=0;i<=n;i++){
      if(i>0&&i<n&&T.s[i]===T.s[i-1]&&T.h[i]===T.h[i-1])continue;
      samples.push(i);
    }
    const strip=(fa,fb,m,shadow)=>ribbon(g,samples.length-1,row=>{
      const i=samples[row];
      const j=i%n;
      if(T.h[j]===-9)return null;
      return [fa(j,i),fb(j,i),(i===n?T.len:T.s[i])/4.8];
    },m,!!shadow);
    const {fm,wall,lip}=trackFinish(c);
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
  window.MODELS = { lin, car, track, trackFinish, ribbon, place, mat, mesh, box, cyl, text, SHELL, graphic, batch };
  window.ART = Object.assign(window.ART || {}, { car });
})();
