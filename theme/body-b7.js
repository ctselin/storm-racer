// 886 站站停號。尺寸以千分之一遊戲單位表示，+X 朝前，+Z 為乘客右側。
CARKIT.bodies.b7 = {
  name: '886 站站停號', stock: ['#f8faf7', '#00845e', '#95cf32'], rim: '#d4dde2',
  build(k) {
    const {T3:T, hi, far, put, box, glass, dark, steel, plain} = k;
    const {sin,cos,PI,abs,min,max} = Math, signs = [-1,1];
    const lod = (low,mid,high) => far ? low : hi ? high : mid;
    const seq = (n,f) => Array.from({length:n+1},(_,i)=>f(i/n,i));
    const white=plain('#f8faf7'), slate=plain('#384655'), green=plain('#00845e');
    const yellow=plain('#ffbf24'), blue=plain('#177ede'), red=plain('#ff2336');
    const amber=plain('#ff800e');
    // k.text 不含漢字。以十四格字面繪製封閉筆畫，正面由 +Z 向 -Z 排字。
    const glyphs={
      '一':[[1,7,13,7]],
      '站':[[3,1,3.7,2.4],[.6,4,6.2,4],[1.5,6,2.2,10],[5.5,6,4.3,11.3],
        [.5,12.4,6,11],[9.4,.6,9.4,7.4],[9.5,3.5,13.5,3.5],[7.3,13.3,7.3,7.5,13,7.5,13,13.3],[7.3,12.6,13,12.6]],
      '停':[[3.6,.6,.6,6],[2.5,4,2.5,13.5],[8.2,.3,9,1.5],[4.6,1.9,13.5,1.9],
        [6,3.8,12,3.8,12,6,6,6,6,3.8],[4.7,9,4.7,7.9,13.3,7.9,13.3,9],
        [6.5,10,11.5,10],[9.2,10,9.2,13.3,7.8,13.3]],
      '慢':[[.5,4,.2,7.5],[2.3,.5,2.3,13.5],[3.9,3.2,4.4,5],
        [6,.7,12.3,.7,12.3,4.6,6,4.6,6,.7],[6,2.6,12,2.6],
        [5,6.2,13.3,6.2,13.3,8.3,5,8.3,5,6.2],[7.8,6.2,7.8,8.3],[10.4,6.2,10.4,8.3],
        [5.1,9.9,12.2,9.9,9.4,12.1,4.6,13.6],[6.6,10,9.5,12.2,13.6,13.5]],
      '來':[[1,2.8,13,2.8],[7,.4,7,13.6],[3.4,4.6,2.5,7,.6,8.5],[2.9,6.1,4.8,7.8],
        [10.7,4.6,9.2,7.6],[10.4,5.6,11.3,7.2,13.5,8.6],[7,7,4.6,10.4,.6,13],[7,7,9.5,10.5,13.5,13]]
    };
    function han(word,x,y,step,h,fill,front=false) {
      const out=[],sign=front?-1:1;
      [...word].forEach((ch,i)=>{
        const center=x+sign*step*(i-(word.length-1)/2);
        const weight=({'一':1.9,'站':1.36,'停':1.19,'慢':1.05,'來':1.33})[ch];
        const at=(u,v)=>[center+sign*(u-7)*step/16,y+(7-v)*h/14];
        for(const path of glyphs[ch]) for(let j=2;j<path.length;j+=2) {
          const [a,b,c,d]=path.slice(j-2,j+2);
          const length=Math.hypot(c-a,d-b),u=(c-a)*weight/(2*length),v=(d-b)*weight/(2*length);
          out.push([fill,[at(a-u*.7-v,b-v*.7+u),at(c+u*.7-v,d+v*.7+u),
            at(c+u*.7+v,d+v*.7-u),at(a-u*.7+v,b-v*.7-u)],{one:true,cx:x}]);
        }
      });
      return out;
    }
    const led='#ff8c21', jade='#00845e',lime='#95cf32',paper='#f8faf7',ink='#081420';
    const rect=(c,a,b,w,h)=>[c,[[a,b],[a+w,b],[a+w,b+h],[a,b+h]],{one:true,cx:a+w/2}];
    function number(proj,x,y,h,fill,rear=false) {
      const shapes=k.text('886',{proj,at:[x,y],h,slant:0,gap:1.9,bold:1.13,fill});
      return rear?shapes.map(([c,p,o])=>[c,p.map(([z,v])=>[-z,v]),o]):shapes;
    }
    function display(rear) {
      const y=rear?136:107;
      return k.paint({proj:'front',base:'#080c12',shapes:[
        rect('#00714d',-100,y-28,200,56),
        ...number('front',0,y,31,'#ffffff',rear),
        ...number('front',rear?0:143,rear?416:417,rear?62:72,led,rear),
        ...(rear?[]:han('站站停',-96,417,87,76,'#ff9a26',true))
      ]});
    }
    const frontSign=display(false),tailSign=display(true);
    // 雙線沿著輪拱起伏。節點間用零斜率的餘弦過渡，尾端逐漸展開。
    const knots=[[-640,151,0],[-555,216,70],[-419,247,54],[-331,259,27],
      [-244,219,40],[-147,123,35],[26,104,30],[133,115,24],[233,207,35],
      [331,258,23],[427,221,31],[519,141,38],[598,107,29],[640,105,28]];
    function ribbon(color,lo,up) {
      const curve=offset=>knots.slice(1).flatMap(([x,y,w],i)=>{
        const [a,b,d]=knots[i];
        return seq(12,t=>[a+(x-a)*t,b+d*offset+(y-b+(w-d)*offset)*(.5-.5*cos(t*PI))]);
      });
      return [color,[...curve(lo),...curve(up).reverse()]];
    }
    const badge=[rect('#1165b7',114,287,79,96)];
    const icon=(color,points)=>[color,points.map(([x,y])=>[153+x,334+y]),{one:true,cx:153}];
    badge.push(icon(paper,[[-31,11],[-23,11],[-17,-14],[17,-14],[17,-21],[-23,-21]]),
      icon(paper,[[-18,9],[-6,9],[-3,-2],[16,-2],[28,-26],[19,-30],[9,-11],[-13,-11]]),
      icon(paper,seq(20,t=>[-14+9*cos(2*PI*t),25+10*sin(2*PI*t)])),
      icon('#ff5369',seq(48,t=>{
        const a=2*PI*t;
        return [15+14*sin(a)**3,23+13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)];
      })));
    const sideSkin=k.paint({base:paper,proj:'side',shapes:[
      ribbon(jade,-.28,.6),ribbon(lime,-.62,-.4),
      ...han('一站一站',72,231,45,43,ink),...han('慢慢來',72,176,49,46,'#00563e'),
      ...number('side',-100,209,43,jade),
      rect(ink,-584,341,251,118),...number('side',-451,395,64,led),
      ...badge
    ]});
    const nose=k.paint({base:paper,proj:'front',shapes:[
      [jade,[[0,96],[109,100],[145,94],[184,87],[215,88],[260,97],[260,122],[211,114],[169,122],
        ...seq(32,t=>[169*(1-t),181-59*(1-t)**5]),[0,182]]],
      [lime,[[0,90],[95,92],[149,82],[193,77],[260,88],[260,94],[190,83],[148,89],[95,99],[0,95]]],
      [lime,[[-146,182],[-108,182],[-63,108],[-101,108]],{one:true}],
      [paper,[[-107,182],[-99,182],[-54,108],[-62,108]],{one:true}]
    ]});
    const end=640, width=302, radius=42, corner=end-radius, flat=width-radius;
    // 網格的每列沿著第一個參數前進；閉合的周長不重複首點。
    function surface(rows,m,reverse=false,loop=false,normals) {
      const g=new T.BufferGeometry(), ix=[], w=rows[0].length;
      g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2).map(v=>v*.001),3));
      if(normals) g.setAttribute('normal',new T.Float32BufferAttribute(normals.flat(2),3));
      for(let i=1;i<rows.length;i++) for(let j=loop?0:1;j<w;j++){
        const d=i*w+j,c=j?d-1:d+w-1;
        ix.push(c-w,d-w,d,c-w,d,c);
      }
      g.setIndex(reverse?ix.reverse():ix);
      put(g,m);
    }
    // 圓角矩形，起點在右上角，依逆時針順序繞一圈。
    function outline(a,b,r,n) {
      const pts=[];
      for(let j=0;j<4;j++) {
        const x=(j===0||j===3?1:-1)*(a-r), z=(j<2?1:-1)*(b-r);
        pts.push(...seq(n,t=>[x+r*cos((j+t)*PI/2),z+r*sin((j+t)*PI/2)]));
      }
      return pts;
    }
    function ring(y,inset=0) {
      const path=outline(end-inset,width-inset,radius-inset,lod(3,8,16));
      return path.flatMap(([x,z],i)=>{
        const [u,v]=path[(i+1)%path.length],n=Math.ceil(Math.hypot(u-x,v-z)/108);
        return Array.from({length:n},(_,j)=>[x+(u-x)*j/n,y,z+(v-z)*j/n]);
      });
    }
    // 獨立的平面端蓋與倒角，大片平板不受邊緣的法線影響。
    function pad(w,h,d,r,m,map,flip=false,b=2,n=lod(1,3,5)) {
      r=min(r,w/2-.2,h/2-.2);
      const bevel=far?0:min(b,r*.8,d*.4);
      const layer=(q,a)=>outline(w/2-a,h/2-a,r-a,n).map(([u,v])=>map(u,v,q));
      const back=layer(-d/2,bevel),front=layer(d/2,bevel);
      surface(bevel?[back,layer(bevel-d/2,0),layer(d/2-bevel,0),front]:[back,front],m,flip,true);
      function cover(q,backSide) {
        const a=w/2-r,c=h/2-r,R=r-bevel;
        const arc=seq(n,t=>[a+R*cos(t*PI/2),c+R*sin(t*PI/2)]);
        const edge=[...arc.slice(0,-1).map(([u,v])=>[-u,v]),
          ...seq(Math.ceil(w/90),t=>[a*(2*t-1),c+R]),...arc.slice(0,-1).reverse()];
        surface([-1,1].map(s=>edge.map(([u,v])=>map(u,s*v,q))),backSide?darkBack:m,flip!==backSide);
      }
      const darkBack=(m===frontSign||m===tailSign)?dark:m;
      cover(d/2,false);
      cover(-d/2,true);
    }
    const face=(f,z,y,w,h,d,r,m,x,tilt=0,taper=0)=>
      pad(w,h,d,r,m,(u,v,q)=>[f*(x+q),y+v+u*tilt,z+u*(1+v*taper)],f>0);
    const deck=(x,z,y,w,h,d,r,m,b=2)=>
      pad(w,h,d,r,m,(u,v,q)=>[x+u,y+q,z+v],true,b);
    const roof=seq(lod(3,6,12),t=>ring(467+35*sin(t*PI/2),30*(1-cos(t*PI/2))));
    const roofN=roof.map((row,i)=>row.map(([x,y,z])=>{
      const a=i/(roof.length-1)*PI/2;
      const u=Math.sign(x)*max(0,abs(x)-corner),v=Math.sign(z)*max(0,abs(z)-flat);
      const len=Math.hypot(u,v);
      return [cos(a)*u/len,sin(a),cos(a)*v/len];
    }));
    surface(roof,white,true,true,roofN);
    function cap(line,m,down=false) {
      const g=new T.BufferGeometry(), index=[];
      g.setAttribute('position',new T.Float32BufferAttribute(line.flat().map(v=>v*.001),3));
      for(let i=2;i<line.length;i++) index.push(0,i-1,i);
      g.setIndex(down?index:index.reverse());
      put(g,m);
    }
    // 均勻分割車頂的長平面，圓角沿用雨槽的取樣點。
    function ceiling(y,inset,m,down) {
      const r=radius-inset;
      const arc=seq(lod(3,8,16),t=>[corner+r*sin(t*PI/2),flat+r*cos(t*PI/2)]);
      const path=[...arc.slice(1).reverse().map(([x,z])=>[-x,z]),
        ...seq(lod(6,14,24),t=>[(2*t-1)*corner,width-inset]),...arc.slice(1)];
      surface(path.map(([x,z])=>seq(lod(3,6,12),t=>[x,y,(2*t-1)*z])),m,down);
    }
    ceiling(502,30,white,false);
    ceiling(467,0,dark,true);
    const sill=f=>f>0?76:112;
    const nArch=lod(14,28,54);
    const raw=x=>abs(x)<=400?x:Math.sign(x)*(400+(abs(x)-400)/(1-(abs(x)-400)/400));
    for(const f of signs) {
      const h=sill(f), belt=f>0?191:257;
      const pane=(y1,y2,m)=>surface([y1,y2].map(y=>seq(lod(4,10,20),t=>[f*end,y,(2*t-1)*flat])),m,f>0);
      pane(h,belt,f>0?nose:white);
      pane(belt,belt+12,dark);
      pane(belt+12,f>0?369:455,glass);
      pane(f>0?369:455,467,dark);
      for(const s of signs) {
        // 黑色膠條在玻璃下角向內收圓
        const trim=seq(lod(3,7,13),t=>[s*(206+38*cos(t*PI/2)),belt+50-38*sin(t*PI/2)]);
        const line=[[s*250,belt+5],[s*250,belt+50],...trim,[s*206,belt+5]];
        const rows=[633,648].map(x=>line.map(([z,y])=>[x*f,y,z]));
        surface(rows,dark,f*s>0,true);
        cap(rows[1],dark,f*s<0);
        cap(rows[0],dark,f*s>0);
      }
      if(f>0) face(1,0,417,526,103,22,22,frontSign,642);
      else face(-1,0,416,210,90,24,17,tailSign,642);
      for(const s of signs) {
        const curve=y=>seq(lod(3,8,16),t=>[f*(corner+radius*cos(t*PI/2)),y,s*(flat+radius*sin(t*PI/2))]);
        const normal=seq(lod(3,8,16),t=>[f*cos(t*PI/2),0,s*sin(t*PI/2)]);
        surface([h,267].map(curve),sideSkin,s*f>0,false,[normal,normal]);
        surface([267,467].map(curve),white,s*f>0,false,[normal,normal]);
        box(19,467-belt,17,dark,f*635,(467+belt)/2,s*252);
      }
    }
    for(const s of signs) {
      const band=(x1,x2,y1,y2,m)=>surface([y1,y2].map(y=>seq(max(1,Math.ceil((x2-x1)/110)),t=>[x1+(x2-x1)*t,y,width*s])),m,s<0);
      // 右側留出門洞；兩片門扇各有獨立的玻璃、窗框和低地板門檻。
      const bays=s<0?[[-corner,-303],[-303,-28],[-28,245],[245,corner]]:
        [[-corner,-352],[-352,-171],[-30,239],[239,506]];
      for(const [l,r] of bays) {
        band(l,r,267,280,dark);
        band(l,r,280,455,glass);
        band(l,r,455,467,dark);
        box(15,192,16,dark,l+7,367,s*296);
        if(!far) box(r-l,8,11,slate,(l+r)/2,415,s*302);
      }
      const sticker=(x,y,w,h,r)=>pad(w,h,12,r,sideSkin,(u,v,q)=>[x+u,y+v,s*(305+q)],s<0);
      sticker(153,335,77,95,9);
      sticker(-451,395,193,96,9);
      const wall=(x1,x2,y)=>band(x1,x2,y,267,sideSkin);
      wall(-corner,raw(-470),112);
      if(s<0) {
        box(17,193,17,dark,589,368,-296);
        wall(-192,192,70);
        wall(raw(470),corner,76);
      } else {
        wall(-192,-171,70);
        wall(-30,192,70);
        wall(raw(470),506,76);
        for(const [l,r,h] of [[-171,-30,70],[506,corner,76]]) {
          const mid=(l+r)/2;
          box(r-l,34,22,dark,mid,450,296);
          box(r-l,31,22,dark,mid,h+15,296);
          box(r-l-6,9,17,yellow,mid,h+6,302);
          for(const x of [l+6,mid,r-6]) box(12,434-h,22,dark,x,(434+h)/2,296);
          box(8,409-h,10,slate,mid,(431+h)/2,307);
          box(r-l-9,9,12,slate,mid,430,305);
          for(const x of [l+6,r-6]) box(9,41,10,steel,x,231,306);
          for(const [a,b] of [[l,mid],[mid,r]]) {
            band(a+5,b-5,h+28,435,glass);
            box(b-a-8,11,14,slate,(a+b)/2,235,297);
            box(10,163,12,yellow,(a+b)/2,279,279);
            for(const y of [201,356]) box(10,10,23,slate,(a+b)/2,y,288);
            if(!far) box(8,89,12,steel,(a+b)/2,155,293);
          }
          box(r-l,157,14,slate,mid,175,263);
        }
      }
      for(const f of signs) {
        const path=[[0,f<0?112:70],...seq(nArch,t=>[t*PI,115]),[PI,f>0?76:70]];
        const point=([a,y],r,z)=>[raw(f*331-r*cos(a)),y+r*sin(a),s*z];
        surface(path.slice(1,-1).map(p=>{
          const v=point(p,139,width);
          return [v,[v[0],267,v[2]]];
        }),sideSkin,s>0);
        // 先捲出圓唇再收回側壁，靠門下端逐漸變窄。
        const lip=path.map(p=>{
          const ease=sin(p[0])**2, r=5+3*ease;
          return [...seq(lod(4,9,16),t=>point(p,139+r*(1-cos(t*PI)),360+15*sin(t*PI))),
            point(p,150+9*ease,335),point(p,151+13*ease,299)];
        });
        const well=path.map(p=>point(p,139,247));
        surface(lip.map((q,i)=>[well[i],q[0]]),dark,s>0);
        surface(lip,white,s>0);
        cap(well,dark,s<0);
        for(const i of [0,path.length-1]) cap([well[i],...lip[i],[lip[i].at(-1)[0],path[i][1],247*s]],white,(i===0)===(s>0));
      }
    }
    // 底板接合輪井，側裙外端順著前後圍圓角封底。
    box(1196,41,495,dark,0,132,0);
    box(384,42,603,dark,0,91,0);
    for(const f of signs) {
      const h=sill(f),edge=raw(470);
      const arc=seq(lod(3,8,16),t=>[corner+radius*sin(t*PI/2),flat+radius*cos(t*PI/2)]);
      surface([[edge,width],...arc].map(([x,z])=>[[x*f,h,-z],[x*f,h,z]]),dark,f>0);
      box(corner-edge,158-h,494,dark,f*(corner+edge)/2,(158+h)/2,0);
      box(18,133,490,dark,f*609,172,0);
      box(346,12,12,slate,0,77,f*300);
      if(f>0) box(142,15,16,dark,-101,80,297);
      for(const x of (f>0?[158]:[-159,159])) {
        box(31,16,12,dark,x,109,f*303);
        box(24,10,10,amber,x,109,f*310);
      }
    }
    box(1202,17,598,dark,0,257,0);
    // 車廂。輪井頂面兼作座椅地台，中央留走道。
    for(const s of signs) {
      for(const x of [-507,-330,-154,35,222,390]) {
        if(s>0&&(x===-154||x===390)) continue;
        face(1,186*s,319,117,116,30,22,blue,x);
        if(!far) {
          deck(x+42,186*s,281,101,113,28,13,blue,4);
          rod([x,366,144*s],[x,366,228*s],9,steel);
        }
      }
      for(const x of [-443,-184,0,262,463]) {
        rod([x,256,s*248],[x,468,s*248],7,yellow);
        if(!far) {
          box(22,25,19,slate,x,328,249*s);
          rod([x,328,254*s],[x,328,267*s],10,red,14);
        }
      }
      rod([-511,427,s*248],[478,427,s*248],6,yellow);
      if(!far) for(const x of [-364,93,175,340]) {
        box(9,27,10,slate,x,414,248*s);
        const loop=new T.TorusGeometry(.014,.0045,5,hi?18:10);
        loop.translate(x/1000,.39,s*.248);
        put(loop,yellow);
      }
    }
    // 駕駛座儀表台及前門護欄
    box(95,48,528,slate,589,225,0);
    box(74,27,185,dark,595,259,-144);
    rod([562,249,-148],[528,285,-148],11,slate);
    if(!far) {
      const steering=new T.TorusGeometry(.052,.007,6,hi?36:18);
      steering.rotateY(PI/2);
      steering.rotateZ(-.79);
      steering.translate(.528,.285,-.148);
      put(steering,dark);
      rod([528,285,-202],[528,285,-94],6,dark);
      rod([528,285,-148],[492,249,-148],6,dark);
    }
    for(const z of [11,224]) rod([570,242,z],[570,317,z],7,yellow);
    rod([570,315,11],[570,315,224],7,yellow);
    rod([473,258,13],[473,470,13],8,yellow);
    rod([473,315,13],[570,315,13],7,yellow);
    box(27,35,19,slate,478,345,13);
    rod([488,345,13],[501,345,13],13,red);
    box(38,37,465,slate,-613,260,0);
    // 圓管在兩個裝配點之間延伸，端面完全封閉。
    function rod(a,b,r,m,n=lod(5,8,14)) {
      const v=new T.Vector3(...b).sub(new T.Vector3(...a));
      const g=new T.CylinderGeometry(r/1000,r/1000,v.length()/1000,n);
      g.rotateZ(-Math.atan2(Math.hypot(v.x,v.z),v.y));
      g.rotateY(-Math.atan2(v.z,v.x));
      g.translate(...a.map((p,i)=>(p+b[i])/2000));
      put(g,m);
    }
    // 前圍、兩顆圓燈和轉向燈共用上揚的燈框
    face(1,0,141,327,78,22,14,nose,637,0,.0036);
    face(1,0,97,324,41,18,10,dark,640,0,-.006);
    // 牌面在 x=±689，底座外緣在 ±652，縮短前後懸後仍留有 13 的落差。
    face(1,0,107,150,57,18,9,slate,643);
    face(1,0,107,135,47,41,6,frontSign,668.5);
    for(const s of signs) {
      face(1,210*s,149,105,65,24,17,slate,644,.14*s,-.002);
      face(1,210*s,149,94,54,17,14,dark,654,.14*s,-.002);
      for(const [z,y,r,m] of [[191,146,20,white],[232,152,15,amber]]) {
        const lamp=(start,stop,rad,mat)=>rod([start,y,z*s],[stop,y,z*s],rad,mat,lod(8,16,28));
        if(!far) lamp(658,670,r+3,steel);
        lamp(661,677,r-2,m);
      }
      if(!far) {
        face(1,215*s,99,68,22,19,10,slate,645,.03*s);
        face(1,212*s,99,35,12,14,5,white,656);
        rod([633,200,192*s],[665,200,192*s],9,slate);
        rod([660,200,192*s],[660,234,60*s],4.5,dark);
        rod([655,235,14*s],[655,231,160*s],5,dark);
      }
      // 前伸的鏡臂連到 A 柱
      box(49,30,27,dark,591,451,301*s);
      rod([588,451,s*303],[650,463,s*355],10,dark);
      rod([650,463,s*355],[661,411,s*358],9,dark);
      face(1,357*s,371,53,129,53,19,dark,651);
      face(1,357*s,374,47,107,18,16,white,675);
      face(1,357*s,371,42,105,13,15,steel,623);
    }
    // 尾門散熱百葉、直立式組合尾燈、下保桿
    face(-1,0,206,345,77,22,13,dark,645);
    for(let i=-2;i<=2;i++) face(-1,0,206+i*14,321,8,14,3,slate,658);
    for(const s of signs) {
      face(-1,219*s,201,66,149,23,20,dark,645);
      face(-1,219*s,236,48,57,16,13,red,657);
      face(-1,219*s,187,48,24,16,8,amber,657);
      face(-1,219*s,155,48,23,16,8,red,657);
      face(-1,219*s,234,33,10,11,4,white,665);
      face(-1,160*s,460,53,17,16,7,red,646);
    }
    face(-1,0,130,393,35,19,13,green,639);
    face(-1,0,136,147,57,18,9,dark,643);
    face(-1,0,136,133,46,41,6,tailSign,668.5);
    // 車頂設備
    deck(166,0,504,408,407,14,37,slate);
    deck(166,0,513,406,404,14,36,steel);
    pad(399,398,33,35,white,(u,v,q)=>[166+u*(1-.003*q),528+q,v*(1-.003*q)],true,12);
    deck(-334,0,507,199,238,16,27,steel);
    deck(-334,0,515,187,225,13,23,white);
    if(far) {
      for(let i=-4;i<=4;i++) box(133,10,12,steel,232,544,i*32);
      for(const s of signs) {
        const z=77*s;
        rod([74,539,z],[74,549,z],64,slate,12);
        rod([74,540,z],[74,549.8,z],38,steel,12);
      }
    } else {
      for(let i=-5;i<=5;i++) {
        deck(232,i*27,541,139,16,10,6,steel);
        deck(232,i*27,543.5,117,9,12,3,slate);
      }
      // 散熱風扇與護網
      for(const s of signs) {
        const z=77*s;
        rod([74,537,z],[74,546,z],66,slate,lod(8,24,48));
        for(const r of [23,40,56]) {
          const guard=new T.TorusGeometry(r/1000,.004,5,hi?40:20);
          guard.rotateX(PI/2);
          guard.translate(.074,.546,z/1000);
          put(guard,steel);
        }
        for(let j=0;j<3;j++){
          const angle=j*PI/3;
          const rib=new T.BoxGeometry(.137,.009,.009);
          rib.rotateY(angle);
          rib.translate(.074,.545,z/1000);
          put(rib,steel);
        }
      }
      for(const s of signs) {
        for(let i=-3;i<=3;i++) box(154,10,9,steel,i*154,504,239*s);
        for(let i=-3;i<=3;i++) box(28,11,10,slate,166+43*i,515,201*s);
      }
    }
  }
};
