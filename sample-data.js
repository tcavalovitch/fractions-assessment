/* Made-up students for previewing the Teacher Dashboard ("Preview with made-up students").
   None of these are real children. The turn-ins use the same format as real ones. */
(function (global) {
  const B = global.FractionsBank;
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  // Each class has numbers 1 to its size. A few numbers in each class have not turned in yet.
  const NOT_YET = [[8, 15], [3], [5, 11, 19]];
  // Common wrong answers, first one most likely (typical fraction misconceptions)
  const WRONG = {
    1: ['B', 'C'], 2: ['A', 'C'], 3: ['D', 'A'], 4: ['C', 'B'], 5: ['D', 'B'], 6: ['A', 'D'], 8: ['B', 'D'], 9: ['B', 'C'],
    10: ['C', 'D'], 12: ['B', 'D'], 16: ['C', 'D'], 21: ['B', 'C'], 22: ['D', 'A'], 23: ['C', 'A'],
    7: [['B'], ['A', 'C'], ['D']], 14: [['A'], ['D'], ['B', 'C']], 17: [['D'], ['A', 'D'], ['B', 'D', 'E']], 18: [['A', 'B'], ['A', 'B', 'C', 'E'], ['A', 'E']]
  };
  const HARD = { 1: .05, 2: .2, 3: .2, 4: .15, 5: .35, 6: .3, 7: .45, 8: .2, 9: .4, 10: .45, 11: .3, 12: .55, 14: .35, 15: .5, 16: .4, 17: .55, 18: .5, 19: .35, 20: .3, 21: .1, 22: .3, 23: .4 };
  const Q13 = {
    good: ['2/2 means the whole is cut into 2 equal parts and both parts are shaded, so it is all of it.',
      'When the top number and the bottom number are the same, it is 1 whole.',
      'If you cut a pizza into 2 pieces and eat both pieces, you ate the whole pizza.',
      'The denominator says 2 parts make the whole and the numerator says we have 2 parts. So we have the whole thing.'],
    weak: ['because 2 and 2', 'Two halves.', 'i think it is one because it looks like one', 'It is 2 so it is 2 wholes']
  };
  const Q20 = {
    good: ['Elyse used more. 6/8 > 5/8 because the pieces are the same size and 6 pieces is more than 5 pieces.',
      'Elyse. Both are eighths so I compare the top numbers. 6 is more than 5.',
      'Elyse used more sugar because 5/8 is less than 6/8 when the denominators are the same.'],
    weak: ['Elyse because 6 is bigger', 'Santino used more because 5 is closer to 8.', 'they both used about the same']
  };
  const GOOD_PAIRS = ['2,4,3,6', '2,4,4,8', '3,6,5,10', '4,8,2,4', '1,2,2,4', '5,10,3,6'];
  const BAD_PAIRS = ['2,4,2,4', '1,2,2,3', '2,3,3,4', '2,4,3,5'];

  function build(now) {
    const classes = global.GitHubStore ? global.GitHubStore.classes() : [{ id: '1', name: 'Class 1', size: 21 }];
    const end = (now || new Date()).getTime();
    const entries = [];
    classes.forEach((cls, ci) => {
    const r = rng(1218 + ci * 97);
    const pick = a => a[Math.floor(r() * a.length)];
    const weighted = a => (r() < .65 ? a[0] : pick(a));
    const missing = NOT_YET[ci % NOT_YET.length];
    const NUMBERS = Array.from({ length: cls.size }, (_, k) => k + 1).filter(n => !missing.includes(n));
    NUMBERS.forEach((num, idx) => {
      const ability = .38 + .58 * ((idx * 7) % 16) / 15;
      const tries = (idx === 3 || idx === 11) ? 2 : 1;
      let base = null;
      for (let t = 1; t <= tries; t++) {
        const skill = Math.min(.97, ability + (t - 1) * .12);
        const resp = { answers: {}, writing: {}, lines: {}, symbols: {} };
        const right = i => r() < Math.min(.98, Math.max(.06, skill * (1 - HARD[i] * .6) + .1));
        const skip = () => skill < .55 && r() < .06;
        for (let i = 1; i <= B.count; i++) {
          const m = B.meta[i], sp = B.special[i];
          if (sp || skip()) continue;
          if (m.type === 'single') resp.answers[i] = [right(i) ? m.key[0] : weighted(WRONG[i])];
          else if (m.type === 'multi') resp.answers[i] = (right(i) ? [...m.key] : [...weighted(WRONG[i])]).sort(() => r() - .5);
        }
        resp.symbols[11] = right(11) ? '=' : pick(['<', '>']);
        const q20ok = right(20);
        resp.symbols[20] = q20ok ? '<' : pick(['>', '>', '=']);
        resp.writing[20] = q20ok ? (skill > .6 ? pick(Q20.good) : pick(Q20.weak.slice(0, 1).concat(Q20.good))) : pick(Q20.weak.slice(1));
        if (!(skill < .5 && r() < .25)) resp.writing[13] = skill > .62 ? pick(Q13.good) : pick(Q13.weak);
        resp.writing[19] = right(19) ? pick(GOOD_PAIRS) : pick(BAD_PAIRS);
        const sixths = [1, 2, 3, 4, 5].map(k => k / 6 + (r() - .5) * .03);
        if (right(15)) resp.lines[15] = { ticks: sixths, point: 4 / 6 + (r() - .5) * .02 };
        else {
          const kind = Math.floor(r() * 4);
          if (kind === 0) resp.lines[15] = { ticks: [1, 2, 3, 4].map(k => k / 5), point: .8 };
          else if (kind === 1) resp.lines[15] = { ticks: [.12, .3, .52, .66, .85], point: .66 };
          else if (kind === 2) resp.lines[15] = { ticks: sixths, point: 3 / 6 };
          else resp.lines[15] = { ticks: [1, 2, 3, 4, 5, 6].map(k => k / 7), point: 4 / 7 };
        }
        const score = B.scoreAll(resp);
        const submitted = new Date(end - (tries - t) * 9 * 60000 - (3 + ((idx * 11) % 50)) * 60000);
        const started = new Date(submitted.getTime() - (14 + Math.floor(r() * 26)) * 60000);
        const checks = [];
        if (idx % 3 === 0) {
          const n = 1 + Math.floor(r() * 3);
          for (let c = 0; c < n; c++) {
            checks.push({ at: new Date(started.getTime() + (8 + c * 4) * 60000).toISOString(), correct: Math.max(0, score.correct - (n - c) * 2), total: score.total, via: 'check' });
          }
        }
        entries.push({
          origin: 'sample',
          receivedAt: submitted.toISOString(),
          payload: {
            type: 'submission', sample: true, assessmentId: B.id, assessmentTitle: B.title, assessmentVersion: B.version,
            submissionId: 'sample-' + cls.id + '-' + num + '-' + t + '-' + Math.floor(r() * 1e6).toString(36), deviceId: 'sample-device-' + cls.id + '-' + num,
            classId: cls.id, className: cls.name,
            studentNumber: num, attempt: t, startedAt: (base || started).toISOString(), submittedAt: submitted.toISOString(),
            clientScore: { correct: score.correct, total: score.total, answered: score.answered }, scoreChecks: checks,
            responses: resp
          }
        });
        base = base || started;
      }
    });
    });
    return entries;
  }
  global.HubSample = { build };
})(window);
