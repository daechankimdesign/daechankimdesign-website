"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { markTabUnlocked } from "@/lib/unlockedTab";

/**
 * Around a protected article that has just been sent. The password field that had
 * the keyboard is gone, so focus moves here, and Tab goes on into the article.
 */
export function UnlockedArticle({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    markTabUnlocked();
    if (document.activeElement === document.body) {
      ref.current?.focus({ preventScroll: true });
    }
  }, []);
  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      {children}
    </div>
  );
}
