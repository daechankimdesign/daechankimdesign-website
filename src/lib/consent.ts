// The visitor's answer about analytics, kept in this browser. Nothing is recorded
// until it is "full" (see analytics.ts).
export type Consent = "full" | "necessary";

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
