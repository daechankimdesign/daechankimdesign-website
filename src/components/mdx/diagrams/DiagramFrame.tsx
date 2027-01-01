"use client";

import { useRef, type ReactNode } from "react";
import { useInView } from "framer-motion";
import { useArrivedBySwitch } from "@/lib/languageSwitch";
import { IN_VIEW } from "@/lib/motion";
import "./diagram.css";

/**
 * The shared frame for MDX diagrams, and the `data-shown` switch that starts
 * the CSS build-up (diagram.css) when the diagram scrolls into view.
 *
 * Deliberately plain: no panel and no caption. A diagram is part of the case
 * study's own text, not an exhibit set apart like an image, so it sits
 * straight on the page and must read on its own, with every label inside it.
 */
export function DiagramFrame({ children, className = "my-10" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, IN_VIEW);
  const shown = useArrivedBySwitch() || inView;
  return (
    <div ref={ref} className={`dg ${className}`} data-shown={shown ? "true" : "false"}>
      {children}
    </div>
  );
}
