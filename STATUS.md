# Status

_Updated 1 January 2027._ The current state of the site, on one page. When it changes,
edit this file instead of adding to it. What changed and why goes in `CHANGELOG.md`.

## Stack

Next.js 16 (App Router, `proxy.ts` middleware), React 19, TypeScript, Tailwind v4,
next-intl v4, framer-motion, three.js, next-mdx-remote-client, Firebase (App Hosting,
Firestore, Storage), `@google/genai`, PostHog.

## Release

- `main` is the working branch. `live` is the App Hosting branch (project
  `daechankimdesign-2026`, region `us-east4`).
- To release, run `npm run build`, then `git push origin main:live`. The rollout starts by
  itself and takes a minute or two.
- If the build stops with "next/font/google queries have exactly one entry", run it again.
- The site is https://daechan.kim. The same pages also answer at
  https://daechankimdesign-website--daechankimdesign-2026.us-east4.hosted.app.
- A rollout needs the `gemini-api-key` and `project-password` secrets in Secret Manager.

## Built

- Home, About, the Work index, the case studies and the play pages, in the paper and
  cutting mat look. The blog is a placeholder.
- Translation into Korean and Spanish, started by a visitor and saved for everyone after.
- Images resized and cached by `/api/media`. Pages cached by the CDN.
- Analytics (PostHog). Visitors in Europe are asked first, in the site menu. Elsewhere they
  are on until turned off in the footer.
- One password-protected project, checked on the server.
- Lint, tests, a build and browser tests (translation, language switch) on every pull request.

## Next

Open work is in the
[GitHub issues](https://github.com/daechankimdesign/daechankimdesign-website/issues).
Not tracked there:

1. Translate the Emerald Necklace map page into Korean, and read the Spanish pages.
2. Write `scripts/translate-mdx.mjs`, to translate in bulk without a visitor. Reuse
   `src/lib/gemini.ts` and `src/lib/translations.ts`, and skip text already saved.
3. The transparent top bar overlaps text that scrolls under it.
