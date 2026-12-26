/* Organisation features: roles, game, reports, learning paths, assignments, administration. */
const ENTERPRISE = X => {
  const { ic, esc, head, card1, stats, say, redraw, COURSES, SHORT, CIC, go, work, ST } = X,
    org = () => DB.get('org'),
    $ = i => document.getElementById(i),
    P1 = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  /* ---- the game: one person's own progress ---- */
  const LV = [
    ['Observer', 0],
    ['Reviewer', 150],
    ['Investigator', 450],
    ['Guardian', 1000],
    ['Architect', 2000],
    ['Mentor', 3500],
  ];
  const facts = () => {
    const S = X.S(),
      P = X.played(),
      ok = P.filter(x => x.ok),
      ap = i => c => /^Approve/i.test(c.o[i]),
      n = P.length,
      avg = n ? P.reduce((t, x) => t + x.s, 0) / n : 0;
    return {
      P,
      ok,
      n,
      ch: Object.keys(S.read).length,
      labs: COURSES.filter(c => X.marks(c)[0]).length,
      proj: COURSES.filter(c => X.marks(c)[1]).length,
      rec: Object.values(S.rec).reduce((t, r) => t + r.b, 0),
      stuck: Object.values(S.rec).filter(r => r.b >= 2).length,
      rules: S.rules.length,
      whole: COURSES.filter(c => X.read(c) === c.lessons.length).length,
      gap: n ? Math.abs(avg - (ok.length / n) * 100) : 99,
      held: P.filter(x => !ap(x.c.a)(x.c) && !ap(x.p)(x.c)).length,
      let: P.filter(x => ap(x.c.a)(x.c) && ap(x.p)(x.c)).length,
      pub: ST.items().filter(x => x.live && x.owner === DB.me().name).length,
      days: Object.keys(S.seen).length,
      week: Object.values(S.cases).filter(x => x.w === X.weekNo()).length,
    };
  };
  const score = F => [
    ['Cases decided', F.n * 20, 'target'],
    ['Good decisions', F.ok.length * 10, 'check'],
    ['Chapters read', F.ch * 15, 'graduation-cap'],
    ['Questions remembered', F.rec * 5, 'rotate-ccw'],
    ['Labs passed', F.labs * 100, 'flask-conical'],
    ['Used at work', F.proj * 250, 'git-merge'],
    ['Content published', F.pub * 150, 'pencil'],
  ];
  const level = xp => {
    let i = 0;
    while (LV[i + 1] && xp >= LV[i + 1][1]) i++;
    const a = LV[i][1],
      b = LV[i + 1] ? LV[i + 1][1] : null;
    return { i, name: LV[i][0], next: LV[i + 1] && LV[i + 1][0], left: b ? b - xp : 0, p: b ? (xp - a) / (b - a) : 1 };
  };
  const me = () => {
    const F = facts(),
      B = score(F),
      xp = B.reduce((t, x) => t + x[1], 0);
    return { F, B, xp, L: level(xp) };
  };
  const BADGES = F => [
    ['First decision', 'Decide one case', 'flag', F.n, 1],
    ['Ten decisions', 'Decide ten cases', 'target', F.n, 10],
    ['Good judgement', 'Decide ten cases well', 'award', F.ok.length, 10],
    ['Stopped the crash', 'Block five dangerous changes', 'shield-check', F.held, 5],
    ['No false alarm', 'Approve three safe changes', 'check', F.let, 3],
    ['Knows the limits', 'After ten cases, be as right as you feel', 'gauge', F.n >= 10 && F.gap <= 12 ? 1 : 0, 1],
    ['Cover to cover', 'Read every chapter of one course', 'graduation-cap', F.whole, 1],
    ['Proved it', 'Pass one lab', 'flask-conical', F.labs, 1],
    ['Used at work', 'Finish one project in your own work', 'git-merge', F.proj, 1],
    ['It stuck', 'Remember five questions after a week', 'rotate-ccw', F.stuck, 5],
    ['Rule keeper', 'Collect five rules', 'file-text', F.rules, 5],
    ['Teacher', 'Publish one case or course', 'pencil', F.pub, 1],
  ];
  const ring = (p, big, small, size = 132) => {
    const r = 54,
      c = 2 * Math.PI * r;
    return `<div class="ring" style="width:${size}px"><svg viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="${r}"/><circle class="on" cx="64" cy="64" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.max(0.015, Math.min(1, p)))}"/></svg><p><b>${big}</b>${small}</p></div>`;
  };
  const quests = F => {
    const S = X.S(),
      D = X.due().length;
    return [
      ['Decide three cases this week', F.week, 3, 'cases', 'target'],
      [
        'Study on two days this week',
        Object.keys(S.seen).filter(d => +d > X.today() - ((X.today() + 3) % 7) - 1).length,
        2,
        'courses',
        'graduation-cap',
      ],
      D
        ? [`Answer ${P1(Math.min(5, D), 'recall question')}`, 0, Math.min(5, D), 'recall', 'rotate-ccw']
        : ['Collect one rule for your team', Math.min(1, F.rules), 1, 'cases', 'file-text'],
    ];
  };
  const topicOf = () =>
    COURSES.map(c => {
      const P = X.played().filter(x => (x.c.co || 'review') === c.id),
        n = X.allCases().filter(x => (x[1].co || 'review') === c.id && !/^u\d{1,3}$/.test(x[0])).length,
        s =
          (X.read(c) / c.lessons.length > 0.49) +
          (P.length >= Math.min(2, n || 1) && P.length > 0) +
          (P.filter(x => x.ok).length >= 3 || X.marks(c)[0]) +
          !!X.marks(c)[1];
      return { c, s, P };
    });
  const achievements = () => {
    const { F, B, xp, L } = me(),
      G = BADGES(F),
      got = G.filter(b => b[3] >= b[4]).length,
      mx = Math.max(...B.map(b => b[1]), 1);
    return `<div class="page">${head('me', 'Achievements', 'Your own progress. Nobody else can see this page.', `<button class="b w" data-e="share">${ic('copy')}Copy a summary</button>`)}
<section class="hero"><div class="h1x">${ring(L.p, xp, 'points')}<div><p>Level ${L.i + 1} of ${LV.length}</p><h2>${L.name}</h2><p>${L.next ? `${L.left} points to ${L.next}` : 'You reached the highest level.'}</p></div></div><ol class="lv1">${LV.map((l, i) => `<li class="${i < L.i ? 'done' : i === L.i ? 'now' : ''}"><i>${i < L.i ? ic('check') : i + 1}</i><b>${l[0]}</b><span>${l[1]}</span></li>`).join('')}</ol></section>
<div class="two even"><div>${card1(
      'Skill map',
      `<p class="soft">Each topic has four steps: read half, decide two cases, show good judgement, use it at work.</p><div class="skm">${
        topicOf()
          .map(
            t =>
              `<a href="#${t.c.id}" class="s${t.s}"><span class="tile sm1">${ic(CIC[t.c.id] || 'layers')}</span><b>${SHORT[t.c.id]}</b><i aria-label="${t.s} of 4 steps">${[1, 2, 3, 4].map(k => `<u class="${k <= t.s ? 'on' : ''}"></u>`).join('')}</i></a>`,
          )
          .join('') || '<p>No topics yet.</p>'
      }</div>`,
    )}</div><div>${card1('Where your points come from', `<div class="hbars">${B.map(b => `<div data-tip="${b[0]}: ${b[1]} points"><span>${b[0]}</span><i><u style="width:${(b[1] / mx) * 100}%"></u></i><b>${b[1]}</b></div>`).join('')}</div><p class="sm soft">Using a skill at work earns the most. You never lose points, and missing a day costs nothing.</p>`)}${card1('This week', questHtml(F))}</div></div>
${card1(
  `Badges, ${got} of ${G.length}`,
  `<div class="bdg">${G.map(b => {
    const d = b[3] >= b[4];
    return `<div class="${d ? 'got' : ''}"><span class="md">${ic(b[2])}</span><b>${b[0]}</b><small>${b[1]}</small>${d ? '<em>Earned</em>' : `<i class="bar"><i style="width:${Math.min(100, (b[3] / b[4]) * 100)}%"></i></i><em>${Math.min(b[3], b[4])} of ${b[4]}</em>`}</div>`;
  }).join('')}</div>`,
)}</div>`;
  };
  const questHtml = F =>
    `<div class="qst">${quests(F)
      .map(q => {
        const d = q[1] >= q[2];
        return `<a href="#${q[3]}" class="${d ? 'done' : ''}"><span class="tile sm1">${ic(d ? 'check' : q[4])}</span><span><b>${q[0]}</b><i class="bar"><i style="width:${Math.min(100, (q[1] / q[2]) * 100)}%"></i></i></span><em>${Math.min(q[1], q[2])} of ${q[2]}</em></a>`;
      })
      .join('')}</div>`;

  /* ---- sample organisation. Every screen that uses it says so. ---- */
  const rnd = seed => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const TEAMS = ['Payments', 'Checkout', 'Catalogue', 'Search', 'Platform', 'Mobile', 'Data', 'Identity'],
    LEADS = ['Vikram Shetty', 'Anita Kulkarni', 'Tom Becker', 'Farah Siddiqui', 'Rohan Iyer', 'Grace Mwangi', 'Suresh Babu', 'Elena Rossi'];
  const NAMES1 = [
      'Aarav',
      'Diya',
      'Kabir',
      'Isha',
      'Nikhil',
      'Sana',
      'Arjun',
      'Leela',
      'Manoj',
      'Tara',
      'Omar',
      'Julia',
      'Kiran',
      'Pooja',
      'Ravi',
      'Neha',
      'Lucas',
      'Fatima',
      'Ganesh',
      'Maya',
    ],
    NAMES2 = ['Patil', 'Gowda', 'Menon', 'Singh', 'Das', 'Reddy', 'Joshi', 'Khan', 'Bose', 'Hegde', 'Costa', 'Verma'];
  let sampleP = null;
  const sample = () =>
    sampleP ||
    (sampleP = (() => {
      const r = rnd(7),
        L = Object.entries(DB.ROLES).map(([k, v]) => ({ n: v[2], team: 'Payments', role: k, on: 1, core: 1 }));
      TEAMS.forEach((t, i) => {
        if (i) L.push({ n: LEADS[i], team: t, role: 'lead', on: 1 });
        const k = 9 + Math.floor(r() * 5);
        for (let j = 0; j < k; j++) {
          let n;
          do n = `${NAMES1[Math.floor(r() * 20)]} ${NAMES2[Math.floor(r() * 12)]}`;
          while (L.some(x => x.n === n));
          L.push({ n, team: t, role: r() < 0.05 ? 'author' : 'learner', on: r() > 0.05 ? 1 : 0 });
        }
      });
      return L.map((x, i) => ({ ...x, id: 'p' + i, mail: x.n.toLowerCase().replace(/ /g, '.') + '@example.com' }));
    })());
  const people = () => {
    const R = DB.get('roleOf');
    return [...(org().sample ? sample() : sample().filter(x => x.core)), ...DB.get('invites')].map(p => ({ ...p, ...(R[p.id] || {}) }));
  };
  const teams = () => [...new Set(people().map(p => p.team))];
  const teamData = t => {
    const i = TEAMS.indexOf(t),
      r = rnd(101 + i * 37),
      M = people().filter(p => p.team === t),
      base = 0.42 + r() * 0.4,
      weeks = Array.from({ length: 12 }, (_, w) =>
        Math.max(1, Math.min(M.length, Math.round(M.length * Math.min(0.95, base * (0.55 + w * 0.045) + (r() - 0.5) * 0.16)))),
      ),
      top = COURSES.slice(0, 10).map(() => Math.round(18 + r() * 62 + base * 20));
    const F = [1, 0.74 + r() * 0.2, 0.3 + r() * 0.35, 0.1 + r() * 0.2, r() * 0.08].map(x => Math.round(x * M.length));
    return { t, n: M.length, weeks, top, F, act: weeks[11] / M.length };
  };
  const smp = () =>
    org().sample
      ? `<p class="smp">${ic('flask-conical')}<span><b>Sample data.</b> These people and numbers are invented to show the report. Real numbers appear when sign-in and the database are connected.</span></p>`
      : '';
  const noData = (sec, t) =>
    `<div class="page">${head(sec, t, '')}${card1('No shared data yet', `<p>Reports need the shared database. A group with fewer than ${org().min} people is never shown.</p>${DB.can('settings') ? '<a class="b w" href="#settings-features">Turn on sample data</a>' : ''}`)}</div>`;
  /* charts */
  const line = (V, max, lab, unit) => {
    const W = 640,
      H = 210,
      l = 34,
      b = 26,
      x = i => l + (i * (W - l - 14)) / (V.length - 1),
      y = v => 12 + (H - b - 12) * (1 - v / max),
      pts = V.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`),
      step = max > 60 ? 25 : max > 24 ? 10 : max > 10 ? 5 : 2,
      T = [];
    for (let v = 0; v <= max; v += step) T.push(v);
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${lab}: from ${V[0]} to ${V[V.length - 1]} ${unit}">${T.map(v => `<path class="gr" d="M${l} ${y(v)}H${W - 14}"/><text x="${l - 8}" y="${y(v) + 5}" text-anchor="end">${v}</text>`).join('')}${V.map((_, i) => (i % Math.ceil(V.length / 6) && i !== V.length - 1 ? '' : `<text x="${x(i)}" y="${H - 5}" text-anchor="middle">${i === V.length - 1 ? 'Now' : 'W' + (i + 1)}</text>`)).join('')}<path class="ar" d="M${pts.join('L')}L${x(V.length - 1)} ${y(0)}L${l} ${y(0)}Z"/><path class="ls" d="M${pts.join('L')}"/>${V.map((v, i) => `<g data-tip="${i === V.length - 1 ? 'This week' : 'Week ' + (i + 1)}: ${v} ${unit}"><rect x="${x(i) - 20}" y="0" width="40" height="${H - b}" fill="transparent"/><circle cx="${x(i)}" cy="${y(v)}" r="${i === V.length - 1 ? 5 : 3.5}"/></g>`).join('')}</svg></div>`;
  };
  const heat = (rows, cols) =>
    `<div class="scroll"><table class="heat"><thead><tr><th scope="col">Team</th>${cols.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><th scope="row">${r[0]}</th>${r[1].map((v, i) => (v === null ? '<td class="na">Hidden</td>' : `<td data-tip="${r[0]}, ${cols[i]}: ${v}%" style="--v:${Math.round(6 + v * 0.56)}%">${v}</td>`)).join('')}</tr>`).join('')}</tbody></table></div><p class="lg"><span>0%</span><i></i><span>100%</span> Share of the steps in a topic that the team has finished</p>`;
  const STAGE = ['Joined', 'Decided a case', 'Finished a course', 'Passed a lab', 'Used it at work'];
  const funnel = F =>
    `<div class="hbars">${F.map((v, i) => `<div data-tip="${STAGE[i]}: ${v} of ${F[0]} people"><span>${STAGE[i]}</span><i><u style="width:${(v / F[0]) * 100}%"></u></i><b>${v}</b></div>`).join('')}</div>`;
  /* season: teams move along a road by taking part, never by being right */
  const season = (D, mine) => {
    const L = D.map(d => ({
        ...d,
        p: Math.round((d.F[1] / d.n) * 25 + (d.F[2] / d.n) * 35 + (d.F[3] / d.n) * 60 + (d.F[4] / d.n) * 90),
      })).sort((a, b) => b.p - a.p),
      G = [
        ['Everyone started', 25],
        ['One course each', 50],
        ['Labs passed', 75],
        ['Used at work', 100],
      ];
    return `<div class="road"><div class="msx">${G.map(g => `<span class="ms" style="left:${g[1]}%"><b>${g[0]}</b></span>`).join('')}</div><div class="lanes">${L.map(d => `<div class="lane2 ${d.t === mine ? 'me' : ''}" data-tip="${d.t}: ${d.p} of 100 steps"><span>${d.t}</span><i><u style="width:${Math.min(100, d.p)}%"></u><em style="left:${Math.min(97, d.p)}%">${d.t.slice(0, 2)}</em></i><b>${d.p}</b></div>`).join('')}</div></div>`;
  };
  const visible = () =>
    teams()
      .filter(t => TEAMS.includes(t))
      .map(teamData);
  let per = 12;
  const perTabs = `<div class="tabs" role="group" aria-label="Period">`;
  const period = () =>
    `${perTabs}${[
      [4, 'Last 4 weeks'],
      [12, 'Last 12 weeks'],
    ]
      .map(x => `<button data-e="per" data-v="${x[0]}" aria-pressed="${per === x[0]}">${x[1]}</button>`)
      .join('')}</div>`;
  const teamPage = () => {
    if (!org().sample) return noData('rep', 'Team report');
    const t = DB.me().team,
      d = teamData(t),
      D = visible(),
      W = d.weeks.slice(-per),
      low = d.top
        .map((v, i) => [v, i])
        .sort((a, b) => a[0] - b[0])
        .slice(0, 2)
        .map(x => COURSES[x[1]])
        .filter(Boolean),
      up = W[W.length - 1] - W[0];
    return `<div class="page">${head('rep', `${t} team`, "How the team is doing together. You never see one person's answers.", DB.can('assign') ? `<a class="b" href="#assign">${ic('plus')}Assign learning</a>` : '')}${smp()}${period()}
${stats([
  [`${W[W.length - 1]} of ${d.n}`, `people active this week${up > 0 ? `, ${up} more than at the start` : ''}`],
  [d.F[2], 'finished a course'],
  [d.F[3], 'passed a lab'],
  [d.F[4], 'used it at work'],
])}
<div class="two even"><div>${card1('People active each week', line(W, Math.max(...W, 4) + 1, 'People active each week', 'people'))}</div><div>${card1('How far the team has come', funnel(d.F))}</div></div>
${org().board ? card1('Season road', `<p class="soft">Teams move forward when people take part and use a skill at work. Right or wrong answers don't count here.</p>${season(D, t)}`) : ''}
<div class="two even"><div>${card1('Topics', `<div class="hbars">${d.top.map((v, i) => (COURSES[i] ? `<div data-tip="${SHORT[COURSES[i].id]}: ${v}%"><span>${SHORT[COURSES[i].id]}</span><i><u style="width:${v}%"></u></i><b>${v}%</b></div>` : '')).join('')}</div>`)}</div><div>${card1('What to do next', `<div class="qst">${low.map(c => `<a href="#${c.id}"><span class="tile sm1">${ic(CIC[c.id] || 'layers')}</span><span><b>Work on ${SHORT[c.id]}</b><small>The team has finished the least here. Start with one case together.</small></span></a>`).join('')}<a href="#fridays"><span class="tile sm1">${ic('users-round')}</span><span><b>Run a 20-minute session</b><small>Talking about a real outage helps people who have not started.</small></span></a></div>`)}${card1('What you do not see', '<p>Names, scores and single answers stay private. If you need to help one person, ask them.</p>')}</div></div></div>`;
  };
  const orgPage = () => {
    if (!org().sample) return noData('rep', 'Organisation report');
    const D = visible(),
      n = D.reduce((a, d) => a + d.n, 0),
      sum = k => D.reduce((a, d) => a + d.F[k], 0),
      W = D[0].weeks.map((_, i) => D.reduce((a, d) => a + d.weeks[i], 0)).slice(-per),
      F = [0, 1, 2, 3, 4].map(sum),
      C = COURSES.slice(0, 10);
    const I = ST.items(),
      usage = Object.values(DB.get('usage')).reduce((a, d) => {
        Object.entries(d).forEach(([k, v]) => (a[k] = (a[k] || 0) + v));
        return a;
      }, {});
    return `<div class="page">${head('rep', 'Organisation report', 'Is learning reaching people, and does it change how they work?', `<button class="b w" data-e="csv">${ic('download')}Download the numbers</button>`)}${smp()}${period()}
${stats([
  [`${Math.round((W[W.length - 1] / n) * 100)}%`, 'of people active this week'],
  [`${F[2]} of ${n}`, 'finished a course'],
  [F[3], 'passed a lab'],
  [F[4], 'used it at work'],
])}
<div class="two even"><div>${card1('People active each week', line(W, Math.ceil(Math.max(...W) / 25) * 25, 'People active each week', 'people'))}</div><div>${card1('From joining to using it at work', `${funnel(F)}<p class="sm soft">The biggest step is from a passed lab to real work. Ask teams to plan project time in the sprint.</p>`)}</div></div>
${org().board ? card1('Season road', `<p class="soft">Progress by team, by taking part. It is not a ranking of skill.</p>${season(D)}`) : ''}
${card1(
  'Topics by team',
  heat(
    D.map(d => [d.t, d.n < org().min ? d.top.map(() => null) : d.top.slice(0, C.length)]),
    C.map(c => SHORT[c.id]),
  ),
)}
<div class="two even"><div>${card1('Content health', `<dl class="dl1"><dt>Courses live</dt><dd>${COURSES.length}</dd><dt>Made by your own people</dt><dd>${I.filter(x => x.live).length}</dd><dt>Waiting for review</dt><dd>${I.filter(x => x.st === 'review').length}</dd></dl>`)}</div><div>${card1(
      'AI use in this browser',
      Object.keys(usage).length
        ? `<dl class="dl1">${Object.entries(usage)
            .map(([k, v]) => `<dt>${FEAT[k] || k}</dt><dd>${v} requests</dd>`)
            .join('')}</dl>`
        : '<p class="soft">No AI requests yet. This part is real, not sample data.</p>',
    )}</div></div></div>`;
  };

  /* ---- learning paths ---- */
  const doneStep = s => {
    const id = s.slice(2);
    return s[0] === 'c' ? !!(COURSES.find(c => c.id === id) && X.share(COURSES.find(c => c.id === id)) >= 0.75) : !!X.S().cases[id];
  };
  const pathCard = p => {
    const d = p.steps.filter(doneStep).length,
      n = p.steps.length;
    return `<a class="cc" href="#path-${p.id}"><span class="cc1"><span class="tile">${ic('route')}</span><strong>${p.name}</strong></span><span class="cc2">${p.line}</span><span class="cc3"><span>${P1(n, 'step')}</span><span>${p.who}</span></span><span class="cc4"><i class="bar"><i style="width:${(d / n) * 100}%"></i></i><span>${d} of ${n} done</span></span></a>`;
  };
  const pathsPage = () =>
    `<div class="page">${head('learn', 'Learning paths', 'A path puts courses and cases in order for a role.', DB.can('edit') ? '<a class="b w" href="#create-path">Create a path</a>' : '')}<div class="ccs">${ST.paths().map(pathCard).join('') || '<p class="soft">No paths yet.</p>'}</div></div>`;
  const pathPage = id => {
    const p = ST.paths().find(x => x.id === id);
    if (!p) return pathsPage();
    const at = p.steps.findIndex(s => !doneStep(s));
    return `<div class="page">${head('learn', p.name, p.line, '', '<a href="#paths">Learning paths</a>', 'route')}<ol class="trail">${p.steps
      .map((s, i) => {
        const n = ST.stepName(s);
        if (!n) return '';
        const d = doneStep(s);
        return `<li class="${d ? 'done' : i === at ? 'now' : ''}"><i>${d ? ic('check') : i + 1}</i><a class="card" href="#${n[2]}"><small>${n[0]}${i === at ? ', next for you' : ''}</small><strong>${n[1]}</strong><span>${n[0] === 'Course' ? n[3].line : 'Five minutes. Would you approve it?'}</span></a></li>`;
      })
      .join(
        '',
      )}<li class="end"><i>${ic('flag')}</i><p><b>${at < 0 ? 'Path complete.' : 'The end of the path'}</b><br>A course counts as done after its chapters and lab.</p></li></ol></div>`;
  };

  /* ---- assignments ---- */
  const what = () => [
      ...ST.paths().map(p => ['p:' + p.id, 'Path: ' + p.name, 'path-' + p.id]),
      ...COURSES.map(c => ['c:' + c.id, 'Course: ' + c.name, c.id]),
    ],
    aName = a => what().find(x => x[0] === a.w) || [0, 'Removed content', 'home'];
  const assignPage = () => {
    const L = DB.get('assign'),
      t = DB.role() === 'admin' ? teams() : [DB.me().team];
    return `<div class="page">${head('rep', 'Assignments', 'Ask a team to learn one thing by a date. People see it on their home page.')}<div class="two"><div>${card1(
      'Current assignments',
      L.length
        ? L.map((a, i) => {
            const n = aName(a);
            return `<div class="li"><span class="tile sm1">${ic('calendar')}</span><span><b>${n[1]}</b><br><small class="soft">${esc(a.team)}, by ${ST.day(a.due)}. ${esc(a.why)}</small></span><button class="t" data-e="unassign" data-v="${i}">Remove</button></div>`;
          }).join('')
        : '<p class="soft">Nothing is assigned. One assignment at a time works best.</p>',
    )}</div><aside class="card panel"><h2>New assignment</h2><label class="f" for="as1">What<select id="as1">${what()
      .map(x => `<option value="${x[0]}">${x[1]}</option>`)
      .join(
        '',
      )}</select></label><label class="f" for="as2">Team<select id="as2">${t.map(x => `<option>${esc(x)}</option>`).join('')}</select></label><label class="f" for="as3">Finish by<input type="date" id="as3" value="${new Date(Date.now() + 21 * 864e5).toISOString().slice(0, 10)}"></label><label class="f" for="as4">Why this, and why now<input type="text" id="as4" placeholder="Such as: we had two outages with retries"></label><button class="b big1b" data-e="assign">Assign it</button></aside></div></div>`;
  };
  const myTasks = () => DB.get('assign').filter(a => a.team === DB.me().team);

  /* ---- administration ---- */
  let pf = { q: '', team: '', role: '', pg: 0 };
  const init1 = n =>
    n
      .split(' ')
      .map(x => x[0])
      .slice(0, 2)
      .join('');
  const prow = () => {
    const L = people().filter(
        p =>
          (!pf.team || p.team === pf.team) && (!pf.role || p.role === pf.role) && (p.n + p.mail).toLowerCase().includes(pf.q.toLowerCase()),
      ),
      z = 10,
      n = Math.ceil(L.length / z);
    pf.pg = Math.min(pf.pg, Math.max(0, n - 1));
    return `<p class="soft">${P1(L.length, 'person', 'people')}</p><div class="scroll"><table class="tb"><thead><tr><th scope="col">Name</th><th scope="col">Team</th><th scope="col">Role</th><th scope="col">Access</th></tr></thead><tbody>${L.slice(
      pf.pg * z,
      pf.pg * z + z,
    )
      .map(
        p =>
          `<tr><th scope="row"><span class="who2"><i>${esc(init1(p.n))}</i><span>${esc(p.n)}<small>${esc(p.mail)}</small></span></span></th><td>${esc(p.team)}</td><td><select aria-label="Role of ${esc(p.n)}" data-e2="role1" data-v="${p.id}">${Object.entries(
            DB.ROLES,
          )
            .map(([k, r]) => `<option value="${k}" ${p.role === k ? 'selected' : ''}>${r[0]}</option>`)
            .join(
              '',
            )}</select></td><td><button class="sw1" role="switch" aria-checked="${!!p.on}" data-e="access" data-v="${p.id}"><i></i>${p.on ? 'Active' : 'Blocked'}</button></td></tr>`,
      )
      .join(
        '',
      )}</tbody></table></div>${n > 1 ? `<div class="row"><button class="b w" data-e="pg" data-v="-1" ${pf.pg ? '' : 'disabled'}>Previous</button><span>Page ${pf.pg + 1} of ${n}</span><button class="b w" data-e="pg" data-v="1" ${pf.pg < n - 1 ? '' : 'disabled'}>Next</button></div>` : ''}`;
  };
  const tabsNav = (base, L, on) =>
    `<nav class="tabs" aria-label="Sections">${L.map(x => `<a href="#${base}${x[0] ? '-' + x[0] : ''}" ${on === x[0] ? 'aria-current="page"' : ''}>${x[1]}</a>`).join('')}</nav>`;
  const peoplePage = s => {
    const Ts = [
        ['', 'People'],
        ['teams', 'Teams'],
        ['roles', 'Roles and permissions'],
      ],
      H = head('admin', 'People and access', 'Who can use the site, and what they can do.');
    if (s === 'roles') {
      const M = DB.perms(),
        R = Object.entries(DB.ROLES);
      return `<div class="page">${H}${tabsNav('people', Ts, s)}<div class="g5">${R.map(([k, r]) => `<div class="card"><h3>${r[0]}</h3><p class="soft">${r[1]}</p></div>`).join('')}</div>${card1('What each role can do', `<div class="scroll"><table class="tb perm"><thead><tr><th scope="col">Permission</th>${R.map(([, r]) => `<th scope="col">${r[0]}</th>`).join('')}</tr></thead><tbody>${DB.PERMS.map(p => `<tr><th scope="row">${p[1]}</th>${R.map(([k, r]) => `<td><input type="checkbox" data-e2="perm" data-v="${k}|${p[0]}" aria-label="${r[0]}: ${p[1]}" ${k === 'admin' || M[k].includes(p[0]) ? 'checked' : ''} ${k === 'admin' ? 'disabled' : ''}></td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="sm soft">An author can never approve their own work, whatever the role. Until sign-in is connected, these rules work on screen only. The server must enforce them too.</p>`)}</div>`;
    }
    if (s === 'teams') {
      const T = teams();
      return `<div class="page">${H}${tabsNav('people', Ts, s)}${smp()}<div class="ccs">${T.map(t => {
        const M = people().filter(p => p.team === t),
          l = M.find(p => p.role === 'lead');
        return `<div class="card"><div class="ct1"><h2>${ic('users-round')}${esc(t)}</h2></div><p>${P1(M.length, 'person', 'people')}</p><p class="soft">Lead: ${l ? esc(l.n) : 'nobody yet'}${M.length < org().min ? `. Hidden in reports, because it has fewer than ${org().min} people` : ''}</p></div>`;
      }).join('')}</div></div>`;
    }
    return `<div class="page">${H}${tabsNav('people', Ts, '')}${smp()}<div class="two"><div class="card"><div class="row fl"><input type="text" class="sr" data-e2="pq" aria-label="Search people" placeholder="Search name or email" value="${esc(pf.q)}"><select aria-label="Team" data-e2="pt"><option value="">All teams</option>${teams()
      .map(t => `<option ${pf.team === t ? 'selected' : ''}>${esc(t)}</option>`)
      .join('')}</select><select aria-label="Role" data-e2="pr"><option value="">All roles</option>${Object.entries(DB.ROLES)
      .map(([k, r]) => `<option value="${k}" ${pf.role === k ? 'selected' : ''}>${r[0]}</option>`)
      .join(
        '',
      )}</select></div><div id="ppl">${prow()}</div></div><aside class="card panel"><h2>Add people</h2><label class="f" for="addp">One person per line<span>Name, email, team, role</span><textarea id="addp" rows="5" placeholder="Ravi Kumar, ravi@company.com, Payments, learner"></textarea></label><button class="b" data-e="addp">Add them</button><p class="ast" id="addst" role="status"></p><p class="sm soft">When sign-in is connected, people and teams come from your directory and this form is only for exceptions.</p></aside></div></div>`;
  };
  const FEAT = { coach: 'Coach', review: 'Review a change', create: 'Drafting content', check: 'Checking answers and content' };
  const bind = (t, k, label, o = {}) => {
    const v = k.split('.').reduce((a, x) => a && a[x], DB.get(t)),
      id = `b-${t}-${k.replace('.', '-')}`;
    return `<label class="f" for="${id}">${label}${o.hint ? `<span>${o.hint}</span>` : ''}${o.opts ? `<select id="${id}" data-b="${t}|${k}">${o.opts.map(x => `<option value="${x[0]}" ${String(v) === String(x[0]) ? 'selected' : ''}>${x[1]}</option>`).join('')}</select>` : o.rows ? `<textarea id="${id}" data-b="${t}|${k}" rows="${o.rows}" placeholder="${o.ph || ''}">${esc(v || '')}</textarea>` : `<input type="${o.type || 'text'}" id="${id}" data-b="${t}|${k}" value="${esc(String(v ?? '')).replace(/"/g, '&quot;')}" placeholder="${o.ph || ''}">`}</label>`;
  };
  const tog = (t, k, label, hint) => {
    const v = !!DB.get(t)[k];
    return `<div class="tg"><span><b>${label}</b><small>${hint}</small></span><button class="sw1" role="switch" aria-checked="${v}" aria-label="${label}" data-e="tog" data-v="${t}|${k}"><i></i>${v ? 'On' : 'Off'}</button></div>`;
  };
  /* The same names as in server/src/main/java/learn/model/Providers.java. [label, address or '', key variable, example address] */
  const SUPPLIERS = {
    openai: ['OpenAI', '', 'OPENAI_API_KEY'],
    gemini: ['Google Gemini', '', 'GEMINI_API_KEY'],
    azure: ['Azure OpenAI', 'https://your-resource.openai.azure.com/openai/v1', 'AZURE_OPENAI_API_KEY'],
    ollama: ['Ollama, on your own servers', 'http://localhost:11434/v1', ''],
    compatible: ['Another service with an OpenAI-compatible interface', 'https://your-llm-service/v1', 'LLM_API_KEY'],
  };
  const supplier = () => {
    const k = DB.get('ai').provider;
    return SUPPLIERS[k] ? k : 'openai';
  };
  const propsFile = () => {
    const A = DB.get('ai'),
      k = supplier(),
      [, address, key] = SUPPLIERS[k];
    return `# Model settings for config/learn.properties\n${key ? `# The key is never typed into the website. Set it on the server: ${key}` : '# This service needs no key'}\nllm.provider=${k}\n${A.base || address ? `${k}.baseUrl=${A.base || address}\n` : ''}llm.model=${A.names.strong}\n${Object.entries(
      A.models,
    )
      .map(([t, m]) => `llm.model.${t}=${A.names[m]}`)
      .join('\n')}\nllm.maxPerPersonPerDay=${A.daily}\n`;
  };
  const modelsPage = (s = '') => {
    const Ts = [
        ['', 'Connection'],
        ['tasks', 'Models by task'],
        ['safety', 'Limits and safety'],
        ['use', 'Use'],
      ],
      A = DB.get('ai'),
      H = head('admin', 'AI models', 'Connect any language model. The site is not tied to one supplier.'),
      on = AI.hasModel();
    if (!Ts.some(x => x[0] === s)) s = '';
    const B = {
      '': `<section class="res1 ${on ? 'good' : 'warn'}"><span class="tile">${ic(on ? 'plug' : 'triangle-alert')}</span><div><h2>${on ? 'A model is connected' : 'No model is connected'}</h2><p>${on ? `${AI.info.via}${AI.info.model ? ', ' + esc(AI.info.model) : ''}.` : 'The site works without AI. Start the model gateway to turn the AI features on.'}</p></div>${on ? `<div class="aio"><button class="b" data-e="aitest">Send a test</button></div>` : ''}</section><p class="ast" id="aitst" role="status"></p>
<div class="two even"><div>${card1('Your model service', `${bind('ai', 'provider', 'Supplier', { opts: Object.entries(SUPPLIERS).map(([k, x]) => [k, x[0]]) })}${bind('ai', 'base', 'Service address', { ph: SUPPLIERS[supplier()][1] || 'Not needed', hint: SUPPLIERS[supplier()][1] ? 'The address before /chat/completions' : 'Leave it empty to use the usual address of this supplier' })}<p class="sm soft">The site works the same with each of them. Type the model names under Models by task.</p>`)}</div><div>${card1('How it connects', '<ol class="how one"><li><b>The page asks the gateway</b><p>It sends the text and the name of the task. It never holds a key.</p></li><li><b>The gateway adds the key</b><p>It also picks the model for the task and applies the daily limit.</p></li><li><b>Your model answers</b><p>Change the supplier in one file. No screen changes.</p></li></ol>')}</div></div>${card1('Settings for the gateway', `<p>Copy this file to the server. It follows the choices on this page.</p>${X.code('config/learn.properties', propsFile())}`)}`,
      tasks: `${card1('Two models are enough for most sites', `<div class="fgrid">${bind('ai', 'names.fast', 'Fast model', { hint: 'Short answers, low cost' })}${bind('ai', 'names.strong', 'Strong model', { hint: 'Reviews and drafts' })}</div>`)}${card1(
        'Which model does which task',
        `<div class="scroll"><table class="tb"><thead><tr><th scope="col">Task</th><th scope="col">What it does</th><th scope="col">Model</th></tr></thead><tbody>${[
          ['coach', 'Answers questions beside the lesson, and gives hints'],
          ['review', 'Attacks and defends a code change'],
          ['create', 'Drafts courses, chapters and cases'],
          ['check', 'Gives feedback on answers and content'],
        ]
          .map(
            x =>
              `<tr><th scope="row">${FEAT[x[0]]}</th><td>${x[1]}</td><td><select aria-label="Model for ${FEAT[x[0]]}" data-b="ai|models.${x[0]}"><option value="fast" ${A.models[x[0]] === 'fast' ? 'selected' : ''}>Fast</option><option value="strong" ${A.models[x[0]] === 'strong' ? 'selected' : ''}>Strong</option></select></td></tr>`,
          )
          .join('')}</tbody></table></div>`,
      )}`,
      safety: `${card1('Safety', `${tog('ai', 'on', 'AI features', 'Turn everything off with one switch. Courses and cases keep working.')}${tog('ai', 'redact', 'Hide secrets before sending', 'Removes keys, passwords, tokens, email addresses and card numbers from the text')}<div class="fgrid">${bind('ai', 'daily', 'AI requests for each person a day', { type: 'number' })}</div>`)}${card1('House rules for the coach', `${bind('ai', 'tone', 'Extra instructions', { rows: 3, ph: 'Such as: always remind people of our two-person rule for payments', hint: 'The coach follows these in every answer' })}`)}${card1('Try the filter', `<label class="f" for="rdin">Paste text with a fake secret<textarea id="rdin" rows="3" data-e2="rd" placeholder='password = "summer2027!"  contact: ravi@company.com'></textarea></label><p class="ast" id="rdout" role="status"></p><p class="sm soft">A filter can miss things. People must still remove confidential text themselves.</p>`)}`,
      use: `${stats([
        [AI.total(), 'requests today'],
        [A.daily, 'daily limit for a person'],
        [Object.values(DB.get('usage')).reduce((a, d) => a + Object.values(d).reduce((x, y) => x + y, 0), 0), 'requests in this browser'],
        [Object.values(FEAT).length, 'tasks'],
      ])}${card1(
        'Today by task',
        `<div class="hbars">${Object.entries(FEAT)
          .map(([k, n]) => {
            const v = AI.used()[k] || 0;
            return `<div data-tip="${n}: ${v}"><span>${n}</span><i><u style="width:${(v / Math.max(1, AI.total())) * 100}%"></u></i><b>${v}</b></div>`;
          })
          .join(
            '',
          )}</div><p class="sm soft">This counts requests in this browser. The gateway counts for everyone when it is connected.</p>`,
      )}`,
    }[s];
    return `<div class="page">${H}${tabsNav('models', Ts, s)}${B}</div>`;
  };
  const settingsPage = (s = '') => {
    const Ts = [
        ['', 'Brand'],
        ['features', 'Features'],
        ['content', 'Content'],
        ['backup', 'Backup'],
      ],
      H = head('admin', 'Settings', 'Make the site yours.');
    if (!Ts.some(x => x[0] === s)) s = '';
    const O = org();
    const B = {
      '': `<div class="two"><div>${card1(
        'Name and colour',
        `<div class="fgrid">${bind('org', 'product', 'Name of the site')}${bind('org', 'company', 'Name of the company')}</div><fieldset class="lst"><legend>Main colour</legend><div class="acc"><button data-e="acc" data-v="" aria-pressed="${!O.accent}">One colour for each activity</button>${[
          ['#1d5bd0', 'Blue'],
          ['#0a7065', 'Teal'],
          ['#7a3a9c', 'Purple'],
          ['#b34a06', 'Orange'],
          ['#a61e4d', 'Berry'],
          ['#334155', 'Slate'],
        ]
          .map(
            c =>
              `<button data-e="acc" data-v="${c[0]}" aria-pressed="${O.accent === c[0]}"><i style="background:${c[0]}"></i>${c[1]}</button>`,
          )
          .join(
            '',
          )}</div></fieldset><label class="f" for="hexc">Your brand colour<span>A code such as #0b5cad. It must be dark enough for white text.</span><input type="text" id="hexc" data-e2="hex" value="${esc(O.accent)}" placeholder="#0b5cad"></label><p class="ast" id="hexst" role="status"></p>`,
      )}</div><aside class="card panel"><h2>Preview</h2><div class="bpv"><b>${esc(O.product)}</b><small>${esc(O.company)}</small></div><button class="b">Main button</button><button class="b w">Second button</button><span class="chip1">Label</span></aside></div>`,
      features: card1(
        'Features',
        `${tog('org', 'game', 'Levels, points and badges', 'Each person sees only their own')}${tog('org', 'board', 'Season road for teams', 'Shows how far teams have come by taking part. Names are never shown')}${tog('org', 'sample', 'Sample data in reports', 'Turn it off before you go live')}<div class="fgrid">${bind('org', 'min', 'Smallest group shown in reports', { type: 'number', hint: 'Five or more protects people in small teams' })}</div>`,
      ),
      content: card1(
        'Content',
        `${tog('org', 'pack', 'Starter pack: software engineering', '10 courses and 36 cases. Turn it off to use only your own content, on any subject')}<div class="fgrid">${bind(
          'org',
          'reviewMonths',
          'Check published content again after',
          {
            opts: [
              [3, '3 months'],
              [6, '6 months'],
              [12, '12 months'],
            ],
          },
        )}</div>`,
      ),
      backup: `${card1('Copy of all settings and content', `<p>One file with settings, roles, courses, cases, paths and assignments. It holds no personal answers.</p><div class="row"><button class="b" data-e="backup">${ic('download')}Download a backup</button><label class="b w" for="rest">${ic('upload')}Restore from a file<input type="file" id="rest" accept=".json" class="vh"></label></div><p class="ast" id="restst" role="status"></p>`)}${card1('Start again', '<p>This removes all organisation settings and content from this browser. Your own answers stay.</p><button class="b w" data-e="wipe">Remove everything</button>')}`,
    }[s];
    return `<div class="page">${H}${tabsNav('settings', Ts, s)}${B}</div>`;
  };
  const connectPage = () =>
    `<div class="page">${head('admin', 'Integrations', 'What the site connects to, and what each one needs.')}<div class="gg">${[
      [
        'plug',
        'Language model',
        AI.hasModel() ? 'Connected' : 'Ready to connect',
        'Coach, reviews and drafting. Works with any OpenAI-compatible service.',
        '<a href="#models">Open AI models</a>',
      ],
      [
        'log-in',
        'Single sign-on',
        'Planned',
        'OpenID Connect or SAML. Replaces the role switcher at the top. The server passes the name, team and role of each person.',
        'One place in the code: DB.me and DB.role',
      ],
      [
        'database',
        'Database',
        'Planned',
        'Shared progress, content and reports for everyone. Each screen already uses one data layer.',
        'One place in the code: DB.adapter',
      ],
      [
        'git-pull-request',
        'Code repository',
        'Planned',
        'Start a review from a pull request, and post the result as a comment.',
        'Needs read access to pull requests',
      ],
      ['message-circle', 'Team chat', 'Planned', 'Post the case of the day to a channel, and collect the votes.', 'Needs a bot account'],
      ['users-round', 'Staff directory', 'Planned', 'Keep people and teams up to date without typing.', 'Needs a nightly export or SCIM'],
      [
        'graduation-cap',
        'Company learning system',
        'Planned',
        'Send finished courses to the system that HR uses.',
        'Needs xAPI or a CSV export',
      ],
    ]
      .map(
        x =>
          `<section class="card itg"><span class="tile">${ic(x[0])}</span><div><h2>${x[1]}</h2><span class="tag ${x[2] === 'Connected' ? '' : 'g'}">${x[2]}</span><p>${x[3]}</p><p class="sm soft">${x[4]}</p></div></section>`,
      )
      .join('')}</div></div>`;
  let aq = '';
  const arow = () => {
    const L = DB.get('audit').filter(a => (a.who + a.what + a.on).toLowerCase().includes(aq.toLowerCase()));
    return L.length
      ? `<div class="scroll"><table class="tb"><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th><th scope="col">On</th></tr></thead><tbody>${L.slice(
          0,
          60,
        )
          .map(
            a =>
              `<tr><td>${new Date(a.t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td><td>${esc(a.who)}<br><small class="soft">${(DB.ROLES[a.role] || [''])[0]}</small></td><td>${esc(a.what)}</td><td>${esc(a.on)}</td></tr>`,
          )
          .join('')}</tbody></table></div>`
      : '<p class="soft">Nothing here yet. Changes to content, roles and settings are written down.</p>';
  };
  const auditPage = () =>
    `<div class="page">${head('admin', 'Audit log', 'Who changed what, and when.', `<button class="b w" data-e="acsv">${ic('download')}Download</button>`)}<section class="card"><input type="text" class="sr" data-e2="aq" aria-label="Search the log" placeholder="Search the log" value="${esc(aq)}"><div id="alog" style="margin-top:14px">${arow()}</div><p class="sm soft">In this preview the log stays in this browser. A real audit log must be written by the server.</p></section></div>`;
  const denied = () =>
    `<div class="page nar">${head('me', 'You cannot open this page', `Your role is ${DB.ROLES[DB.role()][0].toLowerCase()}.`)}${card1('Why', '<p>Each role sees only what it needs. An administrator can change your role.</p><a class="b" href="#home">Go to Home</a>')}</div>`;

  /* ---- shell: menu, search, notices ---- */
  const MENU = () =>
    [
      [
        '',
        [
          ['home', 'house', 'Home'],
          ['trial', 'git-pull-request', 'Review a change', 'review'],
          ['cases', 'target', 'Practise cases', 'practise'],
          ['courses', 'graduation-cap', 'Courses', 'learn'],
          ['paths', 'route', 'Learning paths', 'learn'],
          ['fridays', 'users-round', 'Team sessions', 'team'],
        ],
      ],
      [
        'My progress',
        [
          ...(org().game ? [['achievements', 'trophy', 'Achievements']] : []),
          ['recall', 'rotate-ccw', 'Recall'],
          ['record', 'chart-no-axes-column', 'My record'],
        ],
      ],
      [
        'Create',
        [
          ['studio', 'pencil', 'Content studio', '', 'edit'],
          ['queue', 'list-checks', 'Review queue', '', 'publish'],
        ],
      ],
      [
        'Reports',
        [
          ['team', 'gauge', 'Team report', '', 'team'],
          ['org', 'building-2', 'Organisation', '', 'org'],
          ['assign', 'calendar', 'Assignments', '', 'assign'],
          ['leaders', 'briefcase-business', 'Plan and cost', '', 'team'],
          ['trainer', 'book-open-check', 'Trainer guide', '', 'team'],
        ],
      ],
      [
        'Administration',
        [
          ['people', 'users-round', 'People and access', '', 'people'],
          ['models', 'bot', 'AI models', '', 'ai'],
          ['connect', 'plug', 'Integrations', '', 'settings'],
          ['settings', 'settings', 'Settings', '', 'settings'],
          ['audit', 'history', 'Audit log', '', 'settings'],
        ],
      ],
    ]
      .map(([h, L]) => [h, L.filter(x => DB.can(x[4]))])
      .filter(x => x[1].length);
  const notes = () => {
    const N = [],
      D = X.due().length,
      q = ST.items().filter(x => x.st === 'review' && x.owner !== DB.me().name).length;
    if (D) N.push(['rotate-ccw', `${P1(D, 'question is', 'questions are')} ready to recall`, 'recall']);
    myTasks().forEach(a => {
      const n = aName(a);
      N.push(['calendar', `${n[1]}, by ${ST.day(a.due)}`, n[2]]);
    });
    if (q && DB.can('publish')) N.push(['list-checks', `${P1(q, 'item is', 'items are')} waiting for your review`, 'queue']);
    ST.items()
      .filter(x => x.note && x.st === 'draft' && x.owner === DB.me().name)
      .forEach(x => N.push(['pencil', `Returned to you: ${esc(ST.title(x))}`, 'edit-' + x.id]));
    return N;
  };
  const shell = on => {
    const O = org(),
      r = DB.role(),
      N = notes();
    document.title = O.product;
    document.querySelectorAll('.bn').forEach(e => {
      e.textContent = O.product;
    });
    $('co1').textContent = O.company;
    $('nav1').innerHTML = MENU()
      .map(
        ([h, L]) =>
          `${h ? `<h2>${h}</h2>` : ''}${L.map(x => `<a href="#${x[0]}" ${x[3] ? `data-sec="${x[3]}"` : ''} ${x[0] === on ? 'aria-current="page"' : ''}>${ic(x[1])}${x[2]}${x[0] === 'recall' && X.due().length ? `<b class="nd">${X.due().length}</b>` : x[0] === 'queue' && ST.items().some(i => i.st === 'review') ? `<b class="nd">${ST.items().filter(i => i.st === 'review').length}</b>` : ''}</a>`).join('')}`,
      )
      .join('');
    $('rsel').innerHTML = Object.entries(DB.ROLES)
      .map(([k, v]) => `<option value="${k}" ${k === r ? 'selected' : ''}>${v[0]}</option>`)
      .join('');
    $('ava').textContent = init1(DB.me().name);
    $('ava').title = DB.me().name;
    $('nbell').dataset.n = N.length || '';
    $('nbell').setAttribute('aria-label', N.length ? `Notices, ${N.length} new` : 'Notices');
  };
  const drop = () => {
    const p = $('pop');
    if (!p.hidden) {
      p.hidden = true;
      $('nbell').setAttribute('aria-expanded', 'false');
      return;
    }
    const N = notes();
    p.innerHTML = `<h2>Notices</h2>${N.map(n => `<a class="li" href="#${n[2]}"><span class="tile sm1">${ic(n[0])}</span><span>${n[1]}</span></a>`).join('') || '<p class="soft">Nothing needs you now.</p>'}`;
    p.hidden = false;
    $('nbell').setAttribute('aria-expanded', 'true');
  };
  let sel = 0;
  const INDEX = () => [
    ...MENU().flatMap(m => m[1].map(x => [x[2], 'Page', x[0], x[1]])),
    ...COURSES.flatMap(c => [
      [c.name, 'Course', c.id, 'graduation-cap'],
      ...c.lessons.map((l, i) => [l.t, 'Chapter in ' + c.name, c.id + '-' + (i + 1), 'file-text']),
    ]),
    ...X.allCases().map(([k, c]) => [esc(c.t), 'Case', 'case-' + (k[0] === 'u' ? k : +k + 1), 'target']),
    ...ST.paths().map(p => [p.name, 'Learning path', 'path-' + p.id, 'route']),
  ];
  const find = q => {
    const w = q.toLowerCase().trim().split(/\s+/).filter(Boolean),
      L = INDEX()
        .filter(x => w.every(y => (x[0] + ' ' + x[1]).toLowerCase().includes(y)))
        .sort((a, b) => b[0].toLowerCase().startsWith(w[0] || '') - a[0].toLowerCase().startsWith(w[0] || ''))
        .slice(0, 8);
    sel = 0;
    $('fres').innerHTML =
      L.map(
        (x, i) =>
          `<a href="#${x[2]}" class="${i ? '' : 'on'}"><span class="tile sm1">${ic(x[3])}</span><span>${x[0]}<small>${x[1]}</small></span></a>`,
      ).join('') || `<p class="soft">Nothing found. Try one word, such as "retry".</p>`;
  };
  const search = on => {
    const d = $('find');
    if (on) {
      if (!d.open) d.showModal();
      $('fin').value = '';
      find('');
      $('fin').focus();
    } else if (d.open) d.close();
  };

  /* ---- home extras ---- */
  const hero = () => {
    const { F, xp, L } = me(),
      T = myTasks(),
      n = DB.me().name.split(' ')[0],
      G = org().game;
    return `<section class="hero"><div class="h1x">${G ? ring(L.p, L.i + 1, 'level', 112) : ''}<div><h1 tabindex="-1">Hello, ${esc(n)}</h1><p>${G ? `${L.name}, ${xp} points. ${L.next ? `${L.left} more to become ${/^[AO]/.test(L.next) ? 'an' : 'a'} ${L.next}.` : ''}` : 'What do you want to do today?'}</p></div></div>${
      G
        ? `<div class="hq">${quests(F)
            .map(
              q =>
                `<a href="#${q[3]}" class="${q[1] >= q[2] ? 'done' : ''}">${ic(q[1] >= q[2] ? 'check' : q[4])}<span>${q[0]}</span><b>${Math.min(q[1], q[2])}/${q[2]}</b></a>`,
            )
            .join('')}</div>`
        : ''
    }</section>${
      T.length
        ? card1(
            'Assigned to your team',
            T.map(a => {
              const x = aName(a);
              return `<a class="li" href="#${x[2]}"><span class="tile sm1">${ic('calendar')}</span><span><b>${x[1]}</b><br><small class="soft">${esc(a.why)}</small></span><em>By ${ST.day(a.due)}</em></a>`;
            }).join(''),
          )
        : ''
    }`;
  };

  const csv = R =>
    R.map(r =>
      r
        .map(c => {
          const s = String(c);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : /^[=+\-@]/.test(s) ? "'" + s : s;
        })
        .join(','),
    ).join('\n');
  const acts = {
    ...ST.acts,
    per: v => {
      per = +v;
      redraw(`[data-e=per][data-v="${v}"]`);
    },
    share: () => {
      const { F, xp, L } = me();
      X.copy(
        `My learning record\nLevel ${L.i + 1}, ${L.name}, ${xp} points\n${F.n} cases decided, ${F.ok.length} decided well\n${F.labs} labs passed, ${F.proj} projects used at work\nBadges: ${
          BADGES(F)
            .filter(b => b[3] >= b[4])
            .map(b => b[0])
            .join(', ') || 'none yet'
        }`,
        'Copied. You decide who sees it.',
      );
    },
    csv: () => {
      const D = visible();
      ST.file(
        'organisation-report-SAMPLE.csv',
        csv([
          ['SAMPLE DATA, invented'],
          ['Team', 'People', 'Active this week', ...STAGE.slice(1), ...COURSES.slice(0, 10).map(c => SHORT[c.id] + ' %')],
          ...D.map(d => [d.t, d.n, d.weeks[11], ...d.F.slice(1), ...(d.n < org().min ? d.top.map(() => 'hidden') : d.top)]),
        ]),
        'text/csv',
      );
      say('Downloaded.');
    },
    acsv: () => {
      ST.file(
        'audit-log.csv',
        csv([
          ['When', 'Who', 'Role', 'What', 'On'],
          ...DB.get('audit').map(a => [new Date(a.t).toISOString(), a.who, a.role, a.what, a.on]),
        ]),
        'text/csv',
      );
    },
    assign: () => {
      const w = $('as1').value,
        team = $('as2').value,
        due = new Date($('as3').value).getTime(),
        why = $('as4').value.trim();
      if (!due) return say('Choose a date');
      if (!why) {
        say('Say why. People do more when they know the reason.');
        return $('as4').focus();
      }
      DB.get('assign').unshift({ w, team, due, why, by: DB.me().name });
      DB.save('assign');
      DB.log('Assigned learning', `${aName({ w })[1]} to ${team}`);
      redraw();
      say('Assigned. The team sees it on Home.');
    },
    unassign: v => {
      const [a] = DB.get('assign').splice(+v, 1);
      DB.save('assign');
      DB.log('Removed an assignment', aName(a)[1]);
      redraw();
    },
    access: v => {
      const p = people().find(x => x.id === v),
        R = DB.get('roleOf');
      if (p.core && p.role === 'admin' && p.on) return say('The last administrator cannot be blocked');
      R[v] = { ...R[v], on: p.on ? 0 : 1 };
      DB.save('roleOf');
      DB.log(p.on ? 'Blocked access' : 'Restored access', p.n);
      $('ppl').innerHTML = prow();
    },
    pg: v => {
      pf.pg += +v;
      $('ppl').innerHTML = prow();
    },
    addp: () => {
      const L = $('addp')
          .value.split('\n')
          .map(l => l.split(',').map(x => x.trim()))
          .filter(x => x[0]),
        bad = [],
        I = DB.get('invites');
      let n = 0;
      L.forEach(([a, m, t, r = 'learner']) => {
        const role = Object.entries(DB.ROLES).find(([k, v]) => k === r.toLowerCase() || v[0].toLowerCase() === r.toLowerCase());
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m || '') || !t || !role || people().some(p => p.mail === m.toLowerCase()))
          return bad.push(a);
        I.push({ id: DB.id('i'), n: a, mail: m.toLowerCase(), team: t, role: role[0], on: 1 });
        n++;
      });
      DB.save('invites');
      if (n) DB.log(`Added ${P1(n, 'person', 'people')}`);
      $('addst').textContent =
        `${n ? P1(n, 'person', 'people') + ' added. ' : ''}${bad.length ? `Not added: ${bad.join(', ')}. Check the email, team and role, and that the person is new.` : ''}`;
      if (!bad.length) $('addp').value = '';
      $('ppl').innerHTML = prow();
    },
    tog: v => {
      const [t, k] = v.split('|'),
        o = DB.get(t);
      o[k] = o[k] ? 0 : 1;
      DB.save(t);
      DB.log(
        `${o[k] ? 'Turned on' : 'Turned off'} ${{ on: 'AI features', redact: 'hiding secrets', game: 'levels and badges', board: 'the season road', sample: 'sample data', pack: 'the starter pack' }[k] || k}`,
      );
      ST.sync();
      AI.show();
      redraw(`[data-e=tog][data-v="${v}"]`);
    },
    acc: v => {
      org().accent = v;
      DB.save('org');
      DB.log('Changed the main colour', v || 'One for each activity');
      X.paint();
      redraw(`[data-e=acc][data-v="${v}"]`);
    },
    aitest: (v, b) =>
      work(b, $('aitst'), async () => {
        const t = Date.now(),
          { text } = await AI.ask('Reply with one short sentence that says you are ready to help people learn.', { feature: 'check' });
        $('aitst').textContent = `Answered in ${((Date.now() - t) / 1000).toFixed(1)} seconds: ${text.slice(0, 200)}`;
      }),
    backup: () => {
      ST.file('learn-backup.json', JSON.stringify({ kind: 'backup', at: new Date().toISOString(), data: DB.dump() }, null, 1));
      DB.log('Downloaded a backup');
    },
    wipe: (v, b) => {
      if (!b.dataset.sure) {
        b.dataset.sure = 1;
        b.textContent = 'Press again to remove everything';
        return;
      }
      const r = DB.role();
      DB.reset();
      DB.set('role', r);
      ST.sync();
      X.paint();
      redraw();
      say('Removed. This is a fresh site.');
    },
    suggest: v => {
      const c = X.caseBy(v),
        it = ST.create('case', {
          t: c.t,
          ctx: c.ctx,
          code: c.code,
          o: c.o.slice(),
          a: c.a,
          why: c.why,
          fix: c.fix || '',
          rule: c.rule,
          topic: 'mine',
        });
      const stop = ST.check(it).filter(r => r[0] === 'stop');
      if (!stop.length) {
        it.st = 'review';
        DB.save('content');
        DB.log('Suggested a case', c.t);
      }
      say(stop.length ? `Saved as a draft. First: ${stop[0][1]}` : 'Sent to the authors. They will review it.');
      redraw();
    },
    bell: drop,
    find: () => search(1),
    closef: () => search(0),
  };
  const input = t => {
    if (ST.input(t)) return true;
    const e = t.dataset.e2;
    if (t.dataset.b) {
      const [k, p] = t.dataset.b.split('|'),
        K = p.split('.'),
        l = K.pop(),
        o = K.reduce((a, x) => a[x], DB.get(k));
      o[l] = t.type === 'number' ? Math.max(1, +t.value || 1) : t.value;
      DB.save(k);
      shell(X.on());
      const v = document.querySelector('.bpv');
      if (v) {
        v.children[0].textContent = org().product;
        v.children[1].textContent = org().company;
      }
      return true;
    }
    if (e === 'pq' || e === 'pt' || e === 'pr') {
      pf[{ pq: 'q', pt: 'team', pr: 'role' }[e]] = t.value;
      pf.pg = 0;
      $('ppl').innerHTML = prow();
      return true;
    }
    if (e === 'aq') {
      aq = t.value;
      $('alog').innerHTML = arow();
      return true;
    }
    if (e === 'hex') {
      const v = t.value.trim(),
        s = $('hexst');
      if (!v) return true;
      if (!/^#[0-9a-f]{6}$/i.test(v)) {
        s.textContent = 'Use a code with six characters, such as #0b5cad.';
        return true;
      }
      const L = [1, 3, 5]
          .map(i => parseInt(v.slice(i, i + 2), 16) / 255)
          .map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)),
        c = 1.05 / (0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2] + 0.05);
      if (c < 4.5) {
        s.textContent = 'This colour is too light. White text on it would be hard to read.';
        return true;
      }
      s.textContent = 'Saved.';
      org().accent = v;
      DB.save('org');
      X.paint();
      return true;
    }
    if (e === 'rd') {
      const r = AI.redact(t.value);
      $('rdout').textContent = t.value ? `${P1(r.n, 'item')} hidden. The model would receive: ${r.text}` : '';
      return true;
    }
    if (t.id === 'rest') {
      const r = new FileReader();
      r.onload = () => {
        try {
          const j = JSON.parse(r.result);
          if (j.kind !== 'backup' || !j.data || !Array.isArray(j.data.content)) throw 0;
          Object.keys(DB.def).forEach(k => {
            if (k in j.data && !['audit', 'usage', 'role'].includes(k)) DB.set(k, j.data[k]);
          });
          DB.log('Restored a backup');
          ST.sync();
          X.paint();
          redraw();
          say('Restored.');
        } catch (x) {
          $('restst').textContent = 'This file is not a backup from this site.';
        }
      };
      if (t.files[0]) r.readAsText(t.files[0]);
      return true;
    }
  };
  const change = t => {
    const e = t.dataset.e2;
    if (e === 'role1') {
      const p = people().find(x => x.id === t.dataset.v),
        R = DB.get('roleOf');
      R[p.id] = { ...R[p.id], role: t.value };
      DB.save('roleOf');
      DB.log(`Changed the role to ${DB.ROLES[t.value][0].toLowerCase()}`, p.n);
      say(`${p.n} is now ${DB.ROLES[t.value][0].toLowerCase()}.`);
    } else if (e === 'perm') {
      const [r, p] = t.dataset.v.split('|'),
        M = JSON.parse(JSON.stringify(DB.perms()));
      M[r] = t.checked ? [...M[r], p] : M[r].filter(x => x !== p);
      DB.set('perms', M);
      DB.log(`${t.checked ? 'Allowed' : 'Removed'} a permission`, `${DB.ROLES[r][0]}: ${DB.PERMS.find(x => x[0] === p)[1]}`);
      shell(X.on());
    } else if (t.id === 'rsel') {
      DB.set('role', t.value);
      const h = DB.ROLES[t.value][3];
      if (location.hash === '#' + h) redraw();
      else location.hash = h;
    } else if (e === 'hex')
      setTimeout(() => {
        if (t.isConnected && org().accent === t.value.trim()) redraw();
      });
    else if (t.dataset.b && /^ai\|/.test(t.dataset.b)) {
      const key = t.dataset.b.split('|')[1];
      DB.log('Changed an AI setting', key);
      /* another supplier has another address, and the settings file below must follow */
      if (key === 'provider') {
        DB.get('ai').base = '';
        DB.save('ai');
      }
      if (key === 'provider' || key === 'base') setTimeout(() => t.isConnected && redraw());
    }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-e]'),
      p = $('pop');
    if (p && !p.hidden && !e.target.closest('#pop,#nbell')) p.hidden = true;
    if (e.target.closest('#pop a')) p.hidden = true;
    if (e.target.closest('#fres a')) search(0);
    if (e.target === $('find')) search(0);
    if (b && acts[b.dataset.e]) acts[b.dataset.e](b.dataset.v, b);
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'fin') return find(e.target.value);
    input(e.target);
  });
  document.addEventListener('change', e => change(e.target));
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      search(1);
    } else if (e.key === 'Escape' && $('pop') && !$('pop').hidden) {
      $('pop').hidden = true;
      $('nbell').focus();
    } else if (e.target.id === 'fin' && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) {
      e.preventDefault();
      const A = [...document.querySelectorAll('#fres a')];
      if (!A.length) return;
      if (e.key === 'Enter') return A[sel].click();
      sel = (sel + (e.key === 'ArrowDown' ? 1 : A.length - 1)) % A.length;
      A.forEach((a, i) => a.classList.toggle('on', i === sel));
    }
  });
  const tipE = e => {
    const g = e.target.closest && e.target.closest('[data-tip]'),
      t = $('tip');
    if (!g) {
      t.hidden = true;
      return;
    }
    t.textContent = g.dataset.tip;
    t.hidden = false;
    const r = g.getBoundingClientRect(),
      x = e.clientX || r.left + r.width / 2;
    t.style.left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, x - t.offsetWidth / 2)) + 'px';
    t.style.top = Math.max(8, r.top - t.offsetHeight - 8) + 'px';
  };
  document.addEventListener('pointerover', tipE);
  document.addEventListener(
    'scroll',
    () => {
      $('tip').hidden = true;
    },
    true,
  );
  const ROUTE = [
    [/^achievements$/, achievements, 'achievements'],
    [/^paths$/, pathsPage, 'paths'],
    [/^path-(\w+)$/, pathPage, 'paths'],
    [/^studio$/, () => ST.home(), 'studio', 'edit'],
    [/^create(?:-(course|case|path))?$/, k => ST.createPage(k), 'studio', 'edit'],
    [/^edit-(\w+)$/, k => ST.editor(k), 'studio', 'edit'],
    [/^queue(?:-(\w+))?$/, k => ST.queue(k), 'queue', 'publish'],
    [/^team$/, teamPage, 'team', 'team'],
    [/^org$/, orgPage, 'org', 'org'],
    [/^assign$/, assignPage, 'assign', 'assign'],
    [/^people(?:-(\w+))?$/, peoplePage, 'people', 'people'],
    [/^models(?:-(\w+))?$/, modelsPage, 'models', 'ai'],
    [/^settings(?:-(\w+))?$/, settingsPage, 'settings', 'settings'],
    [/^connect$/, connectPage, 'connect', 'settings'],
    [/^audit$/, auditPage, 'audit', 'settings'],
    [/^(?:leaders|trainer)$/, null, '', 'team'],
  ];
  const view = h => {
    for (const [re, fn, on, perm] of ROUTE) {
      const m = h.match(re);
      if (m) return !DB.can(perm) ? { html: denied(), on } : fn ? { html: fn(m[1]), on } : null;
    }
    return null;
  };
  return { view, shell, hero, notes };
};
