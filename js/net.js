/* 好友連線：房主為中心的星形連線。
   傳輸層可替換：peer = WebRTC（PeerJS），local = 同一台電腦的兩個分頁，測試用。 */
(function () {
  const PREFIX = 'bf4x-', PEER_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js';
  const wait = (p, ms, msg) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error(msg)), ms))]);
  const load = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('連線元件載入失敗，檢查一下網路')); document.head.append(s); });

  class PeerLink {
    constructor() { this.conns = new Map(); this.onmsg = this.onleave = () => {}; }
    open(id) {
      return load(PEER_SRC).then(() => wait(new Promise((ok, no) => {
        const p = this.peer = id ? new Peer(id, { debug: 0 }) : new Peer({ debug: 0 });
        p.on('open', me => { this.id = me; ok(); }); p.on('error', e => { if (this.failJoin) this.failJoin(e); no(e); });
        p.on('disconnected', () => { if (!p.destroyed) try { p.reconnect(); } catch (e) { /* 已關閉 */ } });
      }), 15000, '連不上配對伺服器，等一下再試'));
    }
    wire(c) {
      c.on('data', m => this.onmsg(c.peer, m));
      const gone = () => { if (this.conns.get(c.peer) === c) { this.conns.delete(c.peer); this.onleave(c.peer); } }; c.on('close', gone); c.on('error', gone);
      const pc = c.peerConnection; if (pc) pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed') gone(); });
    }
    async host(code) { await this.open(PREFIX + code); this.peer.on('connection', c => c.on('open', () => { this.conns.set(c.peer, c); this.wire(c); })); }
    async join(code) {
      await this.open(); this.hostId = PREFIX + code;
      await wait(new Promise((ok, no) => {
        this.failJoin = e => no(e.type === 'peer-unavailable' ? new Error('找不到這個房間，確認一下房號') : new Error('連線失敗，再試一次'));
        const c = this.peer.connect(this.hostId, { reliable: true }); c.on('open', () => { this.conns.set(c.peer, c); this.wire(c); ok(); }); c.on('error', this.failJoin);
      }), 15000, '連不到房主。可能是其中一方的網路擋住直接連線，換手機熱點試試'); this.failJoin = null;
    }
    send(to, m) { for (const [id, c] of this.conns) if ((!to || to === id) && c.open) c.send(m); }
    kick(id) { const c = this.conns.get(id); if (c) setTimeout(() => c.close(), 300); }
    close() { const p = this.peer; this.onleave = this.onmsg = () => {}; setTimeout(() => { if (p) p.destroy(); }, 250); }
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

  const cleanName = s => String(s == null ? '' : s).replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 8) || '玩家';
  const BOTS = ['電腦阿寶', '電腦小葉'];
  /* 事件：onroom(room)、onstart(info)、onsnap(from, snap)、ongone(id)、onresult(r)、onclose(原因) */
  const VER = 18, OLD = '兩邊的遊戲版本不同，都重新整理網頁再試一次'; // 賽道或物理有改就加一，避免兩邊算出不同結果
  const cleanTeam = (t, car) => [0, 1, 2].map(i => STORE.cleanCar(Array.isArray(t) && t[i] || car)), isRelay = id => SIM.RELAYS.some(t => t.id === id);
  // 接力的電腦隊伍：零件免費時派強的兩隊，用自己的車時派弱的兩隊
  const squadOf = (n, open) => (open ? [2, 1] : [1, 0])[n % 2], squadCars = k => { const q = SIM.SQUADS[k]; return q.cars.map(x => STORE.cleanCar({ build: SIM.partIds(x.b), paint: { color: q.color, stripe: q.stripe, accent: '#ffd400' } })); };
  class Room {
    constructor(link) { this.link = link; this.offset = 0; this.cb = {}; link.onmsg = (f, m) => { try { this.msg(f, m); } catch (e) { console.warn('略過一則看不懂的訊息', e); } }; link.onleave = id => this.gone(id); }
    static async host(link, name, car, team) {
      let code, err; for (let i = 0; i < 5; i++) { code = String(1000 + Math.floor(Math.random() * 9000)); try { await link.host(code); err = null; break; } catch (e) { err = e; if (e.type !== 'unavailable-id') break; } }
      if (err) throw new Error(err.type ? '開房失敗，等一下再試' : err.message);
      const r = new Room(link); r.isHost = true; r.me = link.id;
      r.room = { ver: VER, code, track: 'shop', mode: 'open', phase: 'lobby', race: 0, champ: null, players: [{ id: r.me, name: cleanName(name), car: STORE.cleanCar(car), team: cleanTeam(team, car), ready: true, wins: 0, bot: false }] }; return r;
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
    msg(from, m) {
      if (!m || typeof m !== 'object') return;
      if (this.isHost) {
        const p = this.room.players.find(x => x.id === from), R = this.room;
        if (m.t === 'ping') return this.link.send(from, { t: 'pong', at: m.at, host: Date.now() });
        if (m.t === 'hello' && !p) {
          if (m.ver !== VER) { this.link.send(from, { t: 'no', why: OLD }); return this.link.kick(from); }
          const bot = R.players.findIndex(x => x.bot);
          if (R.phase !== 'lobby' || (R.players.length >= 3 && bot < 0)) { this.link.send(from, { t: 'no', why: R.phase !== 'lobby' ? '這個房間正在比賽，等他們跑完再進來' : '房間滿了，一場最多 3 人' }); return this.link.kick(from); }
          if (R.players.length >= 3) R.players.splice(bot, 1);
          R.players.push({ id: from, name: cleanName(m.name), car: STORE.cleanCar(m.car), team: cleanTeam(m.team, m.car), ready: false, wins: 0, bot: false }); return this.push();
        }
        if (!p) return;
        if (m.t === 'car' && R.phase === 'lobby') { p.car = STORE.cleanCar(m.car); p.team = cleanTeam(m.team, m.car); p.ready = false; this.push(); }
        if (m.t === 'ready' && R.phase === 'lobby') { p.ready = !!m.v; this.push(); }
        if (m.t === 'snap') { for (const q of R.players) if (q.id !== from && q.id !== this.me && !q.bot) this.link.send(q.id, { t: 'snap', from, a: m.a }); this.fire('onsnap', from, m.a); }
      } else if (from === this.host) {
        if (m.t === 'pong') { const rtt = Date.now() - m.at; if (this.rtt == null || rtt < this.rtt) { this.rtt = rtt; this.offset = m.host + rtt / 2 - Date.now(); } }
        if (m.t === 'no') { const why = String(m.why).slice(0, 60); this.refuse && this.refuse(new Error(why)); this.leave(); }
        if (m.t === 'room') { if (!m.room || m.room.ver !== VER) { this.refuse && this.refuse(new Error(OLD)); return this.leave(); } const r = this.read(m.room); if (!r) return; this.room = r; if (this.first) { this.first(); this.first = null; } this.fire('onroom', r); }
        if (m.t === 'start' && this.room) this.fire('onstart', { at: +m.at, seed: m.seed >>> 0, slots: m.slots });
        if (m.t === 'snap') this.fire('onsnap', m.from, m.a);
        if (m.t === 'result' && Array.isArray(m.r)) this.fire('onresult', m.r);
      }
    }
    read(r) { // 房主傳來的房間也要檢查
      if (!r || !Array.isArray(r.players) || !SIM.openTrack(r.track)) return null;
      return { code: String(r.code).slice(0, 4), track: r.track, mode: r.mode === 'own' ? 'own' : 'open', phase: r.phase === 'race' ? 'race' : 'lobby', race: r.race | 0, champ: r.champ ? String(r.champ) : null, players: r.players.slice(0, 3).map(p => ({ id: String(p.id), name: cleanName(p.name), car: STORE.cleanCar(p.car), team: cleanTeam(p.team, p.car), ready: !!p.ready, wins: p.wins | 0, bot: !!p.bot })) };
    }
    gone(id) {
      if (!this.isHost) { if (id === this.host) { if (this.refuse) this.refuse(new Error('房主離開了，房間已關閉')); this.fire('onclose', '房主離開了，房間已關閉'); } return; }
      const n = this.room.players.length; this.room.players = this.room.players.filter(p => p.id !== id); if (this.room.players.length === n) return;
      this.fire('ongone', id); this.push();
    }
    setCar(car, team) { if (this.isHost) { this.self.car = STORE.cleanCar(car); this.self.team = cleanTeam(team, car); this.push(); } else this.link.send(this.host, { t: 'car', car, team }); }
    setReady(v) { if (!this.isHost) this.link.send(this.host, { t: 'ready', v }); }
    set(k, v) { if (!this.isHost) return; this.room[k] = v; if (k === 'mode') this.tuneBots(); if (k === 'mode') this.room.players.forEach(p => { if (p.id !== this.me && !p.bot) p.ready = false; }); this.push(); }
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
      R.phase = 'race'; R.race++; this.push(); const m = { t: 'start', at: Date.now() + 5200, seed: Math.floor(Math.random() * 1e9), slots: R.players.map((p, i) => (i + R.race - 1) % 3) };
      this.link.send(null, m); this.fire('onstart', m);
    }
    snap(a) { if (this.isHost) this.link.send(null, { t: 'snap', from: this.me, a }); else this.link.send(this.host, { t: 'snap', a }); }
    finish(results) { // 房主宣布名次；先贏兩場的人是總冠軍
      if (!this.isHost || this.room.phase !== 'race') return; const w = this.room.players.find(p => p.id === results[0].id);
      if (w && !results[0].dnf) { w.wins++; if (w.wins >= 2) this.room.champ = w.id; }
      this.room.phase = 'lobby'; this.room.players.forEach(p => { p.ready = p.bot || p.id === this.me; }); this.push(); this.link.send(null, { t: 'result', r: results }); this.fire('onresult', results);
    }
    leave() { this.cb = {}; this.link.close(); }
  }
  window.NET = { Room, cleanName, isRelay, squadOf, squadCars, link: kind => kind === 'local' ? new LocalLink() : new PeerLink() };
})();
