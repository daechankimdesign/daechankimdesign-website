// Remembers in this tab that the protected projects were opened, so coming back to
// one opens it again. Only a mark: the server decides by its own cookie.
const KEY = "projects-unlocked";

// Storage can be switched off in the browser. The password is then asked again.
export function markTabUnlocked() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {}
}

/** Reads the mark and removes it. The open page sets it again if access still holds. */
export function takeTabUnlocked(): boolean {
  try {
    const marked = sessionStorage.getItem(KEY) === "1";
    sessionStorage.removeItem(KEY);
    return marked;
  } catch {
    return false;
  }
}
