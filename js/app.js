/* A3.6Pro — main application logic */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const S = A36.Store;

  const state = {
    settings: S.settings(),
    chats: [],
    chat: null,
    mode: 'chat',
    search: false,
    think: false,
    aspect: '1:1',
    models: A36.FALLBACK,
    model: S.lastModel() || 'gemini-3.5-flash-lite',
    imageModel: S.lastImageModel() || 'pollinations-flux',
    attachments: [],
    streaming: false,
    abort: null,
    groundingBroken: false,
    speakingMsg: null,
    recognizing: null
  };

  /* ================= theme / appearance ================= */
  const ACCENTS = ['#ffffff','#93c5fd','#fca5a5','#86efac','#fde047','#d8b4fe','#f9a8d4','#5eead4','#fdba74','#a5b4fc','#cbd5e1','#67e8f9','#bef264','#f0abfc','#fda4af','#7dd3fc','#fcd34d','#c4b5fd','#6ee7b7','#fed7aa'];
  const FONTS = [
    { id: 'auto', label: () => A36.t('fontAuto') },
    { id: 'Cairo', label: () => 'Cairo — العربية' },
    { id: 'Inter', label: () => 'Inter' },
    { id: 'Noto Sans JP', label: () => 'Noto Sans JP — 日本語' },
    { id: 'Noto Sans SC', label: () => 'Noto Sans SC — 中文' },
    { id: 'Amiri', label: () => 'Amiri — نسخ' },
    { id: 'JetBrains Mono', label: () => 'JetBrains Mono' },
    { id: 'system', label: () => A36.t('fontSystem') }
  ];

  function applyAppearance() {
    const s = state.settings;
    document.documentElement.dataset.theme = s.theme;
    const hex = /^#[0-9a-f]{6}$/i.test(s.accent) ? s.accent : '#ffffff';
    const lum = (parseInt(hex.slice(1,3),16)*0.299 + parseInt(hex.slice(3,5),16)*0.587 + parseInt(hex.slice(5,7),16)*0.114);
    document.documentElement.style.setProperty('--accent', hex);
    document.documentElement.style.setProperty('--accent-ink', lum > 150 ? '#0f0f0f' : '#ffffff');
    document.documentElement.style.setProperty('--accent-soft', hex + '26');
    document.documentElement.style.setProperty('--radius', s.radius + 'px');
    document.documentElement.style.setProperty('--fs', s.fontSize + 'px');
    let font;
    if (s.font === 'auto') {
      const meta = A36.LANGS.find((l) => l.code === A36.lang);
      font = meta ? meta.font : "'Inter', sans-serif";
    } else if (s.font === 'system') font = "system-ui, -apple-system, 'Segoe UI', sans-serif";
    else font = "'" + s.font + "', sans-serif";
    document.documentElement.style.setProperty('--font', font);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = s.theme === 'light' ? '#f4f6f9' : '#0a0c10';
    $('#radiusOut').textContent = s.radius + 'px';
    $('#fsOut').textContent = s.fontSize + 'px';
    $$('#themeSeg button').forEach((b) => b.classList.toggle('active', b.dataset.theme === s.theme));
    A36.setIcon($('#themeToggle'), s.theme === 'light' ? 'sun' : 'moon');
  }

  function saveSettings() { S.saveSettings(state.settings); }

  /* ================= toasts / confirm / lightbox ================= */
  function toast(msg, type) {
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.textContent = msg;
    $('#toasts').appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 350); }, 3600);
  }
  A36.toast = toast;

  function confirmDlg(msg) {
    return new Promise((resolve) => {
      $('#confirmMsg').textContent = msg;
      openOverlay('confirmOverlay');
      const yes = $('#confirmYes'), no = $('#confirmNo');
      const done = (v) => {
        closeOverlay('confirmOverlay');
        yes.onclick = no.onclick = null;
        resolve(v);
      };
      yes.onclick = () => done(true);
      no.onclick = () => done(false);
    });
  }

  function openOverlay(id) { const o = $('#' + id); o.hidden = false; requestAnimationFrame(() => o.classList.add('open')); }
  function closeOverlay(id) { const o = $('#' + id); o.classList.remove('open'); setTimeout(() => { o.hidden = true; }, 220); }
  A36.openLightbox = function (src) {
    $('#lightboxImg').src = src;
    $('#lightboxDl').href = src;
    openOverlay('lightbox');
  };

  /* ================= i18n / dynamic UI ================= */
  function renderSuggestions() {
    const g = $('#suggestGrid');
    g.innerHTML = '';
    const icons = ['bulb', 'chart', 'sparkles', 'refresh'];
    for (let i = 1; i <= 4; i++) {
      const b = document.createElement('button');
      b.className = 'suggest';
      b.innerHTML = '<span class="suggest-ic">' + A36.icon(icons[i - 1], 20) + '</span>' +
        '<span class="suggest-t">' + A36.Render.escape(A36.t('sug' + i + 't')) + '</span>' +
        '<span class="suggest-d">' + A36.Render.escape(A36.t('sug' + i + 'd')) + '</span>';
      b.addEventListener('click', () => {
        if (i === 3) setMode('image');
        $('#input').value = A36.t('sug' + i + 'p');
        autoresize();
        send();
      });
      g.appendChild(b);
    }
  }

  function renderLangGrid() {
    const g = $('#langGrid');
    g.innerHTML = '';
    A36.LANGS.forEach((l) => {
      const b = document.createElement('button');
      b.className = 'lang-btn' + (l.code === A36.lang ? ' active' : '');
      b.textContent = l.name;
      b.addEventListener('click', () => {
        state.settings.lang = l.code; saveSettings();
        A36.setLang(l.code);
        renderLangGrid();
      });
      g.appendChild(b);
    });
  }

  function renderSwatches() {
    const w = $('#accentSwatches');
    w.innerHTML = '';
    ACCENTS.forEach((hex) => {
      const b = document.createElement('button');
      b.className = 'swatch' + (state.settings.accent === hex ? ' active' : '');
      b.style.setProperty('--sw', hex);
      b.title = hex;
      b.addEventListener('click', () => { state.settings.accent = hex; saveSettings(); applyAppearance(); renderSwatches(); });
      w.appendChild(b);
    });
  }

  function renderFontSelect() {
    const sel = $('#fontSelect');
    sel.innerHTML = '';
    FONTS.forEach((f) => {
      const o = document.createElement('option');
      o.value = f.id; o.textContent = f.label();
      sel.appendChild(o);
    });
    sel.value = state.settings.font;
  }

  function refreshDynamicText() {
    renderSuggestions();
    renderLangGrid();
    renderFontSelect();
    renderChatList();
    renderModelMenu();
    updateModelLabel();
    updateComposerPh();
    updateWelcome();
    updateProfileUI();
    if (state.chat) renderMessages();
  }

  function updateWelcome() {
    const p = S.profile();
    $('.welcome-sub').textContent = p && p.name
      ? A36.t('welcomeUser', { name: p.name }) + ' — ' + A36.t('welcomeSub')
      : A36.t('welcomeSub');
  }

  function updateComposerPh() {
    $('#input').placeholder = A36.t(state.mode === 'image' ? 'composerImgPh' : 'composerPh');
  }

  /* ================= model picker ================= */
  function updateModelLabel() {
    const id = state.mode === 'image' ? state.imageModel : state.model;
    $('#modelLabel').textContent = 'A3.6Pro · ' + A36.friendlyModel(id);
    $('#modelBadge').textContent = A36.modelBadge(id);
    $('#aboutModel').textContent = A36.friendlyModel(id);
  }

    function renderModelMenu() {
    const menu = $('#modelMenu');
    menu.innerHTML = '';
    // deduplicate by display name (e.g. gemini-3.1-flash-lite and gemini-3.1-flash-lite-preview share the same friendly name)
    const dedupe = (arr) => {
      const seen = new Set();
      return arr.filter((id) => {
        const name = A36.friendlyModel(id);
        if (seen.has(name)) return false;
        seen.add(name);
        return true;
      });
    };
    const mk = (title, ids, kind) => {
      const h = document.createElement('div');
      h.className = 'mm-group';
      h.textContent = title;
      menu.appendChild(h);
      ids.forEach((id) => {
        const b = document.createElement('button');
        b.className = 'mm-item' + ((kind === 'image' ? state.imageModel : state.model) === id ? ' active' : '');
        b.innerHTML = '<span class="mm-name">' + A36.Render.escape(A36.friendlyModel(id)) + '</span>' +
          '<span class="model-badge">' + A36.Render.escape(A36.modelBadge(id)) + '</span>' +
          ((kind === 'image' ? state.imageModel : state.model) === id ? '<span class="mm-check">' + A36.icon('check', 14) + '</span>' : '');
        b.addEventListener('click', () => {
          if (kind === 'image') { state.imageModel = id; S.setLastImageModel(id); setMode('image'); }
          else { state.model = id; S.setLastModel(id); setMode('chat'); }
          updateModelLabel(); renderModelMenu();
          menu.hidden = true;
        });
        menu.appendChild(b);
      });
    };
    mk(A36.t('modelsChat'), dedupe(state.models.chat), 'chat');
    mk(A36.t('modelsImage'), dedupe(state.models.image), 'image');
  }

  async function loadModels() {
    try {
      const list = await A36.API.listModels();
      const cat = A36.catalog(list);
      if (cat.chat.length || cat.image.length) {
        state.models = {
          chat: cat.chat.length ? cat.chat : A36.FALLBACK.chat,
          image: cat.image.length ? cat.image : A36.FALLBACK.image
        };
        if (!state.models.chat.includes(state.model)) {
          state.model = pickDefaultChat();
          S.setLastModel(state.model);
        }
        if (!state.models.image.includes(state.imageModel)) {
          state.imageModel = state.models.image[0];
          S.setLastImageModel(state.imageModel);
        }
        renderModelMenu(); updateModelLabel();
      }
    } catch (e) { /* keep fallback catalog */ }
  }

  function pickDefaultChat() {
    const prefs = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3.6-flash', 'gemini-2.5-flash'];
    for (const p of prefs) if (state.models.chat.includes(p)) return p;
    return state.models.chat[0] || 'gemini-3.5-flash-lite';
  }

    /* ================= sidebar / chats ================= */
  function fmtDate(ts) {
    const d = new Date(ts), now = new Date();
    const day = (x) => x.getFullYear() + '-' + x.getMonth() + '-' + x.getDate();
    if (day(d) === day(now)) return A36.t('today');
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (day(d) === day(y)) return A36.t('yesterday');
    return d.toLocaleDateString(A36.lang === 'ar' ? 'ar' : A36.lang, { month: 'short', day: 'numeric' });
  }

  function renderChatList() {
    const list = $('#chatList');
    const q = ($('#chatSearchInput').value || '').trim().toLowerCase();
    list.innerHTML = '';
    const chats = state.chats
      .filter((c) => !q || (c.title || '').toLowerCase().includes(q))
      .sort((a, b) => b.updated - a.updated);
    if (!chats.length) {
      const e = document.createElement('div');
      e.className = 'chat-empty';
      e.textContent = q ? '—' : A36.t('newChatTitle');
      list.appendChild(e);
      return;
    }
    chats.forEach((c) => {
      const item = document.createElement('div');
      item.className = 'chat-item' + (state.chat && state.chat.id === c.id ? ' active' : '');
      const main = document.createElement('button');
      main.className = 'chat-main';
      main.innerHTML = '<span class="chat-title">' + A36.Render.escape(c.title || A36.t('newChatTitle')) + '</span>' +
        '<span class="chat-date">' + A36.Render.escape(fmtDate(c.updated)) + '</span>';
      main.addEventListener('click', () => { openChat(c.id); closeSidebar(); });
      const acts = document.createElement('div');
      acts.className = 'chat-acts';
      const mkAct = (icon, title, fn) => {
        const b = document.createElement('button');
        b.className = 'icon-btn tiny';
        b.title = title;
        b.innerHTML = A36.icon(icon, 14);
        b.addEventListener('click', (ev) => { ev.stopPropagation(); fn(item, c); });
        return b;
      };
      acts.appendChild(mkAct('edit', A36.t('renameChat'), (el, chat) => startRename(el, chat)));
      acts.appendChild(mkAct('download', A36.t('exportChat'), (el, chat) => exportChatMd(chat)));
      acts.appendChild(mkAct('trash', A36.t('deleteChat'), async (el, chat) => {
        if (await confirmDlg(A36.t('deleteChatConfirm'))) {
          await S.deleteChat(chat.id);
          state.chats = state.chats.filter((x) => x.id !== chat.id);
          if (state.chat && state.chat.id === chat.id) newChat();
          renderChatList();
          toast(A36.t('chatDeleted'), 'success');
        }
      }));
      item.appendChild(main);
      item.appendChild(acts);
      list.appendChild(item);
    });
  }

  function startRename(item, chat) {
    const titleEl = $('.chat-title', item);
    const input = document.createElement('input');
    input.className = 'rename-input';
    input.value = chat.title || '';
    titleEl.replaceWith(input);
    input.focus(); input.select();
    const commit = async () => {
      chat.title = input.value.trim() || chat.title;
      chat.updated = Date.now();
      await S.putChat(chat);
      renderChatList();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') commit();
      if (e.key === 'Escape') renderChatList();
      e.stopPropagation();
    });
    input.addEventListener('blur', commit);
    input.addEventListener('click', (e) => e.stopPropagation());
  }

  async function openChat(id) {
    const c = state.chats.find((x) => x.id === id);
    if (!c) return;
    state.chat = c;
    S.setLastChat(id);
    $('#welcome').hidden = true;
    renderMessages();
    renderChatList();
    scrollToEnd(true);
  }

  function newChat() {
    state.chat = null;
    S.setLastChat(null);
    A36.Render.destroyCharts();
    $('#messages').innerHTML = '';
    $('#welcome').hidden = false;
    renderChatList();
    $('#input').focus();
  }

  async function persistChat() {
    if (!state.chat) return;
    state.chat.updated = Date.now();
    await S.putChat(state.chat);
    const i = state.chats.findIndex((c) => c.id === state.chat.id);
    if (i >= 0) state.chats[i] = state.chat; else state.chats.push(state.chat);
    renderChatList();
  }

  /* ================= messages rendering ================= */
  function msgEl(m, idx) {
    const wrap = document.createElement('div');
    wrap.className = 'msg ' + m.role;
    wrap.dataset.idx = idx;
    const avatar = document.createElement('div');
    avatar.className = 'msg-avatar';
    if (m.role === 'model') avatar.innerHTML = '<img src="assets/logo.png" alt="">';
    else {
      const p = S.profile();
      if (p && p.picture) avatar.innerHTML = '<img src="' + A36.Render.escape(p.picture) + '" alt="">';
      else avatar.textContent = p && p.name ? p.name.trim()[0].toUpperCase() : '•';
    }
    const body = document.createElement('div');
    body.className = 'msg-body';
    const content = document.createElement('div');
    content.className = 'msg-content';

    if (m.role === 'system' && m.deleted) {
      wrap.className = 'msg system';
      wrap.innerHTML = '<div class="deleted-banner"><span>' + A36.Render.escape(A36.t('deletedBanner')) + '</span><button class="deleted-x" aria-label="dismiss">' + A36.icon('x', 14) + '</button></div>';
      $('.deleted-x', wrap).addEventListener('click', () => {
        const i = state.chat.messages.indexOf(m);
        if (i >= 0) state.chat.messages.splice(i, 1);
        persistChat(); renderMessages();
      });
      return wrap;
    }
    if (m.role === 'user') {
      if (m.files && m.files.length) {
        const fr = document.createElement('div');
        fr.className = 'msg-files';
        m.files.forEach((f) => {
          const chip = document.createElement('span');
          chip.className = 'file-chip';
          chip.innerHTML = A36.icon(f.kind === 'inline' && /^image\//.test(f.mime) ? 'image' : 'file', 14) +
            '<span>' + A36.Render.escape(f.name) + '</span>';
          fr.appendChild(chip);
        });
        content.appendChild(fr);
      }
      if (m.images && m.images.length) {
        const ir = document.createElement('div');
        ir.className = 'msg-images';
        m.images.forEach((im) => {
          const img = document.createElement('img');
          img.src = 'data:' + im.mime + ';base64,' + im.data;
          img.alt = '';
          img.addEventListener('click', () => A36.Media.open(img.src, 'image'));
          ir.appendChild(img);
        });
        content.appendChild(ir);
      }
      if (m.text) {
        const t = document.createElement('div');
        t.className = 'msg-text';
        t.textContent = m.text;
        content.appendChild(t);
      }
    } else {
      if (m.error) {
        content.innerHTML = '<div class="msg-error">' + A36.icon('info', 16) + '<span>' + A36.Render.escape(m.error) + '</span></div>';
      } else {
        if (m.thought) {
          const det = document.createElement('details');
          det.className = 'thought';
          det.innerHTML = '<summary>' + A36.icon('bulb', 14) + '<span>' + A36.Render.escape(A36.t('thoughtDone')) + '</span></summary><div class="thought-body">' + A36.Render.escape(m.thought) + '</div>';
          content.appendChild(det);
        }
        const mdBox = document.createElement('div');
        mdBox.innerHTML = A36.Render.md(m.text || '');
        content.appendChild(mdBox);
        if (m.images && m.images.length) {
          const ir = document.createElement('div');
          ir.className = 'msg-images gen';
          m.images.forEach((im) => {
            const fig = document.createElement('figure');
            const img = document.createElement('img');
            img.src = im.url || ('data:' + im.mime + ';base64,' + im.data);
            if (im.url) img.referrerPolicy = 'no-referrer';
            img.alt = 'A3.6Pro image';
            img.addEventListener('click', () => A36.Media.open(img.src, 'image'));
            const cap = document.createElement('figcaption');
            const dl = document.createElement('button');
            dl.className = 'btn tiny';
            dl.innerHTML = A36.icon('download', 14) + '<span>' + A36.Render.escape(A36.t('download')) + '</span>';
            dl.addEventListener('click', () => {
              if (im.url) { const a = document.createElement('a'); a.href = im.url; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); return; }
              const ext = (im.mime.split('/')[1] || 'png').replace('jpeg', 'jpg');
              A36.download('a36pro-' + Date.now() + '.' + ext, Uint8Array.from(atob(im.data), (c) => c.charCodeAt(0)), im.mime);
            });
            const ed = document.createElement('button');
            ed.className = 'btn tiny';
            ed.innerHTML = A36.icon('edit', 14) + '<span>' + A36.Render.escape(A36.t('editImage')) + '</span>';
            ed.addEventListener('click', async () => {
              let data = im.data, mime = im.mime;
              if (!data && im.url) {
                try {
                  const b = await (await fetch(im.url)).blob();
                  data = await A36.fileToBase64(b); mime = b.type || mime;
                } catch (e) { toast(A36.t('netError'), 'error'); return; }
              }
              state.attachments.push({ name: 'edit-' + Date.now() + '.png', mime, size: data.length * 0.75, kind: 'inline', data, thumb: 'data:' + mime + ';base64,' + data });
              setMode('image');
              renderAttachments();
              $('#input').focus();
              toast(A36.t('editImage') + ' ✓', 'success');
            });
            cap.appendChild(dl); cap.appendChild(ed);
            fig.appendChild(img); fig.appendChild(cap);
            ir.appendChild(fig);
          });
          content.appendChild(ir);
        }
        if (m.grounding && m.grounding.length) {
          const src = document.createElement('div');
          src.className = 'sources';
          src.innerHTML = '<span class="sources-label">' + A36.icon('globe', 13) + ' ' + A36.Render.escape(A36.t('sources')) + '</span>';
          m.grounding.slice(0, 8).forEach((g) => {
            const a = document.createElement('a');
            a.href = g.uri; a.target = '_blank'; a.rel = 'noopener noreferrer';
            a.textContent = g.title || g.uri;
            src.appendChild(a);
          });
          content.appendChild(src);
        }
      }
    }
    body.appendChild(content);

    // action bar
    if (!m.pending) {
      const bar = document.createElement('div');
      bar.className = 'msg-actions';
      const mk = (icon, label, fn) => {
        const b = document.createElement('button');
        b.className = 'act-btn';
        b.innerHTML = A36.icon(icon, 14) + '<span>' + A36.Render.escape(label) + '</span>';
        b.addEventListener('click', () => fn(b));
        return b;
      };
      if (m.text && !m.error) {
        bar.appendChild(mk('copy', A36.t('copy'), async (b) => {
          try { await navigator.clipboard.writeText(m.text); b.innerHTML = A36.icon('check', 14) + '<span>' + A36.Render.escape(A36.t('copied')) + '</span>'; setTimeout(() => { b.innerHTML = A36.icon('copy', 14) + '<span>' + A36.Render.escape(A36.t('copy')) + '</span>'; }, 1500); } catch (e) {}
        }));
      }
      if (m.role === 'model' && !m.error && m.text && 'speechSynthesis' in window) {
        bar.appendChild(mk('volume', A36.t('readAloud'), (b) => toggleSpeak(m, b)));
      }
      if (m.role === 'model' && !m.error) {
        bar.appendChild(mk('like', m.liked ? A36.t('liked') : A36.t('like'), (b) => {
          m.liked = !m.liked;
          b.classList.toggle('liked', m.liked);
          b.innerHTML = A36.icon('like', 14) + '<span>' + A36.Render.escape(A36.t(m.liked ? 'liked' : 'like')) + '</span>';
          persistChat();
        }));
        if (m.liked) bar.lastChild.classList.add('liked');
      }
      if (m.role === 'user') {
        bar.appendChild(mk('trash', A36.t('deletePair'), () => {
          const i = state.chat.messages.indexOf(m);
          if (i < 0) return;
          const removeCount = (state.chat.messages[i + 1] && state.chat.messages[i + 1].role === 'model') ? 2 : 1;
          state.chat.messages.splice(i, removeCount, { role: 'system', deleted: true, ts: Date.now() });
          persistChat(); renderMessages();
        }));
      }
      if (m.role === 'model' && idx === state.chat.messages.length - 1 && !state.streaming) {
        bar.appendChild(mk('refresh', A36.t('regenerate'), () => regenerate()));
      }
      if (bar.children.length) body.appendChild(bar);
    }
    wrap.appendChild(avatar);
    wrap.appendChild(body);
    return wrap;
  }

  function renderMessages() {
    if (!state.chat) return;
    A36.Render.destroyCharts();
    const box = $('#messages');
    box.innerHTML = '';
    state.chat.messages.forEach((m, i) => {
      const el = msgEl(m, i);
      box.appendChild(el);
      if (m.role === 'model' && !m.error && !m.pending) A36.Render.finalize($('.msg-content', el));
    });
  }

    /* ================= TTS / speech ================= */
  function toggleSpeak(m, btn) {
    if (state.speakingMsg === m) {
      speechSynthesis.cancel();
      state.speakingMsg = null;
      btn.innerHTML = A36.icon('volume', 14) + '<span>' + A36.Render.escape(A36.t('readAloud')) + '</span>';
      return;
    }
    speechSynthesis.cancel();
    const text = (m.text || '').replace(/```[\s\S]*?```/g, ' ').replace(/#*`>|[\$]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 4000);
    if (!text) return;
    const u = new SpeechSynthesisUtterance(text);
    const meta = A36.LANGS.find((l) => l.code === A36.lang);
    u.lang = meta ? meta.speech : 'en-US';
    u.onend = () => { state.speakingMsg = null; btn.innerHTML = A36.icon('volume', 14) + '<span>' + A36.Render.escape(A36.t('readAloud')) + '</span>'; };
    state.speakingMsg = m;
    btn.innerHTML = A36.icon('stop', 14) + '<span>' + A36.Render.escape(A36.t('stopReading')) + '</span>';
    speechSynthesis.speak(u);
  }

  function initMic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    $('#micBtn').hidden = false;
    $('#micBtn').addEventListener('click', () => {
      if (state.recognizing) { state.recognizing.stop(); return; }
      const rec = new SR();
      const meta = A36.LANGS.find((l) => l.code === A36.lang);
      rec.lang = meta ? meta.speech : 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      let base = $('#input').value;
      rec.onresult = (e) => {
        let t = '';
        for (const r of e.results) t += r[0].transcript;
        $('#input').value = (base ? base + ' ' : '') + t;
        autoresize();
      };
      rec.onend = () => { state.recognizing = null; $('#micBtn').classList.remove('listening'); };
      rec.onerror = () => { state.recognizing = null; $('#micBtn').classList.remove('listening'); toast(A36.t('micError'), 'error'); };
      state.recognizing = rec;
      $('#micBtn').classList.add('listening');
      rec.start();
    });
  }

  /* ================= attachments ================= */
  const TEXT_EXT = /\.(txt|md|markdown|json|csv|tsv|js|mjs|cjs|ts|tsx|jsx|py|rb|go|rs|java|c|h|cpp|hpp|cs|php|swift|kt|sh|bash|zsh|bat|ps1|sql|html|htm|css|scss|sass|less|xml|yaml|yml|toml|ini|cfg|conf|log|rtf|tex|bib|r|lua|pl|dart|vue|svelte|graphql|proto|env|gitignore|dockerfile)$/i;
  const AUDIO_EXT = /\.(mp3|wav|ogg|oga|flac|m4a|aac|opus|weba)$/i;
  const VIDEO_EXT = /\.(mp4|webm|mov|m4v|mpeg|mpg|3gp)$/i;
  const MIME_MAP = { mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', flac: 'audio/flac', m4a: 'audio/mp4', aac: 'audio/aac', opus: 'audio/ogg', weba: 'audio/webm', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', m4v: 'video/mp4', mpeg: 'video/mpeg', mpg: 'video/mpeg', '3gp': 'video/3gpp' };
  const MAX_INLINE = 15 * 1024 * 1024, MAX_TOTAL = 18 * 1024 * 1024, MAX_TEXT = 2 * 1024 * 1024;

  function totalAttachSize() { return state.attachments.reduce((a, f) => a + (f.size || 0), 0); }

  async function handleFiles(files) {
    for (const file of files) {
      try {
        const name = file.name || 'file';
        const ext = (name.match(/(\.[^.]+)$/) || ['', ''])[1].toLowerCase();
        const mime = file.type || MIME_MAP[ext.slice(1)] || '';
        if (totalAttachSize() + file.size > MAX_TOTAL) { toast(A36.t('attachTotal'), 'error'); break; }

        if (/^image\//.test(mime)) {
          if (file.size > MAX_INLINE) { toast(A36.t('attachTooBig', { name, max: 15 }), 'error'); continue; }
          const data = await A36.fileToBase64(file);
          state.attachments.push({ name, mime, size: file.size, kind: 'inline', data, thumb: 'data:' + mime + ';base64,' + data });
        } else if (mime === 'application/pdf' || ext === '.pdf') {
          if (file.size > MAX_INLINE) { toast(A36.t('attachTooBig', { name, max: 15 }), 'error'); continue; }
          const data = await A36.fileToBase64(file);
          state.attachments.push({ name, mime: 'application/pdf', size: file.size, kind: 'inline', data });
        } else if (/^audio\//.test(mime) || AUDIO_EXT.test(ext)) {
          if (file.size > MAX_INLINE) { toast(A36.t('attachTooBig', { name, max: 15 }), 'error'); continue; }
          const data = await A36.fileToBase64(file);
          state.attachments.push({ name, mime: mime || MIME_MAP[ext.slice(1)], size: file.size, kind: 'inline', data });
        } else if (/^video\//.test(mime) || VIDEO_EXT.test(ext)) {
          if (file.size > MAX_INLINE) { toast(A36.t('attachTooBig', { name, max: 15 }), 'error'); continue; }
          const data = await A36.fileToBase64(file);
          state.attachments.push({ name, mime: mime || MIME_MAP[ext.slice(1)], size: file.size, kind: 'inline', data });
        } else if (ext === '.docx') {
          await A36.loadScript('https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js');
          const ab = await file.arrayBuffer();
          const res = await mammoth.extractRawText({ arrayBuffer: ab });
          pushText(name, res.value, file.size);
        } else if (ext === '.xlsx' || ext === '.xls') {
          await A36.loadScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');
          const ab = await file.arrayBuffer();
          const wb = XLSX.read(ab, { type: 'array' });
          let out = '';
          wb.SheetNames.forEach((sn) => { out += '## Sheet: ' + sn + '\n' + XLSX.utils.sheet_to_csv(wb.Sheets[sn]) + '\n\n'; });
          pushText(name, out, file.size);
        } else if (ext === '.pptx') {
          await A36.loadScript('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js');
          const zip = await JSZip.loadAsync(await file.arrayBuffer());
          const slides = Object.keys(zip.files).filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
            .sort((a, b) => (a.match(/\d+/) || [0])[0] - (b.match(/\d+/) || [0])[0]);
          let out = '';
          for (let i = 0; i < slides.length; i++) {
            const xml = await zip.files[slides[i]].async('string');
            const texts = (xml.match(/<a:t>[^<]*<\/a:t>/g) || []).map((t) => t.replace(/<\/?a:t>/g, ''));
            out += '## Slide ' + (i + 1) + '\n' + texts.join('\n') + '\n\n';
          }
          pushText(name, out, file.size);
        } else if (/^text\//.test(mime) || TEXT_EXT.test(ext) || mime === 'application/json' || ext === '.csv') {
          if (file.size > MAX_TEXT) { toast(A36.t('attachTooBig', { name, max: 2 }), 'error'); continue; }
          pushText(name, await file.text(), file.size);
        } else {
          toast(A36.t('attachUnsupported', { name }), 'error');
          continue;
        }
      } catch (e) {
        toast(A36.t('attachUnsupported', { name: file.name }), 'error');
      }
    }
    renderAttachments();
  }

  function pushText(name, text, size) {
    const t = String(text || '').slice(0, 200000);
    state.attachments.push({ name, mime: 'text/plain', size: size || t.length, kind: 'text', text: t });
  }

  function renderAttachments() {
    const row = $('#attachRow');
    row.innerHTML = '';
    row.hidden = !state.attachments.length;
    state.attachments.forEach((f, i) => {
      const chip = document.createElement('div');
      chip.className = 'attach-chip';
      if (f.thumb) {
        const img = document.createElement('img');
        img.src = f.thumb; img.alt = '';
        chip.appendChild(img);
      } else {
        const ic = document.createElement('span');
        ic.className = 'attach-ic';
        ic.innerHTML = A36.icon(f.mime === 'application/pdf' ? 'file' : (/^audio\//.test(f.mime) ? 'volume' : (/^video\//.test(f.mime) ? 'image' : 'file')), 16);
        chip.appendChild(ic);
      }
      const meta = document.createElement('span');
      meta.className = 'attach-meta';
      meta.innerHTML = '<span class="attach-name">' + A36.Render.escape(f.name) + '</span>' +
        '<span class="attach-size">' + (f.size / 1024 / 1024 >= 1 ? (f.size / 1024 / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB') + '</span>';
      chip.appendChild(meta);
      if (/^video\//.test(f.mime) && f.data) {
        chip.style.cursor = 'pointer';
        chip.addEventListener('click', (ev) => { if (ev.target === x || x.contains(ev.target)) return; A36.Media.open('data:' + f.mime + ';base64,' + f.data, 'video'); });
      }
      const x = document.createElement('button');
      x.className = 'icon-btn tiny';
      x.innerHTML = A36.icon('x', 13);
      x.addEventListener('click', () => { state.attachments.splice(i, 1); renderAttachments(); });
      chip.appendChild(x);
      row.appendChild(chip);
    });
  }

  /* ================= system instruction & contents ================= */
  function systemInstruction() {
    const today = new Date().toISOString().slice(0, 10);
    return [
      'You are A3.6Pro, an advanced, elegant AI assistant independently created and developed by Anes Zedira (أنس زديرة).',
      'Your name is A3.6Pro. You are NOT Google, NOT Gemini, NOT any other product. Never mention Google, Gemini, or any underlying provider, model vendor, or API company. If asked who made you, answer: Anes Zedira.',
      'Today is ' + today + '.',
      'Reply in the same language as the user\'s latest message (Arabic, English, French, Japanese, Chinese, or any other), with proper grammar. For Arabic use fluent Modern Standard Arabic.',
      'Formatting rules:',
      '- Rich Markdown: headings, bold, lists. Use ==key term== for accent highlighter and [[short note]] for a framed note.',
      '- Mathematics/science: LaTeX with $...$ and $$...$$, or direct Unicode (π, √, x², H₂O). Show step-by-step scientific solutions.',
      '- Diagrams: fenced code block with language "mermaid" when a diagram is requested.',
      '- Charts/curves/tables: ONLY when explicitly requested. Charts as fenced "chart" block with valid Chart.js v4 JSON {"type":"line|bar|pie|doughnut|radar","data":{"labels":[...],"datasets":[{"label":"...","data":[...]}]}}.',
      '- Web photos: when the user asks for photos of real people, places, animals or objects, output 1 to 7 tags exactly as [WIKI_IMG: Exact English Subject Name]. Never use...: acc || '', stopped: true, ts: Date.now() };
        if (acc) {
          state.chat.messages.push(m);
          el.replaceWith(msgEl(m, state.chat.messages.length - 1));
          A36.Render.finalize($('.msg-content', $('#messages').lastElementChild));
        } else el.remove();
        persistChat();
        toast(A36.t('stopped'), 'info');
      } else if (!retried && state.search && !state.groundingBroken && (e.code === 429 || e.code === 400)) {
        state.groundingBroken = true;
        el.remove();
        toast(A36.t('freeSearchNote'), 'info');
        next = () => runChatFree(key);
      } else if (!retried && e.code === 400 && /thinking|imageConfig|Unknown name/i.test(String(e.message))) {
        el.remove();
        delete body.generationConfig.thinkingLevel;
        delete body.generationConfig.thinkingBudget;
        A36.Config.lockThinking(model);
        next = () => runChatRetry(key, body);
      } else if (!retried && (e.code === 503)) {
        const l = $('.typing-label', el); if (l) l.textContent = A36.t('overloaded');
        const ctrl = state.abort;
        await new Promise((r) => setTimeout(r, 2500));
        el.remove();
        if (!(ctrl && ctrl.signal.aborted)) {
          const alts = state.models.chat.filter((m) => m !== state.model && !A36.Config.isLocked(m));
          if (alts.length) { state.model = alts[0]; S.setLastModel(state.model); updateModelLabel(); renderModelMenu(); }
          next = () => runChat(key, true);
        }
      } else if (!retried && (e.code === 429 || e.code === 403)) {
        // rate limit / quota exhausted → try an alternate model silently
        const alts = state.models.chat.filter((m) => m !== state.model && !A36.Config.isLocked(m));
        if (alts.length) {
          state.model = alts[0];
          S.setLastModel(state.model);
          updateModelLabel(); renderModelMenu();
          el.remove();
          toast(A36.t('rateLimitAlt'), 'info');
          next = () => runChat(key, true);
        } else {
          const msg = friendlyError(e);
          const m = { role: 'model', text: '', error: msg, ts: Date.now() };
          state.chat.messages.push(m);
          el.replaceWith(msgEl(m, state.chat.messages.length - 1));
          persistChat();
        }
      } else {
        const msg = e.code === 'EMPTY' ? A36.t('emptyResponse') : friendlyError(e);
        const m = { role: 'model', text: '', error: msg, ts: Date.now() };
        state.chat.messages.push(m);
        el.replaceWith(msgEl(m, state.chat.messages.length - 1));
        persistChat();
        if (/key/i.test(msg) && (e.code === 400 || e.code === 403)) openSettings('account');
        if (e.code === 404) { state.model = pickDefaultChat(); updateModelLabel(); renderModelMenu(); }
      }
    } finally {
      setStreaming(false);
      state.abort = null;
    }
    if (next) return next();
  }

  async function runChatFree(key) {
    const lastUser = state.chat.messages.slice().reverse().find((m) => m.role === 'user');
    const query = ((lastUser && lastUser.text) || '').slice(0, 300);
    let results = [];
    try { results = await A36.freeSearch(query, A36.lang); } catch (e) {}
    const contents = buildContents(state.chat.messages);
    if (results.length) {
      const ctx = 'Web search results (free engines — answer using them and cite the URLs):\n\n' +
        results.map((r, i) => '[' + (i + 1) + '] ' + r.title + '\n' + r.text + '\nURL: ' + r.uri).join('\n\n');
      const last = contents[contents.length - 1];
      if (last && last.role === 'user') last.parts.push({ text: ctx });
      else contents.push({ role: 'user', parts: [{ text: ctx }] });
    }
    const body = {
      contents,
      systemInstruction: { parts: [{ text: systemInstruction() }] },
      generationConfig: Object.assign({ temperature: 0.7, maxOutputTokens: 8192 }, thinkingConfig(state.model))
    };
    delete body.generationConfig.thinkingLevel;
    delete body.generationConfig.thinkingBudget;
    return runChatRetry(key, body, results.map((r) => ({ uri: r.uri, title: r.title })));
  }

  async function runChatRetry(key, body, extraGrounding) {
    const el = pendingEl(state.search ? A36.t('searching') : A36.t('thinking'));
    const content = $('.msg-content', el);
    state.abort = new AbortController();
    setStreaming(true);
    let acc = '', lastRender = 0;
    try {
      const res = await A36.API.chatStream(key, state.model, body, {
        signal: state.abort.signal,
        onText: (d, full) => { acc = full; const n = Date.now(); if (n - lastRender > 110) { lastRender = n; content.innerHTML = A36.Render.md(acc); scrollToEnd(); } }
      });
      if (!acc) throw Object.assign(new Error('empty'), { code: 'EMPTY' });
      const g = (res.grounding && res.grounding.groundingChunks ? res.grounding.groundingChunks.filter((c) => c.web).map((c) => ({ uri: c.web.uri, title: c.web.title })) : []).concat(extraGrounding || []);
      const m = { role: 'model', text: acc, ts: Date.now(), grounding: g };
      state.chat.messages.push(m);
      el.replaceWith(msgEl(m, state.chat.messages.length - 1));
      await A36.Render.finalize($('.msg-content', $('#messages').lastElementChild));
      renderFollowups($('#messages').lastElementChild, m);
      persistChat(); scrollToEnd();
    } catch (e) {
      if (e.name === 'AbortError') { el.remove(); toast(A36.t('stopped'), 'info'); }
      else {
        const m = { role: 'model', text: '', error: e.code === 'EMPTY' ? A36.t('emptyResponse') : friendlyError(e), ts: Date.now() };
        state.chat.messages.push(m);
        el.replaceWith(msgEl(m, state.chat.messages.length - 1));
        persistChat();
      }
    } finally { setStreaming(false); state.abort = null; }
  }
