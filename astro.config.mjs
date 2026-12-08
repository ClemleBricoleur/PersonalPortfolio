// @ts-check
import { defineConfig, fontProviders } from 'astro/config';

// https://astro.build/config
export default defineConfig({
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
