/* Turn in to my teacher: saves the worksheet in the teacher's private GitHub repository.
   Loaded by index.html after the worksheet's own script. The class comes from the class link
   (…/#key=…&class=2); if it is missing, the student taps their class when turning in. */
(function (global) {
  'use strict';
  const G = global.GitHubStore, B = global.FractionsBank;
  const CLASSES = G.classes();
  const link = G.takeLinkParams();
  if (link.key && G.looksLikeKey(link.key)) G.saveWorksheetKey(link.key);
  if (link.cls && G.classById(link.cls)) G.saveWorksheetClass(link.cls);
  const classKey = () => G.worksheetKey();
  const currentClass = () => G.classById(G.worksheetClass()) || (CLASSES.length === 1 ? CLASSES[0] : null);
  const maxSize = () => Math.max(...CLASSES.map(c => c.size));
  const numberIn = (v, cls) => {
    const size = cls ? cls.size : maxSize();
    const n = Number(String(v == null ? '' : v).replace(/\D/g, ''));
    return Number.isInteger(n) && n >= 1 && n <= size ? n : null;
  };

  // Used by the worksheet's own buttons (score report, PDF, backup file).
  global.studentLabel = function () {
    const c = currentClass(), n = numberIn(state.number, c);
    return (c && CLASSES.length > 1 ? c.name + ', ' : '') + 'Student number: ' + (n || 'not entered');
  };
  global.fileLabel = function () {
    const c = currentClass(), n = numberIn(state.number, c);
    return (c && CLASSES.length > 1 ? c.name.replace(/[^A-Za-z0-9]+/g, '_') + '_' : '') + 'Student_' + (n || 'unknown');
  };
  global.buildPayload = function (type) {
    const s = B.scoreAll(state), c = currentClass();
    return {
      type, assessmentId: B.id, assessmentTitle: B.title, assessmentVersion: B.version, submissionId: makeId(), deviceId: deviceId(),
      classId: c ? c.id : null, className: c ? c.name : null, studentNumber: numberIn(state.number, c),
      attempt: (state.submissions || []).length + 1, startedAt: state.startedAt || null, submittedAt: new Date().toISOString(),
      clientScore: { correct: s.correct, total: s.total, answered: s.answered }, answeredCount: s.details.filter(d => d.answered).length,
      questionCount: B.count, scoreChecks: (state.scoreChecks || []).slice(-50),
      responses: { answers: state.answers || {}, writing: state.writing || {}, lines: state.lines || {}, symbols: state.symbols || {} },
      userAgent: String(navigator.userAgent || '').slice(0, 160)
    };
  };

  const dlg = document.getElementById('turnin-dialog'), btn = document.getElementById('turnin'), statusEl = document.getElementById('turnin-status');
  if (!dlg || !btn) return;
  let busy = false, picked = '';
  if (!SHOW_SCORE) { const g = document.getElementById('grade'); if (g) g.hidden = true; }
  document.querySelectorAll('#questions textarea').forEach(t => { t.maxLength = 3000; });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const when = iso => { try { return new Date(iso).toLocaleString([], { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return String(iso); } };
  const receipt = id => G.receiptOf(id);
  function paintClass() {
    const c = currentClass(), lab = document.getElementById('class-label'), box = document.getElementById('student');
    if (lab) lab.textContent = c && CLASSES.length > 1 ? c.name : '';
    if (box) box.placeholder = '1 to ' + (c ? c.size : maxSize());
  }
  function paintStatus() {
    const subs = state.submissions || [];
    if (state.pending) { statusEl.className = 'turnin-status warn-status'; statusEl.innerHTML = '<b>Not turned in yet.</b> Your last try did not reach your teacher. Click <b>Turn in to my teacher</b> to try again.'; }
    else if (subs.length) { const last = subs[subs.length - 1]; statusEl.className = 'turnin-status ok-status'; statusEl.innerHTML = '<b>✓ Turned in</b> ' + esc(when(last.at)) + ' · receipt <b>' + esc(receipt(last.id)) + '</b>. If you change an answer, turn it in again.'; }
    else { statusEl.className = 'turnin-status'; statusEl.textContent = ''; }
  }
  function view(html) { dlg.innerHTML = '<div class="ti-body">' + html + '</div>'; const f = dlg.querySelector('[data-focus]') || dlg.querySelector('button'); if (f) setTimeout(() => f.focus(), 30); }
  function confirmView() {
    const s = B.scoreAll(state), answered = s.details.filter(d => d.answered).length;
    const blanks = s.details.filter(d => !d.answered).map(d => d.q);
    const noExplain = !blanks.includes(20) && !String((state.writing || {})[20] || '').trim();
    const chips = blanks.map(q => '<button type="button" data-go="' + q + '" aria-label="Go to question ' + q + '">' + q + '</button>').join('') +
      (noExplain ? '<button type="button" data-go="20" aria-label="Go to question 20 explanation">20 (explain)</button>' : '');
    const c = currentClass();
    picked = '';
    const classPart = CLASSES.length < 2 ? '' : c
      ? '<p class="ti-class">Class: <b>' + esc(c.name) + '</b></p>'
      : '<div class="ti-classes" role="group" aria-label="Your class"><b>Which class are you in?</b><div>' +
        CLASSES.map(k => '<button type="button" data-class="' + esc(k.id) + '" aria-pressed="false">' + esc(k.name) + '</button>').join('') + '</div></div>';
    const n = numberIn(state.number, c);
    view('<h2 id="ti-title">Ready to turn in?</h2>' + classPart +
      '<label class="ti-name">Your student number (1 to ' + (c ? c.size : maxSize()) + ')<input id="ti-number" inputmode="numeric" autocomplete="off" maxlength="2" value="' + (n || '') + '"' + (n || !c ? '' : ' data-focus') + '></label>' +
      '<p>You answered <b>' + answered + ' of ' + B.count + '</b> questions.</p>' +
      (chips ? '<div class="ti-blanks"><b>Still blank:</b> ' + chips + '<div class="ti-hint">Tap a number to go back to it.</div></div>' : '<p class="ti-good">Every question has an answer. Nice work!</p>') +
      '<p class="ti-err" id="ti-err" role="alert"></p>' +
      '<div class="ti-actions"><button type="button" class="action secondary" data-close>Go back</button><button type="button" class="action turnin" data-send' + (n && c ? ' data-focus' : '') + '>Turn it in</button></div>');
  }
  function noKeyView() { view('<h2 id="ti-title">This link can\'t turn in work</h2><p>This copy of the worksheet doesn\'t have your class\'s turn-in link. Ask your teacher for the class link and open the worksheet from it. Your answers are saved on this computer, so you won\'t lose them.</p><div class="ti-actions"><button type="button" class="action secondary" data-close>Close</button><button type="button" class="action secondary" data-pdf>Save as PDF</button></div>'); }
  function sendingView() { view('<div class="ti-spin" aria-hidden="true"></div><h2 id="ti-title">Sending your work…</h2><p>Please wait. Don\'t close this page.</p>'); }
  function successView(p, data) {
    view('<div class="ti-check" aria-hidden="true">✓</div><h2 id="ti-title">Turned in!</h2><p>' + (p.className && CLASSES.length > 1 ? esc(p.className) + ', s' : 'S') + 'tudent number <b>' + esc(p.studentNumber) + '</b>: your teacher has your work.</p>' +
      '<p class="ti-receipt">' + esc(when(data.receivedAt || p.submittedAt)) + '<br>Receipt code <b>' + esc(receipt(p.submissionId)) + '</b></p><div class="ti-actions"><button type="button" class="action" data-close data-focus>Done</button></div>');
  }
  function errorText(err) {
    const k = err && err.kind;
    if (k === 'network') return 'We couldn\'t reach GitHub. Check that you are online, then try again.';
    if (k === 'rate') return 'A lot of students are turning in right now. Wait one minute, then try again.';
    return 'Your teacher\'s turn-in link isn\'t working right now. Tell your teacher. Your answers are still saved on this computer.';
  }
  function errorView(err) {
    view('<h2 id="ti-title">Not turned in yet</h2><p>' + esc(errorText(err)) + '</p>' +
      '<details class="ti-details"><summary>Details for your teacher</summary><code>' + esc(((err && err.status) ? 'Error ' + err.status + ': ' : '') + ((err && err.message) || err)) + '</code></details>' +
      '<div class="ti-actions"><button type="button" class="action secondary" data-close>Close</button><button type="button" class="action secondary" data-pdf>Save as PDF instead</button><button type="button" class="action turnin" data-retry data-focus>Try again</button></div>');
  }
  function showError(msg, focus) { const e = dlg.querySelector('#ti-err'); if (e) e.textContent = msg; if (focus) focus.focus(); }
  async function send(retry) {
    if (busy) return;
    let payload;
    if (retry && state.pending) payload = state.pending;
    else {
      let c = currentClass();
      if (!c && picked) c = G.classById(picked);
      if (!c) { if (retry) { confirmView(); return; } showError('Tap your class first.', dlg.querySelector('[data-class]')); return; }
      const box = dlg.querySelector('#ti-number'), n = numberIn(box ? box.value : state.number, c);
      if (!n) { if (retry) { confirmView(); return; } showError('Type your student number from 1 to ' + c.size + '.', box); return; }
      if (!G.classById(G.worksheetClass())) G.saveWorksheetClass(c.id);
      state.number = String(n); const top = document.getElementById('student'); if (top) top.value = String(n);
      paintClass();
      if (!classKey() || !G.repo()) { save(); noKeyView(); return; }
      payload = buildPayload('submission'); state.pending = payload; save();
    }
    if (!classKey() || !G.repo()) { noKeyView(); return; }
    busy = true; sendingView();
    try {
      const data = await G.createTurnIn(payload, classKey());
      state.submissions = (state.submissions || []).concat([{ id: payload.submissionId, at: data.receivedAt || payload.submittedAt }]);
      state.pending = null; save(); successView(payload, data);
    } catch (err) { errorView(err); }
    finally { busy = false; paintStatus(); }
  }
  dlg.addEventListener('cancel', e => { if (busy) e.preventDefault(); });
  dlg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || busy) return;
    if (b.hasAttribute('data-close')) dlg.close();
    else if (b.hasAttribute('data-send')) send(false);
    else if (b.hasAttribute('data-retry')) send(true);
    else if (b.hasAttribute('data-pdf')) { dlg.close(); document.getElementById('print').click(); }
    else if (b.dataset.class) {
      picked = b.dataset.class;
      dlg.querySelectorAll('[data-class]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      const k = G.classById(picked), lab = dlg.querySelector('.ti-name');
      if (k && lab && lab.firstChild) lab.firstChild.textContent = 'Your student number (1 to ' + k.size + ')';
      showError('');
      const box = dlg.querySelector('#ti-number'); if (box && !box.value) box.focus();
    }
    else if (b.dataset.go) { dlg.close(); const dot = document.querySelectorAll('.nav-dot')[Number(b.dataset.go) - 1]; if (dot) dot.click(); }
  });
  dlg.addEventListener('input', e => { if (e.target.id === 'ti-number') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 2); });
  dlg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ti-number') { e.preventDefault(); send(false); } });
  btn.addEventListener('click', () => { if (busy) return; confirmView(); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); });
  paintClass();
  paintStatus();
})(window);
