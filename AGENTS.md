<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Continuing this project

Read **`STATUS.md`** before starting work. It is the source of truth for what's
built, how to release, and the next steps. Edit it when any of that changes. When
you ship a meaningful change, also append an entry to **`CHANGELOG.md`**.

Other key references: `portfolio-master-prompt.md` (the original phased plan),
`portfolio-project-rules.md` (design system + i18n rules), `docs/STACK-NOTES-2026.md`
(verified stack notes).

# ⚠️ Images & video — READ BEFORE TOUCHING ANY MEDIA

**Read `docs/MEDIA-PIPELINE.md` before you add, move, capture, or fix any image
or video.** This has broken repeatedly. The short version:

- The deploy (App Hosting) **does not serve local `public/…` paths, and its image
  optimizer is off** — verified on the live site. Only **remote URLs work**. Our own
  `/api/media` resizes them.
- ⇒ All content media lives on **Firebase Storage** (`media/…`), referenced by its
  full `?alt=media` URL, and **uploaded _before_ it is referenced.**
- **"Renders locally" ≠ "renders deployed."** Always `curl` the URL for `200`
  before calling an image task done. Upload in the Firebase console, or with
  `scripts/upload-media.mjs`, which needs the owner's go-ahead.

Full rules, URL format, per-component guidance, and the verification checklist are
in `docs/MEDIA-PIPELINE.md`.
