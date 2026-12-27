"use client";

import type { CSSProperties } from "react";
import posthog from "@/lib/analytics";

const USER = "daechankimdesign"; // the same on both
const LINKEDIN_URL = `https://www.linkedin.com/in/${USER}/`;
const GITHUB_URL = `https://github.com/${USER}`;

const turn = (r: number) => ({ "--r": r }) as CSSProperties;

/** LinkedIn and GitHub as die-cut stickers on the mat. They are picked up like
 *  every other paper there (mat.ts), and a click opens the profile. */
export function SocialStickers() {
  return (
    <>
      <a
        href={LINKEDIN_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`LinkedIn /${USER}`}
        className="pp-thing pp-loose pp-social pp-linkedin"
        style={turn(-8)}
        onClick={() => posthog.capture("linkedin_clicked", { location: "footer" })}
      >
        <span className="pp-tilt">
          <span className="pp-art">
            <svg viewBox="0 0 100 100" aria-hidden>
              <rect className="pp-cut" width="100" height="100" rx="24" />
              <rect x="8" y="8" width="84" height="84" rx="17" fill="var(--blue)" />
              <path
                transform="translate(20 19.5) scale(2.5)"
                fill="#fff"
                d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.063 2.063 0 1 1 0-4.126 2.063 2.063 0 0 1 0 4.126zm1.782 13.019H3.555V9h3.564v11.452z"
              />
            </svg>
          </span>
          <span className="pp-tag" aria-hidden>
            /{USER}
          </span>
        </span>
      </a>
      <a
        href={GITHUB_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`GitHub /${USER}`}
        className="pp-thing pp-loose pp-social pp-github"
        style={turn(10)}
        onClick={() => posthog.capture("github_link_clicked", { href: GITHUB_URL, location: "footer" })}
      >
        <span className="pp-tilt">
          <span className="pp-art">
            <svg viewBox="0 0 100 100" aria-hidden>
              <circle className="pp-cut" cx="50" cy="50" r="50" />
              <circle cx="50" cy="50" r="41" fill="#fff" />
              <path
                transform="translate(8 8) scale(5.25)"
                fill="#1e1e1e"
                d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"
              />
            </svg>
          </span>
          <span className="pp-tag" aria-hidden>
            /{USER}
          </span>
        </span>
      </a>
    </>
  );
}
