/* 介面流程。凡是別人傳來的內容都要經過 esc() 或 textContent */
(function () {
  const $ = s => document.querySelector(s), ui = $('#ui'), S = SIM, st = () => STORE.d, KMH = 1.3, q = new URLSearchParams(location.search);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const yuan = n => n.toLocaleString('zh-Hant-TW') + ' 元', sec = t => t ? t.toFixed(2) + ' 秒' : '—';
  const flat = () => screen === 'title' && getComputedStyle(document.documentElement).getPropertyValue('--title-3d').trim() === 'off'; // 主題可以關掉標題頁的 3D
  let view, screen = 'title', race = null, kind = null, room = null, curTrack = 0, curBoss = 0, tab = 'motor', back = 'title', open = false, lastMode = null;
  let scale = 1, startAt = 0, solo = -4, last = performance.now(), frameT = 0, hud = {}, lampN = -1, callT = 0, ending = 0, busy = false, noTitle = false, toastT;
  try { view = new View($('#canvas')); } catch (e) { ui.innerHTML = `<p class="boot">${window.View && window.THREE ? '這個瀏覽器開不了 3D 畫面，換一個瀏覽器試試。' : '遊戲檔案沒有載入完整，重新整理一次試試。'}</p>`; throw e; }
  function toast(s) { $('#toast').textContent = s; clearTimeout(toastT); toastT = setTimeout(() => { $('#toast').textContent = ''; }, 3800); }

  // 車子小圖：沒畫過的先放同尺寸的底色，畫面出來後一格畫一張，換頁才不會卡住
  let shots = [], shotRun = 0; const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const shot = (look, w = 600, alt = '') => { if (view.thumbs.has(JSON.stringify(look) + w)) return `<img alt="${alt}" src="${view.thumb(look, w)}">`; shots.push([look, w]); return `<img alt="${alt}" data-shot="${shots.length - 1}" src="${BLANK}">`; };
  function shoot() {
    const list = shots, run = ++shotRun; let i = 0; shots = []; if (!list.length) return;
    const next = () => { if (run !== shotRun) return; const e = ui.querySelector(`[data-shot="${i}"]`); if (e) { try { e.src = view.thumb(...list[i]); } catch (x) { console.warn('小圖畫不出來', x.message); } e.removeAttribute('data-shot'); } if (++i < list.length) requestAnimationFrame(next); }; requestAnimationFrame(() => requestAnimationFrame(next));
  }
  // 首頁出來之後，先把選關縮圖和對戰頁的底圖抓好
  function early() {
    const list = [...S.TRACKS.filter(t => !t.hide).map(t => 'scene/card-' + t.id), 'scene/card-black', 'studio07/race-01'], next = () => { if (!list.length) return; const i = new Image(); i.onload = i.onerror = next; i.src = `theme/${list.shift()}.webp`; }; next(); next();
  }
  function draw(name, html) { // 重畫同一個畫面時保留捲動位置與焦點
    const k = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null, same = screen === name;
    const sc = same ? [...ui.querySelectorAll('.page,.garage')].map(e => e.scrollTop) : [];
    screen = name; document.body.dataset.screen = name; ui.innerHTML = html; noTitle = flat(); $('#view').hidden = noTitle; shoot();
    if (!same) return;
    ui.querySelectorAll('.page,.garage').forEach((e, i) => { e.scrollTop = sc[i] || 0; });
    const f = k && [...ui.querySelectorAll('[data-k]')].find(e => e.dataset.k === k); if (f) f.focus({ preventScroll: true });
  }
  const B = (act, label, cls, arg, more) => { const a = esc(arg == null ? '' : arg); return `<button type="button" class="${cls || ''}" data-act="${act}" data-arg="${a}" data-k="${act}${a}" ${more || ''}>${label}</button>`; };
  const off = v => v ? 'disabled' : '';

  const TIPS = {
    shop: '巷口路短，碳鋅電池輕、起步快。換耗電的馬達時，留意最後一圈還剩多少電。',
    temple: '連續 S 彎容易甩尾。鋁合金導輪比滾珠導輪抓得牢，彎中會多掉一點速度。',
    school: '水上彎道容易晃，下階梯又接急彎。標準胎抓地穩，海綿胎較輕。車子一晃就按導桿。',
    river: '進迴圈前先放開導桿。扭力馬達加速快，極速較低。鎳氫電池耐跑，但起步比鹼性電池慢。',
    storm: '連續兩個迴圈要保留速度。制震錘能穩住龍背跳台的落地，爬坡時也不會煞車。',
    roof: '超速齒爬長坡吃力，試試標準齒。俯衝接迴圈時若壓不住車身，可以加裝制震錘。'
  };
  const maps = {};
  // 高低剖面：橫軸是跑了多遠，縱軸是高度；虛線是交棒點
  function profile(T) {
    const top = Math.max(...T.e, 1), X = s => (s / T.len * 300).toFixed(1), Y = h => (40 - h / top * 32).toFixed(1); let d = 'M0 44'; for (let i = 0; i < T.n; i += 25) d += `L${X(T.s[i])} ${Y(T.e[i])}`;
    return `<svg class="up" viewBox="0 0 300 44" preserveAspectRatio="none" role="img" aria-label="高低起伏"><path d="${d}L300 44Z" fill="#3f8cff55" stroke="#8fc0ff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>${T.marks.map(m => `<path d="M${X(m)} 0V44" stroke="#ffd400" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>`).join('')}</svg>`;
  }
  function mapOf(id) {
    if (maps[id]) return maps[id];
    const T = S.buildTrack(S.trackOf(id)), my = T.line ? 3 : 1, xs = T.x, ys = T.y.map(y => -y * my), pad = Math.max(4, (Math.max(...xs) - Math.min(...xs)) / 60 * 2.6), x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, w = Math.max(...xs) - x0 + pad, h = Math.max(...ys) - y0 + pad;
    let d = ''; for (let i = 0; i < T.n; i += 4) d += (i ? 'L' : 'M') + xs[i].toFixed(1) + ' ' + ys[i].toFixed(1);
    return maps[id] = { loops: T.loops.map(l => { const p = S.pose(T, 1, l.s + l.len / 2); return [p.bx, -p.by * my]; }), box: [x0, y0, w, h].map(v => v.toFixed(1)).join(' '), marks: T.marks.concat(T.line ? T.goal : []).map(s => { const p = S.pose(T, 1, s); return [p.x, -p.y * my]; }), my, up: T.line ? profile(T) : '', d: d + (T.line ? '' : 'Z'), w };
  }
  function svgMap(id, dots, marks) {
    const m = mapOf(id), k = m.w / 60;
    return `<svg viewBox="${m.box}" role="img" aria-label="賽道形狀"><path class="r" d="${m.d}" fill="none" stroke-width="${(3.4 * k).toFixed(2)}" stroke-linejoin="round"/><path d="${m.d}" fill="none" stroke="#fff" stroke-width="${(1.7 * k).toFixed(2)}" stroke-linejoin="round"/>${m.loops.map(([x, y]) => `<circle class="loop" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(3.6 * k).toFixed(2)}" fill="none" stroke="#ffd400" stroke-width="${(1.5 * k).toFixed(2)}"><title>360 度迴圈</title></circle>`).join('')}${m.marks.map(([x, y], i) => { const end = i === m.marks.length - 1; return `<circle class="loop" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2 * k).toFixed(2)}" style="fill:${end ? '#e0233a' : '#3f8cff'};stroke:#fff" stroke-width="${(0.8 * k).toFixed(2)}"><title>${end ? '終點' : '交棒點'}</title></circle>`; }).join('')}${(dots || []).map(c => `<circle r="${(2.4 * k).toFixed(2)}" fill="${esc(c)}" stroke="#17181c" stroke-width="${(0.7 * k).toFixed(2)}"/>`).join('')}${(marks || []).map(m => crashMark(m, k)).join('')}</svg>`;
  }

  const whyText = w => ({ corner: '彎道甩出去', loopslow: '迴圈速度不夠，掉下來', loopfast: '迴圈衝太快，晃出去', downhill: '下坡衝太快，晃出去', hit: '被撞飛', rail: '撞上護欄翻出去', recoil: '開路氣砲後座力太大，翻車' })[w] || '跳台落地不穩';
  const crashMark = (m, k) => { const r = 3 * k, x = m.x, y = m.y, d = `M${(x - r).toFixed(1)} ${(y - r).toFixed(1)}L${(x + r).toFixed(1)} ${(y + r).toFixed(1)}M${(x + r).toFixed(1)} ${(y - r).toFixed(1)}L${(x - r).toFixed(1)} ${(y + r).toFixed(1)}`; return `<path class="crash under" d="${d}" fill="none" stroke-width="${(3.6 * k).toFixed(2)}" stroke-linecap="round"/><path class="crash" d="${d}" fill="none" stroke-width="${(2 * k).toFixed(2)}" stroke-linecap="round"><title>第 ${m.lap} 圈，${whyText(m.why)}</title></path>`; };
  const crashAt = (T, l) => { const p = S.pose(T, 1, l.s); return { ...l, x: p.x, y: -p.y * (T.line ? 3 : 1) }; };

  // ---- 標題、選關 ----
  // 正在改接力的第幾棒；離開車庫時一定要收尾，原本的車才會還回來
  let leg = null;
  function leaveLeg() { if (!leg) return; const x = leg; leg = null; STORE.legClose(x.n, x.open, x.was); }
  function editLeg(n, free, from) { leaveLeg(); open = free; back = from; leg = { n, open: free, was: STORE.legOpen(n, free) }; garage(); }
  function title() {
    leaveLeg(); closeRace(); open = false;
    draw('title', `<div class="title"><div><h1>飆風四驅</h1><p>改車、繞馬達，跟朋友分個高下</p></div><nav>${B('join', '跟朋友對戰', 'hot')}${B('map', '單人闖關')}${B('garage', '我的車庫')}${B('sound', st().sound ? '聲音：開' : '聲音：關')}${B('music', '音樂：' + (st().music ? '開' : '關'))}${B('move', '搬移進度')}${window.CODES && CODES.show ? B('code', '輸入代碼') : ''}</nav></div>`);
    if (noTitle) view.clear(); else view.garage(STORE.lookOf(STORE.myCar(false))); // 主題用照片當首頁時不建 3D，開得比較快
  }
  const star = n => `<span class="stars" aria-label="${n} 顆星">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
  // 選關卡片下半：魔王賽和它掉的特別零件
  function bossCard(t, i) {
    const r = S.rareOf(t.id), n = STORE.stars(t.id), lv = STORE.bossLevel(t.id), b = S.bossOf(t.id, lv, STORE.myCar(false).build), ok = STORE.bossOpen(t.id);
    const say = !ok ? '先拿到這條賽道的冠軍，才能挑戰魔王' : n === 3 ? '三顆星收齊了，還是可以再打' : STORE.sureIn(t.id) === 1 ? '下一次打贏，一定掉落！' : `打贏四成機率掉 ${lv} 星，最多再贏 ${STORE.sureIn(t.id)} 場一定掉`;
    return `<div class="boss ${ok ? '' : 'shut'}">${shot(STORE.lookOf(rivalCar(b)))}<div><b>${b.name}${ok ? `　${lv} 級` : ''}</b><span class="loot">${S.PARTS[r.cat].name}「${r.name}」${star(n)}</span><small>${say}${S.PARTS.body.prize.filter(p => p.won === t.id && !STORE.owns(p.id)).map(p => `。第一次打贏，直接送「${p.name}」`).join('')}</small></div>${ok ? B('boss', '挑戰魔王', 'fight', i) : ''}</div>`;
  }
  const rivalCar = v => STORE.cleanCar({ build: v.build, paint: { color: v.color, stripe: v.stripe, accent: '#ffd400' } });
  function map(go) {
    leaveLeg(); closeRace(); open = false;
    const card = (t, i) => {
      const ok = STORE.unlocked(i), r = st().rank[t.id];
      const foes = ok ? `<div class="rivals">${S.RIVALS[t.id].map(v => `<figure>${shot(STORE.lookOf(rivalCar(v)))}<figcaption>${v.name}</figcaption></figure>`).join('')}</div>` : '';
      return `<section data-track="${esc(t.id)}" class="track ${ok ? '' : 'lock'}"><h2>${t.name}</h2>${svgMap(t.id)}<p>${t.desc}</p>${ok && TIPS[t.id] && !(r <= 2) ? `<p class="hint">${TIPS[t.id]}</p>` : ''}${foes}<p><b>${t.laps} 圈，這次奪冠可領 ${yuan(STORE.prize(t, 1))}</b>${r === 1 ? '<br>已經拿過冠軍，重跑領四成' : ''}${r ? `<br>最佳名次第 ${r} 名${st().best[t.id] ? '，' + sec(st().best[t.id]) : ''}` : ''}</p><div class="go">${ok ? B('solo', '出賽', 'hot', i) : '<b>上一關拿到前兩名就能參加</b>'}</div>${ok ? bossCard(t, i) : ''}</section>`;
    };
    draw('map', `<header class="bar">${B('title', '回首頁')}<h1>單人闖關</h1><span class="money"><span class="got">特別零件 ★${STORE.allStars()}／${S.TRACKS.filter(t => !t.hide).length * 3}</span>　獎金 ${yuan(st().money)}</span>${B('garage', '改車', 'pri')}</header><div class="page"><nav class="jump">${B('jump', '一般賽道', '', 'one')}${B('jump', '接力賽道', '', 'relay')}</nav><div class="tracks" id="t-one">${S.TRACKS.map((t, i) => t.hide ? '' : card(t, i)).join('')}</div><h2 class="part2" id="t-relay">接力賽道</h2>${teamCard(st().relayFree)}<div class="tracks">${S.RELAYS.map(relayCard).join('')}</div></div>`);
    if (go === 'relay') jump('relay');
  }
  const atRelay = () => { const e = $('#t-relay'), p = e && e.closest('.page'); return !!p && p.scrollTop > e.offsetTop - p.offsetTop - 300; };
  const jump = id => { const e = $('#t-' + id), p = e && e.closest('.page'); if (p) p.scrollTop = id === 'one' ? 0 : e.offsetTop - p.offsetTop - 8; };

  // ---- 車庫 ----
  // 名稱、算法、量表下限、量表上限、小數位
  const STATS = [['極速', sp => S.topSpeed(sp) * KMH, 14, 42, 1], ['加速', sp => sp.fs / sp.mass, 6, 30, 1], ['過彎', sp => sp.hold, 45, 112, 0], ['跳台', sp => sp.stab, 0, 10, 1], ['續航', sp => sp.cap / sp.draw, 30, 160, 0], ['重量', sp => sp.mass, 130, 220, 0]];
  const stats = car => { const sp = STORE.specOf(car); return STATS.map(s => s[1](sp)); };
  function diff(car, now, cat, p) {
    const b = { build: { ...car.build, [cat]: p.id }, motor: cat === 'motor' ? (p.custom ? p : null) : car.motor }, n = stats(b);
    return STATS.map((s, i) => { const d = +(n[i] - now[i]).toFixed(s[4]); if (!d) return ''; const good = s[0] === '重量' ? d < 0 : d > 0; return `<span class="${good ? 'up' : 'down'}">${s[0]} ${d > 0 ? '+' : '−'}${Math.abs(d)}</span>`; }).filter(Boolean).join('　') || '性能相同';
  }
  // 三個存檔格：整台車的上蓋、零件、烤漆一起存
  function slots() {
    return `<section class="slots" aria-label="存好的車">${[0, 1, 2].map(i => { const car = STORE.slotCar(i), x = st().slots[i], on = STORE.inSlot(i, open), p = car && S.find('body', x.build.body);
      return `<div class="slot ${on ? 'on' : ''}">${car ? `<img alt="" src="${view.thumb(STORE.lookOf(car), 600)}">` : `<span class="empty">${x ? '車還沒載入' : '空的'}</span>`}<b>${i + 1}．${p ? esc(p.name) : x ? '私人車' : '還沒存'}</b>${x ? on ? '<button type="button" disabled>使用中</button>' : B('slotLoad', '換上', 'pri', i) : ''}${on ? '' : B('slotSave', x ? '改存現在這台' : '存這台', 'save', i)}</div>`; }).join('')}</section>`;
  }
  function garage() {
    closeRace(); const go = room ? leg || back === 'lobby' ? room.isHost ? ['netGo', room.room.players.every(p => p.ready) ? '開跑' : '回房間等人'] : ['netGo', '準備好了'] : null : leg ? ['relayGo', '出賽', curRelay] : STORE.unlocked(curTrack) ? ['solo', '出賽', curTrack] : null;
    const where = leg && !room ? `<p>出賽：${S.RELAYS[+curRelay.split(':')[0]].name}，對上${S.SQUADS[+curRelay.split(':')[1]].name}</p>` : !room && go ? `<p>出賽：${S.TRACKS[curTrack].name}</p>` : '';
    const legs = leg ? `<nav class="legs" aria-label="改哪一棒">${[0, 1, 2].map(n => B('leg', `第${NTH[n]}棒<small>${esc(carName(n === leg.n ? STORE.myCar(open) : legCar(n, open)))}</small>`, '', n, `aria-pressed="${n === leg.n}"`)).join('')}</nav>` : '';
    const b = STORE.buildOf(open), car = STORE.myCar(open), now = stats(car), full = st().customs.length >= 3, poor = !open && st().money < STORE.WIND_COST;
    view.garage(STORE.lookOf(car));
    const face = p => STORE.lookOf(STORE.cleanCar({ build: { ...car.build, body: p.id }, paint: st().paints[p.id] })); // 上蓋卡片直接用 3D 車當圖
    const part = p => {
      const on = b[tab] === p.id, own = (open && !p.won) || p.custom || STORE.owns(p.id);
      const btn = on ? '<button type="button" disabled>使用中</button>' : own ? B('equip', '裝上', '', p.id) : B('buy', `買並裝上<small>${yuan(p.price)}</small>`, 'buy', p.id, off(st().money < p.price));
      return `<article data-part="${esc(p.look || p.id)}" class="part ${p.star ? 'rare' : ''} ${on ? 'on' : ''}${tab === 'body' ? ' face' : ''}"><h3>${p.name}${p.star ? ' ' + star(p.star) : ''}</h3><p>${p.note}${p.sk ? `<span class="sk">絕招「${esc(p.sk.name)}」${p.sk.note}</span>` : ''}${p.rpm ? `，轉速 ${p.rpm}、扭力 ${p.tq}` : ''}</p><p class="diff">${on ? '現在裝的' : diff(car, now, tab, p)}</p>${btn}</article>${p.custom && !on ? B('drop', '丟掉上面這顆馬達', '', p.id) : ''}`;
    };
    // 特別零件：有就放最前面（只列最高星），沒有就告訴玩家去哪裡打
    const rare = () => { const r = S.RARE.find(x => x.cat === tab); if (open || !r) return ''; const n = STORE.stars(r.track), t = S.TRACKS.find(x => x.id === r.track); return n ? part(S.find(tab, r.id + n)) : t.hide ? '' : `<article data-part="${r.look}" class="part rare none"><h3>${r.name} ${star(0)}</h3><p>${r.note}</p><p class="diff">買不到。打贏「${t.name}」的魔王才會掉</p></article>`; };
    const gifts = () => tab !== 'body' ? '' : S.PARTS.body.prize.filter(p => p.won !== 'code' || STORE.owns(p.id)).map(p => STORE.owns(p.id) ? part(p) : `<article data-part="${p.id}" class="part rare none face"><h3>${p.name}</h3><p>${p.note}</p><p class="diff">買不到。打贏「${S.trackOf(p.won).name}」的魔王就送</p></article>`).join('');
    const list = tab === 'paint' && S.find('body', b.body).lock ? `<div class="card stack"><h2>烤漆</h2><p>${S.find('body', b.body).name}的顏色是固定的，不能改。想換顏色，先換一款上蓋。</p></div>` : tab === 'paint'
      ? `<div class="card stack"><h2>烤漆</h2><div class="paint">${[['color', '車身'], ['stripe', '線條'], ['accent', '點綴']].map(a => `<label><input type="color" id="c-${a[0]}" data-paint="${a[0]}" value="${car.paint[a[0]]}">${a[1]}</label>`).join('')}</div><p>換顏色不用錢，朋友也看得到。每款上蓋各記一組顏色。</p>${B('unpaint', '換回原廠配色')}</div>`
      : rare() + S.PARTS[tab].items.concat(tab === 'motor' ? st().customs : tab === 'body' ? VAULT.cars() : []).map(part).join('') + gifts() + (tab === 'body' ? vaultCard() : '');
    const wind = tab === 'motor' ? `<div class="card blue stack"><h2>自己繞馬達</h2><p>圈數少轉得快，圈數多力氣大。繞得越整齊，馬達越強。最多留三顆。</p>${B('wind', full ? '已經有三顆了，先丟掉一顆' : open ? '開始繞線' : `開始繞線，${yuan(STORE.WIND_COST)}`, 'pri', null, off(full || poor))}</div>` : '';
    const rookie = !open && !st().customs.length && st().owned.length <= Object.keys(S.START).length;
    const hint = rookie ? `<div class="hint"><p>第一次改車：你有 ${yuan(st().money)}，可以換 ${yuan(S.find('gear', 'g2').price)}的標準齒，或花 200 元自己繞一顆馬達。</p><div class="row">${B('tab', '看齒輪', '', 'gear')}${B('wind', '繞馬達')}</div></div>` : '';
    draw('garage', `<header class="bar">${B('leaveGarage', { lobby: '回房間', map: '回選關', title: '回首頁', relay: '回接力賽' }[back])}<h1>${leg ? `改第${NTH[leg.n]}棒的車` : open ? '對戰用車' : '我的車庫'}</h1><span class="money">${open ? '零件全部免費' : '獎金 ' + yuan(st().money)}</span>${back === 'lobby' || leg ? '' : B('test', '試跑', 'pri')}${go ? B(go[0], go[1], 'hot', go[2]) : ''}</header>
      <section class="garage" aria-label="零件"><div class="tabs">${Object.entries(S.PARTS).map(([k, v]) => B('tab', v.name, '', k, `aria-pressed="${tab === k}"`)).join('')}${B('tab', '烤漆', '', 'paint', `aria-pressed="${tab === 'paint'}"`)}</div>${legs}${where}${slots()}${hint}${wind}${list}</section>
      <section class="stats" aria-label="性能">${STATS.map((s, i) => `<div class="stat"><span>${s[0]}</span><span class="meter"><i style="width:${Math.max(4, Math.min(100, (now[i] - s[2]) / (s[3] - s[2]) * 100)).toFixed(0)}%"></i></span><b>${now[i].toFixed(s[4])}</b></div>`).join('')}</section>`);
    if (tab === 'body') faces(S.PARTS.body.items.concat(S.PARTS.body.prize, VAULT.cars()).map(p => [p.id, face(p)]));
  }
  // 私人車庫：金鑰只存在這台裝置
  function vaultCard() {
    const n = VAULT.cars().length;
    return `<div class="card stack vault"><h2>私人車庫</h2>${VAULT.key ? `<p>${VAULT.state === 'on' ? `已連上，多了 ${n} 台車。` : esc(VAULT.msg || '連線中…')}</p><div class="row">${VAULT.state === 'on' ? '' : B('vaultRetry', '再試一次', 'pri')}${B('vaultOut', '這台裝置登出')}</div>`
      : `<p>${n ? `本機開發模式，已載入 ${n} 台車。` : '有金鑰匙的人可以多拿到一些車。金鑰只會存在這台裝置。'}</p><label>金鑰匙<input id="v-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="200"></label><p class="red" id="v-msg" role="alert"></p>${B('vaultIn', '連線', 'pri')}`}</div>`;
  }
  async function vaultIn() {
    const key = $('#v-key').value.trim(), b = ui.querySelector('[data-act=vaultIn]'); if (!key) { $('#v-msg').textContent = '先貼上金鑰匙'; return; }
    b.disabled = true; $('#v-msg').textContent = '連線中…';
    try { await VAULT.connect(key); SOUND.good(); } catch (e) { if ($('#v-msg')) { $('#v-msg').textContent = e.message; b.disabled = false; } }
  }
  VAULT.onchange = () => { view.thumbs.clear(); view.key = null; /* 代用車變成真車時，外觀設定沒變也要重畫 */ if (screen === 'garage') garage(); else if (screen === 'lobby' && room) lobby(); };
  // 一格畫一張，車多也不會卡住畫面；畫過的有快取
  let faceRun = 0;
  function faces(list) {
    const run = ++faceRun, next = () => {
      if (run !== faceRun || screen !== 'garage') return; let slow = false;
      while (list.length && !slow) { const [id, look] = list.shift(), el = ui.querySelector(`[data-part="${id}"]`); if (!el) continue; slow = !view.thumbs.has(JSON.stringify(look) + 240); el.style.setProperty('--sheet', `url(${view.thumb(look, 240)})`); }
      if (list.length) requestAnimationFrame(next);
    }; next();
  }
  function windUI() {
    let wire = 1, turns = 35, pos = 0, run = false, raf = 0; const got = [], d = document.createElement('dialog'), e = s => d.querySelector(s), avg = () => got.reduce((a, b) => a + b, 0) / got.length;
    d.innerHTML = `<div class="stack"><h2>自己繞馬達</h2><div class="row">${S.WIRES.map((w, i) => `<button type="button" data-w="${i}">${w.name}</button>`).join('')}</div><label for="w-turns">圈數：<b id="w-n"></b></label><input type="range" id="w-turns" min="20" max="50" value="35"><p id="w-out"></p><div class="wind" aria-hidden="true"><u></u><i></i></div><p id="w-msg" role="status">選好線和圈數，再按「開始繞」。指針經過黃色區時按下，要按三次。</p><div class="row"><button type="button" class="pri" id="w-go">開始繞</button><button type="button" id="w-x">取消</button></div></div>`;
    document.body.append(d);
    const sync = () => {
      const r = e('#w-turns'); r.max = S.WIRES[wire].max; turns = Math.min(turns, +r.max); r.value = turns; r.disabled = run; e('#w-n').textContent = turns + ' 圈';
      d.querySelectorAll('[data-w]').forEach((b, i) => { b.setAttribute('aria-pressed', i === wire); b.disabled = run; });
      const m = S.windMotor(turns, wire, got.length ? avg() : 0.5); e('#w-out').textContent = `預估轉速 ${m.rpm}、扭力 ${m.tq}、耗電 ${m.draw}`;
    };
    const loop = t => { pos = (Math.sin(t / (520 - got.length * 90)) + 1) / 2; e('.wind i').style.left = `calc(${pos * 100}% - ${pos * 6}px)`; raf = requestAnimationFrame(loop); };
    const end = () => { cancelAnimationFrame(raf); d.close(); d.remove(); garage(); };
    d.addEventListener('click', ev => { const w = ev.target.dataset.w; if (w != null && !run) { wire = +w; sync(); } });
    e('#w-turns').oninput = ev => { turns = +ev.target.value; sync(); }; e('#w-x').onclick = end; d.oncancel = ev => { ev.preventDefault(); end(); };
    e('#w-go').onclick = () => {
      if (got.length >= 3) return end();
      if (!run) { run = true; sync(); e('#w-go').textContent = '繞！'; raf = requestAnimationFrame(loop); return; }
      const s = Math.max(0, 1 - Math.max(0, Math.abs(pos - 0.5) - 0.02) * 2.4); got.push(s); if (s > 0.85) SOUND.good(); else SOUND.click(); e('#w-msg').textContent = `第 ${got.length} 次：${Math.round(s * 100)} 分`; sync();
      if (got.length < 3) return;
      cancelAnimationFrame(raf); const m = STORE.addMotor(turns, wire, avg(), open);
      if (m) { STORE.equip('motor', m.id, open); e('#w-msg').textContent = `完成！整齊度 ${Math.round(m.q * 100)} 分，轉速 ${m.rpm}、扭力 ${m.tq}，已經裝上車。`; }
      e('#w-go').textContent = '回車庫'; e('#w-x').hidden = true;
    };
    sync(); d.showModal();
  }

  // ---- 輸入代碼（朋友版）----
  function codeUI() {
    const d = document.createElement('dialog'), e = s => d.querySelector(s);
    d.innerHTML = `<form class="stack"><h2>輸入代碼</h2><label for="c-in">代碼</label><input id="c-in" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false"><p id="c-msg" role="status"></p><button class="hot">送出</button><button type="button" id="c-x">關閉</button></form>`;
    document.body.append(d); d.onclose = () => d.remove(); e('#c-x').onclick = () => d.close();
    e('form').onsubmit = ev => {
      ev.preventDefault(); const k = e('#c-in').value.normalize('NFKC').trim().toLowerCase(), id = Object.prototype.hasOwnProperty.call(CODES.list, k) ? CODES.list[k] : null, p = id && S.find('body', id);
      if (!p) { SOUND.bad(); e('#c-msg').textContent = k ? '沒有這個代碼，再看一次有沒有打錯' : '先輸入代碼'; e('#c-in').select(); return; }
      const first = STORE.gift(id); SOUND.good(); const look = { ...STORE.lookOf(STORE.myCar(false)), body: id, ...STORE.stock(id) };
      d.innerHTML = `<div class="stack"><h2>${first ? `「${p.name}」來了！` : `「${p.name}」已經在你的車庫裡`}</h2><img class="gift" alt="${p.name}" src="${view.thumb(look)}"><p>${p.note}</p><button type="button" class="hot" id="c-go">開${p.name}進車庫</button><button type="button" id="c-x">先不用</button></div>`;
      e('#c-x').onclick = () => d.close(); e('#c-go').onclick = () => { d.close(); act.garage(); STORE.equip('body', id, false); garage(); };
    };
    d.showModal();
  }

  const lockedWhy = i => { const id = st().slots[i].build.body, p = S.find('body', id), code = Object.values(CODES.list).includes(id), boss = p && S.trackOf(p.won); return code ? `這台車還沒解鎖，先在首頁輸入代碼${boss ? '，或打贏「' + boss.name + '」的魔王' : ''}` : boss ? `打贏「${boss.name}」的魔王才拿得到這台車` : STORE.slotCar(i) ? '這裡還沒買這款上蓋，先買才能換上' : '這台車現在不能用，先連上私人車庫'; };

  // ---- 搬移進度 ----
  const moveLink = async () => { const u = new URL(location.href); u.search = ''; u.searchParams.set('openExternalBrowser', '1'); /* 在 LINE 裡點開時改用平常的瀏覽器，進度才會存對地方 */ u.hash = 'save=' + await STORE.pack(); return u.href; };
  const briefCard = (t, b) => `<div class="save"><b>${t}</b><span>${b.name ? esc(b.name) : '還沒取名字'}</span><span>獎金 ${yuan(b.money)}</span><span>冠軍 ${b.wins} 關</span><span>零件 ${b.parts} 個</span></div>`;
  let incoming = null;
  function moveUI(msg) {
    leaveLeg(); closeRace(); const old = STORE.oldSave();
    draw('move', `<header class="bar">${B('title', '回首頁')}<h1>搬移進度</h1></header><div class="page"><div class="narrow stack">${msg ? `<p class="card" role="alert"><b>${esc(msg)}</b></p>` : ''}
      ${incoming ? `<div class="card stack"><h2>要換成這份進度嗎？</h2><div class="saves">${briefCard('這台現在的', STORE.brief(st()))}${briefCard('搬過來的', STORE.brief(incoming))}</div><p>換過之後，這台現在的進度會留一份，隨時可以還原。</p>${B('moveYes', '換成搬過來的進度', 'hot')}${B('moveNo', '不要換')}</div>` : `
      <div class="card stack"><h2>1. 在原本那台</h2><p>按下面的按鈕，把連結傳給自己，例如 LINE 的 Keep 筆記或 email。</p>${B('moveOut', navigator.share ? '傳送搬移連結' : '複製搬移連結', 'hot')}${navigator.share ? B('moveCopy', '只要複製連結') : ''}</div>
      <div class="card stack"><h2>2. 在新的那台</h2><p>直接打開那條連結就可以。打不開的話，把連結貼在這裡。</p><label for="m-in">搬移連結</label><input id="m-in" autocomplete="off" autocapitalize="off" spellcheck="false">${B('moveIn', '看看這份進度', 'pri')}</div>
      ${old ? `<div class="card stack"><h2>還原</h2><p>回到這台上次換掉的那份進度。</p>${briefCard('上次換掉的', STORE.brief(old))}${B('moveBack', '還原這份進度')}</div>` : ''}
      <p class="note">連結裡有你的車庫、獎金和闖關進度，不要公開貼出來。兩台不會自動同步，<wbr>換裝置玩之前要再搬一次。</p>`}</div></div>`);
  }
  let moveN = 0; // 讀到一半換頁、開賽或又貼了另一條，舊的結果就不要了
  async function moveRead(text) { const n = ++moveN, at = screen, ok = () => n === moveN && at === screen && !race && !room && !busy; try { const o = await STORE.unpack(text); if (ok()) { incoming = o; moveUI(); } } catch (e) { if (ok()) { incoming = null; moveUI(e.message); } } }
  STORE.onmoved = () => { if (race) toast('別的分頁換過進度，這場不會存檔'); else location.reload(); };
  async function moveOut(share) {
    let url; try { url = await moveLink(); } catch (e) { return toast('這個瀏覽器太舊，做不出搬移連結'); } if (share && navigator.share) { try { await navigator.share({ title: '飆風四驅 搬移進度', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); toast('連結複製好了，傳給自己，再到另一台打開'); } catch (e) { const i = $('#m-in'); if (i) { i.value = url; i.select(); } toast('沒辦法自動複製，請複製下面格子裡的連結'); }
  }
  const fromLink = () => { const m = /^#save=(.+)$/.exec(location.hash); if (!m) return false; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* 拿不掉也能用 */ } if (race || room || busy) { toast('比賽或房間裡不能搬移，離開後再打開一次連結'); return false; } moveRead(m[1]); return true; }; // 讀完就從網址拿掉

  // ---- 好友房間 ----
  function joinUI(msg) {
    leaveLeg(); closeRace(); const code = (q.get('room') || '').replace(/\D/g, '').slice(0, 4);
    draw('join', `<header class="bar">${B('title', '回首頁')}<h1>跟朋友對戰</h1></header><div class="page"><div class="narrow stack">${msg ? `<p class="card" role="alert"><b>${esc(msg)}</b></p>` : ''}
      <div class="card stack"><label for="j-name"><b>你的名字</b></label><input id="j-name" maxlength="8" autocomplete="nickname" value="${esc(st().name)}" placeholder="最多 8 個字"></div>
      <div class="card stack"><h2>加入房間</h2><label for="j-code">朋友給你的 4 位數房號</label><input id="j-code" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(code)}">${B('enter', '加入', 'hot')}</div>
      <div class="card stack"><h2>自己開房間</h2><p>開好之後把房號或連結傳給朋友，一場最多 3 人。</p>${B('host', '開房間', 'pri')}</div>
      <p class="note">連線時，同房的人可以看到彼此的網路位址，<wbr>請只跟認識的人玩。</p></div></div>`);
  }
  async function connect(host) {
    if (busy) return; const code = $('#j-code').value.trim(); if (!host && !/^\d{4}$/.test(code)) return toast('房號是 4 個數字');
    st().name = $('#j-name').value.trim().slice(0, 8); STORE.save(); const name = NET.cleanName(st().name), car = STORE.myCar(true), team = myTeam(true), link = NET.link(q.get('net'));
    busy = true; ui.querySelectorAll('button').forEach(b => { b.disabled = true; }); $('#toast').textContent = '連線中…'; clearTimeout(toastT);
    try { room = host ? await NET.Room.host(link, name, car, team) : await NET.Room.join(link, code, name, car, team); }
    catch (e) { link.close(); busy = false; $('#toast').textContent = ''; return joinUI(e.message || '連線失敗，再試一次'); }
    busy = false; $('#toast').textContent = ''; lastMode = 'open'; open = true;
    room.cb = { onroom, onstart: netStart, onsnap: (f, a) => { if (race && kind === 'net') race.apply(f, a); }, onresult: netResult, onclose: why => {
      const x = room; room = null; if (x) x.leave();
      if (kind === 'net' && race && race.closeOut()) showResult(race.results());
      if (screen === 'result' && lastKind === 'net') { const b = ui.querySelector('[data-act="lobby"]'); if (b) b.textContent = '回加入頁'; toast(why); }
      else joinUI(why);
    } };
    onroom(room.room); lobby();
  }
  function netResult(list, finals) {
    if (!race || kind !== 'net') return;
    const good = race.settle(list, finals);
    if (good) return showResult(race.results(), good);
    if (race.pending && !room.isHost && race.cars[race.mine].done) ending = ending || performance.now() + 4000;
  }
  const sendCar = () => room.setCar(STORE.myCar(open), myTeam(open));
  function onroom(r) {
    if (race && kind === 'net') race.entrants.forEach(e => { if (!e.bot && e.id !== room.me && !r.players.some(p => p.id === e.id)) race.drop(e.id); });
    const was = leg && leg.n, relayOn = NET.isRelay(r.track), swap = screen === 'garage' && back === 'lobby' && (leg ? !relayOn : relayOn);
    if (r.mode !== lastMode || swap) { leaveLeg(); const again = r.mode !== lastMode; lastMode = r.mode; open = r.mode === 'open'; if (again) sendCar(); if (screen === 'garage') { if (relayOn) editLeg(was || 0, open, 'lobby'); else garage(); } }
    if (screen === 'lobby') lobby();
    warm(r.track);
  }
  // 在房間等人時先把賽道的圖下載好，行動網路也能一開賽就看到完整場景。清單由 AI-Studio/工具-賽道圖清單.cjs 產生
  const warmed = {}; let queue = [], loads = 0;
  const PICS = {"shop":"floor-shop r-shop-capsule r-shop-counter r-shop-door r-shop-fair r-shop-goods r-shop-pages r-shop-stock r-shop-stone r-shop-sundries r-shop-wall","temple":"floor-temple r-temple-bulbs r-temple-eave r-temple-floor r-temple-goods r-temple-hall r-temple-inox r-temple-lantern r-temple-menu r-temple-pillar r-temple-ridge r-temple-roof r-temple-sky r-temple-snack r-temple-urban","school":"floor-school r-pool-awning r-pool-board r-pool-fence r-pool-float r-pool-locker r-pool-ring r-pool-sky r-pool-steps r-pool-tile r-pool-treeline r-pool-wall r-pool-water","river":"floor-river r-river-bank r-river-bark r-river-bush r-river-far r-river-gravel r-river-path r-river-pigeon r-river-sky r-river-stone r-river-tree r-river-wall r-river-water","storm":"cls-back cls-bag cls-ball cls-ceiling cls-divider cls-floor cls-front cls-globe cls-hall-end cls-hall-view cls-mop cls-podium cls-window cls-wood","roof":"floor-roof r-roof-carousel r-roof-fence r-roof-flag r-roof-floor r-roof-horse r-roof-house r-roof-kiosk r-roof-metal r-roof-parapet r-roof-parking r-roof-sky r-roof-tank r-roof-tower-a r-roof-tower-b","black":"back-forest back-meadow bark boulder boulders forest forest-near glow-near grass hollow hollowin logend lone-tree meadow meadow-near stream-near streambed trunks"};
  function warm(track) {
    queue = (PICS[track] || '').split(' ').filter(n => n && !warmed[n]); // 換賽道就丟掉還沒抓的舊清單
    const next = () => { while (loads < 3 && queue.length) { const n = queue.shift(), i = new Image(); if (warmed[n]) continue; warmed[n] = true; loads++; i.onload = () => { loads--; next(); }; i.onerror = () => { loads--; warmed[n] = false; next(); }; i.src = `theme/scene/${n}.webp`; } }; next(); // 最多同時三張，不搶連線的頻寬；失敗的下次進房再抓
  }
  function lobby() {
    leaveLeg(); closeRace(); const r = room.room, me = room.self, t = S.trackOf(r.track), rl = !!t.line, H = room.isHost, late = r.players.filter(p => !p.ready).map(p => p.name), champ = r.champ && r.players.find(p => p.id === r.champ);
    const seat = i => {
      const p = r.players[i]; if (!p) return `<section class="seat"><header><span>空位</span></header><div class="page stack"><p>${rl ? '沒人加入就由電腦隊補上' : '等朋友加入'}</p>${H ? B('bot', '加電腦對手') : ''}</div></section>`;
      const lane = ['左', '中', '右'][(i + r.race) % 3], right = [p.id === me.id ? '你' : p.bot ? '電腦' : '', p.wins ? `贏 ${p.wins} 場` : ''].filter(Boolean).join('，');
      return `<section class="seat"><header><span>${lane}車道</span><span>${right}</span></header>${rl ? `<div class="trio">${p.team.map((c, n) => `<figure><img alt="" src="${view.thumb(STORE.lookOf(c), 240)}"><figcaption>${NTH[n]}</figcaption></figure>`).join('')}</div>` : `<img alt="" src="${view.thumb(STORE.lookOf(p.car))}">`}<footer><b>${esc(p.name)}</b>${p.bot && H ? B('unbot', '移除', '', p.id) : `<span class="tag ${p.ready ? 'ok' : ''}">${p.ready ? '準備好了' : '改車中'}</span>`}</footer></section>`;
    };
    const pick = x => `<option value="${x.id}" ${x.id === r.track ? 'selected' : ''}>${x.name}</option>`;
    const go = H ? B('start', `開跑<small>${r.players.length < 2 ? '至少要兩個人' : late.length ? '還在等 ' + esc(late.join('、')) : '大家都準備好了'}</small>`, 'hot', null, off(!room.canStart())) : B('ready', me.ready ? '取消準備' : '準備好了', me.ready ? '' : 'hot');
    draw('lobby', `<header class="bar">${B('quit', '離開房間')}<h1>好友對戰</h1>${B('netGarage', '改車', 'pri')}</header><div class="page">${champ ? `<p class="card narrow"><b>${esc(champ.name)} 先贏兩場，是總冠軍！再開跑就是新的一輪。</b></p><br>` : ''}<div class="lobby">${[0, 1, 2].map(seat).join('')}</div>
      <div class="lane2"><section class="card blue stack"><span>房號，唸給朋友聽</span><span class="code">${esc(r.code)}</span>${B('invite', '複製邀請連結')}</section>
      <section class="card stack"><h2>${t.name}</h2>${svgMap(t.id).replace('<svg', '<svg height="90"')}<p>${rl ? '每人三台車接力，三隊一起跑，先贏兩場的是總冠軍' : `跑 ${t.laps} 圈，先贏兩場的是總冠軍`}${rl ? '' : t.open ? '。不分車道，電腦車會補滿六台' : '，每場換車道'}。</p><p><b>${r.mode === 'open' ? '零件全部免費，純比調車' : '用自己車庫裡的車'}</b></p>${H ? `<div class="row"><select id="l-track" data-k="track" aria-label="選賽道"><optgroup label="一般賽道">${S.TRACKS.filter(x => !x.hide || x.id === r.track).map(pick).join('')}</optgroup><optgroup label="接力賽道">${S.RELAYS.map(pick).join('')}</optgroup></select>${B('mode', r.mode === 'open' ? '改用自己的車' : '改成零件免費')}</div>` : ''}</section>${go}</div>${rl ? teamCard(r.mode === 'open') : ''}</div>`);
  }

  // ---- 團隊接力賽：我的三台對上對手三台，一條路跑到底 ----
  const NTH = '一二三';
  const squadCar = (q, x) => { const g = S.find('body', x.alt), on = g && g.open, build = S.partIds(x.b), [color, stripe, accent] = on ? g.paint.split(' ') : [q.color, q.stripe, '#ffd400']; return STORE.cleanCar({ build: on ? { ...build, body: x.alt } : build, paint: { color, stripe, accent } }); };
  const legCar = (n, free) => STORE.teamCar(st().team[n], free, n) || STORE.myCar(!!free), myTeam = free => [0, 1, 2].map(n => legCar(n, free)), carName = c => S.find('body', c.build.body).name;
  // 選三棒用哪台車。單人和好友房間共用
  function teamCard(free) {
    const t = st().team, saved = [0, 1, 2].filter(i => STORE.teamCar(i, free));
    const mine = [0, 1, 2].map(n => { const car = legCar(n, free), on = STORE.teamCar(t[n], free, n) ? t[n] : -1; return `<div class="slot"><em>第${NTH[n]}棒</em><img alt="" src="${view.thumb(STORE.lookOf(car), 840, 'race')}"><b>${esc(carName(car))}</b><small>絕招「${esc(S.find('body', car.build.body).sk.name)}」</small><select data-leg="${n}" data-k="leg${n}" aria-label="第${NTH[n]}棒用哪台車"><option value="-1" ${on < 0 ? 'selected' : ''}>目前這台</option>${saved.map(i => `<option value="${i}" ${on === i ? 'selected' : ''}>第${i + 1}格：${esc(carName(STORE.teamCar(i, free)))}</option>`).join('')}${STORE.teamCar(3, free, n) ? `<option value="3" ${on === 3 ? 'selected' : ''}>這棒專用：${esc(carName(STORE.teamCar(3, free, n)))}</option>` : ''}</select>${B('leg', '改這台', 'pri', n)}</div>`; }).join('');
    return `<section class="myteam"><h2>我的隊伍</h2><p>每一棒都可以按「改這台」直接換車、換零件，也可以選車庫裡存好的車。三隊一起跑，用絕招撞飛前車，被鎖定時按防禦。快到交棒點時按「交棒」，越準，下一台起步越快。</p>${room ? '' : `<div class="row">${B('relayMode', free ? '零件免費中（沒有獎金），改用自己的車' : '用自己的車中（有獎金），改成零件免費')}</div>`}<div class="slots">${mine}</div></section>`;
  }
  function relayCard(d, i) {
    const foe = (q, n) => { const rec = st().relay[d.id + ':' + q.id]; return `<div class="foe"><div><b>${q.name}</b><small>${rec && rec.win ? '贏過了，再贏領四成' : st().relayFree ? '零件免費，沒有獎金' : '贏了領 ' + yuan(d.prize[n])}${rec && rec.best ? '，最快 ' + sec(rec.best) : ''}</small></div><span>${q.cars.map(x => `${shot(STORE.lookOf(squadCar(q, x)), 240, x.name)}`).join('')}</span>${B('relayGo', '出賽', 'hot', i + ':' + n)}</div>`; };
    return `<section class="track" data-track="${d.id}"><h2>${d.name}</h2>${svgMap(d.id)}<p>${d.desc}</p>${mapOf(d.id).up}${S.SQUADS.map(foe).join('')}</section>`;
  }
  const relay = () => map('relay');
  let curRelay = '0:0', lastKind = null;
  function relayGo(a) {
    const [i, n] = String(a).split(':').map(Number), def = S.RELAYS[i], q = S.SQUADS[n]; if (!def || !q) return; leaveLeg(); curRelay = a;
    const mate = (name, car, skill) => ({ name, look: STORE.lookOf(car), spec: STORE.specOf(car), skill }), me = [0, 1, 2].map(k => { const c = legCar(k, st().relayFree); return mate(carName(c), c, 1); }), foe = q.cars.map(x => { const c = squadCar(q, x); return mate(x.name, c, x.skill * (c.build.body === x.alt && q.altK || 1)); });
    // 第三隊：另一支隊伍的車，零件等級跟著這次選的對手
    const q3 = S.SQUADS[(n + 1) % 3], third = q3.cars.map((x, k) => { const b = q.cars[k], c = squadCar(q3, { b: b.b, alt: x.alt }); return mate(x.name, c, b.skill * (c.build.body === x.alt && q.altK || 1)); });
    const lanes = [S.LANE, 0, -S.LANE].sort(() => Math.random() - 0.5), ward = [0.25, 0.45, 0.6][n], E = (id, name, team, slot, bot) => ({ id, name, look: team[0].look, spec: team[0].spec, team, slot, owner: 'me', bot, ward, skill: team[0].skill });
    begin(def, [E('me', '我的隊伍', me, lanes[0], false), E('foe', q.name, foe, lanes[1], true), E('third', q3.name, third, lanes[2], true)], Math.floor(Math.random() * 1e9), 'me', 'relay'); call(`第一棒　${me[0].name}`, 1800); { const r = race; setTimeout(() => { if (race === r && r.elapsed < 0.5) call('◀ ▶ 選路、擠開對手', 2200); }, 1800); }
  }
  function showRelay(list) {
    const R = race, def = R.def, n = +curRelay.split(':')[1], q = S.SQUADS[n], c = R.cars[R.mine], win = list[0].i === R.mine && !c.dnf, p = st().relayFree ? null : STORE.relayReward(def.id + ':' + q.id, def.prize[n], win, c.time || 0);
    const rows = list.map((r, k) => { const x = R.cars[r.i], e = R.entrants[r.i]; return `<tr class="${r.i === R.mine ? 'me' : ''}"><td>${k + 1}</td><td>${esc(r.name)}</td>${[0, 1, 2].map(g => `<td>${sec(x.laps[g])}<br><small>${esc(e.team[g].name)}</small></td>`).join('')}<td>${r.dnf ? '未完賽' : sec(r.time)}</td></tr>`; }).join('');
    const o = R.cars[list.find(r => r.i !== R.mine).i], worst = [0, 1, 2].map(g => [c.laps[g] - o.laps[g], g]).filter(x => Number.isFinite(x[0])).sort((a, b) => b[0] - a[0])[0], crashes = c.log.map(l => crashAt(R.T, l));
    const tip = crashes.length ? tipFor(R, c) : worst && worst[0] > 0.05 ? `第${NTH[worst[1]]}棒慢了對手 ${worst[0].toFixed(2)} 秒。這段的重點是${def.legs[worst[1]]}，換一台適合的車，或調整棒次。` : '三棒都不輸對手，可以挑戰更強的隊伍。';
    if (c.pole < 0.98) { st().pole++; STORE.save(); } closeRace(); if (win) SOUND.win();
    draw('result', `<div class="page"><div class="result stack"><h2>${win ? '接力獲勝！' : c.dnf ? '這次沒有跑完' : `這次第 ${list.findIndex(r => r.i === R.mine) + 1} 名`}</h2><p>${def.name}，對上${R.entrants.filter((e, i) => i !== R.mine).map(e => e.name).join('和')}</p><table><thead><tr><th>名次</th><th>隊伍</th><th>第一棒</th><th>第二棒</th><th>第三棒</th><th>總時間</th></tr></thead><tbody>${rows}</tbody></table><p class="prize">${p ? `獎金 +${yuan(p.got)}${p.rec ? '，破了自己的紀錄' : ''}` : '零件免費，沒有獎金'}</p>${crashes.length ? `<div class="crashes">${svgMap(def.id, [], crashes)}<ul>${crashes.map(l => `<li>第 ${l.lap} 棒，${whyText(l.why)}</li>`).join('')}</ul></div>` : ''}<p class="tip">${tip}</p><div class="row">${B('relayGo', '再比一次', 'hot', curRelay)}${B('leg', '改車', 'pri', 0)}${B('relay', '換隊伍或賽道')}</div></div></div>`);
  }

  // ---- 比賽 ----
  function closeRace() { if (race) { SOUND.engine(-1); MUSIC.stop(); view.clear(); } race = null; kind = null; }
  function begin(def, entrants, seed, me, k, send) {
    leaveLeg(); closeRace(); race = new Race({ def, entrants, seed, me, send, onEvent, now: k === 'net' ? () => room ? (room.now() - startAt) / 1000 : undefined : null }); kind = lastKind = k; solo = -4; scale = 1; lampN = -1; callT = 0; ending = 0; view.camMode = race.T.line ? 0 : (st().cam | 0) % 3; /* 接力賽只用追車視角 */ view.startRace(race); last = performance.now();
    draw('race', `<div class="hud"><ol class="place" aria-label="名次"></ol><aside class="map"><span>${def.name}</span>${svgMap(def.id, race.entrants.map(e => e.look.color))}<span id="h-lap"></span></aside><div class="small">${race.T.line ? '' : B('cam', '視角：' + CAM_NAMES[view.camMode])}${B('music', '音樂：' + (st().music ? '開' : '關'))}${k === 'net' ? '' : B('fast', '2 倍速')}${B('giveup', '離開')}</div>
      <div class="call"><div class="lamps"><i></i><i></i><i></i></div><div id="h-call" aria-live="polite"></div></div>
      <section class="dash"><button type="button" class="skillbtn" id="h-skill" style="--sk:${race.cars[race.mine].sp.sk.color}"><b>${esc(race.cars[race.mine].sp.sk.name)}</b><small></small></button><div class="speed"><span id="h-v">0.0</span> <small>km/h</small></div><div class="stat"><span>電量</span><span class="meter"><i id="h-bat"></i></span><b id="h-batn"></b></div><div class="stat"><span>晃動</span><span class="meter w"><i id="h-w"></i></span><b id="h-wn"></b></div></section>
      ${!race.T.open && (st().pole < 2 || k === 'solo' && TIPS[def.id] && !(st().rank[def.id] <= 2)) ? '<p class="hint polehint" id="h-hint">車子開始晃，就按住這裡過彎</p>' : ''}${race.T.open ? '<div class="steer"><button type="button" data-st="1" aria-label="往左推">◀</button><button type="button" data-st="-1" aria-label="往右推">▶</button></div>' : ''}${race.T.zones.length ? '<button type="button" class="guardbtn" id="h-guard"><b>防禦</b><small>按 Z</small></button>' : ''}<button type="button" class="polebtn" id="h-pole"><span>按一下起跑</span><small>綠燈亮的瞬間</small></button></div>`);
    hud = { place: $('.place'), lap: $('#h-lap'), v: $('#h-v'), bat: $('#h-bat'), batn: $('#h-batn'), w: $('#h-w'), wn: $('#h-wn'), pole: $('#h-pole'), skill: $('#h-skill'), call: $('#h-call'), hint: $('#h-hint'), guard: $('#h-guard'), lamps: $('.lamps'), dots: [...document.querySelectorAll('.map circle:not(.loop)')], n: 0 };
    skillHud(); if (hud.guard) { hud.guard.oncontextmenu = e => e.preventDefault(); hud.guard.onpointerdown = e => { e.preventDefault(); guard(); }; hud.guard.onclick = e => { if (!e.detail) guard(); }; }
    hud.skill.onpointerdown = e => { e.preventDefault(); skill(); }; hud.skill.onclick = e => { if (!e.detail) skill(); }; // 一手按住導桿時，另一指也要按得到，所以不等 click
    const p = hud.pole; p.oncontextmenu = e => e.preventDefault();
    p.addEventListener('pointerdown', e => { e.preventDefault(); try { p.setPointerCapture(e.pointerId); } catch (x) { /* 有些瀏覽器不支援 */ } down(); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) p.addEventListener(n, up);
    held = []; document.querySelectorAll('.steer button').forEach(b => { const v = +b.dataset.st; b.oncontextmenu = e => e.preventDefault(); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* 同上 */ } steer(v, true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => steer(v, false)); });
    document.querySelector('.place').classList.toggle('many', entrants.length > 3); if (race.T.open && !race.T.line) call('按 ◀ ▶ 撞人，開絕招撞更猛', 3800);
  }
  // 絕招按鈕的名字和顏色、飛越絕招在小地圖上的落點。接力換車時要重設
  function skillHud() {
    const k = race.cars[race.mine].sp.sk; hud.skill.style.setProperty('--sk', k.color); hud.skill.firstElementChild.textContent = k.name; hud.skill.dataset.s = ''; if (hud.aim) { hud.aim.remove(); hud.aim = null; }
    if (race.mine >= 0 && k.warp && hud.dots[0]) { const a = hud.aim = hud.dots[0].cloneNode(); a.setAttribute('r', hud.dots[0].getAttribute('r') * 1.3); a.setAttribute('fill', '#3dff8a'); a.style.display = 'none'; hud.dots[0].before(a); }
  }
  const ent = (id, name, car, slot, owner, bot, skill) => ({ id, name, look: STORE.lookOf(car), spec: STORE.specOf(car), slot, owner, bot: !!bot, skill: skill || 1 });
  // 開放賽道：補滿六台。電腦車的零件跟 base 這台一樣；前三個位子在後排，其他在前排
  function fill(list, base, owner, k) {
    S.crowd(base.build, 6 - list.length, k).forEach((r, n) => list.push(ent('x' + n, r.name, STORE.cleanCar({ build: r.build, motor: base.motor, paint: { color: r.color, stripe: r.stripe, accent: '#ffd400' } }), 0, owner, true, r.skill)));
    list.forEach((e, i) => { e.slot = [0, 1.4, -1.4][i % 3]; e.s0 = i < 3 ? 0 : 2.4; });
  }
  function soloStart(i, test, boss) {
    curBoss = boss ? STORE.bossLevel(S.TRACKS[i].id) : 0;
    const def = S.TRACKS[i]; curTrack = i; const list = [ent('me', '你', STORE.myCar(false), 1, 'me')];
    if (boss) {
      const mine = STORE.myCar(false), b = S.bossOf(def.id, curBoss, mine.build), power = b.skill * STORE.bossEase(def.id), car = STORE.cleanCar({ build: b.build, motor: def.open ? mine.motor : null, paint: { color: b.color, stripe: b.stripe, accent: '#ffd400' } }), r = S.RIVALS[def.id][1];
      if (def.open) { list.push(ent('boss', b.name, car, 0, 'me', true, power)); fill(list, mine, 'me', 0.86 * STORE.bossEase(def.id)); } else list.push(ent('r1', r.name, rivalCar(r), 0, 'me', true, r.skill), ent('boss', b.name, car, 2, 'me', true, power));
    } else if (def.open && !test) fill(list, STORE.myCar(false), 'me'); else if (!test) S.RIVALS[def.id].forEach((r, n) => list.push(ent('r' + n, r.name, rivalCar(r), n * 2, 'me', true, r.skill)));
    begin(def, list, Math.floor(Math.random() * 1e9), 'me', test ? 'test' : 'solo');
    if (boss) call(`${list.find(e => e.id === 'boss').name} ${curBoss} 級`, 3800);
  }
  function netStart(info) {
    if (info.fixed && !room.isHost) toast('這場的隨機條件沒有照規定抽，房主可能挑過');
    const r = room.room, def = S.trackOf(r.track), hostId = room.isHost ? room.me : room.host; document.querySelectorAll('dialog').forEach(d => d.remove()); let bot = 0;
    if (def.line) return netRelay(info, r, def, hostId);
    const list = r.players.map((p, i) => ent(p.id, p.name, p.car, Array.isArray(info.slots) && [0, 1, 2].includes(info.slots[i]) ? info.slots[i] : i, p.bot ? hostId : p.id, p.bot, p.bot ? S.botFor(def.id, bot++, r.mode === 'open').skill : 1));
    if (def.open) fill(list, r.players[0].car, hostId); startAt = info.at; begin(def, list, info.seed, room.me, 'net', a => { if (room) room.snap(a); });
  }
  // 好友接力：每人一隊三台，空位由房主的電腦隊補滿
  function netRelay(info, r, def, hostId) {
    const free = r.mode === 'open', used = new Set(), lane = [S.LANE, 0, -S.LANE], seat = r.players.map((p, i) => { const k = Array.isArray(info.slots) && [0, 1, 2].includes(info.slots[i]) && !used.has(info.slots[i]) ? info.slots[i] : [0, 1, 2].find(x => !used.has(x)); used.add(k); return k; }); let bot = 0;
    const side = (id, name, cars, k, owner, q) => { const team = cars.map((c, n) => ({ name: q ? q.cars[n].name : carName(c), look: STORE.lookOf(c), spec: STORE.specOf(c), skill: q ? q.cars[n].skill : 1 })); return { id, name, look: team[0].look, spec: team[0].spec, team, slot: lane[k], owner, bot: !!q, ward: 0.5, skill: team[0].skill }; };
    const list = r.players.map((p, i) => p.bot ? side(p.id, p.name, p.team, seat[i], hostId, S.SQUADS[NET.squadOf(bot++, free)]) : side(p.id, p.name, p.team, seat[i], p.id));
    while (list.length < 3) { const n = NET.squadOf(bot++, free), k = [0, 1, 2].find(x => !used.has(x)); used.add(k); list.push(side('x' + list.length, S.SQUADS[n].name, NET.squadCars(n), k, hostId, S.SQUADS[n])); }
    startAt = info.at; begin(def, list, info.seed, room.me, 'net', a => { if (room) room.snap(a); }); call(`第一棒　${race.entrants[race.mine].team[0].name}`, 1800);
  }
  // 招式大字剛出來時，只讓緊急提示蓋過去
  function call(s, t, kind) { if (kind !== 'manga' && performance.now() - titled < 700 && !/快防禦|飛出去|翻出去|出軌|退賽|馬上回來|交棒|衝線/.test(s)) return; hud.call.textContent = s; hud.call.dataset.kind = kind || ''; callT = performance.now() + (t || 1200); }
  let titled = 0; // 招式大字剛出來時，不要被別的提示蓋掉
  function onEvent(t, i, c, x) {
    if (!race) return; const me = i === race.mine, name = i >= 0 ? race.entrants[i].name : '';
    if (t === 'out') { if (me) { view.manga.fire(0.45); SOUND.crash(); markCrash(c); call(c.dnf ? '第三次出軌，退賽' : race.T.line ? { corner: '彎道太快，飛出去了！', downhill: '下坡失控，飛出去了！', rail: '撞上護欄，翻出去了！', hit: '被撞飛了！', jump: '落地失控，飛出去了！' }[c.why] || '飛出去了！' : race.T.open ? '被撞飛了！馬上回來' : '出軌了！', 2200); } else if (race.T.open && c.by === race.mine && c.t - c.byT < 1) call(`你把「${name}」撞飛了！`, 1800); else call(name + (race.T.open ? ' 飛出去了' : ' 出軌')); }
    if (t === 'skill') { const n = c.sp.sk.name; if (me) { view.manga.fire(0.75); titled = performance.now(); SOUND.skill(); call(n + '！', 1300, 'manga'); } else call(`${name}：${n}`, 1300); }
    if (t === 'aim') { const w = race.entrants[x.j].name; if (me) { SOUND.bad(); call(`${w} 瞄準你，快防禦！`, 800); } else if (x.j === race.mine) call(x.back ? `干擾後面的 ${name}` : `鎖定 ${name}！`, 700, 'skill'); }
    if (t === 'block') { if (me) { SOUND.good(); call('擋下來了！', 1100, 'skill'); } else if (x.j === race.mine) { SOUND.land(3); call(`被 ${name} 擋下來了`, 1100); } view.spark(i, x.j, 4); }
    if (t === 'strike') { view.spark(i, x.j, 7); if (me && x.back) { SOUND.hurt(); call(`被 ${race.entrants[x.j].name} 的尾流拖慢了`, 1200); } else if (x.j === race.mine) { SOUND.hit(4); if (x.back) call(`拖慢了 ${name}！`, 1100, 'skill'); } }
    if (t === 'blow') { if (me) { SOUND.hit(3); call(`被「${race.cars[x.j].sp.sk.name}」吹開了！`, 1100); } else if (x.j === race.mine) call(`絕招吹開了 ${name}！`, 1000, 'skill'); }
    if (t === 'bite' && me) { SOUND.bite(); call('咬住！再加速', 900, 'skill'); }
    if (t === 'hurt') { if (me) { SOUND.hurt(); call(`中了「${race.cars[x.j].sp.sk.name}」，變慢了`, 1300); } else if (x.j === race.mine) call(`${name} 被拖慢了！`, 1100, 'skill'); }
    if (t === 'hit' && (me || x.j === race.mine)) SOUND.hit(x.p); if (t === 'hit') view.spark(i, x.j, x.p); if (t === 'wall' && me) SOUND.hit(x * 0.5);
    if (t === 'land' && me) SOUND.land(c.hit || 4);
    if (t === 'lap' && me) call(c.lap === race.def.laps - 1 ? '最後一圈' : `第 ${c.lap + 1} 圈`, 1100, 'lap');
    if (t === 'relay') {
      view.relay(i); const m = race.entrants[i].team[c.leg];
      if (me) { skillHud(); if (x.grade === 'none') SOUND.land(3); else SOUND.good(); call(`${{ perfect: '完美交棒！', good: '交棒不錯！', none: '' }[x.grade]}第${NTH[c.leg]}棒　${m.name}`, 1700, 'lap'); } else call(`${name}：第${NTH[c.leg]}棒出發`, 1100);
    }
    if (t === 'left') call(name + ' 離線了', 1600);
    if (t === 'seize' && !c.done) call(`${name} 的車況對不上規則，改由電腦代開`, 2600);
    if (t === 'finish') { if (me) { SOUND.good(); call('衝線！', 2500); } else call(name + ' 衝線'); }
    if (t === 'over') { const r = race, k = kind; setTimeout(() => { if (race !== r) return; if (k === 'relay') showRelay(r.results()); else if (k !== 'net') showResult(r.results()); else if (room && room.isHost) room.finish(r.results(), r.finals()); }, 1400); }
  }
  function markCrash(c) { const l = c.log[c.log.length - 1], svg = $('.map svg'); if (l && svg) svg.insertAdjacentHTML('beforeend', crashMark(crashAt(race.T, l), mapOf(race.def.id).w / 60)); }
  function down() {
    if (!race || race.mine < 0) return; SOUND.init();
    if (!race.cars[race.mine].launched && race.elapsed < 0.28) { const g = race.press(); if (g) { call({ perfect: '完美起跑！起步大加速', good: '起跑不錯！起步加速', early: '偷跑，罰停半秒', slow: '正常起跑' }[g], g === 'slow' ? 700 : 1400); if (g === 'early') SOUND.bad(); else if (g !== 'slow') { SOUND.good(); hud.boost = { till: Math.max(0, -race.elapsed * 1000) + performance.now() + 900, say: g === 'perfect' ? '完美起跑！' : '起跑不錯！' }; } } return; }
    if (race.passIn() !== null) { const g = race.passOn(); call({ perfect: '時機完美！', good: '時機不錯', none: '按太早了' }[g], 700); return; }
    if (race.elapsed > 0) race.setPole(true);
  }
  let held = []; const steer = (v, on) => { held = held.filter(x => x !== v); if (on) held.push(v); if (race && race.mine >= 0) race.setSteer(held.length ? held[held.length - 1] : 0); document.querySelectorAll('.steer button').forEach(b => b.classList.toggle('on', held[held.length - 1] === +b.dataset.st)); };
  const KEYS = { ArrowLeft: 1, KeyA: 1, ArrowRight: -1, KeyD: -1 };
  function guard() { if (race && race.mine >= 0 && race.defend()) SOUND.click(); }
  function skill() { if (race && race.mine >= 0) race.skill(); }
  function up() { if (race) race.setPole(false); }
  function tipFor(R, c) {
    const on = n => Object.entries(st().build || {}).some(([k, id]) => { const p = S.find(k, id); return p && p.name.includes(n); }); // 已經裝的就不再推薦
    const corner = c.log.filter(l => l.why === 'corner').length, slow = c.log.filter(l => l.why === 'loopslow').length, fast = c.log.filter(l => l.why === 'loopfast').length, hit = c.log.filter(l => l.why === 'hit').length, jump = c.log.length - corner - slow - fast - hit;
    if (hit && hit >= corner && hit >= jump) return on('制震錘') ? `被撞飛 ${hit} 次。進彎前先避開旁車，被鎖定時按導桿。` : `被撞飛 ${hit} 次。裝制震錘比較耐撞，但起步會慢一點。進彎前先避開旁車。`;
    if (slow && slow >= corner && slow >= jump) return on('扭力') ? `在迴圈掉下來 ${slow} 次。進迴圈前先放開導桿，讓車子衝上去。` : `在迴圈掉下來 ${slow} 次。扭力馬達加速快，極速較低。進迴圈前先放開導桿。`;
    if (fast && fast >= corner && fast >= jump) return on('制震錘') ? `在迴圈晃出去 ${fast} 次。在迴圈裡按導桿。` : `在迴圈晃出去 ${fast} 次。制震錘能穩住車身，但會增加重量。也可以在迴圈裡按導桿。`;
    if (corner && corner >= jump) return on('鋁合金') || on('膠圈') ? `在彎道甩出去 ${corner} 次。車子一晃就按導桿，或換起步慢一點的馬達。` : `在彎道甩出去 ${corner} 次。滾珠導輪容易甩尾，鋁合金或膠圈導輪抓牆更牢，但彎中會慢一點。車子一晃就按導桿。`;
    { const n = c.log.filter(o => o.why === 'downhill').length; if (n) return on('海綿') ? `下坡衝太快，晃出去 ${n} 次。下坡時按住導桿。` : `下坡衝太快，晃出去 ${n} 次。海綿煞車能減速，上坡也會變慢。下坡時也能按住導桿。`; }
    if (jump) return on('制震錘') ? `跳台落地不穩，飛出去 ${jump} 次。低扁硬胎也能穩車，但極速較低。` : `跳台落地不穩，飛出去 ${jump} 次。試試制震錘，增加一點重量換落地穩定。低扁硬胎也能穩車，但極速較低。`;
    if (c.bat < 0.25) return on('鎳氫') ? '電量快用完了。換省電一點的馬達會比較撐得住。' : '電量快用完了。鹼性電池比碳鋅耐跑，長程可換鎳氫。容量越大，起步越吃力。';
    if (R.maxLoad < 0.8 && !on('超速')) return '過彎還很穩。長直線可以試超速齒，起步和爬坡會比較吃力。';
    return on('黑潮') ? '車子跑得穩。急彎多的賽道可以試銀燕，直線較慢。' : on('銀燕') ? '車子跑得穩。直線多的賽道可以試黑潮，起步較慢。' : '車子跑得穩。直線多可以試黑潮，起步較慢。急彎多可以試銀燕，直線較慢。';
  }
  function showResult(local, official) {
    const R = race, k = kind, me = R.mine, def = R.def, c = R.cars[me], odd = k === 'net' ? R.suspects() : []; let list = local;
    if (official) { // 以房主公布的為準，但名字用自己手上的
      const by = official.slice(0, 6).map(o => { const x = o && local.find(y => y.id === o.id); return x && { ...x, time: +o.time || 0, dnf: !!o.dnf, outs: o.outs | 0 }; }).filter(Boolean); if (new Set(by.map(x => x.id)).size === local.length) list = by;
    }
    const rank = list.findIndex(r => r.i === me) + 1; let prize = null, loot = null;
    if (k === 'solo' && curBoss) { loot = STORE.bossReward(def, c.dnf ? 99 : rank, curBoss, Math.random()); /* 機車人：退賽不給獎金 */ prize = { got: loot.got }; } else if (k === 'solo') prize = STORE.reward(def, c.dnf ? 99 : rank, c.time);
    if (k === 'test' && c.time && !(st().test[def.id] <= c.time)) st().test[def.id] = c.time;
    if (c.pole < 0.98) st().pole++; STORE.save(); const crashes = c.log.map(l => crashAt(R.T, l));
    closeRace(); if (rank === 1 && k !== 'test' && !c.dnf) SOUND.win();
    const drop = loot && loot.drop, gift = loot && loot.gift, giftCard = !gift ? '' : `<div class="drop"><b>魔王把車送你了！</b><strong>${gift.name}</strong><span>${gift.note}</span>${B('wear', '馬上開它', 'pri', 'body:' + gift.id)}</div>`, lootCard = !loot ? '' : drop ? `<div class="drop"><b>掉落特別零件！</b><strong>${drop.name} ${star(drop.star)}</strong><span>${drop.note}</span>${st().build[loot.cat] === drop.id ? '<span>已經自動換上</span>' : B('wear', '馬上裝上', 'pri', loot.cat + ':' + drop.id)}</div>`
      : loot.miss ? `<p class="hint">這次沒掉零件。${STORE.sureIn(def.id) === 1 ? '下一次打贏一定掉！' : `再贏 ${STORE.sureIn(def.id)} 場以內一定掉。`}</p>` : rank > 1 || c.dnf ? `<p class="hint">要跑第一名才會掉特別零件。魔王下次會稍微變弱，再挑戰看看！</p>` : '';
    const first = k === 'solo' && !curBoss && rank === 1 && !c.dnf && prize.up ? `<p class="hint">開放魔王賽了！打贏魔王會掉特別零件「${S.rareOf(def.id).name}」，這個買不到。</p>` : '';
    const head = k === 'test' ? (c.time ? '試跑完成' : '試跑沒跑完') : c.dnf ? '退賽了' : rank === 1 ? '第一名！' : `第 ${rank} 名`;
    const T3 = R.T.line, cols = T3 ? ['第一棒', '第二棒', '第三棒'] : ['最快單圈', '出軌'], cell = r => T3 ? [0, 1, 2].map(g => `<td>${sec(R.cars[r.i].laps[g])}<br><small>${esc(R.entrants[r.i].team[g].name)}</small></td>`).join('') : `<td>${sec(r.best)}</td><td>${r.outs} 次</td>`;
    draw('result', `<div class="page"><div class="result stack"><h2>${head}</h2><p>${def.name}${k === 'test' && st().test[def.id] ? `，試跑最佳 ${sec(st().test[def.id])}` : ''}</p><table><thead><tr><th>名次</th><th>車手</th><th>時間</th>${cols.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${list.map((r, n) => `<tr class="${r.i === me ? 'me' : ''}"><td>${n + 1}</td><td>${esc(r.name)}</td><td>${r.dnf ? '未完賽' : sec(r.time)}</td>${cell(r)}</tr>`).join('')}</tbody></table>${prize ? `<p class="prize">${prize.got ? '獎金 +' + yuan(prize.got) : '前三名才有獎金'}${prize.rec ? '，破了自己的紀錄' : ''}</p>` : ''}${giftCard}${lootCard}${first}${crashes.length ? `<div class="crashes">${svgMap(def.id, [], crashes)}<ul>${crashes.map(l => `<li>第 ${l.lap} ${T3 ? '棒' : '圈'}，${whyText(l.why)}</li>`).join('')}</ul></div>` : ''}${odd.length ? `<p class="hint">可疑：${odd.map(o => esc(o.name) + '（' + o.why.join('、') + '）').join('，')}。只是提醒，不一定是作弊。</p>` : ''}<p class="tip">${tipFor(R, c)}</p><div class="row">${k === 'net' ? B('lobby', '回房間', 'hot') : `${B(k === 'test' ? 'test' : curBoss ? 'boss' : 'solo', curBoss && k === 'solo' ? '再打一次' : '再跑一次', 'hot', curTrack)}${B('garage', '改車', 'pri')}${B('map', '選關')}`}</div></div></div>`);
  }

  // ---- 主迴圈：分頁切到背景時改用計時器推進，連線才不會斷 ----
  const touch = matchMedia('(pointer: coarse)').matches;
  function danger(T, c) { let m = 0; for (let d = 0; d < Math.max(5, c.v * 0.8); d += 1.5) { const [i] = S.locate(T, Math.min(T.len - 0.1, c.s + d)), k = T.k[i]; if (T.kind[i] === 'O' || !k) continue; const hold = c.sp.hold * (S.HILL.hold + (T.bank ? S.HILL.grip * Math.min(1, Math.abs(T.bank[i]) / 0.42) : 0)); m = Math.max(m, c.v * c.v * Math.abs(k) / hold); } return m; }
  function tick(now) {
    const dt = Math.min(5, Math.max(0, (now - last) / 1000)); last = now; if (!race) return dt;
    if (kind === 'net') race.advance((room.now() - startAt) / 1000); else { solo += Math.min(dt, 0.25) * (solo < 0 ? 1 : scale); race.advance(solo); }
    if (kind !== 'net' && race.cars[race.mine].done && !race.over) { ending = ending || now + 1500; if (now > ending) { race.finishAll(); race.advance(solo); } }
    if (kind === 'net' && race.elapsed > 250) race.entrants.forEach(e => { if (e.owner !== room.me) race.drop(e.owner); });
    // 公告可能早於自己的終點。開始等補包前，先用剛跑出的時間重新核對。
    if (kind === 'net' && race.pending && (race.over || !ending && race.cars[race.mine].done)) { const list = race.pending; race.pending = null; netResult(list); }
    // 房主的公告一直沒來或對不上：等 4 秒，用自己這邊核准的成績，畫面才不會卡住
    if (kind === 'net' && !room.isHost && (race.over || race.pending && race.cars[race.mine].done)) {
      ending = ending || now + 4000;
      if (now >= ending) {
        if (!race.over) {
          race.entrants.forEach((e, i) => { if (!race.owns(i) && !race.cars[i].done) race.drop(e.owner); });
          race.pending = null; race.checkOver();
        }
        showResult(race.results()); toast('房主沒有公布正確的成績，先用你這邊算的');
      }
    }
    return dt;
  }
  // 起跑按鈕每一格都更新，跟紅綠燈、車子、計時同一刻換：倒數 → 綠燈（有加成的 0.28 秒）→ 導桿。沒按就照常起跑
  function startBtn(c, t, now) {
    const b = hud.boost && now < hud.boost.till, k = b ? 'boost' : c.done || c.launched && t >= 0 ? '' : c.launched ? 'early' : t < 0 ? 'hold' : t <= 0.28 ? 'go' : ''; if (k === hud.start) return; hud.start = k; if (!k) hud.n = 0;
    for (const x of ['hold', 'go', 'boost']) hud.pole.classList.toggle(x, x === k || x === 'hold' && k === 'early'); hud.v.parentElement.classList.toggle('boost', k === 'boost');
    const say = { hold: ['等綠燈', '變綠就按，起步更快'], early: ['太早按了', '綠燈後停半秒'], go: ['現在按！', '起步加速'], boost: [b && hud.boost.say, '起步加速中'] }[k]; if (say) { hud.pole.firstElementChild.textContent = say[0]; hud.pole.lastElementChild.textContent = say[1]; }
  }
  function paintHud(now) {
    const c = race.cars[race.mine], t = race.elapsed, n = t >= 0 ? 4 : t >= -1 ? 3 : t >= -2 ? 2 : t >= -3 ? 1 : 0;
    if (n !== lampN) { lampN = n; [...hud.lamps.children].forEach((e, i) => e.classList.toggle('on', i < n)); hud.lamps.classList.toggle('go', n === 4); if (n === 4) { SOUND.go(); if (!c.done) MUSIC.start(race.def.id); } else if (n) SOUND.count(); }
    if (c.done && MUSIC.playing) MUSIC.stop(); else MUSIC.level(S.MAIN(c) && !(c.wait > 0) ? 2 : (race.T.line ? c.leg === 2 : c.lap >= race.def.laps - 1) ? 1 : 0);
    hud.lamps.style.visibility = t > 1 ? 'hidden' : ''; if (now > callT && hud.call.textContent) hud.call.textContent = '';
    const v = t < 0 || c.done ? 0 : c.v, w = Math.min(1, c.w); hud.v.textContent = (v * KMH).toFixed(1); SOUND.engine(v); hud.bat.style.width = c.bat * 100 + '%'; hud.w.style.width = w * 100 + '%';
    race.cars.forEach((x, i) => { const p = S.flying(x) && S.flyPose(race.T, x) || S.pose(race.T, x.slot, x.s); hud.dots[i].setAttribute('cx', p.x.toFixed(1)); hud.dots[i].setAttribute('cy', (-p.y * (race.T.line ? 3 : 1)).toFixed(1)); });
    if (c.sk > 0) hud.skill.style.setProperty('--left', c.sk / c.sp.sk.dur);
    if (race.T.line && S.laneOf(c.slot) > 0 && !c.done) { const z = S.zoneAt(race.T, c.s), d = z && z.tag === 'log' ? z.a + S.LOG.cut * (z.b - z.a) - c.s : 99; if (d > 0 && d < 16 && hud.jump !== c.leg) { hud.jump = c.leg; call('飛！按住導桿，落地更穩', 1300); } }
    startBtn(c, t, now); if (hud.n++ % 8) return;
    const aim = S.canSkill(c) && view.moves && view.moves.target ? view.moves.best : null, cut = aim && (c.sp.sk.crest || aim.save >= MOVES_GOOD) ? Math.max(1, Math.round(aim.save)) : 0; hud.skill.classList.toggle('aim', cut > 0); if (hud.aim) { hud.aim.style.display = cut ? '' : 'none'; if (cut) { hud.aim.setAttribute('cx', aim.b.x.toFixed(1)); hud.aim.setAttribute('cy', (-aim.b.y * (race.T.line ? 3 : 1)).toFixed(1)); } } // 飛越絕招：現在按有沒有近路
    const Z = race.T.zones; if (hud.guard) {
      const hot = race.cars.some(o => o.aim && o.aim.j === race.mine), g = c.guard > 0 ? 'on' : t < 0 || c.done || c.wait > 0 ? 'off' : c.rest > 0 ? 'used' : hot ? 'hot' : 'ready'; hud.guard.disabled = g === 'off' || g === 'used'; hud.guard.dataset.s = g; hud.guard.lastElementChild.textContent = g === 'on' ? '護罩開啟' : g === 'off' ? c.done ? '完賽' : '還不能用' : g === 'used' ? `${Math.ceil(c.rest)} 秒後` : touch ? '' : '按 Z';
      const z = Z.find(z => c.s < z.a && z.a - c.s < 62); if (z && hud.zone !== z && t > 1) { if (now > callT - 300) { hud.zone = z; call({ fork: '選路：左飛橋　中直通　右斜彎', split: '前面分成三條，先選好線', dual: '左邊雙線　右邊單線', one: '單線，不能超車！用絕招撞飛前車', log: '左巨木最快，落地要按住導桿　中樹根　右斜彎', bridge: '獨木橋，先到先過！', hollow: '樹洞，單線，穩住', cleft: '石縫，單線，不能超車' }[SIM.RELAYS.some(d => d.id === race.def.id) ? z.tag : z.kind], 1500, 'lap'); } }
    }
    const sk = c.sk > 0 ? 'on' : c.skUsed ? 'used' : S.canSkill(c) ? 'ready' : 'wait'; if (hud.skill.dataset.s !== sk) { hud.skill.dataset.s = sk; hud.skill.disabled = sk === 'used' || sk === 'on'; hud.skill.lastElementChild.textContent = { on: '發動中', used: '這場用過了', ready: Z.length ? touch ? '可以攻擊' : '攻擊，按 X' : touch ? '每場一次' : '每場一次，按 X', wait: '起跑後才能用' }[sk]; }
    if (sk === 'wait' && Z.length) hud.skill.lastElementChild.textContent = c.done ? '完賽' : c.wait > 0 ? '回來就能用' : '起跑後才能用';
    if (sk === 'used' && Z.length) hud.skill.lastElementChild.textContent = `${Math.ceil(c.cool || S.FIGHT.cool)} 秒後再用`;
    if (sk === 'ready' && view.moves && view.moves.target) hud.skill.lastElementChild.textContent = c.sp.sk.crest && (Z.length || race.T.line) ? cut ? '前面有坡頂，按！' : '攻擊；坡頂前按會飛' : c.sp.sk.crest && cut && S.nextCrest(race.T, c, c.sp.sk.crest) !== null ? `坡頂大飛越，省 ${cut} 格` : cut ? `現在飛，省 ${cut} 格` : '等綠色落點出現';
    if (sk === 'ready' && c.sp.sk.lock && c.sp.sk.lock.need && !Z.length) { const ok = S.skillGate(race.T, c, race.cars); hud.skill.classList.toggle('aim', ok); hud.skill.lastElementChild.textContent = ok ? '前面有車，按！' : '要先貼近前車'; }
    if (sk === 'ready' && c.sp.sk.charge) hud.skill.lastElementChild.textContent = `已存電 ${Math.round(35 + 65 * Math.min(1, S.legU(race.T, c) / 0.7))}%`;
    hud.batn.textContent = Math.round(c.bat * 100) + '%'; hud.wn.textContent = w > 0.6 ? '危險' : w > 0.2 ? '注意' : '穩'; hud.lap.textContent = race.T.line ? `第 ${c.leg + 1}/3 棒` : `第 ${Math.min(race.def.laps, c.lap + 1)}/${race.def.laps} 圈`;
    const pass = race.passIn(); if (!hud.start) hud.pole.firstElementChild.textContent = pass !== null ? '交棒！' : '導桿穩車'; hud.pole.classList.toggle('pass', pass !== null); if (!hud.start) hud.pole.lastElementChild.textContent = pass !== null ? '車到拱門的瞬間按' : c.pole > 0 ? `按住，剩 ${(c.pole * 4).toFixed(1)} 秒` : '用完了'; hud.pole.classList.toggle('on', c.poleOn);
    if (race.T.line && race.elapsed > 0 && !c.done) { // 接力大路：前面的彎照現在的車速會不會飛出去
      const T = race.T, risk = c.wait > 0 || c.poleOn || c.sk > 0 || pass !== null ? 0 : danger(T, c), tow = c.tow > 0.2 && !(c.wait > 0); hud.pole.classList.toggle('warn', risk > 1.1);
      if (risk > 1.1 && c.pole > 0) { hud.pole.firstElementChild.textContent = '按住！'; hud.pole.lastElementChild.textContent = '前面急彎，太快會飛出去'; }
      else if (tow && !hud.tow && now > callT) call('尾流加速', 700); hud.tow = tow;
    }
    if (hud.hint) { hud.pole.classList.toggle('warn', t > 0 && !c.poleOn && !(c.wait > 0) && S.autoPole(c, 0.9)); if (c.done || c.pole < 0.5) { hud.hint.remove(); hud.hint = null; hud.pole.classList.remove('warn'); } }
    const ord = race.order(), lead = race.cars[ord[0]], lp = S.progress(race.T, lead);
    hud.place.replaceChildren(...ord.map((i, k) => [i, k]).filter(([i, k]) => ord.length < 4 || k < 3 || i === race.mine).map(([i, k]) => {
      const x = race.cars[i], li = document.createElement('li'); if (i === race.mine) li.className = 'me';
      const gap = x.dnf ? '退賽' : x.time ? x.time.toFixed(1) : k ? '+' + Math.max(0, (lp - S.progress(race.T, x)) / Math.max(8, lead.v)).toFixed(1) : '領先';
      for (const s of [k + 1, race.entrants[i].name, gap]) { const e = document.createElement('span'); e.textContent = s; li.append(e); } return li;
    }));
  }
  function frame(now) { requestAnimationFrame(frame); frameT = now; const dt = tick(now); if (race) paintHud(now); if (['race', 'garage', 'title'].includes(screen) && !noTitle) view.frame(Math.min(dt, 0.1)); }
  setInterval(() => { const n = performance.now(); if (n - frameT > 300) tick(n); }, 250);

  const act = {
    title, map, garage() { leaveLeg(); open = false; if (!(screen === 'result' && lastKind === 'test' && back === 'relay')) back = screen === 'title' ? 'title' : screen === 'result' && lastKind === 'relay' || screen === 'map' && atRelay() ? 'relay' : 'map'; garage(); }, sound() { st().sound = !st().sound; STORE.save(); title(); }, music(a, b) { const on = MUSIC.toggle(); b.textContent = '音樂：' + (on ? '開' : '關'); b.blur(); },
    leg(a) { if (room) { room.setReady(false); editLeg(+a, room.room.mode === 'open', 'lobby'); } else editLeg(+a, st().relayFree, 'relay'); $('.garage').scrollTop = 0; },
    relayMode() { st().relayFree = !st().relayFree; STORE.save(); map(); },
    netGo() { leaveLeg(); sendCar(); if (room.isHost) { lobby(); room.start(); } else { room.setReady(true); lobby(); } },
    netGarage() { if (NET.isRelay(room.room.track)) return act.leg(0); back = 'lobby'; open = room.room.mode === 'open'; room.setReady(false); garage(); },
    leaveGarage() { leaveLeg(); if (back === 'lobby' && room) { sendCar(); lobby(); } else if (back === 'map') map(); else if (back === 'relay') relay(); else title(); },
    tab(a) { tab = a; garage(); $('.garage').scrollTop = 0; }, equip(a) { STORE.equip(tab, a, open); garage(); }, buy(a) { if (STORE.buy(tab, a)) { STORE.equip(tab, a); SOUND.good(); } garage(); }, drop(a) { STORE.dropMotor(a); garage(); }, slotSave(a) { const i = +a; if (st().slots[i] && !confirm(`第 ${i + 1} 格已經有車了，要換成現在這台嗎？`)) return; STORE.saveSlot(i, open); SOUND.good(); garage(); toast(`存到第 ${i + 1} 格了`); },
    slotLoad(a) { const i = +a, miss = STORE.loadSlot(i, open); if (!miss) return toast(lockedWhy(i)); SOUND.good(); garage(); toast(miss.length ? `換上了，但這裡沒有「${miss.join('、')}」，先用原本的` : `換上第 ${i + 1} 格的車了`); }, unpaint() { STORE.unpaint(open); garage(); }, vaultIn, vaultRetry: () => VAULT.start(), vaultOut() { if (!confirm('這台裝置要登出私人車庫嗎？車子不會被刪，重新輸入金鑰就能拿回來。')) return; VAULT.logout(); STORE.dropGuest(); garage(); }, wind: windUI,
    relay, relayGo, test() { soloStart(curTrack, true); }, solo(a) { soloStart(+a || 0); }, boss(a) { soloStart(+a || 0, false, true); }, wear(a) { const [cat, id] = a.split(':'); if (STORE.equip(cat, id, false)) { SOUND.good(); tab = cat; open = false; back = 'map'; garage(); } }, join: () => joinUI(), enter: () => connect(false), host: () => connect(true),
    quit() { const r = room; room = null; if (r) r.leave(); joinUI(); }, lobby() { if (room) lobby(); else joinUI(); }, bot: () => room.addBot(), unbot: a => room.removeBot(a), start: () => room.start(), ready: () => room.setReady(!room.self.ready), mode: () => room.set('mode', room.room.mode === 'open' ? 'own' : 'open'), jump,
    code() { codeUI(); }, move() { incoming = null; moveUI(); }, moveOut() { moveOut(true); }, moveCopy() { moveOut(false); }, moveIn() { const v = $('#m-in').value; if (v.trim()) moveRead(v); else toast('先貼上搬移連結'); }, moveNo() { incoming = null; title(); },
    moveYes() { try { STORE.adopt(incoming); location.reload(); } catch (e) { toast('這個瀏覽器不能存檔，可能是無痕模式'); } }, moveBack() { try { if (STORE.undo()) location.reload(); } catch (e) { toast('還原失敗，這個瀏覽器不能存檔'); } },
    async invite() { const u = new URL(location.href); u.search = u.hash = ''; u.searchParams.set('room', room.room.code); if (q.get('net')) u.searchParams.set('net', q.get('net')); try { await navigator.clipboard.writeText(u.href); toast('連結複製好了，貼給朋友就行'); } catch (e) { toast('自己複製這個連結：' + u.href); } },
    cam(a, b) { view.camMode = (view.camMode + 1) % 3; st().cam = view.camMode; STORE.save(); b.textContent = '視角：' + CAM_NAMES[view.camMode]; b.blur(); },
    fast(a, b) { scale = scale === 1 ? 2 : 1; b.setAttribute('aria-pressed', scale === 2); b.blur(); },
    giveup() { if (kind === 'net') act.quit(); else if (kind === 'test') garage(); else if (kind === 'relay') relay(); else map(); }
  };
  ui.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled || !act[b.dataset.act]) return; if (b.dataset.act !== 'buy') SOUND.click(); act[b.dataset.act](b.dataset.arg, b); });
  ui.addEventListener('input', e => { const k = e.target.dataset.paint; if (k) { STORE.paint(open, k, e.target.value); view.garage(STORE.lookOf(STORE.myCar(open))); const s = $('.slots'); if (s) s.outerHTML = slots(); } });
  ui.addEventListener('change', e => { const n = e.target.dataset.leg; if (n) { st().team[+n] = +e.target.value; STORE.save(); if (screen === 'lobby' && room) { open = room.room.mode === 'open'; sendCar(); lobby(); } else map(); } if (e.target.id === 'l-track' && room) room.setTrack(e.target.value); });
  ui.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'j-code') connect(false); if (e.key === 'Enter' && e.target.id === 'v-key') vaultIn(); });
  addEventListener('keydown', e => { if (!race) return; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) down(); } if (e.code === 'KeyX' && !e.repeat) skill(); if (e.code === 'KeyZ' && !e.repeat) guard(); if (KEYS[e.code] && race.T.open) { e.preventDefault(); if (!e.repeat) steer(KEYS[e.code], true); } if (e.code === 'KeyC' && !e.repeat) { const b = ui.querySelector('[data-act=cam]'); if (b) act.cam('', b); } });
  addEventListener('keyup', e => { if (e.code === 'Space' && race) { e.preventDefault(); up(); } if (KEYS[e.code]) steer(KEYS[e.code], false); }); addEventListener('blur', () => { up(); for (const v of [1, -1]) steer(v, false); });
  if (VAULT.key) VAULT.start(); else if (!VAULT.cars().length) STORE.dropGuest();
  addEventListener('hashchange', fromLink);
  if (fromLink()) { /* 由搬移連結打開 */ } else if (q.get('room')) joinUI(); else if (q.has('relay')) relay(); else title();
  if (document.readyState === 'complete') early(); else addEventListener('load', early, { once: true });
  requestAnimationFrame(frame);
  window.GAME = { get race() { return race; }, get room() { return room; }, get screen() { return screen; } }; // 測試與除錯用
})();
