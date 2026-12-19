/* 一場比賽的進行。不碰畫面與網路：
   自己擁有的車由本機計算並送出快照；別人的車用收到的快照往前推算，所以延遲不會讓車停住。 */
(function (root) {
  const S = root.SIM || require('../sim.js').SIM, HZ = 120, DT = 1 / HZ, LIMIT = 240;
  const KEYS = ['slot', 's', 'lap', 'v', 'y', 'vy', 'w', 'bat', 'pole', 'outs', 'wait', 'hold', 't', 'lapT', 'top', 'time', 'outV', 'form', 'load', 'sk', 'skUsed', 'skN', 'skK', 'slow', 'aid', 'u', 'st'], FLAGS = ['air', 'done', 'dnf', 'launched', 'poleOn'];
  class Race {
    /* o: { def, seed, entrants:[{ id, name, spec, look, slot, owner, bot, skill }], me, onEvent(type, index, car, info), send(snap) } */
    constructor(o) {
      this.o = o; this.def = o.def; this.T = S.buildTrack(o.def); this.entrants = o.entrants; this.elapsed = -99; this.maxLoad = 0; this.over = false;
      this.cars = o.entrants.map((e, i) => {
        const r = S.rng(o.seed * 31 + i * 977 + 5), c = S.mkCar(e.spec, e.slot, r, e.skill);
        c.y = S.ground(this.T, c.slot, 0); c.tick = 0; c.seen = 0; c.err = 0; c.poleOn = false; c.hold = 0; c.s = e.s0 || 0; if (c.s) c.y = S.ground(this.T, c.slot, c.s);
        if (this.T.open) { c.rand = S.rng(o.seed * 13 + i * 71); c.mad = 0.25 + c.rand() * 0.5; }
        if (e.bot) { c.v = 3 + r() * 5; c.launched = true; c.lim = 0.9 + r() * 0.12; c.skill *= 0.975 + r() * 0.05; } return c; // 對手每場狀況不同，重跑才有變化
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
          if (c.slow < t - 0.4) { c.slow = t; send = true; } if (!hit[j]) { hit[j] = true; this.emit('hurt', i, { j }); }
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
        this.foes();
      }
    }
    setSteer(v) { const c = this.cars[this.mine]; if (!this.T.open || !c || c.done || c.st === v) return; c.st = v; if (this.o.send) this.o.send(this.snap(this.mine)); }
    run(c, i, target) {
      const e = this.entrants[i], own = this.owns(i); let n = 0;
      while (c.tick < target && !c.done && n++ < HZ * LIMIT) {
        if (e.bot && own && c.rand && c.tick % 18 === 0) c.st = S.steer(this.T, c, this.cars, c.mad, c.rand);
        if (e.bot) c.poleOn = S.autoPole(c, c.lim);
        if (e.bot && own && c.tick % 30 === 0 && S.autoSkill(this.T, c)) this.skill(i);
        const ev = S.step(this.T, c, DT, c.poleOn); c.tick++;
        if (c.t > LIMIT && !c.done) { c.done = true; c.dnf = true; }
        if (i === this.mine) this.maxLoad = Math.max(this.maxLoad, c.load || 0);
        // 別人的車由對方宣布完賽，避免兩邊算出不同結果
        if (!own && c.done) { c.done = false; c.dnf = false; c.time = 0; c.lap = Math.min(c.lap, this.def.laps - 1); c.s = this.T.len - 0.01; c.v = 0; c.tick = target; break; }
        if (ev && c.tick > c.seen) { c.seen = c.tick; this.emit(ev, i); }
        if (own && this.o.send && (c.tick % 30 === 0 || ev === 'out' || ev === 'finish' || c.done)) this.o.send(this.snap(i));
      }
      if (c.done) c.tick = Math.max(c.tick, target);
    }
    emit(t, i, info) { if (this.o.onEvent) this.o.onEvent(t, i, this.cars[i], info); }
    press() { // 起跑
      const c = this.cars[this.mine]; if (!c || c.launched || this.elapsed < -3) return null;
      const g = S.launch(c, this.elapsed); if (this.o.send) this.o.send(this.snap(this.mine)); return g;
    }
    // 放絕招。馬上送快照，對方畫面才會跟著衝
    skill(i = this.mine) {
      const c = this.cars[i]; if (!c || this.elapsed < 0 || !S.useSkill(c)) return false; if (c.sp.sk.bite) { const p = S.progress(this.T, c); c.ahead = this.cars.map(a => a !== c && !a.done && S.progress(this.T, a) > p); } this.emit('skill', i); if (this.o.send) this.o.send(this.snap(i)); return true;
    }
    setPole(on) {
      const c = this.cars[this.mine]; if (!c || c.done || c.poleOn === on) return; c.poleOn = on; if (this.o.send) this.o.send(this.snap(this.mine));
    }
    snap(i) { const c = this.cars[i], a = { i, tick: c.tick, laps: c.laps.map(x => +x.toFixed(3)) }; for (const k of KEYS) a[k] = c[k] || 0; for (const k of FLAGS) a[k] = c[k] ? 1 : 0; return a; }
    // 網路來的資料：檢查擁有者與數值才採用
    apply(from, a) {
      const c = a && this.cars[a.i], e = c && this.entrants[a.i]; if (!c || e.owner !== from || this.owns(a.i) || c.done) return false;
      if (!Number.isInteger(a.tick) || a.tick < 0 || a.tick > HZ * (LIMIT + 10) || KEYS.some(k => !Number.isFinite(a[k]))) return false;
      if (a.s < 0 || a.s > this.T.len || a.lap < 0 || a.lap > this.def.laps || !(this.T.open ? Math.abs(a.slot) <= this.T.open && Math.abs(a.u) < 60 && Math.abs(a.st) <= 1 : [0, 1, 2].includes(a.slot))) return false;
      const side = c.slot, before = S.progress(this.T, c), wasOut = c.wait > 0, used = c.skUsed;
      for (const k of KEYS) c[k] = a[k]; for (const k of FLAGS) c[k] = !!a[k]; c.tick = a.tick;
      c.skUsed = used || c.skUsed ? 1 : 0; c.sk = c.skUsed && c.sp.sk ? Math.min(c.sp.sk.dur, Math.max(0, c.sk)) : 0; if (c.skUsed && !used) this.emit('skill', a.i);
      c.slow = Math.min(3, Math.max(0, c.slow)); c.aid = c.aid ? 1 : 0;
      if (c.skUsed && c.sp.sk && c.sp.sk.foe) { if (!used) c.skAt = c.tick; c.sk = Math.min(c.sk, Math.max(0.05, c.sp.sk.dur + 0.3 - (c.tick - c.skAt) / HZ)); } // 會影響別人的絕招，從第一次收到算起，不能一直重新計時
      c.laps = Array.isArray(a.laps) ? a.laps.slice(0, 20).map(Number).filter(Number.isFinite) : [];
      if (c.wait > 0 && !wasOut) this.emit('out', a.i);
      if (c.done) { this.emit('finish', a.i); return true; }
      const target = Math.floor(this.elapsed * HZ); if (c.tick < target) this.run(c, a.i, target);
      const d = before - S.progress(this.T, c); c.err = Math.abs(d) < 8 ? d : 0; if (this.T.open) c.errD = (c.errD || 0) + side - c.slot; return true;
    }
    drop(owner) { this.cars.forEach((c, i) => { if (this.entrants[i].owner === owner && !c.done) { c.done = true; c.dnf = true; c.left = true; this.emit('left', i); } }); }
    finishAll() { this.cars.forEach((c, i) => { if (!c.done) this.run(c, i, HZ * (LIMIT + 5)); }); }
    order() { return S.rank(this.T, this.cars).map(c => this.cars.indexOf(c)); }
    results() { return this.order().map((i, n) => { const c = this.cars[i]; return { rank: n + 1, i, id: this.entrants[i].id, name: this.entrants[i].name, time: c.time || 0, dnf: !!c.dnf, outs: c.outs, top: c.top, best: c.laps.length ? Math.min(...c.laps) : 0 }; }); }
  }
  root.Race = Race; root.RACE_HZ = HZ;
})(typeof window === 'undefined' ? module.exports : window);
