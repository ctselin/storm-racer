/* 飆風四驅：零件資料、賽道、物理。不碰畫面，瀏覽器和 node 共用。
   單位：1 單位 = 一台車長；角度逆時針為正。 */
(function (root) {
  const PARTS = {
    chassis: { name: '底盤', items: [
      { id: 'c1', name: '基本型底盤', price: 0, mass: 70, hold: 8, stab: 2.4, loss: 1.0, note: '什麼都普通，耐撞' },
      { id: 'c2', name: '輕量挖空底盤', price: 900, mass: 56, hold: 7, stab: 2.0, loss: 0.97, note: '輕，但落地比較跳' },
      { id: 'c3', name: '低重心底盤', price: 1800, mass: 66, hold: 15, stab: 2.9, loss: 0.95, note: '貼地，過彎穩' },
      { id: 'c4', name: '雙軸中置底盤', price: 3600, mass: 62, hold: 15, stab: 3.6, loss: 0.9, note: '馬達放中間，前後平衡' }] },
    // guest：私人車庫的車只放性能，名字和外形要有金鑰才讀得到。別人畫面上用 as 那台的外形，兩邊算出的成績才會一樣
    body: { name: '上蓋', items: [
      { id: 'b1', name: '小旋風', num: '07', price: 0, mass: 24, drag: 0.92, hold: 2, stab: 0, vm: 1, fs: 1, note: '入門車殼，各方面平均', paint: '#f6f6f2 #c20e28 #1649a7' },
      { id: 'b2', name: '赤兔', num: '16', price: 700, mass: 17, drag: 0.81, hold: 0, stab: -0.15, vm: 1.035, fs: 0.97, note: '直線快，彎道容易飛', paint: '#c8141f #f6f3ee #f0b428' },
      { id: 'b3', name: '鐵犀牛', num: '50', price: 1400, mass: 32, drag: 0.89, hold: 8, stab: 0.35, vm: 1.01, fs: 1.1, note: '最重，出彎有力，跳台穩', paint: '#4b525e #d9dde6 #f08a24' },
      { id: 'b4', name: '銀燕', num: '24', price: 1900, mass: 17, drag: 0.81, hold: 12, stab: 0.1, vm: 1, fs: 1.02, note: '車身輕，過彎穩', paint: '#d4d9e2 #1c3f8f #2fb3d9' },
      { id: 'b5', name: '黑潮', num: '99', price: 3200, mass: 16, drag: 0.69, hold: 7, stab: 0, vm: 1.07, fs: 0.895, note: '極速最高，但起步慢', paint: '#15171d #1e8fd0 #d9dde6' }],
      guest: [
      { id: 'k2', as: 'b2', mass: 17, drag: 0.81, hold: 0, stab: -0.15, vm: 1.035, fs: 0.97 },
      { id: 'k4', as: 'b2', mass: 17, drag: 0.77, hold: 7, stab: 0.1, vm: 1.035, fs: 1 },
      { id: 'k5', as: 'b5', mass: 16, drag: 0.69, hold: 7, stab: 0, vm: 1.07, fs: 0.895 },
      { id: 'k6', as: 'b4', mass: 20, drag: 0.89, hold: 7, stab: 0, vm: 0.985, fs: 1 },
      { id: 'k7', as: 'b4', mass: 20, drag: 0.84, hold: 11, stab: 0.05, vm: 0.99, fs: 1.01 },
      { id: 'k8', as: 'b4', mass: 19, drag: 0.77, hold: 14, stab: 0.1, vm: 1, fs: 1.02 },
      { id: 'k11', as: 'b4', mass: 18, drag: 0.93, hold: 9, stab: -0.1, vm: 0.965, fs: 1.05 },
      { id: 'k12', as: 'b4', mass: 18, drag: 0.87, hold: 13, stab: 0, vm: 0.97, fs: 1.07 },
      { id: 'k13', as: 'b4', mass: 18, drag: 0.8, hold: 16, stab: 0.2, vm: 0.98, fs: 1.08 },
      { id: 'k9', as: 'b3', mass: 25, drag: 0.87, hold: 5, stab: 0.1, vm: 1.01, fs: 1.04 },
      { id: 'k10', as: 'b3', mass: 20, drag: 0.83, hold: 9, stab: 0.25, vm: 1.01, fs: 1.03 },
      { id: 'k14', as: 'b1', mass: 20, drag: 0.82, hold: 8, stab: 0.2, vm: 1.005, fs: 1.02 },
      { id: 'k15', as: 'b1', mass: 20, drag: 0.78, hold: 9, stab: 0.4, vm: 1.01, fs: 1.02 },
      { id: 'k16', as: 'b3', mass: 23, drag: 0.83, hold: 10, stab: 0.25, vm: 1.01, fs: 1.03 },
      { id: 'k17', as: 'b5', mass: 19, drag: 0.7, hold: 3, stab: -0.15, vm: 1.03, fs: 0.97 },
      { id: 'k3', as: 'b3', mass: 32, drag: 0.89, hold: 8, stab: 0.35, vm: 1.01, fs: 1.1 },
      { id: 'k18', as: 'b5', mass: 20, drag: 0.8, hold: 10, stab: -0.05, vm: 1.01, fs: 1.03 },
      { id: 'k19', as: 'b3', mass: 25, drag: 0.84, hold: 7, stab: 0.75, vm: 1.005, fs: 1.05 },
      { id: 'k20', as: 'b5', mass: 22, drag: 0.78, hold: 11, stab: 0.15, vm: 1.015, fs: 1 },
      { id: 'k21', as: 'b3', mass: 27, drag: 0.9, hold: 8, stab: 0.8, vm: 0.985, fs: 1.11 }] },
    motor: { name: '馬達', items: [
      { id: 'm1', name: '附贈馬達', price: 0, mass: 18, rpm: 14, tq: 14, draw: 0.8, note: '盒子裡那顆' },
      { id: 'm2', name: '扭力馬達', price: 600, mass: 18, rpm: 16, tq: 19, draw: 1.0, note: '爬坡、出彎快' },
      { id: 'm3', name: '高轉馬達', price: 700, mass: 18, rpm: 20, tq: 14.5, draw: 1.1, note: '長直線用' },
      { id: 'm4', name: '均衡改馬達', price: 1700, mass: 18, rpm: 21, tq: 18, draw: 1.25, note: '轉速扭力都有' },
      { id: 'm5', name: '暴力馬達', price: 3400, mass: 19, rpm: 26, tq: 20, draw: 1.7, note: '很快，也很容易飛出去' }] },
    gear: { name: '齒輪', items: [
      { id: 'g1', name: '5.0:1 爬坡齒', price: 0, mass: 3, ratio: 5, note: '加速快，極速低' },
      { id: 'g2', name: '4.2:1 標準齒', price: 250, mass: 3, ratio: 4.2, note: '中庸' },
      { id: 'g3', name: '3.7:1 高速齒', price: 600, mass: 3, ratio: 3.7, note: '要有扭力才推得動' },
      { id: 'g4', name: '3.5:1 超速齒', price: 1000, mass: 2, ratio: 3.5, note: '極速最高，起步慢' }] },
    tire: { name: '輪胎', items: [
      { id: 't1', name: '標準胎', price: 0, mass: 14, dia: 26, hold: 6, stab: 0.4, note: '直徑 26 mm' },
      { id: 't2', name: '海綿胎', price: 450, mass: 9, dia: 26, hold: 11, stab: 0.2, note: '輕又抓地' },
      { id: 't3', name: '大徑胎', price: 800, mass: 15, dia: 31, hold: 5, stab: 0.2, note: '直徑 31 mm，極速高' },
      { id: 't4', name: '低扁硬胎', price: 1300, mass: 10, dia: 24, hold: 10, stab: 1.2, note: '直徑 24 mm，落地不彈' }] },
    roller: { name: '導輪', items: [
      { id: 'r1', name: '塑膠導輪', price: 0, mass: 3, hold: 40, cl: 0.055, note: '附贈' },
      { id: 'r2', name: '膠圈導輪', price: 400, mass: 5, hold: 54, cl: 0.060, note: '咬得住牆，比較慢' },
      { id: 'r3', name: '鋁合金導輪', price: 1200, mass: 8, hold: 58, cl: 0.036, note: '滑順又穩' },
      { id: 'r4', name: '滾珠軸承導輪', price: 2800, mass: 9, hold: 68, cl: 0.022, note: '彎道幾乎不掉速' }] },
    battery: { name: '電池', items: [
      { id: 'e1', name: '碳鋅電池', price: 0, mass: 36, volt: 0.95, cap: 60, note: '輕，後段沒力' },
      { id: 'e2', name: '鹼性電池', price: 300, mass: 46, volt: 1.02, cap: 95, note: '夠跑完全程' },
      { id: 'e3', name: '鎳氫充電電池', price: 1200, mass: 50, volt: 1.07, cap: 150, note: '輸出穩定' }] },
    extra: { name: '配件', items: [
      { id: 'x0', name: '不裝', price: 0, mass: 0, stab: 0, brake: 0, note: '最輕' },
      { id: 'x1', name: '海綿煞車', price: 350, mass: 3, stab: 0.4, brake: 14, note: '上坡自動減速，避免飛車' },
      { id: 'x2', name: '制震錘', price: 900, mass: 14, stab: 2.2, brake: 0, note: '壓住落地彈跳，但是重' },
      { id: 'x3', name: '制震錘＋煞車', price: 1600, mass: 16, stab: 2.4, brake: 9, note: '跳台專用' }] }
  };
  for (const g of PARTS.body.guest) { const b = PARTS.body.items.find(p => p.id === g.as); Object.assign(g, { name: '私人車', num: b.num, price: 0, note: '', paint: b.paint }); }
  /* 特別零件：買不到，只能打魔王賽掉落。一條賽道一個，三顆星，每顆星是一個獨立 id（例 gs1、gs2、gs3）。
     look 是外形和圖示借用的一般零件。零件免費模式不能裝 */
  const RARE = [
    { cat: 'gear', id: 'gs', track: 'shop', look: 'g3', name: '老師傅手磨齒', mass: 2, ratio: 3.7, fs: [1.08, 1.13, 1.18], note: '3.7:1，極速齒卻很有力' },
    { cat: 'tire', id: 'ts', track: 'temple', look: 't2', name: '夜市熔膠胎', mass: 8, dia: 27, hold: [13, 16, 19], stab: [0.6, 0.8, 1], note: '直徑 27 mm，黏在地上' },
    { cat: 'extra', id: 'xs', track: 'school', look: 'x3', name: '體育組避震架', mass: [12, 10, 8], stab: [2.6, 3, 3.4], brake: [8, 7, 6], note: '落地最穩，又比制震錘輕' },
    { cat: 'battery', id: 'es', track: 'river', look: 'e3', name: '河堤高壓電池', mass: [47, 45, 43], volt: [1.085, 1.1, 1.115], cap: [160, 170, 180], note: '電壓最高，跑到最後都有力' },
    { cat: 'roller', id: 'rs', track: 'roof', look: 'r4', name: '頂樓懸浮導輪', mass: 8, hold: [71, 75, 79], cl: [0.018, 0.014, 0.01], note: '過彎像沒有摩擦' },
    { cat: 'motor', id: 'ms', track: 'storm', look: 'm5', name: '颱風眼馬達', mass: 18, rpm: [24.5, 25.5, 26.5], tq: [21, 22, 23], draw: [1.5, 1.45, 1.4], note: '轉速、扭力都最強，又省電' },
    { cat: 'chassis', id: 'cs', track: 'open', look: 'c4', name: '公路裝甲底盤', mass: [63, 61, 59], hold: [17, 19, 21], stab: [4, 4.3, 4.6], loss: [0.885, 0.87, 0.855], note: '很穩，撞車時不容易被撞飛' }];
  for (const c in PARTS) PARTS[c].rare = [];
  for (const r of RARE) for (let n = 1; n <= 3; n++) { const p = { ...r, id: r.id + n, star: n, price: 0 }; for (const k in p) if (Array.isArray(p[k])) p[k] = p[k][n - 1]; PARTS[r.cat].rare.push(p); }
  const rareOf = track => RARE.find(r => r.track === track);
  const lookId = (cat, id) => (find(cat, id) || {}).look || id;
  /* 絕招：每場一次。dur 秒數；fs 推力、vm 極速、cd 風阻、hold 抓地、cl 過彎耗損、g 空中重力都是倍數；stab 是加值。
     turn 只在彎道有效，push 是額外加速度；kick 是每進一個新的彎就加的車速；tail 是最後幾秒收招，只剩抓地和穩定；pop 是上跳台時多給的起跳速度；hop 是平地起飛的速度，前面沒有迴圈、跳台就飛，飛著的時候彎道也能越過；jet 是第一次飛行中的推力；steady 是過彎類：加速不超過過得去的速度，收招時太快會先減速；spin 只影響畫面；warp 是離開跑道飛到別段（far 最遠飛多遠、cap 最多省多少路）；wall 是貼著側牆跑，彎道和起伏都當成平的直線。私人車的名字放在私人檔 */
  const PLAIN = { fs: 1, vm: 1, cd: 1, hold: 1, cl: 1, g: 1, stab: 0, push: 0 };
  const SKILLS = {
    b1: { name: '順風', color: '#7fe3ff', dur: 4, fs: 1.45, vm: 1.12, hold: 1.2, stab: 2, note: '加速又不太會飛，哪裡都能用' },
    b2: { name: '赤焰衝刺', color: '#ff5a2c', dur: 4.2, tail: 1.8, fs: 1.9, vm: 1.18, hold: 1.22, stab: 2, note: '衝得最猛，彎道前別按' },
    b3: { name: '鐵甲衝撞', color: '#ffb02e', dur: 4, fs: 1.55, vm: 1.09, hold: 1.2, stab: 6, note: '落地不晃，適合跳台和出彎' },
    b4: { name: '燕子迴旋', color: '#8fd0ff', dur: 6, tail: 1.5, steady: true, fs: 1.35, vm: 1.08, hold: 1.6, cl: 0.1, stab: 5, note: '過彎幾乎不掉速，也很穩' },
    b5: { name: '破浪', color: '#2fa4ff', dur: 5, tail: 1.2, cd: 0.2, vm: 1.1, fs: 1.15, hold: 1.18, note: '風阻變小，長直線用' },
    k2: { name: '絕招', color: '#4f8cff', dur: 4.2, tail: 1.6, fs: 1.9, vm: 1.18, hold: 1.2, g: 0.6, stab: 8, pop: 4.5, hop: 10, jet: 11, spin: true, note: '旋轉飛起來再爆衝，彎道也能飛過去；跳台前按飛更遠' },
    k6: { name: '絕招', color: '#ff4a55', dur: 5.5, tail: 1.5, steady: true, hold: 1.6, stab: 5, turn: { hold: 1.6, cl: 0, push: 6.5, stab: 5 }, note: '彎道裡越跑越快又不會甩出去，直線沒有效果' },
    k5: { name: '絕招', color: '#35d0ff', dur: 5, tail: 1.6, steady: true, fs: 1.15, hold: 1.5, stab: 6, warp: { far: 40, cap: 24, v: 1.15 }, note: '捲起龍捲風離開跑道，直接飛到另一段落地。看準綠色落點再按，沒近路只會小飛一段；迴圈不能跳過' },
    k9: { name: '絕招', color: '#ffb52e', dur: 5.5, tail: 1.3, steady: true, fs: 1.3, vm: 1.06, hold: 1.5, stab: 6, wall: true, note: '貼著側牆跑，彎道全部變成直線，也不怕跳台。連續彎前按最划算' },
    k4: { name: '絕招', color: '#5f9bff', dur: 6.5, tail: 1.5, steady: true, look: true, fs: 1.15, vm: 1.25, hold: 1.4, stab: 6, rise: { p0: 8, p: 10, max: 26 }, note: '直線越長衝得越快，快到彎道才自動收招。長直線的起點按最好' },
    k7: { name: '絕招', color: '#7dffb0', dur: 9, tail: 1.5, steady: true, look: true, fs: 1.28, vm: 1.04, hold: 1.3, cl: 0.6, stab: 8, guard: true, note: '算好前面的路線，發動中怎麼跑都不會出軌。難跑的路段前按' },
    k8: { name: '絕招', color: '#3fe0a0', dur: 7, tail: 1.5, steady: true, look: true, fs: 1.1, hold: 1.6, stab: 5, cl: 0.2, drift: { v0: 1.2, v: 3.6, max: 4.5 }, note: '甩尾過彎時集氣，出彎一次放出來。彎越長，衝得越猛' },
    k12: { name: '絕招', color: '#ffe14d', dur: 6, tail: 1.4, steady: true, look: true, fs: 1.12, hold: 1.6, stab: 5, cl: 0.3, cut: 1.3, note: '像閃電一樣切過彎道內側，彎道的路程變短。連續彎前按最划算' },
    k13: { name: '絕招', color: '#ff5a3c', dur: 6, tail: 1.4, steady: true, look: true, fs: 1.35, vm: 1.08, hold: 1.4, stab: 6, bite: 4, note: '每超過一台車就再加速一次。緊跟在別人後面時按最好' },
    k10: { name: '絕招', color: '#ff8a3c', dur: 4.6, tail: 1.6, steady: true, look: true, fs: 1.5, vm: 1.1, hold: 1.4, stab: 6, push: 2, down: true, note: '噴射加速，跑得越快抓地越強，彎道也全速通過' },
    k14: { name: '絕招', color: '#8fc4ff', dur: 3.4, tail: 1.4, steady: true, look: true, fs: 1.3, vm: 1.1, hold: 1.4, stab: 6, blast: 11, foe: { kind: 'back', near: 0, far: 18, t: 2 }, note: '往後面開一砲，自己往前衝，後面的車會變慢' },
    k15: { name: '絕招', color: '#5ad8ff', dur: 7, tail: 1.5, steady: true, look: true, fs: 1.15, vm: 1.03, cd: 0.7, hold: 1.3, stab: 13, turn: { fs: 1.1, hold: 1.6, cl: 0.4, stab: 13 }, both: true, glide: 5, note: '車身自動變形：直線破風、彎道抓地、空中滑翔，什麼路都快' },
    k16: { name: '絕招', color: '#b08cff', dur: 5.5, tail: 1.5, steady: true, look: true, fs: 1.4, vm: 1.05, hold: 1.35, stab: 5, foe: { kind: 'trail', t: 0.9 }, note: '一路灑下黑沙，後面的車開進來會打滑變慢' },
    k17: { name: '絕招', color: '#b9f03a', dur: 5, tail: 1.5, steady: true, look: true, fs: 1.5, vm: 1.1, cd: 0.5, hold: 1.3, stab: 6, foe: { kind: 'side', far: 3, t: 2 }, note: '車身兩側捲出風刃，靠近的車都會變慢，自己超車不減速' },
    k3: { name: '絕招', color: '#ffc23c', dur: 4.4, tail: 1.5, steady: true, look: true, fs: 1.35, vm: 1.06, hold: 1.4, stab: 9, slam: { at: 0.55, v: 9 }, foe: { kind: 'quake', far: 11, t: 2.4 }, note: '抬起車頭往下砸，附近的車都會被震慢，自己彈射出去' },
    k18: { name: '絕招', color: '#ff4a6a', dur: 5.5, tail: 1.4, steady: true, look: true, fs: 1.3, vm: 1.08, hold: 1.4, stab: 5, lock: { far: 45, push: 8 }, note: '鎖定前面的車，一路把自己拉過去。前面有車時才最強' },
    k19: { name: '絕招', color: '#58a8ff', dur: 5, tail: 1.6, steady: true, look: true, fs: 2.1, vm: 1.25, hold: 1.4, stab: 9, charge: true, note: '比賽中一直存電，越晚按越強，跑完七成就存滿' },
    k20: { name: '絕招', color: '#ffd23c', dur: 6, tail: 1.5, steady: true, look: true, fs: 1.45, vm: 1.06, hold: 2.2, stab: 12, cl: 0.6, glue: true, note: '影子搭檔和自己合體，牢牢吸住賽道，跳台也不會飛起來' },
    k21: { name: '絕招', color: '#e8a84a', dur: 7, tail: 1.5, steady: true, look: true, fs: 1.28, hold: 1.4, stab: 14, rough: 11, note: '掀起沙暴，上坡、跳台、顛簸路面都不減速，反而加速' },
    k11: { name: '絕招', color: '#ffd12e', dur: 7.5, tail: 1.5, steady: true, fs: 1.1, hold: 1.6, stab: 5, kick: 3.4, note: '每進一個彎就加速，而且抓得很穩，連續彎最強' }
  };
  for (const id in SKILLS) { const k = SKILLS[id]; k.id = id; k.tail = k.tail || 0; k.turn = k.turn ? { ...PLAIN, ...k.turn } : null; for (const n in PLAIN) if (!(n in k)) k[n] = PLAIN[n]; k.after = { ...PLAIN, hold: k.hold, stab: k.stab, cl: k.cl, g: k.g }; }
  for (const p of PARTS.body.items.concat(PARTS.body.guest)) p.sk = SKILLS[p.id] || SKILLS[p.as]; // 還沒有專屬絕招的私人車，先用代用車的
  const find = (cat, id) => PARTS[cat].items.find(p => p.id === id) || (PARTS[cat].guest || []).find(p => p.id === id) || PARTS[cat].rare.find(p => p.id === id);
  const START = { chassis: 'c1', body: 'b1', motor: 'm1', gear: 'g1', tire: 't1', roller: 'r1', battery: 'e1', extra: 'x0' };

  // 手繞馬達：圈數少轉速高、圈數多扭力大；粗線有力但耗電又重
  const WIRES = [
    { name: '細線', tq: 0.88, rpm: 1.02, draw: 0.85, mass: 17, max: 60 },
    { name: '中線', tq: 1.0, rpm: 1.0, draw: 1.0, mass: 18, max: 50 },
    { name: '粗線', tq: 1.14, rpm: 0.97, draw: 1.25, mass: 20, max: 40 }];
  function windMotor(turns, wire, q) { // q 0..1 = 繞線整齊度
    const w = WIRES[wire], f = 0.88 + 0.2 * q;
    return { name: `手繞 ${turns} 圈${w.name}`, mass: w.mass, turns, wire, q,
      rpm: +(21 * Math.pow(35 / turns, 0.75) * w.rpm * f).toFixed(1),
      tq: +(17.5 * Math.pow(turns / 35, 0.6) * w.tq * f).toFixed(1),
      draw: +(1.25 * Math.pow(35 / turns, 0.6) * w.draw).toFixed(2), price: 0, custom: true,
      note: `整齊度 ${Math.round(q * 100)} 分` };
  }

  function spec(build, customs) {
    const p = {};
    for (const c in PARTS) p[c] = find(c, build[c]);
    if (!p.motor) p.motor = (customs || []).find(m => m.id === build.motor) || find('motor', 'm1');
    const mass = Object.values(p).reduce((a, b) => a + b.mass, 0);
    const mf = Math.pow(160 / mass, 0.45);
    return { p, mass,
      vm: p.motor.rpm * p.battery.volt * p.tire.dia / p.gear.ratio * 0.262 * p.body.vm,
      fs: p.motor.tq * p.battery.volt * p.gear.ratio / p.tire.dia * 900 / p.chassis.loss * p.body.fs * (p.gear.fs || 1),
      cd: p.body.drag, roll: 0.8 * mass * p.chassis.loss,
      hold: (p.roller.hold + p.tire.hold + p.chassis.hold + p.body.hold) * mf,
      cl: p.roller.cl, stab: p.chassis.stab + p.tire.stab + p.extra.stab + p.body.stab,
      brake: p.extra.brake, draw: p.motor.draw, cap: p.battery.cap, sk: p.body.sk };
  }
  function topSpeed(sp) {
    let v = 0;
    for (let i = 0; i < 4000; i++) v += (sp.fs * (1 - v / sp.vm) - sp.cd * v * v - sp.roll) / sp.mass * 0.01;
    return v;
  }

  /* 賽段：S 直線、L/R 彎(角度,半徑)、H 跳台(長,高)、T 平台跳台(長,高)、O 360 度迴圈(半徑)、B 顛簸(長)、C 換道橋(長)。
     迴圈繞一圈會往左平移 SHIFT，出口才不會撞到入口。改賽道形狀時把 rev 加一，舊的最佳時間才會作廢。
     長度寫 null 的兩段由程式解出，讓賽道剛好接合。 */
  const TRACKS = [
    { id: 'shop', name: '巷口文具店盃', laps: 3, theme: 'shop', prize: [700, 400, 200],
      desc: '老闆擺在騎樓的橢圓賽道，彎道寬，新手先來這裡。',
      segs: [['S', 24], ['L', 90, 8], ['S', 10], ['L', 90, 8], ['S', null], ['C', 14], ['S', 6], ['L', 90, 8], ['S', null], ['L', 90, 8], ['S', 8]] },
    { id: 'temple', name: '廟埕夜市盃', laps: 3, theme: 'temple', prize: [1000, 600, 300],
      desc: '燈籠底下的 S 彎。左右連續甩，導輪不夠力就飛出去。',
      segs: [['S', 28], ['L', 90, 6], ['S', 5], ['R', 90, 5], ['S', 8], ['L', 90, 6], ['S', null], ['L', 90, 6], ['S', 6], ['L', 45, 6], ['R', 45, 6], ['C', 14], ['S', null], ['L', 90, 6], ['S', 18], ['L', 90, 6], ['S', 6]] },
    { id: 'school', rev: 2, name: '國小操場盃', laps: 3, theme: 'school', prize: [1400, 800, 400],
      desc: '長直線中間有兩連跳龍背，接著就是髮夾彎。極速重要，收不收得住也重要。',
      segs: [['S', 14], ['H', 9, 1], ['H', 9, 1], ['S', 18], ['L', 180, 10], ['S', 16], ['C', 14], ['S', 8], ['R', 180, 5], ['S', null], ['L', 90, 6], ['S', null], ['L', 90, 6], ['S', 22], ['L', 90, 8], ['S', 30], ['L', 90, 8], ['S', 4]], },
    { id: 'river', rev: 2, name: '河堤公園盃', laps: 3, theme: 'river', prize: [1900, 1100, 500],
      desc: '第一個 360 度迴圈。速度不夠會從上面掉下來，後面還有一座跳台。',
      segs: [['S', 26], ['O', 3], ['S', 14], ['L', 90, 7], ['S', 8], ['L', 90, 7], ['S', 6], ['R', 90, 5], ['S', 6], ['L', 90, 6], ['S', null], ['C', 14], ['S', 4], ['L', 90, 7], ['S', 4], ['H', 10, 1.5], ['S', null], ['L', 90, 7], ['S', 4]] },
    { id: 'roof', rev: 2, name: '百貨頂樓盃', laps: 4, theme: 'roof', prize: [2600, 1500, 700],
      desc: '迴圈、左右快甩、顛簸，還要跳上平台再跳下來。純拼極速的車在這裡會哭。',
      segs: [['S', 28], ['O', 3.2], ['S', 10], ['L', 90, 6.5], ['S', 5], ['R', 90, 6.5], ['B', 16], ['L', 90, 6.5], ['S', 6], ['L', 90, 6.5], ['S', 4], ['T', 20, 1.3], ['S', null], ['L', 90, 6.5], ['R', 90, 6.5], ['C', 14], ['S', 4], ['L', 90, 6.5], ['S', null], ['L', 90, 6.5], ['S', 4]] },
    { id: 'storm', rev: 2, name: '颱風夜總冠軍賽', laps: 4, theme: 'storm', prize: [5000, 2500, 1200],
      desc: '全國總決賽。連續兩個 360 度迴圈，再來三連跳龍背和平台跳台，最後是全場最長的直線。',
      segs: [['S', 30], ['O', 3.5], ['S', 7], ['O', 3.5], ['S', 18], ['L', 90, 8], ['S', 8], ['L', 90, 7], ['S', 5], ['R', 180, 6.5], ['B', 18], ['L', 90, 8], ['S', null], ['L', 90, 8], ['S', 6], ['H', 9, 1.1], ['H', 9, 1.1], ['H', 9, 1.1], ['S', 14], ['C', 14], ['S', null], ['L', 90, 8], ['S', 6], ['T', 20, 1.5], ['S', 26], ['L', 90, 8], ['S', 4]] },
    // open = 馬路半寬。不分車道，車子的 slot 就是離中線多遠（左正），可以互撞，出軌不限次數
    { id: 'open', open: 2.6, name: '公路大亂鬥', laps: 3, theme: 'river', prize: [1200, 700, 400],
      desc: '不分車道的寬馬路，六台車混在一起，可以撞來撞去。開絕招可以把人撞飛。被撞飛很快就回來，不會退賽。',
      segs: [['S', 26], ['H', 10, 1.1], ['S', 14], ['L', 90, 10], ['S', 10], ['L', 90, 10], ['S', 10], ['R', 90, 10], ['S', 6], ['L', 90, 10], ['S', null], ['L', 90, 10], ['S', 8], ['B', 12], ['S', null], ['L', 90, 10], ['S', 6]] }
  ];

  /* 接力賽：一條路跑到底，不繞圈。路線用短字串寫：S60 直線、L90/10 左彎 90 度半徑 10、R 右彎、H 跳台、T 平台、O 迴圈、B 顛簸，
     M 是交棒點（不佔長度）；尾巴 ^6 表示這一段爬升 6、^-6 下降 6，~ 表示傾斜彎（外側墊高，抓得住比較快的車）。
     最後 14 是衝線後的緩衝，GOAL 在那之前。左右彎的總角度一樣，內外車道才公平 */
  const route = t => t.trim().split(/\s+/).map(w => { const z = /^(one|dual|split|fork)\{$/.exec(w); if (z || w === '}') return ['Z', z ? z[1] : 'end']; const m = /^([A-Z])([\d.]*)(?:\/([\d.]+))?(?:\^(-?[\d.]+))?(~?)$/.exec(w); if (!m) throw new Error('路線寫錯：' + w); const g = [m[1]]; if (m[2]) g.push(+m[2]); if (m[3]) g.push(+m[3]); g.up = +(m[4] || 0); g.bank = !!m[5]; return g; });
  const RELAYS = [
    { id: 'north', line: true, open: 2.4, name: '黑森林長路接力', laps: 1, theme: 'temple', scene: 'forest', prize: [2000, 3200, 5200],
      legs: ['高速起伏', '長上坡與傾斜髮夾彎', '下坡跳台與超長直線'], desc: '最長的山林路線。第一棒俯衝谷底再一口氣爬上來，第二棒長上坡接傾斜髮夾彎，第三棒下坡連跳，最後是超長直線。',
      segs: route('split{ S44 } S26 L35/18 S10 R55/16 S10 L55/16 S10 R55/16 S10 L20/20 S12 one{ S40^5 } S14 H11/1.1 S36 S46^-6 R60/18^-1 S16 L60/18 S30^-4 L25/34^-3 R25/34^-3 S34^-5 dual{ S30 } S10 S44^7 S34 M'
        + ' S18 L60/12 S12 R60/12 S34^-3 L70/13 S10 R70/13 S20 fork{ S88 } S20 L25/36^2.5 dual{ S46^7 } R25/36^2.5 S12 one{ S44^6 } S22 L190/11~ S26 R190/13 S24^2 R40/14 S12 L40/14 S36 M'
        + ' S20 S36^-5 R45/14^-1 S14^-2 L45/14^-1 S12 one{ S34^-5 } S16 H11/1.2 S26 R60/13 S10 L60/13 S30^-4 S16 T20/1.2 S24 R185/10~ S20 L185/12 S24 fork{ S88^-2 } S24 split{ S40^2 } S100') },
    { id: 'sea', line: true, open: 2.4, name: '海岸山路接力', laps: 1, theme: 'river', scene: 'coast', prize: [1600, 2600, 4200],
      legs: ['海岸長直線', '連續彎上坡', '連續彎下坡'], desc: '第一棒沿著海邊公路拼極速，第二棒連續髮夾彎一路爬上山頂，考驗扭力和電池，第三棒穿過隧道後連續彎下坡，考驗穩定度。',
      segs: route('split{ S44 } S46 L25/30 one{ S40 } R25/30 S60^2 R20/36 S40^-2 L20/36 S20 fork{ S88 } S24 L40/18 S20 R40/18 S34 B14 S40 M'
        + ' S18 L60/14 S24^4 R60/14^1 S30^4 L90/12^1 dual{ S34^5 } R185/10^1 S40^5 L185/12^1 S12 one{ S36^5 } R90/12^1 S26^3 L45/14 S12 R45/14 S34^2 S34 M'
        + ' S18 dual{ S40 } S18 S30^-4 R60/14^-2 S22^-3 L60/14^-2 S26^-4 R90/12^-1 S24^-3 L90/12^-1 S12 one{ S34^-5 } R45/14^-1 S14^-1 L45/14^-1 S26^-4 S16 H11/1.2 S24 T20/1.2 S12 split{ S40 } S100') },
    { id: 'bridge', line: true, open: 2.4, name: '夜城大橋接力', laps: 1, theme: 'roof', scene: 'city', prize: [2400, 3800, 6000],
      legs: ['360 度迴圈與直角彎', '高架道路上下坡', '拱橋與三連跳'], desc: '第一棒從商店街出發，有 360 度迴圈和街角直角彎，第二棒衝上高架道路再俯衝下來，第三棒翻過跨河大橋，三連跳後全速衝線。',
      segs: route('split{ S36 } S20 O2.9 S60 L90/11 S24 R90/11 S12 one{ S36 } S12 R90/10 S22 L90/10 S20 fork{ S88 } S24 O2.9 S60 L30/18 S16 R30/18 S40 M'
        + ' S24 S50^7 R45/18 S20 L45/18 dual{ S60 } L90/13~ S26 R90/13~ S12 one{ S40^4 } S20 R90/12 S22 L90/12 S24 S50^-6 S14 S44^-5 S40 M'
        + ' S30 R40/16 S14 L40/16 S40 S60^7 S34 S60^-7 S24 split{ H10/1.1 H10/1.1 H10/1.1 } S20 dual{ S40 } S60') }
  ];
  const trackOf = id => TRACKS.find(t => t.id === id) || RELAYS.find(t => t.id === id);
  const OUT_WAIT = 3; // 出軌後幾秒回到賽道
  const LW = 1.05, DS = 0.2, SHIFT = 3.9, RAMP = 4; // 車道寬、取樣間距、迴圈平移量、平台斜坡長
  const ease = u => u * u * (3 - 2 * u);
  function buildTrack(def) {
    const segs = def.segs.map(a => Object.assign(a.slice(), { up: a.up, bank: a.bank }));
    const shift = def.line && def.open ? def.open * 2 + 1.4 : SHIFT; // 大路比較寬，迴圈要往旁邊移多一點，出口才不會撞到入口
    const run = fill => { // 走一圈，回傳終點
      let x = 0, y = 0, t = 0, n = 0; const dirs = [];
      for (const g of segs) {
        if (g[0] === 'M' || g[0] === 'Z') continue;
        if (g[0] === 'L' || g[0] === 'R') {
          const s = g[0] === 'L' ? 1 : -1, a = g[1] * Math.PI / 180, r = g[2];
          x += s * r * (Math.sin(t + s * a) - Math.sin(t)); y -= s * r * (Math.cos(t + s * a) - Math.cos(t)); t += s * a;
        } else if (g[0] === 'O') { x -= shift * Math.sin(t); y += shift * Math.cos(t); }
        else {
          let l = g[1]; if (l == null) { l = fill ? fill[n] : 0; n++; dirs.push(t); }
          x += l * Math.cos(t); y += l * Math.sin(t);
        }
      }
      return { x, y, t, dirs };
    };
    const e = run(), [a, b] = e.dirs, det = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b);
    const sol = def.line ? [] : [(-e.x * Math.sin(b) + e.y * Math.cos(b)) / det, (-e.y * Math.cos(a) + e.x * Math.sin(a)) / det];
    let n = 0; for (const g of segs) if (g[1] == null) g[1] = sol[n++];
    const T = { def, sol, x: [], y: [], th: [], k: [], h: [], kind: [], pit: [], loops: [], open: def.open || 0, shift, wait: def.line ? 2.5 : def.open ? 1.8 : OUT_WAIT, cs: 0, ce: 0, end: run(), hills: [], line: !!def.line, marks: [], zones: [] }, rise = []; // rise：接力賽每個取樣點的 [坡度, 傾斜]
    let x = 0, y = 0, t = 0, pos = 0;
    for (const g of segs) {
      if (g[0] === 'M') { T.marks.push(pos); continue; }
      if (g[0] === 'Z') { if (g[1] === 'end') T.zones[T.zones.length - 1].b = pos; else T.zones.push({ kind: g[1], a: pos, b: pos }); continue; }
      const turn = g[0] === 'L' ? 1 : g[0] === 'R' ? -1 : 0;
      const loop = g[0] === 'O', len = turn ? g[1] * Math.PI / 180 * g[2] : loop ? 2 * Math.PI * g[1] : g[1], m = Math.max(1, Math.round(len / DS)), d = len / m, k = turn / (g[2] || 1);
      if (g[0] === 'C') { T.cs = pos; T.ce = pos + len; }
      if (loop) T.loops.push({ s: pos, len, r: g[1], x, y, th: t });
      if (g[0] === 'H' || g[0] === 'T') T.hills.push([pos, pos + len]);
      for (let i = 0; i < m; i++) {
        const u = i / m, ph = loop ? u * 2 * Math.PI : 0, f = loop ? g[1] * Math.sin(ph) : 0, o = loop ? shift * ease(u) : 0;
        T.x.push(x + f * Math.cos(t) - o * Math.sin(t)); T.y.push(y + f * Math.sin(t) + o * Math.cos(t)); T.pit.push(ph); T.th.push(t); T.k.push(turn ? k : 0); T.kind.push(g[0]);
        T.h.push(loop ? g[1] * (1 - Math.cos(ph)) : g[0] === 'T' ? g[2] * ease(Math.min(1, u * len / RAMP, (1 - u) * len / RAMP)) : g[0] === 'H' ? g[2] / 2 * (1 - Math.cos(u * 2 * Math.PI)) : g[0] === 'B' ? 0.1 * (1 - Math.cos(u * 2 * Math.PI * Math.round(len / 4))) : 0);
        (T.s = T.s || []).push(pos + u * len); if (T.line) rise.push([(g.up || 0) / len, g.bank ? -turn * 0.42 : 0]);
        if (loop) continue; const tm = t + (turn ? k : 0) * d / 2; x += d * Math.cos(tm); y += d * Math.sin(tm); t += (turn ? k : 0) * d;
      }
      if (loop) { x -= shift * Math.sin(t); y += shift * Math.cos(t); }
      pos += len;
    }
    T.len = pos; T.n = T.x.length; T.goal = T.line ? pos - 14 : pos; if (T.line) { T.cs = pos; T.ce = pos + 1; } // 沒有換道橋
    if (T.line) relief(T, rise);
    T.idx = new Int32Array(Math.ceil(pos / 0.1) + 1); // s → 取樣索引
    for (let i = 0, j = 0; i < T.idx.length; i++) { while (j < T.n - 1 && T.s[j + 1] <= i * 0.1 + 1e-9) j++; T.idx[i] = j; }
    return T;
  }
  // 長坡：坡度和傾斜先抹平再累加成高度，起伏才會圓順。T.e 高度（不含跳台）、T.g 坡度、T.bank 左右傾斜（正的表示左邊高）
  function relief(T, rise) {
    const n = T.n, smooth = (a, w) => { const p = [0]; for (let i = 0; i < n; i++) p.push(p[i] + a[i]); return a.map((_, i) => { const r = Math.min(w, i, n - 1 - i); return (p[i + r + 1] - p[i - r]) / (2 * r + 1); }); };
    const w = Math.round(5 / DS); T.g = smooth(smooth(rise.map(r => r[0]), w), w); T.bank = smooth(smooth(rise.map(r => r[1]), w >> 1), w >> 1);
    const e = [0]; for (let i = 1; i < n; i++) e.push(T.kind[i - 1] === 'O' ? e[i - 1] : e[i - 1] + T.g[i - 1] * (T.s[i] - T.s[i - 1])); const low = Math.min(...e); T.e = e.map(v => v - low); for (let i = 0; i < n; i++) T.h[i] += T.e[i];
    for (const l of T.loops) { l.h = T.e[T.s.findIndex(s => s >= l.s)]; }
  }
  const tilt = (T, s) => { T = T.raw || T; if (!T.bank) return 0; const [i, j, f] = locate(T, s); return T.bank[i] + (T.bank[j] - T.bank[i]) * f; };
  function locate(T, s) {
    s = T.line ? Math.max(0, Math.min(T.len - 1e-6, s)) : ((s % T.len) + T.len) % T.len;
    let i = T.idx[Math.floor(s * 10)]; while (i < T.n - 1 && T.s[i + 1] <= s) i++;
    if (T.line && i === T.n - 1) return [i, i, 0, s];
    const j = (i + 1) % T.n, e = j ? T.s[j] : T.len;
    return [i, j, (s - T.s[i]) / (e - T.s[i]), s];
  }
  // slot = 這圈起跑時的車道（0 左、1 中、2 右）；過橋後 0→1→2→0
  /* 接力賽的分合軌道（T.zones）。寬道以外有四種：split 隔板分成三條、dual 左邊兩線合在一起而右邊一條獨走、
     one 縮成一條線不能超車、fork 路真的分開成三條：左飛橋抄最多路但要爬坡，中間直通，右斜彎是近路但太快會飛出去。
     slot 往左為正，三條線的中心是 LANE、0、-LANE */
  const HALF = 0.45; // 車身半寬（含導輪）
  const LANE = 1.6, THIN = 0.85, FORK = { out: 7, up: 2.2, ramp: 0.32, cut: [1.055, 1.03, 1.07] }, NONE = { o: 0, h: 0, g: 0, k: 0, m: 1, t: 0 }, MID = { ...NONE, m: FORK.cut[1] }; // cut 依序是右、中、左
  const zoneAt = (T, s) => { for (const z of T.zones) if (s >= z.a && s < z.b) return z; return null; };
  const laneOf = slot => Math.max(-1, Math.min(1, Math.round(slot / LANE)));
  // 路面半寬：單線前後慢慢收窄、放寬
  function half(T, s) { let w = T.open; for (const z of T.zones) if (z.kind === 'one') w = Math.min(w, T.open - (T.open - THIN) * ease(Math.max(0, Math.min(1, (s - z.a + 12) / 12, (z.b + 10 - s) / 10)))); return w; }
  // 三岔路這一條離中線多遠 o、多高 h、坡度 g、彎度 k、抄近路的倍數 m、車頭偏幾度 t
  function branch(T, lane, s) {
    const z = T.zones.length ? zoneAt(T, s) : null; if (!z || z.kind !== 'fork') return NONE; if (!lane) return MID; const L = (z.b - z.a) * FORK.ramp, back = s - z.a > (z.b - z.a) / 2, x = Math.min(1, (back ? z.b - s : s - z.a) / L), e = back ? -1 : 1;
    const p = ease(x), d = x < 1 ? 6 * x * (1 - x) / L * e : 0, dd = x < 1 ? 6 * (1 - 2 * x) / (L * L) : 0, o = lane * FORK.out;
    return { o: o * p, h: lane > 0 ? FORK.up * p : 0, g: lane > 0 ? FORK.up * d : 0, k: lane < 0 ? o * dd : 0, m: FORK.cut[lane + 1], t: Math.atan(o * d) };
  }
  // 車子現在能左右移動的範圍
  function limits(T, s, slot) {
    const z = zoneAt(T, s), e = LANE / 2 - HALF, w = half(T, s) - HALF; if (!z || z.kind === 'one') return [-w, w];
    if (z.kind === 'dual') return slot > -LANE / 2 ? [HALF - LANE / 2, w] : [-LANE - e, -LANE + e]; const m = laneOf(slot) * LANE; return [m - e, m + e];
  }
  const tight = (T, c) => { const z = zoneAt(T, c.s); return z && (z.kind === 'split' || z.kind === 'fork' || z.kind === 'dual' && c.slot < -LANE / 2) || half(T, c.s) < 1.9; };
  // 兩台車之間有沒有隔板；有的話碰不到，絕招也打不到
  function walled(T, a, b) { if (!T.zones.length) return false; const split = s => { const z = zoneAt(T, s); return z && z.kind !== 'one' ? z : null; }, z = split(a.s) || split(b.s); if (!z) return false; return z.kind === 'dual' ? a.slot > -LANE / 2 !== b.slot > -LANE / 2 : laneOf(a.slot) !== laneOf(b.slot); }
  function offset(T, slot, s, lane) {
    if (T.open) return T.zones.length ? slot + branch(T, lane === undefined ? laneOf(slot) : lane, s).o : slot;
    const a = (1 - slot) * LW, b = (1 - (slot + 1) % 3) * LW;
    if (s <= T.cs) return a; if (s >= T.ce) return b;
    return a + (b - a) * ease((s - T.cs) / (T.ce - T.cs));
  }
  const loopAt = (T, s) => T.loops.find(l => s >= l.s && s < l.s + l.len);
  const lift = (T, slot, s, lane) => T.bank ? tilt(T, s) * offset(T, slot, s, lane) + (T.zones.length ? branch(T, lane === undefined ? laneOf(slot) : lane, s).h : 0) : !T.open && slot === 2 && s > T.cs && s < T.ce ? 0.45 * (1 - Math.cos((s - T.cs) / (T.ce - T.cs) * 2 * Math.PI)) : 0;
  function ground(T, slot, s) {
    const [i, j, f, q] = locate(T, s); return T.h[i] + (T.h[j] - T.h[i]) * f + lift(T, slot, q);
  }
  // lane 可以另外指定走哪一條岔路（鏡頭用），不給就看 slot
  function pose(T, slot, s, lane) {
    const [i, j, f, q] = locate(T, s), o = offset(T, slot, q, lane);
    let dt = T.th[j] - T.th[i]; while (dt > Math.PI) dt -= 2 * Math.PI; while (dt < -Math.PI) dt += 2 * Math.PI;
    const th = T.th[i] + dt * f, x = T.x[i] + (T.x[j] - T.x[i]) * f, y = T.y[i] + (T.y[j] - T.y[i]) * f;
    const l = loopAt(T, q); // 迴圈直接用圓算，不用取樣內插；bx、by 是正下方地面上的位置，給鏡頭用
    if (l) {
      const u = (q - l.s) / l.len, ph = u * 2 * Math.PI, c = Math.cos(l.th), n = Math.sin(l.th), w = T.shift * ease(u) + o, bx = l.x - n * w, by = l.y + c * w, f = l.r * Math.sin(ph);
      return { x: bx + c * f, y: by + n * f, bx, by, th: l.th, h: (l.h || 0) + l.r * (1 - Math.cos(ph)), pit: ph, loop: l, k: 0, kind: 'O' };
    }
    const turn = T.zones.length ? branch(T, lane === undefined ? laneOf(slot) : lane, q).t : 0;
    return { x: x - Math.sin(th) * o, y: y + Math.cos(th) * o, th: th + turn, pit: 0, h: T.h[i] + (T.h[j] - T.h[i]) * f + lift(T, slot, q, lane), k: T.k[i], kind: T.kind[i] };
  }
  // 給場景用的賽道：迴圈那段沉到地下，另外由 LOOP 畫。前後各補一點，路面才會在入口和出口整齊切斷
  function flatTrack(T) {
    if (!T.loops.length && !T.line) return T; const F = Object.create(T), keys = ['x', 'y', 'th', 'k', 'h', 'kind', 's', 'pit', ...(T.line ? ['e', 'g', 'bank'] : [])]; for (const k of keys) F[k] = [];
    const put = (i, o) => { for (const k of keys) F[k].push(o && k in o ? o[k] : T[k][i]); };
    if (T.line) put(0, { h: -9 }); // 頭尾不相接：第一格當斷點，場景畫路面時就不會把終點連回起點
    for (let i = 0; i < T.n; i++) {
      const O = T.kind[i] === 'O', first = O && T.kind[i - 1] !== 'O', after = !O && i && T.kind[i - 1] === 'O';
      if (first) { put(i); put(i); } if (after) { put(i, { h: -9 }); put(i); }
      put(i, O ? { h: -9 } : null);
    }
    F.n = F.x.length; F.raw = T; return F; // raw：要查位置時用原本的取樣
  }
  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  const G = 45, MAX_OUT = 3;
  /* 長坡（只有接力賽有）：上坡拼扭力、耗電變快；下坡會越衝越快，太快又不穩的車會開始晃。
     pull 坡度的拉力、use 爬坡多耗的電、drain 接力賽整體耗電、shaky 每一分穩定度能撐住的下坡速度、bank 傾斜彎多抓多少 */
  const HILL = { hold: 0.52, pull: 0.55, use: 9, drain: 1.6, base: 2.3, shaky: 0.2, rate: 0.55, grip: 0.8, drag: 0.35 };
  const shaky = (c, g) => g < -0.04 ? Math.max(0, c.v * -g - HILL.base - HILL.shaky * c.sp.stab) : 0;
  function mkCar(sp, slot, rand, skill) {
    return { sp, slot, s: 0, lap: 0, v: 0, y: 0, vy: 0, air: false, w: 0, bat: 1, pole: 1, outs: 0, wait: 0, t: 0, done: false, dnf: false,
      laps: [], lapT: 0, log: [], top: 0, sk: 0, skUsed: 0, skN: 0, skK: 0, slow: 0, aid: 0, u: 0, st: 0, // u 橫向速度、st 推車方向（1 左、-1 右），只有開放賽道用
      skill: skill || 1, form: 0.988 + rand() * 0.024 };
  }
  // 絕招現在的效果；沒在用就是 PLAIN，數值完全不變
  const MAIN = c => c.sk > 0 && c.sk > c.sp.sk.tail;
  // 地形、存電量會影響效果的絕招，在這裡換算成當下的倍數
  function liveFx(T, c, k, i) {
    const e = c.sp.sk, fx = fxOf(c, k); if (!MAIN(c)) return fx;
    if (e.charge) return { ...fx, fs: 1 + (e.fs - 1) * c.skK, vm: 1 + (e.vm - 1) * c.skK };
    if (e.rise) return { ...fx, push: k || !c.skN ? 0 : Math.min(e.rise.max, e.rise.p0 + e.rise.p * c.skK) };
    if (e.glide && c.air) return { ...fx, push: e.glide, g: 0.85 };
    if (e.rough && 'HTB'.includes(T.kind[i])) return { ...fx, push: e.rough };
    if (e.lock && c.skK > 0) return { ...fx, push: e.lock.push };
    return fx;
  }
  // 前面的彎道和迴圈撐得住多快，提早煞車才來得及。f 是抓地用到幾倍
  function ahead(T, c, q, o, f) {
    const sp = c.sp; let lim = 1e9; for (let d = 1; d <= 40; d += 1.5) { const z = locate(T, q + d)[0], k = T.k[z]; if (k) lim = Math.min(lim, Math.sqrt(Math.pow(cornerV(sp, k, 1 - k * o, f), 2) + 26 * d)); if (T.kind[z] === 'O') { const l = loopAt(T, (q + d) % T.len); if (l) lim = Math.min(lim, Math.sqrt(0.9 * l.r * (150 + 32 * sp.stab) + 26 * d)); } }
    return lim;
  }
  // 絕招發動後的一次性動作，以及跟著時間走的計數
  function tickSkill(T, c, dt, k, q) {
    const e = c.sp.sk; if (!MAIN(c)) return;
    if (e.blast && !c.skN) { c.skN = 1; c.v += e.blast; }
    if (e.charge && !c.skN) { c.skN = 1; c.skK = 0.35 + 0.65 * Math.min(1, legU(T, c) / 0.7); }
    if (e.foe && e.foe.kind === 'trail' && !c.skN) { c.skN = 1; c.skK = progress(T, c); }
    if (e.slam && !c.skN && e.dur - c.sk >= e.slam.at) { c.skN = 1; c.v += e.slam.v; }
    if (e.rise) { if (k) { if (c.skN) c.sk = e.tail; else c.sk += dt; } else { c.skN = 1; c.skK += dt; } } // 彎道裡按的，出彎才開始
    if (e.drift) { if (k) { c.skK = Math.min(2, c.skK + dt); } else if (c.skK > 0) { c.v += Math.min(e.drift.max, e.drift.v0 + e.drift.v * c.skK); c.skK = 0; c.skN++; } }
  }
  // 被別人的絕招干擾：只會變慢。迴圈前面不減速，不然會從上面掉下來
  const slowed = (T, c, q) => c.slow > 0 && !T.loops.some(l => (l.s + l.len - q + T.len) % T.len < l.len + 45);
  // 車 c 有沒有被車 a 的絕招影響到；回傳要變慢幾秒
  function hurtBy(T, c, a) {
    const e = a.sp.sk, f = e && e.foe; if (!f || !MAIN(a) || c.guard > 0 || walled(T, a, c) || a.wait > 0 || a.done || c.done || c.wait > 0 || c.sk > 0 || c.t < 1) return 0;
    const d = progress(T, a) - progress(T, c); // 正的表示 a 在前面
    if (T.line && (f.kind === 'back' || f.kind === 'trail') && Math.abs(a.slot - c.slot) > 1.3) return 0; // 接力的大路：閃到旁邊就打不到
    if (f.kind === 'back') return d > f.near && d < f.far ? f.t : 0;
    if (f.kind === 'trail') return a.skN && d > 1 && progress(T, c) >= a.skK ? f.t : 0;
    if (f.kind === 'side') return Math.abs(d) < f.far ? f.t : 0;
    return a.skN && Math.abs(d) < f.far ? f.t : 0;
  }
  const fxOf = (c, k) => { const e = c.sp.sk; return !(c.sk > 0) || !e ? PLAIN : c.sk <= e.tail ? e.after : e.turn ? (k ? e.turn : e.both ? e : e.after) : e; };
  const cornerV = (sp, k, den, f) => Math.sqrt(f * sp.hold * den / Math.abs(k)); // 抓地用到 f 倍時的車速
  const canSkill = c => !!c.sp.sk && !c.skUsed && !c.done && !(c.wait > 0) && !(c.hold > 0) && c.t > 0;
  function useSkill(c) { if (!canSkill(c)) return false; c.sk = c.sp.sk.dur; c.skUsed = 1; c.skN = 0; c.skK = 0; c.slow = 0; return true; }
  /* 飛越絕招。航線只由起飛點 s0 和車道決定，連線時兩邊算出來才會一樣。
     在前面的路段找省最多路的落點：要是平的直線，不能跳過迴圈，也不能越過終點線。回傳 { s0, s1, len 直線距離, save 省多少路, top 最高點, a, b } */
  const flat = (T, s) => T.kind[locate(T, s)[0]] === 'S';
  function warpPlan(T, sk, slot, s0) {
    if (loopAt(T, s0) || T.zones.length && (zoneAt(T, s0) || {}).kind === 'fork') return null; const a = pose(T, slot, s0); let best = null;
    for (let s1 = s0 + 8; s1 < T.goal - 1 && s1 - s0 < T.len * 0.6; s1++) {
      if (T.marks.some(m => m > s0 && m < s1 + 3)) break; // 不能飛過交棒點
      if (T.loops.some(l => l.s + l.len > s0 && l.s < s1 + 2)) break; if (!flat(T, s1) || !flat(T, s1 + 3)) continue; if (T.zones.length && (zoneAt(T, s1) || half(T, s1) < T.open)) continue; // 不落在隔板、岔路或收窄的地方
     
      const b = pose(T, slot, s1), len = Math.hypot(b.x - a.x, b.y - a.y), save = s1 - s0 - len; if (len < 6 || len > sk.warp.far || save > sk.warp.cap) continue;
      const score = save + len * 0.02; if (!best || score > best.score) best = { s0, s1, len, save, score, a, b };
    }
    if (!best) return null; const { b } = best, n = best.len; best.top = 2.4 + n * 0.08;
    for (const l of T.loops) { const u = Math.max(0, Math.min(1, ((l.x - a.x) * (b.x - a.x) + (l.y - a.y) * (b.y - a.y)) / n / n)); if (Math.hypot(a.x + (b.x - a.x) * u - l.x, a.y + (b.y - a.y) * u - l.y) < l.r + 5) best.top = Math.max(best.top, l.r * 2 + 3); } // 旁邊有迴圈就飛高一點
    return best;
  }
  const planOf = (T, c) => { const p = c.plan; return p && p.s0 === c.skK && p.slot === c.slot ? p : c.plan = { ...warpPlan(T, c.sp.sk, c.slot, c.skK), slot: c.slot }; };
  const flying = c => !!(c.sp.sk && c.sp.sk.warp && c.skN === 1 && c.sk > 0);
  const walling = c => !!(c.sp.sk && c.sp.sk.wall && c.sk > c.sp.sk.tail && !(c.wait > 0));
  // 飛行中在哪裡、朝哪個方向。u 是飛了多少（0 到 1）
  function flyPose(T, c) {
    const p = planOf(T, c); if (!p.b) return null; const u = Math.max(0, Math.min(1, (c.s - p.s0) / (p.s1 - p.s0))), near = (x, y) => { let d = y - x; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
    const dir = Math.atan2(p.b.y - p.a.y, p.b.x - p.a.x), th = u < 0.5 ? p.a.th + near(p.a.th, dir) * ease(Math.min(1, u / 0.25)) : p.b.th + near(p.b.th, dir) * ease(Math.min(1, (1 - u) / 0.25));
    return { u, x: p.a.x + (p.b.x - p.a.x) * u, y: p.a.y + (p.b.y - p.a.y) * u, th, dir, h: p.a.h + (p.b.h - p.a.h) * u + p.top * Math.sin(Math.PI * u), plan: p };
  }
  // 側牆要貼哪一邊（1 左、-1 右）：彎道的外側。直線上看前面 14 以內的彎，沒有就看剛過的彎
  function wallSide(T, s) { for (let d = 0; d < 14; d += 1) { const k = T.k[locate(T, s + d)[0]]; if (k) return -Math.sign(k); } for (let d = 0; d < 60; d += 2) { const k = T.k[locate(T, s - d)[0]]; if (k) return -Math.sign(k); } return 1; }
  function stepFly(T, c, dt) {
    const p = planOf(T, c); if (!p.b) { c.skN = 2; c.air = false; return null; } c.s += c.v * c.sp.sk.warp.v * dt * (p.s1 - p.s0) / p.len; c.sk = Math.max(c.sk, c.sp.sk.tail + 0.01); c.w = 0; c.load = 0; c.vy = 0; c.u = 0; c.holding = false;
    c.bat = Math.max(0, c.bat - c.sp.draw * dt / c.sp.cap); c.top = Math.max(c.top, c.v); if (c.s < p.s1) { c.air = true; c.y = flyPose(T, c).h; return null; }
    c.s = p.s1; c.y = ground(T, c.slot, c.s); c.air = false; c.skN = 2; c.sk = c.sp.sk.tail; c.hit = 5; c.boom = 0.35; return 'land';
  }
  // 360 度迴圈：太慢會從上面掉下來，太快會壓不住晃出去；掉下來就從迴圈後面再出發
  function stepLoop(T, c, dt, pole, lp, q) {
    const sp = c.sp, ph = (q - lp.s) / lp.len * 2 * Math.PI, holding = pole && c.pole > 0; if (holding) c.pole = Math.max(0, c.pole - dt / 4); c.holding = holding;
    const volt = 0.8 + 0.2 * Math.sqrt(c.bat), f = c.form * c.skill, e = sp.sk, safe = e && c.sk > 0 && (e.guard || e.glue); if (c.aid) { c.v = Math.max(c.v, Math.sqrt(G * lp.r) * 1.08); } // 被干擾過的車，保證過得了下一組迴圈
    if (safe) c.v = Math.max(Math.sqrt(G * lp.r) * 1.08, Math.min(c.v, Math.sqrt(0.95 * lp.r * (150 + 32 * sp.stab)))); const cen = c.v * c.v / lp.r, fx = liveFx(T, c, 0, 0);
    c.bat = Math.max(0, c.bat - sp.draw * dt / sp.cap);
    c.load = cen / ((150 + 32 * (sp.stab + fx.stab)) * (holding ? 1.35 : 1));
    if (c.air && c.y - ground(T, c.slot, q) > 0.35) { c.w = 1; c.why = 'fly'; }
    else if (cen + G * Math.cos(ph) < 0 || (c.v < 2 && ph > 0.8)) { c.w = 1; c.why = 'loopslow'; }
    else if (c.load > 1) { c.w += (c.load - 1) * dt * 5; c.why = 'loopfast'; } else c.w = Math.max(0, c.w - dt * 1.1);
    if (c.w >= 1) return out(T, c, q);
    const a = (sp.fs * fx.fs * f * volt * (1 - c.v / (sp.vm * fx.vm * volt * f)) - sp.roll - sp.cd * fx.cd * c.v * c.v) / sp.mass - G * 0.35 * Math.sin(ph) - (holding ? 5 : 0);
    c.v = Math.max(0.3, c.v + a * dt); c.top = Math.max(c.top, c.v); c.s = q + c.v * dt; c.air = false; c.vy = 0; c.y = ground(T, c.slot, c.s); if (c.aid && c.s >= lp.s + lp.len && !T.loops.some(l => l.s > lp.s && l.s < c.s + 45)) c.aid = 0; return null;
  }
  function out(T, c, q) {
    c.outs++; c.log.push({ lap: c.lap + (c.leg || 0) + 1, why: c.why, v: c.v, s: q }); c.outV = c.v; c.v = 0; c.sk = 0; c.w = 0; c.air = false; c.wait = T.wait; c.y = ground(T, c.slot, q);
    if (!T.open && !T.line && c.outs >= MAX_OUT) { c.done = true; c.dnf = true; }
    return 'out';
  }
  function step(T, c, dt, pole) {
    if (c.done) return null;
    c.t += dt; c.lapT += dt; if (c.slow > 0) c.slow = Math.max(0, c.slow - dt);
    if (c.hold > 0) { c.hold -= dt; return null; }
    if (c.wait > 0) { c.wait -= dt; if (c.wait <= 0) { const l = loopAt(T, c.s); if (l) c.s = l.s + l.len + 0.3; c.w = 0; c.y = ground(T, c.slot, c.s); c.vy = 0; c.air = false; if (T.open) { c.v = 9; c.u = 0; if (!T.zones.length || !zoneAt(T, c.s)) c.slot *= 0.4; } return 'back'; } return null; }
    if (c.sk > 0) c.sk = Math.max(0, c.sk - dt);
    if (c.sk > c.sp.sk.tail && c.sp.sk.warp && !c.skN && !c.air && !loopAt(T, c.s) && warpPlan(T, c.sp.sk, c.slot, c.s)) { c.skK = c.s; c.skN = 1; c.v = Math.max(c.v, 10); c.boom = 0.35; }
    if (flying(c)) return stepFly(T, c, dt);
    const wall = walling(c), sp = c.sp, [i, , , q] = locate(T, c.s), way = T.zones.length ? branch(T, laneOf(c.slot), q) : NONE, k = wall ? 0 : T.k[i] + way.k, o = offset(T, c.slot, q), den = way.k ? 1 : 1 - k * o, lp = loopAt(T, q); if (c.sk > 0) tickSkill(T, c, dt, k, q);
    if (lp) return stepLoop(T, c, dt, pole, lp, q);
    const fx = liveFx(T, c, k, i), es = sp.sk || {}, main = MAIN(c), glue = main && !!es.glue; let brake = false;
    const e = 0.05, slope = (ground(T, c.slot, q + e) - ground(T, c.slot, q - e)) / (2 * e);
    const g0 = T.g ? T.g[i] + way.g : 0; let ev = null;
    const holding = pole && c.pole > 0; if (holding) c.pole = Math.max(0, c.pole - dt / 4); c.holding = holding;
    let a = -sp.cd * fx.cd * c.v * c.v / sp.mass + fx.push + (c.tow || 0);
    if (c.sk > sp.sk.tail && sp.sk.kick) { if (k && k !== c.skK) { c.skN++; c.v += Math.min(sp.sk.kick, Math.max(0, cornerV(sp, k, den, 1.2) - c.v)); } c.skK = k; }
    if (c.sk > 0 && sp.sk.steady && !wall) { // 過彎類絕招：發動中不超過抓地上限，收招時連前面的彎也先減好速
      const late = c.sk <= sp.sk.tail, most = late ? 0.95 : es.down ? 1e9 : es.glue ? 1.9 : 1.25; let lim = k ? cornerV(sp, k, den, most) : 1e9;
      if (es.look) { lim = Math.min(lim, ahead(T, c, q, o, most)); if (c.v > lim) { brake = true; if (es.rise && main && c.skN && c.skK > 0.3) c.sk = es.tail; } }
      else if (late) for (let d = 1; d <= 9; d += 2) { const z = locate(T, q + d)[0]; if (T.k[z]) lim = Math.min(lim, cornerV(sp, T.k[z], 1 - T.k[z] * o, 0.95) + d * 0.5); }
      if (c.v > lim) { if (!brake) a -= 16; if (late && k && c.sk < 0.05) c.sk = 0.05; }
    }
    if (!c.air) {
      const volt = 0.8 + 0.2 * Math.sqrt(c.bat), f = c.form * c.skill;
      a += sp.fs * fx.fs * f * volt * (1 - c.v / (sp.vm * fx.vm * volt * f)) / sp.mass - sp.roll / sp.mass - G * 0.35 * (slope - g0) - G * HILL.pull * g0;
      if (g0 < -0.06 && !wall) a -= sp.brake * HILL.drag; // 煞車板在下坡也會磨到一點
      if (slope - g0 > 0.08 && !wall && !glue && !(main && es.rough)) a -= sp.brake; if (main && es.rough && slope > 0) a += G * 0.35 * slope;
      if (holding) a -= 5;
    }
    c.bat = Math.max(0, c.bat - sp.draw * (T.line ? HILL.drain * Math.max(0.5, 1 + HILL.use * g0) : 1) * dt / sp.cap);
    const lat = c.v * c.v * Math.abs(k) / den, hold = sp.hold * (T.line ? HILL.hold : 1) * fx.hold * (holding ? 1.35 : 1) + (main && es.down ? lat * 0.9 : 0) + (T.bank ? sp.hold * HILL.grip * Math.min(1, Math.abs(T.bank[i]) / 0.42) : 0), gap = c.y - ground(T, c.slot, q);
    c.load = lat / hold;
    const fly = c.sk > 0 && c.air && (sp.sk.hop || es.glide || es.rough); // 絕招飛行中，不受彎道影響
    if (fly && sp.sk.hop && c.skN === 1) a += sp.sk.jet;
    if (k && !fly) {
      if (gap > 0.35) { c.w = 1; c.why = 'fly'; }
      else { a -= lat * sp.cl * fx.cl; if (lat > hold) { c.w += (lat / hold - 1) * dt * 5; c.why = 'corner'; } }
    }
    const sway = T.g && !wall && !glue && !c.air ? shaky(c, g0) * (holding ? 0.4 : 1) : 0; if (sway > 0) { c.w += sway * HILL.rate * dt; if (!(lat > hold)) c.why = 'downhill'; }
    if (brake) a = Math.min(a, -13);
    if (slowed(T, c, q)) { c.aid = T.loops.length ? 1 : 0; if (c.v > 11) a = Math.min(a, 0) - 7; }
    if (fly || !(lat > hold) && !(sway > 0)) c.w = Math.max(0, c.w - dt * 1.1);
    c.v = Math.max(0.3, c.v + a * dt); c.top = Math.max(c.top, c.v);
    let hop = 0; if (c.sk > 0 && sp.sk.hop && !c.skN && !c.air && clear(T, c.s, c.v * 0.85 + 3)) { hop = sp.sk.hop; c.skN = 1; }
    const vy0 = hop || (c.air ? c.vy : c.v * slope + (c.sk > 0 && sp.sk.pop && slope > 0.15 && (T.kind[i] === 'H' || T.kind[i] === 'T') ? sp.sk.pop : 0));
    let ns = q + c.v * dt * way.m / den * (main && es.cut && k ? es.cut : 1);
    const g1 = ground(T, c.slot, ns);
    c.vy = vy0 - G * fx.g * dt; const y1 = c.y + c.vy * dt;
    if (wall || glue) { c.y = g1; c.vy = 0; c.air = false; c.w = 0; } // 貼牆：不會彈起來
    else if (y1 > g1 + (c.air ? 0 : 0.004)) { c.y = y1; c.air = true; }
    else {
      if (c.air) {
        const e2 = 0.05, sl = (ground(T, c.slot, ns + e2) - ground(T, c.slot, ns - e2)) / (2 * e2), hit = c.v * sl - c.vy;
        if (hit > 1.5) {
          ev = 'land'; c.hit = hit; c.v *= 1 - Math.min(0.12, hit * 0.008);
          const over = hit - (sp.stab + fx.stab) * (holding ? 1.35 : 1) - 2.5;
          if (over > 0) { c.w += over * 0.16; c.why = 'jump'; }
        }
      }
      c.air = false; c.y = g1; if (sp.sk.hop && c.skN === 1) c.skN = 2;
    }
    if (T.open && wall) { c.u = 0; const [lo, hi] = limits(T, ns, c.slot), n = c.slot + ((wallSide(T, ns) > 0 ? hi : lo) - c.slot) * Math.min(1, dt * 5), m = Math.max(lo, Math.min(hi, n)); c.slot = n + Math.max(-10 * dt, Math.min(10 * dt, m - n)); } // 開放賽道真的靠到護欄邊
    else if (T.open) drift(T, c, dt, k, lat, hold);
    if (c.sk > 0 && es.guard) c.w = Math.min(c.w, 0.5);
    if (c.w >= 1) return out(T, c, q);
    if (ns >= T.goal) {
      ns = T.line ? T.goal : ns - T.len; c.lap++; if (!T.open && !T.line) c.slot = (c.slot + 1) % 3; c.laps.push(c.lapT); c.lapT = 0; ev = 'lap';
      if (c.lap >= T.def.laps) { c.done = true; c.time = c.t; ev = 'finish'; }
    }
    c.s = ns; return ev;
  }
  // ---- 開放賽道：橫向移動、碰撞、電腦怎麼推車 ----
  const RAIL = 4, LONG = 1.15, WIDE = 0.86, HIT = 2; // 車身半寬（含導輪）、碰撞用的長與寬
  function drift(T, c, dt, k, lat, hold) {
    const grip = c.air ? 0.15 : 1;
    let a = c.st * 17 * grip + Math.sin(c.t * (0.5 + c.form % 0.01 * 40) + c.form * 900) * 1.6 * grip;
    if (k && !c.air) a -= Math.sign(k) * Math.max(0, lat - hold * 0.45) * 0.13; // 彎道把車往外甩
    if (c.sk > 0) c.w = Math.min(c.w, 0.6); // 開放賽道：絕招發動中不會飛出去
    c.u = (c.u + a * dt) * Math.exp(-(c.air ? 0.4 : 2.6) * dt); c.slot += c.u * dt;
    const [lo, hi] = limits(T, c.s, c.slot), side = c.slot > hi ? 1 : c.slot < lo ? -1 : 0, lim = side > 0 ? hi : -lo;
    if (side && Math.abs(c.slot - side * lim) > Math.abs(c.u * dt) + 0.02) { c.slot -= side * Math.min(Math.abs(c.slot - side * lim), 8 * dt); if (c.u * side > 0) c.u = 0; } // 路變窄或進了隔板：順順地導進去
    else if (side) { // 撞到護欄彈回來
      const hit = Math.max(0, c.u * side); c.slot = side * lim; c.u = -side * hit * 0.45; c.v *= 1 - Math.min(0.06, hit * 0.01) - 0.02 * dt; if (hit > 2) c.bump = hit;
      if (T.line && hit > RAIL && !(c.sk > 0)) { c.w += (hit - RAIL) * 0.22; c.why = 'rail'; } // 撞太大力會翻過護欄
    }
  }
  /* 兩兩檢查。own(i) 為真的車才會被改動：連線時各人只算自己的車，對方的車等他的快照。
     重的車撞人比較有利；起跑 2 秒內怎麼撞都不會飛，4 秒後才是全力；過彎時被撞更容易飛。
     主動撞過去的人晃得少，被撞的人晃得多（看兩邊各出多少速度）。開絕招的人像四倍重、撞不倒，用力撞到誰誰就飛。回傳 [[i, j, 力道]…] */
  function collide(T, cars, own) {
    const ev = [], solid = c => !c.done && !(c.wait > 0) && !(c.hold > 0);
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const A = cars[i], B = cars[j], oa = own(i), ob = own(j); if ((!oa && !ob) || !solid(A) || !solid(B)) continue;
      let ds = B.s - A.s; if (ds > T.len / 2) ds -= T.len; else if (ds < -T.len / 2) ds += T.len;
      const dd = B.slot - A.slot, ox = LONG - Math.abs(ds), oy = WIDE - Math.abs(dd); if (ox <= 0 || oy <= 0 || Math.abs(A.y - B.y) > 0.4 || walled(T, A, B)) continue; const queue = T.zones.length && (tight(T, A) || tight(T, B)); // 單線：只能前後排隊
      const ram = c => c.sk > 0, ma = A.sp.mass * (ram(A) ? 4 : 1), mb = B.sp.mass * (ram(B) ? 4 : 1), sum = ma + mb, pa = !ob ? 1 : !oa ? 0 : mb / sum, pb = 1 - pa; let pow = 0;
      const shake = (c, other, p, mine, his, hard) => { // mine、his：自己和對方各往對方衝多快
        if (ram(c) || c.guard > 0 || c.safe > 0) return; if (hard && ram(other) && c.t > 2) { c.w += 1.5; c.why = 'hit'; return; }
        const f = HIT * Math.max(0.1, his / Math.max(0.01, mine + his)) * Math.max(0, Math.min(1, (c.t - 2) / 2)) * p * Math.pow(other.sp.mass / c.sp.mass, 1.5) * (0.6 + Math.min(1.2, c.load || 0)) / (1 + 0.12 * (c.sp.stab + fxOf(c, 0).stab)); c.w += f; if (f > 0.04) c.why = 'hit'; };
      const va = Math.max(0, A.u * (dd < 0 ? -1 : 1)), vb = Math.max(0, -B.u * (dd < 0 ? -1 : 1));
      if (!queue && oy / WIDE < ox / LONG) { // 側面
        const n = dd < 0 ? -1 : 1, rel = (B.u - A.u) * n, [la, ha] = limits(T, A.s, A.slot), [lb, hb] = limits(T, B.s, B.slot);
        if (rel < 0.6) { const p = 1.5 * (0.6 - rel) / 1.5; pow = Math.max(0, -rel); if (oa) A.u -= n * p * mb / sum * 1.2; if (ob) B.u += n * p * ma / sum * 1.2; }
        if (oa) { A.slot = Math.max(Math.min(la, A.slot), Math.min(Math.max(ha, A.slot), A.slot - n * oy * pa)); if (pow > 0.8) shake(A, B, (pow - 0.8) * 0.36, va, vb, true); }
        if (ob) { B.slot = Math.max(Math.min(lb, B.slot), Math.min(Math.max(hb, B.slot), B.slot + n * oy * pb)); if (pow > 0.8) shake(B, A, (pow - 0.8) * 0.36, vb, va, true); }
      } else { // 前後追撞：後車掉速、前車被頂出去
        const n = ds < 0 ? -1 : 1, rel = (B.v - A.v) * n;
        if (rel < 0) { const p = -1.4 * rel; pow = -rel; if (oa) A.v = Math.max(0.3, A.v - n * p * mb / sum); if (ob) B.v = Math.max(0.3, B.v + n * p * ma / sum); const side = dd < 0 ? -1 : 1, kick = Math.min(1.6, pow * 0.25); if (oa) A.u -= side * kick * mb / sum; if (ob) B.u += side * kick * ma / sum; }
        const put = (c, x) => { if (queue) x = Math.max(-0.07, Math.min(0.07, x)); if (c.s + x > 0 && c.s + x < T.len) c.s += x; };
        if (oa) { put(A, -n * ox * pa); if (pow > 2) shake(A, B, (pow - 2) * 0.1, n < 0 ? 0 : 1, n < 0 ? 1 : 0, true); }
        if (ob) { put(B, n * ox * pb); if (pow > 2) shake(B, A, (pow - 2) * 0.1, n > 0 ? 0 : 1, n > 0 ? 1 : 0, true); }
      }
      if (pow > 0.8) { A.by = j; B.by = i; A.byT = A.t; B.byT = B.t; }
      if (pow > 1) ev.push([i, j, pow]);
    }
    return ev;
  }
  // 尾流：緊跟在別人正後方，風阻變小，會被吸著往前
  function tow(T, cars) { for (const c of cars) { c.tow = 0; if (c.done || c.wait > 0) continue; for (const o of cars) { const d = o.s - c.s; if (o !== c && !o.done && !(o.wait > 0) && d > 1.2 && d < 12 && Math.abs(o.slot - c.slot) < 1.3 && !walled(T, o, c)) c.tow = Math.max(c.tow, 4.5 * (1 - (d - 1.2) / 10.8)); } } }
  /* 絕招的震波（接力大路）：正在放絕招的車，身邊的車會被吹開、搖晃，在彎道裡很容易飛出去。龍捲風起飛和落地時最強。
     自己也在放絕招就不怕。回傳被波及的 [[誰放的, 誰中的]…] */
  function shock(T, cars, own, dt) {
    const ev = []; cars.forEach((a, i) => {
      const boom = a.boom > 0; if (boom) a.boom -= dt; if (a.wait > 0 || a.done || !boom && (!MAIN(a) || flying(a))) return; const R = boom ? 4 : 2.6;
      cars.forEach((c, j) => { if (c === a || !own(j) || c.done || c.wait > 0 || c.hold > 0 || c.sk > 0 || c.t < 1) return; const d = Math.abs(a.s - c.s), e = c.slot - a.slot; if (d > R || Math.abs(e) > 3 || walled(T, a, c) || c.safe > 0) return; if (c.guard > 0) { ev.push([i, j, 1]); return; } const k = 1 - d / R; c.u += (e < 0 ? -1 : 1) * k * (boom ? 45 : 24) * dt; c.w += k * (boom ? 6 : 3) * dt; c.why = 'hit'; c.by = i; c.byT = c.t; ev.push([i, j]); });
    }); return ev;
  }
  /* 分合軌道的攻擊：按絕招會順便鎖定一台車。前面 11 以內有車就撞飛它，沒有就用尾流拖慢後面的車。
     warn 是對方有多久可以按防禦，cool 是絕招再用一次要等幾秒，guard 防禦撐幾秒，rest 防禦再用一次要等幾秒 */
  const FIGHT = { far: 11, warn: 0.75, cool: 11, guard: 1.5, rest: 6, safe: 5 };
  function aimAt(T, cars, i) {
    const c = cars[i]; let best = null; cars.forEach((o, j) => { if (o === c || o.done || o.wait > 0 || walled(T, c, o) || o.safe > 0) return; const d = o.s - c.s, a = Math.abs(d); if (a < 0.2 || a > FIGHT.far) return; const k = d > 0 ? a : 50 + a; if (!best || k < best.k) best = { j, k, back: d < 0 }; }); return best;
  }
  // 現在放絕招，打不打得到旁邊或後面的車（電腦用）
  const reach = (T, c, o) => { if (o.done || o.wait > 0 || o.sk > 0 || walled(T, c, o)) return false; const f = c.sp.sk.foe, d = o.s - c.s, e = Math.abs(o.slot - c.slot); return f && f.kind === 'back' ? d < -1 && d > -14 && e < 1.1 : f && f.kind === 'trail' ? d < -2 && d > -14 && e < 1.1 : f && f.kind === 'quake' ? Math.abs(d) < 8 : Math.abs(d) < 2 && e < 2; };
  // 電腦推車：旁邊有車就擠、前面有車就繞或頂上去、平常走彎道內側。mad 0 到 1 是兇的程度
  function steer(T, c, cars, mad, r) {
    if (c.air || c.wait > 0 || walling(c)) return 0; let near = null, best = 9;
    if (T.zones.length) { // 前面要分軌：先選好要走哪一條
      const z = T.zones.find(z => z.kind !== 'one' && c.s < z.a && z.a - c.s < 26); if (z) { if (c.pickZ !== z.a) { c.pickZ = z.a; const all = [1, 0, -1], free = all.filter(l => !cars.some(o => o !== c && Math.abs(o.s - c.s) < 12 && (o.pickZ === z.a ? Math.round(o.pick / LANE) : laneOf(o.slot)) === l)), L = free.length ? free : all; c.pick = L[r() * L.length | 0] * LANE; } const e = c.pick - c.slot; return Math.abs(e) < 0.2 ? 0 : Math.sign(e); }
      if (tight(T, c)) return 0;
    }
    for (const o of cars) { if (o === c || o.done || o.wait > 0) continue; let ds = o.s - c.s; if (ds > T.len / 2) ds -= T.len; else if (ds < -T.len / 2) ds += T.len; if (ds > -1.2 && ds < 4 && Math.abs(ds) < best) { best = Math.abs(ds); near = [ds, o.slot - c.slot]; } }
    let far = null; if (T.line && !near) for (const o of cars) { const d = o.s - c.s; if (o !== c && !o.done && !(o.wait > 0) && d < 12 && d > -7) far = o; }
    let want = 0, ahead = 0; for (let d = 2; d < 14; d += 3) { const k = T.k[locate(T, c.s + d)[0]]; if (k) { ahead = k; break; } } want = Math.sign(ahead) * 1.1;
    if (near) {
      const [ds, dd] = near; if (Math.abs(ds) < 1) { if (r() < mad) return Math.sign(dd) || 1; return Math.abs(dd) < 1.3 ? -Math.sign(dd) : 0; }
      if (ds > 0 && Math.abs(dd) < 0.9) { if (r() < mad * 0.5) return Math.abs(dd) < 0.2 ? 0 : Math.sign(dd); return c.slot + dd > 0 ? -1 : 1; }
    }
    if (far && (far.s > c.s || mad > 0.45)) want = far.slot; // 接力大路：在後面就跟尾流，在前面就擋路
    const e = want - c.slot; return Math.abs(e) < 0.35 ? 0 : Math.sign(e);
  }
  // 開放賽道的電腦車：零件跟玩家一樣，只換車殼，所以新手和高手都有得拚
  const CROWD = [['機車行阿凱', '#e8452c', '#ffe14d', 'b3', 0.985], ['外送小飛', '#1fa36b', '#ffffff', 'b4', 0.985], ['釣蝦場大雄', '#3b4cca', '#ffb02e', 'b1', 1], ['夜班護士小敏', '#f2f2f2', '#e84a8a', 'b2', 0.97], ['貨車司機老陳', '#2a2d36', '#ff8a1f', 'b5', 0.985]];
  const crowd = (build, n, k = 1) => CROWD.slice(0, n).map(([name, color, stripe, body, skill]) => ({ name, color, stripe, skill: skill * k, build: { ...build, body } }));
  // 電腦對手的導桿判斷：快甩出去才按
  const autoPole = (c, lim) => c.pole > 0 && (c.w > 0.25 || c.load > (lim || 0.95));
  // 前面 d 的距離沒有迴圈、跳台、顛簸
  const clear = (T, s, d) => { for (let e = 0; e <= d; e += 0.5) { const i = locate(T, s + e)[0]; if ('OHTB'.includes(T.kind[i])) return false; } return true; };
  // 電腦對手什麼時候用絕招：各試跑 7 秒，有用和沒用比一比，划算又不會飛才用。越接近終點越不挑
  function autoSkill(T, c) {
    if (!canSkill(c) || (T.line ? legU(T, c) < 0.1 : c.lap < 1) || c.air || c.w > 0.1) return false;
    const run = use => { const x = { ...c, laps: [], log: [] }; if (use) useSkill(x); for (let n = 0; n < 840 && !x.done; n++) step(T, x, 1 / 120, autoPole(x, 0.9)); return x; };
    const a = run(false), b = run(true); if (b.outs > c.outs) return false;
    const left = T.line ? 1 - legU(T, c) : (T.def.laps - (c.lap * T.len + c.s) / T.len) / (T.def.laps - 1); // 1 = 剛進第二圈，0 = 終點
    return b.done ? b.t < (a.done ? a.t : 1e9) - 0.1 : progress(T, b) - progress(T, a) > 3 + 10 * left;
  }
  // 起跑：t = 按下的時間減綠燈時間（秒）。回傳評語
  function launch(c, t) {
    if (c.launched) return null; c.launched = true;
    if (t < -0.25) { c.hold = 0.5; return 'early'; }
    if (Math.abs(t) <= 0.1) { c.v = 10; return 'perfect'; }
    if (Math.abs(t) <= 0.28) { c.v = 5; return 'good'; }
    return 'slow';
  }
  // 這台車跑完自己那一段的幾成；接力賽只算自己那一棒
  const legU = (T, c) => T.line ? (c.s - (c.from || 0)) / ((c.to || T.goal) - (c.from || 0)) : progress(T, c) / (T.len * T.def.laps);
  const progress = (T, c) => c.lap * T.len + (c.done && !c.dnf ? 0 : c.s);
  // 完賽者比時間，沒完賽比距離
  const rank = (T, cars) => cars.slice().sort((a, b) => a.time && b.time ? a.time - b.time : a.time ? -1 : b.time ? 1 : progress(T, b) - progress(T, a));

  // 對手也用同一套零件與物理；skill 微調實力
  const R = (name, color, stripe, b, skill) => ({ name, color, stripe, skill, build: Object.assign({}, START, b) });
  const RIVALS = {
    shop: [R('雜貨店阿寶', '#2d7dd2', '#ffffff', {}, 0.93), R('眼鏡小葉', '#37a35a', '#ffe14d', { gear: 'g2' }, 0.95)],
    temple: [R('糖葫蘆阿弟', '#f28c1c', '#ffffff', { motor: 'm2', roller: 'r2' }, 0.97), R('廟口小霸王', '#7a3fb0', '#ffd400', { motor: 'm2', gear: 'g2', roller: 'r2', tire: 't2' }, 0.96)],
    school: [R('短跑健將小琪', '#e84a8a', '#ffffff', { motor: 'm3', gear: 'g2', roller: 'r2', tire: 't2', battery: 'e2' }, 0.94), R('風紀股長', '#1e2a78', '#ff5a3c', { motor: 'm3', gear: 'g2', roller: 'r2', tire: 't2', body: 'b2', battery: 'e2', chassis: 'c2' }, 0.94)],
    river: [R('釣魚伯的孫子', '#1a9c9c', '#ffffff', { motor: 'm4', gear: 'g2', roller: 'r2', tire: 't2', body: 'b2', battery: 'e2', extra: 'x1' }, 0.93), R('單車隊長', '#c7d21c', '#111111', { motor: 'm4', gear: 'g2', roller: 'r3', tire: 't2', body: 'b2', battery: 'e2', extra: 'x3', chassis: 'c3' }, 0.92)],
    roof: [R('專櫃小開', '#e9e9ee', '#c8a24a', { motor: 'm4', gear: 'g2', roller: 'r3', tire: 't2', body: 'b4', battery: 'e3', extra: 'x3', chassis: 'c3' }, 0.91), R('遊戲場女王', '#ff4f9a', '#39d0ff', { motor: 'm4', gear: 'g2', roller: 'r4', tire: 't2', body: 'b4', battery: 'e3', extra: 'x3', chassis: 'c3' }, 0.91)],
    storm: [R('北區冠軍 雷', '#ffd400', '#111111', { motor: 'm4', gear: 'g3', roller: 'r4', tire: 't2', body: 'b4', battery: 'e3', extra: 'x3', chassis: 'c4' }, 0.87), R('衛冕者 黑羽', '#17181c', '#e5261f', { motor: 'm4', gear: 'g3', roller: 'r4', tire: 't2', body: 'b5', battery: 'e3', extra: 'x3', chassis: 'c4' }, 0.88)]
  };

  RIVALS.open = crowd(START, 5);

  // 零件免費模式的電腦車：tools/bots.js 找出來的穩定配法，依 PARTS 的順序
  const OPEN_BOTS = {
    shop: ['c4 b5 m5 g3 t1 r3 e3 x3', 'c4 b4 m5 g4 t2 r4 e3 x2'], temple: ['c4 b4 m4 g3 t1 r4 e3 x1', 'c4 b3 m5 g1 t4 r4 e3 x0'],
    school: ['c4 b1 m4 g3 t1 r4 e3 x2', 'c4 b2 m5 g2 t2 r4 e1 x1'], river: ['c3 b1 m5 g2 t2 r4 e2 x2', 'c4 b5 m5 g4 t4 r4 e1 x3'],
    roof: ['c4 b3 m4 g4 t4 r4 e3 x2', 'c4 b3 m5 g2 t1 r4 e2 x3'], storm: ['c4 b4 m3 g3 t4 r4 e3 x2', 'c4 b4 m4 g3 t1 r4 e2 x3'],
    open: ['c4 b4 m4 g3 t1 r4 e3 x2', 'c4 b3 m4 g2 t4 r4 e3 x2']
  };
  function botFor(track, n, open) {
    const r = RIVALS[track][n % 2]; if (!open) return r; const ids = OPEN_BOTS[track][n % 2].split(' ');
    return { ...r, build: Object.fromEntries(Object.keys(PARTS).map((k, i) => [k, ids[i]])), skill: n % 2 ? 0.95 : 0.92 };
  }

  /* 魔王賽：每條賽道一個魔王，車上就裝著那條賽道的特別零件。三個等級對應三顆星。
     skill 照「開得普通、車子不同」的玩家調，三級的目標勝率約 50%、40%、30%；大亂鬥人多，約再打八折 */
  const BOSS = {
    shop: ['文具店老闆', '#ff8a1f', '#17181c', [0.927, 'c1 b1 m4 gs1 t2 r2 e2 x0'], [0.855, 'c4 b5 m5 gs2 ts1 rs1 es1 x0'], [0.846, 'cs2 b5 ms2 gs3 ts2 rs2 es2 x0']],
    temple: ['夜市炸彈客', '#b3161f', '#ffd400', [0.886, 'c1 b2 m5 g1 ts1 r2 e1 x0'], [0.707, 'cs1 b4 m5 gs1 ts2 rs1 es1 x0'], [0.71, 'cs2 b4 ms2 gs2 ts3 rs2 es2 x0']],
    school: ['體育組長', '#0f7a4a', '#ffffff', [0.866, 'c1 b3 m5 g1 t2 r3 e1 xs1'], [0.782, 'cs1 b4 m5 g2 t4 rs1 e2 xs2'], [0.802, 'cs2 b4 ms2 g1 ts2 rs2 es2 xs3']],
    river: ['河堤車神', '#0b5fa8', '#7fe3ff', [0.889, 'c4 b2 m2 g4 t1 r4 es1 x0'], [0.673, 'cs1 b4 m5 gs1 ts1 rs1 es2 x2'], [0.665, 'cs2 b4 ms2 gs2 ts2 rs2 es3 xs2']],
    roof: ['頂樓樓管', '#5b2a86', '#ffd400', [0.863, 'c4 b4 m5 g2 t4 rs1 e3 x0'], [0.856, 'cs1 b4 ms1 g4 ts1 rs2 es1 x2'], [0.884, 'cs2 b4 ms2 g3 ts2 rs3 es2 xs2']],
    storm: ['颱風眼', '#17181c', '#39d0ff', [0.93, 'c4 b5 ms1 g1 t2 r2 e2 x3'], [0.962, 'cs1 b3 ms2 g2 ts1 r4 e1 xs1'], [1.026, 'cs2 b1 ms3 g4 ts2 r2 e1 xs2']],
    open: ['砂石車阿彪', '#c9a227', '#17181c', [0.85], [0.9], [0.9]]
  };
  // 大亂鬥的電腦車都跟玩家同零件，魔王也是，所以要給 mine
  function bossOf(track, level, mine) {
    const [name, color, stripe, ...lv] = BOSS[track], r = rareOf(track), [skill, b] = lv[level - 1], ids = (b || '').split(' ');
    const build = b ? Object.fromEntries(Object.keys(PARTS).map((k, i) => [k, ids[i]])) : { ...mine, body: 'b3', [r.cat]: r.id + level };
    return { name: '魔王 ' + name, color, stripe, skill, build, boss: true };
  }

  /* 接力賽的對手。每隊三台，依序跑一到三棒；body 的 alt 是連上私人車庫時換用的外形。
     skill 由 tools/relaytest.js 量過，改零件、賽道、物理後要重跑 */
  const SQUADS = [
    { id: 'kid', name: '社區少年隊', color: '#2d7dd2', stripe: '#ffffff', cars: [
      { name: '小柏', b: 'c1 b1 m2 g2 t1 r1 e1 x0', alt: 'k9', skill: 0.87 }, { name: '阿哲', b: 'c1 b1 m2 g1 t2 r2 e1 x0', alt: 'k14', skill: 0.87 }, { name: '小葵', b: 'c1 b1 m2 g1 t2 r2 e1 x1', alt: 'k11', skill: 0.87 }] },
    { id: 'pro', name: '雷霆車隊', color: '#1e2a78', stripe: '#ff5a3c', cars: [
      { name: '阿烈', b: 'c3 b2 m4 g2 t2 r3 e2 x1', alt: 'k16', skill: 0.89 }, { name: '小霜', b: 'c3 b4 m4 g2 t2 r3 e2 x1', alt: 'k12', skill: 0.89 }, { name: '大山', b: 'c3 b3 m4 g2 t2 r3 e2 x3', alt: 'k20', skill: 0.89 }] },
    { id: 'ace', altK: 1, name: '黑曜冠軍隊', color: '#17181c', stripe: '#d8281e', cars: [
      { name: '影', b: 'c4 b5 m4 g3 t2 r4 e3 x3', alt: 'k16', skill: 0.94 }, { name: '刃', b: 'c4 b4 m4 g3 t1 r4 e3 x1', alt: 'k13', skill: 0.94 }, { name: '岩', b: 'c4 b4 m4 g3 t2 r4 e3 x2', alt: 'k18', skill: 0.94 }] }
  ];
  const ids = b => Object.fromEntries(b.split(' ').map((x, i) => [Object.keys(PARTS)[i], x]));
  // PASS：交棒時下一台的起步速度。at 是還有幾秒到交棒點時按下
  const PASS = { perfect: 13, good: 9, none: 5 }, passGrade = at => at <= 0.13 ? 'perfect' : at <= 0.38 ? 'good' : 'none';

  function simulate(T, sp, slot, seed, skill, use) { // use：什麼時候放絕招，(T, c) => 真假
    const c = mkCar(sp, slot, rng(seed), skill); let n = 0;
    while (!c.done && n++ < 120 * 240) { if (use && !c.skUsed && use(T, c)) useSkill(c); step(T, c, 1 / 120, autoPole(c, 0.9)); }
    return c;
  }
  root.SIM = { FIGHT, aimAt, zoneAt, laneOf, half, branch, walled, limits, LANE, FORK, RELAYS, SQUADS, trackOf, legU, partIds: ids, PASS, passGrade, PARTS, SKILLS, useSkill, canSkill, autoSkill, WIRES, START, TRACKS, RIVALS, RARE, rareOf, lookId, BOSS, bossOf, botFor, crowd, collide, tow, shock, reach, steer, LW, find, windMotor, spec, topSpeed, SHIFT, ease, tilt, HILL, loopAt, flatTrack, buildTrack, locate, offset, lift, ground, pose, warpPlan, flying, flyPose, MAIN, hurtBy, walling, wallSide, rng, mkCar, step, autoPole, launch, progress, rank, simulate };
})(typeof window === 'undefined' ? module.exports : window);
