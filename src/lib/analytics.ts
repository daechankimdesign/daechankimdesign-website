import type { PostHog } from "posthog-js";

// PostHog is about 70 KB, so it loads after the page instead of with it. Until
// it arrives, events wait here with the page and time they happened on.
let client: PostHog | undefined;
let loading = false;
let lastPath = "";
const waiting: ((ph: PostHog) => void)[] = [];

const here = () => ({ $current_url: location.href, $pathname: location.pathname });

function capture(event: string, props?: Record<string, unknown>) {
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
  if (client || location.pathname === lastPath) return;
  lastPath = location.pathname;
  // PostHog reads the campaign from the address bar, which may have moved on.
  const params = [...new URLSearchParams(location.search)];
  const campaign = params.filter(([key]) => key.startsWith("utm_"));
  capture("$pageview", Object.fromEntries(campaign));
}

function recordError(event: ErrorEvent | PromiseRejectionEvent) {
  if (client) return;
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
  if (loading) return;
  loading = true;
  // The site works the same without it, for example offline.
  const posthog = await import("posthog-js").catch(() => null);
  if (!posthog) return;

  const ph = posthog.default;
  ph.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
    api_host: "/ingest",
    ui_host: "https://us.posthog.com",
    defaults: "2026-01-30",
    capture_exceptions: true,
    before_send: (event) => {
      if (event?.event === "$pageview") forgetDepth(ph);
      return event;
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

export function startAnalytics() {
  // A tab opened in the background is a visit only once it is seen.
  if (document.hidden) {
    document.addEventListener("visibilitychange", startAnalytics, { once: true });
    return;
  }
  recordPageview();
  addEventListener("error", recordError);
  addEventListener("unhandledrejection", recordError);

  const loadWhenIdle = () => {
    if ("requestIdleCallback" in window) requestIdleCallback(load, { timeout: 1000 });
    else setTimeout(load);
  };
  addEventListener("load", loadWhenIdle, { once: true });
  // On a slow phone the load event can take half a minute.
  setTimeout(loadWhenIdle, 2500);
  // An input or a hidden tab may mean the visitor is about to leave.
  for (const type of ["pointerdown", "keydown", "visibilitychange"]) {
    addEventListener(type, load, { once: true, capture: true });
  }
}

const analytics = { capture };
export default analytics;
