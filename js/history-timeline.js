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
  let forceOpen = false;
  let activeYear = null;

  fetch("data/notes/govt-exam/gs/history-timeline.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (Array.isArray(data) && data.length) {
        events = data;
      }
    })
    .catch(() => {});

  if (!document.getElementById("asz-ht-css")) {
    const st = document.createElement("style");
    st.id = "asz-ht-css";
    st.textContent = `
      @keyframes aszIncidentReveal {
        0% { opacity: 0; transform: translateX(-6px); }
        100% { opacity: 1; transform: translateX(0); }
      }
      .asz-ht-wrap {
        margin: 8px 0 !important;
        padding: 10px 12px !important;
        border: 1px solid #cbd5e1 !important;
        border-radius: 10px !important;
        background: #ffffff !important;
        color: #0f172a !important;
      }
      .asz-ht-line {
        position: relative !important;
        margin: 10px 0 4px 14px !important;
        padding-left: 22px !important;
        border-left: 3px solid #1d4ed8 !important;
      }
      .asz-ht-node {
        position: relative !important;
        margin: 10px 0 !important;
      }
      .asz-ht-dot {
        position: absolute !important;
        left: -30px !important;
        top: 6px !important;
        width: 13px !important;
        height: 13px !important;
        border-radius: 50% !important;
        background: #ffffff !important;
        border: 3px solid #1d4ed8 !important;
      }
      .asz-ht-node.active .asz-ht-dot {
        background: #1d4ed8 !important;
      }
      .asz-ht-year-btn {
        display: inline-block !important;
        padding: 3px 10px !important;
        border-radius: 999px !important;
        border: 1px solid #1d4ed8 !important;
        background: #eff6ff !important;
        color: #1e3a8a !important;
        font-weight: 800 !important;
        font-size: 14px !important;
        cursor: pointer !important;
      }
      .asz-ht-node.active .asz-ht-year-btn {
        background: #1d4ed8 !important;
        color: #ffffff !important;
      }
      .asz-ht-incidents {
        margin: 6px 0 2px !important;
        padding: 8px 10px 8px 22px !important;
        border-radius: 8px !important;
        background: #f8fafc !important;
        border: 1px solid #cbd5e1 !important;
        animation: aszIncidentReveal 0.2s ease both !important;
      }
      .asz-ht-incidents li {
        margin: 3px 0 !important;
        font-size: 14px !important;
      }
    `;
    document.head.appendChild(st);
  }

  function renderTimeline(host) {
    let box = host.querySelector(".asz-ht-wrap");
    if (!box) {
      box = document.createElement("div");
      box.className = "asz-ht-wrap";
      host.insertBefore(box, host.firstChild);
    }
    box.innerHTML = "";

    const header = document.createElement("div");
    header.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;";
    header.innerHTML = `<strong>History Year Timeline (Tap any year)</strong>`;
    if (forceOpen) {
      const hideBtn = document.createElement("button");
      hideBtn.type = "button";
      hideBtn.className = "asz-mn-btn";
      hideBtn.textContent = "Hide";
      hideBtn.addEventListener("click", () => {
        forceOpen = false;
        box.remove();
      });
      header.appendChild(hideBtn);
    }
    box.appendChild(header);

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
        renderTimeline(host);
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

    box.appendChild(line);
  }

  function syncHistoryNotes() {
    const notesPanel = document.getElementById("notes-panel") || document.querySelector("[id*='notes']");
    if (!notesPanel) return;

    if (!notesPanel.querySelector(".asz-ht-toggle-btn")) {
      const tBtn = document.createElement("button");
      tBtn.type = "button";
      tBtn.className = "asz-ht-toggle-btn asz-mn-btn";
      tBtn.style.margin = "4px 0";
      tBtn.textContent = "History Timeline";
      tBtn.addEventListener("click", () => {
        forceOpen = !forceOpen;
        if (forceOpen) renderTimeline(notesPanel);
        else {
          const b = notesPanel.querySelector(".asz-ht-wrap");
          if (b) b.remove();
        }
      });
      notesPanel.insertBefore(tBtn, notesPanel.firstChild);
    }

    const panelText = (notesPanel.textContent || "").toLowerCase();
    const isHistoryContext = forceOpen || /\bhistory\b|\bitihas\b|modern india|freedom struggle/.test(panelText);
    if (isHistoryContext && !notesPanel.querySelector(".asz-ht-wrap")) {
      renderTimeline(notesPanel);
    }
  }

  setInterval(syncHistoryNotes, 900);
})();
