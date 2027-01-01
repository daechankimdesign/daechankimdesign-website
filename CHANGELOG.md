# Changelog

Running log of what changed and why, newest first. **For the current state, how to
release, and what is next, read `STATUS.md`.** Append an entry whenever you ship a
meaningful change.

Reference docs: `portfolio-master-prompt.md` (the phased plan), `portfolio-project-rules.md`
(design system + i18n rules), `docs/STACK-NOTES-2026.md` (verified stack).

---

## Log

### 2027-01-01: Reading depth starts fresh on each page (issue 121, not released)

- A page opened through the site's own links was recorded with the scroll depth of the page
  before it, so "opened" and "read" could not be told apart. The fault is in `posthog-js`
  1.404.1. `lib/analytics.ts` now clears the depth after each page view.
- PostHog itself is not updated. The first version with its own fix, 1.430.1, is 29% larger
  compressed, and 1.468.0 is 62% larger. **When `posthog-js` is updated, remove
  `forgetDepth`.**
- After 30 minutes without activity PostHog starts a new visit, and the page open at that
  moment can still keep its old depth. Data from before the release stays as it is.
- Checked on a production build in Chrome, with PostHog's answers simulated: About, seen only
  at the top after a finished case study, went from 100% to 24%. Each page is counted once,
  and an early tap still arrives.

### 2027-01-01: Analytics ask for consent (issue 113, not released)

- **Who is asked depends on where the visitor is.** In the EU, Iceland, Liechtenstein,
  Norway, Switzerland and the UK, PostHog loads only after "Allow". Elsewhere it runs from
  the start, and can be turned off in the footer. The browser's time zone decides
  (`lib/consent.ts`), because pages are cached once for everyone. All of Europe is asked, and
  so is a time zone that names no place. The answer is kept in `localStorage` as
  `analytics-consent`.
- **Before the release, check the rules for recording by default in Korea and elsewhere
  outside Europe.** They have not been looked up.
- The question is two more rows of the site menu (`components/consent/AnalyticsQuestion.tsx`,
  `lib/consentQuestion.ts`), "Allow" and "Limited". The menu grows taller, never wider, and
  upward at the bottom of the screen. It appears 1.2 seconds after the page loads, folds away
  on a scroll and comes back at the end of a page. From 768 to 1279 px it waits for the end of
  the page if the translation message is showing, which would cover it.
- The pressed button closes into a green check, then a short message follows. "Allow" also
  gets confetti, drawn in the existing paper colors. Under reduced motion there is none.
- The footer's last line says whether analytics are on. That link reopens the question, and
  "Details" says what is recorded. To keep the line short on phones, the Spanish "Última
  actualización" is now "Actualizado".
- Choosing "Limited" stops PostHog and its replay at once and removes what it stored.
- Without a PostHog token, as in local development, PostHog is not started.
- `maskAllInputs` is now set in the code, because the details promise that typed text is
  hidden. **If what PostHog records changes, change the details in all three languages.**
- **The visit source from issue 120 is kept only where analytics may run.** A first-time
  visitor from Europe sent on to `/ko` or `/es` shows our own page as the source.
- Checked on a production build in Chrome, with PostHog's answers simulated, as visitors from
  Paris, New York and Seoul. Not checked on a real phone, in Safari or in Firefox.

### 2027-01-01: A language switch changes only the words (issue 107, not released)

- Switching between English, Korean and Spanish no longer replays entrances, restarts the
  3D ID card, shuffles the hero's photos or puts back papers moved on the cutting mat. The
  page is no longer covered by the curtain either: the language control shows the choice at
  once, and the words change when the new page arrives.
- **Words change from the top of the screen down**, in about 0.4 seconds
  (`src/lib/textSweep.ts`). In each place the old words, which are copies laid where they
  were, are gone before the new ones start to appear, so the two never overlap. Text that is the same in both languages stays still. The navs
  fade in at once, and the handwriting only fades in. Reduced motion swaps the words at once.
- **Next still builds the page again.** It identifies everything under `[locale]` by the
  language, and the card is part of the page, so moving the nav and the footer above it
  would not have kept the card. Instead `src/lib/languageSwitch.ts` tells the new page that
  it replaces the same page: entrances start finished (`useSkipEntrance`), and state is
  handed over (`useKeptState`, the wall's arrangement, the mat's papers). Routes, prebuilt
  pages and `<html lang>` are unchanged.
- **3D card:** the running scene and its canvas move from the old hero to the new one
  (`moveTo` in `lanyard.ts`), and only the printed line is drawn again.
- **Place on the page:** the block at the top of the screen holds still, because a text can
  be longer in another language. At the end of the page, the footer does.
- **Reduced motion:** the hero's highlights were still drawn over 0.8 seconds, because
  `rough-notation` reads a duration of 0 as not set. They now appear at once.
- The demos that play by themselves in the Zeto case study start over after a switch.
- `tests/language-switch.spec.ts` checks all of this on the production build, for all six
  pairs of languages. Not checked: Safari, Firefox and real phones.

### 2027-01-01: Firebase 13 (issue 114, not released)

- `firebase` goes from 12.19.0 to 13.5.1, which clears the four high-severity warnings in
  `npm audit --omit=dev`. They came from `@grpc/grpc-js`, which never reached visitors. No
  code changes: the breaking changes in version 13 are in parts the site does not use.
- Firebase still loads only when someone presses Translate. Its two files there are about
  4.6 KB larger, compressed.
- **Firebase 13 asks for Node 24.12 or later, and the site runs on Node 22**, so `npm ci`
  prints engine warnings. They do not stop the install, and the site runs Firebase's
  browser code only in the browser.
- Checked in Chrome on a production build with Google's answers simulated: pressing
  Translate sends the App Check token and the sign-in token. A real translation can only be
  checked on the live site, after a release.

### 2027-01-01: Automatic test for browser translation (issue 117, not released)

- `npm run test:browser` opens every case study in English, Korean and Spanish on the
  production build and moves all text into `<font>` elements, as browser translators do.
  It scrolls each page from top to bottom and fails if the page breaks. The
  password-protected page is checked with its password block closed.
- The demos that play by themselves (`ZetoChat`, `PaymentSlider`, `ZoomSequence`) each get
  their own test, which waits until every step has been shown. **A new one must be added to
  `DEMOS` and `watchDemos` in `tests/browser-translation.spec.ts`.** The test fails on a
  demo with a pause button that it does not know, unless it contains an image or video.
- It ignores `translate="no"` on purpose. The typed question in `ZetoChat.tsx` now sits in
  its own `<span>`, so the page stays up even then. Without the span the test fails with
  the same `removeChild` error that visitors had. No look or motion changes.
- It runs on every pull request, with Playwright (a new development dependency) and the
  Chrome already on the machine. Analytics, media and the translate button are blocked.
- Not covered: what only changes after a tap, play pages without a password, and Chrome's
  own translation. The checks have no access to saved translations, so Korean and Spanish
  pages are tested with the English story.

### 2027-01-01: The resume stays open on a double click and closes on Back (issue 122, not released)

- A double click on "Resume" opened the papers and closed them again, because the second
  click landed on the see-through close area. That area now ignores clicks for the first
  500 ms (`OPEN_GUARD_MS` in `ResumeModal.tsx`). The X, Escape and the swipe are unchanged.
- Back and Forward now close the papers, which used to stay open over the next page. Back
  also goes to the previous page, as it does anywhere else.

### 2027-01-01: Visits sent on to Korean or Spanish keep their source (issue 120, not released)

- When the browser moved a visitor from an English address to `/ko` or `/es`, PostHog
  recorded our own English page as the source. `detect.ts` now keeps the real referrer in
  `sessionStorage` for the next page, which puts it back in `document.referrer` and
  removes the saved value. `analytics.ts` is unchanged.
- It is not done in PostHog's `before_send`: PostHog would still save the wrong source, and
  use it again after a reload.
- If the consent decision (issue 113) limits what may be stored, this has to follow it.
- Checked on a production build in Chrome, in English, Korean and Spanish: outside links,
  typed addresses, reloads and new tabs are recorded the same way in all three. With
  storage switched off the visitor still moves on, but the source is lost as before. Not
  checked in Safari or Firefox.

### 2027-01-01: The 3D ID card is split into modules (issue 99, not released)

- `lanyard.ts` was 1,296 lines, with one function of about 600. It now starts the card and
  cleans up. The rest is in `src/components/hero/lanyard/`: sizes, geometry, textures, print,
  studio, stage, card, strap, framing, simulation, loop, input and page.
- No look or motion changes. The code was moved, with a few small regroupings in `input.ts`.
- **Known weakness, older than this change:** if the hero wall has no size, as when it is
  hidden, the strap throws an error and the card stops drawing.

### 2027-01-01: Repeated effects share one place (issue 99, not released)

- `Reveal.tsx` now holds every fade-up: `RevealTile` and `RevealBlock` moved in, and share the
  rule that only what is on screen at load waits its turn.
- `Highlighter.tsx` holds both markers. The one that draws itself on scroll is now called
  `HighlightOnView`; in MDX it is still `<Highlighter>`.
- `motion.ts` has two more shared values: `EASE_SOFT` and `IN_VIEW`.
- The Storage address is written once under `src`, in `lib/media.ts`.
- No look or motion changes.

### 2027-01-01: The hero's tape comes back after a hover (not released)

- After a hover, a paper's tape sometimes stayed invisible. The code looked up the finished
  peel with `getAnimations()` to cancel it, but Chromium can drop a finished animation from
  that list while its last frame still holds. The wall now keeps each animation itself.
- The two note arrows had the same fault: they stayed drawn on the empty wall while the
  hero reset.
- **Rule:** keep a reference to any `fill: "forwards"` animation that must be cancelled later.

### 2027-01-01: The hero wall's controller is split into modules (issue 99, not released)

- `wall.ts` was one function of 535 lines. It now starts things up and tapes the papers in
  step with the hero. The rest is in `src/components/hero/wall/`: `arrange.ts`, `notes.ts`,
  `placeNotes.ts`, `taping.ts`, `hover.ts`, `tilt.ts` and `stacking.ts`. They share the
  object from `parts.ts`.
- No look or motion changes. The code was moved, not rewritten.

### 2027-01-01: The mat's controller is split into modules (issue 99, not released)

- `mat.ts` was one function of 522 lines. It now starts things up and handles scrolling. The
  rest is in `src/components/paper/mat/`: `layout.ts`, `printGrid.ts`, `turnPad.ts`,
  `textBlocks.ts`, `resizeHandles.ts` and `arrival.ts`. They share the object from `parts.ts`.
- No look or motion changes. The code was moved, not rewritten.

### 2027-01-01: Guides match the code (issue 99, not released)

- New `STATUS.md` holds the current state, taken out of this file. The `README` describes
  this project instead of the Next.js starter.
- `portfolio-project-rules.md` now matches the code on page width, page transitions, entrance
  motion, icons and image loading. Its type sizes still differ and wait for issue 98.
- The pre-commit hook refuses files over 1 MB.
- Removed `DisplayHeading.tsx`, which nothing used.
- **Naming note, moved from the old status:** commit `021988b` is labelled "Phase 5" but is
  the home page build. Phase 5 of the plan is the runtime translation (`4348eec`).

### 2026-12-28: Browser translation no longer breaks the Zeto case study (issue 117, released)

- When a browser translated the page itself, the Zeto chat failed as its typed question was
  replaced, and an error page took the place of the case study. The chat (`ZetoChat.tsx`)
  is now marked `translate="no"`, so it stays in the language of the page. The rest of the
  page can still be translated. No look or motion changes.
- Checked on a production build with a script that wraps text in `<font>` elements, as
  translators do. It crashes the page when it ignores the mark and not when it follows it.
  Chrome's own translation was not tested.

### 2026-12-27: Readable text, pause buttons and translated labels (issue 97, released)

- **Contrast.** Two new tokens, `danger` for error text and `control` for the line or dot
  that shows a control. Every text that failed now passes 4.5:1, and every control 3:1:

  | Item | Light before | Light after | Dark before | Dark after |
  |---|---|---|---|---|
  | Password error | 5.20 | 5.20 | 3.18 | 7.12 |
  | Password hint | 3.24 | 4.80 | 4.40 | 6.80 |
  | Password line | 1.35 | 3.30 | 1.44 | 3.66 |
  | Collapsed nav dots | 1.23 | 3.30 | 1.24 | 3.66 |
  | Footer time zone | 3.13 | 6.61 | 3.41 | 7.44 |
  | Gallery photo count | 2.00 | 4.80 | 3.12 | 6.80 |
  | Resume error | 2.00 | 4.80 | 3.12 | 6.80 |
  | Demo size icons, not selected | 2.44 | 3.22 | over 3 | 4.38 |
  | VendorPass "Tier 1" and "Tier 2" | 4.35 | 6.33 | 3.59 | 5.22 |
  | VendorPass "Tier 3" | 4.31 | 6.32 | 3.55 | 5.20 |
  | Zeto chat green text | 2.18 | 4.79 | 2.18 | 4.79 |
  | Zeto chat field hint | 2.49 | 4.80 | 2.49 | 4.80 |
  | Zeto chat small print | 3.30 | 4.80 | 3.30 | 4.80 |
  | Zeto payment green text | 3.15 | 4.79 | 3.15 | 4.79 |

  The Zeto screens are light in both themes. The gallery count and resume error are
  computed from the colours, not read off the page. The "|" in the footer stays faint:
  it is decoration.
- **More contrast.** When the device asks for it, quiet text turns to full ink and
  hairlines get darker.
- **Pause buttons.** Every looping clip has a small button in its corner (`ClipButton.tsx`):
  article videos, the VendorPass GIF, the research board, and the two Zeto screens. It
  works by mouse, touch and keyboard. Under reduced motion clips start still and can be
  started. A paused GIF shows its first frame.
- **Work tiles.** The button lies beside the link, over the picture. With a mouse it shows
  on hover or focus, and stays while the clip is stopped. On touch it always shows.
- **Reduced motion.** The nav, theme control and photo gallery no longer slide.
- **Labels.** The remaining English labels are in the message files. English that stays
  (the letter, the words in the Zeto screens) is marked as English. The side columns have
  names. The three trip calendar clips say what they show, with Korean and Spanish in
  `translation-corrections.json`, so saved translations stay complete.
- Checked on a production build in Chrome, at desktop and phone sizes, in both themes.
  Not on an iPhone, in Safari or Firefox, or with a screen reader. Saved translations do
  not load locally, so the Korean and Spanish clip texts were checked by `npm test` only.
- For the owner: six clips have no poster (three on the trip calendar, three on Oria), and
  `vendorpass/search.gif` would pause in place and be smaller as an `.mp4`.

### 2026-12-27: The endorsement is a sticky note (released)

- The quote on About lies on a square sticky note, with the speaker on the page to its
  right, or below it where the column is too narrow.
- The note is stuck along its top edge and its free end lifts slightly. Fast scrolling
  blows it up a little and it settles within about a second (`StuckPaper.tsx`). Reading speed does not move
  it, and with reduced motion it stays still.
  The type is sized from the note, and longer text makes the note taller.
- Every `>` quote in the content now looks like this (`StickyNote.tsx`): its last
  paragraph is the speaker. About has the only one. The text is unchanged, so saved
  translations still match.

### 2026-12-27: Keyboard focus stays in view (issue 96, released)

- A footer control that takes focus from the keyboard slides the page off the footer
  first (`FocusInView.tsx`, both footers). Page controls that land under the top bar or
  the bottom nav are moved clear of them. Clicks never scroll.
- `ClickZoom` images zoom from the keyboard: Enter or Space, arrow keys to move around,
  Escape to close. A see-through button carries this and lets the pointer through, so
  mouse and touch are unchanged.
- The home gallery keeps focus on Next or Previous. The theme control is one Tab stop,
  and the arrow keys move and select. The demo frame's size buttons are 34 x 44 px to
  press and look the same.
- Checked with real Tab and Shift+Tab presses in Chromium on five pages, at desktop and
  phone sizes. Not in Safari or Firefox, or with a screen reader. The footer papers and
  the lanyard still cannot be dragged from the keyboard.

### 2026-12-27: The server checks the project password (issue 93, released)

- **Before the release, the owner has to create the secret** with a new password, since
  the old one was public: `firebase apphosting:secrets:set project-password --project
  daechankimdesign-2026`. `apphosting.yaml` refers to it, so a rollout without it fails.
- A play page with `protected: true` contains only the opening of its article, cut at the
  block end nearest to 33% of the text (`takeOpening`; 26% for the park map), with the
  password block over it. The opening is public, readable in the page source under the
  blur. The rest is not sent.
- `/api/unlock` checks the password and sets a signed cookie, which lasts until the browser
  closes, 12 hours at most. The article then comes from `<page>/open`, which is rendered
  for each request and never cached. The rest of the page is a layout and stays in place.
- 10 wrong passwords an hour from one address, or 100 from everyone, stop the checks for up to
  an hour. The counts are in each server's memory (two at most).
- Without scripts the opening shows without the password block.
- Without the secret nothing opens. A new password ends access given with the old one.
- Still public: the article and the old password in this repo and its history, and the
  article's media at their Storage addresses.

### 2026-12-27: Smaller images, and video only when near (released)

- Pull request #104. `/api/media` resizes Storage images to WebP, and browsers and the CDN
  keep them for a week. Videos load when they come near the screen.
- After the release all 78 content images loaded, 75 of them from the CDN on the second
  request. Five pages at desktop and phone widths had no broken images or errors.
- To replace a file under the same name, add or raise `&v=` in the content
  (`docs/MEDIA-PIPELINE.md`).
- Not tested: Safari, Firefox, and video on a real iPhone.

### 2026-12-27: Paper look written into the rules and styleguide (issue 36, awaiting owner review)

- `portfolio-project-rules.md` and `/styleguide` now describe the paper and cutting mat: which
  pages use them, the colors in both themes, the shadows, and what the owner has settled.
- The "Set aside" labels in the research diagram (`PhaseFunnel`) and the "Updated" line on
  project pages (`Colophon`) use `fg-muted`, because `fg-subtle` was too faint to read. New
  rule: `fg-subtle` is not for text.

### 2026-12-27: Search and link previews name daechan.kim (released)

- Canonical links, the sitemap, `robots.txt` and link previews gave the `hosted.app` address
  as the site's own. They now give `https://daechan.kim` (`SITE_URL` in `src/lib/seo.ts`).

### 2026-12-27: Audit fixes and updates (released)

- Pull requests #88 to #91 and #100 to #103: security headers, later loading of analytics and
  Firebase, page titles and previews, a sitemap and 404 page, layout shift, access without
  scripts and by keyboard, the 3D card's start, checks on every pull request, Next.js 16.5.3
  and Firebase 12.19 with its server library 14.7.
- Saved Korean and Spanish translations still load on the live site after the update.
- A release clears the CDN: the stored resume copy was gone afterwards (needed for #92).

### 2026-12-27: The island shows how a translation is made (released)

- One short message names the model, Gemini 3.8 Flash, and stays the same throughout. Only a
  failure or the daily limit replaces it. While a translation runs, the button's label
  rolls from step to step (read, translate, style, check, save) with the percentage done,
  checks stack up at its right end as steps finish, and its hairline fills. A finished
  translation shows all five checks for a moment before the island closes.
- Fixed: after a translation finished, the page kept asking for it again until the visitor
  left. It now stops when the translated page arrives.
- New step: after translating, a second Gemini request edits the text into the designer's
  own style, following `src/content/writing-style/{ko,es}.md` (rules and samples). An edit
  that breaks a number, link, or formatting is dropped, and if the request fails the plain
  translation is stored. Pages translated before this keep their text. Request settings and
  prompts are in `src/lib/gemini.ts`.
- The numbers are real. Gemini's answer is now streamed, the action writes the count to the
  page's lock in Firestore about once a second, and `/api/translation-progress` reports it.
  Someone else waiting for the same page sees the same progress.
- The model's id and name live in `src/lib/translationProgress.ts`. Change both together.

### 2026-12-27: Translations stream in with the scroll (released)

- A finished translation replaces the English section by section and word by word, as each
  section scrolls into view. Sections further down stay in English until then. The English
  fades out and the words fade in with a small rise and a brief, faint glow in the text colour,
  by opacity and transform only.
  `src/lib/translationReveal.ts` explains how; React's own nodes are never edited.
- Only the visitor who asked for the translation sees this. Later visitors get the
  translated page at once, and so does anyone with reduced motion.
- Diagrams, self-playing demos, and small labels change all at once.
- The side tab now follows the translated headings. Before, it kept the English ones, and
  their links stopped working, until the page was reloaded.

### 2026-12-26: Translation message in the language island (released)

- The box at the top of untranslated pages is gone. The language island in the top bar
  now grows left and down to show the message and its button, about a second after the
  page arrives. The current language is on the left, the message and a full-width link
  button on the right. It closes on scroll, a click elsewhere, or Escape. Picking the
  current language switches between the message and the list of languages. A failure or a
  limit opens the message again.
- `TranslationNotice` publishes the page's state through `src/lib/translationNotice.ts`
  and `LanguageToggle` draws it. On a phone the open island covers the logo.
- The floating islands and the nav pill use a 1px border in place of `0.6px`, per the
  design rules.

### 2026-12-26: Translation demo page (released)

- `/demo/translation` (also `/ko`, `/es`) replays the visitor's side of translation on a
  copy of the trip calendar page. It uses saved text (`src/content/translation-demo.json`),
  so there is no Gemini request, no Firestore, and no daily limit. Unlisted and `noindex`.
- Four scenarios: not translated, English changed later, fails then works, limit reached.
- It uses the same language island as the live pages, so it follows any restyle. The
  segment test also checks the demo's texts.

### 2026-12-27: Quicker footer arrival (released)

- On the footer the iPad settles, the papers land and the text turns digital about
  a third faster, and the index card travels less than half as far (`mat.ts`).

### 2026-12-27: Footer papers start apart (released)

- The text papers on the footer iPad now start scattered around their places, some
  to the left and some to the right, instead of all outside the left edge of the
  window. They travel a shorter way and arrive one after the other (`mat.ts`).

### 2026-12-27: Softer background dots, and a hero that reacts to the cursor (released)

- The dots on the paper pages (home, About, projects) are now mixed about a
  third of the way from their old gray to the page color, in both themes. One value, `--dot` in
  `paper.css`, sets them everywhere.
- In the home hero the dots grow, darken a little and part slightly around the cursor
  (`HeroDots.tsx`, `dotLens.ts`). They sit on the same grid and use `--dot` and
  `--color-fg-subtle`. Off for touch and reduced motion, which keep the CSS dots.

### 2026-12-27: Paper slides onto the footer iPad (released)

- As the footer is uncovered the iPad shifts a little to the left into place, then
  the text papers slide in from outside the left edge of the window, slightly
  askew, and straighten on the iPad (`mat.ts`). The letter, resume, portrait and
  stickers stay still. Reduced motion shows everything in place.
- The Spanish "Email" label on the About card is now "Correo", since "Correo
  electrónico" wrapped (`translation-corrections.json`).

### 2026-12-27: Paper design on About and every project page (released)

- About, the case studies and the play pages now sit on the home page's dot-grid
  paper (`PaperPage.tsx`, `pages.css`) and end on the cutting mat. `FooterSwitch`
  picks the footer by path. The work board and blog keep the dark footer.
- A case study's summary (`Brief`) is a taped index card folded behind itself.
  "Read more" unfolds it, and reduced motion opens it at once. Until the script
  has measured it, CSS shows the closed height, so nothing jumps on load.
- About opens with one 5 by 3 card, `BioCard`, with the name, role, bio and
  contact links. It replaces the page header, the Contact section and
  `ContactGrid`. The wording is unchanged, so saved translations still match.
- Pictures and videos are prints, cut-outs lie on a sheet of paper, quotes are on
  yellow paper, and the Zeto demos are in a phone. `mdx/index.tsx` sets the
  material of each component. The styles apply only inside `.pg-sheet`.
- On the footer mat only the text on the iPad moves as it comes into view. The
  letter, resume, portrait and stickers stay in place, and can still be dragged.
- Checked in Chromium only, not in Safari, Firefox or on a phone.

### 2026-12-26: Italics in Korean translations (released)

- The Korean Emerald Necklace map page failed twice: a closing `_` does not end italics
  when a Korean particle follows it, so the check refused the text. Gemini is now told
  to write italics with `*`. Six of six test runs passed, against one of three before.
- Correction for one VendorPass sentence on when contact details unlock.
- All other pages are translated and saved in Korean and Spanish.

### 2026-12-26: Hand-written translation corrections (released)

- `src/content/translation-corrections.json` overrides saved translations. Each entry
  is the exact English text and the wording to show instead, and applies on every page
  with that text. If the English is edited, `scripts/test-translation-segments.mts`
  fails until the correction is updated or removed.
- First Korean fixes: the Zeto name paragraph, one Zeto learning, and one wording for
  "AI decision" on all four case studies.
- A visitor can now start 25 translations a day (was 10).

### 2026-12-26: Visitor-triggered translation, live (released)

- A ko/es page with untranslated text shows a notice with a "Translate this page"
  button (`TranslationNotice`), which replaces the message under the language
  control. The result is stored in Firestore for every later
  visitor. Covers projects, experiments, and now About. Picking a language only
  switches; it no longer starts or waits for a translation.
- Only readable text goes to Gemini. `translate-segments.ts` finds it by position,
  including component props (captions, labels, diagrams), and swaps the translation
  into the English file. Layout, links, and media cannot change. Replaces the
  whole-file translation and `mdx-validate.ts`.
- Stored text by text, so editing one paragraph leaves the rest translated, shows
  that paragraph in English with a notice, and costs only that paragraph.
- **New text props must be added to `TEXT_KEYS`.**
  `node --experimental-strip-types scripts/test-translation-segments.mts` reports
  any that are missing.
- A translation is refused if a number, link, or emphasis changes. A dead request's
  lock expires after 6 minutes. A page stops after 3 failures a day, a visitor after
  10 requests a day (25 since the corrections update). `rateLimits.expiresAt` is now a
  timestamp, which the expiry policy needs.
- Model is `gemini-3.8-flash`; `gemini-2.5-flash` is deprecated.
- Fixed labels in Brief, PhaseFunnel, ZoomSequence, and the demo frame moved to the
  message files. The mock app interfaces in the Zeto piece keep a few English lines.
- Real Gemini runs pass every check: Zeto, Oria, About, and VendorPass in Korean and
  Zeto in Spanish, 15 to 49 seconds a page. Style notes and terms for each language
  are in `LOCALE_STYLE` (`gemini.ts`). The checks cover numbers, links, emphasis, and
  added quotation marks, not meaning, so read each page after it is translated.
- App Check uses reCAPTCHA Enterprise (now called Fraud Defense). The site key must be
  created in `daechankimdesign-2026` and match in App Check and `apphosting.yaml`.
- Tested on the live site: the button translates, saves to Firestore, and a new visitor
  gets the saved page. A local dev server stops at Firestore (no credentials).

### 2026-12-26: Reduced motion no longer breaks hydration (released)

With "reduce motion" turned on in the system settings, every page logged a React
hydration error and was rendered a second time in the browser.

- **Cause:** framer-motion's `useReducedMotion()` reads the setting on the first
  client render. The server cannot know it, so markup that depends on it differed.
- **Fix:** all components now use `src/lib/useReducedMotion.ts`, which is false on the
  server and while hydrating, then switches right after. **Do not import framer's hook.**
- A motion element that is on the page at load and stays mounted needs
  `key={motionKey(reduce)}`. Without it, it can stay at opacity 0 or finish its entrance
  (filters, top bar, Zeto chat, payment slider, screen set, zoom image).
- Under reduced motion, the hero text and `SequenceReveal` items now appear with no
  fade or rise. Nothing changes when motion is allowed.
- **Not covered:** the nav island (`UniversalNav.tsx`) has never followed the setting and
  still slides in.

### 2026-12-26: Home as paper on a green cutting mat (issue 36)

The cut-out portrait is on Storage as
`media/home/hero/portrait-sticker.webp` (uploaded 2026-12-26). If it ever fails to
load, the footer shows the plain portrait instead.

- **Scope.** The paper look is home only. Every other page, `/project` included, keeps
  its look and the dark footer. The top bar, island, and filter changes below are
  site-wide. `FooterSwitch` picks the footer by route.
- **Page.** Paper grain and a dot grid (`.pp-sheet`). The hero itself is unchanged.
- **Work tiles.** Prints with a thin white border, each at its own small angle,
  lifting on hover. Below `lg` the filters are a strip of paper in the page color
  instead of blended text. Both sit behind the `paper` prop on `WorkBoard`.
- **Footer.** A cutting mat whose grid runs up under the page. The footer copy
  lands on an iPad as paper strips and an index card, then turns into selected
  text boxes on the same grid. They can be dragged and resized by the corners. The
  letter, the resume, and the portrait (About) lie beside it. The iPad stands
  upright below 1600px and lies on its side above.
- **LinkedIn and GitHub.** Now stickers on the mat (`SocialStickers.tsx`), each with
  a handwritten `/daechankimdesign` label, and gone
  from the top bar on every page. `GithubNavMenu`, with its second link to this
  site's repo, is removed.
- **Work filters.** No longer sticky, on home and `/project`: they scroll away with the
  page. On desktop the discipline list now sits right under the types and opens
  downward, instead of being pinned to the bottom of the window.
- **Language and theme.** Moved from the nav island to the top right corner, each in
  its own island, on every page (replaces the 2026-12-23 placement). On home they show over the hero
  too, where only the logo stays hidden. The island now holds just Work, About, and
  Resume. The translation message moved with them, under the controls.
- **Top bar.** On a phone it fades out once the mat scrolls up to it, so the logo no
  longer covers the footer text (`data-mat-top`, set in `mat.ts`).
- **Files.** All in `src/components/paper/`: `mat.ts` (layout, arrival, resizing),
  `thing.ts` (picking up and dragging), `surface.ts` (textures, painted once when
  idle, no image files), `paper.css` (every class prefixed `pp-`).
- **Text.** New `Footer.letterTag` message in English, Korean, and Spanish.

### 2026-12-26: New resume in English and Korean, shown as two papers (awaiting owner review)

Not yet released. Both PDFs are on Firebase Storage (`media/about/resume-en.pdf`
and `media/about/resume-ko.pdf`, uploaded 2026-12-26, both return 200). The old
`media/about/resume.pdf` must stay until this is live.

- **Two resumes.** English (1 page, US Letter) and Korean (3 pages, A4). The
  Korean file leaves out pages 4 and 5 of the original (the career description).
  `RESUME_URLS` in `src/lib/links.ts` replaces `RESUME_URL`, and `/api/resume`
  takes `?lang=en|ko`. Nav and hero links point at the page language's file;
  Spanish uses English.
- **Peek.** Both papers slide up together. The page language is in front, the
  other sits 30px left and 22px higher behind it. Each has a handwritten index
  sticker, labeled in the page language. Hovering the back paper lifts it far
  enough to read its title. A click on either opens that one.
- **Full view.** One edge line at the top with both stickers standing on it. The
  gray sticker switches: that resume slides up from the bottom over the open one.
  Scrolling back to the top returns to the peek, as before.
- **Files.** `ResumeModal.tsx` decides the state of each paper;
  `resume-sheet.css` holds all positions, timings, and colors. The sheet no longer
  mirrors the love letter's code, only its scroll thresholds.
- **Dark mode.** Pages are still inverted, but the portrait on the Korean resume
  is copied out and laid back on top so it stays a normal photo.
- **Text and analytics.** Labels, Download, and Open in new tab are translated
  (`Resume` messages). `resume_downloaded` and `resume_opened_new_tab` now carry
  `lang`.

### 2026-12-26: Hero, header, and footer in Korean and Spanish (awaiting owner review)

- **Text.** The home hero (headline, intro, buttons, wall notes, photo captions,
  lightbox), the header's GitHub menu, and the footer were hard-coded English.
  They now come from `src/i18n/messages/` (`Hero`, `Letter`, `Gallery`, `Footer`,
  and two `Nav` keys). The English text is unchanged. Footer dates follow the
  page's language. Highlights are tags inside the messages, so each language
  places them where its word order needs.
- **Kept in English:** the love letter itself, and the name and title printed on
  the ID card and the resume.
- **Korean line breaks.** `break-keep` on the hero and footer text, so words are
  not split across lines.
- **Console error on language switch.** React warned about the theme script each
  time a switch rebuilt the layout. `InlineScript` renders it as inert text in
  the browser (Next's documented fix). The server HTML still runs it before paint.

### 2026-12-23: Language control in the nav island (awaiting owner review)

Not yet released. Issue #35.

- **Control:** `LanguageToggle.tsx` sits beside the theme toggle. It shows EN, KO,
  or ES at rest and all three on hover, keyboard focus, or a tap, and hides when
  the island collapses to dots. Only one of the two controls is open at a time.
  Their shared open and close behavior is in `useNavDisclosure.ts`, which also
  gives the theme toggle a proper tap to open.
- **Switching:** `useLanguageSwitch.ts` holds the logic moved out of
  `SettingsModal`, including the on-demand translation request. Path, query, hash,
  and scroll position are kept. The hash is restored after the switch, because the
  `/en` redirect drops it and Next's route cache can double it or bring back an old
  one. A locale change rebuilds the layout, so keyboard focus is put back on the
  control.
- **Board filter:** the Home board now writes `?f=` to the URL as `/project`
  does. Before, a filter chosen on Home was not in the URL and could not survive a
  switch. The `syncUrl` prop is gone.
- **Phones:** below 768px the Work item shows only its section ("Experiment"),
  inactive items become dots while a control is open, and item padding is 10px
  instead of 12px. The controls open on press or focus there, not on hover, since
  the narrowing island would slide the other control under a still mouse. At 375px
  the island is at most 345px wide (Spanish, at rest).
  Its accessible name keeps the full "Work /Experiment".
- **Removed:** `SettingsModal.tsx`, the gear, `SHOW_SETTINGS`, and unused message
  keys. The untranslated notice no longer mentions Settings, and Korean and Spanish
  have the six missing `WorkTags` labels.
- **Verified** in `next dev`: all six language pairs on each route type, mouse,
  keyboard, simulated touch, dots, light, and dark. The translation request and its
  messages were not exercised, since App Check is not configured locally.

### 2026-12-23: Live Emerald Necklace map in the demo frame (awaiting owner review)

Not yet released. Issue #33.

- **Embed:** the map project now frames `https://www.emeraldnecklace.org/#map`
  instead of the GitHub Pages copy. No client markup, token, or signed URL is in
  the repo, and nothing loads from the client's site before Launch. The closing
  sentence now says the demo is the live map.
- **Launch URL:** `SandboxEmbed` puts the `cb` param before any `#hash`. After it,
  the param became part of the hash and broke the anchor.
- **Landing on the map:** the client's Framer site reaches `#map`, then resets to
  the top while it starts up. For embeds with a hash, the frame re-applies the URL
  at 0, 500, 1500, and 3000ms after load, and stops once the reader clicks into
  it. No reload and no history entry. VendorPass and GroupCal have no hash and
  behave as before.
- **Newsletter popup:** the client's site opens its own popup over the map on
  launch. It cannot be suppressed from outside the frame.
- **Posters:** `live-map-desktop/tablet/mobile.jpg` replace the `app-shot-*.png`
  posters, on Storage (curl 200). The old files stay there, since the released
  page still uses them.
- **Verified** in headless Chromium: the map is at the top of the frame in all
  three devices, on a 4x slower CPU, and at 375px. Explore Map opens inside the
  frame.

### 2026-12-23: Password block stays within the protected article (awaiting owner review)

Not yet released. Issue #34, `ProtectedContent.tsx` only.

- **Position:** the password block was `position: fixed` in the center of the
  screen, so it covered the open demo and the footer area. It is now sticky
  inside the article wrapper: it holds the middle of the screen while the article
  is in view, and stops 140px below the article's top (`RAMP_PX`, where the blur
  reaches full strength) and at its end. A first version that scrolled away with
  the article was replaced at the owner's request. A `min-h-[28rem]` on the gated
  wrapper contains the block when an article is short.
- **Blur edges:** the veil now reaches past the article's sides and end (20px on
  phones, 40px from `md`) and fades out over that distance, so blurred images no
  longer end in a straight cut at the column edge.
- **Removed:** the full-screen scrim, `role="dialog"` with `aria-modal` (now a
  labelled region), and autofocus. The block is often below the fold when it
  appears, and a focused field there would swallow the reader's scroll keys.
- **Verified** in `next dev` with a 100px scroll sweep at 375, 768, 1024, and
  1440px: 0px outside the article, and a constant screen position while the
  article is in view.

### 2026-10-12: Reddit evidence on Zeto; unused face files removed (awaiting owner review)

Not yet released (after `4d83b5f`).

- **Reddit:** the Research paragraph is split. After the r/personalfinance
  sentences comes the coded say/want/value board (`research-say-want-value.jpg`,
  already on Storage, curl 200) as an `MDXImage` with click-to-zoom, then one
  sentence quoting a poster who "pay[s] the minimum repayment fee" on a 23
  percent personal loan, which leads into the interviews. The "$20000" in that
  post is local currency, so the copy says "25 and in debt" without a figure.
- **Removed:** `interview-face-a` to `-d` deleted from Storage by name (now
  404; never referenced by `4d83b5f`), and `media-src` 56 to 59 deleted. No
  prune run.
- **Owner decisions:** interviewee ages and degrees stay in the labels.
- **Deleted:** the original collage with participant names,
  `research-interviews.jpg`, removed from Storage (404); the local original moved
  out of `media-src` to `../media-private/` so a sync cannot re-upload it.

### 2026-10-12: Zeto mockups, journey map pan, interview sequence, sankey pool (released)

- **Animated mockups:** `PaymentSlider` (the Make Payment slider, alerts raised
  and dismissed per stop) and `ZetoChat` (explanation, typed question, streamed
  answer, highlights, then the CTA, looping), built in code, not screenshots.
  Each rises in on first view, then plays. The Minimum stop holds 3.8s.
- **Journey map:** `JourneyMap` = `ScrollImage` + a four-part legend row.
  `ScrollImage` now pans at every width (no swipe strip that catches the
  scroll), only while the whole frame is on screen, with the frame height
  capped at 55svh and the width always the full column. Lens desktop only.
  Furniture's blueprint shares the change.
- **Interview sequence:** `ZoomSequence`, the 01 to 04 zoom from the review
  demo (notes, highlights, insights, all interviews), with an in-frame timed
  label and click to pause. Images `interview-seq-*` (media-src 52 to 55),
  with ages, degrees, and a health mention pixelated.
- **Research sankey:** step 00 "Community observation" is one large input band
  the full height of the chart, narrowing into 01; the rest is drawn at half
  height, centred on it.
- **Quote:** `PullQuote`, the Interviewee 02 line set larger than display type.

### 2026-10-12: Interview calls open the Zeto interview animation; real notes for Interviewee 02 (awaiting owner review)

Not yet released.

- **Intro image:** the interview-call collage with participant names
  pixelated (the Meet name label, the call title, and a second tile's label;
  the owner's own label kept), `media-src` 60 → `research-interviews-anon.jpg`,
  uploaded with `scripts/upload-media.mjs` explicit mode and curl-verified 200.
- **`ZoomSequence`** (built in a parallel session) takes an optional `intro`
  image ({ src, alt, width, height }). It prepends an "Interviews" step
  (3200ms) on the first step's frame. The image fades in over the empty board
  and out in place, then the first notes layer fades in (extra 0.45s delay).
  On every loop the last step's layers fade first and the intro comes back
  (0.7s wait). Layer `from` values in MDX are unchanged; the component shifts
  them. Reduced motion skips the intro (shows the last step, still).
  This replaced a first pass with four face bubbles, at the owner's request.
  The bubble files (`media-src` 56 to 59, `interview-face-a` to `-d` on
  Storage) are unused now.
- **Interviewee 02's real notes** replace the two retyped note cards: the
  column cropped from the full interview board with the age line and the
  therapist mention pixelated, `media-src` 61 → `interview-02-notes.jpg`
  (1202x2190, 628 KB), curl-verified 200. Shown as an `MDXImage`, so it is full
  column width with click-to-zoom. The caption names the interviewee by career
  stage only. (In `ImageFrame` default mode a lone portrait card shrinks to its
  aspect fraction of the track, about 307px here, too small to read.)
- **Quote:** the Interviewee 02 `Dek` is now `<PullQuote>`, a component from the
  parallel session, swapped at its request.
- **Anonymity, per the owner:** faces are never matched 1:1 to interview
  content. The intro never moves toward a column, and it fades out before any
  notes appear. The board layers and the notes crop have ages, degrees, and
  the therapist mention pixelated.

### 2026-10-12: Zeto and furniture copy sweep, same rules as Oria (awaiting owner review)

Not yet released. MDX copy only; no facts or media changed.

- **Zeto:** 28 sentences, alt texts, and UI strings with a colon or semicolon
  rewritten, now zero (several were introduced in the 10-11 pass). Interview
  note alts now read "A note from…" instead of "Insight: …"; the untested
  paragraph lists its open questions in first person. Highlights stay at two.
- **Furniture:** 23 colon or semicolon sentences rewritten, now zero.
  Highlights eight down to one ("Acting the service out taught more than
  analyzing it."); the three design directions are a plain list. Removed
  "X, not Y" slogans ("The convention is broken, not the person", "not a
  bolt-on", "not just screens", "not by SKU", "performed, not diagrammed"),
  the figurative "Boston stages a small disaster" and "the service almost
  defined itself", and "instability, not taste" (it read against the
  taste-first service). Brief summary no longer repeats the title. Blueprint
  caption describes the scroll-linked pan instead of telling the reader to
  scroll. Participant quotes unchanged.

### 2026-10-12: Oria copy sweep for colons and other automated patterns (awaiting owner review)

Not yet released. Oria MDX copy only; no facts or media changed.

- **Colons and semicolons:** 17 sentences, captions, and alt texts that leaned
  on a colon or semicolon rewritten as plain sentences, now zero. The owner
  flagged "too many colons" (e.g. "has barely changed: recruit participants,
  …"). The campaign is now called "Reclaiming Our Space" without its
  colon subtitle, with topic names in quotes and "a campaign on Oria" instead
  of "Oria runs".
- **Related patterns:** captions no longer open with a fragment label ("The
  institution side in one pass."); "built out of conversations, not
  assumptions" and "not Oria's" contrasts, the announce-then-list "Three
  parties hold three different things", the "make…, make…, make…" triplet, and
  doubled adjectives removed. "Audio and all" dropped from the admin caption
  (the story in the video is a video).
- **Highlights:** four down to one, on the stakeholder finding "What ate their
  time was collecting and analyzing the stories."
- **Structure:** the Brief summary no longer echoes the title (16 institutions,
  the Lakeland campaign by name; Brief stays an accordion); analytics split
  from the ownership paragraph; the tools and stack sentence moved out of the
  teller paragraph to its own paragraph before Learnings.
- **Still open from the 10-11 review:** the admin video shows a failed
  transcript and a Private story being published, the teller video shows an
  unfilled "Campaign Title / by Organization" and a cropped logo, and the
  submission screens show one public checkbox where the copy describes public,
  community-only, or private. Owner to confirm the visibility options,
  per-campaign agreements, and whether "no AI interpretation of stories" is a
  rule.

### 2026-10-11: Zeto close review applied (awaiting owner review)

Not yet released. Copy and props in the Zeto MDX only; the `JourneyMap` block
(being built in a parallel session) is untouched.

- **Highlights:** ten highlighted lead-ins down to two (the minimum-payment
  decision in The Product, "What is still untested" in Learnings). The owner
  does not want every first line highlighted.
- **Slider:** stop labels swapped to match card-issuer terms: $1,920.45 is
  now "Statement Balance", $3,587.70 "Full Balance". Statement stop moved from
  `at` 0.56 to 0.66 so its longer label clears "zt0 Suggestion" (desktop and
  375px checked). Warning reads "in interest" instead of "more". Chat
  `basedOn` says 2 source documents, matching the two listed.
- **Copy:** Brief summary now names the interviewee instead of repeating the
  title (Brief stays an accordion); role "Sole product designer"; research
  names r/personalfinance, fixes the dangling opener, says why investing and
  saving were set aside, and ties the choice to Interviewee 02; funnel stage
  "Validation" is now "Narrowing"; "not information" reconciled (general
  information is abundant, information about this account is not); features
  paragraph cut to the features actually shown; journey paragraph covers all
  four parts; screen captions that repeated the prose removed; brand note
  moved to the top of The Product; Learnings rewritten so they no longer
  repeat "the person sets the amount".
- **Still open (Figma, then a manual upload):** `received-screen.png` still
  shows the old $873.87 saving (should be $4,742.34 at 22.99% APR). The streak
  copy on `home-screen.png` / `streak.png` says "full payment", which the
  assistant's $400 suggestion would break; "on-time payment" would agree.
  Interviewee ages (03 is 30 and 2 to 3 years out, 04 is 29 and 5 to 7 years
  out) need the owner's check. (The `JourneyMap` caption, an instruction to
  the reader, was reworded in the parallel session.)

### 2026-10-11: Reviewer feedback pass on the hero and case studies (awaiting owner review)

Not yet released; staged with the earlier 10-10 work. Previous versions of the
edited MDX and the hero are saved in `review-demo/backup-2026-10-11/`.

- **Thesis:** hero and footer copy changes were reverted at the owner's
  request; both keep their original wording.
- **Openings:** new `Brief` MDX component, a bordered summary box on
  `surface-subtle`: one sentence, with Problem / AI decision / Result / Role
  behind "Read more". Closed, it shows a faded peek of the first row (84px,
  masked); opening measures the height, animates max-height, reveals the
  remaining rows staggered, and turns the chevron (double rAF on close so the
  collapse animates from "none"). Replaces About, Outcome and the closing Role
  section on Zeto, Oria and furniture; the key image follows the box. Summary
  sentences no longer open with "I".
- **Panel colour token:** `--color-surface-panel` / `--color-hairline-panel`
  (light #f5f5f5 / #d9d9d9, unchanged; dark #1c2128 / #30363d, blue-grey one
  step above the canvas) on the summary box, ImageFrame, ScreenSet,
  MacbookFrame, TrustTiers, and the ProgressiveImage / ScrollImage loading
  backdrop. Replaces the warm surface-subtle and the footer-well surface-sunken
  there in dark mode.
- **Zeto:** research cut to the sankey (equal-step widths), three plain
  sentences, interviewee notes and the quote; six boards and the journey map
  dropped. Payoff figures removed from prose and the CompareBars chart removed;
  numbers live on the screens only. A consistent 22.99% APR set for the Figma
  screens is in `review-demo/index.html`. The untested section names the open
  AI design questions.
- **Oria:** 16 partners and an October 2025 to March 2026 timeline (About page
  too); leads with the Lakeland campaign; ownership per the owner: the
  collection is the institution's asset and downloadable, each teller keeps
  their story and sets its visibility, public or community-only licenses Oria;
  Gemini drafts are edited in place like any question; the two-users section
  names the screen decisions; no reference to the mobile app work for now.
- **Furniture:** "validated" removed; no "led end to end"; a team of three,
  with the teammates on recruiting and interview notes; the AI framing names
  the inferred style tags and the editable assumed room; the template-copy
  mobile screens are dropped.
- **Experiments:** Sucholary naming and the Interpret / Outline labels made
  consistent; the VendorPass human-in-the-loop line moved up to the tiers.
- Open items needing the owner (timeline, Lakeland numbers and quote, Gemini
  review flow, ownership terms, test-answer screenshots, furniture team, the
  conversational AI case study, 3x screen exports, PDFs) are listed in
  `review-demo/index.html`.

### 2026-10-10: Animated diagrams, transparent-image fixes, project copy review (awaiting owner review)

Not yet released: staged in the working tree for the owner to review via the
local `review-demo/` build (git-excluded in this clone) before pushing `live`.

- **Diagrams** (`src/components/mdx/diagrams/`): `StepFlow` (a process as
  boxes and arrows, one row or compared rows, optional loop line, or
  `connector="none"` chips), `PhaseFunnel` (phased hypotheses as a narrowing
  funnel with verdicts), `CompareBars` (one small bar chart per measure, direct
  labels, one emphasised option). CSS-driven build-up (`diagram.css`): the
  figure gets `data-shown` on scroll-in and parts transition by `--i` index,
  EASE_OUT and DURATION mirrored from `lib/motion.ts`; reduced motion shows
  them complete. Monochrome, with `--hl` (the bold-lead-in marker) on the key
  step. Shared label class lives in `styles.ts`, not the client
  `DiagramFrame` (a constant exported from a client module reaches server
  components as a client reference). 12 placed: Zeto 4 (phases, statement vs
  monitoring, journey in the board's sampled colours, payoff bars), Oria 3,
  Oria web 2, furniture 3.
- **Transparent images:** `ProgressiveImage` kept its `bg-surface-subtle`
  loading backdrop after load, which showed through transparent PNGs (phone
  corners, UI exports) as a grey box, dark in dark mode. It now clears on load.
  `ImageFrame` and `ScreenSet` cards sit on white (dark-text UI exports stay
  legible in dark mode); `ScreenSet` items take `bare` for exports that draw
  their own card. `ScrollImage` gains `background` (furniture blueprint is a
  transparent PNG with black lines).
- **Image fixes:** Oria `submission.jpg` was declared 1600x1000 but is
  1767x960 (sides cropped); furniture mobile pair and desktop taste pair now
  side by side instead of ~800px-tall singles; boards on padded white.
- **Copy sweep** (all four projects, per the owner's voice rules): em-dashes,
  second person, prose contractions, inline bold on names, figures of speech.
  Participant quotes unchanged. Open questions for the owner are listed in
  `review-demo/index.html` (Oria partner count 12 vs 16 on the product's own
  landing screen; consent caption "community" vs "organization"; Zeto slider
  headers; storytelling project still all placeholders).

### 2026-10-09: Zeto case study, hypothesis narrative and original images

- **New section, "Hypotheses, and how each was tested"**, in three phases that
  follow the project's own documentation order: (1) choosing, not knowing,
  tested by coding community threads and mapping 8 insights to 5 challenges;
  (2) information, support and confidence, tested by four interviews across
  career stages (insights coded afterwards, not set beforehand); (3) credit
  card debt, from one interview, narrowing the how-might-we. The old Problem
  and Research sections fold into it. The Approach now shows where the
  features came from (Confidence / Information / Personalized board).
- **Originals replace the crops.** 28 new files in
  `media-src/projects/zeto-…/` (13 to 40), uploaded and curl-verified 200:
  full-resolution research boards, the user journey at 5000px (from the
  13576px original), clean screen exports, separate streak / score /
  transactions components, the four slider stops in a row, the brand mark, and
  a transparent hand mockup as the hero. Files 00 to 12 are no longer
  referenced (left on Storage).
- Source material (Original images, Research, presentation) is cleared by the
  owner to show. The draft chat frame with different payoff figures
  (`Frame 1597880975`) is deliberately not used.

### 2026-10-09: Home hero rebuilt as an ID card on a wall of taped papers

Replaces the hero's cover-flow carousel. Prototyped first as a standalone
HTML page (never committed, since deleted) and iterated with the owner.

- **The wall (`src/components/hero/HeroWall.tsx` + `wall.ts` + `hero-wall.css`).**
  Five taped items on an imaginary wall: three polaroids (lightbox), the love
  letter's envelope (the owner's `EnvelopeGraphic`, opens the letter like the
  CTA) and a folded resume (opens the resume sheet like the CTA). Slots are
  shuffled on every visit; side papers fan outward so their bottoms (and
  captions) swing away from the card. Handwritten polaroid captions and wall
  notes with self-drawing arrows ("Love letter / to design", "Resume"), placed
  per arrangement clear of the card, the papers, the nav and the headline.
  Hover: a TiltedCard-style spring tilt (amplitude 26, scale 1.2, damping 30 /
  stiffness 100 / mass 2), and the tape peels off while hovered and is laid back
  on leave. Fully fluid: everything is sized off the wall's width (cqw), so the
  composition scales as one piece.
- **The ID card (`HeroIdCard.tsx` + `lanyard.ts`, three.js).** A rope-constrained
  card on a printed lanyard, adapted from a lanyard component: drops in from
  above the page on the sub-text beat, swings away from a hovering cursor (one
  push, then a 2.2s rest so it never keeps popping), and a click flicks it into
  the wall and then goes to About. A shadow-only wall plane catches its shadow
  and stops a flicked card. It trails the page on scroll (parallax 0.3). The
  face reads name > role > "Get to know me →". three.js loads as its own chunk
  via dynamic `import()`, and every shader is compiled with `compileAsync`
  before the first frame. The camera's near/far are fitted tightly around the
  scene: with near = 0.1, the tall mobile hero put the camera so far back that
  the depth buffer lost the card face to the body behind it (blank white card).
- **Sequence (`HeroHeadline.tsx`).** Lines 1 to 3 each tape a photo, the sub
  text drops the card, and the CTAs arrive with the envelope and the resume.
  The old deck timer is gone; the beat counter drives everything.
- **Media: `/api/hero-media/[file]` (new).** Firebase Storage sends no CORS
  header (a WebGL texture needs a readable image) and serves everything with
  `cache-control: private, max-age=0`, at 1.7 to 3.8s to the first byte. The
  route relays an allowlist of hero files from our own origin with a one-year
  immutable Cache-Control. New right-sized files, uploaded to
  `media/home/hero/` and curl-verified 200: square crops `*-sq160/sq320.jpg`
  (4 / 12KB, were 42 to 59KB), card photo `impact-sq320/sq480.jpg` (16 / 34KB,
  was 98KB), lightbox portrait `impact-1400.avif` (233KB, was the 3.5MB
  original). See docs/MEDIA-PIPELINE.md.
- **Font.** Nanum Pen Script via next/font (`--font-hand`), used ONLY for the
  wall's handwriting: the one exception to the sans-only rule, chosen because it
  also covers Korean.
- **First load.** The home board no longer marks its first tile `priority`
  (it sits below the hero there; /project keeps it).
- **Removed.** `CoverFlow.tsx`, `HeroCoverFlow.tsx`, `HeroImageStack.tsx` (its
  `HeroStackItem` type moved to `HeroGallery.tsx`) and the CoverFlow-only
  `.preserve-3d` utility. The shadcn `--color-foreground/background` bridge
  tokens in globals.css are now unused (left in place).
- **Not yet verified:** the deployed site (needs a release), and real-device
  feel of the drag / flick / hover on touch screens.

### 2026-09-14: New case study — Zeto (BJAK design challenge)

- **New `src/content/en/projects/zeto-proactive-ai-for-credit-card-decisions.mdx`**
  — "A credit card assistant that prices a payment before it is made." A concept
  for a proactive AI finance assistant: it monitors card usage, raises a rising
  balance before the statement closes, and prices each payment option at the
  moment of the decision. `status: concept`, `org: BJAK Design Challenge`,
  tags Product Design / Design Research / AI Experience, `tools: Figma`.
- **Written from the design-challenge deck, not pasted from it.** The source was a
  20-slide presentation; the write-up follows the same section spine as the other
  case studies (About, Outcome, The Problem, Research, The Approach, The Journey,
  The Product, Role, Learnings) in the site's prose voice.
- **13 images, cropped from the deck.** The deck exports as flat 1920x1080 slides
  with no separable assets, so the embedded JPEGs were extracted and the visuals
  cropped out of them. Staged in `media-src/projects/<slug>/` and uploaded to
  `media/projects/<slug>/`; all 13 verified 200 (see docs/MEDIA-PIPELINE.md).
- The user-journey map is a `<ScrollImage>` (wide), same treatment as the ISHO
  service blueprint.

### 2026-09-14: Fixed a corrupt dev prerender manifest

- `.next.nosync/dev/prerender-manifest.json` held a complete JSON object followed
  by the tail of a longer, different write, so `JSON.parse` threw at char 521 and
  **every route 500'd in `next dev`**, including `/`. A torn write, most likely
  two dev servers running against the same `distDir`. Deleted; Next regenerates
  it. Nothing in the repo was at fault, and the deploy was never affected.

### 2026-07-26: Resume opens in a PDF viewer modal

- **New `src/components/ResumeModal.tsx`** — `ResumeProvider` + `useResume()`,
  mounted in the locale layout inside `LoveLetterProvider`. Same modal grammar as
  the love letter (portal to `<body>` at z-50, canvas panel, Xmark + Escape +
  click-outside, `documentElement` scroll lock because this site scrolls on
  `<html>`), minus the envelope choreography: a document should arrive at full
  size, not peek and grow.
- **It IS the love letter's sheet.** First attempt was a centred floating panel
  and looked wrong: the browser PDF viewer's own toolbar sat on top and the frame
  was far taller than the page, leaving a big dark letterboxed void. Rebuilt as a
  mirror of `LoveLetterModal` — same constants (`PARTIAL_VW` 60 / `MOBILE_VW` 100
  / `PARTIAL_VH` 36 / `GROW_AT_PX` 40 / `CLOSE_AT_PX` 320 / `PEEK_DROP_PX` 44),
  same 3° tilted peek rising from the bottom edge, same click-or-scroll to grow
  full, same wheel/touch gestures and pull-to-close, same sticky Xmark, same
  bottom fade, no dim overlay.
- **The page renders NATIVELY, not in an iframe.** `react-pdf` 10.4.1 (pdf.js
  5.4.296) draws the single US Letter page (verified: `/Count 1`, `MediaBox
  [0 0 612 792]`) into a `<canvas>` in the sheet's own content column, plus a
  TEXT layer and an ANNOTATION layer. That removes the browser PDF viewer's
  toolbar and dark backdrop at the root — the first iframe attempt showed both,
  which is what made it look wrong. Being real DOM, wheel/touch bubble to the
  scroller, so the peek-to-grow gesture works while the text stays selectable and
  the resume's links stay clickable.
  - The wrapper was chosen over raw `pdfjs-dist` for three things this document
    actually needs: RenderTask cancellation (the sheet resizes at the 640px
    breakpoint and StrictMode double-mounts), the text layer, and the annotation
    layer — the resume carries a real DOI link that a bare canvas would render as
    dead pixels, a regression from the iframe. Weight was NOT the reason: the
    wrapper is 309KB over a `pdfjs-dist` install of 35.8MB either way.
  - Loaded via `next/dynamic` + `ssr:false` (`ResumeDocument.tsx`), so pdf.js is
    fetched on FIRST OPEN, never on first paint.
  - `pdf.worker.min.mjs` is referenced as `new URL(..., import.meta.url)`;
    Turbopack emits and resolves it with **no `next.config` entry** and no
    `public/` copy (which App Hosting would not serve anyway).
- **NEW `src/app/api/resume/route.ts` — a same-origin proxy, and it is load-bearing.**
  pdf.js FETCHES the bytes, unlike the iframe which merely navigated a frame, so
  CORS suddenly applied. The Storage endpoint answers the OPTIONS preflight with
  `access-control-allow-origin: *` but sends **no such header on the actual GET**,
  so the browser blocked the read and pdf.js reported
  `UnknownErrorException: Failed to fetch`. Confirmed with
  `curl -sD - -H "Origin: http://localhost:3000" "<RESUME_URL>"`. Fixing it at the
  bucket needs gsutil/gcloud (unavailable — see docs/MEDIA-PIPELINE.md), so the
  route streams the file from our own origin instead. Only the VIEWER uses it;
  the nav/hero anchors and "Open in new tab" still point straight at Storage,
  since plain navigations never needed CORS.
- **Presentation pass:** sheet width 60vw -> **80vw**; the content column is
  UNPADDED so the page runs flush to the sheet's edges (the action row carries its
  own padding instead); the page's drop shadow is gone, since a flush page has no
  edge for a shadow to describe.
- **Dark mode inverts the page** (`dark:[&_canvas]:invert dark:[&_canvas]:hue-rotate-180`),
  so the resume reads light-on-dark with the rest of the site instead of glaring
  white — in the peek AND the full view. `hue-rotate(180)` puts hues back after
  `invert` flips lightness, so it is a dark page with light text rather than a
  colour negative. Scoped to the CANVAS: the text and annotation layers sit above
  it and are transparent, so inverting them would flip the selection highlight for
  nothing. react-pdf writes `background-color: white` INLINE on `.react-pdf__Page`,
  which a class cannot beat, hence `dark:!bg-[#0d1117]`.
- **Download button added**, pointing at `/api/resume?download=1`; the route sets
  `Content-Disposition: attachment` for that param and `inline` otherwise. This is
  the only reliable way to offer a download — the `download` attribute on an `<a>`
  is IGNORED cross-origin, so a link straight to Storage can never force a save.
  (The eslint `no-html-link-for-pages` rule is disabled on that one line with a
  reason: it is a file download from a route handler, not a page navigation.)
- The column width is measured in a **callback ref, not an effect**: ResizeObserver
  delivery is tied to the browser's rendering steps, which a backgrounded tab
  never gets, so waiting on its first callback left the page unrendered until the
  tab was looked at (observed directly). The observer now only handles later
  resizes. Same shape as LoveLetter's `ref={setScrollerEl}`, and lint-clean.
- Verified live: worker `200`, `/api/resume` `200` (63,122 bytes), canvas bitmap
  1280x1656 for a 640px column (2x DPR, crisp on retina), `.react-pdf__Page`
  width 640 = the column exactly, text layer populated with the resume's text,
  annotation layer carrying 1 live link (`https://doi.org/10.5281/zenodo.8292270`),
  no iframe, and no console errors.
- The sheet mechanics are DUPLICATED from `LoveLetterModal`, not shared: the
  letter's sheet is entangled with its highlight-timing contexts
  (`LetterFullContext` / `SettledContext`), so extracting a common `<BottomSheet>`
  is a worthwhile follow-up rather than a change to make without being able to
  watch the letter afterwards. Both files say so; if one changes, change both.
- **Triggers stay real links.** The nav pill and hero CTA remain
  `<a href={RESUME_URL} target="_blank">`; only a plain left-click is intercepted
  (`e.preventDefault()`), and modifier-clicks fall through. So middle-click,
  cmd-click, "copy link address", and a no-JS visit all still reach the file.
  `NavItem.onClick` / `LinkButton.onClick` were widened to receive the event.
- **iOS caveat:** Safari and some in-app webviews refuse to render a PDF inside
  an iframe and leave it blank, so the modal is never the only route to the file
  — an "Open in new tab" link sits under the sheet at all times.
- Analytics: `resume_opened` with a `source` ("nav" / "hero") replaces the old
  `resume_downloaded` / `hero_resume_cta_clicked` click events;
  `resume_downloaded` now fires from the modal's open-in-new-tab link, where it
  is actually accurate.
- Verified live: clicking nav Resume mounts the dialog (navigation cancelled),
  `iframe src` carries `#view=FitH`, `<html>` overflow locks to `hidden` on open
  and releases on Escape. NOT verified: the rendered PDF and its on-screen size —
  the Browser pane reported `document.hidden: true` / viewport 0x0, so `dvh`
  resolves to 0 and the iframe never fetched. Worth an eyeball in a real window.

### 2026-07-24: Light canvas to cool slate #F8FAFC

- **Light `--color-canvas` / `--color-background` `#FFFFFF` -> `#F8FAFC`** in the
  `@theme` block, plus `viewport.themeColor` (light) in the locale layout and the
  styleguide / design-rules swatch captions. Dark mode untouched.
- `src/lib/theme.ts` needed NO edit: `applyResolvedTheme` already reads
  `--color-canvas` back off `<html>`, so the browser-chrome colour followed the
  new value automatically (verified meta `#f8fafc` light / `#161b22` dark).
- Verified live: body `rgb(248, 250, 252)`; ink 15.93:1; the light marker still
  reads 13.78:1 under `#1E1E1E`.
- **Both modes are now COOL** (slate light, GitHub-blue dark), so the neutral
  greys (`surface` `#E3E3E3`, `hairline` `#D9D9D9`, `surface-subtle` `#F5F5F5`)
  sit correctly in light again — the warm/cool mismatch flagged for the earlier
  cream and blush canvases is resolved on the light side. The DARK neutrals are
  still warm greys (see the dark entry below); that one is open.
- **`fg-muted` darkened `#757575` -> `#6F6F6F` to restore AA.** On the lighter
  white canvas `#757575` cleared 4.5:1; on `#F8FAFC` it fell to 4.40:1, under the
  floor for 16px body text, and it carries real copy (secondary text, meta values,
  inactive nav). `#6F6F6F` restores **4.80:1** on the canvas and **4.61:1** on
  `surface-subtle` (the slug notice boxes, SettingsModal hover) — the only two
  light surfaces muted text actually sits on. Dark `fg-muted` (`#A5A29D`) is
  unchanged; the swatch captions were updated.
  - Checked and NOT an issue: muted-on-`surface` (`#E3E3E3`, 3.92:1) and
    muted-on-`hairline-faint` (`#ECECEC`, 4.25:1) fail numerically but are
    unreachable — `bg-surface` in light is only the 8px nav dot (no text) and
    SettingsModal's selected row (which uses `text-fg`), and `hairline-faint` is
    border-only.
  - Verified live after a reload (CSS HMR had served a stale value): all 22
    `text-fg-muted` nodes compute `rgb(111, 111, 111)`.

### 2026-07-24: Dark palette re-based on GitHub-style blues; green marker

Replaces dark mode's warm near-black neutrals with a cool blue-grey set. Light
mode is untouched throughout.

- **Canvas `#1B1A19` -> `#161B22`** and **footer `#1B1A19` -> `#0D1117`**, in the
  `[data-theme="dark"]` block, the no-JS `prefers-color-scheme` fallback, the
  browser-chrome colour (`THEME_META_COLORS` in `src/lib/theme.ts` +
  `viewport.themeColor` in the locale layout), and the styleguide / design-rules
  swatch captions.
- **The footer now RECEDES** (`#0D1117` under the page's `#161B22`) instead of
  matching the page exactly, so the page card reads as the lit surface. The step
  is subtle by design (1.09:1); the `hairline-t` divider still carries the seam.
- **New `--color-surface-sunken` token.** Light `#F5F5F5` (identical to
  surface-subtle, so nothing shifts); dark `#0D1117`. The MDX `ImageFrame`
  default panel switched from `bg-surface-subtle` to `bg-surface-sunken`, and
  `.surface-invert` now derives its dark canvas from the SAME token
  (`--color-canvas: var(--color-surface-sunken)`) — so framed screenshots on
  project slug pages and the footer match by construction, not by two hexes kept
  in sync by hand. `bg-surface-subtle` was deliberately NOT repointed: WorkTile,
  HeroImageStack, SandboxEmbed and the slug notice boxes all share it.
- **Dark `--hl` is now `rgba(74, 222, 128, 0.26)`** (#4ADE80), replacing the gold
  `rgba(228, 179, 76, 0.28)`. rough-notation's 2 overlapping strokes compound to
  ~0.45 effective, keeping the `#e8e6e3` ink at **4.58:1** over the mark (AA needs
  4.5). 0.28 drops to 4.25, so 0.26 is the ceiling. Text on the new canvas:
  fg 13.9:1, fg-muted 6.8:1.
- **Single-sourced the dark palette.** Every dark value is now declared exactly
  once, as a private `--dark-*` custom property on `:root`; the
  `[data-theme="dark"]` block, the no-JS `prefers-color-scheme` mirror, and both
  `.surface-invert` dark scopes only MAP those onto `--color-*` (no literals).
  Changing a dark colour is a one-line edit and the mirror can no longer drift.
  `--dark-*` is private by convention (not in `@theme`, so Tailwind emits no
  utilities for it); anything needing a dark value at runtime reads the resolved
  `--color-*` off `<html>` instead.
- **`THEME_META_COLORS` deleted** (`src/lib/theme.ts`). `applyResolvedTheme` now
  reads `--color-canvas` back off `<html>` AFTER stamping `data-theme`, so the
  browser-chrome colour follows the CSS palette automatically instead of being a
  duplicated hex pair. `getComputedStyle` resolves the `var()` chain to a literal
  (verified: `#161b22` dark / `#fff` light). Guarded: if the value reads empty
  (stylesheet not applied), the SSR-rendered tags are left alone rather than
  blanked. `viewport.themeColor` in the locale layout necessarily stays a literal
  — it is static metadata evaluated at build time.
- `HL_COLOR` (`src/lib/highlight.ts`) is unchanged: it is only the pre-CSS
  fallback and must stay equal to the LIGHT theme's `--hl`.
- Verified live (computed values): body `rgb(22,27,34)`, footer `rgb(13,17,23)`,
  ImageFrame panel `rgb(13,17,23)` — panel and footer compare EQUAL; light panel
  still `rgb(245,245,245)`; `--hl` `#4ade8042` in dark / `#fde7698c` in light with
  all 6 marks plus the hero circle painting `rgba(74,222,128,0.26)`; theme-color
  metas `#161b22`.
- **Open item:** the dark neutrals (fg `#E8E6E3`, hairline `#383633`, surface
  `#2E2C29`) are still the WARM greys from the near-black palette and now sit
  against cool blue-greys. Contrast is fine; the hue mismatch is cosmetic. Slate
  companions (e.g. `#E6EDF3` / `#30363D` / `#21262D`) would complete the re-base.

### 2026-07-24: Replay the page entrance on a theme change; toggle refinements

- **Content re-reveal** (`src/components/ContentReveal.tsx`, wired in
  `PageTransition.tsx`): changing the resolved theme now replays the page's
  on-load entrance (the `Reveal` cascade, the hero card flights, cover-flow, the
  rough-notation highlight) over the newly themed background, the way a reload
  does. Mechanism: a `key` bound to a replay counter wraps the content inside the
  page card; a theme change bumps the counter, remounting the subtree so every
  child's `initial -> animate` runs again. The wrapper is `display: contents`, so
  layout is unchanged and only the card's content (not the card bg / seam /
  shadow) remounts. It fires only on a genuine change, not the post-hydration
  settle (the first effect adopts the theme already stamped on `<html>`), and opts
  out under reduced motion (the theme swaps with no remount). A remount is
  reload-like, so any live embeds / iframes on project pages reload on a theme
  toggle.
- **Toggle now rightmost** (`UniversalNav.tsx`): pill order is
  **Work · About · Resume · [theme]** (moved from leftmost). The collapse
  gap-cancel margin flipped from `marginRight` to `marginLeft`, so Resume sits
  flush to the pill's right edge when the toggle hides.
- **Toggle icon + behavior** (`ThemeToggle.tsx`): the device option uses the iMac
  icon (`AppleImac2021`, was `Computer`); selecting any option now commits AND
  collapses the expanded row; the dark option's hover rotation reversed.
- Verified on the dev server: a `data-theme` flip remounts the content subtree
  (old nodes detached, fresh nodes mounted), dark tokens applied (`bodyBg`
  `#1b1a19`, `fg` `#e8e6e3`), and a light-return frame caught the cascade
  mid-replay (headline in, sub-text and CTAs not yet revealed). tsc + eslint clean.

### 2026-07-24: Move Resume + theme toggle into the UniversalNav pill

- **Pill layout** (`UniversalNav.tsx`) is now **[theme] · Work · About · Resume**.
  `NavItem` gained an `external` variant (renders `<a target="_blank">` + the
  `resume_downloaded` PostHog event) so Resume rides the same collapse/dot,
  hover-slide, and label-measure machinery as the route items — it collapses to
  a dot like About (never "active").
- **Theme toggle moved** from the top bar (`GlobalNav`) into the pill, leftmost.
  It is NOT a `NavItem`, so the pill's scroll-collapse never turns it into a dot;
  instead a `collapsed` prop **hides it entirely** (width 0) in the dots state and
  it returns when the pill expands (hover / top / footer). Colors switched from
  the header's difference-safe grays to pill tokens (`text-fg-muted` → `text-fg`),
  since the pill isn't `mix-blend`.
- **Collapsed icon = resolved theme** (sun/moon), even in device mode — the
  desktop (`Computer`) icon only appears when the toggle hover-expands to its
  three options (Desktop / Light / Dark). Added `useResolvedTheme()`
  (`ThemeProvider.tsx`) — a `useSyncExternalStore` over a `MutationObserver` on
  `<html data-theme>` — so the collapsed icon tracks a device-mode OS flip too.
- **GlobalNav** trimmed to logo + Contact (theme + Resume removed, unused imports
  dropped).
- Verified: pill renders theme(sun) · Work · About · Resume(external), GlobalNav
  right group = Contact only, tsc clean. (The scroll-collapse hide is a boolean
  gate mirroring the proven dot system; the preview pane wouldn't trigger the
  collapse for a live capture.)

### 2026-07-22: Dark mode (device default, three-way toggle, dark marker)

- **Theme engine** (`src/lib/theme.ts`, `src/components/ThemeProvider.tsx`):
  mode is `device | light | dark`; only explicit light/dark persists in
  `localStorage("theme")`, absence means follow the device. A blocking head
  script (Next 16 preventing-flash recipe) stamps `<html data-theme>` plus
  `color-scheme` before first paint. Mode state is a module store consumed via
  `useSyncExternalStore` (navHover pattern), hydration safe with no
  setState-in-effect. Device mode tracks live OS changes.
- **Tokens** (`globals.css`): the `@theme` block stays the light theme; a
  `:root[data-theme="dark"]` block re-scopes every token. Dark canvas is a warm
  near-black `#1b1a19` (deliberately not pure black), ink `#e8e6e3`, plus dark
  values for muted/subtle/hairline/surface and the shadcn bridge pair. A
  `prefers-color-scheme` block covers no-JS. New `--color-hairline-faint`
  token (`#ececec` light / `#2c2a28` dark) replaces the UniversalNav pill's
  hardcoded border hex. `@custom-variant dark` keys `dark:` utilities off the
  attribute. The footer's `.surface-invert` re-scopes in dark to MATCH the
  page canvas exactly (`#1b1a19`); the hairline-t divider carries the
  separation, since a near-but-not-equal dark read as an accident.
- **Marker recolor**: the highlight is now the CSS variable `--hl`
  (translucent yellow in light, quieter gold `rgba(228,179,76,0.28)` in dark;
  0.28 keeps even rough-notation's double-stroke overlaps AA behind body text).
  rough-notation writes stroke as a presentation attribute, so one global CSS
  rule (`svg.rough-annotation path`) recolors every mark live; `.hl-circle`
  reads the same variable. JS `HL_COLOR` remains only as the library fallback.
- **Toggle** (`src/components/ThemeToggle.tsx`, mounted first in GlobalNav's
  right group): collapsed shows the active mode's icon; hover or focus springs
  the row open to all three (Computer / SunLight / HalfMoon, iconoir), each
  icon with its own hover animation (sun rotates, moon tilts, monitor nods).
  Bare icon row in the difference-safe grays because the header is
  mix-blend-difference; placed leftmost so expansion never shifts
  Resume/Contact. Radiogroup semantics, i18n labels (en/ko/es), PostHog
  `theme_changed`.
- **Hardcoded color fixes** for dark: CoverFlow card backing + side veil
  `bg-white` to `bg-canvas`, and its reflection fade used `hsl(var(--background))`,
  a variable that never existed (broken in both themes), now
  `var(--color-canvas)` + `color-mix`. ImageFrame scrim and WorkTile hover veil
  now `color-mix` off tokens. SandboxEmbed bezel pinned `#1e1e1e` (device
  hardware, like MacbookMockUp); in dark it lifts to the surface token with a
  hairline ring so the demo frame stays distinguished from the dark canvas
  (a ring, not a border: the p-3 == BEZEL width math must not change). `body::before` top fade rebuilt from
  `color-mix` canvas stops. `viewport.themeColor` added per scheme.
- Verified on the dev server: token flip, marker recolor, veils, pill,
  footer, toggle state machine (light / dark / device with storage), light
  mode pixel-identical to before.
- **Post-review hardening** (multi-agent adversarial review, 10 confirmed
  findings fixed): cross-tab storage sync (a second tab now follows a toggle
  made elsewhere); toggle hover/focus coordination (a pending hover-collapse
  can no longer hide a keyboard-focused radio, and blur respects a hovering
  pointer); init script splits its storage read so blocked-storage contexts
  still get the data-theme stamp; `applyResolvedTheme` also rewrites the
  `theme-color` metas so mobile browser chrome follows explicit choices, with
  a ThemeProvider mount sync for stored preferences; SettingsModal scrim
  `bg-black/20` (fg-based scrim inverted to a bright wash in dark);
  styleguide and design-rules color tables now caption light and dark hex.

### 2026-07-14: "More work" section on project detail pages

Every case-study / play detail page now ends with a **More work** grid: three
tiles from the board, minus the piece being read, plus a "View all" link back to
`/project`.

**Where it lives, and why it matters.** `<MoreWork>` renders INSIDE
`.content-column-narrow` as a sibling of `<article>`. That one placement earns
three things for free: it inherits the article's left edge (no spacer or offset
math), it inherits the 768px cap (the grid can never bleed past the column), and
it stays outside `<article>` — which is load-bearing, because `SideDocumentTab`
scroll-spies `article :is(h1, h2, h3)` with an id, so a heading with an id inside
`<article>` would leak into the reader's table of contents. Verified at runtime:
the spy selects only the article's own sections.

**Geometry.** 2 columns at the content width, NOT the board's 12 (a 12-col grid
squeezed into 768px renders ~232px tiles). A case study spans both columns
(768px), a play piece takes one (368px) — so tiles are slightly *larger* than on
`/project` (339px) despite the narrower column. Measured live: 768 / 368 / 368,
left-aligned with the article, zero overflow.

**Why exactly 3.** A case study needs both columns, so a run of plays between two
case studies must be even or CSS leaves a half-column hole. `leadWithCaseStudy`
guarantees index 0 is a project, so 3 always renders as one clean
`[case study] / [play, play]` row. 4 works only by luck of the current mix; all 5
holes on a play page.

**`leadWithCaseStudy` is now exported and PURE** (`src/lib/mdx.ts`). It used to
hoist in place inside `getWorkBoardItems`, which is `cache()`d — `MoreWork`
filters that shared per-request array and re-leads the copy, so mutating it would
have reordered the board for every other consumer on the page. `/project`'s order
is unchanged (verified).

Motion: `RevealOnView` wraps the heading only (wrapping the grid would nest its
transform above each `RevealTile`'s, doubling the motion and skewing the
measurement that drops the stagger for below-fold tiles). No `priority` on tiles —
they lazy-load, confirmed, so they never compete with the article's LCP.

i18n: added `Nav.moreWork` + `Nav.viewAll` to en/ko/es (next-intl throws on a
missing key, so all three are mandatory). `WorkBoardClient` was deliberately NOT
refactored — the two grids have different geometry, so there was nothing to share
beyond `WorkTile`/`RevealTile`, and leaving it alone keeps `/project` at zero
regression risk.

### 2026-07-13: Custom domain live + PostHog analytics shipped to production

**Domain.** Connected `daechan.kim` (registered at Squarespace) to App Hosting.
Removed the Squarespace default A/CNAME/HTTPS records; added the App Hosting apex
A record (`35.219.200.201`), the `fah-claim` TXT, and the `_acme-challenge` CNAME
for cert issuance. Apex verified and serving over HTTPS with a valid cert. The
`www` redirect is not set up yet.

**PostHog.** The automated installer (PR #19) merged analytics into `main` only,
so it never deployed (`live` was 7 commits behind). Merged it into `live` and
released. Integration: `posthog-js`, `instrumentation-client.ts`, `/ingest`
reverse-proxy rewrites in `next.config.ts`, project token in `apphosting.yaml`
(public), and `capture()` calls in GlobalNav/LoveLetter/WorkTile/etc.

**Critical fix.** next-intl's `proxy.ts` matcher did not exclude `ingest`, so it
rewrote `/ingest/*` to `/en/ingest/*` and 404'd every analytics request (silent
zero-capture). Added `ingest` to the matcher negative-lookahead. Verified on live:
`/ingest/static/array.js` returns 200, `/ingest/flags` returns real PostHog JSON,
config.js loads with the token on every page, no console errors.

**Also shipped** (pending local work committed in the same release): résumé link
now points to the Firebase Storage PDF, nav "Contact" is an internal
`/about#contact` link, about-page gallery uses the `render/` stack variants,
`upload-media.mjs` handles PDFs.

Cleanup deferred: the installer committed ~1,600 lines of its own wizard docs
under `.claude/skills/integration-nextjs-app-router/`.

### 2026-07-08 — Reveal footer: switch to fixed, add hysteresis

Two fixes to the reveal footer:

1. **It wasn't actually revealing** — it behaved like a normal footer scrolling up
   with the page. **Root cause (a CSS cascade-layers trap):** the footer carries
   `.hairline-t`, which is defined **unlayered** as `position: relative`. Tailwind's
   `sticky`/`fixed` utilities live in `@layer utilities`, and unlayered rules beat
   layered ones — so `.hairline-t` silently forced `position: relative`, defeating
   BOTH the earlier `sticky` and the `fixed` attempt (the footer stayed in flow and
   scrolled; the `margin-bottom` just opened a white gap above it). Fix: an
   **unlayered, higher-specificity** rule `footer.reveal-footer { position: fixed;
   inset-inline: 0; bottom: 0; z-index: 0 }` that wins over `.hairline-t`. The
   `<footer>` is now truly **fixed at the viewport bottom** (`z-0`, behind the
   `z-10` page card), and the page card's `margin-bottom` (the footer's height) lets
   it lift to uncover the stationary footer. Footer height is measured by a new
   **`FooterReveal`** client component (`ResizeObserver` → `--footer-reveal-h`,
   consumed by `.reveal-content`); fallback `70vh` keeps it reachable pre-JS.
2. **The word reveal reset too soon on scroll-back.** Replaced the near-absolute-
   bottom trigger with **hysteresis keyed to the footer's own height** (responsive):
   play when the footer is ~90% uncovered (`distFromBottom ≤ 0.1·footerH`), reset
   only once it's scrolled back to ~15% uncovered (`> 0.85·footerH`) — so a small
   scroll-up no longer kills it.

Files: `Footer.tsx` (fixed), `layout.tsx` (`reveal-content` + `<FooterReveal/>`),
`globals.css` (`.reveal-content` margin), new `FooterReveal.tsx`, `SequenceReveal.tsx`
(hysteresis). `PageTransition` rounded-b + shadow unchanged.

### 2026-07-08 — Reveal-from-underneath footer (all pages)

The universal footer now sits UNDER the page: the opaque page card lifts/slides up
over the final footer-height of scroll to uncover a stationary footer beneath it.

- **Mechanism (pure CSS, self-sizing, no JS measurement):** the `<footer>` becomes
  `sticky bottom-0 z-0` (in flow, natural height, `mt-24` removed). `sticky bottom-0`
  pins it to the viewport-bottom band throughout the scroll (shifted up within its
  containing block), where the content wrapper (now `z-10`) covers it; the card lifts
  off it over the last footer-height of scroll and it un-sticks seamlessly at the end.
  No ResizeObserver, no `--footer-h` var, no first-paint jump; auto-sizes per locale.
- **Rounded lift edge:** `rounded-b-[28px]` + a tight downward `shadow` go on the
  `PageTransition` motion.div — the only element that owns the opaque `bg-canvas`, so
  its clipped bg reveals the footer at the seam. (An outer wrapper's radius wouldn't
  show under the square inner bg.)
- **Word animation retimed:** `SequenceReveal` gained a `trigger="bottom"` mode — a
  rAF-throttled at-bottom detector that plays the headline+lede reveal ONLY once the
  footer is fully uncovered, and replays each time you return to the bottom. The
  **Contact / Resume / © line is now static** (plain elements outside the sequence),
  visible from first paint. `total` 7 → 5.
- **Removed the bottom edge-fade** (`body::after`): the viewport bottom is now always
  the dark footer, which a white dissolve would haze. Top nav fade (`body::before`)
  unchanged.
- **Sticky-safety:** every added style (`z-index`, `relative`, `border-radius`,
  `box-shadow`, `margin`) is sticky-inert — none create an overflow-clip or transform
  containing block — so the home ProjectCoverFlow pinned decks, the sticky "Projects"
  h3, and the About rails keep pinning, and `useScroll` progress is unchanged.
- Files: `layout.tsx`, `PageTransition.tsx`, `Footer.tsx`, `SequenceReveal.tsx`,
  `globals.css`. `tsc`-shaped changes are lint-clean.

### 2026-07-08 — Home: free the footer (stop snapping the sandbox)

The footer was getting stranded — scrolling to the bottom sprang back up to the
section above. **Cause:** with `scroll-snap-type: y proximity`, the last snap
target was the **sandbox** `.snap-section`, which sits only ~0.5 viewport above
the page bottom (`sandbox + footer − viewport ≈ 420px`). That whole tail is
inside Chrome's proximity snap zone, so releasing near the footer snapped back to
the sandbox. Removing the footer's own `align: end` (per an earlier request) left
it with no competing rest point, so it stranded every time.

**Fix:** dropped `snap-section` from the Sandbox `<section>` (`SandboxCarousel.tsx`),
so the sandbox + footer are now a free-scrolling tail. Snapping remains on the
hero, project 01, and project 02. No footer snap is reintroduced. (Trade-off: the
sandbox no longer snaps into place vertically — it's a horizontal strip, so that
was never essential; the alternative — keeping the sandbox snap — would require
giving the footer its own snap rest, which we don't want.)

### 2026-07-08 — Selected Work: cover-flow visual refinements

- **Project meta to the top-left.** The pinned project title/tags/Details no
  longer vertically centres — it now sits at the top of the left column (`pt-32`,
  just below the sticky "Projects" heading at `top-24`); the deck stays centred.
  (`ProjectCoverFlow.tsx`: the sticky block dropped `flex items-center`; the deck
  column is now its own `flex h-full items-center`.)
- **Taller, viewport-responsive images.** Card height is now **viewport-height
  based**, not a fixed px: `CoverFlow` needs a numeric px `itemHeight`, so
  `PinnedProjectDeck` measures `innerHeight` (desktop-only path → stable) and
  passes `itemHeight = round(innerHeight * 0.7)`, recomputed on resize; the deck
  box is `h-[80svh]`. `itemWidth` stays fixed (760) so height tracks the viewport
  while width still responds to the column via CoverFlow's own width-scaling
  (deriving both from vh at a fixed aspect would let width-scaling cap the height
  and defeat the vh response; the trade-off is the 16:9 image crops a bit more
  horizontally as the card gets taller). The pin/snap math is unaffected (it keys
  off `pinRef` height, not the deck box).
- **#ffffff overlays, not black** (`CoverFlow.tsx`, affects both decks): card
  background `bg-black` → `bg-white`; border `white/10` → `black/10`; and the
  off-centre dim changed from `filter: brightness(0.5)` (darken → black) to a
  white veil (`bg-white` overlay, opacity 0 centred → 0.5 off-centre) so side
  cards fade toward the canvas instead of going dark.

### 2026-07-08 — Selected Work: deck rests on a straight image (per-image snap)

The scroll-linked cover flow was resting at FRACTIONAL positions (a card caught
mid-flip, angled). Now the deck snaps to whole images: at rest exactly one card
faces straight (0° tilt).

- **`ProjectCoverFlow.tsx`** — replaced the continuous
  `pos = useTransform(scrollYProgress, [0,0.9], [0,last])` with a rounded target
  + spring:
  ```
  const target = useTransform(scrollYProgress, (v) =>
    Math.min(Math.max(Math.round(v * last), 0), last));   // integer for ANY scroll
  const pos = useSpring(target, { stiffness: 260, damping: 34, mass: 1, restDelta: 0.001 });
  ```
  `round()` yields an integer at every scroll position, so at rest `pos` settles
  on an exact integer → the centered card's rotation is exactly 0° (proven, and
  browser-independent). During scroll the spring chases each new integer, which
  reads as the deck flipping through images. Damping 34 is just past critical
  (2·√260 ≈ 32.25) so it eases INTO straight with no overshoot/wobble.
- Chose this JS approach over CSS per-image scroll-snap markers: the marker
  approach's straightness depends on the UA proximity threshold (tilt dead-zone
  on stingier engines) and risks mandatory-snap traps (unreachable footer /
  oversized inter-section gaps). JS rounding adds NO page-scroll snap points, so
  those traps are structurally impossible; the section-level proximity snap is
  untouched. (Design chosen via a 3-lens design workflow + math proof.)
- Untouched: CoverFlow.tsx, the horizontal sandbox deck, and the mobile /
  reduced-motion FallbackStack (flat images, no pos pipeline).
- ⚠️ **Runtime verification pending.** Types/lint are clean and the design is
  math-proven, but this session's dev environment degraded (RAM/disk limits —
  repeated dev-server OOM/deaths) and a competing dev-server lock blocked live
  in-browser testing. During debugging the pinned deck appeared frozen on image
  0 on a throwaway server; that server had a partially-deleted Turbopack chunk
  cache, and a clean build serves HTTP 200 with the correct markup — so the
  freeze is believed environmental, not a code defect. Confirm in a healthy dev
  server: scroll through a project and check the image always rests straight and
  the deck still advances image→image with scroll.

### 2026-07-08 — Home: per-section scroll snapping

The index page now **snaps to each section** — hero, project 01, project 02,
sandbox — as you scroll (desktop, fine pointer).

- **`globals.css`** — `scroll-snap-type: y proximity` on the scroll container
  (set on both `html` and `body` to cover either resolving as the scroller),
  gated to `(min-width: 1024px) and (pointer: fine)`. A `.snap-section` utility
  sets `scroll-snap-align: start` + `scroll-margin-top` (clears the fixed bar).
- **`.snap-section`** applied to the hero (`page.tsx`), each project article
  (`ProjectCoverFlow` — both the pinned and fallback variants), and the sandbox
  section (`SandboxCarousel`).
- **Why proximity, not mandatory:** projects 01/02 are multi-viewport *pinned*
  cover-flow regions. `mandatory` would make everything between two section
  snap points unreachable — you could not stop on images 1..n; the scroll would
  jump straight to the next project. `proximity` snaps firmly at the section
  boundaries while leaving the in-project image scroll (and the footer) freely
  reachable. Verified: a mid-pin scroll rests freely (not yanked to the next
  section), confirming the pinned decks are not trapped.
- Scoped safely: only `.snap-section` elements are snap targets, so other routes
  (project detail, about, …) are unaffected even though the type is on `html`.
- Verified: `scroll-snap-type` active at desktop width; 4 snap targets with
  `align: start`; mid-pin scroll stays free; no console errors. (A real
  trackpad/wheel gesture can't be simulated in the headless preview, so the
  final snap *feel* is best confirmed by you in the browser.)

### 2026-07-08 — Selected Work: scroll-linked vertical per-project cover flow

The home "Selected Work" section now shows each project's images as a **vertical
cover flow** (the sandbox's Apple-style 3D deck, re-oriented to the Y axis),
**driven by the page's own scroll** (not a separate, hover-captured wheel).
Each project is **pinned** to the viewport for a tall scroll region; scrolling
advances the deck through that project's images, and when the last image centres
the pin releases and the page flows on to the next project — one continuous
scroll motion ("Model B" — one deck per project). Clicking the centred card
opens the case study (`/project/[slug]`); the meta is pinned in the left column.

- **`CoverFlow.tsx`** — added two props:
  - `orientation` (`horizontal` default | `vertical`): vertical drives cards
    along Y with `rotateX` (sign-flipped). The horizontal sandbox is unchanged.
  - `positionValue?: MotionValue<number>`: an external fractional-position
    driver. When set, the deck is **controlled** by it — its own wheel + drag
    are disabled (`touch-auto`, no capture) so the page scroll drives the cards;
    the centred index is derived by rounding it (`useMotionValueEvent`).
- **`ProjectCoverFlow.tsx`** — per-project wrapper. On capable clients
  (desktop, fine pointer, non-reduced-motion) it renders `PinnedProjectDeck`: a
  tall `pinRef` region + a `sticky top-0 h-svh` inner block; `useScroll` over
  the region maps `scrollYProgress` → `[0, lastImage]` (with a brief hold at the
  end) and feeds it to `CoverFlow` via `positionValue`. Video cards (`.mp4`)
  autoplay muted/looping. Scroll distance per image ≈ `SCROLL_PER_IMAGE` svh
  (tunable). Falls back to a plain vertical image stack on **mobile /
  coarse-pointer** and **reduced-motion** (natural page scroll already reads as
  one continuous motion). SSR renders the fallback; desktop upgrades after mount
  (no hydration mismatch).
- **`FeaturedProjects.tsx`** — now just maps projects → `ProjectCoverFlow`.
- Superseded the earlier same-day hover-captured wheel version (which felt like
  a separate, disjointed scroll). The `vertical` wheel/drag path still exists in
  `CoverFlow` but is bypassed whenever `positionValue` is supplied.
- Verified: `tsc` + `eslint` clean; cold-server load, no console/server errors;
  page-scroll drives the active card `0→last` monotonically per project; project
  1 → project 2 pin hand-off flows; click-through navigates; sandbox horizontal
  deck un-regressed; mobile + reduced-motion fall back to the stack.

### 2026-07-07 — Home entrance: harmonize the hero with the slug-page motion voice

Brought the landing-page entrance into the same motion family as the project
slug page (which uses the shared `src/lib/motion.ts` tokens) — **Option A:
harmonize, don't replace the hero's signature stacking + fly-in sequence.**

- `HeroHeadline.tsx` / `HeroImageStack.tsx`: dropped both local
  `EASE = [0.22,1,0.36,1]` constants and adopted the shared `EASE_OUT =
  [0.16,1,0.3,1]` (easeOutExpo) so every hero beat shares the slug family's
  deceleration. Grew per-element settle durations modestly (subject 0.6→0.9,
  clauses 0.4→0.55, lede/CTA 0.5→0.7, card 0.5→0.6) so the sharper expo tail
  reads as a slow "settle." Kept `STEP`/`LEDE_DELAY` = 600 and the count-driven
  timeline untouched — that chain IS the hero's delay ladder (the analog of
  `DELAY.header → body → sideTab`). No new tokens: the lede/CTA reveals are
  gated by the integer `count`, so `DELAY.home*` tokens would be dead code.
- Hard constraint documented in-code: clause duration (0.55) must stay < `STEP`
  (0.6) or the stacking clauses smear.
- `app/[locale]/page.tsx`: removed the dead `delay={1}` on the Projects
  `RevealOnView`. `#work` sits below the hero's `min-h-[70vh]` section, and
  `RevealOnView` applies `delay` unconditionally on scroll-in — so the prop only
  bought a 1s blank hold before the section faded in. Now reveals promptly.
- Verified: `tsc --noEmit` clean; full home render with no console/server
  errors; reduced-motion paths untouched; adversarial 2-reviewer diff review
  returned no defects.

### 2026-07-05 — Furniture case study: migrate images off Framer CDN → Firebase

- The furniture case study was the only content still hosted on `framerusercontent.com`
  (13 refs). Downloaded all 12 originals to
  `public/projects/translate-furniture-as-a-service-to-tackle-social-phenomenon/`
  (working copies), uploaded to `media/projects/<slug>/` via `scripts/upload-media.mjs`,
  and rewrote every MDX reference (incl. the frontmatter thumbnail) to the canonical
  Firebase `?alt=media` URLs. All 12 verified `200`; page renders with zero Framer refs.
- Removed the now-unused `framerusercontent.com` from `next.config.ts` `remotePatterns`
  (takes effect on next dev restart). The project no longer depends on Framer storage.

### 2026-07-05 — Furniture (ISHO CloudLiving) case study: image alignment

- Same media↔narrative review on `translate-furniture-as-a-service-to-tackle-social-phenomenon.mdx`
  (12 images, all on the Framer CDN — no local/Firebase copies), blind-verified
  with a 12-agent pass.
- **Fixed the one placement mismatch:** the `SmId` image was captioned "Concept 03,
  a convertible bed and dining table" in **Design** but is actually the **"A Day in
  the Life" time-use diagram** — moved to **Research** (beside the Think-Out-Loud
  stimulus) and recaptioned. Design's "three directions" list is now text-only; the
  convertible-bed concept has no asset (gap).
- **Sharpened two over-claiming captions/alts:** the Service hero (`fDyY`) is a
  delivery-tracking + empty→furnished shot, not a generic "final service"; the
  Research stimulus (`cS2R`) alt now names the floor-plan layout tool.
- The other 9 images verified well-placed. Note: `4RBx` (moodboard) also contains a
  journey map that overlaps the standalone blueprint `UFFz` (left as-is).

### 2026-07-05 — Oria case study: media ↔ narrative alignment

- Reviewed every image/video in `accelerating-institutions-to-preserve-the-local-history.mdx`
  against the **actual media** (stills read directly; videos frame-extracted with
  ffmpeg into contact sheets), then blind-verified each caption with a 7-agent pass.
- **Fixed two hard mismatches:** `network.jpg` was captioned "browse public
  campaigns" but shows a neighbor *answering* a prompt (moved to the answering
  beat, recaptioned); `oria-explore.mp4` was captioned "the Oria network / live
  campaigns" but is a *full submission flow* (recaptioned honestly).
- **Broadened / corrected partials:** `oria-admin.mp4` caption now names the whole
  loop it shows; `oria-answer.mp4` recaptioned; `stories.jpg` recaptioned and its
  intrinsic size corrected to 1800×1095.
- **Deduped:** dropped `oria-archive.mp4` from the body (near-identical to
  `stories.jpg`); the file stays in the repo/Storage, just unreferenced.
- **Known gaps (assets to capture):** the "campaign creation / Gemini question
  generation" paragraph and the "ownership + analytics" paragraph have no matching
  screenshot; left text-only pending capture. Domain left as `missionoria.com` per
  owner (screenshots are on `partner.missionoria.com`).

### 2026-07-03 — Sans-only typography (drop Noto Serif)

- **Removed serif entirely.** `text-h3` (the last serif consumer — homepage
  "Projects"/"Sandbox" headings, detail-page sub-headings) now uses
  `var(--font-sans)`. `text-h2`/`text-sub-display` were already sans.
- Stopped loading **Noto Serif**: dropped the `Noto_Serif` import/export from
  `fonts.ts`, the `--font-noto-serif` variable from `layout.tsx`, and the
  `--font-serif` token from the `@theme inline` block in `globals.css`.
- Neutralized Tailwind v4's built-in `--font-serif` default via
  `@theme { --font-serif: initial; }`, so the `font-serif` utility no longer
  exists and no serif family (Georgia/Times) can be applied anywhere.
- Updated the local `/design-rules` reference labels to say Noto Sans.
- Verified against the running dev server: served CSS has 0 `Georgia`/serif
  family references; `text-h3` resolves to Noto Sans.

### 2026-06-21 — Headings Typography Swap

- **Font Family Swapping:** Exchanged the font configurations of the heading utilities in `globals.css`. The `text-h2` class now uses Noto Sans (`var(--font-sans)`), and the `text-h3` class now uses Noto Serif (`var(--font-serif)`).

### 2026-06-21 — Seamless Header Pin Transition

- **Seamless Sticky Header Crossfade:** Refactored the homepage projects section in `page.tsx` and `FeaturedProjects.tsx` to restore the standard 12-column grid layout, resolving absolute positioning sticky bugs in Chrome/Safari, while creating a seamless transition from the top header to the sticky side header.
  - Reverted `page.tsx` back to the standard grid container (section title in Columns 1-3, projects list in Columns 4-12).
  - Configured each project card's grid to be 9 columns (relative to the 9-column parent cell). Header A spans `lg:col-span-9` (covering both the middle and right columns horizontally at the top).
  - Positioned the sticky Header B in Columns 1-3 of the project card (corresponding to Columns 4-6 of the page, side-by-side with the "Projects" heading in Columns 1-3), sticky at `top-24` to align horizontally on the same line.
  - Configured the `IntersectionObserver` with a `rootMargin: "-64px 0px 0px 0px"` (exact bottom of the sticky `GlobalNav`). This ensures Header B only fades in (`opacity-100 translate-y-0`) when Header A has completely scrolled off-screen, preventing duplicate headers and creating a seamless "pinning" visual transition.

### 2026-06-21 — Scroll-Spy Project Header Transition

- **Scroll-Spy Sticky Header Transition:** Refactored `FeaturedProjects.tsx` to handle a dynamic scroll transition for each project header.
  - Rendered the project title/meta header at the top of the project spanning all 12 columns (`lg:col-span-12`), aligning horizontally on top of the images.
  - Implemented an `IntersectionObserver` in `FeaturedProjectCard` that detects when this top header scrolls above the global nav sticky boundary (`rootMargin: "-96px 0px 0px 0px"`).
  - Created a secondary, sticky side header in Column 1-3 (`lg:col-span-3 lg:sticky lg:top-36`) that fades and slides up smoothly (`opacity-100 translate-y-0`) once the top header scrolls off-screen. This side header pins on the left alongside the vertical images stack and scrolls away when the project finishes.

### 2026-06-21 — Sticky Stacked Heading & Project Headers

- **Sticky Stacked Left Column Layout:** Refactored the projects layout to align the global "Projects" section title and each individual project's header vertically on the left side of the screen as sticky components.
  - Placed the "Projects" heading in an absolute-positioned left-hand column container (`lg:inset-y-16 lg:left-0 lg:w-1/4`), sticky at `top-24`.
  - Configured each project's list item (`FeaturedProjects.tsx`) as a full-width 12-column grid. The project metadata (title, tags, Details link) is placed in Column 1-3, sticky at `top-36` (sitting directly below the global "Projects" title), and scrolls away naturally when that project's vertical image stack (in Columns 4-12) finishes scrolling.
  - Wrapped each sticky project header inside a `motion.div` to animate its entrance (`whileInView`) smoothly with a fade-and-slide motion.

### 2026-06-21 — Sticky Layout Interception Fix

- **Resolved Sticky Breakage:** Removed the `overflow-x-hidden` class from the main content wrapper in `layout.tsx` and modified `PageTransition.tsx` to apply `overflow-hidden` dynamically only during active slide transition animations. This ensures that during normal page viewing, the page container remains `overflow-visible`, restoring standard browser viewport scrolling reference and enabling all sticky elements (like the "Projects" heading and the Side Document scroll-spy tab) to function correctly.

### 2026-06-21 — Home Page Split Column & Vertical Stack Revert

- **Revert to Vertical Preview Stack:** Reverted the featured projects preview gallery in `FeaturedProjects.tsx` to a clean vertical stack of full-width images (`flex flex-col gap-6`) for smooth vertical scrolling.
- **Split Side-by-Side Section Title:** Updated the homepage projects section in `page.tsx` to use a responsive grid layout. On desktop (`lg` and above), the section title "Projects" stays sticky on the left column (`lg:col-span-3 sticky top-24`), while the projects list scrolls on the right column (`lg:col-span-9`). On mobile, it falls back to a clean vertical stack.

### 2026-06-21 — Home Page Project Preview Gallery Layout

- **Responsive Grid & Horizontal Scroll:** Restored the homepage project preview gallery to the design spec in `FeaturedProjects.tsx`. Rendered images as a horizontally scrollable flex row with snap-points on mobile/tablet (each card sized to `85vw` or `48vw` respectively) and as a side-by-side CSS grid on desktop (matching the column count to the number of project images).

### 2026-06-21 — Progressive Image Cache Hydration Fix

- **OnLoad Hydration Fallback:** Integrated a `ref` on the full-resolution Next.js `<Image>` component in `ProgressiveImage.tsx` to check if `complete` is true on mount. This ensures images that load extremely fast or are loaded from browser cache prior to React event listener attachment will correctly crossfade from the low-resolution blur placeholder to the full resolution, fixing the `opacity-0` rendering bug.

### 2026-06-21 — Top Nav Blend Mode & Contrast Refinement

- **Blend Mode & Contrast Tuning:** Applied CSS `mix-blend-difference` directly to the `<header>` element rather than the nested `<nav>` in `GlobalNav.tsx`. This avoids CSS blending isolation within the sticky header's stacking context, allowing the text and icons to blend correctly with the page canvas and scrolled contents.
- **Color Mapping for Plain White Canvas:** Selected exact element colors (`#e1e1e1` for primary logo/links and `#8a8a8a` for muted settings icon) so that when blended with the `#ffffff` canvas, they render exactly in the intended palette colors (`#1e1e1e` and `#757575` respectively).

### 2026-06-21 — Home page refinements

- **Category Heading Styles:** Changed the homepage sections ("Projects" and "Sandbox") from `h2` / `text-h2` (20px bold) to `h3` / `text-h3` (16px medium) in `page.tsx` and `SandboxCarousel.tsx` to align with the visual design hierarchy.
- **Project Spacing & Borders:** Set bottom padding to 64px (`pb-16`) and added a bottom hairline border (`hairline-b`) to each project `<article>` on the homepage via `FeaturedProjects.tsx` to define section breaks. Removed the parent wrapper's `gap-20` to coordinate spacing correctly.
- **Heading Typography Update:** Updated the `text-h3` utility in `globals.css` to use Noto Sans (`var(--font-sans)`) instead of Noto Serif.

### 2026-06-21 — Boxed 3D Rotating Text transition

- **Prevent Text Overlapping:** Refactored the `RotatingText.tsx` component to utilize `AnimatePresence` with `mode="wait"`. This enforces a clean timing gap between the exit animation of the outgoing phrase and the entrance animation of the incoming phrase, ensuring they never overlap.
- **Boxed Layout:** Placed the rotating text wrapper inside a relative, boxed inline-grid layout with `overflow-hidden` to prevent the vertical movement from invading the lines above (e.g. "Daechan Kim, a product designer") or other areas.
- **3D Flipping Board Transition:** Replaced the opacity fade with a premium 3D flipping board animation, using vertical translations (`100%` to `-100%`) coupled with 3D rotations on the X-axis (`rotateX: 75` to `rotateX: -75`), configured with a snappy out-expo easing transition. Restored color inheritance to match the main text color.

### 2026-06-21 — Home page project preview gallery

- **Server-Side Project Image Parsing:** Enhanced `src/lib/mdx.ts` to scan MDX files during the server-side data loading phase and extract up to 5 unique images (standard markdown and custom `<MDXImage />` elements) per project. Added fallback placeholder generation for stubs/projects with fewer than 3 images.
- **Vertical Stack Preview Gallery:** Refactored `FeaturedProjects.tsx` to render preview images as a vertical stack of full-width cards (`flex flex-col gap-6`) so that users can scroll through all 3-5 images vertically on the home page. All images are displayed at a consistent `16:9` ratio with scale-on-hover micro-interactions.

### 2026-06-21 — Sticky Side Document Tab outline layout

- **Side-by-side Desktop Layout:** Refactored project detail pages (`/project/[slug]/page.tsx`) and sandbox detail pages (`/sandbox/[slug]/page.tsx`) to layout content in a responsive sidebar structure on desktop (`flex-col lg:flex-row`), adding a `max-w-4xl` (`896px`) constraint to the main content container to prevent text/images from stretching too wide on wide screens.
- **Open Sidebar Navigation:** Restructured `SideDocumentTab.tsx` to render as a fully open, inline-sticky left sidebar with a `← Index` backlink (auto-detecting target route) and scroll-spy headings.
- **Scroll-Spy Indentation & Alignment:** Aligned all H2 level outline items perfectly with the backlink (0px indentation) and indented H3 sub-sections by 16px.
- **Cascading Render Warning Fixed:** Wrapped the scroll-spy heading extraction inside a deferred `requestAnimationFrame` call to resolve the React hook synchronous render warning.
- **i18n Support:** Localized the "← Index" backlink label using Next-Intl keys across English (`Index`), Spanish (`Index`), and Korean (`목록`).

### 2026-06-21 — Fix empty pages under rapid navigation clicks

- **Simplified Transition Architecture (100% Stable):** Removed the complex `AnimatePresence` and `FrozenRouter` context-freezer hacks that kept exiting routes concurrently in the DOM. These duplicated Next.js layout router context trees, causing Next.js App Router to render blank screens or empty components.
- **Entry-Only Slide Transition:** Replaced exit transitions with a robust, direction-aware entry-only slide-in animation over `0.6s`. Because only one route is ever mounted at a time, pages are guaranteed to load and hydrate with native reliability, completely eliminating the empty/blank page bug.
- **Hydration Warning Suppressed:** Added `suppressHydrationWarning` to the `<html>` and `<body>` tags in `layout.tsx` to prevent browser extensions (such as Grammarly) from triggering hydration mismatch errors by injecting attributes.

### 2026-06-21 — Premium page transitions (exit slide-in & cache)

- **Centralized exit transitions:** Moved transitions to `layout.tsx` wrapping `children` and enabled concurrent exit animations via `AnimatePresence mode="popLayout"`.
- **Symmetrical push transitions:**
  - **Forward (Home -> Projects):** Exiting page slides from `0` to `-100%`; entering page slides from `100%` to `0` (side-by-side push, no overlap, no gaps).
  - **Backward (Projects -> Home):** Exiting page slides from `0` to `100%`; entering page slides from `-100%` to `0`.
- **Immediate exit content fade:** Exiting page content fades out in `0.4s` to make the slate plain. Entering page content animates immediately without delay (`0.5s` fade-in during the slide).
- **Flat transition (No shadows):** Removed border shadow styles from the sliding slates for a cleaner flat aesthetic.
- **Resolved loading bug:** Fixed blank/empty page states by implementing `FrozenRouter` which context-freezes the `LayoutRouterContext` during page exit, preventing Next.js router slot collisions.
- **Synchronized 1.2s timings:** Both entering and exiting slides are locked to `1.2s` with identical easing, ensuring they slide next to each other at the same speed.
- **React compilation cache:** Wrapped file reads and MDX evaluations (`readDiskSource`, `readSource`, `getAllFrontmatter`, `getCompiled`) in React's `cache` to avoid duplicate reads during SSR/metadata cycles.

### 2026-06-20 — UI refinements (nav, hero, sandbox)

- **Sandbox = pinned scroll-jack carousel** (`b55e4e7`). `SandboxCarousel.tsx`
  replaces the sandbox grid: a tall wrapper pins the section (`sticky`) and maps
  vertical scroll **position** 1:1 to the track's horizontal translate, so the
  carousel advances as part of the page scroll, then vertical scrolling resumes.
  Position-driven (not wheel events) → reversing/re-entering mid-way just works.
  Native horizontal-scroll fallback under `prefers-reduced-motion`. The section
  height is `100vh + horizontal-overflow` by design.
- **Sticky top bar + portaled modal** (`2d526b8`). Header is `sticky top-0 z-30`;
  `SettingsModal` now renders via `createPortal` to `document.body` (z-50) so it
  isn't trapped beneath the z-40 nav pill by the header's stacking context.
  Stacking order: content < header(30) < pill(40) < modal(50).
- **Rotating hero + 60vh** (`208188d`). `RotatingText.tsx`: fixed prefix
  ("Daechan Kim, a product designer") + a clause that rotates through 4 variants.
  Grid-stacked so rotation never reflows; slides in from the bottom, out the top;
  reduced-motion aware. Hero `min-height` 72vh → 60vh.
- **Split universal nav** (`56952c0`). Top bar reduced to logo (left) +
  resume/contact/settings (right) — no center nav, no border, transparent. New
  `UniversalNav.tsx`: transparent hairline pill (Home/Projects/Sandbox/Blogs/About)
  that rides at the top in the first fold and docks at the bottom on scroll;
  always bottom on phones (tab-bar).

### 2026-06-20 — Phase 5: on-demand runtime translation (`4348eec`)

- **Seam:** `readSource(type, slug, locale)` in `src/lib/mdx.ts` — `en` reads
  disk; ko/es read the cached Firestore translation when `complete`, else fall
  back to English (never 404). Threaded through `getCompiled`/`getAllFrontmatter`
  and the detail/index/home pages. Detail pages dropped `dynamicParams=false`
  (en-only `generateStaticParams`) so a new locale renders without a redeploy.
- **Server Action** `src/app/actions/translate.ts`: locale/type/slug allowlist →
  App Check verify → cache check → **atomic pending-lock + windowed rate-limit**
  transaction → Gemini (`@google/genai`, `gemini-2.5-flash`) → validate → store
  `complete` → `updateTag`. Ownership-stamped lock with transactional rollback.
- **Validation** reuses the render pipeline (`src/lib/translations.ts`,
  `src/lib/mdx-validate.ts`): frontmatter preservation + **component-tag identity**
  (renamed/undefined components compile but crash at render) + compile check.
- **Firebase** modules under `src/lib/firebase/` (admin ADC, client App Check,
  anonymous auth). Deny-all `firestore.rules` (Admin-SDK only); `rateLimits`
  TTL via `expiresAt` (`firestore.indexes.json`).
- `SettingsModal` dropdown triggers translation for a missing controlled locale;
  detail pages show an "untranslated" affordance; en/ko/es message keys added.
- Also fixed a pre-existing `<figure>`-in-`<p>` hydration error via
  `rehype-unwrap-images` in the `evaluate()` pipeline.
- **Dormant** until GCP provisioning (see `STATUS.md`).

### 2026-06-20 — Placeholder content (`f4f1a9f`)

- Stub MDX for 2 projects (Oria, Preserving Local History) + 5 sandbox pieces,
  derived from the Obsidian portfolio notes. Bodies to be written later.

### 2026-06-20 — Phases 0–4 + Home (initial build)

- **Home + Footer** (`021988b`): hero, `FeaturedProjects`, sandbox grid, shared Footer.
- **Phase 4 — motion** (`d76e372`): `DisplayHeading`, `PageTransition`, `SideDocumentTab` (scroll-spy).
- **Phase 3 — MDX** (`9b0865a`, fix `5896229`): runtime MDX (`next-mdx-remote-client`),
  `rehype-slug`, `ProgressiveImage`, `VideoPlayer`, `MDXImage`.
- **Phase 2 — i18n** (`d0903cb`): next-intl v4, single `[locale]` tree,
  `localePrefix: as-needed`, `proxy.ts` middleware (Next 16 rename), `GlobalNav`,
  `SettingsModal`, English fallback.
- **Phase 1 — design system** (`d556b46`): Tailwind v4 tokens, Noto fonts, fluid
  integer-px type scale, hairline-border technique, `/styleguide`.
- **Phase 0 — foundations** (`2e9c399`, `fe4d553`): Next.js 16 scaffold, Firebase
  App Hosting backend (main/live branches), Node 22 pinned, stack research.
