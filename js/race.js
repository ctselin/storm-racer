/* 一場比賽的進行。不碰畫面與網路：
   自己擁有的車由本機計算並送出快照；別人的車用收到的快照往前推算，所以延遲不會讓車停住。 */
(function (root) {
  const S = root.SIM || require('../sim.js').SIM, HZ = 120, DT = 1 / HZ, LIMIT = 240;
  const EVENTS = ['skAt', 'skEnd', 'prevEnd', 'upAt', 'downAt', 'upSlot', 'startPole'], KEEP = 3 * HZ, FIRE = 0.6 * HZ;
  const boomAt = (c, tick = c.tick) => {
    const at = c.downAt || c.upAt; return at && tick >= at ? Math.max(0, 0.35 - (tick - at) * DT) : 0;
  };
  const place = c => ({ tick: c.tick, s: c.s, lap: c.lap, slot: c.slot, leg: c.leg, t: c.t, wait: c.wait, hold: c.hold, done: c.done, sk: c.sk, skAt: c.skAt, skN: c.skN, skK: c.skK, sp: c.sp, guard: c.guard, safe: c.safe, slow: c.slow });
  // 窄軌按序號滾動補送，不因分頁暫停超過 3 秒就丟掉按鍵。舊版只讀最後 16 筆。
  const INPUTS = 16, BACKUP = 64;
  function record(c, kind, value) {
    const q = c.inputs || (c.inputs = []);
    q.push([c.tick, kind, value]); if (q.length > INPUTS + BACKUP) q.shift();
    c.seq = (c.seq || 0) + 1;
  }
  const KEYS = ['slot', 's', 'lap', 'v', 'y', 'vy', 'w', 'bat', 'pole', 'outs', 'wait', 'hold', 't', 'lapT', 'top', 'time', 'outV', 'form', 'load', 'sk', 'skUsed', 'skN', 'skK', 'slow', 'aid', 'u', 'st'], DUEL = ['leg', 'uses', 'guard', 'rest', 'safe'], FLAGS = ['air', 'done', 'dnf', 'launched', 'poleOn'];
  // 換棒後新車的起始狀態；重算別人的車時也用這一份
  const baton = (T, e, leg, s, grade) => ({ v: S.PASS[grade], y: S.ground(T, e.slot, s), vy: 0, air: false, w: 0, bat: 1, pole: 1, sk: 0, skUsed: 0, skN: 0, skK: 0, slow: 0, aid: 0, load: 0, plan: null, ahead: null, hitBy: {}, pass: null, err: 0, cool: null, aim: null, due: null, wait: 0, guard: 0, rest: 0, duck: 0, safe: 2 });
  /* 查核別人的車，分兩層：
     一、不可能的資料（超過這台車的極限、時間超前、比賽時間跑得比真的時間慢很多）直接不收，收太多次就由自己這邊照規則把那台車跑完。
     二、窄軌逐格重算；大路有碰撞和尾流，推算的差距只作提示。按鍵反應等行為統計不作接管依據。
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
        if (e.team) { c.leg = 0; c.uses = 0; c.from = 0; c.to = this.T.marks[0]; const dice = S.rng(o.seed * 7 + i * 131); c.draws = 0; c.dice = () => { c.draws++; return dice(); }; } return c; // 對手每場狀況不同，重跑才有變化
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
      // 房主 1.4 秒後就結算，先隔半秒補兩次，之後每秒一次，共最多 20 次。
      if (this.o.send) this.cars.forEach((c, i) => { if (c.done && !c.left && this.owns(i) && (c.again || 0) < 20 && sec - (c.toldAt == null ? c.toldAt = sec : c.toldAt) >= ((c.again || 0) < 2 ? 0.5 : 1)) { c.toldAt = sec; c.again = (c.again || 0) + 1; this.o.send(c.finalSnap || this.snap(i)); } });
      this.checkOver();
    }
    checkOver() {
      if (!this.over && this.cars.every(c => c.done)) { this.over = true; this.emit('over', -1); }
      return this.over;
    }
    /* 會牽涉到別台車的絕招。每個人只改自己擁有的車，再用快照告訴別人，連線時兩邊才會一致：
       被干擾由「被影響的車」的主人判定；超車加速和鎖定由「用絕招的車」的主人判定 */
    hurt(c, i, a, j, t, kind, age = 0, side = c.slot < a.slot, slow = c.slow) {
      const hit = c.hitBy = c.hitBy || {}; let send = false;
      if (slow < t - 0.4 && c.slow < t - age) { c.slow = t - age; send = true;
        if (!this.T.open) record(c, 'h' + j, Math.round(age * HZ));
        else c.dragged = [c.tick, j, Math.round(age * HZ)];
      }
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
          if (a === c || !this.owns(j) && a.skAt != null && c.tick <= a.skAt) return;
          if (a.shot && !this.owns(j)) { if (this.cannon(c, i, a, j, c.tick, c)) send = true; return; }
          if (!T.open && !this.owns(j) && a.tick > c.tick) return; // 窄軌補跑不能拿未來的位置記受擊輸入
          const t = S.hurtBy(T, c, a), kind = a.sp.sk.foe && a.sp.sk.foe.kind; if (!t || (hit[j] && kind !== 'trail')) return;
          if (this.hurt(c, i, a, j, t, kind)) send = true;
        });
        const bites = c.skN, lock = c.skK;
        if (S.MAIN(c) && !(c.wait > 0) && e.bite) { const was = c.ahead; c.ahead = this.cars.map((a, j) => a !== c && !a.done && pos[j] > pos[i]); if (was) was.forEach((w, j) => { const o = this.cars[j]; if (w && !c.ahead[j] && !o.done && !(o.wait > 0) && !S.walled(T, c, o) && !(c.bit = c.bit || {})[j]) { c.bit[j] = true; /* 同一台車一招只算一次 */ c.v += e.bite * (T.line && e.lock ? 0.4 : 1); c.skN++; c.sk = Math.min(e.dur, c.sk + 0.7); send = true; this.emit('bite', i, { j }); } }); }
        if (S.MAIN(c) && e.lock) { let best = -1, gap = e.lock.far; this.cars.forEach((a, j) => { const d = S.prey(T, c, a); if (d && d < gap) { gap = d; best = j; } }); const on = best >= 0 ? best + 1 : 0; if (on !== c.skK) { c.skK = on; send = true; } }
        if (!T.open && bites !== c.skN) record(c, 'b', c.skN - bites);
        if (!T.open && lock !== c.skK) record(c, 'k', c.skK);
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
    tell(i, hit) { if (this.o.send && this.owns(i)) { const c = this.cars[i], m = this.cars[hit.j]; c.lastHit = { ...hit, at: c.tick, leg: m.leg, skAt: m.skAt }; this.o.send(this.snap(i)); } }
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
        // 連線雙方都用衝線格排名，避免同格衝線時浮點累加的尾差顛倒名次。
        if (own && c.done && c.time && this.o.send) c.time = c.tick / HZ;
        if (i === this.mine) this.maxLoad = Math.max(this.maxLoad, c.load || 0);
        // 別人的車由對方宣布完賽，避免兩邊算出不同結果
        if (!own && c.done) { c.done = false; c.dnf = false; c.time = 0; c.lap = Math.min(c.lap, this.def.laps - 1); c.s = (this.T.line ? this.T.goal : this.T.len) - 0.01; c.v = 0; c.tick = target; break; }
        if (ev && c.tick > c.seen) { c.seen = c.tick; this.emit(ev, i); }
        if (own && this.o.send && !c.seized && (c.tick % 30 === 0 || ev === 'out' || ev === 'finish' || c.done)) {
          const a = this.snap(i); if (c.done) c.finalSnap = a; this.o.send(a);
        }
      }
      if (c.done) { if (c.end == null) c.end = c.tick; c.tick = Math.max(c.tick, target); }
    }
    /* 接力：同一隊一次只有一台在跑，跑到交棒點就換下一台。電量、導桿、絕招都是新車自己的 */
    relay(c, i, told) {
      const e = this.entrants[i], grade = told || (e.bot ? (c.dice() < 0.35 ? 'perfect' : 'good') : c.pass || 'none'), m = e.team[++c.leg], s = c.to; c.grade = grade;
      if (e.bot && !told) (c.rolls || (c.rolls = [])).push(c.draws);
      c.dragged = c.lastHit = null;
      c.laps.push(c.lapT); c.lapT = 0; e.spec = c.sp = m.spec; e.look = m.look; c.skill = (m.skill || 1) * (c.luck || 1); c.s = c.from = s; c.to = this.T.marks[c.leg] || this.T.goal;
      c.slot = e.slot; c.u = 0; c.tow = 0; c.boom = 0; Object.assign(c, baton(this.T, e, c.leg, s, grade));
      for (const k of EVENTS) c[k] = null; c.shot = null;
      for (const a of this.cars) if (a.hitBy) delete a.hitBy[i]; this.emit('relay', i, { grade });
    }
    // 離交棒點還有幾秒；不是接力、最後一棒或還很遠就回傳 null
    passIn() { const c = this.cars[this.mine]; if (!c || !this.entrants[this.mine].team || c.leg >= 2 || c.done || c.wait > 0 || c.pass) return null; const t = (c.to - c.s) / Math.max(1, c.v); return t < 1.1 ? t : null; }
    passOn() { const t = this.passIn(); if (t === null) return null; const c = this.cars[this.mine];
      (c.passes || (c.passes = [null, null]))[c.leg] = [c.tick, c.s, c.v];
      return c.pass = S.passGrade(t); }
    emit(t, i, info) { if (this.o.onEvent) this.o.onEvent(t, i, this.cars[i], info); }
    press() { // 起跑
      const c = this.cars[this.mine]; if (!c || c.launched || c.skUsed || this.elapsed < -3) return null;
      const g = S.launch(c, this.elapsed); if (!this.T.open) record(c, 'l', this.elapsed); if (this.o.send) this.o.send(this.snap(this.mine)); return g;
    }
    // 分合軌道放絕招：i 用了新的一招，a 是鎖定的目標。電腦車要不要防禦由它的主人決定
    lock(i, a) {
      const c = this.cars[i]; c.cool = null; c.aim = null; c.due = null; for (const o of this.cars) if (o.hitBy) delete o.hitBy[i]; if (!a) return; const o = this.cars[a.j], e = this.entrants[a.j];
      if (this.owns(i) && !this.owns(a.j)) {
        // 換棒會清掉畫面上的瞄準，但上一棒的回報可能還在路上。
        c.attacks = (c.attacks || []).filter(x => c.tick - x.skAt <= 2 * KEEP);
        c.attacks.push({ leg: c.leg, skAt: c.skAt, j: a.j, targetLeg: o.leg, back: !!a.back });
      }
      c.aim = { j: a.j, t: S.FIGHT.warn, back: a.back, leg: o.leg }; c.due = a.j; /* 等對方回報結果，一招只算一次 */ this.emit('aim', a.j, { j: i, back: a.back }); if (e.bot && this.owns(a.j) && !(o.rest > 0) && o.dice() < (e.ward || 0)) o.duck = Math.min(o.duck > 0 ? o.duck : 9, 0.15 + o.dice() * 0.4);
    }
    // 放絕招。馬上送快照，對方畫面才會跟著衝
    skill(i = this.mine) {
      const c = this.cars[i]; if (!c || this.elapsed < 0 || !S.skillGate(this.T, c, this.cars) || !S.useSkill(c)) return false; if (c.sp.sk.bite) { const p = S.progress(this.T, c); c.ahead = this.cars.map(a => a !== c && !a.done && S.progress(this.T, a) > p); } c.bit = {}; c.uses = (c.uses || 0) + 1; this.emit('skill', i);
      if (this.T.open && !this.T.zones.length && c.sp.sk.crest) c.gate = [c.s, c.slot, +c.air];
      if (this.T.zones.length) this.lock(i, S.aimAt(this.T, this.cars, i)); if (this.o.send) this.o.send(this.snap(i));
      return true;
    }
    setPole(on) {
      const c = this.cars[this.mine]; if (!c || c.done || c.poleOn === on) return; c.poleOn = on; if (!this.T.open) record(c, 'p', +!!on); if (this.o.send) this.o.send(this.snap(this.mine));
    }
    snap(i) { const c = this.cars[i], a = { i, tick: c.done && c.end != null ? c.end : c.tick, laps: c.laps.map(x => +x.toFixed(3)) }; for (const k of KEYS) a[k] = c[k] || 0; for (const k of FLAGS) a[k] = c[k] ? 1 : 0;
      for (const k of EVENTS) if (c[k] != null) a[k] = c[k];
      if (!this.T.open && c.seq) { a.seq = c.seq; a.inputs = c.inputs.slice(-INPUTS); if (c.inputs.length > INPUTS) a.prior = c.inputs.slice(0, -INPUTS); }
      if (this.T.open && c.dragged && a.tick - c.dragged[0] <= KEEP) a.dragged = c.dragged.slice();
      if (c.passes) a.passes = c.passes.map(p => p && p.slice());
      if (c.rolls) a.rolls = c.rolls.slice();
      if (c.lastHit && a.tick - c.lastHit.at <= KEEP) a.hit = { ...c.lastHit };
      if (c.shot && c.tick - c.skAt <= KEEP) a.shot = c.shot.slice();
      if (c.gate) a.gate = c.gate.slice();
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
        if (this.T.open && sk.crest && !duel) {
          const g = a.gate;
          if (!Array.isArray(g) || g.length !== 3 || !g.every(Number.isFinite) || g[0] < 0 || g[0] >= this.T.goal ||
              Math.abs(g[1]) > this.T.open + S.WIDER || ![0, 1].includes(g[2])) return false;
          if (old) { if (old.gate.some((v, i) => v !== g[i])) return false; }
          else {
            const [s, slot, air] = g, b = last || c.base, dt = (at - b.tick) * DT;
            if (!n && (a.s !== s || a.slot !== slot || a.air !== air) ||
                Math.abs(s - b.s) > 2 + dt * 110 && Math.abs(s + this.T.len - b.s) > 2 + dt * 110 ||
                Math.abs(slot - b.slot) > 1.5 + dt * 20 || !S.skillGate(this.T, { s, slot, air, sp: { sk } })) return false;
          }
          a.gate = g.slice();
        }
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
      if (!Array.isArray(a.laps) || a.laps.length > 3 || a.laps.some(x => !Number.isFinite(x)) || !this.skillState(c, e, a, sk)) return false;
      if (T.open && !a.fly) { const [lo, hi] = S.limits(T, Math.min(a.s, T.len - 1e-6), a.slot); if (a.slot < lo - 0.35 || a.slot > hi + 0.35) return false; }
      if (e.team) { const from = a.leg ? T.marks[a.leg - 1] : 0, to = T.marks[a.leg] || T.goal; if (a.s < from - 1 || a.s > to + 2) return false; }
      // 時間：和格數對得上，每一棒（圈）加起來要等於總時間，而且不能快得不合理
      const L = a.laps, n = e.team ? a.leg + (won ? 1 : 0) : a.lap, round = 0.000500001;
      if (L.length !== n || Math.abs(a.t - now) > round || won && Math.abs(a.time - now) > round) return false;
      const laps = L.map(t => Math.round(t * HZ) / HZ), used = laps.reduce((x, y) => x + y, 0);
      if (Math.abs(now - used - a.lapT) > round || won && Math.abs(now - used) > 1e-7 ||
          L.some((x, k) => Math.abs(x - laps[k]) > round || x < (e.team ? (T.marks[k] || T.goal) - (k ? T.marks[k - 1] : 0) : T.len) / 110) ||
          c.netState && c.netState.laps.some((x, k) => x !== laps[k])) return false;
      a.t = now; a.laps = laps; a.lapT = Math.round((now - used) * HZ) / HZ; if (won) a.time = now;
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
      a.credit = Math.min(12, credit); a.netP = p; return true;
    }
    // 分合軌道的防禦：擋 1.5 秒、歇 6 秒。護罩要歇完才能再開；保護時間只有換棒、被打中、擋下時才有。對不上的就改回照時間減下來的值，回傳改了幾項
    duelFix(b, a) {
      const F = S.FIGHT, dt = (a.tick - b.tick) * DT, e = 0.02; let n = 0; const cap = (k, v) => { if (a[k] > v + e) { a[k] = Math.max(0, v); n++; } };
      const h = a.hit, m = h && Number.isInteger(h.j) && h.j !== a.i && this.cars[h.j];
      a.hitAt = b.hitAt ?? -1;
      let hit = m && Number.isInteger(h.at) && h.at >= b.tick && h.at <= a.tick && h.at > a.hitAt && ['block', 'strike', 'drag'].includes(h.kind) ? h.kind : null;
      if (hit && this.owns(h.j)) {
        const old = h.leg === undefined && h.skAt === undefined;
        const attack = (m.attacks || []).find(x => x.j === a.i && x.targetLeg === a.leg &&
          x.leg === (old ? m.leg : h.leg) && x.skAt === (old ? m.skAt : h.skAt) &&
          h.at > x.skAt && h.at - x.skAt <= KEEP + F.warn * HZ && a.tick - h.at <= KEEP &&
          (hit === 'block' || hit === (x.back ? 'drag' : 'strike')));
        if (!attack) { hit = null; n++; }
      }
      if (h && !hit) delete a.hit;
      if (hit) a.hitAt = h.at;
      const same = a.leg === b.leg, rest = same ? Math.max(0, b.rest - dt) : 0, guard = same ? Math.max(0, b.guard - dt) : 0; cap('guard', F.guard); cap('rest', F.rest);
      if (a.guard > guard + e && (rest > e || a.rest < a.guard + F.rest - F.guard - e)) { a.guard = guard; n++; } // 還在歇就又開了護罩
      if (a.rest < rest - e) { a.rest = rest; n++; }
      cap('safe', Math.max(same ? Math.max(0, b.safe - dt) : 2, hit ? (hit === 'block' ? 1.5 : F.safe) - (a.tick - h.at) * DT : 0)); return n;
    }
    openSlow(b, a) {
      const d = a.dragged, same = a.leg === b.leg;
      let slow = same ? b.slow - (a.tick - b.tick) * DT : 0;
      if (a.skAt != null && (!same || b.skAt !== a.skAt)) slow = 0;
      if (d !== undefined) {
        if (!Array.isArray(d) || d.length !== 3 || !d.every(Number.isInteger) || d[0] < 0 || d[0] > a.tick || a.tick - d[0] > KEEP ||
            d[1] === a.i || !this.cars[d[1]] || d[2] < 0 || d[2] >= KEEP) return false;
        if (d[0] >= b.tick && (a.skAt == null || d[0] > a.skAt)) {
          const p = this.history[a.i][d[0] % KEEP];
          const x = p && p.tick === d[0] ? p : { ...a, tick: d[0] };
          slow = Math.max(slow, this.interference(a.i, x, d[1], d[2]) - (a.tick - d[0]) * DT);
        }
      }
      if (a.hit && a.hit.kind === 'drag' && (a.skAt == null || a.skAt < a.hit.at)) slow = Math.max(slow, 1.5 - (a.tick - a.hit.at) * DT);
      a.slow = Math.max(0, slow); a.aid = 0; return true;
    }
    // 只認已發動的干擾。氣砲有逐格路徑，其他干擾從同一時段的歷史查距離。
    interference(i, x, j, age) {
      const o = this.cars[j], tick = x.tick - age;
      if (!o || j === i || !Number.isInteger(age) || age < 0 || age >= KEEP || tick < HZ) return 0;
      const h = this.history[j], at = h[tick % KEEP], source = at && at.tick === tick && at.skAt != null ? at : o;
      const sk = source.sp.sk, f = sk && sk.foe, start = source.skAt;
      if (!f || start == null || tick <= start || tick - start > (sk.dur - sk.tail) * HZ + 1 || age * DT >= f.t) return 0;
      if (f.kind === 'front') {
        const k = 2 * (tick - start - 1), path = o.shot, b = this.history[i][tick % KEEP];
        if (!path || k >= path.length || k >= FIRE * 2 || x.skAt != null && x.skAt >= tick) return 0;
        const lap = this.T.line ? 0 : Math.floor(path[k] / this.T.len);
        const target = age && b && b.tick === tick ? b : x;
        const a = { sp: source.sp, skN: 1, sk: sk.dur - (tick - start) * DT, slot: path[k + 1], lap, s: path[k] - lap * this.T.len };
        if (!S.hurtBy(this.T, target, a)) return 0;
      } else {
        if (age) return 0;
        let near = false;
        for (let t = tick - 36; t <= tick + 36; t++) {
          const a = h[t % KEEP]; if (a && a.tick === t && a.skAt === start && S.hurtBy(this.T, x, a)) { near = true; break; }
        }
        if (!near) return 0;
      }
      return f.t - age * DT;
    }
    // 每次只從上次核准的車況續跑。按鍵在該格走完後生效，包含與定時快照同格的按鍵。
    laneReplay(c, e, b, a) {
      const T = this.T, seq = a.seq ?? 0, recent = a.inputs ?? [], prior = a.prior ?? [], count = seq - (b.seq || 0);
      if (!Number.isInteger(seq) || seq < 0 || seq > 1e6 || count < 0 || !Array.isArray(recent) || recent.length > INPUTS ||
          !Array.isArray(prior) || prior.length > BACKUP || prior.length && recent.length !== INPUTS) return false;
      const q = prior.length ? prior.concat(recent) : recent;
      if (q.length > seq || q.some(v => !Array.isArray(v) || v.length !== 3 || !Number.isInteger(v[0]) || v[0] < 0 || v[0] > a.tick || typeof v[1] !== 'string' || !Number.isFinite(v[2]))) return false;
      if (count > q.length) return null; // 缺序號不核准，也不因同一缺口重複記違規
      const x = { ...b, sp: c.sp, skill: c.skill, laps: b.laps.slice(), log: [], plan: null, tow: 0 };
      for (const k of FLAGS) x[k] = !!b[k];
      const sk = x.sp.sk, hits = { ...c.verifiedHits }, route = [];
      x.t = c.simTime || 0;
      let m = q.length - count;
      while (true) {
        while (m < q.length && q[m][0] === x.tick) {
          const [, kind, v] = q[m++];
          if (kind === 'p') { if (e.bot || ![0, 1].includes(v)) return false; x.poleOn = !!v; }
          else if (kind === 'l') {
            if (x.skUsed || v < -3 || Math.max(0, Math.floor(v * HZ)) !== x.tick || !S.launch(x, v)) return false;
          } else if (kind === 'b') {
            if (!S.MAIN(x) || !sk.bite || !Number.isInteger(v) || v < 1 || x.skN + v >= this.cars.length) return false;
            x.v += v * sk.bite; x.skN += v; x.sk = Math.min(sk.dur, x.sk + v * 0.7);
          } else if (kind === 'k') {
            if (!S.MAIN(x) || !sk.lock || !Number.isInteger(v) || v < 0 || v > this.cars.length || v === a.i + 1) return false;
            x.skK = v;
          } else if (/^h[0-5]$/.test(kind)) {
            const j = +kind[1], slow = this.interference(a.i, x, j, v);
            // 不同車的封包可能交錯，等發招方的後續快照補證；此時不採計也不記違規。
            if (!slow && this.cars[j] && !this.owns(j) && !this.cars[j].done && (this.cars[j].net || 0) < x.tick - v && a.tick - x.tick < KEEP) return null;
            if (!slow || hits[j] != null && (this.cars[j].sp.sk.foe.kind !== 'trail' || x.tick - hits[j] < 48)) return false;
            hits[j] = x.tick; x.slow = slow;
          } else return false;
        }
        if (x.tick === a.skAt && b.skAt !== a.skAt) {
          if (e.bot) x.poleOn = S.autoPole(x, c.lim);
          if (sk.warp && !S.skillGate(T, x, this.cars) || !S.useSkill(x)) return false;
        }
        if (x.tick === a.tick) break;
        if (x.done) return false;
        if (e.bot) x.poleOn = S.autoPole(x, c.lim);
        S.step(T, x, DT, x.poleOn); x.tick++;
        if (x.tick > a.tick - KEEP) route.push(place(x));
        if (sk && sk.recoil && x.skAt != null && a.shot && x.tick > x.skAt) {
          const k = 2 * (x.tick - x.skAt - 1);
          if (k < a.shot.length && (Math.abs(S.progress(T, x) - a.shot[k]) > 1e-7 || x.slot !== a.shot[k + 1])) return false;
        }
        if (x.skUsed && !x.sk && x.skEnd == null) x.skEnd = x.tick;
        if (x.t > LIMIT && !x.done) x.done = x.dnf = true;
        x.hot = x.load > 0.95 || x.w > 0.25 ? x.hot || x.tick : 0;
      }
      if (m !== q.length || FLAGS.some(k => !!x[k] !== !!a[k]) ||
          EVENTS.some(k => (x[k] ?? null) !== (a[k] ?? null)) ||
          KEYS.some(k => Math.abs((x[k] || 0) - a[k]) > 1e-7) ||
          x.laps.some((t, i) => Math.abs(t - a.laps[i]) > 1e-7)) return false;
      // 不讓逐包的小誤差累積。只有按鍵和已驗證的衝線格可推進下次回放。
      for (const k of KEYS) if (!['t', 'time', 'lapT'].includes(k)) a[k] = x[k] || 0;
      for (const p of route) this.history[a.i][p.tick % KEEP] = p;
      a.hot = x.hot; c.simTime = x.t; c.verifiedHits = hits; if (!e.bot) this.watch(c, b, a);
      return true;
    }
    // 按鍵包也可能遺失，兩棒各保留第一次按下的格、位置、速度。交棒前後都要能接上。
    checkPass(c, e, b, a) {
      const p = a.passes === undefined ? [null, null] : a.passes, rolls = a.rolls === undefined ? [] : a.rolls;
      if (!Array.isArray(p) || p.length !== 2 || !Array.isArray(rolls) || rolls.length !== (e.bot ? a.leg : 0)) return false;
      const grades = [], dice = S.rng(this.o.seed * 7 + a.i * 131);
      let draws = 0, start = 0;
      for (let k = 0; k < 2; k++) {
        const end = k < a.leg ? start + Math.round(a.laps[k] * HZ) : null;
        const old = b.passes && b.passes[k], press = p[k], mark = this.T.marks[k];
        let grade = 'none';
        if (e.bot && end != null) {
          if (!Number.isInteger(rolls[k]) || rolls[k] <= draws || rolls[k] > 512 || k < b.leg && b.rolls[k] !== rolls[k]) return false;
          while (++draws < rolls[k]) dice();
          grade = dice() < 0.35 ? 'perfect' : 'good';
        }
        if (press !== null) {
          if (e.bot || k > a.leg || !Array.isArray(press) || press.length !== 3 || !press.every(Number.isFinite)) return false;
          const [at, s, v] = press;
          let t = (mark - s) / Math.max(1, v);
          if (!Number.isInteger(at) || at < start || at > a.tick || end != null && at >= end || v < 0 || v > 140 || s < 0 || t < 0 || t >= 1.1) return false;
          if (old) { if (old.some((x, n) => x !== press[n])) return false; }
          else {
            if (k < b.leg || at < b.tick) return false;
            // 同格採已核對的車況；跨格還要容納碰撞、尾流及漏包。
            const beside = this.beside(a, b);
            for (const x of [b, a]) if (x.leg === k) {
              const dt = (at - x.tick) * DT;
              if (!dt && (x.wait > 0 || Math.abs(s - x.s) > 1.1 || !beside && (Math.abs(s - x.s) > 1e-7 || Math.abs(v - x.v) > 1e-7))) return false;
              if (Math.abs(s - x.s) > 2 + 140 * Math.abs(dt)) return false;
            }
            if (b.leg === k && !beside) {
              const dt = (at - b.tick) * DT;
              if (Math.abs(s - b.s - b.v * dt) > 0.02 + dt * (Math.abs(v - b.v) + 30 * dt + 1) || Math.abs(v - b.v) > 2 + 60 * dt + (a.uses > b.uses ? 12 : 0)) return false;
              // 用上一包重跑到按鍵格。沒有碰撞及技能切換時，用導桿、尾流兩端夾住合理的位置和速度。
              if (a.uses === b.uses && !b.sk && !(b.wait > 0) && dt <= 0.5) {
                const target = { ...a, leg: k, tick: at, skAt: b.skAt };
                const lo = this.replay(c, e, b, target, () => true, 0), hi = this.replay(c, e, b, target, () => false, 7.1);
                if (s < lo.s - 0.03 || s > hi.s + 0.03 || v < lo.v - 0.1 || v > hi.v + 0.1) return false;
                if (!dt) t = (mark - b.s) / Math.max(1, b.v);
              }
            }
          }
          grade = S.passGrade(t);
        } else if (old) return false;
        grades.push(grade); start = end;
      }
      if (a.grade !== (grades[a.leg - 1] || 'none')) return false;
      if (a.leg > b.leg) {
        const tick = Math.round(a.laps.slice(0, a.leg).reduce((s, t) => s + t, 0) * HZ), s = this.T.marks[a.leg - 1];
        const fresh = { ...b, ...baton(this.T, e, a.leg, s, grades[a.leg - 1]), tick, s, leg: a.leg, slot: e.slot, u: 0, skAt: null };
        if (tick < b.tick || tick > a.tick) return false;
        if (tick === a.tick && a.s === s && a.slot === e.slot && a.u === 0 && Math.abs(a.v - fresh.v) > 1e-7) return false;
        if (a.tick - tick <= 60 && a.skAt == null && !this.beside(a, fresh)) {
          const hi = this.replay(c, e, fresh, a, () => false, 7.1);
          if (a.v > hi.v + 0.1 || a.s > hi.s + 0.03) return false;
        }
      }
      a.grades = grades; a.passes = p.map(x => x && x.slice()); a.rolls = rolls.slice(); return true;
    }
    // 從 b 照規則重跑到 a 的那一格。hold(x) 決定導桿；能多快就多快，只有比這個更快才算可疑
    replay(c, e, b, a, hold, tow) {
      const T = this.T, x = { ...b, laps: [], log: [], plan: c.plan, hot: b.hot || 0 }; let leg = e.team ? b.leg : 0; for (const k of FLAGS) x[k] = !!b[k];
      const seat = () => { if (!e.team) { x.sp = c.sp; x.skill = c.skill; return; } const m = e.team[leg]; x.sp = m.spec; x.skill = (m.skill || 1) * (c.luck || 1); x.from = leg ? T.marks[leg - 1] : 0; x.to = T.marks[leg] || T.goal; x.leg = leg; }; seat();
      const go = !b.launched && a.launched; if (go) x.v = Math.max(x.v, 10); const lock = x.sp.sk && x.sp.sk.lock, again = a.skAt !== b.skAt;
      while (x.tick < a.tick && !x.done) {
        if (again && x.tick === a.skAt && (!e.team || leg === a.leg)) { x.skUsed = 0; S.useSkill(x); if (lock) x.skK = a.skK; }
        if (T.line) { x.tow = tow; x.brace = S.bracing(T, x); } S.step(T, x, DT, hold(x)); x.tick++; x.hot = x.load > 0.95 || x.w > 0.25 ? x.hot || x.tick : 0;
        if (e.team && leg < 2 && !x.done && !(x.wait > 0) && x.s >= x.to) { if (leg >= a.leg) { x.s = x.to; break; } const s = x.to; leg++; x.slot = e.slot; x.u = 0; Object.assign(x, baton(T, e, leg, s, a.grades[leg - 1]), { s }); for (const k of EVENTS) x[k] = null; seat(); }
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
      a.hot = x.hot; if (!e.bot) this.watch(c, b, a);
      for (const f of [() => false, () => true, auto]) if (g > 0.02 && dt) g = Math.min(g, over(this.replay(c, e, b, a, f, tow)));
      if (g < 0.02) g = 0;
      const contact = g && this.beside(a, b);
      if (contact) g = Math.min(5, Math.max(0, g - 13)); /* 連環追撞偶爾會很大 */
      // 只累計無碰撞、無換棒、無招式及出軌的一般行駛段。已給足尾流及導桿寬限。
      const clear = !contact && dt > 0 && dt <= 0.5 && a.leg === b.leg && !a.sk && !b.sk && a.skAt === b.skAt &&
        !a.air && !b.air && !(b.wait > 0) && a.outs === b.outs && a.launched === b.launched && !x.done && !(x.wait > 0);
      c.excess = Math.max(0, (c.excess || 0) - dt * R.leak) + (clear ? Math.min(g, 0.5) : 0);
      if (a.leg === b.leg) g += 60 * (Math.max(0, a.bat - x.bat - 0.004) + Math.max(0, a.pole - b.pole)); /* 電池和導桿只會變少 */ c.odd = Math.max(0, c.odd - dt * R.leak) + g; c.oddTop = Math.max(c.oddTop, c.odd);
      return c.odd <= R.max;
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
    // 保留車主送來的原包。不能用推算、接管或已經正規化的車況替別人宣布完賽。
    finals() { return this.cars.flatMap((c, i) => c.finalSnap ? [{ from: this.entrants[i].owner, a: c.finalSnap }] : []); }
    // 場次由 Room 核對。先驗名單，未跑完只暫存；收到全部終點或退賽後重新核對。
    settle(list, finals) {
      if (!Array.isArray(list) || list.length !== this.cars.length) return null;
      const mine = this.results(), by = new Map(mine.map(r => [r.id, r])), now = this.o.now && this.time();
      let last = 0;
      for (const o of list) {
        const r = o && by.get(o.id);
        if (!r || typeof o.dnf !== 'boolean' || !Number.isFinite(o.time) ||
            (o.dnf ? o.time !== 0 : o.time < this.T.goal * this.def.laps / 140 || o.time > LIMIT + DT || o.time < last ||
              Math.abs(o.time - Math.round(o.time * HZ) / HZ) > 0.000500001)) return null;
        const c = this.cars[r.i];
        if (c.done && (o.dnf !== r.dnf || Math.abs(o.time - r.time) > 0.000500001)) return null;
        if (!c.done && !o.dnf && (now != null && o.time > now + AUDIT.ahead || o.time + 0.000500001 < (c.net || 0) * DT)) return null;
        by.delete(o.id); last = o.dnf ? Infinity : o.time;
      }
      if (Array.isArray(finals) && finals.length && finals.length <= this.cars.length) {
        for (const x of finals) {
          const a = x && x.a, c = a && Number.isInteger(a.i) && this.cars[a.i];
          if (c && !c.done && a.done === 1) this.apply(x.from, a);
        }
        return this.settle(list);
      }
      if (!this.checkOver()) {
        this.pending = list.map(({ id, dnf, time }) => ({ id, dnf, time })); return null;
      }
      this.pending = null;
      return list.every((o, k) => o.id === mine[k].id) ? mine : null;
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
      const c = a && Number.isInteger(a.i) && this.cars[a.i], e = c && this.entrants[a.i]; if (!c || e.owner !== from || this.owns(a.i) || c.seized) return false; if (c.done) return a.done === 1 && a.dnf === +c.dnf && a.tick === c.net && Number.isFinite(a.time) && Math.abs(a.time - c.time) <= 0.000500001; // 重送不再改成績
      if (!Number.isInteger(a.tick) || a.tick < (c.net || 0) || a.tick > HZ * (LIMIT + 10) || KEYS.some(k => !Number.isFinite(a[k]))) return false;
      if (a.s < 0 || a.s > this.T.len || a.lap < 0 || a.lap > this.def.laps || !(this.T.open ? Math.abs(a.u) < 60 && Math.abs(a.st) <= 1 : [0, 1, 2].includes(a.slot))) return false;
      if (e.team && (DUEL.some(k => !Number.isFinite(a[k]) || a[k] < 0) || !Number.isInteger(a.leg) || !Number.isInteger(a.uses) || a.leg > 2 || a.leg < c.leg || a.uses < c.uses)) return false;
      const now = this.time(); if (now !== undefined && a.tick > 0 && a.tick > (now + AUDIT.ahead) * HZ) return this.refuse(a.i, '時間超前'); // 比賽還沒進行到那裡，不可能已經跑完
      const raw = a; a = { ...a }; if (!Number.isInteger(a.lap) || FLAGS.some(k => ![0, 1].includes(a[k])) || ![0, 1].includes(a.aid) || a.slow < 0 || a.slow > 3) return false;
      if (!e.team) delete a.leg;
      if (!this.T.open) {
        const slot = (e.slot + a.lap) % 3;
        if (a.slot !== slot) return this.refuse(a.i, '車道不合規則', a.done);
        a.slot = slot;
      }
      const prev = c.netState || c.base; if (!this.sane(c, e, a)) return this.refuse(a.i, '數值不合規則', a.done);
      if (now !== undefined && prev && !this.onTime(c, a, now)) { this.seize(a.i, '比賽時間比真的時間慢太多'); return false; }
      if (e.team && !this.checkPass(c, e, prev, a)) return this.refuse(a.i, '交棒不合規則', a.done);
      if (prev && e.team && this.T.zones.length) c.guards += this.duelFix(prev, a); else delete a.hit;
      if (this.T.open && !this.openSlow(prev, a)) return false;
      if (!this.T.open) {
        const valid = this.laneReplay(c, e, prev, a);
        if (valid === null) return false;
        if (!valid) return this.refuse(a.i, '逐格重算不符', a.done);
      } else {
        if (a.leg === prev.leg && (a.bat > prev.bat + 1e-7 || a.pole > prev.pole + 1e-7 || prev.launched && !a.launched)) return this.refuse(a.i, '車況不合規則', a.done);
        if (!this.audit(c, e, prev, a)) {
          if (c.excess > AUDIT.open.max) { this.seize(a.i, '車速和規則對不上'); return false; }
          this.mark(a.i, '車速和規則對不上');
        }
      }
      c.credit = a.credit; c.netP = a.netP; c.netState = a; c.netS = a.s;
      while (e.team && c.leg < a.leg) this.relay(c, a.i, a.grades[c.leg]);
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
        const h = a.hit, m = this.cars[h.j], current = m.due === a.i && (h.leg === undefined && h.skAt === undefined || h.leg === m.leg && h.skAt === m.skAt);
        if (this.owns(h.j)) m.attacks = m.attacks.filter(x => x.leg !== (h.leg ?? m.leg) || x.skAt !== (h.skAt ?? m.skAt));
        if (current) m.aim = m.due = null;
        if (h.kind === 'block') { if (current && this.owns(h.j) && !m.done && !(m.wait > 0)) { m.v *= 0.82; m.w = Math.min(0.8, m.w + 0.3); if (this.o.send) this.o.send(this.snap(h.j)); } this.emit('block', a.i, { j: h.j }); } else { c.by = h.j; c.byT = c.t; this.emit('strike', a.i, { j: h.j, back: h.kind === 'drag' }); }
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
      if (c.done) { c.finalSnap = raw; this.emit('finish', a.i); return true; }
      const d = before - S.progress(this.T, c); c.err = Math.abs(d) < 8 ? d : 0; if (this.T.open) c.errD = (c.errD || 0) + side - c.slot; return true;
    }
    refuse(i, why, last) { const c = this.cars[i]; if (++c.bad >= AUDIT.bad || last) this.seize(i, why); /* 完賽是最後一份，不收就要接手，不然那台車會一直停在終點前 */ return false; }
    drop(owner) { this.cars.forEach((c, i) => { if (this.entrants[i].owner === owner && !c.done) { c.done = true; c.dnf = true; c.left = true; this.emit('left', i); } }); }
    // 房間關了，收不到別人的後續：自己已經跑完就結算，還沒到終點的算未完賽
    closeOut() { const c = this.cars[this.mine]; if (!c || !c.done || c.dnf) return this.checkOver(); this.cars.forEach((x, i) => { if (!x.done) { x.done = x.dnf = x.left = true; this.emit('left', i); } }); return this.checkOver(); }
    finishAll() { if (this.T.line) return this.mix(HZ * (LIMIT + 5)); // 接力：剩下的車要一起跑完，攻防和碰撞才算數
      this.cars.forEach((c, i) => { if (!c.done) this.run(c, i, HZ * (LIMIT + 5)); }); }
    order() { return S.rank(this.T, this.cars).map(c => this.cars.indexOf(c)); }
    results() { return this.order().map((i, n) => { const c = this.cars[i]; return { rank: n + 1, i, id: this.entrants[i].id, name: this.entrants[i].name, time: c.time || 0, dnf: !!c.dnf, outs: c.outs, top: c.top, best: c.laps.length ? Math.min(...c.laps) : 0 }; }); }
  }
  root.Race = Race; root.RACE_HZ = HZ;
})(typeof window === 'undefined' ? module.exports : window);
