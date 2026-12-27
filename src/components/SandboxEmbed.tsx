"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { MediaImg } from "./MediaImage";

type DeviceKey = "desktop" | "tablet" | "mobile";

type SandboxEmbedProps = {
  /** Live demo URL. Absent/empty → nothing renders (e.g. a Chrome extension). */
  src?: string;
  /** Accessible title for the iframe / launch button. */
  title?: string;
  /** Per-device facade screenshots — the matching one shows in each frame. */
  posters?: Partial<Record<DeviceKey, string>>;
  /** Single facade screenshot fallback when a device has no `posters` entry. */
  poster?: string;
  /** Constant frame (screen) height in px, shared by every device. Default 680. */
  height?: number;
};

// Dark bezel thickness around the screen, in px (kept in sync with the p-3 below
// so the outer width math lines up under border-box sizing).
const BEZEL = 12;

// When to re-apply an embed's #section after its page loads (see holdSection).
const SECTION_RETRIES_MS = [0, 500, 1500, 3000];

/** Adds `cb` to the query. The query goes BEFORE any `#hash`; after it, the param
    would become part of the hash and the page would not scroll to its section. */
function withCacheBuster(src: string, cb: number): string {
  const [base, ...hash] = src.split("#");
  const query = `${base.includes("?") ? "&" : "?"}cb=${cb}`;
  return [base + query, ...hash].join("#");
}

/**
 * Interactive project embed for sandbox pages. A Desktop / Tablet / Mobile toggle
 * resizes a device-styled frame: every device keeps the SAME height, and the
 * width follows the device's aspect ratio, so the frames hold true device
 * proportions (wide desktop, 3:4 tablet, tall phone) without the page jumping.
 * The live iframe reflows to the new width, so readers see the responsive layouts.
 *
 * The frame is a thick, deep-dark (`bg-fg`), rounded bezel imitating the device —
 * the corner radius sharpens/rounds per device. No `src` → renders nothing.
 *
 * Click-to-load facade: the heavy app only loads on "Launch". An "Open" (new tab)
 * escape hatch always shows — some hosts forbid framing, and demos want room.
 */
export function SandboxEmbed({
  src,
  title: givenTitle,
  posters,
  poster,
  height = 680,
}: SandboxEmbedProps) {
  const [live, setLive] = useState(false);
  const [device, setDevice] = useState<DeviceKey>("desktop");
  // Cache-buster stamped when the demo is launched. Hosts (e.g. GitHub Pages)
  // cache index.html, so without this the iframe would reload the browser's
  // STALE copy of a just-redeployed demo. A unique query param bypasses that
  // HTTP cache (and any exact-URL service-worker precache) → always the latest.
  const t = useTranslations("Story");
  const title = givenTitle ?? t("demo");
  const [launchCb, setLaunchCb] = useState(0);
  const anchored = useRef(false);

  // On a phone the device toggle is hidden, so default to the mobile frame there;
  // the fixed-width 16:10 desktop frame would otherwise become a sideways scroll.
  useEffect(() => {
    if (window.matchMedia("(max-width: 639px)").matches) setDevice("mobile");
  }, []);

  // No live demo to run → render nothing at all.
  if (!src) return null;

  // Live URL with the launch cache-buster appended (once launched).
  const liveSrc = launchCb ? withCacheBuster(src, launchCb) : src;

  // Some sites (Framer, for one) reach the URL's #section, then reset to the top
  // while they start up, before or after the load event. Applying the same URL
  // again scrolls back without a reload, and replace() adds no history entry. It
  // repeats briefly to outlast the reset and stops once the reader is in the frame.
  // Embeds without a hash are untouched.
  const holdSection = (frame: HTMLIFrameElement) => {
    if (anchored.current || !liveSrc.includes("#")) return;
    anchored.current = true;
    for (const delay of SECTION_RETRIES_MS) {
      setTimeout(() => {
        if (document.activeElement === frame) return;
        frame.contentWindow?.location.replace(liveSrc);
      }, delay);
    }
  };

  // Same height for all; width = height × device aspect ratio. Desktop is 16:10.
  const DEVICES = [
    { key: "desktop", label: t("desktop"), ratio: 1.6, Icon: MonitorIcon, frame: "rounded-2xl", screen: "rounded-lg" },
    { key: "tablet", label: t("tablet"), ratio: 0.75, Icon: TabletIcon, frame: "rounded-[1.75rem]", screen: "rounded-xl" },
    { key: "mobile", label: t("mobile"), ratio: 0.5, Icon: PhoneIcon, frame: "rounded-[2.5rem]", screen: "rounded-[1.6rem]" },
  ] as const;

  const current = DEVICES.find((d) => d.key === device) ?? DEVICES[0];
  const screenW = Math.round(height * current.ratio);
  // The capture taken at this device's viewport (falls back to the single shot).
  const shot = posters?.[device] ?? poster;

  // Scroll wrapper: the fixed-width 16:10 desktop frame breaks out of the
  // content column and centers here when it fits; on a narrower window it
  // scrolls sideways instead of shrinking or clipping.
  return (
    // Its bottom padding holds the controls' hit areas, which would otherwise make it
    // scroll; with the margin it adds up to the usual 2rem.
    <div className="mt-0 mb-4 overflow-x-auto pb-4">
      {/* Device frame — thick, deep-dark, rounded bezel; width tracks the ratio */}
      <div
        // bg-[#1e1e1e], NOT bg-fg: this is device hardware (like MacbookMockUp's
        // fixed aluminum), so the bezel stays deep-dark in dark mode instead of
        // inverting to a glowing white frame. On the dark canvas that deep-dark
        // bezel would vanish (its black drop shadow does nothing there), so dark
        // lifts it to the surface token and rings it with the hairline — clearly
        // separated device chrome. A RING, not a border: the bezel width math
        // (p-3 == BEZEL) must stay untouched, and a ring adds no layout size.
        className={`mx-auto box-border bg-[#1e1e1e] dark:bg-surface dark:ring-1 dark:ring-hairline p-3 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.45)] transition-[width,border-radius] duration-300 ease-out ${current.frame}`}
        style={{ width: screenW + BEZEL * 2 }}
      >
        {/* Screen */}
        <div
          className={`relative w-full overflow-hidden bg-canvas transition-[border-radius] duration-300 ease-out ${current.screen}`}
          style={{ height }}
        >
          {live ? (
            <iframe
              src={liveSrc}
              title={title}
              loading="lazy"
              onLoad={(e) => holdSection(e.currentTarget)}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              // Own projects, but keep the boundary explicit. allow-same-origin +
              // allow-scripts is needed for most SPAs to boot (storage, workers).
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-pointer-lock allow-downloads"
              className="absolute inset-0 h-full w-full border-0 bg-canvas"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setLaunchCb(Date.now());
                setLive(true);
              }}
              aria-label={`${t("launchDemo")}: ${title}`}
              className="group absolute inset-0 block overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-fg"
            >
              {shot ? (
                <MediaImg
                  src={shot}
                  // The desktop frame is 1088px wide: over 1920 on a sharp screen.
                  mediaWidth={3840}
                  alt=""
                  aria-hidden
                  className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.02]"
                />
              ) : (
                <span className="absolute inset-0 bg-surface-subtle" />
              )}
              {/* Launch affordance over the static screenshot */}
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-fg/5 transition-colors duration-200 group-hover:bg-fg/15">
                <span className="inline-flex items-center gap-2 rounded-full bg-fg/90 px-5 py-2.5 text-canvas shadow-sm backdrop-blur-sm transition-transform duration-200 group-hover:scale-[1.03]">
                  <PlayTriangle />
                  <span className="text-body font-medium">
                    {t("launchDemo")}
                  </span>
                </span>
                <span className="text-note rounded-full bg-canvas/80 px-2.5 py-1 text-fg-muted backdrop-blur-sm">
                  {t("launchHint")}
                </span>
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Controls under the frame — a row the SAME centered width as the frame, so
          the device-size toggle pins to the frame's bottom-LEFT corner and the
          new-tab link to the bottom-right, both tracking as the frame resizes. The
          toggle is icon-only; selected / hover / default read purely through opacity
          (no pill, no background). Hidden on mobile (you're already on a phone). */}
      <div
        className="mx-auto mt-3 flex items-center justify-center transition-[width] duration-300 ease-out sm:justify-between"
        style={{ width: screenW + BEZEL * 2 }}
      >
        <div
          role="group"
          aria-label={t("deviceSize")}
          className="hidden items-center gap-3 sm:flex"
        >
          {DEVICES.map((d) => {
            const active = d.key === device;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => setDevice(d.key)}
                aria-pressed={active}
                aria-label={d.label}
                title={d.label}
                // 34 x 44 px to press: as wide as the row allows. The negative margin
                // keeps the icons where they were.
                className={`-mx-1.5 -my-[11px] px-2.5 py-[15px] text-fg transition-opacity ${
                  active ? "opacity-100" : "opacity-50 hover:opacity-75"
                }`}
              >
                <d.Icon />
              </button>
            );
          })}
        </div>

        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          // A taller target in the same place.
          className="text-note -my-3 inline-flex items-center gap-1 py-3 text-fg-muted transition-colors hover:text-fg"
        >
          {t("newTab")}
          <ArrowUpRight />
        </a>
      </div>
    </div>
  );
}

function PlayTriangle() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function ArrowUpRight() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

function MonitorIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="2" y="4" width="20" height="13" rx="1.5" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

function TabletIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="5" y="2" width="14" height="20" rx="2" />
      <path d="M12 18h.01" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="7" y="2" width="10" height="20" rx="2" />
      <path d="M12 18h.01" />
    </svg>
  );
}
