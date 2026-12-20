/* 一場比賽的進行。不碰畫面與網路：
   自己擁有的車由本機計算並送出快照；別人的車用收到的快照往前推算，所以延遲不會讓車停住。 */
(function (root) {
  const S = root.SIM || require('../sim.js').SIM, HZ = 120, DT = 1 / HZ, LIMIT = 240;
  const EVENTS = ['skAt', 'skEnd', 'prevEnd', 'upAt', 'downAt', 'upSlot', 'startPole'], KEEP = 3 * HZ, FIRE = 0.6 * HZ;
  const boomAt = (c, tick = c.tick) => {
    const at = c.downAt || c.upAt; return at && tick >= at ? Math.max(0, 0.35 - (tick - at) * DT) : 0;
  };
  const place = c => ({ tick: c.tick, s: c.s, lap: c.lap, slot: c.slot, leg: c.leg, t: c.t, wait: c.wait, hold: c.hold, done: c.done, sk: c.sk, guard: c.guard, safe: c.safe, slow: c.slow });
  const KEYS = ['slot', 's', 'lap', 'v', 'y', 'vy', 'w', 'bat', 'pole', 'outs', 'wait', 'hold', 't', 'lapT', 'top', 'time', 'outV', 'form', 'load', 'sk', 'skUsed', 'skN', 'skK', 'slow', 'aid', 'u', 'st'], DUEL = ['leg', 'uses', 'guard', 'rest', 'safe'], FLAGS = ['air', 'done', 'dnf', 'launched', 'poleOn'];
  // 換棒後新車的起始狀態；重算別人的車時也用這一份
  const baton = (T, e, leg, s, grade) => ({ v: S.PASS[grade], y: S.ground(T, e.slot, s), vy: 0, air: false, w: 0, bat: 1, pole: 1, sk: 0, skUsed: 0, skN: 0, skK: 0, slow: 0, aid: 0, load: 0, plan: null, ahead: null, hitBy: {}, pass: null, err: 0, cool: null, aim: null, due: null, wait: 0, guard: 0, rest: 0, duck: 0, safe: 2 });
  /* 查核別人的車，分兩層：
     一、不可能的資料（超過這台車的極限、時間超前、比賽時間跑得比真的時間慢很多）直接不收，收太多次就由自己這邊照規則把那台車跑完。
     二、可疑的資料：從上一份快照用同一份規則重跑到這一份，多跑出來的距離記在 odd，慢慢消退；超過 max 只做記號，不處罰。
         strict 打開的話，第二層也會接手。窄軌道沒有碰撞，重跑的結果要一樣；大路有碰撞和尾流，寬限由 tools/cheat.js 量過。
     floor：完賽時間最少要是「永遠不會翻車、電池不會沒電的同一台車」的幾成；late：落後真的時間幾秒做記號、幾秒不收 */
  const AUDIT = { strict: false, lane: { max: 4, leak: 0.1 }, open: { max: 8, leak: 0.1 }, loose: 12, bad: 12, ahead: 2.5, floor: { lane: 0.88, open: 0.84, line: 0.72 }, late: [2, 8], drag: 5 };
  class Race {
    /* o: { def, seed, entrants:[{ id, name, spec, look, slot, owner, bot, skill }], me, onEvent(type, index, car, info), send(snap) } */
    constructor(o) {
      this.o = o; this.def = o.def; this.T = S.buildTrack(o.def); this.entrants = o.entrants; this.elapsed = -99; this.maxLoad = 0; this.over = false;
      this.cars = o.entrants.map((e, i) => {
        const r = S.rng(o.seed * 31 + i * 977 + 5), c = S.mkCar(e.spec, e.slot, r, e.skill);
        c.y = S.ground(this.T, c.slot, 0); c.tick = 0; c.seen = 0; c.err = 0; c.poleOn = false; c.hold = 0; c.s = e.s0 || 0; if (c.s) c.y = S.ground(this.T, c.slot, c.s);
        if (this.T.open) { c.rand = S.rng(o.seed * 13 + i * 71); c.mad = 0.25 + c.rand() * 0.5; }
        if (e.bot) { c.v = 3 + r() * 5; c.launched = true; c.lim = 0.9 + r() * 0.12; c.luck = 0.975 + r() * 0.05; c.skill *= c.luck; }
        if (e.team) { c.leg = 0; c.uses = 0; c.from = 0; c.to = this.T.marks[0]; c.dice = S.rng(o.seed * 7 + i * 131); } return c; // 對手每場狀況不同，重跑才有變化
      });
      this.mine = o.entrants.findIndex(e => e.id === o.me);
      if (this.cars.some((c, i) => !this.owns(i))) { this.history = this.cars.map(() => []); this.cars.forEach((c, i) => { if (!this.owns(i)) { c.base = this.snap(i); c.odd = c.oddTop = c.loose = c.bad = c.guards = c.drag = 0; c.lag = 1.5; c.heard = 0; c.play = { press: 0, quick: 0, tap: 0, rush: 0, guard: 0, snap: 0, at: 0 }; } }); }
    }
    // 距離綠燈的真正秒數。分頁在背景時 advance 會停，所以能問就問時鐘
    time() { return this.o.now ? this.o.now() : this.clock; }
    owns(i) { return this.entrants[i].owner === this.o.me; }
    // sec：距離綠燈的秒數，負值是倒數中
    advance(sec) {
      this.elapsed = this.clock = sec; const target = Math.floor(sec * HZ);
      this.cars.forEach((c, i) => { if (c.behind) { c.behind = false; if (!c.done && c.tick < target) this.run(c, i, target); } if (c.turned && target - (c.steerAt || 0) >= 6) { c.turned = false; c.steerAt = target; if (!c.done) this.o.send(this.snap(i)); } });
      if (this.T.open) this.mix(target); else { // 一格一格一起走，絕招的影響才不會隨畫面更新頻率改變
        let t = target; for (const c of this.cars) if (!c.done) t = Math.min(t, c.tick);
        while (t < target && !this.cars.every(c => c.done)) { t++; this.cars.forEach((c, i) => { if (c.tick < t) this.run(c, i, t); }); this.foes(); }
      }
      // 完賽那一包只有一次，掉了對方就會一直等：之後每秒再送一次，最多 20 次
      if (this.o.send) this.cars.forEach((c, i) => { if (c.done && !c.left && this.owns(i) && (c.again || 0) < 20 && sec - (c.toldAt == null ? c.toldAt = sec : c.toldAt) >= 1) { c.toldAt = sec; c.again = (c.again || 0) + 1; this.o.send(this.snap(i)); } });
      if (!this.over && this.cars.every(c => c.done)) { this.over = true; this.emit('over', -1); }
    }
    /* 會牽涉到別台車的絕招。每個人只改自己擁有的車，再用快照告訴別人，連線時兩邊才會一致：
       被干擾由「被影響的車」的主人判定；超車加速和鎖定由「用絕招的車」的主人判定 */
    hurt(c, i, a, j, t, kind, age = 0, side = c.slot < a.slot, slow = c.slow) {
      const hit = c.hitBy = c.hitBy || {}; let send = false;
      if (slow < t - 0.4 && c.slow < t - age) { c.slow = t - age; send = true; }
      if (!hit[j]) {
        hit[j] = true; const dir = side ? -1 : 1;
        if (this.T.line) { c.w += { back: 0.85, quake: 0.7, front: 0.7 }[kind] || 0.5; c.u += dir * 4; }
        else if (this.T.open && kind === 'front') { c.u += dir * 6; c.w = Math.min(0.8, c.w + 0.25); }
        if (this.T.line || this.T.open && kind === 'front') { c.why = 'hit'; c.by = j; c.byT = c.t - age; }
        this.emit('hurt', i, { j });
      }
      return send;
    }
    // 氣砲只看同一格的兩車。丟了發招包時，後續快照仍帶著射擊期間的路徑。
    cannon(c, i, a, j, tick, target) {
      const n = tick - a.skAt, k = (n - 1) * 2, path = a.shot;
      if (!target || target.tick !== tick || !path || n < 1 || n > FIRE || k >= path.length || c.done || target.leg !== c.leg) return false;
      const seen = c.shots = c.shots || {}; if (seen[j] === a.skAt) return false;
      const p = path[k], lap = this.T.line ? 0 : Math.floor(p / this.T.len), source = { sp: a.sp, skN: 1, sk: a.sp.sk.dur - n * DT, slot: path[k + 1], lap, s: p - lap * this.T.len };
      const t = S.hurtBy(this.T, target, source); if (!t) return false;
      seen[j] = a.skAt; const age = (c.tick - tick) * DT;
      if (age >= t || c.skAt != null && c.skAt >= tick) return false;
      return this.hurt(c, i, source, j, t, 'front', age, target.slot < source.slot, target.slow);
    }
    trace(c) {
      const n = c.tick - c.skAt;
      if (c.shot && n >= 1 && n <= FIRE && c.skN && c.sk > 0 && !c.done && !(c.wait > 0)) {
        c.shot[2 * n - 2] = S.progress(this.T, c); c.shot[2 * n - 1] = c.slot;
      }
    }
    foes() {
      if (this.history) this.cars.forEach((c, i) => { if (!c.done) this.history[i][c.tick % KEEP] = place(c); });
      this.cars.forEach((c, i) => { if (c.shot && this.owns(i)) this.trace(c); });
      if (this.cars.every(c => !(c.sk > 0) && !(c.shot && c.tick - c.skAt <= FIRE))) return; const T = this.T, pos = this.cars.map(c => S.progress(T, c));
      this.cars.forEach((c, i) => {
        if (!this.owns(i) || c.done) return; let send = false; const e = c.sp.sk, hit = c.hitBy = c.hitBy || {};
        this.cars.forEach((a, j) => {
          if (a === c) return;
          if (a.shot && !this.owns(j)) { if (this.cannon(c, i, a, j, c.tick, c)) send = true; return; }
          const t = S.hurtBy(T, c, a), kind = a.sp.sk.foe && a.sp.sk.foe.kind; if (!t || (hit[j] && kind !== 'trail')) return;
          if (this.hurt(c, i, a, j, t, kind)) send = true;
        });
        if (S.MAIN(c) && !(c.wait > 0) && e.bite) { const was = c.ahead; c.ahead = this.cars.map((a, j) => a !== c && !a.done && pos[j] > pos[i]); if (was) was.forEach((w, j) => { const o = this.cars[j]; if (w && !c.ahead[j] && !o.done && !(o.wait > 0) && !S.walled(T, c, o) && !(c.bit = c.bit || {})[j]) { c.bit[j] = true; /* 同一台車一招只算一次 */ c.v += e.bite * (T.line && e.lock ? 0.4 : 1); c.skN++; c.sk = Math.min(e.dur, c.sk + 0.7); send = true; this.emit('bite', i, { j }); } }); }
        if (S.MAIN(c) && e.lock) { let best = -1, gap = e.lock.far; this.cars.forEach((a, j) => { const d = S.prey(T, c, a); if (d && d < gap) { gap = d; best = j; } }); const on = best >= 0 ? best + 1 : 0; if (on !== c.skK) { c.skK = on; send = true; } }
        if (send && this.o.send) this.o.send(this.snap(i));
      });
    }
    // 開放賽道：所有車一起往前走，每一格檢查碰撞
    mix(target) {
      let t = target; for (const c of this.cars) if (!c.done) t = Math.min(t, c.tick);
      while (t < target && !this.cars.every(c => c.done)) {
        t++; this.cars.forEach((c, i) => { if (c.tick < t) this.run(c, i, t); if (c.bump) { if (c.bump > 3) this.emit('wall', i, c.bump); c.bump = 0; } });
        for (const [i, j, p] of S.collide(this.T, this.cars, n => this.owns(n))) {
          this.emit('hit', i, { j, p }); if (!this.o.send) continue;
          for (const n of [i, j]) if (this.owns(n) && this.cars[n].tick - (this.cars[n].sent || -99) > 8) { this.cars[n].sent = this.cars[n].tick; this.o.send(this.snap(n)); }
        }
        if (this.T.line) { // 接力大路：尾流、絕招震波
          S.tow(this.T, this.cars); if (this.T.zones.length) { const top = Math.max(...this.cars.map(c => c.dnf ? 0 : c.done ? this.T.goal : c.s)); for (const c of this.cars) if (!c.done && !(c.wait > 0)) c.tow += Math.max(0, Math.min(1, (top - c.s - 10) / 60)) * 2.6; } // 落後的隊伍會拿到一點推力，三隊才不會一下就拉開
          // 對方的時鐘可能較快，震波要等本機走到事件那一格才開始。
          for (const c of this.cars) if (c.upAt) c.boom = boomAt(c, t);
          for (const [a, b, hold] of S.shock(this.T, this.cars, n => this.owns(n), DT)) { if (hold) continue; const h = this.cars[b].blown = this.cars[b].blown || {}; if (!(h[a] > this.cars[b].t)) this.emit('blow', b, { j: a }); h[a] = this.cars[b].t + 1.5; }
        }
        this.foes(); if (this.T.zones.length) this.fight();
      }
    }
    // 分合軌道：絕招會冷卻後再用、鎖定對手、防禦
    fight() {
      const F = S.FIGHT; this.cars.forEach((c, i) => {
        for (const k of ['guard', 'rest', 'safe']) if (c[k] > 0) c[k] = Math.max(0, c[k] - DT);
        if (c.skUsed && !(c.sk > 0)) { if (c.skEnd == null) c.skEnd = c.tick; c.cool = (c.cool === undefined || c.cool === null ? F.cool : c.cool) - DT; if (c.cool <= 0) { c.skUsed = 0; c.cool = null; } }
        if (c.duck > 0) { c.duck -= DT; if (c.duck <= 0) this.defend(i); }
        const a = c.aim; if (!a) return; const o = this.cars[a.j]; if (c.done || c.wait > 0 || o.done || o.wait > 0 || o.leg !== a.leg || Math.abs(o.s - c.s) > F.far + 6 || S.walled(this.T, c, o) || S.flying(o) || o.safe > 0 || o.w >= 1) { c.aim = null; return; }
        if ((a.t -= DT) > 0) return; c.aim = null; if (!this.owns(a.j)) return; // 連線時，打中沒有由被打的人判定，再用快照說結果
        if (o.guard > 0) { o.safe = 1.5; c.v *= 0.82; c.w = Math.min(0.8, c.w + 0.3); this.emit('block', a.j, { j: i }); this.tell(a.j, { j: i, kind: 'block' }); return; }
        o.safe = F.safe; o.by = i; o.byT = o.t; o.why = 'hit'; if (o.sk > 0) o.skEnd = o.tick; o.sk = Math.min(o.sk, 0); if (a.back) { o.slow = Math.max(o.slow, 1.5); o.v *= 0.8; o.w = Math.min(0.9, o.w + 0.4); } else o.w = 2; this.emit('strike', a.j, { j: i, back: a.back }); this.tell(a.j, { j: i, kind: a.back ? 'drag' : 'strike' });
      });
    }
    tell(i, hit) { if (this.o.send && this.owns(i)) this.o.send({ ...this.snap(i), hit }); }
    defend(i = this.mine) { const c = this.cars[i]; if (!c || !this.T.zones || !this.T.zones.length || this.elapsed < 0 || c.done || c.wait > 0 || c.rest > 0) return false; c.guard = S.FIGHT.guard; c.rest = S.FIGHT.rest; this.emit('guard', i); if (this.o.send && this.owns(i)) this.o.send(this.snap(i)); return true; }
    setSteer(v) { const c = this.cars[this.mine]; if (!this.T.open || !c || c.done || c.st === v) return; c.st = v; if (!this.o.send) return; const n = Math.floor(this.elapsed * HZ); if (n - (c.steerAt || -99) < 6) { c.turned = true; return; } c.steerAt = n; this.o.send(this.snap(this.mine)); } // 連按方向最多 0.05 秒送一次，自己的車不受影響
    run(c, i, target) {
      const e = this.entrants[i], own = this.owns(i) || c.seized; let n = 0;
      while (c.tick < target && !c.done && n++ < HZ * LIMIT) {
        if (e.bot && own && c.rand && c.tick % 18 === 0) c.st = S.steer(this.T, c, this.cars, c.mad, c.rand);
        if (e.bot) { if (this.T.line) c.brace = S.bracing(this.T, c); c.poleOn = S.autoPole(c, c.lim); }
        if (e.bot && own && c.tick % 30 === 0 && (S.autoSkill(this.T, c, this.cars) || this.T.line && S.canSkill(c) && S.legU(this.T, c) > 0.08 && c.rand() < 0.3 && (this.T.zones.length ? S.aimAt(this.T, this.cars, i) : this.cars.some(o => o !== c && S.reach(this.T, c, o))))) this.skill(i);
        if (c.seized && !e.bot) { if (this.T.line) c.brace = S.bracing(this.T, c); c.poleOn = S.autoPole(c, 0.9); }
        const s0 = c.s, y0 = c.y, o0 = c.slot, ev = S.step(this.T, c, DT, c.poleOn); c.tick++; c.mv = ev === 'lap' || c.wait > 0 || c.done || !(c.s > s0) || c.s - s0 > 1.5 ? null : [c.s - s0, c.y - y0, c.slot - o0]; // 這一格走了多少，只給畫面補間用
        if (c.skUsed && !c.sk && c.skEnd == null) c.skEnd = c.tick;
        if (c.upAt) c.boom = boomAt(c);
        if (c.shot) this.trace(c);
        if (e.team && c.leg < 2 && !c.done && !(c.wait > 0) && c.s >= c.to) { if (own) { this.relay(c, i); if (this.o.send && !c.seized) this.o.send(this.snap(i)); } else { c.s = c.to - 0.01; c.tick = target; break; } } // 別人的車停在交棒點，等對方說換好了
        if (c.t > LIMIT && !c.done) { c.done = true; c.dnf = true; }
        if (i === this.mine) this.maxLoad = Math.max(this.maxLoad, c.load || 0);
        // 別人的車由對方宣布完賽，避免兩邊算出不同結果
        if (!own && c.done) { c.done = false; c.dnf = false; c.time = 0; c.lap = Math.min(c.lap, this.def.laps - 1); c.s = (this.T.line ? this.T.goal : this.T.len) - 0.01; c.v = 0; c.tick = target; break; }
        if (ev && c.tick > c.seen) { c.seen = c.tick; this.emit(ev, i); }
        if (own && this.o.send && !c.seized && (c.tick % 30 === 0 || ev === 'out' || ev === 'finish' || c.done)) this.o.send(this.snap(i));
      }
      if (c.done) { if (c.end == null) c.end = c.tick; c.tick = Math.max(c.tick, target); }
    }
    /* 接力：同一隊一次只有一台在跑，跑到交棒點就換下一台。電量、導桿、絕招都是新車自己的 */
    relay(c, i, told) {
      const e = this.entrants[i], grade = told || (e.bot ? (c.dice() < 0.35 ? 'perfect' : 'good') : c.pass || 'none'), m = e.team[++c.leg], s = c.to; c.grade = grade;
      c.laps.push(c.lapT); c.lapT = 0; e.spec = c.sp = m.spec; e.look = m.look; c.skill = (m.skill || 1) * (c.luck || 1); c.s = c.from = s; c.to = this.T.marks[c.leg] || this.T.goal;
      c.slot = e.slot; c.u = 0; c.tow = 0; c.boom = 0; Object.assign(c, baton(this.T, e, c.leg, s, grade));
      for (const k of EVENTS) c[k] = null; c.shot = null;
      for (const a of this.cars) if (a.hitBy) delete a.hitBy[i]; this.emit('relay', i, { grade });
    }
    // 離交棒點還有幾秒；不是接力、最後一棒或還很遠就回傳 null
    passIn() { const c = this.cars[this.mine]; if (!c || !this.entrants[this.mine].team || c.leg >= 2 || c.done || c.wait > 0 || c.pass) return null; const t = (c.to - c.s) / Math.max(1, c.v); return t < 1.1 ? t : null; }
    passOn() { const t = this.passIn(); if (t === null) return null; return this.cars[this.mine].pass = S.passGrade(t); }
    emit(t, i, info) { if (this.o.onEvent) this.o.onEvent(t, i, this.cars[i], info); }
    press() { // 起跑
      const c = this.cars[this.mine]; if (!c || c.launched || this.elapsed < -3) return null;
      const g = S.launch(c, this.elapsed); if (this.o.send) this.o.send(this.snap(this.mine)); return g;
    }
    // 分合軌道放絕招：i 用了新的一招，a 是鎖定的目標。電腦車要不要防禦由它的主人決定
    lock(i, a) {
      const c = this.cars[i]; c.cool = null; c.aim = null; c.due = null; for (const o of this.cars) if (o.hitBy) delete o.hitBy[i]; if (!a) return; const o = this.cars[a.j], e = this.entrants[a.j];
      c.aim = { j: a.j, t: S.FIGHT.warn, back: a.back, leg: o.leg }; c.due = a.j; /* 等對方回報結果，一招只算一次 */ this.emit('aim', a.j, { j: i, back: a.back }); if (e.bot && this.owns(a.j) && !(o.rest > 0) && o.dice() < (e.ward || 0)) o.duck = Math.min(o.duck > 0 ? o.duck : 9, 0.15 + o.dice() * 0.4);
    }
    // 放絕招。馬上送快照，對方畫面才會跟著衝
    skill(i = this.mine) {
      const c = this.cars[i]; if (!c || this.elapsed < 0 || !S.skillGate(this.T, c, this.cars) || !S.useSkill(c)) return false; if (c.sp.sk.bite) { const p = S.progress(this.T, c); c.ahead = this.cars.map(a => a !== c && !a.done && S.progress(this.T, a) > p); } c.bit = {}; c.uses = (c.uses || 0) + 1; this.emit('skill', i);
      if (this.T.zones.length) this.lock(i, S.aimAt(this.T, this.cars, i)); if (this.o.send) this.o.send(this.snap(i));
      return true;
    }
    setPole(on) {
      const c = this.cars[this.mine]; if (!c || c.done || c.poleOn === on) return; c.poleOn = on; if (this.o.send) this.o.send(this.snap(this.mine));
    }
    snap(i) { const c = this.cars[i], a = { i, tick: c.done && c.end != null ? c.end : c.tick, laps: c.laps.map(x => +x.toFixed(3)) }; for (const k of KEYS) a[k] = c[k] || 0; for (const k of FLAGS) a[k] = c[k] ? 1 : 0;
      for (const k of EVENTS) if (c[k] != null) a[k] = c[k];
      if (c.shot && c.tick - c.skAt <= KEEP) a.shot = c.shot.slice();
      if (this.entrants[i].team) { for (const k of DUEL) a[k] = c[k] || 0; a.grade = c.grade || 'none'; if (c.aim) a.aim = { j: c.aim.j, back: !!c.aim.back, leg: c.aim.leg }; } return a; }
    // 起飛車道由起飛時的路寬決定；跨過單線時不能拿下方的路寬夾車。
    flight(a, sk, old) {
      const T = this.T, x = a.skK, u = a.upSlot, up = a.upAt, down = a.downAt;
      if (!a.skN) return !x && up == null && down == null && u == null;
      if (a.skN > 2 || !(x >= 0 && x < T.goal) || !Number.isFinite(u) || !(up > a.skAt && up <= a.tick) || up - a.skAt > (sk.dur - sk.tail) * HZ + 1) return false;
      if (old && old.skN && (x !== old.skK || up !== old.upAt || u !== old.upSlot || old.downAt && down !== old.downAt)) return false;
      if (old && (!old.skN && up <= old.tick || old.skN === 1 && down != null && down <= old.tick)) return false;
      const [lo, hi] = T.open ? S.limits(T, x, u) : [u, u], pad = T.zones.length ? 0.12 : 1e-6;
      if (u < lo - pad || u > hi + pad) return false;
      if (!T.open && (![0, 1, 2].includes(u) || a.skN === 1 && u !== (this.entrants[a.i].slot + a.lap) % 3)) return false;
      if (sk.crest && (T.line || !sk.warp.low) && !S.onCrest(T, u, x)) return false;
      const plan = S.warpPlan(T, sk, u, x); if (!plan) return false;
      if (a.skN === 2) {
        if (!(down >= up && down <= a.tick) || (down - up + 1) * DT * 90 * sk.warp.v + 1.2 < plan.len) return false;
        if (a.tick === down && (a.air || Math.abs(a.s - plan.s1) > (T.open ? 1.2 : 0.01))) return false;
        return !a.sk || sk.steady && a.sk <= 0.05 + 1e-9 || Math.abs(a.sk - (sk.tail - (a.tick - down) * DT)) < 1e-6;
      }
      if (Math.abs(a.sk - Math.max(sk.tail + 0.01, sk.dur - (a.tick - a.skAt) * DT)) > 1e-6) return false;
      if (down != null || !a.sk || !a.air || a.wait > 0 || a.sk <= sk.tail || a.vy !== 0 || Math.abs(a.slot - u) > (T.open ? 0.86 : 0)) return false;
      if (a.slot < lo - pad || a.slot > hi + pad) return false;
      const pose = S.flyPose(T, { sp: { sk }, slot: a.slot, skK: x, s: a.s });
      if (!pose || a.s < x - 0.01 || a.s > pose.plan.s1 + 0.01 || Math.abs(a.y - pose.h) > (T.open ? 0.8 : 0.01)) return false;
      const dist = (a.tick - up + 1) * DT * sk.warp.v;
      if (pose.u * pose.plan.len > 90 * dist + 1.2 || !T.open && Math.abs(pose.u * pose.plan.len - a.v * dist) > 0.01) return false;
      a.fly = true; return true;
    }
    // 對手可能晚到、剛出軌，或還停在交棒點。只在有同時段的資料時排除不可能的目標。
    possible(a, j, far) {
      const o = this.cars[j], T = this.T; if (!o || j === a.i) return false;
      const near = b => {
        const gap = S.progress(T, b) - S.progress(T, a), lag = Math.abs(b.tick - a.tick) * DT;
        return !b.done && !(b.wait > 0) && !(b.hold > 0) && (!S.walled(T, a, b) || lag > 0.1) &&
          gap > -4 - lag * 45 && gap < far + 8 + lag * 45 && (!T.open || Math.abs(b.slot - a.slot) <= 2.8 + lag * 6);
      };
      if (Math.abs(o.tick - a.tick) <= HZ && near(o)) return true;
      const h = this.history && this.history[j]; let known = false;
      for (let n = a.tick; h && n >= Math.max(0, a.tick - HZ); n--) {
        const b = h[n % KEEP]; if (!b || b.tick !== n) continue; known = true; if (near(b)) return true;
      }
      return !known && Math.abs(o.tick - a.tick) > HZ;
    }
    recoil(a, sk, old, last) {
      const p = a.startPole, n = a.tick - a.skAt, paid = Math.min(p, sk.recoil);
      if (!(p >= 0 && p <= 1) || old && p !== old.startPole || last && (old ? a.pole : p) > last.pole + 1e-6) return false;
      if (a.skK || a.skN > 1 || a.skAt < 126 || a.sk && a.skN !== +(n > 0) || a.skN && !n) return false;
      if (a.pole > p - (a.skN ? paid : 0) + 1e-6 || a.sk && n && a.w + n * DT * 1.1 + 1e-6 < Math.min(this.T.open ? 0.6 : 1, 0.2 + (sk.recoil - paid) * 2.2)) return false;
      const path = a.shot; if (path == null) return n > KEEP;
      if (!Array.isArray(path) || path.length % 2 || path.length > 2 * Math.min(FIRE, n) || path.some(x => !Number.isFinite(x))) return false;
      if (!a.skN && path.length || a.sk && path.length < 2 * Math.min(FIRE, n - 1)) return false;
      const T = this.T, end = T.line ? a.s : S.progress(T, a);
      for (let k = 0; k < path.length; k += 2) {
        const x = path[k], slot = path[k + 1];
        if (x < 0 || x > T.len * this.def.laps || (T.open ? Math.abs(slot) > T.open + S.WIDER : ![0, 1, 2].includes(slot))) return false;
        if (k && Math.abs(x - path[k - 2]) > 4 || Math.abs(x - end) > 12 + (n - k / 2) * 110 * DT) return false;
        if (old && old.shot && k < old.shot.length && k / 2 + 1 < old.tick - old.skAt && (x !== old.shot[k] || slot !== old.shot[k + 1])) return false;
      }
      return true;
    }
    // 只跟上一次收下的狀態比較，不能拿本機預測的出軌或技能結束來判對方違規。
    skillState(c, e, a, sk) {
      const duel = e.team && this.T.zones.length, last = c.netState && c.netState.leg === a.leg ? c.netState : null;
      const at = a.skAt, end = a.skEnd, n = a.tick - at, cool = S.FIGHT.cool * HZ, count = e.team ? a.uses - (last ? last.uses : 0) : 0;
      if (![0, 1].includes(a.skUsed) || !Number.isInteger(a.skN) || a.skN < 0 || EVENTS.some(k => a[k] != null && (!Number.isFinite(a[k]) || !['upSlot', 'startPole'].includes(k) && (!Number.isInteger(a[k]) || a[k] < 0 || a[k] > a.tick)))) return false;
      if (e.team && (a.uses > a.leg + 1 + Math.floor(a.tick / cool) || last && count > 1 + Math.floor((a.tick - last.tick) / cool))) return false;
      if (at == null) return !a.sk && !a.skUsed && !a.skN && !a.skK && !a.shot && EVENTS.every(k => a[k] == null) && !(last && last.skAt != null) && (!count || a.leg && !last);
      if (!sk || !at || a.sk > sk.dur + 1e-6 || a.sk && (!a.skUsed || a.wait > 0 || end != null) || !a.sk && (end == null || end < at)) return false;
      const old = last && last.skAt === at ? last : null;
      if (!old && last && (at < last.tick || last.skAt != null && !duel)) return false;
      if (old && (a.skN < old.skN || !old.sk && a.sk || !old.skUsed && a.skUsed || old.skEnd != null && old.skEnd !== end || old.prevEnd !== a.prevEnd || end != null && old.sk && end < old.tick)) return false;
      if (!duel && (!a.skUsed || a.prevEnd != null)) return false;
      if (e.team) {
        const start = Math.round(a.laps.slice(0, a.leg).reduce((x, y) => x + y, 0) * HZ);
        if (a.aim && (!Number.isInteger(a.aim.j) || !this.cars[a.aim.j] || a.aim.j === a.i || !Number.isInteger(a.aim.leg) || a.aim.leg < 0 || a.aim.leg > 2)) return false;
        if (at < start || !a.uses || last && (!!count === !!old) || !last && c.netState && a.uses <= c.netState.uses) return false;
        if (!a.leg && (a.uses > 1) !== (a.prevEnd != null)) return false;
        if (!a.skUsed && (end == null || a.tick - end < cool - 1) || a.skUsed && end != null && a.tick - end > cool + 1 && !a.done) return false;
        if (a.prevEnd != null && (a.prevEnd < start || at - a.prevEnd < cool - 1)) return false;
        if (!old && last && last.skAt != null) {
          const earliest = last.skEnd == null ? last.tick : last.skEnd;
          if (a.prevEnd == null || at - earliest < count * (cool - 1) || count === 1 && (a.prevEnd < earliest || last.skEnd != null && a.prevEnd !== last.skEnd)) return false;
        }
      }
      const extra = sk.bite ? 0.7 * a.skN : 0, left = sk.dur - n * DT, held = sk.steady && a.sk <= 0.05 + 1e-9; // 在彎道裡收招，sim 會把剩下的時間停在 0.05 秒，等出彎才結束
      if (a.sk && !held && !(sk.warp && a.skN) && (a.sk < left - 1e-5 || a.sk > left + extra + 1e-5)) return false;
      if (old && a.sk && !held && !(sk.warp && a.skN) && a.sk > old.sk - (a.tick - old.tick) * DT + (sk.bite ? 0.7 * (a.skN - old.skN) : 0) + 1e-5) return false;
      if (old && !held && a.sk > old.sk + (sk.bite ? 0.7 * (a.skN - old.skN) : 0) + 1e-6 && !(sk.warp && a.skN === 1 && a.sk <= sk.tail + 0.011)) return false;
      if (!sk.warp && (a.upAt != null || a.downAt != null || a.upSlot != null) || !sk.recoil && (a.startPole != null || a.shot != null)) return false;
      if (sk.warp) {
        if (sk.crest && !duel && !n && a.sk && S.nextCrest(this.T, { ...a, sp: { sk } }, sk.crest) == null && !(a.tick - a.skAt <= 2 && S.flatCut(this.T, { ...a, air: false, s: Math.max(0, a.s - (a.tick - a.skAt) * a.v * DT), sp: { sk } }))) return false; // 平地起飛：按下後馬上就會飛
        return this.flight(a, sk, old);
      }
      if (sk.recoil) return this.recoil(a, sk, old, last);
      if (sk.lock && (!Number.isInteger(a.skK) || a.skK && (!n || !this.cars[a.skK - 1] || a.skK === a.i + 1 || a.sk > sk.tail && !this.possible(a, a.skK - 1, sk.lock.far)))) return false;
      if (sk.lock && sk.lock.need && !duel && !n && !this.cars.some((o, j) => this.possible(a, j, sk.lock.far))) return false;
      if (sk.bite) return a.skN < this.cars.length && (!a.skN || n > 0) && (sk.lock || !a.skK);
      if (sk.kick) return a.skN <= n && (!old || a.skN - old.skN <= a.tick - old.tick) && (!a.skK || a.skN && (this.T.k.includes(a.skK) || this.T.zones.length && Math.abs(a.skK) < 1));
      if (sk.hop) return a.skN <= 2 && !a.skK;
      if (sk.charge) return a.skN === 1 ? a.skK >= 0.35 && a.skK <= 1 : !a.skN && !a.skK;
      if (sk.foe && sk.foe.kind === 'trail') return a.skN <= 1 && a.skK >= 0 && a.skK <= this.T.len * this.def.laps;
      return a.skN <= (sk.blast || sk.slam ? 1 : 0) && (sk.lock || !a.skK);
    }
    /* 同一台車最快能到哪：永遠不會翻車、電池不會沒電、起跑完美，每跑一個單位記下花了幾秒。真人加上絕招最多比它快一成左右 */
    ghost(c, e, leg) {
      const k = c.ghosts = c.ghosts || {}; if (k[leg]) return k[leg]; const T = this.T, from = leg ? T.marks[leg - 1] : 0, to = e.team ? T.marks[leg] || T.goal : 0;
      const x = S.mkCar(e.team ? e.team[leg].spec : c.sp, e.slot, S.rng(1), Math.max(1, c.skill || 1)), at = [0]; x.form = 1.012; x.launched = true; x.v = e.team && leg ? 13 : 10; x.s = x.from = from; x.to = to; x.y = S.ground(T, x.slot, from);
      for (let n = 1; n < HZ * 90 && !x.done && !(to && x.s >= to); n++) { x.aid = T.loops.length ? 1 : 0; const v = x.v; S.step(T, x, DT, false); x.w = 0; x.bat = 1; if (x.wait > 0) { x.done = x.dnf = false; x.wait = DT / 2; S.step(T, x, DT, false); x.v = v; } const d = Math.floor((x.done ? T.len * this.def.laps : x.lap * T.len + x.s) - from); while (at.length <= d) at.push(n * DT); }
      return k[leg] = at;
    }
    reach(c, e, a, p) { // 這台車在這個時間到得了這裡嗎
      const T = this.T, f = AUDIT.floor[T.line ? 'line' : T.open ? 'open' : 'lane'], ok = (leg, d, t) => { const g = this.ghost(c, e, leg), n = Math.floor(d); return n < 1 || t + 1 >= f * g[Math.min(n, g.length - 1)]; };
      if (!e.team) return ok(0, p - (e.s0 || 0), a.t); const won = a.done && !a.dnf;
      for (let k = 0; k < a.leg + (won ? 1 : 0); k++) if (!ok(k, (T.marks[k] || T.goal) - (k ? T.marks[k - 1] : 0), a.laps[k])) return false;
      return won || ok(a.leg, p - (a.leg ? T.marks[a.leg - 1] : 0), a.lapT);
    }
    // 數值合不合理：位置要在那一段的路面裡，棒次、時間、距離要對得上
    sane(c, e, a) {
      const T = this.T, p0 = T.line ? a.s : a.lap * T.len + (a.done && !a.dnf ? 0 : a.s), in_ = (k, lo, hi) => a[k] >= lo && a[k] <= hi, sk = (e.team ? e.team[a.leg].spec : c.sp).sk, now = a.tick / HZ, won = a.done && !a.dnf;
      if (!(in_('bat', 0, 1) && in_('pole', 0, 1) && in_('v', 0, T.line ? 140 : 90) && in_('w', -0.01, 9) && in_('t', 0, LIMIT + 11) && in_('lapT', 0, LIMIT + 11) && in_('time', 0, LIMIT + 11) && in_('wait', -0.02, T.wait) && in_('hold', -0.02, 1) && a.form === c.form && in_('outs', 0, 999) && in_('sk', 0, 1e9) && in_('y', -50, 200) && in_('vy', -200, 200) && in_('top', 0, 200) && in_('load', 0, 1e6))) return false;
      // 位置要在那一段的路面裡；只有真的在飛越航線上才能例外
      a.fly = false;
      if (!Array.isArray(a.laps) || a.laps.some(x => !Number.isFinite(x)) || !this.skillState(c, e, a, sk)) return false;
      if (T.open && !a.fly) { const [lo, hi] = S.limits(T, Math.min(a.s, T.len - 1e-6), a.slot); if (a.slot < lo - 0.35 || a.slot > hi + 0.35) return false; }
      if (e.team) { const from = a.leg ? T.marks[a.leg - 1] : 0, to = T.marks[a.leg] || T.goal; if (a.s < from - 1 || a.s > to + 2) return false; }
      // 時間：和格數對得上，每一棒（圈）加起來要等於總時間，而且不能快得不合理
      const L = Array.isArray(a.laps) ? a.laps : [], n = e.team ? a.leg + (won ? 1 : 0) : a.lap; if (L.length !== n || Math.abs(a.t - now) > 0.1) return false;
      if (Math.abs(L.reduce((x, y) => x + y, 0) + (won ? 0 : a.lapT) - a.t) > 0.03 || L.some((x, k) => !(x >= (e.team ? (T.marks[k] || T.goal) - (k ? T.marks[k - 1] : 0) : T.len) / 110))) return false;
      if (!this.reach(c, e, a, p0)) return false;
      if (won ? a.lap !== this.def.laps || T.line && a.s < T.goal - 1 || e.team && a.leg !== 2 || Math.abs(a.time - a.t) > 0.02 : a.time !== 0 || a.dnf && !a.done || a.lap >= this.def.laps) return false;
      // 每格只按實際經過的時間補回寬限。等待中不能移動，重生那格才允許跳到出口。
      const b = c.netState, p = T.line ? a.s : a.lap * T.len + (won ? 0 : a.s), dt = (a.tick - (c.net || 0)) * DT;
      if (!Number.isInteger(a.outs) || b && a.outs < b.outs || a.wait > 0 && (!a.outs || a.v || a.sk)) return false;
      if (b && a.wait > 0 && (a.outs === b.outs ? !(b.wait > 0) || Math.abs(a.wait + dt - b.wait) > 1e-5 : dt + a.wait + 1e-5 < T.wait)) return false;
      let jump = 0;
      if (b && b.wait > 0) {
        if ((!dt || dt + 1e-6 < b.wait) && (!a.done || !a.dnf) && (a.wait <= 0 || Math.abs(a.wait + dt - b.wait) > 1e-5 || Math.abs(p - c.netP) > 1e-5 || a.outs !== b.outs)) return false;
        if (dt + 1e-6 >= b.wait && a.outs === b.outs && a.wait <= 0) {
          const l = S.loopAt(T, b.s), h = S.holeAt(T, b.slot, b.s);
          jump = l ? l.s + l.len + 0.3 - b.s : h ? S.logCut(h) + S.LOG.drop + 1 - b.s : 0;
        }
      }
      const moving = b && b.wait > 0 ? Math.max(0, dt - b.wait) : dt;
      const credit = (c.credit == null ? 12 : c.credit) + moving * 110 + jump - (p - (c.netP || 0));
      if (credit < -1e-6) return false;
      c.credit = Math.min(12, credit); c.netP = p; return true;
    }
    // 分合軌道的防禦：擋 1.5 秒、歇 6 秒。護罩要歇完才能再開；保護時間只有換棒、被打中、擋下時才有。對不上的就改回照時間減下來的值，回傳改了幾項
    duelFix(b, a) {
      const F = S.FIGHT, dt = (a.tick - b.tick) * DT, e = 0.02; let n = 0; const cap = (k, v) => { if (a[k] > v + e) { a[k] = Math.max(0, v); n++; } };
      const h = a.hit, m = h && Number.isInteger(h.j) && h.j !== a.i && this.cars[h.j]; let hit = m && ['block', 'strike', 'drag'].includes(h.kind) ? h.kind : null;
      if (hit && this.owns(h.j) && m.due !== a.i && !(m.aim && m.aim.j === a.i)) { hit = null; n++; } if (h && !hit) delete a.hit; // 我沒有瞄準他，他就不可能被我打中
      const same = a.leg === b.leg, rest = same ? Math.max(0, b.rest - dt) : 0, guard = same ? Math.max(0, b.guard - dt) : 0; cap('guard', F.guard); cap('rest', F.rest);
      if (a.guard > guard + e && (rest > e || a.rest < a.guard + F.rest - F.guard - e)) { a.guard = guard; n++; } // 還在歇就又開了護罩
      if (a.rest < rest - e) { a.rest = rest; n++; }
      cap('safe', Math.max(same ? Math.max(0, b.safe - dt) : 2, hit ? hit === 'block' ? 1.5 : F.safe : 0)); return n;
    }
    // 從 b 照規則重跑到 a 的那一格。hold(x) 決定導桿；能多快就多快，只有比這個更快才算可疑
    replay(c, e, b, a, hold, tow) {
      const T = this.T, x = { ...b, laps: [], log: [], plan: c.plan, hot: b.hot || 0 }; let leg = e.team ? b.leg : 0; for (const k of FLAGS) x[k] = !!b[k];
      const seat = () => { if (!e.team) { x.sp = c.sp; x.skill = c.skill; return; } const m = e.team[leg]; x.sp = m.spec; x.skill = (m.skill || 1) * (c.luck || 1); x.from = leg ? T.marks[leg - 1] : 0; x.to = T.marks[leg] || T.goal; x.leg = leg; }; seat();
      const go = !b.launched && a.launched; if (go) x.v = Math.max(x.v, 10); const lock = x.sp.sk && x.sp.sk.lock, again = a.skAt !== b.skAt;
      while (x.tick < a.tick && !x.done) {
        if (again && x.tick === a.skAt && (!e.team || leg === a.leg)) { x.skUsed = 0; S.useSkill(x); if (lock) x.skK = a.skK; }
        if (T.line) { x.tow = tow; x.brace = S.bracing(T, x); } S.step(T, x, DT, hold(x)); x.tick++; x.hot = x.load > 0.95 || x.w > 0.25 ? x.hot || x.tick : 0;
        if (e.team && leg < 2 && !x.done && !(x.wait > 0) && x.s >= x.to) { if (leg >= a.leg) { x.s = x.to; break; } const s = x.to; leg++; x.slot = e.slot; x.u = 0; Object.assign(x, baton(T, e, leg, s, leg === a.leg && Object.prototype.hasOwnProperty.call(S.PASS, a.grade) ? a.grade : 'perfect'), { s }); for (const k of EVENTS) x[k] = null; seat(); }
      }
      if (go) x.v = Math.max(x.v, 10); if (x.sp.sk && x.sp.sk.bite && !again) x.v += x.sp.sk.bite * Math.max(0, a.skN - b.skN); return x;
    }
    // 大路上，這一小段時間旁邊有沒有別的車：被追撞會突然變快，是正常的
    beside(a, b) {
      const T = this.T, pa = S.progress(T, a), pb = S.progress(T, b); return this.cars.some((o, j) => {
        if (j === a.i) return false; const near = (x, lag) => { const p = S.progress(T, x); return p > pb - 3 - lag * 30 && p < pa + 3 + lag * 30 && Math.abs(x.slot - a.slot) < 2 + lag * 4; };
        const h = this.history[j]; for (let n = a.tick; n >= Math.max(0, b.tick - 12); n--) { const x = h[n % KEEP]; if (x && x.tick === n) { if (near(x, this.owns(j) ? 0 : 0.3)) return true; } } return near(o, Math.abs(o.tick - a.tick) * DT);
      });
    }
    // 接力大路這一小段最多能拿到多少推力：前面有車才有尾流，落後領先的人才有追趕的推力。對方看到的位置和我差一點，所以放寬
    pull(a, b) {
      let tow = 0, top = b.s; this.cars.forEach((o, j) => { if (j === a.i || o.dnf) return; const h = this.history[j]; for (const t of [b.tick, (a.tick + b.tick) >> 1, a.tick]) { const x = h[t % KEEP], hit = x && x.tick === t ? x : o, lag = hit === o ? Math.abs(o.tick - t) * DT : this.owns(j) ? 0 : 0.2, s = o.done ? this.T.goal : hit.s, d = s - b.s; if (!o.done && d > -1 - lag * 30 && d < 15 + lag * 30 && Math.abs(hit.slot - a.slot) < 2.2 + lag * 4) tow = 4.5; top = Math.max(top, s + lag * 30); } });
      return tow + Math.min(1, Math.max(0, (top - b.s - 8) / 60)) * 2.6;
    }
    audit(c, e, b, a) {
      const T = this.T, R = T.open ? AUDIT.open : AUDIT.lane, at = x => T.line ? x.s : x.lap * T.len + (x.done && !x.dnf ? 0 : x.s), p = at(a), dt = (a.tick - b.tick) * DT, over = x => Math.max(0, p - at(x)) + 0.5 * Math.max(0, a.wait > 0 || a.done ? 0 : a.v - x.v);
      if (!a.launched && b.launched) return false; if (a.dnf) return true;
      const tow = T.line ? this.pull(a, b) : 0, auto = x => S.autoPole(x, c.lim || 0.95), x = this.replay(c, e, b, a, e.bot ? auto : () => !!b.poleOn, tow); let g = over(x);
      a.hot = x.hot; if (!e.bot) this.watch(c, b, a); const same = Math.abs(p - at(x)) < 0.01 && Math.abs(a.v - x.v) < 0.01 && Math.abs(a.w - x.w) < 0.01 && Math.abs(a.pole - x.pole) < 0.002 && Math.abs(a.bat - x.bat) < 0.002;
      for (const f of [() => false, () => true, auto]) if (g > 0.02 && dt) g = Math.min(g, over(this.replay(c, e, b, a, f, tow)));
      if (g < 0.02) g = 0; if (g && T.open && this.beside(a, b)) g = Math.min(5, Math.max(0, g - 13)); /* 連環追撞偶爾會很大 */
      if (a.leg === b.leg) g += 60 * (Math.max(0, a.bat - x.bat - 0.004) + Math.max(0, a.pole - b.pole)); /* 電池和導桿只會變少 */ c.odd = Math.max(0, c.odd - dt * R.leak) + g; c.oddTop = Math.max(c.oddTop, c.odd);
      // 窄軌道上、中間沒有漏掉定時快照時，每一項都要和重跑的一樣
      if (!T.open && a.tick <= (Math.floor(b.tick / 30) + 1) * 30) c.loose = same || a.done ? Math.max(0, c.loose - 0.2) : c.loose + 1;
      return c.odd <= R.max && c.loose <= AUDIT.loose;
    }
    /* 像不像程式代打。只記錄，不處罰：按導桿幾乎都在剛要甩出去的 4 格（0.03 秒）內、按一下就放（0.03 秒內）、一秒連按太多次、被鎖定 0.1 秒內就開防禦。
       人的反應約 0.15 到 0.3 秒，提前按也不算，所以手快的人不會被記 */
    watch(c, b, a) {
      const p = c.play; if (!b.poleOn && a.poleOn) { p.press++; if (a.hot && a.tick - a.hot <= 4) p.quick++; if (a.tick - p.at < 8) p.rush++; p.at = a.tick; } if (b.poleOn && !a.poleOn && a.tick - p.at <= 3 && !(a.pole <= 0)) p.tap++;
      if (a.leg === b.leg && a.guard > b.guard && a.rest > b.rest) { const aim = this.cars.reduce((m, o) => o.sp.sk && o.skAt != null && a.tick - o.skAt >= 0 && a.tick - o.skAt < 90 && o.aim && o.aim.j === a.i ? Math.min(m, a.tick - o.skAt) : m, 999); if (aim < 999) { p.guard++; if (aim <= 12) p.snap++; } }
    }
    suspects() {
      const r = []; this.cars.forEach((c, i) => { const p = c.play, e = this.entrants[i]; if (!p) return; const why = []; if (c.seized) why.push(c.seized); if (c.flag) why.push(c.flag); if (c.guards > 2) why.push('防禦或保護時間對不上'); if (p.press >= 8 && p.quick >= p.press * 0.8) why.push('導桿反應快得不像人'); if (p.tap >= 6 || p.rush >= 10) why.push('連按快得不像人'); if (p.guard >= 3 && p.snap >= p.guard * 0.8) why.push('防禦反應快得不像人'); if (why.length) r.push({ i, id: e.owner, name: e.name, bot: !!e.bot, forged: !!(c.seized || c.flag || c.guards > 2), why }); }); return r;
    }
    /* 房主公布的成績和自己看到的對不對得上。自己的時間自己最清楚；對不上就回傳 null，畫面改用自己算的 */
    settle(list) {
      if (!Array.isArray(list)) return null; const mine = this.results(), by = new Map(list.slice(0, 6).filter(o => o && typeof o === 'object').map(o => [o.id, o])); if (by.size !== mine.length) return null; const me = mine.find(r => r.i === this.mine), ok = r => { const o = by.get(r.id); return !!o && !!o.dnf === r.dnf && (r.dnf || Math.abs(+o.time - r.time) < 0.02); };
      if (me && this.cars[me.i].done && !ok(me) || mine.some(r => this.cars[r.i].done && !this.cars[r.i].left && !this.cars[r.i].seized && !ok(r))) return null;
      const key = o => o.dnf ? 1e6 : +o.time, rest = list.slice(0, 6).filter(Boolean); return rest.every((o, k) => !k || key(rest[k - 1]) <= key(o) + 1e-6) ? rest : null;
    }
    // 不再相信這台車的快照：從最後一份合理的狀態，由自己這邊照規則跑完。不會影響別人的車
    seize(i, why) { const c = this.cars[i]; if (c.seized) return; c.seized = why; c.skill *= 0.95; if (this.entrants[i].team) c.luck = (c.luck || 1) * 0.95; /* 由電腦代開，開得比真人普通一點，作弊的人才不會因此賺到 */ this.emit('seize', i, { why }); }
    mark(i, why) { const c = this.cars[i]; if (!c.flag) { c.flag = why; this.emit('flag', i, { why }); } }
    /* 把自己的時鐘調慢，就有好幾倍的時間反應。看「比平常多落後幾秒」而且持續多久：網路卡一下、分頁切到背景再回來，車況會一次補齊，不算持續 */
    onTime(c, a, now) {
      const lag = now - a.tick * DT, gap = Math.min(0.6, Math.max(0, now - c.heard)), more = lag - c.lag, [warn, stop] = AUDIT.late; c.heard = now; if (a.done && a.dnf) return true; c.lag = Math.max(0, Math.min(c.lag, lag));
      c.drag = more > warn ? c.drag + gap : 0; c.stuck = more > stop ? (c.stuck || 0) + gap : 0; if (c.drag > AUDIT.drag) this.mark(a.i, '比賽時間比真的時間慢'); return c.stuck <= AUDIT.drag;
    }
    // 網路來的資料：檢查擁有者與數值才採用
    apply(from, a) {
      const c = a && Number.isInteger(a.i) && this.cars[a.i], e = c && this.entrants[a.i]; if (!c || e.owner !== from || this.owns(a.i) || c.seized) return false; if (c.done) return !!a.done && a.tick === c.net && a.time === c.time; // 重送的完賽，不用再處理
      if (!Number.isInteger(a.tick) || a.tick < (c.net || 0) || a.tick > HZ * (LIMIT + 10) || KEYS.some(k => !Number.isFinite(a[k]))) return false;
      if (a.s < 0 || a.s > this.T.len || a.lap < 0 || a.lap > this.def.laps || !(this.T.open ? Math.abs(a.u) < 60 && Math.abs(a.st) <= 1 : [0, 1, 2].includes(a.slot))) return false;
      if (e.team && (DUEL.some(k => !Number.isFinite(a[k]) || a[k] < 0) || !Number.isInteger(a.leg) || !Number.isInteger(a.uses) || a.leg > 2 || a.leg < c.leg || a.uses < c.uses)) return false;
      const now = this.time(); if (now !== undefined && a.tick > (now + AUDIT.ahead) * HZ) return this.refuse(a.i, '時間超前'); // 比賽還沒進行到那裡，不可能已經跑完
      a = { ...a }; if (!Number.isInteger(a.lap)) return false;
      if (!e.team) delete a.leg;
      // 舊版同格的按鍵更新可能沒有發招時間。只保留已知狀態，不能拿它重開或延長。
      if (!e.team && a.skAt == null && a.tick === c.net && !a.skN && !a.skK && a.sk > 0 && c.sp.sk && c.sp.sk.warp) {
        if (!a.skUsed && c.netState.skUsed) { for (const k of ['skUsed', 'sk', 'skAt', 'skEnd', 'skN', 'skK']) a[k] = c.netState[k]; }
        else if (a.skUsed && !c.netState.skUsed && a.sk > c.sp.sk.dur) { a.sk = 0; a.skAt = a.skEnd = a.tick; }
      }
      const prev = c.netState || c.base; if (!this.sane(c, e, a)) return this.refuse(a.i, '數值不合規則', a.done);
      if (now !== undefined && prev && !this.onTime(c, a, now)) { this.seize(a.i, '比賽時間比真的時間慢太多'); return false; }
      if (prev && e.team && this.T.zones.length) c.guards += this.duelFix(prev, a);
      if (prev && !this.audit(c, e, prev, a)) { if (AUDIT.strict || this.o.strict) { this.seize(a.i, '車速和規則對不上'); return false; } this.mark(a.i, '車速和規則對不上'); } c.netState = a; c.netS = a.s;
      while (e.team && c.leg < a.leg) this.relay(c, a.i, Object.prototype.hasOwnProperty.call(S.PASS, a.grade) ? a.grade : 'none');
      const side = c.slot, before = S.progress(this.T, c), wasOut = c.wait > 0, duel = e.team && this.T.zones.length, fresh = duel && a.uses > c.uses, used = duel ? !fresh : c.skUsed;
      for (const k of KEYS) c[k] = a[k]; for (const k of FLAGS) c[k] = !!a[k]; c.tick = c.net = a.tick; if (this.T.open && !a.fly) { const [lo, hi] = S.limits(this.T, Math.min(c.s, this.T.len - 1e-6), c.slot); c.slot = Math.max(lo - 0.02, Math.min(hi + 0.02, c.slot)); } if (e.team) c.uses = a.uses; let locked = false;
      if (duel) { const S1 = S.FIGHT; c.guard = Math.min(S1.guard, a.guard); c.rest = Math.min(S1.rest, a.rest); c.safe = Math.min(S1.safe, a.safe); } else c.skUsed = used || c.skUsed ? 1 : 0; c.sk = c.skUsed && c.sp.sk ? Math.min(c.sp.sk.dur, Math.max(0, c.sk)) : 0; if (c.skUsed && !used) { this.emit('skill', a.i); locked = !!duel; }
      c.slow = Math.min(3, Math.max(0, c.slow)); c.aid = c.aid ? 1 : 0;
      for (const k of EVENTS) c[k] = a[k]; c.boom = boomAt(c);
      if (this.history) this.history[a.i][a.tick % KEEP] = place(c);
      c.shot = a.shot ? a.shot.slice() : null; if (c.shot) this.trace(c);
      if (duel) c.cool = c.skEnd == null ? null : Math.max(0, S.FIGHT.cool - (c.tick - c.skEnd) * DT);
      c.laps = Array.isArray(a.laps) ? a.laps.slice(0, 20).map(Number).filter(Number.isFinite) : [];
      if (duel && a.hit && Number.isInteger(a.hit.j) && a.hit.j !== a.i && this.cars[a.hit.j]) { // 被打的人說：打中了，或被擋下來
        const h = a.hit, m = this.cars[h.j]; m.aim = null;
        if (h.kind === 'block') { if (this.owns(h.j) && m.due === a.i) { m.due = null; if (!m.done && !(m.wait > 0)) { m.v *= 0.82; m.w = Math.min(0.8, m.w + 0.3); if (this.o.send) this.o.send(this.snap(h.j)); } } this.emit('block', a.i, { j: h.j }); } else { c.by = h.j; c.byT = c.t; this.emit('strike', a.i, { j: h.j, back: h.kind === 'drag' }); }
      }
      if (c.wait > 0 && !wasOut) this.emit('out', a.i);
      const target = Math.floor(this.elapsed * HZ); if (!c.done && c.tick < target) { if (target - c.tick > HZ && c.caught === this.elapsed) c.behind = true; /* 很舊的車況一個畫面只重算一次，灌再多也不會卡 */ else { c.caught = this.elapsed; this.run(c, a.i, target); } }
      if (locked) { const x = a.aim, o = x && Number.isInteger(x.j) && x.j !== a.i && this.cars[x.j]; this.lock(a.i, o && !o.done && o.leg === x.leg && Math.abs(o.s - c.s) < S.FIGHT.far + 6 ? { j: x.j, back: !!x.back } : null); }
      if (c.shot && this.history) this.cars.forEach((o, i) => {
        if (!this.owns(i)) return;
        for (let t = c.skAt + 1; t <= Math.min(o.tick, c.skAt + FIRE); t++) {
          if (this.cannon(o, i, c, a.i, t, this.history[i][t % KEEP])) { if (this.o.send) this.o.send(this.snap(i)); break; }
        }
      });
      if (c.done) { this.emit('finish', a.i); return true; }
      const d = before - S.progress(this.T, c); c.err = Math.abs(d) < 8 ? d : 0; if (this.T.open) c.errD = (c.errD || 0) + side - c.slot; return true;
    }
    refuse(i, why, last) { const c = this.cars[i]; if (++c.bad >= AUDIT.bad || last) this.seize(i, why); /* 完賽是最後一份，不收就要接手，不然那台車會一直停在終點前 */ return false; }
    drop(owner) { this.cars.forEach((c, i) => { if (this.entrants[i].owner === owner && !c.done) { c.done = true; c.dnf = true; c.left = true; this.emit('left', i); } }); }
    finishAll() { if (this.T.line) return this.mix(HZ * (LIMIT + 5)); // 接力：剩下的車要一起跑完，攻防和碰撞才算數
      this.cars.forEach((c, i) => { if (!c.done) this.run(c, i, HZ * (LIMIT + 5)); }); }
    order() { return S.rank(this.T, this.cars).map(c => this.cars.indexOf(c)); }
    results() { return this.order().map((i, n) => { const c = this.cars[i]; return { rank: n + 1, i, id: this.entrants[i].id, name: this.entrants[i].name, time: c.time || 0, dnf: !!c.dnf, outs: c.outs, top: c.top, best: c.laps.length ? Math.min(...c.laps) : 0 }; }); }
  }
  root.Race = Race; root.RACE_HZ = HZ;
})(typeof window === 'undefined' ? module.exports : window);
