(function Class6BoardMode() {
  "use strict";
  if (window.__c6BoardLoaded) return;
  window.__c6BoardLoaded = true;

  const KEY = "c6board:settings";
  const defaults = {
    enabled: true,
    revisionReveal: true,
    bigText: true,
    timer30s: true,
    confetti: true
  };

  function loadCfg() {
    try {
      return Object.assign({}, defaults, JSON.parse(localStorage.getItem(KEY) || "{}"));
    } catch (_) {
      return Object.assign({}, defaults);
    }
  }
  function saveCfg(cfg) {
    try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) {}
  }
  function isClass6Item(obj) {
    if (!obj) return false;
    const raw = JSON.stringify({
      id: obj.id || "",
      title: obj.title || "",
      section: obj.section || "",
      category: obj.category || "",
      classLevel: obj.classLevel || obj.grade || ""
    }).toLowerCase();
    return /class[\s_-]*6|6th|grade[\s_-]*6/.test(raw);
  }

  let cfg = loadCfg();
  let state = { items: [], idx: 0, picked: null, revealed: false, streak: 0, sec: 30, paused: false, tick: null };

  const style = document.createElement("style");
  style.textContent = `
    #c6b-settings-card{margin:10px 0;padding:12px;border:1.5px solid #cbd5e1;border-radius:14px;background:#f8fafc;}
    #c6b-settings-card h3{margin:0 0 4px;font-size:1rem;color:#0f172a;}
    #c6b-settings-card p{margin:0 0 10px;font-size:.82rem;color:#475569;}
    .c6b-row{display:flex;align-items:center;justify-content:space-between;padding:7px 0;border-top:1px solid #e2e8f0;font-size:.86rem;color:#1e293b;gap:10px;width:100%;box-sizing:border-box;}
    .c6b-row span{flex:1 1 auto;min-width:0;line-height:1.25;}
    .c6b-row input{width:18px;height:18px;accent-color:#2563eb;}
    #c6b-overlay{position:fixed;inset:0;z-index:99999;background:linear-gradient(160deg,#0f172a 0%,#1e293b 100%);color:#f8fafc;display:none;flex-direction:column;padding:16px 20px;box-sizing:border-box;user-select:none;}
    #c6b-overlay.open{display:flex;}
    .c6b-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;}
    .c6b-pill{background:rgba(255,255,255,.12);padding:5px 12px;border-radius:999px;font-weight:700;font-size:.88rem;}
    .c6b-bar{height:8px;border-radius:999px;background:rgba(255,255,255,.14);overflow:hidden;margin-bottom:14px;}
    .c6b-bar-fill{height:100%;background:linear-gradient(90deg,#38bdf8,#22c55e);transition:width .35s linear;}
    .c6b-q{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:18px 22px;margin-bottom:14px;font-weight:700;line-height:1.4;}
    .c6b-opts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;flex:1;align-content:start;}
    @media (max-width:680px){.c6b-opts{grid-template-columns:1fr;}}
    .c6b-opt{display:flex;align-items:center;gap:12px;text-align:left;padding:16px 18px;border-radius:16px;border:2px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#fff;font-weight:600;cursor:pointer;transition:transform .12s,background .15s,border-color .15s;}
    .c6b-opt:active{transform:scale(.98);}
    .c6b-opt.picked{border-color:#38bdf8;background:rgba(56,189,248,.24);}
    .c6b-opt.right{border-color:#22c55e;background:rgba(34,197,94,.28);}
    .c6b-opt.wrong{border-color:#ef4444;background:rgba(239,68,68,.28);}
    .c6b-key{width:34px;height:34px;border-radius:10px;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;font-weight:800;flex-shrink:0;}
    .c6b-exp{margin-top:10px;padding:10px 14px;border-radius:12px;background:rgba(34,197,94,.16);border:1px solid rgba(34,197,94,.45);font-size:.92rem;display:none;}
    .c6b-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;flex-wrap:wrap;}
    .c6b-btn{border:0;border-radius:12px;padding:10px 16px;font-weight:800;cursor:pointer;font-size:.9rem;}
    .c6b-exit{background:#334155;color:#e2e8f0;}
    .c6b-next{background:#2563eb;color:#fff;}
    .c6b-reveal{background:#0ea5e9;color:#0f172a;}
    .c6b-spark{position:fixed;inset:0;pointer-events:none;z-index:100000;display:flex;align-items:center;justify-content:center;font-size:2.4rem;animation:c6pop .7s ease forwards;}
    @keyframes c6pop{0%{opacity:0;transform:scale(.6);}35%{opacity:1;transform:scale(1.15);}100%{opacity:0;transform:translateY(-35px) scale(1);}}
  `;
  document.head.appendChild(style);

  const overlay = document.createElement("div");
  overlay.id = "c6b-overlay";
  overlay.innerHTML = `
    <div class="c6b-top">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <span class="c6b-pill" id="c6b-count">Q 1 / 1</span>
        <span class="c6b-pill" id="c6b-streak">Streak: 0</span>
        <span class="c6b-pill" id="c6b-timer">30s</span>
      </div>
      <button type="button" class="c6b-btn c6b-exit" id="c6b-exit-btn" title="Hold 1.5s to exit">Hold 1.5s to Exit</button>
    </div>
    <div class="c6b-bar"><div class="c6b-bar-fill" id="c6b-bar-fill" style="width:100%;"></div></div>
    <div class="c6b-q" id="c6b-q"></div>
    <div class="c6b-opts" id="c6b-opts"></div>
    <div class="c6b-exp" id="c6b-exp"></div>
    <div class="c6b-foot">
      <button type="button" class="c6b-btn c6b-exit" id="c6b-prev-btn">Prev</button>
      <div style="display:flex;gap:8px;">
        <button type="button" class="c6b-btn c6b-reveal" id="c6b-reveal-btn">Reveal (R)</button>
        <button type="button" class="c6b-btn c6b-next" id="c6b-next-btn">Next (Enter)</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  function burst(text) {
    if (!cfg.confetti) return;
    const el = document.createElement("div");
    el.className = "c6b-spark";
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 720);
  }

  function stopTick() {
    if (state.tick) { clearInterval(state.tick); state.tick = null; }
  }
  function startTick() {
    stopTick();
    state.sec = 30;
    const tEl = document.getElementById("c6b-timer");
    const fEl = document.getElementById("c6b-bar-fill");
    tEl.style.display = cfg.timer30s ? "inline-block" : "none";
    fEl.parentElement.style.display = cfg.timer30s ? "block" : "none";
    if (!cfg.timer30s) return;
    tEl.textContent = state.sec + "s";
    fEl.style.width = "100%";
    state.tick = setInterval(() => {
      if (state.paused || state.revealed) return;
      state.sec = Math.max(0, state.sec - 1);
      tEl.textContent = state.sec + "s";
      fEl.style.width = Math.round((state.sec / 30) * 100) + "%";
    }, 1000);
  }

  function renderQ() {
    const qObj = state.items[state.idx];
    if (!qObj) return;
    const qText = qObj.question || qObj.q || qObj.prompt || "";
    const opts = qObj.options || qObj.choices || [];
    const ans = typeof qObj.answer === "number" ? qObj.answer : (typeof qObj.correct === "number" ? qObj.correct : -1);
    const exp = qObj.explanation || qObj.solution || "";

    document.getElementById("c6b-count").textContent = `Class 6  |  Q ${state.idx + 1} / ${state.items.length}`;
    document.getElementById("c6b-streak").textContent = `Streak: ${state.streak}`;
    const qEl = document.getElementById("c6b-q");
    qEl.style.fontSize = cfg.bigText ? "1.45rem" : "1.1rem";
    qEl.textContent = qText;

    const optsEl = document.getElementById("c6b-opts");
    optsEl.innerHTML = "";
    const letters = ["A", "B", "C", "D"];
    opts.forEach((optText, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "c6b-opt";
      btn.style.fontSize = cfg.bigText ? "1.18rem" : "0.98rem";
      if (state.picked === i) btn.classList.add("picked");
      if (state.revealed) {
        if (i === ans) btn.classList.add("right");
        else if (state.picked === i && i !== ans) btn.classList.add("wrong");
      }
      btn.innerHTML = `<span class="c6b-key">${letters[i] || i + 1}</span><span>${optText}</span>`;
      btn.onclick = () => pickOption(i);
      optsEl.appendChild(btn);
    });

    const expEl = document.getElementById("c6b-exp");
    if (state.revealed && exp) {
      expEl.textContent = exp;
      expEl.style.display = "block";
    } else {
      expEl.style.display = "none";
    }
  }

  function pickOption(i) {
    if (state.revealed) return;
    state.picked = i;
    const qObj = state.items[state.idx];
    const ans = typeof qObj.answer === "number" ? qObj.answer : (typeof qObj.correct === "number" ? qObj.correct : -1);
    if (cfg.revisionReveal) {
      state.revealed = true;
      if (i === ans) { state.streak += 1; burst("Correct! +1"); }
      else { state.streak = 0; }
    }
    renderQ();
  }

  function openBoard(items) {
    if (!Array.isArray(items) || !items.length) return;
    state = { items, idx: 0, picked: null, revealed: false, streak: 0, sec: 30, paused: false, tick: null };
    overlay.classList.add("open");
    if (overlay.requestFullscreen) overlay.requestFullscreen().catch(() => {});
    startTick();
    renderQ();
  }

  function closeBoard() {
    stopTick();
    overlay.classList.remove("open");
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  // Child-safe 1.5s hold to exit
  let holdTimer = null;
  const exitBtn = document.getElementById("c6b-exit-btn");
  const startHold = () => {
    clearTimeout(holdTimer);
    holdTimer = setTimeout(closeBoard, 1500);
  };
  const cancelHold = () => clearTimeout(holdTimer);
  exitBtn.addEventListener("pointerdown", startHold);
  exitBtn.addEventListener("pointerup", cancelHold);
  exitBtn.addEventListener("pointerleave", cancelHold);

  document.getElementById("c6b-prev-btn").onclick = () => {
    if (state.idx > 0) { state.idx -= 1; state.picked = null; state.revealed = false; startTick(); renderQ(); }
  };
  document.getElementById("c6b-next-btn").onclick = () => {
    if (state.idx + 1 < state.items.length) { state.idx += 1; state.picked = null; state.revealed = false; startTick(); renderQ(); }
  };
  document.getElementById("c6b-reveal-btn").onclick = () => {
    state.revealed = true;
    renderQ();
  };

  document.addEventListener("keydown", (e) => {
    if (!overlay.classList.contains("open")) return;
    const k = e.key.toLowerCase();
    if (["1", "2", "3", "4"].includes(k)) pickOption(Number(k) - 1);
    else if (["a", "b", "c", "d"].includes(k)) pickOption(k.charCodeAt(0) - 97);
    else if (k === "r") { state.revealed = true; renderQ(); }
    else if (k === "t") { state.paused = !state.paused; }
    else if (k === "arrowright" || k === "enter") document.getElementById("c6b-next-btn").click();
    else if (k === "arrowleft") document.getElementById("c6b-prev-btn").click();
  });

  window.Class6Board = { openBoard, closeBoard, isClass6Item };

  function mountSettingsCard() {
    const root = document.getElementById("st-root");
    if (!root || document.getElementById("c6b-settings-card")) return;
    const card = document.createElement("div");
    card.id = "c6b-settings-card";
    card.innerHTML = `
      <h3>Class 6 Smart Board Mode</h3>
      <p>Sirf Class 6 worksheets aur tests ke liye fullscreen child-safe classroom mode.</p>
      <label class="c6b-row"><span>Enable Class 6 Board Mode</span><input type="checkbox" data-k="enabled" ${cfg.enabled ? "checked" : ""}></label>
      <label class="c6b-row"><span>Instant Revision Reveal + Explanation</span><input type="checkbox" data-k="revisionReveal" ${cfg.revisionReveal ? "checked" : ""}></label>
      <label class="c6b-row"><span>Large Smart-Board Font</span><input type="checkbox" data-k="bigText" ${cfg.bigText ? "checked" : ""}></label>
      <label class="c6b-row"><span>30-Second Attention Spotlight Bar</span><input type="checkbox" data-k="timer30s" ${cfg.timer30s ? "checked" : ""}></label>
      <label class="c6b-row"><span>Streak &amp; Pop Feedback</span><input type="checkbox" data-k="confetti" ${cfg.confetti ? "checked" : ""}></label>
      <button type="button" class="c6b-btn c6b-next" id="c6b-demo-btn" style="margin-top:10px;width:100%;">Preview Class 6 Board Mode (Demo)</button>
    `;
    card.querySelectorAll("input[data-k]").forEach((inp) => {
      inp.addEventListener("change", () => {
        cfg[inp.dataset.k] = inp.checked;
        saveCfg(cfg);
      });
    });
    card.querySelector("#c6b-demo-btn").onclick = () => {
      openBoard([
        {
          question: "Which part of a plant makes food using sunlight, water, and carbon dioxide?",
          options: ["Root", "Stem", "Leaf", "Flower"],
          answer: 2,
          explanation: "Leaves contain chlorophyll and carry out photosynthesis."
        },
        {
          question: "What is the SI unit of length?",
          options: ["Kilogram", "Metre", "Second", "Litre"],
          answer: 1,
          explanation: "Metre (m) is the standard unit of length in the SI system."
        }
      ]);
    };
    root.appendChild(card);
  }

  setInterval(mountSettingsCard, 800);
})();
