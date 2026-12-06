// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // Every page URL ends with a slash (/fr/projects/). This matches the default
  // build.format 'directory' (dist/fr/projects/index.html) and the html_handling
  // set in wrangler.jsonc. The dev server shows a warning for links without it.
  trailingSlash: 'always',
});
