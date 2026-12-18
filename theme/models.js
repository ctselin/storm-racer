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
  // 以展開圖繪製車貼。貼花跟著曲面彎折，不疊第二層幾何。
  function livery(L,S,kind,scale) {
    return graphic(512*scale,256*scale,(ctx,w,h)=>{
      const gold='#efb64e', dark='#121721';
      ctx.fillStyle=L.color;ctx.fillRect(0,0,w,h);
      ctx.scale(scale,scale);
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
        if(S===SHELL.b1){
          poly(L.stripe,[[340,66],[505,70],[512,128],[505,186],[340,190]]);
          poly(gold,[[421,58],[465,128],[421,198],[473,128]]);
          poly('#12041842',[[0,128],[512,128],[512,196],[340,186],[194,202],[0,149]]);
        }
        ctx.save();ctx.translate(389,128);ctx.rotate(-Math.PI/2);
        ctx.font='italic 900 64px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.strokeStyle='rgba(10,12,22,.55)';ctx.lineWidth=4;ctx.strokeText(S.num,0,0);
        ctx.fillStyle=lin(L.stripe).getHSL({}).l>.64?dark:'#ffffff';ctx.fillText(S.num,0,0);ctx.restore();
      } else if(kind==='arch' && S===SHELL.b1){
        poly(L.stripe,[[0,90],[148,93],[249,112],[347,100],[510,149],[302,128],[212,147],[137,121]],gold,3);
        poly(L.accent,[[0,53],[166,76],[252,105],[337,95],[201,88],[144,64]],gold,2);
        poly(L.accent,[[154,135],[219,154],[316,133],[506,159],[337,147],[206,184]],gold,2);
        poly('#fcfaf5',[[355,120],[466,143],[456,135]]);
        poly('#828594',[[225,63],[333,34],[395,72],[321,64],[242,82]]);
        poly('#11121a',[[230,63],[333,37],[384,69],[321,61],[242,79]]);
        for(let i=0;i<5;i++)poly('#363944',[[255+i*15,61-i*3],[260+i*15,60-i*3],[266+i*15,71-i*3],[261+i*15,72-i*3]]);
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
        ctx.save();ctx.translate(256,128);ctx.rotate(Math.PI/2);ctx.scale(.78,3.5);
        ctx.font='italic 900 39px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillStyle=lin(L.color).getHSL({}).l>.32?dark:'#ffffff';
        ctx.fillText(S.num,0,0);ctx.restore();
      }
      if(kind!=='wing'){
        const shade=ctx.createLinearGradient(0,0,0,256);
        for(const [p,color] of [[0,'#11152a8c'],[.26,'#15203900'],[.52,'#fff7ea0a'],[.73,'#14192b00'],[1,'#0b0a1b73']])shade.addColorStop(p,color);
        ctx.fillStyle=shade;ctx.fillRect(0,0,512,256);
        if(scale===2)pearl(ctx);
      }
    });
  }

  // 每一列控制 x、高、半寬、離中心的距離。Hermite 插值讓輪拱和車鼻連續。
  function panel(rows,base,m,side=1,round=.62,steps=4,M=16,section) {
    const p=[],uv=[],idx=[],N=(rows.length-1)*steps;
    for(let i=0;i<=N;i++){
      const k=Math.min(rows.length-2,Math.floor(i/steps)),t=i/steps-k;
      const [x,h,w,z]=[0,1,2,3].map(j=>{
        const a=rows[k][j]||0,b=rows[k+1][j]||0;
        const prev=rows[Math.max(0,k-1)][j]||0,next=rows[Math.min(rows.length-1,k+2)][j]||0;
        return a+(b-a)*t+.5*t*(1-t)*((2*a-b-prev)*(1-t)+(2*b-a-next)*t);
      });
      for(let j=0;j<=M;j++){
        const a=j/M*Math.PI, u=-Math.cos(a);
        const [offset,elevation,v]=section?section[j]:[Math.sign(u)*Math.pow(Math.abs(u),round),Math.pow(Math.sin(a),round),j/M];
        p.push(x,base+(h-base)*elevation,side*(z+w*offset));
        uv.push((x-rows[0][0])/(rows[rows.length-1][0]-rows[0][0]),1-v);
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
  // 07：橫截面依次為半寬比例、高度比例、貼紙位置。輪眉外側回折，露出胎面。
  const bonnet=[[-1,0,0],[-.96,.42,.06],[-.87,.7,.14],[-.78,.76,.18],[-.72,.77,.21],
    [-.41,.91,.34],[-.035,1,.49],[.035,1,.51],[.41,.91,.66],[.72,.77,.79],
    [.78,.76,.82],[.87,.7,.86],[.96,.42,.94],[1,0,1]];
  const fairing=[[-1,0,0],[-.98,.51,.04],[-.85,.76,.11],[-.73,.84,.16],[-.59,.87,.22],
    [-.32,.971,.34],[-.26,.981,.37],[.09,1,.52],[.53,.94,.71],[.83,.835,.85],
    [.98,.715,.94],[1,.682,.96],[1,.61,1],[.87,.64,1]];
  function car(look,detail='race') {
    const hi=detail==='garage',far=detail==='far',steps=hi?6:far?1:3;
    const smooth=(rows,base,m,s,round)=>add(panel(rows,base,m,s,round,steps,hi?24:far?8:10));
    const sculpt=(rows,base,m,s,section)=>add(panel(rows,base,m,s,1,steps,section.length-1,section));
    const L={body:'b1',tire:'t4',roller:'r3',color:'#f6f6f2',stripe:'#c20e28',accent:'#1649a7',...look};
    const S=SHELL[L.body]||SHELL.b1, g=new T3.Group(), fixed=new T3.Group();
    g.name=S.name+' / '+S.num;
    const lacquer={roughness:.265,metalness:.22,clearcoat:far?0:1,clearcoatRoughness:.105,envMapIntensity:1.32};
    const coat=kind=>mat('#ffffff',{...lacquer,map:livery(L,S,kind,hi?2:far?.5:1)});
    const white=mat(L.color,lacquer), stripe=mat(L.stripe,{...lacquer,metalness:.36}), arch=coat('arch');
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
    const carbon=graphic(256,64,c=>{
      for(let i=0;i<64;i++) for(let j=0;j<16;j++){
        const warp=(i+j)%4<2;
        c.fillStyle=warp?'#34353c':'#101217';
        c.fillRect(i*4,j*4,4,4);
        c.fillStyle=warp?'#51535c':'#25262d';
        c.fillRect(i*4,j*4,warp?4:1,warp?1:4);
      }
    });
    const plate=mat('#ffffff',{map:carbon,roughness:.43,metalness:.24});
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
      add(box(.073,.021,.814,plate,x,level,0),box(.194,.023,.257,plate,x*.87,level,0));
      for(const side of [-1,1]){
        const z=side*.401;
        add(cyl(.037,.021,plate,x,level,z,16),cyl(.017,.149,steel,x,level+.052,z,12));
        if(!far)add(cyl(.028,.012,roller,x,level+.017,z,16),cyl(.022,.012,dark,x,level+.027,z,16));
        for(const o of [.102,.191,.361])bolt(x,level+.015,o*side);
        if(!far)for(const o of [.233,.272,.311]){
          add(cyl(.011,.002,dark,x,level+.011,o*side,10));
          if(hi)add(ring(.011,.0015,plate,x,level+.012,o*side));
        }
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
      add(box(.213,.018,.153,plate,0,.076+y,sign*.262));
      if(!L.extra||L.extra==='x2'||L.extra==='x3'){
        add(turned([[.013,-.039],[.038,-.039],[.043,-.033],[.043,.028],[.04,.033],[.035,.033],[.035,.039],[.04,.041],[.04,.046],[.036,.05],[.012,.05]],hi?40:16,gold,0,.126+y,z),cyl(.014,.05,steel,0,.189+y,z,12));
        bolt(0,.215+y,z);
      }else bolt(0,.09+y,z);
    }

    const rear=S.rear,H=S.height+y,F=R*2+.043;
    const base=.124+y, W=S.wide?.09:.009;
    const seven=S===SHELL.b1;
    if(seven){
      add(box(.077,.073,.292,dark,-.468,base+.028,0),box(.028,.014,.286,stripe,-.499,base+.057,0));
      if(!far)for(let i=-4;i<=4;i++)add(box(.028,.046,.006,frame,-.503,base+.022,i*.031).rotateZ(-.24));
      sculpt([[-.514,base+.048,.019],[-.392,H-.079,.092],[-.245,H-.074,.124],
        [-.068,H-.1,.14],[.15,H-.113,.143],[.29,base+.137,.121],[.414,base+.101,.087],
        [.51,base+.048,.047],[.565,base+.005,.006]],base,coat('pod'),1,bonnet);
      const glass=[[-.286,H-.083,.014],[-.24,H-.024,.065],[-.161,H+.011,.097],
        [-.048,H+.014,.104],[.065,H-.013,.092],[.159,H-.065,.064],[.225,H-.12,.006]];
      smooth(glass,base+.074,tint,1,.81);
      smooth(glass.map(([x,h,w])=>[x*1.065,h-.032,w+.01]),base+.033,stripe,1,.94);
    }else{
      smooth([[-.525,base+.025,.028],[-.40,H*.68,.079],[-.249,H*.79,.129],
        [0,H*.795,.144],[.23,H*.71,.121],[.392,H*.55,.075+W*.4],[S.nose,base+.012,W]],base,coat('pod'));
      smooth([[rear-.25,base+.048,.01],[rear-.178,H*.86,.077],[rear-.066,H,.104],
        [rear+.065,H*.97,.10],[rear+.172,H*.852,.078],[rear+.271,H*.64,.01]],base,tint,1,.87);
    }
    for(const s of [-1,1]){
      const Z=.218, w=.082*S.flare;
      for(const x of [-.331,.331]){
        if(seven){
          sculpt([[x-.185,F-.073,.018,.18],[x-.125,F-.037,.065,.202],
            [x-.06,F+.005,.089,.214],[x+.015,F+.013,.097,.219],
            [x+.09,F-.012,.083,.227],[x+.153,F-.072,.062,.236],
            [x+.18,F-.094,.039,.246]],F-.105,arch,s,fairing);
          // 前後輪拱內側的通風槽、肩線與散熱柵。
          add(panel([[x-.164,base+.045,.004,.138],[x-.084,F-.032,.043,.14],
            [x+.034,F-.056,.034,.144],[x+.16,base+.018,.016,.18]],base,dark,s,.62,hi?4:far?1:2,hi?12:6));
          smooth([[x-.194,base+.058,.009,.108],[x-.07,F-.015,.019,.109],
            [x+.04,F-.038,.016,.113],[x+.153,base+.046,.017,.144],
            [x+.186,base+.018,.003,.176]],base,white,s,.48);
          if(hi)for(let i=0;i<4;i++)add(box(.006,.009,.028,steel,x-.042+i*.018,F-.039-.004*i,s*.134).rotateZ(-.25));
        }else smooth([[x-.205,base+.024,.009,Z-.046],[x-.106,F-.012,w*.76,Z],
          [x-.028,F+.01,w,Z+.019],[x+.076,F,w*.93,Z+.022],[x+.152,base+.086,w*.65,Z],[x+.201,base+.013,.004,Z-.028]],base,arch,s);
      }
      if(seven){
        sculpt([[-.41,F-.062,.011,.127],[-.254,F+.019,.042,.155],[-.165,F+.011,.06,.17],
          [-.027,F-.038,.056,.182],[.067,F-.06,.048,.183],[.17,F-.078,.012,.183]],base+.05,arch,s,fairing);
        smooth([[-.242,base+.049,.008,.182],[-.126,F-.058,.052,.195],
          [.032,F-.099,.044,.201],[.153,base+.009,.006,.188]],base,dark,s,.59);
        smooth([[-.26,base+.037,.01,.17],[-.12,base+.067,.055,.21],
          [.093,base+.039,.039,.208],[.249,base+.012,.006,.181]],base,white,s,.43);
        if(!far)for(let j=0;j<3;j++)add(box(.014,.053,.012,stripe,-.1+j*.033,base+.074,s*.242).rotateZ(-.39));
      }else{
        smooth([[-.432,base+.017,.013,.133],[-.245,F-.027,.041,.146],[-.033,F-.054,.073,.18],
          [.146,F-.035,.049,.155],[.32,base+.059,.032,.125],[.433,base+.009,.005,.101]],base,white,s);
        smooth([[-.27,base+.05,.002,.173],[-.081,base+.099,.028,.208],[.064,base+.08,.037,.204],[.151,base+.043,.003,.181]],base,dark,s);
      }
      if(S.fin) smooth([[-.505,base+.035,.008,.138],[-.44,H+.03,.009,.138],[-.32,H*.77,.006,.138],[-.198,base+.12,.003,.14]],base,stripe,s);
      const wingH=H+.025;
      add(box(.05,wingH-base,.022,white,-.452,(base+wingH)/2,s*.115).rotateZ(.23));
      if(!far){
        add(box(.097,.022,.038,white,-.48,wingH-.019,s*.115).rotateZ(-.14));
        if(s===1&&!S.swept)add(box(.01,.009,S.span,stripe,-.559,wingH+.018,0));
        if(hi)bolt(-.49,wingH+.014,s*.115);
      }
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
