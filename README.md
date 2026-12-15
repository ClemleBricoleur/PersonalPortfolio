# Personal portfolio

[![CI](https://github.com/ClemleBricoleur/PersonalPortfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/ClemleBricoleur/PersonalPortfolio/actions/workflows/ci.yml)

Bilingual (French / English) personal website: who I am, my internships, my projects, and the
schools that connect them on an interactive globe, from Le Mans to Montreal and Ansan.

**Live site:** <https://portfolio.belet-clement.workers.dev/>

Static site built with [Astro](https://astro.build) and TypeScript, deployed on Cloudflare Workers.
Content lives in Git as MDX and JSON, validated at build time by the Zod schemas of
[`src/content.config.ts`](src/content.config.ts): no database, no backend.

## Getting started

Requires the Node.js version pinned in [`.nvmrc`](.nvmrc).

```bash
npm install
npm run dev
```

## Scripts

| Command              | Action                                                           |
| -------------------- | ---------------------------------------------------------------- |
| `npm run dev`        | Start the local dev server                                       |
| `npm run check`      | Type-check the project (`astro check`)                           |
| `npm run lint`       | Lint with ESLint (JS, TypeScript, Astro, a11y)                   |
| `npm run format`     | Format with Prettier (`format:check` in CI)                      |
| `npm run build`      | Build the static site to `dist/`                                 |
| `npm run preview`    | Serve `dist/` locally                                            |
| `npm run preview:cf` | Serve `dist/` locally with Cloudflare's routing (`wrangler dev`) |
| `npm run lhci`       | Score `dist/` with Lighthouse (run `npm run build` first)        |

## Quality checks

GitHub Actions runs three jobs on every pull request ([`ci.yml`](.github/workflows/ci.yml)):

- `quality`: types and content schemas, lint, formatting;
- `build`: the static site;
- `lighthouse`: scores six pages of that build with
  [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci), on a simulated phone.

The median of three runs must reach 90 in performance, 100 in accessibility, and 95 in best
practices and SEO ([`lighthouserc.json`](lighthouserc.json)). On the home page, performance and
accessibility only raise a warning for now: its 3D globe is still too heavy to build on a phone.

## Deployment

The site is hosted on Cloudflare Workers, configured in [`wrangler.jsonc`](wrangler.jsonc). Pages
are static files served as is. A small script, [`worker/index.ts`](worker/index.ts), only runs
for the site root: it redirects `/` to `/fr/` or `/en/` based on the browser's language.

Cloudflare Workers Builds is connected to this repository:

- every push to `main` builds the site and deploys it to production;
- every other branch gets a preview URL, posted as a comment on its pull request.
