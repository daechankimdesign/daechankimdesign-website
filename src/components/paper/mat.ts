import { clamp, Thing } from "./thing";

/**
 * The cutting mat's controller: prints the grid to fit the window, sizes the
 * iPad and its text blocks from the same cell, plays the text strips' arrival when the
 * page uncovers the mat, and turns the text digital once it lies on the screen.
 * It writes only data attributes and inline styles, never className, so React
 * re-renders cannot clobber it (same rule as hero/wall.ts).
 */
export function createMat(mat: HTMLElement, { reduce }: { reduce: boolean }) {
  const root = document.documentElement;
  const page = document.querySelector<HTMLElement>(".reveal-content")!;
  const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = mat) => r.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = mat) => [...r.querySelectorAll<T>(s)];
  const off = new AbortController();
  const { signal } = off;

  const desk = $(".pp-desk"), ipad = $(".pp-ipad"), screen = $(".pp-screen"), pile = $(".pp-pile");
  const strips = $(".pp-strips"), index = $(".pp-index"), print = $<SVGSVGElement>(".pp-print-lines");
  const stripEls = $$(".pp-strip"), textEls = [...stripEls, index];
  const things = new Map<HTMLElement, Thing>();
  const face = (el: HTMLElement) => $(".pp-face", el);
  let cell = 0;

  /* ── Layout ───────────────────────────────────────────────────────────────── */

  /** Sizes one text block in half cells: as wide as its text needs, or as it was
   *  resized, and never shorter than its text. Returns the size in px. */
  function fit(el: HTMLElement, u: number, most: number, own?: Thing) {
    const h = u / 2, f = face(el), tx = el.querySelector<HTMLElement>(".pp-tx"), up = (v: number) => Math.ceil(v / h) * h;
    el.toggleAttribute("data-sized", !!own);
    f.style.width = f.style.height = f.style.paddingTop = "";
    const w = own?.w ? own.w * h : tx ? Math.min(up(tx.offsetWidth + h - 1), most) : most;
    f.style.width = `${w}px`;
    let need: number;
    if (tx) {
      const t = tx.offsetHeight;
      need = Math.max(u, up(t + 8));
      f.style.paddingTop = `${(need - t) / 2}px`;
    } else need = up(f.offsetHeight - 1);
    const tall = Math.max(need, own?.h ? own.h * h : 0);
    f.style.height = `${tall}px`;
    $(".pp-sel b", f).textContent = `${w} × ${tall}`;
    return [w, tall];
  }

  type Pose = { side: boolean; x: number; y: number; w: number; h: number; px: number; py: number };
  let pose: Pose | null = null;
  let turning: Animation | null = null;
  /** When the width turns the iPad on its side, or upright again, it is seen
   *  turning: it starts as it last lay, pulls in a little to clear the mat's edge,
   *  and settles. Its text waits and comes back once the screen is level. */
  function turnPad(now: Pose) {
    const was = pose;
    pose = now;
    if (!was || was.side === now.side || reduce) return;
    const ms = 640, to = now.side ? -90 : 90;
    // Caught halfway through a turn, it goes back from the angle it had reached.
    let from = to;
    if (turning?.playState === "running") {
      const q = new DOMMatrix(getComputedStyle(ipad).transform);
      from = to + (Math.atan2(q.b, q.a) * 180) / Math.PI;
    }
    turning?.cancel();
    const size = Math.max(was.w, was.h) / Math.max(now.w, now.h);
    const at = (k: number, z: number) =>
      `translate(${((was.x - now.x) * k).toFixed(1)}px, ${((was.y - now.y) * k).toFixed(1)}px) rotate(${(from * k).toFixed(2)}deg) scale(${z.toFixed(3)})`;
    turning = ipad.animate(
      [
        { transform: at(1, size), easing: "cubic-bezier(.5, 0, .75, .6)" },
        { transform: at(0.5, 0.84), easing: "cubic-bezier(.25, .4, .3, 1)" },
        { transform: at(0, 1) },
      ],
      ms,
    );
    for (const el of textEls)
      if ("digital" in el.dataset) el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.72 }, { opacity: 1 }], { duration: ms + 160 });
    pile.animate([{ translate: `${(was.px - now.px).toFixed(1)}px ${(was.py - now.py).toFixed(1)}px` }, { translate: "0px 0px" }], {
      duration: ms,
      easing: "cubic-bezier(.45, 0, .2, 1)",
    });
  }

  function layout() {
    const W = mat.clientWidth;
    if (!W) return;
    const small = W < 768, y0 = small ? 7 : 14, foot = small ? 42 : 36, pad = small ? 5 : 14;
    // The site's width sets the iPad: across a phone, upright in the middle of a
    // large phone, upright beside the papers on a laptop, on its side on a wide
    // screen. Its size is counted in cells, so the cell grows with the width and
    // all else follows.
    const mode = W < 480 ? "phone" : W < 768 ? "middle" : W < 1600 ? "beside" : "wide";
    const aim = { phone: 53, middle: clamp(W / 11, 44, 60), beside: 46 + (W - 768) * 0.0095, wide: Math.min(W * 0.034, 66) }[mode];
    const [across, down] = mode === "wide" ? [12, 9] : [9, 12];
    // A whole-pixel, square cell: the size that leaves the least over at the sides.
    const u = [0, 1, -1, 2, -2, 3, -3].map((k) => Math.round(aim) + k).reduce((a, b) => ((W - 2 * pad) % b < (W - 2 * pad) % a ? b : a));
    const n = Math.floor((W - 2 * pad) / u), m = Math.floor((W - n * u) / 2);
    const box = desk.getBoundingClientRect(), boxLeft = box.left - mat.getBoundingClientRect().left, boxRight = boxLeft + box.width;
    const edge = boxLeft + (small ? 20 : 60);
    const col = mode === "phone" ? 0.5 : small ? Math.round(n - across) / 2 + 0.5 : Math.max(1, Math.round((edge - m) / u));
    const left = m + col * u, most = mode === "phone" ? (n - 1) * u : (across - (mode === "wide" ? 2 : 1)) * u;

    desk.style.setProperty("--u", `${u}px`);
    desk.style.setProperty("--body", `${mode === "phone" ? 16 : clamp(Math.round(u * 0.615) / 2, 15, 24)}px`);
    desk.style.paddingTop = `${y0 + u}px`;
    desk.style.paddingLeft = `${left - boxLeft}px`;
    desk.style.height = "";

    // Every line stays on one line unless that would take the text below 16px.
    for (const el of stripEls) el.removeAttribute("data-sized");
    const room = most - u / 2;
    strips.style.setProperty("--room", `${room}px`);
    strips.dataset.one = "";
    strips.style.fontSize = mode === "phone" ? "" : `${(u * (mode === "wide" ? 0.5 : 0.423)).toFixed(2)}px`;
    const size = parseFloat(getComputedStyle(strips).fontSize);
    const widest = Math.max(...stripEls.map((el) => $(".pp-tx", el).offsetWidth));
    let px = widest > room ? Math.floor((size * room * 100) / widest) / 100 : size;
    if (px < 16) {
      delete strips.dataset.one;
      px = 18;
    }
    strips.style.fontSize = `${px}px`;

    // Each block keeps a fixed place in the layout; resizing one never pushes the others.
    for (const el of textEls) {
      const [w, h] = fit(el, u, most), t = things.get(el);
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      if (t?.w) fit(el, u, most, t);
    }

    // The iPad: half a cell of canvas around the blocks. 9 by 12 cells is its own shape.
    const bz = small ? 10 : 22, full = mode === "phone";
    const sx = full ? m + u / 4 : left - u / 2, sw = full ? (n - 0.5) * u : across * u, sy = y0 + u / 2;
    const sh = Math.max(full ? 0 : down * u, index.offsetTop + index.offsetHeight + u / 2 - sy);
    Object.assign(ipad.style, { left: `${sx - bz - boxLeft}px`, top: `${sy - bz}px`, width: `${sw + 2 * bz}px`, height: `${sh + 2 * bz}px` });
    ipad.style.setProperty("--ox", `${full ? u / 4 : ((((1.5 - col) % 1) + 1) % 1) * u}px`);
    // A block resized on a larger screen is brought back inside this one.
    for (const el of textEls) {
      const t = things.get(el), k = (v: number) => Math.floor(v / (u / 2) + 0.02);
      if (!t?.w) continue;
      t.w = Math.min(t.w, k(full ? sw - u / 2 : sw));
      if (t.h) t.h = Math.min(t.h, k(sh));
      fit(el, u, most, t);
    }

    // The pile sits in the middle of what is left beside the iPad, or below it on a phone.
    const from = sx + sw + bz, free = Math.min(W, boxRight) - from, column = !small && free < 420;
    const P = small ? Math.min(W - 48, 380) : column ? Math.min(free - 36, sh / 2.28) : Math.min(620, free - 72), ph = P * (column ? 2.28 : 0.92);
    pile.toggleAttribute("data-column", column);
    pile.style.setProperty("--pile", `${P * (column ? 2 : 1)}px`);
    const pileTop = small ? sy + sh + bz + 30 : sy + (sh - ph) / 2;
    Object.assign(pile.style, { width: `${P}px`, height: `${ph}px`, left: `${(small ? (W - P) / 2 : from + (free - P) / 2) - boxLeft}px`, top: `${pileTop}px` });
    turnPad({ side: mode === "wide", x: sx + sw / 2, y: sy + sh / 2, w: sw, h: sh, px: small ? W / 2 : from + free / 2, py: pileTop + ph / 2 });

    const end = small ? pileTop + ph : sy + sh, rows = Math.ceil((end - y0) / u + (small ? 0.9 : 1)), bottom = y0 + rows * u;
    desk.style.height = `${bottom + foot}px`;

    // Papers already moved keep their place on the new grid, and none is left
    // outside a smaller mat.
    for (const [el, t] of things) {
      if (!t.x && !t.y) continue;
      if (cell && cell !== u && textEls.includes(el)) {
        t.x = (t.x / cell) * u;
        t.y = (t.y / cell) * u;
      }
      const L = t.limits();
      t.x = clamp(t.x, L[0], L[1]);
      t.y = clamp(t.y, L[2], L[3]);
    }
    cell = u;
    for (const [el, t] of things) {
      if ("digital" in el.dataset) [t.x, t.y] = keepIn(el, t.x, t.y);
      if (t.x || t.y) t.place();
    }

    // The mat runs on under the page: its lines leave through the top, with no
    // edge and no numbers there.
    const f = (x: number) => x.toFixed(1);
    let minor = "", major = "", nums = "";
    for (let i = 0.5; i < n; i += 0.5) {
      const l = `M${f(m + i * u + 0.5)} 0V${f(bottom)}`;
      if (i % 1) minor += l;
      else major += l;
    }
    for (let j = -Math.floor((y0 / u) * 2) / 2; j < rows; j += 0.5) {
      const l = `M${f(m)} ${f(y0 + j * u + 0.5)}H${f(m + n * u)}`;
      if (j % 1) minor += l;
      else major += l;
    }
    // Small numbers beside the main lines, counted from the lower left corner.
    const g = small ? 2 : 4, t = small ? 9 : 12;
    const under = (x: number, y: number) => x + t > sx - bz - 1 && x < sx + sw + bz + 1 && y > sy - bz - 1 && y - t < sy + sh + bz + 1;
    const num = (x: number, y: number, k: number, right = false) => {
      if (!under(right ? x - t : x, y)) nums += `<text x="${f(x)}" y="${f(y)}"${right ? ' text-anchor="end"' : ""}>${k}</text>`;
    };
    for (let i = 1; i < n; i++) num(m + i * u + g, bottom - g - 1, i);
    for (let j = 1; j < rows; j++) {
      num(m + g, bottom - j * u - g, j);
      num(m + n * u - g, bottom - j * u - g, j, true);
    }
    print.innerHTML = `<g fill="none" stroke="currentColor"><path d="${minor}" stroke-opacity=".14"/><path d="${major}" stroke-opacity=".38"/><path d="M${f(m + 0.5)} 0V${f(bottom + 0.5)}H${f(m + n * u + 0.5)}V0" stroke-opacity=".6"/></g>${nums}`;
  }

  /* The page uncovers the mat only while the mat fits the window. In a short
     window, or on a phone, it follows the page instead, so nothing is cut off. */
  let height = 0;
  function room() {
    height = mat.offsetHeight;
    const tall = height > window.innerHeight;
    mat.toggleAttribute("data-tall", tall);
    // globals.css takes 2.5rem off this for the other pages' footer, whose top
    // stays under the page. Here all of the mat is uncovered.
    root.style.setProperty("--footer-reveal-h", tall ? "2.5rem" : `calc(${height}px + 2.5rem)`);
  }
  const relay = () => {
    layout();
    room();
  };

  /* ── Text blocks on the screen ────────────────────────────────────────────── */

  /** How far a block may move left, right, up and down before it leaves the screen. */
  function gaps(el: HTMLElement) {
    const f = face(el), z = ipad.clientLeft, p = el.offsetParent as HTMLElement;
    const [px, py] = p === desk ? [0, 0] : [p.offsetLeft, p.offsetTop];
    const l = ipad.offsetLeft + z - el.offsetLeft - px, t = ipad.offsetTop + z - el.offsetTop - py;
    return [l, l + ipad.clientWidth - f.offsetWidth, t, t + ipad.clientHeight - f.offsetHeight];
  }
  /** A block is digital only while its middle is on the screen. */
  function inScreen(el: HTMLElement, x: number, y: number) {
    const [l, r, t, b] = gaps(el), f = face(el), w = f.offsetWidth / 2, h = f.offsetHeight / 2;
    return x + w > l && x - w < r && y + h > t && y - h < b;
  }
  /** A digital block never crosses the edge of the screen: it stops there, on a
   *  grid line, until its middle is pulled past the edge and it comes off as paper. */
  function keepIn(el: HTMLElement, x: number, y: number): [number, number] {
    if (!("awake" in desk.dataset) || !inScreen(el, x, y)) return [x, y];
    const h = cell / 2, g = gaps(el), lo = (v: number) => Math.ceil(v / h - 0.02) * h, hi = (v: number) => Math.floor(v / h + 0.02) * h;
    return [Math.max(lo(g[0]), Math.min(hi(g[1]), x)), Math.max(lo(g[2]), Math.min(hi(g[3]), y))];
  }
  /** Text blocks always come to rest on a grid line or a half-cell line. */
  function toGrid(t: Thing) {
    const h = cell / 2, from = [t.x, t.y];
    t.x = Math.round(t.x / h) * h;
    t.y = Math.round(t.y / h) * h;
    t.r = 0;
    t.place();
    onScreen(t);
    if (reduce) return;
    const g = gaps(t.el), on = "digital" in t.el.dataset;
    const dx = (on ? clamp(from[0], g[0], Math.max(g[0], g[1])) : from[0]) - t.x, dy = (on ? clamp(from[1], g[2], Math.max(g[2], g[3])) : from[1]) - t.y;
    t.el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], { duration: 160, easing: "cubic-bezier(.2,.9,.3,1)" });
  }

  const timers = new Map<HTMLElement, number>();
  const unschedule = (el: HTMLElement) => {
    window.clearTimeout(timers.get(el));
    timers.delete(el);
  };
  function digital(el: HTMLElement, on: boolean) {
    unschedule(el);
    const t = things.get(el)!;
    t.flat = on;
    if (!on) {
      delete el.dataset.digital;
      if (t.held) t.raise();
      return;
    }
    desk.dataset.awake = "";
    if (!inScreen(el, t.x, t.y)) {
      t.flat = false;
      return;
    }
    el.dataset.digital = "";
    [t.x, t.y] = keepIn(el, t.x, t.y);
    t.settle();
    t.place();
  }
  function onScreen(t: Thing) {
    if (!("awake" in desk.dataset)) return;
    const on = inScreen(t.el, t.x, t.y);
    if (on !== "digital" in t.el.dataset) digital(t.el, on);
  }
  function digitalIn(el: HTMLElement, ms: number) {
    if (!textEls.includes(el) || things.get(el)!.flat) return;
    unschedule(el);
    timers.set(el, window.setTimeout(() => digital(el, true), ms));
  }

  for (const el of $$(".pp-thing")) {
    const text = textEls.includes(el);
    const t: Thing = new Thing(el, {
      area: mat,
      reduce,
      signal,
      scale: el === index ? 1.03 : 1.05,
      ...(text ? { hold: keepIn, snap: toGrid, onmove: () => { if (t.drag) onScreen(t); } } : {}),
    });
    things.set(el, t);
  }

  /* The corner handles resize a digital block, one half cell at a time. */
  for (const el of textEls)
    $$(".pp-sel i", el).forEach((grip, k) => {
      const left = k % 2 === 0, up = k < 2, t = things.get(el)!, f = face(el);
      let d: { x: number; y: number; tx: number; ty: number; w: number; h: number; own?: number; least: number; most: number; high: number } | null = null;
      grip.addEventListener("pointerdown", (e) => {
        if (e.button || !("digital" in el.dataset)) return;
        e.stopPropagation();
        e.preventDefault();
        grip.setPointerCapture(e.pointerId);
        const h = cell / 2, r = f.getBoundingClientRect(), g = screen.getBoundingClientRect(), w = f.offsetWidth;
        // No narrower than the longest word or link, never past the edge of the screen.
        f.style.whiteSpace = "normal";
        f.style.width = "min-content";
        const least = Math.ceil(f.offsetWidth / h);
        f.style.whiteSpace = "";
        f.style.width = `${w}px`;
        d = {
          x: e.clientX, y: e.clientY, tx: t.x, ty: t.y, w: w / h, h: f.offsetHeight / h, own: t.h, least,
          most: Math.floor(0.02 + (left ? r.right - g.left : g.right - r.left) / h),
          high: Math.floor(0.02 + (up ? r.bottom - g.top : g.bottom - r.top) / h),
        };
        t.lift();
      }, { signal });
      grip.addEventListener("pointermove", (e) => {
        if (!d) return;
        e.stopPropagation();
        const h = cell / 2, mx = Math.round((e.clientX - d.x) / h), my = Math.round((e.clientY - d.y) / h);
        t.w = clamp(d.w + (left ? -mx : mx), d.least, Math.max(d.least, d.most));
        t.h = my ? clamp(d.h + (up ? -my : my), 1, d.high) : d.own; // height follows the text until it is dragged
        let [w, tall] = fit(el, cell, 0, t);
        while (tall > d.high * h + 1 && t.w < d.most) {
          t.w++; // text that would run off the bottom
          [w, tall] = fit(el, cell, 0, t);
        }
        t.x = left ? d.tx + d.w * h - w : d.tx;
        t.y = up ? d.ty + d.h * h - tall : d.ty;
        t.place();
      }, { signal });
      const done = (e: PointerEvent) => {
        if (!d) return;
        d = null;
        e.stopPropagation();
        if (e.pointerType !== "mouse" || !el.matches(":hover")) t.lay();
      };
      grip.addEventListener("pointerup", done, { signal });
      grip.addEventListener("pointercancel", done, { signal });
    });

  /* ── The arrival ──────────────────────────────────────────────────────────────
     The mat and everything beside the iPad never move. As the mat is uncovered the
     iPad shifts a little to the left into place. Then the text papers slide in from
     just outside the left edge of the window, one close behind the other, each a
     little askew until it lies on the iPad, and turn digital. It plays once per
     uncovering. A paper that has been moved by hand is left where it was put. */
  type Actor = { el: HTMLElement; y: number; r: number; ms: number; gap: number; a: Animation | null; waiting: boolean; asleep: boolean };
  // How far off its line (px at 1440 wide), turn (deg), how long it takes, wait before the next.
  const cast: Actor[] = (
    [
      [stripEls[0], -22, -7, 820, 90],
      [stripEls[1], 14, 5, 860, 90],
      [stripEls[2], -12, -4, 820, 90],
      [stripEls[3], 26, 8, 880, 100],
      [index, 44, -6, 940, 0],
    ] as const
  ).map(([el, y, r, ms, gap]) => ({ el, y, r, ms, gap, a: null, waiting: false, asleep: false }));
  const reach = () => clamp(mat.clientWidth / 1440, 0.5, 1);

  /** From just outside the window to its place, straightening as it slows down. */
  function path({ el, y, r }: Actor): Keyframe[] {
    let left = el.offsetLeft;
    for (let p = el.offsetParent as HTMLElement | null; p && p !== mat; p = p.offsetParent as HTMLElement | null) left += p.offsetLeft;
    const x = -(left + el.offsetWidth + 40);
    return [
      { translate: `${x}px ${(y * reach()).toFixed(1)}px`, rotate: `${r}deg` },
      { translate: "0px 0px", rotate: "0deg" },
    ];
  }

  /** The iPad's own small shift; it starts first, so the papers land on it at rest. */
  let slide: Animation | null = null, slideDue = false;
  function setPadOut() {
    slide?.cancel();
    slide = null;
    if (reduce) return;
    slide = ipad.animate([{ translate: `${(56 * reach()).toFixed(1)}px 0px` }, { translate: "0px 0px" }], {
      duration: 900, easing: "cubic-bezier(.22, .8, .3, 1)", fill: "backwards",
    });
    slide.pause();
    slideDue = true;
  }

  /** Papers still waiting start from outside the window at its new size too. */
  function aim() {
    for (const c of cast) if (c.a && c.waiting) (c.a.effect as KeyframeEffect).setKeyframes(path(c));
  }

  function setOut(c: Actor) {
    c.a?.cancel();
    c.a = null;
    if (reduce) return;
    const t = things.get(c.el)!;
    digital(c.el, false);
    c.asleep = true;
    c.waiting = !(t.x || t.y);
    if (!c.waiting) return;
    c.a = c.el.animate(path(c), { duration: c.ms, easing: "cubic-bezier(.22, .8, .3, 1)", fill: "both" });
    c.a.pause();
  }
  let covered = true;
  let nextAt = 0;
  function arrive(shown: number) {
    if (reduce) return;
    const tall = "tall" in mat.dataset, now = performance.now();
    if (shown <= 0) {
      if (covered) return;
      covered = true;
      delete desk.dataset.awake;
      setPadOut();
      cast.forEach(setOut);
      return;
    }
    covered = false;
    if (slideDue && (tall ? ipad.getBoundingClientRect().top < window.innerHeight * 0.75 : shown > height * 0.3)) {
      slideDue = false;
      slide?.play();
    }
    const started: [Actor, number][] = [];
    for (const c of cast) {
      if (!(c.a && c.waiting) && !c.asleep) continue;
      // A mat taller than the window scrolls by, so each paper waits to be seen.
      if (tall) {
        const b = c.el.getBoundingClientRect();
        if (b.top + b.height * 0.4 > window.innerHeight - 70) continue;
      } else if (shown < height * 0.8) continue;
      c.asleep = false;
      const a = c.a;
      if (!a || !c.waiting) {
        started.push([c, 0]);
        continue;
      }
      const at = Math.max(now, nextAt);
      nextAt = at + c.gap;
      c.waiting = false;
      started.push([c, at - now + c.ms]);
      a.effect?.updateTiming({ delay: at - now });
      a.play();
      a.finished.then(() => {
        if (c.a !== a) return;
        a.cancel();
        c.a = null;
      }, () => {});
    }
    // Together when the whole mat is in view; one by one where it scrolls past.
    const end = Math.max(0, ...started.map((s) => s[1]));
    for (const [c, own] of started) digitalIn(c.el, tall ? own + 260 : end + 260 + textEls.indexOf(c.el) * 90);
  }
  // Taking hold of a paper on its way keeps it where the hand caught it.
  for (const c of cast)
    c.el.addEventListener("pointerdown", () => {
      if (!c.a) return;
      const s = getComputedStyle(c.el), [x, y = "0"] = s.translate === "none" ? ["0"] : s.translate.split(" "), t = things.get(c.el)!;
      t.x += parseFloat(x);
      t.y += parseFloat(y);
      t.r += parseFloat(s.rotate) || 0;
      c.el.style.setProperty("--r", t.r.toFixed(2));
      t.place();
      c.waiting = false;
      c.a.cancel();
      c.a = null;
      if (!timers.has(c.el)) digitalIn(c.el, 900);
    }, { capture: true, signal });

  /* ── Scroll and resize ────────────────────────────────────────────────────── */
  const fine = window.matchMedia("(pointer: fine)");
  let caught = false, lastShown = 0;
  function onScroll() {
    const shown = window.innerHeight - page.getBoundingClientRect().bottom;
    // Once a third of the mat shows, the page slides the rest of the way off it.
    if (fine.matches && !("tall" in mat.dataset) && !reduce) {
      if (!caught && shown > lastShown && shown >= height * 0.3 && shown < height - 2) {
        caught = true;
        window.scrollTo({ top: root.scrollHeight, behavior: "smooth" });
      }
      if (shown < height * 0.12) caught = false;
    }
    lastShown = shown;
    arrive(shown);
    // Where the mat itself scrolls up to the logo (a phone), the top bar leaves.
    root.toggleAttribute("data-mat-top", page.getBoundingClientRect().bottom < 56);
    // Filters that scroll up to the logo step out of its way.
    for (const el of document.querySelectorAll<HTMLElement>(".pp-filter .pp-types button, .pp-filter .pp-disc"))
      el.toggleAttribute("data-under", el.getBoundingClientRect().top < 48);
  }
  window.addEventListener("scroll", onScroll, { passive: true, signal });
  // An upward gesture cancels the slide, so the reader is never trapped.
  window.addEventListener("wheel", (e) => {
    if (caught && e.deltaY < 0 && lastShown < height - 2) window.scrollTo({ top: window.scrollY });
  }, { passive: true, signal });

  let w = window.innerWidth, frame = 0, late = 0;
  window.addEventListener("resize", () => {
    const wide = window.innerWidth !== w;
    w = window.innerWidth;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(wide ? () => (relay(), aim()) : room);
    window.clearTimeout(late);
    if (wide) late = window.setTimeout(() => (relay(), aim()), 120);
  }, { signal });

  relay();
  setPadOut();
  cast.forEach(setOut);
  if (reduce) for (const el of textEls) digital(el, true);
  // Text that changes size, as when its font or language arrives, is fitted again.
  const refit = new ResizeObserver(() => {
    relay();
    aim();
    if (reduce) for (const el of textEls) digital(el, inScreen(el, things.get(el)!.x, things.get(el)!.y));
  });
  refit.observe($("p", index));
  for (const el of stripEls) refit.observe($(".pp-tx", el));
  onScroll();

  return () => {
    off.abort();
    refit.disconnect();
    cancelAnimationFrame(frame);
    window.clearTimeout(late);
    for (const el of textEls) {
      unschedule(el);
      delete el.dataset.digital;
    }
    for (const c of cast) c.a?.cancel();
    slide?.cancel();
    turning?.cancel();
    for (const t of things.values()) t.destroy();
    delete desk.dataset.awake;
    root.style.removeProperty("--footer-reveal-h");
    root.removeAttribute("data-mat-top");
  };
}
