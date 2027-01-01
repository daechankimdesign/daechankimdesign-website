// The visitor's answer about analytics, kept in this browser. Where the law asks for
// consent first, nothing is recorded until it is "full". Elsewhere analytics are on
// until the visitor turns them off in the footer (see analytics.ts).
export type Consent = "full" | "necessary";

/**
 * Time zones of the places that have to be asked: the EU with its outlying regions,
 * Iceland, Liechtenstein, Norway, Switzerland and the United Kingdom. All of Europe/
 * is asked, and so is a zone that names no place, such as UTC. A page is cached once
 * for everyone, so the browser works this out, and nothing is looked up or stored.
 * LOCALE_SCRIPT (i18n/detect.ts) uses the same pattern.
 */
export const ASKED_ZONES =
  /^(?!.*\/)|^(Etc|Europe|Arctic)\/|^Atlantic\/(Azores|Canary|Faroe|Faeroe|Madeira|Reykjavik)$|^Africa\/Ceuta$|^Asia\/(Nicosia|Famagusta)$|^America\/(Cayenne|Guadeloupe|Marigot|Martinique)$|^Indian\/(Mayotte|Reunion)$/;

let asked: boolean | undefined;

/** Whether this visitor has to agree before anything is recorded. */
export function mustAsk() {
  if (asked !== undefined) return asked;
  try {
    asked = ASKED_ZONES.test(Intl.DateTimeFormat().resolvedOptions().timeZone ?? "");
  } catch {
    asked = true;
  }
  return asked;
}

/** Whether analytics may run now. */
export function analyticsAllowed() {
  const given = getConsent();
  return given ? given === "full" : !mustAsk();
}

const KEY = "analytics-consent";
const listeners = new Set<() => void>();
let answer: Consent | null | undefined;

function read(): Consent | null {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === "full" || stored === "necessary" ? stored : null;
  } catch {
    return null; // Storage is switched off: the answer then lasts for this page.
  }
}

/** Null until the question has been answered. */
export function getConsent(): Consent | null {
  return answer === undefined ? (answer = read()) : answer;
}

export function setConsent(next: Consent) {
  answer = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {}
  listeners.forEach((l) => l());
}

/** Also hears an answer given in another tab. */
export function onConsentChange(listener: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    answer = read();
    listener();
  };
  listeners.add(listener);
  addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", onStorage);
  };
}
