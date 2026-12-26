"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { localeNames, routing } from "@/i18n/routing";
import type { LanguageSwitch } from "@/lib/useLanguageSwitch";
import { useNavDisclosure } from "@/lib/useNavDisclosure";

const spring = { type: "spring", stiffness: 420, damping: 36 } as const;

// A language switch rebuilds the whole layout, nav included, so a keyboard
// reader would lose their place. For a moment after a keyboard selection, a newly
// mounted control takes focus back. A time window rather than a one-shot flag,
// because the pill can mount at the top and then move to the bottom.
const REFOCUS_MS = 3000;
let refocusUntil = 0;

/**
 * Language control inside the UniversalNav pill, beside ThemeToggle and built the
 * same way: the current language's code at rest, all of them on hover, focus, or
 * tap, and hidden (width 0) while the pill is collapsed to dots. The codes keep
 * the pill narrow enough for a phone; each button's accessible name is the
 * language's own name.
 */
export function LanguageToggle({
  collapsed = false,
  open,
  onOpenChange,
  hover,
  language,
}: {
  collapsed?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hover?: boolean;
  language: LanguageSwitch;
}) {
  const t = useTranslations("Language");
  const { groupProps, press } = useNavDisclosure(open, onOpenChange, hover);
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (Date.now() > refocusUntil) return;
    activeRef.current?.focus({ preventScroll: true });
    // Focus opens the control; a selection has just closed it.
    onOpenChange(false);
  }, [onOpenChange]);

  return (
    <motion.div
      {...groupProps}
      role="group"
      aria-label={t("label")}
      className="flex items-center"
      // Cancels the pill's gap-1 while hidden (see ThemeToggle).
      initial={false}
      animate={{ marginLeft: collapsed ? -4 : 0 }}
      transition={spring}
    >
      {routing.locales.map((l) => {
        const isActive = l === language.locale;
        const shown = !collapsed && (open || isActive);
        return (
          <motion.span
            key={l}
            className="flex items-center overflow-hidden"
            initial={false}
            animate={{ width: shown ? "auto" : 0, opacity: shown ? 1 : 0 }}
            transition={spring}
          >
            <button
              ref={isActive ? activeRef : undefined}
              type="button"
              lang={l}
              title={localeNames[l]}
              aria-label={localeNames[l]}
              aria-current={isActive ? "true" : undefined}
              aria-busy={language.busy === l || undefined}
              onClick={(e) => {
                const byKeyboard = e.currentTarget.matches(":focus-visible");
                press(() => {
                  if (byKeyboard) refocusUntil = Date.now() + REFOCUS_MS;
                  language.switchTo(l);
                });
              }}
              className={`text-nav flex items-center rounded-full px-2 py-1.5 uppercase transition-colors ${
                isActive ? "text-fg" : "text-fg-muted hover:text-fg"
              }`}
            >
              {l}
            </button>
          </motion.span>
        );
      })}
    </motion.div>
  );
}
