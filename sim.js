/* 飆風四驅：零件資料、賽道、物理。不碰畫面，瀏覽器和 node 共用。
   單位：1 單位 = 一台車長；角度逆時針為正。 */
(function (root) {
  const PARTS = {
    chassis: { name: '底盤', items: [
      { id: 'c1', name: '基本型底盤', price: 0, mass: 66, hold: 13, stab: 3.3, loss: 0.965, note: '耐撞，傳動損耗偏高' },
      { id: 'c2', name: '輕量挖空底盤', price: 480, mass: 52, hold: 6, stab: 0.1, loss: 0.935, note: '起步快，落地容易彈' },
      { id: 'c3', name: '低重心底盤', price: 720, mass: 65, hold: 19, stab: 0.5, loss: 0.952, note: '貼地好轉彎，傳動損耗偏高' },
      { id: 'c4', name: '雙軸中置底盤', price: 900, mass: 69, hold: 14, stab: 0.8, loss: 0.895, note: '傳動順，車身重，跳台宜配制震錘' }] },
    // guest：私人車庫的車只放性能，名字和外形要有金鑰才讀得到。別人畫面上用 as 那台的外形，兩邊算出的成績才會一樣
    body: { name: '上蓋', items: [
      { id: 'b1', name: '小旋風', num: '07', price: 0, mass: 20, drag: 0.81, hold: 9, stab: 0.3, vm: 1.015, fs: 1.042, note: '各項平均，適合直彎交錯的路線', paint: '#f5f4ef #d4222e #1f55c8' },
      { id: 'b2', name: '赤兔', num: '16', price: 600, mass: 15, drag: 0.85, hold: 6, stab: -0.15, vm: 0.98, fs: 1.115, note: '起步、出彎快，極速偏低', paint: '#b3202a #17181c #e6e6e8' },
      { id: 'b3', name: '鐵犀牛', num: '50', price: 800, mass: 32, drag: 0.85, hold: 11, stab: 1.45, vm: 1, fs: 1.108, note: '耐撞、落地穩，車身重', paint: '#c9a468 #3d5a34 #b9ab94' },
      { id: 'b4', name: '銀燕', num: '24', price: 750, mass: 18, drag: 0.84, hold: 18, stab: 0.05, vm: 0.995, fs: 1.02, note: '急彎抓得牢，直線吃虧', paint: '#d3d8e0 #262a3c #63e6f2' },
      { id: 'b5', name: '黑潮', num: '99', price: 900, mass: 19, drag: 0.69, hold: 4, stab: 0, vm: 1.08, fs: 0.952, note: '風阻低、極速高，起步慢', paint: '#101216 #1e6ff0 #8fd0ff' }],
      // 買不到的獎勵車：won 是要打贏哪一關的魔王；lock 是顏色固定，不能烤漆
      prize: [
      { id: 'b6', name: '小黃', num: '88', price: 0, won: 'roof', lock: true, mass: 22, drag: 0.81, hold: 10, stab: 0.45, vm: 1.015, fs: 1.03, note: '台灣街頭最會鑽的計程車，什麼路都能跑', paint: '#ffc400 #17181c #f4f5f7' },
      // won: 'code' 的車只能用首頁的代碼拿，沒拿到之前車庫不顯示
      { id: 'b7', name: '站站停', num: '886', price: 0, won: 'code', lock: true, mass: 33, drag: 0.94, hold: 12, stab: 0.95, vm: 0.998, fs: 1.089, note: '又高又重的公車，跑得穩、推得動，直線風阻比較大', paint: '#f8faf7 #00845e #95cf32' },
      { id: 'b8', name: '紅斑馬', num: '110', price: 0, won: 'code', lock: true, mass: 21, drag: 0.74, hold: 5, stab: 0.05, vm: 1.06, fs: 0.927, note: '國道巡邏車，直線最會追', paint: '#f8fafc #e40928 #1255eb' },
      { id: 'b9', name: '菜市場女王', num: '66', price: 0, won: 'code', lock: true, mass: 23, drag: 0.9, hold: 13, stab: 0.5, vm: 0.982, fs: 1.036, note: '奶奶的代步車，載滿菜也不會翻，彎道和出彎都很有力', paint: '#96132c #d3dbe0 #ffebc9' }],
      guest: [
      { id: 'k2', as: 'b2', mass: 17, drag: 0.81, hold: 0, stab: -0.15, vm: 1.035, fs: 0.97 },
      { id: 'k4', as: 'b2', mass: 17, drag: 0.77, hold: 7, stab: 0.1, vm: 1.035, fs: 1 },
      { id: 'k5', as: 'b5', mass: 16, drag: 0.69, hold: 7, stab: 0, vm: 1.07, fs: 0.895 },
      { id: 'k6', as: 'b4', mass: 20, drag: 0.89, hold: 7, stab: 0, vm: 0.985, fs: 1 },
      { id: 'k7', as: 'b4', mass: 20, drag: 0.84, hold: 11, stab: 0.05, vm: 0.99, fs: 1.01 },
      { id: 'k8', as: 'b4', mass: 19, drag: 0.77, hold: 14, stab: 0.1, vm: 1, fs: 1.02 },
      { id: 'k22', as: 'b4', mass: 18, drag: 0.76, hold: 15, stab: 0.15, vm: 1.005, fs: 1.02 },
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
      { id: 'm1', name: '附贈馬達', price: 0, mass: 15, rpm: 18.6, tq: 18.8, draw: 0.69, note: '輕又省電，衝刺力有限' },
      { id: 'm2', name: '扭力馬達', price: 600, mass: 19, rpm: 17.5, tq: 23.45, draw: 1.05, note: '扭力大、轉速低，適合爬坡' },
      { id: 'm3', name: '高轉馬達', price: 700, mass: 17, rpm: 22, tq: 17.35, draw: 1.02, note: '轉速高、扭力小，適合長直線' },
      { id: 'm4', name: '均衡改馬達', price: 800, mass: 18, rpm: 20.5, tq: 19.6, draw: 1.19, note: '轉速和扭力適中，耗電偏高' },
      { id: 'm5', name: '暴力馬達', price: 950, mass: 21, rpm: 24, tq: 17.15, draw: 1.8, note: '轉速最高，耗電又重' }] },
    gear: { name: '齒輪', items: [
      { id: 'g1', name: '5.0:1 爬坡齒', price: 0, mass: 3, ratio: 5, note: '加速快，極速低' },
      { id: 'g2', name: '4.2:1 標準齒', price: 300, mass: 3, ratio: 4.2, note: '起步和極速都適中' },
      { id: 'g3', name: '3.7:1 高速齒', price: 550, mass: 3, ratio: 3.7, note: '極速高，爬坡較吃力' },
      { id: 'g4', name: '3.5:1 超速齒', price: 750, mass: 4, ratio: 3.5, note: '極速最高，起步、爬坡較吃力' }] },
    tire: { name: '輪胎', items: [
      { id: 't1', name: '標準胎', price: 0, mass: 12, dia: 26, hold: 14, stab: 0.4, note: '直徑 26 mm，抓地穩，但較重' },
      { id: 't2', name: '海綿胎', price: 400, mass: 10, dia: 26, hold: 13, stab: 0.1, note: '抓地強，落地容易彈' },
      { id: 't3', name: '大徑胎', price: 800, mass: 11, dia: 31, hold: 8, stab: 0.3, note: '直徑 31 mm，極速高、起步慢' },
      { id: 't4', name: '低扁硬胎', price: 650, mass: 10, dia: 24, hold: 11, stab: 0.6, note: '直徑 24 mm，落地穩、極速低' }] },
    roller: { name: '導輪', items: [
      { id: 'r1', name: '塑膠導輪', price: 0, mass: 3, hold: 55, cl: 0.039, note: '輕巧，急彎比較抓不住' },
      { id: 'r2', name: '膠圈導輪', price: 450, mass: 6, hold: 72, cl: 0.052, note: '咬得住牆，彎中掉速多' },
      { id: 'r3', name: '鋁合金導輪', price: 650, mass: 8, hold: 65, cl: 0.028, note: '比滾珠抓牆更牢，彎中掉速稍多' },
      { id: 'r4', name: '滾珠軸承導輪', price: 850, mass: 9, hold: 53, cl: 0.019, note: '彎中掉速少，連續彎容易甩出去' }] },
    battery: { name: '電池', items: [
      { id: 'e1', name: '碳鋅電池', price: 0, mass: 28, volt: 1.034, cap: 53, note: '最輕，適合短程，後段沒力' },
      { id: 'e2', name: '鹼性電池', price: 500, mass: 42, volt: 1.052, cap: 100, note: '重量和續航適中，適合中程' },
      { id: 'e3', name: '鎳氫充電電池', price: 850, mass: 60, volt: 1.073, cap: 155, note: '有力又耐跑，但很重' }] },
    extra: { name: '配件', items: [
      { id: 'x0', name: '不裝', price: 0, mass: 0, stab: 0, brake: 0, note: '最輕' },
      { id: 'x1', name: '海綿煞車', price: 350, mass: 2, stab: 1.6, brake: 9.5, note: '上坡減速防飛車，爬坡較慢' },
      { id: 'x2', name: '制震錘', price: 650, mass: 2, stab: 2.8, brake: 0, note: '落地穩，但起步較慢' },
      { id: 'x3', name: '制震錘＋煞車', price: 850, mass: 3, stab: 3.1, brake: 1, note: '輕煞車配制震錘，爬坡會減速' }] }
  };
  for (const g of PARTS.body.guest) { const b = PARTS.body.items.find(p => p.id === g.as); Object.assign(g, { name: '私人車', num: b.num, price: 0, note: '', paint: b.paint }); }
  /* 特別零件：買不到，只能打魔王賽掉落。一條賽道一個，三顆星，每顆星是一個獨立 id（例 gs1、gs2、gs3）。
     look 是外形和圖示借用的一般零件。零件免費模式不能裝 */
  const RARE = [
    { cat: 'gear', id: 'gs', track: 'shop', look: 'g3', name: '老師傅手磨齒', mass: 6, ratio: 3.85, fs: [1.015, 1.02, 1.025], note: '3.85:1，額外推力換來較重的齒輪' },
    { cat: 'tire', id: 'ts', track: 'temple', look: 't2', name: '夜市熔膠胎', mass: 12, dia: 27, hold: [13, 14, 15], stab: 0.15, note: '直徑 27 mm，抓地強，落地容易彈' },
    { cat: 'extra', id: 'xs', track: 'school', look: 'x3', name: '體育組避震架', mass: [10, 9, 8], stab: [2.05, 2.15, 2.25], brake: 2, note: '輕煞車搭配避震，減速不如海綿煞車' },
    { cat: 'battery', id: 'es', track: 'river', look: 'e3', name: '河堤高壓電池', mass: 46, volt: [1.064, 1.067, 1.07], cap: 74, note: '高電壓衝刺，後段電力不足' },
    { cat: 'roller', id: 'rs', track: 'roof', look: 'r4', name: '頂樓懸浮導輪', mass: 11, hold: [50, 51, 52], cl: [0.018, 0.017, 0.016], note: '彎中阻力小，份量重、抓牆力有限' },
    { cat: 'motor', id: 'ms', track: 'storm', look: 'm5', name: '自然課電磁馬達', mass: 20, rpm: [21.4, 21.5, 21.6], tq: [18.2, 18.3, 18.4], draw: 1.42, note: '高轉速兼顧推力，耗電偏高' },
    { cat: 'chassis', id: 'cs', track: 'open', look: 'c4', name: '公路裝甲底盤', mass: [75, 74, 73], hold: [20, 21, 22], stab: [1.3, 1.4, 1.5], loss: 0.925, note: '耐撞、貼地，重量拖慢起步' }];
  for (const c in PARTS) PARTS[c].rare = [];
  for (const r of RARE) for (let n = 1; n <= 3; n++) { const p = { ...r, id: r.id + n, star: n, price: 0 }; for (const k in p) if (Array.isArray(p[k])) p[k] = p[k][n - 1]; PARTS[r.cat].rare.push(p); }
  const rareOf = track => RARE.find(r => r.track === track);
  const lookId = (cat, id) => (find(cat, id) || {}).look || id;
  /* 絕招：每場一次。dur 秒數；fs 推力、vm 極速、cd 風阻、hold 抓地、cl 過彎耗損、g 空中重力都是倍數；stab 是加值。
     turn 只在彎道有效，push 是額外加速度；kick 是每進一個新的彎就加的車速；tail 是最後幾秒收招，只剩抓地和穩定；pop 是上跳台時多給的起跳速度；hop 是平地起飛的速度，前面沒有迴圈、跳台就飛，飛著的時候彎道也能越過；jet 是第一次飛行中的推力；steady 是過彎類：加速不超過過得去的速度，收招時太快會先減速；spin 只影響畫面；warp 是離開跑道飛到別段（far 最遠飛多遠、cap 最多省多少路）；crest 是只能在坡頂起飛、可以提早多遠按。私人車的名字放在私人檔 */
  const PLAIN = { fs: 1, vm: 1, cd: 1, hold: 1, cl: 1, g: 1, stab: 0, push: 0 };
  const SKILLS = {
    b1: { name: '龍捲飛越', color: '#7fe3ff', dur: 5, tail: 1.5, steady: true, fs: 1.4, vm: 1.05, hold: 1.5, stab: 6, warp: { far: 60, cap: 24, low: 12, v: 1.4 }, crest: 16, note: '捲起龍捲風旋轉起飛，抄近路飛過一段賽道。看到綠色落點就能按；從跳台或坡頂起飛會飛得更遠；迴圈不能跳過' },
    b2: { name: '下壓吸附', color: '#ff5a2c', dur: 6.5, tail: 1.5, steady: true, look: true, fx: 'grip', fs: 1.14, vm: 1.02, hold: 1.8, cl: 0, stab: 8, most: 3, press: true, free: true, note: '車身緊緊壓在賽道上，過彎不減速。這段時間按導桿不會用掉穩車時間' },
    b3: { name: '開路氣砲', color: '#ffb02e', dur: 4.4, tail: 1.4, steady: true, look: true, fx: 'cannon', fs: 1.9, vm: 1.15, hold: 1.5, cl: 0.5, stab: 7, recoil: 0.25, foe: { kind: 'front', far: 14, t: 2 }, note: '往前打出一團氣流，把擋路的車推開。後座力會讓自己晃，穩車時間要留一點' },
    b4: { name: '折線切彎', color: '#8fd0ff', dur: 6, tail: 1.4, steady: true, look: true, fx: 'k11', fs: 1.12, hold: 1.6, stab: 6, cl: 0.3, cut: 1.15, kick: 1, note: '自動走彎道的最短路線，每進一個彎還會再加速。連續彎前按最划算' },
    b5: { name: '破浪', color: '#2fa4ff', dur: 4.2, tail: 1.3, steady: true, look: true, fx: 'wake', fs: 1.22, vm: 1.1, cd: 0.6, hold: 1.4, stab: 10, lock: { far: 16, push: 7, need: true }, bite: 2, note: '吸住前車的尾流往前拉，超過去的瞬間再加速。前面沒有車就不能用，要先貼上去' },
    b6: { name: '鑽車縫', color: '#ffd23c', dur: 6, tail: 1.4, steady: true, look: true, fx: 'k12', fs: 1.2, vm: 1.06, hold: 1.5, stab: 7, cl: 0.4, cut: 1.12, bite: 3, note: '專挑內線鑽，每超過一台車就再加速一次。前面有車、又快到彎道時按最好' },
    b7: { name: '一站一站', color: '#95cf32', dur: 6.5, tail: 1.5, steady: true, look: true, fx: 'k7', fs: 1.2, vm: 1.04, hold: 1.6, stab: 8, cl: 0.4, kick: 2.2, note: '亮出前面的路線，每個彎都是一站，到站就再加速一次。連續彎前按最划算' },
    b8: { name: '鳴笛追緝', color: '#4f7bff', dur: 5, tail: 1.4, steady: true, look: true, fx: 'k18', fs: 1.32, vm: 1.08, hold: 1.45, stab: 6, lock: { far: 40, push: 7 }, bite: 2, note: '鎖定前面的車一路追上去，超過時再加速一次。前面有車時才最強' },
    b9: { name: '借過借過', color: '#ff7fa8', dur: 5.5, tail: 1.5, steady: true, look: true, fx: 'k17', fs: 1.32, vm: 1.05, hold: 1.5, stab: 8, cl: 0.4, foe: { kind: 'side', far: 3, t: 1.6 }, note: '一路喊借過，旁邊的車都會慢下來讓路，自己照樣加速。擠在車陣裡時按最好' },
    k2: { name: '絕招', color: '#4f8cff', dur: 4.2, tail: 1.6, fs: 1.9, vm: 1.18, hold: 1.2, g: 0.6, stab: 8, pop: 4.5, hop: 10, jet: 11, spin: true, note: '旋轉飛起來再爆衝，彎道也能飛過去；跳台前按飛更遠' },
    k6: { name: '絕招', color: '#ff4a55', dur: 5.5, tail: 1.5, steady: true, hold: 1.6, stab: 5, turn: { hold: 1.6, cl: 0, push: 6.5, stab: 5 }, note: '彎道裡越跑越快又不會甩出去，直線沒有效果' },
    k5: { name: '絕招', color: '#35d0ff', dur: 5, tail: 1.6, steady: true, fs: 1.15, hold: 1.5, stab: 6, warp: { far: 40, cap: 24, v: 1.15 }, note: '捲起龍捲風離開跑道，直接飛到另一段落地。看準綠色落點再按，沒近路只會小飛一段；迴圈不能跳過' },
    k9: { name: '絕招', color: '#ffb52e', dur: 5.5, tail: 1.4, steady: true, look: true, fx: 'k12', fs: 1.2, vm: 1.05, hold: 1.55, stab: 7, cl: 0.5, kick: 2.4, note: '每衝進一個新的彎就再加速一次。連續彎前按最划算' },
    k4: { name: '絕招', color: '#5f9bff', dur: 5, tail: 1.6, steady: true, fs: 1.45, vm: 1.06, hold: 1.45, stab: 6, warp: { far: 32, cap: 17, v: 1.45 }, note: '捲著龍捲風低空鑽過去，飛得近但是速度快。看準綠色落點再按；迴圈不能跳過' },
    k7: { name: '絕招', color: '#7dffb0', dur: 9, tail: 1.5, steady: true, look: true, fs: 1.28, vm: 1.04, hold: 1.3, cl: 0.6, stab: 8, guard: true, note: '算好前面的路線，發動中怎麼跑都不會出軌。難跑的路段前按' },
    k8: { name: '絕招', color: '#3fe0a0', dur: 6.5, tail: 1.5, steady: true, look: true, fs: 1.25, vm: 1.08, hold: 1.8, cl: 0.1, stab: 7, note: '下壓力全開，速度再快過彎也不掉速，直線照樣快' },
    k12: { name: '絕招', color: '#ffe14d', dur: 6, tail: 1.4, steady: true, look: true, fs: 1.1, hold: 1.6, stab: 7, cl: 0.3, cut: 1.18, kick: 1.5, note: '切內線之外，每進一個彎還會像通電一樣再加速，起伏路段也穩' },
    k13: { name: '絕招', color: '#ff5a3c', dur: 6, tail: 1.4, steady: true, look: true, fs: 1.35, vm: 1.08, hold: 1.5, stab: 6, cl: 0.4, cut: 1.14, bite: 4, note: '切內線追上去，每超過一台車就再加速一次。緊跟在別人後面時按最好' },
    k10: { name: '絕招', color: '#ff8a3c', dur: 5, tail: 1.4, steady: true, look: true, fx: 'k21', fs: 1.4, vm: 1.08, hold: 1.5, stab: 14, rough: 7, guard: true, note: '車身超硬，發動中怎麼撞都不會飛出去，上坡和跳台也照衝' },
    k14: { name: '絕招', color: '#8fc4ff', dur: 3.4, tail: 1.4, steady: true, look: true, fs: 1.3, vm: 1.1, hold: 1.4, stab: 6, blast: 11, foe: { kind: 'back', near: 0, far: 18, t: 2 }, note: '往後面開一砲，自己往前衝，後面的車會變慢' },
    k15: { name: '絕招', color: '#5ad8ff', dur: 7, tail: 1.5, steady: true, look: true, fs: 1.15, vm: 1.03, cd: 0.7, hold: 1.3, stab: 13, turn: { fs: 1.1, hold: 1.6, cl: 0.4, stab: 13 }, both: true, glide: 5, note: '車身自動變形：直線破風、彎道抓地、空中滑翔，什麼路都快' },
    k16: { name: '絕招', color: '#b08cff', dur: 5.5, tail: 1.5, steady: true, look: true, fs: 1.4, vm: 1.05, hold: 1.35, stab: 5, foe: { kind: 'trail', t: 0.9 }, note: '一路灑下黑沙，後面的車開進來會打滑變慢' },
    k17: { name: '絕招', color: '#b9f03a', dur: 5, tail: 1.5, steady: true, look: true, fs: 1.5, vm: 1.1, cd: 0.5, hold: 1.3, stab: 6, foe: { kind: 'side', far: 3, t: 2 }, note: '車身兩側捲出風刃，靠近的車都會變慢，自己超車不減速' },
    k3: { name: '絕招', color: '#ffc23c', dur: 4.4, tail: 1.5, steady: true, look: true, fs: 1.35, vm: 1.06, hold: 1.4, stab: 9, slam: { at: 0.55, v: 9 }, foe: { kind: 'quake', far: 11, t: 2.4 }, note: '抬起車頭往下砸，附近的車都會被震慢，自己彈射出去' },
    k18: { name: '絕招', color: '#ff4a6a', dur: 5.5, tail: 1.4, steady: true, look: true, fs: 1.3, vm: 1.08, hold: 1.4, stab: 5, lock: { far: 45, push: 8 }, note: '鎖定前面的車，一路把自己拉過去。前面有車時才最強' },
    k19: { name: '絕招', color: '#58a8ff', dur: 5, tail: 1.6, steady: true, look: true, fs: 2.1, vm: 1.25, hold: 1.4, stab: 9, charge: true, note: '比賽中一直存電，越晚按越強，跑完七成就存滿' },
    k20: { name: '絕招', color: '#ffd23c', dur: 6, tail: 1.5, steady: true, look: true, fs: 1.45, vm: 1.06, hold: 2.2, stab: 12, cl: 0.6, glue: true, note: '影子搭檔和自己合體，牢牢吸住賽道，跳台也不會飛起來' },
    k21: { name: '絕招', color: '#e8a84a', dur: 7, tail: 1.5, steady: true, look: true, fs: 1.28, hold: 1.4, stab: 14, rough: 11, note: '掀起沙暴，上坡、跳台、顛簸路面都不減速，反而加速' },
    k22: { name: '絕招', color: '#e6f03a', dur: 6.5, tail: 1.5, steady: true, look: true, fs: 1.2, vm: 1.07, hold: 1.8, stab: 9, cl: 0.05, turn: { fs: 1.2, vm: 1.07, hold: 1.8, cl: 0, push: 2, stab: 9 }, both: true, note: '彎道裡抓得最牢，還會再往前推一把；跳台落地也穩' },
    k11: { name: '絕招', color: '#ffd12e', dur: 6.5, tail: 1.4, steady: true, look: true, fs: 1.12, hold: 1.6, stab: 5, cl: 0.3, cut: 1.3, note: '像閃電一樣切過彎道內側，走最短的路線。連續彎前按最划算' },
  };
  for (const id in SKILLS) { const k = SKILLS[id]; k.id = id; k.tail = k.tail || 0; k.turn = k.turn ? { ...PLAIN, ...k.turn } : null; for (const n in PLAIN) if (!(n in k)) k[n] = PLAIN[n]; k.after = { ...PLAIN, hold: k.hold, stab: k.stab, cl: k.cl, g: k.g }; }
  for (const p of PARTS.body.items.concat(PARTS.body.prize, PARTS.body.guest)) p.sk = SKILLS[p.id] || SKILLS[p.as]; // 還沒有專屬絕招的私人車，先用代用車的
  const find = (cat, id) => PARTS[cat].items.find(p => p.id === id) || (PARTS[cat].guest || []).find(p => p.id === id) || (PARTS[cat].prize || []).find(p => p.id === id) || PARTS[cat].rare.find(p => p.id === id);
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

  /* 賽段：S 直線、L/R 彎(角度,半徑)、H 跳台(長,高)、U 爬升(長,升降，最後要回到 0)、T 平台跳台(長,高,上坡長,下坡長)、O 360 度迴圈(半徑)、B 顛簸(長)、C 換道橋(長)。
     迴圈繞一圈會往左平移 SHIFT，出口才不會撞到入口。改賽道形狀時把 rev 加一，舊的最佳時間才會作廢。
     長度寫 null 的兩段由程式解出，讓賽道剛好接合。 */
  const TRACKS = [
    { id: 'shop', name: '巷口文具店盃', laps: 3, theme: 'shop', prize: [700, 400, 200],
      desc: '放學後的小店地板就是賽道。書架像大樓、鉛筆像倒下的電線桿，扭蛋機比你整台車還高。鑽過書本搭起來的山洞，跑起來全是童年的味道。',
      cave: [58.6, 70.6], segs: [['S', 24], ['L', 90, 8], ['S', 10], ['L', 90, 8], ['S', null], ['C', 14], ['S', 6], ['L', 90, 8], ['S', null], ['L', 90, 8], ['S', 8]] },
    { id: 'temple', rev: 1, name: '廟埕夜市盃', laps: 3, theme: 'temple', prize: [1000, 600, 300],
      desc: '廟口石板地，夜市剛開市。攤位像一排小山，燈籠掛得比天還高，糖葫蘆串一支就比車長。從廟門口出發，繞過攤販再轉回廟口，彎道邊全是人聲。',
      segs: [['S', 30], ['L', 45, 6], ['R', 90, 6], ['L', 45, 6], ['S', 8], ['L', 90, 8], ['S', 12], ['L', 90, 8], ['S', 6], ['R', 45, 7], ['L', 90, 7], ['R', 45, 7], ['C', 14], ['S', null], ['L', 90, 7], ['S', null], ['L', 90, 7], ['S', 4]] },
    { id: 'school', rev: 3, name: '學校泳池盃', laps: 3, theme: 'pool', prize: [1400, 800, 400],
      desc: '午後的學校泳池，水面晃著光。賽道一半架在池邊，一半飄在水面，浮筒輕輕搖，過彎更容易晃。衝上觀看階梯再俯衝下來，馬上就是急彎，速度最快也最容易飛出去。',
      float: [46, 131], segs: [['S', 34], ['L', 90, 7], ['S', null], ['L', 90, 7], ['S', 8], ['L', 45, 7], ['R', 90, 7], ['L', 45, 7], ['S', 6], ['C', 14], ['S', null], ['U', 16, 5], ['L', 180, 7.5], ['U', 15, -5], ['S', 4], ['R', 90, 6.5], ['S', 3], ['L', 90, 6.5], ['S', 8]], },
    { id: 'river', rev: 3, name: '河堤公園盃', laps: 3, theme: 'river', prize: [1900, 1100, 500],
      desc: '傍晚的河堤，草比車高，風從河面吹過來。長椅像橋、路燈像燈塔，鴿子走過來都像恐龍。穿過長椅、繞過 360 度迴圈、翻過草坡，再甩過碎石步道的連續 S 彎。',
      bench: 26, segs: [['S', 42], ['O', 3], ['S', 3], ['C', 14], ['S', 2], ['L', 90, 8], ['S', 3], ['U', 18, 5], ['U', 15, -5], ['S', 5], ['L', 180, 8], ['S', 14.8], ['R', 180, 7.5], ['S', null], ['L', 90, 7], ['L', 45, 6], ['R', 90, 6], ['L', 90, 6], ['R', 90, 6], ['L', 45, 6], ['S', null], ['L', 90, 8], ['S', 5], ['L', 45, 7], ['R', 90, 7], ['L', 45, 7], ['S', 5], ['L', 90, 8], ['S', 4]] },
    { id: 'storm', rev: 4, name: '教室大冒險盃', laps: 3, theme: 'class', prize: [2600, 1500, 700],
      desc: '放學後的教室就是賽場。走廊連續兩個迴圈，從後門衝進教室，在課桌椅間左右甩過連續 S 彎，躍過龍背，爬上講台再俯衝回走廊。',
      segs: [['S', 28], ['O', 3.5], ['S', 7], ['O', 3.5], ['S', 3], ['C', 14], ['S', 2], ['L', 90, 8], ['S', 3], ['B', 12], ['L', 90, 7], ['S', 17], ['L', 45, 6.5], ['R', 90, 6.5], ['L', 45, 6.5], ['S', 2], ['R', 180, 7], ['S', 2], ['R', 45, 6.5], ['L', 90, 6.5], ['R', 45, 6.5], ['S', 17], ['L', 180, 7], ['S', 3], ['R', 45, 6.5], ['L', 90, 6.5], ['R', 45, 6.5], ['S', 6], ['H', 9, .9], ['H', 9, .9], ['S', null], ['L', 90, 7], ['S', 3], ['T', 36, 2.8, 8, 8], ['S', null], ['L', 90, 8], ['S', 4]] },
    { id: 'roof', rev: 4, name: '百貨頂樓總冠軍賽', laps: 3, theme: 'roof', prize: [5000, 2500, 1200],
      desc: '全國總決賽的舞台！頂樓停車場的邊角，城市在腳下。冷氣水塔像城堡，晚風把旗幟吹得啪啪響。爬上 170 公分高的雲霄飛車軌道，一路俯衝進 360 度迴圈，輸贏都在這裡。',
      segs: [['S', 24], ['R', 45, 6.5], ['L', 90, 6.5], ['R', 45, 6.5], ['S', 5], ['L', 180, 8.5], ['S', 12], ['R', 180, 8], ['S', 12], ['L', 90, 7], ['S', 12], ['L', 90, 7], ['S', 4], ['U', 46, 13], ['S', 2], ['U', 38, -13], ['S', 3], ['O', 3], ['S', 12], ['L', 90, 8], ['S', 4], ['L', 45, 6.5], ['R', 90, 6.5], ['L', 45, 6.5], ['S', null], ['L', 90, 8], ['C', 14], ['S', null], ['S', 4]] },
    // open = 馬路半寬。不分車道，車子的 slot 就是離中線多遠（左正），可以互撞，出軌不限次數
    { id: 'open', hide: true, open: 2.6, name: '公路大亂鬥', laps: 3, theme: 'river', prize: [1200, 700, 400],
      desc: '不分車道的寬馬路，六台車混在一起，可以撞來撞去。開絕招可以把人撞飛。被撞飛很快就回來，不會退賽。',
      segs: [['S', 26], ['H', 10, 1.1], ['S', 14], ['L', 90, 10], ['S', 10], ['L', 90, 10], ['S', 10], ['R', 90, 10], ['S', 6], ['L', 90, 10], ['S', null], ['L', 90, 10], ['S', 8], ['B', 12], ['S', null], ['L', 90, 10], ['S', 6]] }
  ];

  /* 接力賽：一條路跑到底，不繞圈。路線用短字串寫：S60 直線、L90/10 左彎 90 度半徑 10、R 右彎、H 跳台、T 平台、O 迴圈、B 顛簸，
     M 是交棒點（不佔長度）；尾巴 ^6 表示這一段爬升 6、^-6 下降 6，~ 表示傾斜彎（外側墊高，抓得住比較快的車）。
     最後 14 是衝線後的緩衝，GOAL 在那之前。左右彎的總角度一樣，內外車道才公平 */
  const route = t => t.trim().split(/\s+/).map(w => { const z = /^(one|dual|split|fork|log|bridge|hollow|cleft|wide)\{$/.exec(w); if (z || w === '}') return ['Z', z ? z[1] : 'end']; const m = /^([A-Z])([\d.]*)(?:\/([\d.]+))?(?:\^(-?[\d.]+))?(~?)$/.exec(w); if (!m) throw new Error('路線寫錯：' + w); const g = [m[1]]; if (m[2]) g.push(+m[2]); if (m[3]) g.push(+m[3]); g.up = +(m[4] || 0); g.bank = !!m[5]; return g; });
  // 2026-12-20 起接力賽只開這一條，專心做好。五段：林間起跑、巨木分岔、小溪獨木橋、樹洞與石縫、草原決戰。1 單位約 15 公分
  const RELAYS = [
    { id: 'black', line: true, open: 2.4, name: '黑森林長路接力', laps: 1, theme: 'temple', scene: 'forest', prize: [2000, 3200, 5200],
      legs: ['林間與巨木分岔', '獨木橋、樹洞與石縫', '草原決戰'], desc: '第一棒在樹根間蜿蜒，再選要不要爬上倒下的巨木飛越斷口；第二棒搶過獨木橋，鑽進樹洞和石縫；第三棒衝進比車高的草原，路變寬，直接互撞到終點。',
      segs: route('split{ S44 } S24 L35/18 S10 R55/16 S10 L55/16 S10 R55/16 S10 L20/20 S18 H11/1.1 S34 S40^-4 R60/18^-1 S16 L60/18 S30^-3 L25/34^-2 R25/34^-2 S36 log{ S120 } S26 R40/16 S12 L40/16 S36 M'
        + ' S24 bridge{ S40 } S24 L60/12 S12 R60/12 S30^3 L25/36^2 S46^5 R25/36^2 S44 hollow{ S34 } S26 L190/12~ S26^2 R190/13 S24^2 R40/14 S12 L40/14 S36 cleft{ S32 } S24 S40^-4 S34 M'
        + ' S20 S36^-3 wide{ S50 R35/40 S44 L35/40 S16 H11/1.2 S34 } S24 dual{ S40 } S24 wide{ L50/30 S40^2 R50/30 S30^-2 S16 T20/1.2 S30 R185/18~ S26 L185/18 S24 } S24 split{ S40 } S24 wide{ S84 } S30') }
  ];
  // 先收起來的路線：程式和圖都留著，要開回來就搬回 RELAYS
  const SHELVED = [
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
  const trackOf = id => TRACKS.find(t => t.id === id) || RELAYS.find(t => t.id === id) || SHELVED.find(t => t.id === id);
  const openTrack = id => TRACKS.find(t => t.id === id) || RELAYS.find(t => t.id === id); // 現在能開賽的；收起來的不算
  const KIND = { log: 'fork', bridge: 'one', hollow: 'one', cleft: 'one' }; // 有名字的路段，規則和這一種相同，場景不同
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
    const T = { def, sol, x: [], y: [], th: [], k: [], h: [], kind: [], pit: [], loops: [], open: def.open || 0, shift, wait: def.line ? 2.5 : def.open ? 1.8 : OUT_WAIT, cs: 0, ce: 0, end: run(), hills: [], line: !!def.line, marks: [], zones: [], wides: [] }, rise = [], nest = []; // rise：接力賽每個取樣點的 [坡度, 傾斜]
    let x = 0, y = 0, t = 0, pos = 0, base = 0;
    for (const g of segs) {
      if (g[0] === 'M') { T.marks.push(pos); continue; }
      if (g[0] === 'Z') { if (g[1] === 'end') nest.pop().b = pos; else { const z = { kind: KIND[g[1]] || g[1], tag: g[1], a: pos, b: pos }; nest.push(z); (g[1] === 'wide' ? T.wides : T.zones).push(z); } continue; }
      const turn = g[0] === 'L' ? 1 : g[0] === 'R' ? -1 : 0;
      const loop = g[0] === 'O', len = turn ? g[1] * Math.PI / 180 * g[2] : loop ? 2 * Math.PI * g[1] : g[1], m = Math.max(1, Math.round(len / DS)), d = len / m, k = turn / (g[2] || 1);
      if (g[0] === 'C') { T.cs = pos; T.ce = pos + len; }
      if (loop) T.loops.push({ s: pos, len, r: g[1], x, y, th: t });
      if (g[0] === 'H' || g[0] === 'T') T.hills.push([pos, pos + len]);
      for (let i = 0; i < m; i++) {
        const u = i / m, ph = loop ? u * 2 * Math.PI : 0, f = loop ? g[1] * Math.sin(ph) : 0, o = loop ? shift * ease(u) : 0;
        T.x.push(x + f * Math.cos(t) - o * Math.sin(t)); T.y.push(y + f * Math.sin(t) + o * Math.cos(t)); T.pit.push(ph); T.th.push(t); T.k.push(turn ? k : 0); T.kind.push(g[0]);
        T.h.push(base + (g[0] === 'U' ? g[2] * ease(u) : 0) + (loop ? g[1] * (1 - Math.cos(ph)) : g[0] === 'T' ? g[2] * ease(Math.min(1, u * len / (g[3] || RAMP), (1 - u) * len / (g[4] || RAMP))) : g[0] === 'H' ? g[2] / 2 * (1 - Math.cos(u * 2 * Math.PI)) : g[0] === 'B' ? 0.1 * (1 - Math.cos(u * 2 * Math.PI * Math.round(len / 4))) : 0));
        (T.s = T.s || []).push(pos + u * len); if (T.line) rise.push([(g.up || 0) / len, g.bank ? -turn * 0.42 : 0]);
        if (loop) continue; const tm = t + (turn ? k : 0) * d / 2; x += d * Math.cos(tm); y += d * Math.sin(tm); t += (turn ? k : 0) * d;
      }
      if (g[0] === 'U') { if (!base) T.hills.push([pos, pos + len]); base += g[2]; if (Math.abs(base) < 1e-9) { base = 0; T.hills[T.hills.length - 1][1] = pos + len; } } // 一座高台算一個坡：從開始爬到回到地面
      if (loop) { x -= shift * Math.sin(t); y += shift * Math.cos(t); }
      pos += len;
    }
    T.len = pos; T.n = T.x.length; T.goal = T.line ? pos - 14 : pos; if (T.line) { T.cs = pos; T.ce = pos + 1; } // 沒有換道橋
    if (T.line) relief(T, rise); else if (!T.open) T.lean = leaning(T);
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
  /* 彎道外側墊高，照真實賽道做。只影響畫面，速度和出軌的算法不看它，所以不會改變難度。
     lean 是路面左右的斜率（正的表示左邊高）；以彎道內側為軸往上抬，路面不會低於原本高度 */
  function leaning(T) {
    const n = T.n, w = Math.round(3 / DS), raw = T.k.map(k => k ? -Math.sign(k) * Math.min(0.34, Math.max(0.16, 2.2 * Math.abs(k))) : 0), flat = [[T.cs, T.ce], ...T.loops.map(l => [l.s, l.s + l.len]), ...T.hills];
    const smooth = a => { let sum = 0; for (let j = -w; j <= w; j++) sum += a[(j + n) % n]; return a.map((_, i) => { const v = sum / (2 * w + 1); sum += a[(i + w + 1) % n] - a[(i - w + n) % n]; return v; }); };
    return smooth(smooth(raw)).map((v, i) => { let d = 9; for (const [a, b] of flat) d = Math.min(d, T.s[i] < a ? a - T.s[i] : T.s[i] > b ? T.s[i] - b : 0); return v * ease(Math.min(1, d / 3)); });
  }
  const slant = (T, s) => { T = T.raw || T; if (!T.lean) return 0; const [i, j, f] = locate(T, s); return T.lean[i] + (T.lean[j] - T.lean[i]) * f; };
  const raise = (T, slot, s) => { const a = slant(T, s); return a ? Math.abs(a) * 1.5 * LW + a * offset(T, slot, s) : 0; };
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
  const LANE = 1.6, THIN = 0.85, WIDER = 1.3, FORK = { out: 7, up: 2.2, ramp: 0.32, cut: [1.055, 1.03, 1.07] }, NONE = { o: 0, h: 0, g: 0, k: 0, m: 1, t: 0 }, MID = { ...NONE, m: FORK.cut[1] }; // cut 依序是右、中、左
  const zoneAt = (T, s) => { for (const z of T.zones) if (s >= z.a && s < z.b) return z; return null; };
  const laneOf = slot => Math.max(-1, Math.min(1, Math.round(slot / LANE)));
  // 路面半寬：單線前後慢慢收窄、放寬
  function half(T, s) { let w = T.open; for (const z of T.wides || []) if (s > z.a && s < z.b) w += WIDER * ease(Math.min(1, (s - z.a) / 14, (z.b - s) / 14)); for (const z of T.zones) if (z.kind === 'one' && s > z.a - 12 && s < z.b + 10) w = Math.min(w, T.open - (T.open - THIN) * ease(Math.max(0, Math.min(1, (s - z.a + 12) / 12, (z.b + 10 - s) / 10)))); return w; }
  /* 巨木：左線沿著倒下的樹幹爬上去，在斷口飛出去，落在後半截樹幹上再滑回地面。u 是在岔路裡的比例，回傳 [高度, 坡度] */
  const LOG = { top: 3.1, low: 1.5, up: [0.1, 0.5], cut: 0.62, drop: 2.6, gain: 1.2 };
  const logCut = z => z.a + LOG.cut * (z.b - z.a);
  // 巨木斷口：這一段真的沒有路。回傳那一段路的 zone
  const holeAt = (T, slot, s) => { if (!T.zones.length || laneOf(slot) < 1) return null; const z = zoneAt(T, s); if (!z || z.tag !== 'log') return null; const d = s - logCut(z); return d > 1e-3 && d < LOG.drop ? z : null; };
  function logAt(z, s) {
    const n = z.b - z.a, u = (s - z.a) / n, c = z.a + LOG.cut * n, part = (a, b) => Math.max(0, Math.min(1, (u - a) / (b - a)));
    if (s < c + 1e-3) { const x = part(...LOG.up); return [LOG.top * ease(x), LOG.top * 6 * x * (1 - x) / (LOG.up[1] - LOG.up[0]) / n]; }
    if (s < c + LOG.drop) return [LOG.low, 0]; // 斷口裡沒有路，這個高度是後半截的頂面
    const a = LOG.cut + 0.1, x = part(a, 0.97); return [LOG.low * (1 - ease(x)), -LOG.low * 6 * x * (1 - x) / (0.97 - a) / n];
  }
  // 三岔路這一條離中線多遠 o、多高 h、坡度 g、彎度 k、抄近路的倍數 m、車頭偏幾度 t
  function branch(T, lane, s) {
    const z = T.zones.length ? zoneAt(T, s) : null; if (!z || z.kind !== 'fork') return NONE; if (!lane) return MID; const L = (z.b - z.a) * FORK.ramp, back = s - z.a > (z.b - z.a) / 2, x = Math.min(1, (back ? z.b - s : s - z.a) / L), e = back ? -1 : 1;
    const p = ease(x), d = x < 1 ? 6 * x * (1 - x) / L * e : 0, dd = x < 1 ? 6 * (1 - 2 * x) / (L * L) : 0, o = lane * FORK.out, H = z.tag === 'log' && lane > 0 ? logAt(z, s) : null;
    return { o: o * p, h: H ? H[0] : lane > 0 ? FORK.up * p : 0, g: H ? H[1] : lane > 0 ? FORK.up * d : 0, k: lane < 0 ? o * dd : 0, m: H ? LOG.gain : FORK.cut[lane + 1], t: Math.atan(o * d) };
  }
  // 分軌後這一條能走的範圍，和還沒分軌時屬於這一條的範圍 [左右界, 外側左右界]
  function inLane(z, w, slot) {
    const E = LANE / 2, e = E - HALF; if (z.kind === 'dual') return slot > -E ? [HALF - E, w, -E, w] : [-LANE - e, -LANE + e, -w, -E];
    const n = laneOf(slot), m = n * LANE; return [m - e, m + e, n < 0 ? -w : m - E, n > 0 ? w : m + E];
  }
  // 車子現在能左右移動的範圍。分軌前 6 單位開始導正，進去以後不能再換線
  const GUIDE = 6;
  function limits(T, s, slot) {
    const w = half(T, s) - HALF; if (!T.zones.length) return [-w, w];
    for (const z of T.zones) { if (z.kind === 'one' || s >= z.b || s <= z.a - GUIDE) continue; const [lo, hi, lo0, hi0] = inLane(z, w, slot), u = Math.min(1, 1 - (z.a - s) / GUIDE); return [lo0 + (lo - lo0) * u, hi0 + (hi - hi0) * u]; }
    return [-w, w];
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
    if (e.glide && c.air) return { ...fx, push: e.glide, g: 0.85 };
    if (e.rough && 'HTBU'.includes(T.kind[i])) return { ...fx, push: e.rough };
    if (e.lock && e.lock.need && !c.skK) return { ...fx, fs: 1, vm: 1, cd: 1 }; // 沒吸到前車就沒有加速
    if (e.lock && c.skK > 0) return { ...fx, push: e.lock.push * (e.lock.need && T.line ? 0.2 : 1) }; // 破浪在接力賽能重複用，拉力減半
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
    if (e.recoil && !c.skN) { c.skN = 1; const p = Math.min(c.pole, e.recoil); c.pole -= p; c.w += 0.2 + (e.recoil - p) * 2.2; c.why = 'recoil'; } // 開路氣砲的後座力：吃掉一點穩車時間，不夠就晃得更厲害
    if (e.blast && !c.skN) { c.skN = 1; c.v += e.blast; }
    if (e.charge && !c.skN) { c.skN = 1; c.skK = 0.35 + 0.65 * Math.min(1, legU(T, c) / 0.7); }
    if (e.foe && e.foe.kind === 'trail' && !c.skN) { c.skN = 1; c.skK = progress(T, c); }
    if (e.slam && !c.skN && e.dur - c.sk >= e.slam.at) { c.skN = 1; c.v += e.slam.v; }
  }
  // 被別人的絕招干擾：只會變慢。迴圈前面不減速，不然會從上面掉下來
  const slowed = (T, c, q) => c.slow > 0 && !T.loops.some(l => (l.s + l.len - q + T.len) % T.len < l.len + 45);
  // 車 c 有沒有被車 a 的絕招影響到；回傳要變慢幾秒
  function hurtBy(T, c, a) {
    const e = a.sp.sk, f = e && e.foe; if (!f || !MAIN(a) || c.guard > 0 || walled(T, a, c) || a.wait > 0 || a.done || c.done || c.wait > 0 || c.sk > 0 || c.t < 1 || c.safe > 0) return 0;
    const d = progress(T, a) - progress(T, c); // 正的表示 a 在前面
    if (T.line && (f.kind === 'back' || f.kind === 'trail') && Math.abs(a.slot - c.slot) > 1.3) return 0; // 接力的大路：閃到旁邊就打不到
    if (f.kind === 'back') return d > f.near && d < f.far ? f.t : 0;
    if (f.kind === 'trail') return a.skN && d > 1 && progress(T, c) >= a.skK ? f.t : 0;
    if (f.kind === 'front') return a.skN && e.dur - a.sk < 0.6 && d < -0.5 && d > -f.far && !(T.open && Math.abs(a.slot - c.slot) > 1.5) ? f.t : 0;
    if (f.kind === 'side') return Math.abs(d) < f.far ? f.t : 0;
    return a.skN && Math.abs(d) < f.far ? f.t : 0;
  }
  const fxOf = (c, k) => { const e = c.sp.sk; return !(c.sk > 0) || !e ? PLAIN : c.sk <= e.tail ? e.after : e.turn ? (k ? e.turn : e.both ? e : e.after) : e; };
  const cornerV = (sp, k, den, f) => Math.sqrt(f * sp.hold * den / Math.abs(k)); // 抓地用到 f 倍時的車速
  const canSkill = c => !!c.sp.sk && !c.skUsed && !c.done && !(c.wait > 0) && !(c.hold > 0) && c.t > (c.sp.sk.recoil ? 1.05 : 0); // 起跑第一秒大家都打不到，氣砲等一下再用
  function useSkill(c) {
    if (!canSkill(c)) return false; c.sk = c.sp.sk.dur; c.skUsed = 1; c.skN = 0; c.skK = 0; c.slow = 0;
    c.skAt = c.tick; c.prevEnd = c.skEnd; c.skEnd = c.upAt = c.downAt = c.upSlot = null;
    if (c.sp.sk.recoil) { c.startPole = c.pole; c.shot = []; } return true;
  }
  /* 飛越絕招。航線只由起飛點 s0 和車道決定，連線時兩邊算出來才會一樣。
     在前面的路段找省最多路的落點：要是平的直線，不能跳過迴圈，也不能越過終點線。回傳 { s0, s1, len 直線距離, save 省多少路, top 最高點, a, b } */
  const NEARCUT = 8, onCrest = (T, slot, s) => crests(T, slot).some(h => h <= s && s < h + 1.5);
  // 一般賽道的平地也能起飛：要有省 8 格以上的近路。多看前面半格，按下後的下一格才一定飛得起來
  const flatCut = (T, c) => !T.line && !c.air && !!c.sp.sk.warp.low && [0, 0.25, 0.5].every(d => c.s + d < T.len && (warpPlan(T, c.sp.sk, c.slot, c.s + d) || { save: 0 }).save >= NEARCUT);
  const flat = (T, s) => T.kind[locate(T, s)[0]] === 'S';
  function warpPlan(T, sk, slot, s0) {
    if (loopAt(T, s0) || T.zones.length && ['fork', 'one'].includes((zoneAt(T, s0) || {}).kind)) return null; const a = pose(T, slot, s0), cap = sk.warp.low && !T.line && !onCrest(T, slot, s0) ? sk.warp.low : sk.warp.cap; let best = null; // 平地起飛省得比坡頂少
    for (let s1 = s0 + 8; s1 < T.goal - 1 && s1 - s0 < T.len * 0.6; s1++) {
      if (T.marks.some(m => m > s0 && m < s1 + 3)) break; // 不能飛過交棒點
      if (T.loops.some(l => l.s + l.len > s0 && l.s < s1 + 2)) break; if (!flat(T, s1) || !flat(T, s1 + 3)) continue; if (T.zones.length && (zoneAt(T, s1) || half(T, s1) < Math.max(T.open, Math.abs(slot) + HALF))) continue; // 不落在隔板、岔路或收窄的地方
     
      const b = pose(T, slot, s1), len = Math.hypot(b.x - a.x, b.y - a.y), save = s1 - s0 - len; if (len < 6 || len > sk.warp.far || save > cap) continue;
      const score = save + len * 0.02; if (!best || score > best.score) best = { s0, s1, len, save, score, a, b };
    }
    if (!best) return null; const { b } = best, n = best.len; best.top = 2.4 + n * 0.08;
    for (const l of T.loops) { const u = Math.max(0, Math.min(1, ((l.x - a.x) * (b.x - a.x) + (l.y - a.y) * (b.y - a.y)) / n / n)); if (Math.hypot(a.x + (b.x - a.x) * u - l.x, a.y + (b.y - a.y) * u - l.y) < l.r + 5) best.top = Math.max(best.top, l.r * 2 + 3); } // 旁邊有迴圈就飛高一點
    return best;
  }
  // 坡頂和跳台頂：由上坡轉平的地方。窄軌道三條車道各算各的，大路只算中間
  function crests(T, slot) {
    const k = T.open ? 0 : slot, C = T.crests = T.crests || {}; if (C[k]) return C[k]; const r = []; let up = false;
    for (let s = 1; s < T.len - 2; s += 0.2) { const q = (ground(T, k, s + 0.4) - ground(T, k, s)) / 0.4; if (q > 0.05) up = true; else if (up && q <= 0.02) { up = false; if (!loopAt(T, s)) r.push(s); } } return C[k] = r;
  }
  // 前面 far 以內第一個飛得起來的坡頂；剛過 1.5 以內也算
  const nextCrest = (T, c, far) => { for (const x of crests(T, c.slot)) if (x > c.s - 1.5 && x <= c.s + far && warpPlan(T, c.sp.sk, c.slot, Math.max(x, c.s))) return x; return null; };
  // 破浪吸得到的前車：要還在跑、沒被隔板擋住；大路上還要在差不多同一條線
  const prey = (T, c, o) => { if (o === c || o.done || o.wait > 0 || o.hold > 0 || walled(T, c, o) || T.open && Math.abs(o.slot - c.slot) > 1.6) return 0; const d = progress(T, o) - progress(T, c); return d > 0 && d < c.sp.sk.lock.far ? d : 0; };
  // 之後幾圈還有沒有坡頂可以飛（跑完一圈會換到下一條車道）
  const later = (T, c) => { if (!T.line && c.sp.sk.warp.low) return c.lap + 1 < T.def.laps; for (let n = 1; !T.line && c.lap + n < T.def.laps; n++) { const k = T.open ? c.slot : (c.slot + n) % 3; if (crests(T, k).some(x => warpPlan(T, c.sp.sk, k, x))) return true; } return false; };
  // 現在按有沒有用：飛越要快到坡頂，破浪要前面有車。接力賽的絕招同時是攻擊，隨時能按
  function skillGate(T, c, cars) {
    const e = c.sp.sk; if (!e || T.zones && T.zones.length) return true; if (e.crest) return nextCrest(T, c, e.crest) !== null || flatCut(T, c);
    if (e.lock && e.lock.need) return !!cars && cars.some(o => prey(T, c, o) > 0); return true;
  }
  const planOf = (T, c) => { const p = c.plan; return p && p.s0 === c.skK && p.slot === c.slot ? p : c.plan = { ...warpPlan(T, c.sp.sk, c.slot, c.skK), slot: c.slot }; };
  const flying = c => !!(c.sp.sk && c.sp.sk.warp && c.skN === 1 && c.sk > 0);
  // 飛行中在哪裡、朝哪個方向。u 是飛了多少（0 到 1）
  function flyPose(T, c) {
    const p = planOf(T, c); if (!p.b) return null; const u = Math.max(0, Math.min(1, (c.s - p.s0) / (p.s1 - p.s0))), near = (x, y) => { let d = y - x; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
    const dir = Math.atan2(p.b.y - p.a.y, p.b.x - p.a.x), th = u < 0.5 ? p.a.th + near(p.a.th, dir) * ease(Math.min(1, u / 0.25)) : p.b.th + near(p.b.th, dir) * ease(Math.min(1, (1 - u) / 0.25));
    return { u, x: p.a.x + (p.b.x - p.a.x) * u, y: p.a.y + (p.b.y - p.a.y) * u, th, dir, h: p.a.h + (p.b.h - p.a.h) * u + p.top * Math.sin(Math.PI * u), plan: p };
  }
  const WALL = 0.21; // 塑膠軌道的邊牆高度（約半個車身，使用者試過加高後要求調回），只影響畫面
  function stepFly(T, c, dt) {
    const p = planOf(T, c); if (!p.b) { c.skN = 2; c.air = false; return null; } c.s += c.v * c.sp.sk.warp.v * dt * (p.s1 - p.s0) / p.len; c.sk = Math.max(c.sk, c.sp.sk.tail + 0.01); c.w = 0; c.load = 0; c.vy = 0; c.u = 0; c.holding = false;
    c.bat = Math.max(0, c.bat - c.sp.draw * dt / c.sp.cap); c.top = Math.max(c.top, c.v); if (c.s < p.s1) { c.air = true; c.y = flyPose(T, c).h; return null; }
    c.s = p.s1; if (T.open) { const [lo, hi] = limits(T, c.s, c.slot); c.slot = Math.max(lo, Math.min(hi, c.slot)); } c.y = ground(T, c.slot, c.s); c.air = false; c.skN = 2; c.sk = c.sp.sk.tail; c.hit = 5; c.downAt = c.tick + 1; c.boom = 0.35; return 'land';
  }
  // 360 度迴圈：太慢會從上面掉下來，太快會壓不住晃出去；掉下來就從迴圈後面再出發
  function stepLoop(T, c, dt, pole, lp, q) {
    const sp = c.sp, ph = (q - lp.s) / lp.len * 2 * Math.PI, holding = pole && c.pole > 0; if (holding && !(MAIN(c) && sp.sk.free)) c.pole = Math.max(0, c.pole - dt / 4); c.holding = holding;
    const volt = 0.8 + 0.2 * Math.sqrt(c.bat), f = c.form * c.skill, e = sp.sk, safe = e && c.sk > 0 && (e.guard || e.glue); if (c.aid) { c.v = Math.max(c.v, Math.sqrt(G * lp.r) * 1.08); } // 被干擾過的車，保證過得了下一組迴圈
    if (safe) c.v = Math.max(Math.sqrt(G * lp.r) * 1.08, Math.min(c.v, Math.sqrt(0.95 * lp.r * (150 + 32 * sp.stab)))); const cen = c.v * c.v / lp.r, fx = liveFx(T, c, 0, 0);
    c.bat = Math.max(0, c.bat - sp.draw * dt / sp.cap);
    c.load = cen / ((150 + 32 * (sp.stab + fx.stab)) * (holding ? 1.35 : 1));
    if (c.air && c.y - ground(T, c.slot, q) > 0.35) { c.w = 1; c.why = 'fly'; }
    else if (cen + G * Math.cos(ph) < 0 || (c.v < 2 && ph > 0.8)) { c.w = 1; c.why = 'loopslow'; }
    else if (c.load > 1) { c.w += (c.load - 1) * dt * 5; c.why = 'loopfast'; } else c.w = Math.max(0, c.w - dt * 1.1);
    if (c.w >= 1) return out(T, c, q);
    const a = (sp.fs * fx.fs * f * volt * (1 - c.v / (sp.vm * fx.vm * volt * f)) - sp.roll - sp.cd * fx.cd * c.v * c.v) / sp.mass - G * 0.35 * Math.sin(ph) - (holding && !(MAIN(c) && sp.sk.free) ? 5 : 0);
    c.v = Math.max(0.3, c.v + a * dt); c.top = Math.max(c.top, c.v); c.s = q + c.v * dt; c.air = false; c.vy = 0; c.y = ground(T, c.slot, c.s); if (c.aid && c.s >= lp.s + lp.len && !T.loops.some(l => l.s > lp.s && l.s < c.s + 45)) c.aid = 0; return null;
  }
  function out(T, c, q) {
    c.outs++; c.log.push({ lap: c.lap + (c.leg || 0) + 1, why: c.why, v: c.v, s: q }); c.outV = c.v; c.v = 0; c.vy = 0; c.sk = 0; c.w = 0; c.air = false; c.wait = T.wait; c.y = ground(T, c.slot, q);
    if (!T.open && !T.line && c.outs >= MAX_OUT) { c.done = true; c.dnf = true; }
    return 'out';
  }
  function step(T, c, dt, pole) {
    if (c.done) return null;
    c.t += dt; c.lapT += dt; if (c.slow > 0) c.slow = Math.max(0, c.slow - dt);
    if (c.hold > 0) { c.hold -= dt; return null; }
    if (c.wait > 0) { c.wait -= dt; if (c.wait <= 0) { const l = loopAt(T, c.s), h = holeAt(T, c.slot, c.s); if (l) c.s = l.s + l.len + 0.3; if (h) c.s = logCut(h) + LOG.drop + 1; /* 掉進斷口就從後半截再出發 */ c.w = 0; c.y = ground(T, c.slot, c.s); c.vy = 0; c.air = false; if (T.open) { c.v = 9; c.u = 0; if (!T.zones.length || !zoneAt(T, c.s)) c.slot *= 0.4; const [lo, hi] = limits(T, c.s, c.slot); c.slot = Math.max(lo, Math.min(hi, c.slot)); c.y = ground(T, c.slot, c.s); } return 'back'; } return null; }
    if (c.sk > 0) c.sk = Math.max(0, c.sk - dt);
    if (c.sk > c.sp.sk.tail && c.sp.sk.warp && !c.skN && (c.sp.sk.crest ? nextCrest(T, c, 0) !== null || !T.line && !c.air && nextCrest(T, c, c.sp.sk.crest) === null : !c.air) && !loopAt(T, c.s) && warpPlan(T, c.sp.sk, c.slot, c.s)) { c.skK = c.s; c.skN = 1; c.v = Math.max(c.v, 10); c.upAt = c.tick + 1; c.upSlot = c.slot; c.boom = 0.35; }
    if (flying(c)) return stepFly(T, c, dt);
    if (T.line) c.brace = bracing(T, c); // 巨木斷口：落地前要按住導桿
    const sp = c.sp, [i, , , q] = locate(T, c.s), way = T.zones.length ? branch(T, laneOf(c.slot), q) : NONE, k = T.k[i] + way.k, o = offset(T, c.slot, q), den = way.k ? 1 : 1 - k * o, lp = loopAt(T, q); if (c.sk > 0) tickSkill(T, c, dt, k, q);
    if (lp) return stepLoop(T, c, dt, pole, lp, q);
    const fx = liveFx(T, c, k, i), es = sp.sk || {}, main = MAIN(c), glue = main && !!es.glue; let brake = false;
    const e = 0.05, lip = T.zones.length && holeAt(T, c.slot, q + e) ? e : 0, slope = (ground(T, c.slot, q + e - lip) - ground(T, c.slot, q - e - lip)) / (2 * e); // 斷口邊緣只看身後的路
    const g0 = T.g ? T.g[i] + way.g : 0; let ev = null;
    const holding = pole && c.pole > 0, free = main && es.free; if (holding && !free) c.pole = Math.max(0, c.pole - dt / 4); c.holding = holding;
    let a = -sp.cd * fx.cd * c.v * c.v / sp.mass + fx.push + (c.tow || 0);
    if (c.sk > sp.sk.tail && sp.sk.kick) { if (k && k !== c.skK) { c.skN++; c.v += Math.min(sp.sk.kick, Math.max(0, cornerV(sp, k, den, 1.2) - c.v)); } c.skK = k; }
    if (c.sk > 0 && sp.sk.steady) { // 過彎類絕招：發動中不超過抓地上限，收招時連前面的彎也先減好速
      const late = c.sk <= sp.sk.tail, most = late ? 0.95 : es.most || (es.glue ? 1.9 : 1.25); let lim = k ? cornerV(sp, k, den, most) : 1e9;
      if (es.look) { lim = Math.min(lim, ahead(T, c, q, o, most)); if (c.v > lim) brake = true; }
      else if (late) for (let d = 1; d <= 9; d += 2) { const z = locate(T, q + d)[0]; if (T.k[z]) lim = Math.min(lim, cornerV(sp, T.k[z], 1 - T.k[z] * o, 0.95) + d * 0.5); }
      if (c.v > lim) { if (!brake) a -= 16; if (late && k && c.sk < 0.05) c.sk = 0.05; }
    }
    if (!c.air) {
      const volt = 0.8 + 0.2 * Math.sqrt(c.bat), f = c.form * c.skill;
      a += sp.fs * fx.fs * f * volt * (1 - c.v / (sp.vm * fx.vm * volt * f)) / sp.mass - sp.roll / sp.mass - G * 0.35 * (slope - g0) - G * HILL.pull * g0;
      if (g0 < -0.06) a -= sp.brake * HILL.drag; // 煞車板在下坡也會磨到一點
      if (slope - g0 > 0.08 && !glue && !(main && es.rough)) a -= sp.brake; if (main && es.rough && slope > 0) a += G * 0.35 * slope;
      if (holding && !free) a -= 5;
    }
    c.bat = Math.max(0, c.bat - sp.draw * (T.line ? HILL.drain * Math.max(0.5, 1 + HILL.use * g0) : 1) * dt / sp.cap);
    const lat = c.v * c.v * Math.abs(k) / den, hold = sp.hold * (T.line ? HILL.hold : 1) * fx.hold * (holding ? 1.35 : 1) + (T.bank ? sp.hold * HILL.grip * Math.min(1, Math.abs(T.bank[i]) / 0.42) : 0), gap = c.y - ground(T, c.slot, q);
    c.load = lat / hold;
    const fly = c.sk > 0 && c.air && (sp.sk.hop || es.glide || es.rough); // 絕招飛行中，不受彎道影響
    if (fly && sp.sk.hop && c.skN === 1) a += sp.sk.jet;
    if (k && !fly) {
      if (gap > 0.35) { c.w = 1; c.why = 'fly'; }
      else { a -= lat * sp.cl * fx.cl; if (lat > hold && !(main && es.press)) { c.w += (lat / hold - 1) * dt * (T.def.float && q > T.def.float[0] && q < T.def.float[1] ? 7.5 : 5); /* 浮在水上的彎道晃得比較快 */ c.why = 'corner'; } }
    }
    const sway = T.g && !glue && !c.air ? shaky(c, g0) * (holding ? 0.4 : 1) : 0; if (sway > 0) { c.w += sway * HILL.rate * dt; if (!(lat > hold)) c.why = 'downhill'; }
    if (brake) a = Math.min(a, -13);
    if (slowed(T, c, q)) { c.aid = T.loops.length ? 1 : 0; if (c.v > 11) a = Math.min(a, 0) - 7; }
    if (fly || !(lat > hold) && !(sway > 0)) c.w = Math.max(0, c.w - dt * 1.1);
    c.v = Math.max(!c.air && T.kind[i] === 'U' && slope > 0.08 ? 5 : 0.3, c.v + a * dt); /* 高台的上坡有鏈條帶著走，扭力不夠也不會卡在半路 */ c.top = Math.max(c.top, c.v);
    let hop = 0; if (c.sk > 0 && sp.sk.hop && !c.skN && !c.air && (zoneAt(T, c.s) || {}).kind !== 'one' && clear(T, c.s, c.v * 0.85 + 3)) { hop = sp.sk.hop; c.skN = 1; }
    const vy0 = hop || (c.air ? c.vy : c.v * slope + (c.sk > 0 && sp.sk.pop && slope > 0.15 && (T.kind[i] === 'H' || T.kind[i] === 'T' || T.kind[i] === 'U') ? sp.sk.pop : 0));
    let ns = q + c.v * dt * way.m / den * (main && es.cut && k ? es.cut : 1);
    const g1 = ground(T, c.slot, ns);
    c.vy = vy0 - G * fx.g * dt; const y1 = c.y + c.vy * dt;
    const pit = holeAt(T, c.slot, q), far = pit && logCut(pit) + LOG.drop; // 這一格剛好越過後緣：看越過那一刻夠不夠高
    if (pit && ns >= far && ns > q && c.y + (y1 - c.y) * (far - q) / (ns - q) < ground(T, c.slot, far + 1e-3) - 0.15) { c.w = 1; c.why = 'jump'; return out(T, c, c.s = far - 0.01); }
    if (holeAt(T, c.slot, ns)) { c.y = y1; c.air = true; if (y1 < g1 - 0.15) { c.w = 1; c.why = 'jump'; return out(T, c, c.s = ns); } } // 沒飛過去，撞上後半截的斷面
    else if (glue) { c.y = g1; c.vy = 0; c.air = false; c.w = 0; } // 整台車吸在地上，不會彈起來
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
    if (T.open) drift(T, c, dt, k, lat, hold, Math.min(ns, T.len - 1e-6));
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
  function apex(T, c, s) {
    for (let d = 0; d < 14; d += 1) { const i = locate(T, Math.min(s + d, T.len - 0.01))[0], k = T.k[i]; if (!k) continue; const [lo, hi] = limits(T, s, c.slot), side = Math.sign(k * (offset(T, 1, s) - offset(T, 0, s))), to = side > 0 ? hi - 0.3 : lo + 0.3; return Math.max(-1, Math.min(1, (to - c.slot) * 1.2 - c.u * 0.25)); } return 0;
  }
  function drift(T, c, dt, k, lat, hold, ns) { // ns：這一格走完的位置
    const was = c.slot, grip = c.air ? 0.15 : 1;
    let st = c.st; if (!st && MAIN(c) && c.sp.sk.cut) st = apex(T, c, ns); // 折線切彎：沒有自己推方向時，自動切向下一個彎的內側
    let a = st * 17 * grip + Math.sin(c.t * (0.5 + c.form % 0.01 * 40) + c.form * 900) * 1.6 * grip;
    if (k && !c.air) a -= Math.sign(k) * Math.max(0, lat - hold * 0.45) * 0.13; // 彎道把車往外甩
    if (c.sk > 0) c.w = Math.min(c.w, 0.6); // 開放賽道：絕招發動中不會飛出去
    c.u = (c.u + a * dt) * Math.exp(-(c.air ? 0.4 : 2.6) * dt); c.slot += c.u * dt;
    const [lo, hi] = limits(T, ns, was), side = c.slot > hi ? 1 : c.slot < lo ? -1 : 0, lim = side > 0 ? hi : -lo;
    if (side && Math.abs(c.slot - side * lim) > Math.abs(c.u * dt) + 0.02) { c.slot -= side * Math.min(Math.abs(c.slot - side * lim), 8 * dt); if (c.u * side > 0) c.u = 0; } // 路變窄或進了隔板：順順地導進去
    else if (side) { // 撞到護欄彈回來
      const hit = Math.max(0, c.u * side); c.slot = side * lim; c.u = -side * hit * 0.45; c.v *= 1 - Math.min(0.06, hit * 0.01) - 0.02 * dt; if (hit > 2) c.bump = hit;
      if (T.line && hit > RAIL && !(c.sk > 0)) { c.w += (hit - RAIL) * 0.22; c.why = 'rail'; } // 撞太大力會翻過護欄
    }
  }
  /* 兩兩檢查。own(i) 為真的車才會被改動：連線時各人只算自己的車，對方的車等他的快照。
     重的車撞人比較有利；起跑 2 秒內怎麼撞都不會飛，4 秒後才是全力；過彎時被撞更容易飛。
     主動撞過去的人晃得少，被撞的人晃得多（看兩邊各出多少速度）。開絕招的人像四倍重、撞不倒，用力撞到誰誰就飛。回傳 [[i, j, 力道]…] */
  // 被推著前後移動。推過巨木斷口的邊緣就騰空；已經在斷口裡，不能被推上後半截
  function shove(T, c, x) {
    const was = holeAt(T, c.slot, c.s), now = holeAt(T, c.slot, c.s + x);
    if (was && !now) { if (c.y < LOG.low + T.h[locate(T, c.s)[0]]) return; } else if (now && !was && !c.air) { c.air = true; c.vy = 0; }
    c.s += x;
  }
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
        const put = (c, x) => { if (queue) x = Math.max(-0.07, Math.min(0.07, x)); if (c.s + x > 0 && c.s + x < T.len) shove(T, c, x); };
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
      const boom = a.boom > 0; if (boom && !a.upAt) a.boom -= dt; if (a.wait > 0 || a.done || !boom && (!MAIN(a) || flying(a))) return; const R = boom ? 4 : 2.6;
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
  const reach = (T, c, o) => { if (o.done || o.wait > 0 || o.sk > 0 || walled(T, c, o)) return false; const f = c.sp.sk.foe, d = o.s - c.s, e = Math.abs(o.slot - c.slot); return f && f.kind === 'back' ? d < -1 && d > -14 && e < 1.1 : f && f.kind === 'trail' ? d < -2 && d > -14 && e < 1.1 : f && f.kind === 'front' ? d > 1 && d < 12 && e < 1.4 : f && f.kind === 'quake' ? Math.abs(d) < 8 : Math.abs(d) < 2 && e < 2; };
  // 電腦推車：旁邊有車就擠、前面有車就繞或頂上去、平常走彎道內側。mad 0 到 1 是兇的程度
  function steer(T, c, cars, mad, r) {
    if (c.air || c.wait > 0) return 0; let near = null, best = 9;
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
  const bracing = (T, c) => c.air && laneOf(c.slot) > 0 && (zoneAt(T, c.s) || {}).tag === 'log'; // 從當下的位置就能判斷，連線兩邊才會一樣
  const autoPole = (c, lim) => c.pole > 0 && (c.brace || c.w > 0.25 || c.load > (lim || 0.95));
  // 前面 d 的距離沒有迴圈、跳台、顛簸
  const clear = (T, s, d) => { for (let e = 0; e <= d; e += 0.5) { const i = locate(T, s + e)[0]; if ('OHTB'.includes(T.kind[i])) return false; } return true; };
  // 電腦對手什麼時候用絕招：各試跑 7 秒，有用和沒用比一比，划算又不會飛才用。越接近終點越不挑
  function autoSkill(T, c, cars) {
    if (!canSkill(c) || !skillGate(T, c, cars) || (T.line ? legU(T, c) < 0.1 : c.lap < 1 && !(c.sp.sk.crest && !later(T, c))) || c.air || c.w > 0.1) return false;
    const run = use => { const x = { ...c, laps: [], log: [] }; let o = null, best = 99; if (use) { useSkill(x); if (x.sp.sk.lock && x.sp.sk.lock.need) for (const z of cars || []) { const d = prey(T, c, z); if (d && d < best) { best = d; o = z; } } } for (let n = 0; n < 840 && !x.done; n++) { if (use && x.sp.sk.lock && x.sp.sk.lock.need) { const gap = o ? progress(T, o) + o.v * n / 120 - progress(T, x) : -1; if (o && gap <= 0) { x.v += x.sp.sk.bite; o = null; } x.skK = o && gap < x.sp.sk.lock.far ? 1 : 0; } /* 估前車照現在的速度跑 */ if (T.line) x.brace = bracing(T, x); step(T, x, 1 / 120, autoPole(x, 0.9)); } return x; };
    const a = run(false), b = run(true); if (b.outs > c.outs) return false;
    const left = c.sp.sk.crest && !later(T, c) ? 0 : T.line ? 1 - legU(T, c) : (T.def.laps - (c.lap * T.len + c.s) / T.len) / (T.def.laps - 1); // 1 = 剛進第二圈，0 = 終點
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
    river: [R('釣魚伯的孫子', '#1a9c9c', '#ffffff', { motor: 'm4', gear: 'g2', roller: 'r3', tire: 't2', body: 'b2', battery: 'e2', chassis: 'c3' }, 0.96), R('單車隊長', '#c7d21c', '#111111', { motor: 'm4', gear: 'g2', roller: 'r3', tire: 't2', body: 'b2', battery: 'e2', extra: 'x3', chassis: 'c3' }, 0.92)],
    storm: [R('隔壁班班長', '#e9e9ee', '#c8a24a', { motor: 'm4', gear: 'g4', roller: 'r3', tire: 't2', body: 'b4', battery: 'e3', extra: 'x3', chassis: 'c3' }, 0.95), R('飛毛腿阿凱', '#ff4f9a', '#39d0ff', { motor: 'm4', gear: 'g2', roller: 'r4', tire: 't2', body: 'b4', battery: 'e3', extra: 'x3', chassis: 'c3' }, 0.90)],
    roof: [R('北區冠軍 雷', '#ffd400', '#111111', { motor: 'm5', gear: 'g3', roller: 'r3', tire: 't2', body: 'b4', battery: 'e3', chassis: 'c4' }, 0.943), R('衛冕者 黑羽', '#17181c', '#e5261f', { motor: 'm4', gear: 'g4', roller: 'r3', tire: 't4', body: 'b5', battery: 'e3', chassis: 'c4', extra: 'x2' }, 0.88)]
  };

  RIVALS.open = crowd(START, 5);

  // 零件免費模式的電腦車：tools/bots.js 找出來的穩定配法，依 PARTS 的順序
  const OPEN_BOTS = {
    shop: ['c4 b3 m5 g3 t2 r4 e3 x0', 'c3 b3 m5 g2 t3 r4 e3 x0'],
    temple: ['c3 b3 m5 g3 t2 r4 e2 x0', 'c2 b1 m5 g4 t2 r4 e2 x1'],
    school: ['c3 b4 m5 g3 t2 r4 e3 x3', 'c4 b4 m5 g4 t2 r3 e2 x1'],
    river: ['c4 b1 m5 g2 t4 r4 e2 x0', 'c4 b1 m5 g2 t2 r2 e2 x0'],
    storm: ['c4 b4 m5 g2 t2 r2 e2 x3', 'c3 b3 m4 g3 t4 r4 e3 x3'],
    roof: ['c4 b3 m5 g1 t2 r4 e3 x2', 'c4 b4 m4 g3 t2 r4 e3 x0'],
    open: ['c4 b4 m4 g3 t1 r4 e3 x2', 'c4 b3 m4 g2 t4 r4 e3 x2']
  };
  function botFor(track, n, open) {
    const r = RIVALS[track][n % 2]; if (!open) return r; const ids = OPEN_BOTS[track][n % 2].split(' ');
    return { ...r, build: Object.fromEntries(Object.keys(PARTS).map((k, i) => [k, ids[i]])), skill: n % 2 ? 0.95 : 0.92 };
  }

  /* 魔王賽：每條賽道一個魔王，車上就裝著那條賽道的特別零件。三個等級對應三顆星。
     用 tools/boss.js 的玩家配車與操作測試，每級玩家奪冠率目標為 45%～70% */
  const BOSS = {
    shop: ['文具店老闆', '#ff8a1f', '#17181c', [1.019, 'c1 b1 m1 gs1 t1 r1 e1 x0'], [1.012, 'c2 b1 m5 gs2 t2 r4 e3 x0'], [1.007, 'c2 b1 m5 gs3 ts2 rs2 es2 x0']],
    temple: ['夜市炸彈客', '#b3161f', '#ffd400', [0.985, 'c1 b1 m3 g3 ts1 r1 e1 x0'], [1.021, 'c4 b1 m5 g4 ts2 r4 e3 x0'], [1.017, 'c4 b1 m5 g4 ts3 r4 e3 x0']],
    school: ['體育組長', '#0f7a4a', '#ffffff', [1.01, 'c1 b1 m5 g3 t1 r3 e1 xs1'], [0.992, 'c2 b1 m5 g4 t2 r3 e3 xs2'], [0.998, 'cs2 b1 m5 g4 t2 r4 e3 xs3']],
    river: ['河堤車神', '#0b5fa8', '#7fe3ff', [0.98, 'c3 b1 m3 g4 t1 r3 es1 x0'], [0.976, 'c4 b1 m4 g4 ts1 r3 es2 x0'], [0.993, 'c4 b1 m4 g4 ts2 r3 es3 x0']],
    roof: ['頂樓樓管', '#5b2a86', '#ffd400', [1.03, 'c3 b4 m5 g4 t1 rs1 e2 x2'], [1.032, 'c3 b4 m5 g4 t1 rs2 e2 x2'], [1.028, 'c3 b4 m5 g4 t1 rs3 e2 x2']],
    storm: ['代課老師', '#17181c', '#39d0ff', [0.97, 'c3 b1 ms1 g3 t1 r3 e2 x3'], [0.96, 'cs1 b4 ms2 g2 t4 rs1 e2 x2'], [0.99, 'c3 b1 ms3 g3 t1 r3 e2 x3']],
    open: ['砂石車阿彪', '#c9a227', '#17181c', [0.823], [0.867], [0.89]]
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
    while (!c.done && n++ < 120 * 240) { if (use && !c.skUsed && use(T, c)) useSkill(c); if (T.line) c.brace = bracing(T, c); step(T, c, 1 / 120, autoPole(c, 0.9)); }
    return c;
  }
  root.SIM = { WALL, crests, nextCrest, onCrest, flatCut, skillGate, prey, bracing, holeAt, logCut, openTrack, HALF, WIDER, FIGHT, aimAt, zoneAt, laneOf, half, branch, walled, limits, LANE, FORK, RELAYS, SHELVED, LOG, SQUADS, trackOf, legU, partIds: ids, PASS, passGrade, PARTS, SKILLS, useSkill, canSkill, autoSkill, WIRES, START, TRACKS, RIVALS, RARE, rareOf, lookId, BOSS, bossOf, botFor, crowd, collide, tow, shock, reach, steer, LW, find, windMotor, spec, topSpeed, SHIFT, ease, tilt, slant, raise, HILL, loopAt, flatTrack, buildTrack, locate, offset, lift, ground, pose, warpPlan, flying, flyPose, MAIN, hurtBy, rng, mkCar, step, autoPole, launch, progress, rank, simulate };
})(typeof window === 'undefined' ? module.exports : window);
