/* 存檔：獎金、零件、改裝、成績。只放在玩家自己的瀏覽器 */
(function () {
  const KEY = 'bf4-save', hex = /^#[0-9a-f]{6}$/i, S = SIM;
  const fresh = () => ({ v: 1, name: '', money: 300, owned: Object.values(S.START), build: { ...S.START }, openBuild: { ...S.START, chassis: 'c3', body: 'b2', motor: 'm4', gear: 'g2', tire: 't2', roller: 'r3', battery: 'e2', extra: 'x1' }, customs: [], paint: { color: '#f6f6f2', stripe: '#c20e28', accent: '#1649a7' }, rank: {}, best: {}, test: {}, pole: 0, sound: true, cam: 0 });
  let d = fresh();
  try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && j.v === 1) d = Object.assign(d, j); } catch (e) { /* 沒有存檔或無法讀取 */ }
  const customs = list => (Array.isArray(list) ? list : []).slice(0, 3).map(cleanMotor).filter(Boolean);
  function cleanMotor(m) {
    if (!m) return null; const w = m.wire | 0, t = Math.round(+m.turns), q = +m.q;
    if (!S.WIRES[w] || !(t >= 20 && t <= S.WIRES[w].max) || !(q >= 0 && q <= 1)) return null;
    return Object.assign(S.windMotor(t, w, q), { id: /^w\d{1,15}$/.test(m.id) ? m.id : 'w0' });
  }
  // 別人傳來的車也走這裡：不合法的值一律換回預設
  function cleanCar(c) {
    c = c || {}; const b = {}, src = c.build || {}, motor = cleanMotor(c.motor);
    for (const k in S.PARTS) b[k] = S.find(k, src[k]) ? src[k] : S.START[k];
    if (motor) { motor.id = 'w0'; b.motor = 'w0'; }
    const p = c.paint || {}, f = (x, y) => hex.test(x) ? x : y;
    return { build: b, motor, paint: { color: f(p.color, '#f6f6f2'), stripe: f(p.stripe, '#c20e28'), accent: f(p.accent, '#1649a7') } };
  }
  d.customs = customs(d.customs); const cc = cleanCar({ paint: d.paint }); d.paint = cc.paint;
  for (const key of ['build', 'openBuild']) for (const k in S.PARTS) if (!S.find(k, d[key][k]) && !(k === 'motor' && d.customs.some(m => m.id === d[key].motor))) d[key][k] = S.START[k];
  // 賽道改過形狀，舊的最佳時間就不能比了；名次與解鎖保留
  d.rev = d.rev || {}; for (const t of S.TRACKS) if ((d.rev[t.id] || 1) !== (t.rev || 1)) { delete d.best[t.id]; delete d.test[t.id]; d.rev[t.id] = t.rev; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 無痕模式 */ } };
  const buildOf = open => open ? d.openBuild : d.build;
  const myCar = open => { const b = buildOf(open), m = d.customs.find(x => x.id === b.motor); return cleanCar({ build: b, motor: m, paint: d.paint }); };
  const specOf = car => S.spec(car.build, car.motor ? [car.motor] : []);
  const lookOf = car => ({ body: car.build.body, tire: car.build.tire, roller: car.build.roller, chassis: car.build.chassis, extra: car.build.extra, ...car.paint });
  const owns = id => d.owned.includes(id);
  function buy(cat, id) { const p = S.find(cat, id); if (!p || owns(id) || d.money < p.price) return false; d.money -= p.price; d.owned.push(id); save(); return true; }
  function equip(cat, id, open) { if (!open && !owns(id) && !(cat === 'motor' && d.customs.some(m => m.id === id))) return false; buildOf(open)[cat] = id; save(); return true; }
  const WIND_COST = 200;
  function addMotor(turns, wire, q, free) {
    if (d.customs.length >= 3 || (!free && d.money < WIND_COST)) return null;
    const m = cleanMotor({ turns, wire, q, id: 'w' + Date.now() }); if (!m) return null;
    if (!free) d.money -= WIND_COST; d.customs.push(m); save(); return m;
  }
  function dropMotor(id) { d.customs = d.customs.filter(m => m.id !== id); for (const b of [d.build, d.openBuild]) if (b.motor === id) b.motor = 'm1'; save(); }
  const unlocked = i => i === 0 || (d.rank[S.TRACKS[i - 1].id] || 9) <= 2;
  // 名次有進步拿全額，重跑拿四成
  const prize = (track, rank) => { const base = track.prize[rank - 1] || 0; return rank < (d.rank[track.id] || 9) ? base : Math.round(base * 0.4 / 10) * 10; };
  function reward(track, rank, time) {
    const old = d.rank[track.id] || 9, got = prize(track, rank);
    d.money += got; d.rank[track.id] = Math.min(old, rank); const rec = !!time && (!d.best[track.id] || time < d.best[track.id]); if (rec) d.best[track.id] = time; save(); return { got, rec };
  }
  window.STORE = { get d() { return d; }, save, buildOf, myCar, cleanCar, specOf, lookOf, owns, buy, equip, addMotor, dropMotor, unlocked, prize, reward, WIND_COST, reset() { d = fresh(); save(); } };
})();
