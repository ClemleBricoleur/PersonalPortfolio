// Structured data: facts about the site, written for search engines with the
// schema.org vocabulary and rendered by JsonLd.astro. A visitor understands
// that "Clément Belet" is a person and that the LinkedIn link is theirs; a
// search engine has to guess, unless we say it.
// Rule: only describe what the page also shows to visitors.
// https://developers.google.com/search/docs/appearance/structured-data/sd-policies
import { getRelativeLocaleUrl } from 'astro:i18n';
import { site } from '../config/site';
import { langs, useTranslations, type Lang } from '../i18n/ui';
import { absoluteUrl } from './urls';

/**
 * A thing described with schema.org: a type, and properties that depend on
 * it. Kept loose on purpose: typing the whole vocabulary would take a
 * dependency (schema-dts), for the four types used here.
 */
export interface JsonLdNode {
  '@type': string;
  [property: string]: unknown;
}

/**
 * Names for the two things that several pages talk about. An @id looks like a
 * URL but leads nowhere: it is an identifier, like a primary key. Two blocks
 * with the same @id describe the same thing, whatever the page or language.
 */
const ids = {
  person: absoluteUrl('/#person'),
  website: absoluteUrl('/#website'),
};

/**
 * Who this site is about. `sameAs` is the useful part: it ties the LinkedIn
 * and GitHub profiles to this name.
 * @param description A text of the page the block is on (see the rule above).
 */
export function personNode(lang: Lang, description: string): JsonLdNode {
  return {
    '@type': 'Person',
    '@id': ids.person,
    name: site.name,
    jobTitle: useTranslations(lang)('site.title'),
    description,
    url: absoluteUrl(getRelativeLocaleUrl(lang)),
    sameAs: [site.links.linkedin, site.links.github],
  };
}

/**
 * The site itself, for the home page: the name a search engine may show above
 * a result, instead of the bare domain.
 * https://developers.google.com/search/docs/appearance/site-names
 */
export function websiteNode(): JsonLdNode {
  return {
    '@type': 'WebSite',
    '@id': ids.website,
    name: site.name,
    url: absoluteUrl('/'),
    inLanguage: langs,
    // A reference, like a foreign key: the person is described next to it.
    publisher: { '@id': ids.person },
  };
}

/**
 * The About page: a page whose main subject is a person.
 * https://developers.google.com/search/docs/appearance/structured-data/profile-page
 */
export function profilePageNode(lang: Lang, path: string, description: string): JsonLdNode {
  return {
    '@type': 'ProfilePage',
    url: absoluteUrl(path),
    inLanguage: lang,
    mainEntity: personNode(lang, description),
  };
}

/**
 * The trail of a detail page, "Accueil › Projets": a search engine can show it
 * in place of the raw URL. Positions start at 1.
 * https://developers.google.com/search/docs/appearance/structured-data/breadcrumb
 */
export function breadcrumbNode(items: readonly { href: string; label: string }[]): JsonLdNode {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ href, label }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: label,
      item: absoluteUrl(href),
    })),
  };
}
