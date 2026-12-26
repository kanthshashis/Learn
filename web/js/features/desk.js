/* The change as numbered lines, and the picture of what happens in order of time. */
const DESK = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const $1 = (s, e = document) => e.querySelector(s),
    $$ = (s, e = document) => [...e.querySelectorAll(s)],
    calm = matchMedia('(prefers-reduced-motion:reduce)');
  const row = (l, n, { tag = 'div', cls = '', attr = '', quote = '', tone = '' } = {}) => {
    const t = l.replace(/\t/g, '    ').trimEnd(),
      s = t.trimStart(),
      at = quote ? s.replace(/\s+/g, ' ').indexOf(quote) : -1,
      norm = s.replace(/\s+/g, ' '),
      body =
        at >= 0
          ? esc(norm.slice(0, at)) + `<span class="q ${tone}">${esc(quote)}</span>` + esc(norm.slice(at + quote.length))
          : quote
            ? `<span class="q ${tone}">${esc(s)}</span>`
            : KIT.hl(s) || ' ';
    return `<${tag} class="lr ${/^\+/.test(l) ? 'add' : /^-/.test(l) ? 'del' : ''} ${cls}" data-n="${n}" ${attr}><i>${n}</i><span style="--in:${t.length - s.length}">${body}</span></${tag}>`;
  };
  const sheet = (code, facts, f, top = '') =>
    `<div class="card sheet">${top ? `<div class="sh">${top}</div>` : ''}${facts ? `<div class="fx"><b>Production facts</b><p>${esc(facts)}</p></div>` : ''}<div class="lc">${code
      .split('\n')
      .map((l, i) => row(l, i + 1, f ? f(i + 1) : {}))
      .join('')}</div></div>`;
  /* a sequence with two actors, joined by one line in order of time */
  let last = null;
  const pic = p => {
    last = p;
    let r = 2;
    const cells = p.steps
      .map(s => {
        const g = r++;
        return s.gap
          ? `<p class="gap" style="grid-row:${g}">${esc(s.gap)}</p>`
          : `<div class="sp ${s.w ? 'r' : ''} ${s.bad ? 'bad' : ''}" style="grid-row:${g};grid-column:${s.w ? 2 : 1}">${s.c ? `<code><i>${s.n}</i>${esc(s.c)}</code>` : ''}<em>${esc(p.a[s.w])}: </em><b>${esc(s.t)}</b>${s.s ? `<small>${esc(s.s)}</small>` : ''}</div>`;
      })
      .join('');
    return `<div class="pic ${p.steps.some(s => s.bad) ? 'red' : ''}" role="group" aria-label="What happens, in order of time"><div class="lane" style="grid-column:1;grid-row:1/${r}"></div><div class="lane" style="grid-column:2;grid-row:1/${r}"></div><p class="lh" style="grid-column:1">${esc(p.a[0])}</p><p class="lh r" style="grid-column:2">${esc(p.a[1])}</p>${cells}<svg aria-hidden="true"></svg></div>`;
  };
  const box = (e, o) => {
    const a = e.getBoundingClientRect(),
      b = o.getBoundingClientRect();
    return { l: a.left - b.left, r: a.right - b.left, t: a.top - b.top, b: a.bottom - b.top, h: a.height };
  };
  const P = a => a.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(' ');
  const el = (svg, n, o) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', n);
    for (const k in o) e.setAttribute(k, o[k]);
    svg.append(e);
    return e;
  };
  const grow = (p, ms, delay = 0) => {
    if (calm.matches) return;
    const n = p.getTotalLength();
    p.animate(
      [
        { strokeDasharray: n, strokeDashoffset: n },
        { strokeDasharray: n, strokeDashoffset: 0 },
      ],
      { duration: ms, delay, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' },
    );
  };
  const thread = live => {
    const p = $1('.pic');
    if (!p || SPACE.show(p, last, live)) return;
    const svg = $1('svg', p);
    svg.innerHTML = '';
    const E = $$('.sp', p),
      pts = [],
      dots = [];
    E.forEach(e => {
      const b = box(e, p),
        x = b.l + (innerWidth < 760 ? 17 : 32),
        y = b.t + 20,
        last = pts[pts.length - 1];
      if (last && Math.abs(last[0] - x) > 2) {
        const g = e.previousElementSibling,
          ym = g && g.classList.contains('gap') ? box(g, p).b - 5 : b.t + 1;
        pts.push([last[0], ym], [x, ym]);
      }
      pts.push([x, y]);
      dots.push([x, y, e.classList.contains('bad')]);
    });
    if (pts.length < 2) return;
    const path = el(svg, 'path', { d: P(pts) });
    dots.forEach(([x, y, b]) => el(svg, 'circle', { cx: x, cy: y, r: b ? 9 : 5 }));
    if (!live || calm.matches) return;
    const ms = 420 * E.length;
    grow(path, ms, 250);
    const C = $$('circle', svg);
    [...E].forEach((e, i) => {
      const o = { duration: 260, delay: 250 + (ms * i) / E.length, fill: 'backwards' };
      e.animate(
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'none' },
        ],
        o,
      );
      C[i].animate([{ opacity: 0 }, { opacity: 1 }], o);
    });
    $$('.gap', p).forEach(e => {
      const i = E.indexOf(e.previousElementSibling);
      e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 250 + (ms * (i + 0.6)) / E.length, fill: 'backwards' });
    });
  };
  const fall = () => {
    const a = $1('.act');
    if (a && !calm.matches)
      a.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateX(24px)' },
        ],
        { duration: 260, fill: 'forwards' },
      );
  };
  let w = innerWidth;
  addEventListener('resize', () => {
    if (w !== innerWidth) {
      w = innerWidth;
      thread();
    }
  });
  document.fonts && document.fonts.ready.then(() => thread());
  const fromReplay = p => ({
    a: p.a,
    s: p.s,
    from: p.from,
    steps: p.steps.map(x => ({ w: x[0], t: x[1], s: `${p.s}: ${x[2]}`, bad: x[3] })),
  });
  return { sheet, row, pic, thread, fall, fromReplay, calm };
})();
