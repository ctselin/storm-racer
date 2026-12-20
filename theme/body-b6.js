// 小黃 88。尺寸為千分之一，車頭為 +X。
CARKIT.bodies.b6 = {
  name: '小黃', stock: ['#f7b500', '#bec7d2', '#ed2027'], rim: '#cdd3da',
  build(k) {
  const {T3:T, hi, far, box, put, plain, glass, dark} = k;
  const gold='#f7b500', silver='#bec7d2', scarlet='#ed2027', paper='#fffef6';
  const yellow=plain(gold), trim=plain(silver), red=plain(scarlet,{emissive:'#840503',emissiveIntensity:.45}), white=plain(paper);
  const ink=plain('#101622'), graphite=plain('#475263');
  const steel=trim;
  const {PI, sin, cos, sqrt, abs} = Math, sides = [-1,1], n = (a,b,c) => far ? a : hi ? c : b;
  const seq = (steps, fn) => Array.from({length:steps+1}, (_,i)=>fn(i/steps,i));
  const mix = (a,b,t) => t===1?b:a+(b-a)*t;
  // 門縫沿著前後輪拱退讓。左右側各自投影，字的斜度由字形工具處理。
  const black='#101725', ruby='#e31521', blue='#075ac3';
  function joint(points,w=2.4) {
    return ['#936417',[...points.map(([x,y])=>[x-w/2,y]),...points.slice().reverse().map(([x,y])=>[x+w/2,y])]];
  }
  const label=(word,x,y,h,fill,slant=0,bold=1.25)=>k.text(word,{
    proj:'side',at:[x,y],h,fill,slant,bold,gap:2
  });
  const marks=[
    joint([[-42,284],[-40,242],[-41,182],[-43,96]]),
    joint([[229,288],[210,260],[192,221],[180,176],[175,120],[168,95]]),
    joint([[-270,286],[-252,265],[-227,241],[-204,211],[-187,172],[-177,126],[-171,95]]),
    ...label('88',72,198,58,black,.22,1.32),
    [blue,[[-10,136],[26,136],[35,150],[-1,150]]],
    [ruby,[[112,136],[145,136],[154,150],[121,150]]],
    ...label('TAXI',73,143,20,black,.14,1.21),
    ...label('8',-151,203,26,ruby),...label('8',-151,168,26,ruby)
  ];
  const skin=k.paint({base:gold,proj:'side',shapes:marks});
  // 前蓋摺線收向燈組內角，後蓋沿短尾的輪廓收邊。
  function seam(color,curve,width) {
    const trace=seq(40,curve);
    return [color,[...trace,...trace.slice().reverse().map(([x,z])=>[x,z+width])]];
  }
  const lids=k.paint({base:gold,proj:'top',shapes:[
    seam('#cb8d08',t=>[287+281*t,237-42*t-34*t*t],2.4),
    seam('#ffcf34',t=>[298+260*t,231-40*t-31*t*t],3.8),
    seam('#c98f11',t=>[-349-217*t,233-20*t-24*t*t*t],2.4)
  ]});
  // 前投影以 z 為水平軸。背面字樣左右翻轉一次，從車尾看就是正向。
  function sign(word,y,h,rear) {
    const letters=k.text(word,{proj:'front',at:[0,y],h,fill:ruby,slant:0,bold:1.31,gap:1.96});
    const shapes=rear?letters.map(([color,pts,opt])=>[color,pts.map(([z,y])=>[-z,y]),opt]):letters;
    return k.paint({base:paper,proj:'front',shapes});
  }
  const glow=sign('TAXI',502,43,false), rearGlow=sign('TAXI',502,43,true);
  const frontPlate=sign('88',138,30,false),rearPlate=sign('88',167,30,true);
  // 用共用頂點的網格接合曲面，閉環共用起點的法線。
  function grid(rows, mat, reverse=false, loop=false) {
    const p=[], ix=[], w=rows[0].length;
    const same=(a,b)=>p[a*3]===p[b*3] && p[a*3+1]===p[b*3+1] && p[a*3+2]===p[b*3+2];
    for(const row of rows) for(const [x,y,z] of row) {
      p.push(Math.fround(x/1000),Math.fround(y/1000),Math.fround(z/1000));
    }
    for(let i=1;i<rows.length;i++) for(let j=loop?0:1;j<w;j++) {
      const d=i*w+j, c=j?d-1:d+w-1, a=c-w,b=d-w;
      // 收尖處與閉環接點只留下有面積的三角形。
      if(!same(a,b) && !same(b,d) && !same(a,d)) ix.push(a,b,d);
      if(!same(a,c) && !same(c,d) && !same(a,d)) ix.push(a,d,c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p,3));
    g.setIndex(reverse ? ix.reverse() : ix);
    put(g,mat);
  }
  // 圓角實體。座標為局部寬、高、深度，容許沿車身曲率彎折。
  function pad(w,h,d,r,m,map,bevel=2,segments=n(1,3,6),flip=false) {
    const cuts=far?(w>120?3:1):w>105?Math.ceil(w/(hi?25:48)):1;
    // 成對的上下緣跨接成面，長飾條會沿著保桿彎曲。
    function edge(q,b) {
      const line=[], a=w/2-r, c=h/2-r;
      for(let j=0;j<segments;j++) {
        const t=j*PI/2/segments;
        line.push([-a-(r-b)*cos(t),c+(r-b)*sin(t)]);
      }
      line.push(...seq(cuts,t=>[mix(-a,a,t),h/2-b]));
      line.push(...line.slice(0,segments).reverse().map(([x,y])=>[-x,y]));
      const top=line.map(([u,v])=>map(u,v,q)), bot=line.map(([u,v])=>map(u,-v,q));
      return {top,bot,loop:[...bot,...top.slice().reverse()]};
    }
    const t=d/2, b=far?0:Math.min(bevel,r*.8,t*.8);
    const lo=edge(-t,b),up=edge(t,b);
    grid(b?[lo.loop,edge(b-t,0).loop,edge(t-b,0).loop,up.loop]:[lo.loop,up.loop],m===glow?white:m,!flip,true);
    grid([up.bot,up.top],m,!flip);
    grid([lo.bot,lo.top],m===glow?rearGlow:m,flip);
  }

  // 以遊戲中的輪心為基準，將外側半拱還原到壓縮前的座標。
  const rawX=x=>abs(x)<=400?x:Math.sign(x)*(400+(abs(x)-400)/(1-(abs(x)-400)/400));
  const arch=n(12,24,48), cross=n(4,10,21), turn=n(6,15,32), roll=n(3,7,14);
  const end=490, sill=64;
  const hood=x=>288+15*Math.exp(-(((abs(x)-350)/145)**2))-.00075*Math.max(0,x-319)**2-.00048*Math.max(0,-x-357)**2+9*Math.exp(-(((x+552)/36)**2));
  const crown=(x,z)=>hood(x)-12*(z/286)**2+13*(z/286)**4*Math.exp(-(((x-460)/130)**2));
  const stations=[[-end,sill]];
  for(const axle of [-331,331]) {
    if(axle>0) stations.push(...seq(n(4,12,24),t=>[mix(-193,193,t),sill]).slice(1,-1));
    const opening=seq(arch,t=>[rawX(axle-138*cos(t*PI)),115+138*sin(t*PI)]);
    stations.push([opening[0][0],sill],...opening,[opening.at(-1)[0],sill]);
  }
  stations.push([end,sill]);
  // 面板以同一條肩線連接。a 自端面中央繞至車側，q 自肩線向下。
  function section(x,s,a=PI/2) {
    const u=Math.sign(x)*cos(a), v=sin(a);
    const X=x+(89-23*v*v)*u, Z=286*v, h=crown(X,Z);
    const drop=26+3*u*u, belt=h-drop;
    const edge=q=>[X+43*u*sin(q),h-drop*(1-cos(q)),s*(Z+59*v*sin(q))];
    const wall=y=>{
      const t=(belt-y)/(belt-sill), d=3*sin(PI*t)-7*t**4;
      return [x+(132-23*v*v+d)*u,y,s*(345+d)*v];
    };
    return {edge,wall,belt};
  }
  const angles=seq(turn,t=>PI*t/2);
  for(const s of sides) {
    const xs=stations.filter(([x],i)=>!i||x!==stations[i-1][0]);
    grid(xs.map(([x])=>seq(cross,t=>[x,crown(x,286*t),s*286*t])),lids,s<0);
    function panel(rows,rev,mat) {
      grid(rows.map(([p])=>seq(roll,t=>p.edge(PI*t/2))),mat,rev);
      const cut=(p,y)=>{
        const x=p.wall(115)[0];
        return y>sill?y:mix(92,x>0?161:137,Math.max(0,Math.min(1,(abs(x)-end)/64)));
      };
      grid(rows.map(([p,y])=>seq(n(2,5,10),t=>p.wall(mix(p.belt,cut(p,y),t)))),mat,rev);
      if(rows.every(([,y])=>y===sill)) grid(rows.map(([p,y])=>seq(n(1,3,5),t=>p.wall(mix(cut(p,y),y,t)))),trim,rev);
    }
    let strip=[];
    stations.forEach(([x,y],i)=>{
      if(i && x===stations[i-1][0]) {panel(strip,s<0,skin);strip=[];}
      strip.push([section(x,s),y]);
    });
    panel(strip,s<0,skin);
    for(const f of sides) {
      const rev=f*s>0;
      grid(angles.map(a=>seq(cross,t=>{
        const x=f*(end+(89-23*sin(a)**2)*t*cos(a)),z=286*t*sin(a);
        return [x,crown(x,z),s*z];
      })),lids,rev);
      const rows=angles.map(a=>[section(f*end,s,a),sill]);
      panel(rows,rev,yellow);
      grid(rows.map(([p])=>[[f*end,sill,0],p.wall(sill)]),dark,!rev);
    }
    for(const axle of [-331,331]) {
      const path=[[0,sill],...seq(arch,t=>[PI*t,115]),[PI,sill]];
      const lip=path.map(([a,y])=>[[138,253],[138,358],[141,367],[147,370],[155,362],[165,342],[168,320]].map(([r,z])=>
        [rawX(axle-r*cos(a)),y+r*sin(a),s*z]));
      grid(lip.map(row=>row.slice(0,2)),dark,s>0);
      grid(lip.map(row=>[[axle,100,s*253],row[0]]),dark,s>0);
      grid(lip.map(row=>row.slice(1)),yellow,s>0);
    }
    // 門檻底板回封到內側，保桿與輪井相接。
    for(const [l,r] of [[-end,rawX(-469)],[-193,193],[rawX(469),end]]) {
      grid([l,r].map(x=>[[x,sill,s*252],section(x,s).wall(sill)]),dark,s>0);
    }
    box(382,28,94,dark,0,72,s*294);
  }
  box(990,38,512,dark,0,84,0);
  // 前、後擋風玻璃和車側窗沿同一組水平截線上升。
  const across=n(4,11,19), corner=n(3,7,14);
  const cabin=t=>[352-119*t-62*t*t,411-74*t-73*t*t,310-36*t-31*t*t,250+184*t];
  const ts=[.22,.255,...seq(n(3,8,16),t=>mix(.32,.85,t)),.90,.94];
  const levels=[.05,...ts,1];
  function pane(point,rev,wide) {
    const cols=seq(wide?2*across:across,t=>t);
    const inner=t=>(wide?.022:.033)+(wide?.05:.106)*Math.max(0,1-Math.min(t-.22,.94-t)*(t<.5?10:4.8))**2;
    const line=(t,b)=>cols.map(u=>point(mix(b,1-b,u),t));
    grid(ts.map(t=>line(t,inner(t))),glass,rev);
    for(const e of [0,1]) {
      const end=e?.94:.22;
      const border=[0,...cols.map(u=>mix(inner(end),1-inner(end),u)),1];
      grid([e||.05,end].map(t=>border.map(u=>point(u,t))),ink,e?!rev:rev);
      grid(ts.map(t=>[point(e,t),point(e?1-inner(t):inner(t),t)]),ink,e?!rev:rev);
    }
  }
  const bend=(f,d,z,y,t,s)=>[f*(d-32-11*t-(f>0?33:57)*t*t),y,s*(z-32*(1-t)**2)];
  const span=(f,d,z,y,v)=>[f*(d-32*v*v),y,v*(z-32)];
  for(const f of sides) {
    pane((u,t)=>{
      const [front,back,z,y]=cabin(t);
      return span(f,f>0?front:back,z,y,u*2-1);
    },f>0,true);
    for(const s of sides) grid(levels.map(t=>{
      const [front,back,z,y]=cabin(t);
      return seq(corner,u=>bend(f,f>0?front:back,z,y,u,s));
    }),yellow,s*f>0);
  }
  for(const s of sides) {
    for(const f of sides) pane((u,t)=>{
      const [a,b,z,y]=cabin(t),split=-44+16*t;
      return [f>0?mix(split+13,a-76,u):mix(100-b,split-13,u),y,s*z];
    },s<0,false);
    grid(levels.map(t=>{
      const [a,b,z,y]=cabin(t),x=-44+16*t;
      return [[x-13,y,s*(z-11)],[x-13,y,s*z],[x+13,y,s*z],[x+13,y,s*(z-11)]];
    }),ink,s<0,true);
  }
  function ring(a,b,z,y) {
    const loop=[];
    for(const f of [1,-1]) {
      const d=f>0?a:b;
      const line=seq(2*across,u=>span(f,d,z,y,f*(2*u-1)));
      const edge=seq(corner,u=>bend(f,d,z,y,u,f));
      loop.push(...edge.slice(1).reverse().map(([x,h,v])=>[x,h,-v]),...line,...edge.slice(1));
    }
    return loop;
  }
  const roof=seq(roll,t=>{
    const q=PI*t/2, d=34*(1-cos(q)) + 11*sin(q);
    return ring(171-1.55*d,264-1.4*d,243-d*.79,434+16*sin(q));
  });
  grid(roof,yellow,true,true);
  grid(seq(roll,t=>roof.at(-1).map(([x,y,z])=>[mix(x,-50,t),y+11*(2-t)*t,z*(1-t)])),yellow,true,true);
  const base=ring(...cabin(.302)).map(([x,y,z])=>[x*.98,y,z*.979]);
  const ledge=ring(...cabin(.215)).map(([x,y,z])=>[x*.986,y,z*.975]);
  grid([ledge,base.map(([x,y,z])=>[x,y-3,z*.995]),base],dark,true,true);
  grid(seq(n(3,7,13),t=>base.map(([x,y,z])=>[mix(x,-40,t),y+16*(2-t)*t,z*(1-t)])),dark,true,true);
  box(210,14,345,dark,-47,436,0);
  for(const s of sides) {
    box(45,76,139,ink,-50,345,s*127,.18);
    box(37,43,84,dark,-60,397,s*127,.18);
    box(35,58,135,ink,-227,339,s*126,.18);
  }
  box(68,27,398,dark,218,315,0);
  for(const s of sides) {
    const mirror=(u,v,d)=>[211+d-.22*u,328+v+.10*u,s*(347+u)];
    box(30,19,77,ink,217,309,s*312);
    pad(72,43,47,19,ink,mirror,7,n(1,4,7),s<0);
    pad(74,32,49,14,trim,(u,v,d)=>mirror(u,v+9,d+3),6,n(1,4,7),s<0);
    if(!far) pad(56,28,12,12,graphite,(u,v,d)=>mirror(u,v,d-23),3,3,s<0);
  }
  // 側窗下緣的細飾條與後三角窗
  for(const s of sides) {
    pad(527,10,16,4,ink,(u,v,d)=>[u-19,284+v,s*(302+d)],2,n(1,2,4),s>0);
    const post=seq(n(2,7,12),t=>{
      const a=.19+.775*t, [,,z,y]=cabin(a), x=-213+71*t;
      return [[x-5,y,s*(z-9)],[x-5,y,s*(z+3)],[x+5,y,s*(z+3)],[x+5,y,s*(z-9)]];
    });
    grid(post,ink,s<0,true);
  }
  // 上下格柵和沿保桿彎曲的飾件。
  function fascia(f,z,y,w,h,d,o,r,m,taper=0,tilt=0) {
    pad(w,h,d,r,m,(u,v,q)=>{
      const a=z+u*(1+taper*v);
      return [f*(end+(135-23*(a/345)**2)*sqrt(1-(a/345)**2)+o+q),y+v+u*tilt,a];
    },3,n(1,3,5),f<0);
  }
  fascia(1,0,113,409,90,34,1,21,ink,-.0044);
  fascia(1,0,196,316,43,31,0,11,ink,.004);
  for(const y of [188,203]) fascia(1,0,y,284+(y-193)*1.3,8,16,16,3,steel);
  if(!far) for(const y of [85,99,113,127,141]) fascia(1,0,y,384-(y-105)*1.77,8,15,13,3,graphite);
  for(const s of sides) {
    fascia(1,s*263,118,41,59,28,0,11,ink,.008,-.13*s);
    fascia(1,s*264,118,14,40,16,13,6,steel,.007,-.13*s);
    pad(363,19,30,8,trim,(u,v,d)=>[u,83+v+6*(u/182)**4,s*(341+d)],3,n(1,3,5),s>0);
    for(const x of [-170,4]) {
      pad(56,16,19,7,ink,(u,v,d)=>[x+u,245+v,s*(347+d)],3,n(1,3,5),s>0);
      if(!far) pad(47,10,11,4,steel,(u,v,d)=>[x+u,248+v,s*(356+d)],2,2,s>0);
    }
  }
  // 燈殼沿肩線轉過保桿，在翼子板上收尖。各色透鏡共用分界頂點。
  function lens(f,s) {
    const front=f>0, steps=n(10,24,52);
    function point(t,v,lift) {
      const a=mix(front?.446:.463,front?2.05:1.98,t);
      const b=Math.min(a,PI/2), x=f*(end-144*(a-b));
      const p=section(x,s,b);
      const mid=front?-15+37*t**1.9:-26+30*t**1.45;
      const width=(t===1?0:front?24:32)*Math.pow(Math.max(0,sin(PI*t)),.52)*(1.29-.76*t);
      const h=mid+width*v, q=Math.max(0,h/39);
      let [X,Y,Z]=h<0?p.wall(p.belt+h):p.edge(PI/2-q);
      return [X+f*lift*cos(b)*cos(q),Y+lift*sin(q),Z+s*lift*sin(b)*cos(q)];
    }
    const bands=front?[[ -1,ink],[-.82,steel],[-.61,graphite],[.065,white],[.36,steel],[.8,ink],[1]]:
      [[-1,ink],[-.86,red],[-.32,white],[-.095,red],[.85,ink],[1]];
    const strip=(v,lift)=>seq(steps,t=>point(t,v,lift));
    for(let j=1;j<bands.length;j++) {
      const [v,m]=bands[j-1],w=bands[j][0];
      const surface=a=>strip(a,7+4*(1-a*a));
      const lo=surface(v),up=surface(w);
      if(!far && m===graphite) {
        // 分光片在燈腔中形成三段冷白光。
        let i=0;
        for(const [to,finish] of [[.09,m],[.22,white],[.265,m],[.36,steel],[.4,m],[.49,white],[1,m]]) {
          const end=Math.round(steps*to);
          grid([lo.slice(i,end+1),up.slice(i,end+1)],finish,f*s>0);
          i=end;
        }
      } else grid([lo,up],m,f*s>0);
    }
    const border=l=>[...strip(-1,l),...strip(1,l).slice(1,-1).reverse()];
    grid([border(-9),border(7)],ink,f*s<0,true);
    grid([strip(-1,-9),strip(1,-9)],ink,f*s<0);
  }
  for(const s of sides) for(const f of sides) lens(f,s);
  // 行李廂的鍍鉻飾條、反光片與下護板
  fascia(-1,0,215,310,18,26,1,8,ink);
  fascia(-1,0,220,304,10,18,12,4,steel);
  fascia(-1,0,89,467,42,28,0,17,ink,-.004);
  for(const s of sides) {
    fascia(-1,s*244,116,84,15,26,3,7,red,0,.17*s);
    fascia(-1,s*154,86,75,30,26,11,13,steel);
    fascia(-1,s*154,86,61,18,18,22,8,dark);
  }
  if(!far) {
    const steering=new T.TorusGeometry(.042,.0055,5,hi?32:18);
    steering.rotateY(PI/2); steering.rotateZ(.42); steering.translate(.161,.348,.115); put(steering,dark);
    box(65,18,20,ink,185,337,115,-.4);
    box(12,10,85,graphite,161,348,115,.42);
    // 平安結與兩束流蘇懸在內後視鏡下方
    box(31,16,13,ink,140,428,0,-.36);
    pad(86,25,17,9,ink,(u,v,d)=>[151+d,414+v,u]);
    box(9,33,8,red,151,389,0);
    const loop=new T.TorusGeometry(.013,.0045,5,8);
    loop.rotateY(PI/2);loop.translate(.151,.366,0);put(loop,red);
    for(const s of sides) {
      box(10,22,8,red,151,345,s*5);
      if(s>0) k.rivet(151,366,13,6,red);
    }
  }
  // 中央紅燈靠近後擋玻璃內側
  box(38,25,113,ink,-336,328,0);
  box(13,18,96,red,-355,329,0);
  // 前後車牌留出凸台
  for(const f of sides) {
    const y=f>0?138:167;
    fascia(f,0,y,142,59,34,f>0?6:5,9,ink);
    fascia(f,0,y,132,50,f>0?46:24,f>0?37:31,6,f>0?frontPlate:rearPlate);
  }
  // 燈箱
  pad(201,16,68,7,ink,(u,v,d)=>[-46+d,463+v,u]);
  pad(185,70,57,13,glow,(u,v,d)=>[-46+d*(1-.005*v),502+v,u*(1-.006*v)],5);
  }
};
