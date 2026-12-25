(function () {
  if (window.__qpStatusLoaded) return;
  window.__qpStatusLoaded = true;

  const STYLE_ID = 'qp-status-styles';
  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = `
      .qp-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 10px;
        margin: 6px 0 8px;
        padding: 6px 8px;
        border: 1px solid #d1d5db;
        border-radius: 6px;
        background: #f9fafb;
        font-size: 12px !important;
        line-height: 1.25 !important;
        color: #111827 !important;
      }
      .qp-legend-item {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 12px !important;
        white-space: nowrap;
      }
      .qp-dot {
        width: 12px;
        height: 12px;
        border-radius: 3px;
        display: inline-block;
        border: 1px solid rgba(0,0,0,0.2);
      }
      button[data-qp-state], [data-qp-state] {
        position: relative !important;
        font-weight: 700 !important;
        transition: transform 0.1s ease !important;
      }
      [data-qp-state="not-visited"] {
        background: #e5e7eb !important;
        color: #1f2937 !important;
        border: 1px solid #9ca3af !important;
      }
      [data-qp-state="not-answered"] {
        background: #dc2626 !important;
        color: #ffffff !important;
        border: 1px solid #991b1b !important;
      }
      [data-qp-state="answered"] {
        background: #16a34a !important;
        color: #ffffff !important;
        border: 1px solid #166534 !important;
      }
      [data-qp-state="marked"] {
        background: #7c3aed !important;
        color: #ffffff !important;
        border: 1px solid #5b21b6 !important;
      }
      [data-qp-state="answered-marked"] {
        background: #7c3aed !important;
        color: #ffffff !important;
        border: 1px solid #5b21b6 !important;
        box-shadow: inset 0 -4px 0 #22c55e !important;
      }
      [data-qp-state="answered-marked"]::after {
        content: "";
        position: absolute;
        right: 2px;
        bottom: 2px;
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #22c55e;
        border: 1px solid #ffffff;
      }
      [data-qp-current="1"] {
        outline: 2px solid #0284c7 !important;
        outline-offset: 1px !important;
      }
    `;
    document.head.appendChild(st);
  }

  const stateMap = new Map(); // qNum -> { visited, answered, marked }
  let lastSignature = '';

  function getExamRoot() {
    return document.getElementById('exam-viewport') || document.body;
  }

  function getCurrentQuestionNumber() {
    const root = getExamRoot();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const m = node.nodeValue && node.nodeValue.trim().match(/^Question\s+(\d+)\b/i);
      if (m) return parseInt(m[1], 10);
    }
    return null;
  }

  function getOrCreate(qNum) {
    if (!stateMap.has(qNum)) {
      stateMap.set(qNum, { visited: false, answered: false, marked: false });
    }
    return stateMap.get(qNum);
  }

  function detectCurrentAnswered() {
    const qBox = document.getElementById('question-container') || getExamRoot();
    if (qBox.querySelector('input[type="radio"]:checked, input[type="checkbox"]:checked')) {
      return true;
    }
    const candidates = qBox.querySelectorAll(
      '[aria-checked="true"], [aria-selected="true"], .selected, .option.active, .opt.active, [data-selected="true"]'
    );
    for (const el of candidates) {
      const txt = (el.textContent || '').trim();
      if (!/^\d+$/.test(txt)) return true;
    }
    return false;
  }

  function findPaletteButtons() {
    const root = getExamRoot();
    const all = Array.from(root.querySelectorAll('button, [role="button"], .palette-btn, .q-pill, .qp-btn'));
    const nums = all.filter((el) => {
      const t = (el.textContent || '').trim();
      if (!/^\d{1,3}$/.test(t)) return false;
      const n = parseInt(t, 10);
      return n >= 1 && n <= 300;
    });
    return nums;
  }

  function ensureLegend(paletteBtns) {
    if (!paletteBtns.length) return;
    const grid = paletteBtns[0].parentElement;
    if (!grid || !grid.parentElement) return;
    const host = grid.parentElement;
    let legend = host.querySelector('.qp-legend');
    if (!legend) {
      legend = document.createElement('div');
      legend.className = 'qp-legend';
      host.insertBefore(legend, grid);
    }
    let cAns = 0, cNotAns = 0, cMarked = 0, cAnsMarked = 0, cNotVis = 0;
    for (const btn of paletteBtns) {
      const st = btn.getAttribute('data-qp-state') || 'not-visited';
      if (st === 'answered') cAns++;
      else if (st === 'not-answered') cNotAns++;
      else if (st === 'marked') cMarked++;
      else if (st === 'answered-marked') cAnsMarked++;
      else cNotVis++;
    }
    legend.innerHTML =
      `<span class="qp-legend-item"><i class="qp-dot" style="background:#16a34a"></i>Ans (${cAns})</span>` +
      `<span class="qp-legend-item"><i class="qp-dot" style="background:#dc2626"></i>Not Ans (${cNotAns})</span>` +
      `<span class="qp-legend-item"><i class="qp-dot" style="background:#7c3aed"></i>Review (${cMarked})</span>` +
      `<span class="qp-legend-item"><i class="qp-dot" style="background:#7c3aed;box-shadow:inset 0 -3px 0 #22c55e"></i>Ans+Rev (${cAnsMarked})</span>` +
      `<span class="qp-legend-item"><i class="qp-dot" style="background:#e5e7eb"></i>Unvisited (${cNotVis})</span>`;
  }

  function resolveState(qNum) {
    const info = stateMap.get(qNum);
    if (!info || !info.visited) return 'not-visited';
    if (info.answered && info.marked) return 'answered-marked';
    if (info.marked) return 'marked';
    if (info.answered) return 'answered';
    return 'not-answered';
  }

  function syncUI() {
    const paletteBtns = findPaletteButtons();
    if (!paletteBtns.length) return;

    const sig = paletteBtns.length + ':' + paletteBtns.map((b) => b.textContent.trim()).join(',');
    if (lastSignature && lastSignature !== sig) {
      stateMap.clear();
    }
    lastSignature = sig;

    const cur = getCurrentQuestionNumber();
    if (cur !== null) {
      const info = getOrCreate(cur);
      info.visited = true;
      if (detectCurrentAnswered()) {
        info.answered = true;
      }
    }

    for (const btn of paletteBtns) {
      const qNum = parseInt(btn.textContent.trim(), 10);
      btn.setAttribute('data-qp-state', resolveState(qNum));
      if (cur !== null && qNum === cur) {
        btn.setAttribute('data-qp-current', '1');
      } else {
        btn.removeAttribute('data-qp-current');
      }
    }
    ensureLegend(paletteBtns);
  }

  document.addEventListener('change', (e) => {
    const cur = getCurrentQuestionNumber();
    if (cur === null) return;
    if (e.target && (e.target.type === 'radio' || e.target.type === 'checkbox')) {
      const info = getOrCreate(cur);
      info.visited = true;
      info.answered = detectCurrentAnswered();
      setTimeout(syncUI, 20);
    }
  }, true);

  document.addEventListener('click', (e) => {
    const target = e.target && e.target.closest('button, [role="button"], label, li, .option, .opt');
    if (!target) {
      setTimeout(syncUI, 40);
      return;
    }
    const label = (target.textContent || '').trim().toLowerCase();
    const cur = getCurrentQuestionNumber();

    if (cur !== null && /mark\s*(for\s*)?review/.test(label)) {
      const info = getOrCreate(cur);
      info.visited = true;
      info.marked = !info.marked;
      if (detectCurrentAnswered()) info.answered = true;
    } else if (cur !== null && /^clear\b|clear\s+response/.test(label)) {
      const info = getOrCreate(cur);
      info.visited = true;
      info.answered = false;
      info.marked = false;
    } else if (/start\s+test|reattempt/.test(label)) {
      stateMap.clear();
    }

    setTimeout(syncUI, 50);
    setTimeout(syncUI, 180);
  }, true);

  setInterval(syncUI, 600);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncUI);
  } else {
    syncUI();
  }
})();
