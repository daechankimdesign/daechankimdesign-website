import { MEDIA_STORAGE } from "./media";

// Shared external destinations, so the same link can't drift between the places
// that render it (the top bar and the hero CTA previously disagreed).
//
// The resume comes in two versions, English and Korean. Both PDFs are hosted on
// Firebase Storage (media/about/), NOT in public/: the App Hosting deploy serves
// no public/ paths, so a local "/resume.pdf" 404s. See docs/MEDIA-PIPELINE.md.
// Verify each with:
//   curl -s -o /dev/null -w "%{http_code}\n" "<url>"   # must be 200
const ABOUT_MEDIA = `${MEDIA_STORAGE}about%2F`;

export type ResumeLang = "en" | "ko";

export const RESUME_URLS: Record<ResumeLang, string> = {
  en: `${ABOUT_MEDIA}resume-en.pdf?alt=media`,
  ko: `${ABOUT_MEDIA}resume-ko.pdf?alt=media`,
};

/** The resume a page language opens with. Spanish has no resume, so it gets English. */
export const resumeLangFor = (locale: string): ResumeLang => (locale === "ko" ? "ko" : "en");
