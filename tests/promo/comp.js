// Side Buddy Manager promo composition. Pure function of time: window.renderFrame(t) sets every
// element for second t, and window.CUES lists sound cues for tests/promo/audio.py.
// Open comp.html?format=16x9 or ?format=9x16 (add &t=12.3 to preview one moment).
(() => {
  const Q = new URLSearchParams(location.search);
  const V = Q.get('format') === '9x16';
  const W = V ? 1080 : 1920,
    H = V ? 1920 : 1080;
  const CLIPS = window.CLIPS;
  const FRAMES = '../../.artifacts/promo/raw/frames/';
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  stage.style.width = `${W}px`;
  stage.style.height = `${H}px`;

  // --- Math -------------------------------------------------------------------------------
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const E = {
    lin: (p) => p,
    outCubic: (p) => 1 - (1 - p) ** 3,
    inCubic: (p) => p ** 3,
    inOutCubic: (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2),
    outQuint: (p) => 1 - (1 - p) ** 5,
    inOutQuint: (p) => (p < 0.5 ? 16 * p ** 5 : 1 - (-2 * p + 2) ** 5 / 2),
    outExpo: (p) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p)),
    inExpo: (p) => (p <= 0 ? 0 : 2 ** (10 * p - 10)),
    inOutExpo: (p) =>
      p <= 0 ? 0 : p >= 1 ? 1 : p < 0.5 ? 2 ** (20 * p - 10) / 2 : (2 - 2 ** (-20 * p + 10)) / 2,
    // Damped spring with ~8% overshoot, settled at p=1.
    spring: (p) => (p >= 1 ? 1 : 1 - Math.exp(-6.5 * p) * Math.cos(9.5 * p)),
  };
  const prog = (t, t0, t1, e = E.lin) => e(clamp((t - t0) / (t1 - t0)));
  const rnd = (seed) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  const blur = (px) => (px > 0.05 ? `blur(${px.toFixed(2)}px)` : 'none');
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mixHex = (a, b, p) => {
    const A = hexRgb(a),
      B = hexRgb(b);
    return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], p))).join(',')})`;
  };
  const mixRgb = (A, B, p) => A.map((v, i) => lerp(v, B[i], p));
  const rgba = (c, a) => `rgba(${c.map(Math.round).join(',')},${a})`;

  // --- Sound cues -------------------------------------------------------------------------
  const CUES = [];
  const cue = (t, s, o = {}) => CUES.push({ t: +t.toFixed(4), s, ...o });

  // --- Text helpers -----------------------------------------------------------------------
  // "*word*" segments are accent-coloured, "\n" breaks the line.
  const words = (text) => {
    const out = [];
    const frag = document.createDocumentFragment();
    let accent = false;
    text.split('\n').forEach((line, li) => {
      if (li) frag.appendChild(document.createElement('br'));
      line.split(' ').forEach((word, wi) => {
        if (wi) frag.appendChild(document.createTextNode(' '));
        let w = word;
        const starts = w.startsWith('*');
        if (starts) (accent = true), (w = w.slice(1));
        const ends = w.endsWith('*');
        if (ends) w = w.slice(0, -1);
        const span = document.createElement(accent ? 'em' : 'span');
        span.className = 'w';
        span.textContent = w;
        frag.appendChild(span);
        out.push(span);
        if (ends) accent = false;
      });
    });
    return { frag, spans: out };
  };
  const el = (tag, cls, parent, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    parent?.appendChild(e);
    return e;
  };
  // Blur-rise reveal per word; exit drifts up and blurs out.
  const animWords = (spans, t, tin, tout, o = {}) => {
    const st = o.stagger ?? 0.055,
      dur = o.dur ?? 0.85,
      rise = o.rise ?? 0.42,
      bl = o.blur ?? 14;
    spans.forEach((s, i) => {
      const pi = prog(t, tin + i * st, tin + i * st + dur, E.outExpo);
      const po = tout == null ? 0 : prog(t, tout + i * 0.025, tout + i * 0.025 + 0.45, E.inCubic);
      const op = Math.min(pi, 1 - po) * (o.alpha ?? 1);
      s.style.opacity = op.toFixed(3);
      s.style.transform = `translateY(${((1 - pi) * rise - po * 0.25).toFixed(3)}em)`;
      s.style.filter = blur((1 - pi) * bl + po * 10);
    });
  };

  // --- Grain ------------------------------------------------------------------------------
  {
    const c = $('grain');
    c.width = W / 2;
    c.height = H / 2;
    c.style.width = `${W}px`;
    c.style.height = `${H}px`;
    const g = c.getContext('2d');
    const img = g.createImageData(c.width, c.height);
    const r = rnd(7);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (r() - 0.5) * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }

  // --- Timeline ---------------------------------------------------------------------------
  const T_INTRO_POP0 = 0.25;
  const T_IMPLODE = 2.75;
  const T_IMPACT = 3.3;
  const T_LOGO_OUT = 5.0;
  const T_WIN_IN = 5.25;
  const T_PUSH = 7.55;
  const T_PUSH_END = 8.65;
  const T_TREE = 5.45;

  const SCENES = [
    {
      clip: 'tree', segs: [[0, 7.75, 1]], side: 'R', capDelay: 3.35,
      eb: 'Nested workspaces', h: 'Every project,\n*in its place.*', sub: 'Workspaces, folders and subfolders — with statuses, notes and favorites.',
    },
    {
      clip: 'saveclose', segs: [[0.85, 5.7, 1.08]], side: 'L',
      eb: 'Save & close', h: 'Close tabs.\n*Keep the work.*', sub: 'Every closed tab stays in its folder as a saved link.',
    },
    {
      clip: 'drag', segs: [[0.55, 4.12, 1]], side: 'R',
      eb: 'Drag & drop', h: 'Drag. Drop.\n*Sorted.*', sub: 'Move tabs between folders, windows and workspaces.',
    },
    {
      clip: 'pinned', segs: [[0.45, 1.8, 1.7], [1.8, 6.2, 1.2], [6.2, 8.4, 2.0], [8.4, 11.6, 1.05]], side: 'L',
      eb: 'Pinned grid', h: 'Pin a whole\n*project.*', sub: 'Pinned folders live in the grid and open right into their tabs.',
      zoom: { at: 9.75, back: 11.6, fx: 190, fy: 118, z: V ? 1.22 : 1.45, hold: true },
    },
    {
      clip: 'search', segs: [[0.95, 5.5, 1]], side: 'R',
      eb: 'Search · Alt+Shift+K', h: 'Find anything.\n*Instantly.*', sub: 'Tabs, saved links, folders and bookmarks — typo-tolerant.',
      zoom: { at: 1.75, back: 4.75, fx: 190, fy: 170, z: V ? 1.2 : 1.38 },
    },
    {
      clip: 'bookmarks', segs: [[0.55, 6.45, 1.12]], side: 'L',
      eb: 'Bookmark manager', h: 'Bookmarks,\n*finally tidy.*', sub: 'Browse, edit and drag your Chrome bookmarks in the sidebar.',
    },
    {
      clip: 'tracker', segs: [[0.6, 7.85, 1.2]], side: 'R',
      eb: 'Activity tracker · opt-in', h: 'See where\nyour *day* went.', sub: 'Local-only time per site, folder and project.',
    },
    {
      clip: 'themes', segs: [[2.15, 8.65, 1]], side: 'L',
      eb: '20+ themes · any accent', h: 'Make it\n*yours.*', sub: 'Dark, light and AMOLED themes in English, Ukrainian and Polish.',
    },
  ];
  let cursorT = T_TREE;
  for (const sc of SCENES) {
    sc.c = CLIPS[sc.clip];
    sc.dur = sc.segs.reduce((a, [x, y, s]) => a + (y - x) / s, 0);
    sc.start = cursorT;
    sc.end = cursorT + sc.dur;
    cursorT = sc.end;
  }
  const T_PRIV = cursorT + 0.1;
  const T_OUTRO = T_PRIV + 3.7;
  const DURATION = T_OUTRO + 5.0;

  const toClip = (sc, lt) => {
    let acc = 0;
    if (lt <= 0) return sc.segs[0][0] + lt * sc.segs[0][2];
    for (const [a, b, s] of sc.segs) {
      const d = (b - a) / s;
      if (lt <= acc + d) return a + (lt - acc) * s;
      acc += d;
    }
    const [, b, s] = sc.segs.at(-1);
    return b + (lt - acc) * s;
  };
  const toLocal = (sc, ct) => {
    let acc = 0;
    for (const [a, b, s] of sc.segs) {
      if (ct < a) return null;
      if (ct <= b) return acc + (ct - a) / s;
      acc += (b - a) / s;
    }
    return null;
  };

  // --- Layout -----------------------------------------------------------------------------
  const HERO = V
    ? { R: { x: 552, y: 1215, s: 1.8, ry: -5 }, L: { x: 528, y: 1215, s: 1.8, ry: 5 } }
    : { R: { x: 1305, y: 548, s: 1.3, ry: -8 }, L: { x: 615, y: 548, s: 1.3, ry: 8 } };
  const WIN = V ? { x: -560, y: 640, w: 1600, h: 1130 } : { x: 240, y: 205, w: 1440, h: 820 };
  const DOCK_S = (WIN.h - 84) / 720;
  const dockBase = { x: WIN.x + WIN.w - 190 * DOCK_S, y: WIN.y + 84 + 360 * DOCK_S, s: DOCK_S };

  // Window entrance and push-in.
  const winState = (t) => {
    const pin = prog(t, T_WIN_IN, T_WIN_IN + 1.25, E.outExpo);
    const pout = prog(t, T_PUSH, T_PUSH_END, E.inOutCubic);
    return {
      s: lerp(0.9, 1, pin) * lerp(1, 1.14, pout),
      ty: (1 - pin) * 160,
      o: Math.min(prog(t, T_WIN_IN, T_WIN_IN + 0.5), 1 - prog(t, T_PUSH + 0.15, T_PUSH_END - 0.1)),
      blur: pout * 8,
      rx: (1 - pin) * 16,
    };
  };
  const winCenter = { x: WIN.x + WIN.w / 2, y: WIN.y + WIN.h / 2 };
  const dockAt = (t) => {
    const w = winState(t);
    return {
      x: winCenter.x + (dockBase.x - winCenter.x) * w.s,
      y: winCenter.y + (dockBase.y - winCenter.y) * w.s + w.ty,
      s: dockBase.s * w.s,
    };
  };

  const sceneAt = (t) => {
    for (let i = SCENES.length - 1; i >= 0; i--) if (t >= SCENES[i].start) return i;
    return 0;
  };

  // Device (panel) placement: docked → hero → glides between sides → exit.
  const panelState = (t) => {
    const fl = { y: Math.sin(t * 0.9) * 5, ry: Math.sin(t * 0.55) * 1.3, rx: Math.sin(t * 0.7 + 1) * 0.8 };
    let st;
    if (t < T_PUSH) {
      const d = dockAt(t);
      const w = winState(t);
      st = { ...d, rx: w.rx, ry: 0, r: 0, o: w.o > 0.99 ? 1 : w.o, frame: 0 };
    } else {
      const i = sceneAt(t);
      let base = { ...HERO[SCENES[i].side] };
      // Glide between sides around each scene boundary.
      for (let k = 1; k < SCENES.length; k++) {
        const B = SCENES[k].start;
        if (t > B - 0.55 && t < B + 0.55) {
          const from = HERO[SCENES[k - 1].side],
            to = HERO[SCENES[k].side];
          const p = prog(t, B - 0.55, B + 0.55, E.inOutCubic);
          const arc = Math.sin(Math.PI * p);
          const dir = Math.sign(to.x - from.x) || (k % 2 ? 1 : -1);
          base = {
            x: lerp(from.x, to.x, p),
            y: lerp(from.y, to.y, p) - arc * (V ? 18 : 10),
            s: lerp(from.s, to.s, p) * (1 - arc * 0.07),
            ry: lerp(from.ry, to.ry, p) + arc * dir * 9,
          };
        }
      }
      // Camera zoom around a panel point.
      const sc = SCENES[i];
      if (sc.zoom) {
        const lt = t - sc.start;
        const zl0 = toLocal(sc, sc.zoom.at) ?? 0;
        const zl1 = toLocal(sc, sc.zoom.back) ?? sc.dur;
        const zp = prog(lt, zl0 - 0.35, zl0 + 0.45, E.inOutCubic) * (sc.zoom.hold ? 1 : 1 - prog(lt, zl1 - 0.3, zl1 + 0.4, E.inOutCubic));
        const z = lerp(1, sc.zoom.z, zp);
        const fx = (sc.zoom.fx - 190) * base.s,
          fy = (sc.zoom.fy - 360) * base.s;
        base = { ...base, x: base.x - fx * (z - 1), y: base.y - fy * (z - 1), s: base.s * z, ry: base.ry * (1 - zp * 0.5) };
        if (V) base.y = Math.max(base.y, 560 + 360 * base.s - 40 * zp);
      }
      // Undo the pinned zoom as the next scene starts.
      if (i > 0 && SCENES[i - 1].zoom?.hold && t < SCENES[i].start + 0.55) {
        const prev = SCENES[i - 1];
        const from = HERO[prev.side];
        const fx = (prev.zoom.fx - 190) * from.s,
          fy = (prev.zoom.fy - 360) * from.s;
        const zp = 1 - prog(t, SCENES[i].start - 0.55, SCENES[i].start + 0.55, E.inOutCubic);
        const z = lerp(1, prev.zoom.z, zp);
        base = { ...base, x: base.x - fx * (z - 1) * 0.5, y: base.y - fy * (z - 1), s: base.s * lerp(1, z, 0.85) };
      }
      // Push-in from the browser dock to the first hero spot.
      const pp = prog(t, T_PUSH, T_PUSH_END, E.inOutQuint);
      if (pp < 1) {
        const d = dockAt(T_PUSH);
        base = {
          x: lerp(d.x, base.x, pp),
          y: lerp(d.y, base.y, pp),
          s: lerp(d.s, base.s, pp),
          ry: lerp(0, base.ry, pp),
        };
      }
      const ex = prog(t, T_PRIV - 0.45, T_PRIV + 0.35, E.inCubic);
      st = {
        x: base.x + (V ? 0 : ex * 40),
        y: base.y + fl.y * pp + ex * 60,
        s: base.s * (1 - ex * 0.12),
        rx: fl.rx * pp + ex * 10,
        ry: base.ry + fl.ry * pp,
        r: 16 * pp,
        o: 1 - ex,
        frame: pp,
        blur: ex * 12,
      };
    }
    return st;
  };
  const toScreen = (st, px, py) => ({ x: st.x + (px - 190) * st.s, y: st.y + (py - 360) * st.s });

  // --- Background -------------------------------------------------------------------------
  const THEME_COL = {
    dark: ['#0e1311', '#79c498'], light: ['#fbfdfc', '#206040'], sky: ['#f2f7fd', '#2563b8'],
    lavender: ['#f6f3fc', '#6b47c2'], blue: ['#101b30', '#88b7ff'], purple: ['#1c1626', '#c4a3ff'],
    forest: ['#141a14', '#a8d58a'], petrol: ['#025a6c', '#8ff0e4'], coffee: ['#1f1813', '#e0b585'],
    amoled: ['#000000', '#b5f0ce'],
  };
  const MINT = [47, 140, 115];
  const themeSc = SCENES.find((s) => s.clip === 'themes');
  const themeEvents = [{ t: themeSc.c.events.find((e) => e.type === 'click' && e.t > 2)?.t ?? 2.6, theme: 'light' }].concat(
    themeSc.c.events.filter((e) => e.type === 'theme').map((e) => ({ t: e.t, theme: e.theme })),
  );
  const glowColor = (t) => {
    let c = MINT;
    if (t > themeSc.start - 0.2 && t < T_PRIV + 0.6) {
      const lt = toClip(themeSc, t - themeSc.start);
      let prev = 'dark';
      for (const ev of themeEvents) {
        if (lt < ev.t) break;
        const p = prog(lt, ev.t, ev.t + 0.35, E.outCubic);
        const a = hexRgb(THEME_COL[prev][1]),
          b = hexRgb(THEME_COL[ev.theme][1]);
        c = mixRgb(a, b, p).map((v) => v * 0.62);
        prev = ev.theme;
      }
      if (lt < themeEvents[0].t) c = MINT;
      const back = prog(t, T_PRIV - 0.5, T_PRIV + 0.5);
      c = mixRgb(c, MINT, back);
    }
    return c;
  };
  const b1 = $('b1'),
    b2 = $('b2'),
    b3 = $('b3');
  const drawBg = (t) => {
    const c = glowColor(t);
    const introGlow = prog(t, 0, 1.2) * (1 - prog(t, T_IMPLODE, T_IMPACT) * 0.7) + prog(t, T_IMPACT, T_IMPACT + 0.4) * 0.7;
    const k = Math.min(1, introGlow + prog(t, T_WIN_IN, T_WIN_IN + 1));
    const fade = 1 - prog(t, DURATION - 0.9, DURATION - 0.1);
    const S = Math.max(W, H);
    b1.style.cssText = `width:${S * 1.2}px;height:${S * 1.2}px;left:${W * 0.62 - S * 0.6 + Math.sin(t * 0.21) * 80}px;top:${-S * 0.78 + Math.cos(t * 0.17) * 60}px;background:radial-gradient(closest-side,${rgba(c, 0.55 * k * fade)},transparent)`;
    b2.style.cssText = `width:${S}px;height:${S}px;left:${-S * 0.62 + Math.cos(t * 0.19) * 70}px;top:${H - S * 0.38 + Math.sin(t * 0.23) * 60}px;background:radial-gradient(closest-side,${rgba(c.map((v) => v * 0.7), 0.5 * k * fade)},transparent)`;
    b3.style.cssText = `width:${S * 0.7}px;height:${S * 0.7}px;left:${W / 2 - S * 0.35 + Math.sin(t * 0.13) * 120}px;top:${H / 2 - S * 0.35 + Math.cos(t * 0.11) * 90}px;background:radial-gradient(closest-side,${rgba(c, 0.12 * k * fade)},transparent)`;
    $('grid').style.opacity = (0.9 * k * fade).toFixed(3);
  };

  // --- Intro ------------------------------------------------------------------------------
  const intro = $('intro');
  const TABS = [
    ['Inbox (214)', '#ea4335', 'M'], ['Q3 report — final_v7', '#34a853', 'S'], ['How to center a div', '#f48024', 'S'],
    ['Sprint board', '#0052cc', 'J'], ['Pricing — Notion', '#e6e6e6', 'N'], ['Pull request #482', '#e6e6e6', 'G'],
    ['Flight options', '#1a73e8', 'F'], ['Standup notes', '#fbbc04', 'D'], ['Launch visuals', '#a259ff', 'F'],
    ['Design tokens', '#0acf83', 'F'], ['Hacker News', '#ff6600', 'Y'], ['Weather', '#4fc3f7', 'W'],
    ['Calendar', '#4285f4', '31'], ['Read later', '#ff5a5f', 'P'], ['Recipe: ramen', '#e53935', 'R'],
    ['Untitled', '#9e9e9e', 'D'], ['React docs', '#61dafb', 'R'], ['Invoice #2291', '#00a86b', 'I'],
    ['Survey results', '#34a853', 'S'], ['Team offsite', '#7e57c2', 'C'], ['MDN — CSS grid', '#e6e6e6', 'M'],
    ['Podcast', '#1db954', 'S'], ['Release notes', '#e6e6e6', 'G'], ['Customer call', '#2d8cff', 'Z'],
    ['Wikipedia', '#e6e6e6', 'W'], ['Moodboard', '#ea4c89', 'D'], ['Budget 2027', '#34a853', 'S'],
    ['Bug #1043', '#e44332', 'L'], ['Video draft', '#ff0000', 'Y'], ['Store listing', '#4285f4', 'C'],
    ['Gift ideas', '#ff9900', 'A'], ['Analytics', '#f9ab00', 'G'], ['Onboarding', '#5e6ad2', 'L'], ['Tickets', '#e44332', 'T'],
  ];
  const R = rnd(42);
  const N = TABS.length;
  const pills = [];
  const cx = W / 2,
    cy = V ? H * 0.47 : H * 0.48;
  for (let i = 0; i < N; i++) {
    let x, y, tries = 0;
    do {
      x = -60 + R() * (W - 140);
      y = 30 + R() * (H - 90);
      tries++;
    } while (tries < 60 && ((x + 110 - cx) / (V ? 330 : 420)) ** 2 + ((y + 23 - cy) / (V ? 260 : 210)) ** 2 < 1);
    const d = 0.6 + R() * 0.55;
    const e = el('div', 'pill', intro, `<i style="background:${TABS[i][1]}">${TABS[i][2]}</i>${TABS[i][0]}<b>✕</b>`);
    const u = i / (N - 1);
    pills.push({ e, x, y, d, rot: (R() - 0.5) * 8, a: T_INTRO_POP0 + 2.3 * (1 - (1 - u) ** 1.75), drift: (R() - 0.5) * 30 });
  }
  pills.forEach((p, i) => {
    p.e.style.zIndex = Math.round(p.d * 100);
    cue(p.a, 'pop', { g: 0.5 - 0.22 * (i / N), p: (p.x + 110) / W - 0.5, pitch: 0.92 + ((i * 7) % 10) / 22 });
  });
  const counter = el('div', '', intro);
  counter.id = 'counter';
  const counterNum = el('span', '', counter);
  el('small', '', counter, 'tabs open');
  const familiar = el('div', '', intro);
  familiar.id = 'familiar';
  const fam = words('Sound familiar?');
  familiar.appendChild(fam.frag);
  const ring = el('div', '', intro);
  ring.id = 'ring';
  const logo = el('div', '', intro);
  logo.id = 'logo';
  const logoImg = el('img', '', logo);
  logoImg.src = '../../public/icons/icon.svg';
  const logoName = el('div', 'name', logo);
  const ln = words(V ? 'Side Buddy\nManager' : 'Side Buddy Manager');
  logoName.appendChild(ln.frag);
  const logoTag = el('div', 'tag', logo);
  const lt = words('Your tabs, finally in one place.');
  logoTag.appendChild(lt.frag);
  const ICON = V ? 220 : 150;
  logoImg.style.width = logoImg.style.height = `${ICON}px`;
  logoName.style.fontSize = `${V ? 132 : 104}px`;
  logoName.style.marginTop = `${V ? 44 : 34}px`;
  logoTag.style.fontSize = `${V ? 40 : 32}px`;
  logoTag.style.marginTop = `${V ? 30 : 22}px`;
  counter.style.fontSize = `${V ? 300 : 260}px`;
  familiar.style.fontSize = `${V ? 50 : 40}px`;

  cue(1.85, 'riser', { d: T_IMPACT - 1.85 });
  cue(T_IMPLODE, 'suck', { d: T_IMPACT - T_IMPLODE });
  cue(T_IMPACT, 'boom', { g: 1 });
  cue(T_IMPACT + 0.02, 'shimmer', { g: 0.7 });
  cue(T_LOGO_OUT - 0.05, 'whoosh', { d: 0.8, g: 0.5, p: 0 });
  cue(T_WIN_IN + 0.05, 'swoosh', { d: 1.0, g: 0.55, p: 0.1 });
  cue(T_PUSH - 0.05, 'whoosh', { d: 1.2, g: 0.6, p: 0.25 });

  const drawIntro = (t) => {
    if (t > T_LOGO_OUT + 0.8) {
      intro.style.display = 'none';
      return;
    }
    intro.style.display = '';
    let count = 3;
    const imp = prog(t, T_IMPLODE, T_IMPACT - 0.03, (p) => p ** 2.6);
    for (const p of pills) {
      const a = prog(t, p.a, p.a + 0.55, E.spring);
      const ao = prog(t, p.a, p.a + 0.12);
      if (t >= p.a) count++;
      const dy = -(t - p.a) * 10 * p.d;
      let x = p.x + p.drift * t * 0.1,
        y = p.y + dy + (1 - a) * 26;
      const tx = cx - 130,
        ty = cy - 29;
      x = lerp(x, tx, imp);
      y = lerp(y, ty, imp);
      const s = p.d * lerp(0.55, 1, a) * (1 - imp * 0.92);
      p.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(p.rot * (1 + imp * 6)).toFixed(2)}deg) scale(${s.toFixed(3)})`;
      p.e.style.opacity = (ao * (0.42 + 0.58 * ((p.d - 0.6) / 0.55)) * (1 - prog(imp, 0.75, 1))).toFixed(3);
      p.e.style.filter = blur((p.d < 0.8 ? (0.8 - p.d) * 9 : 0) + imp * 4);
    }
    count = Math.min(count, 3 + N);
    counterNum.textContent = String(count);
    const cin = prog(t, 0.15, 0.9, E.outExpo);
    const lastPop = pills.filter((p) => p.a <= t).at(-1);
    const bump = lastPop ? 1 - prog(t, lastPop.a, lastPop.a + 0.18, E.outCubic) : 0;
    const cScale = lerp(0.9, 1, cin) * (1 + bump * 0.035) * (1 - imp * 0.75);
    counter.style.cssText = `left:0;width:${W}px;top:${cy - (V ? 190 : 165)}px;font-size:${V ? 300 : 260}px;opacity:${(cin * (1 - prog(t, T_IMPLODE + 0.05, T_IMPLODE + 0.4))).toFixed(3)};transform:scale(${cScale.toFixed(4)});filter:${blur((1 - cin) * 20 + imp * 18)};z-index:200`;
    familiar.style.cssText = `left:0;width:${W}px;top:${cy + (V ? 200 : 172)}px;font-size:${V ? 50 : 40}px;z-index:200`;
    animWords(fam.spans, t, 1.75, T_IMPLODE - 0.1, { stagger: 0.07 });
    // Logo
    const li = prog(t, T_IMPACT - 0.04, T_IMPACT + 0.95, E.spring);
    const lo = prog(t, T_LOGO_OUT, T_LOGO_OUT + 0.6, E.inCubic);
    logo.style.cssText = `left:0;width:${W}px;top:${cy - (V ? 380 : 290)}px;z-index:300;transform:translateY(${(-lo * 70).toFixed(1)}px);opacity:${(1 - lo).toFixed(3)};filter:${blur(lo * 12)}`;
    logoImg.style.opacity = prog(t, T_IMPACT - 0.04, T_IMPACT + 0.08).toFixed(3);
    logoImg.style.transform = `scale(${(li * 1).toFixed(4)}) rotate(${((1 - li) * -14).toFixed(2)}deg)`;
    animWords(ln.spans, t, T_IMPACT + 0.32, null, { stagger: 0.08, rise: 0.35 });
    animWords(lt.spans, t, T_IMPACT + 0.78, null, { stagger: 0.04 });
    const rp = prog(t, T_IMPACT, T_IMPACT + 1.0, E.outCubic);
    const rs = ICON * (1 + rp * 4.5);
    ring.style.cssText = `left:${W / 2 - rs / 2}px;top:${cy - (V ? 380 : 290) + ICON / 2 - rs / 2}px;width:${rs}px;height:${rs}px;opacity:${(t >= T_IMPACT ? (1 - rp) * 0.6 : 0).toFixed(3)};border-width:${(3 * (1 - rp) + 0.5).toFixed(2)}px;z-index:250`;
  };

  // --- Browser window ---------------------------------------------------------------------
  const win = $('win');
  win.style.cssText = `left:${WIN.x}px;top:${WIN.y}px;width:${WIN.w}px;height:${WIN.h}px`;
  {
    const strip = el('div', 'strip', win);
    const dots = el('div', 'dots', strip);
    for (let i = 0; i < 3; i++) el('span', '', dots);
    const tabs = ['Product brief — Docs', 'Sprint board', 'Inbox (214)', 'Launch visuals', 'Pull request #482', 'Pricing pages', 'Survey results', 'React docs', 'Release notes', 'Calendar', 'Analytics', 'Moodboard', 'Weather', 'Tickets'];
    const cols = ['#4285f4', '#0052cc', '#ea4335', '#a259ff', '#e6e6e6', '#da552f', '#34a853', '#61dafb', '#e6e6e6', '#4285f4', '#f9ab00', '#ea4c89', '#4fc3f7', '#e44332'];
    tabs.forEach((name, i) => el('div', `tab${i === 0 ? ' on' : ''}`, strip, `<i style="background:${cols[i]}"></i>${name}`));
    const bar = el('div', 'bar', win);
    el('span', 'ico', bar);
    el('span', 'ico', bar);
    el('div', 'omni', bar, 'docs.example.com/product-brief');
    el('span', 'ico', bar);
    el('span', 'ico', bar, '');
    const page = el('div', 'page', win);
    page.style.width = `${WIN.w - 380 * DOCK_S}px`;
    el('div', 'hero', page);
    el('div', 'h', page);
    for (const w of [92, 86, 95, 70, 88, 60]) el('div', 'l', page).style.width = `${w}%`;
  }
  const drawWin = (t) => {
    if (t < T_WIN_IN - 0.1 || t > T_PUSH_END + 0.1) {
      win.style.display = 'none';
      return;
    }
    win.style.display = '';
    const w = winState(t);
    win.style.transform = `translateY(${w.ty.toFixed(1)}px) perspective(2400px) rotateX(${w.rx.toFixed(2)}deg) scale(${w.s.toFixed(4)})`;
    win.style.opacity = w.o.toFixed(3);
    win.style.filter = blur(w.blur);
  };

  // --- Captions ---------------------------------------------------------------------------
  const caps = $('caps');
  const mkCap = (eb, h, sub, place) => {
    const c = el('div', 'cap', caps);
    const ebEl = el('div', 'eb', c);
    const ebW = words(eb);
    ebEl.appendChild(ebW.frag);
    const hEl = el('h2', '', c);
    const hW = words(h);
    hEl.appendChild(hW.frag);
    let subW = { spans: [] };
    if (sub) {
      const sEl = el('div', 'sub', c);
      subW = words(sub);
      sEl.appendChild(subW.frag);
      sEl.style.fontSize = `${V ? 30 : 26}px`;
      sEl.style.marginTop = `${V ? 22 : 28}px`;
      if (!V) sEl.style.maxWidth = '560px';
    }
    ebEl.style.fontSize = `${V ? 24 : 19}px`;
    ebEl.style.marginBottom = `${V ? 22 : 24}px`;
    hEl.style.fontSize = `${place.size ?? (V ? 96 : 100)}px`;
    Object.assign(c.style, place.style);
    return { c, eb: ebW.spans, h: hW.spans, sub: subW.spans };
  };
  const capPlace = (side) =>
    V
      ? { style: { left: '60px', width: `${W - 120}px`, top: '128px', textAlign: 'center' } }
      : side === 'R'
        ? { style: { left: '150px', width: '700px', top: '540px', transform: 'translateY(-50%)' } }
        : { style: { left: '1040px', width: '760px', top: '540px', transform: 'translateY(-50%)' } };
  for (const sc of SCENES) {
    sc.cap = mkCap(sc.eb, sc.h, sc.sub, capPlace(sc.side));
    sc.capIn = sc.start + (sc.capDelay ?? 0.2);
    sc.capOut = sc.end - 0.42;
  }
  const browserCap = mkCap(
    'Meet Side Buddy',
    V ? 'All your tabs.\n*One side panel.*' : 'All your tabs. *One side panel.*',
    null,
    V
      ? capPlace('R')
      : { size: 62, style: { left: '0px', width: `${W}px`, top: '52px', textAlign: 'center' } },
  );
  const drawCaps = (t) => {
    for (const sc of SCENES) {
      const vis = t > sc.capIn - 0.1 && t < sc.capOut + 0.9;
      sc.cap.c.style.display = vis ? '' : 'none';
      if (!vis) continue;
      animWords(sc.cap.eb, t, sc.capIn, sc.capOut, { stagger: 0.03, rise: 0.6, blur: 8 });
      animWords(sc.cap.h, t, sc.capIn + 0.1, sc.capOut, { stagger: 0.07 });
      animWords(sc.cap.sub, t, sc.capIn + 0.45, sc.capOut, { stagger: 0.018, dur: 0.7, blur: 8, rise: 0.5 });
    }
    const bi = T_WIN_IN + 0.55,
      bo = T_PUSH - 0.3;
    browserCap.c.style.display = t > bi - 0.1 && t < bo + 0.9 ? '' : 'none';
    animWords(browserCap.eb, t, bi, bo, { stagger: 0.03, rise: 0.6, blur: 8 });
    animWords(browserCap.h, t, bi + 0.1, bo, { stagger: 0.07 });
  };

  // --- Device / footage -------------------------------------------------------------------
  const device = $('device'),
    screen = $('screen'),
    fa = $('fa'),
    fb = $('fb'),
    cursor = $('cursor'),
    ripple = $('ripple'),
    ripple2 = $('ripple2'),
    shine = $('shine'),
    frameline = $('frameline');
  const clipFrame = (sc, lt) => {
    const ct = toClip(sc, lt);
    const i = clamp(Math.floor(ct * sc.c.fps), 0, sc.c.frames.length - 1);
    return FRAMES + sc.c.frames[i];
  };
  const cursorAt = (sc, ct) => {
    const ev = sc.c.events;
    let prev = null,
      next = null;
    for (const e of ev) {
      if (e.type !== 'move' && e.type !== 'down' && e.type !== 'click') continue;
      if (e.t <= ct) prev = e;
      else {
        next = e;
        break;
      }
    }
    if (!prev) return { ...sc.c.cursorStart };
    if (!next || next.t - prev.t > 0.05) return { x: prev.x, y: prev.y };
    const p = (ct - prev.t) / (next.t - prev.t);
    return { x: lerp(prev.x, next.x, p), y: lerp(prev.y, next.y, p) };
  };
  const setSrc = async (img, src) => {
    if (img.dataset.src === src) return;
    img.dataset.src = src;
    img.src = src;
    try {
      await img.decode();
    } catch {}
  };

  // Cues from the real input events.
  for (const sc of SCENES) {
    let wheelN = 0;
    for (const e of sc.c.events) {
      const l = toLocal(sc, e.t);
      if (l == null) continue;
      const T = sc.start + l;
      if (T > sc.end + 0.05) continue;
      const st = panelState(T);
      const pan = clamp((toScreen(st, e.x, e.y).x / W - 0.5) * 0.7, -0.5, 0.5);
      if (e.type === 'down') cue(T, 'click', { g: 0.85, p: pan });
      else if (e.type === 'click') cue(T, 'clickup', { g: 0.45, p: pan });
      else if (e.type === 'key') cue(T, 'key', { g: 0.55, p: pan, pitch: 0.9 + ((e.key?.charCodeAt(0) ?? 3) % 7) / 25 });
      else if (e.type === 'drop') cue(T, 'drop', { g: 0.7, p: pan });
      else if (e.type === 'wheel' && wheelN++ % 3 === 0) cue(T, 'tick', { g: 0.22, p: pan, pitch: 1.4 });
      else if (e.type === 'theme') cue(T, 'tick', { g: 0.5, p: pan, pitch: 0.9 + themeEvents.findIndex((x) => x.t === e.t) * 0.06 });
    }
    for (const m of sc.c.marks) {
      const l = toLocal(sc, m.t);
      if (l == null) continue;
      if (m.label === 'saved') cue(sc.start + l + 0.05, 'swish', { g: 0.45, p: 0.2 });
      if (m.label === 'pinned') cue(sc.start + l + 0.1, 'pop', { g: 0.55, p: 0, pitch: 1.3 });
    }
  }
  SCENES.forEach((sc, k) => {
    if (k === 0) return;
    const dir = Math.sign(HERO[sc.side].x - HERO[SCENES[k - 1].side].x);
    cue(sc.start - 0.55, 'whoosh', { d: 1.1, g: 0.42, p: dir * 0.35 });
    if (SCENES[k - 1].zoom) cue(sc.start - 0.6, 'swoosh', { d: 0.9, g: 0.25, p: 0 });
  });
  for (const sc of SCENES) {
    if (sc.zoom) {
      const zl = toLocal(sc, sc.zoom.at);
      if (zl != null) cue(sc.start + zl - 0.4, 'swoosh', { d: 0.9, g: 0.35, p: 0.1 });
    }
  }

  const drawDevice = async (t) => {
    if (t < T_WIN_IN || t > T_PRIV + 0.5) {
      device.style.display = 'none';
      return;
    }
    device.style.display = '';
    const st = panelState(t);
    device.style.transform = `translate(${(st.x - 190).toFixed(2)}px,${(st.y - 360).toFixed(2)}px) perspective(2600px) rotateX(${st.rx.toFixed(3)}deg) rotateY(${st.ry.toFixed(3)}deg) scale(${st.s.toFixed(4)})`;
    device.style.opacity = st.o.toFixed(3);
    device.style.filter = blur(st.blur ?? 0);
    screen.style.borderRadius = frameline.style.borderRadius = `${st.r.toFixed(2)}px`;
    const fr = st.frame;
    frameline.style.boxShadow = `0 0 0 ${(1 / st.s).toFixed(3)}px rgba(255,255,255,${(0.08 + 0.1 * fr).toFixed(3)}), 0 ${(30 * fr).toFixed(1)}px ${(80 * fr).toFixed(1)}px rgba(0,0,0,${(0.55 * fr).toFixed(3)}), 0 0 ${(120 * fr).toFixed(1)}px rgba(85,191,163,${(0.1 * fr).toFixed(3)})`;
    // Footage with a short cross-dissolve at cuts.
    const i = sceneAt(t);
    const sc = SCENES[i];
    const lt = t - sc.start;
    const XF = 0.16;
    const jobs = [setSrc(fa, clipFrame(sc, lt))];
    let other = null;
    if (i + 1 < SCENES.length && t > sc.end - XF) other = [SCENES[i + 1], t - SCENES[i + 1].start, prog(t, sc.end - XF, sc.end + XF)];
    if (i > 0 && t < sc.start + XF) other = [SCENES[i - 1], t - SCENES[i - 1].start, 1 - prog(t, sc.start - XF, sc.start + XF)];
    if (other) {
      jobs.push(setSrc(fb, clipFrame(other[0], other[1])));
      const p = other[0] === SCENES[i + 1] ? other[2] : other[2];
      fb.style.opacity = (other[0] === SCENES[i + 1] ? p : p).toFixed(3);
      fb.style.display = '';
      fa.style.opacity = 1;
    } else {
      fb.style.display = 'none';
    }
    shine.style.opacity = (Math.sin(Math.PI * prog(t, T_PUSH + 0.2, T_PUSH_END + 0.3)) * 0.9).toFixed(3);
    shine.style.transform = `translateX(${lerp(-380, 380, prog(t, T_PUSH + 0.2, T_PUSH_END + 0.3, E.inOutCubic)).toFixed(1)}px)`;
    // Cursor: the real logged pointer path.
    const ct = toClip(sc, lt);
    const cp = cursorAt(sc, ct);
    const downs = sc.c.events.filter((e) => e.type === 'down' && e.t <= ct);
    const lastDown = downs.at(-1);
    const ups = sc.c.events.filter((e) => (e.type === 'click' || e.type === 'drop') && e.t <= ct);
    const pressed = lastDown && (!ups.length || ups.at(-1).t < lastDown.t);
    const sinceUp = ups.length ? ct - ups.at(-1).t : 9;
    const press = pressed ? 1 : 1 - clamp(sinceUp / 0.14);
    const cs = (1 - press * 0.16) / Math.max(0.9, st.s / 1.25) * 1.25;
    cursor.style.transform = `translate(${(cp.x - 2).toFixed(2)}px,${(cp.y - 2).toFixed(2)}px) scale(${cs.toFixed(3)})`;
    cursor.style.opacity = ((t < T_TREE + 0.4 ? prog(t, T_TREE + 0.1, T_TREE + 0.4) : 1) * clamp((730 - cp.y) / 40)).toFixed(3);
    if (lastDown && ct - lastDown.t < 0.6) {
      const p = clamp((ct - lastDown.t) / 0.6);
      const e = E.outCubic(p);
      ripple.style.transform = `translate(${lastDown.x}px,${lastDown.y}px) scale(${(0.25 + e * 0.9).toFixed(3)})`;
      ripple.style.opacity = ((1 - p) * 0.7).toFixed(3);
      ripple.style.borderWidth = `${(2.4 * (1 - p) + 0.6).toFixed(2)}px`;
      ripple2.style.transform = `translate(${lastDown.x}px,${lastDown.y}px) scale(${(0.2 + e * 0.55).toFixed(3)})`;
      ripple2.style.opacity = ((1 - p) * 0.22).toFixed(3);
    } else ripple.style.opacity = ripple2.style.opacity = 0;
    await Promise.all(jobs);
  };

  // --- Privacy beat -----------------------------------------------------------------------
  const priv = $('privacy');
  const PL = ['Local-first.', 'No account.', 'No *telemetry.*'].map((txt) => {
    const d = el('div', 'line', priv);
    d.style.fontSize = `${V ? 132 : 124}px`;
    const w = words(txt);
    d.appendChild(w.frag);
    return { d, spans: w.spans };
  });
  const pNote = el('div', 'note', priv);
  pNote.style.fontSize = `${V ? 36 : 30}px`;
  pNote.style.marginTop = `${V ? 48 : 40}px`;
  const pn = words(V ? 'Your library stays in your browser.\nAI and sync only if you turn them on.' : 'Your library stays in your browser. AI and sync only if you turn them on.');
  pNote.appendChild(pn.frag);
  const PT = [0.25, 0.85, 1.45].map((d) => T_PRIV + d);
  PT.forEach((tt, i) => cue(tt, 'thump', { g: 0.8 - i * 0.05, pitch: 1 + i * 0.06 }));
  cue(T_PRIV + 2.0, 'tone', { g: 0.35 });
  cue(T_PRIV + 3.15, 'whoosh', { d: 0.9, g: 0.4, p: 0 });
  const drawPriv = (t) => {
    const vis = t > T_PRIV && t < T_OUTRO + 0.4;
    priv.style.display = vis ? '' : 'none';
    if (!vis) return;
    const out = T_PRIV + 3.25;
    PL.forEach((l, i) => {
      const dim = i < 2 ? prog(t, PT[i + 1], PT[i + 1] + 0.35) * 0.62 : 0;
      animWords(l.spans, t, PT[i], out, { stagger: 0.06, alpha: 1 - dim, rise: 0.5 });
    });
    animWords(pn.spans, t, T_PRIV + 2.0, out, { stagger: 0.02, dur: 0.7, blur: 8 });
  };

  // --- Outro ------------------------------------------------------------------------------
  const outro = $('outro');
  const oImg = el('img', '', outro);
  oImg.src = '../../public/icons/icon.svg';
  const OI = V ? 230 : 170;
  oImg.style.cssText = `width:${OI}px;height:${OI}px;filter:drop-shadow(0 24px 60px #55bfa366)`;
  const oName = el('div', 'name', outro);
  oName.style.fontSize = `${V ? 128 : 112}px`;
  oName.style.marginTop = `${V ? 50 : 40}px`;
  oName.style.lineHeight = '1';
  const on = words(V ? 'Side Buddy\nManager' : 'Side Buddy Manager');
  oName.appendChild(on.frag);
  const oTag = el('div', 'tag', outro);
  oTag.style.fontSize = `${V ? 44 : 38}px`;
  oTag.style.marginTop = `${V ? 34 : 26}px`;
  const ot = words('Organize once. *Close the clutter.*');
  oTag.appendChild(ot.frag);
  const oMeta = el('div', 'meta', outro);
  oMeta.style.fontSize = `${V ? 24 : 20}px`;
  oMeta.style.marginTop = `${V ? 70 : 56}px`;
  const om = words('Free · Open source · Chrome 116+');
  oMeta.appendChild(om.frag);
  cue(T_OUTRO + 0.08, 'boom', { g: 0.55 });
  cue(T_OUTRO + 0.12, 'chime', { g: 0.75 });
  const drawOutro = (t) => {
    const vis = t > T_OUTRO;
    outro.style.display = vis ? '' : 'none';
    if (!vis) return;
    const ip = prog(t, T_OUTRO + 0.05, T_OUTRO + 1.0, E.spring);
    oImg.style.opacity = prog(t, T_OUTRO + 0.05, T_OUTRO + 0.2).toFixed(3);
    oImg.style.transform = `scale(${ip.toFixed(4)}) rotate(${((1 - ip) * -12).toFixed(2)}deg)`;
    animWords(on.spans, t, T_OUTRO + 0.35, null, { stagger: 0.08, rise: 0.35 });
    animWords(ot.spans, t, T_OUTRO + 0.85, null, { stagger: 0.05 });
    animWords(om.spans, t, T_OUTRO + 1.35, null, { stagger: 0.03, blur: 6 });
    const f = prog(t, DURATION - 0.85, DURATION - 0.1, E.inCubic);
    outro.style.opacity = (1 - f).toFixed(3);
    outro.style.transform = `scale(${(1 - f * 0.03).toFixed(4)})`;
  };

  // --- Flash ------------------------------------------------------------------------------
  const flash = $('flash');
  const drawFlash = (t) => {
    const a = (1 - prog(t, T_IMPACT, T_IMPACT + 0.55, E.outCubic)) * (t >= T_IMPACT ? 0.32 : 0);
    flash.style.background = `radial-gradient(circle at 50% ${V ? 40 : 38}%, rgba(170,255,225,${a.toFixed(3)}), rgba(60,160,130,${(a * 0.4).toFixed(3)}) 45%, transparent 75%)`;
    flash.style.opacity = 1;
  };

  // --- Render -----------------------------------------------------------------------------
  window.DURATION = DURATION;
  window.SIZE = { W, H };
  CUES.sort((a, b) => a.t - b.t);
  window.CUES = CUES;
  window.MUSIC = { start: T_IMPACT, end: DURATION, impact: T_IMPACT, outro: T_OUTRO, priv: T_PRIV, scenes: SCENES.map((s) => s.start) };
  window.renderFrame = async (t) => {
    drawBg(t);
    drawIntro(t);
    drawWin(t);
    drawCaps(t);
    drawPriv(t);
    drawOutro(t);
    drawFlash(t);
    await drawDevice(t);
  };
  window.READY = (async () => {
    await document.fonts.ready;
    await Promise.all([logoImg.decode().catch(() => {}), oImg.decode().catch(() => {})]);
    const t0 = parseFloat(Q.get('t') ?? '');
    if (!Number.isNaN(t0)) await window.renderFrame(t0);
    return true;
  })();
})();
