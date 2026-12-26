"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

const subscribe = (onChange: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", onChange);
  return () => m.removeEventListener("change", onChange);
};
const get = () => window.matchMedia(QUERY).matches;
const getServer = () => false;

/**
 * Whether the visitor asked for reduced motion. Use this, NOT framer-motion's hook
 * of the same name: framer reads the setting on the very first client render, which
 * the server cannot know, so any markup that depends on it fails to hydrate.
 *
 * This one is false on the server and while hydrating, then switches right after.
 * A component mounted later gets the real value on its first render.
 *
 * So an element on the page at load can go from false to true. Swapping it for a
 * plain element is safe. But framer reads `initial` only at mount and will not stop
 * an entrance already under way, so a motion element that stays mounted needs
 * `key={motionKey(reduce)}`, or it can keep moving or stay at opacity 0.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, get, getServer);
}

/** Remounts a motion element when the setting switches. See useReducedMotion. */
export const motionKey = (reduce: boolean) => (reduce ? "still" : "moving");
