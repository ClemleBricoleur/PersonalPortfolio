// What the share image of each page says: the picture that LinkedIn, Slack or
// a messaging app shows above a shared link. This file only gathers the
// texts; their design is in src/components/OgCard.tsx.
import type { CollectionEntry } from 'astro:content';
import { getRelativeLocaleUrl } from 'astro:i18n';
import { site } from '../config/site';
import { entryUrl, sectionUrl } from '../i18n/paths';
import { langs, useTranslations, type Lang } from '../i18n/ui';
import { formatPeriod } from './dates';
import { entryTitle, placeName } from './display';
import { allEducation, allInternships, allProjects, placesInOrder, placeSummary } from './graph';

/** The texts of one share image. */
export interface OgCardData {
  /** Short line above the title: "Stage · janv.–avr. 2025". */
  kicker: string;
  title: string;
  /** One to three lines under the title. */
  text: string;
  /** Bottom line: whose site this is. */
  footer: string;
}

/** Kind of entry, above its title: the same words as on its page. */
const kindKeys = {
  education: 'kind.education',
  internships: 'kind.internship',
  projects: 'kind.project',
} as const;

function datedCard(
  entry: CollectionEntry<'education' | 'internships' | 'projects'>,
  lang: Lang,
): OgCardData {
  const { startDate, endDate, summary } = entry.data;
  const kind = useTranslations(lang)(kindKeys[entry.collection]);
  return {
    kicker: `${kind} · ${formatPeriod(startDate, endDate, lang)}`,
    title: entryTitle(entry, lang),
    text: summary[lang],
    footer: site.name,
  };
}

/**
 * Every share image, by the address of its page:
 * '/fr/projects/algoets/' → { kicker, title, text, footer }.
 * Read by the endpoint that draws the images (src/pages/og/) and by the tags
 * that announce them (OpenGraph.astro): a page cannot announce an image that
 * was never drawn.
 * A Map, rather than an object: it keeps its keys apart from built-in
 * properties, and get() is typed "card or undefined".
 */
export async function ogCards(): Promise<Map<string, OgCardData>> {
  const [education, internships, projects, places] = await Promise.all([
    allEducation(),
    allInternships(),
    allProjects(),
    placesInOrder(),
  ]);
  const cards = new Map<string, OgCardData>();

  for (const lang of langs) {
    const t = useTranslations(lang);
    const job = t('site.title');

    // The name is already the title here: the cities of the journey sign it.
    cards.set(getRelativeLocaleUrl(lang), {
      kicker: job,
      title: site.name,
      text: t('home.description'),
      footer: places.map((place) => place.data.name[lang]).join(' · '),
    });
    cards.set(getRelativeLocaleUrl(lang, 'about'), {
      kicker: job,
      title: t('about.title'),
      text: t('about.intro'),
      footer: site.name,
    });

    for (const section of ['projects', 'internships', 'education'] as const) {
      cards.set(sectionUrl(lang, section), {
        kicker: job,
        title: t(`section.${section}`),
        text: t(`${section}.intro`),
        footer: site.name,
      });
    }

    for (const entry of [...education, ...internships, ...projects]) {
      cards.set(entryUrl(lang, entry), datedCard(entry, lang));
    }

    for (const place of places) {
      cards.set(entryUrl(lang, place), {
        kicker: t('kind.place'),
        title: placeName(place, lang),
        text: await placeSummary(place, lang),
        footer: site.name,
      });
    }
  }

  return cards;
}

/**
 * Where the image of a page is, without /og/ nor .png:
 * '/fr/projects/algoets/' → 'fr/projects/algoets', '/fr/' → 'fr'.
 */
export function ogImageSlug(pathname: string): string {
  return pathname.slice(1, -1);
}
