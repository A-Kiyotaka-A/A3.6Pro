/* A3.6Pro — full-screen Media Studio (brush/undo/high-res download/video) + flush corner brand watermark */
window.A36 = window.A36 || {};

(function () {
  let ctx = null, canvas = null, video = null, overlay = null;
  let brushOn = false, drawing = false, brushColor = '#3b82f6', history = [], mediaType = 'image';

  function el(id) { return document.getElementById(id); }

  function coords(e) {
    const r = canvas.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: (cx - r.left) * (canvas.width / r.width), y: (cy - r.top) * (canvas.height / r.height) };
  }

  function loadImg(src, cors) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      if (cors) im.crossOrigin = 'anonymous';
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('load'));
      im.src = src;
    });
  }

  /* Draw the flush bottom-right jet-black badge with logo + wordmark in the active accent. */
  async function stamp(source) {
    let im;
    try { im = await loadImg(source, true); }
    catch (e) {
      try { im = await loadImg('https://images.weserv.nl/?url=' + encodeURIComponent(source.replace(/^https?:\/\//, '')), true); }
      catch (e2) { im = await loadImg(source, false); }
    }
    const c = document.createElement('canvas');
    c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    try {
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ffffff';
      const logo = await loadImg('assets/logo.png', false);
      const fs = Math.max(14, Math.round(c.height * 0.032));
      g.font = '700 ' + fs + 'px Inter, Cairo, sans-serif';
      const text = 'A3.6Pro';
      const tw = g.measureText(text).width;
      const pad = Math.round(fs * 0.62);
      const lh = Math.round(fs * 1.35);
      const bw = Math.ceil(pad * 2 + lh + pad * 0.6 + tw);
      const bh = Math.ceil(lh + pad * 1.15);
      const x = c.width - bw, y = c.height - bh, r = Math.round(bh * 0.32);
      g.beginPath();
      g.moveTo(x + r, y);
      g.lineTo(x + bw, y); g.lineTo(x + bw, y + bh); g.lineTo(x, y + bh); g.lineTo(x, y + r);
      g.quadraticCurveTo(x, y, x + r, y);
      g.closePath();
      g.fillStyle = '#000000';
      g.fill();
      g.drawImage(logo, x + pad, y + (bh - lh) / 2, lh, lh);
      g.fillStyle = accent === '#ffffff' || accent === '#e8ecf2' ? '#ffffff' : accent;
      g.textBaseline = 'middle';
      g.fillText(text, x + pad + lh + pad * 0.6, y + bh / 2 + 1);
      return c.toDataURL('image/png');
    } catch (e) {
      return source;
    }
  }

  function open(src, type) {
    overlay = el('studioOverlay'); canvas = el('studioCanvas'); video = el('studioVideo');
    if (!overlay || !canvas) return;
    ctx = canvas.getContext('2d');
    mediaType = type || 'image';
    brushOn = false; drawing = false; history = [];
    el('studioBrushBtn').classList.remove('active');
    el('studioBrushBar').hidden = true;
    el('studioUndo').hidden = true;
    if (mediaType === 'video') {
      canvas.hidden = true;
      el('studioBrushBtn').hidden = true;
      el('studioDownload').hidden = true;
      video.hidden = false; video.src = src; video.play().catch(() => {});
      overlay.hidden = false; requestAnimationFrame(() => overlay.classList.add('open'));
      return;
    }
    video.hidden = true; video.pause(); video.removeAttribute('src');
    el('studioBrushBtn').hidden = false;
    el('studioDownload').hidden = false;
    canvas.hidden = false;
    loadImg(src, true).catch(() => loadImg(src, false)).then((im) => {
      canvas.width = im.naturalWidth || 768;
      canvas.height = im.naturalHeight || 768;
      ctx.drawImage(im, 0, 0);
      history.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      overlay.hidden = false; requestAnimationFrame(() => overlay.classList.add('open'));
    }).catch(() => A36.toast && A36.toast('load failed', 'error'));
  }

  function close() {
    if (video) { video.pause(); video.removeAttribute('src'); }
    if (overlay) { overlay.classList.remove('open'); setTimeout(() => { overlay.hidden = true; }, 220); }
  }

  function init() {
    canvas = el('studioCanvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    el('studioClose').addEventListener('click', close);
    overlay = el('studioOverlay');
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    el('studioBrushBtn').addEventListener('click', () => {
      if (mediaType === 'video') return;
      brushOn = !brushOn;
      el('studioBrushBtn').classList.toggle('active', brushOn);
      el('studioBrushBar').hidden = !brushOn;
      el('studioUndo').hidden = !brushOn;
      canvas.style.cursor = brushOn ? 'crosshair' : 'default';
    });
    el('studioUndo').addEventListener('click', () => {
      if (history.length > 1) { history.pop(); ctx.putImageData(history[history.length - 1], 0, 0); }
    });
    el('studioDownload').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'A3.6Pro-' + Date.now() + '.png';
      document.body.appendChild(a); a.click(); a.remove();
    });
    document.querySelectorAll('.brush-dot').forEach((d) => d.addEventListener('click', () => {
      document.querySelectorAll('.brush-dot').forEach((x) => x.classList.remove('active'));
      d.classList.add('active'); brushColor = d.dataset.color;
    }));
    const start = (e) => {
      if (!brushOn) return;
      drawing = true;
      const p = coords(e);
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = Number(el('studioSize').value) * (canvas.width / 400);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    };
    const move = (e) => {
      if (!drawing || !brushOn) return;
      e.preventDefault();
      const p = coords(e);
      ctx.lineTo(p.x, p.y); ctx.stroke();
    };
    const end = () => {
      if (!drawing) return;
      drawing = false;
      history.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (history.length > 25) history.shift();
    };
    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', end);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay && !overlay.hidden) close(); });
  }

  A36.Media = { open, close, stamp, init };
})();