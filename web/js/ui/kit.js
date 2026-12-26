/* Helpers for course files. */
const KIT = (() => {
  /* Shared helpers for course files. A course file calls course({...}) once. */
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const code = (name, src) =>
    `<figure class="code"><figcaption><span>${name}</span><button data-a="copy">Copy</button></figcaption><pre tabindex="0"><code>${esc(src.trim())}</code></pre></figure>`;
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

  return { esc, code, table, coach, ex, recap, fig, T, BX, AR, course, LOADED };
})();
