import type { ReactNode } from "react";
import { PaperSurfaces } from "./PaperSurfaces";
import "./paper.css";
import "./pages.css";

/** The <main> of a page laid on the site's dot-grid paper (About, project pages). */
export function PaperPage({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div className="pp-sheet pg-sheet">
      <PaperSurfaces />
      <main className={`pg container-page ${className}`}>{children}</main>
    </div>
  );
}
