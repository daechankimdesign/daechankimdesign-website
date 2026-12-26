"use client";

import { Fragment, type ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";

/**
 * Pages laid on paper (home, About, every project page) lie on the cutting mat;
 * the rest keep the shared dark footer. Keyed by path, so the mat measures itself
 * against each new page.
 */
export function FooterSwitch({ mat, children }: { mat: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const onPaper = pathname === "/" || pathname === "/about" || pathname.startsWith("/project/");
  return onPaper ? <Fragment key={pathname}>{mat}</Fragment> : children;
}
