/* 巷口文具店。局部座標以地板為零，櫃架的正面朝局部 +z。 */
(function () {
  CIRCUIT.ROOMS.shop = (sc, T, y, env) => {
    const { T3: G, lin, tex } = CIRCUIT.tools(sc, 'shop');
    const pi = Math.PI, half = pi / 2, rnd = SIM.rng(124);
    const root = new G.Group();
    root.name = '巷口文具店';
    root.position.y = y;
    sc.add(root);
    sc.background = lin('#dca577');
    sc.fog = new G.Fog(lin('#f9c692'), 19, 238);
    env.sun.color.copy(lin('#ffe8c5'));
    env.sun.position.set(7, 9, 12);
    env.sun.intensity = 1.04;
    env.fill.color.copy(lin('#d4edff'));
    env.fill.position.set(-9, 5, -6);
    env.fill.intensity = .39;
    const floor = env.ground;
    const { width=200, height=200 } = floor.geometry.parameters || {};
    floor.material = tex('stone', { lit: '#191827', tint: '#e1edeb', side:G.FrontSide, mirror:true, repeat: [width / 8, height / 8] });
    floor.receiveShadow = true;
    floor.renderOrder = 30;
    // Three.js 先比較群組順序。賽道的透明標線仍由透明佇列處理。
    env.lane.traverse(o => { if (o.isMesh && !o.material.transparent) o.renderOrder = -10; });

    // 同一個可見性區域、同一材質只產生一個網格。裁切貼圖時用左上角為原點。
    const plain = new G.MeshLambertMaterial({ vertexColors: true, side: G.FrontSide, emissive: lin('#21101a') });
    const sheet = plain.clone();
    sheet.side = G.DoubleSide; // 唯有紙片、葉子、網格等需要從兩邊看
    const paint = (name, lit = '#24101a') => tex(name, { lit, vertexColors: true, side:G.FrontSide });
    const wood = paint('counter'), wall = paint('wall'), view = paint('door', null);
    const panel = [.047, .54, .294, .89], all = [0, 0, 1, 1];
    const sections = [];
    function section(name) {
      const g = new G.Group();
      g.name = name;
      root.add(g);
      sections.push([g, new Map()]);
      return g;
    }
    const room = section('店內'), north = section('後牆'), west = section('文具牆');
    const east = section('臨街窗'), south = section('店門'), ceiling = section('屋頂');
    const island = section('中島');
    const tunnel = section('書本山洞'), roof = section('倒扣的硬皮書');
    const structure = section('中島骨架');
    let part = room, frame = new G.Matrix4();
    function local(group, x, h, z, angle, draw) {
      const saved = frame, previous = part;
      part = group;
      frame = saved.clone().multiply(new G.Matrix4().makeRotationY(angle).setPosition(x, h, z));
      draw();
      part = previous;
      frame = saved;
    }
    const v = new G.Vector3(), colors = new Map();
    function rgb(c) {
      if (typeof c !== 'string') return c;
      if (!colors.has(c)) colors.set(c, lin(c));
      return colors.get(c);
    }
    function face(mat, points, rect = all, tint = '#ffffff', reverse = false) {
      const m = sections.find(a => a[0] === part)[1];
      if (!m.has(mat)) m.set(mat, { p: [], u: [], c: [], i: [] });
      const { p, u, c, i } = m.get(mat), n = p.length / 3;
      const [a, b, d, e] = rect;
      points.forEach((q, j) => {
        v.fromArray(q).applyMatrix4(frame).toArray(p, p.length);
        const color=rgb(Array.isArray(tint) ? tint[j] : tint);
        // 地腳和架內的環境遮蔽烘進頂點色，不佔用光源或貼圖。
        let ao=1;
        if(!mat.transparent && part!==ceiling) {
          const foot=Math.min(1,Math.max(0,v.y/1.05));
          ao=(.46+.54*foot)*(part===tunnel?.65:part===room?.95:.84);
          if(part===north || part===west || part===south || part===island || part===structure) {
            const height=((v.y-.56)%2.53+2.53)%2.53;
            ao*=1-.24*Math.max(0,(height-1.58)/.95);
          }
        }
        c.push(color.r*ao,color.g*ao,color.b*(.08+.92*ao));
        u.push(j === 1 || j === 2 ? d : a, 1 - (j < 2 ? e : b));
      });
      // 反轉索引而不反轉 UV，保留布袋背面、書頁等原有的圖案方向。
      if (reverse) {
        i.push(n,n+2,n+1);
        if(points.length===4) i.push(n,n+3,n+2);
      } else {
        i.push(n,n+1,n+2);
        if(points.length===4) i.push(n,n+2,n+3);
      }
    }
    function front(x, h, z, w, ht, mat, uv, color) {
      const l = x - w / 2, r = l + w;
      face(mat, [[l,h,z],[r,h,z],[r,h+ht,z],[l,h+ht,z]], uv, color);
    }
    // 靠牆或相接處可略過正、背、左、右、頂、底 (f b l r t d)。
    function box(x, h, z, w, ht, d, color, mat = plain, uv = all, omit = '') {
      const a = x - w/2, b = x + w/2, l = z - d/2, r = z + d/2, t = h + ht;
      if (!omit.includes('f')) front(x,h,r,w,ht,mat,uv,color);
      if (!omit.includes('b')) front(x,h,l,-w,ht,mat,uv,color);
      if (!omit.includes('l')) face(mat, [[a,h,l],[a,h,r],[a,t,r],[a,t,l]], uv, color);
      if (!omit.includes('r')) face(mat, [[b,h,r],[b,h,l],[b,t,l],[b,t,r]], uv, color);
      if (!omit.includes('t')) face(mat, [[a,t,r],[b,t,r],[b,t,l],[a,t,l]], uv, color);
      if (!omit.includes('d') && h+frame.elements[13]>0.001) face(mat, [[a,h,l],[b,h,l],[b,h,r],[a,h,r]], uv, color);
    }
    const oak = (x,h,z,w,ht,d,c = '#f2d6b4') => part===room ?
      box(x,h,z,w,ht,d,c,wood,panel) : box(x,h,z,w,ht,d,part===ceiling?'#ac9985':'#596862');
    const H = 22, L = -29, R = 44, B = -39, F = 12;
    function shell(g,x,z,a,w) {
      local(g,x,0,z,a,() => {
        const mint='#80c1ac', trim='#396964';
        front(0,0,0,w,8.4,plain,all,mint);
        front(0,8.4,0,w,H-8.4,plain,all,['#eee3cb','#eee3cb','#b6aa91','#b6aa91']);
        for(const h of [0,8.28,17.6,H-1]) box(0,h,.14,w,h===8.28?.13:.57,.35,h<9?trim:'#d9c9af',plain,all,'b');
        const count=Math.ceil(w/16);
        for(let j=0;j<=count;j++) {
          const m=w*(j/count-.5);
          box(m,0,.37,1.12,8.4,1,mint,plain,all,'bt');
          box(m,8.4,.37,1.12,H-8.4,1,'#e2d9b8',plain,all,'bdt');
        }
      });
    }
    function panes(g,x,z,a,w,base,ht) {
      local(g,x,base,z,a,() => {
        for(const side of [-1,1]) {
          const shift=side>0 && g===south ? .23 : 0, u=w*side/4;
          if(g===south) {
            // 紗網與街景分層，木門下半改成綠漆鐵皮，窗格後可見騎樓。
            front(u,0,shift,w/2,ht,view,side<0?[.021,.04,.496,.777]:[.504,.04,.978,.777],'#fffde6');
            box(u,.03,.15+shift,w/2,2.03,.21,'#357563');
            for(let j=0;j<25;j++) front(u-5.93+j*.49,2.05,.064+shift,.026,8.4,sheet,all,'#436455');
            for(let j=0;j<18;j++) front(u,2.17+j*.48,.067+shift,11.94,.02,sheet,all,'#516e5e');
          } else front(u,0,shift,w/2,ht,view,side<0?[0,0,.5,1]:[.5,0,1,1],'#fff9e5');
          for(const p of [.48,.313,.166,.01]) box(w*p*side,0,.16+shift,p===.01?.46:.26,ht,.42,'#386f5a',plain,all,'b');
          for(const j of [0,.211,.493,.765,.968]) box(u,j*ht,.19+shift,w/2,.28,.45,'#468878',plain,all,'b');
        }
        oak(0,-.22,.21,w+.5,.25,1.05);
      });
    }
    panes(south,8,10.94,pi,24,0,16.3);
    // 捲門下緣與軌道在紗門前，鋼片折邊接住騎樓的光。
    local(south,8,0,10.94,pi,()=>{
      for(const x of [-12.14,12.14]) box(x,0,1,.4,17.4,.62,'#546461');
      for(let i=0;i<13;i++) {
        front(0,10.46+i*.53,1.085,24,.54,plain,all,i%2?'#98acac':'#a4b9b5');
        front(0,10.46+i*.53,1.1,24,.07,plain,all,'#586666');
      }
      box(0,10.25,1,24,.26,.4,'#3b5358');
    });
    panes(east,43,-14,-half,24,3.6,15.8);
    local(ceiling,7.5,H,-13.5,0,() => {
      const pine=plain;
      for(let i=0;i<2;i++) for(let j=0;j<24;j++) {
        const x=(i-1)*(R-L)/2, z=(j-12)*(F-B)/24;
        const r=x+(R-L)/2, b=z+(F-B)/24;
        face(pine,[[x,0,z],[r,0,z],[r,0,b],[x,0,b]],[0,.004,1,.097],j%2?'#d9d3bd':'#e2decc');
      }
      for (let j=-30;j<=30;j+=12) oak(j,-1,0,.93,1.2,F-B);
      for (const j of [-16,0,16]) oak(0,-1.42,j,R-L,.8,.88);
    });

    const goods=paint('goods'), stock=paint('stock'), fair=paint('fair'), misc=paint('sundries');
    const tile=i=>[i%4*.25+.003,i<12?Math.floor(i/4)*.25+.003:.746,
      i%4*.25+.247,i>=12?.996:i>=8?.737:Math.floor(i/4)*.25+.247];
    const foil=['#de3922','#ffc630','#409342','#315998','#ea7239','#d74b81','#289f94','#782334'];
    // 袋子中段鼓起，兩道封口夾扁。正反與側褶共用包裝圖。架內只做有機會露出的面。
    function packet(x,h,z,w,ht,id,lean=0,onShelf=false) {
      const extra=part===room && (id===1||id===4);
      const mat=extra?misc:goods, [u,v,U,V]=tile(extra?(id===1?12:13):id);
      const point=(s,j,k)=>[x+s*w*(.5-.064*Math.abs(k)),h+ht*j,z-lean*j+k*w*.26];
      const levels=[0,.17,.8,1];
      for(const dir of onShelf ? [1] : [-1,1]) {
        const p=(s,j)=>point(s,j,j===0||j===1?0:dir);
        for(let i=1;i<levels.length;i++) {
          const l=levels[i-1], t=levels[i];
          face(mat,[p(-1,l),p(1,l),p(1,t),p(-1,t)],[u,V-(V-v)*t,U,V-(V-v)*l],'#ffffff',dir<0);
        }
      }
      for(const s of [-1,1]) {
        const p=(j,k)=>point(s,j,k);
        const uv=[u+.04,v+.03,U-.04,V-.03], tint='#e6cfae';
        if(onShelf) {
          face(mat,[p(0,0),p(.8,-1),p(.8,1),p(.17,1)],uv,tint,s<0);
        } else {
          face(mat,[p(0,0),p(.17,-1),p(.17,1)],[u,V-.04,U,V],tint,s<0);
          face(mat,[p(.17,-1),p(.8,-1),p(.8,1),p(.17,1)],uv,tint,s<0);
        }
        face(mat,[p(.8,-1),p(1,0),p(.8,1)],[u,v,U,v+.05],tint,s<0);
      }
    }
    // 依實際包裝邊緣切開，讓每一排文具有自己的深度與頂面。
    function stockRow(x,h,z,w,ht,toys,near,shift) {
      const cuts=toys?[0,.13,.248,.362,.508,.648,.765,.874,1]:[0,.19,.38,.502,.646,.781,.884,1];
      const t=toys?.255:.004, b=toys?.469:.244;
      let left=x-w/2, previous;
      for(let j=0;j<cuts.length-1;j++) {
        const k=(j+shift)%(cuts.length-1);
        const a=cuts[k],d=cuts[k+1], span=w*(d-a)/(1-cuts[0]),top=h+ht*(.9+.1*rnd());
        const f=z-rnd()*.32;
        front(left+span/2,h,f,span-.018,top-h,stock,[a+.002,t,d-.002,b],
          ['#f7ebdf','#f7ebdf','#a39898','#a39898']);
        if(near) {
          // 相鄰商品只畫突出的一側，兩端保留整片側面。
          const edge=(u,frontZ,backZ,high,reverse)=>{
            face(stock,[[u,h,frontZ],[u,h,backZ],[u,high,backZ],[u,high,frontZ]],
              [a+.006,t,a+.025,b],['#f0d9bf','#756063','#756063','#f0d9bf'],reverse);
          };
          if(!previous) edge(left,f,z-1.2,top,true);
          else if(f>previous.f) edge(left,f,previous.f,top,true);
          else edge(left,previous.f,f,previous.top,false);
          if(j===cuts.length-2) edge(left+span,f,z-1.2,top,false);
          previous={f,top};
          if(h<3) face(plain,[[left,top,f],[left+span,top,f],[left+span,top,z-1.2],[left,top,z-1.2]],all,'#ac8e79');
        }
        left+=span;
      }
    }
    function rack(group,x,z,a,count,w,rows,style,depth=3) {
      local(group,x,0,z,a,()=>{
        const pitch=2.53, top=rows*pitch+.5, span=count*w;
        const enamel=style%2?'#c6d7ce':'#f1e5c8', rail=style%2?'#386864':'#994735';
        if(group===island) part=structure;
        box(0,0,-depth/2,span,.52,depth+.12,rail,plain,all,'bt');

        for(let j=0;j<=count;j++) {
          const u=w*j-span/2;
          box(u,0,-depth/2,.15,top+.19,depth,enamel,plain,all,'fbt');
          front(u,0,.15,.22,top+.21,plain,all,rail);
          for(let i=0;i<Math.min(5,rows*3);i++) front(u,.63+i*.84,.155,.067,.17,plain,all,'#302832');
        }
        for(let i=0;i<=rows;i++) {
          const h=.5+i*pitch;
          if(i<rows) box(0,h-.14,-depth/2,span,.2,depth+.2,enamel,plain,all,i?'b':'bd');
          front(0,h-.13,.111,span,.054,plain,all,rail);
          if(i===rows) break;
          part=group;
          for(let j=0;j<count;j++) {
            const u=(j+.5)*w-span/2, kind=(style+j*2+i+(i%3===2?1:0))%5;
            if(kind===0||kind===3) {
              const n=5+(i+j)%2, step=(w-.34)/n;
              for(let k=0;k<n;k++) {
                const id=(style+3*i+j+Math.floor(k/2))%8, m=u+(k-(n-1)/2)*step;
                if(i<3) {
                  const f=-.31-rnd()*.22, ht=1.78+rnd()*.49, lean=.22+rnd()*.48;
                  if(i===0 || (group===island && i===1)) packet(m,h+.06,f,step*.98,ht,id,lean,true);
                  else {
                    const a=step*.47;
                    face(goods,[[m-a,h+.06,f+.24],[m+a,h+.06,f+.24],
                      [m+a,h+.06+ht,f-lean],[m-a,h+.06+ht,f-lean]],tile(id));
                  }
                }
                else front(m,h+.06,-.41,step-.04,2.14,goods,tile(id));
              }
              front(u,h+.32,.125,w-.21,.068,plain,all,'#c1bdaa');
            } else stockRow(u,h+.06,-.13,w-.32,2.24,kind===2||(kind===4&&i%2===0),i<2,i*3+j+style);
          }
          if(group===island) part=structure;
        }
        box(0,top-.14,-depth/2,span+.34,.43,depth+.32,enamel,plain,all,'b');
        front(0,.5,-depth+.21,span,top-.5,plain,all,'#423435');
      });
    }
    rack(north,7,-33,0,5,10.6,6,0,4.9);
    rack(west,-23,-13.5,half,4,10.6,6,2,4.8);
    rack(south,-14.8,6.6,pi,2,10,5,3,3.35);
    rack(south,30.3,7.2,pi,2,9.9,5,1,3.2);
    shell(north,7.5,B,0,R-L);
    shell(south,7.5,F,pi,R-L);
    shell(east,R,-13.5,-half,F-B);
    shell(west,L,-13.5,half,F-B);


    function doubleRack(x,z,n,w,rows) {
      rack(island,x,z+2.15,0,n,w,rows,0,2.15);
      rack(island,x,z-2.15,pi,n,w,rows,3,2.15);
    }
    doubleRack(7,-6.3,3,10.3,3);
    doubleRack(1,-19.25,2,10.5,2);
    const pages=paint('pages');
    const [start,end] = T.def.cave, mid = SIM.pose(T,1,(start+end)/2), len = end-start;
    const cx = mid.x, cz = -mid.y;
    // 書背沿圓弧包覆兩側，入口三冊橫排，往內轉九十度直排。
    function volume(w,ht,d,id) {
      const r=w*.5;
      // 書芯夾在封面與書背內，只露出頂部與後切口。
      const d0=-d+.03, y=ht-.045;
      front(0,0,d0,-w,y,pages,[.1,.02,.85,.98],'#e5c293');
      face(pages,[[-r,y,0],[r,y,0],[r,y,d0],[-r,y,d0]],[.1,.02,.85,.98],'#e5c293');
      for(const s of [-1,1]) {
        const x=r*s;
        face(goods,[[x,0,0],[x,0,-d],[x,ht,-d],[x,ht,0]],tile(12+id%4),'#fff0d0',s<0);
      }
      const segments=4;
      for(let j=0;j<segments;j++) {
        const a=pi*j/segments, b=pi*(j+1)/segments;
        const x0=-r*Math.cos(a), z0=.19*Math.sin(a), x1=-r*Math.cos(b), z1=.19*Math.sin(b);
        const strip=(l,t,mat,uv,col)=>face(mat,[[x0,l,z0],[x1,l,z1],
          [x1,t,z1],[x0,t,z0]],uv,col);
        const base=foil[(id+1)%8], [u,v,U,V]=tile(12+id%4);
        strip(0,.23,plain,all,base);
        strip(.23,.295,plain,all,'#ffe9ab');
        strip(.295,.62,plain,all,base);
        strip(.62,.89,plain,all,'#ffefc2');
        strip(.89,ht-1.14,plain,all,base);
        strip(ht-1.14,ht-.44,goods,[u+(U-u)*j/segments,v,u+(U-u)*(j+1)/segments,V],'#fff7e0');
        strip(ht-.44,ht-.25,plain,all,base);
        strip(ht-.25,ht-.204,plain,all,'#ffe9ab');
        strip(ht-.204,ht,plain,all,base);
        face(plain,[[x0,ht,z0],[x1,ht,z1],[0,ht,-.025]],all,'#896438');
      }
    }
    for(const sign of [-1,1]) {
      for(const dir of [-1,1]) for(let j=0;j<3;j++) {
        local(tunnel,cx+dir*(len/2-.13),0,cz+sign*(2.63+j*.86),dir*half,() =>
          volume(.845,3.65,1.72, [1,2,3,5,7,10][j+(sign>0?3:0)]));
      }
      const step=(len-3.8)/10;
      for(let j=0;j<10;j++) {
        local(tunnel,cx+(j-4.5)*step,0,cz+sign*(2.27+rnd()*.08),sign<0?0:pi,() =>
          volume(step-.082,3.64,2.43,(j*7+(sign>0?3:2))%24));
      }
    }
    local(roof,cx,0,cz,0,() => {
      const n=len/2+.17;
      for(const sign of [-1,1]) {
        const point = (x,t,layer) => [x,6.16-2.21*t+(layer===0 ? -.3-.32*Math.sin(pi*t)-.59*(1-t) : layer*.14),sign*5*t];
        for(let i=0;i<6;i++) {
          const a=i/6, b=(i+1)/6;
          for(const side of [-1,1]) {
            const f=(t,k)=>point(side*n,t,k);
            face(pages,[f(a,0),f(b,0),f(b,1),f(a,1)],[a,.08,b,.48],'#ffddb1',side===sign);
            face(plain,[f(a,1),f(b,1),f(b,2),f(a,2)],all,'#154a40',side===sign);
          }
          face(pages,[point(-n,a,0),point(n,a,0),point(n,b,0),point(-n,b,0)],
            [0,a*.22,1,b*.22],['#987363','#987363','#987363','#987363'],sign<0);
        }
        const outer=sign*5.14;
        face(fair,[[-n,4.17,outer],[n,4.17,outer],[n,6.44,0],[-n,6.44,0]],[.505,.51,.993,.995],'#ffffff',sign<0);
        face(pages,[point(-n,1,0),point(n,1,0),point(n,1,1),point(-n,1,1)],[0,0,1,.08],'#ffffff',sign<0);
        box(0,4.016,outer,len+.56,.18,.2,'#155449');
        box(0,4.095,outer,len+.58,.036,.215,'#ffd483');
      }
      box(0,6.28,0,len+.65,.22,.38,'#24594d');
      for(const x of [-n+.22,-n+.45,n-.22,n-.45]) box(x,6.274,0,.068,.236,.4,'#ffd27a');
    });
    const shade = new G.MeshBasicMaterial({transparent:true, opacity:.57, depthWrite:false,
      vertexColors:true, side:G.FrontSide, fog:false});
    const gleam = new G.MeshBasicMaterial({transparent:true, opacity:.49, depthWrite:false,
      vertexColors:true, side:G.FrontSide, blending:G.AdditiveBlending, fog:false});
    // 沿書脊留細縫。陰影跟著賽道面走，兩端保留出入口的反光。
    local(roof,cx,0,cz,0,() => {
      const edge = len/2;
      for(const [a,b,ht] of [[-2.24,-1.75,.022],[-1.57,1.57,.319],[1.75,2.24,.022]]) {
        face(shade,[[-edge,ht,a],[edge,ht,a],[edge,ht,b],[-edge,ht,b]],all,'#160e2a',true);
        for(let j=0;j<9;j++) {
          const p=(j-4)*(len-3.8)/10-.44;
          if(j%4===1) continue;
          const d=Math.min(b,.95+rnd()*.6), l=Math.min(a,d);
          if (l<d) face(gleam,[[p+l*.31,ht+.005,l],[p+d*.31,ht+.005,d],
            [p+d*.31+.108,ht+.005,d],[p+l*.31+.065,ht+.005,l]],all,
            ['#3b1a0e','#ffd288','#ffe5af','#4b210e']);
        }
      }
    });
    for(const side of [-1,1]) for(let j=-4;j<=4;j++) {
      const p=cx+j*(len-3.8)/10, z=cz+side*2.054;
      local(tunnel,0,0,0,0,()=>{
        const apex=2.13+.86*Math.cos(j*1.5);
        face(gleam,[[p-.055,0,z],[p+.055,0,z],[p+.025,apex,z],[p-.026,apex,z]],all,
          ['#fac378','#ffe0a4','#401e0b','#401e0b'],side>0);
        face(gleam,[[p-.39,.03,z],[p,.03,z],[p,apex,z],[p-.15,apex,z]],all,
          ['#000000','#f48522','#6f2904','#000000'],side>0);
      });
    }
    const glass = new G.MeshBasicMaterial({vertexColors:true, transparent:true, opacity:.18,
      depthWrite:false, side:G.FrontSide});
    // 以兩端圓心、半徑做圓柱、圓錐或玻璃的旋轉剖面。
    function rod(from,to,r,s,c,n=8,mat=plain,caps=true) {
      const A=new G.Vector3(...from), B=new G.Vector3(...to);
      const axis=B.clone().sub(A).normalize();
      if (!axis.lengthSq()) axis.set(0,1,0);
      const u=new G.Vector3(0,1,0);
      if (Math.abs(axis.y)>.99) u.set(1,0,0);
      u.cross(axis).normalize();
      const w=axis.clone().cross(u);
      function rim(origin,radius,j) {
        const a=j*2*pi/n;
        return origin.clone().addScaledVector(u,radius*Math.cos(a)).addScaledVector(w,radius*Math.sin(a)).toArray();
      }
      for(let j=0;j<n;j++) {
        const a=rim(A,r,j), b=rim(A,r,j+1), d=rim(B,s,j+1), e=rim(B,s,j);
        face(mat,r===0 ? [a,d,e] : s===0 ? [a,b,d] : [a,b,d,e],all,c);
        if (caps) {
          if (r && from[1]+frame.elements[13]>0.001) face(mat,[from,b,a],all,c);
          if (s) face(mat,[to,e,d],all,c);
        }
      }
    }
    function lathe(profile,c,n=12,mat=plain) {
      const rim=(h,r,j)=>[r*Math.sin(j*2*pi/n),h,r*Math.cos(j*2*pi/n)];
      for(let i=1;i<profile.length;i++) {
        const [h,r]=profile[i-1], [t,s]=profile[i];
        for(let j=0;j<n;j++) {
          const a=rim(h,r,j), b=rim(h,r,j+1), d=rim(t,s,j+1), e=rim(t,s,j);
          face(mat,!r?[a,d,e]:!s?[a,b,d]:[a,b,d,e],all,c);
        }
      }
    }
    const lacquer=paint('capsule');
    const balls = [], candy = ['#ff392e','#ffa723','#1ac28b','#267be1','#ff80a3','#ffd94a','#a987ed'];
    function bead(x,h,z,r,c) {
      balls.push([new G.Matrix4().multiplyMatrices(frame,new G.Matrix4().makeScale(r,r,r).setPosition(x,h,z)),rgb(c),part]);
    }
    function capsule() {
      const red='#e42e19', trim='#ff5c2d';
      for (const x of [-1.56,1.56]) for (const z of [-1.44,1.44])
        rod([x,.035,z],[x*.9,1,z*.9],.21,.32,red,5,plain,false);
      box(0,.78,0,3.98,.33,3.8,red);
      box(0,1.08,0,3.76,.1,3.6,trim,plain,all,'d');
      box(0,1.17,0,3.54,3.04,3.39,'#ffe2d6',lacquer,[.084,.609,.113,.873],'td');
      box(0,4.17,0,3.82,.24,3.63,trim);
      box(0,1.52,1.71,2.89,2.27,.105,'#ba291c',plain,all,'b');
      for(const a of [-1,1]) {
        box(a*1.53,1.26,1.737,.036,2.82,.04,'#ffb569',plain,all,'btd');
        box(a*1.42,1.4,1.766,.039,2.44,.026,'#f75629',plain,all,'btd');
          for(const b of [1.72,3.58]) front(a*1.23,b,1.803,.11,.11,plain,all,'#e7b671');
      }
      const dial=(h,z,r,d,col)=>{
        rod([0,h,z],[0,h,z+d],r,r,col,9,plain,false);
        rod([0,h,z+d],[0,h,z+d+.002],r,0,col,9,plain,false);
      };
      dial(3.04,1.75,.76,.12,'#623d34');
      dial(3.04,1.87,.68,.14,'#ffdda0');
      dial(3.04,2.01,.57,.07,'#856d66');
      dial(3.04,2.08,.48,.072,'#cab6a1');
      box(0,2.95,2.21,1.2,.19,.23,'#fff3c9');
      box(0,1.34,1.8,1.21,.86,.18,'#d4baa0');
      box(0,1.42,1.91,1,.65,.09,'#291e24');
      box(0,1.39,2.02,1.04,.09,.25,'#fce2c3');
      box(1.12,3.13,1.8,.43,.64,.08,'#cdb49d',plain,all,'b');
      box(1.12,3.23,1.85,.075,.44,.03,'#422333',plain,all,'b');
      lathe([[4.3,1.53],[5.09,2.06],[6.6,2.15],[8.02,1.63]],'#d4f7ff',10,glass);
      for(let j=0;j<3;j++) {
        const count = j===2 ? 5 : 7, rad=j===2?1.1:1.41;
        for(let i=0;i<count;i++) {
          const a=(i+j*.5)*2*pi/count;
          bead(rad*Math.cos(a),4.95+j*.8+rnd()*.17,rad*Math.sin(a),.448,candy[(i+3*j)%7]);
        }
        if(j===2) bead(0,5+j*.8,0,.55,candy[j]);
      }
      lathe([[7.94,1.66],[8.05,1.92],[8.31,1.91],[8.61,1.69],[8.74,1.24],[8.78,0]],red,10);
      rod([0,8.78,0],[0,8.91,0],.23,.2,'#ffdb85');
      for(const [h,r] of [[4.42,1.72],[7.99,1.87],[8.3,1.92]]) lathe([[h,r],[h+.055,r]],'#ffb272',10);
      for (const a of [.64,1.02,2.27,3.86]) {
        const p=(r,h,t)=>[r*Math.cos(a+t),h,r*Math.sin(a+t)];
        face(gleam,[p(2.16,5.36,0),p(2.16,5.36,.028),p(2.04,7.52,.077),p(2.04,7.52,.015)],all,'#fffbee',true);
      }
    }
    for(const [x,z,a] of [[29.9,4.18,-2.95],[34.3,3.64,-2.72],[38.47,1.96,-2.48]])
      local(room,x,0,z,a,capsule);
    function stack(x,h,z,count,scale=1) {
      for(let i=0;i<count;i++) {
        const thick = (.27+rnd()*.27)*scale, w = (1.95+rnd()*.35)*scale, d=w*.8;
        local(part,x+rnd()*.23,h,z,(rnd()-.5)*.49,() => {
          const art=tile(12+Math.floor(rnd()*4));
          box(0,.045,0,w-.08,thick,d-.07,'#ffe5c4',pages,[0,0,.78,.13],'tdf');
          box(0,thick+.044,0,w,.048,d,'#ffefda',goods,art,'d');
          front(0,0,-d/2,-w,.048,goods,art,'#ffefda');
          box(0,.035,d/2,w,thick+.025,.082,foil[i%8],plain,all,'b');
        });
        h+=thick+.093;
      }
    }
    function kit(x,h,z,w,ht,d,k) {
      box(x,h,z,w,ht,d,k%2?'#173665':'#d83523',plain,all,h>2?'b':'bd');
      const art=k%3===0?fair:goods, rect=art===fair?[.505,.51,.997,.992]:tile(12+k%2);
      front(x,h+.035,z+d/2+.012,w-.05,ht-.07,art,rect);
      face(art,[[x-w/2,h+ht+.01,z+d/2],[x+w/2,h+ht+.01,z+d/2],
        [x+w/2,h+ht+.01,z-d/2],[x-w/2,h+ht+.01,z-d/2]],rect);
      front(x,h+.05,z+d/2+.019,w-.04,.062,plain,all,'#fff8ca');
    }
    // 玻璃櫃，弧形上緣由三片斜玻璃與黃銅壓條接合。
    local(room,37.66,0,-13.7,-half,() => {
      const n=12, profile=[[.64,0],[3.37,0],[4.11,-.24],[4.76,-.73],[5.22,-1.46]];
      oak(0,0,-1.87,24,.64,3.92,'#b48874');
      oak(0,.58,-1.84,24,.19,4.05);
      oak(0,.74,-3.66,24,4.4,.27);
      for(const u of [-8,0,8]) {
        front(u,.77,-2.57,7.93,4.38,wood,[.025,.04,.976,.46]);
        for(let j=0;j<4;j++) {
          const [a,d]=profile[j], [b,e]=profile[j+1];
          face(glass,[[u-4,a,d],[u+4,a,d],[u+4,b,e],[u-4,b,e]],all,'#a4dcff');
          for(const offset of [-2.89,-2.64,2.8]) {
            const w=offset===-2.89?.12:.037;
            const l=u+offset+a*.38, r=u+offset+b*.38;
            face(gleam,[[l,a,d+.018],[l+w,a,d+.018],[r+w,b,e+.018],[r,b,e+.018]],all,
              ['#503b2a','#503b2a','#c3d8ec','#c3d8ec']);
          }
        }
      }
      for(const u of [-n,-4,4,n]) {
        for(let i=1;i<profile.length;i++) {
          const [h,z]=profile[i-1], [t,d]=profile[i];
          rod([u,h,z],[u,t,d],.095,.095,'#bd813f',5,plain,false);
        }
        oak(u,.65,-3.35,.16,4.6,.24);
      }
      for(const u of [-n,n]) {
        for(let j=1;j<profile.length;j++) {
          const [a,d]=profile[j-1], [b,e]=profile[j];
          face(glass,[[u,a,-3.45],[u,a,d],[u,b,e],[u,b,-3.45]],all,'#b7e3f3',u>0);
        }
      }
      oak(0,5.19,-2.64,24.52,.23,2.61);
      // 玻璃層板只保留靠走道的亮邊。
      box(0,2.56,-.22,24,.066,.09,'#ffe29e');
      for(let j=0;j<10;j++) {
        const u=-10.79+j*2.39;
        kit(u,.78,-1.16,2.29,1.54,1.35,j);
        if(j%3!==1) kit(u,2.68,-1.44,2.33,1.47,1.15,j+4);
        else front(u,2.7,-1,1.74,1.84,misc,tile(4+j%4));
      }
      for(const [u,n] of [[-8.5,3],[-6,2],[7.34,4],[9.86,2]])
        for(let j=0;j<n;j++) local(room,u,5.42+j*.79,-2.62,rnd()*.27-.13,()=>kit(0,0,0,2.47,.79,1.79,n+j));
    });
    stack(-17.15,0,-30.8,4,1.16);
    local(island,0,0,0,0,()=>{
      stack(4.9,8.38,-6.3,4,1.27);
      stack(9.4,8.38,-6.2,3);
      stack(-3.65,5.85,-19.13,3,1.44);
      stack(6.52,5.85,-19.15,5,1.26);
    });
    function pencil(x,z,a,r) {
      local(room,x,r,z,a,() => {
        const segment=(l,b,p,q,c,n=8)=>rod([l*r,0,0],[b*r,0,0],p*r,q*r,c,n,plain,l===-12.28 || b===10.46);
        segment(-9,7,1,1,'#ffb919',6);
        segment(7,9.74,1,.24,'#fbd092',6);
        segment(9.74,10.46,.24,.01,'#352533',6);
        segment(-10.9,-9,1.02,1.02,'#d1caca');
        for(const b of [-10.88,-10.57,-9.48,-9.2]) segment(b,b+.115,1.05,1.05,'#927f73');
        segment(-12.16,-10.91,.91,.94,'#f07671');
        segment(-12.28,-12.16,.78,.91,'#ff9989');
      });
    }
    pencil(12,-12.99,-.135,.82);
    pencil(25.12,3.55,.08,.237);
    function stool(x,z) {
      local(room,x,0,z,.2,() => {
        for(const a of [-1,1]) for(const b of [-1,1]) {
          rod([a*1.12,0,b*1.12],[a*.75,3.2,b*.75],.15,.21,'#d51e19',5,plain,false);
          if(a===1) rod([-.99,1,b],[.99,1,b],.09,.09,'#f42c20',5,plain,false);
          if(b===1) rod([a,1.17,-.99],[a,1.17,.99],.09,.09,'#e31c12',5,plain,false);
        }
        lathe([[3,0],[3,1.47],[3.08,1.62],[3.36,1.62],[3.49,1.48],[3.49,0]],'#ef2a1a',10);
      });
    }
    stool(25.32,-13.76);
    stool(-20.9,-3.05);
    stool(34.21,-27.9);
    // 罐內的散裝糖有自己的圓柱表面，外皮用肩線、蓋緣和高光表現。
    function jar(x,h,z,s,id=0) {
      local(room,x,h,z,0,()=>{
        frame.scale(new G.Vector3(s,s,s));
        const a=id*.25+.005, fill=1.38+rnd()*.31;
        const near=s>1, n=near?12:7;
        const rim=(i,y,r)=>[r*Math.sin(i*2*pi/n),y,r*Math.cos(i*2*pi/n)];
        for(let i=0;i<n;i++) {
          const u=a+(i%5)*.047;
          face(stock,[rim(i,.13,.814),rim(i+1,.13,.814),rim(i+1,fill,.814),rim(i,fill,.814)],
            [u,.714,u+.047,.994],['#d7b694','#d7b694','#fffae3','#fffae3']);
          face(stock,[rim(i,fill,.814),rim(i+1,fill,.814),[0,fill,0]],[u,.72,u+.047,.875]);
        }
        // 單層外殼，蓋底朝下，低角度不會透出後方商品。
        lathe([[.07,.86],[1.72,.86],[2,.65]],'#cbeeff',n,glass);
        lathe([[1.94,0],[1.94,.73],[2.17,.76],[2.21,0]],'#e91d17',n);
        if(near) lathe([[.07,.84],[.113,.85]],'#cad1c4',n);
        for(const a of near?[.66,1,2.53,3.72,5.47]:[.66,2.53,5.47]) {
          const p=(t,h)=>[.873*Math.cos(a+t),h,.873*Math.sin(a+t)];
          face(gleam,[p(0,.23),p(.047,.23),p(.12,1.67),p(.01,1.67)],all,
            ['#625760','#786858','#fffaec','#fffbea'],true);
        }
      });
    }
    jar(25,0,-4.23,1.39,3);
    jar(-11.7,0,-9.8,1.53,0);
    for(let i=0;i<5;i++) jar(40.17,5.42,-9.3-i*1.39,.78,i%4);
    for(let i=0;i<6;i++) jar(-5+i*1.5,2.03,5.14,.83,(i+1)%4);
    function cup(x,h,z,s,group=room) {
      local(group,x,h,z,0,() => {
        frame.scale(new G.Vector3(s,s,s));
        const near=h===0, n=near?12:8;
        lathe([[0,.7],[1.63,.77],[1.72,.82],[1.76,.73],[1.49,.67]],'#278383',n);
        if(near) {
          // 象牙色腰帶嵌彩色菱紋，沿桶壁貼合，從各方向都看得到。
          const p=(i,t)=>[(.713+.044*t)*Math.sin(i*pi/6),t,(.713+.044*t)*Math.cos(i*pi/6)];
          for(let i=0;i<12;i++) {
            for(const t of [.34,1.18]) face(plain,[p(i,t),p(i+1,t),p(i+1,t+.065),p(i,t+.065)],all,'#ffe5ae');
            const mid=(t)=>p(i,t).map((v,k)=>(v+p(i+1,t)[k])/2);
            face(plain,[mid(.48),p(i+1,.79),mid(1.1),p(i,.79)],all,i%2?'#ffbd49':'#a9e2c9');
          }
        }
        for(let i=0;i<7;i++) {
          const a=2*pi*i/7, dx=Math.sin(a), dz=Math.cos(a), ht=3.19+rnd()*.93;
          if(!near && i%3===1) continue;
          const pos=(l,t)=>[l*dx,t,l*dz];
          rod(pos(.38,1.32),pos(.96,ht),.124,.124,candy[i%7],4,plain,false);
          rod(pos(.96,ht),pos(1.045,ht+.34),.124,0,'#ffd492',4,plain,false);
        }
      });
    }
    cup(40.24,5.42,-15.68,.74);
    cup(-3.38,8.38,-6,.85,island);
    cup(17.36,8.38,-6.3,1,island);
    cup(27.49,0,-19.96,1.26);
    cup(-20.37,0,-23.11,1.52);
    function addBalls() {
      // 球面共用高光與暗部，顏色由每顆扭蛋、糖果的 instanceColor 決定。
      const geo = new G.SphereGeometry(1,5,3), normals=geo.attributes.normal, values=[];
      for(let i=0;i<normals.count;i++) {
        const nx=normals.getX(i), ny=normals.getY(i), nz=normals.getZ(i);
        const spec=Math.pow(Math.max(0,ny*.71+nx*-.61+nz*-.35),32);
        const band=Math.abs(ny)<.33 ? .95 : 1;
        const brightness=band*(.79+.39*ny+spec*3.54);
        values.push(brightness,brightness,brightness);
      }
      geo.setAttribute('color',new G.Float32BufferAttribute(values,3));
      const mat=new G.MeshPhongMaterial({vertexColors:true,shininess:46,specular:lin('#fff1d4')});
      for(const group of [room,ceiling]) {
        const batch=balls.filter(item=>item[2]===group);
        if(!batch.length) continue;
        const mesh=new G.InstancedMesh(geo,mat,batch.length);
        batch.forEach(([matrix,color],i)=>{ mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,color); });
        mesh.renderOrder = group===room ? 1 : 5;
        group.add(mesh);
      }
      balls.length=0;
    }
    // 地板以店內密、店外疏的網格記錄窗格投光與接觸陰影。
    // 保留外圍磨石地面，空拍切開近牆時不會露出邊緣。
    function lightFloor() {
      const nx=38, nz=28, geo=new G.PlaneGeometry(width,height,nx+2,nz+2);
      const {position,uv}=geo.attributes, color=[];
      const shadows=[
        [-1.54,-12.85,2.02,3.08,4],[36.7,-31.3,2.5,3.7,8],
        [29.9,4.18,1.87,1.73,4],[38.47,1.96,1.96,1.76,4],
        [-21.4,-13.5,1.22,5.42,2.7],[-21,-27,1.4,1.58,4.6],
        [36.23,-18.6,1.14,3.38,3.2],[7.53,4.84,1.6,1.13,1.61],
        [-9.2,5.15,1.36,1.13,2.95],[11.81,5.69,1.3,1.16,1.78],
        [-5.68,-31.3,1.76,1.17,1.72],[28.86,-30.25,1.37,1.2,4.29],
        [-1.12,5.29,4.9,1.55,2],[18.92,5.17,3.86,1.5,2],[7,-6.3,15.7,2.42,6],[1,-19.25,10.75,2.34,4],
        [7,-35,27,2.25,9],[-25,-13.5,2.2,21.5,10],[40,-13.7,2.6,12.1,4],
        [-14.8,8.5,10,2,7],[30.3,9,10,2,7],[41,-31.6,2,5,6],[41,3.3,2,4.5,6],
        [cx,cz+3.5,6,1.25,2],[cx,cz-3.5,6,1.25,2],
        [34.3,3.64,1.91,1.75,3.45],[25,-4.23,.95,.94,1.3],[-11.7,-9.8,1.08,1.07,1.5],
        [-16.3,-31,3.15,1.44,2.6],[-20,-30.8,1.4,1,1.1],[-12.8,-29.92,1.3,.83,.92],
        [23.96,-7.52,1.26,1.36,2],[-12.3,-17.55,1.25,2.5,1.7],
        [25.32,-13.76,1.19,1.25,1.4],[-20.9,-3.05,1.26,1.21,1.6],[34.21,-27.9,1.25,1.23,1.6],
        [-20.37,-23.11,1,1,1.9],[27.49,-19.96,.94,.95,1.7]
      ];
      const smooth=t=>Math.max(0,Math.min(1,t));
      function pane(a,b) {
        const d=Math.abs(a-12), bar=Math.abs((a+24)%4-2);
        return smooth((11.8-d)*1.7)*smooth((2.09-bar)*1.9)*smooth((b-2)*1.6)*
          smooth(18-b)*smooth(Math.min(Math.abs(b-7),Math.abs(b-13))*1.36);
      }
      for(let i=0;i<position.count;i++) {
        const a=i%(nx+3)-1,b=Math.floor(i/(nx+3))-1;
        const x=a<0 ? floor.position.x-width/2 : a>nx ? floor.position.x+width/2 : L+(R-L)*a/nx;
        const z=b<0 ? floor.position.z-height/2 : b>nz ? floor.position.z+height/2 : B+(F-B)*b/nz;
        const dx=x-floor.position.x, dz=z-floor.position.z;
        position.setXYZ(i,dx,-dz,0);
        uv.setXY(i,.5+dx/width,.5-dz/height);
        let windowLight=Math.max(pane(x+4+(11-z)*.58,11-z),pane(z+26+(43-x)*1.64,(43-x)*1.54));
        windowLight*=.81+.19*Math.sin(x*3.6+z)*Math.cos(z*2.48)+.14*rnd();
        let occlusion=1;
        for(const [px,pz,w,d,h] of shadows) {
          const f=Math.max(0,Math.min(h,Math.max(pz-z-d,(px-x-w)/.58)));
          const dist=Math.hypot(Math.max(0,Math.abs(x-px+.58*f)-w),Math.max(0,Math.abs(z-pz+f)-d));
          occlusion=Math.min(occlusion,.43+.57*smooth(dist/1.17)+.16*f/h);
          windowLight*=.09+.91*smooth(dist/.72);
        }
        const l=occlusion*(.58+.12*Math.cos((x+z)*.22));
        color.push(.69*l+windowLight*1.14,.7*l+windowLight*.96,.96*l+windowLight*.51);
      }
      geo.setAttribute('color',new G.Float32BufferAttribute(color,3));
      floor.geometry.dispose();
      floor.geometry=geo;
      floor.rotation.set(-half,0,0);
      floor.material.vertexColors=true;
    }
    lightFloor();
    // 接觸陰影只改地面顏色。只走訪橢圓所在的頂點範圍。
    function contact(x,z,rx,rz,a=0) {
      const {position:p,color:c}=floor.geometry.attributes;
      const {widthSegments:w,heightSegments:d}=floor.geometry.parameters;
      const r=Math.max(rx,rz)*1.55, co=Math.cos(a), si=Math.sin(a);
      const x0=Math.max(1,1+Math.floor((x-r-L)*(w-2)/(R-L))), x1=Math.min(w-1,1+Math.ceil((x+r-L)*(w-2)/(R-L)));
      const z0=Math.max(1,1+Math.floor((z-r-B)*(d-2)/(F-B))), z1=Math.min(d-1,1+Math.ceil((z+r-B)*(d-2)/(F-B)));
      for(let j=z0;j<=z1;j++) for(let i=x0;i<=x1;i++) {
        const k=j*(w+1)+i, dx=p.getX(k)+floor.position.x-x, dz=floor.position.z-p.getY(k)-z;
        const f=Math.hypot((dx*co-dz*si)/rx,(dx*si+dz*co)/rz);
        const l=.36+.64*Math.max(0,Math.min(1,(f-.62)/.83));
        c.setXYZ(k,c.getX(k)*l,c.getY(k)*l,c.getZ(k)*l);
      }
    }
    for(const spot of [[34.3,3.64,2.83,2.44],[25,-4.23,1.75,1.42],[-11.7,-9.8,1.8,1.48],
      [25.32,-13.76,1.85,1.62],[-20.9,-3.05,1.84,1.61],[34.21,-27.9,1.95,1.72],
      [11.27,-13.28,10.75,1.41,-.135],[24.94,3.48,2.92,.49,.08],
      [27.49,-19.96,1.61,1.36],[-20.37,-23.11,1.74,1.41],[-16.8,-31.4,3,1.97],
      [-12.8,-29.92,1.65,1.07],[24,-7.52,1.93,1.81],[-12.4,-17.8,1.79,2.94]])
      contact(...spot);
    // 樹葉間的光斑。中心比邊緣亮，長軸與拉門的影子同向。
    function glint(x,h,z,r,d,c) {
      const p=j=>[x+r*Math.cos(j*pi/3)+.55*d*Math.sin(j*pi/3),h,z+d*Math.sin(j*pi/3)];
      for(let j=0;j<6;j++) face(gleam,[[x,h,z],p(j),p(j+1)],all,[c,'#000000','#000000'],true);
    }
    const lightRand = SIM.rng(316);
    for(let j=0;j<37;j++) {
      const eastSide=j>24;
      const z=eastSide ? -21+lightRand()*20 : -4+lightRand()*13;
      const x=eastSide ? 27+lightRand()*11 : -6+lightRand()*22+.58*z;
      for(let i=0;i<10;i++) {
        const u=x+lightRand()*3-1.5, w=z+lightRand()*3-1.5;
        if (eastSide && (u<28 || u>37)) continue;
        const laneTop=(!eastSide && Math.abs(w)<1.45 && u>-8 && u<23) ||
          (eastSide && Math.abs(u-32)<1.39 && w<-8 && w>-18);
        const r=.08+lightRand()*.32, d=.14+lightRand()*.62;
        if(laneTop || i===0) glint(u,laneTop ? .322 : .038,w,r,d,
          laneTop?'#b8976d':i%3===0?'#ffdf95':'#f4b35e');
      }
    }
    for(let i=0;i<6;i++) {
      const x=-9.3+i*4;
      face(gleam,[[x, .323,-1.55],[x+3.4,.323,-1.55],[x+5.2,.323,1.55],[x+1.8,.323,1.55]],all,
        ['#4c2f18','#422512','#806136','#906937'],true);
    }
    // 固定吊扇與橫樑一起合併。
    local(ceiling,7.5,18,-13.5,0,()=>{
      rod([0,0,0],[0,3,0],.12,.12,'#68422f',5,plain,false);
      lathe([[2.4,.2],[2.64,.62],[2.79,.62]],'#36564d',6);
      for(const x of [-17,17]) for (const z of [-10,10]) {
        box(x,3.26,z,1,.44,6.4,'#9eaea7');
        for(const d of [-.23,.23]) {
          face(plain,[[x+d-.1,3.05,z-3],[x+d+.1,3.05,z-3],[x+d+.1,3.05,z+3],[x+d-.1,3.05,z+3]],
            all,new G.Color(3.1,3.2,2.8));
        }
      }
    });
    local(ceiling,7.5,18,-13.5,0,()=>{
      lathe([[-.56,0],[-.53,.56],[-.28,.92],[.23,.91],[.45,.68],[.56,0]],'#739888',6);
      for(let j=0;j<3;j++) local(ceiling,0,0,0,2*pi*j/3,()=>{
        box(2.72,0,0,4.12,.09,.89,'#88b8a1');
        box(1.06,-.05,0,.59,.13,.53,'#c39f61');
      });
    });
    // 吊盆和沿層板垂下的心形葉。用葉尖和葉根的頂點色保留明暗。
    function plant(group,x,h,z,size,length) {
      local(group,x,h,z,0,()=>{
        frame.scale(new G.Vector3(size,size,size));
        lathe([[0,.61],[1.22,.94],[1.22,0]],'#a85435',7);
        lathe([[1.1,.95],[1.22,.95]],'#ffba65',7);
        function leaf(p,a,drop,rad) {
          const [x,y,z]=p, dx=Math.cos(a)*rad,dz=Math.sin(a)*rad;
          const end=[x+dx,y-drop,z+dz];
          const mid=[x+dx*.47,y-drop*.38+.23*rad,z+dz*.47];
          const c=['#bac839','#79a334','#729041','#e3ce53','#54743b'][Math.floor(rnd()*5)];
          const side=dir=>[mid[0]+dz*.39*dir,mid[1]-.14*rad,mid[2]-dx*.39*dir];
          face(sheet,[p,side(1),end,side(-1)],all,['#44653c',c,'#cdda66',c]);
        }
        for(let j=0;j<16;j++) {
          const a=j*2.4, r=rnd()*.71, up=1.25+rnd()*.93;
          if(j<9) leaf([r*Math.cos(a),up,r*Math.sin(a)],a,rnd()*1.63-.93,.62+rnd()*.84);
          else { rnd(); rnd(); rnd(); } // 保持後續商品的隨機配置不變
        }
        for(let j=0;j<3;j++) {
          const a=j*2*pi/3+.31, m=length*(.61+rnd()*.62);
          let p=[1.19*Math.cos(a),1.28,1.19*Math.sin(a)], stem=p;
          for(let k=0;k<m;k++) {
            const q=[p[0]+rnd()*.28-.14,p[1]-.42,p[2]+rnd()*.28-.14];
            if(k%2 || k+1>=m) {
              face(sheet,[stem,q,[q[0]+.045,q[1],q[2]+.04],[stem[0]+.045,stem[1],stem[2]+.04]],all,'#66823d');
              stem=q;
            }
            leaf(p,a+(k%2?1:-1),.43+rnd()*.4,.48+rnd()*.4);
            p=q;
          }
        }
      });
    }
    plant(island,20.7,8.38,-5.24,1.03,13);
    plant(island,-7.12,8.38,-5.24,1.24,10);
    plant(island,10.22,5.85,-20.31,.98,9);
    plant(island,-8,5.85,-18.32,.85,10);
    plant(room,39.94,5.42,-24.83,.68,7);

    plant(room,34.21,3.49,-27.9,1.22,5);
    plant(room,-20.9,3.49,-3.05,.92,6);

    plant(west,-22.95,15.97,-26,1.27,15);
    plant(north,1.36,15.97,-33.52,1.46,16);
    plant(north,31,15.97,-33.52,1.46,19);
    // 門扇前後錯開的拉手與黃銅下軌。
    local(south,8,0,10.94,pi,()=>{
      for(const u of [-.24,.24]) {
        const handleZ = u>0 ? .8 : .57;
        box(u,5.97,handleZ-.17,.16,1.23,.11,'#714428');
        rod([u,6.06,handleZ],[u,7.13,handleZ],.062,.062,'#ffca63',5,plain,false);
        for(const h of [6.06,7.13]) rod([u,h,handleZ-.13],[u,h,handleZ],.06,.06,'#d8963a',5,plain,false);
        box(0,.08,.68+u,24.6,.06,.081,'#ce994d');
      }
      for(const u of [-11.9,11.9]) oak(u,0,.39,.68,17,.97);
    });
    // 門口的低展台保留在空拍前景，兩台之間留出走道。
    function display(x,z,w) {
      local(room,x,0,z,pi,()=>{
        oak(0,0,0,w,.28,2.76,'#93635c');
        oak(0,.26,0,w-.21,1.63,2.56,'#bf8b73');
        oak(0,1.86,0,w+.19,.17,2.83);
        const count=Math.round(w/1.67), step=(w-.42)/count;
        for(let i=0;i<count;i++) {
          const u=(i+.5-count/2)*step;
          front(u,.39,1.317,step-.07,1.32,goods,tile((i+count)%8));
          oak(u-step/2,.32,1.32,.082,1.51,.12);
          const height=.81+rnd()*.72;
          if(x>0 && i===count-1) packet(u,2.03,.05,step-.13,height+.38,(i+count)%8,.22);

        }
        for(const a of [-1,1]) oak(0,2.03,a*1.29,w,.36,.094);
      });
    }
    display(-1.12,5.29,9.61);
    display(18.92,5.17,7.52);
    // 展示牆的鐘、月曆及風箏，利用牆面小圖，實體收邊作畫框。
    local(north,7,0,B+.74,0,()=>{
      front(0,16.63,0,4.75,5.17,wall,[.38,.015,.62,.412]);
      for(const h of [16.55,21.75]) oak(0,h,.05,4.96,.1,.12);
      for(const sign of [-1,1]) oak(sign*2.42,16.55,.05,.11,5.27,.12);
      front(-16,16.78,0,3.21,4.85,wall,[.088,.19,.356,.813]);
      front(15,16.52,0,2.68,5.38,wall,[.64,.06,.925,.957]);
    });
    local(east,42.97,0,-31.9,-half,()=>{
      front(0,16.33,0,4.63,5.33,wall,[.363,.43,.635,.954]);
      for(const sign of [-1,1]) oak(sign*2.38,16.24,.03,.14,5.5,.15);
      for(const h of [16.24,21.61]) oak(0,h,.03,4.87,.14,.15);
    });
    // 架端的小畫框與樣品，下方有托邊。
    for(const [x,z,a,art] of [[22.66,-6.3,half,2],[-8.66,-6.3,-half,5],
      [11.72,-19.25,half,8],[-9.72,-19.25,-half,1]]) {
      local(island,x,0,z,a,()=>{
        front(0,1.42,.01,3.37,3.35,goods,tile(8+art%4));
        for(const u of [-1.73,1.73]) oak(u,1.34,.055,.12,3.5,.12);
        for(const h of [1.33,4.76]) oak(0,h,.07,3.59,.12,.16);
      });
    }
    const cardboard=tex('fair',{lit:'#24101a',vertexColors:true,side:G.DoubleSide});
    const kraft=[.006,.515,.493,.992], paperBrown='#c99158';
    function carton(x,h,z,a,w,d,ht,open,seed) {
      local(room,x,h,z,a,()=>{
        const u=w/2, v=d/2;
        if(!open) {
          box(0,0,0,w,ht,d,'#ffecce',fair,kraft,'td');
          face(plain,[[-u,ht+.015,v],[u,ht+.015,v],[u,ht+.015,-v],[-u,ht+.015,-v]],all,paperBrown);
          box(0,ht-.32,0,.34,.37,d+.025,'#efc384',plain,all,'dlr');
          front(.12,ht*.3,v+.02,w*.23,ht*.23,plain,all,'#bad5c9');
        } else {
          for(const s of [-1,1]) {
            front(0,0,v*s,s*w,ht,cardboard,kraft,'#f9dfbe');
            face(cardboard,[[u*s,0,-v],[u*s,0,v],[u*s,ht,v],[u*s,ht,-v]],[.17,.52,.49,.993],'#f7daad');
            const f=v*s, tip=f+s*.4, y=ht+(s===1?-.38:.52);
            face(cardboard,[[-u,ht,f],[u,ht,f],[u,y,tip],[-u,y,tip]],[.01,.73,.48,.81],'#ffebcd');
            face(cardboard,[[u*s,ht,-v],[u*s,ht,v],[(u+.46)*s,ht+.44,v],[(u+.46)*s,ht+.44,-v]],[.04,.83,.37,.89],'#f5d6aa');
          }
          face(plain,[[-u,ht-.415,v],[u,ht-.415,v],[u,ht-.415,-v],[-u,ht-.415,-v]],all,'#66402f');
          for(let i=0;i<6;i++) {
            if(i===1 || i===4) { rnd(); rnd(); continue; }
            const step=(w-.16)/3;
            local(room,(i%3-1)*step,ht-.54,i<3?-.19*d:.23*d,(rnd()-.5)*.49,()=>{
              packet(0,0,0,step,1.18+rnd()*.81,(seed+i)%8,.29);
            });
          }
        }
      });
      if(!h) contact(x,z,w*.68,d*.69,a);
    }
    function pile(x,z,a,n,id) {
      for(let j=0;j<n;j++) carton(x+.18*Math.sin(j*2),1.91*j,z,a+rnd()*.26,2.78-.08*j,2.17,1.91,j===n-1,id+j);
    }
    pile(-11.44,-15.62,-.12,2,3);
    carton(-10.94,0,-18.98,-.09,2.14,2.25,1.59,true,1);
    pile(-20.63,-27.5,.62,3,5);
    pile(-13.38,-31.11,.29,2,0);
    pile(-9.8,-31.51,-.38,1,2);
    pile(-21.56,-13.72,1.46,2,4);
    pile(-21.55,-9.98,1.42,1,6);
    pile(-9.2,5.15,2.86,2,0);
    pile(24.65,-7.21,1.32,2,1);
    pile(28.86,-30.25,-.54,3,7);
    pile(32.42,-30.9,-.36,1,3);
    pile(36.37,-20.6,-1.43,2,2);
    pile(36.54,-16.82,-1.68,1,4);
    pile(11.81,5.69,3.13,1,0);
    // 有開孔的紅塑膠周轉籃，提把旁露出一排零嘴。
    function crate(x,z,a,seed) {
      local(room,x,0,z,a,()=>{
        box(0,.03,0,3.28,.17,2.32,'#a51e17');
        for(let j=0;j<3;j++) packet((j-1)*1.01,.21,0,1.04,1.83+rnd()*.31,seed+j,.25);
        for(const s of [-1,1]) {
          for(const h of [.52,.95,1.38]) {
            front(0,h,s*1.18,3.36,.14,sheet,all,'#ed2c21');
            const u=s*1.68;
            face(sheet,[[u,h,-1.14],[u,h,1.14],[u,h+.14,1.14],[u,h+.14,-1.14]],all,'#d72314');
          }
          for(let j=-4;j<=4;j++) front(.409*j,.11,1.16*s,.13,1.34,sheet,all,'#e32615');
          for(let j=-2;j<=2;j++) face(sheet,[[s*1.64,.12,j*.44],[s*1.64,.12,j*.44+.13],
            [s*1.64,1.5,j*.44+.13],[s*1.64,1.5,j*.44]],all,'#e62e20');
        }
      });
      contact(x,z,2,1.55,a);
    }
    crate(-21.61,-17.44,1.4,0);
    crate(27.62,-10.97,-1.31,4);
    crate(7.53,4.84,3,2);
    crate(-5.65,-31.54,-.33,1);
    for(const [x,z] of [[29.9,4.18],[38.47,1.96]]) contact(x,z,2.6,2.5);
    const signs=i=>[.504,.003+i*.126,.997,.123+i*.126];
    // 棒棒糖以白紙棒向外放射，桶身壓兩道金屬環。
    function pops(x,h,z,s) {
      local(room,x,h,z,0,()=>{
        frame.scale(new G.Vector3(s,s,s));
        lathe([[0,.64],[1.34,.79],[1.37,0]],'#df392a',8);
        for(const j of [.11,1.22]) lathe([[j,.68+j*.106],[j+.09,.69+j*.106]],'#ffd553',8);
        for(let i=0;i<8;i++) {
          const a=i*2.4, d=.32+.088*i, t=3.5-.097*i, u=Math.cos(a)*d, v=Math.sin(a)*d;
          rod([u*.29,1.31,v*.29],[u,t,v],.041,.041,'#fffce8',4,plain,false);
          bead(u,t,v,.337,candy[i%7]);
        }
      });
    }
    pops(18.09,2.03,5.18,.85);
    pops(-20.78,0,-11.86,.82);
    pops(25.32,3.49,-13.76,.88);
    for(let j=0;j<3;j++) for(let k=0;k<=j;k++) {
      const x=21.52-.96*j, y=2.04+.44*k;
      box(x,y,4.91,.91,.422,1.44,k%2?'#d8446e':'#55ae67',plain,all,'bd');
      front(x,y,4.18,-.91,.42,misc,tile(8+(j+k)%2));
    }
    // 報紙的折邊、兩向打包繩與第一版分開，讓俯視也看得出紙疊。
    function papers(x,z,a,n) {
      local(room,x,0,z,a,()=>{
        for(let i=0;i<n;i++) {
          const h=i*.94;
          box(0,h,0,2.52,.9,1.93,'#c0c6bd',pages,[.03,.13,.89,.42],'td');
          face(misc,[[-1.26,h+.91,.97],[1.26,h+.91,.97],[1.26,h+.91,-.97],[-1.26,h+.91,-.97]],tile(3));
          for(const t of [-.69,.69]) box(t,h,0,.048,.94,1.96,'#ae5533',plain,all,'lrd');
          box(0,h,0,2.55,.94,.052,'#a34428',plain,all,'fbd');
        }
      });
      contact(x,z,1.75,1.2,a);
    }
    papers(-21.01,-19.96,.34,2);
    papers(35.95,-10.38,-1.68,2);
    papers(-5.96,-12.33,.26,1);
    papers(4.85,5.36,.11,1);
    // 玻璃櫃背後的零件吊板，從門口和大彎均可看到。
    local(room,41.06,5.42,-13.46,-half,()=>{
      box(0,0,0,8.81,5.74,.21,'#9e6c49');
      for(let j=0;j<4;j++) for(let k=0;k<2;k++) {
        const u=(j-1.5)*2.13,h=.22+k*2.7;
        box(u,h,.29,1.81,2.33,.18,'#dfd5ab',plain,all,'fb');
        front(u,h,.4,1.81,2.33,misc,tile(4+(j+2*k)%4));
        front(u,h+2.21,.61,.07,.18,plain,all,'#bbbfab');
      }
    });
    function satchel(g,x,h,z,a,i) {
      local(g,x,h,z,a,()=>{
        const c=i?'#243864':'#ba3921';
        box(0,0,0,2.48,2.43,.96,c);
        box(0,.12,.51,2.31,1.45,.21,c,plain,all,'bf');
        front(0,.05,.63,2.43,2.35,misc,[i/4+.007,.022,i/4+.244,.244]);
        for(const s of [-1,1]) front(s*.43,2.38,.1,.11,.38,sheet,all,c);
        front(0,2.69,.1,.92,.1,sheet,all,c);
      });
    }
    satchel(island,-8.99,5.04,-6.25,-half,1);
    satchel(island,23.09,1.15,-6.24,half,0);
    for(let i=0;i<4;i++) satchel(south,22.4+i*3.27,13.72,10.83,pi,i%2);
    // 中島的地球儀。陸地頂點投影在同一球面，黃銅半環沿經線折彎。
    local(island,11.99,8.38,-6.22,-.44,()=>{
      lathe([[0,.78],[.16,.8],[.25,.23],[.64,.11]],'#734728',10);
      const ocean=(u,v,r=1.22)=>[r*Math.sin(u)*Math.cos(v),1.8+r*Math.sin(v),r*Math.cos(u)*Math.cos(v)];
      for(let i=0;i<10;i++) for(let j=-3;j<3;j++) {
        const t=i*pi/5,b=j*pi/6;
          face(plain,[ocean(t,b),ocean(t+pi/5,b),ocean(t+pi/5,b+pi/6),ocean(t,b+pi/6)],all,
          j===-3||j===2?'#bbded9':'#3791b6');
      }
      for(const [u,v,border] of [[.2,.58,[[-1,0],[-.7,.7],[.16,.98],[1,.68],[1.43,.15],[.72,-.32],[.51,-.93],[0,-.46],[-.55,-.71]]],
        [-.54,-.08,[[-.62,.58],[.22,.89],[.66,.33],[.09,-.94],[-.23,-1.13],[-.36,-.18]]],
        [.84,-.53,[[-.56,.08],[.12,.43],[.41,-.2],[-.27,-.34]]]]) {
        const p=([x,y])=>ocean(u+x*.57,v+y*.51,1.255);
        border.forEach((q,i)=>face(plain,[p([0,0]),p(q),p(border[(i+1)%border.length])],all,'#b6c968',true));
      }
      for(let j=0;j<14;j++) {
        const p=(i,r)=>[r*Math.sin(pi*i/14-.25),1.8-r*Math.cos(pi*i/14-.25),0];
        face(sheet,[p(j,1.32),p(j,1.44),p(j+1,1.44),p(j+1,1.32)],all,'#edb64d');
      }
    });
    // 舊櫃台內側留出站位，紙簿、算盤和計算機各自有厚度。
    local(room,-1.54,0,-12.85,half,()=>{
      oak(0,0,0,6.14,.45,3.77,'#9d7a6b');
      oak(0,.45,0,5.95,4.55,3.63);
      oak(0,5,0,6.43,.34,4.02);
      for(const s of [-1,1]) {
        for(let i=0;i<3;i++) {
          oak(s*1.45,.61+1.42*i,1.84,2.76,1.33,.15,'#e7b091');
          box(s*1.45,1.52+1.42*i,1.98,.57,.12,.19,'#a87743',plain,all,'b');
        }
      }
      box(1.02,5.34,.16,1.77,.19,2.33,'#383b37');
      box(1.02,5.53,-.61,1.48,.072,.51,'#8aa18b');
      for(let i=0;i<4;i++) for(let j=0;j<4;j++)
          { const x=.46+j*.37,z=-.11+i*.36;
            face(plain,[[x-.155,5.618,z+.14],[x+.155,5.618,z+.14],[x+.155,5.618,z-.14],[x-.155,5.618,z-.14]],all,j===3?'#f46936':'#e8e0bf'); }
      box(-1.36,5.34,0,2.32,.22,1.82,'#833c24');
      face(misc,[[-2.52,5.57,.91],[-.2,5.57,.91],[-.2,5.57,-.91],[-2.52,5.57,-.91]],[.501,.032,.746,.237]);
    });
    // 冷藏櫃的門框與飲料列有一道距離，以飲料的冷色和細反光線表現玻璃。
    local(room,37.36,0,-31.3,-1.28,()=>{
      box(0,0,-2,7.9,15.8,4,'#b2d8d0',plain,all,'b');
      front(0,1.38,.012,7.25,12.45,plain,all,'#1a353a');
      for(let i=0;i<5;i++) {
        const h=1.46+i*2.44;
        box(0,h,.51,7.4,.16,1.12,'#eaf9e8',plain,all,'b');
        for(let j=0;j<11;j++) {
          const k=(j+i*5)%16;
          front((j-5)*.646,h+.08,.6+rnd()*.18,.648,2.23,stock,[k/16,.479,(k+1)/16,.705],'#ecffff');
        }
      }
      for(const x of [-3.7,0,3.7]) box(x,1.29,1.21,.23,12.61,.32,'#edeee2',plain,all,'btd');
      for(const x of [-.36,.36]) box(x,5.6,1.51,.14,2.9,.19,'#313b43',plain,all,'b');
      for(const h of [0,13.69]) box(0,h,.62,7.91,h===0?1.43:2.12,1.4,'#d4f6ec');
      for(let j=0;j<5;j++) front(0,.25+j*.2,1.34,6.91,.11,plain,all,'#486360');
      for(const x of [-3.4,-3.1,.28,1.07])
        face(gleam,[[x,4,1.15],[x+.2,4,1.15],[x+1.81,13.58,1.15],[x+1.42,13.58,1.15]],all,'#9bcbdb');
      front(0,13.96,1.34,7.47,1.6,plain,all,'#158d90');
      for(let j=0;j<5;j++) front((j-2)*1.36,14.11,1.35,1.28,1.28,goods,tile([6,4,5,2,1][j]));
    });
    function board(x,h,z,a,w) {
      local(room,x,h,z,a,()=>{
        box(0,0,0,w,w,.35,'#b23a21',plain,all,'f');
        front(0,0,.19,w,w,fair,[.002,.002,.497,.506]);
        for(const [j,k] of [[2,2],[4,0],[0,4],[5,3]]) {
          const u=(j-2.5)*w*.149, t=(.056+k*.124)*w;
          rod([u,t,.196],[u,t,.197],.051*w,0,'#431f26',9,plain,false);
          face(sheet,[[u-.05*w,t,.2],[u+.05*w,t,.2],[u+.03*w,t-.04*w,.36],[u-.02*w,t-.057*w,.34]],all,'#ffe7a5');
        }
        box(0,w+.018,0,w,.28*w,.17,'#46271c',plain,all,'f');
        front(0,w+.02,.1,w,.28*w,fair,signs(3));
      });
    }
    board(-20.74,.04,-6.28,1.77,3.41);
    board(26.33,.04,-17.49,1.67,3.09);
    board(-.84,.04,-31.54,.08,3.49);
    function label(x,h,z,a,i,w,group=room) {
      local(group,x,h,z,a,()=>{
        box(0,0,0,w,w*.32,.15,'#8c442c',plain,all,'f');
        front(0,0,.09,w,w*.32,fair,signs(i));
      });
    }
    label(-22.54,3.94,-20.4,half,0,4.86,west);
    label(37.39,3.17,-10.22,-half,1,4.13);
    label(1.14,1.04,3.86,pi,2,3.06);
    label(-14.49,3.06,6.23,pi,2,5.4,south);
    label(-9.69,4.62,-19.25,-half,1,3.54,island);
    label(22.73,4.81,-6.28,half,0,3.73,island);
    // 編織袋以不同寬度的剖面收腰，兩側手把往同一掛鉤靠攏。
    function tote(x,h,z,a,s) {
      local(ceiling,x,h,z,a,()=>{
        frame.scale(new G.Vector3(s,s,s));
        const stripe=['#d82a28','#fff5db','#286bad','#f9e2c7','#ec5245','#fdf0ce','#237dae','#eff4db'];
        const point=(j,p,q)=>{
          const t=j/8;
          return [p*(1.34-.34*t+.12*Math.sin(pi*t)),t*2.28,q*(.42+.18*Math.sin(t*pi)-.15*t)];
        };
        for(let j=0;j<8;j+=2) for(const d of [-1,1]) {
          const c=stripe[j];
          face(misc,[point(j,-1,d),point(j,1,d),point(j+2,1,d),point(j+2,-1,d)],
            [.505,.994-.0255*(j+2),.745,.994-.0255*j],'#ffffff',d<0);
          face(plain,[point(j,d,1),point(j,d,-1),point(j+2,d,-1),point(j+2,d,1)],all,c,d<0);
        }
        box(0,0,0,2.67,.075,.85,'#e03b33',plain,all,'t');
        for(const d of [-1,1]) {
          const pt=(i,rad)=>[Math.cos(i*pi/6)*rad,2.26+1.24*Math.sin(i*pi/6)*rad,d*.257];
          for(let i=0;i<6;i++) face(sheet,[pt(i,.58),pt(i,.72),pt(i+1,.72),pt(i+1,.58)],all,'#d82f2b');
        }
        front(0,3.07,0,.045,(H-h)/s-3.07,sheet,all,'#443533');
      });
    }
    function wheel(x,h,z,a,r) {
      local(ceiling,x,h,z,a,()=>{
        front(0,-1.9,0,.078,1.96,sheet,all,'#e3ac52');
        front(0,0,0,.034,H-h,sheet,all,'#483432');
        for(let i=0;i<5;i++) {
          const pt=(t,d,b)=>[Math.cos(t+i*2*pi/5)*d*r,Math.sin(t+i*2*pi/5)*d*r,b];
          face(sheet,[[0,0,.16],pt(0,1,0),pt(.69,.77,.11),pt(.88,.32,.38)],all,candy[i]);
          face(sheet,[[0,0,.16],pt(.88,.32,.38),pt(1.24,.58,.22)],all,candy[(i+2)%7]);
        }
        rod([0,0,.14],[0,0,.46],.16,.13,'#ffcf2d',5);
      });
    }
    for(const q of [[17.7,4.07,3.51,-2.72,1.14],[20.44,4.8,3.81,-2.98,.89],
      [35.41,5.87,-6.7,-1.96,1],[-20.77,3.55,-10,1.93,.96],[-5.33,3.32,-30,.3,1.1],
      [-12.48,5.04,4,2.5,1.17],[28.13,5.04,-26.92,-.48,.99]]) tote(...q);
    for(const q of [[21.96,5.77,2.79,-1.94,1.12],[35.19,4.84,-13.11,-.96,1.24],
      [-9.34,5.62,-29.91,.61,1.51],[-20.92,4.86,-14.3,1.98,1.33],
      [-10.67,4.81,3.79,2.21,1.35],[26,5.32,-18.47,1.65,1.01]]) wheel(...q);
    // 梁上垂線拉出一條略下垂的陳列線。局部 x 橫過走道。
    function clothesline(x,z,a,count,h,seed) {
      local(ceiling,x,h,z,a,()=>{
        const pitch=1.97, end=count*pitch/2;
        const sag=u=>.55*(u*u/(end*end)-1);
        for(const u of [-end,end]) front(u,0,0,.055,H-h,sheet,all,'#585146');
        for(let j=0;j<count;j++) {
          const u=(j-(count-1)/2)*pitch, t=sag(u), n=seed+j;
          const l=u-pitch/2, d=u+pitch/2;
          face(sheet,[[l,sag(l),0],[d,sag(d),0],[d,sag(d)+.052,0],[l,sag(l)+.052,0]],all,'#433c35');
          const drop=.13+rnd()*.34;
          front(u,t-drop,0,.038,drop+.08,sheet,all,'#55443f');
          local(ceiling,u,t-drop,0,(rnd()-.5)*.66,()=>{
            if(n%6===1) {
              for(let j=0;j<3;j++) packet(.08*Math.sin(j*3),-1.26*(j+1),.08*j,1.28,1.32,(n+j*2)%8);
            } else if(n%7===3) {
              bead(0,-.9,0,.93,candy[n%7]);
              lathe([[-1.03,.946],[-.86,.946]],'#fff7cd',5);
            } else {
              const ht=1.84+rnd()*.67, w=1.69+rnd()*.22;
              // 吊卡僅留正反印刷和封邊，去掉原本夾在裡面的整個盒子。
              const racing=x>30||seed===4;
              const [u,v,U,V]=tile((racing?4:8)+n%4), mat=racing?misc:goods;
              const p=(s,t,d)=>[s*w*.5,-ht*t,d*(t===0?.055:.16)];
              for(const s of [-1,1]) {
                face(mat,[p(-s,1,s),p(s,1,s),p(s,0,s),p(-s,0,s)],[u,v,U,V]);
                face(mat,[p(s,1,s),p(s,1,-s),p(s,0,-s),p(s,0,s)],[u+.02,v,u+.055,V]);
                face(plain,[[-w*.42,-ht*.42,s*.104],[-w*.38,-ht*.46,s*.108],
                  [w*.11,-ht*.19,s*.08],[w*.03,-ht*.18,s*.079]],all,'#fffad8',s<0);
              }
              face(mat,[p(-1,1,-1),p(1,1,-1),p(1,1,1),p(-1,1,1)],[u,V-.035,U,V]);
              face(mat,[p(-1,0,1),p(1,0,1),p(1,0,-1),p(-1,0,-1)],[u,v,U,v+.02]);
            }
          });
        }
      });
    }
    for(const row of [[35,-18.67,-half,4,8.86,0],[-6.6,-29.84,0,4,9.3,1],[10,0,-half,5,8.6,1],[24,-.6,-half,6,8.6,4],
      [32,-11,pi,5,8.3,7],[31,-22,pi-.43,5,7.94,9],[9,-26,half,5,9.1,12],
      [-7,-26,half,6,8.3,5],[-17,-14,0,6,8.6,2],[-16,-3,.51,6,8.5,6],
      [-4,.6,-half,5,8.9,10]]) clothesline(...row);
    for(const p of [[-20.74,-6.28,.72,2.09],[26.33,-17.49,.71,1.94],[-.84,-31.54,2.16,.64]]) contact(...p);

    // 合併牆架與各區零散的同材質物件。只在區域顯隱切換時重排索引，頂點不搬動。
    const walls=[north,west,east,south], batches=new Map(), visibleRanges=[];
    function upload(g,mat,data,order,cast=false) {
      const geo = new G.BufferGeometry();
      for (const [name, arr, size] of [['position',data.p,3],['uv',data.u,2],['color',data.c,3]])
        geo.setAttribute(name, new G.Float32BufferAttribute(arr,size));
      geo.setIndex(data.i);
      geo.computeVertexNormals();
      const mesh = new G.Mesh(geo,mat);
      mesh.name = g===root?'跨區合批':g.name;
      mesh.receiveShadow = !mat.transparent;
      mesh.castShadow = cast;
      mesh.renderOrder=mat===gleam?4:mat===shade?2:mat===glass?3:order;
      g.add(mesh);
      return mesh;
    }
    for(const [g,materials] of sections) {
      for(const [mat,data] of materials) {
        if(walls.includes(g) || [fair,misc,pages,sheet,gleam].includes(mat)) {
          if(!batches.has(mat)) batches.set(mat,{p:[],u:[],c:[],i:[],ranges:[]});
          const batch=batches.get(mat), offset=batch.p.length/3;
          batch.ranges.push([g,batch.i.length,data.i.length]);
          for(const k of ['p','u','c']) batch[k].push(...data[k]);
          for(const i of data.i) batch.i.push(i+offset);
        } else {
          const order=g===structure?7:g===ceiling?5:g===island?4:g===room?2:1;
          upload(g,mat,data,order+(mat===plain?1:0),g===structure||((g===tunnel||g===roof)&&mat===plain));
        }
      }
      materials.clear();
    }
    for(const [mat,batch] of batches) {
      const shared=batch.ranges.some(([g])=>!walls.includes(g));
      const mesh=upload(root,mat,batch,shared?2:mat===plain?14:mat===view?16:12);
      const geo=mesh.geometry, index=geo.index, source=index.array.slice();
      const ranges=batch.ranges.map(([g,start,count])=>({g,indices:source.subarray(start,start+count),shown:true}));
      visibleRanges.push(()=>{
        if(!ranges.some(r=>r.shown!==r.g.visible)) return;
        let end=0;
        for(const r of ranges) {
          r.shown=r.g.visible;
          if(!r.shown) continue;
          index.array.set(r.indices,end);
          end+=r.indices.length;
        }
        // 也清除不在 drawRange 內的舊索引，供逐三角形走訪的離線工具使用。
        index.array.fill(0,end);
        index.needsUpdate=true;
        geo.setDrawRange(0,end);
        mesh.visible=end>0;
      });
    }
    batches.clear();
    let visibleMask=255;
    addBalls();
    return (t, cam) => {
      const {x, y: eye, z} = cam.position;
      ceiling.visible = eye-y < 13 && x>L && x<R && z>B && z<F;
      island.visible = !(eye-y < 9 && x>-10 && x<24 && z>-22.5 && z<-3);
      structure.visible=island.visible;
      const high = eye-y>3.55;
      tunnel.visible = !(eye-y<6 && Math.abs(x-cx)<7 && Math.abs(z-cz)>1.92 && Math.abs(z-cz)<6);
      roof.visible = !high && tunnel.visible;
      north.visible = z>B+5;
      south.visible = z<F-5;
      east.visible = x<R-5;
      west.visible = x>L+5;
      const mask=+north.visible | west.visible<<1 | east.visible<<2 | south.visible<<3 |
        ceiling.visible<<4 | island.visible<<5 | tunnel.visible<<6 | roof.visible<<7;
      if(mask!==visibleMask) {
        visibleMask=mask;
        for(const update of visibleRanges) update();
      }
    };
  };
})();
