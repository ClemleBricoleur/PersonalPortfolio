# Personal portfolio

[![CI](https://github.com/ClemleBricoleur/PersonalPortfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/ClemleBricoleur/PersonalPortfolio/actions/workflows/ci.yml)

Bilingual (French / English) personal website: who I am, my internships, my projects, and the
school trips that connect them on an interactive globe.

Static site built with [Astro](https://astro.build) and TypeScript, deployed on Cloudflare Workers.
Content lives in Git as MDX and JSON: no database, no backend.

## Getting started

Requires the Node.js version pinned in [`.nvmrc`](.nvmrc).

```bash
npm install
npm run dev
```

## Scripts

| Command           | Action                                         |
| ----------------- | ---------------------------------------------- |
| `npm run dev`     | Start the local dev server                     |
| `npm run check`   | Type-check the project (`astro check`)         |
| `npm run lint`    | Lint with ESLint (JS, TypeScript, Astro, a11y) |
| `npm run format`  | Format with Prettier (`format:check` in CI)    |
| `npm run build`   | Build the static site to `dist/`               |
| `npm run preview` | Serve `dist/` locally                          |
