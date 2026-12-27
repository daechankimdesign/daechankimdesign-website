"use client";

import { memo, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { useLocale, useTranslations } from "next-intl";

// The VISITOR'S local date + time — auto-detected: no `timeZone` is set, so Intl
// uses the browser's own zone, and `timeZoneName: "short"` prints that zone's
// label (EST / EDT / PDT / BST / GMT+9 …). The time formatter is built once
// (module scope) and stays en-US, which has the short zone labels; the date
// follows the page's language.
const LOCAL_TIME = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZoneName: "short",
});

// A long date, fixed so the server and the browser print the same.
const STAND_IN = new Date(Date.UTC(2026, 8, 30));

function localNow(locale: string) {
  const now = new Date();
  const t = LOCAL_TIME.formatToParts(now);
  return {
    date: now.toLocaleDateString(locale, {
      month: "long",
      day: "numeric",
      year: "numeric",
    }), // "July 12, 2026"
    hour: t.find((p) => p.type === "hour")?.value ?? "--",
    minute: t.find((p) => p.type === "minute")?.value ?? "--",
    tz: t.find((p) => p.type === "timeZoneName")?.value ?? "",
  };
}

// Blinking colon — ticks the seconds while only HH:MM shows. Module-scope config
// + memo so the parent's per-second updates never restart it; reduced-motion
// holds it steady.
const BLINK = { opacity: [1, 1, 0.15, 0.15, 1] };
const BLINK_T = {
  duration: 1,
  ease: "linear" as const,
  times: [0, 0.48, 0.5, 0.98, 1],
  repeat: Infinity,
};

const BlinkingColon = memo(function BlinkingColon() {
  const reduce = useReducedMotion();
  if (reduce) return <span>:</span>;
  return (
    <motion.span animate={BLINK} transition={BLINK_T}>
      :
    </motion.span>
  );
});

/**
 * The live "Today …" half of the footer's bottom line: the VISITOR'S current local
 * date and time (auto-detected zone, HH:MM 24-hour) with a blinking colon ticking
 * the seconds and the zone's own short label, then a "|" divider before the static
 * "Last Updated …". On the server and until mount it is an invisible stand-in of
 * about the same width, so the line does not wrap differently once the clock
 * starts (the time is the live wall clock in the viewer's zone, unknown at build,
 * and a build value would mismatch on hydration). Updates every second.
 */
export function LiveClock() {
  const t = useTranslations("Footer");
  const locale = useLocale();
  const [now, setNow] = useState<ReturnType<typeof localNow> | null>(null);

  useEffect(() => {
    const tick = () => setNow(localNow(locale));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [locale]);

  if (!now) {
    const date = STAND_IN.toLocaleDateString(locale, {
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
    return (
      <span aria-hidden className="invisible tabular-nums">
        {`${t("today")} ${date} 00:00 EST`}
        <span className="mx-2">|</span>
      </span>
    );
  }

  return (
    <span className="tabular-nums">
      {t("today")} {now.date}{" "}
      {now.hour}
      <BlinkingColon />
      {now.minute}
      {now.tz ? <span className="text-fg-subtle"> {now.tz}</span> : null}
      <span aria-hidden className="mx-2 text-fg-subtle">
        |
      </span>
    </span>
  );
}
