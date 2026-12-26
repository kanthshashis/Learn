/* Helpers for course files. */
const KIT = (() => {
  /* Shared helpers for course files. A course file calls course({...}) once. */
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  /* Colours for code. One pass, on the raw text, and every piece is escaped. */
  const WORDS =
    'abstract|and|as|assert|async|await|boolean|break|byte|case|catch|char|class|const|continue|def|default|do|double|else|enum|extends|false|final|finally|float|for|from|function|if|implements|import|in|instanceof|int|interface|let|long|new|not|null|or|package|private|protected|public|record|return|short|static|super|switch|synchronized|this|throw|throws|true|try|var|void|volatile|while|with|yield|SELECT|FROM|WHERE|INSERT|INTO|UPDATE|DELETE|SET|CREATE|ALTER|DROP|TABLE|INDEX|CONCURRENTLY|ON|AND|OR|NOT|NULL|JOIN|LEFT|GROUP|ORDER|BY|LIMIT|VALUES|DEFAULT|ADD|COLUMN|CONSTRAINT|CHECK|BEGIN|COMMIT|ROLLBACK|FOR|IN|AS|IS|WITH|RETURNING|EXPLAIN|ANALYZE';
  const TOKEN = new RegExp(
    `(//[^\\n]*|/\\*[\\s\\S]*?\\*/|(?<!\\S)(?:--|#)\\s[^\\n]*)|("(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*')|(@\\w+|\\b\\d[\\d_.]*[LdfF]?\\b)|\\b(${WORDS})\\b`,
    'g',
  );
  const hl = src => {
    let out = '',
      at = 0;
    for (const m of src.matchAll(TOKEN)) {
      const kind = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : 'k';
      out += esc(src.slice(at, m.index)) + `<u class="${kind}">${esc(m[0])}</u>`;
      at = m.index + m[0].length;
    }
    return out + esc(src.slice(at));
  };
  /* Reports, prompts and program output are shown plain */
  const paint = (name, src) => (/\.md\b/.test(name) || !/([;{}]\s*(\/\/.*)?$)|^\s*@\w/m.test(src) ? esc(src) : hl(src));
  const code = (name, src) =>
    `<figure class="code ${/^Invitation$|\.md\b/.test(name) ? 'txt' : ''}"><figcaption><span>${name}</span><button data-a="copy">Copy</button></figcaption><pre tabindex="0"><code>${paint(name, src.trim())}</code></pre></figure>`;
  const table = (head, rows) =>
    `<div class="scroll"><table><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
  const coach = t => `<aside class="coach"><b>From the coach</b><p>${t}</p></aside>`;
  const ex = (id, title, task, answer) =>
    `<section class="ex"><h3>Exercise: ${title}</h3>${task}<label class="f" for="x-${id}">Your answer<textarea id="x-${id}" data-in="ex" data-k="${id}" rows="4"></textarea></label><details><summary>Compare with a worked answer</summary><div>${answer}</div></details></section>`;
  const recap = items => `<section class="recap"><h2>What to take away</h2><ul>${items.map(i => `<li>${i}</li>`).join('')}</ul></section>`;
  /* Diagrams: fig(width, height, label for screen readers, caption, body). Build the body from T, BX and AR. */
  let figN = 0;
  const fig = (w, h, label, cap, body) => {
    const id = 'ar' + ++figN;
    return `<figure class="fig"><div class="scroll"><svg viewBox="0 0 ${w} ${h}" style="min-width:${Math.min(w, 620)}px" role="img" aria-label="${label}"><defs><marker id="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="var(--ink)"/></marker></defs>${body.replaceAll('ARROW', `marker-end="url(#${id})"`)}</svg></div><figcaption>${cap}</figcaption></figure>`;
  };
  const T = (x, y, t, o = '') => `<text x="${x}" y="${y}" ${o}>${t}</text>`;
  /* Box. t may hold | for a line break. c: '' | 'field' (dark teal) | 'hot' (orange) | 'ok' (green) */
  const BX = (x, y, w, h, t, c = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" class="bx ${c}"/>` +
    t
      .split('|')
      .map((s, i, a) =>
        T(x + w / 2, y + h / 2 + 5 + (i - (a.length - 1) / 2) * 19, s, `text-anchor="middle" class="${c ? 'on-' + c : ''}"`),
      )
      .join('');
  /* Arrow along an SVG path, such as AR('M20 40H120') */
  const AR = (d, o = '') => `<path d="${d}" class="ln" ${o} ARROW/>`;
  const LOADED = {};
  const course = c => {
    LOADED[c.id] = c;
  };

  return {
    hl,
    esc,
    code,
    table,
    coach,
    ex,
    recap,
    fig,
    T,
    BX,
    AR,
    course,
    LOADED,
  };
})();
