/* Saves and reads worksheet turn-ins in a PRIVATE GitHub repository: one Issue per turn-in.
   The key (a fine-grained token limited to that one repository's Issues) is never stored in this
   public site. Students get it inside the class link (…/#key=…). The teacher pastes it into the
   dashboard or opens the private dashboard link. Used by index.html and teacher.html. */
(function (global) {
  'use strict';
  const CFG = global.ASSESSMENT_CONFIG || {};
  const API = String(CFG.apiBase || 'https://api.github.com').replace(/\/+$/, '');
  const WORKSHEET_KEY = 'fractions-class-key';
  const MARK = 'fractions-turnin v1';

  function repo() {
    let r = String(CFG.answersRepo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
    if (!r) return '';
    if (r.indexOf('/') > 0) return r;
    const m = global.location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
    return m ? m[1] + '/' + r : '';
  }
  function owner() { return repo().split('/')[0] || ''; }
  function siteBase() { return global.location.origin + global.location.pathname.replace(/[^/]*$/, ''); }
  function studentLink(key) { return siteBase() + '#key=' + encodeURIComponent(key); }
  function dashboardLink(key) { return siteBase() + 'teacher.html#key=' + encodeURIComponent(key); }
  function looksLikeKey(k) { return /^[A-Za-z0-9_]{20,255}$/.test(String(k || '').trim()); }

  /** Reads "#key=…" from the address, then removes it so it isn't copied or bookmarked by accident. */
  function takeKeyFromLink() {
    const m = (global.location.hash || '').match(/^#(?:.*&)?key=([^&]+)/);
    if (!m) return '';
    let key = m[1];
    try { key = decodeURIComponent(m[1]); } catch (e) { /* keep raw */ }
    try { global.history.replaceState(null, '', global.location.pathname + global.location.search); } catch (e) { /* ignore */ }
    return String(key).trim();
  }
  function worksheetKey() { try { return global.localStorage.getItem(WORKSHEET_KEY) || ''; } catch (e) { return ''; } }
  function saveWorksheetKey(k) { try { global.localStorage.setItem(WORKSHEET_KEY, k); } catch (e) { /* ignore */ } }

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
    return {
      title: 'Student ' + p.studentNumber + ' turned in (receipt ' + receiptOf(p.submissionId) + ')',
      body: '**Student ' + p.studentNumber + '** turned in ' + (p.assessmentTitle || 'the worksheet') + '.\n\n' +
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
    repo, owner, siteBase, studentLink, dashboardLink, looksLikeKey, takeKeyFromLink, worksheetKey, saveWorksheetKey,
    createTurnIn, listTurnIns, repoInfo, removeTurnIn, parseIssue, issueFor, receiptOf
  };
})(window);
