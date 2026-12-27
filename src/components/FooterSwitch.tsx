"use client";

import { Fragment, type ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";

const FLAT_PAGES = ["/project", "/blog", "/styleguide", "/demo/translation"];

/**
 * The site's pages are paper lying on the cutting mat, the 404 page included, so an
 * unknown address gets the mat too. The few flat pages keep the shared dark footer.
 * Keyed by path, so the mat measures itself against each new page.
 */
export function FooterSwitch({ mat, children }: { mat: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  return FLAT_PAGES.includes(pathname) ? children : <Fragment key={pathname}>{mat}</Fragment>;
}
