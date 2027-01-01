"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isSwitchingLanguage } from "@/lib/languageSwitch";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { useRouter } from "@/i18n/navigation";
import type { CardLabels, LanyardAPI } from "./lanyard";

// A language switch takes the hero down and builds it again. The card is taken off
// the old one, still running, and hung in front of the new one before anything is
// drawn, so it never stops or loads twice.
type HangingCard = { canvas: HTMLCanvasElement; api: LanyardAPI; reduce: boolean };
let handedOver: HangingCard | null = null;

function handOver(card: HangingCard) {
  handedOver = card;
  // Nobody took it: the switch ended on a page without a hero.
  setTimeout(() => {
    if (handedOver !== card) return;
    handedOver = null;
    card.api.destroy();
  }, 1000);
}

function takeOver(reduce: boolean) {
  if (handedOver?.reduce !== reduce) return null;
  const card = handedOver;
  handedOver = null;
  return card;
}

/**
 * The hero's 3D ID card on a lanyard. Renders only a canvas that spans the hero
 * section (its nearest positioned ancestor); the scene itself (lanyard.ts, and
 * three.js with it) is a dynamic import, fetched after the hero has painted, so
 * the hero's text and wall never wait for it. It drops in when `dropped` turns
 * true (the hero's sub-text beat) and is held back above the page when it turns
 * false again (the hero replays on re-entry).
 *
 * Framed off `wall` (HeroWall's element). A click flicks it, then goes to
 * About. Without WebGL a flat card stands in, where the 3D one would hang.
 */
export function HeroIdCard({
  wall,
  dropped,
  photo,
  labels,
}: {
  wall: HTMLDivElement | null;
  dropped: boolean;
  /** Same-origin card photo, 1x and 2x (WebGL must be able to read it). */
  photo: { sq320: string; sq480: string };
  labels: CardLabels;
}) {
  const reduce = useReducedMotion();
  const router = useRouter();
  const slotRef = useRef<HTMLDivElement>(null);
  const api = useRef<LanyardAPI | null>(null);
  const droppedRef = useRef(dropped);
  const routerRef = useRef(router);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  useEffect(() => {
    droppedRef.current = dropped;
    if (dropped) api.current?.release();
    else api.current?.reset();
  }, [dropped]);

  // A layout effect, so a card handed over is back before the page is drawn.
  useLayoutEffect(() => {
    const slot = slotRef.current;
    if (!slot || !wall) return;
    const onActivate = () => routerRef.current.push("/about");
    const old = takeOver(reduce);
    // A new canvas each time otherwise: two renderers sharing one corrupt each
    // other's drawing.
    const canvas = old?.canvas ?? document.createElement("canvas");
    canvas.className = "hw-card-canvas";
    slot.append(canvas);
    let alive = true;
    let instance: LanyardAPI | null = null;
    const leave = () => {
      alive = false;
      api.current = null;
      if (instance && isSwitchingLanguage()) handOver({ canvas, api: instance, reduce });
      else instance?.destroy();
      canvas.remove();
    };
    if (old) {
      instance = api.current = old.api;
      instance.moveTo({ wall, labels, onActivate });
      if (droppedRef.current) instance.release();
      return leave;
    }
    // The printed text uses the site's own Noto Sans (next/font's family name).
    const family =
      getComputedStyle(document.documentElement).getPropertyValue("--font-noto-sans").trim() || "system-ui, sans-serif";
    // The card's photo is ~36% of the card's width: 320px covers 1x screens,
    // 480px covers 2x and up.
    const src = (window.devicePixelRatio || 1) > 1.5 ? photo.sq480 : photo.sq320;
    import("./lanyard")
      .then(({ createLanyard }) =>
        // Already replaced (setting switched, or React ran the effect twice).
        alive
          ? createLanyard({
              canvas,
              wall,
              reduce,
              photo: src,
              labels,
              family,
              onActivate,
            })
          : null,
      )
      .then((created) => {
        if (!created) return;
        if (!alive) {
          created.destroy();
          return;
        }
        instance = created;
        api.current = created;
        if (droppedRef.current) created.release();
      })
      .catch((err) => {
        console.warn("ID card: WebGL unavailable, showing the flat card.", err);
        if (!alive) return;
        canvas.hidden = true;
        setFailed(true);
      });
    return leave;
    // labels/photo are static per page; rebuilding the scene for them is not wanted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wall, reduce]);

  return (
    <>
      {/* The canvas goes in here (by hand, since it can outlive this component). */}
      <div ref={slotRef} className="contents" aria-hidden />
      {failed && wall
        ? createPortal(
            <div className="hw-card-fallback" aria-hidden>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.sq320} alt="" />
              <b>{labels.name}</b>
              <span>{labels.role}</span>
            </div>,
            wall,
          )
        : null}
    </>
  );
}
