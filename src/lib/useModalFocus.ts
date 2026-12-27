"use client";

import { useEffect, type RefObject } from "react";

/**
 * Keeps the keyboard and screen readers inside a dialog that is a direct child of
 * <body>. While `active`, everything beside it is inert. Afterwards focus goes back
 * to what had it before.
 *
 * Call it before any effect that moves focus into the dialog, or it remembers the
 * dialog instead of the button that opened it.
 */
export function useModalFocus(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const dialog = ref.current;
    if (!active || !dialog) return;
    const opener = document.activeElement;
    // Only what this makes inert is released again.
    const others = [...document.body.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el !== dialog && !el.inert,
    );
    for (const el of others) el.inert = true;
    return () => {
      for (const el of others) el.inert = false;
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [ref, active]);
}
