"use client";

import { motion } from "framer-motion";
import { AppleImac2021, HalfMoon, SunLight } from "iconoir-react";
import { useTranslations } from "next-intl";
import posthog from "posthog-js";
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
 * Theme toggle, living INSIDE the UniversalNav pill (rightmost, after Resume).
 * Collapsed it shows a SINGLE icon of the RESOLVED theme — sun in light, moon
 * in dark — even in device mode (the iMac icon never shows collapsed). Hovering
 * (or keyboard focus, or a tap) springs the row open to all three options — iMac (device)
 * / Sun (light) / Moon (dark) — where the device option finally shows its iMac
 * icon; click selects AND collapses it straight back to the resolved icon.
 *
 * It is NOT a pill NavItem, so the pill's scroll-collapse (items → dots) never
 * turns it into a dot; instead `collapsed` hides it entirely (width 0) — the
 * compact dots pill shows no toggle, and it reappears when the pill expands (on
 * hover, or at the top / footer). Pill token colors (text-fg-muted → text-fg),
 * since the pill isn't mix-blend.
 *
 * Hydration: useThemeMode / useResolvedTheme report 'device' / 'light' on the
 * server and the hydration render; the real values swap in right after (see
 * ThemeProvider), a pre-hydration cosmetic on the icon only.
 */
export function ThemeToggle({
  collapsed = false,
  open: expanded,
  onOpenChange,
  hover: opensOnHover,
}: {
  collapsed?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hover?: boolean;
}) {
  const t = useTranslations("Nav");
  const mode = useThemeMode();
  const resolved = useResolvedTheme();
  const { groupProps, press } = useNavDisclosure(
    expanded,
    onOpenChange,
    opensOnHover,
  );

  // Collapsed, the DEVICE option's icon becomes the resolved theme's sun/moon (it
  // is the only option shown when device is active); expanded it shows the iMac.
  const ResolvedIcon = resolved === "dark" ? HalfMoon : SunLight;

  return (
    <motion.div
      {...groupProps}
      role="radiogroup"
      aria-label={t("theme")}
      className="flex items-center"
      // Collapsed the toggle shrinks to width 0 (options below); this -4px margin
      // — animated in step — cancels the pill's gap-1 that would otherwise leave a
      // 4px sliver where the toggle was, so Resume slides flush to the pill edge.
      initial={false}
      animate={{ marginLeft: collapsed ? -4 : 0 }}
      transition={spring}
    >
      {OPTIONS.map(({ key, labelKey, Icon, hover }) => {
        const isActive = mode === key;
        // Pill collapsed → the whole toggle hides (no option shown). Otherwise:
        // only the active option (a single resolved icon), or all three while
        // the toggle is hover-expanded. Width (not scale) animates so the icons
        // never distort — NavItem's pattern.
        const shown = !collapsed && (expanded || isActive);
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
              aria-label={t(labelKey)}
              // Selecting COMMITS AND COLLAPSES, even though the pointer/focus is
              // still inside; it re-opens only on a fresh hover-in, focus, or tap.
              onClick={() =>
                press(() => {
                  setThemeMode(key);
                  posthog.capture("theme_changed", { mode: key });
                })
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
    </motion.div>
  );
}
