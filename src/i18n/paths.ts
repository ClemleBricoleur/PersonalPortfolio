// URL helpers for the language prefix (/fr/…, /en/…).
// Both languages share the same URL segments and slugs (/fr/projects/acme/ and
// /en/projects/acme/), so switching language only swaps the first segment.
import { getRelativeLocaleUrl } from 'astro:i18n';
import { isLang, langs, type Lang } from './ui';

/**
 * One entry per language, for the `getStaticPaths()` of pages under src/pages/[lang]/.
 * The language goes in `params` (it fills the [lang] segment of the URL) and in
 * `props`, where it keeps its `Lang` type: `Astro.params` only knows strings.
 */
export function getLangStaticPaths() {
  return langs.map((lang) => ({ params: { lang }, props: { lang } }));
}

/**
 * The same page in another language.
 * localizePath('/fr/projects/acme/', 'en') → '/en/projects/acme/'
 * localizePath('/fr/', 'en') → '/en/'
 */
export function localizePath(pathname: string, to: Lang): string {
  // '/fr/projects/acme/'.split('/') → ['', 'fr', 'projects', 'acme', '']
  // The leading '/' gives an empty first item; the language comes next.
  const [, current = '', ...rest] = pathname.split('/');

  // Fail the build loudly rather than produce a wrong link: this helper only
  // makes sense on pages that live under a language prefix.
  if (!isLang(current)) {
    throw new Error(`localizePath: "${pathname}" does not start with a language prefix.`);
  }

  // rest = ['projects', 'acme', ''] → 'projects/acme/'. Only the first
  // segment is dropped, so a slug that contains "fr" or "en" stays intact.
  // getRelativeLocaleUrl adds the new prefix and the trailing slash required
  // by `trailingSlash: 'always'`, and throws if `to` is not a configured locale.
  return getRelativeLocaleUrl(to, rest.join('/'));
}
