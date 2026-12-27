"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "@/lib/useReducedMotion";

/** Scroll speeds in px per second: below the first nothing moves, at the second the
 *  note is as high as it goes. Reading speed stays under the first. */
const CALM = 700;
const GALE = 4500;
/** Seconds to rise, for the air to go, and to come down. */
const RISE = 0.09;
const AIR = 0.08;
const FALL = 0.22;

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const STEPS = 12;

/** The paper's outline in percent: straight where it is stuck, with the bottom
 *  corners curling up. The right one always curls more. */
function outline(left: number, right: number) {
  const points = ["0% 0%", "100% 0%"];
  const at = (x: number, y: number) => points.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
  const rise = (x: number) => left * (1 - x) ** 3 + right * x ** 3;
  // Each side bows in a little on its way down to the corner.
  for (let i = 1; i < STEPS; i++) {
    const t = i / STEPS;
    at(100 - right * 0.22 * t ** 4, 45 + (55 - right) * t);
  }
  for (let i = STEPS; i >= 0; i--) {
    const x = i / STEPS;
    at(left * 0.22 + (100 - (left + right) * 0.22) * x, 100 - rise(x));
  }
  for (let i = STEPS - 1; i > 0; i--) {
    const t = i / STEPS;
    at(left * 0.22 * t ** 4, 45 + (55 - left) * t);
  }
  return `polygon(${points.join(",")})`;
}

/** Everything drawn from one number: 0 at rest, 1 blown up. `sway` is -1 to 1. */
function pose(lift: number, sway: number) {
  // Squared, so the flutter is gone well before the paper is down.
  const s = 0.5 * sway * lift ** 2;
  return {
    "--lift": lift.toFixed(3),
    "--shape": outline(1 + 3 * lift + 1.5 * s, 3.5 + 4 * lift - 1.5 * s),
    // Flat at rest, so the words stay sharp.
    "--tilt": lift
      ? `perspective(1400px) rotateX(${(14 * lift + 2 * s).toFixed(2)}deg) rotateY(${(-2.5 * s).toFixed(2)}deg)`
      : "none",
  } as CSSProperties;
}

/**
 * A sheet of paper stuck along its top edge. Its free end lifts slightly off the
 * page. Fast scrolling blows it up a little, and it settles within about a second. Reduced motion keeps
 * the slight lift and nothing moves. Drawn by `.pg-stuck` in paper/pages.css.
 */
export function StuckPaper({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = root.current!;
    if (reduce) return;
    let [frame, last, y, speed, air, lift, time] = [0, 0, 0, 0, 0, 0, 0];

    const draw = () => {
      const sway = Math.sin(time * 9) * 0.7 + Math.sin(time * 5.3) * 0.3;
      for (const [k, v] of Object.entries(pose(lift, sway))) el.style.setProperty(k, String(v));
    };
    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;
      const toward = (seconds: number) => 1 - Math.exp(-dt / seconds);
      // Capped, so a jump to another part of the page is a puff, not a gale.
      const moved = Math.min(GALE * 1.5, Math.abs(window.scrollY - y) / dt);
      y = window.scrollY;
      speed += (moved - speed) * toward(0.06);
      const wind = clamp((speed - CALM) / (GALE - CALM));
      air = Math.max(wind, air * (1 - toward(AIR)));
      lift += (air - lift) * toward(air > lift ? RISE : FALL);
      const resting = air < 0.01 && lift < 0.01 && speed < 1;
      if (resting) air = lift = speed = 0;
      draw();
      frame = resting ? 0 : requestAnimationFrame(step);
    };
    const onScroll = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };

    // Listens only while the note is near the screen, from where it was then.
    const near = new IntersectionObserver(
      ([entry]) => {
        window.removeEventListener("scroll", onScroll);
        if (!entry.isIntersecting) return;
        if (!frame) y = window.scrollY;
        window.addEventListener("scroll", onScroll, { passive: true });
      },
      { rootMargin: "60% 0px" },
    );
    near.observe(el);
    return () => {
      near.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      lift = 0;
      draw();
    };
  }, [reduce]);

  return (
    <div ref={root} className="pg-stuck" style={pose(0, 0)}>
      <div aria-hidden className="pg-stuck-shadow" />
      <div className="pg-stuck-sheet">
        <div aria-hidden className="pg-stuck-paper" />
        {children}
      </div>
    </div>
  );
}
