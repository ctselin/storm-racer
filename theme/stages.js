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
  function stage(T,def=T.def){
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
    sc.add(groundMesh,track(T,c));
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
        // 高窄的兩條反光板讓車漆、煙燻座艙及金屬輪緣有不同寬度的高光。
        g.fillStyle='#060811';g.fillRect(0,155,256,45);
        g.fillStyle='#fff5e4';g.fillRect(170,38,18,151);
        g.fillStyle='#adc6ec';g.fillRect(194,38,4,151);
        g.fillStyle='#ffffff';g.fillRect(3,110,95,8);
        if(i===2)g.fillRect(65,82,17,159);
      }
      return c;
    });
    const env=new T3.CubeTexture(faces);env.encoding=T3.sRGBEncoding;env.needsUpdate=true;sc.environment=env;
    return ()=>env.dispose();
  }

  function garage() {
    const sc=new T3.Scene(), dispose=studio(sc,true);
    sc.background=lin('#11151c');sc.fog=new T3.Fog(lin('#11151c'),3.65,6.6);
    const sun=lights(sc,{sun:'#fff5e9',ground:'#798299',hemi:.32,sunI:.71});
    sun.position.set(2.1,4,1.4);sun.shadow.normalBias=.003;sun.shadow.bias=-.00025;
    Object.assign(sun.shadow.camera,{left:-1.22,right:1.22,bottom:-1.22,top:1.22,far:10});
    sun.shadow.camera.updateProjectionMatrix();
    const rim=new T3.DirectionalLight(lin('#cfdeff'),.64);rim.position.set(-2,1.3,-3);sc.add(rim);
    const strip=new T3.DirectionalLight(lin('#fff4dd'),.32);strip.position.set(-1,.45,3);sc.add(strip);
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
    const floor=mesh(new T3.PlaneGeometry(16,16),mat('#d3d6e1',{map:grid,roughness:.86,envMapIntensity:.27}),0,-.001,0);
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
    return {scene:sc,sun,dispose};
  }
  window.ART = Object.assign(window.ART || {}, { stage, garage });
})();
