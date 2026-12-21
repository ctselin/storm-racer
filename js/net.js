/* 好友連線：房主為中心的星形連線。
   傳輸層可替換：peer = WebRTC（PeerJS），local = 同一台電腦的兩個分頁，測試用。 */
(function () {
  const PREFIX = 'bf4x-', PEER_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js';
  const wait = (p, ms, msg) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error(msg)), ms))]);
  const load = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('連線元件載入失敗，檢查一下網路')); document.head.append(s); });

  class PeerLink {
    constructor() { this.conns = new Map(); this.onmsg = this.onleave = () => {}; addEventListener('pagehide', this.hide = () => { for (const c of this.conns.values()) try { c.send({ t: 'bye' }); } catch (e) { /* 已經斷了 */ } if (this.peer) this.peer.destroy(); }); /* 關分頁馬上通知對方，不用等逾時 */ }
    open(id) {
      return load(PEER_SRC).then(() => wait(new Promise((ok, no) => {
        const p = this.peer = id ? new Peer(id, { debug: 0 }) : new Peer({ debug: 0 });
        p.on('open', me => { this.id = me; ok(); }); p.on('error', e => { if (this.failJoin) this.failJoin(e); no(e); });
        p.on('disconnected', () => { if (!p.destroyed) try { p.reconnect(); } catch (e) { /* 已關閉 */ } });
      }), 15000, '連不上配對伺服器，等一下再試'));
    }
    wire(c) {
      const gone = () => { if (this.conns.get(c.peer) === c) { this.conns.delete(c.peer); this.onleave(c.peer); } };
      c.on('data', m => { if (this.conns.get(c.peer) !== c) return; /* 離開的人不能再說話 */ if (m && m.t === 'bye') { gone(); c.close(); } else this.onmsg(c.peer, m); }); c.on('close', gone); c.on('error', gone);
      const pc = c.peerConnection; if (pc) pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed') gone(); });
    }
    async host(code) { await this.open(PREFIX + code); this.peer.on('connection', c => c.on('open', () => { if (this.conns.size >= 8) return c.close(); this.conns.set(c.peer, c); this.wire(c); })); }
    async join(code) {
      await this.open(); this.hostId = PREFIX + code;
      await wait(new Promise((ok, no) => {
        this.failJoin = e => no(e.type === 'peer-unavailable' ? new Error('找不到這個房間，確認一下房號') : new Error('連線失敗，再試一次'));
        const c = this.peer.connect(this.hostId, { reliable: true }); c.on('open', () => { this.conns.set(c.peer, c); this.wire(c); ok(); }); c.on('error', this.failJoin);
      }), 15000, '連不到房主。可能是其中一方的網路擋住直接連線，換手機熱點試試'); this.failJoin = null;
    }
    send(to, m) { for (const [id, c] of this.conns) if ((!to || to === id) && c.open) c.send(m); }
    kick(id) { const c = this.conns.get(id); if (c) setTimeout(() => c.close(), 300); }
    close() { const p = this.peer; removeEventListener('pagehide', this.hide); this.onleave = this.onmsg = () => {}; setTimeout(() => { if (p) p.destroy(); }, 250); }
  }
  class LocalLink {
    constructor() { this.onmsg = this.onleave = () => {}; this.id = 'L' + Math.random().toString(36).slice(2, 9); this.peers = new Map(); }
    start(code) {
      this.ch = new BroadcastChannel(PREFIX + code);
      this.ch.onmessage = ({ data: d }) => {
        if (d.from === this.id || (d.to && d.to !== this.id)) return;
        if (d.sys === 'find') { if (this.isHost) { this.peers.set(d.from, 1); this.ch.postMessage({ from: this.id, to: d.from, sys: 'here' }); } }
        else if (d.sys === 'here') { this.hostId = d.from; this.peers.set(d.from, 1); if (this.found) this.found(); }
        else if (d.sys === 'bye') { if (this.peers.delete(d.from)) this.onleave(d.from); }
        else if (this.peers.has(d.from)) this.onmsg(d.from, d.m);
      };
      addEventListener('pagehide', () => this.close());
    }
    async host(code) { this.isHost = true; this.start(code); }
    async join(code) { this.start(code); await wait(new Promise(ok => { this.found = ok; this.ch.postMessage({ from: this.id, sys: 'find' }); }), 2500, '找不到這個房間，確認一下房號'); }
    send(to, m) { if (!this.ch) return; for (const id of this.peers.keys()) if (!to || to === id) this.ch.postMessage({ from: this.id, to: id, m }); }
    kick(id) { this.peers.delete(id); }
    close() { if (this.ch) { this.ch.postMessage({ from: this.id, sys: 'bye' }); this.ch.close(); this.ch = null; } }
  }

  // 零件免費的房間不能用特別零件：換成外形一樣的一般零件
  const fair = (car, mode) => { const c = STORE.cleanCar(car); if (mode !== 'own') for (const k in c.build) { const p = SIM.find(k, c.build[k]); if (p && p.star) c.build[k] = SIM.lookId(k, c.build[k]); } return c; };
  const small = (m, n) => { try { return JSON.stringify(m).length <= n; } catch (e) { return false; } };
  const cleanName = s => String(s == null ? '' : s).replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 8) || '玩家';
  // 抽種子用的 SHA-256。瀏覽器內建的要等、而且有些網址不能用，這裡資料很短，自己算就好
  const K = [], H0 = []; for (let n = 2; K.length < 64; n++) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) { const f = x => Math.floor((x - Math.floor(x)) * 4294967296); if (H0.length < 8) H0.push(f(Math.sqrt(n))); K.push(f(Math.cbrt(n))); } }
  function sha(s) {
    const b = [...s].map(c => c.charCodeAt(0) & 255), bits = b.length * 8; b.push(128); while (b.length % 64 !== 56) b.push(0); for (let i = 7; i >= 0; i--) b.push(i > 3 ? 0 : bits >>> i * 8 & 255);
    const h = H0.slice(), R = (x, n) => x >>> n | x << 32 - n; for (let o = 0; o < b.length; o += 64) {
      const w = []; for (let i = 0; i < 64; i++) w[i] = i < 16 ? b[o + i * 4] << 24 | b[o + i * 4 + 1] << 16 | b[o + i * 4 + 2] << 8 | b[o + i * 4 + 3] : (R(w[i - 2], 17) ^ R(w[i - 2], 19) ^ w[i - 2] >>> 10) + w[i - 7] + (R(w[i - 15], 7) ^ R(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 16] | 0;
      let [a, c, d, e, f, g, i2, j] = h; for (let i = 0; i < 64; i++) { const x = j + (R(f, 6) ^ R(f, 11) ^ R(f, 25)) + (f & g ^ ~f & i2) + K[i] + w[i] | 0, y = (R(a, 2) ^ R(a, 13) ^ R(a, 22)) + (a & c ^ a & d ^ c & d) | 0; j = i2; i2 = g; g = f; f = e + x | 0; e = d; d = c; c = a; a = x + y | 0; }
      [a, c, d, e, f, g, i2, j].forEach((x, i) => { h[i] = h[i] + x | 0; });
    } return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  const salt = () => { try { return [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return Array.from({ length: 12 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0')).join(''); } };
  const HEX = /^[0-9a-f]{24}$/, seedOf = (nonce, salts) => parseInt(sha(nonce + '|' + Object.keys(salts).sort().map(k => k + '=' + salts[k]).join('|')).slice(0, 7), 16);
  const BOTS = ['電腦阿寶', '電腦小葉'];
  /* 事件：onroom(room)、onstart(info)、onsnap(from, snap)、ongone(id)、onresult(r)、onclose(原因) */
  const VER = 22, OLD = '兩邊的遊戲版本不同，都重新整理網頁再試一次'; // 賽道或物理有改就加一，避免兩邊算出不同結果
  const matchId = (room, start) => JSON.stringify([room.code, room.race, room.track, start.at, start.seed]);
  const cleanTeam = (t, car, mode) => [0, 1, 2].map(i => fair(Array.isArray(t) && t[i] || car, mode)), isRelay = id => SIM.RELAYS.some(t => t.id === id);
  // 接力的電腦隊伍：零件免費時派強的兩隊，用自己的車時派弱的兩隊
  const squadOf = (n, open) => (open ? [2, 1] : [1, 0])[n % 2], squadCars = k => { const q = SIM.SQUADS[k]; return q.cars.map(x => STORE.cleanCar({ build: SIM.partIds(x.b), paint: { color: q.color, stripe: q.stripe, accent: '#ffd400' } })); };
  class Room {
    constructor(link) { this.link = link; this.offset = 0; this.cb = {}; this.flow = new Map(); link.onmsg = (f, m) => { try { this.msg(f, m); } catch (e) { console.warn('略過一則看不懂的訊息', e); } }; link.onleave = id => this.gone(id); }
    static async host(link, name, car, team) {
      let code, err; for (let i = 0; i < 5; i++) { code = String(1000 + Math.floor(Math.random() * 9000)); try { await link.host(code); err = null; break; } catch (e) { err = e; if (e.type !== 'unavailable-id') break; } }
      if (err) throw new Error(err.type ? '開房失敗，等一下再試' : err.message);
      const r = new Room(link); r.isHost = true; r.me = link.id;
      r.room = { ver: VER, code, track: 'shop', mode: 'open', phase: 'lobby', race: 0, champ: null, players: [{ id: r.me, name: cleanName(name), car: fair(car), team: cleanTeam(team, car), ready: true, wins: 0, bot: false }] }; return r;
    }
    static async join(link, code, name, car, team) {
      await link.join(code); const r = new Room(link); r.me = link.id; r.host = link.hostId;
      const first = wait(new Promise((ok, no) => { r.first = ok; r.refuse = no; }), 8000, '房主沒有回應');
      link.send(r.host, { t: 'hello', ver: VER, name: cleanName(name), car, team }); await first; for (let i = 0; i < 6; i++) setTimeout(() => link.send(r.host, { t: 'ping', at: Date.now() }), i * 250); return r;
    }
    get self() { return this.room.players.find(p => p.id === this.me); }
    now() { return Date.now() + this.offset; } // 房主時鐘
    push() { if (!this.isHost) return; this.link.send(null, { t: 'room', room: this.room }); this.fire('onroom', this.room); }
    fire(n, ...a) { if (this.cb[n]) this.cb[n](...a); }
    // 每個人一秒平均 40 則，改車和準備一秒 3 次。超過的丟掉；一直灌的人請出去
    calm(from, t) {
      const now = Date.now(), f = this.flow.get(from) || { n: 120, c: 8, at: now, drop: 0 }, s = (now - f.at) / 1000; this.flow.set(from, f); f.at = now; f.n = Math.min(120, f.n + s * 40); f.c = Math.min(8, f.c + s * 3); f.drop = Math.max(0, f.drop - s * 20);
      const slow = t !== 'snap' && t !== 'ping'; if (--f.n >= 0 && (!slow || --f.c >= 0)) return true; if (++f.drop > 600) { f.drop = 0; this.link.kick(from); this.gone(from); } return false;
    }
    msg(from, m) {
      if (!m || typeof m !== 'object') return;
      if (this.isHost) {
        if (!this.calm(from, m.t)) return; const p = this.room.players.find(x => x.id === from), R = this.room;
        if (m.t === 'ping') { const f = this.flow.get(from); const was = f.pongAt || f.at; f.pongAt = f.at; f.pong = Math.min(12, (f.pong == null ? 12 : f.pong) + (f.at - was) / 500); if (p && f.pong >= 1) { f.pong--; this.link.send(from, { t: 'pong', at: +m.at || 0, host: Date.now() }); } return; } // 只回房裡的人，每秒最多兩次
        if (m.t === 'salt') { const d = this.deal; if (p && d && d.wait.has(from) && HEX.test(m.v)) { d.wait.delete(from); d.salts[from] = m.v; if (!d.wait.size) d.go(); } return; }
        if (m.t === 'hello' && !p) {
          if (m.ver !== VER) { this.link.send(from, { t: 'no', why: OLD }); return this.link.kick(from); }
          const bot = R.players.findIndex(x => x.bot);
          if (R.phase !== 'lobby' || (R.players.length >= 3 && bot < 0)) { this.link.send(from, { t: 'no', why: R.phase !== 'lobby' ? '這個房間正在比賽，等他們跑完再進來' : '房間滿了，一場最多 3 人' }); return this.link.kick(from); }
          if (R.players.length >= 3) R.players.splice(bot, 1);
          R.players.push({ id: from, name: cleanName(m.name), car: fair(m.car, R.mode), team: cleanTeam(m.team, m.car, R.mode), ready: false, wins: 0, bot: false }); return this.push();
        }
        if (!p) return;
        if (m.t === 'car') { // 提早離開比賽的人也能先改車；比賽用的是開跑時的車，不受影響
           p.car = fair(m.car, R.mode); p.team = cleanTeam(m.team, m.car, R.mode); p.ready = false; this.push(); }
        if (m.t === 'ready' && R.phase === 'lobby') { p.ready = !!m.v; this.push(); }
        if (m.t === 'snap' && R.phase === 'race' && small(m.a, 6000)) { if (!this.link.fans) for (const q of R.players) if (q.id !== from && q.id !== this.me && !q.bot) this.link.send(q.id, { t: 'snap', from, a: m.a }); this.fire('onsnap', from, m.a); }
      } else if (from === this.host) {
        if (m.t === 'pong') { const rtt = Date.now() - m.at; if (this.rtt == null || rtt < this.rtt) { this.rtt = rtt; this.offset = m.host + rtt / 2 - Date.now(); } }
        if (m.t === 'no') { const why = String(m.why).slice(0, 60); this.refuse && this.refuse(new Error(why)); this.leave(); }
        if (m.t === 'room') { if (!m.room || m.room.ver !== VER) { this.refuse && this.refuse(new Error(OLD)); return this.leave(); } const r = this.read(m.room); if (!r) return; this.room = r; if (this.first) { this.first(); this.first = null; } this.fire('onroom', r); }
        if (m.t === 'deal' && this.room && this.room.phase === 'race' && typeof m.h === 'string' && !(this.dealt && this.dealt.race === this.room.race)) { this.dealt = { race: this.room.race, h: m.h, v: salt() }; this.link.send(this.host, { t: 'salt', v: this.dealt.v }); }
        if (m.t === 'start' && this.room && this.room.phase === 'race' && this.began !== this.room.race) { // 一場只能開跑一次，時間要合理；車道照場次輪流，不聽房主指定
          // 背景分頁可能已錯過綠燈。仍在 240 秒賽程內就沿用原時鐘，不能重設倒數。
          const delay = this.now() - m.at;
          if (!Number.isFinite(m.at) || delay > 240000 || delay <= -15000) return this.fire('onclose', '開跑時間無法同步，請重新加入房間');
          this.began = this.room.race; this.match = matchId(this.room, m); this.fire('onstart', { at: m.at, ...this.drawn(m), slots: this.room.players.map((p, i) => (i + this.room.race - 1) % 3) }); }
        if (m.t === 'snap') this.fire('onsnap', m.from, m.a);
        if (m.t === 'result' && this.match && m.match === this.match && Array.isArray(m.r) && m.r.length <= 6) {
          const finals = Array.isArray(m.finals) && m.finals.length <= 6 ? m.finals.filter(x => x && small(x.a, 6000)) : [];
          this.fire('onresult', m.r, finals);
        }
      }
    }
    read(r) { // 房主傳來的房間也要檢查
      if (!r || !Array.isArray(r.players) || !SIM.openTrack(r.track)) return null;
      const mode = r.mode === 'own' ? 'own' : 'open', race = Math.max(0, r.race | 0), wins = p => Math.max(0, Math.min(2, race, p.wins | 0)), champ = r.champ && r.players.some(p => p && p.id === r.champ && wins(p) >= 2) ? String(r.champ) : null;
      return { code: String(r.code).slice(0, 4), track: r.track, mode, phase: r.phase === 'race' ? 'race' : 'lobby', race, champ, players: r.players.slice(0, 3).map(p => ({ id: String(p.id), name: cleanName(p.name), car: fair(p.car, mode), team: cleanTeam(p.team, p.car, mode), ready: !!p.ready, wins: wins(p), bot: !!p.bot })) };
    }
    /* 種子不能由房主一個人挑：房主先公布自己亂數的雜湊，每位客人再各出一個亂數，合起來才是種子。
       對不上就照房主給的跑（大家要一樣），但是標出來 */
    drawn(m) {
      const d = this.dealt, s = m.salts, good = !!d && d.race === this.room.race && HEX.test(m.nonce) && sha(m.nonce) === d.h && !!s && typeof s === 'object' && Object.keys(s).length < 4 && Object.values(s).every(x => HEX.test(x)) && s[this.me] === d.v;
      const seed = good ? seedOf(m.nonce, s) : m.seed >>> 0; return { seed, fixed: !good || seed !== m.seed };
    }
    gone(id) {
      if (!this.isHost) { if (id === this.host) { if (this.refuse) this.refuse(new Error('房主離開了，房間已關閉')); this.fire('onclose', '房主離開了，房間已關閉'); } return; } this.flow.delete(id);
      const n = this.room.players.length; this.room.players = this.room.players.filter(p => p.id !== id); if (this.room.players.length === n) return;
      this.fire('ongone', id); this.push(); const d = this.deal; if (d && d.wait.delete(id) && !d.wait.size) d.go();
    }
    setCar(car, team) { if (this.isHost) { this.self.car = fair(car, this.room.mode); this.self.team = cleanTeam(team, car, this.room.mode); this.push(); } else this.link.send(this.host, { t: 'car', car, team }); }
    setReady(v) { if (!this.isHost) this.link.send(this.host, { t: 'ready', v }); }
    set(k, v) { if (!this.isHost || this.room.phase !== 'lobby') return; this.room[k] = v; if (k === 'mode') { this.tuneBots(); for (const p of this.room.players) if (!p.bot) { p.car = fair(p.car, v); p.team = cleanTeam(p.team, p.car, v); } } if (k === 'mode') this.room.players.forEach(p => { if (p.id !== this.me && !p.bot) p.ready = false; }); this.push(); }
    setTrack(id) { if (!this.isHost || this.room.phase !== 'lobby' || !SIM.openTrack(id)) return; this.room.track = id; this.tuneBots(); this.push(); }
    addBot() {
      const R = this.room; if (!this.isHost || R.players.length >= 3) return; const name = BOTS.find(n => !R.players.some(p => p.name === n));
      R.players.push({ id: 'bot' + Math.random().toString(36).slice(2, 7), name, car: null, ready: true, wins: 0, bot: true }); this.tuneBots(); this.push();
    }
    removeBot(id) { if (!this.isHost) return; this.room.players = this.room.players.filter(p => !(p.bot && p.id === id)); this.push(); }
    tuneBots() { let n = 0; for (const p of this.room.players) if (p.bot) { if (isRelay(this.room.track)) { p.team = squadCars(squadOf(n++, this.room.mode === 'open')); p.car = p.team[0]; continue; } const r = SIM.botFor(this.room.track, n++, this.room.mode === 'open'); p.car = STORE.cleanCar({ build: r.build, paint: { color: r.color, stripe: r.stripe, accent: '#ffd400' } }); } }
    canStart() { return this.isHost && this.room.phase === 'lobby' && this.room.players.length > 1 && this.room.players.every(p => p.ready); }
    start() {
      if (!this.canStart()) return; const R = this.room; this.tuneBots(); if (R.champ) { R.champ = null; R.race = 0; R.players.forEach(p => { p.wins = 0; }); }
      R.phase = 'race'; R.race++; this.push();
      const nonce = salt(), d = this.deal = { salts: {}, wait: new Set(R.players.filter(p => !p.bot && p.id !== this.me).map(p => p.id)), go: () => {
        if (this.deal !== d) return; this.deal = null; clearTimeout(d.timer); if (R.phase !== 'race') return;
        const m = { t: 'start', at: Date.now() + 5200, nonce, salts: d.salts, seed: seedOf(nonce, d.salts), slots: R.players.map((p, i) => (i + R.race - 1) % 3) }; this.match = matchId(R, m); this.link.send(null, m); this.fire('onstart', m);
      } };
      if (!d.wait.size) return d.go(); this.link.send(null, { t: 'deal', h: sha(nonce) }); d.timer = setTimeout(d.go, 3000); // 有人沒回就不等他
    }
    snap(a) { if (this.isHost) this.link.send(null, { t: 'snap', from: this.me, a }); else this.link.send(this.host, { t: 'snap', a }); }
    finish(results, finals) { // 房主宣布名次；先贏兩場的人是總冠軍
      if (!this.isHost || this.room.phase !== 'race') return; const w = this.room.players.find(p => p.id === results[0].id);
      if (w && !results[0].dnf) { w.wins++; if (w.wins >= 2) this.room.champ = w.id; }
      this.room.phase = 'lobby'; this.room.players.forEach(p => { p.ready = p.bot || p.id === this.me; }); this.push(); this.link.send(null, { t: 'result', match: this.match, r: results, finals }); this.fire('onresult', results);
    }
    leave() { this.cb = {}; if (this.deal) clearTimeout(this.deal.timer); this.deal = null; this.link.close(); }
  }
  window.NET = { Room, sha, cleanName, isRelay, squadOf, squadCars, link: kind => kind === 'local' ? new LocalLink() : new PeerLink() };
})();
