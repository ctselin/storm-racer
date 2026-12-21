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
  const SHELL = Object.fromEntries(SIM.PARTS.body.items.concat(SIM.PARTS.body.prize).map(b => [b.id, { name: b.name, num: b.num }]));
  const shellId = id => SHELL[id] ? id : (SIM.find('body', id) || {}).as || 'b1';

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
      SHELL07.of(id).paint(c,L,num,k);c.restore();if(size>=2048)pearl(c);
    });
    return graphic(size/4,size/2,(c,w,h)=>{ // 橫向是前後，縱向是左右
      c.scale(w/100,h/360);c.fillStyle=L.color;c.fillRect(0,0,100,360);
      const a=L.stripe,b=L.accent,kind=(SHELL07.of(id).D.wing||{}).art||0;
      const shape=(fill,p)=>{c.beginPath();p.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=SHELL07.of(id).D.line||'#d9a441';c.lineWidth=1.8;c.stroke();};
      for(const s of [-1,1]){
        c.save();c.translate(0,180);c.scale(1,s);
        if(kind===0){
          shape(a,[[67,10],[68,45],[70,80],[60,91],[42,111],[6,148],[6,119],[30,99],[48,78],[58,56],[64,36]]);
          shape(b,[[68,92],[62,115],[52,143],[44,165],[6,171],[6,152],[42,116]]);
        }else if(kind===1){ // 斜條
          shape(a,[[0,60],[100,100],[100,140],[0,100]]);shape(b,[[0,110],[100,150],[100,166],[0,126]]);
        }else if(kind===2){ // 整條色帶
          shape(a,[[40,-2],[74,-2],[74,182],[40,182]]);shape(b,[[78,-2],[88,-2],[88,182],[78,182]]);
        }else if(kind===3){ // 兩端三角
          shape(a,[[0,180],[0,70],[100,180]]);shape(b,[[0,58],[0,40],[100,146],[100,164]]);
        }else{shape(a,[[0,-2],[100,-2],[100,34],[0,58]]);shape(b,[[0,180],[100,180],[100,140],[0,150]]);}
        c.restore();
      }
      if(size>=2048)pearl(c);
    });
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
  // 07 專用曲面。座標採遊戲單位的千分之一，前後軸在 ±331。
  // 每列為縱向位置與一系列 [離中線距離, 高度]，各板件獨立放樣。
  function studioCoupe({add,L,hi,far,y,R,white,stripe,tint,dark,gold}){
    const steps=hi?6:far?1:3, lift=Math.max(0,1000*R-125);
    const paint=(draw,base=L.color)=>mat('#dedede',{roughness:.29,metalness:.23,
      clearcoat:far?0:.8,clearcoatRoughness:.23,map:graphic(hi?1024:far?128:512,hi?512:far?64:256,(c,w,h)=>{
        c.scale(w/1000,h/500);c.fillStyle=base;c.fillRect(0,0,1000,500);
        const band=(color,path)=>{const p=new Path2D(path);c.fillStyle=color;c.fill(p);
          c.strokeStyle='#efbc59';c.lineWidth=5;c.stroke(p)};
        draw(c,band);
      })});
    const spine=paint((c,b)=>{
      for(const s of [-1,1]){
        c.save();c.translate(0,250);c.scale(1,s);
        b(L.stripe,'M0 0 L0 238 Q200 170 510 190 L1000 172 V-5 H0Z');
        b(L.accent,'M162 248 L300 211 L508 186 L628 185 L456 243Z');
        c.strokeStyle='#ffce68';c.lineWidth=9;c.beginPath();c.moveTo(45,0);c.lineTo(111,0);c.lineTo(156,98);c.lineTo(125,0);c.stroke();
        c.restore();
      }
      c.save();c.translate(222,250);c.rotate(Math.PI/2);c.scale(-1.35,.86);
      c.font='italic 900 128px Arial';c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText('07',0,0);c.restore();
    });
    const arch=paint((c,b)=>{
      b(L.accent,'M23 92 Q248 115 516 174 Q690 192 865 340 Q724 275 513 234 Q222 165 23 92Z');
      b(L.stripe,'M23 92 Q222 165 513 234 L708 495 L614 463 L456 312 Q251 235 23 92Z');
    });
    const flank=paint((c,b)=>{
      b(L.accent,'M0 275 L390 180 Q680 174 1000 18 L787 214 L370 246Z');
      b(L.stripe,'M260 255 L734 215 L1000 18 L865 319 L906 494 L736 340Z');
    });
    const louvre=paint((c,b)=>{
      b(L.stripe,'M0 411 L604 365 L1000 364 L1000 470 L470 444 L0 482Z');
      b(L.accent,'M0 482 L470 444 L1000 470 V500 H0Z');
    });
    const tail=paint((c,b)=>{
      b(L.accent,'M0 356 L334 128 L658 125 L0 465Z');
      b(L.stripe,'M0 465 L658 125 L1000 110 L653 170 L293 490Z');
    });
    // 沿縱向以三次 Hermite 插值；橫向保留鈑件折線。封邊另算面法線。
    function panel(rows,m,side=1,thick=8,full=false){
      const p=[],uv=[],ix=[],n=(rows.length-1)*steps,k=(rows[0].length-1)/2;
      for(let i=0;i<=n;i++){
        const a=Math.min(rows.length-2,Math.floor(i/steps)),t=i/steps-a;
        const r=rows[a].map((v,j)=>{
          const w=rows[a+1][j],l=(w-rows[Math.max(0,a-1)][j])/2,h=(rows[Math.min(rows.length-1,a+2)][j]-v)/2;
          return v+(w-v)*t*t*(3-2*t)+t*(1-t)*((1-t)*l-t*h);
        });
        for(let j=0;j<k;j++){
          const z=r[1+2*j],height=r[2+2*j];
          p.push(r[0]/1000,y+height/1000,side*z/1000);
          uv.push(i/n,1-j/(k-1));
          if(i&&j){let q=i*k+j;ix.push(q-k-1,q-1,q,q-k-1,q,q-k)}
        }
      }
      const surface=(v,u,f,material)=>{
        const g=new T3.BufferGeometry();
        g.setAttribute('position',new T3.Float32BufferAttribute(v,3));
        g.setAttribute('uv',new T3.Float32BufferAttribute(u,2));
        g.setIndex(f);g.computeVertexNormals();add(mesh(g,material));
      };
      if(side<0)ix.reverse();
      surface(p,uv,ix,m);
      if(!thick||far)return;
      const edge=[],eu=[],ef=[];
      function bind(a,b){
        const j=edge.length/3;
        for(const q of [a,b])for(const d of [0,thick]){
          edge.push(p[q*3],p[q*3+1]-d/1000,p[q*3+2]);eu.push(uv[2*q],uv[2*q+1]);
        }
        ef.push(j,j+1,j+2,j+2,j+1,j+3);
      }
      for(let i=0;i<n;i++)for(const j of [0,k-1])bind(i*k+j,i*k+k+j);
      for(let j=1;j<k;j++)for(const a of [0,n*k])bind(a+j-1,a+j);
      surface(edge,eu,ef,m);
      if(full)surface(p.map((v,i)=>i%3===1?v-thick/1000:v),uv,ix.reverse(),m);
    }
    panel([
      [566,-4,98,-3,100,0,102,3,100,4,98],
      [491,-42,126,-31,137,0,145,31,137,42,126],
      [379,-76,168,-53,184,0,198,53,184,76,168],
      [266,-99,201,-67,219,0,234,67,219,99,201],
      [152,-115,223,-81,246,0,255,81,246,115,223],
      [39,-126,231,-96,253,0,264,96,253,126,231],
      [-91,-122,238,-92,261,0,271,92,261,122,238],
      [-201,-102,246,-74,265,0,281,74,265,102,246],
      [-301,-76,250,-53,284,0,299,53,284,76,250],
      [-387,-53,242,-42,266,0,278,42,266,53,242],
      [-447,-37,210,-28,230,0,244,28,230,37,210]
    ],spine,1,18);
    const windowRows=[
      [258,7,229,233,235,237],[217,40,237,249,256,258],
      [126,75,242,272,290,293],[46,95,246,289,322,326],
      [-50,99,250,304,346,351],[-141,89,257,309,347,353],
      [-214,67,267,306,330,336],[-276,40,279,297,304,307]
    ];
    const canopy=windowRows.map(([x,w,h,a,b,c])=>
      [x,-w,h,-w*.94,a,-w*.72,b-4,-w*.61,b,0,c,w*.61,b,w*.72,b-4,w*.94,a,w,h]);
    panel(canopy,tint,1,0);
    if(hi){
      // 煙燻外罩下保留獨立的儀表台、椅背及兩條側樑。
      tint.transparent=true;tint.opacity=.8;tint.depthWrite=false;tint.side=T3.FrontSide;
      panel(windowRows.map(([x,w,h,a,b,c])=>[x,-w,h-2,-w*.83,h+7,0,Math.max(h+7,c-44),w*.83,h+7,w,h-2]),dark,1,12);
      const leather=mat('#343038',{roughness:.7});
      add(box(.061,.035,.085,leather,-.135,y+.304,0).rotateZ(.32),
        box(.039,.018,.133,dark,.067,y+.286,0).rotateZ(-.32));
      for(const side of [-1,1]){
        panel([[-175,38,301,51,307,58,303],[-110,45,323,55,327,62,320],
          [-44,50,304,61,310,68,303],[39,52,287,60,288,65,282]],leather,side,18);
      }
    }
    const seal=mat('#39343b',{metalness:.58,roughness:.25});
    const screen=mat('#19191e',{roughness:.69,map:hi?graphic(128,128,c=>{
      c.fillStyle='#fff';c.fillRect(0,0,128,128);c.fillStyle='#111';
      for(let i=0;i<16;i++)for(let j=0;j<16;j++){
        c.beginPath();c.arc(i*8+2,j*8+(i%2)*4,3,0,Math.PI*2);c.fill();
      }
    }):null});
    for(const s of [-1,1]){
      const part=(rows,m=white,t=9,closed=false)=>panel(rows,m,s,t,closed);
      part(windowRows.map(([x,w,h])=>[x,w-1,h+3,w+5,h+2,w+10,h-4]),stripe,10);
      if(!far){
        part(windowRows.map(([x,w,h,a,b])=>[x,w*.94+1,a+1,w*.94-3,a+4]),seal,3);
        part(windowRows.map(([x,w,h,a,b])=>[x,w*.72+1,b-3,w*.72-1,b-3]),seal,2);
        part([[242,93,215,100,212,104,210],[151,111,231,118,229,124,224],
          [41,119,243,127,241,131,237],[-84,115,247,122,245,128,242],
          [-189,92,255,102,253,115,249]],stripe,5);
        part([[-237,0,306,32,299,58,266],[-291,0,308,38,302,56,271],
          [-344,0,300,36,295,50,263],[-415,0,272,25,268,40,232]],stripe,10);
      }
      // 車側稜線從引擎蓋延伸到側箱，金邊沿同一截面取樣。
      const chine=[[374,76,168],[266,99,201],[152,115,223],[39,126,231],[-91,122,238],[-201,102,246]];
      part(chine.map(([x,w,h])=>[x,w-12,h+6,w,h+2,w+3,h-6]),stripe,11);
      part(chine.map(([x,w,h])=>[x,w-3,h+4,w,h+3]),gold,2);
      // 輪拱邊緣從前鏟內切，跨過前軸後往側箱收束。
      const fender=[
        [523,173,106,179,109,187,109,200,109,214,109,230,109,240,107,243,105],
        [496,165,141,176,148,184,150,202,151,213,148,226,143,234,136,237,127],
        [448,149,189,165,210,185,222,205,228,221,227,240,220,248,215,251,202],
        [409,142,201,160,236,188,255,216,265,240,265,264,257,278,246,285,237],
        [379,134,211,158,249,190,271,222,279,252,280,285,273,318,267,328,263],
        [324,126,220,156,254,192,278,226,286,253,286,286,279,323,270,333,264],
        [274,118,226,149,250,189,269,227,276,251,275,280,268,306,258,314,248],
        [229,118,224,144,241,184,248,219,252,241,247,262,237,272,217,274,202],
        [191,116,208,137,221,166,225,199,224,223,218,239,198,246,171,250,146],
        [164,115,170,129,179,157,182,188,178,211,165,227,151,235,129,238,116]
      ];
      // 輪胎上緣加上殼厚與安全間隙，低精度網格需額外留出弦高。
      const clearance=R*1000+(far?11:7);
      part(fender.map((r,i)=>r.map((v,j)=>{
        if(!j||j%2)return v;
        const h=v+lift*[0,.2,.8,1,1,1,1,.95,.6,0][i];
        const radius2=clearance**2-(r[0]-331)**2;
        if(radius2<=0||r[j-1]<232)return h;
        return Math.max(h,136+Math.sqrt(radius2));
      })),arch,9,true);
      // 進氣口頂面和輪拱之間留一條凹槽，外緣向前下探。
      part([
        [517,28,121,43,134,78,158,112,174,138,171,156,151,174,109],
        [489,39,137,61,158,91,184,119,196,144,190,160,167,176,145],
        [438,56,158,74,186,100,210,127,218,146,212,162,192,179,175],
        [396,69,179,87,204,107,220,128,225,145,218,163,202,179,187],
        [345,80,189,95,207,114,214,126,216,136,214,156,201,172,188],
        [264,94,204,106,218,117,222,127,220,135,216,149,206,160,190]
      ],white,9,true);
      part([[466,48,98,72,150,106,178,153,156,180,105],
            [419,60,106,76,163,111,186,153,174,181,114]],screen,79);
      part([[479,45,97,177,97],[374,58,111,171,111]],white,7);
      part([[485,44,113,49,114],[429,58,173,64,172],[354,76,194,82,194]],white,44);
      part([[376,119,226,121,226],[328,112,221,137,232],[310,107,222,136,231],[306,107,222,132,228]],screen,5);
      if(hi)part([[376,121,227,123,228],[328,137,233,140,233],[307,136,231,140,232]],white,6);
      // 側箱內槽、雙層百葉進風罩及後翼肩。
      part([[265,88,199,128,217,181,188,204,168],
        [160,100,223,149,217,204,193,240,162],
        [25,109,230,151,221,215,211,252,168],
        [-101,106,232,163,235,216,225,246,188],
        [-225,83,238,153,243,216,235,237,206],
        [-344,48,242,129,245,191,237,227,209],
        [-442,33,210,99,221,149,203,193,171]],white,23);
      for(const x of [137,-36]){
        part([[x,105,224,140,250,159,257,212,257,240,245,252,232,254,168],
          [x-40,105,230,144,255,166,260,212,258,240,247,255,234,256,178],
          [x-103,104,232,139,244,167,243,209,237,231,229,247,214,248,183],
          [x-149,97,226,133,232,153,231,205,226,219,213,237,199,241,179]],louvre,8,true);
        part([[x-18,126,214,153,249,210,245,243,227,248,161],
              [x-62,123,224,154,244,206,238,239,219,243,170]],screen,48);
      }
      part([[-98,105,235,143,246,175,253,219,246,245,237,255,196],
        [-162,94,244,130,264,164,273,208,275,242,248,249,206],
        [-232,78,249,116,272,157,284,194,282,229,263,244,228],
        [-316,61,247,94,267,135,278,177,282,210,269,235,242],
        [-392,51,224,87,245,117,259,152,268,193,266,226,248],
        [-460,52,204,84,216,121,226,150,236,178,238,208,232]],flank,10,true);
      // 尾艙從後輪內肩收束至馬達護罩，支架腳落在兩側固定座。
      part([[-352,0,245,86,241,138,238,195,229,219,211],
        [-417,0,230,86,235,133,225,178,207,201,192],
        [-466,0,215,85,219,112,210,143,192,162,163],
        [-499,0,196,76,191,98,181,124,158,134,143]],white,12,true);
      if(hi){
        part([[-385,60,239,90,244,124,234],[-417,59,236,87,239,122,230],
          [-457,62,224,81,224,107,217],[-483,62,210,77,208,87,204]],stripe,8);
        for(let j=0;j<4;j++){
          add(box(.022,.009,.051,seal,-.417-j*.018,y+.231-j*.009,s*.032).rotateZ(.35));
        }
      }
      part([[-462,0,320,122,319,226,311,257,307],
        [-515,0,326,122,324,226,318,257,314],
        [-571,0,331,122,329,226,323,257,320],
        [-601,0,338,122,336,226,330,257,327]],tail,10,true);
      const fin=(profile,width,z,m)=>{
        const shape=new T3.Shape(profile.map(([x,h])=>new T3.Vector2(x/1000,h/1000)));
        const geo=new T3.ExtrudeGeometry(shape,{depth:width/1000,bevelEnabled:hi,
          bevelSegments:2,bevelSize:.002,bevelThickness:.002});
        add(mesh(geo,m,0,y,s*z/1000-width/2000));
      };
      fin([[-369,218],[-424,211],[-538,321],[-477,315]],14,91,white);
      if(hi){
        fin([[-375,224],[-416,217],[-481,288],[-415,241]],19,91,white);
        for(const dx of [-480,-575]){
          add(cyl(.005,.014,seal,dx/1000,y+(dx===-480?.310:.322),s*.261,12).rotateX(Math.PI/2));
        }
      }
      fin([[-451,279],[-451,344],[-610,370],[-605,310]],9,259,stripe);
    }
  }

  function car(look,detail='race') {
    const hi=detail==='garage',far=detail==='far';
    const L={body:'b1',tire:'t4',roller:'r3',color:'#f6f6f2',stripe:'#c20e28',accent:'#1649a7',...look};
    const id=shellId(L.body),S=SHELL[id], g=new T3.Group(), fixed=new T3.Group();
    g.name=S.name+' / '+S.num;
    const lacquer={roughness:hi?.31:.265,metalness:hi?.16:.22,clearcoat:far?0:1,clearcoatRoughness:hi?.18:.105,envMapIntensity:1.32};
    const coat=kind=>mat('#ffffff',{...lacquer,map:livery(L,id,S.num,kind,hi?2048:far?512:1024)});
    const white=mat(L.color,lacquer), stripe=mat(L.stripe,{...lacquer,metalness:.36});
    const tint=mat('#101625',{roughness:.095,metalness:.48,clearcoat:far?0:1,clearcoatRoughness:.08,envMapIntensity:1.65});
    const gold=mat('#ffba39',{metalness:.72,roughness:.21,envMapIntensity:1.85}), steel=mat('#e0e5ed',{metalness:.78,roughness:.19,envMapIntensity:1.6});
    const dark=mat('#10121b',{roughness:.55}), rubber=mat(L.tire==='t2'?'#393942':'#212127',{roughness:L.tire==='t2'?.98:.77});
    if(hi){
      tint.color.copy(lin(id==='b1'?'#0d1018':'#080a10'));tint.envMapIntensity=id==='b1'?.05:.44;
      gold.color.copy(lin('#ffb921'));gold.roughness=.145;gold.metalness=.84;
      steel.roughness=.14;steel.metalness=.88;
      // 沿胎面圓周展開，細小的橡膠顆粒在遠處由 mipmap 濾掉。
      const grain=graphic(512,128,c=>{
        const rand=SIM.rng(702);
        c.fillStyle='#d2d2d2';c.fillRect(0,0,512,128);
        for(let i=0;i<18000;i++){
          c.fillStyle=rand()>.5?'#ffffff80':'#28242e73';
          c.fillRect(rand()*512,rand()*128,1+rand()*1.4,.85);
        }
      });
      if(id==='b1'){
        rubber.color.copy(lin(L.tire==='t2'?'#44444c':'#303036'));
        rubber.roughness=.59;
      }
      rubber.map=grain;rubber.bumpMap=grain;rubber.bumpScale=.00048;
    }
    // 兩種深淺的方格，帶斜向纖維
    const carbon=graphic(128,128,c=>{
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        const odd=(i+j)%2;c.fillStyle=odd?(id==='b1'?'#373741':'#4b4e57'):'#15171d';c.fillRect(i*32,j*32,32,32);
        c.fillStyle=odd?'#5d606a':'#22252c';for(let k=0;k<32;k+=4)odd?c.fillRect(i*32+k,j*32,1.6,32):c.fillRect(i*32,j*32+k,32,1.6);
      }
    });
    carbon.wrapS=carbon.wrapT=T3.RepeatWrapping;carbon.repeat.set(id==='b1'?21:19,id==='b1'?21:19);
    const plate=mat('#ffffff',{map:carbon,roughness:.3,metalness:.3,clearcoat:far?0:.7,clearcoatRoughness:.2});
    const NEW=window.CARKIT&&CARKIT.bodies[id]; // 照設計圖捏的新車殼（theme/body-b*.js）
    const FIT=NEW?{tyre:.92,reach:.555}:id==='b1'?{}:SHELL07.of(id).D.fit||{}; // 個別車款的比例：tyre 輪胎、reach 前後導輪位置、size 車殼 [長, 高, 寬]
    const R=(({t1:.125,t2:.125,t3:.149,t4:.115})[L.tire]||.125)*(FIT.tyre||1);
    const y=R-.125;
    const add=(...objects)=>fixed.add(...objects);
    const turned=(profile,n,m,x,h,z)=>mesh(new T3.LatheGeometry(profile.map(v=>new T3.Vector2(...v)),n),m,x,h,z);
    const ring=(r,t,m,x,h,z)=>mesh(new T3.TorusGeometry(r,t,6,r<.018?16:36),m,x,h,z).rotateX(Math.PI/2);
    const frame=mat(({c2:'#124baf',c3:'#b21221',c4:'#191c24'})[L.chassis]||'#242733',{roughness:.48});
    const seven=id==='b1'&&!NEW, WZ=NEW?CARKIT.FITZ:1; // WZ：新車殼的車寬校正
    if(hi&&seven){g.userData.studioPitch=.449;g.userData.studioYaw=-.028;}
    if(seven){
      white.color.multiplyScalar(.85);stripe.color.multiplyScalar(.51);
    }
    if(seven&&!far){
      // 座艙的折線與窗框綁定罩體 UV，轉動時與車殼保持對位。
      tint.map=graphic(512,256,c=>{
        c.fillStyle='#9896a0';c.fillRect(0,0,512,256);
        for(const side of [-1,1]){
          c.save();c.translate(0,128);c.scale(1,side);
          c.beginPath();c.moveTo(30,8);c.lineTo(170,54);c.lineTo(358,66);c.lineTo(490,32);
          c.lineTo(512,130);c.lineTo(0,130);c.closePath();
          c.fillStyle='#a89da0';c.fill();c.strokeStyle='#dadbe6';c.lineWidth=8;c.stroke();
          c.fillStyle='#171720';c.fillRect(145,0,7,128);c.fillRect(373,0,5,128);
          c.restore();
        }
      });
    }
    for(const sign of [-1,1]){
      const nose=seven&&sign>0;
      add(box(.198,nose?.022:.036,nose?.105:.156,frame,sign*(FIT.reach?.425:.47),(nose?.058:FIT.reach?.06:.094)+y,0));
      if(!far)for(const s of [-1,1])add(box(.16,.023,.028,frame,sign*.474,(nose?.066:.091)+y,s*.13).rotateY(-s*sign*.52));
    }
    add(box(seven?.716:NEW?.8:.865,.061,.326*WZ,frame,seven?-.074:0,.098+y,0),box(.5,.046,.51,frame,0,.096+y,0));
    if(seven){
      add(box(.174,.033,.289,frame,.352,.072+y,0),
        box(.15,.03,.265,frame,-.414,.197+y,0));
    }
    if(L.chassis==='c4')add(cyl(.059,.42,steel,0,.124+y,0).rotateX(Math.PI/2));
    if(L.extra==='x1'||L.extra==='x3'){
      add(box(.088,.021,.475,plate,-.563,.066+y,0),
          box(.083,.026,.456,mat('#c22a3a',{roughness:1}),-.563,.043+y,0));
    }
    const rims=L.tire==='t4'?gold:mat(({t1:NEW&&NEW.rim||'#f1f1ed',t2:'#c4142a',t3:'#174da9'})[L.tire]||'#eeeeee',lacquer);
    // 四組獨立輪軸，胎面和輪緣各用一個連續截面。
    const GZ=NEW?[.27,.27]:seven?[.314,.308]:SHELL07.of(id).D.gauge||[.319,.319]; // 後輪、前輪離中心的距離
    g.wheels=[];
    for(const s of [1,-1]){
      const x=-.331;
      const wheel=new T3.Group(), rim=R*(L.tire==='t4'?.79:.689);
      wheel.position.set(x,R,s*GZ[0]);wheel.scale.z=NEW?.6:.69;
      const profile=far?[[rim,-.074],[R,-.074],[R,.074],[rim,.074]]:
        [[rim,-.074],[R-.009,-.074],[R-.002,-.069],[R,-.058],[R,.058],[R-.002,.069],[R-.009,.074],[rim,.074],[rim,-.074]];
      const segments=hi?64:far?16:28;
      wheel.add(turned(profile,segments,rubber).rotateX(Math.PI/2));
      wheel.add(mesh(new T3.TorusGeometry(rim-.004,.006,hi?8:4,segments),rims,0,0,s*.073),
        cyl(.026,.055,rims,0,0,s*.05,far?8:16).rotateX(Math.PI/2));
      // 輪轂背板和軸心固定在底盤批次，轉動由輪輻表現。
      for(const axle of [x,-x])add(cyl(rim,.014,dark,axle,R,s*(GZ[axle>0?1:0]+.022),segments).rotateX(Math.PI/2),
        cyl(.013,.012,steel,axle,R,s*(GZ[axle>0?1:0]+.056),6).rotateX(Math.PI/2));
      if(hi){
        wheel.add(turned([[rim-.009,.045],[rim-.006,.068],[rim,.073],[rim-.003,.077],[rim-.012,.076],[rim-.013,.069],[rim-.01,.045]],48,rims).rotateX(s*Math.PI/2));
        for(const r of [rim+.004,R-.012])wheel.add(mesh(new T3.TorusGeometry(r,.0015,5,48),rubber,0,0,s*.074));
        wheel.add(mesh(new T3.TorusGeometry(.023,.004,6,32),rims,0,0,s*.077));
      }
      const spokes=L.tire==='t4'?8:6;
      for(let i=0;i<spokes;i++){
        const a=i*Math.PI*2/spokes;
        if(hi&&seven&&L.tire==='t4'){
          // 雙叉輪輻沿輪圈切線展開，外側倒角捕捉金屬反光。
          const shape=new T3.Shape([[16,-6],[32,-7],[73,-3],[84,-7],[84,3],[50,5],[77,22],[78,29],[63,26],[37,10],[17,7]]
            .map(([u,v])=>new T3.Vector2(u*.001,v*s*.001)));
          const casting=new T3.ExtrudeGeometry(shape,{depth:.013,bevelEnabled:true,bevelSegments:2,bevelThickness:.002,bevelSize:.0014});
          wheel.add(mesh(casting,rims,0,0,s>0?.053:-.066).rotateZ(a));
          continue;
        }
        wheel.add(box(rim*.77,spokes===6?.017:.011,.018,rims,Math.cos(a)*rim*.57,Math.sin(a)*rim*.57,s*.061).rotateZ(a+.16*s));
        if(!far)wheel.add(box(rim*.45,.006,.011,rims,Math.cos(a-.135*s)*rim*.73,Math.sin(a-.135*s)*rim*.73,s*.067).rotateZ(a-.39*s));
      }
      batch(wheel);
      const front=wheel.clone();front.position.x=-x;front.position.z=s*GZ[1];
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
      const x=sign*(FIT.reach||(seven?.589:.592)), level=(sign>0?.075:.111)+y, top=level+(seven&&sign>0?.092:.105);
      const pierce=far?[]:[.05,.1,.15,.2,.25,.29].flatMap(v=>[[0,v,.013],[0,-v,.013]]).concat([[0,0,.013]]);
      add(slab(capsule(.05,NEW?.375:.408),pierce,.02,plate,x,level,0),box(.15,.016,.2,dark,x*.88,level-.012,0));
      if(!far)for(const s of [-1,1])add(box(.12,.02,.026,dark,x*.87,level-.01,s*.15).rotateY(s*sign*.5));
      for(const side of [-1,1]){
        const z=side*(seven?.373:(NEW?.342:.365));
        add(cyl(.017,.149,steel,x,top-.053,z,12));
        if(!far)add(cyl(.028,.012,roller,x,level+.017,z,16),cyl(.022,.012,dark,x,level+.027,z,16));
        bolt(x,level+.015,(NEW?.287:.315)*side);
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
        if(seven&&L.roller==='r3'&&!far){
          // 下導輪位於碳板下方，最小胎徑時仍留離地間隙。
          add(turned([[.019,-.006],[.048,-.006],[.053,-.003],[.053,.004],[.049,.008],[.019,.008]],
            hi?40:16,roller,x,level-.024,z),cyl(.021,.011,steel,x,level-.035,z,12));
          if(hi)add(ring(.048,.002,roller,x,level-.016,z),ring(.021,.002,steel,x,level+.027,z));
        }
        rollerAt(top,.0615);
        if(L.roller==='r2')add(cyl(.0635,.014,rubber,x,top,z,28));
        if(L.roller==='r4'){
          add(cyl(.013,.09,steel,x,top+.057,z,10));
          rollerAt(top+.095,.051);
        }
      }
      const z=sign*.303*WZ;
      add(slab(capsule(.027,.155).map(([a,b])=>[b,a]),far?[]:[[.05,0,.009],[-.05,0,.009],[.082,0,.009],[-.082,0,.009]],.016,plate,0,.082+y,z),box(.1,.02,.1,dark,0,.07+y,sign*.25));
      for(const q of [-.122,.122])bolt(q,.095+y,z);
      if(!L.extra||L.extra==='x2'||L.extra==='x3'){
        add(turned([[.013,-.039],[.038,-.039],[.043,-.033],[.043,.028],[.04,.033],[.035,.033],[.035,.039],[.04,.041],[.04,.046],[.036,.05],[.012,.05]],hi?40:16,gold,0,.126+y,z),cyl(.014,.05,steel,0,.189+y,z,12));
        if(hi&&seven){
          add(ring(.043,.0016,dark,0,.136+y,z),ring(.043,.0018,gold,0,.14+y,z));
          for(let j=0;j<6;j++)add(ring(.014,.0015,steel,0,.18+y+j*.004,z));
        }
        bolt(0,.215+y,z);
      }else bolt(0,.09+y,z);
    }

    if(seven){
      if(hi){
        add(box(.038,.064,.258,dark,-.49,y+.154,0));
        for(let j=-6;j<=6;j++)add(box(.012,.046,.006,frame,-.511,y+.151,j*.017).rotateZ(-.21));
        for(const side of [-1,1]){
          add(box(.092,.026,.038,frame,-.522,y+.13,side*.116).rotateZ(.31));
          bolt(-.531,y+.142,side*.115);
        }
      }
      studioCoupe({add,L,hi,far,y,R,white,stripe,tint,dark,gold});
    }else if(NEW){
      const gloss=o=>({...lacquer,...o}),glass=mat('#1a1d24',{roughness:.08,metalness:.3,transparent:true,opacity:.72,depthWrite:false,clearcoat:far?0:1,envMapIntensity:1.5});
      const inks=[],dyes=[]; // 只換顏色時重畫貼圖和換材質色，不重蓋整台車
      NEW.build(CARKIT.kit({fit:true,tall:NEW.tall,add:m=>add(m),L,hi,far,y:R-.115+(L.tire==='t3'?.014:0),glass,dark,steel,
        plain:(c,o={},ink)=>{const {glass:_,gloss:g,...q}=o,m=mat(c,gloss(q));if(hi&&ink)dyes.push([m,ink,q.emissive&&(q.emissive===c?ink:['r','b','c'].find(k=>CARKIT.key(L,k)===q.emissive))]);return m;},
        paintMat:P=>{const w=hi?2048:far?256:1024,h=Math.round(w*(P.proj==='top'?.56:P.proj==='side'?.747:.667));
          const map=graphic(w,h,c=>CARKIT.drawPaint(c,w,h,P,L)),m=mat('#ffffff',gloss({map}));if(hi)inks.push([map,w,h,P]);m.userData.proj=P.proj;return m;}}));
      if(hi)g.userData.repaint=K=>{for(const [m,c,e] of dyes){m.color.copy(lin(CARKIT.key(K,c)));if(e)m.emissive.copy(lin(CARKIT.key(K,e)));}
        for(const [t,w,h,P] of inks){CARKIT.drawPaint(t.image.getContext('2d'),w,h,P,K);t.needsUpdate=true;}};
    }else{
    const K=SHELL07.of(id),D=K.D,body=K.shell(hi?5:far?17:9);
    if(FIT.size)body.scale(...FIT.size);
    body.translate(0,y,0);add(mesh(body,coat('body')));
    const ds=hi?[26,44]:far?[6,10]:[12,20],glass=(rise,grow,m)=>{const q=K.dome(rise,grow,...ds);q.translate(0,y,0);add(mesh(q,m));};
    if(D.glass)glass(1,0,tint);
    if(D.glass&&!far)glass(.2,5,mat(L.stripe,{...lacquer,metalness:.4}));
    const on=(px,o,up=0)=>{const p=K.at(px,o);p[1]+=y+up;return p;};
    // 引擎蓋：兩段折面，後端收窄
    const hood=(a,b,w0,w1,h0,h1,m)=>{
      const p=[],A=on(a,0),B=on(b,0),q=[[A,w0,h0],[B,w1,h1]];
      for(const [c,w,h] of q)for(const [u,v] of [[-1,-.012],[-.55,h],[.55,h],[1,-.012]])p.push(c[0],c[1]+v,w*u);
      const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(p,3));
      g.setIndex([0,1,4,4,1,5,1,2,5,5,2,6,2,3,6,6,3,7,4,5,7,5,6,7,0,3,1,1,3,2]);
      const flat=g.toNonIndexed();flat.computeVertexNormals();add(mesh(flat,m));
    };
    for(const h of D.hood||[[893,962,.042,.037,.004,.026],[962,1030,.037,.024,.026,.016]])hood(...h,stripe);
    if(!far){
      // 開孔底下看得到的黑色內構：電池蓋、馬達座與網格導風片
      add(box(.46,.05,.16,dark,.02,.14+y,0),box(.12,.06,.18,dark,-.4,.145+y,0));
      for(const s of [-1,1]){
        if(!seven)for(const [a,b,w,d] of [[640,142,.09,.06],[745,161,.07,.06],[845,93,.1,.04],[515,81,.15,.05]]){const p=on(a,b);add(box(w,.012,d,dark,p[0],p[1]-.06,s*Math.abs(p[2])));}
        if(hi&&!seven)for(const [a,b] of [[640,142],[745,161]]){const p=on(a,b);for(let i=-3;i<=3;i++)add(box(.005,.014,.056,frame,p[0]+i*.012,p[1]-.05,s*Math.abs(p[2])));}
      }
    }
    // 尾翼：尺寸、弧度、後掠、層數和立板由各車的 wing 決定。
    const W={h:.332,span:.2525,chord:.128,x:-.578,arch:.02,sweep:-.014,rake:.03,strut:.09,plate:0,...D.wing},blade=(pts,t,m,z)=>{const g=new T3.ExtrudeGeometry(new T3.Shape(pts.map(q=>new T3.Vector2(...q))),{depth:t,bevelEnabled:false});g.translate(0,0,z-t/2);add(mesh(g,m));};
    const wing=coat('wing'),foil=(H,span,chord,cx)=>{
      const p=[],uv=[],idx=[],N=far?6:16,M=far?2:6,curve=(u,v)=>H+y+.012-W.arch*u*u+W.rake*(v-.5)-(seven?.004:.014)*Math.sin(v*Math.PI);
      for(const top of [1,0])for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
        const u=i/N*2-1,v=j/M,x=cx+chord/2-v*chord+W.sweep*(1-u*u);
        p.push(x,curve(u,v)-(top?0:.003+.011*Math.sin(Math.min(1,v*1.5+.12)*Math.PI*.8)),u*span);uv.push(v,i/N);
        if(i&&j){const o=top?0:(N+1)*(M+1),d=o+i*(M+1)+j,b=d-M-1;idx.push(...(top?[b-1,d-1,b,b,d-1,d]:[b-1,b,d-1,b,d,d-1]));}
      }
      // 封住翼片前、後緣，從低角度也能看見厚度。
      const stride=M+1,layer=(N+1)*stride;
      for(const j of [0,M])for(let i=0;i<N;i++){
        const a=i*stride+j,b=a+stride;
        idx.push(a,b,a+layer,b,b+layer,a+layer);
      }
      const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(p,3));
      g.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();add(mesh(g,wing));
    };
    if(D.build)D.build({add,box,cyl,mesh,white,stripe,dark,steel,y,far,hi,n:(x,z)=>K.height(457+(.331-x)/.001371,z/.001365)});
    if(D.wing!==false){
      foil(W.h,W.span,W.chord,W.x);for(const t of W.more||[])foil(...t);
      const H=W.h+y,cx=W.x,c=W.chord/.128,foot=seven?.219+y:K.at(985,Math.round(W.strut/.001365))[1]+y-.03;
      const PL=[[[.096,.028],[-.062,.066],[-.092,.052],[-.088,-.03],[.05,-.052],[.082,-.036]], // 斜切
        [[.08,.03],[-.08,.03],[-.09,-.05],[.06,-.05]], // 方板
        [[.1,-.02],[-.1,.1],[-.115,.1],[-.085,-.05],[.03,-.05]], // 高鰭
        [[.09,.012],[.02,.04],[-.08,.04],[-.09,-.07],[-.03,-.085],[.07,-.03]]][W.plate]; // 下垂板
      for(const s of [-1,1]){
        blade([[-.395,foot],[-.47,foot-.01],[cx-.007,H-.012],[cx+.053,H]],.016,white,s*W.strut);
        if(PL)blade(PL.map(([a,b])=>[cx+a*c,H-W.arch+.014+b*(seven?.79:1)]),.011,stripe,s*(W.span+.004));
        if(hi)bolt(-.45,foot+.012,s*(W.strut+.034));
      }
    }
    // 各車的附加零件。位置一律是 [縱向像素, 離中心像素]
    for(const [k,...v] of D.extra||[]){
      if(k==='fin'){const [a,b,h,o,m]=v,A=K.at(a,o),B=K.at(b,o);blade([[A[0],A[1]+y-.02],[B[0]+.02,B[1]+y+h],[B[0]-.02,B[1]+y+h*.94],[B[0],B[1]+y-.02]],.009,m==='c'?white:stripe,-A[2]);if(o)blade([[A[0],A[1]+y-.02],[B[0]+.02,B[1]+y+h],[B[0]-.02,B[1]+y+h*.94],[B[0],B[1]+y-.02]],.009,m==='c'?white:stripe,A[2]);}
      else for(const s of v[1]?[-1,1]:[1]){
        const P=on(v[0],v[1]),z=s*Math.abs(P[2]);
        if(k==='jet')add(cyl(v[2],.1,steel,P[0],P[1]+v[3],z,far?8:20).rotateZ(Math.PI/2),cyl(v[2]*.78,.104,dark,P[0],P[1]+v[3],z,far?8:20).rotateZ(Math.PI/2));
        if(k==='scoop')add(box(.085,v[3],v[2],stripe,P[0],P[1]+v[3]*.3,z).rotateZ(-.14),box(.012,v[3]*.6,v[2]*.8,dark,P[0]+.04,P[1]+v[3]*.36,z));
        if(k==='vent'&&!far)for(let i=0;i<4;i++)add(box(.009,.006,v[2],dark,P[0]+i*.02-.03,P[1]+.002,z));
        if(k==='coil'){add(cyl(.011,.09,steel,P[0],P[1]+v[2],z,10));if(hi)for(let i=0;i<6;i++)add(ring(.019,.0035,stripe,P[0],P[1]+v[2]-.033+i*.013,z));else add(cyl(.02,.07,stripe,P[0],P[1]+v[2],z,10));add(cyl(.021,.008,gold,P[0],P[1]+v[2]+.042,z,14));}
        if(k==='vane')add(box(v[2],.007,v[3],v[5]==='r'?stripe:white,P[0],P[1]+v[4],z).rotateY(s*.32));
      }
    }
    }
    const ao=graphic(256,256,c=>{
      const patch=(x,y,w,h)=>{
        c.save();c.translate(x,y);c.scale(w,h);
        const v=c.createRadialGradient(0,0,0,0,0,1);
        v.addColorStop(0,'#000000eb');v.addColorStop(.58,'#00000098');v.addColorStop(1,'#00000000');
        c.fillStyle=v;c.fillRect(-1,-1,2,2);c.restore();
      };
      patch(128,128,124,116);
      if(hi){
        patch(128,128,113,103);
        for(const i of [-1,1]){
          patch(128+i*115,128,14,108);
          for(const j of [-1,1])patch(128+i*65,128+j*95,22,23);
        }
      }
      for(const i of [-1,1])for(const j of [-1,1])patch(128+i*65,128+j*91,24,33);
    });
    const contact=new T3.Mesh(new T3.PlaneGeometry(1.3,.86),
      new T3.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
    contact.rotation.x=-Math.PI/2;contact.position.y=.002;
    g.add(batch(fixed),contact);
    if(hi){
      // 兩道攝影棚燈帶，依每個曲面的反射方向取樣，不需額外的透明網格。
      const highlights=new Map([[gold,1.65],[steel,1.9],[tint,.47],[roller,1.35],[plate,.12],[stripe,.47]]);
      const polish=new Set();
      g.traverse(o=>{
        const m=o.material;
        if(!m||polish.has(m)||(!highlights.has(m)&&!m.clearcoat))return;
        polish.add(m);
        const strength=highlights.get(m)??(seven?.21:.29);
        m.customProgramCacheKey=()=>seven?'garage-coupe-2':'garage-standard';
        m.onBeforeCompile=shader=>{
          shader.uniforms.softboxGain={value:strength};
          shader.uniforms.isCanopy={value:m===tint};
          if(seven){
            shader.vertexShader='varying vec3 shellPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n shellPoint=position;');
            shader.fragmentShader='varying vec3 shellPoint;\n'+shader.fragmentShader;
          }
          shader.fragmentShader='uniform bool isCanopy; uniform float softboxGain;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',`
            vec3 reflected=reflect(-normalize(vViewPosition),normal);
            float across=reflected.x-.36*reflected.y;
            float key=(1.-smoothstep(.038,.083,abs(across+.43)))*smoothstep(-.18,.1,reflected.y);
            float rim=(1.-smoothstep(.017,.055,abs(across-.69)))*smoothstep(-.5,.25,reflected.y);
            float edge=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),4.);
            gl_FragColor.rgb+=softboxGain*(key+rim*.8+edge*.16)*mix(vec3(1.),diffuseColor.rgb,metalnessFactor*.8);
            ${seven?`
            if(isCanopy){
              float strip=(1.-smoothstep(.041,.061,abs(reflected.x-.28*reflected.y+.36)))*
                smoothstep(.03,.09,reflected.y)*(1.-smoothstep(.63,.7,reflected.y));
              float skylight=(1.-smoothstep(.010,.014,abs(shellPoint.z+.027+.024*reflected.x)))*
                smoothstep(-.08,-.067,shellPoint.x)*(1.-smoothstep(.073,.089,shellPoint.x))*
                smoothstep(.16,.7,reflected.y);
              gl_FragColor.rgb=gl_FragColor.rgb*.15+vec3(1.02,1.04,1.13)*(strip*.51+skylight*.98);
            }
            float up=dot(normal,vec3(0.,.89,.45));
            float fill=.36+.64*smoothstep(-.24,.9,up);
            float sheen=1.-smoothstep(.006,.028,abs(reflected.x+.21*reflected.y-.18));
            float flankDist=abs(shellPoint.z);
            float slot=1.-smoothstep(.0,.038,abs(flankDist-.127));
            float scoop=1.-smoothstep(.0,.069,abs(shellPoint.x-.143));
            scoop+=1.-smoothstep(.0,.062,abs(shellPoint.x+.025));
            float cavity=slot*(1.-smoothstep(.18,.33,abs(shellPoint.x)))+
              .7*scoop*smoothstep(.135,.2,flankDist)*(1.-smoothstep(.215,.26,shellPoint.y));
            float pigment=smoothstep(.05,.4,diffuseColor.r-diffuseColor.g)*(1.-smoothstep(.04,.22,diffuseColor.g));
            gl_FragColor.rgb*=fill*(1.-.36*cavity);
            gl_FragColor.rgb*=mix(vec3(1.),vec3(.61,.57,.56),smoothstep(.01,.065,.206-shellPoint.y)*(1.-metalnessFactor));
            gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*vec3(.82,.26,.39),pigment);
            gl_FragColor.rgb+=vec3(.57,.019,.011)*pigment*pow(max(0.,dot(reflected,normalize(vec3(.18,.66,.73)))),26.);
            gl_FragColor.rgb+=softboxGain*(sheen*.77+edge*.19)*smoothstep(-.5,.2,reflected.y);
            `:''}
            #include <tonemapping_fragment>
          `);
        };
      });
    }
    return g;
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
    const g = new T3.Group(), n = T.n, b = base == null ? -.3 : base, H = SIM.WALL, th = T.line ? .05 : .075; // 隔牆厚度照真實賽道
    const samples=[];
    for(let i=0;i<=n;i++){
      if(i>0&&i<n&&T.s[i]===T.s[i-1]&&T.h[i]===T.h[i-1])continue;
      samples.push(i);
    }
    if(!T.line&&!T.open){ // 直的地方不用切那麼細：最外側四條邊跟原本差不到 1.5 公釐才省略，彎道和坡照樣細
      const w=LW/2,tol=window.LITE?.022:.012,E=i=>{const q=[],f=i===n?T.len-1e-4:T.s[i],j=i%n,a=T.th[j];for(const [k,o] of [[0,-w],[0,w],[1,0],[2,-w],[2,w]]){const d=SIM.offset(T,k,f)+o;q.push(T.x[j]-Math.sin(a)*d,(T.h[j]+SIM.lift(T,k,f)+SIM.raise(T,k,f)+SIM.slant(T,f)*o)*2.5/* 高低差抓得更緊，貼在路面的箭頭才不會陷進去 */,T.y[j]+Math.cos(a)*d);}return q;};
      const zone=i=>T.h[i%n]===-9?1:T.s[i%n]>T.cs&&T.s[i%n]<T.ce?2:0,at=i=>i===n?T.len:T.s[i],pts=samples.map(E),keep=[0];
      for(let r=0;r<samples.length-1;){
        let e=r+1;
        grow:for(let q=e+1;q<samples.length&&at(samples[q])-at(samples[r])<3;q++){
          if(zone(samples[q])!==zone(samples[r])||zone(samples[q-1])!==zone(samples[r]))break;
          const s0=at(samples[r]),span=at(samples[q])-s0;
          for(let m=r+1;m<q;m++){const u=(at(samples[m])-s0)/span;for(let k=0;k<15;k++)if(Math.abs(pts[r][k]+(pts[q][k]-pts[r][k])*u-pts[m][k])>tol)break grow;}
          e=q;
        }
        keep.push(e);r=e;
      }
      samples.splice(0,samples.length,...keep.map(r=>samples[r]));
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
      const P = (i, full, o, y) => { const s = full === n ? T.len - 1e-4 : T.s[i], off = SIM.offset(T, k, s) + o, t = T.th[i]; return [T.x[i] - Math.sin(t) * off, y(i, s) + (T.bank ? T.bank[i] * o : T.lean ? SIM.slant(T, s) * o : 0), -(T.y[i] + Math.cos(t) * off)]; };
      const gy = (i, s) => T.h[i] + SIM.lift(T, k, s) + SIM.raise(T, k, s), w = LW / 2;
      strip((i, f) => P(i, f, -w, gy), (i, f) => P(i, f, w, gy), fm);
      for (const s of [-1, 1]) {
        strip((i, f) => P(i, f, s * (w - th), gy), (i, f) => P(i, f, s * (w - th), (a, q) => gy(a, q) + H), ms[k], 1);
        strip((i, f) => P(i, f, s * (w - th), (a, q) => gy(a, q) + H), (i, f) => P(i, f, s * w, (a, q) => gy(a, q) + H), lip);
        strip((i, f) => P(i, f, s * w, (a, q) => gy(a, q) + H), (i, f) => P(i, f, s * w, (a, q) => q > T.cs && q < T.ce ? gy(a, q) - .07 : b + (T.e ? T.e[a] - (T.bank[a] ? 1.2 : 0) : 0)), sk, 1);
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
