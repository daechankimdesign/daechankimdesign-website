"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";
import type { ResumeLang } from "@/lib/links";

/* ============================================================================
   One resume, rendered NATIVELY into the DOM by react-pdf (pdf.js): a <canvas>
   plus a text layer and an annotation layer per page, instead of an <iframe>.
   That removes the browser PDF viewer's own chrome and dark backdrop, so the
   pages sit on the sheet as plain paper (see ResumeModal).

   The bytes come from /api/resume, SAME-ORIGIN deliberately: pdf.js fetches
   them, and the Storage endpoint sends no access-control-allow-origin on the
   GET (see src/app/api/resume/route.ts).

   This file is loaded via next/dynamic from ResumeModal, so pdf.js (the bulk of
   the weight) is fetched on first open and never on first paint.
   ============================================================================ */

// Must be set in the same module that uses <Document> / <Page>. `new URL(...,
// import.meta.url)` is the bundler-resolved form — Turbopack rewrites it to the
// emitted worker asset, so no next.config entry and no public/ copy (which the
// App Hosting deploy would not serve anyway — see docs/MEDIA-PIPELINE.md).
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

// Page shape per file (points), so placeholders hold the exact height and
// nothing jumps when a page lands: US Letter in English, A4 in Korean.
const PAPER: Record<ResumeLang, { w: number; h: number }> = {
  en: { w: 612, h: 792 },
  ko: { w: 596, h: 842 },
};

// The portrait on page 1 of the Korean resume, as shares of the page. Dark mode
// inverts the page canvas (resume-sheet.css), which would turn a photo into a
// negative, so this region is copied out and laid back on top as it was.
const PORTRAIT = { x: 0.773, y: 0.25, w: 0.145, h: 0.131 };

function ResumePage({ lang, n, width }: { lang: ResumeLang; n: number; width: number }) {
  const page = useRef<HTMLCanvasElement>(null);
  const portrait = useRef<HTMLCanvasElement>(null);
  const hasPortrait = lang === "ko" && n === 1;

  const copyPortrait = () => {
    const from = page.current;
    const to = portrait.current;
    if (!from || !to) return;
    const w = Math.round(from.width * PORTRAIT.w);
    const h = Math.round(from.height * PORTRAIT.h);
    to.width = w;
    to.height = h;
    to.getContext("2d")?.drawImage(
      from,
      Math.round(from.width * PORTRAIT.x),
      Math.round(from.height * PORTRAIT.y),
      w,
      h,
      0,
      0,
      w,
      h,
    );
  };

  return (
    <Page
      pageNumber={n}
      width={width}
      canvasRef={page}
      loading={<Placeholder lang={lang} />}
      onRenderSuccess={hasPortrait ? copyPortrait : undefined}
      className="rs-page"
    >
      {hasPortrait ? (
        <canvas
          ref={portrait}
          aria-hidden
          className="rs-portrait"
          style={{
            left: `${PORTRAIT.x * 100}%`,
            top: `${PORTRAIT.y * 100}%`,
            width: `${PORTRAIT.w * 100}%`,
            height: `${PORTRAIT.h * 100}%`,
          }}
        />
      ) : null}
    </Page>
  );
}

function Placeholder({ lang, label }: { lang: ResumeLang; label?: string }) {
  const { w, h } = PAPER[lang];
  return (
    <div
      className="flex w-full items-center justify-center"
      style={{ aspectRatio: `${w} / ${h}` }}
    >
      {label ? <span className="text-note text-fg-subtle">{label}</span> : null}
    </div>
  );
}

/** `allPages` false renders only the first page, which is all the peek shows. */
export default function ResumeDocument({ lang, allPages }: { lang: ResumeLang; allPages: boolean }) {
  const t = useTranslations("Resume");
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [pages, setPages] = useState(1);
  // <Page> needs a pixel width. Measured from the column so the page always
  // fills it exactly, and re-measured on resize (react-pdf cancels and re-runs
  // the render for us).
  const [width, setWidth] = useState(0);

  // Measured in a CALLBACK REF, not an effect, so the width is known the moment
  // the node attaches. ResizeObserver delivery is tied to the browser's
  // rendering steps, which a backgrounded tab never gets. clientWidth and
  // contentRect both ignore the sheet's tilt.
  const attach = useCallback((node: HTMLDivElement | null) => {
    wrapRef.current = node;
    if (node) setWidth(node.clientWidth);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={attach} className="w-full">
      <Document
        file={`/api/resume?lang=${lang}`}
        loading={<Placeholder lang={lang} />}
        error={<Placeholder lang={lang} label={t("error")} />}
        onLoadSuccess={({ numPages }) => setPages(numPages)}
      >
        {width > 0
          ? Array.from({ length: allPages ? pages : 1 }, (_, i) => (
              <ResumePage key={i} lang={lang} n={i + 1} width={width} />
            ))
          : null}
      </Document>
    </div>
  );
}
