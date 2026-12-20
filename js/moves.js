/* 兩招特別絕招的畫面：飛越（龍捲風、落點提示）和貼牆（能量牆）。規則在 sim.js，這裡只管看得到的東西 */
(function () {
  const T3 = THREE, S = SIM, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const glow = (color, o, side = T3.DoubleSide) => new T3.MeshBasicMaterial({ color: new T3.Color(color).convertSRGBToLinear(), transparent: true, opacity: o, depthWrite: false, side, toneMapped: false });
  const geo = (p, idx) => { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setIndex(idx); return g; };
  // 龍捲風：高度 1、上寬下窄。四條螺旋帶加一層淡淡的筒身
  function tornado(color) {
    const g = new T3.Group(), p = [], ix = [], R = h => 0.16 + 0.95 * Math.pow(h, 1.5), N = 64;
    for (let b = 0; b < 4; b++) for (let i = 0; i <= N; i++) { const h = i / N, a = b * Math.PI / 2 + h * 9, r = R(h), w = (0.012 + 0.016 * h) * Math.min(1, (1 - h) * 6), j = p.length / 3; p.push(Math.cos(a) * r, h - w, Math.sin(a) * r, Math.cos(a) * r, h + w, Math.sin(a) * r); if (i) ix.push(j - 2, j - 1, j, j, j - 1, j + 1); }
    const bands = new T3.Mesh(geo(p, ix), glow('#ffffff', 0.8)), q = [], iy = [];
    for (let i = 0; i <= 10; i++) for (let k = 0; k <= 24; k++) { const h = i / 10, a = k / 24 * Math.PI * 2, j = q.length / 3; q.push(Math.cos(a) * R(h) * 0.92, h, Math.sin(a) * R(h) * 0.92); if (i && k) iy.push(j - 26, j - 25, j - 1, j - 1, j - 25, j); }
    const body = new T3.Mesh(geo(q, iy), glow(color, 0.22)); g.add(body, bands); g.userData = { bands, body }; g.visible = false; g.traverse(o => { o.frustumCulled = false; }); return g;
  }
  // 貼牆時身邊的一小段能量牆：沿著車道外側，跟著車走
  const SEG = 22;
  function band(color) {
    const n = (SEG + 1) * 2, g = new T3.BufferGeometry(), ix = []; g.setAttribute('position', new T3.Float32BufferAttribute(new Float32Array(n * 3), 3));
    const c = new T3.Color(color).convertSRGBToLinear(), col = new Float32Array(n * 4); for (let i = 0; i <= SEG; i++) { const f = Math.sin(Math.PI * i / SEG); for (const t of [0, 1]) col.set([c.r, c.g, c.b, f * (t ? 0.35 : 0.95)], (i * 2 + t) * 4); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
    g.setAttribute('color', new T3.Float32BufferAttribute(col, 4)); g.setIndex(ix); const m = glow('#ffffff', 1); m.vertexColors = true; const o = new T3.Mesh(g, m); o.frustumCulled = false; o.visible = false; return o;
  }
  // 落點提示：地上的圈、往上的光柱，和一條飛行路線
  function target() {
    const g = new T3.Group(), ring = new T3.Mesh(new T3.RingGeometry(0.62, 0.86, 32), glow('#3dff8a', 0.95)), beam = new T3.Mesh(new T3.CylinderGeometry(0.16, 0.5, 5, 16, 1, true), glow('#3dff8a', 0.35)), dots = [];
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.4; beam.position.y = 2.5; const spot = new T3.Group(); spot.add(ring, beam); g.add(spot); for (let i = 0; i < 12; i++) { const d = new T3.Mesh(new T3.SphereGeometry(0.13, 8, 6), glow('#3dff8a', 0.8)); dots.push(d); g.add(d); } g.userData = { spot, ring, dots }; g.visible = false; g.traverse(o => { o.frustumCulled = false; }); return g;
  }
  const GOOD = 8; // 省這麼多路才算近路，才顯示落點
  class Moves {
    constructor(view) { this.v = view; this.best = null; this.n = 0; this.set = []; view.race.entrants.forEach((e, i) => this.swap(i)); }
    // 第 i 隊換了車（接力），或一開始建立
    swap(i) {
      const v = this.v, sc = v.stage.scene, k = v.race.entrants[i].spec.sk, drop = o => { if (o) { sc.remove(o); v.free(o); } }; drop(this.set[i]); const o = this.set[i] = k.warp || k.spin ? tornado(k.color) : k.wall ? band(k.color) : null; if (o) sc.add(o);
      if (i === v.race.mine) { drop(this.target); this.target = null; this.best = null; if (k.warp) { this.target = target(); sc.add(this.target); } }
    }
    // 現在按下去會飛到哪裡（只算自己的車，每 6 格畫面算一次）
    aim() {
      const r = this.v.race, c = r.cars[r.mine], t = this.target; if (!t) return; if (this.n++ % 6 === 0) this.best = S.canSkill(c) && !c.air ? S.warpPlan(r.T, c.sp.sk, c.slot, c.s) : null;
      const p = this.best, on = !!p && p.save >= GOOD; t.visible = on; if (!on) return; const u = t.userData, y = (a, b, f) => a + (b - a) * f;
      u.spot.position.set(p.b.x, p.b.h, -p.b.y); u.ring.scale.setScalar(calm.matches ? 1 : 1 + 0.18 * Math.sin(this.v.time * 8)); u.dots.forEach((d, i) => { const f = (i + (calm.matches ? 0.5 : this.v.time * 1.5 % 1)) / u.dots.length; d.position.set(y(p.a.x, p.b.x, f), y(p.a.h, p.b.h, f) + 0.3 + p.top * Math.sin(Math.PI * f), -y(p.a.y, p.b.y, f)); });
    }
    // 回傳 true 表示車子位置已經由這裡決定
    place(i, dt) {
      const v = this.v, r = v.race, c = r.cars[i], m = v.models[i], o = this.set[i]; if (!o) return false; const sk = c.sp.sk;
      if (sk.spin) { if (o.visible && !o.userData.on) this.fade(o, dt); o.userData.on = false; return false; }
      if (sk.warp) {
        const f = S.flying(c) && S.flyPose(r.T, c); if (!f) { if (o.visible) this.fade(o, dt); return false; }
        // 像子彈一樣：沿著車頭到車尾的軸翻滾，往前鑽。繞車身中心轉（離車底 0.25），落地時剛好轉回正面
        const turns = Math.max(2, Math.round(f.plan.len / 5)), roll = calm.matches ? 0 : f.u * Math.PI * 2 * turns, up = 0.25, pitch = Math.cos(f.u * Math.PI) * 0.35, side = -up * Math.sin(roll), rise = up * (1 - Math.cos(roll));
        c.err = 0; m.visible = true; m.rotation.set(roll, f.th, pitch); m.position.set(f.x + Math.sin(f.th) * side, f.h + rise, -f.y + Math.cos(f.th) * side);
        for (const w of m.wheels || []) w.rotation.z -= 0.6; this.drill(o, f.x, f.h + up, -f.y, f.th, pitch, Math.min(1, f.u * 8), dt); return true;
      }
      const on = S.walling(c), want = on ? S.wallSide(r.T, c.s) : 0; m.side = (m.side || 0) + (want - (m.side || 0)) * Math.min(1, dt * 9); o.visible = Math.abs(m.side) > 0.04; return false;
    }
    // 龍捲風放倒：尖端在車頭前，往車尾張開。x y z 是車身中心
    drill(o, x, y, z, th, pitch, k, dt) {
      const nose = 1.5, cp = Math.cos(pitch), tw = o.userData.twist = (o.userData.twist || 0) - (calm.matches ? 0 : dt * 22); o.visible = o.userData.on = true; o.userData.fade = 1; this.dim(o, k);
      o.position.set(x + Math.cos(th) * nose * cp, y + nose * Math.sin(pitch), z - Math.sin(th) * nose * cp); o.rotation.set(0, th, pitch + Math.PI / 2, 'YZX'); o.rotateY(tw); o.scale.set(0.72, 4.4, 0.72);
    }
    fade(o, dt) { const k = o.userData.fade = (o.userData.fade || 1) - dt * 2.5; if (k <= 0) { o.visible = false; return; } o.scale.x = o.scale.z = 0.72 + (1 - k) * 1.5; this.dim(o, k); o.rotateY(-dt * 14); }
    dim(o, k) { o.userData.bands.material.opacity = 0.85 * k; o.userData.body.material.opacity = 0.22 * k; }
    // 一般擺放完成後，把貼牆的車翻上側牆
    lean(i) {
      const v = this.v, r = v.race, T = r.T, c = r.cars[i], m = v.models[i], o = this.set[i]; if (!o || !c.sp.sk.wall || !o.visible) return; if (S.loopAt(T, c.s) || c.wait > 0) { o.visible = false; m.side = 0; return; }
      const a = Math.abs(m.side), n = Math.sign(m.side), half = T.open ? 0.45 : S.LW / 2, p = S.pose(T, c.slot, c.s), e = S.ease(Math.min(1, a)), out = n * (half - 0.07) * e;
      m.position.x -= Math.sin(p.th) * out; m.position.z -= Math.cos(p.th) * out; m.position.y += 0.52 * e; m.rotation.x = n * 1.36 * e; // 輪子朝外側牆
      const P = o.geometry.attributes.position, w = n * half, span = 3.4; for (let k = 0; k <= SEG; k++) { const s = Math.max(0, Math.min(T.len - 0.01, c.s - span + span * 2.1 * k / SEG)), q = S.pose(T, c.slot, s), x = q.x - Math.sin(q.th) * w, z = -(q.y + Math.cos(q.th) * w); P.setXYZ(k * 2, x, q.h + 0.02, z); P.setXYZ(k * 2 + 1, x, q.h + 1.25 * e, z); } P.needsUpdate = true; o.material.opacity = e;
    }
    // 飛行中的鏡頭：跟在飛行方向後面，頭尾和一般鏡頭銜接
    camera(c, to, look) {
      const f = S.flying(c) && S.flyPose(this.v.race.T, c); if (!f) return [to, look]; const tall = this.v.cam.aspect < 0.8, b = tall ? 8.5 : 6.5, dx = Math.cos(f.th), dz = -Math.sin(f.th), z = -f.y, k = S.ease(Math.min(1, f.u / 0.2, (1 - f.u) / 0.2));
      const near = tall ? 5.6 : 4.3, d = near + (b - near) * k, up = f.h * (1 - 0.1 * k) + (tall ? 3.4 : 2.6) - 0.4 * k; return [[f.x - dx * d, up, z - dz * d], [f.x + dx * 2.2, f.h + 0.3 - 0.7 * k, z + dz * 2.2]];
    }
  }
  window.MOVES = Moves; window.MOVES_GOOD = GOOD;
})();
