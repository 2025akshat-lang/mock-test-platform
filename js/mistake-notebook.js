(function () {
  if (window.__aszMistakeNotebookLoaded) return;
  window.__aszMistakeNotebookLoaded = true;

  const LS_KEY = "asz:mistakes:v1";
  const LS_SEEN = "asz:mistakes:milestones";
  const INTERVALS = [1, 3, 7];
  const DAY_MS = 86400000;

  const MILESTONES = [
    {
      pct: 25,
      id: "m25",
      badge: "BRONZE SPARK • 25%",
      title: "Pehla Quarter Clear!",
      msg: "Aapne apni 25% galtiyan sudhar li hain. Yahi consistency exam mein edge deti hai.",
      bg: "linear-gradient(135deg, #fff7ed 0%, #fed7aa 100%)",
      border: "#ea580c",
      ink: "#7c2d12",
      anim: "aszPulseCard"
    },
    {
      pct: 50,
      id: "m50",
      badge: "SILVER MOMENTUM • 50%",
      title: "Halfway Mastery!",
      msg: "Aadhi mistakes ab aapki strength ban chuki hain. Weak topics ab control mein hain.",
      bg: "linear-gradient(135deg, #f8fafc 0%, #cbd5e1 100%)",
      border: "#334155",
      ink: "#0f172a",
      anim: "aszSlideGlow"
    },
    {
      pct: 75,
      id: "m75",
      badge: "GOLD PRECISION • 75%",
      title: "Top-Rank Zone!",
      msg: "75% mistakes fixed! Ab negative marking par pakad kaafi mazboot ho gayi hai.",
      bg: "linear-gradient(135deg, #fefce8 0%, #fde047 100%)",
      border: "#ca8a04",
      ink: "#713f12",
      anim: "aszFloatShine"
    },
    {
      pct: 100,
      id: "m100",
      badge: "PLATINUM CLEAN SWEEP • 100%",
      title: "Zero Pending Mistakes!",
      msg: "Har ek logged mistake 2 baar sahi ho chuki hai. Agle mock test mein level up karo!",
      bg: "linear-gradient(135deg, #ecfdf5 0%, #6ee7b7 100%)",
      border: "#059669",
      ink: "#064e3b",
      anim: "aszCelebratePop"
    }
  ];

  const load = (k, fb) => {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : fb;
    } catch {
      return fb;
    }
  };
  const save = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };

  if (!document.getElementById("asz-mistake-css")) {
    const st = document.createElement("style");
    st.id = "asz-mistake-css";
    st.textContent = `
      @keyframes aszPulseCard {
        0% { opacity: 0; transform: scale(0.94) translateY(8px); }
        60% { opacity: 1; transform: scale(1.02) translateY(0); }
        100% { opacity: 1; transform: scale(1) translateY(0); }
      }
      @keyframes aszSlideGlow {
        0% { opacity: 0; transform: translateX(-14px); }
        100% { opacity: 1; transform: translateX(0); }
      }
      @keyframes aszFloatShine {
        0% { opacity: 0; transform: translateY(10px) scale(0.96); }
        50% { opacity: 1; transform: translateY(-2px) scale(1.01); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes aszCelebratePop {
        0% { opacity: 0; transform: scale(0.88); }
        70% { opacity: 1; transform: scale(1.03); }
        100% { opacity: 1; transform: scale(1); }
      }
      #asz-mn-fab {
        position: fixed !important;
        right: 8px !important;
        bottom: 66px !important;
        z-index: 9998 !important;
        padding: 5px 9px !important;
        border-radius: 999px !important;
        border: 1px solid #991b1b !important;
        background: #fef2f2 !important;
        color: #7f1d1d !important;
        font-size: 12px !important;
        font-weight: 700 !important;
        cursor: pointer !important;
        box-shadow: 0 2px 6px rgba(0,0,0,0.18) !important;
      }
      .asz-mn-backdrop {
        position: fixed !important;
        inset: 0 !important;
        background: rgba(15, 23, 42, 0.6) !important;
        z-index: 100000 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        padding: 10px !important;
      }
      .asz-mn-sheet {
        width: 100% !important;
        max-width: 520px !important;
        max-height: 86vh !important;
        overflow-y: auto !important;
        background: #ffffff !important;
        color: #0f172a !important;
        border-radius: 10px !important;
        padding: 12px !important;
        border: 1px solid #cbd5e1 !important;
      }
      .asz-reward-card {
        border-radius: 10px !important;
        padding: 10px 12px !important;
        margin: 8px 0 !important;
        border-width: 2px !important;
        border-style: solid !important;
      }
      .asz-mn-item {
        border: 1px solid #cbd5e1 !important;
        border-radius: 8px !important;
        padding: 9px !important;
        margin: 8px 0 !important;
        background: #f8fafc !important;
      }
      .asz-mn-btn {
        padding: 4px 8px !important;
        border-radius: 6px !important;
        border: 1px solid #475569 !important;
        background: #ffffff !important;
        color: #0f172a !important;
        font-size: 12px !important;
        cursor: pointer !important;
      }
      .asz-mn-prog-track {
        width: 100% !important;
        height: 8px !important;
        border-radius: 999px !important;
        background: #e2e8f0 !important;
        overflow: hidden !important;
        margin: 6px 0 !important;
      }
      .asz-mn-prog-fill {
        height: 100% !important;
        background: #16a34a !important;
        transition: width 0.25s ease !important;
      }
    `;
    document.head.appendChild(st);
  }

  function hashText(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return "m_" + (h >>> 0).toString(36);
  }

  function addMistake(qText, ansText, solText) {
    const cleanQ = (qText || "").trim();
    if (cleanQ.length < 8) return false;
    const db = load(LS_KEY, {});
    const id = hashText(cleanQ);
    if (!db[id]) {
      db[id] = {
        id,
        q: cleanQ.slice(0, 600),
        ans: (ansText || "").trim().slice(0, 220),
        sol: (solText || "").trim().slice(0, 500),
        stage: 0,
        streak: 0,
        fixed: false,
        nextDue: Date.now() + INTERVALS[0] * DAY_MS,
        addedAt: Date.now()
      };
      save(LS_KEY, db);
      updateFab();
      return true;
    }
    return false;
  }

  function stats() {
    const list = Object.values(load(LS_KEY, {}));
    const total = list.length;
    const fixed = list.filter((x) => x.fixed).length;
    const due = list.filter((x) => !x.fixed && x.nextDue <= Date.now()).length;
    const pct = total ? Math.round((fixed / total) * 100) : 0;
    return { list, total, fixed, due, pct };
  }

  function currentRewardCard(pct, total) {
    if (!total) return null;
    let earned = null;
    for (const m of MILESTONES) {
      if (pct >= m.pct) earned = m;
    }
    return earned;
  }

  function updateFab() {
    let fab = document.getElementById("asz-mn-fab");
    if (!fab) {
      fab = document.createElement("button");
      fab.id = "asz-mn-fab";
      fab.type = "button";
      fab.addEventListener("click", openNotebook);
      document.body.appendChild(fab);
    }
    const s = stats();
    fab.textContent = s.due > 0
      ? `Mistakes: ${s.due} due (${s.pct}%)`
      : `Mistakes (${s.fixed}/${s.total})`;
  }

  function openNotebook() {
    const existing = document.querySelector(".asz-mn-backdrop");
    if (existing) existing.remove();

    const s = stats();
    const reward = currentRewardCard(s.pct, s.total);
    const bg = document.createElement("div");
    bg.className = "asz-mn-backdrop";

    const sheet = document.createElement("div");
    sheet.className = "asz-mn-sheet";

    const top = document.createElement("div");
    top.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;";
    top.innerHTML = `<strong>Mistake Notebook (1–3–7 Day Revision)</strong>`;
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "asz-mn-btn";
    closeBtn.textContent = "Close";
    closeBtn.addEventListener("click", () => bg.remove());
    top.appendChild(closeBtn);
    sheet.appendChild(top);

    const progInfo = document.createElement("div");
    progInfo.style.marginTop = "6px";
    progInfo.innerHTML = `
      <div style="font-size:13px">Fixed: <b>${s.fixed} / ${s.total}</b> (${s.pct}%) • Due now: <b>${s.due}</b></div>
      <div class="asz-mn-prog-track"><div class="asz-mn-prog-fill" style="width:${s.pct}%"></div></div>
    `;
    sheet.appendChild(progInfo);

    if (reward) {
      const rCard = document.createElement("div");
      rCard.className = "asz-reward-card";
      rCard.style.background = reward.bg;
      rCard.style.borderColor = reward.border;
      rCard.style.color = reward.ink;
      rCard.style.animation = `${reward.anim} 0.45s ease both`;
      rCard.innerHTML = `
        <div style="font-size:11px;font-weight:800;letter-spacing:0.4px">${reward.badge}</div>
        <div style="font-size:15px;font-weight:800;margin-top:2px">${reward.title}</div>
        <div style="font-size:13px;margin-top:2px">${reward.msg}</div>
      `;
      sheet.appendChild(rCard);
    } else {
      const lock = document.createElement("div");
      lock.style.cssText = "font-size:12px;color:#475569;margin:6px 0;";
      lock.textContent = "Milestones: 25% Bronze • 50% Silver • 75% Gold • 100% Platinum reward cards unlock as you fix mistakes.";
      sheet.appendChild(lock);
    }

    if (!s.list.length) {
      const empty = document.createElement("div");
      empty.className = "asz-mn-item";
      empty.textContent = "Abhi koi mistake saved nahi hai. Solution screen kholne par wrong sawal auto-save honge ya '+ Mistake' button se add karein.";
      sheet.appendChild(empty);
    } else {
      const ordered = s.list.slice().sort((a, b) => Number(a.fixed) - Number(b.fixed) || a.nextDue - b.nextDue);
      ordered.forEach((item) => {
        const box = document.createElement("div");
        box.className = "asz-mn-item";
        const statusTxt = item.fixed
          ? "Fixed (2/2 streak)"
          : `Next review: Day +${INTERVALS[Math.min(item.stage, 2)]} • Streak ${item.streak}/2`;
        box.innerHTML = `
          <div style="font-size:11px;color:#475569;margin-bottom:4px">${statusTxt}</div>
          <div style="font-weight:600;margin-bottom:6px">${item.q}</div>
        `;
        const ansBox = document.createElement("div");
        ansBox.style.cssText = "display:none;font-size:13px;padding:6px;background:#ecfdf5;border-radius:6px;margin-bottom:6px;";
        ansBox.innerHTML = `<b>Answer:</b> ${item.ans || "—"}<br>${item.sol || ""}`;
        box.appendChild(ansBox);

        const row = document.createElement("div");
        row.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;";

        const showBtn = document.createElement("button");
        showBtn.type = "button";
        showBtn.className = "asz-mn-btn";
        showBtn.textContent = "Show Answer";
        showBtn.addEventListener("click", () => {
          ansBox.style.display = ansBox.style.display === "none" ? "block" : "none";
        });

        const rightBtn = document.createElement("button");
        rightBtn.type = "button";
        rightBtn.className = "asz-mn-btn";
        rightBtn.style.cssText = "background:#16a34a!important;color:#fff!important;border-color:#166534!important;";
        rightBtn.textContent = "Got It Right";
        rightBtn.addEventListener("click", () => {
          const db = load(LS_KEY, {});
          const cur = db[item.id];
          if (cur) {
            cur.streak = (cur.streak || 0) + 1;
            cur.stage = Math.min((cur.stage || 0) + 1, 2);
            cur.nextDue = Date.now() + INTERVALS[cur.stage] * DAY_MS;
            if (cur.streak >= 2) cur.fixed = true;
            save(LS_KEY, db);
          }
          updateFab();
          openNotebook();
        });

        const wrongBtn = document.createElement("button");
        wrongBtn.type = "button";
        wrongBtn.className = "asz-mn-btn";
        wrongBtn.style.cssText = "background:#dc2626!important;color:#fff!important;border-color:#991b1b!important;";
        wrongBtn.textContent = "Still Wrong (Reset)";
        wrongBtn.addEventListener("click", () => {
          const db = load(LS_KEY, {});
          const cur = db[item.id];
          if (cur) {
            cur.streak = 0;
            cur.stage = 0;
            cur.fixed = false;
            cur.nextDue = Date.now() + INTERVALS[0] * DAY_MS;
            save(LS_KEY, db);
          }
          updateFab();
          openNotebook();
        });

        row.appendChild(showBtn);
        row.appendChild(rightBtn);
        row.appendChild(wrongBtn);
        box.appendChild(row);
        sheet.appendChild(box);
      });
    }

    bg.appendChild(sheet);
    bg.addEventListener("click", (ev) => {
      if (ev.target === bg) bg.remove();
    });
    document.body.appendChild(bg);
  }

  function injectSolutionButtonAndAutoCapture() {
    const solHeader = document.querySelector("#solution-detail-overlay .sol-detail-header");
    const solQ = document.getElementById("sol-question-text");
    if (solHeader && !solHeader.querySelector(".asz-add-mistake-btn")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "asz-mn-btn asz-add-mistake-btn";
      btn.textContent = "+ Mistake";
      btn.addEventListener("click", () => {
        const overlay = document.getElementById("solution-detail-overlay") || document.body;
        const ok = addMistake(solQ ? solQ.textContent : "", "", overlay.textContent.slice(0, 350));
        btn.textContent = ok ? "Saved!" : "Already Added";
        setTimeout(() => { btn.textContent = "+ Mistake"; }, 1200);
      });
      solHeader.appendChild(btn);
    }

    if (solQ && solQ.textContent && solQ.textContent.trim().length > 10) {
      const overlay = document.getElementById("solution-detail-overlay");
      if (overlay && /incorrect|wrong/i.test(overlay.className + " " + (overlay.getAttribute("data-status") || ""))) {
        addMistake(solQ.textContent, "", "");
      }
    }
  }

  setInterval(() => {
    updateFab();
    injectSolutionButtonAndAutoCapture();
  }, 1000);
  updateFab();
})();
