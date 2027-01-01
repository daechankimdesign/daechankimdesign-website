"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CardTape } from "@/components/paper/CardTape";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { LABEL } from "./diagrams/styles";

type Line = { label: string; text: string };

const RAD = Math.PI / 180;
const clamp = (t: number) => Math.min(1, Math.max(0, t));
// Opening starts fast: the first quarter turn happens out of sight.
const easeOut = (t: number) => 1 - (1 - t) ** 2.4;
const easeIn = (t: number) => t * t * (3 - 2 * t);
// How far the folds stick out behind the closed card, in px: the first on the
// left, the next on the right. Phones have only the page margin to show it in.
const EXPOSED = [-15, 9];
const EXPOSED_NARROW = [-6, 6];

const div = (className: string, ...children: Node[]) => {
  const el = document.createElement("div");
  el.className = className;
  el.append(...children);
  return el;
};

/** The folds, hinged one on the next, each printed with its part of the card. */
function buildFlaps(host: HTMLElement, content: HTMLElement, height: number, crease: number) {
  // No fold may be longer than the part of the card it hides behind.
  const count = Math.max(1, Math.ceil((height - crease) / crease));
  const size = (height - crease) / count;
  const flaps: HTMLElement[] = [];
  for (let i = 0; i < count; i++) {
    const copy = content.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("[id], [aria-controls]").forEach((el) => {
      el.removeAttribute("id");
      el.removeAttribute("aria-controls");
    });
    const print = div("pg-paper", copy);
    print.style.height = `${height}px`;
    print.style.top = `${-(crease + size * i)}px`;
    const flap = div("pg-flap", div("pg-front", print), div("pg-back"));
    flap.style.height = `${size}px`;
    flap.style.top = `${i ? size : 0}px`;
    flaps[i - 1]?.append(flap);
    flaps.push(flap);
  }
  host.replaceChildren(flaps[0]);
  return { flaps, size };
}

/**
 * A case study's summary on a taped index card that has been folded. The part
 * with the facts (problem, AI decision, result, role) is turned behind the card,
 * so closed it shows one sentence and "Read more". Opening swings that part out
 * at the crease, one fold after the other. Reduced motion opens it at once.
 *
 * The real text is in `.pg-face` at all times. The folds are copies for the eye,
 * hidden once the card lies open. Each frame is set from one number: 0 folded,
 * 1 open. Until it is measured, CSS keeps the card closed (`data-ready`).
 */
export function Brief({ summary, items = [] }: { summary: string; items?: Line[] }) {
  const t = useTranslations("Story");
  const locale = useLocale(); // the folds are copies, so other words need new ones
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const folds = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const position = useRef(0);
  const draw = useRef<(k: number) => void>(() => {});

  // Measure, build the folds, and redraw whenever the content changes size.
  useLayoutEffect(() => {
    const [card, sheet, back, front, body, top] = [root, shadow, folds, face, content, head].map((r) => r.current!);
    if (!items.length) return;
    card.dataset.ready = "";
    let [height, crease] = [0, 0];

    const measure = () => {
      const h = body.offsetHeight;
      const c = top.offsetTop + top.offsetHeight + 12;
      if (h === height && c === crease) return;
      [height, crease] = [h, c];
      const { flaps, size } = buildFlaps(back, body, h, c);
      back.style.top = `${c}px`;
      const out = card.clientWidth < 600 ? EXPOSED_NARROW : EXPOSED;
      const lag = flaps.length > 1 ? 0.45 / (flaps.length - 1) : 0;

      draw.current = (k) => {
        position.current = k;
        const flat = k === 1;
        let [turned, y, low] = [0, c, c];
        flaps.forEach((flap, i) => {
          // Each fold starts once the one before it is past upright.
          const left = 1 - clamp((k - i * lag) / (1 - lag * (flaps.length - 1)));
          turned += 179 * left;
          y += size * Math.cos(turned * RAD);
          low = Math.max(low, y);
          const skew = (Math.atan((out[i] ?? 0) / size) / RAD) * left;
          const shade = Math.max(Math.abs(Math.sin(turned * RAD)), i ? left : 0);
          flap.style.transform = `rotateX(${-179 * left}deg) skewX(${skew}deg)`;
          flap.style.setProperty("--shade", (0.16 * shade).toFixed(3));
          if (!i) front.style.setProperty("--bent", left.toFixed(3));
        });
        back.style.display = flat ? "none" : "";
        front.style.height = `${flat ? h : c}px`;
        card.style.height = sheet.style.height = `${flat ? h : low}px`;
      };
      draw.current(position.current);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    return () => observer.disconnect();
  }, [items.length, locale]);

  useEffect(() => {
    const from = position.current;
    const to = open ? 1 : 0;
    if (from === to) return;
    if (reduce) return draw.current(to);
    const count = folds.current!.querySelectorAll(".pg-flap").length;
    const ms = (360 + 160 * count) * Math.max(0.4, Math.abs(to - from));
    let start = 0;
    let frame = requestAnimationFrame(function step(now) {
      start ||= now;
      const p = clamp((now - start) / ms);
      draw.current(p === 1 ? to : from + (to - from) * (open ? easeOut(p) : easeIn(p)));
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [open, reduce]);

  return (
    <div ref={root} className="pg-card my-8" data-brief="" data-open={open}>
      <div ref={shadow} className="pg-shadow" />
      <div ref={folds} className="pg-flaps" aria-hidden inert />
      <div ref={face} className="pg-face pg-paper">
        <div ref={content} className="pg-inner">
          <div ref={head}>
            <p className={LABEL}>{t("summary")}</p>
            <p className="text-body text-fg">{summary}</p>
            {items.length ? (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={id}
                onClick={() => setOpen(!open)}
                className="text-note font-medium"
              >
                {t(open ? "showLess" : "readMore")}
                <svg
                  aria-hidden
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M2.5 4.5 6 8l3.5-3.5" />
                </svg>
              </button>
            ) : null}
          </div>
          {items.length ? (
            <dl id={id} inert={!open} className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-8">
              {items.map((it) => (
                <div key={it.label}>
                  <dt className={LABEL}>{it.label}</dt>
                  <dd className="text-note text-fg">{it.text}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      </div>
      <CardTape />
    </div>
  );
}
