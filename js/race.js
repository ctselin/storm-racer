/* 一場比賽的進行。不碰畫面與網路：
   自己擁有的車由本機計算並送出快照；別人的車用收到的快照往前推算，所以延遲不會讓車停住。 */
(function (root) {
  const S = root.SIM || require('../sim.js').SIM, HZ = 120, DT = 1 / HZ, LIMIT = 240;
  const KEYS = ['slot', 's', 'lap', 'v', 'y', 'vy', 'w', 'bat', 'pole', 'outs', 'wait', 'hold', 't', 'lapT', 'top', 'time', 'outV', 'form', 'load', 'sk', 'skUsed', 'skN', 'skK', 'slow', 'aid', 'u', 'st'], DUEL = ['leg', 'uses', 'guard', 'rest', 'safe'], FLAGS = ['air', 'done', 'dnf', 'launched', 'poleOn'];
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
    }
    owns(i) { return this.entrants[i].owner === this.o.me; }
    // sec：距離綠燈的秒數，負值是倒數中
    advance(sec) {
      this.elapsed = sec; const target = Math.floor(sec * HZ);
      if (this.T.open) this.mix(target); else { // 一格一格一起走，絕招的影響才不會隨畫面更新頻率改變
        let t = target; for (const c of this.cars) if (!c.done) t = Math.min(t, c.tick);
        while (t < target && !this.cars.every(c => c.done)) { t++; this.cars.forEach((c, i) => { if (c.tick < t) this.run(c, i, t); }); this.foes(); }
      }
      if (!this.over && this.cars.every(c => c.done)) { this.over = true; this.emit('over', -1); }
    }
    /* 會牽涉到別台車的絕招。每個人只改自己擁有的車，再用快照告訴別人，連線時兩邊才會一致：
       被干擾由「被影響的車」的主人判定；超車加速和鎖定由「用絕招的車」的主人判定 */
    foes() {
      if (this.cars.every(c => !(c.sk > 0))) return; const T = this.T, pos = this.cars.map(c => S.progress(T, c));
      this.cars.forEach((c, i) => {
        if (!this.owns(i) || c.done) return; let send = false; const e = c.sp.sk, hit = c.hitBy = c.hitBy || {};
        this.cars.forEach((a, j) => {
          if (a === c) return; const t = S.hurtBy(T, c, a), again = a.sp.sk.foe && a.sp.sk.foe.kind === 'trail'; if (!t || (hit[j] && !again)) return;
          if (c.slow < t - 0.4) { c.slow = t; send = true; } if (!hit[j]) { hit[j] = true; if (T.line) { c.w += { back: 0.85, quake: 0.7 }[a.sp.sk.foe.kind] || 0.5; c.u += (c.slot < a.slot ? -1 : 1) * 4; c.why = 'hit'; c.by = j; c.byT = c.t; } this.emit('hurt', i, { j }); }
        });
        if (S.MAIN(c) && !(c.wait > 0) && e.bite) { const was = c.ahead; c.ahead = this.cars.map((a, j) => a !== c && !a.done && pos[j] > pos[i]); if (was) was.forEach((w, j) => { if (w && !c.ahead[j] && !this.cars[j].done) { c.v += e.bite; c.skN++; c.sk = Math.min(e.dur, c.sk + 0.7); send = true; this.emit('bite', i, { j }); } }); }
        if (S.MAIN(c) && e.lock) { let best = -1, gap = e.lock.far; this.cars.forEach((a, j) => { const d = pos[j] - pos[i]; if (a !== c && !a.done && d > 0 && d < gap) { gap = d; best = j; } }); const on = best >= 0 ? best + 1 : 0; if (on !== c.skK) { c.skK = on; send = true; } }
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
          for (const [a, b, hold] of S.shock(this.T, this.cars, n => this.owns(n), DT)) { if (hold) continue; const h = this.cars[b].blown = this.cars[b].blown || {}; if (!(h[a] > this.cars[b].t)) this.emit('blow', b, { j: a }); h[a] = this.cars[b].t + 1.5; }
        }
        this.foes(); if (this.T.zones.length) this.fight();
      }
    }
    // 分合軌道：絕招會冷卻後再用、鎖定對手、防禦
    fight() {
      const F = S.FIGHT; this.cars.forEach((c, i) => {
        for (const k of ['guard', 'rest', 'safe']) if (c[k] > 0) c[k] = Math.max(0, c[k] - DT);
        if (c.skUsed && !(c.sk > 0)) { c.cool = (c.cool === undefined || c.cool === null ? F.cool : c.cool) - DT; if (c.cool <= 0) { c.skUsed = 0; c.cool = null; } }
        if (c.duck > 0) { c.duck -= DT; if (c.duck <= 0) this.defend(i); }
        const a = c.aim; if (!a) return; const o = this.cars[a.j]; if (c.done || c.wait > 0 || o.done || o.wait > 0 || o.leg !== a.leg || Math.abs(o.s - c.s) > F.far + 6 || S.walled(this.T, c, o) || S.flying(o) || S.flying(c) || o.safe > 0 || o.w >= 1) { c.aim = null; return; }
        if ((a.t -= DT) > 0) return; c.aim = null; if (!this.owns(a.j)) return; // 連線時，打中沒有由被打的人判定，再用快照說結果
        if (o.guard > 0) { o.safe = 1.5; c.v *= 0.82; c.w = Math.min(0.8, c.w + 0.3); this.emit('block', a.j, { j: i }); this.tell(a.j, { j: i, kind: 'block' }); return; }
        o.safe = F.safe; o.by = i; o.byT = o.t; o.why = 'hit'; o.sk = Math.min(o.sk, 0); if (a.back) { o.slow = Math.max(o.slow, 1.5); o.v *= 0.8; o.w = Math.min(0.9, o.w + 0.4); } else o.w = 2; this.emit('strike', a.j, { j: i, back: a.back }); this.tell(a.j, { j: i, kind: a.back ? 'drag' : 'strike' });
      });
    }
    tell(i, hit) { if (this.o.send && this.owns(i)) this.o.send({ ...this.snap(i), hit }); }
    defend(i = this.mine) { const c = this.cars[i]; if (!c || !this.T.zones || !this.T.zones.length || this.elapsed < 0 || c.done || c.wait > 0 || c.rest > 0) return false; c.guard = S.FIGHT.guard; c.rest = S.FIGHT.rest; this.emit('guard', i); if (this.o.send && this.owns(i)) this.o.send(this.snap(i)); return true; }
    setSteer(v) { const c = this.cars[this.mine]; if (!this.T.open || !c || c.done || c.st === v) return; c.st = v; if (this.o.send) this.o.send(this.snap(this.mine)); }
    run(c, i, target) {
      const e = this.entrants[i], own = this.owns(i); let n = 0;
      while (c.tick < target && !c.done && n++ < HZ * LIMIT) {
        if (e.bot && own && c.rand && c.tick % 18 === 0) c.st = S.steer(this.T, c, this.cars, c.mad, c.rand);
        if (e.bot) c.poleOn = S.autoPole(c, c.lim);
        if (e.bot && own && c.tick % 30 === 0 && (S.autoSkill(this.T, c) || this.T.line && S.canSkill(c) && S.legU(this.T, c) > 0.08 && c.rand() < 0.3 && (this.T.zones.length ? S.aimAt(this.T, this.cars, i) : this.cars.some(o => o !== c && S.reach(this.T, c, o))))) this.skill(i);
        const ev = S.step(this.T, c, DT, c.poleOn); c.tick++;
        if (e.team && c.leg < 2 && !c.done && !(c.wait > 0) && c.s >= c.to) { if (own) { this.relay(c, i); if (this.o.send) this.o.send(this.snap(i)); } else { c.s = c.to - 0.01; c.tick = target; break; } } // 別人的車停在交棒點，等對方說換好了
        if (c.t > LIMIT && !c.done) { c.done = true; c.dnf = true; }
        if (i === this.mine) this.maxLoad = Math.max(this.maxLoad, c.load || 0);
        // 別人的車由對方宣布完賽，避免兩邊算出不同結果
        if (!own && c.done) { c.done = false; c.dnf = false; c.time = 0; c.lap = Math.min(c.lap, this.def.laps - 1); c.s = (this.T.line ? this.T.goal : this.T.len) - 0.01; c.v = 0; c.tick = target; break; }
        if (ev && c.tick > c.seen) { c.seen = c.tick; this.emit(ev, i); }
        if (own && this.o.send && (c.tick % 30 === 0 || ev === 'out' || ev === 'finish' || c.done)) this.o.send(this.snap(i));
      }
      if (c.done) c.tick = Math.max(c.tick, target);
    }
    /* 接力：同一隊一次只有一台在跑，跑到交棒點就換下一台。電量、導桿、絕招都是新車自己的 */
    relay(c, i, told) {
      const e = this.entrants[i], grade = told || (e.bot ? (c.dice() < 0.35 ? 'perfect' : 'good') : c.pass || 'none'), m = e.team[++c.leg], s = c.to; c.grade = grade;
      c.laps.push(c.lapT); c.lapT = 0; e.spec = c.sp = m.spec; e.look = m.look; c.skill = (m.skill || 1) * (c.luck || 1); c.s = c.from = s; c.to = this.T.marks[c.leg] || this.T.goal;
      c.slot = e.slot; c.u = 0; c.tow = 0; c.boom = 0; Object.assign(c, { v: S.PASS[grade], y: S.ground(this.T, c.slot, s), vy: 0, air: false, w: 0, bat: 1, pole: 1, sk: 0, skUsed: 0, skN: 0, skK: 0, slow: 0, aid: 0, load: 0, plan: null, ahead: null, hitBy: {}, pass: null, err: 0, cool: null, aim: null, due: null, wait: 0, guard: 0, rest: 0, duck: 0, safe: 2 });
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
      const c = this.cars[i]; if (!c || this.elapsed < 0 || !S.useSkill(c)) return false; if (c.sp.sk.bite) { const p = S.progress(this.T, c); c.ahead = this.cars.map(a => a !== c && !a.done && S.progress(this.T, a) > p); } c.uses = (c.uses || 0) + 1; this.emit('skill', i);
      if (this.T.zones.length) this.lock(i, S.aimAt(this.T, this.cars, i)); if (this.o.send) this.o.send(this.snap(i));
      return true;
    }
    setPole(on) {
      const c = this.cars[this.mine]; if (!c || c.done || c.poleOn === on) return; c.poleOn = on; if (this.o.send) this.o.send(this.snap(this.mine));
    }
    snap(i) { const c = this.cars[i], a = { i, tick: c.tick, laps: c.laps.map(x => +x.toFixed(3)) }; for (const k of KEYS) a[k] = c[k] || 0; for (const k of FLAGS) a[k] = c[k] ? 1 : 0; if (this.entrants[i].team) { for (const k of DUEL) a[k] = c[k] || 0; a.grade = c.grade || 'none'; if (c.aim) a.aim = { j: c.aim.j, back: !!c.aim.back, leg: c.aim.leg }; } return a; }
    // 網路來的資料：檢查擁有者與數值才採用
    apply(from, a) {
      const c = a && Number.isInteger(a.i) && this.cars[a.i], e = c && this.entrants[a.i]; if (!c || e.owner !== from || this.owns(a.i) || c.done) return false;
      if (!Number.isInteger(a.tick) || a.tick < (c.net || 0) || a.tick > HZ * (LIMIT + 10) || KEYS.some(k => !Number.isFinite(a[k]))) return false;
      if (a.s < 0 || a.s > this.T.len || a.lap < 0 || a.lap > this.def.laps || !(this.T.open ? Math.abs(a.slot) <= this.T.open && Math.abs(a.u) < 60 && Math.abs(a.st) <= 1 : [0, 1, 2].includes(a.slot))) return false;
      if (e.team && (DUEL.some(k => !Number.isFinite(a[k]) || a[k] < 0) || !Number.isInteger(a.leg) || !Number.isInteger(a.uses) || a.leg > 2 || a.leg < c.leg || a.uses < c.uses)) return false;
      while (e.team && c.leg < a.leg) this.relay(c, a.i, Object.prototype.hasOwnProperty.call(S.PASS, a.grade) ? a.grade : 'none');
      const side = c.slot, before = S.progress(this.T, c), wasOut = c.wait > 0, duel = e.team && this.T.zones.length, fresh = duel && a.uses > c.uses, used = duel ? !fresh : c.skUsed;
      for (const k of KEYS) c[k] = a[k]; for (const k of FLAGS) c[k] = !!a[k]; c.tick = c.net = a.tick; if (e.team) c.uses = a.uses; let locked = false;
      if (duel) { const S1 = S.FIGHT; c.guard = Math.min(S1.guard, a.guard); c.rest = Math.min(S1.rest, a.rest); c.safe = Math.min(S1.safe, a.safe); } else c.skUsed = used || c.skUsed ? 1 : 0; c.sk = c.skUsed && c.sp.sk ? Math.min(c.sp.sk.dur, Math.max(0, c.sk)) : 0; if (c.skUsed && !used) { this.emit('skill', a.i); locked = !!duel; }
      c.slow = Math.min(3, Math.max(0, c.slow)); c.aid = c.aid ? 1 : 0;
      if (c.skUsed && c.sp.sk && c.sp.sk.foe) { if (!used) c.skAt = c.tick; c.sk = Math.min(c.sk, Math.max(0.05, c.sp.sk.dur + 0.3 - (c.tick - c.skAt) / HZ)); } // 會影響別人的絕招，從第一次收到算起，不能一直重新計時
      c.laps = Array.isArray(a.laps) ? a.laps.slice(0, 20).map(Number).filter(Number.isFinite) : [];
      if (duel && a.hit && Number.isInteger(a.hit.j) && a.hit.j !== a.i && this.cars[a.hit.j]) { // 被打的人說：打中了，或被擋下來
        const h = a.hit, m = this.cars[h.j]; m.aim = null;
        if (h.kind === 'block') { if (this.owns(h.j) && m.due === a.i) { m.due = null; if (!m.done && !(m.wait > 0)) { m.v *= 0.82; m.w = Math.min(0.8, m.w + 0.3); if (this.o.send) this.o.send(this.snap(h.j)); } } this.emit('block', a.i, { j: h.j }); } else { c.by = h.j; c.byT = c.t; this.emit('strike', a.i, { j: h.j, back: h.kind === 'drag' }); }
      }
      if (c.wait > 0 && !wasOut) this.emit('out', a.i);
      if (c.done) { this.emit('finish', a.i); return true; }
      const target = Math.floor(this.elapsed * HZ); if (c.tick < target) this.run(c, a.i, target);
      if (locked) { const x = a.aim, o = x && Number.isInteger(x.j) && x.j !== a.i && this.cars[x.j]; this.lock(a.i, o && !o.done && o.leg === x.leg && Math.abs(o.s - c.s) < S.FIGHT.far + 6 ? { j: x.j, back: !!x.back } : null); } // 先推算到同一個時間點再比距離，網路慢也不會誤判
      const d = before - S.progress(this.T, c); c.err = Math.abs(d) < 8 ? d : 0; if (this.T.open) c.errD = (c.errD || 0) + side - c.slot; return true;
    }
    drop(owner) { this.cars.forEach((c, i) => { if (this.entrants[i].owner === owner && !c.done) { c.done = true; c.dnf = true; c.left = true; this.emit('left', i); } }); }
    finishAll() { if (this.T.line) return this.mix(HZ * (LIMIT + 5)); // 接力：剩下的車要一起跑完，攻防和碰撞才算數
      this.cars.forEach((c, i) => { if (!c.done) this.run(c, i, HZ * (LIMIT + 5)); }); }
    order() { return S.rank(this.T, this.cars).map(c => this.cars.indexOf(c)); }
    results() { return this.order().map((i, n) => { const c = this.cars[i]; return { rank: n + 1, i, id: this.entrants[i].id, name: this.entrants[i].name, time: c.time || 0, dnf: !!c.dnf, outs: c.outs, top: c.top, best: c.laps.length ? Math.min(...c.laps) : 0 }; }); }
  }
  root.Race = Race; root.RACE_HZ = HZ;
})(typeof window === 'undefined' ? module.exports : window);
