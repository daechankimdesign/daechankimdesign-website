"use client";

import { useEffect, useState } from "react";
import { keepOldWords, sweepWords } from "./textSweep";
import { useReducedMotion } from "./useReducedMotion";

/**
 * A language switch changes the [locale] part of the address, and Next builds
 * everything under that part again: the nav, the page and the footer. This is how
 * the new page knows it only replaces the same page in another language, so that
 * the reader sees the words change (textSweep.ts) and nothing else.
 *
 * It runs from the click (useLanguageSwitch) until the new page is in
 * (PageFadeProvider, which wraps everything that is rebuilt).
 */
let switching = false;
const kept = new Map<string, unknown>();

/** What the reader is looking at: the nth block of the page, and where it sits. */
type Place = { count: number; index: number; top: number };
let place: Place | null = null;

const BLOCKS = "#content :is(h1, h2, h3, p, li, figure)";

/** The line that holds still: the end of the page while the footer shows, or else the
 *  first block on screen. */
function findPlace(): Place | null {
  const blocks = [...document.querySelectorAll(BLOCKS)];
  const end = document.getElementById("content")?.getBoundingClientRect().bottom;
  if (end !== undefined && end < window.innerHeight) return { count: blocks.length, index: -1, top: end };
  if (!window.scrollY) return null;
  const index = blocks.findIndex((el) => {
    const b = el.getBoundingClientRect();
    return b.height > 0 && b.top >= 0;
  });
  return index < 0 ? null : { count: blocks.length, index, top: blocks[index].getBoundingClientRect().top };
}

/** Texts differ in length, so the same scroll position can be another paragraph. */
function holdPlace({ count, index, top }: Place) {
  const blocks = document.querySelectorAll(BLOCKS);
  const el = index < 0 ? document.getElementById("content") : blocks.length === count ? blocks[index] : null;
  if (!el) return;
  const box = el.getBoundingClientRect();
  const by = (index < 0 ? box.bottom : box.top) - top;
  if (Math.abs(by) >= 1) window.scrollBy({ top: by, behavior: "instant" });
}

export function beginLanguageSwitch() {
  switching = true;
}

/** Called just before the old page goes. */
export function endLanguageSwitch() {
  switching = false;
  place = null;
}

export const isSwitchingLanguage = () => switching;

/** Before the old page is taken down, and once the new one is laid out. */
export function rememberPlace() {
  if (!switching) return;
  place = findPlace();
  keepOldWords();
}
export function restorePlace() {
  if (switching && place) holdPlace(place);
  place = null;
  if (switching) sweepWords();
}

/** True in a component that was built by a language switch. Never changes. */
export function useArrivedBySwitch(): boolean {
  const [arrived] = useState(isSwitchingLanguage);
  return arrived;
}

/**
 * Whether to show an entrance already finished: under reduced motion, or after a
 * language switch. For entrances only. Use useReducedMotion for anything that goes
 * on moving.
 */
export function useSkipEntrance(): boolean {
  const reduce = useReducedMotion();
  return useArrivedBySwitch() || reduce;
}

/** useState whose value a language switch carries over. One user per key. */
export function useKeptState<T>(key: string, initial: T) {
  const state = useState<T>(() => (switching && kept.has(key) ? (kept.get(key) as T) : initial));
  const [value] = state;
  useEffect(() => {
    kept.set(key, value);
  }, [key, value]);
  return state;
}
