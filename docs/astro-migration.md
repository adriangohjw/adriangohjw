# Astro migration

The site moved from Jekyll to Astro as a fully static build. This records what was decided and how to switch hosting over.

## Commands

| Command                         | What it does                                                              |
| ------------------------------- | ------------------------------------------------------------------------- |
| `bun install`                   | Install dependencies and generate Astro's types                           |
| `bun run dev`                   | Local server                                                              |
| `bun run build`                 | Build to `dist/`                                                          |
| `bun test`                      | Check the built site: old URLs, links, sitemap, feed, basic accessibility |
| `bun run check`                 | Typecheck, including `.astro` files                                       |
| `bun run lint` / `lint:fix`     | Lint with the rules in `.oxlintrc.json`                                   |
| `bun run format` / `format:fix` | Format with the options in `.oxfmtrc.json`                                |

## Adding a post

Add `src/content/{blog,study,talks}/YYYY-MM-DD-some-title.md`. The date prefix is dropped from the URL.

```yaml
---
title: "Some title"
description: "One sentence, used by search engines, social cards and the feed."
date: 2026-12-27
tags: [ruby]
# Optional
image: /assets/cover.png # social card
canonical_url: https://example.com/original # first published elsewhere
uncompleted: true # study notes only: list under "What I'm learning"
---
```

Every image needs alt text and every iframe needs a `title`; `bun test` fails without them. Start headings at `##`, because the title is the `h1`.

## Decisions

- **URLs are unchanged.** Blog posts and study notes stay at `/:slug`, talks at `/talks/:slug`, with no trailing slash. `tests/legacy-urls.json` is a snapshot of the live site's pages and heading IDs, and the build is tested against it.
- **Static only.** No adapter, React, Preact or Tailwind. Our only scripts are the reading progress indicator and the light/dark toggle.
- **Parallel prerendering** is on through `experimental.parallelPrerender`. Astro is pinned to an exact version because experimental flags can change in patch releases.
- **Design:** one narrow column of about 68 characters a line, system fonts, 19px text (17px on phones, both the same as Substack), one link colour, and light or dark mode that follows the device. A toggle in the header overrides it until the tab is closed. If a visual choice makes text harder to read, it goes.
- **Tooling is Bun's own:** `bun check`, `bun lint` and `bun fmt`. Node still runs Astro.
- **Gists** were copied into the posts as code blocks.
- **RSS** at `/feed.xml` covers blog posts only.

## Accessibility

Built to WCAG 2.2 AA. All pages passed axe in light and dark mode, at 1280px and 320px wide. Automated checks cannot prove conformance, so a manual pass with a keyboard and a screen reader is still worthwhile.

- GIFs play only when opened, because they loop for longer than five seconds.
- The resume is shown as page images, by choice. The PDF next to them is the text version for screen readers.
- Not covered: the content of third-party embeds (YouTube, Google Slides, GIPHY, X) and of the PDFs.

## Known limits

- `bun fmt` does not format `.astro` files.
- `tsconfig.check.json` is separate from `tsconfig.json` because `bun lint` rejects the content mapper that typechecks `.astro` files.
- `bun audit` reports advisories in `svgo`, which Astro installs and this site does not use, so CI does not run it.

## Cutover

The site is hosted on Cloudflare Pages.

1. Push the branch and open a pull request. Wait for CI to pass.
2. In the Pages project, under **Settings → Builds**, note the current values, then set:
   - Build command: `bun run build`
   - Output directory: `dist`
   - Environment variable: `BUN_VERSION` = `1.5.0`

   Node comes from `.nvmrc`. These settings may apply to every branch, so avoid pushing to `master` until step 4.

3. Retry the preview deployment and look over the home page, a post, a talk and the resume.
4. Merge, then check `/`, `/blog`, `/ruby-scenic-gem`, `/talks/rubysg-scenic-gem`, `/feed.xml`, `/sitemap.xml` and a missing page.

To roll back, use **Rollback** on the last Jekyll deployment, then restore the old build settings and revert the merge.
