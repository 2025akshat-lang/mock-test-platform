// ============================================================
// 🔒 0. SAFE STORAGE (Fix #6, #2) - localStorage blocked ho to crash nahi
// ============================================================
const Store = {
  get(key, fallback = '') {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) {
      console.warn('Storage blocked:', e);
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (e) {
      console.warn('Storage blocked:', e);
      return false;
    }
  }
};

// ============================================================
// 🎮 1. CENTRAL CONTROL PANEL (Switch Board only)
// ============================================================
const ControlPanel = (() => {
  let activePanelId = 'mock-panel';
  const panelHooks = {}; // { panelId: { onShow, onHide } }

  // Har panel apne hooks yahan register karta hai (Fix #9, #13)
  function registerPanel(panelId, hooks) {
    panelHooks[panelId] = hooks || {};
  }

  function safeCall(fn, label) {
    if (typeof fn !== 'function') return;
    try { fn(); } catch (e) { console.error(`[${label}] failed:`, e); }
  }

  function init() {
    // Har module alag try/catch me: ek fail ho to baaki chalein (Fix #13)
    safeCall(() => MockPanel.init(), 'MockPanel.init');
    console.log("Central Control Panel: Modules hooked.");
  }

  function toggleSidebar() {
    const sidebar = document.getElementById('sidebar-menu');
    const overlay = document.getElementById('sidebar-overlay');
    if (sidebar && overlay) {
      sidebar.classList.toggle('open');
      overlay.classList.toggle('active');
    }
  }

  function switchPanel(panelId) {
    const prevId = activePanelId;

    if (prevId !== panelId) {
      const prev = panelHooks[prevId];
      if (prev) safeCall(prev.onHide, `${prevId}.onHide`);
    }

    activePanelId = panelId;
    

    document.querySelectorAll('.app-panel-wrapper').forEach(el => el.classList.remove('active'));
    const targetPanel = document.getElementById(panelId);
    if (targetPanel) targetPanel.classList.add('active');

    document.querySelectorAll('.sidebar-menu .menu-item').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.getElementById(`menu-btn-${panelId}`);
    if (activeBtn) activeBtn.classList.add('active');

    // sidebar ko band karo (pehle toggleSidebar() tha -> har panel switch par
    // sidebar khul jata tha agar pehle se band ho)
    const _sb = document.getElementById('sidebar-menu');
    const _ov = document.getElementById('sidebar-overlay');
    if (_sb) _sb.classList.remove('open');
    if (_ov) _ov.classList.remove('active');

    const next = panelHooks[panelId];
    if (next) safeCall(next.onShow, `${panelId}.onShow`);
  }

  return { init, toggleSidebar, switchPanel, registerPanel };
})();

// ============================================================
// 🚀 2. MOCK TEST PANEL (Safe Sandbox)
// ============================================================
const MockPanel = (() => {
  let manifestData = null;
  let currentSubCatTests = [];
  let navHistoryStack = [];
  let activeMainCat = null;
  let activeSubCat = null;

  let currentActiveTest = null;
  let rawQuizData = [];
  let currentQIdx = 0, overallTime = 1800, timerInterval = null;
  let examActive = false; // Fix #9: exam chal raha hai ya nahi
  let userState = [];
  let currentAttempt = null;   // attempt shown on the analysis screen
  let analysisFrom = 'tests';  // 'tests' or 'reports' — where Back returns
  let lastTick = 0, msLeft = 0;
  let revealedSolutions = new Set();
  // Fix #2: namespaced key (purani key se fallback)
  let registeredEmail = Store.get('mock:user_email', Store.get('user_email', ''));
  let currentSolutionIndex = 0;

  // Fix #14: sirf mock panel ke andar ke screens chhupao
  function showFailSafe(message) {
    document.querySelectorAll('#mock-panel .app-screen').forEach(el => el.style.display = 'none');
    const examHeader = document.getElementById('exam-header');
    if(examHeader) examHeader.style.display = 'none';
    const sectionTabs = document.getElementById('section-tabs');
    if(sectionTabs) sectionTabs.style.display = 'none';
    const examViewport = document.getElementById('exam-viewport');
    if(examViewport) examViewport.style.display = 'none';
    const examFooter = document.getElementById('exam-footer');
    if(examFooter) examFooter.style.display = 'none';

    const errDetail = document.getElementById('error-detail');
    if(errDetail) errDetail.innerText = message || "This section hasn't been added yet. Please check back soon.";
    const errScreen = document.getElementById('error-screen');
    if(errScreen) errScreen.style.display = 'flex';
  }

  // ---------- YEARS + IMP ----------
  function yearsList(q){
    if(!q) return [];
    if(Array.isArray(q.years)) return q.years.filter(Boolean);
    if(q.year) return [String(q.year)];
    return [];
  }
  function isImp(q){ return yearsList(q).length >= 2; }

  function yearsRowHtml(q, all){
    const ys = yearsList(q);
    if(!ys.length) return '';
    const show = all ? ys : ys.slice(0,2);
    const rest = all ? [] : ys.slice(2);
    const chips = show.map(y => `<span style="display:inline-block;font-size:11px;font-weight:700;color:#1d4ed8;background:#eff6ff;border:1px solid #dbeafe;border-radius:20px;padding:2px 8px;">${y}</span>`).join('');
    const more = rest.length ? `<button onclick="MockPanel.toggleYears(this)" data-rest="${rest.join('|')}" style="font-size:11px;font-weight:800;color:#fff;background:#2563eb;border:0;border-radius:20px;padding:2px 9px;cursor:pointer;">+${rest.length}</button>` : '';
    return `<div class="q-years" style="display:flex;gap:6px;justify-content:flex-end;align-items:center;flex-wrap:wrap;margin-top:10px;">${chips}${more}</div>`;
  }

  function toggleYears(btn){
    if(!btn) return;
    const rest = (btn.dataset.rest || '').split('|').filter(Boolean);
    const wrap = btn.parentNode;
    rest.forEach(y => {
      const s = document.createElement('span');
      s.style.cssText = 'display:inline-block;font-size:11px;font-weight:700;color:#1d4ed8;background:#eff6ff;border:1px solid #dbeafe;border-radius:20px;padding:2px 8px;';
      s.textContent = y;
      wrap.insertBefore(s, btn);
    });
    btn.remove();
  }

  function impBadge(q){
    return isImp(q)
      ? `<span style="display:inline-block;margin-left:8px;font-size:9.5px;font-weight:900;letter-spacing:.6px;color:#fff;background:#dc2626;border-radius:4px;padding:2px 6px;vertical-align:middle;">IMP</span>`
      : '';
  }

  // ---------- BACK ----------
  // Back goes one level up: Solutions tab -> Analysis tab -> test list. Home goes to the dashboard.
  function goBack(){
    const solutionsTab = document.getElementById('solutions-tab-content');
    if (solutionsTab && solutionsTab.style.display !== 'none') {
      switchAnalysisTab('analysis');
      return;
    }
    if (analysisFrom === 'reports') { openAttemptedList(); return; }
    exitToHome();
  }

  function goToHome() {
    examActive = false;
    clearInterval(timerInterval);

    const errScreen = document.getElementById('error-screen');
    if(errScreen) errScreen.style.display = 'none';

    const examHeader = document.getElementById('exam-header');
    if(examHeader) examHeader.style.display = 'none';
    const sectionTabs = document.getElementById('section-tabs');
    if(sectionTabs) sectionTabs.style.display = 'none';
    const examViewport = document.getElementById('exam-viewport');
    if(examViewport) examViewport.style.display = 'none';
    const examFooter = document.getElementById('exam-footer');
    if(examFooter) examFooter.style.display = 'none';
    const analysisScreen = document.getElementById('test-analysis-screen');
    if(analysisScreen) analysisScreen.style.display = 'none';
    const drawer = document.getElementById('question-palette-drawer');
    if(drawer) drawer.style.display = 'none';

    const reports = document.getElementById('reports-screen');
    if(reports) reports.style.display = 'none';
    const homeDash = document.getElementById('home-dashboard');
    if(homeDash) homeDash.style.display = 'flex';

    navHistoryStack = ['level-1'];
    activeMainCat = null;
    activeSubCat = null;

    const navHeader = document.getElementById('nav-header-bar');
    if(navHeader) navHeader.style.display = 'none';
    renderLevel1();

    const v1 = document.getElementById('view-level-1');
    const v2 = document.getElementById('view-level-2');
    const v3 = document.getElementById('view-level-3');
    if(v1) v1.style.display = 'grid';
    if(v2) v2.style.display = 'none';
    if(v3) v3.style.display = 'none';
  }

  async function init() {
    if (typeof DataLoader === 'undefined') {
      showFailSafe("DataLoader is not defined. Please check your script imports.");
      return;
    }
    const res = await DataLoader.getManifest();
    if (!res.ok) {
      showFailSafe("Couldn't load the exam list. Please check your connection and try again.");
      console.error(res.error);
      return;
    }
    manifestData = res.data;
    goToHome();
  }

  // Fix #9: Notes par switch karte hi timer pause, wapas aane par resume
  function pauseTimer() {
    if (timerInterval) tick();
    clearInterval(timerInterval);
    timerInterval = null;
  }

  function resumeTimer() {
    if (examActive && !timerInterval) startTimers();
  }

  function renderLevel1() {
    const container = document.getElementById('view-level-1');
    if (!container) return;
    if (!manifestData || !manifestData.categories || manifestData.categories.length === 0) {
      container.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:30px; font-weight:600;">No categories configured yet.</div>`;
      return;
    }
    container.innerHTML = manifestData.categories.map(cat => `
      <div class="menu-card" onclick="MockPanel.openLevel2('${cat.id}')">
        <div class="menu-card-left">
          <div class="menu-icon">${cat.icon || '📁'}</div>
          <div>
            <div class="menu-title">${cat.title}</div>
            <div class="menu-desc">${cat.desc || ''}</div>
          </div>
        </div>
        <div class="menu-arrow">➔</div>
      </div>
    `).join('');
  }

  function openLevel2(mainCatKey) {
    activeMainCat = mainCatKey;
    const catDetails = manifestData.categories.find(c => c.id === mainCatKey);

    if (!catDetails) {
      showFailSafe(`Category "${mainCatKey}" was not found in manifest.json.`);
      return;
    }

    const titleEl = document.getElementById('current-page-title');
    if(titleEl) titleEl.innerText = catDetails.title;
    const navHeader = document.getElementById('nav-header-bar');
    if(navHeader) navHeader.style.display = 'flex';

    const subContainer = document.getElementById('view-level-2');
    if(subContainer) {
      subContainer.innerHTML = catDetails.subCategories.map(sub => `
        <div class="sub-card" onclick="MockPanel.openLevel3('${sub.id}', '${sub.name.replace(/'/g, "\\'")}')">
          ${sub.name}
        </div>
      `).join('');
    }

    const v1 = document.getElementById('view-level-1');
    const v2 = document.getElementById('view-level-2');
    const v3 = document.getElementById('view-level-3');
    if(v1) v1.style.display = 'none';
    if(v2) v2.style.display = 'grid';
    if(v3) v3.style.display = 'none';

    navHistoryStack.push('level-2');
  }

  async function openLevel3(subCatId, subCatName) {
    activeSubCat = subCatId;
    const titleEl = document.getElementById('current-page-title');
    if(titleEl) titleEl.innerText = subCatName;

    const testsContainer = document.getElementById('view-level-3');
    const v1 = document.getElementById('view-level-1');
    const v2 = document.getElementById('view-level-2');
    const v3 = document.getElementById('view-level-3');

    if(v1) v1.style.display = 'none';
    if(v2) v2.style.display = 'none';
    if(v3) v3.style.display = 'flex';
    navHistoryStack.push('level-3');

    if(testsContainer) testsContainer.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:30px;">Loading tests…</div>`;

    const res = await DataLoader.getTestIndex(subCatId);

    if (!res.ok) {
      currentSubCatTests = [];
      if(testsContainer) testsContainer.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:30px; font-weight:600;">Upcoming Mock Tests will be added soon!</div>`;
      return;
    }

    currentSubCatTests = res.data || [];

    if (currentSubCatTests.length === 0) {
      if(testsContainer) testsContainer.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:30px; font-weight:600;">Upcoming Mock Tests will be added soon!</div>`;
    } else {
      if(testsContainer) {
        testsContainer.innerHTML = currentSubCatTests.map(m => `
          <div class="test-series-card">
            <div class="series-title">${m.title}</div>
            <div class="series-meta">
              <span>📝 ${m.questionCount} Qs</span>
              <span>⏱️ ${m.timeMins} Mins</span>
              <span>🎯 ${m.maxMarks} Marks</span>
            </div>
            <div class="series-action">
              <span class="card-badge ${m.badgeClass}">${m.badgeText}</span>
            <button class="btn btn-secondary" onclick="MockPanel.viewPreviousAttempt('${m.id}')">Results</button>
              <button class="btn btn-primary" onclick="MockPanel.startMock('${m.id}')">Start Test 🚀</button>
            </div>
          </div>
        `).join('');
      }
    }
  }

  function goBackStep() {
    navHistoryStack.pop();
    const currentView = navHistoryStack[navHistoryStack.length - 1];

    if (currentView === 'level-1' || !currentView) {
      goToHome();
    } else if (currentView === 'level-2') {
      openLevel2(activeMainCat);
      navHistoryStack.pop();
    }
  }

  function promptUserEmail() {
    const email = prompt("Enter account email to sync score & dispatch reports:", registeredEmail || "axat@prepzone.com");
    if (email) {
      registeredEmail = email;
      Store.set('mock:user_email', email);
      alert(`Account synced with: ${email}`);
    }
  }

  function normalizeQuestion(q) {
    return {
      ...q,
      marks: { pos: 1.0, neg: 0, ...(q.marks || {}) },
      timeAvg: q.timeAvg || "00:30",
      rightPct: q.rightPct || "--",
      explanation: q.explanation || "No explanation provided for this question yet."
    };
  }

  function renderMarkdownLite(text) {
    if (!text) return '';
    let html = String(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    const lines = html.split(/\r?\n/);
    const out = [];
    let inList = false;
    lines.forEach(line => {
      const trimmed = line.trim();
      const isBullet = /^[-*]\s+/.test(trimmed);
      if (isBullet) {
        if (!inList) { out.push('<ul class="sol-key-points">'); inList = true; }
        out.push('<li>' + trimmed.replace(/^[-*]\s+/, '') + '</li>');
      } else {
        if (inList) { out.push('</ul>'); inList = false; }
        if (trimmed.length) out.push('<p>' + trimmed + '</p>');
      }
    });
    if (inList) out.push('</ul>');
    return out.join('');
  }

  function renderMath(container) {
    if (!container) return;
    if (window.typesetMath) {
      requestAnimationFrame(() => window.typesetMath(container));
      return;
    }
    if (window.MathJax && typeof window.MathJax.typesetPromise === 'function') {
      requestAnimationFrame(() => {
        MathJax.typesetPromise([container]).catch(err => console.error('MathJax render failed:', err));
      });
    }
  }

  // ---------- INSTRUCTION MODAL (Default / Custom CBT / Pen-and-Paper OMR) ----------
  let instrLang = 'en';
  let pendingStart = null;
  let pendingTest = null;
  let loadedDefaultInstr = null;

  fetch('data/default-instructions.json')
    .then(r => (r.ok ? r.json() : null))
    .then(d => { if (Array.isArray(d) && d.length) loadedDefaultInstr = d; })
    .catch(() => {});

  const DEFAULT_INSTR_EN = [
    "This test carries negative marking exactly as shown for each question — check the marks shown before answering.",
    "Once the test starts, the timer cannot be paused. The test auto-submits when time runs out.",
    "Do not refresh or close this page during the test — your progress may be lost.",
    "Your answer is recorded only after you press 'Save & Next'.",
    "You can mark a question for review and revisit anytime before submitting using the Question Palette.",
    "Use of calculators, mobile phones, or any external material is not allowed."
  ];

  const DEFAULT_INSTR_HI = [
    "इस टेस्ट में प्रत्येक प्रश्न के लिए दिखाए गए अनुसार नेगेटिव मार्किंग है — उत्तर देने से पहले अंक जांच लें।",
    "टेस्ट शुरू होने के बाद टाइमर रोका नहीं जा सकता। समय समाप्त होने पर टेस्ट अपने-आप सबमिट हो जाएगा।",
    "टेस्ट के दौरान इस पेज को रिफ्रेश या बंद न करें।",
    "आपका उत्तर 'Save & Next' दबाने पर ही सुरक्षित होता है।",
    "आप किसी भी प्रश्न को रिव्यू के लिए मार्क करके सबमिट करने से पहले दोबारा देख सकते हैं।",
    "कैलकुलेटर, मोबाइल फोन या किसी भी बाहरी सामग्री का उपयोग वर्जित है।"
  ];

  const DEFAULT_INSTR_UR = [
    "اس ٹیسٹ میں ہر سوال کے لیے دکھائے گئے اصول کے مطابق منفی مارکنگ ہے۔",
    "ٹیسٹ شروع ہونے کے بعد ٹائمر روکا نہیں جا سکتا، وقت ختم ہونے پر ٹیسٹ خود بخود جمع ہو جائے گا۔",
    "ٹیسٹ کے دوران اس صفحے کو ریفریش یا بند نہ کریں۔",
    "آپ کا جواب صرف 'Save & Next' دبانے کے بعد محفوظ ہوتا ہے۔",
    "آپ کسی بھی سوال کو ریویو کے لیے نشان زد کر کے جمع کرنے سے پہلے دوبارہ دیکھ سکتے ہیں۔",
    "کیلکولیٹر، موبائل فون یا کسی بھی بیرونی مواد کا استعمال ممنوع ہے۔"
  ];

  const OMR_INSTR_EN = [
    "This is a digitized practice version of an exam conducted in pen-and-paper (OMR) mode. Enter any dummy integer Roll Number above (do not use personal details).",
    "Do not write your name or any mark of identification anywhere on the OMR Response Sheet in the actual exam.",
    "Each multiple-choice question carries 1 mark unless shown otherwise on the question screen.",
    "Space for rough work is provided at the beginning and end of the physical booklet.",
    "There is negative marking in Multiple Choice Questions: 0.25 mark is deducted for each wrong answer.",
    "Electronic gadgets such as mobile phones, calculators, or smart devices are strictly prohibited.",
    "Check the serial order of questions at the beginning of the test.",
    "In the physical exam, answers are marked on the separate OMR response sheet and handed over to the invigilator.",
    "Do not fold or wrinkle the physical OMR response sheet.",
    "Fill only one most appropriate circle completely for each question (A, B, C, or D)."
  ];

  const OMR_INSTR_HI = [
    "यह पेन-एंड-पेपर (OMR) मोड में होने वाली परीक्षा का डिजिटल अभ्यास संस्करण है। अभ्यास के लिए ऊपर कोई भी डमी पूर्णांक रोल नंबर भरें (निजी जानकारी न डालें)।",
    "वास्तविक परीक्षा की OMR शीट पर अपना नाम या कोई पहचान चिह्न न लिखें।",
    "जब तक स्क्रीन पर अलग न दिखाया जाए, प्रत्येक बहुविकल्पीय प्रश्न 1 अंक का है।",
    "मूल प्रश्न पुस्तिका के आरंभ और अंत में रफ कार्य के लिए स्थान दिया जाता है।",
    "बहुविकल्पीय प्रश्नों में नेगेटिव मार्किंग है: प्रत्येक गलत उत्तर के लिए 0.25 अंक काटे जाते हैं।",
    "मोबाइल फोन, कैलकुलेटर या किसी भी इलेक्ट्रॉनिक उपकरण का उपयोग पूर्णतः वर्जित है।",
    "परीक्षा शुरू करते समय प्रश्नों का क्रम जांच लें।",
    "मूल परीक्षा में उत्तर अलग OMR शीट पर भरकर निरीक्षक को जमा करने होते हैं।",
    "मूल OMR शीट को मोड़ें या सिकोड़ें नहीं।",
    "प्रत्येक प्रश्न के चार विकल्पों (A, B, C, D) में से केवल एक सही गोला पूरा भरें।"
  ];

  const OMR_INSTR_UR = [
    "یہ قلم اور کاغذ (OMR) موڈ میں ہونے والے امتحان کا ڈیجیٹل مشقی نسخہ ہے۔ اوپر کوئی بھی فرضی عددی رول نمبر درج کریں (ذاتی تفصیلات نہ لکھیں)۔",
    "اصل امتحان میں OMR جوابی شیٹ پر اپنا نام یا شناخت کا کوئی نشان نہ لکھیں۔",
    "اگر اسکرین پر مختلف نہ دکھایا جائے تو ہر کثیر الانتخابی سوال 1 نمبر کا ہے۔",
    "اصل سوالنامے کے شروع اور آخر میں رف کام کے لیے جگہ دی جاتی ہے۔",
    "کثیر الانتخابی سوالات میں منفی مارکنگ ہے: ہر غلط جواب پر 0.25 نمبر کاٹے جاتے ہیں۔",
    "موبائل فون، کیلکولیٹر یا کسی بھی الیکٹرانک آلے کا استعمال سختی سے ممنوع ہے۔",
    "امتحان کے آغاز میں سوالات کی ترتیب چیک کر لیں۔",
    "اصل امتحان میں جوابات علیحدہ OMR شیٹ پر نشان زد کر کے نگران کے حوالے کیے جاتے ہیں۔",
    "اصل OMR شیٹ کو موڑیں یا شکن نہ ڈالیں۔",
    "ہر سوال کے چار اختیارات (A, B, C, D) میں سے صرف ایک درست دائرہ مکمل بھریں۔"
  ];

  function isPaperOmrTest(test) {
    if (!test) return false;
    const mode = String(test.mode || test.paperMode || test.examMode || '').toLowerCase();
    if (mode === 'cbt') return false;
    if (mode === 'omr' || mode === 'paper' || mode === 'pen-paper' || test.requireDummyRoll === true) return true;
    const tag = String(test.id || test.file || test.section || '').toLowerCase();
    return tag.startsWith('jmi') || tag.includes('/jmi/') || tag.includes('jmi-');
  }

  function instrText(test, lang) {
    const omr = isPaperOmrTest(test);
    const hasEn = test && Array.isArray(test.instructions) && test.instructions.length;
    const hasHi = test && Array.isArray(test.instructions_hi) && test.instructions_hi.length;
    const hasUr = test && Array.isArray(test.instructions_ur) && test.instructions_ur.length;
    const fallbackEn = omr ? OMR_INSTR_EN : (loadedDefaultInstr || DEFAULT_INSTR_EN);
    const fallbackHi = omr ? OMR_INSTR_HI : DEFAULT_INSTR_HI;
    const fallbackUr = omr ? OMR_INSTR_UR : DEFAULT_INSTR_UR;
    if (lang === 'hi') return hasHi ? test.instructions_hi : (hasEn ? test.instructions : fallbackHi);
    if (lang === 'ur') return hasUr ? test.instructions_ur : (hasEn ? test.instructions : fallbackUr);
    return hasEn ? test.instructions : fallbackEn;
  }

  function renderInstrList() {
    const list = document.getElementById('instr-list');
    if (!list) return;
    const omr = isPaperOmrTest(pendingTest);
    const paperBox = document.getElementById('instr-paper-box');
    if (paperBox) paperBox.style.display = omr ? 'block' : 'none';
    const note = document.getElementById('instr-paper-note');
    if (note) {
      note.textContent = instrLang === 'hi'
        ? 'Original paper contains instructions (पेन-एंड-पेपर / OMR मोड)'
        : instrLang === 'ur'
          ? 'Original paper contains instructions (قلم اور کاغذ / OMR موڈ)'
          : 'Original paper contains instructions (Pen-and-Paper / OMR Mode)';
    }
    const arr = instrText(pendingTest, instrLang);
    list.dir = instrLang === 'ur' ? 'rtl' : 'ltr';
    list.style.paddingLeft = instrLang === 'ur' ? '0' : '20px';
    list.style.paddingRight = instrLang === 'ur' ? '20px' : '0';
    list.innerHTML = arr.map(x => `<li style="margin-bottom:6px;">${x}</li>`).join('');
    const btns = {
      en: document.getElementById('instr-lang-en'),
      hi: document.getElementById('instr-lang-hi'),
      ur: document.getElementById('instr-lang-ur')
    };
    Object.keys(btns).forEach(k => {
      const b = btns[k];
      if (!b) return;
      b.style.background = instrLang === k ? '#2563eb' : '#f1f5f9';
      b.style.color = instrLang === k ? '#fff' : '#0f172a';
    });
  }

  function showInstructions(test, onStart) {
    pendingTest = test;
    pendingStart = onStart;
    const modal = document.getElementById('instr-modal');
    if (!modal) { if (onStart) onStart(); return; }
    const rollInput = document.getElementById('instr-dummy-roll');
    const rollErr = document.getElementById('instr-roll-err');
    if (rollInput) rollInput.value = '';
    if (rollErr) rollErr.style.display = 'none';
    modal.style.display = 'flex';
    renderInstrList();
  }

  function setInstrLang(lang) {
    instrLang = (lang === 'hi' || lang === 'ur') ? lang : 'en';
    renderInstrList();
  }

  function closeInstructions() {
    const modal = document.getElementById('instr-modal');
    if (modal) modal.style.display = 'none';
    pendingStart = null;
    pendingTest = null;
  }

  function confirmStart() {
    if (isPaperOmrTest(pendingTest)) {
      const rollInput = document.getElementById('instr-dummy-roll');
      const rollErr = document.getElementById('instr-roll-err');
      const val = rollInput ? rollInput.value.trim() : '';
      if (!/^\d+$/.test(val)) {
        if (rollErr) {
          rollErr.textContent = instrLang === 'hi'
            ? 'पहले डमी रोल नंबर (केवल अंक, जैसे 12345) दर्ज करें'
            : instrLang === 'ur'
              ? 'پہلے فرضی رول نمبر (صرف اعداد، مثلاً 12345) درج کریں'
              : 'Enter the dummy roll number first';
          rollErr.style.display = 'block';
        }
        if (rollInput) rollInput.focus();
        return;
      }
      if (rollErr) rollErr.style.display = 'none';
    }
    const modal = document.getElementById('instr-modal');
    if (modal) modal.style.display = 'none';
    const fn = pendingStart;
    pendingStart = null;
    pendingTest = null;
    if (fn) fn();
  }

  async function startMock(testId) {
    const meta = currentSubCatTests.find(m => m.id === testId);
    if (!meta) {
      showFailSafe(`Test "${testId}" is no longer listed in this section.`);
      return;
    }

    const res = await DataLoader.getTest(activeSubCat, meta.file);
    if (!res.ok || !res.data || !Array.isArray(res.data.questions) || res.data.questions.length === 0) {
      showFailSafe("This test's question file is missing or invalid, so it can't be started right now.");
      console.error(res.error);
      return;
    }
    // index.json entry is what the test list shows, and it knows the file name
    currentActiveTest = { ...res.data, id: meta.id, file: meta.file, title: meta.title || res.data.title, timeMins: res.data.timeMins || meta.timeMins };
    const normalized = currentActiveTest.questions.map(normalizeQuestion);
    const sectionOrderMap = new Map();
    normalized.forEach(q => {
      if (!sectionOrderMap.has(q.section)) {
        sectionOrderMap.set(q.section, sectionOrderMap.size);
      }
    });
    rawQuizData = normalized.sort((a, b) => {
      return sectionOrderMap.get(a.section) - sectionOrderMap.get(b.section);
    });

    showInstructions(currentActiveTest, function () {
      document.getElementById('home-dashboard').style.display = 'none';
      document.getElementById('exam-header').style.display = 'flex';
      document.getElementById('section-tabs').style.display = 'flex';
      document.getElementById('exam-viewport').style.display = 'flex';
      const footer = document.getElementById('exam-footer');
      if(footer) footer.style.display = 'flex';
      reattemptTest();
    });
  }

  function exitToHome() {
    examActive = false;
    clearInterval(timerInterval);
    timerInterval = null;
    const overlay = document.getElementById('test-analysis-screen');
    if(overlay) overlay.style.display = 'none';
    document.getElementById('exam-header').style.display = 'none';
    document.getElementById('section-tabs').style.display = 'none';
    document.getElementById('exam-viewport').style.display = 'none';
    const footer = document.getElementById('exam-footer');
    if(footer) footer.style.display = 'none';
    document.getElementById('home-dashboard').style.display = 'flex';
  }

  function reattemptTest() {
    if (!currentActiveTest) return;
    const reports = document.getElementById('reports-screen');
    if(reports) reports.style.display = 'none';
    clearInterval(timerInterval);
    timerInterval = null;
    overallTime = currentActiveTest.timeMins * 60;
    currentQIdx = 0;
    userState = rawQuizData.map(() => ({ selectedOption: null, status: 'not-visited', timeMs: 0 }));
    currentQIdx = 0;
    msLeft = overallTime * 1000;
    setExamName(currentActiveTest.title);

    const analysisScreen = document.getElementById('test-analysis-screen');
    if(analysisScreen) analysisScreen.style.display = 'none';
    const homeDash = document.getElementById('home-dashboard');
    if(homeDash) homeDash.style.display = 'none';

    const examHeader = document.getElementById('exam-header');
    if(examHeader) examHeader.style.display = 'flex';
    const sectionTabs = document.getElementById('section-tabs');
    if(sectionTabs) sectionTabs.style.display = 'flex';
    const examViewport = document.getElementById('exam-viewport');
    if(examViewport) examViewport.style.display = 'flex';
    const examFooter = document.getElementById('exam-footer');
    if(examFooter) examFooter.style.display = 'flex';

    examActive = true;
    renderSections();
    loadQuestion(0);
    startTimers();
  }

  // Inline onclick ke single-quote string me apostrophe safe karne ke liye
  function escJS(str) {
    return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }

  function renderSections() {
    const secs = [...new Set(rawQuizData.map(q => q.section))];
    const currentSec = rawQuizData[currentQIdx].section;
    const tabsContainer = document.getElementById('section-tabs');
    if(tabsContainer) {
      tabsContainer.innerHTML = secs.map(sec => `
        <button class="tab-btn ${sec === currentSec ? 'active' : ''}" onclick="MockPanel.switchSection('${escJS(sec)}')">${sec}</button>
      `).join('');
    }
  }

  function switchSection(secName) {
    const firstIdx = rawQuizData.findIndex(q => q.section === secName);
    if (firstIdx !== -1) loadQuestion(firstIdx);
  }

  function setExamName(title) {
    ['exam-test-name', 'analysis-test-name', 'sol-test-name'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = title || '';
    });
  }

  function loadQuestion(idx) {
    if (examActive && timerInterval) tick(); // time so far belongs to the previous question
    currentQIdx = idx;
    const q = rawQuizData[idx];
    const state = userState[idx];
    if (state.status === 'not-visited') state.status = 'not-answered';

    const qNumEl = document.getElementById('display-q-num');
    if(qNumEl) qNumEl.innerText = idx + 1;

    const qContainer = document.getElementById('question-container');
    if(qContainer) {
      qContainer.innerHTML = `
        <div class="q-text-content">${q.question}${impBadge(q)}</div>
        <div id="q-diagram">${q.diagram || ''}</div>
        <div class="options-list" id="options-container" style="margin-top: 15px;"></div>
        ${yearsRowHtml(q, false)}
      `;
    }

    const optContainer = document.getElementById('options-container');
    if(optContainer && q.options) {
      optContainer.innerHTML = Object.keys(q.options).map(key => `
        <div class="option-card ${state.selectedOption === key ? 'selected' : ''}" onclick="MockPanel.selectOption('${key}')" style="display:flex; gap:10px; padding:10px; margin-bottom:8px; border:1px solid #cbd5e1; border-radius:6px; cursor:pointer;">
          <div class="option-idx" style="font-weight:bold;">${key}.</div>
          <div>${q.options[key]}</div>
        </div>
      `).join('');
    }

    const marksEl = document.getElementById('display-q-marks');
    if(marksEl) marksEl.innerText = `Marks: +${q.marks.pos} / -${q.marks.neg}`;

    renderMath(document.getElementById('exam-viewport'));
    renderSections();
    renderPalette();
  }

  function selectOption(k) {
    userState[currentQIdx].selectedOption = k;
    loadQuestion(currentQIdx);
  }

  function clearResponse() {
    userState[currentQIdx].selectedOption = null;
    loadQuestion(currentQIdx);
  }

  function saveAndNext() {
    const state = userState[currentQIdx];
    state.status = state.selectedOption ? 'answered' : 'not-answered';
    if (currentQIdx === rawQuizData.length - 1) submitExam();
    else loadQuestion(currentQIdx + 1);
  }

  function markReview() {
    userState[currentQIdx].status = 'review';
    if (currentQIdx === rawQuizData.length - 1) submitExam();
    else loadQuestion(currentQIdx + 1);
  }

  function prevQuestion() {
    if (currentQIdx > 0) loadQuestion(currentQIdx - 1);
  }

  function toggleDrawer() {
    const drawer = document.getElementById('question-palette-drawer');
    if(drawer) {
      const currentDisp = window.getComputedStyle(drawer).display;
      drawer.style.display = (currentDisp === 'none' || drawer.style.display === 'none') ? 'flex' : 'none';
    }
  }

  function renderPalette() {
    const grid = document.getElementById('palette-grid');
    if(grid) {
      grid.innerHTML = userState.map((st, i) => `
        <div class="palette-node status-${st.status}" onclick="MockPanel.loadQuestion(${i})" style="width:100%; height:32px; display:flex; align-items:center; justify-content:center; border-radius:4px; cursor:pointer; font-weight:bold;">${i + 1}</div>
      `).join('');
    }
  }

  // Real elapsed time: background tabs slow setInterval down, so don't count ticks
  function tick() {
    const now = Date.now();
    const delta = Math.max(0, Math.min(now - lastTick, msLeft));
    lastTick = now;
    msLeft -= delta;
    if (userState[currentQIdx]) userState[currentQIdx].timeMs += delta;
    showTime();
  }

  function showTime() {
    overallTime = Math.ceil(msLeft / 1000);
    const m = String(Math.floor(overallTime / 60)).padStart(2, '0');
    const s = String(overallTime % 60).padStart(2, '0');
    const timerEl = document.getElementById('overall-timer');
    if(timerEl) timerEl.innerText = `${m}:${s}`;
  }

  function startTimers() {
    clearInterval(timerInterval); // never run two intervals
    lastTick = Date.now();
    showTime();
    timerInterval = setInterval(() => {
      tick();
      if (msLeft <= 0) submitExam();
    }, 500);
  }

  function submitTestModal() {
    const drawer = document.getElementById('question-palette-drawer');
    if(drawer) {
      drawer.style.display = 'none';
      drawer.classList.remove('open');
    }
    submitExam();
  }

  function submitExam() {
    if (!examActive || !currentActiveTest) return;
    if (timerInterval) tick();
    examActive = false;
    clearInterval(timerInterval);
    timerInterval = null;

    const g = MockStats.group(rawQuizData, userState);
    const attempt = {
      id: `a${Date.now()}`,
      date: Date.now(),
      subCat: activeSubCat,
      testId: currentActiveTest.id,
      file: currentActiveTest.file,
      testTitle: currentActiveTest.title,
      timeMins: currentActiveTest.timeMins,
      score: g.score, maxScore: g.max, accuracy: g.accuracy,
      attempted: g.attempted, total: g.total, timeMs: g.time,
      order: rawQuizData.map(q => q.id),
      userState: JSON.parse(JSON.stringify(userState))
    };
    MockStats.save(attempt);
    showAttempt(attempt, currentActiveTest, rawQuizData, 'tests');
  }

  function showAttempt(attempt, test, questions, from) {
    currentAttempt = attempt;
    currentActiveTest = test;
    rawQuizData = questions;
    userState = JSON.parse(JSON.stringify(attempt.userState));
    analysisFrom = from;
    renderAnalyticsView();
  }

  async function openReport(attemptId) {
    const attempt = MockStats.all().find(a => a.id === attemptId);
    if (!attempt) return;
    const res = await DataLoader.getTest(attempt.subCat, attempt.file);
    if (!res.ok || !res.data || !Array.isArray(res.data.questions)) {
      alert('The question file for this attempt could not be loaded.');
      return;
    }
    const byId = new Map(res.data.questions.map(q => [q.id, normalizeQuestion(q)]));
    const questions = attempt.order.map(id => byId.get(id));
    if (questions.some(q => !q)) {
      alert('This test has changed since your attempt, so the report cannot be opened.');
      return;
    }
    activeSubCat = attempt.subCat;
    showAttempt(attempt, { ...res.data, id: attempt.testId, file: attempt.file, title: attempt.testTitle, timeMins: attempt.timeMins }, questions, 'reports');
  }

  function viewPreviousAttempt(testId) {
    const attempt = MockStats.all().find(a => a.testId === testId && a.subCat === activeSubCat);
    if (!attempt) { alert('Attempt this test first to see your results here.'); return; }
    openReport(attempt.id).then(() => { analysisFrom = 'tests'; });
  }

  // Reports tab: list of every saved attempt
  function openAttemptedList() {
    document.getElementById('reports-list').innerHTML = MockStats.reportList();
    ['home-dashboard', 'test-analysis-screen'].forEach(id => { document.getElementById(id).style.display = 'none'; });
    document.getElementById('reports-screen').style.display = 'flex';
  }

  function closeReports() {
    document.getElementById('reports-screen').style.display = 'none';
    document.getElementById('home-dashboard').style.display = 'flex';
  }

  function renderAnalyticsView() {
    const data = currentAttempt;
    if(!data) return;
    revealedSolutions = new Set();
    setExamName(data.testTitle);

    ['exam-header', 'section-tabs', 'exam-viewport', 'exam-footer', 'question-palette-drawer', 'home-dashboard', 'reports-screen'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });

    const g = MockStats.group(rawQuizData, userState);
    document.getElementById('score-display').innerText = g.max ? `${g.score} / ${g.max}` : '0';
    document.getElementById('status-display').innerText = "Completed";
    document.getElementById('accuracy-display').innerText = MockStats.pct(g.accuracy);
    document.getElementById('sec-all').innerText = g.total;
    document.getElementById('sec-correct').innerText = g.correct;
    document.getElementById('sec-incorrect').innerText = g.incorrect;
    document.getElementById('sec-skipped').innerText = g.seenSkipped;
    document.getElementById('sec-unattempted').innerText = g.notVisited;

    const history = MockStats.all().filter(a => a.testId === data.testId && a.subCat === data.subCat);
    document.getElementById('stats-dashboard').innerHTML = MockStats.dashboard(data, rawQuizData, history);

    renderSolutionsList();
    const screen = document.getElementById('test-analysis-screen');
    screen.style.display = 'block';
    screen.scrollTop = 0;
    switchAnalysisTab('analysis');
  }

  function switchAnalysisTab(tab) {
    const analysisTab = document.getElementById('analysis-tab-content');
    const solutionsTab = document.getElementById('solutions-tab-content');
    const btnAna = document.getElementById('tab-analysis-btn');
    const btnSol = document.getElementById('tab-solutions-btn');

    if (tab === 'analysis') {
      if(analysisTab) analysisTab.style.display = 'block';
      if(solutionsTab) solutionsTab.style.display = 'none';
      if(btnAna) { btnAna.className = 'btn btn-primary'; }
      if(btnSol) { btnSol.className = 'btn btn-secondary'; }
    } else {
      if(analysisTab) analysisTab.style.display = 'none';
      if(solutionsTab) solutionsTab.style.display = 'block';
      if(btnAna) { btnAna.className = 'btn btn-secondary'; }
      if(btnSol) { btnSol.className = 'btn btn-primary'; }
    }
  }

  // Fix #7: .notes-card (Notes ki class) hata di, mock ki apni class + inline style
  function renderSolutionsList() {
    const container = document.getElementById('solutions-list-container');
    if(!container) return;
    container.innerHTML = rawQuizData.map((q, i) => {
      const result = MockStats.resultOf(q, userState[i]);
      const colour = { correct: '#22c55e', incorrect: '#ef4444', skipped: '#64748b', unscored: '#64748b' }[result];
      const text = { correct: 'Correct', incorrect: 'Incorrect', skipped: 'Unattempted', unscored: 'No answer key' }[result];
      return `
        <div class="mock-sol-card" onclick="MockPanel.openSolutionDetail(${i})" style="cursor:pointer; margin-bottom:10px; background:#fff; border:1px solid #e2e8f0; border-radius:10px; padding:12px;">
          <div style="display:flex; justify-content:space-between; font-size:0.8rem; color:#64748b; margin-bottom:5px;">
            <span>⏱️ Your time: ${Math.round((userState[i].timeMs || 0) / 1000)}s</span>
            <span style="font-weight:bold; color:${colour}">
              ${text}
            </span>
          </div>
          <div style="font-weight:600; font-size:0.95rem;">Q${i + 1}. ${q.question}${impBadge(q)}</div>
        </div>
      `;
    }).join('');
    renderMath(container);
  }

  // Fix #8: duplicate/dead versions hata diye, sirf yeh ek version rakha
  function openSolutionDetail(i) {
    currentSolutionIndex = i;
    const overlay = document.getElementById('solution-detail-overlay');
    if(overlay) overlay.classList.add('active');
    renderSolutionQuestionView(currentSolutionIndex);
  }

  function renderSolutionQuestionView(i) {
    currentSolutionIndex = i;
    const q = rawQuizData[i];
    const state = userState[i] || {};

    const timeMeta = document.getElementById('sol-time-meta');
    if(timeMeta) timeMeta.innerHTML = `⏱️ Your time: ${Math.round((state.timeMs || 0) / 1000)}s | 🎯 Section: ${q.section || 'General'}`;

    const qText = document.getElementById('sol-question-text');
    if(qText) qText.innerHTML = `Q${i + 1}. ${q.question}${impBadge(q)}` + yearsRowHtml(q, true);

    const optionsContainer = document.getElementById('sol-options-container');
    if (optionsContainer && q.options) {
      optionsContainer.innerHTML = Object.keys(q.options).map(key => {
        const isCorrectOpt = (key === q.correct);
        const isUserSelected = (key === state.selectedOption);

        let optBg = "#ffffff";
        let optBorder = "#cbd5e1";
        let icon = "";

        if (isCorrectOpt) {
          optBg = "#dcfce7";
          optBorder = "#22c55e";
          icon = " ✅ (Correct)";
        } else if (isUserSelected && !q.correct) {
          optBorder = "#2563eb";
          icon = " (Your Answer)";
        } else if (isUserSelected) {
          optBg = "#fee2e2";
          optBorder = "#ef4444";
          icon = " ❌ (Your Answer)";
        }

        return `
          <div style="display:flex; align-items:center; justify-content:space-between; padding: 12px 15px; margin-bottom: 8px; border: 1px solid ${optBorder}; background-color: ${optBg}; border-radius: 6px; font-size: 0.95rem;">
            <div><strong>${key}.</strong> ${q.options[key]}</div>
            <div style="font-weight:600; font-size:0.85rem; color:${isCorrectOpt ? '#166534' : '#991b1b'}">${icon}</div>
          </div>
        `;
      }).join('');
    }

    const revealBox = document.getElementById('solution-reveal-box');
    const btnContainer = document.getElementById('view-solution-btn-container');
    if(revealBox) revealBox.style.display = 'none';
    if(btnContainer) btnContainer.style.display = 'block';

    const correctText = document.getElementById('sol-correct-text');
    if(correctText) correctText.innerHTML = q.correct
      ? `Correct Answer: ${q.correct} - ${(q.options && q.options[q.correct]) || ''}`
      : 'No official answer key for this question.';

    const expText = document.getElementById('sol-explanation-text');
    if(expText) expText.innerHTML = renderMarkdownLite(q.explanation || 'No explanation available.');

    renderSolutionDetailNav(i);
    renderMath(document.getElementById('solution-detail-overlay'));
  }

  function revealCurrentSolution() {
    const revealBox = document.getElementById('solution-reveal-box');
    const btnContainer = document.getElementById('view-solution-btn-container');
    if(revealBox) revealBox.style.display = 'block';
    if(btnContainer) btnContainer.style.display = 'none';
  }

  function prevSolutionQuestion() {
    if (currentSolutionIndex > 0) renderSolutionQuestionView(currentSolutionIndex - 1);
  }

  function nextSolutionQuestion() {
    if (currentSolutionIndex < rawQuizData.length - 1) renderSolutionQuestionView(currentSolutionIndex + 1);
  }

  function closeSolutionDetail() {
    const overlay = document.getElementById('solution-detail-overlay');
    if(overlay) overlay.classList.remove('active');
  }

  function renderSolutionDetailNav(activeIdx) {
    const nav = document.getElementById('sol-detail-nav');
    if(!nav) return;
    nav.innerHTML = rawQuizData.map((q, i) => {
      const st = userState[i] || {};
      const unattempted = !st.selectedOption;
      const correct = st.selectedOption === q.correct;
      const unscored = !q.correct;
      let bg = "#e2e8f0";
      let color = "#000";
      if(!unattempted && unscored) {
        bg = "#93c5fd";
      } else if(!unattempted) {
        bg = correct ? "#22c55e" : "#ef4444";
        color = "#fff";
      }
      return `<div onclick="MockPanel.openSolutionDetail(${i})" style="min-width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: ${bg}; color: ${color}; font-weight: 600; font-size: 0.85rem; cursor: pointer; ${i === activeIdx ? 'border: 2px solid #0f172a;' : ''}">${i + 1}</div>`;
    }).join('');
  }

  return {
    init, openLevel2, openLevel3, startMock, loadQuestion, selectOption,
    saveAndNext, submitExam, goToHome, goBackStep, promptUserEmail, toggleYears, goBack,
    setInstrLang, closeInstructions, confirmStart,
    openAttemptedList, openReport, closeReports, exitToHome, toggleDrawer, clearResponse,
    markReview, prevQuestion, reattemptTest, switchSection,
    switchAnalysisTab, openSolutionDetail, closeSolutionDetail, submitTestModal,
    revealCurrentSolution, prevSolutionQuestion, nextSolutionQuestion,
    viewPreviousAttempt, pauseTimer, resumeTimer
  };

})();

// ============================================================
// 📝 3. NOTES PANEL (Isolated Hub - logic notes-loader.js me)
// ============================================================
const NotesPanel = (() => {
  function init() {
    if (typeof NotesEngine !== 'undefined') {
      NotesEngine.init();
    }
  }

  function onShow() {
    if (typeof NotesEngine === 'undefined') return;
    setTimeout(() => {
      try {
        if (NotesEngine.subjectIndexData) NotesEngine.renderChapterShells();
        else NotesEngine.renderExamCategories();
      } catch (e) {
        console.error('Notes render failed:', e);
      }
    }, 30);
  }

  return { init, onShow };
})();

// ============================================================
// 🚀 BOOTSTRAP (Fix #13: har module alag try/catch)
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  // Hooks pehle register: koi init fail ho tab bhi switching chalti rahe
  ControlPanel.registerPanel('mock-panel', {
    onHide: () => MockPanel.pauseTimer(),
    onShow: () => MockPanel.resumeTimer()
  });
  ControlPanel.registerPanel('notes-panel', {
    onShow: () => NotesPanel.onShow()
  });

  try { ControlPanel.init(); } catch (e) { console.error('ControlPanel.init failed:', e); }
  try { NotesPanel.init(); } catch (e) { console.error('NotesPanel.init failed:', e); }
});
