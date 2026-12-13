// @ts-check
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  integrations: [
    // MDX: Markdown that can embed components. The long texts of the content
    // collections (src/content/**/fr.mdx, en.mdx) are compiled to HTML at
    // build time, so it ships no JavaScript to visitors.
    // https://docs.astro.build/en/guides/integrations-guide/mdx/
    mdx(),
    // React, for the only interactive part of the site: the globe of the home
    // page (src/components/globe/). Every other component stays a .astro file
    // that ships no JavaScript.
    // https://docs.astro.build/en/guides/integrations-guide/react/
    react(),
    // Sitemap: at the end of the build, writes the list of every page for
    // search engines (sitemap-index.xml, which points to sitemap-0.xml). It
    // leaves out the 404 page and the redirect of "/" by itself. No `i18n`
    // option: it would repeat the hreflang links that BaseLayout.astro already
    // puts in every page, and Google sees no benefit in doing both.
    // https://docs.astro.build/en/guides/integrations-guide/sitemap/
    sitemap(),
  ],

  // Public address of the site. Astro needs it to build absolute URLs
  // (canonical and hreflang links, Open Graph, structured data, sitemap,
  // robots.txt). Change it when the custom domain is live.
  site: 'https://portfolio.belet-clement.workers.dev',

  // Languages of the site. Astro does not translate anything: this block gives
  // us Astro.currentLocale and the URL helpers of `astro:i18n`
  // (getRelativeLocaleUrl…), which follow `trailingSlash` below.
  // prefixDefaultLocale: French pages live under /fr/ too, never at the root.
  // Keep `locales` in sync with `langs` in src/i18n/ui.ts: getRelativeLocaleUrl
  // throws at build time for a language missing here.
  // https://docs.astro.build/en/guides/internationalization/
  i18n: {
    locales: ['fr', 'en'],
    defaultLocale: 'fr',
    routing: { prefixDefaultLocale: true },
  },

  // Local fallback only. In production, the Worker in worker/index.ts answers
  // "/" first (run_worker_first in wrangler.jsonc) and picks the visitor's
  // language. `astro dev` and `astro preview` do not run that Worker, so this
  // redirect sends "/" to the French home page there. A static site cannot
  // send a real HTTP redirect: Astro writes dist/index.html with a
  // <meta http-equiv="refresh">. The default status (301) gives it no delay,
  // where a 302 would add 2 seconds.
  // https://docs.astro.build/en/guides/routing/#configured-redirects
  redirects: {
    '/': '/fr/',
  },

  // Every page URL ends with a slash (/fr/projects/). This matches the default
  // build.format 'directory' (dist/fr/projects/index.html) and the html_handling
  // set in wrangler.jsonc. The dev server shows a warning for links without it.
  trailingSlash: 'always',

  // Fonts API: at build time, Astro downloads the font files from Fontsource
  // and serves them from our own domain, so visitors never call a third party.
  // Each family defines a CSS variable that <Font /> injects in the page and
  // that src/styles/tokens.css maps to a role (--font-heading, --font-body).
  // https://docs.astro.build/en/guides/fonts/
  fonts: [
    {
      // Headings. A single static weight: 18 KB, against 121 KB for the
      // variable file that carries every axis (optical size, softness…).
      provider: fontProviders.fontsource(),
      name: 'Fraunces',
      cssVariable: '--font-fraunces',
      weights: [600],
      styles: ['normal'],
      subsets: ['latin'], // covers French: accents, ç, œ, « », €
      fallbacks: ['serif'],
    },
    {
      // Body text. Two static weights (25 KB) weigh less than the variable
      // file (34 KB). Browsers only download the italic files when a page
      // actually uses italic text.
      provider: fontProviders.fontsource(),
      name: 'Atkinson Hyperlegible Next',
      cssVariable: '--font-atkinson',
      weights: [400, 700],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
    },
  ],
});
