"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";

/** Shows the home page's own footer on home, and the shared one everywhere else. */
export function FooterSwitch({ home, children }: { home: ReactNode; children: ReactNode }) {
  return usePathname() === "/" ? home : children;
}
