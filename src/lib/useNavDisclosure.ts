"use client";

import { useEffect, useRef, type FocusEvent, type KeyboardEvent, type PointerEvent } from "react";

// Same debounce pair as UniversalNav's hover-expand, so every control in the pill
// shares one hover temperament.
const HOVER_ENTER_DELAY = 60;
const HOVER_LEAVE_DELAY = 220;

/**
 * Open/close behaviour shared by the pill's inline controls (LanguageToggle and
 * ThemeToggle). At rest a control shows its current option; it opens to all of
 * them on hover, keyboard focus, or a tap. `open` is owned by NavPill, so only
 * one control is open at a time.
 *
 * Hover and focus BOTH hold a control open, so each close path checks the other
 * input first. Touch has no hover, so the first tap opens and the second picks:
 * `press` compares against the state at pointerdown, because the focus that
 * follows a tap has already opened the control by the time the click arrives.
 *
 * `hover: false` leaves opening to press and focus. The phone pill needs it:
 * opening a control there narrows the pill, which slides the other control under
 * a mouse that has not moved, and that would count as hovering it.
 */
export function useNavDisclosure(
  open: boolean,
  onOpenChange: (open: boolean) => void,
  hover = true,
) {
  const groupRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerInside = useRef(false);
  const focusInside = useRef(false);
  const openAtPress = useRef<boolean | null>(null);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const schedule = (next: boolean, delay: number) => {
    clearTimer();
    timer.current = setTimeout(() => {
      if (!next && (pointerInside.current || focusInside.current)) return;
      onOpenChange(next);
    }, delay);
  };

  useEffect(() => clearTimer, []);

  // A tap elsewhere closes it (touch browsers may never focus the button, so
  // there is no blur to rely on).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: globalThis.PointerEvent) => {
      if (!groupRef.current?.contains(e.target as Node)) onOpenChange(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, onOpenChange]);

  /** Runs an option's click: opens a closed control, or picks and closes. */
  const press = (pick: () => void) => {
    const wasOpen = openAtPress.current ?? open;
    openAtPress.current = null;
    clearTimer();
    onOpenChange(!wasOpen);
    if (wasOpen) pick();
  };

  const groupProps = {
    ref: groupRef,
    onPointerEnter: (e: PointerEvent) => {
      if (!hover || e.pointerType === "touch") return;
      pointerInside.current = true;
      schedule(true, HOVER_ENTER_DELAY);
    },
    onPointerLeave: (e: PointerEvent) => {
      if (!hover || e.pointerType === "touch") return;
      pointerInside.current = false;
      schedule(false, HOVER_LEAVE_DELAY);
    },
    onPointerDown: () => {
      openAtPress.current = open;
    },
    onFocus: () => {
      focusInside.current = true;
      clearTimer();
      onOpenChange(true);
    },
    onBlur: (e: FocusEvent<HTMLDivElement>) => {
      if (e.currentTarget.contains(e.relatedTarget)) return;
      focusInside.current = false;
      if (!pointerInside.current) onOpenChange(false);
    },
    onKeyDown: (e: KeyboardEvent) => {
      // A key press is never a leftover pointer press.
      openAtPress.current = null;
      if (e.key === "Escape") onOpenChange(false);
    },
  };

  return { groupProps, press };
}
