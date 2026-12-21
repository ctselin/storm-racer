// 菜市場女王號 66 ｜ 車頭 +X，上 +Y。座標以千分之一為單位。
CARKIT.bodies.b9 = {
  name: '菜市場女王號', stock: ['#96132c','#d3dbe0','#ffebc9'], rim:'#c8ced5', tall:1,
  build(k) {
    const {T3:T,hi,far,dark,plain}=k;
    const {sin,cos,PI,abs,hypot}=Math, half=PI/2, sides=[-1,1];
    const lod=(f,r,h)=>far?f:hi?h:r;
    const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
    const wine=plain('#96132c',{roughness:.23,metalness:.28}), chrome=plain('#d3dbe0'),
      leather=plain('#531624',{roughness:.52}), cream=plain('#ffebc9'),
      red=plain('#ff3441',{emissive:'#820009',emissiveIntensity:.38}),
      amber=plain('#ffad26'), green=plain('#76b736'), lime=plain('#cee969');
    // 高車直接使用成品高度。輪拱、車鼻和滿籃蔬菜沿用舊曲線，連法線一起換算。
    function putLower(g,m){
      if(!g.attributes.normal)g.computeVertexNormals();
      const {position:p,normal:n}=g.attributes;
      for(let i=0;i<p.count;i++){
        const dy=p.getY(i)-.245;
        if(dy<=0)continue;
        const f=1+dy/.48;
        p.setY(i,.245+dy/f);
        const x=n.getX(i),y=n.getY(i)*f*f,z=n.getZ(i),d=hypot(x,y,z)||1;
        n.setXYZ(i,x/d,y/d,z/d);
      }
      k.put(g,m);
    }
    const ring=(count,fn)=>Array.from({length:count},(_,j)=>fn(2*PI*j/count,j));
    function parts(put){
      // 封閉的環列共用接縫點。圓角件另帶解析法線，平面和弧邊可平順相接。
      function surface(rows,material,closed=false,flip=false) {
        const pos=[],norm=[],idx=[],w=rows[0].length;
        rows.forEach((row,i)=>row.forEach(([x,y,z,...n],j)=>{
          pos.push(x/1000,y/1000,z/1000);
          if(n.length) norm.push(...n);
          if(i&&(j||closed)){
            const d=i*w+j,c=j?d-1:d+w-1,a=c-w,b=d-w;
            const same=(p,q)=>pos[3*p]===pos[3*q]&&pos[3*p+1]===pos[3*q+1]&&pos[3*p+2]===pos[3*q+2];
            if(!same(a,b)&&!same(b,d)&&!same(a,d))idx.push(a,b,d);
            if(!same(a,d)&&!same(c,d)&&!same(a,c))idx.push(a,d,c);
          }
        }));
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
        if(norm.length)g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
        g.setIndex(flip?idx.reverse():idx);
        put(g,material);
      }
      function oval(x,y,z,a,b,c,m,tilt=0,n=lod(6,12,24)){
        const g=new T.SphereGeometry(1,n,Math.max(4,n/2));
        g.scale(a/1000,b/1000,c/1000).rotateZ(tilt).translate(x/1000,y/1000,z/1000);
        put(g,m);
      }
      // 平面圓角半徑 r、上下倒角 e，旋轉軸為 Z。
      function pad(x,y,z,w,h,d,r,e,m,tilt=0,quality=lod(1,3,6)){
        const C=cos(tilt),S=sin(tilt),A=w/2-r,B=d/2-r,H=h/2-e;
        const point=(u,v,t,a,b,c)=>[x+C*u-S*v,y+S*u+C*v,z+t,C*a-S*b,S*a+C*b,c];
        if(far&&quality===0){k.box(w,h,d,m,x,y,z,tilt);return;}
        const corners=[];
        for(let i=0;i<4;i++)for(const a of seq(quality,t=>(i+t)*half))
          corners.push([i===0||i===3?A:-A,i<2?B:-B,cos(a),sin(a)]);
        const arc=lod(1,2,4);
        function level(s,q){
          return corners.map(([u,v,a,b])=>point(u+a*(r-e+e*cos(q)),s*(H+e*sin(q)),v+b*(r-e+e*cos(q)),a*cos(q),s*sin(q),b*cos(q)));
        }
        const rows=[...seq(arc,t=>level(-1,half*(1-t))),...seq(arc,t=>level(1,half*t))];
        for(const s of sides){
          const cap=corners.map(()=>point(0,s*h/2,0,0,s,0));
          if(s<0)rows.unshift(cap);else rows.push(cap);
        }
        surface(rows,m,true,true);
      }
      // 任意空間方向的管件，可變半徑，管端回封。
      function tube(path,r,m,n=lod(4,7,12),loop=false){
        const V=T.Vector3, p=path.map(a=>new V(...a)), l=p.length;
        let axis;
        const rows=p.map((v,i)=>{
          const t=p[i===l-1?loop?0:i:i+1].clone().sub(p[i?i-1:loop?l-1:0]).normalize();
          if(!axis)axis=abs(t.z)<.9?new V(0,0,1):new V(0,1,0);
          const b=t.clone().cross(axis).normalize();
          axis=b.clone().cross(t).normalize();
          return ring(n,a=>{
            const normal=axis.clone().multiplyScalar(cos(a)).addScaledVector(b,sin(a));
            return [...v.clone().addScaledVector(normal,path[i][3]??r).toArray(),...normal.toArray()];
          });
        });
        if(loop)rows.push(rows[0]);
        else {
          rows.unshift(rows[0].map(()=>[...p[0].toArray(),...p[0].clone().sub(p[1]).normalize().toArray()]));
          rows.push(rows.at(-1).map(()=>[...p.at(-1).toArray(),...p.at(-1).clone().sub(p.at(-2)).normalize().toArray()]));
        }
        surface(rows,m,true);
      }
      const bar=(a,b,r,m,n)=>tube([a,b],r,m,n);
      return {surface,oval,pad,tube,bar};
    }
    const {surface,oval,pad,tube,bar}=parts(k.put), lower=parts(putLower);

    // 米白印花布。花瓣共用一圈五瓣輪廓，枝葉隨花朵轉向。
    function flowers(x0,y0,nx,ny,dx,dy) {
      const shapes=[];
      for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
        const a=i*2.34+j*3.81,r=18+4.8*cos(i*3.7-j*1.9);
        const x=x0+dx*i+12*sin(j*3.7+i),y=y0+dy*j+10*cos(a);
        const point=(u,v)=>[x+u*cos(a)-v*sin(a),y+v*cos(a)+u*sin(a)];
        const shape=(color,pts)=>shapes.push([color,pts,{one:true}]);
        for(const s of sides)shape(s<0?'#48843c':'#8ca83f',ring(12,t=>{
          const q=(1+cos(t))/2;
          return point(r*(.41+1.51*q),s*r*(.19+q*.92+.42*sin(t)**3));
        }));
        const pink=(i+j)%2;
        shape(pink?'#f1517a':'#c80b37',ring(35,t=>{
          const d=r*(.82+.21*cos(5*t));
          return point(d*cos(t),d*sin(t));
        }));
        shape(pink?'#c81d48':'#ff8395',ring(20,t=>{
          const d=r*(.47+.16*cos(5*t));
          return point(d*cos(t),d*sin(t));
        }));
        shape('#ffce57',ring(9,t=>point(.25*r*cos(t),.25*r*sin(t))));
      }
      return shapes;
    }
    const seat=k.paint({base:'#ffebc9',proj:'top',shapes:flowers(-340,-150,6,6,55,59)});
    // 前投影上段給椅背，下段給後車牌。從後往前看車號的水平軸是 +Z。
    const digits=k.text('66',{proj:'front',at:[0,143],h:46,fill:'#96132b',bold:1.31,gap:2,slant:0});
    const back=k.paint({base:'#ffebc9',proj:'front',shapes:[
      ...flowers(-129,365,5,4,64,55),
      ['#fffefa',[[0,90],[105,90],[105,195],[0,195]]],
      ...digits.map(([c,p,o])=>[c,p.map(([x,y])=>[-x,y]),o])
    ]});
    // 格紋斜軸和傘骨同向，深淺雙線交織。
    const checks=[];
    function plaid(u,v,w,h,c) {
      checks.push([c,[[u,v],[u+w,v],[u+w,v+h],[u,v+h]].map(([a,b])=>[-133-.648*a+.762*b,158+.762*a+.648*b])]);
    }
    for(let i=0;i<10;i++){
      plaid(i*46,-60,12,120,'#3b5584');
      plaid(i*46+3,-60,4,120,'#dae4ef');
      plaid(i*46+15,-60,2,120,'#bb7377');
    }
    for(let i=-1;i<=1;i++) {
      plaid(-20,i*30-9,480,6,'#617396');
      plaid(-20,i*30-4,480,3.8,'#f8ead8');
    }

    // 工具字庫沒有漢字，逐筆畫成多邊形。以整行中央為兩側翻轉軸。
    const glyphs=[
      // 菜
      '0,2 16,2|5,0 5,4|11,0 11,4|2,6 14,4.7|2,7.5 4,9|7,6.8 8,8.7|14,6.6 12,9|0,10.6 16,10.6|8,9 8,16|7,11 4,13.6 0,15.3|9,11 12,13.6 16,15.3',
      // 市
      '7,0 8.5,2.6|0,3 16,3|8,3 8,16|2,14 2,7 14,7 14,13 11.6,13',
      // 場
      '0,6 5,6|2.5,1 2.5,12|0,13 5,11|7,1 15,1 15,6.4 7,6.4 7,1|7,3.7 15,3.7|5,8.6 16,8.6|8.6,8.6 5,12.8|7,10.9 15.5,10.9 15,15.5 13.5,15.5|10,11 6,15|13,11 10,16',
      // 女
      '7,0 3.6,9 10,12 15,16|0,5.5 16,5.5|12.5,5.5 11,9.5 8,12.5 4,14.5 0,15.5',
      // 王
      '1,1.4 15,1.4|8,1.4 8,14.8|2.4,8 13.6,8|0,14.8 16,14.8'
    ];
    const marks=[];
    glyphs.forEach((glyph,i)=>{
      const width=i===2?3.9:i===0?4.2:5.1;
      for(const path of glyph.split('|')){
        const pts=path.split(' ').map(p=>p.split(',').map(Number)).map(([x,y])=>[-158+48*i+2.45*x,125-y*2.5]);
        for(let j=1;j<pts.length;j++){
          const [x,y]=pts[j-1],[u,v]=pts[j],d=hypot(u-x,v-y);
          const a=(u-x)*width/(2*d),b=(v-y)*width/(2*d);
          marks.push(['#fff7da',[[x-b-a*.5,y+a-b*.5],[x+b-a*.5,y-a-b*.5],[u+b+a*.5,v-a+b*.5],[u-b+a*.5,v+a+b*.5]],{one:true,cx:0}]);
        }
      }
    });
    marks.push(...k.text('66',{proj:'side',at:[120,105],h:36,gap:2.1,bold:1.21,slant:.15,fill:'#ffcf5a'}).map(([c,p])=>[c,p,{one:true,cx:0}]));
    const script=k.paint({base:'#8a1028',proj:'side',shapes:marks});
    // 一體成形的踏板和前後整流罩。輪洞由遊戲縮短後的座標反算。
    const raw=x=>abs(x)<=400?x:Math.sign(x)*(400+(abs(x)-400)/(1-(abs(x)-400)/400));
    pad(0,83,0,1040,63,506,98,18,dark);
    pad(0,96,0,1150,74,514,130,27,wine);
    pad(0,98,0,380,74,671,44,17,wine);
    pad(0,132,0,382,25,654,49,10,dark);
    for(const s of sides){
      pad(0,72,319*s,378,16,39,16,6,chrome);
      pad(0,105,334*s,345,54,13,6,5,script);
      if(!far)for(let j=0;j<6;j++) k.box(291,8,8,dark,12,146,s*(88+37*j));
    }
    for(const f of sides){
      lower.pad(f*364,f>0?153:132,0,427,f>0?148:112,506,118,46,wine);
      for(const s of sides){
        const arches=[[0,69],...seq(lod(12,26,52),t=>[PI*t,115]),[PI,69]];
        function sweep(profile,m){
          lower.surface(arches.map(([a,h])=>profile.map(([r,z])=>{
            const x=f*331-r*cos(a),cut=Math.max(0,abs(x)-430);
            return [raw(x),h+r*sin(a),s*(z-.012*cut*cut)];
          })),m,false,s>0);
        }
        lower.surface(arches.map(([a,h])=>[[f*331,80,s*258],[raw(f*331-142*cos(a)),h+142*sin(a),s*258]]),dark,false,s>0);
        sweep([[139,185],[139,350]],dark);
        const shoulder=[[139,350],[142,364],[150,372],[158,369],[165,356],[170,334],[171,301],[166,260],[159,197]];
        const profile=seq((shoulder.length-1)*lod(1,2,4),t=>{
          const q=t*(shoulder.length-1),j=Math.floor(q),u=q-j;
          const at=i=>shoulder[Math.max(0,Math.min(shoulder.length-1,i))];
          return at(j).map((a,i)=>{
            const b=at(j+1)[i],l=(b-at(j-1)[i])/2,r=(at(j+2)[i]-a)/2;
            return a+(b-a)*u*u*(3-2*u)+u*(1-u)*(l*(1-u)-r*u);
          });
        });
        sweep(profile,wine);
        for(const sign of sides) {
          const foot=[[139,185],...profile].map(([r,z])=>{
            const x=f*331+sign*r;
            return [raw(x),69,s*(z-.012*Math.max(0,abs(x)-430)**2)];
          });
          lower.surface([foot,foot.map(()=>foot[0])],dark,true,s*sign>0);
        }
        sweep([[159,197],[139,185]],wine);
      }
    }
    // 酒紅電池箱、黑色轉座、包邊坐墊與微向後仰的高椅背
    pad(-240,201,0,406,166,471,61,21,wine);
    pad(-218,283,0,360,34,389,66,15,dark);
    if(!far){
      // 電池箱上蓋沿前角轉折，通風槽藏在踏板上方。
      const edge=seq(lod(2,6,12),t=>[-98+62*cos(t*half),251,174+62*sin(t*half)]);
      tube([[-287,251,-236],...edge.slice().reverse().map(([x,y,z])=>[x,y,-z]),
        ...edge,[-287,251,236]],4.5,leather);
      for(const y of [183,201,219])pad(-36,y,0,11,9,213,5,4,dark,0,2);
    }
    pad(-209,314,0,348,58,426,69,23,leather);
    pad(-199,330,0,330,38,347,51,17,seat);
    pad(-367,434,0,75,269,419,36,26,dark,.12);
    pad(-341,444,0,66,253,402,30,23,leather,.12);
    pad(-317,446,0,40,216,316,19,16,back,.12);
    pad(-365,618,0,66,68,224,31,20,dark,.10);
    if(!far)pad(-350,618,0,52,58,209,25,20,leather,.10);
    for(const s of sides){
      bar([-363,549,s*64],[-365,601,s*64],10,chrome);
      bar([-342,304,s*205],[-306,452,s*231],15,dark);
      pad(-214,441,s*232,268,31,61,29,13,dark);
      pad(-213,455,s*232,273,28,65,30,12,leather);
    }
    // 斜龍頭
    lower.pad(280,261,0,137,228,207,60,36,wine,.72);
    if(!far)for(const s of sides)lower.bar([237,304,s*89],[317,216,s*98],7,chrome);
    bar([239,293,0],[156,431,0],37,dark,lod(6,12,20));
    // 轉向柱的防塵套與上下束環
    const stem=(t,r)=>[239-83*t,293+138*t,0,r];
    tube([stem(.17,53),stem(.30,53),stem(.42,43)],44,leather,lod(6,12,20));
    for(const t of [.42,.72])bar(stem(t,41),stem(t+.06,41),41,chrome,lod(6,12,20));
    pad(164,424,0,106,59,356,42,22,dark,.26);
    bar([153,427,-281],[153,427,281],15,dark);
    if(!far){
      // 龍頭罩的前飾板，鍍鉻下緣繞到握把根部。
      pad(206,437,0,24,34,278,12,10,wine,.26,2);
      tube(seq(16,t=>{
        const u=2*t-1;
        return [219-23*u**6,428+8*u*u,149*u];
      }),4.5,chrome,6);
    }
    for(const s of sides){
      bar([153,427,175*s],[153,427,278*s],22,dark);
      tube([[160,431,168*s],[180,450,218*s],[224,522,286*s]],6,dark);
      oval(227,544,s*294,18,45,49,dark,-.13,lod(6,16,24));
      oval(235,545,s*294,17,40,44,chrome,-.13,lod(6,16,24));
      oval(176,449,s*217,12,13,12,dark,0,lod(6,8,12));
    }

    // 圓角梯形籃，四面以細鋼線連接上下框。
    function basket(t,u){
      const w=96+53*t, d=147+58*t, r=29+8*t;
      const a=u*4,j=Math.floor(a)%4,v=a-Math.floor(a),sg=j<2?1:-1;
      let x,z;
      if(v<.82) {
        const q=2*v/.82-1;
        x=j%2?-q*(w-r):w;z=j%2?d:q*(d-r);
      }else{
        const b=(v-.82)/.18*half+(j%2)*half;
        x=(j%2?-1:1)*(w-r)+r*cos(b);z=d-r+r*sin(b);
      }
      return [467+12*t+x*sg,239+127*t,z*sg];
    }
    const rim=t=>Array.from({length:4},(_,j)=>[0,...seq(lod(2,4,7),u=>.82+.18*u).slice(0,-1)].map(v=>basket(t,(j+v)/4))).flat();
    lower.pad(467,234,0,196,24,298,31,6,dark);
    for(const t of seq(lod(2,4,5),v=>v))lower.tube(rim(t),t===1?8:t===0?6:3.2,dark,lod(4,5,8),true);
    for(let i=0;i<4;i++){
      const count=i%2?lod(4,7,9):lod(5,10,12);
      for(const u of seq(count,t=>(i+t*.82)/4))lower.bar(basket(0,u),basket(1,u),3.7,dark,lod(4,5,7));
    }
    for(const s of sides)lower.bar([268,288,s*70],[371,266,s*70],14,dark);
    // 拱形雨棚。後半弧向外展開給頭枕留空，前半弧收至龍頭上的鏡座。
    const clear=plain('#acbfce',{transparent:true,opacity:.17,depthWrite:false,glass:1,roughness:.18,side:T.DoubleSide});
    const start=.275,lip=2.405;
    function arch(q){
      const c=cos(q),s=sin(q);
      return [raw(-165-343*c+(12-55*c)*s*s),495+273*s];
    }
    function canopy(t,u){
      const [x,y]=arch(start+t*(lip-start));
      return [x+19*t**4*(1-u*u),y+20*(1-u*u),(211+17*t)*u];
    }
    const roofSteps=lod(12,26,48);
    const topRows=seq(roofSteps,t=>seq(lod(6,14,26),v=>canopy(t,2*v-1)));
    surface(topRows,clear);
    for(const s of sides){
      const post=[[-363,314,s*183],[-448,352,s*210],[-493,379,s*218],
        [-523,421,s*224],[-541,465,s*220],[...arch(0),s*216],[...arch(start/2),s*213]];
      tube([...post,...topRows.map(row=>s>0?row.at(-1):row[0])],6,dark);
      bar([-383,421,s*177],[-523,421,s*224],8,dark);
      if(!far){
        oval(-523,421,s*224,14,15,12,dark);
        oval(-523,421,s*234,8,8,5,chrome);
        const [x,y,z]=canopy(0,s);
        oval(x,y,z,12,16,10,dark,0,10);
        oval(x,y,z+8*s,7,7,5,chrome,0,8);
      }
    }
    for(const row of [topRows[0],topRows.at(-1)])tube(row,4.7,dark,lod(4,6,10));

    // 一顆高麗菜，外葉由菜根往上包，葉緣高低交錯。
    lower.oval(495,351,-65,102,108,100,lime,0,lod(8,16,28));
    for(let i=0;i<lod(4,7,9);i++){
      const angle=2*PI*i/lod(4,7,9);
      function leaf(t,v) {
        const a=angle+v*(.32+.35*sin(PI*t)),b=-1.28+t*(1.87+.34*cos(3*i)-.35*v*v+.07*cos(8*v));
        const radius=105+7*t*t+4*cos(v*PI)+2*sin(3*i);
        return [495+radius*cos(a)*cos(b),351+radius*sin(b),-65+radius*sin(a)*cos(b)];
      }
      lower.surface(seq(lod(3,6,10),t=>seq(lod(4,8,14),u=>leaf(t,u*2-1))),i%3?green:lime,false,true);
      if(!far)lower.tube(seq(6,t=>[...leaf(.14+.84*t,0),5-3*t]),3,lime,5);
    }
    // 紅白直紋提袋。每一色帶與相鄰色帶共用邊界。
    const bag=[[241,0],[244,42],[271,67],[307,76],[365,74],[392,66],[406,42],[421,13],[424,0]];
    const bands=lod(12,18,22);
    function sack(y,r,a){
      const p=r*(1+.045*cos(9*a+.023*y));
      return [494+.14*(y-335)+1.2*p*cos(a),y,96+p*sin(a)];
    }
    for(let i=0;i<bands;i++) lower.surface(bag.map(([y,r])=>seq(lod(1,2,4),t=>sack(y,r,(i+t)*2*PI/bands))),i%2?red:cream,false,true);
    for(const s of sides)lower.tube(seq(lod(6,12,20),t=>[507+s*28+12*sin(PI*t),397+94*sin(PI*t),94-43*cos(PI*t)]),9,cream,lod(4,6,10));
    // 蔥白留在籃內，蔥葉分不同方向散開。
    for(let i=0;i<lod(4,8,11);i++){
      const a=i*2.4,x=397+26*cos(a),z=31+29*sin(a);
      const tip=[x-81+57*cos(a),497+34*sin(i*1.7),z+62*sin(a),4];
      const root=[x-22,395,z,11];
      lower.bar([x+43,243,z],root,13,cream,lod(4,6,9));
      lower.tube([root,[x-40+21*cos(a),436,z+20*sin(a),10],tip],11,i%3?green:lime,lod(4,6,9));
    }
    // 車頭盾形鼻飾與兩側上揚的晶鑽頭燈
    function lamp(s) {
      function lens(t,u,lift) {
        const a=t*1.38,z=103+165*t;
        const width=35*Math.pow(sin(PI*t),.64)*(1.19-.57*t);
        const q=u*width;
        return [574-86*t**3-12*t- .55*q+lift*cos(a),164+53*t+q+.45*lift,s*(z+.22*q+lift*sin(a))];
      }
      const spans=far?[[-1,dark],[-.77,cream],[.73,chrome],[1]]:
        [[-1,dark],[-.84,chrome],[-.54,dark],[-.38,cream],[.45,chrome],[.81,dark],[1]];
      const edge=(u,d)=>seq(lod(8,21,40),t=>lens(t,u,d));
      surface([edge(-1,-24),edge(1,-24)],dark,false,s<0);
      for(let i=1;i<spans.length;i++){
        const [u,m]=spans[i-1],v=spans[i][0];
        surface([edge(u,18-6*u*u),edge(v,18-6*v*v)],m,false,s>0);
      }
      for(const u of sides)surface([edge(u,-24),edge(u,12)],dark,false,s*u<0);
      if(!far){
        const [x,y,z]=lens(.41,0,17);
        oval(x,y,z,13,19,25,chrome);
        oval(x+6,y+3,z,11,14,17,cream);
        const p=lens(.78,.03,19);
        oval(...p,12,11,19,amber,.42,10);
      }
    }
    for(const s of sides)lamp(s);
    pad(566,98,0,50,45,404,24,16,dark);
    pad(583,108,0,24,13,370,11,5,chrome,0,lod(0,2,4));
    tube(seq(lod(8,18,40),t=>[581-13*(2*t-1)**2,150+41*(2*t-1)**2,129*(2*t-1)]),7,chrome);
    if(!far)for(const y of [166,181])pad(576,y,0,16,9,y===166?88:136,7,4,dark,0,2);
    // 後保桿、尾燈和反光片
    pad(-559,99,0,64,54,414,30,21,dark);
    pad(-584,103,0,22,14,381,10,5,chrome,0,lod(0,2,4));
    for(const s of sides){
      pad(-540,159,177*s,76,75,105,37,27,dark);
      pad(-550,163,177*s,76,61,94,36,24,red);
      if(!far){
        pad(-564,149,177*s,62,12,87,30,5,chrome,0,2);
        pad(-564,177,177*s,59,16,64,28,6,amber,0,2);
        oval(-591,120,133*s,12,9,27,red,0,10);
        pad(179,103,s*336,13,27,12,6,5,amber,0,2);
      }
    }
    // 牌面比黑底座向後凸 35.5，縮短後仍有 15。
    pad(-579,143,0,39,90,192,16,10,dark);
    pad(-614,143,0,40,73,172,14,7,back);

    // 防滑握把、儀表和左右鏡片
    pad(141,451,0,112,44,166,29,14,dark,.54);
    pad(131,472,0,73,12,123,18,5,chrome,.54);
    pad(127,479,0,65,10,113,14,4,dark,.54,lod(0,2,3));
    for(let i=-2;i<=2;i++) k.box(27+4*i,10,11,i<1?green:i===1?amber:red,127+2*i,485+1.3*i,i*18,.54);
    if(!far){
      for(const s of sides){
        oval(216,545,s*294,11,37,40,chrome,-.13,12);
        bar([153,427,s*175],[153,427,s*189],24,chrome,8);
        bar([153,427,s*269],[153,427,s*280],23,chrome,8);
        for(let j=0;j<3;j++)bar([153,427,s*(202+21*j)],[153,427,s*(210+21*j)],23,leather,8);
        bar([146,443,s*123],[143,466,s*123],13,s>0?green:red,8);
        bar([144,449,s*123],[144,456,s*123],15,chrome,8);
      }
    }
    // 插在椅背旁的折傘，收束處設扣帶和彎柄
    const cloth=k.paint({base:'#18284e',proj:'side',shapes:checks});
    function shaft(t,r=0){return [-133-252*t,158+295*t,-353+26*t,r];}
    tube([shaft(0,6),shaft(.12,13),shaft(.63,29),shaft(.84,25),shaft(1,31)],10,cloth,lod(6,12,18));
    tube([shaft(.935,8),shaft(1.09,7),[-419,500,-298,7],[-435,499,-296,7],[-451,481,-296,7],[-441,470,-296,7]],7,dark,lod(4,7,10));
    bar(shaft(.72,12),[-329,357,-210],12,dark);
    bar(shaft(.68,30),shaft(.74,30),30,leather,lod(5,10,12));
    if(!far) {
      bar(shaft(.01,9),[-126,149,-354,6],8,chrome);
      oval(-312,367,-366,8,8,5,chrome,0,8);
    }

    // 椅背收納袋和上口滾邊，兩側支架鎖在下方橫樑
    pad(-414,424,0,52,154,331,25,19,leather,.12);
    pad(-440,420,0,18,97,219,9,8,back,.12);
    tube(seq(lod(6,14,24),t=>[-443+6*(2*t-1)**4,375+5*(2*t-1)**2,110*(2*t-1)]),5,leather);
    const piping=seq(lod(6,14,28),t=>[-447+13*(2*t-1)**4,479+9*(2*t-1)**2,149*(2*t-1)]);
    tube(piping,6,dark);
    bar([-395,327,-188],[-395,327,188],11,dark);
    for(const s of sides){
      bar([-395,327,174*s],[-448,352,210*s],8,dark);
      if(!far){
        oval(-445,458,122*s,8,8,8,chrome,0,8);
        oval(-395,327,172*s,10,13,13,chrome,0,8);
        oval(-636,164,66*s,4,5,5,chrome,0,8);
      }
    }

    // 雨棚前方的細弧撐桿接到後照鏡座。
    for(const s of sides){
      const [x,y,z]=canopy(1,s);
      tube(seq(lod(6,15,24),t=>{
        const q=lip+(PI+.175-lip)*t;
        return [...arch(q),z-12*s*t];
      }),4.8,dark,lod(4,6,9));
      if(!far){
        oval(x,y,z,15,16,9,dark,0,10);
        oval(x,y,z+8*s,7,8,4,chrome,0,8);
      }
      // 輪拱外圈的細滾邊
      for(const axle of [-331,331]) {
        const trim=seq(lod(10,32,64),t=>{
          const a=PI*(.13+.74*t),p=axle-151*cos(a);
          return [raw(p),115+151*sin(a),s*(372.5-.012*Math.max(0,abs(p)-430)**2),2.8+1.5*sin(PI*t)];
        });
        if(!far)lower.tube(trim,3,chrome,hi?8:5);
      }
    }

    bar([-134,137,-315],[-134,153,-354],12,dark);
    if(!far)bar(shaft(.02,13),shaft(.065,13),13,dark,8);

  }
};
