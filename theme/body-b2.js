// 赤兔。斷面尺寸皆為千分之一，x 從車頭往車尾遞減。
CARKIT.bodies.b2 = {
  name: '赤兔', stock: ['#b3202a', '#17181c', '#e6e6e8'], rim: '#b9bcc2',
  build(k) {
    const { T3, far, hi, dark, glass, steel } = k;
    const red = k.plain('c', { roughness: .78, gloss: .31 });
    const rubber = k.plain('#0a0b0e', { gloss: 0 });
    const trim = k.plain('#34353a', { gloss: .26 });
    const steps = far ? 1 : hi ? 5 : 3;
    const mix = (a,b,t) => a + (b-a)*t;
    // 各欄分別作保形插值，避免在窄端或輪拱最低點過衝。
    function sample(rows, x) {
      let i = 0;
      while (i < rows.length-2 && rows[i+1][0] > x) i++;
      const a=rows[i], b=rows[i+1], dx=b[0]-a[0];
      const t=Math.max(0,Math.min(1,(x-a[0])/dx));
      return a.map((v,j) => {
        const slope = n => (rows[n+1][j]-rows[n][j])/(rows[n+1][0]-rows[n][0]);
        const der = n => {
          if(n===0 || n===rows.length-1) return slope(i);
          const l=slope(n-1), r=slope(n);
          return l*r<=0 ? 0 : 2*l*r/(l+r);
        };
        return mix(v,b[j],t*t*(3-2*t)) + dx*t*(1-t)*((1-t)*der(i)-t*der(i+1));
      });
    }
    function stations(rows,n=steps) {
      const out=[rows[0]];
      for(let i=1;i<rows.length;i++) {
        for(let j=1;j<n;j++) out.push(sample(rows,mix(rows[i-1][0],rows[i][0],j/n)));
        out.push(rows[i]);
      }
      return out;
    }
    // 用自然三次樣條控制長曲面的曲率。各站可不等距，首尾曲率為零。
    function spline(rows) {
      const n=rows.length, ds=rows.slice(1).map((r,i)=>rows[i][0]-r[0]);
      const second=rows.map(r=>r.map(()=>0)), upper=[0];
      for(let i=1;i<n-1;i++) {
        const a=ds[i-1], b=ds[i], den=2*(a+b)-a*upper[i-1];
        upper.push(b/den);
        second[i]=rows[i].map((v,j)=>(6*((rows[i+1][j]-v)/b-(v-rows[i-1][j])/a)
          -a*second[i-1][j])/den);
      }
      for(let i=n-2;i>0;i--) second[i].forEach((v,j)=>second[i][j]=v-upper[i]*second[i+1][j]);
      return x=>{
        let i=0;
        while(i<n-2 && x<rows[i+1][0]) i++;
        const d=ds[i], t=(rows[i][0]-x)/d, u=1-t;
        return rows[i].map((v,j)=>mix(v,rows[i+1][j],t)+d*d/6*
          ((u*u*u-u)*second[i][j]+(t*t*t-t)*second[i+1][j]));
      };
    }
    const bez=(a,b,c,d,t)=>mix(mix(mix(a,b,t),mix(b,c,t),t),mix(mix(b,c,t),mix(c,d,t),t),t);
    // 貼紙以車殼原始尺寸繪製。兩個數是折角，六個數是三次曲線。
    const ink='#08090c', paper='#ffffff';
    function path(start,...parts) {
      const pts=[start];
      for(const p of parts) {
        if(p.length===2) { pts.push(p); continue; }
        const [x,y]=pts.at(-1), [a,b,c,d,e,f]=p;
        const n=Math.max(6,Math.ceil((Math.hypot(a-x,b-y)+Math.hypot(c-a,d-b)+Math.hypot(e-c,f-d))/12));
        for(let i=1;i<=n;i++) pts.push([bez(x,a,c,e,i/n),bez(y,b,d,f,i/n)]);
      }
      return pts;
    }
    // 沿輪廓外擴，限制尖端的斜接長度，讓長鬃末端也有完整的模切邊。
    function border(pts,w) {
      const n=pts.length, normals=pts.map(([x,y],i)=>{
        const [u,v]=pts[(i+1)%n], len=Math.hypot(u-x,v-y)||1;
        return [(v-y)/len,(x-u)/len];
      });
      const sign=Math.sign(pts.reduce((sum,[x,y],i)=>{
        const [u,v]=pts[(i+1)%n];
        return sum+x*v-y*u;
      },0));
      return pts.map(([x,y],i)=>{
        const [a,b]=normals[(i+n-1)%n], [c,d]=normals[i];
        const t=sign*w/Math.max(.36,1+a*c+b*d);
        return [x+t*(a+c),y+t*(b+d)];
      });
    }
    function sticker(list,color,pts,w=1) {
      list.push([ink,border(pts,6*w)],[paper,border(pts,3.6*w)],[color,pts]);
    }
    const mane=[], nose=[], back=[], flank=[], foil=[], lights=[];
    // 由前輪峰頂收向座艙，越過腰線，再分成向外飄的鬃梢。
    sticker(mane,'r',path([549,229],
      [469,281,398,233,324,211],[348,229,365,240,377,247],
      [293,222,198,160,91,157],[-32,149,-112,181,-202,220],
      [-121,202,-72,195,-45,200],[-190,224,-249,297,-494,264],
      [-455,307,-343,324,-258,299],[-305,322,-365,332,-399,332],
      [-179,356,-108,218,44,214],[140,215,201,278,260,296],
      [242,275,220,258,197,243],[290,285,315,336,413,314],
      [477,300,520,275,549,233]));
    sticker(mane,'b',path([492,215],[404,258,359,199,254,188],
      [342,217,407,300,492,219]),.78);
    sticker(mane,'b',path([287,227],[196,186,85,137,-100,187],
      [67,172,142,186,194,206],[152,198,117,196,101,198],
      [154,201,235,242,287,230]),.74);
    sticker(mane,'b',path([2,218],[-169,225,-252,319,-467,285],
      [-342,339,-206,288,-155,259],[-193,266,-225,275,-243,275],
      [-171,253,-109,229,-3,222]),.8);
    // 側臉朝前，鬃尖和肩上的長弧往同一方向掠過。
    sticker(mane,'r',path([-220,237],[-251,207],[-262,174],[-281,190],
      [-328,163,-402,189,-467,166],[-440,187,-396,195,-365,198],
      [-404,208,-440,214,-484,207],[-426,256,-358,219,-326,226],
      [-357,233,-387,252,-415,253],[-369,270,-310,240,-295,229],
      [-279,240],[-240,256],[-223,248]),.92);
    sticker(mane,'b',path([-241,239],[-275,209],[-287,202],
      [-366,179,-371,207,-420,191],[-385,218,-344,191,-300,214],
      [-274,228],[-256,235]),.58);
    mane.push([ink,[[-252,224],[-281,210],[-270,222]]]);
    // 火星有短促的迎風端和被拉長的尾跡。
    const spark=(list,x,y,size,tilt)=>{
      const points=[[24,0],[5,6],[-1,22],[-8,6],[-43,0],[-9,-6],[1,-22],[6,-6]];
      sticker(list,'b',points.map(([u,v])=>[x+size*u,y+size*(v+tilt*u)]),.68*size);
    };
    // 外股沿輪拱捲到肩線下方，從低視角仍能看到第二道顏色。
    sticker(mane,'r',path([513,275],[461,292,405,337,282,314],
      [330,343,405,341,458,318],[428,333,408,337,395,342],
      [449,334,490,309,513,278]),.74);
    sticker(mane,'b',path([482,306],[412,325,381,327,340,327],
      [382,335,443,336,482,307]),.57);
    sticker(mane,'r',path([50,210],[-48,224,-106,277,-219,308],
      [-166,304,-148,294,-126,286],[-189,319,-222,322,-286,333],
      [-216,337,-173,307,-144,300],[-161,310,-181,316,-200,323],
      [-134,311,-81,253,42,218]),.74);
    sticker(mane,'b',path([-42,242],[-102,257,-127,298,-208,317],
      [-125,306,-96,270,-44,245]),.59);
    spark(mane,199,279,1,.34);
    spark(mane,-151,278,1.04,-.32);
    sticker(mane,'b',[[-181,305],[-200,306],[-243,326],[-206,317]],.62);
    const plate=(x,y,w,h)=>[[x+h,y-w*.78],[x+h,y+w*.78],[x+h*.68,y+w],
      [x-h*.67,y+w],[x-h,y+w*.75],[x-h,y-w*.75],[x-h*.68,y-w],[x+h*.69,y-w]];
    // 雙描邊在三色相近時保住字形。先鋪黑底，再畫白邊和可換色的字芯。
    function lettering(str,options) {
      const {bold}=options;
      return [...k.text(str,{...options,fill:ink,bold:bold+1.05}),
        ...k.text(str,{...options,fill:'b',line:paper,edge:.21})];
    }
    function number(list,proj,from,x,y,h,sx,sy) {
      const txt=lettering('16',{proj,from,at:[x,y],h,bold:1.28,gap:2.1,slant:.21});
      for(const [col,pts,opt] of txt)
        list.push([col,pts.map(([a,b])=>[x+(a-x)*sx,y+(b-y)*sy]),opt]);
    }
    // 鼻尖兩道火舌避開菱形開口，在號牌兩旁各自收尖。
    sticker(nose,'r',path([619,18],[566,55,535,56,500,58],
      [447,62,418,61,332,110],[422,84,470,100,544,70],
      [579,56,603,38,619,21]),.85);
    sticker(nose,'b',path([552,62],[473,68,458,62,400,84],
      [447,75,490,92,551,65]),.56);
    sticker(nose,'r',path([345,85],[286,72,204,90,126,112],
      [171,108,192,108,213,108],[139,120,67,130,-86,140],
      [85,151,238,125,340,90]),.8);
    sticker(nose,'r',plate(338,0,72,55));
    const frontDigits=[];
    number(frontDigits,'top','front',341,4,74,1.04,.96);
    for(const [col,pts,opt] of frontDigits)
      nose.push([col,pts.map(([x,z])=>[x-.0037*z*z,z]),opt]);
    sticker(back,'r',[[-151,0],[-174,46],[-202,46],[-182,0],[-202,-46],[-174,-46]],.76);
    sticker(back,'r',plate(-286,0,43,68),.78);
    number(back,'top','rear',-286,-2,49,1.94,.91);
    sticker(flank,'r',[[105,133],[105,184],[89,198],[24,198],[-43,185],
      [-9,176],[-54,148],[4,148],[-24,126],[85,126]],.83);
    sticker(flank,'b',[[-40,154],[-17,155],[4,177],[-9,173]],.53);
    number(flank,'side',null,56,161,49,1,1);
    // 尾燈貼在輪拱的垂直封口，以橫向和高度定位，避開上面的鬃梢。
    sticker(lights,'r',[[186,198],[203,219],[251,229],[289,216],
      [278,190],[210,190]],.86);
    sticker(lights,'b',[[205,203],[215,212],[253,220],[273,213],[267,202]],.48);
    lights.push([ink,[[224,196],[232,196],[243,222],[235,222]]]);
    const lampPaint=k.paint({proj:'front',shapes:lights});
    sticker(foil,'r',plate(-547,0,205,46),.76);
    foil.push(...lettering('RED HARE',{from:'rear',at:[-547,0],h:48,
      bold:1.02,gap:2.15,slant:.22}).map(([col,pts,opt])=>
        [col,pts.map(([x,z])=>[-547+(x+547)*1.43,z]),opt]));
    const paint=shapes=>k.paint({proj:'top',shapes});
    // 文字各自朝向車外。讓基線順著拱肩微彎，保持兩側閱讀方向。
    const fore=mane.filter(([,p])=>p.some(([x])=>x>110));
    for(const s of [1,-1]) {
      const name=lettering('RED HARE',{at:[374,s*286],turn:-s*Math.PI/2,h:30,
        bold:1.06,gap:2.2,slant:.26});
      for(const [col,pts,opt] of name)
        fore.push([col,pts.map(([x,z])=>[x,z-s*.00225*(x-374)**2]),opt]);
    }
    const frontPaint=paint(fore);
    const fenderPaint=paint(mane);
    const hoodPaint=paint(nose), tailPaint=paint(back);
    const sidePaint=k.paint({proj:'side',shapes:flank});
    // 頂點表用 [x,y,z]。鏡射時同步反轉三角形繞序。
    const batches=new Map();
    function mesh(pts, faces, mat, side, reverse=false, normals) {
      // side 貼圖上下半部各給一側，k.put 依整個網格的 z 選半部。
      const key=mat===sidePaint && side<0 ? 'left' : mat;
      if(!batches.has(key)) batches.set(key,{mat,positions:[],indices:[],normals:[]});
      const {positions,indices,normals:field}=batches.get(key), base=positions.length/3;
      for(const [x,y,z] of pts) positions.push(x/1000,y/1000,side*z/1000);
      if(normals) normals.forEach(([x,y,z],i)=>field[base+i]=[x,y,side*z]);
      const flip=(side<0)!==reverse;
      for(let i=0;i<faces.length;i+=3)
        indices.push(base+faces[i],base+faces[i+(flip?2:1)],base+faces[i+(flip?1:2)]);
    }
    function grid(rows, mat=red, reverse=false, sides=[1,-1], field) {
      const n=rows[0].length, f=[];
      for(let i=1;i<rows.length;i++) for(let j=1;j<n;j++) {
        const a=i*n+j-n-1;
        f.push(a,a+n,a+n+1,a,a+n+1,a+1);
      }
      const p=rows.flat();
      // 對稱差分避免不等寬三角形沿對角線拉歪法線。
      const tangent=(a,b,c)=>{
        const v=new T3.Vector3().fromArray(b);
        const l=a?v.clone().sub(new T3.Vector3().fromArray(a)):null;
        const r=c?new T3.Vector3().fromArray(c).sub(v):null;
        if(!l || !r) return l||r;
        const d=l.lengthSq(),e=r.lengthSq();
        return l.multiplyScalar(e).addScaledVector(r,d);
      };
      const normals=field || rows.flatMap((r,i)=>r.map((v,j)=>{
        const u=tangent(rows[i-1]?.[j],v,rows[i+1]?.[j]);
        const w=tangent(r[j-1],v,r[j+1]);
        const normal=u.cross(w);
        // 連續跨過左右中線的曲面，共用消去橫向分量的法線。
        if(sides.length===2 && v[2]===0 && Math.abs(normal.y)>Math.abs(normal.z))
          normal.z=0;
        return normal.normalize().multiplyScalar(reverse?-1:1).toArray();
      }));
      for(const s of sides) mesh(p,f,mat,s,reverse,normals);
    }
    // 橫斷面由內向外，底板分面以保留折邊。
    const band = (x,...zh) => zh.map(([z,h])=>[x,h,z]);
    function panel(rows,mat=red) {
      grid(rows,mat);
      if(!rows.every(r=>r[0][2]===0 && r.at(-1)[2]===0))
        grid(rows.map(r=>[r.at(-1),r[0]]),mat);
      for(const r of [rows[0],rows.at(-1)]) {
        const shape=r.map(([,y,z])=>new T3.Vector2(y,z));
        const f=T3.ShapeUtils.triangulateShape(shape,[]).flat();
        for(const s of [1,-1]) mesh(r,f,mat,s,r!==rows[0]);
      }
    }

    // 車鼻的內緣繞過菱形風道，外緣折入下唇。
    const bonnet=[[638,0],[607,0],[598,8],[580,17],[535,40],[509,46],
      [485,40],[440,21],[403,6],[395,0],[-474,0]];
    const canopy=[[272,3,271,272],[260,42,269,281],[235,66,266,296],
      [194,87,264,317],[132,103,263,345],[40,113,264,376],[-44,114,269,392],
      [-86,108,274,395],[-110,97,278,394]];
    // 先算完整上蓋，挖去菱形與玻璃後仍保留原曲率。外緣一路捲回腹板。
    const hood=spline([[638,136,134],[608,170,144],[554,215,163],[503,241,183],
      [445,255,205],[395,261,222],[335,267,238],[268,271,248],
      [194,273,255],[75,277,262],[-85,285,268],[-155,286,270],
      [-260,277,265],[-405,255,246],[-474,244,236]]);
    const breadth=spline([[638,5],[628,32],[607,54],[580,68],[535,82],
      [485,94],[395,117],[268,136],[75,151],[-85,154],[-260,137],[-474,95]]);
    const cut=x=>x>272?0:x>=-110?sample(canopy,x)[1]-3:Math.max(0,94+(x+110)*.65);
    // 同一組縱向站位供上蓋和斜風口共用。
    const lowerWing=[[567,74,155],[539,161,181],[513,215,190],[485,210,198],
      [466,205,205],[427,202,220],[385,202,225]];
    const shoulderWing=[[405,119,219],[375,143,238],[330,179,252],[305,199,255],
      [230,214,238],[125,207,234],[30,197,238],[-140,219,267],[-250,194,270],
      [-400,192,277],[-474,193,260]];
    const deckXs=[...new Set([...bonnet,...canopy,...lowerWing,...shoulderWing,
      [628],[335],[268],[75],[-85],[-155]].map(r=>r[0]))].sort((a,b)=>b-a);
    const mouth=[], deck=[];
    for(const [x] of stations(deckXs.map(x=>[x]),far?1:hi?5:3)) {
      const [,a]=sample(bonnet,x), [,h,y]=hood(x), [,w]=breadth(x);
      const z=Math.max(a,cut(x)), roll=Math.min(1,Math.max(0,Math.min(620-x,x-371)/24));
      const crown=s=>mix(h,y,(s/w)**2);
      const r=[], n=far?6:hi?24:12;
      for(let j=0;j<=n;j++) {
        const s=mix(z,w,j/n);
        const d=(s-z)/Math.min(15,w*.4);
        const bead=roll*(3.4*Math.exp(-((d-.58)**2)*4)-4.8*Math.exp(-d*9));
        r.push([x,crown(s)+bead,s]);
      }
      const bottom=112+Math.max(0,x-605)*.29+Math.max(0,-x-275)*.21;
      r.push([x,mix(y,bottom,.15),w*1.008],[x,mix(y,bottom,.83),w*.93],
        [x,bottom+2,w*.75],[x,bottom,0]);
      deck.push(r);
      if(x<=607 && x>=395) mouth.push(r[0]);
    }
    grid(deck,hoodPaint);
    for(const r of [deck[0],deck.at(-1)]) {
      const f=T3.ShapeUtils.triangulateShape(r.map(([,y,z])=>new T3.Vector2(y,z)),[]).flat();
      for(const s of [1,-1]) mesh(r,f,red,s,r!==deck[0]);
    }
    grid(mouth.map(([x,h,a])=>band(x,[a*.93,h-8],[a*.98,h-4],[a,h])));
    grid(mouth.map(([x,h,a])=>band(x,[0,h-19],[a*.57,h-17],[a*.93,h-8])),rubber);

    // 輪拱。輪洞內沿以輪心為圓心，外側折回成有厚度的唇口。
    const front=[
      [579,215,222,114,91,90],[552,207,253,158,93,103],
      [508,199,293,207,97,123],[450,192,328,252,99,154],
      [390,187,345,276,103,185],[330,186,348,283,104,200],
      [264,190,340,275,97,193],[204,197,319,253,87,167],
      [153,208,292,224,83,130],[129,217,279,201,84,114],
      [118,222,271,174,86,105],[110,225,263,144,87,101]
    ];
    const rear=[
      [213,144,184,245,239,229],[150,143,222,249,237,225],
      [80,144,246,252,232,225],[18,145,259,256,222,219],
      [-36,146,271,264,207,208],[-74,147,282,273,186,183],
      [-105,148,292,282,153,161],[-135,149,303,291,105,153],
      [-155,150,310,296,80,156],[-182,151,319,302,80,166],
      [-238,153,334,313,87,189],[-325,157,343,318,99,210],
      [-401,160,340,307,119,210],[-465,162,329,282,151,196],
      [-499,165,317,259,165,185],[-520,169,303,241,172,178]
    ];
    const intakeLip=[];
    function fender(data,axle) {
      const frontArch=axle>0, section=spline(data);
      const segments=far?12:hi?48:24, count=far?3:hi?16:8;
      const xs=stations(data,far?1:hi?7:4).map(r=>r[0]);
      for(let i=0;i<=segments;i++) {
        const x=axle+139*Math.cos(i*Math.PI/segments);
        if(xs.every(v=>Math.abs(v-x)>.08)) xs.push(x);
      }
      // 輪洞的兩端落在直立短邊上，不把拱口斜拉到下一站。
      for(const sign of [-1,1]) xs.push(axle+sign*139.15);
      const top=[], bottom=[], lip=[], field=[];
      const diff=(p,q)=>new T3.Vector3(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
      const depth=frontArch?203:245;
      // 法線在未裁切的完整曲面上取微分，輪洞兩端近乎直立也不改變反射。
      function surface(x) {
        const [,a,width,h,floor,base]=section(x);
        const b=a+(width-a)*(frontArch?1.11:1.075);
        const w=b-a, t=frontArch?(x-330)/247:0;
        const crest=mix(a,b,frontArch ? .48-.23*t : .53);
        const bend=frontArch?43+30*t*t:58;
        const fall=u=>bez(0,0,bend,depth,u);
        const point=u=>{
          if(u<0) return [x,bez(h,h,mix(base,h,.86),base,-u),
            bez(crest,mix(a,crest,.31),a,a,-u)];
          return [x,h-fall(u),bez(crest,mix(crest,b,.93),b+w*.106,b-w*.035,u)];
        };
        return {a,w,h,floor,base,fall,point};
      }
      for(const x of xs.sort((a,b)=>b-a)) {
        const {a,w,h,floor,base,fall,point}=surface(x);
        const d=Math.abs(x-axle);
        const l=d<=139?Math.max(floor,115+Math.sqrt(Math.max(0,139*139-d*d))):floor;
        let lo=0,up=1;
        for(let j=0;j<18;j++) {
          const u=(lo+up)/2;
          if(fall(u)<h-l) lo=u; else up=u;
        }
        const end=(lo+up)/2;
        const row=[], m=far?4:hi?22:11;
        const left=surface(x+.01), right=surface(x-.01);
        for(let j=-count;j<=m;j++) {
          const u=j<0?j/count:end*j/m;
          const p=point(u);
          if(j===m) p[1]=l;
          row.push(p);
          const du=diff(point(u+.0001),point(u-.0001));
          const dx=diff(right.point(u),left.point(u));
          field.push(dx.cross(du).normalize().toArray());
        }
        top.push(row);
        const inside=row.at(-1)[2]-Math.min(w*.15,10);
        lip.push([row.at(-1),[x,l,inside]]);
        if(!frontArch && x<=150 && x>=-135) intakeLip.push([x,l,inside]);
        bottom.push(band(x,[inside,l],[Math.min(257,a+w*.49),Math.max(l,base)],[a,base]));
      }
      grid(top,frontArch?frontPaint:fenderPaint,false,[1,-1],field);grid(lip);grid(bottom);
      for(const i of [0,top.length-1]) {
        const r=top[i].concat(bottom[i].slice(0,2));
        const f=T3.ShapeUtils.triangulateShape(r.map(([,y,z])=>new T3.Vector2(y,z)),[]).flat();
        const cap=!frontArch && i!==0 ? lampPaint : red;
        for(const s of [1,-1]) mesh(r,f,cap,s,i!==0);
      }
    }
    fender(front,331); fender(rear,-331);

    // 前輪拱內的翼面，前後兩片之間留出風道。
    function bridge(data,forward) {
      const edge=spline(data), wing=[];
      for(const row of deck) {
        const join=row.at(-5), [x,h,w]=join;
        if(x>data[0][0] || x<data.at(-1)[0]) continue;
        const [,b,y]=edge(x);
        const v=forward?Math.max(w,188-(x-385)*.88):w;
        const u=forward?Math.min(1,(v-w)/(b-w)):0;
        const r=[v===w?join:[x,mix(h,y,u),v]];
        const n=far?2:hi?10:5;
        for(let j=1;j<=n;j++){
          const t=j/n;
          r.push([x,mix(r[0][1],y,t)+t*(1-t)*(b-v)*(forward ? .235 : .11),mix(v,b,t)]);
        }
        wing.push(r);
      }
      grid(wing,forward?red:fenderPaint);
      if(!forward) {
        // 斜口的後壁由翼面邊界往下折，低於紅色翻邊。
        grid(wing.filter(r=>r[0][0]>=305).map(r=>{
          const [x,y,z]=r.at(-1);
          return [[x+14,y-58,z],[x+3,y-30,z],[x,y-10,z-1]];
        }),rubber,true);
      }
      const base=wing.map(r=>[r.at(-1),[r[0][0],r.at(-1)[1]-14,r.at(-1)[2]-1],
        [r[0][0],r[0][1]-14,r[0][2]],r[0]]);
      grid(base);
      for(const i of [0,wing.length-1]){
        const r=wing[i].concat(base[i].slice(1,3));
        const f=T3.ShapeUtils.triangulateShape(r.map(([,y,z])=>new T3.Vector2(y,z)),[]).flat();
        for(const s of [1,-1]) mesh(r,f,red,s,i!==0);
      }
    }
    bridge(lowerWing,true);
    bridge(shoulderWing,false);
    // 尾部內台退到兩側翼面以下，留一級落差托住翼腳。
    panel(stations([[-310,68,249,164,247],[-400,55,242,174,244],
      [-474,46,233,193,246],[-496,44,232,190,237]])
      .map(([x,a,h,b,y])=>band(x,[a,h-34],[a,h],[b,y],[b,y-33])));
    // 斜口下方回折，保留看向底盤的通道。
    grid(stations([[497,87,161,102,164],[454,92,170,135,172],[416,105,177,177,183],
      [385,145,181,199,188],[333,172,188,199,202],[300,185,201,199,208]])
      .map(([x,a,h,b,y])=>band(x,[a,h],[b,y])),rubber);
    // 側箱由前輪後緣向後、向內收。上唇接後輪拱，下唇沿門檻回到輪拱腳。
    // 側箱末端向內翻捲，整片由前輪背後延伸到風道入口。
    const scoop=[[1,35,183,211],[.95,7,197,237],[.86,-25,199,249],
      [.68,-51,195,252],[.45,-66,186,249],[.22,-57,181,244],
      [.08,-41,181,242],[0,-28,170,235]];
    const curve=spline(scoop);
    const wall=stations(scoop,far?1:hi?5:3).map(([v])=>{
      const [,x,z,b]=curve(v), row=[];
      const n=far?4:hi?22:11;
      for(let j=0;j<=n;j++) {
        const t=j/n;
        row.push([mix(170,x,t),mix(106,232-t*19,v),bez(b,b+8,z+23,z,t)]);
      }
      const y=row.at(-1)[1];
      row.push([x-4,y,z-9],[x-7,y,146]);
      return row;
    });
    grid(wall,sidePaint,true);
    for(const r of [wall[0],wall.at(-1)])
      grid(r.slice(0,-1).map(([x,y,z])=>[[x,y,134],[x,y,z]]),red,r!==wall[0]);
    panel(stations([[332,120,208,192,151],[228,131,218,215,120],[180,135,222,233,108],
      [157,138,220,239,108],[140,138,215,227,108],[100,136,206,172,109],
      [0,134,202,152,110],[-145,131,204,152,110],
      [-197,130,232,187,117],[-327,117,237,190,137],[-474,84,229,188,165]])
      .map(([x,a,h,b,l])=>band(x,[a,l],[a,h+10],[b,h-6],[b,l])));
    // 風道內壁的上緣緊接輪拱底面，外緣前後相差近 80。
    const recess=spline([[150,199,228],[98,206,218],[49,207,209],
      [6,186,196],[-27,171,170],[-49,165,135],[-64,166,109],
      [-90,183,108],[-108,197,107],[-135,231,104]]);
    // 從外唇內側直接回折，沿用輪拱的取樣點，避免穿出上表面。
    const ductRows=intakeLip.map(([x,h,b])=>{
      const [,z,l]=recess(x);
      return {x,h,b,z:Math.min(z,b-7),l};
    });
    grid(ductRows.map(({x,h,b,z,l})=>band(x,[b,h],[mix(z,b,.76),h-3],
      [mix(z,b,.29),h-6],[z,h-9],[z-5,mix(h,l,.61)],[z,l-4])),rubber);
    panel(stations([[127,245,109],[65,240,108],[0,224,107],[-49,220,107],
      [-93,244,107],[-141,289,99],[-164,304,91]])
      .map(([x,w,y])=>band(x,[154,y+7],[w-21,y+12],[w,y+4],[w-5,y-3],[155,y-5])));
    if(!far) {
      // 入口尾端以斜壁封底，三片導流片藏在外唇後面。
      grid(ductRows.filter(r=>r.x<=-64).map(({x,z,h,l,b})=>{
        const t=Math.min(1,(-x-64)/70);
        return band(x,[z-12,l-5],[z+15*t,l+2],
          [mix(z,b,t*.62),mix(l,h,.49)],[mix(z,b,t*.83),h-2]);
      }),dark,true);
      for(const y of [132,151,170]) {
        panel(stations([[-60,172],[-75,200],[-93,227],[-118,251]])
          .map(([x,z])=>band(x,[151,y-2],[z-5,y+1],[z,y],[z,y-2],[151,y-6])),trim);
      }
      // 後葉子板的三角形壓角。
      panel(stations([[-124,177,277,180,277],[-159,175,285,210,292],
        [-179,174,286,226,301],[-191,174,288,221,300],[-221,175,293,184,300]])
        .map(([x,a,y,b,h])=>band(x,[a,y-25],[a,y],[mix(a,b,.38),h+5],[b,h],[b,h-22])),fenderPaint);

      // 風擋前緣的兩個小壓角與後翼腳座
      panel(stations([[238,111,257,114,257],[217,113,260,133,254],
        [207,114,261,138,255],[193,116,259,138,254]])
        .map(([x,a,h,b,y])=>band(x,[a,h-7],[a,h+2],[b,y+4],[b,y-7])),hoodPaint);
      panel(stations([[-423,95,269,116,270],[-448,81,276,128,274],
        [-478,80,275,133,272],[-499,85,265,130,263]])
        .map(([x,a,h,b,y])=>band(x,[a,h-48],[a,h],[a+8,h+2],[b-6,y+2],[b,y],[b,y-47])));
    }

    // 座艙：沿封邊拱起的煙燻罩。
    const canopyRows=stations(canopy,far?1:hi?8:4);
    function dome([x,w,y,h]) {
      const r=[],n=far?5:hi?24:12;
      for(let i=-n;i<=n;i++) {
        const t=i*Math.PI/(2*n);
        r.push([x,mix(y,h,Math.pow(Math.max(0,Math.cos(t)),.84)),w*Math.sin(t)]);
      }
      return r;
    }
    // 玻璃由窗框連續鋪到中線，再到另一側，保持左右頂點共用。
    const shield=canopyRows.map(dome);
    // 先畫遠側再畫近側，減少透明面前後交替寫入深度的條紋。
    grid(shield[0].map((_,j)=>shield.map(r=>r[j])),glass,true,[1]);
    panel(canopyRows.map(([x,w,y])=>band(x,[w-3,y-15],[w-2,y+4],[w+2,y+6],[w+6,y+2],[w+9,y-23])));
    // 後蓋的上階接住座艙，第二階兩道稜線夾著下凹的檢修蓋。
    const tail=[[-108,105,269,396,0],[-124,105,269,396,0],[-166,96,266,388,0],
      [-171,95,266,387,0],[-178,94,266,379,0],[-205,92,263,374,0],
      [-213,91,263,374,3],[-221,90,262,371,16],[-248,87,259,363,20],
      [-338,81,248,334,21],[-442,74,234,300,16],[-493,70,225,283,11],
      [-503,68,222,278,10]];
    const tailRows=stations(tail);
    const ridge=tailRows.map(([x,w,y,h,d])=>{
      const t=Math.min(1,(-x-108)/94), r=t*t*(3-2*t), q=w*(.4+.23*r);
      const arc=z=>mix(y,h,Math.pow(Math.max(0,1-z*z/w/w),.42));
      const p=(z,level)=>[z,mix(arc(z),level,r)];
      const profile=[[0,h-d],p(q*.55,h-d-.6),p(q-6,h-d-2),p(q-3,h-d-1),
        p(q,h-2),p(q+3,h-1)];
      const n=far?3:hi?13:7;
      for(let j=1;j<=n;j++){
        const u=j/n;
        profile.push(p(bez(q+3,q+11,w-2,w,u),bez(h-1,h-1,mix(y,h,.42),y,u)));
      }
      return band(x,...profile,[w-2,y-22],[0,y-22]);
    });
    panel(ridge,tailPaint);
    if(!far) {
      // 座艙後緣外框
      grid(stations([[-105,102,275,394],[-110,106,272,398],[-119,107,272,398],
        [-123,105,272,395]]).map(dome),red,false,[1]);
    }
    // 玻璃下方的深色襯板，遠景也保留底色。
    const tub=canopyRows.map(([x,w,y])=>band(x,[0,y-9],[w*.74,y-8],
      [w-3,y+1],[w,y+1]));
    grid(tub,dark);
    grid(dome(canopy.at(-1)).map(([,y,z])=>[[-106,273,z],[-106,y-2,z]]),dark,true,[1]);
    if(!far) {
      const upholstery=k.plain('#63656a',{gloss:.19});
      // 儀表遮板和包覆式椅背。
      panel(stations([[235,45,274],[203,72,279],[166,86,286],[143,89,292],[119,92,292],
        [112,90,287]]).map(([x,w,h])=>band(x,[0,h],[w*.68,h-2],[w,h-10],[w-9,257],[0,257])),trim);
      k.box(34,14,76,rubber,118,291,0,-.14);
      k.box(6,3,54,upholstery,103,300,0,-.14);
      k.box(93,25,83,trim,13,264,0,-.08);
      for(let i=0;i<5;i++) k.box(9,6,54,dark,1+i*11,278-i,0,-.08);
      k.box(24,88,68,trim,-47,309,0,.26);
      k.box(29,33,52,upholstery,-67,361,0,.22);
      for(const s of [-1,1]) {
        k.box(10,73,9,upholstery,-30,315,s*35,.33);
        k.box(66,10,8,upholstery,1,281,s*33,-.13);
        k.box(110,18,9,trim,31,261,s*76);
        k.box(64,4,4,steel,60,270,s*81);
      }
      k.blade([[55,266],[46,283],[0,296],[-27,343],[-66,355],[-48,264]],44,17,dark);
      for(let i=0;i<5;i++) k.box(9,11,56,dark,-24-i*3.5,285+i*13,0,.26);
      k.box(42,9,10,dark,99,294,0,-.48);
      k.box(6,4,39,trim,82,304,0);
      k.box(6,18,4,trim,82,295,0);
      const wheel=new T3.TorusGeometry(.021,.0035,7,24);
      wheel.rotateY(1.19);wheel.translate(.082,.304,0);k.put(wheel,rubber);
    }
    // 整支尾翼以單一封閉截面橫向擠出，翼弦方向上下相隔 13。
    k.blade([[-437,224],[-477,221],[-541,340],[-510,340]],104,22,dark);
    k.blade([[-493,344],[-601,353],[-605,352],[-605,341],
      [-601,340],[-493,331],[-489,332],[-489,343]],0,444,paint(foil),0);
    k.blade([[-486,341],[-501,350],[-601,359],[-612,356],[-609,340],
      [-597,326],[-584,323],[-501,325],[-486,330]],225,10,red);
    // 同材質的斷面合併送出，避免每個折邊都各自繪製。
    for(const {mat,positions,indices,normals} of batches.values()) {
      const g=new T3.BufferGeometry();
      g.setAttribute('position',new T3.Float32BufferAttribute(positions,3));
      g.setIndex(indices);
      g.computeVertexNormals();
      normals.forEach(([x,y,z],i)=>{
        if(x*x+y*y+z*z>.5) g.attributes.normal.setXYZ(i,x,y,z);
      });
      k.put(g,mat);
    }
  }
};
