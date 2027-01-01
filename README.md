# Daechan Kim's portfolio

The source of [daechan.kim](https://daechan.kim), a product design portfolio in English,
Korean and Spanish. Built with Next.js, React, TypeScript and Tailwind CSS, and hosted on
Firebase App Hosting.

## Run it

Needs Node 22.

```bash
npm ci
git config core.hooksPath .githooks
npm run dev
```

Open http://localhost:3000. The second command turns on the checks that run before each
commit.

Pages work without any keys. To translate pages or open protected projects locally, copy
`.env.example` to `.env.local` and fill in the values. Saved translations need access to
Firestore, so they do not load locally without credentials.

## Check it

| Command | What it does |
|---|---|
| `npm run lint` | ESLint |
| `npm test` | Checks that translation finds every piece of text |
| `npm run build` | Production build, which also checks types |
| `npm run test:browser` | Checks that case studies survive browser translation. Needs a build and Chrome |

GitHub runs all four on every pull request.

## Where things are

| Path | Contents |
|---|---|
| `src/app/[locale]/` | Pages |
| `src/content/en/` | The case studies, play pages and About, as MDX |
| `src/components/` | Components: `hero/` for home, `paper/` for the desk look, `mdx/` for articles |
| `src/i18n/messages/` | Interface text in each language |
| `src/lib/` | Content loading, translation, media and motion settings |
| `scripts/` | Media upload, screenshots, share cards and the translation test |

Images and videos are not in the repo. They are on Firebase Storage, and must be uploaded
before a page refers to them. See `docs/MEDIA-PIPELINE.md`.

## Release

`main` is the working branch. `live` is what visitors see: pushing to it starts a release.
The steps are in `STATUS.md`.

## Guides

- `STATUS.md`: what is live, how to release, and what is next
- `CHANGELOG.md`: what changed and why
- `portfolio-project-rules.md`: design and language rules
- `docs/MEDIA-PIPELINE.md`: images and video
- `docs/STACK-NOTES-2026.md`: notes on the libraries
- `portfolio-master-prompt.md`: the original build plan, kept for history
