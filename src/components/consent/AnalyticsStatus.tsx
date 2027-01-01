"use client";

import { useSyncExternalStore, type MouseEvent } from "react";
import { useTranslations } from "next-intl";
import { analyticsAllowed, onConsentChange } from "@/lib/consent";
import { openQuestion } from "@/lib/consentQuestion";

/**
 * The end of the footer's bottom line: whether analytics are on, as a link that opens
 * the question in the site menu, and another that opens it with the details. Invisible
 * until scripts run, since only the browser knows the answer.
 */
export function AnalyticsStatus() {
  const t = useTranslations("Consent");
  const on = useSyncExternalStore(onConsentChange, analyticsAllowed, () => null);
  const open = (details: boolean) => (e: MouseEvent<HTMLButtonElement>) =>
    openQuestion({ details, opener: e.detail === 0 ? e.currentTarget : null });

  return (
    <span className={`consent-status ${on === null ? "invisible" : ""}`}>
      <span aria-hidden className="mx-2 text-fg-subtle">|</span>
      <button type="button" onClick={open(false)}>{t(on ? "on" : "off")}</button>
      <button type="button" className="ml-3" onClick={open(true)}>{t("details")}</button>
    </span>
  );
}
