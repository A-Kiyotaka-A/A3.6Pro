/* A3.6Pro — per-account isolated persistence: A36Pro_DB_<email> (guest: A36Pro_DB_guest) */
window.A36 = window.A36 || {};

(function () {
  const acct = () => { try { return localStorage.getItem('a36pro_account') || 'guest'; } catch (e) { return 'guest'; } };
  const pk = (k) => 'a36pro_' + acct() + '_' + k;
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(pk(k)); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(pk(k), JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(pk(k)); } catch (e) {} }
  };

  const DEFAULTS = { lang: null, theme: 'dark', accent: '#ffffff', radius: 18, font: 'auto', fontSize: 16 };

  A36.Store = {
    account: acct,
    setAccount(email) {
      try { email ? localStorage.setItem('a36pro_account', email) : localStorage.removeItem('a36pro_account'); } catch (e) {}
      A36.Store._db = null;
    },
    dbName() { return 'A36Pro_DB_' + acct(); },

    settings() { return Object.assign({}, DEFAULTS, LS.get('settings', {})); },
    saveSettings(s) { LS.set('settings', s); },

    getKey() { return A36.Config.customKey(); },
    setKey(k) { A36.Config.setCustomKey(k); },

    getGcid() { try { return localStorage.getItem('a36pro_gcid') || ''; } catch (e) { return ''; } },
    setGcid(v) { try { v ? localStorage.setItem('a36pro_gcid', v) : localStorage.removeItem('a36pro_gcid'); } catch (e) {} },

    profile() { return LS.get('profile', null); },
    setProfile(p) { p ? LS.set('profile', p) : LS.del('profile'); },

    lastChat() { return LS.get('lastChat', null); },
    setLastChat(id) { LS.set('lastChat', id); },
    lastModel() { return LS.get('lastModel', null); },
    setLastModel(m) { LS.set('lastModel', m); },
    lastImageModel() { return LS.get('lastImageModel', null); },
    setLastImageModel(m) { LS.set('lastImageModel', m); },

    _db: null,
    db() {
      if (A36.Store._db) return Promise.resolve(A36.Store._db);
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(A36.Store.dbName(), 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('chats')) db.createObjectStore('chats', { keyPath: 'id' });
        };
        req.onsuccess = () => { A36.Store._db = req.result; resolve(req.result); };
        req.onerror = () => reject(req.error);
      });
    },
    async _tx(mode, fn) {
      const db = await A36.Store.db();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('chats', mode);
        const out = fn(tx.objectStore('chats'));
        tx.oncomplete = () => resolve(out && out.result !== undefined ? out.result : undefined);
        tx.onerror = () => reject(tx.error);
      });
    },
    async allChats() {
      const db = await A36.Store.db();
      return new Promise((resolve, reject) => {
        const req = db.transaction('chats', 'readonly').objectStore('chats').getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    },
    async putChat(chat) { return A36.Store._tx('readwrite', (s) => s.put(chat)); },
    async deleteChat(id) { return A36.Store._tx('readwrite', (s) => s.delete(id)); },
    async clearChats() { return A36.Store._tx('readwrite', (s) => s.clear()); },
    async usage() {
      const chats = await A36.Store.allChats();
      const bytes = JSON.stringify(chats).length;
      return { chats: chats.length, messages: chats.reduce((a, c) => a + c.messages.length, 0), bytes };
    }
  };

  A36.uid = function () {
    return (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10));
  };

  A36.fileToBase64 = function (file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1] || '');
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
  };

  A36.download = function (filename, content, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  /* Strict media validation: real base64 payload + sane MIME, never empty/icon objects. */
  A36.validMedia = function (m) {
    if (!m || typeof m.data !== 'string' || m.data.length < 64) return false;
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(m.data)) return false;
    if (!m.mime || !/^(image|audio|video)\/[a-z0-9.+-]+$/i.test(m.mime) && m.mime !== 'application/pdf') return false;
    return true;
  };
})();