<div align="center">

<img src="assets/logo.png" width="120" alt="A3.6Pro logo">

# A3.6Pro

**منصة ذكاء اصطناعي فاخرة — طوّرها وصمّمها أنس زديرة (Anes Zedira)**
*A luxurious flagship AI platform — developed & architected by Anes Zedira.*

</div>

---

## 🌹 العربية

### المزايا
- 💬 **محادثة متدفقة** مع إيقاف/إعادة توليد/نسخ/نسخ الكود/إعجاب/قراءة صوتية، و**حذف مزدوج** (الرسالة + ردّها) مع شريط أحمر «تم إزالة الرسالة» قابل للإغلاق.
- 🧠 **تفكير عميق**: أكورديون قابل للتوسيع يعرض عملية التفكير.
- 🌐 **بحث الويب**: بحث مُؤسَّس + بديل مجاني (Wikipedia + DuckDuckGo) مع رقائق مصادر زرقاء قابلة للنقر.
- 🎨 **توليد الصور**: أبعاد (1:1، 16:9، 9:16، 4:3، 3:4) + سلسلة Flux (Pollinations) ← Stable Horde + **علامة مائية سوداء ملاصقة للزاوية السفلى اليمنى** بالشعار واسم A3.6Pro بلون التمييز.
- 🖼️ **صور داخل الرد**: وسوم `[WIKI_IMG: ...]` (حتى 7) تتحول لمعرض صور حقيقي من Wikimedia Commons وOpenverse.
- 🎛️ **استوديو وسائط ملء الشاشة**: فرشاة رسم (ألوان + حجم + تراجع)، تنزيل عالي الدقة، ومشغّل فيديو (الفرشاة مخفية للفيديو). يفتح الصور المولّدة والمرفقة والمنحنيات والمخططات.
- 📎 **قراءة الملفات**: PDF أصلي، DOCX، XLSX/CSV، PPTX، صوت، فيديو، +40 صيغة نصية/برمجية، مع تحقق صارم من base64 وMIME قبل الإرسال.
- 📊 جداول Markdown، منحنيات Chart.js، مخططات Mermaid، رياضيات KaTeX، تمييز `==نص==` وإطارات `[[ملاحظة]]` — **المخططات والجداول عند الطلب فقط**.
- 🌍 خمس لغات (عربية RTL كاملة، إنجليزية، فرنسية، يابانية، صينية) + **كشف تلقائي للغة أول رسالة**.
- 🎨 مظهر هجين (Gemini × Qwen): شريط إدخال حبّي الشكل، لوحات زجاجية كربونية، داكن/فاتح، **20 لون تمييز**، استدارة حواف، خطوط، حجم خط.
- 👤 **دخول Google** + وضع زائر، مع **عزل كامل للتخزين لكل حساب** (`A36Pro_DB_<email>` / `A36Pro_DB_guest`)، و**تعديل الاسم والصورة** بعد الدخول.
- 💾 IndexedDB غير محدود + بحث/تسمية/تصدير (Markdown/JSON)/استيراد/حذف.
- 📱 **PWA حقيقي** مع زر «تثبيت التطبيق» (beforeinstallprompt + إرشادات iOS).
- 🔑 **مجمع 5 مفاتيح مدمج** موازن للحمل (Round-Robin) مع **تبديل فوري صامت** عند 429/نفاد الحصة، وإخفاء النماذج المقفلة/فاشلة الحصة، وأسماء معروضة `A3.6Pro-<model>`. حقل مفتاح شخصي اختياري.

### التشغيل
افتح الموقع (GitHub Pages) أو قدّم `index.html` محليًا — **لا حاجة لإدخال مفتاح**: المجمع مدمج.
يمكنك إضافة مفتاحك الشخصي من الإعدادات ← الحساب.

> 🔐 **تنبيه أمان مهم:** مفاتيح الواجهة الأمامية قابلة للاستخراج من المتصفح بطبيعتها.
> المجمع مضمّن هنا بطلب المالك لهذا النشر؛ الكود مُموّه (XOR+base64) وليس تشفيرًا.
> إن أُسيء استخدام الحصة، دوّر المفاتيح من لوحة التحكم. مستودع GitHub العام يبقى نظيفًا
> عند الحقن عبر Secrets (انظر أدناه).

### النشر والنطاق الدائم المجاني
سير العمل `.github/workflows/deploy.yml` يفعّل Pages تلقائيًا وينشر عند كل دفع إلى `main`:
`https://USERNAME.github.io/A3.6Pro/`
لإبقاء المستودع العام نظيفًا من المفاتيح: أضف Secrets باسم `A36_KEY_1…A36_KEY_5`
فيُحقن `js/pool.js` وقت النشر فقط.

---

## 🌹 English

A serverless, production-grade AI web app branded **A3.6Pro**, developed by **Anes Zedira**.
Streaming chat with paired deletion + dismissible red banner, like/copy/code-copy/regenerate/TTS,
deep-thinking accordion, grounded web search with free Wikipedia/DuckDuckGo fallback and blue source chips,
image generation (aspect ratios, Flux→Stable Horde chain) with a flush bottom-right black badge watermark
(logo + wordmark in the active accent), in-chat `[WIKI_IMG: …]` photo galleries (Commons + Openverse, ≤7),
full-screen Media Studio (brush colors/size/undo, high-res download, video player without brush),
strict attachment validation (base64 + MIME, media only on its own turn), PDF/DOCX/XLSX/PPTX/audio/video parsing,
Markdown tables / Chart.js / Mermaid / KaTeX / `==highlight==` / `[[frame]]` (visuals on request only),
5 languages with first-message auto-detection and RTL, hybrid Gemini×Qwen glassmorphic carbon UI with pill composer,
20 soft accents, radius/font/size controls, Google sign-in + guest with per-account isolated IndexedDB
(`A36Pro_DB_<email>`), profile name/photo override, unlimited chats with search/rename/export/import,
true installable PWA with Install buttons, and an embedded 5-key round-robin pool with instant silent failover,
locked-model hiding and `A3.6Pro-<model>` display names. Optional personal key in Settings → Account.

**Security note:** front-end keys are inherently extractable; the embedded pool is obfuscated (XOR+base64),
not encrypted, and is included at the owner's request for this deployment. Rotate keys if quota is abused.
For a clean public repo, set repository secrets `A36_KEY_1…A36_KEY_5`; the workflow injects `js/pool.js`
at deploy time only.

**Deploy:** push to `main` → the included workflow auto-enables GitHub Pages →
permanent free URL `https://USERNAME.github.io/A3.6Pro/`.

### Project layout
```
index.html            app shell, 4-tab settings, Media Studio, favicon canvas
css/style.css         carbon glass design system + hybrid layer
js/config.js          5-key pool, rotation, failover, model health, naming
js/pool.js            deploy-time secret injection point (empty by default)
js/store.js           per-account IndexedDB + preferences + media validation
js/api.js             streaming/vision/image/search client with pool failover
js/wiki.js            keyless Commons + Openverse image search
js/media.js           Media Studio (brush/undo/download/video) + corner watermark
js/render.js          Markdown/KaTeX/Mermaid/Chart + marks + WIKI_IMG galleries
js/i18n.js            ar / en / fr / ja / zh
js/icons.js           inline SVG icon set
vendor/               marked, DOMPurify, highlight.js, KaTeX (+fonts) — offline-ready
assets/               logo.png (official), PWA icons
manifest.webmanifest  PWA manifest
sw.js                 service worker (precache + CDN stale-while-revalidate)
.github/workflows/    Pages deploy (+ optional secret pool injection)
```

### License
MIT — see [LICENSE](LICENSE).