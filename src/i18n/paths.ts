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
 * One entry per language and per content entry, for detail pages such as
 * src/pages/[lang]/projects/[slug].astro: 2 languages × 4 projects = 8 pages.
 * The entry itself goes in `props`, so the page does not read it again.
 * Generic: the page receives the exact entry type it passed in.
 */
export function getEntryStaticPaths<T extends { id: string }>(entries: readonly T[]) {
  return langs.flatMap((lang) =>
    entries.map((entry) => ({ params: { lang, slug: entry.id }, props: { lang, entry } })),
  );
}

/**
 * URL segment of each collection that has detail pages. Places are stored in
 * the `locations` collection but live under /places/.
 */
const segments = {
  education: 'education',
  internships: 'internships',
  projects: 'projects',
  locations: 'places',
} as const;

/**
 * Address of an entry's page in a language. Takes an entry or a reference,
 * since both carry `collection` and `id`:
 * entryUrl('fr', project.data.education) → '/fr/education/ets-montreal/'
 */
export function entryUrl(lang: Lang, entry: { collection: keyof typeof segments; id: string }) {
  return getRelativeLocaleUrl(lang, `${segments[entry.collection]}/${entry.id}`);
}

/**
 * The collections that have a list page, and so a link in the menu. Places
 * have none: the globe is their overview. Exclude<> removes a member from a
 * union type: 'education' | 'internships' | 'projects'.
 */
export type Section = Exclude<keyof typeof segments, 'locations'>;

/** Address of a section's list page: sectionUrl('fr', 'projects') → '/fr/projects/' */
export function sectionUrl(lang: Lang, section: Section) {
  return getRelativeLocaleUrl(lang, segments[section]);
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
