/* Connects pages with the 3D desk (js/scene/world.js), which loads only when it is needed.
   The flat picture is always in the page. It is shown when 3D is off, not possible or not wanted. */
const SPACE = (() => {
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  let can,
    now = null;
  const load = () => import('../scene/world.js');
  const able = () => {
    if (can === undefined) {
      try {
        const g = document.createElement('canvas').getContext('webgl2');
        can = !!g;
        if (g) g.getExtension('WEBGL_lose_context')?.loseContext();
      } catch (e) {
        can = false;
      }
    }
    return can;
  };
  const ic = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  /* off: the person prefers the flat picture. app.js sets it from the saved choice */
  const api = { off: false };
  const flat = pic => {
    pic.classList.remove('vh3');
    pic.previousElementSibling?.classList.contains('w3') && pic.previousElementSibling.remove();
    now = null;
  };
  /* true when the 3D picture takes the place of the flat one */
  api.show = (pic, p, live) => {
    const sw = pic.nextElementSibling;
    if (!able() || !p) return false;
    if (!sw || !sw.classList.contains('w3t'))
      pic.insertAdjacentHTML('afterend', '<p class="w3t"><button class="t" data-a="w3" data-v="swap"></button></p>');
    pic.nextElementSibling.firstChild.textContent = api.off ? 'Show it in 3D' : 'Show the flat picture';
    if (api.off) {
      flat(pic);
      return false;
    }
    if (now && now.pic === pic) {
      if (live) now.world?.play();
      return true;
    }
    pic.classList.add('vh3');
    pic.insertAdjacentHTML(
      'beforebegin',
      `<div class="w3"><div class="w3c"></div><div class="w3b"><button class="ib" data-a="w3" data-v="back" aria-label="Step back">${ic('chevron-left')}</button><button class="ib" data-a="w3" data-v="next" aria-label="Next step">${ic('chevron-right')}</button><p aria-live="polite"></p></div></div>`,
    );
    const box = pic.previousElementSibling,
      stage = box.firstChild,
      words = box.querySelector('.w3b p'),
      steps = p.steps.filter(s => !s.gap),
      me = (now = { pic, world: null });
    const fail = e => {
      console.warn('3D is off:', e.message || e.type);
      can = false;
      if (pic.isConnected) {
        flat(pic);
        pic.nextElementSibling?.remove();
        DESK.thread();
      }
    };
    stage.addEventListener('lost3d', fail);
    load()
      .then(m =>
        m.replay(
          stage,
          { ...p, steps },
          {
            still: calm.matches,
            on: (i, n) => {
              words.textContent = `${i + 1} of ${n}. ${p.a[steps[i].w]}: ${steps[i].t}`;
              box.querySelector('[data-v=back]').disabled = i === 0;
              box.querySelector('[data-v=next]').disabled = i === n - 1;
            },
          },
        ),
      )
      .then(w => {
        if (!w) return;
        me.world = w;
        w.play();
      })
      .catch(fail);
    return true;
  };
  api.move = v => now?.world?.go(v === 'back' ? -1 : 1);
  /* the story on the tour page */
  api.tour = (box, data) =>
    able() &&
    load()
      .then(m => m.story(box, { ...data, hl: KIT.hl, still: calm.matches }))
      .then(w => w && box.parentElement.classList.add('on3'))
      .catch(e => console.warn('3D is off:', e.message));
  api.able = able;
  return api;
})();
