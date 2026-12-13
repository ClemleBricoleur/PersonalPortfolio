// How entries are named and summed up on the pages. Each kind of entry keeps
// its name in a different field (a school, a company, a translated title…):
// writing that choice once here keeps a page, its cards and its pager links
// in agreement.
import type { CollectionEntry } from 'astro:content';
import { entryUrl } from '../i18n/paths';
import { useTranslations, type Lang } from '../i18n/ui';
import { formatPeriod } from './dates';

/** Entries with a period and a summary: they can be shown as cards. */
type DatedEntry = CollectionEntry<'education' | 'internships' | 'projects'>;

/** Every entry that has its own page. */
type PageEntry = DatedEntry | CollectionEntry<'locations'>;

/**
 * The name an entry goes by: a school, a company, a project title, a city.
 * `collection` holds a different literal type in each member of the union
 * ('education', 'internships'…): TypeScript narrows `entry` in each case, so
 * `entry.data.school` is only allowed where it exists. This is a
 * "discriminated union"; forgetting a collection would fail to compile.
 * https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions
 */
export function entryTitle(entry: PageEntry, lang: Lang): string {
  switch (entry.collection) {
    case 'education':
      return entry.data.school;
    case 'internships':
      return entry.data.company;
    case 'projects':
      return entry.data.title[lang];
    case 'locations':
      return entry.data.name[lang];
  }
}

/** The line under the name: the program of an education, the role of an internship. */
export function entrySubtitle(entry: DatedEntry, lang: Lang): string | undefined {
  switch (entry.collection) {
    case 'education':
      return entry.data.program[lang];
    case 'internships':
      return entry.data.role[lang];
    case 'projects':
      return undefined;
  }
}

/** A place with its country: "Montréal, Canada". */
export function placeName(place: CollectionEntry<'locations'>, lang: Lang): string {
  return `${place.data.name[lang]}, ${place.data.country[lang]}`;
}

/**
 * A count with its noun in the right form: "1 stage", "3 stages",
 * "1 internship". Intl.PluralRules knows each language's rule: in French,
 * 0 and 1 are both singular ("one"), in English only 1 is. Languages with
 * more forms ("few", "many"…) fall back to the plural.
 * https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules
 */
export function formatCount(count: number, kind: 'internships' | 'projects', lang: Lang): string {
  const form = new Intl.PluralRules(lang).select(count) === 'one' ? 'one' : 'other';
  return `${count} ${useTranslations(lang)(`count.${kind}.${form}`)}`;
}

/** What a place holds, as labels: ['3 stages', '3 projets']. A count of zero is left out. */
export function countLabels(
  counts: { internships: number; projects: number },
  lang: Lang,
): string[] {
  return (['internships', 'projects'] as const)
    .filter((kind) => counts[kind] > 0)
    .map((kind) => formatCount(counts[kind], kind, lang));
}

/** A link to an entry's page, labelled with its name (previous / next links). */
export function toLink(entry: PageEntry, lang: Lang) {
  return { href: entryUrl(lang, entry), title: entryTitle(entry, lang) };
}

/** What an <EntryCard /> shows. */
export interface Card {
  href: string;
  title: string;
  subtitle?: string | undefined;
  period: string;
  summary: string;
  /** Technologies, shown as tags at the bottom of the card. */
  tags?: readonly string[] | undefined;
}

export function toCard(entry: DatedEntry, lang: Lang): Card {
  return {
    ...toLink(entry, lang),
    subtitle: entrySubtitle(entry, lang),
    period: formatPeriod(entry.data.startDate, entry.data.endDate, lang),
    summary: entry.data.summary[lang],
    // Narrowed on `collection` again: in the second branch, entry is an
    // internship or a project, which both have a stack.
    tags: entry.collection === 'education' ? undefined : entry.data.stack,
  };
}
