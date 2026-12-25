// Solution filter, automatic difficulty index, solution diagrams
(function () {
  let questions = [];
  let levels = [];
  let result = 'All', level = 'All';

  // Text se shuruaati andaza (jab tak attempts ka data kam ho)
  function guess(q) {
    const pct = parseFloat(q.rightPct);
    if (pct >= 0 && pct <= 100) return pct / 100;
    const text = String(q.question || '');
    const opts = Object.values(q.options || {}).join(' ');
    let p = 0.65;
    if (/\d/.test(text) && /\d/.test(opts)) p -= 0.15;
    if (/\b(not|incorrect|except|false)\b/i.test(text)) p -= 0.1;
    if (/assertion|statements?|match the/i.test(text)) p -= 0.15;
    if (text.length > 220) p -= 0.1;
    if (text.length < 70) p += 0.1;
    return Math.min(0.9, Math.max(0.2, p));
  }

  // p = sahi jawab ka hissa. Andaze ko 3 attempts ke barabar weight milta hai.
  function rate(q, history) {
    let n = 0, right = 0;
    const keyed = q.correct && q.options && q.options[q.correct] !== undefined;
    if (keyed) history.forEach(a => {
      const st = a.userState[a.order.indexOf(q.id)];
      if (!st || st.status === 'not-visited') return;
      n++;
      if (st.selectedOption === q.correct) right++;
    });
    const p = (guess(q) * 3 + right) / (3 + n);
    const manual = ['Easy', 'Medium', 'Hard'].includes(q.difficulty) ? q.difficulty : null;
    return { p, n, tag: manual || (p >= 0.7 ? 'Easy' : p >= 0.4 ? 'Medium' : 'Hard') };
  }

  function card() {
    const count = t => levels.filter(l => l.tag === t).length;
    const tiles = ['Easy', 'Medium', 'Hard'].map(t => {
      return `<div class="stat-tile rt-${t}">${t}<strong>${count(t)}</strong></div>`;
    }).join('');
    const rows = levels.map((l, i) => `<tr class="stat-row" onclick="MockPanel.openSolutionDetail(${i})"><td>${i + 1}</td><td><span class="rt-tag rt-${l.tag}">${l.tag}</span></td><td>${l.p.toFixed(2)}</td><td>${l.n}</td></tr>`).join('');
    return `<div class="notes-card"><h3 class="stat-title">Difficulty index (estimated)</h3><div class="stat-grid" style="grid-template-columns:repeat(3,1fr)">${tiles}</div><p style="font-size:.75rem;margin:6px 0">Index 0.70+ Easy, 0.40–0.69 Medium, below 0.40 Hard. Based on the question text and your saved attempts on this device.</p><div class="stat-scroll" style="max-height:240px;overflow-y:auto"><table class="stat-table"><thead><tr><th>Q</th><th>Level</th><th>Index</th><th>Attempts</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  }

  function apply() {
    const list = document.getElementById('solutions-list-container');
    let bar = document.getElementById('rt-bar');
    if (!list) return;
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'rt-bar';
      bar.className = 'rt-bar';
      list.parentNode.insertBefore(bar, list);
      bar.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.r) result = b.dataset.r; else level = b.dataset.l;
        apply();
      });
    }
    const counts = { All: 0, Correct: 0, Incorrect: 0, Skipped: 0 };
    list.querySelectorAll('.mock-sol-card').forEach((el, i) => {
      const span = el.firstElementChild && el.firstElementChild.children[1];
      let r = span ? span.textContent.trim() : '';
      if (r === 'Unattempted') r = 'Skipped';
      counts.All++;
      if (r in counts) counts[r]++;
      const tag = levels[i] && levels[i].tag;
      if (tag && !el.querySelector('.rt-tag')) el.insertAdjacentHTML('beforeend', `<span class="rt-tag rt-${tag}">${tag}</span>`);
      el.style.display = (result === 'All' || r === result) && (level === 'All' || tag === level) ? '' : 'none';
    });
    const pill = (attr, value, label, on) => `<button class="pill-btn ${on ? 'active' : ''}" data-${attr}="${value}">${label}</button>`;
    bar.innerHTML = `<div class="rt-row">${Object.keys(counts).map(k => pill('r', k, `${k} (${counts[k]})`, k === result)).join('')}</div><div class="rt-row">${['All', 'Easy', 'Medium', 'Hard'].map(k => pill('l', k, k === 'All' ? 'All levels' : k, k === level)).join('')}</div>`;
  }

  // Solution view me question ka diagram aur solutionDiagram dikhao
  function diagrams() {
    const head = document.getElementById('sol-question-text');
    const exp = document.getElementById('sol-explanation-text');
    const m = head && head.textContent.match(/^\s*Q(\d+)\./);
    const q = m && questions[m[1] - 1];
    if (!q) return;
    const add = (box, html) => {
      if (box && html && !box.querySelector('.rt-dia')) box.insertAdjacentHTML('beforeend', `<div class="rt-dia">${html}</div>`);
    };
    add(head, q.diagram);
    add(exp, q.solutionDiagram);
  }

  function start() {
    if (typeof MockStats === 'undefined') return;
    const original = MockStats.dashboard;
    MockStats.dashboard = (attempt, qs, history) => {
      questions = qs;
      levels = qs.map(q => rate(q, history));
      result = level = 'All';
      return card() + original(attempt, qs, history);
    };
    const list = document.getElementById('solutions-list-container');
    if (list) new MutationObserver(apply).observe(list, { childList: true });
    const head = document.getElementById('sol-question-text');
    if (head) new MutationObserver(diagrams).observe(head, { childList: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
