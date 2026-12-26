/* The desk in three dimensions. Loaded only when a page needs it.
   One renderer for the whole site: a page mounts a scene, and mounting another one clears the first.
   A frame is drawn only while something moves. All words are also in the page as text. */
import * as T from '../../vendor/three.js';

const C = {
  paper: '#ffffff',
  desk: '#f8f8f7',
  sheet: '#17181b',
  ink: '#1a1b1e',
  code: '#e8e8e4',
  dim: '#93959c',
  pen: '#1d4ed0',
  mark: '#ffe45e',
  bad: '#b8281f',
  edge: '#d4d4d0',
};
const TOKEN = { k: '#92b6ff', s: '#a9d59c', n: '#e6c384', c: '#9a9ca4' };
const MONO = '"JetBrains Mono", monospace',
  SANS = '"Instrument Sans", sans-serif';
const mix = (a, b, t) => a + (b - a) * t,
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  ease = t => t * t * (3 - 2 * t),
  /* the part of the way between two moments */
  part = (s, a, b) => ease(clamp((s - a) / (b - a)));

let renderer,
  live = null;

const canvas2d = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const rounded = (w, h, r) => {
  const s = new T.Shape(),
    x = -w / 2,
    y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
};
/* a ticket has a round bite in each short side */
const ticketShape = (w, h) => {
  const s = new T.Shape(),
    b = h * 0.13;
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  s.lineTo(w / 2, -b);
  s.absarc(w / 2, 0, b, -Math.PI / 2, Math.PI / 2, true);
  s.lineTo(w / 2, h / 2);
  s.lineTo(-w / 2, h / 2);
  s.lineTo(-w / 2, b);
  s.absarc(-w / 2, 0, b, Math.PI / 2, -Math.PI / 2, true);
  s.lineTo(-w / 2, -h / 2);
  return s;
};
const face = (shape, w, h, map) => {
  const g = new T.ShapeGeometry(shape, 10),
    p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  /* the words must keep their exact colour, so the face takes no light */
  return new T.Mesh(g, new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
};
/* a flat thing with a face, lying in x and y, with its front to +z */
const slab = (shape, w, h, depth, color, map) => {
  const g = new T.Group(),
    body = new T.Mesh(
      new T.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSize: 0.012,
        bevelThickness: 0.012,
        bevelSegments: 2,
        curveSegments: 10,
      }),
      new T.MeshStandardMaterial({ color, roughness: 0.75 }),
    );
  body.position.z = -depth;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  if (map) {
    g.front = face(shape, w, h, map);
    g.front.position.z = 0.016;
    g.add(g.front);
  }
  g.body = body;
  return g;
};
const swap = (mesh, map) => {
  mesh.material.map.dispose();
  mesh.material.map = map;
};

/* code, drawn with the same colours as on the page */
const codeFace = (lines, hl, w, h, mark = 0) => {
  const W = 1536,
    H = Math.round((W * h) / w);
  return canvas2d(W, H, x => {
    x.fillStyle = C.sheet;
    x.fillRect(0, 0, W, H);
    const long = Math.max(...lines.map(l => l.length)),
      size = Math.min(40, (W - 330) / long / 0.6),
      row = H / (lines.length + 1.2);
    x.font = `400 ${size}px ${MONO}`;
    x.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const y = row * (i + 1.1),
        on = mark === i + 1;
      if (on) {
        x.fillStyle = C.mark;
        x.fillRect(0, y - row / 2, W, row);
      }
      x.fillStyle = on ? C.sheet : C.dim;
      x.textAlign = 'right';
      x.fillText(i + 1, 84, y);
      x.textAlign = 'left';
      let at = 120;
      const box = document.createElement('template');
      box.innerHTML = hl(l);
      box.content.childNodes.forEach(n => {
        x.fillStyle = on ? C.sheet : TOKEN[n.className] || C.code;
        x.fillText(n.textContent, at, y);
        at += x.measureText(n.textContent).width;
      });
    });
  });
};
const wrap = (x, text, width) => {
  const out = [''];
  text.split(' ').forEach(w => {
    const t = out[out.length - 1] ? out[out.length - 1] + ' ' + w : w;
    if (x.measureText(t).width > width && out[out.length - 1]) out.push(w);
    else out[out.length - 1] = t;
  });
  return out;
};
const textFace = (w, h, { small, big, bg = C.paper, fg = C.ink, size = 54 }) =>
  canvas2d(Math.round(w * 340), Math.round(h * 340), (x, W, H) => {
    x.fillStyle = bg;
    x.fillRect(0, 0, W, H);
    x.fillStyle = fg;
    x.textBaseline = 'middle';
    const pad = 44;
    let top = small ? 92 : 0;
    if (small) {
      x.globalAlpha = 0.72;
      x.font = `400 34px ${SANS}`;
      x.fillText(small, pad, 58);
      x.globalAlpha = 1;
    }
    let s = size,
      L;
    do {
      x.font = `550 ${s}px ${SANS}`;
      L = wrap(x, big, W - pad * 2);
      s -= 2;
    } while (s > 22 && (L.length * s * 1.25 > H - top - 26 || L.some(l => x.measureText(l).width > W - pad * 2)));
    const step = s * 1.25,
      y = top + (H - top - L.length * step) / 2 + step / 2 - (small ? 8 : 0);
    L.forEach((l, i) => x.fillText(l, pad, y + i * step));
  });
const puck = (letter, bg, fg) => {
  const g = new T.Group(),
    m = new T.Mesh(new T.CylinderGeometry(0.4, 0.42, 0.24, 48), new T.MeshStandardMaterial({ color: bg, roughness: 0.45 }));
  m.castShadow = true;
  g.add(m);
  const top = face(
    rounded(0.74, 0.74, 0.36),
    0.74,
    0.74,
    canvas2d(192, 192, x => {
      x.fillStyle = bg;
      x.fillRect(0, 0, 192, 192);
      x.fillStyle = fg;
      x.font = `600 104px ${SANS}`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(letter, 96, 102);
    }),
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.124;
  g.add(top);
  return g;
};

const clear = () => {
  if (!live) return;
  const l = live;
  live = null;
  cancelAnimationFrame(l.raf);
  l.off.abort();
  l.watch.disconnect();
  l.scene.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (o.material.map) o.material.map.dispose();
      o.material.dispose();
    }
    if (o.shadow && o.shadow.map) o.shadow.dispose();
  });
};
/* puts a scene into a box on the page. step(dt) moves things and says whether to draw another frame */
const mount = async (box, build) => {
  await Promise.all([document.fonts.load(`400 20px ${MONO}`), document.fonts.load(`550 20px ${SANS}`)]).catch(() => {});
  if (!box.isConnected) return null;
  clear();
  if (!renderer) {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.domElement.setAttribute('aria-hidden', 'true');
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, 1, 0.1, 80),
    off = new AbortController(),
    me = (live = { scene, camera, off, box, w: 0, h: 0, seen: true, raf: 0 });
  scene.add(new T.HemisphereLight('#ffffff', '#cfcfc8', 1.75));
  const lamp = new T.DirectionalLight('#ffffff', 1.9);
  lamp.position.set(-5, 11, 6);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 32 });
  lamp.shadow.radius = 5;
  lamp.shadow.bias = -0.0004;
  scene.add(lamp);
  const ground = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ opacity: 0.15 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const step = build(me);
  let last = 0;
  const frame = now => {
    me.raf = 0;
    if (live !== me) return;
    if (!box.isConnected) return clear();
    const dt = Math.min(0.05, (now - (last || now)) / 1000 || 0.016);
    last = now;
    const more = step(dt);
    renderer.render(scene, camera);
    if (more && me.seen) me.wake();
    else last = 0;
  };
  me.wake = () => {
    if (!me.raf && live === me) me.raf = requestAnimationFrame(frame);
  };
  const size = () => {
    me.w = box.clientWidth;
    me.h = box.clientHeight;
    if (!me.w || !me.h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(me.w, me.h, false);
    camera.aspect = me.w / me.h;
    camera.updateProjectionMatrix();
    me.wake();
  };
  const see = new IntersectionObserver(e => {
    me.seen = e[e.length - 1].isIntersecting;
    if (me.seen) me.wake();
  });
  const fit = new ResizeObserver(size);
  me.watch = {
    disconnect: () => {
      see.disconnect();
      fit.disconnect();
    },
  };
  see.observe(box);
  fit.observe(box);
  renderer.domElement.addEventListener('webglcontextlost', () => box.dispatchEvent(new Event('lost3d')), { signal: off.signal });
  box.prepend(renderer.domElement);
  size();
  return me;
};

/* ---- The story: one change, two customers. at() gives the place in the story, from 0 to 4 ---- */
export const story = (box, { code, fix, line, hl, at, still }) =>
  mount(box, me => {
    const { scene, camera } = me,
      w = 5.6,
      h = 3.3,
      sheet = slab(rounded(w, h, 0.14), w, h, 0.1, C.sheet, codeFace(code, hl, w, h));
    const back = face(rounded(w, h, 0.14), w, h, codeFace(fix, hl, w, h));
    back.rotation.x = Math.PI;
    back.position.z = -0.118;
    sheet.add(back);
    /* the marker: the same sheet with the line marked, uncovered from left to right */
    const row = h / (code.length + 1.2),
      ly = h / 2 - row * (line + 0.1),
      band = new T.Mesh(
        new T.PlaneGeometry(1, 1),
        new T.MeshBasicMaterial({ map: codeFace(code, hl, w, h, line), transparent: true, toneMapped: false }),
      );
    band.position.set(0, ly, 0.03);
    band.scale.set(w, row, 1);
    const uv = band.geometry.attributes.uv,
      v0 = (ly - row / 2) / h + 0.5,
      v1 = (ly + row / 2) / h + 0.5;
    sheet.add(band);
    scene.add(sheet);
    const A = puck('A', C.pen, '#ffffff'),
      B = puck('B', '#ffffff', C.ink);
    A.scale.setScalar(0.82);
    B.scale.setScalar(0.82);
    scene.add(A, B);
    const tw = 2.1,
      th = 1.15,
      note = (big, bg = C.mark, fg = C.ink) => textFace(tw, th, { small: 'Seat 12A', big, bg, fg, size: 84 }),
      ticket = slab(ticketShape(tw, th), tw, th, 0.05, C.mark, note('Free')),
      twin = slab(ticketShape(tw, th), tw, th, 0.05, C.bad, note('Sold twice', C.bad, '#ffffff'));
    ticket.rotation.x = twin.rotation.x = -Math.PI / 2;
    scene.add(ticket, twin);
    let word = 'Free',
      s = at(),
      px = 0,
      py = 0,
      mx = 0,
      my = 0;
    addEventListener(
      'pointermove',
      e => {
        if (e.pointerType !== 'mouse') return;
        px = e.clientX / innerWidth - 0.5;
        py = e.clientY / innerHeight - 0.5;
        me.wake();
      },
      { signal: me.off.signal, passive: true },
    );
    addEventListener('scroll', () => me.wake(), { signal: me.off.signal, passive: true });
    const eye = new T.Vector3(),
      look = new T.Vector3();
    return dt => {
      const to = still ? Math.round(at()) : at();
      s = still ? to : mix(s, to, 1 - Math.exp(-7 * dt));
      mx = still ? 0 : mix(mx, px, 1 - Math.exp(-5 * dt));
      my = still ? 0 : mix(my, py, 1 - Math.exp(-5 * dt));
      const wide = me.w / me.h > 1,
        down = part(s, 0.08, 0.75),
        turn = part(s, 2.2, 2.92),
        rise = Math.sin(turn * Math.PI);
      /* the sheet stands, lies down, and turns over at the end */
      sheet.position.set(mix(0, -1.15, down), mix(1.92, 0.13, down) + rise * 1.9, mix(0, -0.2, down));
      sheet.rotation.set(mix(-0.12, -Math.PI / 2, down) + turn * Math.PI, mix(-0.42, 0, down) + mx * 0.18 * (1 - down), 0);
      const m = part(s, 0.6, 0.95) * (turn > 0.45 ? 0 : 1);
      band.visible = m > 0.001;
      band.scale.x = w * m;
      band.position.x = -w / 2 + (w * m) / 2;
      uv.setXY(0, 0, v1);
      uv.setXY(1, m, v1);
      uv.setXY(2, 0, v0);
      uv.setXY(3, m, v0);
      uv.needsUpdate = true;
      /* the line on the desk where the check happens */
      const cz = -0.2 - ly,
        come = part(s, 0.45, 1),
        goA = part(s, 1.25, 1.7),
        goB = part(s, 1.45, 1.9),
        zt = -1.05;
      A.position.set(mix(2.6, 1.9, come) + goA * 0.35, 0.12, mix(8.5, cz - 0.4, come) + goA * (-1.05 - cz + 0.4));
      B.position.set(
        mix(4.2, 1.9, come) + goB * 0.35 * (1 - turn),
        0.12,
        mix(9.5, cz + 0.4, come) + goB * (1.45 - cz - 0.4) * (1 - turn) + turn * 0.9,
      );
      A.rotation.y = B.rotation.y = (1 - come) * 1.5;
      const show = part(s, 0.4, 0.95),
        split = part(s, 1.6, 2) * (1 - part(s, 2.1, 2.45));
      ticket.position.set(3.75, 0.07 + (1 - show) * 5, mix(0.2, zt, Math.max(goA, turn)));
      ticket.visible = show > 0.01;
      twin.position.set(3.75, 0.05 + Math.sin(split * Math.PI) * 0.9, mix(zt, 1.45, split));
      twin.visible = split > 0.02;
      const now = goA > 0.6 ? 'Sold to A' : 'Free';
      if (now !== word) {
        word = now;
        swap(ticket.front, note(now));
      }
      /* the camera walks around the desk. On a wide screen the words are on the left */
      const far = wide ? Math.max(1, 1.62 / (me.w / me.h)) : 1.05 / Math.min(1, me.w / me.h),
        k = part(s, 1.2, 1.9),
        e = part(s, 2.1, 2.9),
        up = part(s, 3.1, 4);
      eye.set(
        mix(-0.6, mix(mix(0.5, 1.9, k), 0.3, e), down) + mx * 1.1,
        mix(2.4, mix(10.6, 9, k), down) + my * -0.6,
        mix(11, mix(9.6, 10.4, k), down),
      );
      look.set(mix(0, 0.45 + 0.55 * k * (1 - e), down), mix(1.8, 0, down), mix(0, 0.1, down));
      camera.position.copy(look).addScaledVector(eye.sub(look), far * (1 + down * 0.19 + up * 0.04));
      camera.lookAt(look);
      if (wide) camera.setViewOffset(me.w, me.h, -me.w * 0.205, 0, me.w, me.h);
      else camera.setViewOffset(me.w, me.h, 0, me.h * 0.2, me.w, me.h);
      return Math.abs(to - s) > 0.0008 || Math.abs(px - mx) + Math.abs(py - my) > 0.004;
    };
  });

/* ---- Any case: two actors, one shared thing, step by step ----
   p = { a: [name, name], s: what they share, from: its first state, steps: [{ w, t, s, bad }] } */
export const replay = (box, p, { on, still }) =>
  mount(box, me => {
    const { scene, camera } = me,
      n = p.steps.length,
      gap = 2.62,
      X = i => (i - (n - 1) / 2) * gap,
      Z = w => (w ? 1.5 : -1.5),
      pw = 2.4,
      ph = 1.7;
    [0, 1].forEach(w => {
      const lane = slab(rounded(n * gap + 0.3, 2, 0.16), 1, 1, 0.03, '#dededa');
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(0, 0.03, Z(w));
      scene.add(lane);
      const name = new T.Mesh(
        new T.PlaneGeometry(4.6, 0.42),
        new T.MeshBasicMaterial({
          transparent: true,
          toneMapped: false,
          map: canvas2d(1104, 100, x => {
            x.fillStyle = C.ink;
            x.font = `550 58px ${SANS}`;
            x.textBaseline = 'middle';
            x.fillText(p.a[w], 4, 52);
          }),
        }),
      );
      name.rotation.x = -Math.PI / 2;
      name.position.set(-(n * gap) / 2 + 2.2, 0.02, w ? Z(w) + 1.32 : Z(w) - 1.3);
      scene.add(name);
    });
    const plates = p.steps.map((s, i) => {
      const bad = !!s.bad,
        g = slab(
          rounded(pw, ph, 0.12),
          pw,
          ph,
          0.07,
          bad ? C.bad : C.paper,
          textFace(pw, ph, { small: String(i + 1), big: s.t, bg: bad ? C.bad : C.paper, fg: bad ? '#ffffff' : C.ink, size: 88 }),
        );
      g.rotation.x = -Math.PI / 2;
      scene.add(g);
      return g;
    });
    /* the thread joins the steps in order of time */
    const pts = p.steps.map((s, i) => new T.Vector3(X(i), 0.08, Z(s.w))),
      curve = new T.CatmullRomCurve3(pts.length > 1 ? pts : [pts[0], pts[0].clone().setX(pts[0].x + 0.1)], false, 'centripetal'),
      hurt = p.steps.some(s => s.bad),
      tube = new T.Mesh(
        new T.TubeGeometry(curve, 160, 0.045, 8),
        new T.MeshStandardMaterial({ color: hurt ? C.bad : C.pen, roughness: 0.5 }),
      ),
      total = tube.geometry.index.count;
    scene.add(tube);
    const cw = 2.2,
      ch = 0.82,
      stateOf = i => (i < 0 ? p.from : String(p.steps[i].s || '').replace(p.s + ': ', '')) || '',
      card = p.s ? slab(ticketShape(cw, ch), cw, ch, 0.05, C.mark, textFace(cw, ch, { big: stateOf(0), bg: C.mark, size: 84 })) : null;
    if (card) {
      card.rotation.x = -Math.PI / 2;
      scene.add(card);
    }
    let goal = 0,
      s = still ? 0 : -0.6,
      shown = 0,
      timer = 0,
      spin = 0,
      turnTo = 0,
      flip = 1;
    const tell = () => on(goal, n);
    const go = i => {
      goal = clamp(i, 0, n - 1);
      if (still) s = goal;
      tell();
      me.wake();
    };
    const stop = () => {
      clearInterval(timer);
      timer = 0;
    };
    me.go = d => {
      stop();
      go(goal + d);
    };
    me.play = () => {
      stop();
      s = still ? 0 : -0.6;
      goal = 0;
      timer = setInterval(() => {
        if (live !== me) return stop();
        if (goal >= n - 1) {
          stop();
          return tell();
        }
        go(goal + 1);
      }, 1700);
      go(0);
    };
    let grab = null;
    box.addEventListener('pointerdown', e => e.target.tagName === 'CANVAS' && (grab = [e.clientX, turnTo]), { signal: me.off.signal });
    addEventListener(
      'pointermove',
      e => {
        if (!grab) return;
        turnTo = clamp(grab[1] + (e.clientX - grab[0]) / 420, -0.75, 0.75);
        me.wake();
      },
      { signal: me.off.signal },
    );
    ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => (grab = null), { signal: me.off.signal }));
    return dt => {
      s = still ? goal : mix(s, goal, 1 - Math.exp(-4.5 * dt));
      spin = mix(spin, turnTo, 1 - Math.exp(-9 * dt));
      plates.forEach((g, i) => {
        /* a step lies face up once it has happened, and the current one is lifted */
        const here = clamp(s - i + 1),
          up = Math.max(0, 1 - Math.abs(s - i));
        g.visible = here > 0.02;
        g.position.set(X(i), 0.13 + ease(up) * 0.3 + (1 - ease(here)) * 1.6, Z(p.steps[i].w));
        g.rotation.x = -Math.PI / 2 + (1 - ease(here)) * 0.7;
        g.front.material.opacity = ease(here);
      });
      const u = clamp(n > 1 ? s / (n - 1) : 1, 0.0001, 1);
      tube.geometry.setDrawRange(0, Math.floor((total * u) / 48) * 48);
      if (card) {
        const i = clamp(Math.round(s), 0, n - 1);
        if (i !== shown) {
          if (stateOf(i) !== stateOf(shown)) {
            const bad = !!p.steps[i].bad;
            swap(card.front, textFace(cw, ch, { big: stateOf(i), bg: bad ? C.bad : C.mark, fg: bad ? '#ffffff' : C.ink, size: 84 }));
            card.body.material.color.set(bad ? C.bad : C.mark);
            flip = still ? 1 : 0;
          }
          shown = i;
        }
        flip = mix(flip, 1, 1 - Math.exp(-8 * dt));
        card.position.set(X(clamp(s, 0, n - 1)), 0.1 + Math.sin(flip * Math.PI) * 0.5, 0);
        card.rotation.y = (1 - flip) * 0.5;
      }
      /* all steps fit on a wide screen. On a narrow one the camera follows the current step */
      const seen = 2 * Math.tan((16 * Math.PI) / 180),
        whole = Math.max((n * gap + 1) / seen / camera.aspect + 1.6, 6.9 / seen),
        near = Math.min(whole, 14.2),
        fx = whole > near ? X(clamp(s, 0, n - 1)) : 0;
      camera.position.set(fx + Math.sin(spin) * near * 0.5, near * 0.87, Math.cos(spin) * near * 0.5);
      camera.lookAt(fx, 0, 0.15);
      return Math.abs(goal - s) > 0.002 || Math.abs(turnTo - spin) > 0.002 || flip < 0.995;
    };
  });
export { clear };
