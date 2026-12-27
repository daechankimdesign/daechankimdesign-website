"use client";

import type { KeyboardEvent } from "react";
import { motion, MotionConfig } from "framer-motion";
import { AppleImac2021, HalfMoon, SunLight } from "iconoir-react";
import { useTranslations } from "next-intl";
import posthog from "@/lib/analytics";
import { useResolvedTheme, useThemeMode } from "./ThemeProvider";
import { setThemeMode, type ThemeMode } from "@/lib/theme";
import { useNavDisclosure } from "@/lib/useNavDisclosure";

const spring = { type: "spring", stiffness: 420, damping: 36 } as const;

// One entry per mode, in fixed display order. `hover` is the icon's own hover
// animation (the "animated icon" part of the control): the sun swings its rays,
// the moon tilts, the iMac gives a small nod. Transform-only.
const OPTIONS: {
  key: ThemeMode;
  labelKey: "themeDevice" | "themeLight" | "themeDark";
  Icon: typeof SunLight;
  hover: { rotate?: number; y?: number };
}[] = [
  { key: "device", labelKey: "themeDevice", Icon: AppleImac2021, hover: { y: -2 } },
  { key: "light", labelKey: "themeLight", Icon: SunLight, hover: { rotate: 90 } },
  { key: "dark", labelKey: "themeDark", Icon: HalfMoon, hover: { rotate: 24 } },
];

/**
 * Theme toggle, in the top bar's right corner after the language control. At rest
 * it shows a SINGLE icon of the RESOLVED theme (sun in light, moon in dark), even
 * in device mode. Hover, keyboard focus, or a tap springs the row open to all three
 * options: iMac (device) / Sun (light) / Moon (dark). A click selects and closes it
 * back to the resolved icon.
 *
 * It is one Tab stop, like any radio group: the arrow keys move and select.
 *
 * Hydration: useThemeMode / useResolvedTheme report 'device' / 'light' on the
 * server and the hydration render; the real values swap in right after (see
 * ThemeProvider), a pre-hydration cosmetic on the icon only.
 */
export function ThemeToggle({
  open: expanded,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("Nav");
  const mode = useThemeMode();
  const resolved = useResolvedTheme();
  const { groupProps, press } = useNavDisclosure(expanded, onOpenChange);

  // Collapsed, the DEVICE option's icon becomes the resolved theme's sun/moon (it
  // is the only option shown when device is active); expanded it shows the iMac.
  const ResolvedIcon = resolved === "dark" ? HalfMoon : SunLight;

  const select = (key: ThemeMode) => {
    setThemeMode(key);
    posthog.capture("theme_changed", { mode: key });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    groupProps.onKeyDown(e);
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const step =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault(); // the page would scroll
    const radios = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
    const from = radios.indexOf(document.activeElement as HTMLElement);
    const to = (from + step + OPTIONS.length) % OPTIONS.length;
    onOpenChange(true); // Enter or Escape may have closed it
    select(OPTIONS[to].key);
    radios[to].focus();
  };

  return (
    <div
      {...groupProps}
      onKeyDown={onKeyDown}
      role="radiogroup"
      aria-label={t("theme")}
      className="flex items-center"
    >
      <MotionConfig reducedMotion="user">
        {OPTIONS.map(({ key, labelKey, Icon, hover }) => {
          const isActive = mode === key;
          // Only the active option (a single resolved icon), or all three while the
          // toggle is open. Width (not scale) animates so the icons
          // never distort — NavItem's pattern.
          const shown = expanded || isActive;
          const DisplayIcon =
            key === "device" && !expanded ? ResolvedIcon : Icon;
          return (
            <motion.span
              key={key}
              className="flex items-center overflow-hidden"
              initial={false}
              animate={{ width: shown ? "auto" : 0, opacity: shown ? 1 : 0 }}
              transition={spring}
            >
              <motion.button
                type="button"
                role="radio"
                aria-checked={isActive}
                tabIndex={isActive ? 0 : -1}
                aria-label={t(labelKey)}
                // Selecting COMMITS AND COLLAPSES, even though the pointer/focus is
                // still inside; it re-opens only on a fresh hover-in, focus, or tap.
                onClick={() =>
                  press(() => select(key))
                }
                whileHover={hover}
                transition={spring}
                className={`flex items-center rounded-full px-2 py-1.5 transition-colors ${
                  isActive ? "text-fg" : "text-fg-muted hover:text-fg"
                }`}
              >
                <DisplayIcon width={18} height={18} aria-hidden />
              </motion.button>
            </motion.span>
          );
        })}
      </MotionConfig>
    </div>
  );
}
