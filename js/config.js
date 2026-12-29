/* A3.6Pro — engine config: 5-key load-balanced pool, instant failover, model health.
   Keys are owner-provided for this deployment and obfuscated (XOR+base64), NOT plaintext.
   A deploy-time js/pool.js (window.__A36_POOL__) or a personal key in Settings overrides the pool. */
window.A36 = window.A36 || {};

(function () {
  const XK = 'A36Pro';
  const dec = (s) => {
    const b = atob(s);
    let out = '';
    for (let i = 0; i < b.length; i++) out += String.fromCharCode(b.charCodeAt(i) ^ XK.charCodeAt(i % XK.length));
    return out;
  };
  const ENC = [
    'AGIYERBXE30AGQYoKH9zCQo/C1h+FAEIFWwAATw8KllzIhgcCQBCBDMpE1xYHD8/G0AFGTM=',
    'AGIYERBXE30AGzoqd1FSGCMCOURbOCA2C35jDxsVG2YCIzZcMgFhKCIaE2JUGiUKBXBiFQU=',
    'AGIYERBXE30AGiIDM3cHFDYWEnl6PzYKOWNyGBsrN0QCHSUZKVpOPB8MKUNXJwAINwVfJzM=',
    'AGIYERBXE30AGyI6GwZGICQEAF0FFwFYB15VGRYLLEdSPhssMF1PIB4AEX13MwVcBkRyNxU=',
    'AGIYERBXE30AGwAWI1BgNAYXHl5eYkMncHBvfRMEA30AJEQleXhuHhBZLwtmCB0EOFRRZwU='
  ];
  const EMBEDDED = ENC.map(dec);
  const pool = () => (Array.isArray(window.__A36_POOL__) && window.__A36_POOL__.length ? window.__A36_POOL__ : EMBEDDED);

  let rr = 0;
  const cool = {};

  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  /* Models proven locked / zero-quota / deprecated are hidden from the picker. */
  const PRELOCK = ['gemini-2.5-flash-image', 'gemini-3.1-flash-image', 'gemini-3-pro-image', 'gemini-3.1-flash-lite-image', 'gemini-3-pro-image-preview', 'gemini-3.1-flash-image-preview', 'gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.5-flash-lite', 'nano-banana-pro-preview', 'gemini-nano-banana-2.1', 'gemini-nano-banana-3'];
  const locked = new Set(LS.get('a36pro_locked', PRELOCK));
  const thinkBad = new Set();

  A36.Config = {
    customKey() { try { return localStorage.getItem('a36pro_customkey') || ''; } catch (e) { return ''; } },
    setCustomKey(k) { try { k ? localStorage.setItem('a36pro_customkey', k) : localStorage.removeItem('a36pro_customkey'); } catch (e) {} },
    poolSize() { return pool().length; },

    /* Round-robin order, skipping cooled-down keys; personal key first when set. */
    keys() {
      const now = Date.now();
      const p = pool();
      const order = [];
      for (let i = 0; i < p.length; i++) order.push(p[(rr + i) % p.length]);
      rr = (rr + 1) % Math.max(1, p.length);
      const healthy = order.filter((k) => !cool[k] || cool[k] < now);
      const custom = A36.Config.customKey();
      const list = custom ? [custom].concat(healthy) : healthy;
      return list.length ? list : order;
    },

    report(key, status, text) {
      const t = String(text || '');
      if (status === 429 && /limit: 0/.test(t)) cool[key] = Date.now() + 24 * 3600e3;
      else if (status === 429) cool[key] = Date.now() + 60e3;
      else if (status === 401 || status === 403) cool[key] = Date.now() + 24 * 3600e3;
    },

    lockModel(id) { locked.add(id); LS.set('a36pro_locked', Array.from(locked)); },
    lockThinking(id) { thinkBad.add(id); },
    thinkingBlocked(id) { return thinkBad.has(id); },
    isLocked(id) { return locked.has(id); },

    displayName(id) {
      if (!id) return 'A3.6Pro';
      if (id === 'pollinations-flux') return 'A3.6Pro-Flux · Free';
      const base = id.replace(/^gemini-/, '').replace(/-preview$/, '');
      return 'A3.6Pro-' + base;
    },
    badge(id) {
      if (/pollinations/i.test(id)) return 'Free';
      if (/image|nano-banana/i.test(id)) return 'Image';
      if (/pro/i.test(id)) return 'Pro';
      if (/lite/i.test(id)) return 'Lite';
      return 'Flash';
    }
  };
})();