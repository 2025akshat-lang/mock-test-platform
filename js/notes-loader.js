/**
 * ============================================================
 * 📝 PREPZONE NOTES ENGINE v5 (SVG DIAGRAMS + ISOLATED ERROR HANDLING)
 * ------------------------------------------------------------
 * Completely isolated from app.js / data-loader.js (mock test engine).
 * Only touches: #notes-grid, #notes-filter-area, #note-search, and a
 * new #notes-quickjump bar it injects itself right after the search
 * box (index.html is NOT edited — this file builds that DOM at runtime).
 *
 * v4 changes (from v3):
 *  - FIXED: search box now searches across the WHOLE subject.
 *  - NEW: 4-step Quick-Jump bar (Subject -> Chapter -> Section -> Topic).
 *  - Chapter-level and nested-section-level accordions are EXCLUSIVE.
 *
 * Post-v4 fixes:
 *  - #10: renderExamCategories guards against missing manifestData.
 *  - #11: one broken chapter no longer breaks the whole search.
 *  - #12: renderChapterShells resets state along with the DOM.
 *
 * v6 changes:
 *  - NEW: plain "box button" look (no folder icons/accordion look). Styles are
 *    injected by this file itself (no css file / index.html edit needed).
 *  - NEW: a topic can point to its own file: { "topic_id", "topic_title", "file" }.
 *    The file is fetched only when the topic is opened (and cached). Old inline
 *    "notes_list" topics keep working unchanged.
 *
 * v6.1 changes:
 *  - NEW: exam category headers (Govt Exams / PSU-Technical) are now
 *    collapsible dropdowns. Subjects open only when the header is tapped
 *    (toggleCategory). Everything else is unchanged.
 *
 * v5 changes:
 *  - NEW: optional "diagram" field on a note: { "svg": "<svg ...>", "caption": "..." }
 *    It renders INSIDE the colored ||| extra-info panel (only visible
 *    when the user taps the button). No diagram = nothing rendered,
 *    NOT an error. Only a broken SVG shows a small red error box.
 *  - NEW: every section, topic and note renders inside its own try/catch,
 *    so one bad entry shows a small error box and the rest keep working.
 *  - NEW: topics without "notes_list" (note fields directly inside the
 *    topic) are treated as a single note instead of disappearing.
 *  - Unknown/extra keys in the JSON are simply ignored (never an error).
 * ============================================================
 */

// ============================================================
// 🛠️  MAINTENANCE MODE — ONE-LINE ON/OFF SWITCH
// ------------------------------------------------------------
// TO TURN ON  : comment out the "false" line below, uncomment "true"
// TO TURN OFF : comment out the "true" line below, uncomment "false" (default)
// ============================================================
// const NOTES_MAINTENANCE_MODE = true;
const NOTES_MAINTENANCE_MODE = false;

const NotesEngine = {
  manifestData: null,        // data/notes/manifest.json (exam categories -> subjects)
  subjectIndexData: null,    // currently selected subject's chapter list (light)
  chapterCache: {},          // chapterId -> full chapter JSON (fetched on first expand)
  topicCache: {},            // topic file path -> notes array (fetched on first open)
  chapterFilters: {},        // chapterId -> active tag ('all' by default)
  openChapters: new Set(),   // chapterIds currently expanded
  openTopics: new Set(),     // section/topic keys currently expanded (survives re-renders)
  activeChapterId: null,     // the ONE chapter currently expanded manually, or null
  activeSectionKey: null,    // the ONE nested section currently expanded manually, or null
  _searchTimeout: null,

  // ------------------------------------------------------------
  // 1. Boot: fetch only the root manifest (tiny file)
  // ------------------------------------------------------------
  init: async function () {
    if (NOTES_MAINTENANCE_MODE) {
      this._renderMaintenanceOverlay();
      return; // manifest.json is never even fetched — no console errors while you edit mid-flight data
    }
    this._injectStyles();
    try {
      const res = await fetch('data/notes/manifest.json');
      if (!res.ok) throw new Error('manifest.json not found');
      this.manifestData = await res.json();
      this.renderExamCategories();
      this._bindSearchInput();
      this._buildQuickJumpUI();
    } catch (err) {
      console.error('NotesEngine init failed:', err);
      const grid = document.getElementById('notes-grid');
      if (grid) grid.innerHTML = `<div style="padding:20px;color:#ef4444;">Notes could not be loaded. Please check data/notes/manifest.json exists.</div>`;
    }
  },

  // Premium "Under Maintenance" screen — replaces the search bar,
  // quick-jump bar, and notes grid with a centered animated badge.
  _renderMaintenanceOverlay: function () {
    const searchInput = document.getElementById('note-search');
    const searchWrapper = searchInput ? (searchInput.closest('div') || searchInput.parentElement) : null;
    const filterArea = document.getElementById('notes-filter-area');
    const quickJump = document.getElementById('notes-quickjump');
    const grid = document.getElementById('notes-grid');

    if (searchWrapper) searchWrapper.style.display = 'none';
    if (filterArea) filterArea.style.display = 'none';
    if (quickJump) quickJump.style.display = 'none';
    if (!grid) return;

    grid.innerHTML = `
      <div style="grid-column:1/-1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:40px 24px;min-height:55vh;">
        <svg width="230" height="200" viewBox="0 0 240 220" style="margin-bottom:6px;overflow:visible;">
          <ellipse cx="104" cy="197" rx="42" ry="6" fill="#e2e8f0"/>

          <!-- traffic cone -->
          <polygon points="22,192 33,148 44,192" fill="#f97316"/>
          <rect x="16" y="186" width="34" height="8" rx="2" fill="#ea580c"/>
          <rect x="24" y="165" width="18" height="6" fill="#ffffff"/>

          <!-- dirt mound -->
          <ellipse cx="188" cy="193" rx="32" ry="9" fill="#b98b52"/>
          <path d="M160 193 Q188 172 216 193 Z" fill="#a97c46"/>
          <ellipse cx="188" cy="194" rx="13" ry="4" fill="#7c5a34"/>

          <!-- dust puffs kicked up by the shovel -->
          <circle class="pz-d1" cx="184" cy="182" r="3" fill="#c8a165" opacity="0"/>
          <circle class="pz-d2" cx="192" cy="179" r="2.4" fill="#c8a165" opacity="0"/>
          <circle class="pz-d3" cx="178" cy="177" r="2" fill="#c8a165" opacity="0"/>

          <!-- legs + boots -->
          <rect x="86" y="148" width="14" height="42" rx="6" fill="#1e293b"/>
          <rect x="108" y="148" width="14" height="42" rx="6" fill="#1e293b"/>
          <ellipse cx="93" cy="192" rx="10" ry="6" fill="#0f172a"/>
          <ellipse cx="115" cy="192" rx="10" ry="6" fill="#0f172a"/>

          <!-- torso (hi-vis vest) -->
          <rect x="76" y="104" width="56" height="50" rx="16" fill="#2563eb"/>
          <rect x="76" y="126" width="56" height="9" fill="#fbbf24"/>

          <!-- right arm holding the shovel handle -->
          <rect x="118" y="110" width="14" height="32" rx="7" fill="#2563eb" transform="rotate(20 125 110)"/>
          <circle cx="142" cy="138" r="7" fill="#f2c9a0"/>

          <!-- shovel: swings like it's digging -->
          <g class="pz-dig" style="transform-origin:142px 138px;">
            <rect x="138" y="68" width="8" height="74" rx="4" fill="#92400e"/>
            <path d="M122 54 h34 l-7 20 h-20 z" fill="#94a3b8"/>
          </g>

          <!-- head -->
          <circle cx="104" cy="86" r="20" fill="#f2c9a0"/>
          <circle cx="97" cy="84" r="2.2" fill="#1e293b"/>
          <circle cx="111" cy="84" r="2.2" fill="#1e293b"/>
          <path d="M96 94 Q104 100 112 94" stroke="#1e293b" stroke-width="2" fill="none" stroke-linecap="round"/>

          <!-- hard hat -->
          <path d="M82 74 a22 18 0 0 1 44 0 z" fill="#f59e0b"/>
          <rect x="78" y="72" width="52" height="6" rx="3" fill="#d97706"/>

          <!-- left arm: waving hello -->
          <g class="pz-wave" style="transform-origin:76px 110px;">
            <path d="M76 110 Q60 95 52 76" stroke="#2563eb" stroke-width="13" stroke-linecap="round" fill="none"/>
            <circle cx="52" cy="76" r="8" fill="#f2c9a0"/>
          </g>
        </svg>
        <div style="font-size:1.35rem;font-weight:900;color:#0f172a;margin-bottom:8px;letter-spacing:0.3px;">Under Maintenance</div>
        <div style="font-size:0.9rem;color:#64748b;max-width:320px;line-height:1.55;">Our crew is digging into some improvements here — please visit again soon!</div>
      </div>
      <style>
        @keyframes pzWave { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(20deg); } }
        .pz-wave { animation: pzWave 1s ease-in-out infinite; }
        @keyframes pzDig { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(16deg); } }
        .pz-dig { animation: pzDig 1.6s ease-in-out infinite; }
        @keyframes pzDustA { 0% { opacity:0; transform:translate(0,0); } 35% { opacity:1; } 100% { opacity:0; transform:translate(8px,-18px); } }
        @keyframes pzDustB { 0% { opacity:0; transform:translate(0,0); } 35% { opacity:1; } 100% { opacity:0; transform:translate(-6px,-16px); } }
        @keyframes pzDustC { 0% { opacity:0; transform:translate(0,0); } 35% { opacity:1; } 100% { opacity:0; transform:translate(4px,-20px); } }
        .pz-d1 { animation: pzDustA 1.6s ease-out infinite; }
        .pz-d2 { animation: pzDustB 1.6s ease-out infinite 0.25s; }
        .pz-d3 { animation: pzDustC 1.6s ease-out infinite 0.5s; }
      </style>
    `;
  },

  // Bind ONE debounced input listener (fixes keystroke-lag)
  _bindSearchInput: function () {
    const input = document.getElementById('note-search');
    if (!input || input._notesEngineBound) return;
    input._notesEngineBound = true;
    input.addEventListener('input', () => {
      clearTimeout(this._searchTimeout);
      this._searchTimeout = setTimeout(() => this._handleSearchInput(), 200);
    });
  },

  _esc: function (str) {
    return String(str).replace(/'/g, "\\'").replace(/"/g, '&quot;');
  },

  // Safe wrapper: uses DOMPurify if it loaded, otherwise falls back to basic
  // HTML-escaping so a blocked/offline CDN never crashes rendering.
  _safe: function (html) {
    if (typeof DOMPurify !== 'undefined' && DOMPurify.sanitize) {
      return DOMPurify.sanitize(html);
    }
    console.warn('DOMPurify not loaded — falling back to plain text escaping for this note.');
    return String(html == null ? '' : html)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  },

  // ------------------------------------------------------------
  // NEW (v5): optional SVG diagram for the extra-info panel.
  //  - No "diagram" in the note       -> returns '' (NOT an error)
  //  - diagram exists but SVG broken  -> small red error box only
  //  - Extra/unknown keys inside diagram are ignored; only
  //    diagram.svg and diagram.caption are read.
  // ------------------------------------------------------------
  _renderDiagram: function (note) {
    const d = note && note.diagram;
    if (!d || typeof d !== 'object' || !d.svg) return '';

    try {
      if (typeof d.svg !== 'string') throw new Error('SVG text is missing');
      if (typeof DOMPurify === 'undefined') throw new Error('DOMPurify did not load');

      const clean = DOMPurify.sanitize(d.svg, { USE_PROFILES: { svg: true, svgFilters: true } }).trim();
      if (!clean.startsWith('<svg')) throw new Error('SVG is not valid');

      const caption = d.caption
        ? `<div style="font-size:0.78rem;color:#64748b;margin-top:6px;text-align:center;">${this._safe(d.caption)}</div>`
        : '';

      return `
        <div style="margin-top:10px;padding:10px;background:#fff;border:1px solid #e2e8f0;border-radius:8px;overflow-x:auto;">
          <div style="font-size:0.78rem;font-weight:800;color:#334155;margin-bottom:6px;">🧪 Structure / Mechanism</div>
          <div style="width:100%;">${clean}</div>
          ${caption}
        </div>`;
    } catch (err) {
      console.error('Diagram failed:', note && note.id, err);
      return `<div style="margin-top:10px;padding:8px 10px;background:#fef2f2;border:1px solid #fecaca;border-radius:6px;color:#b91c1c;font-size:0.78rem;">⚠️ Diagram could not load (${this._safe(err.message)}) · ${this._safe((note && note.id) || '')}</div>`;
    }
  },

  // ------------------------------------------------------------
  // v6: styles for the plain "box button" look. Injected once from here,
  // so index.html and style.css stay untouched.
  // ------------------------------------------------------------
  _injectStyles: function () {
    if (document.getElementById('pz-notes-style')) return;
    const st = document.createElement('style');
    st.id = 'pz-notes-style';
    st.textContent = `
      .pz-box { display:flex; align-items:center; justify-content:space-between; gap:10px; width:100%; box-sizing:border-box;
        padding:16px 18px; background:#fff; border:1px solid #e2e8f0; border-radius:12px;
        font-size:1rem; font-weight:800; color:#0f172a; text-align:left; cursor:pointer; line-height:1.35;
        box-shadow:0 1px 3px rgba(0,0,0,.05); -webkit-tap-highlight-color:transparent; user-select:none;
        transition:transform .12s ease, box-shadow .12s ease; }
      .pz-box:active { transform:scale(.98); box-shadow:none; }
      .pz-box small { display:block; margin-top:3px; font-size:.78rem; font-weight:500; color:#64748b; }
      .pz-box--chapter { border-left:5px solid var(--primary, #2563eb); }
      .pz-box--section { background:#eff6ff; border-color:#bfdbfe; color:var(--primary-dark, #1e40af); }
      .pz-box--topic { padding:14px 16px; font-size:.95rem; background:#f8fafc; }
      .pz-chev { display:inline-block; flex-shrink:0; font-size:.7rem; color:#64748b; transition:transform .2s cubic-bezier(0.4,0,0.2,1); }
    `;
    document.head.appendChild(st);
  },

  // v6: fetch one topic file (cached). Accepts an array of notes, or an object
  // with notes_list, or a single note. Returns an array, or null on failure.
  _fetchTopicFile: async function (file) {
    if (this.topicCache[file]) return this.topicCache[file];
    try {
      const res = await fetch(file);
      if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + file);
      const data = await res.json();
      const notes = Array.isArray(data) ? data
        : (data && Array.isArray(data.notes_list)) ? data.notes_list
        : (data && data.basic_overview) ? [data] : [];
      this.topicCache[file] = notes;
      return notes;
    } catch (err) {
      console.error('Topic file failed:', file, err);
      return null;
    }
  },

  // v6: list topic files in a chapter that are not loaded yet (used by search)
  _collectTopicFiles: function (chapterData) {
    const files = [];
    const scan = topics => (topics || []).forEach(t => {
      if (t && t.file && !Array.isArray(t.notes_list) && !this.topicCache[t.file]) files.push(t.file);
    });
    if (chapterData.sections && chapterData.sections.length) chapterData.sections.forEach(sec => scan(sec && sec.topics));
    else scan(chapterData.topics);
    return files;
  },

  // v6: fills a lazy topic body (the one carrying data-file) with its notes
  _loadTopicNotes: async function (body) {
    const file = body.dataset.file;
    if (!file) return;
    const topicKey = body.id.replace('tpbody-', '');
    const filterKey = body.dataset.filterKey || '';
    body.innerHTML = `<div style="padding:6px;color:#64748b;font-size:0.85rem;">Loading…</div>`;
    const all = await this._fetchTopicFile(file);
    if (all === null) {
      body.innerHTML = `<div style="padding:8px;background:#fef2f2;color:#b91c1c;font-size:0.8rem;border-radius:6px;">⚠️ Topic file could not load: ${this._safe(file)}</div>`;
      return;
    }
    try {
      const activeTag = this.chapterFilters[filterKey] || 'all';
      const notes = all.filter(n => n && (activeTag === 'all' || (n.tags || []).includes(activeTag)));
      body.innerHTML = notes.length
        ? this._renderNoteCards(topicKey, notes)
        : `<div style="padding:6px;color:#64748b;font-size:0.85rem;">No notes match this filter here.</div>`;
      body.dataset.loaded = '1';
      if (window.typesetMath) window.typesetMath(body);
    } catch (err) {
      console.error('Topic render failed:', file, err);
      body.innerHTML = `<div style="padding:8px;background:#fef2f2;color:#b91c1c;font-size:0.8rem;border-radius:6px;">⚠️ Topic could not be displayed: ${this._safe(file)}</div>`;
    }
  },

  // v6: builds the note cards of one topic. Each note has its own try/catch.
  _renderNoteCards: function (topicKey, notes) {
    let out = '';
    notes.forEach((note, idx) => {
      try {
        const btnColor = note.extra_info_btn_color || ['#2563eb', '#16a34a', '#f59e0b', '#db2777'][idx % 4];
        const noteKey = `${topicKey}__${note.id || ('n' + idx)}`;
        const diagramHtml = this._renderDiagram(note);
        const hasDiagram = !!(note.diagram && typeof note.diagram === 'object' && note.diagram.svg);
        const hasExtra = !!(note.has_extra_info || note.extra_info_content || hasDiagram);
        const num = idx + 1;
        // Kuch notes me title aur basic_overview ek hi hai - use do baar na dikhao
        const _ov = String(note.basic_overview || '').trim();
        const _ti = String(note.title || '').trim();
        const _same = _ov.toLowerCase() === _ti.toLowerCase();
        const _body = _same ? '' : ' — ' + this._safe(_ov);

        out += `
          <div style="padding:2px 0 4px;width:100%;box-sizing:border-box;">
            <p style="margin:0 0 10px;color:#334155;font-size:0.92rem;line-height:1.7;white-space:pre-wrap;">${hasExtra ? `<button onclick="NotesEngine.toggleExtraInfo(event, '${this._esc(noteKey)}')" aria-label="Extra points" style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:6px;background:${btnColor};color:#fff;border:0;font-size:11px;font-weight:800;margin-right:7px;vertical-align:-3px;cursor:pointer;box-shadow:0 1px 3px rgba(15,23,42,.18);-webkit-tap-highlight-color:transparent;flex-shrink:0;">${num}</button>` : ''}<strong style="color:#0f172a;font-weight:700;">${this._safe(note.title)}</strong>${_body}</p>
            ${hasExtra ? `
              <div id="extra-${noteKey}" style="display:none;margin:0 0 12px;padding:10px 12px 12px;background:#f8fbff;border:1px solid #e2e8f0;border-left:4px solid ${btnColor};border-radius:10px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px;">
                  <span style="font-size:0.66rem;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:${btnColor};">Extra points</span>
                  <button onclick="NotesEngine.toggleExtraInfo(event, '${this._esc(noteKey)}')" aria-label="Close" style="width:24px;height:24px;border-radius:50%;border:0;background:#eef2f7;color:#475569;font-size:12px;font-weight:800;line-height:1;cursor:pointer;-webkit-tap-highlight-color:transparent;flex-shrink:0;">✕</button>
                </div>
                ${note.extra_info_content ? `<div style="font-size:0.86rem;color:#1f2937;white-space:pre-wrap;line-height:1.6;margin-bottom:6px;">${this._safe(note.extra_info_content)}</div>` : ''}
                ${note.examples ? `<div style="font-size:0.84rem;color:#334155;line-height:1.6;margin-bottom:6px;"><span style="font-weight:800;color:${btnColor};">Example:</span> ${this._safe(note.examples)}</div>` : ''}
                ${note.common_traps ? `<div style="font-size:0.84rem;color:#7c2d12;background:#fff7ed;border-radius:6px;padding:6px 8px;line-height:1.6;margin-bottom:6px;"><span style="font-weight:800;">Trap:</span> ${this._safe(note.common_traps)}</div>` : ''}
                ${diagramHtml}
              </div>
            ` : ''}
            ${this._renderMapBlock(note)}
          </div>
        `;
      } catch (err) {
        console.error('Note render failed:', note && note.id, err);
        out += `<div style="padding:8px;background:#fef2f2;color:#b91c1c;font-size:0.8rem;border-radius:6px;">⚠️ Note "${(note && note.id) || idx}" could not be displayed.</div>`;
      }
    });
    return out;
  },

  // ------------------------------------------------------------
  // MAP BLOCK: note.map = { file, vbw, vbh, caption, pins:[{x,y,label,title,detail}] }
  // Pins map ki apni coordinate space (0..vbw, 0..vbh) me hote hain.
  // ------------------------------------------------------------
  _renderMapBlock: function (note) {
    try {
      const m = note && note.map;
      if (!m || !m.file) return '';
      this._mapStyles();
      const vbw = Number(m.vbw) || 1000;
      const vbh = Number(m.vbh) || 1000;
      const key = 'mp-' + String(note.id || Math.random().toString(36).slice(2));
      const pins = Array.isArray(m.pins) ? m.pins : [];
      const colOk = c => (/^#[0-9a-fA-F]{3,8}$/.test(String(c || '')) ? c : '#2563eb');
      let shapes = '';
      let legend = '';
      (Array.isArray(m.areas) ? m.areas : []).forEach(a => {
        const col = colOk(a.color);
        const op = Number(a.opacity) > 0 ? Number(a.opacity) : 0.38;
        const polys = Array.isArray(a.polygons) ? a.polygons : [];
        polys.forEach(poly => {
          const pts = (poly || []).map(p => Number(p[0]).toFixed(1) + ',' + Number(p[1]).toFixed(1)).join(' ');
          shapes += `<polygon points="${pts}" fill="${col}" fill-opacity="${op}" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"${a.dashed ? ' stroke-dasharray="8 6"' : ''}/>`;
        });
        if (a.show_label && polys[0] && polys[0].length) {
          const c = polys[0].reduce((t, p) => [t[0] + Number(p[0]), t[1] + Number(p[1])], [0, 0]);
          shapes += `<text x="${(c[0] / polys[0].length).toFixed(1)}" y="${(c[1] / polys[0].length).toFixed(1)}" text-anchor="middle" font-size="21" font-weight="800" fill="#0f172a" stroke="#fff" stroke-width="4" paint-order="stroke" style="font-family:sans-serif">${this._safe(a.short || a.label || '')}</text>`;
        }
        if (a.label) legend += `<span style="display:inline-flex;align-items:center;gap:5px;font-size:0.74rem;font-weight:700;color:#334155;margin:5px 12px 0 0;"><span style="width:13px;height:13px;border-radius:3px;background:${col};opacity:.75;border:1px solid ${col};flex-shrink:0;"></span>${this._safe(a.label)}</span>`;
      });
      (Array.isArray(m.lines) ? m.lines : []).forEach(l => {
        const col = colOk(l.color || '#dc2626');
        shapes += `<line x1="${Number(l.x1)}" y1="${Number(l.y1)}" x2="${Number(l.x2)}" y2="${Number(l.y2)}" stroke="${col}" stroke-width="3" stroke-dasharray="10 7"/>`;
        if (l.label) shapes += `<text x="${Number(l.lx)}" y="${Number(l.ly)}" font-size="21" font-weight="800" fill="${col}" stroke="#fff" stroke-width="4" paint-order="stroke" style="font-family:sans-serif">${this._safe(l.label)}</text>`;
      });
      const overlay = shapes ? `<svg viewBox="0 0 ${vbw} ${vbh}" preserveAspectRatio="none" style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:1;" aria-hidden="true">${shapes}</svg>` : '';
      if (legend) legend = `<div style="margin-top:4px;">${legend}</div>`;
      let pinHtml = '';
      let cardHtml = '';
      pins.forEach((pin, i) => {
        const lx = (Number(pin.x) / vbw) * 100;
        const ly = (Number(pin.y) / vbh) * 100;
        pinHtml += `<button class="pz-pin" data-map="${this._esc(key)}" data-i="${i}" aria-label="${this._esc(pin.label || ('Point ' + (i + 1)))}" style="left:${lx}%;top:${ly}%;" onclick="NotesEngine._pinTap(event, '${this._esc(key)}', ${i})"><span class="pz-pin-dot"></span>${pin.label ? `<span class="pz-pin-lbl">${this._safe(pin.label)}</span>` : ''}</button>`;
        cardHtml += `<div class="pz-pin-card" data-map="${this._esc(key)}" data-i="${i}" style="display:none;"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;"><strong style="font-size:0.9rem;color:#0f172a;">${this._safe(pin.title || pin.label || '')}</strong><button aria-label="Close" onclick="NotesEngine._pinTap(event, '${this._esc(key)}', ${i})" style="width:24px;height:24px;border-radius:50%;border:0;background:#eef2f7;color:#475569;font-size:12px;font-weight:800;cursor:pointer;flex-shrink:0;">✕</button></div><div style="font-size:0.85rem;color:#334155;line-height:1.6;margin-top:4px;">${this._safe(pin.detail || '')}</div></div>`;
      });
      return `
        <div class="pz-map-block" style="margin:8px 0 14px;">
          <div class="pz-map-hold" style="position:relative;border:1px solid #e2e8f0;border-radius:12px;background:#fff;overflow:hidden;">
            <img src="${this._esc(m.file)}" alt="${this._esc(m.caption || 'Map')}" style="display:block;width:100%;height:auto;">
            ${overlay}${pinHtml}
          </div>
          ${m.caption ? `<div style="font-size:0.72rem;color:#64748b;margin-top:5px;">${this._safe(m.caption)}</div>` : ''}
          ${legend}<div class="pz-pin-cards">${cardHtml}</div>
        </div>`;
    } catch (e) { console.error('Map block failed:', e); return ''; }
  },

  _mapStyles: function () {
    if (document.getElementById('pz-map-style')) return;
    const st = document.createElement('style');
    st.id = 'pz-map-style';
    st.textContent = `
      .pz-map-hold{position:relative;border:1px solid #e2e8f0;border-radius:12px;background:#fff;overflow:hidden}
      /* Anchor point: 0x0 box, isliye label khulne par dot hilta nahi */
      .pz-pin{position:absolute;width:0;height:0;padding:0;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;z-index:2}
      .pz-pin::before{content:"";position:absolute;left:-17px;top:-17px;width:34px;height:34px;border-radius:50%}
      .pz-pin-dot{position:absolute;left:-7px;top:-7px;width:14px;height:14px;border-radius:50%;background:#dc2626;border:2px solid #fff;box-shadow:0 1px 4px rgba(15,23,42,.35)}
      .pz-pin.on .pz-pin-dot{background:#2563eb;left:-8.5px;top:-8.5px;width:17px;height:17px}
      .pz-pin-lbl{display:none;position:absolute;left:11px;top:-9px;font-size:10px;font-weight:700;color:#0f172a;background:rgba(255,255,255,.92);padding:1px 5px;border-radius:4px;white-space:nowrap;border:1px solid #e2e8f0}



      .pz-pin.on .pz-pin-lbl{display:inline}
      .pz-pin-card{background:#fff;border:1px solid #e2e8f0;border-left:4px solid #dc2626;border-radius:10px;padding:10px 12px;margin-top:8px}
    `;
    document.head.appendChild(st);
  },

  _pinTap: function (event, key, i) {
    if (event) event.stopPropagation();
    const cards = document.querySelectorAll(`.pz-pin-card[data-map="${key}"]`);
    const pins = document.querySelectorAll(`.pz-pin[data-map="${key}"]`);
    const target = document.querySelector(`.pz-pin-card[data-map="${key}"][data-i="${i}"]`);
    const isOpen = target && target.style.display !== 'none';
    cards.forEach(c => { c.style.display = 'none'; });
    pins.forEach(p => p.classList.remove('on'));
    if (!isOpen && target) {
      target.style.display = 'block';
      const pin = document.querySelector(`.pz-pin[data-map="${key}"][data-i="${i}"]`);
      if (pin) pin.classList.add('on');
    }
  },

  // ------------------------------------------------------------
  // Context-aware Back button: steps up exactly ONE level.
  // ------------------------------------------------------------
  _handleBack: function () {
    if (this.activeSectionKey) {
      this._collapseActiveSection();
    } else if (this.activeChapterId) {
      this._closeChapter(this.activeChapterId);
    } else {
      this.renderExamCategories();
    }
  },

  // ------------------------------------------------------------
  // 2. Level 1: Exam categories -> Subjects
  //    v6.1: each category header is a collapsible dropdown.
  //    Subjects stay hidden until the header is tapped.
  // ------------------------------------------------------------
  renderExamCategories: function () {
    if (!this.manifestData) return;
    this.subjectIndexData = null;
    this.chapterCache = {};
    this.topicCache = {};
    this.chapterFilters = {};
    this.openChapters = new Set();
    this.openTopics = new Set();
    this.activeChapterId = null;
    this.activeSectionKey = null;

    const grid = document.getElementById('notes-grid');
    if (!grid) return;

    let html = '';
    (this.manifestData.exam_categories || []).forEach((category, ci) => {
      html += `
        <div onclick="NotesEngine.toggleCategory(${ci})" style="grid-column:1/-1;margin-top:15px;margin-bottom:5px;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <h3 style="margin:0;color:#0f172a;font-size:1.15rem;border-left:4px solid #2563eb;padding-left:8px;font-family:sans-serif;">${category.name}</h3>
          <span class="pz-chev" id="caticon-${ci}" style="display:inline-block;font-size:0.8rem;color:#64748b;transition:transform .2s;transform:rotate(0deg);">▾</span>
        </div>
        <div id="catbody-${ci}" style="grid-column:1/-1;display:none;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;">
      `;
      (category.subjects || []).forEach(subject => {
        html += `
          <div onclick="NotesEngine.loadSubject('${this._esc(subject.index)}', '${this._esc(subject.name)}')" style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:14px;box-shadow:0 1px 3px rgba(0,0,0,0.05);cursor:pointer;-webkit-tap-highlight-color:transparent;">
            <div style="font-weight:700;color:#1e293b;font-size:1rem;margin-bottom:3px;">${subject.name}</div>
            <div style="font-size:0.8rem;color:#64748b;">📚 Tap to open repository</div>
          </div>
        `;
      });
      html += `</div>`;
    });
    grid.innerHTML = html;

    const filterArea = document.getElementById('notes-filter-area');
    if (filterArea) filterArea.style.display = 'none';

    const searchInput = document.getElementById('note-search');
    if (searchInput) searchInput.value = '';

    const qjSubject = document.getElementById('qj-subject');
    if (qjSubject) qjSubject.value = '';
    this._resetQuickJumpDownstream();
  },

  // v6.1: open/close one exam category (Govt Exams / PSU-Technical)
  toggleCategory: function (ci) {
    const body = document.getElementById(`catbody-${ci}`);
    const icon = document.getElementById(`caticon-${ci}`);
    if (!body || !icon) return;
    const isOpen = body.style.display === 'grid';
    body.style.display = isOpen ? 'none' : 'grid';
    icon.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
  },

  // ------------------------------------------------------------
  // 3. Level 2: Load a subject's LIGHT index (chapter list only)
  // ------------------------------------------------------------
  loadSubject: async function (indexPath, subjectName) {
    try {
      const res = await fetch(indexPath);
      if (!res.ok) throw new Error('subject index not found: ' + indexPath);
      this.subjectIndexData = await res.json();
      this.subjectIndexData._subjectName = subjectName;
      this.chapterCache = {};
      this.topicCache = {};
      this.chapterFilters = {};
      this.openChapters = new Set();
      this.openTopics = new Set();
      this.activeChapterId = null;
      this.activeSectionKey = null;

      this._renderBackBar();
      this.renderChapterShells();

      const qjSubject = document.getElementById('qj-subject');
      if (qjSubject) qjSubject.value = indexPath;
      this._resetQuickJumpDownstream();
    } catch (err) {
      console.error('Failed to load subject:', err);
      alert('Notes data could not be loaded! Please check if JSON exists at: ' + indexPath);
    }
  },

  _renderBackBar: function () {
    const filterArea = document.getElementById('notes-filter-area');
    if (!filterArea) return;
    filterArea.style.display = 'flex';
    filterArea.innerHTML = '';

    const backBtn = document.createElement('button');
    backBtn.className = 'back-btn';
    backBtn.innerHTML = '⬅ Back';
    backBtn.onclick = () => this._handleBack();
    filterArea.appendChild(backBtn);
  },

  // ------------------------------------------------------------
  // 4. Render chapter accordion SHELLS only (no content yet = fast)
  // ------------------------------------------------------------
  renderChapterShells: function () {
    const grid = document.getElementById('notes-grid');
    if (!grid || !this.subjectIndexData) return;

    this.openChapters = new Set();
    this.openTopics = new Set();
    this.activeChapterId = null;
    this.activeSectionKey = null;

    const fragment = document.createDocumentFragment();

    (this.subjectIndexData.chapters || []).forEach(ch => {
      const chapterDiv = document.createElement('div');
      chapterDiv.className = 'pz-chapter-wrap';
      chapterDiv.dataset.chapterId = ch.id;
      chapterDiv.style.cssText = 'grid-column:1/-1;margin-bottom:16px;';
      chapterDiv.innerHTML = `
        <div class="pz-box pz-box--chapter" onclick="NotesEngine.toggleChapter('${this._esc(ch.id)}','${this._esc(ch.file)}')">
          <span>${ch.title}<small>Tap to open</small></span>
          <span class="pz-chev" id="chicon-${ch.id}" style="transform:rotate(0deg);">▾</span>
        </div>
        <div id="chbody-${ch.id}" style="display:none;margin-top:10px;flex-direction:column;gap:10px;width:100%;box-sizing:border-box;"></div>
      `;
      fragment.appendChild(chapterDiv);
    });

    grid.innerHTML = '';
    grid.appendChild(fragment);
  },

  // Hides every chapter wrapper except the active one (null = show all)
  _showOnlyChapter: function (activeId) {
    document.querySelectorAll('.pz-chapter-wrap').forEach(el => {
      el.style.display = (activeId === null || el.dataset.chapterId === activeId) ? '' : 'none';
    });
  },

  // ------------------------------------------------------------
  // 5. Expand/collapse a chapter — EXCLUSIVE (only one open at a time),
  //    fetches its JSON ONLY ONCE
  // ------------------------------------------------------------
  toggleChapter: async function (chapterId, file) {
    const body = document.getElementById(`chbody-${chapterId}`);
    const icon = document.getElementById(`chicon-${chapterId}`);
    if (!body || !icon) return;

    if (this.openChapters.has(chapterId) && this.activeChapterId === chapterId) {
      this._closeChapter(chapterId);
      return;
    }

    // Safety net: collapse any other open chapter first (should be at most one)
    this.openChapters.forEach(id => {
      if (id === chapterId) return;
      const b = document.getElementById(`chbody-${id}`);
      const ic = document.getElementById(`chicon-${id}`);
      if (b) b.style.display = 'none';
      if (ic) ic.style.transform = 'rotate(0deg)';
    });

    this.openChapters = new Set([chapterId]);
    this.activeChapterId = chapterId;
    this.activeSectionKey = null;

    body.style.display = 'flex';
    icon.style.transform = 'rotate(180deg)';
    this._showOnlyChapter(chapterId); // hide sibling chapters

    if (!this.chapterCache[chapterId]) {
      body.innerHTML = `<div style="padding:10px;color:#64748b;font-size:0.85rem;">Loading…</div>`;
      try {
        const res = await fetch(file);
        if (!res.ok) throw new Error('HTTP ' + res.status + ' (file not found)');
        this.chapterCache[chapterId] = await res.json();
      } catch (err) {
        console.error('Failed to load chapter:', file, err);
        body.innerHTML = `<div style="padding:10px;color:#ef4444;font-size:0.85rem;">Could not load this chapter's notes.<br><small style="color:#64748b;word-break:break-all;">Path: ${this._safe(file)}<br>Reason: ${this._safe(err && err.message)}</small></div>`;
        return;
      }
    }

    try {
      this.renderChapterBody(chapterId);
    } catch (err) {
      console.error('Failed to render chapter body (check JSON structure):', err);
      body.innerHTML = `<div style="padding:10px;color:#ef4444;font-size:0.85rem;">This chapter's data loaded, but something in its JSON structure is breaking the render. Open the browser console (F12) for the exact error.</div>`;
    }
  },

  // Collapses a chapter and shows all sibling chapters again.
  _closeChapter: function (chapterId) {
    const body = document.getElementById(`chbody-${chapterId}`);
    const icon = document.getElementById(`chicon-${chapterId}`);
    if (body) body.style.display = 'none';
    if (icon) icon.style.transform = 'rotate(0deg)';
    this.openChapters.delete(chapterId);
    this.activeChapterId = null;
    this.activeSectionKey = null;
    this._showOnlyChapter(null);
  },

  // ------------------------------------------------------------
  // 6. Render one chapter's body (FLAT topics or NESTED sections).
  //    v5: each section renders inside its own try/catch.
  //    Returns true if this chapter has at least one matching note.
  // ------------------------------------------------------------
  renderChapterBody: function (chapterId) {
    const chapterData = this.chapterCache[chapterId];
    const body = document.getElementById(`chbody-${chapterId}`);
    if (!body || !chapterData) return false;

    const searchInput = document.getElementById('note-search');
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const isSearchActive = !!query;

    let html = '';
    let chapterHasMatch = false;

    if (chapterData.sections && chapterData.sections.length) {
      // NESTED: chapterId -> era/section accordions -> topics -> notes
      chapterData.sections.forEach(section => {
        try {
          const sectionKey = `${chapterId}__sec-${section.id}`;
          const result = this._renderFilterAndTopics(sectionKey, section.topics, section.filters, query);
          if (result.hasMatch) chapterHasMatch = true;

          const wrapHidden = isSearchActive && !result.hasMatch;
          const bodyOpen = isSearchActive && result.hasMatch;

          if (bodyOpen) this.openTopics.add(sectionKey);

          html += `
            <div class="pz-section-wrap" data-chapter-id="${this._esc(chapterId)}" data-section-key="${this._esc(sectionKey)}" style="display:${wrapHidden ? 'none' : 'block'};width:100%;box-sizing:border-box;margin-bottom:10px;">
              <div class="pz-box pz-box--section" onclick="NotesEngine.toggleSection('${this._esc(sectionKey)}','${this._esc(chapterId)}')">
                <span>${section.title || 'Untitled section'}</span>
                <span class="pz-chev" id="tpicon-${sectionKey}" style="transform:${bodyOpen ? 'rotate(180deg)' : 'rotate(0deg)'};">.</span>
              </div>
              <div id="tpbody-${sectionKey}" style="display:${bodyOpen ? 'flex' : 'none'};margin-top:10px;flex-direction:column;gap:10px;width:100%;box-sizing:border-box;">
                ${result.html}
              </div>
            </div>
          `;
        } catch (err) {
          console.error('Section render failed:', section && section.id, err);
          html += `<div style="padding:8px;background:#fef2f2;color:#b91c1c;font-size:0.8rem;border-radius:6px;margin-bottom:8px;">⚠️ Section "${(section && (section.title || section.id)) || '?'}" could not load.</div>`;
        }
      });
    } else {
      // FLAT: chapterId -> topics -> notes directly
      const result = this._renderFilterAndTopics(chapterId, chapterData.topics, chapterData.filters, query);
      html += result.html;
      chapterHasMatch = result.hasMatch;
    }

    body.innerHTML = html;

    if (!isSearchActive) {
      // Only needed outside search mode: restore manual expand/collapse state
      this._restoreOpenTopics();
    }

    if (window.typesetMath) {
      window.typesetMath(body);
    }

    return chapterHasMatch;
  },

  // Re-opens any section/topic accordion whose key is still in openTopics.
  _restoreOpenTopics: function () {
    this.openTopics.forEach(key => {
      const tbody = document.getElementById(`tpbody-${key}`);
      const icon = document.getElementById(`tpicon-${key}`);
      if (tbody && icon) {
        tbody.style.display = 'flex';
        icon.style.transform = 'rotate(180deg)';
        if (tbody.dataset.file && tbody.dataset.loaded !== '1') this._loadTopicNotes(tbody);
      }
    });
    if (this.activeSectionKey && this.activeChapterId) {
      this._showOnlySection(this.activeChapterId, this.activeSectionKey);
    }
  },

  // ------------------------------------------------------------
  // Nested section accordion — EXCLUSIVE during normal manual browsing.
  // ------------------------------------------------------------
  toggleSection: function (sectionKey, chapterId) {
    const body = document.getElementById(`tpbody-${sectionKey}`);
    const icon = document.getElementById(`tpicon-${sectionKey}`);
    if (!body || !icon) return;

    const isOpen = body.style.display === 'flex';

    if (isOpen && this.activeSectionKey === sectionKey) {
      this._collapseActiveSection();
      return;
    }

    // Exclusivity: collapse any other open section within this same chapter
    document.querySelectorAll(`.pz-section-wrap[data-chapter-id="${chapterId}"]`).forEach(wrap => {
      const key = wrap.dataset.sectionKey;
      if (key === sectionKey) return;
      const b = document.getElementById(`tpbody-${key}`);
      const ic = document.getElementById(`tpicon-${key}`);
      if (b) b.style.display = 'none';
      if (ic) ic.style.transform = 'rotate(0deg)';
      this.openTopics.delete(key);
    });

    body.style.display = 'flex';
    icon.style.transform = 'rotate(180deg)';
    this.openTopics.add(sectionKey);
    this.activeChapterId = chapterId;
    this.activeSectionKey = sectionKey;
    this._showOnlySection(chapterId, sectionKey);
  },

  // Collapses whichever section is currently active and shows its siblings again.
  _collapseActiveSection: function () {
    const key = this.activeSectionKey;
    if (!key) return;
    const chapterId = this.activeChapterId;
    const body = document.getElementById(`tpbody-${key}`);
    const icon = document.getElementById(`tpicon-${key}`);
    if (body) body.style.display = 'none';
    if (icon) icon.style.transform = 'rotate(0deg)';
    this.openTopics.delete(key);
    this.activeSectionKey = null;
    this._showOnlySection(chapterId, null);
  },

  // Hides every section wrapper (within one chapter) except the active one (null = show all)
  _showOnlySection: function (chapterId, activeKey) {
    document.querySelectorAll(`.pz-section-wrap[data-chapter-id="${chapterId}"]`).forEach(el => {
      el.style.display = (activeKey === null || el.dataset.sectionKey === activeKey) ? '' : 'none';
    });
  },

  // ------------------------------------------------------------
  // Renders: [optional tag-filter row] + [topic accordions -> notes].
  // v5:
  //  - topic without notes_list but with basic_overview = one single note
  //  - each topic and each note has its own try/catch (isolated errors)
  //  - extra diagram goes inside the ||| extra-info panel
  // Returns { html, hasMatch }.
  // ------------------------------------------------------------
  _renderFilterAndTopics: function (filterKey, topics, filtersDef, query) {
    const activeTag = this.chapterFilters[filterKey] || 'all';
    const autoExpand = !!query;
    let html = '';

    if (filtersDef && filtersDef.length) {
      html += `<div style="display:flex;gap:8px;flex-wrap:wrap;">`;
      const allActive = activeTag === 'all';
      html += `<button onclick="NotesEngine.setChapterFilter('${this._esc(filterKey)}','all')" style="padding:6px 10px;border-radius:6px;font-weight:600;cursor:pointer;font-size:0.78rem;border:1px solid #cbd5e1;background:${allActive ? '#2563eb' : '#fff'};color:${allActive ? '#fff' : '#334155'};">All</button>`;
      filtersDef.forEach(f => {
        const isActive = activeTag === f.tag;
        html += `<button onclick="NotesEngine.setChapterFilter('${this._esc(filterKey)}','${this._esc(f.tag)}')" style="padding:6px 10px;border-radius:6px;font-weight:600;cursor:pointer;font-size:0.78rem;border:1px solid #cbd5e1;background:${isActive ? '#2563eb' : '#fff'};color:${isActive ? '#fff' : '#334155'};">${f.label}</button>`;
      });
      html += `</div>`;
    }

    let anyTopicVisible = false;

    (topics || []).forEach(topic => {
      try {
        const topicId = topic.topic_id || topic.id;
        const topicTitle = topic.topic_title || topic.title || 'Untitled';
        const topicKey = `${filterKey}__${topicId}`;
        const topicIconRotate = autoExpand ? 'rotate(180deg)' : 'rotate(0deg)';
        const bodyStyle = `display:${autoExpand ? 'flex' : 'none'};margin-top:6px;padding:12px 10px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;flex-direction:column;gap:12px;width:100%;box-sizing:border-box;`;

        // rawNotes === null means: topic lives in its own file and is not loaded yet
        let rawNotes;
        if (Array.isArray(topic.notes_list)) rawNotes = topic.notes_list;
        else if (topic.file) rawNotes = this.topicCache[topic.file] || null;
        else rawNotes = topic.basic_overview ? [topic] : [];

        let bodyHtml;
        if (rawNotes === null) {
          if (query) return; // search mode and file failed to load: nothing to match
          bodyHtml = `<div id="tpbody-${topicKey}" data-file="${this._esc(topic.file)}" data-filter-key="${this._esc(filterKey)}" style="${bodyStyle}"><div style="padding:6px;color:#64748b;font-size:0.85rem;">Loading…</div></div>`;
        } else {
          const filteredNotes = rawNotes.filter(note => {
            if (!note) return false;
            const matchesSearch = !query || String(note.title || '').toLowerCase().includes(query) || String(note.basic_overview || '').toLowerCase().includes(query);
            const matchesTag = activeTag === 'all' || (note.tags || []).includes(activeTag);
            return matchesSearch && matchesTag;
          });
          if (filteredNotes.length === 0) return;
          bodyHtml = `<div id="tpbody-${topicKey}" style="${bodyStyle}">${this._renderNoteCards(topicKey, filteredNotes)}</div>`;
        }

        // Only committed once the whole topic built successfully
        html += `
          <div style="width:100%;box-sizing:border-box;">
            <div class="pz-box pz-box--topic" onclick="NotesEngine.toggleTopic('${this._esc(topicKey)}')">
              <span>${topicTitle}</span>
              <span class="pz-chev" id="tpicon-${topicKey}" style="transform:${topicIconRotate};">.</span>
            </div>
            ${bodyHtml}
          </div>
        `;
        anyTopicVisible = true;
        if (autoExpand) this.openTopics.add(topicKey);
      } catch (err) {
        console.error('Topic render failed:', topic && (topic.topic_id || topic.id), err);
        html += `<div style="padding:8px;background:#fef2f2;color:#b91c1c;font-size:0.8rem;border-radius:6px;">⚠️ Topic "${(topic && (topic.topic_title || topic.title || topic.topic_id)) || '?'}" could not load.</div>`;
      }
    });

    if (!anyTopicVisible) {
      html += `<div style="padding:8px 2px;color:#64748b;font-size:0.85rem;">No notes match this search/filter here.</div>`;
    }

    return { html, hasMatch: anyTopicVisible };
  },

  // filterKey is either "chapterId" (flat) or "chapterId__sec-xyz" (nested)
  setChapterFilter: function (filterKey, tag) {
    this.chapterFilters[filterKey] = tag;
    const chapterId = filterKey.split('__sec-')[0];
    this.renderChapterBody(chapterId);
  },

  toggleTopic: async function (topicKey) {
    const body = document.getElementById(`tpbody-${topicKey}`);
    const icon = document.getElementById(`tpicon-${topicKey}`);
    if (!body || !icon) return;
    if (body.style.display === 'none' || body.style.display === '') {
      body.style.display = 'flex';
      icon.style.transform = 'rotate(180deg)';
      this.openTopics.add(topicKey);
      // v6: topic stored in its own file? load it the first time it opens
      if (body.dataset.file && body.dataset.loaded !== '1') await this._loadTopicNotes(body);
    } else {
      body.style.display = 'none';
      icon.style.transform = 'rotate(0deg)';
      this.openTopics.delete(topicKey);
    }
  },

  toggleExtraInfo: function (event, noteKey) {
    event.stopPropagation();
    const extraBox = document.getElementById(`extra-${noteKey}`);
    if (extraBox) {
      extraBox.style.display = extraBox.style.display === 'none' ? 'block' : 'none';
    }
  },

  // ============================================================
  // 7. SEARCH — searches the whole subject
  // ============================================================
  _handleSearchInput: async function () {
    if (!this.subjectIndexData) return; // no repository open yet, nothing to search

    const input = document.getElementById('note-search');
    const query = input ? input.value.trim().toLowerCase() : '';

    if (!query) {
      this._exitSearchMode();
      return;
    }

    await this._runGlobalSearch();
  },

  _exitSearchMode: function () {
    this.openChapters = new Set();
    this.openTopics = new Set();
    this.activeChapterId = null;
    this.activeSectionKey = null;
    this.renderChapterShells();
  },

  _runGlobalSearch: async function () {
    const chapters = this.subjectIndexData.chapters || [];
    this.activeChapterId = null;
    this.activeSectionKey = null;

    await Promise.all(chapters.map(async ch => {
      if (this.chapterCache[ch.id]) return;
      try {
        const res = await fetch(ch.file);
        if (!res.ok) throw new Error('chapter file not found: ' + ch.file);
        this.chapterCache[ch.id] = await res.json();
      } catch (err) {
        console.error('Search: failed to load chapter', ch.id, err);
      }
    }));

    // v6: topics stored in their own files must be loaded before they can be searched
    const topicFiles = [];
    chapters.forEach(ch => {
      const cd = this.chapterCache[ch.id];
      if (cd) this._collectTopicFiles(cd).forEach(f => topicFiles.push(f));
    });
    await Promise.all(topicFiles.map(f => this._fetchTopicFile(f)));

    this.openChapters = new Set();

    chapters.forEach(ch => {
      const wrap = document.querySelector(`.pz-chapter-wrap[data-chapter-id="${ch.id}"]`);
      const body = document.getElementById(`chbody-${ch.id}`);
      const icon = document.getElementById(`chicon-${ch.id}`);

      if (!this.chapterCache[ch.id]) {
        if (wrap) wrap.style.display = 'none';
        return;
      }

      let hasMatch = false;
      try {
        hasMatch = this.renderChapterBody(ch.id);
      } catch (err) {
        console.error('Search: chapter render failed', ch.id, err);
      }

      if (!hasMatch) {
        if (wrap) wrap.style.display = 'none';
        if (body) body.style.display = 'none';
        if (icon) icon.style.transform = 'rotate(0deg)';
        return;
      }

      if (wrap) wrap.style.display = '';
      if (body) body.style.display = 'flex';
      if (icon) icon.style.transform = 'rotate(180deg)';
      this.openChapters.add(ch.id);
    });
  },

  // ============================================================
  // 8. QUICK-JUMP — cascading dropdown navigator:
  //    Subject -> Chapter -> Section (if any) -> Topic.
  // ============================================================
  _buildQuickJumpUI: function () {
    if (document.getElementById('notes-quickjump')) return; // already built once

    const searchInput = document.getElementById('note-search');
    if (!searchInput) return;
    const searchWrapper = searchInput.closest('div') || searchInput.parentElement;
    if (!searchWrapper || !searchWrapper.parentElement) return;

    const selStyle = 'padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:0.82rem;background:#fff;color:#334155;flex:1 1 140px;min-width:120px;';

    const qj = document.createElement('div');
    qj.id = 'notes-quickjump';
    qj.style.cssText = 'margin-bottom:14px;display:none;gap:8px;flex-wrap:wrap;align-items:center;background:#f8fafc;padding:10px;border-radius:12px;border:1px solid #e2e8f0;width:100%;box-sizing:border-box;';
    qj.innerHTML = `
      <select id="qj-subject" style="${selStyle}">
        <option value="">📚 Jump to subject...</option>
      </select>
      <select id="qj-chapter" style="${selStyle}" disabled>
        <option value="">Chapter...</option>
      </select>
      <select id="qj-section" style="${selStyle}display:none;" disabled>
        <option value="">Section...</option>
      </select>
      <select id="qj-topic" style="${selStyle}" disabled>
        <option value="">Topic (what to study)...</option>
      </select>
    `;

    const _nc = document.querySelector('#notes-panel .notes-container'); if (_nc) _nc.insertBefore(qj, _nc.firstChild);

    const subjectSelect = qj.querySelector('#qj-subject');
    (this.manifestData.exam_categories || []).forEach(category => {
      (category.subjects || []).forEach(subject => {
        const opt = document.createElement('option');
        opt.value = subject.index;
        opt.textContent = `${category.name} → ${subject.name}`;
        subjectSelect.appendChild(opt);
      });
    });

    subjectSelect.addEventListener('change', () => this._onQuickJumpSubjectChange());
    qj.querySelector('#qj-chapter').addEventListener('change', () => this._onQuickJumpChapterChange());
    qj.querySelector('#qj-section').addEventListener('change', () => this._onQuickJumpSectionChange());
    qj.querySelector('#qj-topic').addEventListener('change', () => this._onQuickJumpTopicChange());
  },

  _resetQuickJumpDownstream: function () {
    const chapterSelect = document.getElementById('qj-chapter');
    const sectionSelect = document.getElementById('qj-section');
    const topicSelect = document.getElementById('qj-topic');
    if (chapterSelect) { chapterSelect.innerHTML = '<option value="">Chapter...</option>'; chapterSelect.disabled = true; }
    if (sectionSelect) { sectionSelect.innerHTML = '<option value="">Section...</option>'; sectionSelect.style.display = 'none'; sectionSelect.disabled = true; }
    if (topicSelect) { topicSelect.innerHTML = '<option value="">Topic (what to study)...</option>'; topicSelect.disabled = true; }
  },

  _onQuickJumpSubjectChange: async function () {
    const subjectSelect = document.getElementById('qj-subject');
    const chapterSelect = document.getElementById('qj-chapter');
    const indexPath = subjectSelect.value;

    this._resetQuickJumpDownstream();
    if (!indexPath) return;

    const subjectName = subjectSelect.options[subjectSelect.selectedIndex].textContent;
    await this.loadSubject(indexPath, subjectName);

    (this.subjectIndexData.chapters || []).forEach(ch => {
      const opt = document.createElement('option');
      opt.value = ch.id;
      opt.dataset.file = ch.file;
      opt.textContent = ch.title;
      chapterSelect.appendChild(opt);
    });
    chapterSelect.disabled = false;
  },

  _onQuickJumpChapterChange: async function () {
    const chapterSelect = document.getElementById('qj-chapter');
    const sectionSelect = document.getElementById('qj-section');
    const topicSelect = document.getElementById('qj-topic');
    const chapterId = chapterSelect.value;

    sectionSelect.innerHTML = '<option value="">Section...</option>';
    sectionSelect.style.display = 'none';
    sectionSelect.disabled = true;
    topicSelect.innerHTML = '<option value="">Topic (what to study)...</option>';
    topicSelect.disabled = true;

    if (!chapterId) return;

    const file = chapterSelect.options[chapterSelect.selectedIndex].dataset.file;

    if (!this.chapterCache[chapterId]) {
      try {
        const res = await fetch(file);
        if (!res.ok) throw new Error('chapter file not found: ' + file);
        this.chapterCache[chapterId] = await res.json();
      } catch (err) {
        console.error('Quick jump: failed to load chapter', chapterId, err);
        return;
      }
    }

    const chapterData = this.chapterCache[chapterId];

    if (chapterData.sections && chapterData.sections.length) {
      chapterData.sections.forEach(section => {
        const opt = document.createElement('option');
        opt.value = section.id;
        opt.textContent = section.title;
        sectionSelect.appendChild(opt);
      });
      sectionSelect.style.display = '';
      sectionSelect.disabled = false;
    } else {
      (chapterData.topics || []).forEach(topic => {
        const opt = document.createElement('option');
        opt.value = topic.topic_id || topic.id || '';
        opt.textContent = topic.topic_title || topic.title || 'Untitled';
        topicSelect.appendChild(opt);
      });
      topicSelect.disabled = false;
    }
  },

  _onQuickJumpSectionChange: function () {
    const chapterSelect = document.getElementById('qj-chapter');
    const sectionSelect = document.getElementById('qj-section');
    const topicSelect = document.getElementById('qj-topic');
    const chapterId = chapterSelect.value;
    const sectionId = sectionSelect.value;

    topicSelect.innerHTML = '<option value="">Topic (what to study)...</option>';
    topicSelect.disabled = true;

    if (!chapterId || !sectionId) return;

    const chapterData = this.chapterCache[chapterId];
    if (!chapterData) return;
    const section = (chapterData.sections || []).find(s => String(s.id) === String(sectionId));
    if (!section) return;

    (section.topics || []).forEach(topic => {
      const opt = document.createElement('option');
      opt.value = topic.topic_id || topic.id || '';
      opt.textContent = topic.topic_title || topic.title || 'Untitled';
      topicSelect.appendChild(opt);
    });
    topicSelect.disabled = false;
  },

  _onQuickJumpTopicChange: async function () {
    const chapterSelect = document.getElementById('qj-chapter');
    const sectionSelect = document.getElementById('qj-section');
    const topicSelect = document.getElementById('qj-topic');

    const chapterId = chapterSelect.value;
    const sectionId = sectionSelect.value;
    const topicId = topicSelect.value;
    if (!chapterId || !topicId) return;

    const file = chapterSelect.options[chapterSelect.selectedIndex].dataset.file;

    const searchInput = document.getElementById('note-search');
    const wasSearching = !!(searchInput && searchInput.value);
    if (wasSearching) searchInput.value = '';

    if (this.activeChapterId !== chapterId) {
      await this.toggleChapter(chapterId, file);
    } else if (wasSearching) {
      this.renderChapterBody(chapterId);
      const body = document.getElementById(`chbody-${chapterId}`);
      if (body) body.dataset.rendered = 'true';
    }

    let topicKey;
    if (sectionId) {
      const sectionKey = `${chapterId}__sec-${sectionId}`;
      if (this.activeSectionKey !== sectionKey) {
        this.toggleSection(sectionKey, chapterId);
      }
      topicKey = `${sectionKey}__${topicId}`;
    } else {
      topicKey = `${chapterId}__${topicId}`;
    }

    if (!this.openTopics.has(topicKey)) {
      await this.toggleTopic(topicKey);
    }

    const el = document.getElementById(`tpbody-${topicKey}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};
