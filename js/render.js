/* A3.6Pro — rendering pipeline: Markdown → sanitize → code highlight, KaTeX math, Mermaid diagrams, Chart.js curves, tables, colored text */
window.A36 = window.A36 || {};

(function () {
  const _scripts = {};
  function loadScript(url) {
    if (_scripts[url]) return _scripts[url];
    _scripts[url] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { delete _scripts[url]; reject(new Error('load failed: ' + url)); };
      document.head.appendChild(s);
    });
    return _scripts[url];
  }
  A36.loadScript = loadScript;

  marked.setOptions({ gfm: true, breaks: true });

  const PURIFY_CFG = {
    ADD_ATTR: ['target', 'rel', 'dir', 'align', 'style'],
    ADD_TAGS: ['span'],
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'srcdoc']
  };

  A36.Render = {
    md(text) {
      const raw = marked.parse(A36.Render.inlineMarks(text || ''));
      return DOMPurify.sanitize(raw, PURIFY_CFG);
    },

    /* ==highlight== and [[framed note]] outside code spans/fences */
    inlineMarks(t) {
      const parts = String(t).split(/(```[\s\S]*?```|`[^`\n]*`)/g);
      return parts.map((seg, i) => (i % 2 ? seg : seg
        .replace(/==([^=\n]+)==/g, '<mark class="hl">$1</mark>')
        .replace(/\[\[([^\]\n]+)\]\]/g, '<span class="frame">$1</span>'))).join('');
    },

    escape(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    },

    _charts: new Map(),
    destroyCharts() {
      A36.Render._charts.forEach((c) => { try { c.destroy(); } catch (e) {} });
      A36.Render._charts.clear();
    },

    /* Full post-processing of a finished model message container. */
    async finalize(container) {
      // links: external, safe
      container.querySelectorAll('a[href]').forEach((a) => {
        a.target = '_blank'; a.rel = 'noopener noreferrer';
      });
      // tables: scroll wrapper
      container.querySelectorAll('table').forEach((t) => {
        if (t.parentElement && t.parentElement.classList.contains('table-wrap')) return;
        const w = document.createElement('div');
        w.className = 'table-wrap';
        t.parentNode.insertBefore(w, t);
        w.appendChild(t);
      });
      // code blocks
      const blocks = Array.from(container.querySelectorAll('pre > code'));
      const mermaidNodes = [];
      const chartJobs = [];
      for (const code of blocks) {
        const pre = code.parentElement;
        const cls = code.className || '';
        const lang = (cls.match(/language-([\w-]+)/) || [])[1] || '';
        const src = code.textContent;
        if (lang === 'mermaid') {
          const box = document.createElement('div');
          box.className = 'diagram-box';
          pre.replaceWith(box);
          mermaidNodes.push({ box, src });
          continue;
        }
        if (lang === 'chart' || lang === 'chartjs') {
          const box = document.createElement('div');
          box.className = 'chart-box';
          pre.replaceWith(box);
          chartJobs.push({ box, src });
          continue;
        }
        // highlight + copy header
        try { if (lang && hljs.getLanguage(lang)) hljs.highlightElement(code); else hljs.highlightElement(code); } catch (e) {}
        const wrap = document.createElement('div');
        wrap.className = 'code-wrap';
        pre.parentNode.insertBefore(wrap, pre);
        const head = document.createElement('div');
        head.className = 'code-head';
        head.innerHTML = '<span class="code-lang">' + A36.Render.escape(lang || 'code') + '</span>';
        const btn = document.createElement('button');
        btn.className = 'code-copy';
        btn.innerHTML = A36.icon('copy', 14) + '<span>' + A36.Render.escape(A36.t('copy')) + '</span>';
        btn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(src);
            btn.innerHTML = A36.icon('check', 14) + '<span>' + A36.Render.escape(A36.t('copied')) + '</span>';
            setTimeout(() => { btn.innerHTML = A36.icon('copy', 14) + '<span>' + A36.Render.escape(A36.t('copy')) + '</span>'; }, 1600);
          } catch (e) {}
        });
        head.appendChild(btn);
        wrap.appendChild(head);
        wrap.appendChild(pre);
      }
      // math
      try {
        renderMathInElement(container, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '\\[', right: '\\]', display: true },
            { left: '\\(', right: '\\)', display: false },
            { left: '$', right: '$', display: false }
          ],
          throwOnError: false,
          ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option']
        });
      } catch (e) {}
      // images inside markdown → lightbox
      container.querySelectorAll('img').forEach((img) => {
        img.loading = 'lazy';
        img.addEventListener('click', () => A36.Media.open(img.src, 'image'));
      });
      // mermaid (lazy)
      if (mermaidNodes.length) {
        try {
          await loadScript('https://cdn.jsdelivr.net/npm/mermaid@11.4.0/dist/mermaid.min.js');
          const dark = document.documentElement.dataset.theme !== 'light';
          mermaid.initialize({
            startOnLoad: false, securityLevel: 'strict',
            theme: dark ? 'dark' : 'neutral',
            fontFamily: getComputedStyle(document.body).fontFamily
          });
          for (let i = 0; i < mermaidNodes.length; i++) {
            const { box, src } = mermaidNodes[i];
            try {
              const { svg } = await mermaid.render('mmd-' + A36.uid().slice(0, 8) + '-' + i, src);
              box.innerHTML = svg;
            } catch (e) {
              box.innerHTML = '<div class="block-error">' + A36.Render.escape(A36.t('mermaidError')) + '</div><pre>' + A36.Render.escape(src) + '</pre>';
              const stray = document.getElementById('dmermaid-' + i);
              if (stray) stray.remove();
            }
          }
        } catch (e) {
          mermaidNodes.forEach(({ box, src }) => { box.innerHTML = '<pre>' + A36.Render.escape(src) + '</pre>'; });
        }
      }
      // charts (lazy)
      if (chartJobs.length) {
        try {
          await loadScript('https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js');
          const css = getComputedStyle(document.documentElement);
          const accent = css.getPropertyValue('--accent').trim() || '#8b5cf6';
          const textColor = css.getPropertyValue('--text').trim() || '#eee';
          const gridColor = css.getPropertyValue('--border').trim() || 'rgba(255,255,255,.1)';
          for (const { box, src } of chartJobs) {
            try {
              const cfg = JSON.parse(src);
              if (!cfg || !cfg.type || !cfg.data) throw new Error('bad config');
              cfg.options = cfg.options || {};
              cfg.options.responsive = true;
              cfg.options.maintainAspectRatio = false;
              cfg.options.color = textColor;
              cfg.options.plugins = cfg.options.plugins || {};
              cfg.options.plugins.legend = Object.assign({ labels: { color: textColor } }, cfg.options.plugins.legend || {});
              if (cfg.type !== 'pie' && cfg.type !== 'doughnut' && cfg.type !== 'radar' && cfg.type !== 'polarArea') {
                cfg.options.scales = cfg.options.scales || {};
                for (const ax of ['x', 'y']) {
                  cfg.options.scales[ax] = Object.assign({ ticks: { color: textColor }, grid: { color: gridColor } }, cfg.options.scales[ax] || {});
                }
              }
              (cfg.data.datasets || []).forEach((ds, i) => {
                if (!ds.borderColor && (cfg.type === 'line' || cfg.type === 'radar')) ds.borderColor = accent;
                if (!ds.backgroundColor) {
                  ds.backgroundColor = cfg.type === 'line' ? accent + '33' : (cfg.type === 'bar' ? accent + 'cc' : undefined);
                }
                if (cfg.type === 'line' && ds.fill === undefined) ds.fill = true;
                if (cfg.type === 'line' && ds.tension === undefined) ds.tension = 0.35;
              });
              const canvas = document.createElement('canvas');
              box.appendChild(canvas);
              const old = A36.Render._charts.get(canvas);
              if (old) old.destroy();
              const chart = new Chart(canvas.getContext('2d'), cfg);
              A36.Render._charts.set(canvas, chart);
            } catch (e) {
              box.innerHTML = '<div class="block-error">' + A36.Render.escape(A36.t('chartError')) + '</div><pre>' + A36.Render.escape(src) + '</pre>';
            }
          }
        } catch (e) {
          chartJobs.forEach(({ box, src }) => { box.innerHTML = '<pre>' + A36.Render.escape(src) + '</pre>'; });
        }
      }
      // on-demand web photo galleries from [WIKI_IMG: ...] tags
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      const queries = [];
      nodes.forEach((tn) => {
        const re = /\[WIKI_IMG:\s*([^\]]+)\]/g;
        let m;
        while ((m = re.exec(tn.nodeValue))) {
          const q = m[1].trim();
          if (queries.length < 7 && !queries.includes(q)) queries.push(q);
        }
        tn.nodeValue = tn.nodeValue.replace(/\[WIKI_IMG:\s*[^\]]+\]/g, '');
      });
      if (queries.length) {
        const gal = document.createElement('div');
        gal.className = 'wiki-gallery';
        container.appendChild(gal);
        for (const q of queries) {
          try {
            const items = await A36.Wiki.search(q, 2);
            items.forEach((it) => {
              const fig = document.createElement('figure');
              const im = document.createElement('img');
              im.src = it.thumb; im.loading = 'lazy'; im.alt = it.title || q;
              im.addEventListener('click', () => A36.Media.open(it.full, 'image'));
              const cap = document.createElement('figcaption');
              cap.textContent = it.title || q;
              fig.appendChild(im); fig.appendChild(cap);
              gal.appendChild(fig);
            });
          } catch (e) {}
        }
        if (!gal.children.length) gal.remove();
      }
      // charts & diagrams open in the Media Studio
      container.querySelectorAll('.chart-box canvas').forEach((cv) => {
        cv.style.cursor = 'zoom-in';
        cv.addEventListener('click', () => A36.Media.open(cv.toDataURL('image/png'), 'image'));
      });
      container.querySelectorAll('.diagram-box').forEach((box) => {
        box.style.cursor = 'zoom-in';
        box.addEventListener('click', () => {
          const svg = box.querySelector('svg');
          if (!svg) return;
          const xml = new XMLSerializer().serializeToString(svg);
          A36.Media.open('data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(xml))), 'image');
        });
      });
    }
  };
})();