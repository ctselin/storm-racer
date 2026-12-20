CARKIT.bodies.b5 = {
  name: '黑潮', stock: ['#101216', '#1e6ff0', '#8fd0ff'], rim: '#1e6ff0',
  build(k) {
    const { T3, hi, far, dark, glass, steel } = k;
    const black = k.plain('c'), blue = k.plain('r'), ice = k.plain('b');
    const cavity = k.plain('#06080c', {gloss:0}), trim = k.plain('#363c46');
    const led = k.plain('#effbff'), n = far ? 1 : hi ? 5 : 3;
    const blend = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t);
    // 所有剖面均用千分之一單位，點的順序是 [縱向, 高度, 半寬]。
    // 以相鄰割線的調和平均限制切線，銳角和局部極值不會過衝。
    function section(rows,x) {
      const last = rows.length-1;
      if (x >= rows[0][0]) return rows[0];
      if (x <= rows[last][0]) return rows[last];
      let i = 0;
      while (rows[i+1][0] > x) i++;
      const a=rows[i], b=rows[i+1], dx=b[0]-a[0], t=(x-a[0])/dx;
      return a.map((v,j) => {
        const slope = l => (rows[l+1][j]-rows[l][j])/(rows[l+1][0]-rows[l][0]);
        const tangent = l => {
          if (!l || l===last) return slope(l ? last-1 : 0);
          const p=slope(l-1), q=slope(l);
          return p*q<=0 ? 0 : 2*p*q/(p+q);
        };
        return v+(b[j]-v)*t*t*(3-2*t)+dx*t*(1-t)*((1-t)*tangent(i)-t*tangent(i+1));
      });
    }
    function sample(rows,steps=n) {
      const out=[];
      for (let i=1;i<rows.length;i++) {
        const x=rows[i-1][0], dx=rows[i][0]-x;
        for (let j=0;j<steps;j++) out.push(section(rows,x+dx*j/steps));
      }
      return out.concat([rows[rows.length-1]]);
    }
    // 每一片獨立計算法線，沿縱向平滑，橫向在板件折線換面。
    const surfaces=new Map();
    function skin(rows,mat,flip=false) {
      const w=rows[0].length;
      for (const s of [1,-1]) {
        // 側面貼紙的 UV 半區依網格所在側決定，分側合併才不會反字。
        const key=mat===flank && s<0 ? 'left' : mat;
        if(!surfaces.has(key)) surfaces.set(key,{p:[],ix:[],m:mat});
        const {p,ix}=surfaces.get(key);
        const base=p.length/3;
        rows.forEach((row,i) => row.forEach(([x,y,z],j) => {
          p.push(x/1000,y/1000,s*z/1000);
          if (!i || !j) return;
          const a=base+i*w+j;
          if ((s<0)!==flip) ix.push(a-w-1,a,a-1,a-w-1,a-w,a);
          else ix.push(a-w-1,a-1,a,a-w-1,a,a-w);
        }));
      }
    }
    function panels(rows,mats) {
      mats.forEach((m,j) => skin(rows.map(r=>[r[j],r[j+1]]),m));
    }
    function pipe(pts,m) {
      for (const s of [-1,1]) k.horn(pts.map(([x,h,z,r])=>[x,h,s*z,r]),m);
    }
    // 浪尖用直線收束，浪腹與浪花用三次貝茲曲線。
    const ink='#05070a', paper='#ffffff';
    function curve(start,...arcs) {
      const p=[start];
      for(const a of arcs){
        if(a.length===2){ p.push(a); continue; }
        const [x,y]=p[p.length-1], [u,v,w,h,r,t]=a;
        const count=Math.max(6,Math.ceil((Math.hypot(x-u,y-v)+Math.hypot(u-w,v-h)+Math.hypot(w-r,h-t))/12));
        for(let i=1;i<=count;i++){
          const b=i/count, d=1-b;
          p.push([x*d**3+3*u*b*d*d+3*w*b*b*d+r*b**3,y*d**3+3*v*b*d*d+3*h*b*b*d+t*b**3]);
        }
      }
      const end=p[p.length-1];
      if(start[0]===end[0] && start[1]===end[1]) p.pop();
      return p;
    }
    // 沿多邊形外法線擴邊，限制尖角的長度。
    function expand(p,d){
      const n=p.length, next=i=>p[(i+n)%n];
      const dir=Math.sign(p.reduce((s,[x,y],i)=>s+x*next(i+1)[1]-y*next(i+1)[0],0));
      const normals=p.map(([x,y],i)=>{
        const [u,v]=next(i+1), f=dir/(Math.hypot(u-x,v-y)||1);
        return [(v-y)*f,(x-u)*f];
      });
      return p.map(([x,y],i)=>{
        const [a,b]=normals[(i+n-1)%n], [u,v]=normals[i];
        const f=d/Math.max(.5,1+a*u+b*v);
        return [x+(a+u)*f,y+(b+v)*f];
      });
    }
    const decal=(color,p,w=3.5)=>[[paper,expand(p,w*2.26)],[ink,expand(p,w)],[color,p]];
    const number=(proj,at,h,from,scale=1)=>{
      const opt={proj,at,h,from,slant:.22,bold:1.44,gap:2.15};
      const axis=proj==='side'?0:1;
      return [...k.text('99',{...opt,fill:paper,bold:2.83}),
        ...k.text('99',{...opt,fill:'b',line:ink,edge:.39})].map(s=>{
          for(const p of s[1]) p[axis]=at[axis]+(p[axis]-at[axis])*scale;
          return s;
        });
    };
    function title(proj,at,h){
      const opt={proj,at,h,from:'front',bold:1.35,gap:2.1,slant:.25};
      return [...k.text('BLACK TIDE',{...opt,fill:ink,bold:3.15}),
        ...k.text('BLACK TIDE',{...opt,fill:'b',line:paper,edge:.29})];
    }
    const paint=k.paint({shapes:[
      // 從車鼻繞過座艙，沿後肩翻捲。
      ...decal('r',curve([592,38],[516,122,424,81,279,100],
        [143,119,88,157,-14,157],[-131,157,-169,242,-302,229],
        [-357,224,-384,197,-361,173],[-346,159,-313,169,-328,189],
        [-349,171,-350,211,-311,198],[-277,187,-261,162,-189,155],
        [-218,147,-247,147,-269,149],[-228,125,-208,124,-177,121],
        [-306,103,-432,120,-425,203],[-416,296,-221,310,-86,251],
        [-23,223,26,205,102,205],[276,206,460,209,592,38])),
      ...decal('b',curve([568,70],[466,180,303,145,198,162],
        [254,147,318,132,357,130],[247,122,162,162,47,171],
        [-73,179,-120,262,-328,253],[-240,282,-147,254,-86,231],
        [1,199,16,189,98,187],[301,175,470,200,568,70]),2.7),
      ...decal('b',curve([-217,137],[-328,110,-426,146,-404,212],
        [-401,175,-368,144,-324,153],[-292,160,-247,135,-217,137]),2.4),
      // 兩枚水滴沿著回捲方向飛出。
      ...decal('b',curve([-137,160],[-220,150,-215,198,-180,180],
        [-164,171,-154,165,-137,160]),2.1),
      ...decal('b',curve([-238,197],[-286,199,-284,222,-262,213],
        [-249,207,-248,202,-238,197]),1.9),
      // 後風道外單獨掀起一道浪，尖端避開尾翼支架。
      ...decal('r',curve([-113,269],[-228,286,-319,336,-473,274],
        [-395,338,-256,360,-113,269]),2.8),
      // 前輪拱獨立的碎浪。
      ...decal('r',curve([506,201],[431,237,387,319,309,302],
        [261,291,279,254,304,272],[287,276,307,294,342,263],
        [318,267,300,230,262,250],[201,269,250,342,329,342],
        [426,341,474,255,506,201])),
      ...decal('b',curve([492,232],[431,334,355,344,281,321],
        [351,326,398,298,427,274],[401,307,436,288,492,232]),2.6),
      // 進氣槽前方各一組雙箭頭。
      ...[452,477].flatMap(x=>[
        [ink,[[x+14,186],[x-6,210],[x-18,210],[x-4,186],[x-18,162],[x-6,162]]],
        [paper,[[x+10,186],[x-6,205],[x-12,205],[x,186],[x-12,167],[x-6,167]]]
      ]),
      ...number('top',[499,0],82,'front',.96),
      ...title('top',[409,0],30),
      ...number('top',[-47,0],129,'rear',.57)
    ]});
    const flank=k.paint({proj:'side',shapes:[
      // 避開側進氣口和輪井，讓浪脊在車號後方匯合。
      ...decal('r',curve([220,214],[149,180,102,201,33,166],
        [59,141,150,131,182,121],[115,85,23,112,-29,196],
        [-2,227,122,208,220,214])),
      ...decal('b',curve([210,216],[135,183,40,232,-1,181],
        [11,209,64,227,210,216]),2.6),
      ...decal('r',curve([-134,230],[-224,297,-405,297,-500,209],
        [-379,261,-279,235,-134,230])),
      ...decal('b',curve([-153,228],[-229,272,-383,277,-467,231],
        [-342,266,-241,246,-153,228]),2.4),
      ...decal('r',curve([501,133],[491,200,446,226,360,267],
        [444,256,516,227,501,133]),2.8),
      ...decal('b',curve([492,175],[486,211,440,229,418,245],
        [463,234,497,222,492,175]),2.2),
      ...number('side',[97,163],60,'front')
    ]});
    // 內脊、座艙開口與兩側肩線。前後輪眉共用最外一道接縫。
    const spine = [
      [610,132,0,132,32,140],[565,150,0,150,73,162],[510,172,0,172,132,189],
      [440,199,0,199,147,213],[365,219,43,219,159,231],[277,238,86,233,174,246],
      [180,252,119,241,182,251],[76,266,135,245,186,254],[-30,273,139,248,192,258],
      [-130,281,136,255,200,265],[-235,283,98,263,209,274],[-330,278,0,278,214,278],
      [-430,263,0,263,211,263],[-512,242,0,242,202,242]
    ];
    const shell=sample(spine);
    const cabinBase=shell.filter(([x])=>x<=440 && x>=-330);
    panels(shell.map(([x,h,z,y,w,e])=>[
      [x,y,z],[x,y+(e-y)*.55+4,z+(w-z)*.69],[x,e,w],[x,e-29,w-5],
      [x,x>510?95:88,Math.min(w-6,156)],[x,x>510?95:88,0]
    ]),[paint,paint,black,dark,dark]);
    skin([[[610,133,0],[610,140.6,30]],[[594,141,0],[599,144,12]],
      [[583,149,0],[583,149,0]]],blue);
    // 寬輪眉內翻，圓弧上另留安全間距。
    const shoulders=[
      [510,193,212,205,286,319],[475,205,220,229,308,345],
      [414,214,224,262,325,362],[331,231,222,284,331,372],
      [260,219,215,262,306,352],[189,215,207,231,265,302],
      [110,220,206,236,245,258],[20,231,212,239,252,266],
      [-86,240,229,254,279,292],[-189,248,235,272,312,330],
      [-260,252,245,284,332,358],[-331,254,243,294,338,372],
      [-412,239,235,282,327,364],[-475,236,229,260,310,337],[-512,235,230,244,289,316]
    ];
    const xs=new Set(sample(shoulders).map(r=>r[0]));
    for (const [x] of shell) if(x<=510) xs.add(x);
    const segments=far?10:hi?48:24;
    for (const axle of [331,-331]) for(let i=0;i<=segments;i++)
      xs.add(axle+142*Math.cos(i*Math.PI/segments));
    const fenders=[...xs].sort((a,b)=>b-a).map(x=>{
      // 輪弧比主殼細，新增取樣點落在主殼的實際線段上。
      const i=shell.findIndex(r=>r[0]<=x), a0=shell[i-1], a1=shell[i];
      const [,,,,z,h]=blend(a0,a1,(x-a0[0])/(a1[0]-a0[0]));
      const [,v,u,y,w,d]=section(shoulders,x);
      const dx=Math.abs(Math.abs(x)-331), on=dx<=142;
      const edge=on ? 115+Math.sqrt(Math.max(0,142*142-dx*dx)) : 82;
      const lip=on ? Math.min(y-4,edge+12) : 99;
      const inset=on?0:Math.min(1,(dx-142)/55);
      const a=Math.max(y-14,lip+3);
      return [[x,h,z],[x,v,u],[x,v+.74*(y-v),u+(w-u)*.64],[x,y,w],[x,a,d-5],
        [x,lip+(a-lip)*.43,d-4-18*inset],[x,lip,d],[x,edge,d-5],[x,edge,d-28]];
    });
    // 槽口和輪眉共用頂點，不在底下另鋪一層車漆。
    panels(fenders.map(r=>r.slice(3)),[paint,flank,flank,black,dark]);
    for(const run of [fenders.filter(r=>r[0][0]>=475),fenders.filter(r=>r[0][0]<=189)])
      panels(run,[paint,paint,paint]);
    const frontCuts=fenders.filter(r=>r[0][0]<=475 && r[0][0]>=189);
    const scoops=frontCuts.map(([p,q,u,v])=>{
      const x=p[0], s=Math.sin((475-x)/286*Math.PI);
      const a=blend(p,q,1-.57*s), b=blend(q,u,.29*s), c=blend(q,u,.45*s);
      return [p,a,[x,q[1]-6*s,q[2]],[x,b[1]-6*s,b[2]],
        [x,b[1]+11*s,b[2]],[x,c[1]+9*s,c[2]],u,v];
    });
    panels(scoops,[paint,cavity,cavity,dark,trim,paint,paint]);
    if(!far) {
      for(const x of [322,298,274]) {
        const row=scoops.reduce((a,b)=>Math.abs(a[0][0]-x)<Math.abs(b[0][0]-x)?a:b);
        const [,a,,b]=row;
        skin([[a,b],[[a[0]-9,a[1]+4,a[2]],[b[0]-9,b[1]+8,b[2]]]],trim);
      }
      pipe(frontCuts.map(([p,q,u,v])=>[...v,1.8]),trim);
    }
    // 輪眉翻邊與輪井側壁。井內折邊收回車架內側。
    for (const axle of [331,-331]) {
      const arc=fenders.filter(row=>Math.abs(row[0][0]-axle)<=142);
      const well=arc.map(r=>{
        const [x,y]=r[8];
        return [r[8],[x,y,249],[x,85,249],[x,88,156]];
      });
      panels(well,[cavity,cavity,dark]);
      for(const i of [0,well.length-1]) {
        const [x,y,z]=well[i][0];
        skin([well[i].slice(0,2),[[x,82,z],[x,85,249]]],dark);
      }
      if (!far) {
        skin(arc.map(r=>[r[6],[r[6][0],r[6][1]+3,r[6][2]-.2]]),trim);
      }
    }
    for(const [a,b] of [[510,473],[189,-189],[-473,-512]]) {
      const run=fenders.filter(r=>r[0][0]<=a && r[0][0]>=b);
      skin(run.map(r=>[r[8],[r[8][0],88,156]]),dark);
    }
    // 前臉上緣直接取用車鼻和輪眉的邊界點，扁口的內壁向後縮。
    const rim=shell.filter(r=>r[0]>510).map(([x,h,z,y,w,e])=>[x,e,w]);
    rim.push(...fenders[0].slice(0,4));
    const chin=[[286,152,111,82],[259,145,103,78],[212,142,99,75],
      [132,139,104,81],[108,134,110,85],[73,130,111,91],[32,124,110,97]];
    const fascia=rim.map(([x,h,z])=>{
      const [,a,b,l]=section(chin,z), open=Math.max(0,Math.min(1,(z-78)/38)),
        f=x+5+8*open, r=14*open;
      return [[x,h,z],[f,h-9,z],[f+2,a+5,z],[f,a,z],[f-r,a-5,z],
        [f-r,b+4,z],[f,b,z],[f+3,l+5,z],[f-3,l,z],[f-13,82,z]];
    });
    const start=fascia.findIndex(row=>row[0][2]>=90);
    const throat=fascia.slice(start);
    const c=fascia[0].map(([x,y],i)=>[x+(i<4?0:-5),y-(i===0?8:i<3?6:i<7?3:0),0]);
    const wedge=[c,...fascia.slice(0,start+1)];
    panels(wedge,[black,black,black,dark,dark,dark,black,dark,dark]);
    panels(throat,[black,black,trim,dark,cavity,dark,black,dark,dark]);
    const inner=throat[0], outer=throat[throat.length-1];
    skin([inner.slice(3,7),inner.slice(3,7).map(([x,y,z])=>[inner[3][0]+1,y,z-4])],black);
    // 前唇在輪眉端折起，上下兩道折邊封住燈座外側。
    const arch=fenders[0], capRow=[arch[3],arch[4],blend(arch[4],arch[5],.7),arch[5],
      blend(arch[5],arch[6],.25),blend(arch[5],arch[6],.7),arch[6],blend(arch[6],arch[7],.5),arch[7],arch[8]];
    const cheek=outer.map((p,i)=>{
      const q=blend(p,capRow[i],.45);
      return i===0?p:[Math.max(q[0],524),q[1],q[2]+4];
    });
    panels([outer,cheek,capRow],[black,black,black,trim,dark,black,black,black,dark]);
    skin(throat.map((r,i)=>[r[6],[r[6][0]+4,r[6][1]-(i===0||i===throat.length-1?2:12),r[6][2]],
      [r[6][0],r[7][1],r[7][2]]]),blue);
    k.plate([[602,0],[602,35],[562,90],[531,146],[528,293],[474,333],[470,211],[500,0]],73,10,dark);
    // 透鏡的截面沿 Z 排列，中央發白，外層留出藍色透光邊。
    const lamp=[[554,153,106],[536,158,128],[531,161,155],[530,162,182],
      [530,161,205],[530,163,222],[530,168,242],[530,178,262],[528,194,284]];
    for (const drop of [0,15]) {
      const ribbon=lamp.map(([x,h,z],i)=>{
        const w=i===0?1:i===lamp.length-1?2:6, a=h-drop;
        return [[x-14,a+w,z],[x,a+w,z],[x+2,a+w*.58,z],[x+3,a-w*.58,z],[x,a-w,z],[x-15,a-w,z]];
      });
      panels(ribbon,[blue,ice,led,ice,blue]);
      for(const row of [ribbon[0],ribbon[ribbon.length-1]])
        skin([row.slice(0,3),row.slice(3).reverse()],blue);
    }
    // 煙燻罩與實心車頂，共用窗框座標。
    const roof=[
      [440,199,0],[365,222,40],[277,268,63],[180,310,76],[76,337,83],[-30,348,84],
      [-130,343,80],[-235,315,65],[-330,278,0]
    ];
    const canopy=cabinBase.map(([x,h,z,y])=>{
      const [,a,b]=section(roof,x), gap=a-y, edge=a-.09*gap;
      return [[x,a,0],[x,a-.024*gap,b*.63],[x,edge,b],[x,y+gap*.79,b+(z-b)*.2],
        [x,y+gap*.3,b+(z-b)*.8],[x,y,z]];
    });
    for(const [start,end,m] of [[440,365,paint],[365,76,glass],[76,-130,paint],[-130,-330,paint]]) {
      const part=canopy.filter(r=>r[0][0]<=start && r[0][0]>=end);
      skin(part.map(r=>r.slice(0,3)),m);
      skin(part.map(r=>r.slice(2)),start===440?paint:end===-330?black:glass);
    }
    // 開口底板、後隔板與門內板封住座艙，側窗留一支斜 B 柱。
    const floor=cabinBase.map(([x,h,z,y])=>[[x,y,z],[x,191,z*.91],[x,191,0]]);
    panels(floor,[dark,cavity]);
    skin([canopy.find(r=>r[0][0]===-130),canopy.find(r=>r[0][0]===-130).map(([x,y,z])=>[x,191,z])],dark);
    const glazing=canopy.filter(r=>r[0][0]<=365&&r[0][0]>=-235);
    for(const j of [2,5]) pipe(glazing.map(r=>[...r[j],j===2?4:5]),black);
    const sill = x=>canopy.find(r=>r[0][0]===x);
    skin([sill(76).slice(0,3).map(([x,y,z])=>[x+10,y-1,z]),sill(76).slice(0,3).map(([x,y,z])=>[x,y+2,z])],black);
    const pillar = [[-26,338,84],[-37,321,103],[-55,266,133],[-58,248,139]];
    panels(pillar.map(([x,y,z])=>[[x+5,y,z+2],[x-12,y,z+3],[x-19,y,z]]),[black,trim]);
    if (!far) {
      pipe([[-20,330,95,1],[-26,295,119,5],[-42,266,136,7],[-10,260,138,1]],blue);
      pipe([[362,224,40,1],[276,266,65,2],[178,305,78,2],[77,331,85,1]],trim);
      k.box(58,33,205,dark,193,227,0,-.11);
      k.box(19,16,151,trim,165,241,0,-.15);
      k.box(4,9,54,ice,154,242,0,-.15);
      for(const s of [-1,1]) {
        k.box(33,99,78,dark,-51,242,57*s,.26);
        k.box(31,34,56,trim,-69,296,57*s,.24);
        k.box(92,23,77,dark,7,214,57*s);
        k.box(8,59,20,blue,-28,250,57*s,.26);
        for(const d of [-1,1]) k.box(49,82,13,trim,-46,244,57*s+d*35,.26);
      }
      const wheel=new T3.TorusGeometry(.032,.004,6,24);
      wheel.rotateY(Math.PI/2); wheel.rotateZ(-.35); wheel.translate(.118,.251,-.052);
      k.put(wheel,trim);
      k.box(56,9,10,dark,142,242,-52,-.35);
      k.box(7,6,60,trim,118,251,-52);
    }
    // 後側窗之後的三角風道。
    const sail=[[-116,321,101],[-158,311,129],[-283,282,151],[-179,280,151]];
    const inset=sail.concat([sail[0]]).map(([x,y,z])=>{
      const at=(s,t)=>[s*(x+180)-180,s*(y-297)+297,s*(z-133)+133+t];
      return [at(1,-29),at(1,0),at(.88,3),at(.73,4),at(0,4)];
    });
    panels(inset,[black,trim,blue,black]);
    if (!far) {
      pipe([[-123,326,98,1],[-166,311,132,3],[-250,291,149,1]],blue);
      pipe([[362,222,43,1],[279,236,87,2],[180,244,120,2],[86,248,135,1]],trim);
    }
    // 引擎蓋內折線，與前擋基部相接。
    if (!far) {
      const crease=shell.filter(r=>r[0]>=440).map(([x,h,z,y,w,e])=>
        [x,y+(e-y)*.55+4,z+(w-z)*.69,1.6]);
      pipe(crease,trim);
      const lip=canopy.find(r=>r[0][0]===365);
      skin(lip.map(([x,y,z])=>[[x,y+2,z],[x+6,y,z]]),blue);
    }
    // 下裙及後側進氣框
    k.loft([[189,151,109,251,101,292,78,289,65],[105,152,104,237,96,264,78,260,65],
      [-66,150,108,253,95,279,78,273,65],[-189,151,115,285,103,318,78,314,65]],black);
    k.blade([[186,161],[119,76],[188,76]],290,13,black);
    k.plate([[188,249],[188,296],[125,294],[111,241]],74,11,dark);
    k.blade([[-89,97],[-184,118],[-188,74],[-143,75]],300,12,black);
    k.plate([[-88,270],[-88,313],[-152,317],[-170,273]],80,12,black);
    k.plate([[-85,262],[-91,304],[-188,312],[-188,262]],72,11,dark);
    k.blade([[179,146],[129,80],[180,80],[141,86]],298,2,blue);
    // 側進氣口的唇緣、內壁、底網與向內折回的安裝面。
    const vent=[[11,148],[-54,235],[-127,240],[-170,199],[-100,100],[-30,105]];
    const port=(x,y,depth)=>[x,y,285-x*.27+depth];
    const ventRows=vent.concat([vent[0]]).map(([x,h])=>{
      const vertex=(t,d)=>port(t*(x+79)-79,t*(h-170)+170,d);
      return [vertex(1,-75),vertex(1,0),vertex(.96,5),vertex(.90,6),vertex(.84,2),
        vertex(.76,-15),vertex(0,-15)];
    });
    panels(ventRows,[black,trim,blue,black,dark,cavity]);
    if (!far) {
      const lattice=[];
      // 在六邊形內鋪設同一平面的蜂巢格，外圈留出台階。
      for(let j=-4;j<=4;j++) for(let i=-4;i<=4;i++){
        const x=-79+i*13.5, y=170+(j+(i%2)*.5)*15.59;
        const corners=Array.from({length:7},(_,a)=>[Math.cos(a*Math.PI/3),Math.sin(a*Math.PI/3)]);
        const inside=corners.every(([u,v])=>vent.every(([a,b],l)=>{
          const [c,d]=vent[(l+1)%6];
          return (c-a)*(170+(y+9*v-170)/.76-b) >= (d-b)*(-79+(x+9*u+79)/.76-a);
        }));
        if(inside) lattice.push(corners.map(([u,v])=>[port(x+u*9,y+v*9,-13),port(x+u*7.3,y+v*7.3,-13)]));
      }
      for (const cell of lattice) skin(cell,trim);
      for(const j of [0,1]) {
        const slit=throat.map(row=>{
          const [x,y,z]=blend(row[4],row[5],.34+j*.33);
          return [[x,y+2,z],[x+8,y+1,z],[x+8,y-2,z]];
        });
        panels(slit,[trim,trim]);
      }
    }
    // 導氣口的下緣連接側裙前後兩枚翼刀。
    k.loft([[188,218,111,264,123,284,111,289,83],[121,208,106,239,108,265,100,268,77],
      [-2,212,112,258,118,275,106,278,75],[-99,228,127,275,124,303,114,306,79],
      [-188,249,145,296,150,319,137,321,82]],black,{thick:6});
    k.blade([[-83,97],[-148,100],[-183,77],[-145,77]],309,18,blue);
    k.blade([[-105,94],[-147,95],[-168,81],[-147,81]],319,2,black);
    // 後輪肩上的迎風口。頂蓋沿原肩線收成尖尾，開口內縮。
    const ducts=[
      [-167,252,214,276,231,287,270,282,299,255,312],
      [-208,252,218,287,239,298,279,292,309,262,321],
      [-284,246,227,295,249,307,285,301,316,275,339],
      [-362,244,226,282,248,300,281,294,312,271,340],
      [-443,238,222,253,245,266,276,269,306,249,322]
    ];
    const covers=sample(ducts).map(([x,h,a,j,b,l,c,t,d,v,e])=>[[x,h,a],[x,j,b],[x,l,c],[x,t,d],[x,v,e]]);
    panels(covers,[black,paint,paint,black]);
    const mouth=covers[0].concat([covers[0][0]]).map(([x,y,z])=>{
      const ring=(s,dx)=>[x+dx,267+(y-267)*s,266+(z-266)*s];
      return [ring(1,0),ring(.9,2),ring(.8,2),ring(.73,-12),ring(0,-12)];
    });
    panels(mouth,[black,blue,dark,cavity]);
    if (!far) {
      pipe(covers.map(r=>[...r[3],2]),trim);
      pipe(covers.map(r=>[...r[1],1.8]),blue);
    }
    // 迎風口底側回折，讓外緣接到後輪眉。
    for(const j of [0,4]) skin(covers.map(r=>{
      const [x,y,z]=r[j];
      return [r[j],[x,Math.max(y-22,j===0?0:254),z+(j===0?7:-8)]];
    }),dark);
    // 後圍與折翼
    const tail=[[-512,242,0],[-512,246,139.38],...fenders[fenders.length-1].slice(0,5)];
    // 後圍沿 z、y 貼字，從車尾看時橫軸朝 +z。
    const stern=k.paint({proj:'front',shapes:[
      ...decal('r',[[173,216],[203,237],[299,237],[275,209],[217,209],[195,204]],2.4),
      ...decal('b',[[215,202],[259,210],[286,228],[299,228],[272,200],[241,197]],1.8),
      ...title('front',[0,215],31).map(([color,p,o])=>[color,p.map(([x,y])=>[-x,y]),o])
    ]});
    panels(tail.map(([x,y,z])=>[[x,y,z],[x-6,y-22,z],[x+8,159,z],[x+21,130,z],
      [x+29,86,z],[x+29,86,0.81*z]]),[stern,stern,cavity,dark,dark]);
    const cap=fenders[fenders.length-1];
    skin([[cap[4],cap[5],cap[6],cap[7]],[[-518,208,311],[-504,159,311],[-491,130,311],[-483,86,311]]],black);
    if(!far) {
      const brake=[0,67,139,190,225,266,302].map(z=>{
        const h=190+Math.max(0,z-160)*.14;
        return [[-518,h+6,z],[-520,h,z],[-518,h-4,z],[-507,h-5,z]];
      });
      panels(brake,[dark,blue,dark]);
      for (const z of [63,147,219]) k.blade([[-505,139],[-537,87],[-476,83],[-474,122]],z,7,trim);
    }
    // 支架沿後蓋縱樑落腳，翼面保留中央下沉與外側兩個上折點。
    k.blade([[-320,262],[-395,247],[-535,398],[-480,396]],99,13,black);
    k.blade([[-357,269],[-398,258],[-503,387],[-484,374]],107,3,trim);
    const foil=[[0,-451,-580,378,23],[102,-451,-580,378,23],
      [172,-488,-610,405,22],[304,-467,-588,388,22]];
    // 尾翼中央的菱形破浪徽章，波頭向單側翻捲。
    const crest=curve([-538,-49],[-522,-40,-485,-19,-505,18],
      [-510,7,-520,3,-524,12],[-528,23,-523,31,-515,46],
      [-540,28,-553,-2,-534,-13],[-523,-21,-509,-13,-515,-6],
      [-511,-20,-529,-33,-538,-49]);
    const wing=k.paint({shapes:[
      ...decal('r',curve([-463,8],[-473,127,-521,156,-481,291],[-550,274,-555,176,-529,116],[-508,69,-479,38,-463,8])),
      ...decal('b',curve([-562,17],[-562,145,-618,133,-564,286],[-575,155,-512,165,-562,17])),
      ...decal('r',[[-466,0],[-511,81],[-558,0],[-511,-81]],3).map(([c,p])=>[c,p,{one:true}]),
      ...decal('b',crest,2.3).map(([c,p])=>[c,p,{one:true}])
    ]});
    k.foil(foil,33,wing,'both');
    const rail=foil.map(([z,x,b,h,u])=>[[b+14,h+u+3,z],[b+8,h+u+5,z],[b-1,h+u,z],[b+6,h+u-3,z]]);
    panels(rail,[blue,blue,dark]);
    const leading=foil.map(([z,x,b,h])=>[[x,h,z],[x-5,h+10,z],[x-12,h+12,z]]);
    panels(leading,[trim,black]);
    if (!far) skin(foil.map(([z,x,b,h])=>[[x-1,h+2,z],[x-2,h+5,z]]),ice);
    // 端板由肩部向後上方展開，外側立體倒角包覆藍色嵌條。
    const fin=[[-259,272],[-372,336],[-521,428],[-631,448],[-579,356],[-482,344],[-395,291],[-325,270]];
    const edges=fin.concat([fin[0]]).map(([x,y])=>{
      const p=(t,d)=>[t*(x+464)-464,t*(y-354)+354,285+(y-270)*.18+d];
      return [p(0,-6),p(1,-6),p(1,3),p(.93,7),p(.82,7),p(0,7)];
    });
    const finPaint=k.paint({proj:'side',shapes:[
      ...decal('r',curve([-306,290],[-390,340,-477,408,-606,432],
        [-572,375],[-548,398,-512,372,-464,359],[-506,363,-522,369,-531,362],
        [-430,329,-408,314,-306,290]),2.5),
      ...decal('b',curve([-374,320],[-444,366,-509,406,-588,421],
        [-512,381,-485,350,-374,320]),2),
      // 端板末端的防夾警示斜線。
      ...[0,18,36].flatMap(d=>[
        [ink,[[-575+d,365],[-560+d,365],[-568+d,383],[-583+d,383]]],
        [paper,[[-572+d,367],[-562+d,367],[-569+d,381],[-579+d,381]]]
      ])
    ]});
    panels(edges,[black,black,trim,finPaint,finPaint]);
    if (!far) {
      k.rivet(-472,392,99,5,steel);
      k.rivet(-519,410,311,4,trim);
    }
    // 後蓋雙縱樑及分段散熱葉。
    k.loft([[-112,28,336,57,344,75,338,96,319],[-198,40,312,74,332,92,326,120,291],
      [-323,58,272,87,303,105,301,127,275],[-443,82,254,96,280,117,277,139,253],
      [-503,91,240,103,259,120,258,133,239]],paint);
    if (!far) {
      for (let i=0;i<5;i++) {
        const x=-240-i*44, w=49+i*4;
        const y=section(roof,Math.max(-330,x))[1]+Math.min(x+330,0)*.16;
        k.loft([[x,0,y-2,w,y-4],[x-15,0,y+6,w,y+4],[x-24,0,y+6,w,y+2],
          [x-26,0,y-9,w,y-11]],black,{thick:4});
      }
    }
    // 依材質和側貼紙方向合併，接縫仍保留各板件自己的法線。
    for(const {m,p,ix} of surfaces.values()){
      const g=new T3.BufferGeometry();
      g.setAttribute('position',new T3.Float32BufferAttribute(p,3));
      // 收尖的曲面在末列會併點，略去該處面積為零的三角形。
      const faces=[];
      const a=new T3.Vector3(), b=new T3.Vector3(), c=new T3.Vector3();
      for(let j=0;j<ix.length;j+=3){
        a.fromArray(p,3*ix[j]);
        b.fromArray(p,3*ix[j+1]).sub(a);
        c.fromArray(p,3*ix[j+2]).sub(a);
        if(b.cross(c).lengthSq()>1e-24) faces.push(ix[j],ix[j+1],ix[j+2]);
      }
      g.setIndex(faces);
      k.put(g,m);
    }
  }
};
