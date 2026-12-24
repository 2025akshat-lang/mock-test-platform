(function AkshatAutoRepairGuard() {
  "use strict";
  if (window.__error63Loaded) return;
  window.__error63Loaded = true;

  const LOG_KEY = "akshat:error63-log";

  function loadLog() {
    try {
      const arr = JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function recordBreaked(kind, snippet, context) {
    const clean = String(snippet || "").replace(/\s+/g, " ").trim().slice(0, 220);
    if (!clean) return;
    const log = loadLog();
    const id = kind + "::" + clean.slice(0, 80);
    if (!log.some((x) => x.id === id)) {
      log.push({
        id,
        code: "Error 63",
        kind,
        context: context || document.title || "screen",
        snippet: clean,
        foundAt: new Date().toISOString()
      });
      try {
        localStorage.setItem(LOG_KEY, JSON.stringify(log.slice(-200)));
      } catch (_) {}
    }
  }

  function simplifyMath(raw) {
    let s = String(raw || "");
    // Akshat Language fraction: /int{6}//int{7} -> 6/7
    s = s.replace(/\/int\{([^{}]+)\}\s*\/\/\s*int\{([^{}]+)\}/gi, "$1/$2");
    // Broken or double-escaped LaTeX fractions: \frac{a}{b} or frac{a}{b} -> a/b
    s = s.replace(/\\{0,2}frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, "$1/$2");
    // Strip leftover delimiters if still raw
    s = s.replace(/^\$+|\$+$/g, "").replace(/^\\\(|\\\)$/g, "").trim();
    return s;
  }

  function makeError63Badge(titleText) {
    const badge = document.createElement("span");
    badge.className = "akshat-error63-badge";
    badge.textContent = "Error 63";
    badge.title = titleText || "Broken diagram logged to breaked queue";
    badge.style.cssText =
      "display:inline-block;padding:4px 10px;margin:6px 0;border-radius:8px;" +
      "background:#fef2f2;border:1px dashed #ef4444;color:#b91c1c;" +
      "font-family:monospace;font-size:12px;font-weight:700;";
    return badge;
  }

  function repairTextNodes(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const targets = [];
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || /^(SCRIPT|STYLE|TEXTAREA|INPUT|CODE|PRE)$/i.test(parent.tagName)) continue;
      const val = node.nodeValue || "";
      if (
        /\/int\{[^{}]+\}\s*\/\/\s*int\{[^{}]+\}/i.test(val) ||
        /\\{1,2}frac\s*\{[^{}]+\}\s*\{[^{}]+\}/.test(val) ||
        /<svg\b/i.test(val)
      ) {
        targets.push(node);
      }
    }

    targets.forEach((txtNode) => {
      const raw = txtNode.nodeValue || "";
      const parent = txtNode.parentElement;
      if (!parent) return;

      // Case 1: Raw unparsed <svg> text leaked into UI
      if (/<svg\b/i.test(raw)) {
        const candidate = /<\/svg>/i.test(raw) ? raw : raw + "</svg>";
        const doc = new DOMParser().parseFromString(candidate, "text/html");
        const svg = doc.querySelector("svg");
        if (svg && !doc.querySelector("parsererror") && svg.children.length > 0) {
          svg.style.maxWidth = "100%";
          svg.style.height = "auto";
          txtNode.replaceWith(svg);
        } else {
          recordBreaked("svg-raw-text", raw, parent.id || parent.className);
          txtNode.replaceWith(makeError63Badge("Diagram could not be repaired (Error 63)"));
        }
        return;
      }

      // Case 2: Akshat fraction /int{a}//int{b} or raw \frac{a}{b}
      const fixed = simplifyMath(raw);
      if (fixed !== raw) {
        recordBreaked("math-fallback", raw, parent.id || parent.className);
        txtNode.nodeValue = fixed;
      }
    });
  }

  function repairRenderedElements(root) {
    // 1. Broken KaTeX spans
    root.querySelectorAll(".katex-error").forEach((el) => {
      const raw = el.getAttribute("title") || el.textContent || "";
      const fallback = simplifyMath(raw);
      recordBreaked("katex-error", raw, el.closest("[id]")?.id || "katex");
      el.replaceWith(document.createTextNode(fallback || "Error 63"));
    });

    // 2. Broken or empty <svg> diagrams (skip tiny UI icons inside buttons/headers)
    root.querySelectorAll("svg").forEach((svg) => {
      if (svg.dataset.e63Checked === "1") return;
      svg.dataset.e63Checked = "1";
      if (svg.closest("header, nav, button, .hamburger-btn, .header-search-btn")) return;
      const hasError = !!svg.querySelector("parsererror");
      const emptyShapes = svg.querySelectorAll("path, circle, rect, line, polyline, polygon, ellipse, text").length === 0;
      if (hasError || emptyShapes) {
        recordBreaked("svg-empty-or-invalid", svg.outerHTML, svg.closest("[id]")?.id || "diagram");
        svg.replaceWith(makeError63Badge("Broken SVG quarantined (Error 63)"));
      }
    });
  }

  let busy = false;
  function scan() {
    if (busy || !document.body) return;
    busy = true;
    try {
      repairTextNodes(document.body);
      repairRenderedElements(document.body);
    } finally {
      busy = false;
    }
  }

  function exportBreakedJson() {
    const data = JSON.stringify(loadLog(), null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "error63-breaked-report.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  window.Error63Guard = {
    scan,
    getLog: loadLog,
    clearLog: () => localStorage.removeItem(LOG_KEY),
    exportBreakedJson
  };

  setTimeout(scan, 400);
  setInterval(scan, 1800);
})();
