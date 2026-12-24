// ============================================================
// 📊 MOCK STATS — saved attempts, scoring and the statistics dashboard
// Pure data + HTML strings; app.js decides when to show them.
// ============================================================
const MockStats = (() => {
  const KEY = 'mock:attempts';
  const LIMIT = 50;
  let memory = null; // used when storage is blocked or full

  function all() {
    if (memory) return memory;
    try { memory = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { memory = []; }
    return memory;
  }

  function save(attempt) {
    const list = all();
    list.unshift(attempt);
    list.splice(LIMIT);
    try { localStorage.setItem(KEY, JSON.stringify(list)); }
    catch (e) { console.warn('Attempt not saved to storage:', e); }
  }

  // A question with no valid answer key is never marked right or wrong
  function resultOf(q, st) {
    const keyed = !!(q.correct && q.options && q.options[q.correct] !== undefined);
    if (!st.selectedOption) return 'skipped';
    if (!keyed) return 'unscored';
    return st.selectedOption === q.correct ? 'correct' : 'incorrect';
  }

  const round = n => Math.round((n + Number.EPSILON) * 100) / 100;

  function group(questions, states) {
    const g = { total: 0, correct: 0, incorrect: 0, skipped: 0, notVisited: 0, seenSkipped: 0, unscored: 0, gained: 0, lost: 0, max: 0, time: 0 };
    questions.forEach((q, i) => {
      const r = resultOf(q, states[i]);
      g.total++;
      g[r]++;
      if (r === 'skipped') g[states[i].status === 'not-visited' ? 'notVisited' : 'seenSkipped']++;
      g.time += states[i].timeMs || 0;
      if (q.correct && q.options && q.options[q.correct] !== undefined) g.max += Number(q.marks.pos) || 0;
      if (r === 'correct') g.gained += Number(q.marks.pos) || 0;
      if (r === 'incorrect') g.lost += Number(q.marks.neg) || 0;
    });
    g.gained = round(g.gained); g.lost = round(g.lost); g.max = round(g.max);
    g.score = round(g.gained - g.lost);
    g.attempted = g.correct + g.incorrect + g.unscored;
    const judged = g.correct + g.incorrect;
    g.accuracy = judged ? Math.round((g.correct / judged) * 100) : null;
    return g;
  }

  const pct = v => v === null ? '—' : v + '%';
  function dur(ms) {
    const s = Math.round(ms / 1000);
    if (s < 60) return s + 's';
    const m = Math.floor(s / 60);
    return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
  }
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const card = (title, body) => `<div class="notes-card"><h3 class="stat-title">${title}</h3>${body}</div>`;
  const tiles = items => `<div class="stat-grid">${items.map(([k, v]) => `<div class="stat-tile"><div>${k}</div><strong>${v}</strong></div>`).join('')}</div>`;
  const table = (head, rows) => `<div class="stat-scroll"><table class="stat-table"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;

  function improvements(t, sections, questions, states, perQ) {
    const tips = [];
    sections.filter(s => s.g.accuracy !== null && s.g.accuracy < 60)
      .sort((a, b) => a.g.accuracy - b.g.accuracy).slice(0, 3)
      .forEach(s => tips.push(`Revise <b>${esc(s.name)}</b>: accuracy ${s.g.accuracy}% (${s.g.incorrect} wrong).`));
    if (t.lost > 0) tips.push(`Negative marking cost you <b>${t.lost} marks</b>. Skip a question when you cannot rule out any option.`);
    if (t.skipped > 0) {
      const worst = sections.slice().sort((a, b) => b.g.skipped - a.g.skipped)[0];
      tips.push(`You left <b>${t.skipped}</b> questions unanswered, ${worst.g.skipped} of them in ${esc(worst.name)}.`);
    }
    const nums = test => questions.map((q, i) => test(q, states[i]) ? i + 1 : null).filter(Boolean);
    const short = a => a.slice(0, 10).map(n => 'Q' + n).join(', ') + (a.length > 10 ? ` and ${a.length - 10} more` : '');
    const slow = nums((q, s) => perQ && s.timeMs > 2 * perQ);
    if (slow.length) tips.push(`Took more than twice the average time allowed: ${short(slow)}.`);
    const rushed = nums((q, s) => resultOf(q, s) === 'incorrect' && s.timeMs < 10000);
    if (rushed.length) tips.push(`Answered wrong in under 10 seconds, so read these again: ${short(rushed)}.`);
    if (!tips.length) tips.push(t.attempted ? 'No clear weak area in this attempt.' : 'Answer some questions to get suggestions.');
    return `<ul class="stat-tips">${tips.map(x => `<li>${x}</li>`).join('')}</ul>`;
  }

  const seen = states => states.filter(s => s.status !== 'not-visited').length;

  // history = saved attempts of the same test, newest first
  function dashboard(attempt, questions, history) {
    const states = attempt.userState;
    const t = group(questions, states);
    const names = [...new Set(questions.map(q => q.section || 'General'))];
    const sections = names.map(name => {
      const idx = questions.map((q, i) => (q.section || 'General') === name ? i : -1).filter(i => i >= 0);
      return { name, seen: seen(idx.map(i => states[i])), g: group(idx.map(i => questions[i]), idx.map(i => states[i])) };
    });
    const allowed = (attempt.timeMins || 0) * 60000;
    const perQ = t.total ? allowed / t.total : 0;
    const timeOf = kind => {
      const xs = states.filter((s, i) => resultOf(questions[i], s) === kind);
      return xs.length ? dur(xs.reduce((a, s) => a + (s.timeMs || 0), 0) / xs.length) : '—';
    };
    const label = { correct: '✅ Correct', incorrect: '❌ Wrong', skipped: '— Skipped', unscored: 'No key' };

    return card('Score & speed', tiles([
        ['Marks gained', '+' + t.gained], ['Negative marks', '-' + t.lost],
        ['Attempted', `${t.attempted} / ${t.total}`], ['Time used', `${dur(t.time)}${allowed ? ' / ' + dur(allowed) : ''}`],
        ['Avg time per question seen', seen(states) ? dur(t.time / seen(states)) : '—'], ['Allowed per question', perQ ? dur(perQ) : '—'],
        ['Answers per minute', t.time >= 1000 ? (t.attempted / (t.time / 60000)).toFixed(1) : '—'], ['Marked for review', states.filter(s => s.status === 'review').length],
        ['Avg time, correct', timeOf('correct')], ['Avg time, wrong', timeOf('incorrect')]
      ])) +
      card('Section-wise analysis', table(['Section', 'Right', 'Wrong', 'Left', 'Acc.', 'Score', 'Time', 'Per Q'],
        sections.map(s => `<tr><td>${esc(s.name)}</td><td>${s.g.correct}</td><td>${s.g.incorrect}</td><td>${s.g.skipped}</td><td>${pct(s.g.accuracy)}</td><td>${s.g.score}/${s.g.max}</td><td>${dur(s.g.time)}</td><td>${s.seen ? dur(s.g.time / s.seen) : '—'}</td></tr>`))) +
      card('Improvement areas', improvements(t, sections, questions, states, perQ)) +
      (history.length > 1 ? card('Your attempts on this test', table(['Date', 'Score', 'Accuracy', 'Time'],
        history.slice(0, 10).map(a => `<tr><td>${esc(when(a.date))}${a.id === attempt.id ? ' •' : ''}</td><td>${a.score}/${a.maxScore}</td><td>${pct(a.accuracy)}</td><td>${dur(a.timeMs)}</td></tr>`))) : '') +
      card('Question-wise (tap a row for the solution)', table(['Q', 'You', 'Key', 'Result', 'Time'],
        questions.map((q, i) => `<tr class="stat-row" onclick="MockPanel.openSolutionDetail(${i})"><td>${i + 1}</td><td>${esc(states[i].selectedOption || '—')}</td><td>${esc(q.correct || '—')}</td><td>${label[resultOf(q, states[i])]}</td><td>${dur(states[i].timeMs || 0)}</td></tr>`)));
  }

  function when(ts) {
    return new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function reportList() {
    const list = all();
    if (!list.length) return '<div class="notes-card">No attempts yet. Submit a mock test and it will appear here.</div>';
    return list.map(a => `
      <button class="notes-card report-item" onclick="MockPanel.openReport('${esc(a.id)}')">
        <strong>${esc(a.testTitle)}</strong>
        <span>${esc(when(a.date))}</span>
        <span>${a.maxScore ? `Score ${a.score}/${a.maxScore}` : 'Not scored'} · Accuracy ${pct(a.accuracy)} · ${a.attempted}/${a.total} attempted</span>
      </button>`).join('');
  }

  return { all, save, group, resultOf, dashboard, reportList, pct };
})();
