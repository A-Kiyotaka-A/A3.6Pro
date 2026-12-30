(function initA36Polish() {
  const topInstall = document.getElementById("topInstallBtn");
  const aboutInstall = document.getElementById("installBtn2");

  async function triggerRealInstall() {
    const promptEvt = window.__deferredInstallPrompt;
    if (promptEvt) {
      promptEvt.prompt();
      const res = await promptEvt.userChoice;
      if (res && res.outcome === "accepted") {
        window.__deferredInstallPrompt = null;
        if (topInstall) topInstall.hidden = true;
      }
      return true;
    }
    return false;
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    window.__deferredInstallPrompt = e;
    if (topInstall) topInstall.hidden = false;
  });

  if (window.__deferredInstallPrompt && topInstall) topInstall.hidden = false;

  if (topInstall) {
    topInstall.addEventListener("click", (e) => { e.stopImmediatePropagation(); triggerRealInstall(); }, true);
  }
  if (aboutInstall) {
    aboutInstall.addEventListener("click", async (e) => {
      if (await triggerRealInstall()) e.stopImmediatePropagation();
    }, true);
  }

  if ("speechSynthesis" in window) {
    let cachedVoices = new Array();
    const loadVoices = () => { cachedVoices = window.speechSynthesis.getVoices() || new Array(); };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = function (utterance) {
      if (utterance && utterance.text && /[\u0600-\u06FF]/.test(utterance.text)) {
        utterance.lang = "ar-SA";
        const arVoice = cachedVoices.find((v) => v.lang && v.lang.toLowerCase().startsWith("ar"));
        if (arVoice) utterance.voice = arVoice;
      }
      return origSpeak(utterance);
    };
  }

  const inputEl = document.getElementById("input");
  if (inputEl) {
    inputEl.addEventListener("input", () => {
      document.querySelectorAll(".followups, .follow-ups, .followup-list").forEach((el) => { el.style.display = "none"; });
    });
  }
})();
