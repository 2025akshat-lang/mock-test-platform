/* GK Spark v1.1 - independent module (exam-oriented fact cards)
 * - Does NOT use calendar.json or daily-highlight.js
 * - Reads data/gk-spark/index.json, loads an entry file only when tapped
 * - Shows a small teaser card right below the home notification card
 *   (anchor = element just above #view-level-1; fallback = just above #view-level-1)
 * - Card hides itself when the home grid (#view-level-1) is hidden (level 2/3)
 * - Dated entries (MM-DD) come first for today; undated history points fill in randomly
 * All errors are swallowed: if this file fails, nothing else on the site is affected.
 */
(function () {
  'use strict';

  var CFG = {
    base: 'data/gk-spark/',
    retries: 12,
    retryMs: 500,
    rotateMs: 12000,  // har 12s me agla card (padhne ke liye poora time)
    fadeMs: 350
  };

  var state = { list: [], i: 0, card: null, sheet: null, observer: null, timer: null };

  function $(s) { try { return document.querySelector(s); } catch (e) { return null; } }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function safeFetch(path) {
    return fetch(CFG.base + path, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(path + ' -> HTTP ' + r.status);
      return r.json();
    });
  }

  /* ---------- selection ---------- */
  function seedRand(seed) {
    var s = seed;
    return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }

  function buildList(entries) {
    var d = new Date();
    var mmdd = ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    var dated = entries.filter(function (e) { return e.date === mmdd; });
    var undated = entries.filter(function (e) { return !e.date; });
    // same shuffle all day, different tomorrow
    var rnd = seedRand(d.getFullYear() * 1000 + (d.getMonth() + 1) * 40 + d.getDate());
    for (var k = undated.length - 1; k > 0; k--) {
      var j = Math.floor(rnd() * (k + 1));
      var t = undated[k]; undated[k] = undated[j]; undated[j] = t;
    }
    return dated.concat(undated);
  }

  /* ---------- styles ---------- */
  function injectStyle() {
    if ($('#gk-style')) return;
    var css =
      '.gk-card{display:flex;align-items:center;gap:14px;width:100%;margin:12px 0;padding:14px 16px;background:linear-gradient(135deg,#eaf2ff 0%,#f7fbff 48%,#fff7e8 100%);border:1px solid #e2e8f0;border-left:0;border-right:0;cursor:pointer;-webkit-tap-highlight-color:transparent;box-sizing:border-box;transition:opacity .35s ease;position:relative;overflow:hidden}' +
      '.gk-card::after{content:"";position:absolute;right:-36px;top:-48px;width:132px;height:132px;border-radius:50%;background:radial-gradient(circle,rgba(37,99,235,.12),rgba(37,99,235,0) 70%);pointer-events:none}' +
      '.gk-card:active{transform:scale(.99)}' +
      '.gk-card.gk-out{opacity:0}' +
      '@media (prefers-reduced-motion:reduce){.gk-card{transition:none}.gk-badge{animation:none}}' +
      '.gk-badge{flex:0 0 46px;width:46px;height:46px;border-radius:15px;display:flex;align-items:center;justify-content:center;background:linear-gradient(150deg,#ffffff,#e4eeff);box-shadow:0 2px 6px rgba(37,99,235,.14),inset 0 0 0 1px rgba(37,99,235,.10);animation:gkGlow 3.2s ease-in-out infinite}' +
      '.gk-emoji{font-size:23px;line-height:1}' +
      '@keyframes gkGlow{0%,100%{box-shadow:0 2px 6px rgba(37,99,235,.14),inset 0 0 0 1px rgba(37,99,235,.10)}50%{box-shadow:0 4px 14px rgba(37,99,235,.28),inset 0 0 0 1px rgba(37,99,235,.18)}}' +
      '.gk-body{flex:1;min-width:0}' +
      '.gk-tag{font-size:11px;font-weight:700;letter-spacing:.4px;color:#2563eb;text-transform:uppercase}' +
      '.gk-hook{font-size:15px;font-weight:600;color:#111827;line-height:1.35;margin-top:2px}' +
      '.gk-sub{font-size:12px;color:#6b7280;margin-top:3px}' +
      '.gk-ov{position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:99998;opacity:0;transition:opacity .2s}' +
      '.gk-ov.on{opacity:1}' +
      '.gk-sheet{position:fixed;left:0;right:0;bottom:0;max-height:82vh;overflow:auto;-webkit-overflow-scrolling:touch;background:#fff;border-radius:20px 20px 0 0;padding:18px 16px 28px;z-index:99999;transform:translateY(100%);transition:transform .25s ease;box-sizing:border-box}' +
      '.gk-sheet{overscroll-behavior:contain}' +
      '.gk-sheet.on{transform:translateY(0)}' +
      '.gk-h{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}' +
      '.gk-title{font-size:19px;font-weight:800;color:#111827;margin:4px 0 2px}' +
      '.gk-x{border:0;background:#f1f5f9;border-radius:50%;width:32px;height:32px;font-size:16px;cursor:pointer;flex-shrink:0}' +
      '.gk-sec{font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;margin:16px 0 6px}' +
      '.gk-row{display:flex;gap:8px;padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:14px}' +
      '.gk-k{flex:0 0 38%;color:#64748b}.gk-v{flex:1;color:#111827;font-weight:600}' +
      '.gk-li{font-size:14px;color:#1f2937;margin:6px 0;padding-left:4px}' +
      '.gk-q{font-size:14px;font-weight:600;color:#111827;margin:10px 0 6px}' +
      '.gk-opt{display:block;width:100%;text-align:left;margin:4px 0;padding:9px 11px;border:1px solid #d7deea;border-radius:10px;background:#fff;font-size:14px;cursor:pointer}' +
      '.gk-opt.ok{background:#dcfce7;border-color:#22c55e}.gk-opt.no{background:#fee2e2;border-color:#ef4444}' +
      '.gk-next{margin-top:18px;width:100%;padding:11px;border:0;border-radius:12px;background:#2563eb;color:#fff;font-size:15px;font-weight:700;cursor:pointer}';
    var s = document.createElement('style');
    s.id = 'gk-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  /* ---------- teaser card ---------- */
  // Har entry ka apna symbol (index.json ka `icon`), warna ek sparkle.
  function badge(icon) {
    var b = el('div', 'gk-badge');
    b.appendChild(el('span', 'gk-emoji', icon || '\u2728'));
    return b;
  }

  function renderCard() {
    var e = state.list[state.i];
    if (!e) return;
    if (!state.card) {
      state.card = el('div', 'gk-card');
      state.card.setAttribute('role', 'button');
      state.card.addEventListener('click', function () { if (Date.now() < (state.swallow || 0)) return; openSheet(); });
      bindSwipe(state.card);
    }
    var c = state.card;
    c.textContent = '';
    c.appendChild(badge(e.icon));
    var box = el('div', 'gk-body');
    box.appendChild(el('div', 'gk-tag', (e.date ? 'Today\'s GK Spark' : 'GK Spark') + ' \u00b7 ' + (state.i + 1) + '/' + state.list.length + (state.list.length > 1 ? ' \u00b7 \u2190 swipe \u2192' : '')));
    box.appendChild(el('div', 'gk-hook', e.hook || e.title));
    box.appendChild(el('div', 'gk-sub', 'Tap karke exam points padho'));
    c.appendChild(box);
  }

  /* ---------- auto-rotate (fade in place) ---------- */
  function reducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  // Rotate only jab card sach me user ke saamne ho.
  function canRotate() {
    if (state.list.length < 2) return false;        // ek hi entry: ghumane ki cheez nahi
    if (state.sheet) return false;                  // sheet khuli hai: neeche ka card na badle
    if (Date.now() < (state.hold || 0)) return false;
    if (document.hidden) return false;               // tab background me hai
    if (state.card && state.card.style.display === 'none') return false; // level 2/3 khula hai
    return true;
  }

  function nextCard() {
    state.i = (state.i + 1) % state.list.length;
    renderCard();
  }

  function tick() {
    if (!canRotate() || !state.card) return;
    if (reducedMotion()) { nextCard(); return; }
    var c = state.card;
    c.classList.add('gk-out');
    setTimeout(function () {
      if (!state.card) return;
      nextCard();
      void state.card.offsetWidth;   // reflow, warna fade-in nahi chalega
      state.card.classList.remove('gk-out');
    }, CFG.fadeMs);
  }

  function startAuto() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    if (state.list.length < 2) return;
    state.timer = setInterval(tick, CFG.rotateMs);
  }

  /* ---------- swipe: left = next, right = previous ---------- */
  function slideTo(dir) {
    var c = state.card, n = state.list.length;
    if (!c || n < 2) return;
    state.i = (state.i + dir + n) % n;
    if (reducedMotion()) { renderCard(); return; }
    c.style.transition = 'none';
    c.style.transform = 'translateX(' + (dir * 40) + '%)';
    c.style.opacity = '0';
    renderCard();
    void c.offsetWidth;
    c.style.transition = 'transform .25s ease, opacity .25s ease';
    c.style.transform = '';
    c.style.opacity = '';
  }

  function bindSwipe(c) {
    c.style.touchAction = 'pan-y';
    var x0 = 0, y0 = 0, dx = 0, on = false, moved = false;
    c.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
      dx = 0; on = true; moved = false;
    }, { passive: true });
    c.addEventListener('touchmove', function (e) {
      if (!on) return;
      dx = e.touches[0].clientX - x0;
      var dy = e.touches[0].clientY - y0;
      if (Math.abs(dy) > Math.abs(dx)) { on = false; c.style.transform = ''; return; }
      if (Math.abs(dx) > 8) moved = true;
      c.style.transition = 'none';
      c.style.transform = 'translateX(' + dx + 'px)';
    }, { passive: true });
    c.addEventListener('touchend', function () {
      if (!on) return;
      on = false;
      c.style.transition = '';
      if (Math.abs(dx) > 50 && state.list.length > 1) {
        state.hold = Date.now() + CFG.rotateMs;
        slideTo(dx < 0 ? 1 : -1);
      } else {
        c.style.transform = '';
      }
      if (moved) state.swallow = Date.now() + 350;
    }, { passive: true });
  }

  /* ---------- bottom sheet ---------- */
  function closeSheet() {
    if (!state.sheet) return;
    var s = state.sheet;
    s.ov.classList.remove('on'); s.box.classList.remove('on');
    setTimeout(function () {
      if (s.ov.parentNode) s.ov.parentNode.removeChild(s.ov);
      if (s.box.parentNode) s.box.parentNode.removeChild(s.box);
    }, 260);
    state.sheet = null;
  }

  function bindSheetDrag(box) {
    var y0 = 0, dy = 0, on = false;
    box.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || box.scrollTop > 0) { on = false; return; }
      y0 = e.touches[0].clientY; dy = 0; on = true;
    }, { passive: true });
    box.addEventListener('touchmove', function (e) {
      if (!on) return;
      dy = e.touches[0].clientY - y0;
      if (dy <= 0 || box.scrollTop > 0) { dy = 0; box.style.transition = ''; box.style.transform = ''; return; }
      box.style.transition = 'none';
      box.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: true });
    box.addEventListener('touchend', function () {
      if (!on) return;
      on = false;
      box.style.transition = '';
      box.style.transform = '';
      if (dy > 90) closeSheet();
    }, { passive: true });
  }

  function openSheet() {
    if (state.sheet) return;
    var ov = el('div', 'gk-ov'), box = el('div', 'gk-sheet');
    ov.addEventListener('click', closeSheet);
    document.body.appendChild(ov); document.body.appendChild(box);
    state.sheet = { ov: ov, box: box };
    bindSheetDrag(box);
    requestAnimationFrame(function () { ov.classList.add('on'); box.classList.add('on'); });
    fillSheet();
  }

  function fillSheet() {
    var s = state.sheet; if (!s) return;
    var meta = state.list[state.i];
    s.box.textContent = '';
    s.box.appendChild(el('div', 'gk-sub', 'Loading...'));
    safeFetch('entries/' + meta.file).then(function (d) {
      if (state.sheet !== s) return;
      s.box.textContent = '';
      var h = el('div', 'gk-h');
      var left = el('div');
      left.appendChild(el('div', 'gk-tag', d.kind || (d.date ? 'Date based' : 'History point')));
      left.appendChild(el('div', 'gk-title', (d.icon ? d.icon + ' ' : '') + d.title));
      h.appendChild(left);
      var x = el('button', 'gk-x', '\u2715'); x.addEventListener('click', closeSheet);
      h.appendChild(x);
      s.box.appendChild(h);

      if (d.facts) {
        s.box.appendChild(el('div', 'gk-sec', 'Quick facts'));
        Object.keys(d.facts).forEach(function (k) {
          var r = el('div', 'gk-row');
          r.appendChild(el('div', 'gk-k', k)); r.appendChild(el('div', 'gk-v', String(d.facts[k])));
          s.box.appendChild(r);
        });
      }
      if (d.themes && Object.keys(d.themes).length) {
        s.box.appendChild(el('div', 'gk-sec', 'Year-wise theme'));
        Object.keys(d.themes).sort().reverse().forEach(function (y) {
          var r = el('div', 'gk-row');
          r.appendChild(el('div', 'gk-k', y)); r.appendChild(el('div', 'gk-v', d.themes[y]));
          s.box.appendChild(r);
        });
      }
      if (d.exam_points && d.exam_points.length) {
        s.box.appendChild(el('div', 'gk-sec', 'Exam points'));
        d.exam_points.forEach(function (p) { s.box.appendChild(el('div', 'gk-li', '\u2022 ' + p)); });
      }
      if (d.mcqs && d.mcqs.length) {
        s.box.appendChild(el('div', 'gk-sec', 'Quick practice'));
        d.mcqs.forEach(function (m) { s.box.appendChild(mcq(m)); });
      }
      var nx = el('button', 'gk-next', 'One more GK Spark \u2192');
      nx.addEventListener('click', function () {
        state.i = (state.i + 1) % state.list.length;
        renderCard(); fillSheet(); s.box.scrollTop = 0;
      });
      var row = el('div'); row.style.cssText = 'display:flex;gap:8px;margin-top:18px';
      var pv = el('button', 'gk-next', '\u2190 Previous');
      pv.style.cssText = 'flex:1;margin-top:0;width:auto;background:#e2e8f0;color:#111827';
      pv.addEventListener('click', function () {
        state.i = (state.i - 1 + state.list.length) % state.list.length;
        renderCard(); fillSheet(); s.box.scrollTop = 0;
      });
      nx.style.cssText = 'flex:1;margin-top:0;width:auto';
      row.appendChild(pv); row.appendChild(nx); s.box.appendChild(row);
    }).catch(function (err) {
      if (state.sheet !== s) return;
      s.box.textContent = '';
      s.box.appendChild(el('div', 'gk-sub', 'This card could not load: ' + err.message));
      var b = el('button', 'gk-next', 'Close'); b.addEventListener('click', closeSheet);
      s.box.appendChild(b);
    });
  }

  function mcq(m) {
    var w = el('div');
    w.appendChild(el('div', 'gk-q', m.q));
    var done = false;
    (m.options || []).forEach(function (o, idx) {
      var b = el('button', 'gk-opt', o);
      b.addEventListener('click', function () {
        if (done) return; done = true;
        var right = (idx === m.answer);
        b.classList.add(right ? 'ok' : 'no');
        if (!right && w.children[m.answer + 1]) w.children[m.answer + 1].classList.add('ok');
      });
      w.appendChild(b);
    });
    return w;
  }

  /* ---------- mounting (below notification card, above home grid) ---------- */
  function findAnchor() {
    var v1 = $('#view-level-1');
    if (!v1 || !v1.parentNode) return null;
    var p = v1.previousElementSibling;
    while (p && (p.id === 'nav-header-bar' || p === state.card)) {
      p = p.previousElementSibling;
    }
    return p; // notification card, or null if it has not rendered yet
  }

  function syncVisibility(v1) {
    if (!v1 || !window.MutationObserver || state.observer) return;
    var apply = function () {
      if (state.card) state.card.style.display = (v1.style.display === 'none') ? 'none' : '';
    };
    apply();
    state.observer = new MutationObserver(apply);
    state.observer.observe(v1, { attributes: true, attributeFilter: ['style'] });
  }

  function mount(tries) {
    if (!state.card || state.card.parentNode) return;
    var v1 = $('#view-level-1');
    var a = findAnchor();
    if (a && a.parentNode) {
      a.parentNode.insertBefore(state.card, a.nextSibling);
      syncVisibility(v1);
      return;
    }
    if (tries > 0) { setTimeout(function () { mount(tries - 1); }, CFG.retryMs); return; }
    // fallback: notification card not found, place right above the home grid
    if (v1 && v1.parentNode) {
      v1.parentNode.insertBefore(state.card, v1);
      syncVisibility(v1);
    }
  }

  /* ---------- boot ---------- */
  function boot() {
    try {
      injectStyle();
      safeFetch('index.json').then(function (idx) {
        var entries = (idx && idx.entries) || [];
        state.list = buildList(entries);
        if (!state.list.length) return;
        renderCard();
        mount(CFG.retries);
        startAuto();
      }).catch(function () { /* silent: module just stays hidden */ });
    } catch (e) { /* never break the host page */ }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
