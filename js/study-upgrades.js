(function () {
  if (window.__studyUpgradesLoaded) return;
  window.__studyUpgradesLoaded = true;

  const LS_DONE = "asz:notes:done";
  const LS_LAST = "asz:notes:last";
  const LS_ELIM = "asz:exam:eliminated";

  const readJSON = (k, fallback) => {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  };
  const writeJSON = (k, val) => {
    try {
      localStorage.setItem(k, JSON.stringify(val));
    } catch {}
  };

  if (!document.getElementById("asz-upgrades-css")) {
    const st = document.createElement("style");
    st.id = "asz-upgrades-css";
    st.textContent = `
      .asz-elim-wrap {
        position: relative !important;
        padding-right: 34px !important;
      }
      .asz-elim-btn {
        position: absolute !important;
        right: 6px !important;
        top: 50% !important;
        transform: translateY(-50%) !important;
        width: 24px !important;
        height: 24px !important;
        padding: 0 !important;
        border-radius: 50% !important;
        border: 1px solid #9ca3af !important;
        background: #ffffff !important;
        color: #374151 !important;
        font-size: 13px !important;
        line-height: 1 !important;
        cursor: pointer !important;
        z-index: 3 !important;
      }
      .asz-eliminated {
        opacity: 0.45 !important;
        text-decoration: line-through !important;
      }
      .asz-resume-bar, .asz-progress-bar, .asz-backup-box {
        margin: 6px 0 !important;
        padding: 8px 10px !important;
        border: 1px solid #cbd5e1 !important;
        border-radius: 8px !important;
        background: #f8fafc !important;
        color: #0f172a !important;
        display: flex !important;
        flex-wrap: wrap !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 6px !important;
      }
      .asz-mini-btn {
        padding: 4px 9px !important;
        border-radius: 6px !important;
        border: 1px solid #64748b !important;
        background: #ffffff !important;
        color: #0f172a !important;
        font-size: 13px !important;
        cursor: pointer !important;
      }
      .asz-done-label {
        display: inline-flex !important;
        align-items: center !important;
        gap: 4px !important;
        margin-left: 8px !important;
        font-size: 13px !important;
        color: #166534 !important;
        cursor: pointer !important;
      }
      .asz-flash-card {
        border: 1px solid #94a3b8 !important;
        border-radius: 8px !important;
        padding: 10px !important;
        margin: 6px 0 !important;
        background: #ffffff !important;
        cursor: pointer !important;
      }
      .asz-flash-hidden > *:not(:first-child) {
        display: none !important;
      }
      .asz-modal-bg {
        position: fixed !important;
        inset: 0 !important;
        background: rgba(15, 23, 42, 0.55) !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        z-index: 99999 !important;
        padding: 12px !important;
      }
      .asz-modal {
        width: 100% !important;
        max-width: 380px !important;
        background: #ffffff !important;
        color: #0f172a !important;
        border-radius: 10px !important;
        padding: 14px !important;
        border: 1px solid #cbd5e1 !important;
      }
      .asz-modal-grid {
        display: grid !important;
        grid-template-columns: 1fr 1fr !important;
        gap: 6px !important;
        margin: 10px 0 !important;
      }
      .asz-modal-pill {
        padding: 6px 8px !important;
        border-radius: 6px !important;
        border: 1px solid #cbd5e1 !important;
        background: #f8fafc !important;
        font-size: 14px !important;
      }
    `;
    document.head.appendChild(st);
  }

  function currentQuestionKey() {
    const root = document.getElementById("exam-viewport") || document.body;
    const m = (root.textContent || "").match(/\bQuestion\s+(\d+)\b/i);
    return m ? "q" + m[1] : "q0";
  }

  // 1. Option Elimination (Strikethrough)
  function decorateOptions() {
    const qBox = document.getElementById("question-container") || document.getElementById("exam-viewport");
    if (!qBox) return;
    const qKey = currentQuestionKey();
    const elimMap = readJSON(LS_ELIM, {});
    const setForQ = new Set(elimMap[qKey] || []);

    const items = qBox.querySelectorAll("label, .option, .opt, [role='radio']");
    items.forEach((el, idx) => {
      if (el.closest(".qp-legend") || el.querySelector(".asz-elim-btn")) return;
      const txt = (el.textContent || "").trim();
      if (!txt || /^(mark review|clear|prev|save|submit)/i.test(txt)) return;
      if (el.tagName === "LABEL" && !el.querySelector("input[type='radio'], input[type='checkbox']")) return;

      const optId = String(idx);
      el.classList.add("asz-elim-wrap");
      if (setForQ.has(optId)) el.classList.add("asz-eliminated");

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "asz-elim-btn";
      btn.title = "Eliminate option";
      btn.textContent = "×";
      btn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const latest = readJSON(LS_ELIM, {});
        const cur = new Set(latest[qKey] || []);
        if (cur.has(optId)) {
          cur.delete(optId);
          el.classList.remove("asz-eliminated");
        } else {
          cur.add(optId);
          el.classList.add("asz-eliminated");
        }
        latest[qKey] = Array.from(cur);
        writeJSON(LS_ELIM, latest);
      });
      el.appendChild(btn);
    });
  }

  // 2. Submit Summary Confirmation Modal
  let allowRealSubmit = false;
  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest("button");
    if (!btn) return;
    const label = (btn.textContent || "").trim();
    if (!/^submit\s+test$/i.test(label) || allowRealSubmit) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    const pills = Array.from(document.querySelectorAll("[data-qp-state]"));
    let ans = 0, notAns = 0, rev = 0, ansRev = 0, unvis = 0;
    pills.forEach((p) => {
      const s = p.getAttribute("data-qp-state");
      if (s === "answered") ans++;
      else if (s === "not-answered") notAns++;
      else if (s === "marked") rev++;
      else if (s === "answered-marked") ansRev++;
      else unvis++;
    });

    const bg = document.createElement("div");
    bg.className = "asz-modal-bg";
    bg.innerHTML = `
      <div class="asz-modal">
        <strong>Submit Test Summary</strong>
        <div class="asz-modal-grid">
          <div class="asz-modal-pill">Answered: <b>${ans}</b></div>
          <div class="asz-modal-pill">Not Answered: <b>${notAns}</b></div>
          <div class="asz-modal-pill">Review: <b>${rev}</b></div>
          <div class="asz-modal-pill">Ans + Review: <b>${ansRev}</b></div>
          <div class="asz-modal-pill" style="grid-column:1 / -1">Unvisited: <b>${unvis}</b></div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end">
          <button type="button" class="asz-mini-btn" data-asz-act="cancel">Cancel</button>
          <button type="button" class="asz-mini-btn" style="background:#16a34a!important;color:#fff!important;border-color:#166534!important" data-asz-act="confirm">Confirm Submit</button>
        </div>
      </div>
    `;
    bg.addEventListener("click", (ev) => {
      const act = ev.target && ev.target.getAttribute("data-asz-act");
      if (act === "cancel" || ev.target === bg) {
        bg.remove();
      } else if (act === "confirm") {
        bg.remove();
        allowRealSubmit = true;
        btn.click();
        setTimeout(() => { allowRealSubmit = false; }, 500);
      }
    });
    document.body.appendChild(bg);
  }, true);

  // 3. Notes: Last-read resume strip + Topic Done ticks + Flashcard toggle
  let flashMode = false;
  function enhanceNotes() {
    const notesPanel = document.getElementById("notes-panel") || document.querySelector("[id*='notes']");
    if (!notesPanel) return;

    const last = readJSON(LS_LAST, null);
    if (last && last.title && !notesPanel.querySelector(".asz-resume-bar")) {
      const bar = document.createElement("div");
      bar.className = "asz-resume-bar";
      bar.innerHTML = `<span>Last read: <b>${last.title}</b></span>`;
      const goBtn = document.createElement("button");
      goBtn.type = "button";
      goBtn.className = "asz-mini-btn";
      goBtn.textContent = "Open";
      goBtn.addEventListener("click", () => {
        const target = Array.from(notesPanel.querySelectorAll("button, div, h3, h4")).find(
          (el) => (el.textContent || "").trim().includes(last.title)
        );
        if (target) target.click();
      });
      bar.appendChild(goBtn);
      notesPanel.insertBefore(bar, notesPanel.firstChild);
    }

    const doneMap = readJSON(LS_DONE, {});
    const topicCards = Array.from(notesPanel.querySelectorAll(".notes-card, .topic-card, [data-topic-id], details"));
    if (topicCards.length) {
      let prog = notesPanel.querySelector(".asz-progress-bar");
      if (!prog) {
        prog = document.createElement("div");
        prog.className = "asz-progress-bar";
        notesPanel.insertBefore(prog, notesPanel.firstChild);
      }

      topicCards.forEach((card, i) => {
        const heading = card.querySelector("h1, h2, h3, h4, summary, strong") || card;
        const title = (heading.textContent || "").replace(/Done$/, "").trim().slice(0, 60);
        if (!title) return;
        const id = card.getAttribute("data-topic-id") || title + "_" + i;

        if (!card.dataset.aszBound) {
          card.dataset.aszBound = "1";
          card.addEventListener("click", () => {
            writeJSON(LS_LAST, { title, ts: Date.now() });
          });
        }

        if (!card.querySelector(".asz-done-label")) {
          const lbl = document.createElement("label");
          lbl.className = "asz-done-label";
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = !!doneMap[id];
          cb.addEventListener("click", (ev) => ev.stopPropagation());
          cb.addEventListener("change", () => {
            const latest = readJSON(LS_DONE, {});
            if (cb.checked) latest[id] = true;
            else delete latest[id];
            writeJSON(LS_DONE, latest);
            enhanceNotes();
          });
          lbl.appendChild(cb);
          lbl.appendChild(document.createTextNode("Done"));
          heading.appendChild(lbl);
        }

        card.classList.toggle("asz-flash-card", flashMode);
        card.classList.toggle("asz-flash-hidden", flashMode && !card.dataset.aszFlipped);
        if (flashMode && !card.dataset.aszFlipBound) {
          card.dataset.aszFlipBound = "1";
          card.addEventListener("click", () => {
            if (!flashMode) return;
            card.dataset.aszFlipped = card.dataset.aszFlipped ? "" : "1";
            card.classList.toggle("asz-flash-hidden", !card.dataset.aszFlipped);
          });
        }
      });

      const doneCount = topicCards.filter((c, i) => {
        const h = c.querySelector("h1, h2, h3, h4, summary, strong") || c;
        const t = (h.textContent || "").replace(/Done$/, "").trim().slice(0, 60);
        const id = c.getAttribute("data-topic-id") || t + "_" + i;
        return !!doneMap[id];
      }).length;

      prog.innerHTML = `<span>Done: <b>${doneCount} / ${topicCards.length}</b></span>`;
      const fBtn = document.createElement("button");
      fBtn.type = "button";
      fBtn.className = "asz-mini-btn";
      fBtn.textContent = flashMode ? "Normal View" : "Flashcard Mode";
      fBtn.addEventListener("click", () => {
        flashMode = !flashMode;
        enhanceNotes();
      });
      prog.appendChild(fBtn);
    }
  }

  // 4. Settings: One-tap JSON Backup Export & Import
  function enhanceSettingsBackup() {
    const root = document.getElementById("st-root") || document.getElementById("settings-panel");
    if (!root || root.querySelector(".asz-backup-box")) return;

    const box = document.createElement("div");
    box.className = "asz-backup-box";
    box.innerHTML = `<span><b>Data Backup</b> (Saved, Notes, Settings)</span>`;

    const controls = document.createElement("div");
    controls.style.display = "flex";
    controls.style.gap = "6px";

    const expBtn = document.createElement("button");
    expBtn.type = "button";
    expBtn.className = "asz-mini-btn";
    expBtn.textContent = "Export JSON";
    expBtn.addEventListener("click", () => {
      const dump = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        dump[k] = localStorage.getItem(k);
      }
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "akshat-study-zone-backup.json";
      a.click();
      URL.revokeObjectURL(a.href);
    });

    const impInput = document.createElement("input");
    impInput.type = "file";
    impInput.accept = "application/json,.json";
    impInput.style.display = "none";
    impInput.addEventListener("change", () => {
      const file = impInput.files && impInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result || "{}"));
          Object.keys(data).forEach((k) => {
            if (typeof data[k] === "string") localStorage.setItem(k, data[k]);
          });
          alert("Backup restored. Page will reload.");
          location.reload();
        } catch {
          alert("Invalid JSON backup file.");
        }
      };
      reader.readAsText(file);
    });

    const impBtn = document.createElement("button");
    impBtn.type = "button";
    impBtn.className = "asz-mini-btn";
    impBtn.textContent = "Import JSON";
    impBtn.addEventListener("click", () => impInput.click());

    controls.appendChild(expBtn);
    controls.appendChild(impBtn);
    controls.appendChild(impInput);
    box.appendChild(controls);
    root.appendChild(box);
  }

  function tick() {
    decorateOptions();
    enhanceNotes();
    enhanceSettingsBackup();
  }

  setInterval(tick, 900);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", tick);
  } else {
    tick();
  }
})();
