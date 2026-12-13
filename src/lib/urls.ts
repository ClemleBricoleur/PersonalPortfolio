// Absolute URLs. Links between our own pages stay relative (/fr/projects/),
// but canonical links, Open Graph tags, structured data and robots.txt are
// read by machines outside the site: they need the full address.

/**
 * Full address of a path of this site:
 * absoluteUrl('/fr/') → 'https://portfolio.belet-clement.workers.dev/fr/'
 *
 * import.meta.env.SITE is the `site` option of astro.config.mjs: the address
 * is written there and nowhere else. Its type says "string", but it is
 * undefined when the option is missing, hence the check: better no build
 * than a site announcing wrong addresses.
 * https://docs.astro.build/en/guides/environment-variables/#default-environment-variables
 */
export function absoluteUrl(path: string): string {
  const site = import.meta.env.SITE;
  if (!site) {
    throw new Error('absoluteUrl: set the `site` option in astro.config.mjs.');
  }
  return new URL(path, site).href;
}
