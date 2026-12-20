// 小旋風。尺寸以千分之一遊戲單位計，車頭為 +X。左右件共用母面。
CARKIT.bodies.b1 = {
  name: '小旋風', stock: ['#f5f4ef', '#d4222e', '#1f55c8'], rim: '#e9eaec',
  build(k) {
    const { T3, hi, far, dark, steel, glass } = k;
    const white = k.plain('c'), red = k.plain('r'), lining = k.plain('#303239');
    const count = (a,b,c) => hi ? a : far ? c : b;
    const mix = (a,b,t) => a + (b-a)*t;
    const clamp = x => Math.min(1, Math.max(0,x));
    const smooth = t => clamp(t)**2*(3-2*clamp(t));
    const pulse = x => Math.exp(-x*x);
    const grid = (n,fn) => Array.from({length:n+1},(_,i)=>fn(i/n));
    const range = (a,b,n) => grid(n,t=>mix(a,b,t));
    const last = a => a[a.length-1];
    const lower = ([x,y,z],h) => [x,y-h,z];
    // 每片面沿前後、內外方向取樣。分開的網格保留鈑件折角。
    function panel(rows, material, reverse=false, cut=null) {
      const indices=[], w=rows[0].length;
      const distinct=(p,q)=>p.some((v,i)=>v!==q[i]);
      for (let i=1;i<rows.length;i++) for (let j=1;j<w;j++) {
        if(cut && cut(i-1,j-1)) continue;
        const a=(i-1)*w+j-1;
        if(distinct(rows[i][j-1],rows[i][j]) && distinct(rows[i-1][j-1],rows[i][j-1])) indices.push(a,a+w,a+w+1);
        if(distinct(rows[i-1][j-1],rows[i-1][j]) && distinct(rows[i][j],rows[i-1][j])) indices.push(a,a+w+1,a+1);
      }
      const normals=[];
      const vec = p=>new T3.Vector3(...p);
      for(let i=0;i<rows.length;i++) for(let j=0;j<w;j++) {
        const r=rows[i], p=r[j];
        const u=vec(rows[Math.min(i+1,rows.length-1)][j]).sub(vec(rows[Math.max(i-1,0)][j]));
        const v=vec(r[Math.min(j+1,w-1)]).sub(vec(r[Math.max(j-1,0)]));
        const n=p.normal ? p.normal.clone() : u.cross(v).normalize();
        if(!n.lengthSq()) n.set(0,1,0);
        if(reverse) n.negate();
        normals.push(n);
      }
      for(const s of [1,-1]) {
        const g=new T3.BufferGeometry(), xyz=[], ns=[];
        for(const r of rows) for(const [x,y,z] of r) xyz.push(x/1000,y/1000,s*z/1000);
        for(const n of normals) ns.push(n.x,n.y,s*n.z);
        g.setAttribute('position',new T3.Float32BufferAttribute(xyz,3));
        g.setAttribute('normal',new T3.Float32BufferAttribute(ns,3));
        g.setIndex((s<0)!==reverse ? indices.slice().reverse() : indices);
        k.put(g,material);
      }
    }
    const seam=(a,b,m,rev=false)=>panel(a.map((p,i)=>[p.slice(),b[i].slice()]),m,rev);
    const lip=(e,h,m,rev=false)=>seam(e,e.map(p=>lower(p,h)),m,rev);
    // 車鼻的稜線逐漸融入座艙平台；後段的截面收成圓弧。
    const width=x=>x>0 ? 140-134*(x/680)**1.58 : 140-43*(x/495)**4;
    const spine=x=>268-.00036*Math.max(0,x)**2-.00031*Math.min(0,x)**2;
    const deck=(x,z)=>{
      const v=z/width(x);
      const fairing=23*pulse((x+218)/109)*pulse(z/73);
      return spine(x)+fairing-(23+8*pulse(x/240))*v*v*(1-smooth((x-100)/210))
        -(30-12*pulse((x-365)/91))*Math.tanh(width(x)/75)*v*smooth((x-100)/210);
    };
    const cockpit=x=> {
      const t=clamp((240-x)/456);
      const a=Math.sqrt(Math.max(0,t*(1-t)));
      return [235*a*t**.46, 294*a*t**.56];
    };
    const stations=(...pairs)=>pairs.flatMap(([x,n],i)=>i?range(pairs[i-1][0],x,n).slice(1):[x]);
    const xs=stations([680],[610,count(9,5,2)],[240,count(48,26,12)],[120,count(15,9,4)],[60,count(8,4,2)],
      [18,count(6,3,2)],[-22,count(5,3,1)],[-70,count(6,3,2)],[-110,count(5,3,1)],
      [-158,count(6,3,2)],[-198,count(5,3,1)],[-213,count(4,2,1)],[-216,1],[-495,count(35,18,7)]);
    const us=count(16,7,3);
    // 使用原曲面的微分法線，開孔和不等距網格不影響烤漆反光。
    function normalAt(fn,x,t,p) {
      const slope=(a,b)=>new T3.Vector3(...a).sub(new T3.Vector3(...b));
      const u=slope(fn(x-.05,t),fn(x+.05,t));
      const v=slope(fn(x,t+.0002),fn(x,t-.0002));
      p.normal=u.cross(v).normalize();
      return p;
    }
    const deckPoint=(x,z)=>[x,deck(x,z),z];
    // 車號和 V 形主色共用車鼻俯視投影，白框留出一圈底漆。
    const outside=x=>205+36*pulse((x+144)/162)+109*pulse((x-330)/178)+49*smooth((x-410)/200)-52*smooth((-x-165)/330);
    const aftFlash=grid(58,u=>{
      const x=mix(-241,-477,u), z=outside(x);
      return [x,z-6-50*u-34*Math.sin(u*Math.PI),z-6-50*u+7*Math.sin(u*Math.PI)];
    });
    const stripe=grid(96,t=>{
      const x=mix(688,-90,t), z=width(x);
      const edge=cockpit(x)[0]+11*clamp((240-x)/49);
      return [x,x>=240?-3:edge,mix(z+1-7*pulse((x-255)/153),edge,smooth((235-x)/325))];
    });
    function ribbon(rows,c) {
      return [c,rows.map(([x,a])=>[x,a]).concat(rows.map(([x,a,b])=>[x,b]).reverse())];
    }
    const nose=k.paint({proj:'top',shapes:[
      ribbon(stripe,'r'),ribbon(aftFlash,'r'),
      ...k.text('07',{from:'front',at:[352,0],h:81,slant:.20,bold:1.40,gap:2.10})
        .map(([c,pts,o])=>[c,pts.map(([x,z])=>[352+(x-352)*1.15-.0019*z*z,z*.82]),o])
    ]});
    const main=xs.map(x=>grid(us,t=>{
      const z=mix(cockpit(x)[0],width(x),t);
      return normalAt(deckPoint,x,z,deckPoint(x,z));
    }));
    panel(main,nose);
    lip(main[0],11,nose);
    const tip=main.filter(r=>r[0][0]>=610);
    lip(tip.map(last),11,white);
    panel(tip.map(r=>r.map(p=>lower(p,11))),white,true);
    const cabin=xs.filter(x=>x<=240&&x>=-216);
    function bubble(x,t) {
      const [w,h]=cockpit(x), a=t*Math.PI/2, z=w*Math.sin(a);
      return [x,deck(x,z)+h*Math.cos(a),z];
    }
    const canopy=cabin.map(x=>grid(count(28,15,7),t=>{
      const p=bubble(x,t);
      return normalAt(bubble,Math.min(239.9,Math.max(-215.9,x)),t,p);
    }));
    panel(canopy,glass);
    const sill=canopy.map(last);
    // 窗框橫向包住玻璃，尖端和後緣沿中心線向外延展。
    const frame=sill.map(([x,y,z])=>{
      const d=11*smooth((x-125)/115)-14*smooth((-x-160)/56);
      const w=11*clamp(z/26);
      return [[x,y,z],[x+d*.23,y+3,z+w*.23],[x+d*.55,y+3.5,z+w*.55],
        [x+d,deck(x+d,z+w)-1,z+w]];
    });
    seam(frame.map(r=>r[0]),frame.map(r=>r[1]),dark);
    panel(frame.map(r=>r.slice(1)),white);
    panel(sill.map(([x,y,z])=>[[x,y,z],[x,192,z*.84],[x,192,0]]),lining,true);
    if(!far) {
      for(const s of [-1,1]) {
        k.box(22,80,13,dark,-82,241,s*39,.28);
        k.box(8,77,11,red,-79,251,s*21,.28);
      }
      k.box(110,17,85,lining,-36,200,0);
      k.box(24,90,76,lining,-94,247,0,.28);
      k.box(22,36,52,dark,-107,297,0,.28);
      k.box(40,53,88,dark,99,216,0);
      const wheel=new T3.TorusGeometry(.023,.003,6,20);
      wheel.rotateY(Math.PI/2).rotateZ(-.38).translate(.056,.24,0);
      k.put(wheel,dark);
      k.box(37,7,7,steel,73,232,0,-.4);
      k.box(6,5,45,dark,56,240,0,-.38);
      k.box(6,20,6,dark,52,230,0,-.38);
    }
    // 獨立輪拱與肩部。輪拱只搭在胎面內側，兩端收回車身。
    const strength=x=>smooth((x-59)/157);
    const inner=x=>width(x)+(49+122*(x/610)**2)*smooth((x+135)/340)+26*(1-smooth((x+135)/340));
    const edgeY=x=>deck(x,width(x));
    const crown=x=>296-(x>316?.00225:.00112)*(x-316)**2;
    const depth=x=>51-43*smooth((x-395)/215);
    function fender(x,t) {
      const z=mix(inner(x),outside(x),t);
      const v=(z-width(x))/(outside(x)-width(x));
      const belt=edgeY(x)+12*Math.sin(v*Math.PI)-v*16;
      const fall=depth(x);
      const roof=crown(x)-fall*((t-.62)/.62)**2;
      return [x,mix(belt,roof,strength(x)),z];
    }
    // 雙色帶沿拱頂走，尖爪處起筆，後段貼著輪眉的弧線展開。
    const band=grid(92,u=>{
      const x=mix(572,164,u);
      const mid=.37+.19*Math.sin(Math.PI*u)-.27*smooth((u-.58)/.42);
      const w=(.003+.315*smooth(u/.49))*(1-smooth((u-.66)/.34));
      const z=t=>mix(inner(x),outside(x),t);
      return [x,z(mid-w),z(mid-.045*w),z(mid+.045*w),z(mid+w)];
    });
    const arch=k.paint({proj:'top',shapes:[
      ribbon(band.map(([x,a,b])=>[x,a,b]),'b'),
      ribbon(band.map(([x,a,b,c,d])=>[x,c,d]),'r'),
      ribbon(aftFlash,'r')
    ]});
    const shoulder=k.paint({proj:'top',shapes:[ribbon(aftFlash,'r')]});
    const fx=xs.filter(x=>x<=610);
    // 在肩膀原有的網格上挖三個斜口，共用開口四周的邊線。
    const across=count(24,12,6);
    const pods=fx.map(u=>grid(across,t=>{
      const offset=56*smooth((120-u)/102)*smooth((u+320)/122);
      const x=u-offset*t;
      return normalAt(fender,x,t,fender(x,t));
    }));
    const cuts=[18,-70,-158].map(x=>[fx.indexOf(x),fx.indexOf(x-40)]);
    const l=across/6, r=across-l;
    panel(pods,arch,false,(i,j)=>j>=l && j<r && cuts.some(([a,b])=>i>=a && i<b));
    for(const [a,b] of cuts) {
      const open=pods.slice(a,b+1).map(row=>row.slice(l,r+1));
      const pit=open.map(row=>row.map(([x,y,z])=>[x-8,y-28,z]));
      panel(pit,dark);
      for(const edge of [g=>g[0],g=>last(g),g=>g.map(row=>row[0]),g=>g.map(last)]) {
        const top=edge(open), ledge=top.map(p=>lower(p,4));
        seam(top,ledge,white);
        seam(ledge,edge(pit),lining);
      }
    }
    const rim=pods.map(last);
    const hem=rim.map(([x,y,z])=>{
      // 前懸在遊戲中會縮短，依縮短後的位置開輪孔。
      const reach=x<=400 ? x : 400+(x-400)/(1+(x-400)/400);
      const arc=115+Math.sqrt(Math.max(0,144**2-(reach-331)**2));
      const h=mix(171-20*pulse(x/112),arc-35*smooth((x-493)/117),smooth((x-140)/66));
      return [x,Math.min(y-9,h),z-3*smooth((610-x)/65)];
    });
    const arris=rim.map(([x,y,z],i)=>[x,y-Math.min(9,(y-hem[i][1])*.48),z+2*smooth((610-x)/65)]);
    seam(rim,arris,white);
    seam(arris,hem,white);
    const inside=hem.map(([x,y,z])=>[x,y-3-3*smooth((x-560)/50),z-10*smooth((610-x)/50)]);
    seam(hem,inside,lining);
    // 內縮的裙邊把腰線接到底盤，輪窩則保留開放。
    const junction=inside.findIndex(([x])=>x<=180);
    const sides=inside.slice(junction);
    const rail=sides.map(([x,y,z])=>[x,109,Math.min(z-10,159+23*pulse((x+300)/110))]);
    seam(sides,rail,dark);
    const floor=rail.map(([x,y,z])=>[x,92,Math.min(z-12,121)]);
    seam(rail,floor,lining);
    seam(floor,floor.map(([x,y])=>[x,y,0]),dark);
    const front=inside.slice(0,junction+1);
    const flange=front.map(([x,y,z])=>[x-15*smooth((x-560)/50),y-4*smooth((610-x)/50),Math.min(250,z-7)]);
    seam(front,flange,white);
    // 輪拱內襯向內退到輪胎後面，保留胎側的淨空。
    const archWall=flange.filter(([x])=>x<=493);
    seam(archWall,archWall.map(([x,y,z])=>[x,Math.min(y-7,139),z-8]),lining);
    const foot=pods[0].map(([x,y,z])=>[x,80,z]);
    seam(pods[0],foot,white);
    lip(foot,6,lining);
    const sole=foot.map(([x,y,z])=>[x-26,74,z]);
    seam(foot.map(p=>lower(p,6)),sole,lining);
    seam([lower(pods[0][0],12),lower(foot[0],6)],
      [lower([584,pods[0][0][1],foot[0][2]],11),sole[0]],lining,true);
    // 拱口邊緣向後退，留下能直接望見底板的通道。
    function valley(x,t) {
      const a=fender(x,0), b=edgeY(x);
      const z=mix(width(x),a[2],t);
      const v=(z-width(x))/(outside(x)-width(x));
      const belt=b+12*Math.sin(v*Math.PI)-16*v;
      const dip=(49-39*smooth((x-327)/155))*4*t*(1-t);
      return [x,mix(belt,mix(b,crown(x)-depth(x),t)-dip,strength(x)),z];
    }
    const channels=fx.map(u=>grid(count(30,16,8),v=>{
      const t=mix(v,(1-Math.cos(Math.PI*v))*.5,smooth((u-280)/300));
      const x=u-165*Math.sqrt(4*t*(1-t))*smooth((u-291)/319);
      return normalAt(valley,x,t,valley(x,t));
    }));
    panel(channels,shoulder);
    lip(channels[0],12,white);
    const returnLip=channels[0].map(p=>lower(p,12));
    seam(returnLip,returnLip.map(([x,y,z])=>[x-20,y-3,z]),lining);
    const aft=[...last(main),...last(channels).slice(1),...last(pods).slice(1)];
    // 尾端以一道回折唇包住內縮的深色散熱口。
    const cap=aft.map(([x,y,z])=>[x,y-13,z*.973]);
    const recess=cap.map(([x,y,z])=>[x+10,y-7,z*.944]);
    const base=cap.map(([x,y,z])=>[x+10,113,z*.917]);
    const bottom=cap.map(([x,y,z])=>[x,109,z*.90]);
    seam(aft,cap,white,true);
    seam(cap,recess,lining,true);
    seam(recess,base,dark,true);
    seam(base,bottom,lining,true);
    const keel=bottom.map(([x,y,z])=>[x,92,z*last(floor)[2]/last(bottom)[2]]);
    seam(bottom,keel,dark,true);
    seam([last(cap),last(recess),last(base),last(bottom)],
      [last(arris),last(hem),last(inside),last(rail)],lining,true);
    seam([last(aft),last(cap)],[last(aft),last(arris)],white,true);
    seam([last(bottom),last(keel)],[last(rail),last(floor)],dark,true);
    for(const h of [124,137]) k.box(6,4,199,lining,-488,h,0);
    for(const z of [56,112]) k.blade([[-481,119],[-508,94],[-484,85],[-418,88],[-417,102]],z,7,dark);
    // 雙斜撐和主翼，單獨封閉上下表面。
    k.blade([[-198,218],[-284,201],[-470,413],[-421,419]],108,14,white);
    k.blade([[-204,229],[-222,241],[-302,222],[-308,212],[-274,211]],108,23,lining);
    const type=(word,z,fill)=>k.text(word,{
      from:'rear',at:[-500,z],h:81,fill,bold:1.37,slant:.20,gap:2.22
    }).map(([c,pts,o])=>[c,pts.map(([x,v])=>[-500+(x+500)*1.91,z+(v-z)*.86]),o]);
    const wing=k.paint({proj:'top',shapes:[
      ...type('GALE',-84,'b'),...type('07',160,'r')
    ]});
    const span=[0,114,216,310].map(z=>[
      [-366,439,z],[-372,445,z],[-628,405,z],[-634,400,z],
      [-634,378,z],[-628,374,z],[-372,414,z],[-366,418,z]
    ]);
    for(let i=0;i<8;i++) seam(span.map(r=>r[i]),span.map(r=>r[(i+1)%8]),i===1?wing:white,true);
    k.blade([[-289,334],[-349,535],[-701,482],[-641,281]],311,16,red);
  }
};
