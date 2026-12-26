"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { createDotLens } from "./dotLens";

/**
 * The hero's dots, drawn by script so they can part around the cursor. Same grid
 * and same dot as the sheet's CSS ones, which it replaces down to `until`. With
 * touch, reduced motion or no script, the CSS dots simply stay.
 */
export function HeroDots({ until }: { until: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    return createDotLens(ref.current!, document.getElementById(until)!);
  }, [reduce, until]);

  return <canvas ref={ref} className="pp-dots" aria-hidden />;
}
