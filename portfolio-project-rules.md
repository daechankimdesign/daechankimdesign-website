# Portfolio Website — Project Rules

**Apply these rules to every screen, component, and revision. Read this file before each UI task — every time, not just once.** This is the canonical source for stack, design tokens, typography, layout, motion, media, and routing/i18n. Project-specific backend/translation architecture and the build plan live in the master prompt.

---

## 1. Tech Stack & Infrastructure
- **Framework:** Next.js (App Router, standard file-based routing).
- **Styling:** Tailwind CSS (configured for the 4px spacing unit and the custom borders below).
- **Animation:** Framer Motion (performance-optimized).
- **Backend & Cloud:** Firebase (Firestore, Auth, Storage) on Google Cloud Platform (GCP); GCP also hosts AI/ML (Gemini).
- **Repository & Deployment:** Source on GitHub. Deployed via **Firebase App Hosting**, auto-building from the GitHub live branch (SSR runs on Cloud Run underneath). Classic Firebase Hosting (static-only) is not used.

## 2. Design Tokens & Core System
- **Color:** strictly the "Figma Simple Design System." Default body text `#1E1E1E`. The one exception is the paper look below, with its own few colors.
- **Contrast:** text is 4.5:1 or better in both themes (3:1 from 24px, or from 18.66px bold). `fg-subtle` is for lines, fills and disabled controls, never for text that has to be read. Use `fg-muted` for quiet text. Error text uses `danger`. A line or dot that shows a control uses `control` (3:1).
- **Spacing:** strict 4px baseline grid (4, 8, 12, 16, 24…) for all margins, padding, and gaps, unless an explicit override is requested.
- **Borders:** hairline `#D9D9D9`. *Do not* use a literal `0.6px` border — sub-pixel borders render inconsistently across pixel densities. Render a 1px-equivalent hairline via a `transform: scale()` technique or a `device-pixel-ratio` media query.
- **Icons:** Iconoir (`iconoir-react`) only. No other icon library is installed.

### Paper and cutting mat
The site is a desk seen from above. Home, About, every project page and the 404 page are a sheet of paper that slides off a green cutting mat, which is the footer. The Work index (`/project`) and the blog stay flat, with the dark footer.

| Material | Color, light and dark | Used for |
|---|---|---|
| Page | `canvas` `#F8FAFC`, `#161B22` | The page itself, with a faint 24px dot grid that runs behind the text |
| Loose paper | `--sheet` `#FDFDFB`, `#E8E6E1` | Prints, index cards, the envelope, the resume. Ink stays `#1E1E1E` in both themes |
| Yellow paper | `--yellow` `#FDE769`, `#DFCB5C` | Someone else's words |
| Blue tape | `--blue` `#4A97DA`, `#3F82BD` | Tape, and the rules on index cards (their top line is red) |
| Cutting mat | `--mat` `#1A6A55`, `#0E3A32` | The footer: grid, ruler ticks and numbers, with an iPad that holds the footer text |

- **Where it lives:** colors, shadows and textures in `src/components/paper/paper.css`, and what each component is made of in `pages.css`. The styleguide shows the colors and shadows. Do not add another paper color.
- **Light:** it comes from the top left, so every shadow falls down and to the right. Use the shared shadows (`--sh-flat`, `--sh-rest`, `--sh-held`).
- **Textures:** painted in the browser or drawn in CSS, never image files.
- **Lying flat:** in the reading column everything lies square. Only loose things are turned.
- **Settled by the owner (27 December 2026), so do not reopen:** the faint dots behind text stay, the mat has no angle lines or cut marks, dark mode keeps its current palette, and the iPad belongs on the mat.

## 3. Typography (Noto family — units in px/rem, never pt)
> The sizes and weights below differ from the code. Until [issue 98](https://github.com/daechankimdesign/daechankimdesign-website/issues/98) settles them, use the `text-*` styles in `src/app/globals.css`.

- **Global font:** Noto Sans via `next/font/google` is the default for all UI (robust, future-proof i18n). Use Noto Serif only when explicitly requested.
- **Links:** underline only, inheriting the parent text color; no color change on default or hover.
- **Scale & hierarchy** (values are literal px):
  - **Display:** 40px / Bold — see motion in §5.
  - **H1:** 28px / Bold
  - **H2:** 20px / Bold
  - **H3:** 16px / Medium
  - **Body:** 14px / `#1E1E1E`

## 4. Layout & Responsive Behavior
- **Desktop:** `.container-page` fills the screen width up to `1440px`, with `60px` padding at the sides. Reading columns inside it use `.content-column`, `.content-column-narrow` and `.measure` (all in `globals.css`).
- **Mobile (<768px):** reduce container padding to `20px`.
- **Fluid typography (mobile):** size with CSS `clamp()` against viewport width; use CSS `round()` (with a non-rounded `clamp()` fallback for older browsers) so font sizes resolve to whole-integer pixels (no decimals) for crisp rendering. Absolute minimum font size is `11px`.
- **Side Document Tab:** scroll-spy side navigation that tracks the semantic text tags from `h1` through `p` currently centered in the viewport (via IntersectionObserver with a centered `rootMargin`). Collapsible: defaults to a minimalist icon button on desktop and mobile, expanding into the indexed list on click. Expose a Boolean prop to hide it on specific pages (hidden on the `/` index/home page).

## 5. Motion & Performance (Framer Motion)
- **Page transitions (fade):** a curtain in the page color covers the old page, the route changes behind it, and the curtain fades out (`PageFade.tsx`). The nav stays in place. Back and forward, and reduced motion, skip the curtain.
- **Entrance behavior:** content fades in and rises slightly, once. The header comes first, line by line, then the body, then the side tab. Blocks further down appear as they scroll into view, with no delay. The timings are in `src/lib/motion.ts`; use those instead of new values.
- **Language switch:** Next builds the whole page again, but the reader should only see the words change. An entrance takes `useSkipEntrance` and anything the reader has changed on the page takes `useKeptState`, both from `src/lib/languageSwitch.ts`. The words change from the top of the screen down (`src/lib/textSweep.ts`): in each place the old ones are gone before the new ones appear, and the two never overlap.
- **Reduced motion:** use `src/lib/useReducedMotion.ts`, never framer-motion's own hook, which breaks hydration.
- **Performance:** animate only `transform` (x, y) and `opacity` to avoid layout thrashing. Motion must feel quick, light, and refined.

## 6. Media & Interactions
- **Image loading:** `next/image` with a progressive pattern — a **480px copy** shows first, then the image at its displayed size crossfades in. Use the `ProgressiveImage` component. `/api/media` makes both sizes from the one file on Storage.
- **Interactive elements:** every button and interactive element has a micro-interaction hover state via Framer Motion `whileHover` or Tailwind `hover:` states.
- **Clips and loops:** anything that moves by itself for more than 5 seconds has a pause button (`ClipButton` with `useClip`) and starts still under reduced motion. A silent clip says what it shows, in its `caption` or, without one, in `alt`.

## 7. Architecture, Routing & i18n
- **Sitemap / structure:**
  - `/` — Index/Home
  - `/about` — Profile/About
  - `/project` — unified **Work** index (two labeled showcases: Case Study + Play)
  - `/project/case-study/[slug]` — individual case study (e.g. `/project/case-study/projecturl01`)
  - `/project/play/[slug]` — individual play item (e.g. `/project/play/sandboxurl01`)
  - Legacy `/sandbox`, `/sandbox/[slug]`, and flat `/project/[slug]` URLs 308-redirect into the above (see `next.config.ts`). On-disk content dirs stay `projects`/`sandbox`; only the URLs and labels changed.
- **URL structure & i18n:** localized pathnames via a single `[locale]` route tree (`next-intl`, `localePrefix: 'as-needed'`). **English is the default locale and renders with NO prefix** (`/about`); other locales use an ISO 639-1 prefix — Korean `/ko`, Spanish `/es` (not `/kr`). All routes above live within this structure.
- **Controlled language list:** selectable locales are defined in one config (`i18n/routing.ts`); the language control in the top bar's right corner (next to the theme toggle) is bound to that list — users cannot request a locale outside it.
- **Slugs are never translated** — they stay English across all locales.
- **State persistence:** the active locale persists across all routing and interactions. Entering via `/ko` keeps the `/ko` prefix on every nested/dynamic route (`/ko/project/case-study/projecturl01`) and on all internal navigation automatically.
- **Missing translation:** render English content while keeping the localized URL intact; never 404. (The on-demand translation flow is defined in the master prompt.)
