/* 其他絕招的畫面：每招一個小模組。規則在 sim.js，這裡只讀車子狀態，不改比賽結果。
   g 是世界座標的群組，tick(c, m, dt, on) 每格畫面呼叫一次；on 表示絕招正在作用 */
(function () {
  const T3 = THREE, S = SIM, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const lin = c => new T3.Color(c).convertSRGBToLinear();
  const mat = (c, o, add) => new T3.MeshBasicMaterial({ color: lin(c), transparent: true, opacity: o, depthWrite: false, side: T3.DoubleSide, toneMapped: false, blending: add ? T3.AdditiveBlending : T3.NormalBlending });
  const mesh = (g, m) => { const o = new T3.Mesh(g, m); o.frustumCulled = false; return o; };
  const flatRing = (r0, r1, n = 40) => { const g = new T3.RingGeometry(r0, r1, n); g.rotateX(-Math.PI / 2); return g; };
  // 留在世界裡的粒子：固定數量循環使用
  let dot; const soft = () => { if (dot) return dot; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return dot = c; };
  class Puffs {
    constructor(g, color, n, o) {
      this.o = { life: 0.8, size: 0.3, grow: 1, rise: 0.4, fall: 0, spread: 0.3, alpha: 0.6, ...o }; this.p = []; this.n = 0; this.acc = 0; const tex = new T3.CanvasTexture(soft());
      for (let i = 0; i < n; i++) { const m = new T3.SpriteMaterial({ map: tex, color: lin(Array.isArray(color) ? color[i % color.length] : color), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), s = new T3.Sprite(m); s.visible = false; s.frustumCulled = false; g.add(s); this.p.push({ s, t: 9, v: [0, 0, 0] }); }
    }
    emit(x, y, z, vx = 0, vy = 0, vz = 0) { const q = this.p[this.n++ % this.p.length], r = () => (Math.random() - 0.5) * 2 * this.o.spread; q.t = 0; q.k = 0.7 + Math.random() * 0.6; q.v = [vx + r(), vy + this.o.rise * (0.5 + Math.random()), vz + r()]; q.s.position.set(x + r() * 0.4, y, z + r() * 0.4); q.s.visible = true; }
    rate(dt, per, f) { this.acc += dt * per; while (this.acc >= 1) { this.acc--; f(); } }
    tick(dt) { const o = this.o; for (const q of this.p) { if (!q.s.visible) continue; q.t += dt; const u = q.t / (o.life * q.k); if (u >= 1) { q.s.visible = false; continue; } q.v[1] -= o.fall * dt; q.s.position.x += q.v[0] * dt; q.s.position.y = Math.max(0.05, q.s.position.y + q.v[1] * dt); q.s.position.z += q.v[2] * dt; q.s.scale.setScalar(o.size * q.k * (1 + u * o.grow)); q.s.material.opacity = o.alpha * (1 - u) * Math.min(1, u * 8 + 0.3); } }
  }
  // 跟在車後的帶子，記住走過的路
  class Ribbon {
    constructor(g, color, n, o) {
      this.o = { w: 0.2, y: 0.06, up: 0, alpha: 0.8, life: 1, ...o }; this.n = n; this.q = []; const b = new T3.BufferGeometry(), ix = []; b.setAttribute('position', new T3.Float32BufferAttribute(new Float32Array(n * 6), 3)); b.setAttribute('color', new T3.Float32BufferAttribute(new Float32Array(n * 8), 4)); for (let i = 1; i < n; i++) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); b.setIndex(ix);
      const m = mat('#ffffff', 1); m.vertexColors = true; this.c = lin(color); this.m = mesh(b, m); this.m.visible = false; g.add(this.m);
    }
    add(x, y, z, th, w) { const l = this.q[0]; if (l && Math.hypot(l[0] - x, l[2] - z) > 6) this.q = []; else if (l && Math.hypot(l[0] - x, l[1] - y, l[2] - z) < 0.08) return; this.q.unshift([x, y, z, th, 0, w == null ? this.o.w : w]); if (this.q.length > this.n) this.q.pop(); }
    tick(dt) {
      const o = this.o, P = this.m.geometry.attributes.position, C = this.m.geometry.attributes.color; for (const q of this.q) q[4] += dt; while (this.q.length && this.q[this.q.length - 1][4] > o.life) this.q.pop(); this.m.visible = this.q.length > 1; if (!this.m.visible) return;
      for (let i = 0; i < this.n; i++) { const q = this.q[Math.min(i, this.q.length - 1)], w = q[5], a = i < this.q.length ? o.alpha * (1 - q[4] / o.life) : 0, dx = o.up ? 0 : Math.sin(q[3]) * w, dz = o.up ? 0 : Math.cos(q[3]) * w; P.setXYZ(i * 2, q[0] - dx, q[1] + o.y - (o.up ? w : 0), q[2] - dz); P.setXYZ(i * 2 + 1, q[0] + dx, q[1] + o.y + (o.up ? w : 0), q[2] + dz); C.setXYZW(i * 2, this.c.r, this.c.g, this.c.b, a); C.setXYZW(i * 2 + 1, this.c.r, this.c.g, this.c.b, a); } P.needsUpdate = C.needsUpdate = true;
    }
  }
  // 一圈往外擴散的波
  class Wave { constructor(g, color, geo, o) { this.o = { t: 0.8, from: 0.4, to: 8, alpha: 0.9, ...o }; this.m = mesh(geo, mat(color, 0)); this.m.visible = false; this.t = 9; g.add(this.m); } fire(x, y, z, ry = 0) { this.t = 0; this.m.position.set(x, y, z); this.m.rotation.y = ry; } tick(dt, v) { this.t += dt; const u = this.t / this.o.t; this.m.visible = u < 1; if (u >= 1) return; this.m.scale.setScalar(this.o.from + (this.o.to - this.o.from) * (1 - (1 - u) ** 2)); this.m.material.opacity = this.o.alpha * (1 - u); if (v) { this.m.position.x += v[0] * dt; this.m.position.z += v[1] * dt; } } }
  const local = (m, x, y, z) => { const c = Math.cos(m.th), s = Math.sin(m.th); return [m.position.x + x * c + z * s, m.position.y + y, m.position.z - x * s + z * c]; }; // x 車頭方向，z 車子右側
  const drag = (c, m, f) => [Math.cos(m.th) * c.v * f, 0, -Math.sin(m.th) * c.v * f]; // 粒子帶一部分車速，才會留在鏡頭裡
  const follow = (o, m) => { o.position.copy(m.position); o.rotation.set(0, m.th, m.rotation.z); };
  const bolt = (g, color, n) => { const l = new T3.BufferGeometry(); l.setAttribute('position', new T3.Float32BufferAttribute(new Float32Array(n * 6), 3)); const o = new T3.LineSegments(l, new T3.LineBasicMaterial({ color: lin(color), transparent: true, depthWrite: false, toneMapped: false })); o.frustumCulled = false; o.visible = false; g.add(o); return o; };

  const FX = {
    k7(g, col, v) { // 前面的路線亮出來
      const N = 14, d = Array.from({ length: N }, () => { const o = mesh(new T3.RingGeometry(0.09, 0.3, 3, 1).rotateX(-Math.PI / 2), mat(col, 0.9)); g.add(o); return o; });
      return (c, m, dt, on) => d.forEach((o, i) => { const T = v.race.T, run = calm.matches ? 0 : v.time * 4 % 1.3, s = c.s + 1.2 + i * 1.3 - run; o.visible = on && s < T.len && !S.loopAt(T, s); if (!o.visible) return; const p = S.pose(T, c.slot, s); o.position.set(p.x, p.h + 0.1, -p.y); o.rotation.set(0, p.th, p.pit || 0); o.material.opacity = 0.95 * (1 - i / N); });
    },
    k11(g, col) { // 切內線，身後留下鋸齒電光
      const r = new Ribbon(g, col, 60, { w: 0.07, y: 0.14, life: 1.1, alpha: 0.95 }), w = new Ribbon(g, '#ffffff', 60, { w: 0.025, y: 0.16, life: 0.9 }); let z = 0, at = 0, side = 1;
      return (c, m, dt, on, T, k) => { const want = on && k && !T.open ? -Math.sign(k) * 0.34 : 0; z += (want - z) * Math.min(1, dt * 10); const p = local(m, 0, 0, z); m.position.set(...p); if (on) { at += c.v * dt; if (at > 0.7) { at = 0; side = -side; const q = local(m, -0.5, 0, side * 0.2); r.q.length && Math.hypot(r.q[0][0] - q[0], r.q[0][2] - q[2]) > 6 && (r.q = [], w.q = []); r.add(...q, m.th); w.add(...q, m.th); } } r.tick(dt); w.tick(dt); };
    },
    k12(g, col) { // 切內線，全身帶電光
      const b = bolt(g, col, 18), b2 = bolt(g, '#ffffff', 18); let n = 0, z = 0;
      return (c, m, dt, on, T, k) => { z += ((on && k && !T.open ? -Math.sign(k) * 0.34 : 0) - z) * Math.min(1, dt * 10); m.position.set(...local(m, 0, 0, z)); b.visible = b2.visible = on; if (!on) return;  if (n++ % 4) return; for (const o of [b, b2]) { const P = o.geometry.attributes.position; let a = local(m, -0.6, 0.25, 0); for (let i = 0; i < 18; i++) { if (i % 6 === 0) a = local(m, -0.5, 0.2, (Math.random() - 0.5) * 0.7); const j = i % 6 + 1, e = local(m, -0.5 - j * 0.28, 0.1 + Math.random() * 0.5, (Math.random() - 0.5) * 1); P.setXYZ(i * 2, ...a); P.setXYZ(i * 2 + 1, ...e); a = e; } P.needsUpdate = true; } };
    },
    k13(g, col) { // 蛇形走位，咬到時前方咬合
      const r = new Ribbon(g, col, 70, { w: 0.17, y: 0.05, life: 1, alpha: 0.75 }), bone = new Ribbon(g, '#ffe9b0', 70, { w: 0.05, y: 0.07, life: 0.9, alpha: 0.8 }), jaw = [1, -1].map(s => { const b = new T3.Group(); for (let i = -1; i <= 1; i += 2) { const t = mesh(new T3.ConeGeometry(0.09, 0.42, 8), mat('#fff3d0', 0.95)); t.position.set(0.75, s * 0.3, i * 0.18); t.rotation.z = s > 0 ? Math.PI : 0; b.add(t); } g.add(b); return b; }); let z = 0, was = 0, bite = 9;
      return (c, m, dt, on, T, k) => { const a = calm.matches ? 0 : Math.sin(c.t * 9), want = on && !c.air ? k && !T.open ? -Math.sign(k) * 0.3 : a * (T.open ? 0.35 : 0.2) : 0; z += (want - z) * Math.min(1, dt * 14); m.position.set(...local(m, 0, 0, z)); if (on && !calm.matches) m.rotation.y -= Math.cos(c.t * 9) * 0.16; if (on) { const p = local(m, -0.5, 0, 0); r.add(...p, m.th); bone.add(...p, m.th); } r.tick(dt); bone.tick(dt); if (c.skN > was) bite = 0; was = c.skN; bite += dt; jaw.forEach((b, i) => { b.visible = bite < 0.45; follow(b, m); b.position.y += 0.2 + (i ? -1 : 1) * Math.max(0, 0.28 - bite * 1.6); }); };
    },
    k14(g, col) { // 往後打出三道氣環
      const w = [0, 1, 2].map(i => new Wave(g, i % 2 ? '#ffffff' : col, new T3.TorusGeometry(0.5, 0.06, 8, 36).rotateY(Math.PI / 2), { t: 0.9, from: 0.5, to: 2.6 })), puff = new Puffs(g, '#eaf3ff', 30, { life: 0.8, size: 0.5, grow: 2, alpha: 0.32, spread: 1.2 }); let was = false, at = 9, dir = [0, 0], n = 3;
      return (c, m, dt, on) => { if (on && !was) { at = 0; n = 0; dir = drag(c, m, 0.66); dir = [dir[0], dir[2]]; for (let i = 0; i < 22; i++) puff.emit(...local(m, -0.8, 0.3, 0), dir[0] * (0.9 + Math.random() * 0.3), 0, dir[1] * (0.9 + Math.random() * 0.3)); } was = on; at += dt; while (n < 3 && at >= n * 0.09) w[n++].fire(...local(m, -0.8, 0.35, 0), m.th); w.forEach(x => x.tick(dt, dir)); puff.tick(dt); };
    },
    k15(g, col) { // 泡泡外殼跟著地形改形狀
      const sh = mesh(new T3.SphereGeometry(1, 24, 16), mat(col, 0.22)), rim = mesh(new T3.SphereGeometry(1, 16, 10), mat('#dff8ff', 0.5)); rim.material.wireframe = true; g.add(sh, rim); const s = [0.8, 0.4, 0.5], drop = new Puffs(g, ['#dff8ff', col], 36, { life: 0.7, size: 0.16, grow: 0.4, rise: 1.5, fall: 5, alpha: 0.85 });
      return (c, m, dt, on, T, k) => { const want = c.air ? [0.85, 0.26, 1.15] : k ? [0.72, 0.3, 0.82] : [1.25, 0.36, 0.42]; s.forEach((x, i) => { s[i] += (want[i] - x) * Math.min(1, dt * 9); }); for (const o of [sh, rim]) { o.visible = on; follow(o, m); o.position.y += 0.22; o.scale.set(...s); } rim.material.opacity = 0.16; if (on) drop.rate(dt, 34, () => drop.emit(...local(m, -0.8, 0.25, (Math.random() - 0.5) * 0.8), ...drag(c, m, 0.75))); drop.tick(dt); };
    },
    k16(g, col) { // 一路留在地上的黑沙
      const r = new Ribbon(g, '#1a1424', 150, { w: 0.46, y: 0.045, life: 3.2, alpha: 0.95 }), e = new Ribbon(g, col, 150, { w: 0.07, y: 0.06, life: 3.2, alpha: 0.6 }), p = new Puffs(g, ['#2a2138', col, '#151020'], 60, { life: 0.9, size: 0.3, grow: 1.2, rise: 1, fall: 2, alpha: 0.75 });
      return (c, m, dt, on) => { if (on) { const q = local(m, -0.5, 0, 0); r.add(...q, m.th); e.add(...q, m.th); p.rate(dt, 60, () => p.emit(...local(m, -0.5, 0.12, (Math.random() - 0.5) * 0.7), ...drag(c, m, 0.6))); } r.tick(dt); e.tick(dt); p.tick(dt); };
    },
    k17(g, col) { // 兩側月牙
      const b = [-1, 1].flatMap(s => [0, 1].map(i => { const o = mesh(new T3.RingGeometry(0.62 + i * 0.16, 0.8 + i * 0.16, 30, 1, -0.9, 1.8).rotateX(-Math.PI / 2), mat(i ? '#ffffff' : col, 0.85)); o.userData = { s, i }; g.add(o); return o; }));
      return (c, m, dt, on) => { for (const o of b) { o.visible = on; if (!on) continue; const { s, i } = o.userData, f = calm.matches ? 0.5 : (c.t * 3 + i * 0.5) % 1; o.position.set(...local(m, 0.15 - f * 0.7, 0.16 + i * 0.08, s * (0.05 + f * 0.35))); o.rotation.set(0, m.th - s * Math.PI / 2, s * 0.25); o.scale.set(1, 1, 0.8); o.material.opacity = 0.9 * (1 - f * 0.8); } };
    },
    k3(g, col) { // 抬頭、往下砸、地面裂開
      const w = [new Wave(g, col, flatRing(0.8, 1), { t: 0.9, to: 9 }), new Wave(g, '#ffffff', flatRing(0.93, 1), { t: 0.6, to: 10 })], dirt = new Puffs(g, ['#c9b79a', '#8c7a62', col], 46, { life: 0.9, size: 0.3, grow: 1, rise: 3, fall: 7, spread: 3.2, alpha: 0.9 }), cr = bolt(g, '#1c1510', 24); let was = 0, crack = 9;
      return (c, m, dt, on) => { const t = c.sp.sk.dur - c.sk, at = c.sp.sk.slam.at; if (on && !c.skN) { const u = Math.min(1, t / at), a = u < 0.75 ? S.ease(u / 0.75) : 1 - (u - 0.75) / 0.25; m.rotation.z += a * 0.75; m.position.y += a * 0.34; } if (on && c.skN && !was) { crack = 0; const p = local(m, 0.4, 0, 0); w.forEach(x => x.fire(p[0], p[1] + 0.07, p[2])); for (let i = 0; i < 40; i++) dirt.emit(p[0], p[1] + 0.1, p[2]); const P = cr.geometry.attributes.position; for (let i = 0; i < 24; i++) { const a = Math.floor(i / 3) / 8 * 6.28 + (i % 3) * 0.16, r = (i % 3) * 0.9, y = p[1] + 0.06; P.setXYZ(i * 2, p[0] + Math.cos(a) * r, y, p[2] + Math.sin(a) * r); P.setXYZ(i * 2 + 1, p[0] + Math.cos(a + 0.16) * (r + 0.9), y, p[2] + Math.sin(a + 0.16) * (r + 0.9)); } P.needsUpdate = true; } was = on ? c.skN : 0; crack += dt; cr.visible = crack < 1.6; cr.material.opacity = 1 - crack / 1.6; w.forEach(x => x.tick(dt)); dirt.tick(dt); };
    },
    k18(g, col, v) { // 準星和牽引線
      const aim = new T3.Group(); aim.add(mesh(new T3.RingGeometry(0.62, 0.7, 36), mat(col, 0.95))); for (let i = 0; i < 4; i++) { const o = mesh(new T3.PlaneGeometry(0.3, 0.06).translate(0.78, 0, 0), mat(col, 0.95)); o.rotation.z = i * Math.PI / 2; aim.add(o); } const beam = mesh(new T3.CylinderGeometry(0.025, 0.025, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5), mat(col, 0.8)), core = mesh(new T3.CylinderGeometry(0.01, 0.01, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), mat('#ffffff', 0.95)); g.add(aim, beam, core);
      return (c, m, dt, on) => { const t = on && c.skK > 0 && v.models[c.skK - 1]; aim.visible = beam.visible = core.visible = !!t; if (!t) return; aim.position.copy(t.position); aim.position.y += 0.3; aim.quaternion.copy(v.cam.quaternion); if (!calm.matches) aim.rotateZ(c.t * 2.5); const a = new T3.Vector3(...local(m, 0.6, 0.25, 0)); for (const o of [beam, core]) { o.position.copy(a); o.lookAt(aim.position); o.scale.set(1, 1, a.distanceTo(aim.position)); } beam.material.opacity = 0.55 + (calm.matches ? 0 : Math.sin(c.t * 30) * 0.25); };
    },
    k19(g, col) { // 存越滿，電球越大
      const ball = mesh(new T3.SphereGeometry(1, 24, 16), mat(col, 0.26)), b = bolt(g, '#e8f6ff', 30), w = [new Wave(g, col, flatRing(0.85, 1), { t: 0.7, to: 6 }), new Wave(g, '#ffffff', flatRing(0.94, 1), { t: 0.5, to: 7 })]; g.add(ball); let was = false, n = 0;
      return (c, m, dt, on) => { const k = on ? c.skK || 0.35 : 0, R = 0.45 + k * 0.55; if (on && !was && c.skN) { was = true; w.forEach(x => x.fire(m.position.x, m.position.y + 0.08, m.position.z)); } if (!on) was = false; ball.visible = b.visible = on; w.forEach(x => x.tick(dt)); if (!on) return; follow(ball, m); ball.position.y += 0.25; ball.scale.set(R * 1.15, R * 0.75, R * 0.9); ball.material.opacity = 0.16 + 0.16 * k + (calm.matches ? 0 : Math.random() * 0.06); if (n++ % 3) return; const P = b.geometry.attributes.position, at = (a, e, r) => local(m, Math.cos(a) * Math.cos(e) * R * 1.15 * r, 0.25 + Math.sin(e) * R * 0.75 * r, Math.sin(a) * Math.cos(e) * R * 0.9 * r); let a = 0, e = 0, p; for (let i = 0; i < 30; i++) { if (i % 5 === 0) { a = Math.random() * 6.28; e = Math.random() * 1.4 - 0.4; p = at(a, e, 1); } a += (Math.random() - 0.3) * 0.5; e += (Math.random() - 0.5) * 0.6; const q = at(a, e, 0.95 + Math.random() * 0.25); P.setXYZ(i * 2, ...p); P.setXYZ(i * 2 + 1, ...q); p = q; } P.needsUpdate = true; };
    },
    k20(g, col, v, i) { // 半透明的影子搭檔靠過來合而為一
      const gh = new T3.Group(), copy = v.models[i].lod.far.clone(); copy.visible = true; const mt = new T3.MeshLambertMaterial({ color: lin(col), emissive: lin(col), emissiveIntensity: 0.35, transparent: true, opacity: 0.5, depthWrite: true }); copy.traverse(o => { if (o.isMesh) o.material = mt; o.castShadow = false; }); gh.add(copy); g.add(gh); const halo = mesh(flatRing(0.75, 0.95), mat(col, 0.8)), fl = new Wave(g, '#fff3c0', flatRing(0.8, 1), { t: 0.5, to: 4 }); g.add(halo); let joined = false;
      return (c, m, dt, on) => { const t = c.sp.sk.dur - c.sk, u = S.ease(Math.min(1, t / 0.9)); gh.visible = on && u < 1 || on && Math.sin(c.t * 18) > 0.2; if (on) { const p = local(m, -2.2 * (1 - u) + 0.02, 0.02, 1.5 * (1 - u) * Math.cos(u * 5)); gh.position.set(...p); gh.rotation.set(m.rotation.x, m.rotation.y, m.rotation.z, 'YZX'); gh.scale.setScalar(1 + (u >= 1 ? 0.06 : 0)); mt.opacity = u < 1 ? 0.6 : 0.2; if (u >= 1 && !joined) { joined = true; fl.fire(m.position.x, m.position.y + 0.1, m.position.z); } } else joined = false; halo.visible = on && u >= 1; halo.position.set(m.position.x, m.position.y + 0.05, m.position.z); halo.scale.setScalar(calm.matches ? 1 : 1 + Math.sin(c.t * 10) * 0.1); fl.tick(dt); };
    },
    k21(g, col) { // 捲著一團沙跑
      const p = new Puffs(g, [col, '#d8b06a', '#f0d9a8', '#a87c3c'], 110, { life: 1, size: 0.55, grow: 2.2, rise: 1.1, alpha: 0.4, spread: 0.9 }), r = [0, 1].map(i => { const o = mesh(new T3.TorusGeometry(0.6 + i * 0.25, 0.03, 6, 40, Math.PI * 1.4).rotateX(Math.PI / 2), mat(i ? '#f0d9a8' : col, 0.75)); g.add(o); return o; });
      return (c, m, dt, on) => { if (on) p.rate(dt, 85, () => p.emit(...local(m, -0.6 + Math.random() * 0.7, 0.12, (Math.random() - 0.5) * 1.3), ...drag(c, m, 0.82))); p.tick(dt); r.forEach((o, i) => { o.visible = on; o.position.set(m.position.x, m.position.y + 0.14 + i * 0.22, m.position.z); if (!calm.matches) o.rotation.y += dt * (i ? -11 : 13); }); };
    }
  };
  Object.assign(FX, {
    grip(g, col) { // 四輪壓出兩道亮痕，車頂往下壓的箭頭
      const r = [-0.38, 0.38].map(z => [z, new Ribbon(g, col, 60, { w: 0.06, y: 0.05, life: 0.9, alpha: 0.9 })]), d = [0, 1, 2].map(() => { const o = mesh(new T3.ConeGeometry(0.16, 0.2, 4).rotateX(Math.PI), mat(col, 0.8)); g.add(o); return o; });
      return (c, m, dt, on) => { for (const [z, x] of r) { if (on) { const p = local(m, -0.4, 0, z); x.add(p[0], p[1] + 0.05, p[2], m.th); } x.tick(dt); } d.forEach((o, i) => { o.visible = on; if (!on) return; const u = calm.matches ? 0.5 : (c.t * 2.5 + i / 3) % 1; o.position.set(...local(m, (i - 1) * 0.36, 1.05 - u * 0.55, 0)); o.material.opacity = 0.85 * Math.sin(Math.PI * u); }); };
    },
    cannon(g, col) { // 往前打出三道氣環，車身往後一頓
      const w = [0, 1, 2].map(i => new Wave(g, i % 2 ? '#ffffff' : col, new T3.TorusGeometry(0.42, 0.07, 8, 36).rotateY(Math.PI / 2), { t: 0.75, from: 0.5, to: 2.4 })), puff = new Puffs(g, '#eaf3ff', 26, { life: 0.6, size: 0.45, grow: 2, alpha: 0.35, spread: 1 }); let was = false, at = 9, n = 3, dir = [0, 0];
      return (c, m, dt, on) => { if (on && !was) { at = 0; n = 0; dir = [Math.cos(m.th) * (c.v + 13), -Math.sin(m.th) * (c.v + 13)]; for (let i = 0; i < 18; i++) puff.emit(...local(m, 0.8, 0.3, 0), dir[0] * (0.7 + Math.random() * 0.3), 0, dir[1] * (0.7 + Math.random() * 0.3)); } was = on; at += dt; while (n < 3 && at >= n * 0.08) w[n++].fire(...local(m, 0.9, 0.35, 0), m.th); w.forEach(x => x.tick(dt, dir)); puff.tick(dt); if (at < 0.35 && !calm.matches) m.rotation.z += 0.22 * Math.sin(Math.PI * at / 0.35); };
    },
    wake(g, col, v) { // 前車到自己之間的尾流，兩側翻起浪花
      const r = [-1, 1].map(s => [s, new Ribbon(g, col, 50, { w: 0.14, y: 0.1, life: 0.7, alpha: 0.75 })]), puff = new Puffs(g, ['#dff3ff', col], 36, { life: 0.5, size: 0.22, grow: 1.6, rise: 1.4, fall: 4, alpha: 0.6, spread: 0.5 }), P = Array.from({ length: 8 }, () => { const o = mesh(new T3.TorusGeometry(0.3, 0.025, 6, 24).rotateY(Math.PI / 2), mat(col, 0.7)); g.add(o); return o; });
      return (c, m, dt, on) => { const t = on && c.skK > 0 && v.models[c.skK - 1]; P.forEach((o, i) => { o.visible = !!t; if (!t) return; const u = (i / P.length + (calm.matches ? 0 : 1 - c.t * 1.8 % 1)) % 1; o.position.lerpVectors(m.position, t.position, u); o.position.y += 0.3; o.rotation.y = m.th; o.scale.setScalar(0.6 + u); o.material.opacity = 0.7 * Math.sin(Math.PI * u); }); for (const [s, x] of r) { if (on) { const p = local(m, -0.3, 0, s * 0.5); x.add(p[0], p[1] + 0.1, p[2], m.th); } x.tick(dt); } if (on) puff.rate(dt, 40, () => { const s = Math.random() < 0.5 ? -1 : 1; puff.emit(...local(m, 0.45, 0.1, s * 0.45), ...drag(c, m, 0.7)); }); puff.tick(dt); };
    },
  });
  // 被干擾的車：頭上轉著灰圈
  function dizzy(g) { const o = mesh(new T3.TorusGeometry(0.42, 0.04, 6, 30, Math.PI * 1.5).rotateX(Math.PI / 2), mat('#dfe6f2', 0.9)), p = mesh(new T3.TorusGeometry(0.26, 0.03, 6, 24, Math.PI * 1.4).rotateX(Math.PI / 2), mat('#8d97aa', 0.9)); g.add(o, p); return (c, m, dt) => { const on = c.slow > 0 && !(c.wait > 0) && m.visible; o.visible = p.visible = on; if (!on) return; o.position.set(m.position.x, m.position.y + 0.72, m.position.z); p.position.set(m.position.x, m.position.y + 0.82, m.position.z); if (!calm.matches) { o.rotation.y += dt * 7; p.rotation.y -= dt * 9; } }; }
  window.SKILLFX = class {
    constructor(v) { this.v = v; this.g = new T3.Group(); v.stage.scene.add(this.g); this.set = []; v.race.entrants.forEach((e, i) => this.swap(i)); this.tickAll(0); }
    swap(i) { const v = this.v, e = v.race.entrants[i], old = this.set[i]; if (old) for (const o of old.own) { this.g.remove(o); v.free(o); } const had = new Set(this.g.children); this.set[i] = (() => { const id = e.spec.sk && e.spec.sk.fx || e.spec.sk && Object.keys(S.SKILLS).find(k => S.SKILLS[k].note === e.spec.sk.note), make = FX[id], g = new T3.Group(); this.g.add(g); return { run: make && make(g, e.spec.sk.color, v, i), dizzy: dizzy(this.g) }; })(); this.set[i].own = this.g.children.filter(o => !had.has(o)); }
    tickAll(dt) { const r = this.v.race; r.cars.forEach((c, i) => this.tick(i, c, dt)); }
    tick(i, c, dt) { const v = this.v, m = v.models[i], s = this.set[i]; const on = S.MAIN(c) && !(c.wait > 0) && m.visible; s.idle = on ? 0 : (s.idle || 0) + dt; if (s.run && s.idle < 5) { /* 尾跡最久留 3 秒多，之後就不用算 */ m.th = m.rotation.y; const T = v.race.T; s.run(c, m, dt, on, T, S.loopAt(T, c.s) ? 0 : T.k[S.locate(T, c.s)[0]]); } s.dizzy(c, m, dt); }
  };
})();
