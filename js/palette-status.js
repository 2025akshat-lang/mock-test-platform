(function () {
  if (window.__qpStatusLoaded) return;
  window.__qpStatusLoaded = true;

  const st = document.createElement("style");
  st.textContent = `
    .qp-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 8px;
      margin: 6px 0 8px;
      padding: 6px 8px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #f8fafc;
      font-size: 11px !important;
      line-height: 1.25 !important;
      color: #0f172a !important;
    }
    .qp-legend-item {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11px !important;
    }
    .qp-dot {
      width: 10px;
      height: 10px;
      border-radius: 3px;
      display: inline-block;
      border: 1px solid rgba(0,0,0,0.2);
    }
    [data-qp-state] {
      position: relative !important;
      font-weight: 700 !important;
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
    [data-qp-current="1"] {
      outline: 2px solid #0284c7 !important;
      outline-offset: 1px !important;
    }
  `;
  document.head.appendChild(st);

  const stateMap = new Map();
  let lastSig = "";

  function getOrCreate(q) {
    if (!stateMap.has(q)) {
      stateMap.set(q, { visited: false, answered: false, marked: false });
    }
    return stateMap.get(q);
  }

  function getCurrentQuestionNumber() {
    const m = (document.body.innerText || "").match(/\bQuestion\s+(\d+)\b/i);
    return m ? parseInt(m[1], 10) : null;
  }

  function findPaletteContainerAndButtons() {
    const headers = Array.from(document.querySelectorAll("div, h1, h2, h3, h4, span, p"))
      .filter((el) => /question\s+palette/i.test((el.textContent || "").trim()) && el.children.length <= 3);

    let drawer = null;
    for (const h of headers) {
      let cur = h.parentElement;
      for (let i = 0; i < 4 && cur && cur !== document.body; i++) {
        if (/submit\s+test/i.test(cur.textContent || "")) {
          drawer = cur;
          break;
        }
        cur = cur.parentElement;
      }
      if (drawer) break;
    }

    const searchRoot = drawer || document.body;
    const raw = Array.from(searchRoot.querySelectorAll("button, [role='button'], div, span"))
      .filter((el) => {
        if (el.children.length > 1) return false;
        const t = (el.textContent || "").trim();
        if (!/^\d{1,3}$/.test(t)) return false;
        const n = parseInt(t, 10);
        return n >= 1 && n <= 300;
      });

    // Group by shared parent and pick the grid with sequential numbers starting near 1
    const groups = new Map();
    for (const el of raw) {
      const p = el.parentElement;
      if (!p) continue;
      if (!groups.has(p)) groups.set(p, []);
      groups.get(p).push(el);
    }

    let best = [];
    for (const list of groups.values()) {
      const nums = list.map((x) => parseInt(x.textContent.trim(), 10));
      if (nums.includes(1) && list.length > best.length) {
        best = list;
      }
    }
    return best;
  }

  function resolveState(q) {
    const info = stateMap.get(q);
    if (!info || !info.visited) return "not-visited";
    if (info.answered && info.marked) return "answered-marked";
    if (info.marked) return "marked";
    if (info.answered) return "answered";
    return "not-answered";
  }

  function syncUI() {
    const btns = findPaletteContainerAndButtons();
    const cur = getCurrentQuestionNumber();
    if (cur !== null) {
      const info = getOrCreate(cur);
      info.visited = true;
    }

    if (btns.length) {
      const sig = btns.map((b) => b.textContent.trim()).join(",");
      if (lastSig && lastSig !== sig) {
        stateMap.clear();
        if (cur !== null) getOrCreate(cur).visited = true;
      }
      lastSig = sig;
    }

    let ans = 0, notAns = 0, rev = 0, ansRev = 0, unvis = 0;
    for (const btn of btns) {
      const q = parseInt(btn.textContent.trim(), 10);
      const stName = resolveState(q);
      btn.setAttribute("data-qp-state", stName);
      if (cur !== null && q === cur) btn.setAttribute("data-qp-current", "1");
      else btn.removeAttribute("data-qp-current");

      if (stName === "answered") ans++;
      else if (stName === "not-answered") notAns++;
      else if (stName === "marked") rev++;
      else if (stName === "answered-marked") ansRev++;
      else unvis++;
    }

    window.__aszPaletteCounts = {
      total: btns.length,
      ans,
      notAns,
      rev,
      ansRev,
      unvis
    };

    if (btns.length && btns[0].parentElement && btns[0].parentElement.parentElement) {
      const grid = btns[0].parentElement;
      const host = grid.parentElement;
      let legend = host.querySelector(".qp-legend");
      if (!legend) {
        legend = document.createElement("div");
        legend.className = "qp-legend";
        host.insertBefore(legend, grid);
      }
      legend.innerHTML =
        `<span class="qp-legend-item"><i class="qp-dot" style="background:#16a34a"></i>Ans (${ans})</span>` +
        `<span class="qp-legend-item"><i class="qp-dot" style="background:#dc2626"></i>Not Ans (${notAns})</span>` +
        `<span class="qp-legend-item"><i class="qp-dot" style="background:#7c3aed"></i>Review (${rev})</span>` +
        `<span class="qp-legend-item"><i class="qp-dot" style="background:#7c3aed;box-shadow:inset 0 -3px 0 #22c55e"></i>Ans+Rev (${ansRev})</span>` +
        `<span class="qp-legend-item"><i class="qp-dot" style="background:#e5e7eb"></i>Unvisited (${unvis})</span>`;
    }
  }

  window.__aszSyncPalette = syncUI;

  document.addEventListener("click", (e) => {
    const el = e.target && e.target.closest("button, [role='button'], label, li, div");
    if (!el) return;
    const txt = (el.textContent || "").trim();
    const cur = getCurrentQuestionNumber();

    if (cur !== null) {
      if (/^[A-D]\.\s+/.test(txt) && txt.length < 300) {
        const info = getOrCreate(cur);
        info.visited = true;
        info.answered = true;
      } else if (/^mark\s*(for\s*)?review/i.test(txt)) {
        const info = getOrCreate(cur);
        info.visited = true;
        info.marked = !info.marked;
      } else if (/^clear\b/i.test(txt)) {
        const info = getOrCreate(cur);
        info.visited = true;
        info.answered = false;
        info.marked = false;
      }
    }

    if (/^(start\s+test|reattempt)$/i.test(txt)) {
      stateMap.clear();
    }

    setTimeout(syncUI, 40);
    setTimeout(syncUI, 160);
  }, true);

  document.addEventListener("change", (e) => {
    const cur = getCurrentQuestionNumber();
    if (cur !== null && e.target && (e.target.type === "radio" || e.target.type === "checkbox")) {
      const info = getOrCreate(cur);
      info.visited = true;
      info.answered = true;
      setTimeout(syncUI, 30);
    }
  }, true);

  setInterval(syncUI, 450);
  syncUI();
})();
