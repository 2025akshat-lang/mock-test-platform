// ============================================================
// DATA LOADER — the only file that talks to /data/*.json
// ============================================================
// Nothing in here knows about DOM elements or UI state. Its only
// job is: "go fetch this JSON, and if it's missing/broken, say so
// instead of throwing" — so a missing file NEVER crashes the app,
// it just triggers the fail-safe "Content Not Available" screen.
//
// This is what makes new exams/levels/tests addable without
// touching any JS: app.js only ever calls the functions below,
// and they auto-discover whatever data files actually exist.
// ============================================================

const DataLoader = (() => {

  // Generic safe-fetch: never throws, always returns { ok, data, error }
  async function safeFetchJSON(path) {
    try {
      const res = await fetch(path, { cache: 'no-store' });
      if (!res.ok) {
        return { ok: false, data: null, error: `${path} → HTTP ${res.status}` };
      }
      const data = await res.json();
      return { ok: true, data, error: null };
    } catch (err) {
      return { ok: false, data: null, error: `${path} → ${err.message}` };
    }
  }

  // Top-level tree: categories + sub-categories. This is the ONLY
  // place that needs a new entry when you add a brand-new exam
  // (e.g. "SSC") or a new sub-level (e.g. "CGL") under it.
  async function getManifest() {
    return safeFetchJSON('data/manifest.json');
  }

  // Auto-discovery of tests inside a sub-category folder.
  // To add a new test: drop `<id>.json` in data/<subCatId>/ and add
  // one line to that folder's index.json. Nothing else changes.
  async function getTestIndex(subCatId) {
    return safeFetchJSON(`data/${subCatId}/index.json`);
  }

  // Full test (with questions) is only fetched when the user
  // actually opens/starts it — keeps the app fast even with many tests.
  async function getTest(subCatId, fileName) {
    return safeFetchJSON(`data/${subCatId}/${fileName}`);
  }

  // The generic "do's and don'ts" shown for every test unless that
  // test adds its own extra lines on top. Missing/broken file just
  // means an empty default list — never a crash.
  async function getDefaultInstructions() {
    return safeFetchJSON('data/default-instructions.json');
  }

  return { getManifest, getTestIndex, getTest, getDefaultInstructions };
})();

// Compact layout + review tools
(function () {
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "css/compact.css?v=4";
  document.head.appendChild(css);
  const js = document.createElement("script");
  js.src = "js/review-tools.js?v=1";
  document.head.appendChild(js);
})();

// Question palette live status colors
(function () {
  const qp = document.createElement("script");
  qp.src = "js/palette-status.js?v=1";
  document.head.appendChild(qp);
})();

// Study upgrades: option elimination, submit summary, notes progress/flashcards, JSON backup
(function () {
  const up = document.createElement("script");
  up.src = "js/study-upgrades.js?v=1";
  document.head.appendChild(up);
})();

// Zero-API auto translator (built-in Translator API + Google widget fallback)
(function () {
  const tr = document.createElement("script");
  tr.src = "js/auto-translator.js?v=2";
  document.head.appendChild(tr);
})();

// Mistake Notebook (1-3-7 day revision + 25/50/75/100% reward cards)
(function () {
  const mn = document.createElement("script");
  mn.src = "js/mistake-notebook.js?v=1";
  document.head.appendChild(mn);
})();

// History Notes vertical year timeline
(function () {
  const ht = document.createElement("script");
  ht.src = "js/history-timeline.js?v=1";
  document.head.appendChild(ht);
})();
