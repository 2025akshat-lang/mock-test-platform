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
    #asz-nav-lang-btn {
      background: transparent !important;
      border: none !important;
      padding: 4px 6px !important;
      margin: 0 !important;
      display: inline-flex !important;
      flex-direction: column !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 2px !important;
      color: #475569 !important;
      font-size: 11px !important;
      font-weight: 500 !important;
      line-height: 1.1 !important;
      cursor: pointer !important;
      flex: 1 1 0 !important;
      min-width: 0 !important;
    }
    #asz-nav-lang-btn.active {
      color: #2563eb !important;
    }
    #asz-footer-lang-btn {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 36px !important;
      height: 36px !important;
      padding: 0 !important;
      margin: 0 2px 0 0 !important;
      border: 1px solid #cbd5e1 !important;
      border-radius: 8px !important;
      background: #ffffff !important;
      color: #1e293b !important;
      cursor: pointer !important;
      flex: 0 0 auto !important;
    }
    #asz-footer-lang-btn svg { width: 18px !important; height: 18px !important; display: block !important; }
    #asz-nav-lang-btn svg {
      width: 20px !important;
      height: 20px !important;
      display: block !important;
    }
    #asz-lang-popover {
      position: fixed !important;
      left: 50% !important;
      bottom: 64px !important;
      transform: translateX(-50%) !important;
      z-index: 10000 !important;
      width: 190px !important;
      max-height: 55vh !important;
      overflow-y: auto !important;
      background: #ffffff !important;
      color: #0f172a !important;
      border: 1px solid #cbd5e1 !important;
      border-radius: 10px !important;
      padding: 6px !important;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.2) !important;
      display: none !important;
    }
    #asz-lang-popover.open {
      display: block !important;
    }
    .asz-lang-opt {
      width: 100% !important;
      text-align: left !important;
      background: transparent !important;
      border: none !important;
      border-radius: 6px !important;
      padding: 7px 9px !important;
      font-size: 13px !important;
      color: #0f172a !important;
      cursor: pointer !important;
      display: flex !important;
      justify-content: space-between !important;
      align-items: center !important;
    }
    .asz-lang-opt.selected {
      background: #eff6ff !important;
      color: #1d4ed8 !important;
      font-weight: 600 !important;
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

  function markNoTranslate() {
    document.querySelectorAll("svg, code, pre, .qp-dot, [data-qp-state]").forEach((el) => {
      el.setAttribute("translate", "no");
      el.classList.add("notranslate");
    });
  }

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
        if (!parent || parent.closest("script, style, svg, code, pre, .notranslate, #asz-lang-popover, #asz-nav-lang-btn")) continue;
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

  function getSavedLang() {
    try {
      return localStorage.getItem(LS_LANG) || "en";
    } catch {
      return "en";
    }
  }

  function refreshMenuState() {
    const saved = getSavedLang();
    const btn = document.getElementById("asz-nav-lang-btn");
    if (btn) btn.classList.toggle("active", saved !== "en");
    document.querySelectorAll(".asz-lang-opt").forEach((el) => {
      const active = el.getAttribute("data-lang") === saved;
      el.classList.toggle("selected", active);
      const tick = el.querySelector(".asz-tick");
      if (tick) tick.textContent = active ? "✓" : "";
    });
  }

  async function setLanguage(code) {
    try {
      localStorage.setItem(LS_LANG, code);
    } catch {}
    refreshMenuState();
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

  function ensurePopover() {
    let pop = document.getElementById("asz-lang-popover");
    if (pop) return pop;
    pop = document.createElement("div");
    pop.id = "asz-lang-popover";
    pop.className = "notranslate";
    pop.setAttribute("translate", "no");

    LANGS.forEach((l) => {
      const opt = document.createElement("button");
      opt.type = "button";
      opt.className = "asz-lang-opt";
      opt.setAttribute("data-lang", l.code);
      opt.innerHTML = `<span>${l.label}</span><span class="asz-tick"></span>`;
      opt.addEventListener("click", (ev) => {
        ev.stopPropagation();
        pop.classList.remove("open");
        setLanguage(l.code);
      });
      pop.appendChild(opt);
    });

    document.addEventListener("click", (ev) => {
      if (!ev.target.closest("#asz-lang-popover, #asz-nav-lang-btn, #asz-footer-lang-btn")) {
        pop.classList.remove("open");
      }
    });

    document.body.appendChild(pop);
    refreshMenuState();
    return pop;
  }

  function mountExamFooterLang() {
    const footer = document.getElementById("exam-footer");
    if (!footer) return;
    if (footer.style.display === "none") return;
    if (document.getElementById("asz-footer-lang-btn")) return;

    const btn = document.createElement("button");
    btn.id = "asz-footer-lang-btn";
    btn.type = "button";
    btn.className = "notranslate";
    btn.setAttribute("translate", "no");
    btn.setAttribute("aria-label", "Change language");
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9"></circle>
        <path d="M3 12h18"></path>
        <path d="M12 3a14 14 0 0 1 0 18"></path>
        <path d="M12 3a14 14 0 0 0 0 18"></path>
      </svg>`;
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const pop = ensurePopover();
      pop.classList.toggle("open");
      refreshMenuState();
    });
    footer.insertBefore(btn, footer.firstChild);
  }

  function mountBetweenReportsAndSaved() {
    const oldBar = document.getElementById("asz-lang-bar");
    if (oldBar) oldBar.remove();

    const cleanTxt = (el) => (el.textContent || "").replace(/[^a-zA-Z]/g, "").toLowerCase();
    const candidates = Array.from(document.querySelectorAll("button, a, [role='button'], [role='tab'], .nav-tab-item"));
    const savedList = candidates.filter((el) => cleanTxt(el) === "saved" && el.getBoundingClientRect().top > window.innerHeight - 130);

    for (const savedEl of savedList) {
      const parent = savedEl.parentElement;
      if (!parent) continue;
      if (parent.querySelector("#asz-nav-lang-btn")) return;

      const siblings = Array.from(parent.children);
      const midEl = siblings.find((el) => {
        const t = cleanTxt(el);
        return t === "reports" || t === "notes";
      });
      if (!midEl) continue;

      const btn = document.createElement("button");
      btn.id = "asz-nav-lang-btn";
      btn.type = "button";
      btn.className = "notranslate";
      btn.setAttribute("translate", "no");
      btn.setAttribute("aria-label", "Change language");
      btn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9"></circle>
          <path d="M3 12h18"></path>
          <path d="M12 3a14 14 0 0 1 0 18"></path>
          <path d="M12 3a14 14 0 0 0 0 18"></path>
        </svg>
        <span>Lang</span>
      `;
      btn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const pop = ensurePopover();
        pop.classList.toggle("open");
        refreshMenuState();
      });

      parent.insertBefore(btn, savedEl);
      ensurePopover();
      refreshMenuState();
      return;
    }
  }

  let lastTextSig = "";
  const initialLang = getSavedLang();
  if (initialLang && initialLang !== "en") {
    setTimeout(() => setLanguage(initialLang), 700);
  }

  // Language button (bottom nav + exam footer) hata diya gaya hai —
  // bottom nav me Home/Reports/Saved ko squeeze kar raha tha aur exam footer
  // me "Save & Next" ke upar chadh jata tha.
  function removeLangButtons() {
    const navBtn = document.getElementById("asz-nav-lang-btn");
    if (navBtn) navBtn.remove();
    const footBtn = document.getElementById("asz-footer-lang-btn");
    if (footBtn) footBtn.remove();
  }

  setInterval(() => {
    markNoTranslate();
    removeLangButtons();
    const saved = getSavedLang();
    if (saved === "en") return;
    const qBox = document.getElementById("question-container") || document.getElementById("exam-viewport");
    if (!qBox) return;
    const sig = (qBox.textContent || "").slice(0, 80);
    if (sig && sig !== lastTextSig) {
      lastTextSig = sig;
      translateWithBuiltIn(saved);
    }
  }, 800);
})();
