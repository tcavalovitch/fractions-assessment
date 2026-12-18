/* Teacher Dashboard for the Topic 12 & 13 Fractions worksheet.
   Shows exactly what each student number turned in: every choice, symbol, number line and written answer.
   Turn-ins come from the teacher's private GitHub repository (one Issue each), from backup files,
   or from made-up sample students. */
(function () {
  'use strict';
  const B = window.FractionsBank;
  const G = window.GitHubStore;
  const CFG = window.ASSESSMENT_CONFIG || {};
  const N = B.count;
  const CLASSES = G.classes();
  const REFRESH_MS = 45000;
  const app = document.getElementById('app');
  const sourceEl = document.getElementById('source');
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const frac = s => B.stackedFractions(esc(s));

  function makeStore(getArea) {
    let area = null;
    try { area = getArea(); area.setItem('__dash', '1'); area.removeItem('__dash'); } catch (e) { area = null; }
    const mem = {};
    return {
      get(k, d) { try { const v = area ? area.getItem(k) : mem[k]; return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
      set(k, v) { const s = JSON.stringify(v); try { if (area) area.setItem(k, s); else mem[k] = s; } catch (e) { mem[k] = s; } },
      del(k) { try { if (area) area.removeItem(k); } catch (e) { /* ignore */ } delete mem[k]; }
    };
  }
  const LOCAL = makeStore(() => window.localStorage);
  const SESSION = makeStore(() => window.sessionStorage);
  const K = { key: 'fractionsDash.key', auto: 'fractionsDash.autoRefresh', sort: 'fractionsDash.sort', cls: 'fractionsDash.class' };
  const savedKey = () => SESSION.get(K.key, null) || LOCAL.get(K.key, null);

  const S = {
    source: null, entries: [], subs: [], all: [], students: [], cls: LOCAL.get(K.cls, CLASSES[0].id), skipped: 0, fileCount: 0, repoUrl: '', repoPublic: false, loadedAt: null,
    sort: LOCAL.get(K.sort, 'number'), qsort: 'order', filter: 'all', attemptSel: {},
    newIds: new Set(), timer: null, loading: false, refreshError: '', pendingRender: false
  };

  /* ---------- small helpers ---------- */
  const toDate = v => { if (!v) return null; const d = v instanceof Date ? v : new Date(v); return isNaN(d.getTime()) ? null : d; };
  const fmtTime = d => d ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  const fmtWhen = d => { if (!d) return '—'; return d.toDateString() === new Date().toDateString() ? fmtTime(d) : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ', ' + fmtTime(d); };
  const fmtFull = d => d ? d.toLocaleString([], { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'at an unknown time';
  const fmtDuration = ms => {
    if (!(ms >= 0)) return '';
    const m = Math.round(ms / 60000);
    if (m < 1) return 'under 1 min';
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60), rest = m % 60;
    if (h < 24) return h + ' h' + (rest ? ' ' + rest + ' min' : '');
    const days = Math.round(h / 24); return days + (days === 1 ? ' day' : ' days');
  };
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
  const words = t => (String(t || '').trim().match(/\S+/g) || []).length;
  const statusOf = g => !g.auto ? (g.answered ? 'review' : 'blank') : (!g.answered ? 'blank' : (g.correct ? 'correct' : 'wrong'));
  const STATUS_TEXT = { correct: 'Correct', wrong: 'Not correct', blank: 'Blank', review: 'Read and grade' };
  const STATUS_ICON = { correct: '✓', wrong: '✗', blank: '–', review: '✎' };
  const kindOf = i => (B.special[i] ? B.special[i].kind : 'choice');
  const label = x => x && x.num ? 'Student ' + x.num : 'No number';
  const repoName = () => G.repo() || ('YOUR-USERNAME/' + String(CFG.answersRepo || 'fractions-assessment-answers').split('/').pop());

  /* ---------- reading turn-ins ---------- */
  function convertOld(p) { // backup files made by the first version of the worksheet
    const out = { type: 'backup', assessmentId: B.id, submittedAt: p.savedAt, responses: { answers: {}, writing: {}, lines: {}, symbols: {} } };
    if (typeof p.student === 'string' && /^\s*\d{1,2}\s*$/.test(p.student)) out.studentNumber = Number(p.student);
    p.responses.forEach(x => {
      const q = Number(x && x.question); if (!q) return;
      if (x.selected) out.responses.answers[q] = String(x.selected).split(',').map(s => s.trim()).filter(Boolean);
      if (x.written) out.responses.writing[q] = x.written;
      if (x.line) out.responses.lines[q] = x.line;
      if (x.symbol) out.responses.symbols[q] = x.symbol;
    });
    return out;
  }
  function numberOf(p) {
    const n = Number(p.studentNumber);
    return Number.isInteger(n) && n >= 1 && n <= 99 ? n : null;
  }
  function normalize(e) {
    let p = e && (e.payload || e);
    if (!p || typeof p !== 'object') return null;
    if (Array.isArray(p.responses)) p = convertOld(p);
    if (!p.responses || typeof p.responses !== 'object') return null;
    if (p.assessmentId && p.assessmentId !== B.id) return { foreign: true };
    const r = p.responses;
    const responses = { answers: r.answers || {}, writing: r.writing || {}, lines: r.lines || {}, symbols: r.symbols || {} };
    const num = numberOf(p);
    const cls = (p.classId != null ? String(p.classId).replace(/[^A-Za-z0-9_]/g, '').slice(0, 20) : '') || 'none';
    const when = toDate(e.receivedAt) || toDate(p.submittedAt) || toDate(p.savedAt);
    const id = String(p.submissionId || ('file:' + cls + ':' + (num || 'x') + ':' + (p.submittedAt || p.savedAt || e.fileName || '')));
    const raw = Object.assign({}, p); delete raw.student; // never show a name, even from an old backup
    return {
      id, num, cls, key: cls + '-' + (num || 'x'), receivedAt: when, startedAt: toDate(p.startedAt),
      scoreChecks: (Array.isArray(p.scoreChecks) ? p.scoreChecks : []).filter(c => c && typeof c === 'object')
        .map(c => ({ at: toDate(c.at), correct: Number(c.correct) || 0, total: Number(c.total) || 0, via: c.via === 'print' ? 'print' : 'check' })),
      origin: e.origin || 'file', fileName: e.fileName || '', issueNumber: e.issueNumber || null, issueUrl: e.issueUrl || '',
      responses, graded: B.scoreAll(responses), raw, receipt: p.submissionId ? G.receiptOf(p.submissionId) : ''
    };
  }
  function group(subs) {
    const map = new Map();
    subs.forEach(s => { if (!map.has(s.key)) map.set(s.key, []); map.get(s.key).push(s); });
    const out = [];
    map.forEach((list, key) => {
      list.sort((a, b) => (a.receivedAt || 0) - (b.receivedAt || 0));
      out.push({ key, num: list[0].num, cls: list[0].cls, attempts: list, latest: list[list.length - 1] });
    });
    return out;
  }
  function ingest(entries, markNew) {
    const seen = new Set(), subs = [];
    let skipped = 0;
    entries.forEach(e => {
      const s = normalize(e);
      if (!s || s.foreign) { skipped++; return; }
      if (seen.has(s.id)) return; // the same turn-in saved twice (for example after a lost connection)
      seen.add(s.id); subs.push(s);
    });
    const before = new Set(S.subs.map(s => s.id));
    S.newIds = markNew && S.subs.length ? new Set(subs.filter(s => !before.has(s.id)).map(s => s.id)) : new Set();
    S.entries = entries; S.subs = subs; S.skipped = skipped; S.all = group(subs); applyClass(); S.loadedAt = new Date();
  }

  /* ---------- classes ---------- */
  function className(id) {
    const c = CLASSES.find(x => x.id === id);
    return c ? c.name : id === 'none' ? 'No class' : 'Class ' + id;
  }
  function classOptions() { // the classes in config.js, plus any other class found in the turn-ins
    const opts = CLASSES.map(c => ({ id: c.id, name: c.name, size: c.size }));
    [...new Set(S.all.map(s => s.cls))].filter(id => !opts.some(o => o.id === id))
      .forEach(id => opts.push({ id, name: className(id), size: 0 }));
    return opts;
  }
  function currentClass() { const o = classOptions(); return o.find(x => x.id === S.cls) || o[0]; }
  function applyClass() { const c = currentClass(); S.cls = c.id; S.students = S.all.filter(s => s.cls === c.id); }
  function setClass(id) { S.cls = String(id); LOCAL.set(K.cls, S.cls); applyClass(); }
  function classBarHTML() {
    const opts = classOptions();
    if (opts.length < 2) return '';
    return '<nav class="classbar" aria-label="Classes">' + opts.map(o => {
      const n = S.all.filter(s => s.cls === o.id && (!o.size || (s.num && s.num <= o.size))).length;
      return '<button type="button" data-cls="' + esc(o.id) + '" aria-pressed="' + (o.id === S.cls) + '"><b>' + esc(o.name) + '</b><span>' + (o.size ? n + ' of ' + o.size : n) + ' turned in</span></button>';
    }).join('') + '</nav>';
  }

  /* ---------- class statistics ---------- */
  function itemStats(i) {
    let answered = 0, correct = 0, review = 0;
    S.students.forEach(s => { const g = s.latest.graded.details[i - 1]; if (g.answered) answered++; if (g.auto && g.correct) correct++; if (g.needsTeacher) review++; });
    const n = S.students.length;
    return { n, answered, correct, review, auto: kindOf(i) !== 'text', pct: n ? Math.round(correct / n * 100) : 0 };
  }
  function lineIssue(line, sp) {
    const bad = B.lineDiagnosis(line, sp.parts, sp.numerator).filter(d => !d.ok);
    if (!bad.length) return '';
    const t = bad[0].text;
    if (/^No tick/.test(t)) return 'No tick marks';
    if (/tick marks placed/.test(t)) return 'Wrong number of parts';
    if (/not equal/.test(t)) return 'Parts not equal';
    if (/not placed/.test(t)) return 'Point not placed';
    return 'Point in the wrong place';
  }
  function topWrong(i) {
    const counts = new Map(), sp = B.special[i];
    S.students.forEach(s => {
      const g = s.latest.graded.details[i - 1];
      if (!g.auto || !g.answered || g.correct) return;
      const k = sp && sp.kind === 'numberline' ? lineIssue(s.latest.responses.lines[i], sp) : g.text;
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    let best = null;
    counts.forEach((n, k) => { if (!best || n > best.n) best = { k, n }; });
    return best;
  }
  function missingNumbers() {
    const have = new Set(S.students.map(s => s.num));
    const out = []; for (let n = 1; n <= currentClass().size; n++) if (!have.has(n)) out.push(n);
    return out;
  }
  const keyOrder = s => s.num || 1000;
  function sortedStudents() {
    const list = S.students.slice();
    list.sort((a, b) => {
      if (S.sort === 'score') return (a.latest.graded.correct - b.latest.graded.correct) || keyOrder(a) - keyOrder(b);
      if (S.sort === 'time') return (b.latest.receivedAt || 0) - (a.latest.receivedAt || 0);
      return keyOrder(a) - keyOrder(b);
    });
    return list;
  }
  const classAverage = () => S.students.length ? Math.round(S.students.reduce((t, s) => t + s.latest.graded.correct / s.latest.graded.total, 0) / S.students.length * 100) : null;

  /* ---------- talking to GitHub ---------- */
  function problemText(e) {
    const repo = esc(repoName());
    switch (e && e.kind) {
      case 'key': return 'GitHub says this key isn\'t valid. It may be mistyped, expired, or deleted. Make a new key (step 2 below) and paste it here.';
      case 'missing': return 'GitHub can\'t find ' + repo + ' with this key. Check that the repository exists and that the key was given access to it under "Repository access".';
      case 'permission': return 'This key can see ' + repo + ' but can\'t read its turn-ins. Edit the key on GitHub and set Issues to "Read and write".';
      case 'rate': return 'GitHub\'s hourly limit was reached. Wait a few minutes, then try again.';
      case 'disabled': return 'Issues are turned off in ' + repo + '. Turn them on in the repository\'s Settings, under General, then Features.';
      case 'network': return 'Couldn\'t reach GitHub. Check your internet connection and try again.';
      case 'config': return 'The answers repository isn\'t set. Put its name in config.js (answersRepo).';
      default: return 'GitHub answered: ' + esc((e && e.message) || e);
    }
  }
  async function connect(key, remember, fromLink) {
    const btn = $('#open-btn'); if (btn) { btn.disabled = true; btn.textContent = 'Opening…'; }
    try {
      const info = await G.repoInfo(key);
      const entries = await G.listTurnIns(key);
      if (fromLink || !remember) { SESSION.set(K.key, key); if (!fromLink) LOCAL.del(K.key); } else { LOCAL.set(K.key, key); SESSION.del(K.key); }
      S.source = 'github'; S.repoUrl = info.html_url || ''; S.repoPublic = info.private === false; S.refreshError = '';
      S.subs = []; ingest(entries, false);
      startTimer(); route(true);
    } catch (e) {
      renderConnect(problemText(e));
    }
  }
  async function refresh() {
    if (S.source !== 'github' || S.loading) return;
    const key = savedKey(); if (!key) return;
    S.loading = true; paintSource();
    try {
      ingest(await G.listTurnIns(key), true);
      S.refreshError = '';
      rerender();
    } catch (e) { S.refreshError = problemText(e).replace(/<[^>]+>/g, ''); }
    finally { S.loading = false; paintSource(); }
  }
  function startTimer() {
    stopTimer();
    S.timer = setInterval(() => { if (document.visibilityState === 'visible' && LOCAL.get(K.auto, true)) refresh(); }, REFRESH_MS);
  }
  function stopTimer() { if (S.timer) clearInterval(S.timer); S.timer = null; }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S.source === 'github' && LOCAL.get(K.auto, true) && S.loadedAt && Date.now() - S.loadedAt > REFRESH_MS) refresh();
  });
  function signOut() {
    stopTimer(); SESSION.del(K.key); LOCAL.del(K.key);
    Object.assign(S, { source: null, entries: [], subs: [], all: [], students: [], skipped: 0, fileCount: 0, repoUrl: '', repoPublic: false, newIds: new Set(), refreshError: '' });
    if (location.hash && location.hash !== '#/') location.hash = '#/'; else route(true);
  }
  function startSample() {
    stopTimer();
    S.source = 'sample'; S.subs = [];
    ingest(window.HubSample.build(), false);
    route(true);
  }
  async function removeTurnIn(id) {
    const sub = S.subs.find(s => s.id === id);
    if (!sub || !sub.issueNumber) return;
    if (!window.confirm('Remove this turn-in from ' + label(sub) + (classOptions().length > 1 ? ' in ' + className(sub.cls) : '') + '?\n\nIt is closed on GitHub, not deleted. You can reopen it there if you change your mind.')) return;
    try {
      await G.removeTurnIn(sub.issueNumber, savedKey());
      delete S.attemptSel[sub.key];
      S.loading = false; await refresh();
      if (!S.all.some(s => s.key === sub.key)) location.hash = '#/';
      else route(false);
    } catch (e) { window.alert('Couldn\'t remove it. ' + problemText(e).replace(/<[^>]+>/g, '')); }
  }

  /* ---------- the page frame ---------- */
  function paintSource() {
    if (!S.source) { sourceEl.innerHTML = ''; return; }
    if (S.source === 'sample') {
      sourceEl.innerHTML = '<span class="live is-sample">Made-up students</span><button class="btn small" data-action="signout">Leave preview</button>';
      return;
    }
    if (S.source === 'files') {
      sourceEl.innerHTML = '<span class="live is-files">' + esc(plural(S.fileCount, 'backup file')) + '</span><button class="btn small" data-action="open-files">Add files</button><button class="btn small quiet" data-action="signout">Close files</button>';
      return;
    }
    const auto = LOCAL.get(K.auto, true);
    const status = S.refreshError ? '<span class="live is-error" title="' + esc(S.refreshError) + '">Couldn\'t refresh</span>'
      : '<span class="live">GitHub</span><span>' + (S.loading ? 'Refreshing…' : 'Updated ' + esc(S.loadedAt ? S.loadedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '')) + '</span>';
    sourceEl.innerHTML = status +
      '<label><input type="checkbox" data-action="auto"' + (auto ? ' checked' : '') + '> Auto-refresh</label>' +
      '<button class="btn small" data-action="refresh"' + (S.loading ? ' disabled' : '') + '>Refresh</button>' +
      (S.repoUrl ? '<a class="btn small quiet" href="' + esc(S.repoUrl + '/issues') + '" target="_blank" rel="noopener">Open on GitHub</a>' : '') +
      '<button class="btn small quiet" data-action="signout">Sign out</button>';
  }
  function banners() {
    let h = '';
    if (S.source === 'github' && S.repoPublic) h += '<div class="banner danger"><span><b>Your answers repository is public</b>, so anyone can read these turn-ins. Make it private on GitHub: open the repository, then Settings, General, Danger Zone, Change visibility.</span></div>';
    if (S.source === 'sample') h += '<div class="banner">You\'re looking at made-up students, so you can see how the dashboard works before real turn-ins arrive.<button class="btn small" data-action="signout">Connect to GitHub</button></div>';
    if (S.source === 'files') h += '<div class="banner info">Showing ' + esc(plural(S.fileCount, 'backup file')) + ' from this computer. Nothing was uploaded anywhere.<button class="btn small" data-action="open-files">Add more files</button></div>';
    if (S.skipped) h += '<div class="banner info">' + esc(plural(S.skipped, 'turn-in')) + (S.skipped === 1 ? ' was' : ' were') + ' for a different worksheet or couldn\'t be read, so ' + (S.skipped === 1 ? 'it isn\'t' : 'they aren\'t') + ' shown.</div>';
    return h;
  }
  function factsHTML() {
    const st = S.students, avg = classAverage(), c = currentClass();
    const inClass = c.size ? st.filter(s => s.num && s.num <= c.size).length : st.length;
    const extra = st.length - inClass;
    const toRead = st.reduce((t, s) => t + s.latest.graded.details.filter(d => d.needsTeacher).length, 0);
    const newest = st.reduce((m, s) => (s.latest.receivedAt && (!m || s.latest.receivedAt > m)) ? s.latest.receivedAt : m, null);
    return '<section class="facts" aria-label="Class summary">' +
      '<div class="fact"><span class="fact-v">' + (c.size ? inClass + ' of ' + c.size : inClass) + '</span><span class="fact-l">' + esc(classOptions().length > 1 ? c.name + ' turned in' : 'students turned in') + (extra ? ' (plus ' + extra + ' with an unexpected number)' : '') + '</span></div>' +
      '<div class="fact"><span class="fact-v">' + (avg == null ? '—' : avg + '%') + '</span><span class="fact-l">class average on auto-scored questions</span></div>' +
      '<div class="fact"><span class="fact-v">' + toRead + '</span><span class="fact-l">written answers to read (questions 13 and 20)</span></div>' +
      '<div class="fact"><span class="fact-v">' + esc(newest ? fmtWhen(newest) : '—') + '</span><span class="fact-l">newest turn-in</span></div></section>';
  }
  function tabsHTML(tab) {
    const tools = tab === 'grid'
      ? '<select id="sort" aria-label="Order students"><option value="number"' + (S.sort === 'number' ? ' selected' : '') + '>Number order</option><option value="score"' + (S.sort === 'score' ? ' selected' : '') + '>Lowest score first</option><option value="time"' + (S.sort === 'time' ? ' selected' : '') + '>Newest turn-in first</option></select>'
      : '<select id="qsort" aria-label="Order questions"><option value="order"' + (S.qsort === 'order' ? ' selected' : '') + '>Question order</option><option value="hard"' + (S.qsort === 'hard' ? ' selected' : '') + '>Hardest first</option></select>';
    return '<div class="bar"><nav class="tabs" aria-label="Views"><a href="#/"' + (tab === 'grid' ? ' aria-current="page"' : '') + '>Class grid</a><a href="#/questions"' + (tab === 'questions' ? ' aria-current="page"' : '') + '>By question</a></nav>' +
      '<div class="tools">' + tools + (S.source === 'github' ? '<button class="btn" data-action="links">Student links</button>' : '') +
      '<button class="btn" data-action="csv">Download CSV</button><button class="btn" data-action="print-all">Print all</button></div></div>';
  }
  function emptyHTML() {
    if (S.source === 'files') return '<div class="empty"><h3>No worksheet answers in these files</h3><p>Choose the .json backup files that students downloaded from the worksheet.</p></div>';
    const c = currentClass(), key = S.source === 'github' ? savedKey() : '';
    const link = key && CLASSES.some(x => x.id === c.id)
      ? '<p>Post this link in ' + esc(CLASSES.length > 1 ? c.name + '\'s' : 'your') + ' Canvas so students can turn in:</p><div class="copyrow"><input id="empty-link" readonly aria-label="Student link" value="' + esc(G.studentLink(key, c.id)) + '"><button class="btn" type="button" data-copy="empty-link">Copy</button></div><p class="mini-note" id="empty-msg" role="status"></p>'
      : '';
    return '<div class="empty"><h3>No turn-ins yet' + (classOptions().length > 1 ? ' from ' + esc(c.name) : '') + '</h3><p>When students click <b>Turn in to my teacher</b>, their work shows up here. Leave this page open; it checks for new work every 45 seconds.</p>' + link + '</div>';
  }

  /* ---------- class grid (main view) ---------- */
  function cellText(i, g, sub) {
    const st = statusOf(g), kind = kindOf(i);
    if (st === 'blank') return '–';
    if (kind === 'symbol') return esc(sub.responses.symbols[i] || '');
    if (kind === 'text') return '✎';
    if (kind === 'numberline' || kind === 'fractions') return g.correct ? '✓' : '✗';
    const a = Array.isArray(sub.responses.answers[i]) ? [...sub.responses.answers[i]].sort() : [];
    return esc(a.join(''));
  }
  function cellLabel(i, g, sub) {
    const st = statusOf(g);
    let t = 'Question ' + i + ': ' + label(sub) + ' ';
    if (st === 'blank') t += 'left it blank.';
    else if (st === 'review') t += 'wrote an answer for you to read.';
    else t += 'answered ' + g.text + (st === 'correct' ? '. Correct.' : '. Not correct; the answer is ' + B.keyText(i) + '.');
    if (g.explanation) t += ' Explanation to read.';
    return t;
  }
  function rowHTML(s) {
    const sub = s.latest, g = sub.graded, isNew = S.newIds.has(sub.id);
    const cells = g.details.map((d, k) => {
      const i = k + 1, st = statusOf(d), lab = esc(cellLabel(i, d, sub));
      return '<td class="cell s-' + st + (d.explanation ? ' has-note' : '') + '"><a href="#/student/' + s.key + '/' + i + '" tabindex="-1" title="' + lab + '" aria-label="' + lab + '">' + cellText(i, d, sub) + '</a></td>';
    }).join('');
    const checks = sub.scoreChecks.length;
    return '<tr' + (isNew ? ' class="is-new"' : '') + '><th class="c-name" scope="row"><div class="nm"><a href="#/student/' + s.key + '">' + esc(label(s)) + '</a>' +
      (s.attempts.length > 1 ? '<span class="tries" title="Turned in ' + s.attempts.length + ' times. Showing the newest.">' + s.attempts.length + ' tries</span>' : '') +
      (isNew ? '<span class="newtag">New</span>' : '') + '</div></th>' +
      '<td class="c-score">' + g.correct + '<span>/' + g.total + '</span></td>' + cells +
      '<td class="c-checks" title="' + esc(checks ? 'Checked their score ' + plural(checks, 'time') + ' before turning in' : 'Did not check their score') + '">' + (checks || '') + '</td>' +
      '<td class="c-time">' + esc(fmtWhen(sub.receivedAt)) + '</td></tr>';
  }
  const missingRow = n => '<tr class="missing"><th class="c-name" scope="row">Student ' + n + '</th><td class="c-score">–</td><td class="miss-note" colspan="' + N + '">Not turned in yet</td><td></td><td></td></tr>';
  function pctCell(i) {
    const st = itemStats(i);
    if (!st.auto) return '<td><div class="pct is-text" title="Question ' + i + ': ' + esc(plural(st.review, 'written answer')) + ' to read"><div class="col"></div><b>✎' + st.review + '</b></div></td>';
    const h = Math.round(st.pct / 100 * 26);
    return '<td><div class="pct" title="Question ' + i + ': ' + st.correct + ' of ' + st.n + ' correct (' + st.pct + '%)"><div class="col"><i style="height:' + h + 'px"' + (h ? '' : ' class="zero"') + '></i></div><b>' + st.pct + '</b></div></td>';
  }
  function gridTableHTML() {
    const qs = Array.from({ length: N }, (_, k) => k + 1);
    const sortAttr = key => S.sort === key ? ' aria-sort="' + (key === 'time' ? 'descending' : 'ascending') + '"' : '';
    const head = '<thead><tr><th class="c-name" scope="col"' + sortAttr('number') + '><button data-sort="number">Student</button></th>' +
      '<th class="c-score" scope="col"' + sortAttr('score') + '><button data-sort="score">Score</button></th>' +
      qs.map(i => '<th class="c-q" scope="col"><a href="#/question/' + i + '" title="' + esc('Question ' + i + ': ' + B.stems[i]) + '">' + i + '</a></th>').join('') +
      '<th class="c-checks" scope="col" title="Times the student clicked Calculate automatic score before turning in">Checks</th>' +
      '<th class="c-time" scope="col"' + sortAttr('time') + '><button data-sort="time">Turned in</button></th></tr></thead>';
    const list = sortedStudents(), missing = missingNumbers();
    let body = '';
    if (S.sort === 'number') {
      const size = currentClass().size, byNum = new Map(list.filter(s => s.num).map(s => [s.num, s]));
      for (let n = 1; n <= size; n++) body += byNum.has(n) ? rowHTML(byNum.get(n)) : missingRow(n);
      list.filter(s => !s.num || s.num > size).forEach(s => { body += rowHTML(s); });
    } else {
      body = list.map(rowHTML).join('') + (missing.length ? '<tr class="missing-head"><th colspan="' + (N + 4) + '">Not turned in yet (' + missing.length + ')</th></tr>' + missing.map(missingRow).join('') : '');
    }
    const avg = classAverage();
    const foot = S.students.length ? '<tfoot><tr><th class="c-name" scope="row">Class, % correct</th><td class="c-score">' + avg + '%</td>' + qs.map(pctCell).join('') + '<td></td><td></td></tr></tfoot>' : '';
    return '<section class="grid-card"><div class="legend"><span><i class="s-correct">C</i>Correct</span><span><i class="s-wrong">D</i>Not correct, showing the answer they chose</span>' +
      '<span><i class="s-blank">–</i>Blank</span><span><i class="s-review">✎</i>Written answer to read</span><span>Click any square to see that answer.</span></div>' +
      '<div class="grid-wrap"><table class="cgrid"><caption class="sr">Each student\'s answer to each question</caption>' + head +
      '<tbody>' + body + '</tbody>' + foot + '</table></div></section>';
  }
  function renderGrid() {
    app.innerHTML = banners() + classBarHTML() + factsHTML() + tabsHTML('grid') + (S.students.length ? '' : emptyHTML()) + '<div id="grid-slot">' + gridTableHTML() + '</div>';
  }
  function refreshGridSlot() { const slot = $('#grid-slot'); if (slot) slot.innerHTML = gridTableHTML(); }

  /* ---------- by question ---------- */
  function renderQuestions() {
    const rows = Array.from({ length: N }, (_, k) => { const i = k + 1; return { i, st: itemStats(i), miss: topWrong(i) }; });
    if (S.qsort === 'hard') rows.sort((a, b) => (a.st.auto ? a.st.pct : 101) - (b.st.auto ? b.st.pct : 101) || a.i - b.i);
    const body = rows.map(r => {
      const meter = r.st.auto ? '<div class="meter" title="' + r.st.correct + ' of ' + r.st.n + ' correct"><i style="width:' + r.st.pct + '%"></i></div>' : '<div class="qmiss">Teacher graded</div>';
      const pct = r.st.auto ? r.st.pct + '%' : '✎' + r.st.review;
      const blanks = r.st.n - r.st.answered;
      const miss = !r.st.auto ? esc(plural(r.st.review, 'answer')) + ' to read' : r.miss ? '<b>' + frac(r.miss.k) + '</b> (' + r.miss.n + ')' + (blanks ? ', ' + blanks + ' blank' : '') : (!r.st.n ? '' : blanks ? 'No wrong answers, ' + blanks + ' blank' : 'None');
      return '<a class="qrow" href="#/question/' + r.i + '"><span class="qnum">' + r.i + '</span><span class="qstem">' + frac(B.stems[r.i]) + '</span>' + meter + '<span class="qpct">' + pct + '</span><span class="qmiss">' + miss + '</span></a>';
    }).join('');
    app.innerHTML = banners() + classBarHTML() + factsHTML() + tabsHTML('questions') + (S.students.length ? '' : emptyHTML()) +
      '<section class="qlist"><div class="qlist-head"><span>#</span><span>Question</span><span class="meter-h">Share of the class correct</span><span></span><span class="qmiss">Most common wrong answer</span></div>' + body + '</section>';
  }
  function namesHTML(list, i) {
    if (!list.length) return '<span class="none">No one</span>';
    return list.slice().sort((a, b) => keyOrder(a) - keyOrder(b)).map(s => '<a href="#/student/' + s.key + '/' + i + '">' + esc(label(s)) + '</a>').join('');
  }
  function distRow(lab, list, max, isKey, i) {
    const w = max ? Math.round(list.length / max * 100) : 0;
    return '<div class="drow' + (isKey ? ' is-key' : '') + '"><div class="dlab">' + lab + (isKey ? '<span class="tag">✓ Correct answer</span>' : '') + '</div>' +
      '<div class="dbar"><div class="track"><i style="width:' + w + '%"></i></div><b>' + list.length + '</b></div><div class="names">' + namesHTML(list, i) + '</div></div>';
  }
  function choiceDist(i) {
    const m = B.meta[i], keyK = [...m.key].sort().join(','), groups = new Map();
    S.students.forEach(s => {
      const a = Array.isArray(s.latest.responses.answers[i]) ? [...s.latest.responses.answers[i]].sort() : [];
      const k = a.join(','); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s);
    });
    if (m.type === 'single') m.choices.forEach(c => { if (!groups.has(c)) groups.set(c, []); });
    if (!groups.has(keyK)) groups.set(keyK, []);
    let rows = [...groups.entries()].filter(([k]) => k).map(([k, list]) => ({ k, letters: k.split(','), list }));
    if (m.type === 'single') rows.sort((a, b) => m.choices.indexOf(a.k) - m.choices.indexOf(b.k));
    else rows.sort((a, b) => ((b.k === keyK) - (a.k === keyK)) || (b.list.length - a.list.length) || a.k.localeCompare(b.k));
    const blank = groups.get('') || [];
    const max = Math.max(1, blank.length, ...rows.map(r => r.list.length));
    const lab = r => {
      const pics = B.isSvgLabel(B.options[i][r.letters[0]]);
      const chips = r.letters.map(l => {
        const t = B.options[i][l] || '';
        return '<span class="opt-letter">' + esc(l) + '</span>' + (pics || t === 'Point ' + l ? '' : ' ' + frac(t));
      }).join(' ');
      return pics && r.letters.length === 1 && B.options[i][r.letters[0]] ? '<div class="pic"><div>' + chips + '</div>' + B.options[i][r.letters[0]] + '</div>' : chips;
    };
    return '<section class="dist">' + rows.map(r => distRow(lab(r), r.list, max, r.k === keyK, i)).join('') +
      distRow('<span class="opt-letter">–</span> Blank', blank, max, false, i) + '</section>';
  }
  function symbolDist(i) {
    const sp = B.special[i], groups = { '<': [], '=': [], '>': [], '': [] };
    S.students.forEach(s => { const v = s.latest.responses.symbols[i] || ''; (groups[v] || groups['']).push(s); });
    const max = Math.max(1, ...Object.values(groups).map(l => l.length));
    return '<section class="dist">' + ['<', '=', '>'].map(v => distRow('<span class="sym-inline">' + frac(sp.left) + ' <b>' + esc(v) + '</b> ' + frac(sp.right) + '</span>', groups[v], max, v === sp.correct, i)).join('') +
      distRow('<span class="opt-letter">–</span> Blank', groups[''], max, false, i) + '</section>';
  }
  function linesList(i) {
    const sp = B.special[i];
    const items = S.students.map(s => ({ s, g: s.latest.graded.details[i - 1], line: s.latest.responses.lines[i] || {} }));
    items.sort((a, b) => (a.g.correct - b.g.correct) || keyOrder(a.s) - keyOrder(b.s));
    const issues = new Map();
    items.forEach(x => { if (!x.g.correct) { const k = x.g.answered ? lineIssue(x.line, sp) : 'Blank'; issues.set(k, (issues.get(k) || 0) + 1); } });
    const summary = issues.size ? '<p class="key">' + [...issues.entries()].map(([k, n]) => esc(k) + ': ' + n).join('; ') + '.</p>' : '';
    return '<h3 class="subhead">Each student\'s number line, mistakes first</h3>' + summary + '<div class="lines-grid">' + items.map(x => {
      const st = statusOf(x.g);
      return '<a class="line-card s-' + st + '" href="#/student/' + x.s.key + '/' + i + '"><div class="who"><span>' + esc(label(x.s)) + '</span><span class="qstatus">' + STATUS_ICON[st] + ' ' + STATUS_TEXT[st] + '</span></div>' + numberLineSVG(x.line, sp, true) + '</a>';
    }).join('') + '</div>';
  }
  function fractionsList(i) {
    const items = S.students.map(s => ({ s, g: s.latest.graded.details[i - 1] }));
    items.sort((a, b) => (a.g.correct - b.g.correct) || keyOrder(a.s) - keyOrder(b.s));
    return '<h3 class="subhead">Each student\'s two fractions, mistakes first</h3><div class="text-list">' + items.map(x => {
      const st = statusOf(x.g);
      return '<div class="text-card s-' + st + '"><div class="who"><a href="#/student/' + x.s.key + '/' + i + '">' + esc(label(x.s)) + '</a><span class="qstatus">' + STATUS_ICON[st] + ' ' + STATUS_TEXT[st] + '</span></div>' + fractionsHTML(x.s.latest.responses.writing[i]) + '</div>';
    }).join('') + '</div>';
  }
  function textList(i, title) {
    const items = S.students.map(s => ({ s, t: String((s.latest.responses.writing || {})[i] || '').trim(), g: s.latest.graded.details[i - 1] }));
    const written = items.filter(x => x.t).sort((a, b) => keyOrder(a.s) - keyOrder(b.s));
    const blank = items.filter(x => !x.t).sort((a, b) => keyOrder(a.s) - keyOrder(b.s));
    return '<h3 class="subhead">' + esc(title) + '</h3><div class="text-list">' + written.map(x => {
      const side = kindOf(i) === 'symbol' ? '<span class="qstatus">' + esc(x.g.text || 'No symbol') + '</span>' : '<span class="wc">' + plural(words(x.t), 'word') + '</span>';
      return '<div class="text-card ' + (kindOf(i) === 'symbol' ? 's-' + statusOf(x.g) : '') + '"><div class="who"><a href="#/student/' + x.s.key + '/' + i + '">' + esc(label(x.s)) + '</a>' + side + '</div><blockquote class="written">' + esc(x.t) + '</blockquote></div>';
    }).join('') + '</div>' + (blank.length ? '<p class="key">Left blank: ' + blank.map(x => '<a href="#/student/' + x.s.key + '/' + i + '">' + esc(label(x.s)) + '</a>').join(', ') + '</p>' : '');
  }
  function renderQuestion(i) {
    const st = itemStats(i), kind = kindOf(i);
    const head = '<a class="crumb" href="#/questions">All questions</a><div class="dhead"><div><h2>Question ' + i + (classOptions().length > 1 ? ' <span class="cls-tag">' + esc(currentClass().name) + '</span>' : '') + '</h2><p class="when">' +
      (st.auto ? st.correct + ' of ' + st.n + ' correct (' + st.pct + '%), ' : plural(st.review, 'written answer') + ' to read, ') + st.answered + ' answered</p></div>' +
      '<div class="pager">' + (i > 1 ? '<a class="btn" href="#/question/' + (i - 1) + '">Question ' + (i - 1) + '</a>' : '') + (i < N ? '<a class="btn" href="#/question/' + (i + 1) + '">Question ' + (i + 1) + '</a>' : '') + '</div></div>';
    const detail = '<section class="qdetail"><div class="q-prompt">' + frac(B.stems[i]) + '</div>' + visualHTML(i) +
      (st.auto ? '<p class="key"><b>Correct answer:</b> ' + frac(B.keyText(i)) + '</p>' : '<p class="key">Teacher graded. Read each answer below.</p>') + '</section>';
    let body = '';
    if (!S.students.length) body = emptyHTML();
    else if (kind === 'choice') body = choiceDist(i);
    else if (kind === 'symbol') body = symbolDist(i) + (B.special[i].explain ? textList(i, 'Their explanations') : '');
    else if (kind === 'numberline') body = linesList(i);
    else if (kind === 'fractions') body = fractionsList(i);
    else body = textList(i, 'What each student wrote');
    app.innerHTML = banners() + head + detail + body;
  }

  /* ---------- one student's worksheet ---------- */
  function visualHTML(i) { return B.visuals[i] ? '<div class="q-visual">' + B.visuals[i] + '</div>' : ''; }
  function optionsHTML(i, sub) {
    const m = B.meta[i], a = Array.isArray(sub.responses.answers[i]) ? sub.responses.answers[i] : [];
    const pics = m.choices.some(l => B.isSvgLabel(B.options[i][l]));
    return '<div class="opts opts-' + i + (pics ? ' has-pics' : '') + '">' + m.choices.map(l => {
      const isKey = m.key.includes(l), picked = a.includes(l), lab = B.options[i][l] || '';
      const cls = 'opt' + (isKey ? ' is-key' : '') + (picked ? ' is-picked' : '') + (picked && !isKey ? ' is-wrong' : '');
      const tag = picked ? '<span class="opt-tag">' + (isKey ? '✓ Their answer' : '✗ Their answer') + '</span>' : (isKey ? '<span class="opt-tag">Correct answer</span>' : '');
      return '<div class="' + cls + '"><span class="opt-letter">' + l + '</span><div class="opt-body">' + (B.isSvgLabel(lab) ? lab : frac(lab)) + '</div>' + tag + '</div>';
    }).join('') + '</div>' + (a.length ? '' : '<p class="answer-line">Left blank.</p>');
  }
  function symbolHTML(i, sub, st) {
    const sp = B.special[i], v = sub.responses.symbols[i] || '';
    return '<div class="sym-row"><span>' + frac(sp.left) + '</span><span class="sym-box s-' + st + '" aria-label="Their symbol: ' + (v ? esc(v) : 'blank') + '">' + (v ? esc(v) : '?') + '</span><span>' + frac(sp.right) + '</span></div>' +
      (st === 'correct' ? '' : '<p class="answer-line">Correct: <b>' + frac(B.keyText(i)) + '</b></p>');
  }
  function numberLineSVG(line, sp, compact) {
    const o = B.cleanLine(line), ticks = [...o.ticks].sort((a, b) => a - b), X = x => (55 + 590 * x).toFixed(1);
    const hasPoint = o.point !== null;
    const aria = 'Number line: ' + plural(ticks.length, 'tick mark') + (ticks.length ? ' at ' + ticks.map(B.fmt).join(', ') : '') + '; point ' + (hasPoint ? 'at ' + B.fmt(o.point) : 'not placed') + '.';
    let s = '<svg class="nl" viewBox="0 0 700 188" role="img" aria-label="' + esc(aria) + '" xmlns="http://www.w3.org/2000/svg">' +
      '<line x1="55" y1="76" x2="645" y2="76" stroke="#243e58" stroke-width="4"/><line x1="55" y1="61" x2="55" y2="91" stroke="#243e58" stroke-width="4"/><line x1="645" y1="61" x2="645" y2="91" stroke="#243e58" stroke-width="4"/>' +
      '<text x="55" y="119" text-anchor="middle" font-size="25" fill="#243e58">0</text><text x="645" y="119" text-anchor="middle" font-size="25" fill="#243e58">1</text>';
    ticks.forEach(x => { s += '<line x1="' + X(x) + '" y1="57" x2="' + X(x) + '" y2="95" stroke="#1372b2" stroke-width="7" stroke-linecap="round"/>'; });
    if (hasPoint) s += '<circle cx="' + X(o.point) + '" cy="76" r="11" fill="#d77913"/><text x="' + X(o.point) + '" y="40" text-anchor="middle" font-size="23" fill="#a35505" font-weight="bold">' + sp.numerator + '/' + sp.parts + '</text>';
    s += '<line x1="55" y1="150" x2="645" y2="150" stroke="#e1e5ee" stroke-width="2"/>';
    for (let k = 0; k <= sp.parts; k++) {
      s += '<line x1="' + X(k / sp.parts) + '" y1="143" x2="' + X(k / sp.parts) + '" y2="157" stroke="#a4acbd" stroke-width="2"/>';
      if (k > 0 && k < sp.parts && !compact) s += '<text x="' + X(k / sp.parts) + '" y="181" text-anchor="middle" font-size="16" fill="#7c859a">' + k + '/' + sp.parts + '</text>';
    }
    s += '<circle cx="' + X(sp.numerator / sp.parts) + '" cy="150" r="7" fill="#fff" stroke="#7c859a" stroke-width="2.5"/><text x="4" y="155" font-size="15" fill="#7c859a">Key</text>';
    return s + '</svg>';
  }
  function numberLineHTML(i, sub) {
    const sp = B.special[i], line = B.cleanLine(sub.responses.lines[i]);
    const ticks = [...line.ticks].sort((a, b) => a - b);
    const hasAny = ticks.length || line.point !== null;
    return numberLineSVG(line, sp, false) +
      '<ul class="diag">' + B.lineDiagnosis(line, sp.parts, sp.numerator).map(d => '<li class="' + (d.ok ? 'ok' : 'bad') + '">' + esc(d.text) + '</li>').join('') + '</ul>' +
      (hasAny ? '<p class="answer-line">Exact positions (0 to 1): tick marks at ' + (ticks.length ? ticks.map(B.fmt).join(', ') : 'none') + '; point at ' + (line.point !== null ? B.fmt(line.point) : 'not placed') + '. The gray Key line shows where the marks belong.</p>' : '');
  }
  function fractionsHTML(raw) {
    const pairs = B.fractionPairs(raw);
    if (pairs.every(f => f[0] === '' && f[1] === '')) return '<div class="written blank">Left blank</div>';
    const items = pairs.map(([n, d]) => {
      const blank = n === '' && d === '', ok = B.isHalf(n, d);
      return '<div class="fr-item ' + (ok ? 'ok' : 'bad') + '"><span class="fraction"><span>' + esc(n || '?') + '</span><span>' + esc(d || '?') + '</span></span><span class="fr-note">' + (blank ? 'Blank' : ok ? '✓ Equals 1/2' : '✗ Not equal to 1/2') + '</span></div>';
    });
    const same = pairs[0][0] !== '' && pairs[0][0] === pairs[1][0] && pairs[0][1] === pairs[1][1];
    return '<div class="fr-pair">' + items[0] + '<span class="fr-eq">=</span>' + items[1] + '</div>' + (same ? '<ul class="diag"><li class="bad">Both fractions are the same. The question asks for two different fractions.</li></ul>' : '');
  }
  function writtenHTML(t) {
    t = String(t || '').trim();
    return t ? '<blockquote class="written">' + esc(t) + '</blockquote><div class="wc">' + plural(words(t), 'word') + '</div>' : '<div class="written blank">Left blank</div>';
  }
  function qcardHTML(i, sub) {
    const g = sub.graded.details[i - 1], st = statusOf(g), kind = kindOf(i);
    let body;
    if (kind === 'choice') body = optionsHTML(i, sub);
    else if (kind === 'symbol') body = symbolHTML(i, sub, st) + (B.special[i].explain ? '<div class="explain-label">✎ Their explanation, for you to read and grade</div>' + writtenHTML(g.explanation) : '');
    else if (kind === 'numberline') body = numberLineHTML(i, sub);
    else if (kind === 'fractions') body = fractionsHTML(sub.responses.writing[i]);
    else body = writtenHTML(g.text);
    const flags = 'f-' + st + (g.needsTeacher ? ' f-review' : '');
    const extra = g.needsTeacher && st !== 'review' ? '<span class="qstatus review-pill">✎ Explanation to read</span>' : '';
    return '<article class="qcard s-' + st + ' ' + flags + '" id="q-' + i + '"><div class="qgut"><span class="n">' + i + '</span><span class="st" aria-hidden="true">' + STATUS_ICON[st] + '</span></div>' +
      '<div class="qmain"><div class="qtop"><div class="q-prompt">' + frac(B.stems[i]) + '</div><div class="pills"><span class="qstatus">' + STATUS_TEXT[st] + '</span>' + extra + '</div></div>' +
      visualHTML(i) + body + '</div></article>';
  }
  function checksText(sub) {
    const c = sub.scoreChecks;
    if (!c.length) return '';
    const each = c.map(x => esc(fmtTime(x.at) || 'unknown time') + ', ' + x.correct + ' of ' + x.total + (x.via === 'print' ? ' (when saving the PDF)' : '')).join('; ');
    const first = c[0], now = sub.graded;
    return '<p class="checks-note">Before turning in, they checked their automatic score ' + plural(c.length, 'time') + ': ' + each + '. ' +
      (first.correct < now.correct ? 'Their score went from ' + first.correct + ' at the first check to ' + now.correct + ' when they turned it in, so some answers were probably changed after they saw which ones were wrong.' : 'Their score did not go up after checking.') + '</p>';
  }
  function studentHTML(s, sub, ai, nav) {
    const g = sub.graded;
    const answered = g.details.filter(d => d.answered).length;
    const counts = { wrong: 0, blank: 0, review: 0 };
    g.details.forEach(d => { const st = statusOf(d); if (st === 'wrong') counts.wrong++; if (st === 'blank') counts.blank++; if (d.needsTeacher) counts.review++; });
    const dur = sub.startedAt && sub.receivedAt ? fmtDuration(sub.receivedAt - sub.startedAt) : '';
    const attemptPicker = s.attempts.length > 1
      ? '<label class="field att">Turn-in<select data-action="attempt" data-key="' + esc(s.key) + '">' + s.attempts.map((a, k) => '<option value="' + (k + 1) + '"' + (k + 1 === ai ? ' selected' : '') + '>' + (k + 1) + ' of ' + s.attempts.length + (k + 1 === s.attempts.length ? ' (newest)' : '') + ', ' + esc(fmtWhen(a.receivedAt)) + '</option>').join('') + '</select></label>'
      : '';
    const pager = nav ? '<div class="pager">' + attemptPicker +
      (nav.prev ? '<a class="btn" href="#/student/' + nav.prev.key + '">' + esc(label(nav.prev)) + '</a>' : '') +
      (nav.next ? '<a class="btn" href="#/student/' + nav.next.key + '">' + esc(label(nav.next)) + '</a>' : '') +
      '<button class="btn" data-action="print">Print</button></div>' : '';
    const from = sub.origin === 'file' && sub.fileName ? ', from the file ' + esc(sub.fileName) : '';
    const gh = nav && sub.issueUrl ? '<p class="gh-links"><a href="' + esc(sub.issueUrl) + '" target="_blank" rel="noopener">Open this turn-in on GitHub</a>' +
      (S.source === 'github' ? '<button class="btn small quiet" data-action="remove" data-id="' + esc(sub.id) + '">Remove this turn-in</button>' : '') + '</p>' : '';
    return '<div class="dhead"><div><h2>' + esc(label(s)) + (classOptions().length > 1 ? ' <span class="cls-tag">' + esc(className(s.cls)) + '</span>' : '') + '</h2><p class="when">Turned in ' + esc(fmtFull(sub.receivedAt)) + (sub.receipt ? ', receipt ' + esc(sub.receipt) : '') + from +
      (s.attempts.length > 1 ? '. Turn-in ' + ai + ' of ' + s.attempts.length : '') + '</p>' + gh + '</div>' + pager + '</div>' +
      '<div class="stu-facts"><div><b>' + g.correct + ' of ' + g.total + '</b><span>auto-scored questions correct (' + g.percent + '%)</span></div>' +
      '<div><b>' + answered + ' of ' + N + '</b><span>questions answered</span></div>' +
      '<div><b>' + (dur || '—') + '</b><span>' + (dur ? 'from opening the worksheet at ' + esc(fmtTime(sub.startedAt)) + ' to turning it in' : 'time on the worksheet wasn\'t recorded') + '</span></div>' +
      '<div><b>' + counts.review + '</b><span>written answers for you to read</span></div></div>' +
      checksText(sub) +
      (nav ? '<div class="filters" role="group" aria-label="Show questions"><button data-filter="all" aria-pressed="' + (S.filter === 'all') + '">All ' + N + '</button><button data-filter="wrong" aria-pressed="' + (S.filter === 'wrong') + '">Not correct ' + counts.wrong + '</button>' +
        '<button data-filter="blank" aria-pressed="' + (S.filter === 'blank') + '">Blank ' + counts.blank + '</button><button data-filter="review" aria-pressed="' + (S.filter === 'review') + '">To read ' + counts.review + '</button></div>' : '') +
      '<div class="qcards">' + Array.from({ length: N }, (_, k) => qcardHTML(k + 1, sub)).join('') + '</div>' +
      (nav ? '<details class="raw"><summary>Raw turn-in data</summary><pre>' + esc(JSON.stringify(sub.raw, null, 2)) + '</pre></details>' : '');
  }
  function applyFilter() {
    $$('.qcards .qcard', app).forEach(c => { c.hidden = S.filter !== 'all' && !c.classList.contains('f-' + S.filter); });
    $$('.filters button', app).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === S.filter)));
  }
  function renderStudent(key, focusQ, scroll) {
    const s = S.all.find(x => x.key === key);
    if (!s) {
      const n = Number(String(key).split('-').pop());
      app.innerHTML = banners() + '<a class="crumb" href="#/">Class grid</a><div class="empty"><h3>' + esc(Number.isInteger(n) && n > 0 ? 'Student ' + n + ' hasn\'t turned in yet' : 'No turn-in found') + '</h3><p>Their work shows up here as soon as they click Turn in to my teacher.</p></div>';
      return;
    }
    if (s.cls !== S.cls) setClass(s.cls);
    const list = sortedStudents(), idx = list.findIndex(x => x.key === key);
    const nav = { prev: idx > 0 ? list[idx - 1] : null, next: idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null };
    let ai = S.attemptSel[key];
    if (!ai || !s.attempts[ai - 1]) ai = s.attempts.length;
    app.innerHTML = banners() + '<a class="crumb" href="#/">Class grid</a>' + studentHTML(s, s.attempts[ai - 1], ai, nav);
    if (focusQ && S.filter !== 'all') { const card = document.getElementById('q-' + focusQ); if (card && !card.classList.contains('f-' + S.filter)) S.filter = 'all'; }
    applyFilter();
    if (scroll && focusQ) {
      const card = document.getElementById('q-' + focusQ);
      if (card) { card.scrollIntoView({ block: 'start' }); card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 1800); }
    }
  }

  /* ---------- connect screen ---------- */
  function renderConnect(err) {
    const repo = repoName(), short = repo.split('/').pop();
    const newRepo = 'https://github.com/new?name=' + encodeURIComponent(short) + '&visibility=private&description=' + encodeURIComponent('Student turn-ins for the fractions worksheet');
    const newKey = 'https://github.com/settings/personal-access-tokens/new?name=' + encodeURIComponent('Fractions answers') +
      '&description=' + encodeURIComponent('Lets the fractions worksheet save turn-ins in ' + short) + '&expires_in=366&issues=write';
    app.innerHTML = '<section class="connect"><h2>See everything your students turned in</h2>' +
      '<p class="lede">Every answer choice, number line and written explanation, saved in your private GitHub repository.</p>' +
      '<form class="panel" id="connect-form"><div class="row"><label class="field">Answers key<input id="key" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…" required></label>' +
      '<button class="btn primary" type="submit" id="open-btn">Open dashboard</button></div>' +
      '<label class="check"><input type="checkbox" id="remember"' + (LOCAL.get(K.key, null) ? ' checked' : '') + '> Remember the key on this computer</label>' +
      '<p class="msg ' + (err ? 'error' : 'note') + '" id="connect-msg" role="alert">' + (err || '') + '</p>' +
      '<p class="mini-note">Saving to <b>' + esc(repo) + '</b>.</p>' +
      '<div class="alt"><button type="button" class="btn" data-action="open-files">Open backup files</button><button type="button" class="btn" data-action="sample">Preview with made-up students</button></div></form>' +
      '<details class="setup"' + (savedKey() ? '' : ' open') + '><summary>First time? Set up the answers key</summary><div class="inner"><ol>' +
      '<li>Make sure the private repository <b>' + esc(short) + '</b> exists. <a href="' + esc(newRepo) + '" target="_blank" rel="noopener">Create it on GitHub</a> if you haven\'t yet. Keep it <b>Private</b>.</li>' +
      '<li><a href="' + esc(newKey) + '" target="_blank" rel="noopener">Make the answers key on GitHub</a>. The name, the one-year expiry and <b>Issues: Read and write</b> are filled in for you. Under <b>Repository access</b>, choose <b>Only select repositories</b> and pick <b>' + esc(short) + '</b>. Click <b>Generate token</b> and copy it. It starts with <code>github_pat_</code>.</li>' +
      '<li>Paste the key above and click <b>Open dashboard</b>.</li>' +
      '<li>Click <b>Student links</b> and post each class\'s <b>student link</b> in that class\'s Canvas. Bookmark your <b>private dashboard link</b>.</li></ol>' +
      '<p class="mini-note">The key only works on ' + esc(short) + ', and only for turn-ins. It never goes into your public site. Students get it inside the student link, so share that link only with your class. When the key expires in a year, make a new one and post the new student link.</p></div></details></section>';
    const box = $('#key'); if (box) box.focus();
  }

  /* ---------- class links dialog ---------- */
  function openLinks() {
    const key = savedKey(); if (!key) return;
    const dlg = $('#dlg-links');
    if (dlg && !$('#links-body')) { // an older copy of the page is still in the browser: rebuild the inside of the dialog
      dlg.innerHTML = '<div class="dlg"><h2 id="links-title">Student links</h2><div id="links-body"></div><p class="mini-note" id="links-msg" role="status"></p><div class="actions"><button class="btn" type="button" data-close>Close</button></div></div>';
    }
    if (!dlg || !$('#links-body')) { window.alert('Please reload this page with Ctrl+Shift+R (Cmd+Shift+R on a Mac), then try again.'); return; }
    const many = CLASSES.length > 1;
    $('#links-body').innerHTML = CLASSES.map(c =>
      '<p class="lab">' + (many ? esc(c.name) + ': student link (post it in ' + esc(c.name) + '\'s Canvas)' : 'Student link: post this in Canvas') + '</p>' +
      '<div class="copyrow"><input id="link-c-' + esc(c.id) + '" readonly aria-label="' + esc(c.name) + ' student link" value="' + esc(G.studentLink(key, c.id)) + '"><button class="btn" type="button" data-copy="link-c-' + esc(c.id) + '">Copy</button></div>').join('') +
      '<p>Students open the worksheet from their class link, so their work is filed under the right class. Each link carries the answers key, so share it only with that class.</p>' +
      '<p class="lab">Your private dashboard link: bookmark it, don\'t share it</p>' +
      '<div class="copyrow"><input id="link-dash" readonly aria-label="Private dashboard link" value="' + esc(G.dashboardLink(key)) + '"><button class="btn" type="button" data-copy="link-dash">Copy</button></div>';
    $('#links-msg').textContent = '';
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
  async function copyField(id) {
    const box = document.getElementById(id), msg = (box && box.closest('dialog')) ? $('#links-msg') : $('#empty-msg');
    if (!box || !msg) return;
    try { await navigator.clipboard.writeText(box.value); msg.textContent = 'Copied.'; }
    catch (e) { box.focus(); box.select(); msg.textContent = 'Press Ctrl+C (or Cmd+C) to copy the selected link.'; }
  }

  /* ---------- routing ---------- */
  function parseHash() {
    const parts = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map(p => { try { return decodeURIComponent(p); } catch (e) { return p; } });
    if (parts[0] === 'student' && parts[1]) return { view: 'student', key: parts[1], q: Math.min(N, Math.max(0, Number(parts[2]) || 0)) || null };
    if (parts[0] === 'question') return { view: 'question', q: Math.min(N, Math.max(1, Number(parts[1]) || 1)) };
    if (parts[0] === 'questions') return { view: 'questions' };
    return { view: 'grid' };
  }
  function route(scroll) {
    paintSource();
    if (!S.source) { renderConnect(); return; }
    const r = parseHash();
    if (r.view === 'student') renderStudent(r.key, r.q, scroll);
    else if (r.view === 'question') renderQuestion(r.q);
    else if (r.view === 'questions') renderQuestions();
    else renderGrid();
    if (scroll && !(r.view === 'student' && r.q)) window.scrollTo(0, 0);
  }
  function rerender() { // after new data arrives: keep the teacher's place
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && app.contains(a)) { S.pendingRender = true; return; }
    const y = window.scrollY; route(false); window.scrollTo(0, y);
  }
  window.addEventListener('hashchange', () => route(true));

  /* ---------- exports ---------- */
  function downloadFile(text, name, type) {
    const blob = new Blob([text], { type }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  function csvCell(v) {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@]/.test(s)) s = '\'' + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function exportCSV() {
    const c = currentClass();
    const head = ['Class', 'Student number', 'Turned in', 'Turn-ins', 'Score', 'Out of', 'Percent', 'Questions answered', 'Score checks', 'Receipt'].concat(Array.from({ length: N }, (_, k) => 'Q' + (k + 1)));
    const rowFor = s => {
      const sub = s.latest, g = sub.graded;
      return [className(s.cls), s.num || 'No number', sub.receivedAt ? sub.receivedAt.toLocaleString() : '', s.attempts.length, g.correct, g.total, g.percent, g.details.filter(d => d.answered).length, sub.scoreChecks.length, sub.receipt]
        .concat(g.details.map(d => { const st = statusOf(d); return STATUS_ICON[st] + ' ' + (st === 'blank' ? 'blank' : d.text) + (d.explanation ? ' | Explanation: ' + d.explanation : ''); }));
    };
    const byNum = new Map(S.students.filter(s => s.num).map(s => [s.num, s]));
    const rows = [];
    for (let n = 1; n <= c.size; n++) rows.push(byNum.has(n) ? rowFor(byNum.get(n)) : [c.name, n, 'Not turned in']);
    S.students.filter(s => !s.num || s.num > c.size || !c.size).forEach(s => rows.push(rowFor(s)));
    const text = '\ufeff' + [head].concat(rows).map(r => r.map(csvCell).join(',')).join('\r\n');
    const d = new Date(), stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const tag = classOptions().length > 1 ? c.name.replace(/[^A-Za-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ' : '';
    downloadFile(text, 'Fractions turn-ins ' + tag + stamp + '.csv', 'text/csv;charset=utf-8');
  }
  function printAll() {
    const area = $('#print-area');
    const list = S.students.slice().sort((a, b) => keyOrder(a) - keyOrder(b));
    area.innerHTML = list.map((s, k) => '<section class="' + (k ? 'print-break' : '') + '">' + studentHTML(s, s.latest, s.attempts.length, null) + '</section>').join('');
    document.body.classList.add('print-all');
    const done = () => { document.body.classList.remove('print-all'); area.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(() => { if (!window.matchMedia('print').matches) done(); }, 1500);
  }

  /* ---------- backup files ---------- */
  function loadJSZip() {
    if (window.JSZip) return Promise.resolve(window.JSZip);
    return new Promise((resolve, reject) => {
      const s = document.createElement('script'); // the exact npm file, checked by its fingerprint
      s.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';
      s.integrity = 'sha384-+mbV2IY1Zk/X1p/nWllGySJSUN8uMs+gUAN10Or95UBH0fpj6GfKgPmgC5EXieXG';
      s.crossOrigin = 'anonymous';
      s.onload = () => window.JSZip ? resolve(window.JSZip) : reject(new Error('zip reader missing'));
      s.onerror = () => reject(new Error('Could not load the zip reader. Unzip the file first, then choose the .json files inside.'));
      document.head.appendChild(s);
    });
  }
  function entriesFrom(obj, fileName) {
    if (Array.isArray(obj)) return obj.map(o => ({ payload: o.payload || o, receivedAt: o.receivedAt || (o.payload || o).submittedAt, fileName, origin: 'file' }));
    if (obj && Array.isArray(obj.submissions)) return entriesFrom(obj.submissions, fileName);
    return [{ payload: obj, receivedAt: obj && (obj.submittedAt || obj.savedAt), fileName, origin: 'file' }];
  }
  async function readFiles(files) {
    const entries = [], bad = [];
    for (const f of files) {
      if (/\.zip$/i.test(f.name) || /zip/.test(f.type)) {
        try {
          const JSZip = await loadJSZip(), zip = await JSZip.loadAsync(f);
          for (const name of Object.keys(zip.files)) {
            const z = zip.files[name];
            if (z.dir || !/\.json$/i.test(name) || /(^|\/)__MACOSX\//.test(name)) continue;
            try { entries.push(...entriesFrom(JSON.parse(await z.async('string')), name.split('/').pop())); } catch (e) { bad.push(name.split('/').pop()); }
          }
        } catch (e) { bad.push(f.name + ' (couldn\'t open the zip: unzip it first, then choose the .json files inside)'); }
      } else {
        try { entries.push(...entriesFrom(JSON.parse(await f.text()), f.name)); } catch (e) { bad.push(f.name); }
      }
    }
    return { entries, bad };
  }
  async function addFiles(files) {
    const msg = $('#files-msg'); msg.textContent = '';
    if (!files || !files.length) return;
    const { entries, bad } = await readFiles(Array.from(files));
    if (bad.length) msg.textContent = 'These couldn\'t be read as worksheet backups: ' + bad.join(', ');
    if (!entries.length) { if (!bad.length) msg.textContent = 'No worksheet answers found in those files.'; return; }
    stopTimer();
    const wasFiles = S.source === 'files';
    const keep = wasFiles ? S.entries : [];
    if (!wasFiles) S.subs = [];
    S.source = 'files'; S.fileCount = (wasFiles ? S.fileCount : 0) + files.length;
    ingest(keep.concat(entries), false);
    if (!bad.length) $('#dlg-files').close();
    route(true);
  }

  /* ---------- events ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-action],[data-sort],[data-filter],[data-copy],[data-cls]');
    if (!t) return;
    if (t.dataset.copy) { copyField(t.dataset.copy); return; }
    if (t.dataset.cls) { setClass(t.dataset.cls); if (parseHash().view === 'student') location.hash = '#/'; else route(false); return; }
    if (t.dataset.sort) { S.sort = t.dataset.sort; LOCAL.set(K.sort, S.sort); const sel = $('#sort'); if (sel) sel.value = S.sort; refreshGridSlot(); return; }
    if (t.dataset.filter) { S.filter = t.dataset.filter; applyFilter(); return; }
    const a = t.dataset.action;
    if (a === 'sample') startSample();
    else if (a === 'signout') signOut();
    else if (a === 'refresh') refresh();
    else if (a === 'auto') { LOCAL.set(K.auto, t.checked); if (t.checked) refresh(); }
    else if (a === 'open-files') { $('#files-msg').textContent = ''; $('#dlg-files').showModal(); }
    else if (a === 'csv') exportCSV();
    else if (a === 'print') window.print();
    else if (a === 'print-all') printAll();
    else if (a === 'links') openLinks();
    else if (a === 'remove') removeTurnIn(t.dataset.id);
  });
  $('#dlg-links').addEventListener('click', e => { if (e.target.closest('[data-close]')) $('#dlg-links').close(); });
  $('#dlg-files').addEventListener('click', e => { if (e.target.closest('[data-close]')) $('#dlg-files').close(); });
  $('#file-input').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));
  document.addEventListener('submit', e => {
    if (e.target.id !== 'connect-form') return;
    e.preventDefault();
    const key = $('#key').value.trim(), msg = $('#connect-msg');
    if (!G.looksLikeKey(key)) { msg.className = 'msg error'; msg.textContent = 'That doesn\'t look like a GitHub key. It should start with github_pat_ and have no spaces.'; return; }
    msg.className = 'msg note'; msg.textContent = 'Opening your turn-ins…';
    connect(key, $('#remember').checked, false);
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'sort') { S.sort = t.value; LOCAL.set(K.sort, S.sort); refreshGridSlot(); }
    else if (t.id === 'qsort') { S.qsort = t.value; renderQuestions(); }
    else if (t.dataset && t.dataset.action === 'attempt') { S.attemptSel[t.dataset.key] = Number(t.value); route(false); }
  });
  document.addEventListener('focusout', () => {
    if (!S.pendingRender) return;
    setTimeout(() => {
      const a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && app.contains(a)) return;
      S.pendingRender = false; const y = window.scrollY; route(false); window.scrollTo(0, y);
    }, 0);
  });

  /* ---------- start ---------- */
  const linkKey = G.takeKeyFromLink();
  if (/[?&]sample\b/.test(location.search)) startSample();
  else if (linkKey || savedKey()) {
    app.innerHTML = '<p class="empty">Opening your turn-ins…</p>';
    if (linkKey) connect(linkKey, false, true); else connect(savedKey(), !!LOCAL.get(K.key, null), false);
  } else route(true);
})();
