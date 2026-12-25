(function () {
  if (window.__aszAutoTranslatorLoaded) return;
  window.__aszAutoTranslatorLoaded = true;

  const LS_LANG = "asz:auto-lang";
  const LANGS = [
    { code: "en", label: "English" },
    { code: "hi", label: "हिन्दी (Hindi)" },
    { code: "ur", label: "اردو (Urdu)" },
    { code: "mr", label: "मराठी (Marathi)" },
    { code: "bn", label: "বাংলা (Bengali)" },
    { code: "ta", label: "தமிழ் (Tamil)" },
    { code: "te", label: "తెలుగు (Telugu)" },
    { code: "kn", label: "ಕನ್ನಡ (Kannada)" }
  ];

  const st = document.createElement("style");
  st.textContent = `
    #asz-lang-bar {
      position: fixed !important;
      right: 8px !important;
      bottom: 62px !important;
      z-index: 9999 !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 4px !important;
      padding: 4px 6px !important;
      border-radius: 8px !important;
      background: #0f172a !important;
      color: #ffffff !important;
      border: 1px solid #334155 !important;
      box-shadow: 0 2px 8px rgba(0,0,0,0.25) !important;
    }
    #asz-lang-select {
      background: #ffffff !important;
      color: #0f172a !important;
      border: none !important;
      border-radius: 5px !important;
      padding: 3px 6px !important;
      font-size: 13px !important;
    }
    #asz-gt-hidden {
      position: fixed !important;
      left: -9999px !important;
      top: -9999px !important;
      width: 1px !important;
      height: 1px !important;
      overflow: hidden !important;
    }
    .goog-te-banner-frame.skiptranslate,
    iframe.goog-te-banner-frame {
      display: none !important;
    }
    body {
      top: 0 !important;
    }
  `;
  document.head.appendChild(st);

  // Protect SVG diagrams, formulas, code, and palette numbers from distortion
  function markNoTranslate() {
    document.querySelectorAll("svg, code, pre, .qp-dot, [data-qp-state]").forEach((el) => {
      el.setAttribute("translate", "no");
      el.classList.add("notranslate");
    });
  }

  // Fallback widget loader for mobile and browsers without built-in Translator API
  let gtLoading = false;
  function applyGoogleWidget(targetCode) {
    document.cookie = `googtrans=/en/${targetCode}; path=/`;
    const triggerSelect = () => {
      const combo = document.querySelector(".goog-te-combo");
      if (!combo) return false;
      combo.value = targetCode;
      combo.dispatchEvent(new Event("change"));
      return true;
    };

    if (triggerSelect()) return;
    if (gtLoading) return;
    gtLoading = true;

    let holder = document.getElementById("asz-gt-hidden");
    if (!holder) {
      holder = document.createElement("div");
      holder.id = "asz-gt-hidden";
      document.body.appendChild(holder);
    }
    window.googleTranslateElementInit = function () {
      if (!window.google || !window.google.translate) return;
      new window.google.translate.TranslateElement(
        {
          pageLanguage: "en",
          includedLanguages: LANGS.map((l) => l.code).join(","),
          autoDisplay: false
        },
        "asz-gt-hidden"
      );
      let tries = 0;
      const timer = setInterval(() => {
        tries++;
        if (triggerSelect() || tries > 20) clearInterval(timer);
      }, 250);
    };
    const s = document.createElement("script");
    s.src = "https://google.com";
    document.head.appendChild(s);
  }

  // On-device browser Translator API (Chrome 138+ / Edge 148+ desktop)
  const originals = new WeakMap();
  const translators = new Map();

  async function translateWithBuiltIn(targetCode) {
    if (!("Translator" in self)) return false;
    try {
      const opts = { sourceLanguage: "en", targetLanguage: targetCode };
      const avail = await self.Translator.availability(opts);
      if (avail === "unavailable") return false;
      let tr = translators.get(targetCode);
      if (!tr) {
        tr = await self.Translator.create(opts);
        translators.set(targetCode, tr);
      }
      const root = document.getElementById("exam-viewport") || document.body;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const nodes = [];
      let n;
      while ((n = walker.nextNode())) {
        const parent = n.parentElement;
        if (!parent || parent.closest("script, style, svg, code, pre, .notranslate, #asz-lang-bar")) continue;
        const raw = originals.has(n) ? originals.get(n) : n.nodeValue;
        if (!raw || raw.trim().length < 2 || /^[\d\s:./+\-%()]+$/.test(raw)) continue;
        if (!originals.has(n)) originals.set(n, raw);
        nodes.push(n);
      }
      for (const node of nodes) {
        const src = originals.get(node);
        node.nodeValue = await tr.translate(src);
      }
      return true;
    } catch {
      return false;
    }
  }

  function restoreOriginals() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (originals.has(n)) n.nodeValue = originals.get(n);
    }
    document.cookie = "googtrans=/en/en; path=/";
    const combo = document.querySelector(".goog-te-combo");
    if (combo) {
      combo.value = "en";
      combo.dispatchEvent(new Event("change"));
    }
  }

  async function setLanguage(code) {
    try {
      localStorage.setItem(LS_LANG, code);
    } catch {}
    markNoTranslate();
    if (code === "en") {
      restoreOriginals();
      return;
    }
    const ok = await translateWithBuiltIn(code);
    if (!ok) {
      applyGoogleWidget(code);
    }
  }

  function mountBar() {
    if (document.getElementById("asz-lang-bar")) return;
    const bar = document.createElement("div");
    bar.id = "asz-lang-bar";
    bar.className = "notranslate";
    bar.setAttribute("translate", "no");

    const lbl = document.createElement("span");
    lbl.textContent = "Lang:";
    lbl.style.fontSize = "12px";

    const sel = document.createElement("select");
    sel.id = "asz-lang-select";
    LANGS.forEach((l) => {
      const opt = document.createElement("option");
      opt.value = l.code;
      opt.textContent = l.label;
      sel.appendChild(opt);
    });

    let saved = "en";
    try {
      saved = localStorage.getItem(LS_LANG) || "en";
    } catch {}
    sel.value = saved;

    sel.addEventListener("change", () => setLanguage(sel.value));
    bar.appendChild(lbl);
    bar.appendChild(sel);
    document.body.appendChild(bar);

    if (saved && saved !== "en") {
      setTimeout(() => setLanguage(saved), 700);
    }
  }

  // Re-translate automatically when next question loads
  let lastTextSig = "";
  setInterval(() => {
    markNoTranslate();
    mountBar();
    let saved = "en";
    try {
      saved = localStorage.getItem(LS_LANG) || "en";
    } catch {}
    if (saved === "en") return;
    const qBox = document.getElementById("question-container") || document.getElementById("exam-viewport");
    if (!qBox) return;
    const sig = (qBox.textContent || "").slice(0, 80);
    if (sig && sig !== lastTextSig) {
      lastTextSig = sig;
      translateWithBuiltIn(saved);
    }
  }, 1000);
})();
