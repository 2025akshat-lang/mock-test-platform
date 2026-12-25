(function () {
  if (window.__aszHistoryTimelineLoaded) return;
  window.__aszHistoryTimelineLoaded = true;

  const DEFAULT_EVENTS = [
    { year: "1857", incidents: ["Revolt of 1857 (Meerut, Delhi, Kanpur, Jhansi, Lucknow)", "End of East India Company rule announced soon after"] },
    { year: "1885", incidents: ["Indian National Congress founded in Bombay (W.C. Bonnerjee, first president)"] },
    { year: "1905", incidents: ["Partition of Bengal by Lord Curzon", "Swadeshi and Boycott Movement launched"] },
    { year: "1906", incidents: ["All-India Muslim League formed at Dhaka"] },
    { year: "1907", incidents: ["Surat Split between Moderates and Extremists"] },
    { year: "1911", incidents: ["Partition of Bengal annulled", "Capital shifted from Calcutta to Delhi"] },
    { year: "1917", incidents: ["Champaran Satyagraha (first civil disobedience by Gandhi in India)"] },
    { year: "1919", incidents: ["Rowlatt Act passed", "Jallianwala Bagh massacre (13 April, Amritsar)", "Montagu-Chelmsford Reforms (GoI Act 1919)"] },
    { year: "1920", incidents: ["Non-Cooperation Movement launched alongside Khilafat issue"] },
    { year: "1922", incidents: ["Chauri Chaura incident (Gorakhpur)", "Non-Cooperation Movement suspended"] },
    { year: "1928", incidents: ["Simon Commission arrived in India", "Nehru Report drafted"] },
    { year: "1929", incidents: ["Lahore Session: Purna Swaraj resolution passed"] },
    { year: "1930", incidents: ["Dandi March (Salt Satyagraha) & Civil Disobedience Movement", "First Round Table Conference in London"] },
    { year: "1931", incidents: ["Gandhi-Irwin Pact signed", "Second Round Table Conference"] },
    { year: "1932", incidents: ["Poona Pact between Mahatma Gandhi and Dr. B.R. Ambedkar"] },
    { year: "1935", incidents: ["Government of India Act 1935 (provincial autonomy, federal blueprint)"] },
    { year: "1942", incidents: ["Cripps Mission failed", "Quit India Movement launched (8 August, 'Do or Die')"] },
    { year: "1946", incidents: ["Cabinet Mission Plan", "First sitting of the Constituent Assembly (9 December)"] },
    { year: "1947", incidents: ["Indian Independence Act 1947", "Independence on 15 August 1947"] },
    { year: "1950", incidents: ["Constitution of India came into effect (26 January 1950)"] }
  ];

  let events = DEFAULT_EVENTS.slice();
  let activeYear = null;

  fetch("data/notes/govt-exam/gs/history-timeline.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (Array.isArray(data) && data.length) events = data;
    })
    .catch(() => {});

  const st = document.createElement("style");
  st.textContent = `
    @keyframes aszIncidentReveal {
      0% { opacity: 0; transform: translateX(-6px); }
      100% { opacity: 1; transform: translateX(0); }
    }
    .asz-ht-launch-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin: 8px 0;
      padding: 8px 12px;
      border-radius: 8px;
      border: 1px solid #1d4ed8;
      background: #eff6ff;
      color: #1e3a8a;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    .asz-ht-modal-bg {
      position: fixed;
      inset: 0;
      z-index: 100001;
      background: rgba(15, 23, 42, 0.55);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 12px;
    }
    .asz-ht-modal {
      width: 100%;
      max-width: 460px;
      max-height: 78vh;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      background: #ffffff;
      color: #0f172a;
      border-radius: 12px;
      padding: 12px 14px;
      border: 1px solid #cbd5e1;
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.28);
    }
    .asz-ht-line {
      position: relative;
      margin: 12px 0 6px 12px;
      padding-left: 22px;
      border-left: 3px solid #1d4ed8;
    }
    .asz-ht-node {
      position: relative;
      margin: 10px 0;
    }
    .asz-ht-dot {
      position: absolute;
      left: -30px;
      top: 6px;
      width: 13px;
      height: 13px;
      border-radius: 50%;
      background: #ffffff;
      border: 3px solid #1d4ed8;
    }
    .asz-ht-node.active .asz-ht-dot {
      background: #1d4ed8;
    }
    .asz-ht-year-btn {
      padding: 3px 11px;
      border-radius: 999px;
      border: 1px solid #1d4ed8;
      background: #eff6ff;
      color: #1e3a8a;
      font-weight: 800;
      font-size: 13px;
      cursor: pointer;
    }
    .asz-ht-node.active .asz-ht-year-btn {
      background: #1d4ed8;
      color: #ffffff;
    }
    .asz-ht-incidents {
      margin: 6px 0 2px;
      padding: 8px 10px 8px 22px;
      border-radius: 8px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      animation: aszIncidentReveal 0.18s ease both;
    }
    .asz-ht-incidents li {
      margin: 3px 0;
      font-size: 13px;
      line-height: 1.4;
    }
  `;
  document.head.appendChild(st);

  function renderModal() {
    let bg = document.querySelector(".asz-ht-modal-bg");
    if (!bg) {
      bg = document.createElement("div");
      bg.className = "asz-ht-modal-bg";
      bg.addEventListener("click", (ev) => {
        if (ev.target === bg) bg.remove();
      });
      document.body.appendChild(bg);
    }
    bg.innerHTML = "";

    const modal = document.createElement("div");
    modal.className = "asz-ht-modal";

    const top = document.createElement("div");
    top.style.cssText = "display:flex;justify-content:space-between;align-items:center;position:sticky;top:-12px;background:#fff;padding:6px 0 8px;z-index:2;border-bottom:1px solid #e2e8f0;";
    top.innerHTML = `<strong style="font-size:14px;">History Year Timeline</strong>`;
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "Close";
    closeBtn.style.cssText = "padding:4px 10px;border-radius:6px;border:1px solid #64748b;background:#fff;color:#0f172a;font-size:12px;cursor:pointer;";
    closeBtn.addEventListener("click", () => bg.remove());
    top.appendChild(closeBtn);
    modal.appendChild(top);

    const line = document.createElement("div");
    line.className = "asz-ht-line";

    events.forEach((ev) => {
      const isOpen = activeYear === ev.year;
      const node = document.createElement("div");
      node.className = "asz-ht-node" + (isOpen ? " active" : "");

      const dot = document.createElement("span");
      dot.className = "asz-ht-dot";
      node.appendChild(dot);

      const yBtn = document.createElement("button");
      yBtn.type = "button";
      yBtn.className = "asz-ht-year-btn";
      yBtn.textContent = ev.year;
      yBtn.addEventListener("click", () => {
        activeYear = activeYear === ev.year ? null : ev.year;
        renderModal();
      });
      node.appendChild(yBtn);

      if (isOpen) {
        const ul = document.createElement("ul");
        ul.className = "asz-ht-incidents";
        (ev.incidents || []).forEach((txt) => {
          const li = document.createElement("li");
          li.textContent = txt;
          ul.appendChild(li);
        });
        node.appendChild(ul);
      }
      line.appendChild(node);
    });

    modal.appendChild(line);
    bg.appendChild(modal);
  }

  function findHistoryHost(notesPanel) {
    // notes-loader me chapter ka title ek <span> me hota hai (.pz-box--chapter),
    // isliye pehle usko dekho, phir purane heading selectors par giri pado.
    const chapBoxes = Array.from(notesPanel.querySelectorAll(".pz-box--chapter"));
    const chapHit = chapBoxes.find((el) => /\b(history|itihas|modern india|ancient india|medieval india)\b/i.test((el.textContent || "").trim()));
    if (chapHit && chapHit.parentElement) return chapHit.parentElement;

    const candidates = Array.from(notesPanel.querySelectorAll("div, section, main"));
    return candidates.find((el) => {
      if (el.closest("header, nav, .asz-ht-modal-bg")) return false;
      const headings = Array.from(el.querySelectorAll(":scope > h1, :scope > h2, :scope > h3, :scope > .notes-header, :scope > div > strong"));
      return headings.some((h) => /\b(history|itihas|modern india|ancient india|medieval india)\b/i.test((h.textContent || "").trim()));
    });
  }

  function ensureTopButton(notesPanel) {
    // Notes panel ke top par ek alag button — chapter khole bina bhi timeline khul jaye
    const container = notesPanel.querySelector(".notes-container");
    if (!container) return;
    let topBtn = document.getElementById("asz-ht-top-btn");
    if (!topBtn) {
      topBtn = document.createElement("button");
      topBtn.id = "asz-ht-top-btn";
      topBtn.type = "button";
      topBtn.className = "asz-ht-launch-btn";
      topBtn.textContent = "\u{1F4DC} History Year Timeline";
      topBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        renderModal();
      });
      const back = document.getElementById("notes-recursive-back");
      if (back && back.parentElement === container) back.insertAdjacentElement("afterend", topBtn);
      else container.insertBefore(topBtn, container.firstChild);
    }
  }

  function syncHistoryButton() {
    const notesPanel = document.getElementById("notes-panel");
    if (!notesPanel) return;
    ensureTopButton(notesPanel);

    // Remove any old inline chart that covered Notes controls
    notesPanel.querySelectorAll(".asz-ht-wrap, .asz-ht-toggle-btn").forEach((el) => el.remove());

    const host = findHistoryHost(notesPanel);
    const existingBtn = notesPanel.querySelector(".asz-ht-launch-btn:not(#asz-ht-top-btn)");
    if (!host) {
      if (existingBtn) existingBtn.remove();
      return;
    }
    if (existingBtn) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "asz-ht-launch-btn";
    btn.textContent = "History Year Timeline";
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      renderModal();
    });
    host.appendChild(btn);
  }

  
  document.querySelectorAll(".asz-ht-wrap, .asz-ht-toggle-btn, .asz-ht-line").forEach((el) => {
    if (!el.closest(".asz-ht-modal-bg")) el.remove();
  });

  setInterval(syncHistoryButton, 600);
})();
