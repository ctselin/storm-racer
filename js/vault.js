/* 私人車庫：用 GitHub 金鑰從私人資料庫讀車。沒有金鑰時，遊戲照常只有公開的車。
   金鑰只存在這台裝置的瀏覽器，只會送到 api.github.com。 */
(function () {
  const URL_ = 'https://api.github.com/repos/ctselin/storm-racer-garage/contents/cars.js', KEY = 'bf4-garage-key';
  const read = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const keep = k => { try { if (k) localStorage.setItem(KEY, k); else localStorage.removeItem(KEY); } catch (e) { /* 無痕模式 */ } };
  const PAST = KEY + '-old', GOOD = /^[\x21-\x7e]{10,200}$/; // PAST：搬移進度前這台原本的金鑰，空字串表示原本沒有
  let key = read(), run = 0;
  const guests = SIM.PARTS.body.guest, plain = new Map(guests.map(g => [g.id, { ...g }]));
  const V = window.VAULT = {
    state: 'off', msg: '', onchange: () => {},
    get key() { return key; },
    cars: () => guests.filter(g => g.open),
    // 由讀到的檔案呼叫。只收 sim.js 已經有性能的編號
    add(list) { for (const c of list) { const g = guests.find(x => x.id === c.id); if (!g) continue; Object.assign(g, { name: c.name, num: c.num, note: c.note, paint: c.paint, open: true }); if (c.skill) g.sk = { ...g.sk, name: c.skill }; SHELL07.FLEET[c.id] = c.shape; MODELS.SHELL[c.id] = { name: c.name, num: c.num }; } },
    async load(k) {
      let r; const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
      try { r = await fetch(URL_, { cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', signal: stop.signal, headers: { Authorization: 'Bearer ' + k, Accept: 'application/vnd.github.raw+json' } });
        if (r.status === 401) throw new Error('金鑰錯誤或過期'); if (r.status === 403 || r.status === 404) throw new Error('這把金鑰沒有車庫的權限'); if (!r.ok) throw new Error('GitHub 暫時有問題，等一下再試');
        return await r.text();
      } catch (e) { throw r ? e : new Error('連不上 GitHub，檢查網路後再試一次'); } finally { clearTimeout(t); }
    },
    async connect(k) { // 成功才記住金鑰
      if (!GOOD.test(k)) throw new Error('金鑰格式不對，重新複製一次'); const me = ++run, text = await V.load(k); if (me !== run) return;
      new Function(text)(); key = k; keep(k); V.state = 'on'; V.msg = ''; V.onchange();
    },
    async start() { V.state = 'wait'; V.msg = ''; V.onchange(); try { await V.connect(key); } catch (e) { V.state = 'error'; V.msg = e.message; V.onchange(); } },
    // 搬移進度用，之後都會重新載入頁面。take：換成搬過來的金鑰，沒有就不動這台的；back：換回搬之前的
    good: k => typeof k === 'string' && GOOD.test(k),
    take(k) { localStorage.removeItem(PAST); if (V.good(k)) { localStorage.setItem(PAST, read()); localStorage.setItem(KEY, k); } },
    back() { const old = localStorage.getItem(PAST); if (old === null) return; localStorage.setItem(PAST, read()); keep(old); },
    logout() { run++; key = ''; keep(''); try { localStorage.removeItem(PAST); } catch (e) { /* 無痕模式 */ } V.state = 'off'; V.msg = ''; for (const g of guests) { Object.assign(g, plain.get(g.id)); g.open = false; delete MODELS.SHELL[g.id]; } }
  };
})();
