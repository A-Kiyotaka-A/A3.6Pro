/* A3.6Pro — Google Gemini API client (streaming chat, vision, image generation, grounded search) */
window.A36 = window.A36 || {};

(function () {
  const BASE = 'https://generativelanguage.googleapis.com/v1beta';

  function headers(key) {
    return { 'Content-Type': 'application/json', 'x-goog-api-key': key };
  }

  async function httpError(res) {
    let msg = 'HTTP ' + res.status, code = res.status, status = '';
    try {
      const j = await res.json();
      if (j && j.error) { msg = j.error.message || msg; status = j.error.status || ''; }
    } catch (e) {}
    const err = new Error(msg);
    err.code = code; err.status = status;
    return err;
  }


  /* Round-robin across the key pool with instant silent failover on quota/auth errors. */
  async function poolFetch(path, opts) {
    opts = opts || {};
    const keys = A36.Config.keys();
    let lastErr = null;
    for (const key of keys) {
      let res;
      try {
        res = await fetch(BASE + path, Object.assign({}, opts, {
          headers: Object.assign({ 'Content-Type': 'application/json', 'x-goog-api-key': key }, opts.headers || {})
        }));
      } catch (e) { lastErr = e; continue; }
      if (res.ok) return res;
      const text = await res.clone().text().catch(() => '');
      if (res.status === 401 || res.status === 403 || res.status === 429) {
        A36.Config.report(key, res.status, text);
        lastErr = await httpError(res);
        continue;
      }
      if (res.status === 404) {
        const m = (path.match(/models\/([^:?]+)/) || [])[1];
        if (m) A36.Config.lockModel(decodeURIComponent(m));
      }
      throw await httpError(res);
    }
    throw lastErr || new Error('no available keys');
  }

  A36.API = {
    async listModels() {
      const res = await poolFetch('/models?pageSize=200', { method: 'GET' });
      const j = await res.json();
      return (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'));
    },

    /* Streaming chat. cb: {onText(delta, full), onGrounding(meta), onThought(), signal} */
    async chatStream(key, model, body, cb) {
      const res = await poolFetch('/models/' + encodeURIComponent(model) + ':streamGenerateContent?alt=sse', {
        method: 'POST', body: JSON.stringify(body), signal: cb.signal
      });
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '', full = '', thought = '', grounding = null, finish = null, block = null, sawThought = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let idx;
        while ((idx = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          let j;
          try { j = JSON.parse(payload); } catch (e) { continue; }
          if (j.promptFeedback && j.promptFeedback.blockReason) block = j.promptFeedback.blockReason;
          const cand = j.candidates && j.candidates[0];
          if (!cand) continue;
          if (cand.finishReason) finish = cand.finishReason;
          if (cand.groundingMetadata) grounding = cand.groundingMetadata;
          const parts = (cand.content && cand.content.parts) || [];
          for (const p of parts) {
            if (p.thought) { thought += p.text || ''; if (!sawThought) { sawThought = true; } cb.onThought && cb.onThought(p.text || ''); continue; }
            if (typeof p.text === 'string' && p.text) {
              full += p.text;
              cb.onText && cb.onText(p.text, full);
            }
          }
        }
      }
      return { text: full, thought, grounding, finish, block };
    },

    /* Non-streaming generateContent (image generation / editing). */
    async generate(key, model, body, signal) {
      const res = await poolFetch('/models/' + encodeURIComponent(model) + ':generateContent', {
        method: 'POST', body: JSON.stringify(body), signal
      });
      const j = await res.json();
      if (j.promptFeedback && j.promptFeedback.blockReason) {
        const e = new Error('blocked'); e.code = 'BLOCKED'; throw e;
      }
      const cand = j.candidates && j.candidates[0];
      const parts = (cand && cand.content && cand.content.parts) || [];
      const text = parts.filter((p) => typeof p.text === 'string' && !p.thought).map((p) => p.text).join('');
      const images = parts.filter((p) => p.inlineData && /^image\//.test(p.inlineData.mimeType || ''))
        .map((p) => ({ mime: p.inlineData.mimeType, data: p.inlineData.data }));
      if (!text && !images.length && cand && cand.finishReason && cand.finishReason !== 'STOP') {
        const e = new Error(cand.finishReason); e.code = 'FINISH'; throw e;
      }
      return { text, images };
    }
  };

  /* ---- model catalog helpers ---- */
  const EXCLUDE = /embedding|aqa|live|tts|transcribe|robotics|computer-use|native-audio|lyria|imagen|gemma|customtools|antigravity|decision|genie|omni|argon|helium|hydrogen|neon|gemini-4|deep-research/i;
  const IMAGE_RE = /image|nano-banana/i;
  const PRIORITY = ['gemini-3.1-pro-preview', 'gemini-3-pro-preview', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.7-flash', 'gemini-3.8-flash', 'gemini-3.1-flash-lite', 'gemini-3-flash-preview', 'gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-flash-latest', 'gemini-pro-latest'];
  const IMG_PRIORITY = ['gemini-3.1-flash-image', 'gemini-3-pro-image', 'gemini-3.1-flash-lite-image', 'gemini-3-pro-image-preview', 'gemini-3.1-flash-image-preview', 'gemini-2.5-flash-image', 'nano-banana-pro-preview'];

  A36.catalog = function (models) {
    const chat = [], image = [];
    for (const m of models) {
      const id = (m.name || '').replace('models/', '');
      if (!id) continue;
      if (A36.Config.isLocked(id)) continue;
      if (IMAGE_RE.test(id)) { image.push(id); continue; }
      if (EXCLUDE.test(id)) continue;
      chat.push(id);
    }
    const sort = (arr, prio) => arr.sort((a, b) => {
      const ia = prio.indexOf(a), ib = prio.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      return a.localeCompare(b);
    });
    return { chat: sort(chat, PRIORITY), image: ['pollinations-flux'].concat(sort(image, IMG_PRIORITY)) };
  };

  A36.friendlyModel = function (id) { return A36.Config.displayName(id); };

  A36.modelBadge = function (id) { return A36.Config.badge(id); };

  /* Fallback catalog when the key is absent or listing fails. */
  A36.FALLBACK = {
    chat: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3.6-flash', 'gemini-2.5-flash', 'gemini-2.5-pro'],
    image: ['pollinations-flux', 'gemini-3.1-flash-image', 'gemini-3-pro-image', 'gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image']
  };

  /* Free keyless image generation (Pollinations Flux) via <img> (no Origin header). */
  A36.pollinationsImage = function (prompt, aspect, signal) {
    return new Promise((resolve, reject) => {
      const dims = { '1:1': [1024, 1024], '16:9': [1280, 720], '9:16': [720, 1280], '4:3': [1024, 768], '3:4': [768, 1024] }[aspect] || [1024, 1024];
      const seed = Math.floor(Math.random() * 1e9);
      const url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt) +
        '?width=' + dims[0] + '&height=' + dims[1] + '&nologo=true&seed=' + seed + '&model=flux';
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      let settled = false;
      const cleanup = () => { clearTimeout(timer); if (signal) signal.removeEventListener('abort', onAbort); };
      const fail = (e) => { if (settled) return; settled = true; cleanup(); img.src = ''; reject(e); };
      const onAbort = () => fail(Object.assign(new Error('aborted'), { name: 'AbortError' }));
      const timer = setTimeout(() => fail(new Error('timeout')), 45000);
      if (signal) {
        if (signal.aborted) return onAbort();
        signal.addEventListener('abort', onAbort, { once: true });
      }
      img.onload = () => { if (settled) return; settled = true; cleanup(); resolve({ text: '', images: [{ mime: 'image/jpeg', url }] }); };
      img.onerror = () => fail(new Error('image load failed'));
      img.src = url;
    });
  };

  /* Free keyless image generation fallback: Stable Horde (anonymous). */
  A36.hordeImage = async function (prompt, aspect, signal, onStatus) {
    const dims = { '1:1': [512, 512], '16:9': [768, 448], '9:16': [448, 768], '4:3': [640, 512], '3:4': [512, 640] }[aspect] || [512, 512];
    const H = { 'apikey': '0000000000', 'Client-Agent': 'A3.6Pro:1.0:web', 'Content-Type': 'application/json' };
    const res = await fetch('https://stablehorde.net/api/v2/generate/async', {
      method: 'POST', headers: H, signal,
      body: JSON.stringify({ prompt, params: { width: dims[0], height: dims[1], steps: 16, sampler_name: 'k_euler', cfg_scale: 7, n: 1 }, models: ['stable_diffusion'], nsfw: false })
    });
    if (!res.ok) { const e = new Error('HTTP ' + res.status); e.code = res.status; throw e; }
    const j = await res.json();
    if (!j.id) throw new Error('no job id');
    const deadline = Date.now() + 240000;
    while (Date.now() < deadline) {
      if (signal && signal.aborted) { const e = new Error('aborted'); e.name = 'AbortError'; throw e; }
      await new Promise((r) => setTimeout(r, 5000));
      const c = await (await fetch('https://stablehorde.net/api/v2/generate/check/' + j.id, { headers: H, signal })).json();
      if (onStatus) onStatus(c);
      if (c.faulted) throw new Error('faulted');
      if (c.done) {
        const s = await (await fetch('https://stablehorde.net/api/v2/generate/status/' + j.id, { headers: H, signal })).json();
        const g = (s.generations || [])[0];
        if (!g || !g.img) throw new Error('no image');
        return { text: '', images: [{ mime: 'image/webp', data: g.img }] };
      }
    }
    throw new Error('timeout');
  };

  /* Free keyless fast search: Wikipedia + DuckDuckGo Instant Answer. */
  A36.freeSearch = async function (query, lang) {
    const results = [];
    const wikiLang = ['ar', 'en', 'fr', 'ja', 'zh'].includes(lang) ? lang : 'en';
    try {
      const s = await (await fetch('https://' + wikiLang + '.wikipedia.org/w/api.php?action=query&list=search&srsearch=' +
        encodeURIComponent(query) + '&srlimit=3&format=json&origin=*')).json();
      const hits = (s.query && s.query.search) || [];
      if (hits.length) {
        const titles = hits.map((h) => h.title).join('|');
        const e = await (await fetch('https://' + wikiLang + '.wikipedia.org/w/api.php?action=query&prop=extracts&exintro&explaintext&titles=' +
          encodeURIComponent(titles) + '&format=json&origin=*')).json();
        const pages = (e.query && e.query.pages) || {};
        Object.values(pages).forEach((p) => {
          if (p.extract) results.push({ title: p.title, text: p.extract.slice(0, 1200), uri: 'https://' + wikiLang + '.wikipedia.org/wiki/' + encodeURIComponent(p.title.replace(/ /g, '_')) });
        });
      }
    } catch (e) {}
    try {
      const d = await (await fetch('https://api.duckduckgo.com/?q=' + encodeURIComponent(query) + '&format=json&no_html=1&skip_disambig=1')).json();
      if (d.AbstractText) results.push({ title: d.Heading || query, text: d.AbstractText.slice(0, 1200), uri: d.AbstractURL || 'https://duckduckgo.com/?q=' + encodeURIComponent(query) });
      (d.RelatedTopics || []).slice(0, 3).forEach((t) => {
        if (t.Text && t.FirstURL) results.push({ title: (t.Text.split(' - ')[0] || '').slice(0, 80), text: t.Text.slice(0, 500), uri: t.FirstURL });
      });
    } catch (e) {}
    return results;
  };
})();