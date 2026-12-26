/**
 * Something lying on the mat that can be picked up. Hover: it lifts, turns
 * nearly upright and leans toward the pointer. Drag: it moves with the pointer
 * and swings a little. Release: it is laid down where it is. One spring drives
 * all of it. The outer element holds the place, angle and drag offset; .pp-tilt
 * inside does the lifting, so the hit area stays put.
 */
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

type Spring = { x: number; v: number; to: number };
const spring = (x: number): Spring => ({ x, v: 0, to: x });

const live = new Set<Thing>();
let raf = 0;
let last = 0;
let top = 10;
function tick(now: number) {
  const dt = Math.min(1 / 30, (now - last) / 1000 || 1 / 60);
  last = now;
  for (const t of live) if (!t.step(dt)) live.delete(t);
  raf = live.size ? requestAnimationFrame(tick) : 0;
}
function wake(t: Thing) {
  live.add(t);
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
}

type Options = {
  /** The surface it lies on: at least its middle stays inside. */
  area: HTMLElement;
  scale: number;
  reduce: boolean;
  signal: AbortSignal;
  /** Limits a drag position. */
  hold?: (el: HTMLElement, x: number, y: number) => [number, number];
  /** Where it comes to rest after a drag. */
  snap?: (t: Thing) => void;
  onmove?: () => void;
};

const LEAN = 5;
const STRAIGHTEN = 0.8;

export class Thing {
  /** Resting angle in degrees, and the drag offset in px. */
  r: number;
  x = 0;
  y = 0;
  /** A size set by hand, in half cells of the mat (text blocks only). */
  w?: number;
  h?: number;
  /** Lies flat on a screen: no lift and no lean. */
  flat = false;
  held = false;
  drag = false;
  private dragged = false;
  private down: { id: number; x: number; y: number; ox: number; oy: number } | null = null;
  private tilt: HTMLElement;
  private p = { rx: spring(0), ry: spring(0), rz: spring(0), s: spring(1) };

  constructor(public el: HTMLElement, private o: Options) {
    this.tilt = el.querySelector<HTMLElement>(".pp-tilt")!;
    this.r = parseFloat(el.style.getPropertyValue("--r")) || 0;
    const on = <K extends keyof HTMLElementEventMap>(k: K, fn: (e: HTMLElementEventMap[K]) => void, capture = false) =>
      el.addEventListener(k, fn, { signal: o.signal, capture });
    on("dragstart", (e) => e.preventDefault());
    on("pointerenter", (e) => {
      if (e.pointerType === "mouse" && !this.drag) this.lift(e);
    });
    on("pointermove", (e) => this.move(e));
    on("pointerleave", () => {
      if (!this.drag) this.lay();
    });
    on("pointerdown", (e) => {
      if (e.button) return;
      this.down = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: this.x, oy: this.y };
      this.dragged = false;
    });
    const up = (e: PointerEvent) => {
      if (this.drag) {
        this.drag = false;
        delete el.dataset.drag;
        if (o.snap) o.snap(this);
        else this.r += clamp(this.p.rz.x + this.r * STRAIGHTEN, -5, 5) * 0.35;
        el.style.setProperty("--r", this.r.toFixed(2));
        o.onmove?.();
        if (e.pointerType !== "mouse" || !el.matches(":hover")) this.lay();
        else this.p.rz.to = -this.r * STRAIGHTEN;
      }
      this.down = null;
    };
    on("pointerup", up);
    on("pointercancel", up);
    on("focusin", (e) => {
      if ((e.target as HTMLElement).matches(":focus-visible")) this.lift();
    });
    on("focusout", () => {
      if (!el.matches(":hover")) this.lay();
    });
    // A drag is not a click.
    on("click", (e) => {
      if (!this.dragged) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.dragged = false;
    }, true);
  }

  lift(e?: PointerEvent) {
    if (this.held) return;
    this.held = true;
    this.el.dataset.held = "";
    this.el.style.zIndex = String(++top);
    this.raise(e);
  }
  /** Off the surface, as when it is carried from the screen back onto the mat. */
  raise(e?: PointerEvent) {
    if (this.o.reduce || this.flat) return;
    this.p.s.to = this.o.scale;
    this.p.rz.to = -this.r * STRAIGHTEN;
    if (e) this.lean(e);
    wake(this);
  }
  lay() {
    if (!this.held) return;
    this.held = false;
    delete this.el.dataset.held;
    this.p.rx.to = this.p.ry.to = this.p.rz.to = 0;
    this.p.s.to = 1;
    wake(this);
  }
  /** Flat at once, with no tilt left to settle. */
  settle() {
    for (const s of Object.values(this.p)) {
      s.to = s.x = s === this.p.s ? 1 : 0;
      s.v = 0;
    }
    this.tilt.style.transform = "";
  }
  place() {
    this.el.style.setProperty("--x", `${this.x.toFixed(1)}px`);
    this.el.style.setProperty("--y", `${this.y.toFixed(1)}px`);
    this.o.onmove?.();
  }
  limits() {
    const { area } = this.o, el = this.el, w = el.offsetWidth / 2, h = el.offsetHeight / 2;
    let l = 0, t = 0;
    for (let n: HTMLElement | null = el; n && n !== area; n = n.offsetParent as HTMLElement | null) {
      l += n.offsetLeft;
      t += n.offsetTop;
    }
    return [-l - w + 24, area.clientWidth - l - w - 24, -t - h + 24, area.clientHeight - t - h - 24];
  }
  destroy() {
    live.delete(this);
    this.settle();
    delete this.el.dataset.held;
    delete this.el.dataset.drag;
    for (const k of ["--x", "--y", "z-index"]) this.el.style.removeProperty(k);
  }

  private lean(e: PointerEvent) {
    const b = this.el.getBoundingClientRect(), a = (-this.r * Math.PI) / 180;
    const x = e.clientX - (b.left + b.width / 2), y = e.clientY - (b.top + b.height / 2);
    this.p.rx.to = clamp(-(x * Math.sin(a) + y * Math.cos(a)) / (this.el.offsetHeight / 2), -1, 1) * LEAN;
    this.p.ry.to = clamp((x * Math.cos(a) - y * Math.sin(a)) / (this.el.offsetWidth / 2), -1, 1) * LEAN;
  }
  private move(e: PointerEvent) {
    const still = this.o.reduce || this.flat;
    if (this.down && e.pointerId === this.down.id) {
      const mx = e.clientX - this.down.x, my = e.clientY - this.down.y;
      if (!this.drag && Math.hypot(mx, my) > 5) {
        this.drag = this.dragged = true;
        this.el.setPointerCapture(e.pointerId);
        this.el.dataset.drag = "";
        this.lift(e);
        this.p.rx.to = this.p.ry.to = 0;
      }
      if (this.drag) {
        const L = this.limits();
        let nx = clamp(this.down.ox + mx, L[0], L[1]), ny = clamp(this.down.oy + my, L[2], L[3]);
        if (this.o.hold) [nx, ny] = this.o.hold(this.el, nx, ny);
        if (!this.flat) this.p.rz.v += clamp(nx - this.x, -30, 30) * 2.2;
        this.x = nx;
        this.y = ny;
        this.place();
        if (!still) wake(this);
        return;
      }
    }
    if (this.held && !this.drag && e.pointerType === "mouse" && !still) {
      this.lean(e);
      wake(this);
    }
  }
  step(dt: number) {
    const { rx, ry, rz, s: size } = this.p, all = [rx, ry, rz, size];
    let moving = false;
    for (let i = 0; i < 4; i++)
      for (const s of all) {
        s.v += ((-230 * (s.x - s.to) - 24 * s.v) / 1.15) * (dt / 4);
        s.x += (s.v * dt) / 4;
      }
    for (const s of all) if (Math.abs(s.x - s.to) > 0.002 || Math.abs(s.v) > 0.01) moving = true;
    if (!moving && !this.held) {
      this.settle();
      return false;
    }
    this.tilt.style.transform = `perspective(900px) rotate(${rz.x.toFixed(3)}deg) rotateX(${rx.x.toFixed(2)}deg) rotateY(${ry.x.toFixed(2)}deg) scale(${size.x.toFixed(4)})`;
    return moving;
  }
}
