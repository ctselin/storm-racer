/* 存檔：獎金、零件、改裝、成績。只放在玩家自己的瀏覽器 */
(function () {
  const KEY = 'bf4-save', hex = /^#[0-9a-f]{6}$/i, S = SIM;
  const fresh = () => ({ v: 1, name: '', money: 300, owned: Object.values(S.START), build: { ...S.START }, openBuild: { ...S.START, chassis: 'c3', body: 'b2', motor: 'm4', gear: 'g2', tire: 't2', roller: 'r3', battery: 'e2', extra: 'x1' }, customs: [], paints: {}, rank: {}, best: {}, test: {}, pity: {}, lost: {}, pole: 0, sound: true, music: true, slots: [null, null, null], team: [0, 1, 2], legs: {}, hold: null, relay: {}, cam: 0 });
  const defaults = fresh(), isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  let d = defaults;
  try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && j.v === 1) d = { ...defaults, ...j }; } catch (e) { /* 沒有存檔或無法讀取 */ }
  // 逐欄修復存檔，保留其餘進度；只有獎金接受純數字文字
  if (typeof d.money === 'string' && /^\d+$/.test(d.money)) d.money = Number(d.money);
  if (!Number.isFinite(d.money) || d.money < 0) d.money = defaults.money;
  if (typeof d.name !== 'string') d.name = defaults.name;
  d.owned = Array.isArray(d.owned) ? d.owned.filter(id => typeof id === 'string') : defaults.owned;
  for (const key of ['build', 'openBuild']) if (!isObject(d[key])) d[key] = defaults[key];
  if (!Number.isInteger(d.pole) || d.pole < 0) d.pole = defaults.pole;
  if (!Number.isInteger(d.cam) || d.cam < 0 || d.cam > 2) d.cam = defaults.cam;
  if (typeof d.sound !== 'boolean') d.sound = defaults.sound;
  if (typeof d.music !== 'boolean') d.music = defaults.music;
  function cleanRecords(key, valid) {
    if (!isObject(d[key])) d[key] = defaults[key];
    else for (const [id, value] of Object.entries(d[key])) if (!valid(value)) delete d[key][id];
  }
  cleanRecords('rank', n => Number.isInteger(n) && n > 0);
  for (const key of ['best', 'test']) cleanRecords(key, n => Number.isFinite(n) && n > 0);
  for (const [k, v] of Object.entries(isObject(d.relay) ? d.relay : {})) if (!isObject(v) || !(Number.isFinite(v.best) && v.best > 0 || v.best === 0)) delete d.relay[k]; else d.relay[k] = { win: !!v.win, best: v.best };
  if (!isObject(d.relay)) d.relay = {};
  if (!Array.isArray(d.team) || d.team.length !== 3 || d.team.some(n => ![-1, 0, 1, 2, 3].includes(n))) d.team = [0, 1, 2]; // 接力隊伍：第幾個存檔格，-1 是目前這台，3 是這一棒專用的車
  for (const key of ['pity', 'lost']) cleanRecords(key, n => Number.isInteger(n) && n >= 0);
  const customs = list => (Array.isArray(list) ? list : []).slice(0, 3).map(cleanMotor).filter(Boolean);
  function cleanMotor(m) {
    if (!m) return null;
    let w, t, q;
    try { w = m.wire | 0; t = Math.round(+m.turns); q = +m.q; } catch (e) { return null; }
    if (!S.WIRES[w] || !(t >= 20 && t <= S.WIRES[w].max) || !(q >= 0 && q <= 1)) return null;
    return Object.assign(S.windMotor(t, w, q), { id: typeof m.id === 'string' && /^w\d{1,15}$/.test(m.id) ? m.id : 'w0' });
  }
  const stock = id => { const [color, stripe, accent] = S.find('body', id).paint.split(' '); return { color, stripe, accent }; }; // 每款車殼的原廠配色
  // 三個存檔格：私人車可能還沒載入，車殼先留著 id，換上時才檢查
  const cleanSlot = x => isObject(x) && isObject(x.build) && Object.keys(S.PARTS).every(k => typeof x.build[k] === 'string' && x.build[k].length < 24) ? { build: Object.fromEntries(Object.keys(S.PARTS).map(k => [k, x.build[k]])), paint: Object.fromEntries(['color', 'stripe', 'accent'].map(k => [k, isObject(x.paint) && typeof x.paint[k] === 'string' && hex.test(x.paint[k]) ? x.paint[k] : S.find('body', x.build.body) ? stock(x.build.body)[k] : '#888888'])), motor: cleanMotor(x.motor) } : null;
  d.slots = [0, 1, 2].map(i => cleanSlot((Array.isArray(d.slots) ? d.slots : [])[i]));
  { const g = isObject(d.legs) ? d.legs : {}; d.legs = Object.fromEntries(['open', 'own'].map(k => [k, [0, 1, 2].map(i => cleanSlot((Array.isArray(g[k]) ? g[k] : [])[i]))])); }
  if (typeof d.relayFree !== 'boolean') d.relayFree = !Object.keys(d.rank).length; // 沒玩過單人的人，接力預設零件免費
  if (isObject(d.hold) && isObject(d.hold.build) && isObject(d.hold.paints)) { d[d.hold.open ? 'openBuild' : 'build'] = d.hold.build; d.paints = d.hold.paints; } d.hold = null; // 改接力車改到一半關掉網頁：把原本的車還回來
  // 別人傳來的車也走這裡：不合法的值一律換回預設
  function cleanCar(c) {
    c = c || {}; const b = {}, src = c.build || {}, motor = cleanMotor(c.motor);
    for (const k in S.PARTS) b[k] = S.find(k, src[k]) ? src[k] : S.START[k];
    if (motor) { motor.id = 'w0'; b.motor = 'w0'; }
    const p = c.paint || {}, f = (x, y) => typeof x === 'string' && hex.test(x) ? x : y, o = stock(b.body); if (S.find('body', b.body).lock) return { build: b, motor, paint: o };
    return { build: b, motor, paint: { color: f(p.color, o.color), stripe: f(p.stripe, o.stripe), accent: f(p.accent, o.accent) } };
  }
  d.customs = customs(d.customs);   for (const key of ['build', 'openBuild']) for (const k in S.PARTS) if ((!S.find(k, d[key][k]) || key === 'openBuild' && S.find(k, d[key][k]).star) && !(k === 'motor' && d.customs.some(m => m.id === d[key].motor))) d[key][k] = S.START[k];
  // 只檢查本機的車，不能拿自己的擁有清單去換掉對手的上蓋。
  const missingCode = id => (S.find('body', id) || {}).won === 'code' && !d.owned.includes(id);
  for (const b of [d.build, d.openBuild]) if (missingCode(b.body)) b.body = S.START.body;
  // 烤漆改成每款車殼各記一份；舊存檔調過的顏色留給當時裝的車殼
  { const p = {}, old = d.paint; if (old && JSON.stringify(old) !== JSON.stringify(stock('b1'))) d.paints = { [d.build.body]: old, [d.openBuild.body]: old, ...d.paints }; delete d.paint; for (const k in d.paints || {}) if (S.find('body', k)) p[k] = cleanCar({ build: { body: k }, paint: d.paints[k] }).paint; d.paints = p; }
  // 賽道改過形狀，舊的最佳時間就不能比了；名次與解鎖保留
  if (!isObject(d.rev)) d.rev = {};
  for (const t of S.TRACKS) if ((d.rev[t.id] || 1) !== (t.rev || 1)) { delete d.best[t.id]; delete d.test[t.id]; d.rev[t.id] = t.rev; }
  // STAMP：搬移或還原時換一次。別的分頁發現不一樣就停止存檔，才不會用舊進度蓋掉剛搬來的
  const STAMP = KEY + '-stamp', stampNow = () => { try { return localStorage.getItem(STAMP); } catch (e) { return null; } }, stamp = stampNow(); let shut = false;
  const stale = () => { if (!shut && stampNow() !== stamp) { shut = true; setTimeout(() => STORE.onmoved()); } return shut; }; if (typeof addEventListener === 'function') addEventListener('storage', e => { if (e.key === STAMP) stale(); });
  const save = () => { if (stale()) return; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 無痕模式 */ } };
  const buildOf = open => open ? d.openBuild : d.build;
  const myCar = open => { const b = buildOf(open), m = d.customs.find(x => x.id === b.motor); return cleanCar({ build: b, motor: m, paint: d.paints[b.body] }); };
  const paint = (open, key, value) => { const b = buildOf(open).body; if (S.find('body', b).lock) return; d.paints[b] = { ...stock(b), ...d.paints[b], [key]: value }; save(); };
  const unpaint = open => { delete d.paints[buildOf(open).body]; save(); };
  const specOf = car => S.spec(car.build, car.motor ? [car.motor] : []);
  const lookOf = car => ({ body: car.build.body, ...Object.fromEntries(['tire', 'roller', 'chassis', 'extra'].map(k => [k, S.lookId(k, car.build[k])])), ...car.paint });
  const owns = id => d.owned.includes(id) || !!(S.find('body', id) || {}).open; // 私人車庫讀到的車直接能用
  const dropGuest = () => { for (const b of [d.build, d.openBuild]) if ((S.find('body', b.body) || {}).as) b.body = S.START.body; save(); };
  function buy(cat, id) { const p = S.find(cat, id); if (!p || p.star || p.won || owns(id) || d.money < p.price) return false; d.money -= p.price; d.owned.push(id); save(); return true; }
  function gift(id) { if (!S.find('body', id) || d.owned.includes(id)) return false; d.owned.push(id); save(); return true; } // 代碼送的車
  function equip(cat, id, open) { if (!S.find(cat, id) && !(cat === 'motor' && d.customs.some(m => m.id === id))) return false; if (open && (S.find(cat, id) || {}).star) return false; if ((S.find(cat, id) || {}).won && !owns(id)) return false; if (!open && !owns(id) && !(cat === 'motor' && d.customs.some(m => m.id === id))) return false; buildOf(open)[cat] = id; save(); return true; }
  const WIND_COST = 200;
  const usable = id => { const p = S.find('body', id); return !!p && (!p.as || !!p.open) && !missingCode(id); }; // 私人車要連上車庫才能用
  function saveSlot(i, open) { if (!(i in d.slots)) return false; const b = buildOf(open), car = myCar(open); d.slots[i] = { build: { ...b }, paint: { ...car.paint }, motor: d.customs.find(m => m.id === b.motor) || null }; save(); return true; }
  // 換上存好的車。沒有的零件就維持現在裝的，回傳少了哪些；車殼本身不能用時整台不換，回傳 null
  function loadSlot(i, open) {
    const x = d.slots[i]; if (!x || !usable(x.build.body) || !open && !owns(x.build.body)) return null; const miss = [];
    for (const k in S.PARTS) if (buildOf(open)[k] !== x.build[k] && !equip(k, x.build[k], open)) miss.push((S.find(k, x.build[k]) || x.build[k][0] === 'w' && { name: '自己繞的馬達' } || S.PARTS[k]).name);
    d.paints[x.build.body] = { ...x.paint }; save(); return miss;
  }
  const inSlot = (i, open) => { const x = d.slots[i], b = buildOf(open), p = myCar(open).paint; return !!x && Object.keys(S.PARTS).every(k => x.build[k] === b[k]) && ['color', 'stripe', 'accent'].every(k => x.paint[k] === p[k]); };
  const slotCar = i => { const x = d.slots[i]; return x && usable(x.build.body) ? cleanCar(x) : null; };
  // 接力賽用的車：沒買過的零件換成目前裝著的；格子是空的或車還不能用就回傳 null
  const mode = open => open ? 'open' : 'own', legSrc = (n, open, leg) => n === 3 ? d.legs[mode(open)][leg] : d.slots[n];
  function teamCar(n, open, leg) {
    if (open) { const x = n < 0 ? null : legSrc(n, open, leg); if (n < 0) return myCar(true); if (!x || !usable(x.build.body)) return null; const b = {}; for (const k in S.PARTS) { const p = S.find(k, x.build[k]); b[k] = p && !p.star || k === 'motor' && x.motor ? x.build[k] : d.openBuild[k]; } return cleanCar({ build: b, motor: x.motor && b.motor === x.build.motor ? x.motor : d.customs.find(m => m.id === b.motor) || null, paint: x.paint }); } // 好友對戰「零件免費」：沒買過也能用，特別零件不能用
    if (n < 0) return myCar(false); const x = legSrc(n, open, leg); if (!x || !usable(x.build.body) || !owns(x.build.body)) return null; const b = {}, mine = m => d.customs.find(y => y.id === m); let motor = null;
    for (const k in S.PARTS) b[k] = owns(x.build[k]) || k === 'motor' && mine(x.build[k]) ? x.build[k] : d.build[k]; motor = mine(b.motor) || null;
    return cleanCar({ build: b, motor, paint: x.paint });
  }
  /* 改某一棒的車：先把現在的車收起來，換上那一棒的車讓車庫改；改完存成這一棒專用，再把原本的車還回來。不會動到三個存檔格 */
  function legOpen(leg, open) {
    const n = d.team[leg], src = n < 0 ? null : legSrc(n, open, leg), c = teamCar(n, open, leg), key = open ? 'openBuild' : 'build'; d.hold = { open, build: { ...d[key] }, paints: JSON.parse(JSON.stringify(d.paints)) };
    if (c) { const id = src && src.build.motor, b = { ...c.build }; if (b.motor === 'w0') b.motor = d.customs.some(m => m.id === id) ? id : n < 0 || !src ? d[key].motor : 'm1'; d[key] = b; d.paints[b.body] = { ...c.paint }; } save(); return JSON.stringify(myCar(open));
  }
  function legClose(leg, open, was) {
    if (!d.hold) return; const b = buildOf(open), car = myCar(open), key = open ? 'openBuild' : 'build'; if (JSON.stringify(car) !== was) { d.legs[mode(open)][leg] = { build: { ...b }, paint: { ...car.paint }, motor: d.customs.find(m => m.id === b.motor) || null }; d.team[leg] = 3; }
    d[key] = d.hold.build; d.paints = d.hold.paints; d.hold = null; if (d[key].motor[0] === 'w' && !d.customs.some(m => m.id === d[key].motor)) d[key].motor = 'm1'; save();
  }
  // 接力賽獎金：第一次贏拿全額，之後四成；輸了拿一成。回傳 { got, rec, up }
  function relayReward(key, base, win, time) { const r = d.relay[key] || { win: false, best: 0 }, up = win && !r.win, rec = time > 0 && (!r.best || time < r.best), got = Math.round(base * (up ? 1 : win ? 0.4 : 0.1) / 10) * 10; d.money += got; d.relay[key] = { win: r.win || win, best: rec ? time : r.best }; save(); return { got, rec, up }; }
  function addMotor(turns, wire, q, free) {
    if (d.customs.length >= 3 || (!free && d.money < WIND_COST)) return null;
    const m = cleanMotor({ turns, wire, q, id: 'w' + Date.now() }); if (!m) return null;
    if (!free) d.money -= WIND_COST; d.customs.push(m); save(); return m;
  }
  function dropMotor(id) { d.customs = d.customs.filter(m => m.id !== id); for (const b of [d.build, d.openBuild]) if (b.motor === id) b.motor = 'm1'; save(); }
  const unlocked = i => i === 0 || !!S.TRACKS[i].open || (d.rank[S.TRACKS[i - 1].id] || 9) <= 2;
  // 名次有進步拿全額，重跑拿四成
  const prize = (track, rank) => { const base = Math.round((track.prize[rank - 1] || 0) * 0.6 / 10) * 10; return rank < (d.rank[track.id] || 9) ? base : Math.round(base * 0.4 / 10) * 10; };
  function reward(track, rank, time) {
    const old = d.rank[track.id] || 9, got = prize(track, rank);
    d.money += got; d.rank[track.id] = Math.min(old, rank); const up = rank === 1 && old !== 1, rec = !!time && (!d.best[track.id] || time < d.best[track.id]); if (rec) d.best[track.id] = time; save(); return { got, rec, up };
  }
  // 魔王賽：一般賽拿過冠軍才開放。打贏四成機率掉落，連兩次沒掉，第三次保證掉。等級 = 手上的星數 + 1，最多 3
  const CHANCE = 0.4, SURE = 3;
  const stars = track => { const r = S.rareOf(track); return [3, 2, 1].find(n => d.owned.includes(r.id + n)) || 0; };
  const allStars = () => S.TRACKS.reduce((a, t) => a + (t.hide ? 0 : stars(t.id)), 0);
  const bossOpen = track => d.rank[track] === 1;
  const bossLevel = track => Math.min(3, stars(track) + 1);
  const sureIn = track => SURE - (d.pity[track] || 0); // 再贏幾場一定掉
  const bossEase = track => 1 - 0.02 * Math.min(5, d.lost[track] || 0); // 每輸一次魔王弱 2%，最多 10%，打贏就恢復
  const bossPrize = (track, rank) => Math.round((track.prize[rank - 1] || 0) * 0.24 / 10) * 10;
  function bossReward(track, rank, level, roll) {
    const got = bossPrize(track, rank), r = S.rareOf(track.id), had = stars(track.id); let drop = null; d.money += got; d.lost[track.id] = rank === 1 ? 0 : Math.min(5, (d.lost[track.id] || 0) + 1);
    if (rank === 1 && level === had + 1 && level <= 3) {
      if (roll < CHANCE || sureIn(track.id) <= 1) {
        drop = S.find(r.cat, r.id + level); d.owned.push(drop.id); d.pity[track.id] = 0;
        if (had && d.build[r.cat] === r.id + had) d.build[r.cat] = drop.id; // 正裝著低一星的，自動換成新的
      } else d.pity[track.id] = (d.pity[track.id] || 0) + 1;
    }
    const gift = rank === 1 && S.PARTS.body.prize.find(p => p.won === track.id && !d.owned.includes(p.id)) || null; if (gift) d.owned.push(gift.id); // 獎勵車：第一次打贏就送
    save(); return { got, drop, gift, cat: r.cat, miss: rank === 1 && !drop && had < 3 };
  }
  /* 搬移進度：把存檔壓成一段文字，另一台裝置貼上就接著玩。不經過伺服器；這台有金鑰匙就一起帶過去，音效設定不帶。
     換上之前先把這台原本的存檔留一份，可以還原；內容由開頭那段逐欄檢查，壞掉的欄位會換回預設 */
  const OLD = KEY + '-old', STAY = ['v', 'sound', 'music', 'cam', 'hold'], LIMIT = 200000;
  const sum = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(36).padStart(7, '0'); };
  const to64 = a => { let s = ''; for (const x of a) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, from64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function pour(bytes, stream) { // 邊解邊數，超過上限就停，不會被超大的內容拖垮
    const r = new Blob([bytes]).stream().pipeThrough(stream).getReader(), out = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > LIMIT) { r.cancel(); throw new Error('內容太大'); } out.push(value); }
    const a = new Uint8Array(n); let i = 0; for (const x of out) { a.set(x, i); i += x.length; } return a;
  }
  async function pack() {
    const base = fresh(), o = {}; for (const k in d) if (!STAY.includes(k) && JSON.stringify(d[k]) !== JSON.stringify(base[k])) o[k] = d[k];
    const V = window.VAULT; if (V && V.key && V.state !== 'error') o.gate = V.key;
    const raw = new TextEncoder().encode(JSON.stringify(o)); let body = 'A' + to64(raw); if (raw.length > 900 && window.CompressionStream) body = 'Z' + to64(await pour(raw, new CompressionStream('deflate'))); return body + '.' + sum(body);
  }
  // 可以貼整條連結，也可以只貼後面那段
  async function unpack(text) {
    let s = String(text); if (s.length > LIMIT) throw new Error('這段太長，不是搬移連結'); s = s.trim(); const at = s.lastIndexOf('#save='); if (at >= 0) s = s.slice(at + 6); const m = /^([AZ][\w-]+)\.([0-9a-z]{7})$/.exec(s); if (!m || sum(m[1]) !== m[2]) throw new Error('這段不完整，回原本那台再複製一次');
    if (m[1][0] === 'Z' && !window.DecompressionStream) throw new Error('這個瀏覽器太舊，更新之後再試'); let j;
    try { let a = from64(m[1].slice(1)); if (m[1][0] === 'Z') a = await pour(a, new DecompressionStream('deflate')); j = JSON.parse(new TextDecoder().decode(a)); } catch (e) { throw new Error('這段讀不出來，回原本那台再複製一次'); }
    if (!isObject(j)) throw new Error('這段讀不出來，回原本那台再複製一次'); const o = fresh(); for (const k of Object.keys(d)) if (!STAY.includes(k) && Object.prototype.hasOwnProperty.call(j, k)) o[k] = j[k]; for (const k of ['sound', 'music', 'cam']) o[k] = d[k];
    if (window.VAULT && VAULT.good(j.gate)) Object.defineProperty(o, 'gate', { value: j.gate }); /* 不可列舉，不會寫進存檔 */ return o;
  }
  // 幾筆一起換：中間有一筆寫不進去，就全部恢復原狀再回報錯誤，原本的進度和上次的備份都還在
  function swap(list) {
    const keys = Object.keys(list), was = keys.map(k => localStorage.getItem(k)), set = (k, v) => v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
    try { for (const k of keys) set(k, list[k]); } catch (e) { for (const k of keys) localStorage.removeItem(k); keys.forEach((k, i) => set(k, was[i])); throw e; }
    shut = true;
  }
  // 兩個都要在之後重新載入頁面
  function adopt(o) { if (stale()) throw new Error('別的分頁換過進度'); swap({ [OLD]: JSON.stringify(d), [KEY]: JSON.stringify(o), ...(window.VAULT && VAULT.take(o.gate)), [STAMP]: String(Date.now()) }); }
  const oldSave = () => { try { return JSON.parse(localStorage.getItem(OLD)); } catch (e) { return null; } };
  function undo() { const o = localStorage.getItem(OLD); if (!o || stale()) return false; swap({ [OLD]: JSON.stringify(d), [KEY]: o, ...(window.VAULT && VAULT.back()), [STAMP]: String(Date.now()) }); return true; }
  // 兩份進度對照用的重點
  const brief = o => ({ name: typeof o.name === 'string' ? o.name.slice(0, 8) : '', money: Number.isFinite(+o.money) ? Math.max(0, Math.round(+o.money)) : 0, wins: isObject(o.rank) ? S.TRACKS.filter(t => !t.hide && o.rank[t.id] === 1).length : 0, parts: Array.isArray(o.owned) ? new Set(o.owned).size : 0 });
  window.STORE = { onmoved() {}, pack, unpack, adopt, undo, oldSave, brief, stars, allStars, bossOpen, bossLevel, bossEase, sureIn, bossReward, get d() { return d; }, save, stock, paint, unpaint, buildOf, myCar, cleanCar, specOf, lookOf, owns, buy, gift, equip, saveSlot, loadSlot, inSlot, slotCar, teamCar, legOpen, legClose, relayReward, addMotor, dropMotor, dropGuest, unlocked, prize, reward, WIND_COST, reset() { d = fresh(); save(); } };
})();
