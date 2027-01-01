"use client";

import "./paper.css";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { useTranslations } from "next-intl";
import { ArrowRight } from "iconoir-react";
import { Link } from "@/i18n/navigation";
import { EnvelopeArt, ResumeArt } from "../hero/art";
import { AnalyticsStatus } from "../consent/AnalyticsStatus";
import { LiveClock } from "../LiveClock";
import { PORTRAIT_SRC, useLoveLetter } from "../LoveLetter";
import { useResume } from "../ResumeModal";
import { createMat } from "./mat";
import { SocialStickers } from "./SocialStickers";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

// The die-cut portrait, on Storage under media/home/hero/ and served through the
// same-origin route, as the hero's photos are (see [locale]/page.tsx).
const heroMedia = (file: string) => `/api/hero-media/${file}`;
const STICKER_SRC = heroMedia("portrait-sticker.webp");

const turn = (r: number) => ({ "--r": r }) as CSSProperties;

/** The selection box a text block gets on the iPad: outline, corner handles, size. */
const Selection = () => (
  <span className="pp-sel" aria-hidden>
    <i />
    <i />
    <i />
    <i />
    <b />
  </span>
);

/**
 * The home page's footer: a green cutting mat the page slides off. The footer copy
 * lies on it as paper strips and an index card, on an iPad, and turns into
 * selected text boxes once it has landed. The letter, the resume, the portrait and
 * the LinkedIn and GitHub stickers lie beside it. Everything can be picked up. All motion and layout is in mat.ts.
 */
export function MatFooter({ lastUpdated }: { lastUpdated: string }) {
  const t = useTranslations("Footer");
  const tNav = useTranslations("Nav");
  const tLetter = useTranslations("Letter");
  const tResume = useTranslations("Resume");
  const tHero = useTranslations("Hero");
  const letter = useLoveLetter();
  const resume = useResume();
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const sticker = useRef<HTMLImageElement>(null);
  // The plain portrait stands in if the sticker cannot be loaded.
  const [cut, setCut] = useState(true);

  // Layout effect: its cleanup has to run before the next page's footer measures.
  useIsoLayoutEffect(() => (ref.current ? createMat(ref.current, { reduce }) : undefined), [reduce]);
  // An image that failed before hydration never fires onError.
  useEffect(() => {
    const img = sticker.current;
    if (img?.complete && !img.naturalWidth) setCut(false);
  }, []);

  return (
    <footer ref={ref} className="pp-mat">
      <div className="pp-mat-face" />
      <svg className="pp-print-lines" aria-hidden />
      <div className="pp-mat-sun" />
      <div className="pp-desk container-page">
        <div className="pp-ipad" aria-hidden>
          <span className="pp-cam" />
          <div className="pp-screen" />
        </div>
        <h2 className="pp-strips text-h1">
          {([1, 2, 3, 4] as const).map((n) => (
            <span key={n} className="pp-thing pp-strip" data-tone={n === 4 ? "yellow" : undefined} style={turn(0)}>
              <span className="pp-tilt">
                <span className="pp-face">
                  <span className="pp-paper" />
                  <span className="pp-tx">{t(`line${n}`)}</span>
                  <Selection />
                </span>
              </span>
            </span>
          ))}
        </h2>
        <div className="pp-thing pp-inline pp-index" style={turn(0)}>
          <div className="pp-tilt">
            <div className="pp-face">
              <span className="pp-paper" />
              <p>{t("lede")}</p>
              <div className="pp-go">
                <Link href="/about" className="pp-link">
                  <span>{tNav("about")}</span>
                  <ArrowRight aria-hidden />
                </Link>
                <button type="button" className="pp-link" onClick={() => letter?.open()}>
                  <span>{tLetter("cta")}</span>
                  <ArrowRight aria-hidden />
                </button>
              </div>
              <Selection />
            </div>
          </div>
        </div>
        <div className="pp-pile">
          <button type="button" className="pp-thing pp-loose pp-letter" style={turn(-9)} aria-label={tLetter("open")} onClick={() => letter?.open()}>
            <span className="pp-tilt">
              <span className="pp-art">
                <EnvelopeArt />
              </span>
              <span className="pp-tag" aria-hidden>
                {t("letterTag")}
              </span>
            </span>
          </button>
          <button type="button" className="pp-thing pp-loose pp-resume" style={turn(7)} aria-label={tHero("openResume")} onClick={() => resume?.open("footer")}>
            <span className="pp-tilt">
              <span className="pp-art">
                <ResumeArt name="Daechan Kim" role="Product Designer" />
              </span>
              <span className="pp-tag" aria-hidden>
                {tResume("label")}
              </span>
            </span>
          </button>
          <Link href="/about" className="pp-thing pp-loose pp-sticker" style={turn(4)} aria-label={tNav("about")}>
            <span className="pp-tilt">
              {/* eslint-disable-next-line @next/next/no-img-element -- App Hosting serves no optimizer */}
              <img ref={sticker} src={cut ? STICKER_SRC : PORTRAIT_SRC} alt="" width={cut ? 560 : 520} height={cut ? 535 : 560} decoding="async" draggable={false} onError={() => setCut(false)} />
              <span className="pp-tag" aria-hidden>
                {tNav("about")}
              </span>
            </span>
          </Link>
          <SocialStickers />
        </div>
      </div>
      <p className="pp-legend text-note container-page">
        <LiveClock />
        {t("lastUpdated", { date: lastUpdated })}
        <AnalyticsStatus />
      </p>
    </footer>
  );
}
