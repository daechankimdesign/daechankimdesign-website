"use client";

import { useTranslations } from "next-intl";
import { LinkButton } from "@/components/LinkButton";
import { PaperSurfaces } from "@/components/paper/PaperSurfaces";
import "@/components/paper/paper.css";

/** The 404 page: the same sheet of paper as home. Not PaperPage, because Next sends
    this file's styles with every page and pages.css would go along. */
export default function NotFoundPage() {
  const t = useTranslations("NotFound");
  return (
    <div className="pp-sheet">
      <PaperSurfaces />
      <main className="container-page min-h-svh pt-32 pb-24">
        <h1 className="text-h1">{t("title")}</h1>
        <p className="text-body text-fg-muted mt-4 mb-6">{t("body")}</p>
        <LinkButton href="/project" arrow="right">
          {t("link")}
        </LinkButton>
      </main>
    </div>
  );
}
