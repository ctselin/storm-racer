// 紅斑馬 110。座標以千分之一為單位，車頭朝 +X。
CARKIT.bodies.b8 = {
  name: '紅斑馬', stock: ['#f8fafc', '#e40928', '#1255eb'], rim: '#d4dbe4',
  build(k) {
  const {T3:T, hi, far, box, put, plain, glass} = k;
  const snow='#f8fafc', vermilion='#e40928', cobalt='#1255eb', black='#0e1624';
  const white=plain(snow), steel=plain('#bcc9d7'), ink=plain(black), slate=plain('#405169');
  const red=plain(vermilion,{emissive:'#ba0011',emissiveIntensity:.52});
  const blue=plain(cobalt,{emissive:'#103cfe',emissiveIntensity:.8});
  const {PI,sin,cos,sqrt,abs,exp,max,min} = Math, sides=[-1,1];
  const n=(a,b,c)=>far?a:hi?c:b, seq=(steps,fn)=>Array.from({length:steps+1},(_,i)=>fn(i/steps,i));
  const mix=(a,b,t)=>a+(b-a)*t, bell=t=>exp(-t*t);
  // 沿用同系列小黃的網格及圓角工具。
  // 用共用頂點的網格接合曲面，閉環共用起點的法線。
  function grid(rows, mat, reverse=false, loop=false, normal=null) {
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
    if(normal) g.setAttribute('normal',new T.Float32BufferAttribute(rows.flatMap(row=>row.flatMap(point=>normal(...point))),3));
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
    grid(b?[lo.loop,edge(b-t,0).loop,edge(t-b,0).loop,up.loop]:[lo.loop,up.loop],m,!flip,true);
    grid([up.bot,up.top],m,!flip);
    grid([lo.bot,lo.top],m,flip);
  }


  // 以遊戲縮放後的圓反求輪井。外唇和內襯沿同一條開口延伸到門檻。
  const raw=x=>abs(x)<=400?x:Math.sign(x)*(400+(abs(x)-400)/(1-(abs(x)-400)/400));
  const arch=n(12,24,52), cross=n(5,10,22), turn=n(6,16,32), roll=n(3,7,13);
  const end=488, sill=63, shoulder=292;
  function crown(x,z) {
    const u=z/shoulder;
    return 294+12*bell((x+428)/172)-.00062*max(0,x-318)**2
      - .00018*max(0,-x-460)**2-10*u*u + 19*u**4*bell((abs(x)-372)/138);
  }
  // 蓋板跨過中央線與端面扇形網格，兩側採同一曲面的切線算反光。
  function lidNormal(x,y,z) {
    const a=(crown(x-1,z)-crown(x+1,z))/2, b=(crown(x,z-1)-crown(x,z+1))/2;
    const len=Math.hypot(a,1,b);
    return [a/len,1/len,b/len];
  }
  // 半橢圓端面和側面在 a=π/2 共用一列，沿肩線向下翻折。
  function section(x,s,a=PI/2) {
    const v=sin(a), u=Math.sign(x)*cos(a), X=x+(90-23*v*v)*u, Z=shoulder*v;
    const h=crown(X,Z), drop=35+4*u*u, belt=h-drop;
    const edge=q=>[X+42*u*sin(q),h-drop*(1-cos(q)),s*(Z+53*v*sin(q))];
    function wall(y) {
      const t=(belt-y)/(belt-sill), d=2*sin(PI*t)-10*t**4-12*u*u*sin(PI*t);
      return [x+(132-23*v*v+d)*u,y,s*(345+d)*v];
    }
    return {edge,wall,belt};
  }
  const stations=[[-end,sill]];
  for(const axle of [-331,331]) {
    if(axle>0) stations.push(...seq(n(3,10,20),t=>[mix(-193,193,t),sill]).slice(1,-1));
    const rim=seq(arch,t=>[raw(axle-138*cos(t*PI)),115+138*sin(t*PI)]);
    stations.push([rim[0][0],sill],...rim,[rim.at(-1)[0],sill]);
  }
  stations.push([end,sill]);

  // 紅白塗裝。把肩線外側的圓弧攤平，斜紋從蓋板延伸至輪拱。
  const hoodMarks=[], sideMarks=[], tailMarks=[];
  const stripe=(dst,left,right,count=1)=>dst.push([vermilion,[...seq(count,left),...seq(count,right).reverse()]]);
  const slope=.49;
  function band(f,start,width) {
    const trace=a=>t=>[f*a-slope*350*t,350*t];
    stripe(hoodMarks,trace(start),trace(start+width));
    const wrap=a=>{
      const edge=f*a-slope*292;
      const trace=seq(16,t=>{
        const l=t*t*242, angle=min(PI/2,l/49);
        const dist=f<0 && a>=275?53*sin(angle)+max(0,l-49*PI/2):l;
        const x=edge-slope*dist;
        return [x,crown(x,292)-35*(1-cos(angle))-max(0,l-49*PI/2)];
      });
      return [[edge,330],...trace];
    };
    if(start<400 || f>0) sideMarks.push([vermilion,[...wrap(start),...wrap(start+width).reverse()]]);
  }
  for(const a of [321,398,475,552]) band(1,a,37);
  for(const a of [103,189,275,361,447,533]) band(-1,a,40);
  // 車窗下方不印色，避免從另一邊透過深色玻璃看到蓋板的圖案。
  hoodMarks.push([snow,[[-390,0],[-363,259],[-291,292],[212,292],[265,255],[291,0]]]);
  // 尾端從行李廂折到牌框上方，依保桿弧度逐點計算分界高度。
  for(const a of [361,447,533]) {
    const line=d=>t=>{
      const z=345*sin(t*PI/2), u=cos(t*PI/2), x=end+(132-23*(z/345)**2)*u;
      const p=section(-end,1,t*PI/2);
      return [z,p.belt-(d+slope*z-x)];
    };
    stripe(tailMarks,line(a),line(a+40),32);
  }
  tailMarks.push([vermilion,[[0,263],[103,212],[51,212],[0,238]]]);
  tailMarks.push([snow,[[0,0],[350,0],[350,212],[0,212]]]);
  // 留白的前後門，沿輪拱退讓
  const frontCut=[[238,305],[205,250],[178,188],[171,96]], rearCut=[[-265,305],[-220,242],[-185,188],[-171,96]];
  sideMarks.push([snow,[...frontCut,...rearCut.slice().reverse()]]);
  sideMarks.push([snow,[[-600,0],[600,0],[600,96],[-600,96]]]);
  sideMarks.push([snow,[[-540,0],[-393,0],[-407,176],[-461,232],[-540,232]]]);

  // 門縫和蓋板摺線。位置固定在板件上，不隨字樣鏡射。
  for(const pts of [frontCut,rearCut,[[-27,292],[-24,242],[-24,160],[-26,96]]])
    sideMarks.push(['#93a0b0',[...pts,...pts.slice().reverse().map(([x,y])=>[x+2.3,y])]]);
  for(const f of sides) {
    const pts=seq(24,t=>[f*(f>0?278+281*t:355+198*t),246-42*t-39*t*t]);
    hoodMarks.push(['#9ba9bb',[...pts,...pts.slice().reverse().map(([x,z])=>[x,z+2.3])]]);
  }
  // k.text 沒有漢字。用十六格骨架畫「國道巡邏」，每筆沿法向擴成實色多邊形。
  const glyphs=[
    '1,15 1,1 15,1 15,15 1,15|3,4.8 13,4.8|3.3,7 7,7 7,10 3.3,10 3.3,7|3,12.7 7,12|9,2.8 9.6,8 11.2,12 12.5,13 13.2,11.6|12.6,7 11.2,10 8.6,13|11.6,2.7 12.4,3.3',
    '1,1.4 3,3.6|.7,7 3,7 3,13 1,15|3,13 6,14.6 15.4,14.6|7,1 8,2.8|13,1 11.7,3|5,3.2 15,3.2|9.9,3.2 9,5.4|6.3,12.3 6.3,5.5 14,5.5 14,12.3 6.3,12.3|6.4,7.8 14,7.8|6.4,10 14,10',
    '1,1.3 3.1,3.6|.8,7 3.2,7 3.2,12.8 1,15|3.2,12.8 6.3,14.5 15,14.5|7.6,1.6 5.4,6.7 7.8,11.9|11.3,1.6 9.1,6.7 11.5,11.9|15,1.6 12.8,6.7 15.1,11.9',
    '1,1.5 2.9,3.6|.6,7 2.8,7 2.8,12.8 .8,15|2.8,12.8 5,14.6 15.4,14.6|5,1 14.7,1 14.7,3.6 5,3.6 5,1|8.2,1 8.2,3.6|11.5,1 11.5,3.6|6.6,4.8 5,6.4 6.5,7.4|8.4,5.6 4.9,9.1 8.3,8.8 8,8|6.7,9.1 6.7,12.7|5,10.7 4.6,12.3|8.1,10.6 8.6,12|10.7,4.8 9.1,7.3|12.6,4.8 13.1,6|10,6.3 15.1,6.3|10,6.5 10,12.7 15.1,12.7|12.6,6.4 12.6,12.6|10.1,8.4 14.7,8.4|10.1,10.5 14.7,10.5'
  ];
  function stroke(points,r) {
    const dirs=points.slice(1).map(([x,y],i)=>{
      const dx=x-points[i][0],dy=y-points[i][1], l=Math.hypot(dx,dy);
      return [dx/l,dy/l];
    });
    const edge=s=>points.map(([x,y],i)=>{
      const [a,b]=dirs[max(0,i-1)],[c,d]=dirs[min(i,dirs.length-1)];
      const q=s*r/max(.58,1+a*c+b*d), end=i===0?-r:i===dirs.length?r:0;
      return [x-q*(b+d)+end*a,y+q*(a+c)+end*b];
    });
    return [...edge(1),...edge(-1).reverse()];
  }
  const labelX=78;
  glyphs.forEach((glyph,i)=>{
    for(const path of glyph.split('|')) {
      const pts=path.split(' ').map(pt=>pt.split(',').map(Number));
      const poly=stroke(pts,[.74,.74,.89,.63][i]);
      sideMarks.push([black,poly.map(([x,y])=>[labelX+47*(i-1.5)+(x-8)*2.58,188+(8-y)*2.88]),{one:true,cx:labelX}]);
    }
  });
  const word=(str,x,y,h,bold,gap,slant=0)=>k.text(str,{proj:'side',at:[x,y],h,fill:black,bold,gap,slant});
  sideMarks.push(...word('HIGHWAY PATROL',labelX,144,14,1.18,1.9),...word('110',-101,182,58,1.38,2.42,.105));

  // 雙圈徽章。藍天、白斑馬側影、向地平線收束的公路。
  const badge=(color,pts)=>sideMarks.push([color,pts.map(([u,v])=>[96+u*.96,248+v*.93]),{one:true,cx:100}]);
  for(const [r,color] of [[35,black],[32,snow],[29,'#1764b8']])
    badge(color,seq(44,t=>[r*cos(2*PI*t),r*sin(2*PI*t)]));
  badge(snow,[[-22,-19],[-6,-3],[5,-3],[22,-19],[13,-25],[0,-29],[-12,-26]]);
  badge(black,[[-18,-22],[-5,-4],[4,-4],[18,-22],[11,-27],[0,-29],[-10,-27]]);
  badge(snow,[[-1,-8],[1,-8],[1.6,-14],[-1.6,-14]]);
  badge(snow,[[-2,-18],[2,-18],[3,-26],[-3,-26]]);
  badge(black,[[-19,-9],[-19,4],[-15,15],[-6,22],[3,20],[11,24],[10,15],[23,1],[18,-8],[3,-4],[-4,-8]]);
  badge(snow,[[-14,-7],[-13,6],[-6,16],[-8,24],[1,18],[7,21],[7,15],[20,2],[16,-4],[4,1],[-4,-6]]);
  for(const pts of [[[-12,10],[0,6],[-8,15]],[[-15,3],[-3,1],[-13,8]],[[-15,-4],[-6,-2],[-14,1]],[[3,12],[7,11],[5,8]],[[12,0],[15,6],[21,1],[17,-5]]]) badge(black,pts);
  const lids=k.paint({base:snow,proj:'top',shapes:hoodMarks});
  const skin=k.paint({base:snow,proj:'side',shapes:sideMarks});
  const deck=k.paint({base:snow,proj:'front',shapes:tailMarks});
  const angles=seq(turn,t=>t*PI/2);
  for(const s of sides) {
    const xs=stations.filter(([x],i)=>!i||x!==stations[i-1][0]);
    grid(xs.map(([x])=>seq(cross,t=>[x,crown(x,shoulder*t),s*shoulder*t])),lids,s<0,false,lidNormal);
    function panel(rows,rev,upper,lower) {
      grid(rows.map(([p])=>seq(roll,t=>p.edge(PI*t/2))),upper,rev);
      grid(rows.map(([p,y])=>seq(n(2,5,10),t=>p.wall(mix(p.belt,y,t)))),lower,rev);
    }
    let strip=[];
    for(const [x,y] of stations) {
      if(strip.length && abs(strip.at(-1)[0].wall(y)[0]-x)<.001) {
        panel(strip,s<0,skin,skin);
        strip=[];
      }
      strip.push([section(x,s),y]);
    }
    panel(strip,s<0,skin,skin);
    for(const f of sides) {
      const rev=f*s>0;
      grid(angles.map(a=>seq(cross,t=>{
        const x=f*(end+(90-23*sin(a)**2)*cos(a)*t),z=shoulder*sin(a)*t;
        return [x,crown(x,z),s*z];
      })),lids,rev,false,lidNormal);
      const rows=angles.map(a=>[section(f*end,s,a),sill]);
      panel(rows,rev,lids,f<0?deck:white);
      grid(rows.map(([p])=>[[f*end,sill,0],p.wall(sill)]),ink,!rev);
    }
    for(const axle of [-331,331]) {
      const path=[[0,sill],...seq(arch,t=>[PI*t,115]),[PI,sill]];
      const lip=path.map(([a,y])=>[[138,252],[138,360],[141,370],[148,374],[156,367],[165,347],[171,312]]
        .map(([r,z])=>[raw(axle-r*cos(a)),y+r*sin(a),s*(z-(z>320?15:0)*max(0,-Math.sign(axle)*cos(a))**4)]));
      grid(lip.map(row=>row.slice(0,2)),ink,s>0);
      grid(lip.map(row=>[[axle,100,s*252],row[0]]),ink,s>0);
      grid(lip.map(row=>row.slice(1)),skin,s>0);
    }
    for(const [a,b] of [[-end,raw(-469)],[-193,193],[raw(469),end]])
      grid([a,b].map(x=>[[x,sill,s*252],section(x,s).wall(sill)]),ink,s>0);
    box(380,30,92,ink,0,78,s*293);
  }
  box(995,43,508,ink,0,87,0);
  // 前、後擋風玻璃和車側窗沿同一組水平截線上升。
  const across=n(3,9,19), corner=n(3,7,14);
  const cabin=t=>[332-109*t-70*t*t,431-95*t-76*t*t,314-34*t-33*t*t,258+190*t];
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
  const bend=(f,d,z,y,t,s)=>[f*(d-32-11*t-(f>0?23:55)*t*t),y,s*(z-32*(1-t)**2)];
  const span=(f,d,z,y,v)=>[f*(d-32*v*v),y,v*(z-32)];
  for(const f of sides) {
    pane((u,t)=>{
      const [front,back,z,y]=cabin(t);
      return span(f,f>0?front:back,z,y,u*2-1);
    },f>0,true);
    for(const s of sides) grid(levels.map(t=>{
      const [front,back,z,y]=cabin(t);
      return seq(corner,u=>bend(f,f>0?front:back,z,y,u,s));
    }),white,s*f>0);
  }
  for(const s of sides) {
    for(const f of sides) pane((u,t)=>{
      const [a,b,z,y]=cabin(t),split=-29+10*t;
      return [f>0?mix(split+13,a-66,u):mix(98-b,split-13,u),y,s*z];
    },s<0,false);
    grid(levels.map(t=>{
      const [a,b,z,y]=cabin(t),x=-29+10*t;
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
    return ring(153-1.5*d,260-1.38*d,247-d*.79,448+16*sin(q));
  });
  grid(roof,white,true,true);
  grid(seq(roll,t=>roof.at(-1).map(([x,y,z])=>[mix(x,-50,t),y+11*(2-t)*t,z*(1-t)])),white,true,true);
  const base=ring(...cabin(.302)).map(([x,y,z])=>[x*.98,y,z*.979]);
  const ledge=ring(...cabin(.215)).map(([x,y,z])=>[x*.986,y,z*.975]);
  grid([ledge,base.map(([x,y,z])=>[x,y-3,z*.995]),base],ink,true,true);
  grid(seq(n(3,7,13),t=>base.map(([x,y,z])=>[mix(x,-40,t),y+16*(2-t)*t,z*(1-t)])),ink,true,true);
  for(const s of sides) {
    box(45,76,139,slate,-50,345,s*127,.18);
    box(37,43,84,slate,-60,397,s*127,.18);
    box(35,58,135,slate,-227,339,s*126,.18);
  }
  box(68,27,398,ink,218,315,0);

  // 窗框、後視鏡、門檻
  for(const s of sides) {
    const mirror=(u,v,q)=>[210+q-.20*u,330+v+.11*u,s*(347+u)];
    box(26,20,68,ink,214,309,s*309,-.24);
    pad(71,41,48,18,ink,mirror,6,n(1,3,6),s<0);
    pad(73,31,49,14,white,(u,v,q)=>mirror(u,v+8,q+3),6,n(1,3,6),s<0);
    if(!far) pad(58,28,13,12,slate,(u,v,q)=>mirror(u,v,q-22),3,3,s<0);
    pad(360,24,29,8,white,(u,v,q)=>[u,79+v+7*(u/180)**4,s*(342+q)],3,n(1,2,4),s>0);
    pad(358,10,25,4,ink,(u,v,q)=>[u,68+v+7*(u/179)**4,s*(343+q)],2,n(1,2,4),s>0);
  }

  // 前保桿各層跟隨相同平面弧線。中間用水平柵條，左右讓出進氣口。
  function fascia(f,z,y,w,h,d,o,r,m,taper=0,tilt=0) {
    pad(w,h,d,r,m,(u,v,q)=>{
      const a=z+u*(1+taper*v), t=a/345;
      return [f*(end+(132-23*t*t)*sqrt(1-t*t)+o+q),y+v+u*tilt,a];
    },3,n(1,2,5),f<0);
  }
  fascia(1,0,193,283,44,34,1,10,ink,.004);
  for(const y of [185,201]) fascia(1,0,y,241+(y-185),9,15,15,4,steel);
  fascia(1,0,111,330,68,34,-1,14,ink,-.005);
  if(!far) for(const y of [88,101,114,127]) fascia(1,0,y,292-(y-110)*1.6,8,15,12,3,slate);
  fascia(1,0,73,449,16,43,6,6,white);
  for(const s of sides) {
    fascia(1,s*251,117,87,68,33,-2,15,ink,-.002,s*.11);
    if(!far) for(const y of [101,116,131]) fascia(1,s*251,y,60,8,14,12,3,slate,0,s*.11);
    fascia(1,s*108,117,48,23,18,22,6,s>0?red:blue);
    if(!far) fascia(1,s*108,118,34,9,11,30,3,white);
  }
  // 牌框外緣距牌面 37.5，縮短車身後仍有超過 12 的高差。
  function plate(f,y) {
    const chars=k.text('110',{proj:'front',at:[0,y],fill:'#090e16',h:31,slant:0,bold:1.4,gap:2.25});
    return k.paint({base:'#ffffff',proj:'front',shapes:chars.map(([c,pts,o])=>[c,pts.map(([z,h])=>[f*z,h]),o])});
  }
  for(const f of sides) {
    const y=f>0?153:175;
    fascia(f,0,y,147,59,35,9,9,ink);
    fascia(f,0,y,136,49,48,40,6,plate(f,y));
  }

  // 透鏡貼沿肩線轉彎，從內側尖角往後掠至葉子板。
  function lamp(f,s) {
    const nose=f>0, steps=n(9,23,50);
    function lens(t,v,d) {
      const a=mix(nose?.436:.363,nose?2.09:2,t), b=min(a,PI/2);
      const p=section(f*(end-130*(a-b)),s,b);
      const center=nose?-19+43*t**1.7:-44+36*t**1.6;
      const width=(t===1?0:1)*sin(PI*t)**.53*(nose?32-19*t:38-21*t);
      const h=center+width*v, q=max(0,h/38);
      const [x,y,z]=h<0?p.wall(p.belt+h):p.edge(PI/2-q);
      return [x+f*d*cos(b)*cos(q),y+d*sin(q),z+s*d*sin(b)*cos(q)];
    }
    const bands=nose?[[-1,ink],[-.76,steel],[-.58,slate],[.41,white],[.70,ink],[1]]:
      [[-1,ink],[-.82,red],[-.37,ink],[-.19,red],[.35,white],[.54,red],[.86,ink],[1]];
    const line=(v,d)=>seq(steps,t=>lens(t,v,d));
    for(let i=1;i<bands.length;i++) {
      const [v,m]=bands[i-1], w=bands[i][0];
      const surf=h=>line(h,6+4*(1-h*h));
      const lo=surf(v),up=surf(w);
      if(!far && m===slate) {
        let start=0;
        for(const [stop,mat] of [[.12,ink],[.24,white],[.29,ink],[.39,slate],[.44,ink],[.52,white],[1,ink]]) {
          const j=Math.round(steps*stop);
          grid([lo.slice(start,j+1),up.slice(start,j+1)],mat,f*s>0);
          start=j;
        }
      } else grid([lo,up],m,f*s>0);
    }
    const outline=d=>[...line(-1,d),...line(1,d).slice(1,-1).reverse()];
    grid([outline(-10),outline(6)],ink,f*s<0,true);
    grid([line(-1,-10),line(1,-10)],ink,f*s<0);
  }
  for(const f of sides) for(const s of sides) lamp(f,s);

  // 警示燈：橡膠腳、銀色托盤、左右透色罩及內部反射杯。
  const ruby=plain('#ff0929',{glass:1,transparent:true,opacity:.75,emissive:'#d1060d',emissiveIntensity:.45});
  const azure=plain('#075dff',{glass:1,transparent:true,opacity:.75,emissive:'#0644f9',emissiveIntensity:.52});
  const bar=-36;
  for(const s of sides) box(58,29,48,ink,bar,471,s*144);
  pad(407,14,82,6,steel,(u,v,q)=>[bar+q,487+v,u]);
  pad(74,48,86,11,steel,(u,v,q)=>[bar+q,514+v,u],5);
  for(const s of sides) {
    pad(173,47,81,19,s>0?ruby:azure,(u,v,q)=>[bar+q*(1-v*.005),515+v,s*(119+u-v*.18)],7,n(2,4,7),s<0);
    if(!far) {
      box(49,29,141,s>0?red:blue,bar,513,s*117);
      for(const z of [62,98,134,170]) box(61,19,22,white,bar,515,s*z);
    }
  }
  // 車尾短鞭天線
  k.horn([[-467,288,0,15],[-467,315,0,17],[-471,331,0,10],[-475,350,0,6],[-503,535,0,3],[-504,540,0,1]],ink);
  k.rivet(-503,535,0,5,ink);

  // 行李廂扣條、下護板和雙出尾管
  fascia(-1,0,215,300,20,32,2,8,ink);
  fascia(-1,0,219,287,10,18,14,4,steel);
  fascia(-1,0,96,461,64,34,-2,19,ink,-.003);
  for(const s of sides) {
    fascia(-1,s*249,145,96,14,26,1,6,red,0,.12*s);
    fascia(-1,s*164,108,82,33,29,8,14,steel);
    fascia(-1,s*164,108,65,19,19,20,8,ink);
    if(!far) for(const z of [42,88]) fascia(-1,s*z,98,10,43,20,15,4,slate);
  }
  if(!far) {
    const steering=new T.TorusGeometry(.043,.0055,6,hi?32:20);
    steering.rotateY(PI/2); steering.rotateZ(.43); steering.translate(.166,.354,.115); put(steering,ink);
    box(66,18,21,ink,190,342,115,-.40);
    box(15,12,83,slate,166,354,115,.43);
    box(31,40,18,ink,91,433,0,-.29);
    box(140,14,20,ink,23,448,0,-.04);
    box(30,23,37,white,-38,463,0);
    pad(98,29,18,9,ink,(u,v,q)=>[103+q,418+v,u]);
    // 後窗內的小測速相機，偏離天線中心線
    box(54,35,78,slate,-288,333,113);
    pad(65,46,38,9,ink,(u,v,q)=>[-300-q,362+v,u+113],3,3,true);
    for(const [x,r,m] of [[-321,18,steel],[-327,14,ink],[-333,8,blue]]) {
      const g=new T.CylinderGeometry(r/1000,r/1000,.012,14);
      g.rotateZ(PI/2);g.translate(x/1000,.362,.113);put(g,m);
    }
  }
  box(52,30,125,ink,-335,319,0);
  box(15,12,108,red,-361,328,0);

  // 側窗細框與門把。後側三角窗沿 C 柱方向收束。
  for(const s of sides) {
    pad(496,10,15,5,ink,(u,v,q)=>[u-22,291+v,s*(307+q)],2,n(1,2,4),s>0);
    const divider=seq(n(2,7,14),t=>{
      const a=.19+.75*t,[,,z,y]=cabin(a),x=-223+80*t;
      return [[x-5,y,s*(z-9)],[x-5,y,s*(z+3)],[x+5,y,s*(z+3)],[x+5,y,s*(z-9)]];
    });
    grid(divider,ink,s<0,true);
    for(const x of [-158,14]) {
      pad(52,16,18,7,slate,(u,v,q)=>[x+u,251+v,s*(345+q)],2,n(1,2,5),s>0);
      if(!far) pad(46,11,13,5,steel,(u,v,q)=>[x+u,254+v,s*(354+q)],2,2,s>0);
    }
    if(!far) fascia(1,s*278,119,10,42,15,14,4,white,0,.32*s);
  }
  }
};
