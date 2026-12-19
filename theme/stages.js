/* 飆風四驅 07 系列。場景與車庫共用反射環境。 */
(function () {
  const T3=THREE,{lin,mat,mesh,track}=MODELS;
  function lights(sc, c) { sc.add(new T3.HemisphereLight(lin('#ffffff'), lin(c.ground), c.hemi)); const s = new T3.DirectionalLight(lin(c.sun), c.sunI); s.position.set(-9, 18, 10); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); const k = s.shadow.camera; k.left = k.bottom = -13; k.right = k.top = 13; k.far = 60; s.shadow.bias = -.0008; s.shadow.normalBias = .03; sc.add(s, s.target); return s; }
  const atlas=new URL('studio07/venues.webp',document.currentScript?.src || location.href).href;
  // 每格寬 724。主景與側景按原方向環繞，避開連續重複的窗框、廟頂和高樓。
  // 只在進場時合成一次，首尾也用同樣的漸變銜接。
  function venueBand(image,index){
    const full=[5,719],shelf=[361,716],trees=[148,618],east=[526,719],west=[5,192];
    const strips=[
      [full,shelf,[414,633],shelf,[351,634],full,shelf],
      [full,[558,718],west,[524,719],west,[555,719],full,west],
      [full,trees,[270,718],trees,full,[220,613]],
      [full,[552,719],[50,197],east,west,[545,719],full,[36,186]],
      [full,east,west,[339,453],east,west,[279,444],east,west],
      [full,east,west,[335,510],east,west,[275,622],east,west]
    ][index];
    const band=document.createElement('canvas'),layer=document.createElement('canvas');
    const width=band.width=4096,height=band.height=256,fade=index===0?14:52;
    const g=band.getContext('2d'),ox=index%2*724,oy=Math.floor(index/2)*362+4;
    const crop=362*(1-[.12,.23,.28,.26,.19,.19][index])-4;
    const span=strips.reduce((sum,[a,b])=>sum+b-a,0);
    let start=0;
    for(const [a,b] of strips){
      const x=Math.round(width*start/span);
      start+=b-a;
      const w=Math.round(width*start/span)-x+fade;
      layer.width=w;layer.height=height;
      const c=layer.getContext('2d');
      c.drawImage(image,ox+a,oy,b-a,crop,0,0,w,height);
      const mask=c.createLinearGradient(0,0,fade,0);
      mask.addColorStop(0,'transparent');mask.addColorStop(1,'#000');
      c.globalCompositeOperation='destination-in';c.fillStyle=mask;c.fillRect(0,0,w,height);
      g.drawImage(layer,x,0);
      if(x+w>width){
        g.globalCompositeOperation='destination-over';
        g.drawImage(layer,x-width,0);
        g.globalCompositeOperation='source-over';
      }
      if(index===0){
        // 木製層架立柱遮住書架和玻璃交接的透視差。
        const post=g.createLinearGradient(x,0,x+fade,0);
        post.addColorStop(0,'#3a2418');post.addColorStop(.23,'#805536');
        post.addColorStop(.32,'#593a24');post.addColorStop(1,'#291810');
        g.fillStyle=post;g.fillRect(x,0,fade,height);
      }
    }
    return {band,focus:(index===0?300:360)/span};
  }
  // 從檔案總管直接開啟遊戲時，瀏覽器不允許 WebGL 讀取相鄰的 file: 圖片。
  // 僅在本機預覽時使用同一張 WebP 的內嵌版本。網站仍由瀏覽器快取原圖。
  let localImage;
  function loadVenue(backdrop,index){
    const apply=src=>{
      new T3.ImageLoader().load(src,image=>{
        if(disposed)return;
        const {band,focus}=venueBand(image,index);
        const texture=new T3.CanvasTexture(band);
        texture.offset.x=focus;
        texture.wrapS=T3.RepeatWrapping;
        texture.encoding=T3.sRGBEncoding;texture.minFilter=T3.LinearFilter;texture.generateMipmaps=false;
        backdrop.map=texture;backdrop.color.set(0xffffff);backdrop.needsUpdate=true;
      });
    };
    let disposed=false;
    backdrop.addEventListener('dispose',()=>{disposed=true;});
    if(!atlas.startsWith('file:')){apply(atlas);return;}
    if(!localImage) localImage=new Promise(resolve=>{
      const script=document.createElement('script');
      script.src=new URL('venues.local.js',atlas).href;
      script.onload=()=>{resolve(script.dataset.src);script.remove();};
      script.onerror=()=>{resolve(null);script.remove();};
      document.head.append(script);
    });
    localImage.then(src=>{if(src&&!disposed)apply(src);});
  }
  const places={
    // 圖格、天空、地面、日光、主燈強度、環境補光、賽道
    shop:   [0,'#be9671','#aa7852','#ffdebc',.78,.50,'#bdb8b4'],
    temple: [1,'#354868','#514959','#ffab68',.72,.53,'#b1a8ac'],
    school: [2,'#b3d8fb','#a6523f','#fff1dc',.73,.54,'#c7cbd0'],
    river:  [3,'#abd9f3','#63724a','#ffefcf',.81,.49,'#bbbdbe'],
    roof:   [4,'#deb0a8','#847879','#ffc38b',.84,.51,'#cac5c3'],
    storm:  [5,'#2b3953','#2b3546','#aecaff',.65,.54,'#a6b1bd']
  };

  // 迴圈外沿與跳台側板。貼圖長軸順著行車方向，箭頭和螺帽都印在同一層。
  function fascia(storm,jump){
    const map=MODELS.graphic(128,512,c=>{
      c.translate(0,512);c.rotate(-Math.PI/2);
      c.fillStyle='#222d40';c.fillRect(0,0,512,128);
      c.fillStyle='#111722';c.fillRect(4,19,504,90);
      c.fillStyle='#526078';c.fillRect(7,22,498,4);
      c.fillStyle=storm?'#68e6ff':'#eef0f2';c.fillRect(0,114,512,9);
      c.fillStyle=jump?'#ffbc36':'#dc2136';c.fillRect(0,0,512,15);
      for(let i=0;i<3;i++){
        const x=54+i*66;
        c.beginPath();c.moveTo(x,34);c.lineTo(x+38,34);c.lineTo(x+72,65);
        c.lineTo(x+38,96);c.lineTo(x,96);c.lineTo(x+34,65);c.closePath();
        c.fillStyle=jump?'#ffc242':i===2?'#f22840':'#f4f5f7';c.fill();
      }
      c.fillStyle=storm?'#6ee9ff':'#355da1';c.fillRect(284,51,158,24);
      c.fillStyle='#d6e1ed';c.fillRect(285,51,158,4);
      for(const x of [24,488]){
        c.fillStyle='#adb4c1';c.beginPath();c.arc(x,65,10,0,Math.PI*2);c.fill();
        c.fillStyle='#383d47';c.fillRect(x-5,63,10,4);
      }
      c.fillStyle='#080e18';c.fillRect(0,0,5,128);
    });
    map.wrapT=T3.RepeatWrapping;
    return mat('#ffffff',{map,roughness:.39,...(storm?{emissive:'#bbbbbb',emissiveMap:map}:{})});
  }

  function loop(T,l){
    const g=new T3.Group(),N=120,w=SIM.LW/2,H=.3;
    const id=T.def.theme,storm=id==='storm',floor=places[id][6];
    const {fm,wall,lip}=MODELS.trackFinish({floor,wall:'#a4a7ad'});
    const edge=fascia(storm,false),frame=mat('#313c50',{roughness:.48});
    const red=mat('#cc1a33',{roughness:.34});
    const reflector=storm?new T3.MeshBasicMaterial({color:lin('#95f5ff')}):lip;
    const at=(k,u,o,h)=>LOOP.at(T,l,k,u,o,h);
    const strip=(k,a,b,m,repeat=4)=>MODELS.ribbon(g,N,i=>{
      const u=i/N;
      return [at(k,u,...a),at(k,u,...b),repeat*u];
    },m);
    // 內壁沿用直道的 0.05 壁厚。共用隔板只需要兩面和一條頂面。
    for(let k=0;k<3;k++){
      strip(k,[-w,0],[w,0],fm);
      for(const s of [-1,1]){
        const o=s*(w-.05);
        strip(k,[o,0],[o,H],wall);
      }
      strip(k,[w-.05,H],[k===0?w:w+.05,H],lip);
    }
    strip(2,[-w,H],[-w+.05,H],lip);
    strip(1,[-3*w,-.091],[3*w,-.091],frame);
    for(const s of [-1,1]){
      const k=s>0?0:2;
      strip(k,[s*w,-.091],[s*w,H],edge,12);
      if(storm)strip(k,[s*(w+.003),.233],[s*(w+.003),.252],reflector);
    }
    // 背部加強筋按圓周法線轉向，不凸入路面。
    const up=new T3.Vector3(0,1,0);
    const beam=(a,b,width,depth,m)=>{
      const v=new T3.Vector3(...a),d=new T3.Vector3(...b).sub(v);
      const o=MODELS.box(width,d.length(),depth,m,...v.addScaledVector(d,.5).toArray());
      o.quaternion.setFromUnitVectors(up,d.normalize());g.add(o);
    };
    for(let i=1;i<12;i++){
      const u=i/12;
      const rib=MODELS.box(.096,.085,6*w+.072,i%3===0?red:frame,...at(1,u,0,-.123));
      rib.rotation.set(0,l.th,u*2*Math.PI,'YZX');g.add(rib);
    }
    // 當車往左移道，進口右側是追車鏡頭。前座落在兩段路間，後座在出口側。
    for(const s of [-1,1]){
      const u=s>0?.25:.75;
      const point=(dx,y,dz=0)=>{
        const p=at(1,u,s>0?1.34:1.1, -dx);
        return [p[0]-Math.sin(l.th)*dz,y,p[2]-Math.cos(l.th)*dz];
      };
      const block=(x,y,a,b,d,m)=>{
        const o=MODELS.box(a,b,d,m,...point(x,y));o.rotation.y=l.th;g.add(o);
      };
      block(.83,-.211,1.99,.184,.53,frame);
      block(.83,-.098,1.78,.05,.43,red);
      beam(point(.21,-.09),point(.21,l.r),.22,.27,frame);
      beam(point(1.55,-.09),point(.21,l.r-.09),.19,.22,red);
      beam(point(.21,l.r*.35),point(.92,l.r*.45),.106,.17,frame);
      block(.21,l.r,.28,.38,.39,red);
      block(.21,.09,.39,.32,.36,frame);
      for(const dz of [-.21,.21]){
        const pin=MODELS.cyl(.079,.052,wall,...point(.21,l.r,dz),8);
        pin.rotation.set(Math.PI/2,l.th,0,'YXZ');g.add(pin);
      }
    }
    g.name='360 / '+(T.loops.indexOf(l)+1);
    return MODELS.batch(g);
  }

  function surface(id) {
    const tex=MODELS.graphic(512,512,g=>{
      const random=SIM.rng(752);
      g.fillStyle='#dddddd';g.fillRect(0,0,512,512);
      if(id==='shop'){
        for(let i=0;i<8;i++){
          g.fillStyle=i%2?'#ffffff16':'#0000000d';g.fillRect(0,64*i,512,64);
          g.fillStyle='#4236297a';g.fillRect(0,i*64,512,2);g.fillRect((i*187)%512,i*64,2,64);
        }
      }else if(id==='school'){
        g.fillStyle='#fff';g.fillRect(0,0,512,8);
      }else if(id!=='river'){
        g.fillStyle='#292d3355';g.fillRect(0,0,512,3);g.fillRect(0,0,3,512);
        g.fillStyle='#ffffff66';g.fillRect(0,3,512,1);g.fillRect(3,0,1,512);
      }
      for(let i=0;i<23000;i++){
        g.fillStyle=random()>.5?'#ffffff36':'#00000026';
        g.fillRect(512*random(),512*random(),id==='shop'?random()*48:1,id==='river'?5:1);
      }
    });
    tex.wrapS=tex.wrapT=T3.RepeatWrapping;tex.repeat.set(id==='shop'?21:49,49);
    return tex;
  }
  // 龍背與平台：外牆貼警示側板。跳台和迴圈前的路面印箭頭，提醒前面要有速度。
  function jumps(T,storm){
    const g=new T3.Group(),w=SIM.LW/2;
    if(!T.hills.length&&!T.loops.length)return g;
    const at=(i,k,o,y)=>{
      const off=SIM.offset(T,k,T.s[i])+o,a=T.th[i];
      return [T.x[i]-Math.sin(a)*off,T.h[i]+SIM.lift(T,k,T.s[i])+y,-(T.y[i]+Math.cos(a)*off)];
    };
    const span=(a,b)=>{const r=[];for(let i=0;i<T.n;i++)if(T.h[i]!==-9&&T.s[i]>=a-.11&&T.s[i]<=b+.11)r.push(i);return r;};
    const strip=(ids,k,a,b,v,m)=>MODELS.ribbon(g,ids.length-1,j=>[at(ids[j],k,...a),at(ids[j],k,...b),v(T.s[ids[j]])],m,false);
    if(T.hills.length){
      const edge=fascia(storm,true);
      for(const [a,b] of T.hills){
        const ids=span(a,b),turns=Math.round((b-a)/1.6)/(b-a);
        // 貼在外牆外側 4 mm，不佔車道
        for(const s of [-1,1])strip(ids,s>0?0:2,[s*(w+.006),-.12],[s*(w+.006),.297],x=>(x-a)*turns,edge);
      }
    }
    const arrows=MODELS.graphic(128,256,c=>{
      c.strokeStyle='#f2a51d';c.lineWidth=25;c.lineJoin='miter';
      for(const y of [70,150,230]){c.beginPath();c.moveTo(16,y);c.lineTo(64,y-46);c.lineTo(112,y);c.stroke();}
    });
    const paint=mat('#ffffff',{map:arrows,transparent:true,depthWrite:false,roughness:.5,polygonOffset:true,polygonOffsetFactor:-2});
    const starts=[...T.hills.map(h=>h[0]),...T.loops.map(l=>l.s)].filter(a=>!T.hills.some(h=>Math.abs(h[1]-a)<.5));
    for(const a of starts)for(let k=0;k<3;k++)strip(span(a-2.6,a-.8),k,[w-.14,.004],[-w+.14,.004],x=>(x-a+2.6)/1.8,paint);
    return MODELS.batch(g);
  }

  // 第七關。場景與道路分開，沿用 ROAD.stage 傳入的實際路寬和中心線。
  function portStage(){
    const scene=new T3.Scene(),dispose=studio(scene);
    scene.background=lin('#c3ddf0');
    scene.fog=new T3.Fog(lin('#d6e2e8'),19,83);
    const sun=lights(scene,{ground:'#b4b6c3',hemi:.52,sun:'#fff0d4',sunI:1.06});
    sun.position.set(-8,13,7);sun.shadow.normalBias=.009;sun.shadow.bias=-.00027;
    const fill=new T3.DirectionalLight(lin('#cfe5ff'),.33);
    fill.position.set(6,3,-9);scene.add(fill);
    const water=MODELS.graphic(256,256,c=>{
      const r=SIM.rng(770);
      c.fillStyle='#326579';c.fillRect(0,0,256,256);
      for(let i=0;i<1800;i++){
        c.fillStyle=r()>.4?'#c1edff26':'#0e405c33';
        c.fillRect(r()*256,r()*256,1+r()*20,1);
      }
    });
    water.wrapS=water.wrapT=T3.RepeatWrapping;water.repeat.set(28,28);
    const bay=mesh(new T3.PlaneGeometry(260,260),mat('#ffffff',{map:water,roughness:.47,envMapIntensity:.33}),22,-1.7,-28);
    bay.rotation.x=-Math.PI/2;bay.castShadow=false;scene.add(bay);
    // 俯視鏡頭在橋面上方，隱藏跨線結構以免看不到車。
    let viaduct;
    scene.onBeforeRender=(_,sc,cam)=>{
      if(!viaduct)viaduct=sc.getObjectByName('port-viaduct');
      if(viaduct)viaduct.visible=cam.position.y<4.45;
    };
    return {scene,sun,dispose};
  }

  function road(T){
    const root=new T3.Group(),W=T.open,n=T.n,rand=SIM.rng(707);
    root.name='port-circuit';
    const texture=(w,h,fn)=>{
      const t=MODELS.graphic(w,h,fn);t.wrapT=t.wrapS=T3.RepeatWrapping;return t;
    };
    const finish=(color,map=null,roughness=.8,metalness=0)=>new T3.MeshStandardMaterial({
      color:lin(color),map,roughness,metalness,envMapIntensity:.28,side:T3.DoubleSide
    });
    const pave=texture(768,1024,(c,w,h)=>{
      const a=c.createImageData(w,h),d=a.data;
      for(let x=0;x<w;x++){
        const edge=Math.min(x,w-x);
        const tone=75+4*Math.sin(x*.06)+3*Math.sin(x*.158)-Math.max(0,34-edge)*.58;
        for(let y=0;y<h;y++){
          const j=(x+y*w)*4,v=tone+32*(rand()+rand()-1)+2*Math.sin(y*Math.PI/128);
          d[j]=v-3;d[j+1]=v;d[j+2]=v+6;d[j+3]=255;
        }
      }
      c.putImageData(a,0,0);
      for(let i=0;i<42;i++){
        const x=75+rand()*618;
        c.fillStyle='#0b10151a';c.fillRect(x,0,1+rand()*7,h);
      }
      for(const s of [0,1]){
        c.save();if(s){c.translate(w,0);c.scale(-1,1)}
        c.fillStyle='#deddd3';c.fillRect(31,0,9,h);
        c.fillStyle='#ffac21';c.fillRect(18,0,4,h);
        for(let j=0;j<4;j++){
          c.fillStyle='#1c2229';c.fillRect(2,256*j+5,12,74);
          c.fillStyle='#93969b';for(let k=0;k<10;k++)c.fillRect(2,256*j+8+7*k,12,2);
        }
        c.restore();
      }
      for(let j=0;j<2;j++){
        c.fillStyle='#ffd162';c.fillRect(w/2-4,j*512,8,236);
        c.fillStyle='#2f303460';c.fillRect(0,256+j*512,w,2);
      }
      for(let i=0;i<2400;i++){
        c.fillStyle='#32343d64';c.fillRect(rand()*w,rand()*h,rand()*2,rand()*5);
      }
    });
    const shoulder=texture(64,256,(c,w,h)=>{
      c.fillStyle='#e8e8df';c.fillRect(0,0,w,h);c.fillStyle='#d72132';c.fillRect(0,0,w,h/2);
      for(let i=0;i<h;i+=16){c.fillStyle='#191c2638';c.fillRect(0,i,w,2);c.fillStyle='#ffffff40';c.fillRect(0,i+2,w,1)}
    });
    const steel=texture(96,512,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,0);
      ['#51616c','#dfe4e0','#88939a','#657581','#f1f3ef','#798892'].forEach((v,i)=>g.addColorStop(i/5,v));
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#445364';c.fillRect(0,0,w,5);
      for(let i=0;i<3;i++)for(const x of [20,76]){
        c.fillStyle='#48505a';c.beginPath();c.arc(x,15+i*12,4,0,Math.PI*2);c.fill();
      }
    });
    const asphalt=finish('#ffffff',pave),kerb=finish('#ffffff',shoulder),rail=finish('#ffffff',steel,.38,.38);
    const concrete=finish('#747e86'),cap=finish('#c9d1d7',null,.35,.35);
    // 以距離分配 UV，閉合處重用起點。一次建立整圈，沒有逐幀路面運算。
    const samples=[0];
    for(let i=1;i<n;i++){
      const prev=samples[samples.length-1],next=(i+1)%n;
      if(i-prev>=6||T.th[i]!==T.th[prev]||T.th[i]!==T.th[next]||
         T.h[i]!==T.h[prev]||T.h[i]!==T.h[next])samples.push(i);
    }
    samples.push(n);
    function strip(profile,m,repeat=0){
      const pos=[],uv=[],idx=[],k=profile.length,cycles=repeat?Math.round(T.len/repeat):1;
      for(let row=0;row<samples.length;row++){
        const i=samples[row];
        const j=i%n,a=T.th[j],x=T.x[j],z=-T.y[j],v=i===n?cycles:T.s[j]/T.len*cycles;
        for(let b=0;b<k;b++){
          const [offset,h,u]=profile[b],q=row*k+b;
          pos.push(x-offset*Math.sin(a),T.h[j]+h,z-offset*Math.cos(a));uv.push(u,v);
          if(i&&b)idx.push(q-k-1,q,q-1,q-k-1,q-k,q);
        }
      }
      const g=new T3.BufferGeometry();
      g.setAttribute('position',new T3.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));
      g.setIndex(idx);g.computeVertexNormals();const o=new T3.Mesh(g,m);o.receiveShadow=true;root.add(o);
    }
    strip([[W,0,0],[-W,0,1]],asphalt,8);
    for(const s of [-1,1]){
      const at=(d,h,u)=>[s*(W+d),h,u];
      strip([at(-.14,.004,0),at(0,.038,.62),at(.13,.038,1)],kerb,2.5);
      strip([at(.02,.065,0),at(.02,.31,1)],rail,3.6);
      strip([at(.02,.313,0),at(.13,.313,1)],cap);
      strip([at(.13,.31,0),at(.13,-.26,1),at(-.32,-.26,1)],concrete);
    }
    // 起點格紋、發車框和跳台箭頭都在平直路段，寬度隨 T.open 變化。
    const marking=(s,len,draw)=>{
      const p=SIM.pose(T,0,s),tex=texture(768,512,draw);
      const m=new T3.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
      const o=new T3.Mesh(new T3.PlaneGeometry(W*2-.57,len),m);
      o.rotation.set(-Math.PI/2,0,p.th-Math.PI/2);o.position.set(p.x,p.h+.009,-p.y);root.add(o);
    };
    marking(1.3,5,(c,w,h)=>{
      c.fillStyle='#252931';c.fillRect(0,365,w,54);
      for(let i=0;i<18;i++)for(let j=0;j<2;j++){
        c.fillStyle=(i+j)%2?'#171b23':'#faf9ef';c.fillRect(i*w/18,365+j*27,w/18+.25,27);
      }
      for(let j=0;j<2;j++)for(let i=0;i<3;i++){
        const x=w/2+(i-1)*1.4*w/(2*W-.57),y=286-246*j;
        c.strokeStyle='#fffff1';c.lineWidth=7;c.stroke(new Path2D('M'+(x-90)+' '+(y+61)+'v-61h180v61'));
      }
    });
    for(const [s] of T.hills)marking(s-2,3.9,(c,w)=>{
      for(let i=0;i<3;i++)for(let j=0;j<3;j++){
        c.fillStyle=['#ffe178','#ffb221','#ff691a'][i];const x=w*(j+.5)/3;
        c.fill(new Path2D('M'+x+' '+(16+166*i)+'l102 75v49l-102 -75 -102 75v-49Z'));
      }
    });
    // 各彎入口的短煞車痕從直線帶進彎道，沿用道路取樣，避免跨彎懸空。
    const skid=finish('#1e2128',texture(128,512,(c,w,h)=>{
      const noise=SIM.rng(84);
      for(const x of [12,98])for(let j=0;j<18;j++){
        const g=c.createLinearGradient(0,0,0,h);
        g.addColorStop(0,'#0000');g.addColorStop(.42,'#0009');g.addColorStop(1,'#0000');
        c.fillStyle=g;c.fillRect(x+j,0,.45+noise()*.55,h);
      }
    }));
    skid.transparent=true;skid.opacity=.54;skid.depthWrite=false;
    skid.polygonOffset=true;skid.polygonOffsetFactor=-1;
    const marks=[],coords=[],faces=[];
    for(let i=1;i<n;i++){
      const bend=SIM.pose(T,0,T.s[i]).k;
      if(!bend||SIM.pose(T,0,T.s[i-1]).k)continue;
      const sign=Math.sign(bend);
      for(let j=0;j<=40;j++){
        const t=j/40,q=marks.length/3;
        for(const d of [-.46,.46]){
          const p=SIM.pose(T,d+sign*(t*t*1.6-1.15),T.s[i]-2.5+8*t);
          marks.push(p.x,p.h+.005,-p.y);coords.push(d<0?0:1,t);
        }
        if(j)faces.push(q-2,q-1,q,q,q-1,q+1);
      }
    }
    if(faces.length){
      const g=new T3.BufferGeometry();
      g.setAttribute('position',new T3.Float32BufferAttribute(marks,3));
      g.setAttribute('uv',new T3.Float32BufferAttribute(coords,2));g.setIndex(faces);g.computeVertexNormals();
      root.add(new T3.Mesh(g,skid));
    }
    const batches=new Map();
    const cube=new T3.BoxGeometry(1,1,1),cone=new T3.CylinderGeometry(.14,.5,1,10);
    const enamel=finish('#ffffff',null,.53,.13),paint=finish('#ffffff');
    const light=new T3.MeshBasicMaterial({color:0xffffff});
    const bridge=new T3.Group();bridge.name='port-viaduct';root.add(bridge);
    const dummy=new T3.Object3D();
    function put(x,y,z,w,h,d,color,yaw=0,m=paint,geo=cube,parent=root){
      const key=[geo.id,m.id,parent.id].join('/');
      if(!batches.has(key))batches.set(key,{geo,m,parent,data:[]});
      dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,yaw,0);dummy.updateMatrix();
      batches.get(key).data.push([dummy.matrix.clone(),lin(color)]);
    }
    const spot=(s,offset,h,w,l,d,col,m=paint,geo=cube)=>{
      const p=SIM.pose(T,offset,s);put(p.x,p.h+h,-p.y,w,l,d,col,p.th,m,geo);
    };
    const signs=(title,bg,fg,arrow=false)=>new T3.MeshBasicMaterial({map:texture(768,128,(c,w,h)=>{
      c.fillStyle=bg;c.fillRect(0,0,w,h);
      c.fillStyle=fg;c.fillRect(0,0,w,7);c.fillRect(0,h-7,w,7);
      c.font='italic 900 82px Arial';c.textAlign='center';c.fillText(title,w/2,94,arrow?460:700);
      if(arrow)for(const a of [0,1])for(let j=0;j<3;j++){
        c.save();c.translate(a*623+6+41*j,22);c.fill(new Path2D('M0 0h26l26 42 -26 42H0l26 -42Z'));c.restore();
      }
    })});
    const red=signs('STORM  RACER','#cf1735','#fff6ed'),navy=signs('PORT   /   07','#102432','#96eced',true);
    const left=signs('‹‹‹   LEFT   ‹‹‹','#162236','#ffce39'),right=signs('›››  RIGHT  ›››','#162236','#ffce39');
    for(const s of [-1,1]){
      for(let d=.45;d<T.len;d+=1.8){
        spot(d,s*(W+.105),.12,.095,.46,.12,'#525e68',enamel);
        spot(d,s*(W+.07),.35,.115,.075,.105,s>0?'#ffcb4b':'#f94330',light);
      }
      for(let d=3;d<T.len;d+=6){
        const p=SIM.pose(T,s*(W-.45),d);
        put(p.x,(p.h-1.88)/2,-p.y,.47,p.h+1.56,.54,'#8f979b',p.th);
      }
      for(let d=1;d<T.len;d+=7){
        const p=SIM.pose(T,0,d),bend=p.k*s<-.01;
        if(!bend && (d+6)%14!==0)continue;
        const off=s*(W+.32);
        for(const t of [-1,1]){
          spot(d+t,off,.25,.085,1,.09,'#414b55');
          spot(d+t,s*(W+.2),-.18,.15,.11,.37,'#66727c');
        }
        spot(d,off,.64,2.76,.5,.08,'#ffffff',bend?(p.k>0?left:right):s>0?red:navy);
      }
      for(const d of [3,4,5,19,20,21,22,23,39,40,41,95,96,97,142,143,144,183,184,185,210,211]){
        const z=s*(W+.42);
        spot(d,z,-.035,.53,.16,.78,'#6c7780');
        spot(d,z,.08,.34,.075,.34,'#2c333c');
        spot(d,z,.316,.28,.42,.28,'#fa5019',paint,cone);
        spot(d,z,.34,.215,.086,.215,'#fff3dd',paint,cone);
      }
    }
    // 斜向吊臂與貨櫃碼頭留在護欄以外。
    const boxes=['#b33831','#204065','#cc7a27','#087782','#536373'];
    const freight=finish('#ffffff',texture(256,128,(c,w,h)=>{
      c.fillStyle='#ebebeb';c.fillRect(0,0,w,h);
      for(let j=4;j<w;j+=9){
        c.fillStyle='#aaa';c.fillRect(j,4,3,120);c.fillStyle='#fff';c.fillRect(j+3,4,1,120);
      }
      c.strokeStyle='#777';c.lineWidth=6;c.strokeRect(0,0,w,h);
      c.fillStyle='#ffffffaa';c.fillRect(23,22,48,8);c.fillRect(23,36,31,5);
    }),.65,.18);
    const facade=finish('#ffffff',texture(256,512,(c,w,h)=>{
      const randLight=SIM.rng(201),glass=c.createLinearGradient(0,0,0,h);
      glass.addColorStop(0,'#d1e1ec');glass.addColorStop(.67,'#6888a6');glass.addColorStop(1,'#4a6583');
      c.fillStyle=glass;c.fillRect(0,0,w,h);
      for(let y=0;y<h;y+=20){
        for(let x=0;x<w;x+=16){
          c.fillStyle=randLight()>.95?'#ffefbbbf':randLight()>.6?'#effaff40':'#2935464d';
          c.fillRect(x,y,14,16);
        }
        c.fillStyle='#cdd9dc';c.fillRect(0,y+16,w,3);
      }
      for(let x=0;x<w;x+=64){c.fillStyle='#dee6eb';c.fillRect(x,0,4,h)}
    }));
    function quay(x,z,w,d){
      put(x,-.99,z,w,1.42,d,'#697683');
      for(let xx=x-w/2+2;xx<x+w/2-1.8;xx+=4.4){
        for(let i=0;i<2;i++){
          const h=1+Math.floor(rand()*3);
          for(let j=0;j<h;j++){
            const zz=z+(i-.5)*2.2;
            put(xx,.42+j*1.45,zz,4.15,1.4,2,boxes[Math.floor(rand()*boxes.length)],0,freight);
            for(const k of [-1,1])put(xx+k*1.85,.42+j*1.45,zz,.06,1.43,2.04,'#b1aca1',0,enamel);
          }
        }
      }
    }
    quay(38,11,37,9);quay(5,-43,26,9);quay(40,-16,23,8);quay(56,-43,28,8);
    for(const x of [26,47,64]){
      const z=x===64?-45:12;
      for(const dx of [-2.6,2.6]){
        put(x+dx,4.55,z,.48,10.1,.6,'#cf4834');
        put(x+dx,8.3,z,.56,.56,12,'#d9462d');
      }
      put(x,9.5,z,6.1,.72,.8,'#ee633e');put(x,8.2,z-5.6,5.8,.64,.7,'#e95b30');
      put(x,6.2,z-5.6,.07,3.9,.08,'#192737');put(x,4.25,z-5.6,1.1,.25,.32,'#faaa28');
    }
    for(let i=0;i<58;i++){
      const a=i*2.4,r=58+rand()*14,x=22+r*Math.cos(a),z=-28+r*Math.sin(a),h=5+rand()*23;
      put(x,h/2-2,z,4+rand()*5,h,5,i%2?'#96acbc':'#d6dde2',0,facade);
      put(x,h-1.55,z,3,1.2,3,'#4f7183');
    }
    // 高架橫跨發車直線，橋底淨空 4.9；橋墩不放在任何可行駛區。
    const vi=(x,y,z,w,h,d,color,m=paint)=>put(x,y,z,w,h,d,color,0,m,cube,bridge);
    for(const z of [6,-6,-18,-30,-42,-50,-62]){
      vi(13,1.42,z,1.4,6.1,1.15,'#88949d');vi(13,4.53,z,5.3,.82,1.4,'#a2adb5');
      vi(13,.22,z,1.55,.62,1.28,'#e69527');
    }
    vi(13,5.22,-28,6.4,.62,92,'#829398');
    for(const x of [9.85,16.15]){
      vi(x,5.69,-28,.27,.48,92,'#c1c9cb');
      vi(x,5.32,-28,.31,.18,92,'#ea5c35');
    }
    const gate=signs('STORM   /   07','#0b263e','#fff4d2',true);
    put(9.58,5.18,0,7.75,1.28,.15,'#ffffff',-Math.PI/2,gate,cube,bridge);
    put(16.42,5.18,-56,7.75,1.28,.15,'#ffffff',Math.PI/2,gate,cube,bridge);
    for(const {geo,m,parent,data} of batches.values()){
      const instances=new T3.InstancedMesh(geo,m,data.length);
      data.forEach(([matrix,color],i)=>{instances.setMatrixAt(i,matrix);instances.setColorAt(i,color)});
      instances.receiveShadow=true;instances.castShadow=m===paint||m===enamel||m===freight;
      parent.add(instances);
    }
    return root;
  }
  function stage(T,def=T.def){
    if(def.id==='open')return portStage();
    const id=def.theme,[index,sky,ground,key,sunI,hemi,floor]=places[id]||places.shop;
    const sc=new T3.Scene(),dispose=studio(sc),r=SIM.rng(77);
    const c={ground,sun:key,hemi,sunI,floor,wall:'#a4a7ad',skirt:'#666974'};
    sc.background=lin(sky);sc.fog=new T3.Fog(lin(sky),22,115);
    const sun=lights(sc,c);
    sun.position.set(-8,id==='roof'?7:14,9);
    sun.shadow.normalBias=.008;sun.shadow.bias=-.00028;
    const fill=new T3.DirectionalLight(lin(id==='temple'?'#ff9760':'#bdd9ff'),.23);
    fill.position.set(7,3,-10);sc.add(fill);
    const x=(Math.min(...T.x)+Math.max(...T.x))/2,z=-(Math.min(...T.y)+Math.max(...T.y))/2;
    let radius=0;
    for(let i=0;i<T.n;i++)radius=Math.max(radius,Math.hypot(T.x[i]-x,T.y[i]+z));
    radius+=9;
    const groundMesh=mesh(new T3.PlaneGeometry(200,200),mat(ground,{map:surface(id),roughness:id==='storm'?.38:.68,envMapIntensity:.14}),x,-.305,z);
    groundMesh.rotation.x=-Math.PI/2;groundMesh.castShadow=false;
    sc.add(groundMesh,track(T,c),jumps(T,id==='storm'));
    // 整圈共用一張貼圖，環境只放在最外車道之外。
    const backdrop=new T3.MeshBasicMaterial({color:lin(sky),side:T3.DoubleSide,fog:false});
    const geo=new T3.CylinderGeometry(radius,radius,radius*.29,126,1,true);
    const panorama=new T3.Mesh(geo,backdrop);
    // 起跑直線朝向各場地的主景。
    panorama.position.set(x,radius*.145-.34,z);panorama.rotation.y=Math.acos(-z/radius);sc.add(panorama);
    loadVenue(backdrop,index);
    const edge=mesh(new T3.CylinderGeometry(radius-.04,radius-.04,.17,128,1,true),mat('#423a37'),x,-.22,z);
    edge.castShadow=false;sc.add(edge);
    // 場邊安全標記牌，沿賽道法線取樣後，再以實際距離排除近旁的另一段車道。
    const markers=[];
    for(let i=6;i<T.n;i+=43){
      const side=(i%2?1:-1),a=T.th[i];
      const px=T.x[i]-side*3.45*Math.sin(a),pz=-T.y[i]-side*3.45*Math.cos(a);
      if(T.x.every((v,j)=>Math.hypot(v-px,T.y[j]+pz)>3.25)) markers.push([px,.034,pz,a]);
    }
    if(markers.length){
      const decal=MODELS.graphic(512,256,ctx=>{
        ctx.fillStyle='#171d29';ctx.fillRect(0,0,512,256);
        ctx.fillStyle='#ec1836';ctx.fillRect(0,0,512,14);
        ctx.fillStyle='#f6f6f8';ctx.font='italic 900 72px Arial';ctx.fillText('STORM RACER',26,129,454);
        ctx.fillStyle='#a5afc3';ctx.font='bold 42px Arial';ctx.fillText('CIRCUIT    /    0'+(index+1),34,205);
      });
      const sign=new T3.InstancedMesh(new T3.BoxGeometry(1.2,.66,.054),mat('#ffffff',{map:decal}),markers.length);
      const anchor=new T3.Object3D();
      markers.forEach(([x,y,z,a],i)=>{anchor.position.set(x,y,z);anchor.rotation.y=a;anchor.updateMatrix();sign.setMatrixAt(i,anchor.matrix);});
      sign.castShadow=true;sign.receiveShadow=true;sc.add(sign);
    }
    let update;
    if(id==='storm'){
      const pts=[];
      for(let i=0;i<1600;i++){
        const X=x+(r()-.5)*radius*2,Z=z+(r()-.5)*radius*2,Y=r()*18;
        pts.push(X,Y,Z,X+.15,Y+.6,Z);
      }
      const geom=new T3.BufferGeometry();geom.setAttribute('position',new T3.Float32BufferAttribute(pts,3));
      const rain=new T3.LineSegments(geom,new T3.LineBasicMaterial({color:lin('#c9ddfc'),transparent:true,opacity:.35,depthWrite:false}));
      sc.add(rain);const calm=matchMedia('(prefers-reduced-motion: reduce)');
      update=t=>{rain.position.y=calm.matches?0:-(t*19%5);};
    }
    return {scene:sc,sun,dispose,update};
  }
  // 由六面攝影棚反光板形成環境貼圖，無外部 HDR 依賴。
  function studio(sc,showroom=false) {
    const faces=Array.from({length:6},(_,i)=>{
      const c=document.createElement('canvas');c.width=c.height=256;
      const g=c.getContext('2d'),v=g.createLinearGradient(0,0,0,256);
      v.addColorStop(0,'#52617b');v.addColorStop(.55,'#111823');v.addColorStop(1,'#34343e');
      g.fillStyle=v;g.fillRect(0,0,256,256);
      if(i!==3){
        g.fillStyle=i===1?'#ffe2bd':'#f3f8ff';
        if(i===2){g.fillRect(14,20,228,48);g.fillRect(52,184,156,13);}
        else{g.fillRect(23,35,40,92);g.fillRect(68,35,8,92);g.fillRect(147,52,105,17);g.fillStyle='#96a2b2';g.fillRect(95,138,155,9);}
      }
      if(showroom&&i!==3){
        g.fillStyle='#090c13';g.fillRect(0,0,256,256);
        g.fillStyle='#aab9ce';g.fillRect(0,156,256,7);
        g.fillStyle='#fff6e5';g.fillRect(34,24,18,154);
        g.fillStyle='#dceaff';g.fillRect(183,14,7,114);
        if(i===2){g.fillStyle='#ffffff';g.fillRect(12,38,231,34);}
      }
      return c;
    });
    const env=new T3.CubeTexture(faces);env.encoding=T3.sRGBEncoding;env.needsUpdate=true;sc.environment=env;
    return ()=>env.dispose();
  }

  // 用首頁四個導輪、輪心與車鼻校正展示鏡頭。固定拍攝距離，依畫布比例調焦距，
  // 讓手機與桌機的前後輪透視一致。View 的相機也供比賽使用，每幀畫完還原。
  function displayLens(sc){
    const saved=new T3.PerspectiveCamera(),distance=7.5,angle=.458;
    sc.fog=new T3.Fog(lin('#11151c'),distance+.83,distance+3.25);
    let active=false,model,clearance=1.065;
    sc.onBeforeRender=(_renderer,_scene,cam)=>{
      if(!cam.isPerspectiveCamera||document.body.dataset.screen!=='garage')return;
      saved.copy(cam,false);active=true;
      const car=sc.children.find(o=>o.wheels);
      if(car&&car!==model){
        model=car;
        // 換裝後才量一次。高尾翼轉到畫面遠端時，多留垂直空間。
        const top=new T3.Box3().setFromObject(car).max.y;
        clearance=1.065+Math.max(0,top-.395)*2.35;
      }
      const height=Math.max(clearance,1.615/cam.aspect);
      cam.fov=Math.atan(height/(2*distance))*360/Math.PI;
      cam.zoom=1;
      const pitch=car?.userData.studioPitch??angle;
      cam.position.set(0,.147+distance*Math.sin(pitch),distance*Math.cos(pitch));
      cam.lookAt(0,.147,0);
      cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    };
    sc.onAfterRender=(_renderer,_scene,cam)=>{
      if(active){cam.copy(saved,false);active=false;}
    };
  }

  function garage() {
    const sc=new T3.Scene(), dispose=studio(sc,true);
    displayLens(sc);
    sc.background=lin('#11151c');
    const sun=lights(sc,{sun:'#fff9f4',ground:'#687691',hemi:.23,sunI:.86});
    sun.position.set(-2.6,4,2.1);sun.shadow.normalBias=.002;sun.shadow.bias=-.00018;
    Object.assign(sun.shadow.camera,{left:-1.22,right:1.22,bottom:-1.22,top:1.22,far:10});
    sun.shadow.camera.updateProjectionMatrix();
    const rim=new T3.DirectionalLight(lin('#cfdeff'),.81);rim.position.set(2,1.1,-3);sc.add(rim);
    const strip=new T3.DirectionalLight(lin('#fff4dd'),.29);strip.position.set(3,.45,1);sc.add(strip);
    const grid=MODELS.graphic(1024,1024,g=>{
      g.fillStyle='#202530';g.fillRect(0,0,1024,1024);
      for(let i=0;i<1024;i+=64){
        g.fillStyle=i%256===0?'#404956':'#303744';
        g.fillRect(i,0,1,1024);g.fillRect(0,i,1024,1);
        for(let j=0;j<1024;j+=64) {
          g.fillStyle='#5e6572';g.fillRect(i-3,j,7,1);g.fillRect(i,j-3,1,7);
        }
      }
      const random=SIM.rng(7);
      for(let i=0;i<70000;i++){g.fillStyle=random()>.45?'#ffffff0b':'#00000033';g.fillRect(random()*1024,random()*1024,1,1);}
    });
    grid.wrapS=grid.wrapT=T3.RepeatWrapping;grid.repeat.set(8,8);
    const floor=mesh(new T3.PlaneGeometry(16,16),mat('#929bad',{map:grid,roughness:.91,envMapIntensity:.025}),0,-.001,0);
    floor.rotation.x=-Math.PI/2;floor.castShadow=false;sc.add(floor);
    const marks=MODELS.graphic(1024,1024,g=>{
      g.translate(512,512);g.lineWidth=1;
      for(const r of [420,447]){
        g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.strokeStyle='#99accb75';g.stroke();
      }
      for(let i=0;i<180;i++){
        g.fillStyle=i%45===0?'#ee243c':'#b8c7d886';
        g.fillRect(-1,425,i%45===0?7:2,i%5===0?19:7);g.rotate(Math.PI/90);
      }
    });
    const dial=mesh(new T3.PlaneGeometry(2.2,2.2),new T3.MeshBasicMaterial({map:marks,transparent:true,depthWrite:false}),0,0,0);
    dial.rotation.x=-Math.PI/2;dial.castShadow=false;sc.add(dial);
    // 每次進入車庫先展示主視覺的斜前角度，再平滑接回原有轉速。
    // 沿用 View 傳來的角度變化，因此減少動態效果時仍保持靜止。
    let last,pose=-2.073;
    const update=t=>{
      const car=sc.children.find(o=>o.wheels);
      if(!car)return;
      const input=car.rotation.y;
      if(last!==undefined){
        const delta=input-last;
        pose+=delta*(Math.abs(delta)>.04?1:T3.MathUtils.smoothstep(t,2.4,3.5));
      }
      last=input;car.rotation.y=pose+(car.userData.studioYaw||0);
    };
    return {scene:sc,sun,dispose,update};
  }
  window.ART = Object.assign(window.ART || {}, { stage, garage, loop, road, jumps, lights, studio });
})();
