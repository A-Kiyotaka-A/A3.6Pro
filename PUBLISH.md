# نشر A3.6Pro على GitHubPages — دليل سريع
# Publishing A3.6Pro to GitHub Pages — quick guide

## العربية

### الطريقة 1 — عبر جلسة Qwen جديدة (الأسهل)
افتح جلسة جديدة وأرفق مجلد المشروع، ثم اكتب:
> «انشر هذا المشروع في مستودع GitHub باسم A وفعّل GitHub Pages»
وافق على طلبات الأذونات عند ظهورها فورًا (إنشاء المستودع، رفع الملفات).

### الطريقة 2 — يدويًا من موقع GitHub (بدون أوامر)
1. ادخل إلى https://github.com/new وأنشئ مستودعًا باسم **A3.6Pro** واجعله **Public**.
2. من صفحة المستودع: **Add file → Upload files**، واسحب **كل محتويات هذا المجلد** (index.html، css، js، assets، manifest.webmanifest، sw.js، README.md، LICENSE، ومجلد .github كاملًا).
   - ملاحظة: لإظهار مجلد `.github` في نظامك فعّل «إظهار الملفات المخفية».
3. اضغط **Commit changes**.
4. سير العمل `Deploy A3.6Pro to GitHub Pages` سيعمل تلقائيًا ويُفعّل Pages بنفسه (دقيقة تقريبًا).
5. رابط موقعك الدائم المجاني: `https://USERNAME.github.io/A3.6Pro/`
   ( تجده أيضًا في Settings → Pages أو في تبويب Actions ).

### الطريقة 3 — عبر Git
```bash
cd A
git init -b main
git add .
git commit -m "A3.6Pro — initial release"
git remote add origin https://github.com/USERNAME/A3.6Pro.git
git push -u origin main
```

### بعد النشر
- افتح الموقع، الصق مفتاح Gemini API في **الإعدادات ← مفتاح API** واضغط «فحص».
- **لا ترفع مفتاحك إلى المستودع أبدًا** — الموقع يحفظه في متصفحك فقط.
- تسجيل دخول Google اختياري: أنشئ OAuth Client ID وأضف `https://USERNAME.github.io` إلى Authorized origins (تفاصيل في README).

---

## English

### Option 1 — new Qwen session (easiest)
Attach this project folder in a fresh session and ask:
> "Publish this project to a GitHub repo named A and enable GitHub Pages."
Approve the permission prompts immediately when they appear.

### Option 2 — manual via github.com (no commands)
1. Create a **public** repo named **A3.6Pro** at https://github.com/new.
2. **Add file → Upload files** and drag **all contents of this folder**
   (index.html, css/, js/, assets/, manifest.webmanifest, sw.js, README.md, LICENSE, and the full `.github/` folder — enable "show hidden files" in your OS).
3. Commit. The included workflow auto-enables Pages and deploys (~1 min).
4. Permanent free URL: `https://USERNAME.github.io/A3.6Pro/` (also under Settings → Pages).

### Option 3 — Git
```bash
cd A
git init -b main
git add .
git commit -m "A3.6Pro — initial release"
git remote add origin https://github.com/USERNAME/A3.6Pro.git
git push -u origin main
```

### After publishing
Paste your Gemini API key in **Settings → API key** (stored only in your browser — never commit it).
Optional Google sign-in: create an OAuth Client ID and add your Pages origin to Authorized origins (see README).