/* Saves and reads worksheet turn-ins in a PRIVATE GitHub repository: one Issue per turn-in.
   The key (a fine-grained token limited to that one repository's Issues) is never stored in this
   public site. Students get it inside the class link (…/#key=…). The teacher pastes it into the
   dashboard or opens the private dashboard link. Used by index.html and teacher.html. */
(function (global) {
  'use strict';
  const CFG = global.ASSESSMENT_CONFIG || {};
  const API = String(CFG.apiBase || 'https://api.github.com').replace(/\/+$/, '');
  const WORKSHEET_KEY = 'fractions-class-key';
  const WORKSHEET_CLASS = 'fractions-class-id';
  const MARK = 'fractions-turnin v1';

  function repo() {
    let r = String(CFG.answersRepo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
    if (!r) return '';
    if (r.indexOf('/') > 0) return r;
    const m = global.location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
    return m ? m[1] + '/' + r : '';
  }
  function owner() { return repo().split('/')[0] || ''; }

  /** The teacher's classes from config.js, for example [{id:'1', name:'Class 1', size:21}, …]. */
  function classes() {
    const list = Array.isArray(CFG.classes) && CFG.classes.length ? CFG.classes : [{ id: 1, name: 'My class', size: CFG.classSize }];
    const seen = new Set();
    return list.map((c, i) => {
      let id = String(c && c.id != null ? c.id : i + 1).replace(/[^A-Za-z0-9_]/g, '').slice(0, 20) || String(i + 1);
      while (seen.has(id)) id += '_';
      seen.add(id);
      return { id, name: String((c && c.name) || ('Class ' + (i + 1))).slice(0, 40), size: Math.max(1, Math.min(99, Number(c && c.size) || Number(CFG.classSize) || 21)) };
    });
  }
  function classById(id) { return classes().find(c => c.id === String(id)) || null; }

  function siteBase() { return global.location.origin + global.location.pathname.replace(/[^/]*$/, ''); }
  function studentLink(key, classId) { return siteBase() + '#key=' + encodeURIComponent(key) + (classId ? '&class=' + encodeURIComponent(classId) : ''); }
  function dashboardLink(key) { return siteBase() + 'teacher.html#key=' + encodeURIComponent(key); }
  function looksLikeKey(k) { return /^[A-Za-z0-9_]{20,255}$/.test(String(k || '').trim()); }

  /** Reads "#key=…&class=…" from the address, then removes it so it isn't copied or bookmarked by accident. */
  function takeLinkParams() {
    const h = global.location.hash || '';
    const get = name => {
      const m = h.match(new RegExp('^#(?:.*&)?' + name + '=([^&]+)'));
      if (!m) return '';
      try { return decodeURIComponent(m[1]).trim(); } catch (e) { return m[1].trim(); }
    };
    const key = get('key'), cls = get('class');
    if (key || cls) { try { global.history.replaceState(null, '', global.location.pathname + global.location.search); } catch (e) { /* ignore */ } }
    return { key, cls };
  }
  function takeKeyFromLink() { return takeLinkParams().key; }
  const read = k => { try { return global.localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const write = (k, v) => { try { global.localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  function worksheetKey() { return read(WORKSHEET_KEY); }
  function saveWorksheetKey(k) { write(WORKSHEET_KEY, k); }
  function worksheetClass() { return read(WORKSHEET_CLASS); }
  function saveWorksheetClass(id) { write(WORKSHEET_CLASS, String(id)); }

  function fail(message, kind, status) { const e = new Error(message); e.kind = kind; e.status = status || 0; return e; }
  async function call(method, path, key, body) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 30000);
    let res;
    try {
      const headers = { 'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + key };
      if (body) headers['Content-Type'] = 'application/json';
      res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal });
    } catch (e) {
      throw fail(e && e.name === 'AbortError' ? 'GitHub took too long to answer.' : 'Couldn\'t reach GitHub.', 'network');
    } finally { clearTimeout(timer); }
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok) {
      const msg = (data && data.message) || ('GitHub answered with error ' + res.status + '.');
      const limited = res.headers.get('x-ratelimit-remaining') === '0' || /rate limit|abuse/i.test(msg);
      const kind = res.status === 401 ? 'key' : res.status === 404 ? 'missing' : res.status === 410 ? 'disabled'
        : (res.status === 403 || res.status === 429) ? (limited ? 'rate' : 'permission') : 'other';
      throw fail(msg, kind, res.status);
    }
    return data;
  }

  const receiptOf = id => String(id || '').replace(/[^a-z0-9]/gi, '').slice(-4).toUpperCase();
  function issueFor(p) {
    const s = p.clientScore || {};
    const json = JSON.stringify(p).replace(/`/g, '\\u0060'); // keeps the code block intact whatever a student types
    const cls = String(p.className || '').replace(/[^A-Za-z0-9 '.-]/g, '').slice(0, 40);
    const who = (cls ? cls + ', student ' : 'Student ') + Number(p.studentNumber);
    return {
      title: who + ' turned in (receipt ' + receiptOf(p.submissionId) + ')',
      body: '**' + who + '** turned in ' + (p.assessmentTitle || 'the worksheet') + '.\n\n' +
        '- Score: ' + s.correct + ' of ' + s.total + ' auto-scored questions\n' +
        '- Questions answered: ' + p.answeredCount + ' of ' + p.questionCount + '\n' +
        '- Receipt: ' + receiptOf(p.submissionId) + '\n\n' +
        'Open the Teacher Dashboard to see every answer. To remove this turn-in, close this issue.\n\n' +
        '<!-- ' + MARK + ' -->\n```json\n' + json + '\n```\n'
    };
  }
  function parseIssue(issue) {
    const m = String((issue && issue.body) || '').match(/```json[ \t]*\r?\n([\s\S]*?)\r?\n```/);
    if (!m) return null;
    let payload;
    try { payload = JSON.parse(m[1]); } catch (e) { return null; }
    return { payload, receivedAt: issue.created_at, issueNumber: issue.number, issueUrl: issue.html_url, origin: 'github' };
  }
  function needRepo() { const r = repo(); if (!r) throw fail('The answers repository isn\'t set in config.js.', 'config'); return r; }

  async function createTurnIn(payload, key) {
    const data = await call('POST', '/repos/' + needRepo() + '/issues', key, issueFor(payload));
    return { issueNumber: data.number, issueUrl: data.html_url, receivedAt: data.created_at };
  }
  async function listTurnIns(key) {
    const r = needRepo(), out = [];
    for (let page = 1; page <= 50; page++) {
      const data = await call('GET', '/repos/' + r + '/issues?state=open&per_page=100&sort=created&direction=asc&page=' + page + '&_=' + Date.now(), key);
      (data || []).forEach(issue => { if (issue.pull_request) return; const e = parseIssue(issue); if (e) out.push(e); });
      if (!data || data.length < 100) break;
    }
    return out;
  }
  async function repoInfo(key) { return call('GET', '/repos/' + needRepo() + '?_=' + Date.now(), key); }
  async function removeTurnIn(issueNumber, key) {
    return call('PATCH', '/repos/' + needRepo() + '/issues/' + Number(issueNumber), key, { state: 'closed', state_reason: 'not_planned' });
  }

  global.GitHubStore = {
    repo, owner, classes, classById, siteBase, studentLink, dashboardLink, looksLikeKey, takeLinkParams, takeKeyFromLink,
    worksheetKey, saveWorksheetKey, worksheetClass, saveWorksheetClass,
    createTurnIn, listTurnIns, repoInfo, removeTurnIn, parseIssue, issueFor, receiptOf
  };
})(window);
