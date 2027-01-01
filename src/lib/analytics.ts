import type { PostHog } from "posthog-js";
import { analyticsAllowed as allowed, onConsentChange } from "./consent";

// Nothing is recorded, kept for later or loaded while it is not allowed: before a yes
// where visitors have to be asked, and after a no anywhere. That time is never sent.

// PostHog is about 70 KB, so it loads after the page instead of with it. Until
// it arrives, events wait here with the page and time they happened on.
let client: PostHog | undefined;
let loading = false;
let lastPath = "";
let waiting: ((ph: PostHog) => void)[] = [];

const here = () => ({ $current_url: location.href, $pathname: location.pathname });

function capture(event: string, props?: Record<string, unknown>) {
  if (!allowed()) return;
  if (client) {
    client.capture(event, props);
    return;
  }
  const page = here();
  const timestamp = new Date();
  waiting.push((ph) => ph.capture(event, { ...page, ...props }, { timestamp }));
}

/**
 * Call once the address has changed, not when a navigation starts: a switch to
 * English starts at "/en/x" but lands on "/x". Does nothing once PostHog is here,
 * because it then watches the address itself.
 */
export function recordPageview() {
  if (client || !allowed() || location.pathname === lastPath) return;
  lastPath = location.pathname;
  // PostHog reads the campaign from the address bar, which may have moved on.
  const params = [...new URLSearchParams(location.search)];
  const campaign = params.filter(([key]) => key.startsWith("utm_"));
  capture("$pageview", Object.fromEntries(campaign));
}

function recordError(event: ErrorEvent | PromiseRejectionEvent) {
  if (client || !allowed()) return;
  const error = "reason" in event ? event.reason : (event.error ?? event.message);
  const page = here();
  waiting.push((ph) => ph.captureException(error, page));
}

// PostHog 1.404 starts each page with the scroll depth of the one before it. By the
// time a page view is sent, that depth is already in the event, so it can be cleared.
// Versions from 1.430.1 do this themselves: remove this when updating (issue 121).
function forgetDepth(ph: PostHog) {
  const depth = ph.scrollManager.getContext();
  for (const key in depth) delete depth[key as keyof typeof depth];
}

async function load() {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  // Without a token, as on a developer's computer, there is nowhere to send to.
  if (!token || loading || !allowed()) return;
  loading = true;
  // The site works the same without it, for example offline.
  const posthog = await import("posthog-js").catch(() => null);
  if (!posthog) return;
  if (!allowed()) {
    loading = false; // the answer changed while it was loading
    return;
  }
  clearStored(); // an earlier "no" may still be noted there

  const ph = posthog.default;
  ph.init(token, {
    api_host: "/ingest",
    ui_host: "https://us.posthog.com",
    defaults: "2026-01-30",
    capture_exceptions: true,
    // Typed text never leaves the browser. The consent details promise this.
    session_recording: { maskAllInputs: true },
    before_send: (event) => {
      if (event?.event === "$pageview") forgetDepth(ph);
      return allowed() ? event : null;
    },
    debug: process.env.NODE_ENV === "development",
    // The first page is already waiting above, so PostHog must not send its own.
    // It has to start with page tracking on, or it never watches the URL.
    loaded: (p) => p.set_config({ capture_pageview: false }),
  });
  ph.set_config({ capture_pageview: "history_change" });

  recordPageview();
  for (const send of waiting) send(ph);
  client = ph;
}

/** Removes what PostHog keeps in this browser. */
function clearStored(names = /^(ph_|__ph_)/) {
  const ours = (key: string) => names.test(key);
  try {
    for (const store of [localStorage, sessionStorage]) {
      for (const key of Object.keys(store)) if (ours(key)) store.removeItem(key);
    }
  } catch {}
  for (const cookie of document.cookie.split("; ")) {
    const name = cookie.split("=")[0];
    if (!ours(name)) continue;
    // PostHog sets its cookie for the whole domain where it can.
    const site = location.hostname.split(".").slice(-2).join(".");
    for (const domain of ["", `;domain=.${site}`]) {
      document.cookie = `${name}=;path=/;max-age=0${domain}`;
    }
  }
}

function stop() {
  waiting = [];
  lastPath = "";
  if (client) {
    client.stopSessionRecording();
    client.reset(true); // a later yes starts as a new visitor
    client.set_config({ disable_persistence: true });
    client.opt_out_capturing();
    // Its own "no" stays until the next page load, or it would start again.
    clearStored(/^ph_/);
  } else {
    clearStored();
  }
}

function resume(ph: PostHog) {
  // Page tracking is off while it starts, or it would send this page a second time.
  ph.set_config({ disable_persistence: false, capture_pageview: false });
  ph.opt_in_capturing({ captureEventName: false });
  ph.set_config({ capture_pageview: "history_change" });
  ph.startSessionRecording();
  ph.capture("$pageview");
}

function start() {
  // A tab opened in the background is a visit only once it is seen.
  if (document.hidden) {
    document.addEventListener("visibilitychange", start, { once: true });
    return;
  }
  if (!allowed()) return;
  recordPageview();
  addEventListener("error", recordError);
  addEventListener("unhandledrejection", recordError);

  const loadWhenIdle = () => {
    if ("requestIdleCallback" in window) requestIdleCallback(load, { timeout: 1000 });
    else setTimeout(load);
  };
  if (document.readyState === "complete") loadWhenIdle();
  else addEventListener("load", loadWhenIdle, { once: true });
  // On a slow phone the load event can take half a minute.
  setTimeout(loadWhenIdle, 2500);
  // An input or a hidden tab may mean the visitor is about to leave.
  for (const type of ["pointerdown", "keydown", "visibilitychange"]) {
    addEventListener(type, load, { once: true, capture: true });
  }
}

export function startAnalytics() {
  let was = allowed();
  if (was) start();
  else clearStored();
  onConsentChange(() => {
    if (allowed() === was) return;
    was = allowed();
    if (!was) stop();
    else if (client) resume(client);
    else start();
  });
}

const analytics = { capture };
export default analytics;
