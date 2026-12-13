// The relations between content entries, computed at build time.
// A relation is written once, on the child: an internship names its education
// (content.config.ts). This file computes the other direction (the
// internships of an education…) and the orders the pages need. Think of a SQL
// JOIN that runs once, while building: the published site only serves HTML.
import { getCollection, type CollectionEntry } from 'astro:content';
import type { GlobeArc, GlobeData } from '../components/globe/data';
import { entryUrl } from '../i18n/paths';
import type { Lang } from '../i18n/ui';
import { resolve } from './content';
import { countLabels, placeName } from './display';

// ---------------------------------------------------------------------------
// Chronological order
// ---------------------------------------------------------------------------

/** What chronological sorting needs: an id and a period. */
interface Dated {
  id: string;
  data: { startDate: Date; endDate?: Date | undefined };
}

/** End of a period as a number; an ongoing one ends "never", after any date. */
const endOf = (entry: Dated) => entry.data.endDate?.getTime() ?? Number.POSITIVE_INFINITY;

/**
 * Comparator for sort(): oldest start first. Same start: the one that ends
 * first (an ongoing one last). Same period: by id, so the order never depends
 * on the order in which the files were read.
 * A comparator returns a negative number to put `a` first, a positive one to
 * put `b` first, 0 for a tie; `||` moves on to the next rule when it gets 0.
 */
export function byStartDate(a: Dated, b: Dated): number {
  return (
    a.data.startDate.getTime() - b.data.startDate.getTime() ||
    // Infinity − Infinity is NaN, which || skips like 0: two ongoing entries tie.
    endOf(a) - endOf(b) ||
    a.id.localeCompare(b.id, 'en')
  );
}

/**
 * A sorted copy, oldest first. toSorted() leaves the original array alone:
 * sort() would reorder it in place, a surprise for any other code holding it.
 * Generic: the copy keeps the exact entry type it was given.
 */
export function chronological<T extends Dated>(entries: readonly T[]): T[] {
  return entries.toSorted(byStartDate);
}

/**
 * A sorted copy, newest first: the order of every list of cards, where a
 * visitor looks for the latest work. The previous / next links keep the
 * chronological order: there, "previous" means "earlier". Swapping `a` and
 * `b` reverses any comparator, its tie-breaking rules included.
 */
export function newestFirst<T extends Dated>(entries: readonly T[]): T[] {
  return entries.toSorted((a, b) => byStartDate(b, a));
}

/** Every education, oldest first: the order of the journey. */
export async function allEducation() {
  return chronological(await getCollection('education'));
}

/** Every internship, oldest first. */
export async function allInternships() {
  return chronological(await getCollection('internships'));
}

/** Every project, oldest first. */
export async function allProjects() {
  return chronological(await getCollection('projects'));
}

/**
 * The entries just before and after one entry of a sorted list, for the
 * "previous / next" links; undefined at either end. entries[-1] and
 * entries[entries.length] are simply undefined (unlike .at(-1), which would
 * wrap around to the last entry). The return type says so explicitly:
 * without the noUncheckedIndexedAccess option, TypeScript types entries[i]
 * as always present.
 */
export function neighbors<T extends { id: string }>(
  entries: readonly T[],
  id: string,
): { previous: T | undefined; next: T | undefined } {
  const index = entries.findIndex((entry) => entry.id === id);
  if (index === -1) {
    throw new Error(`neighbors: "${id}" is not in the list.`);
  }
  return { previous: entries[index - 1], next: entries[index + 1] };
}

// ---------------------------------------------------------------------------
// Inverse relations (the parent's side)
// ---------------------------------------------------------------------------
//
// Newest first, like every list of cards on the site (the list pages too):
// the convention of résumés, so a visitor meets the same order everywhere.

/** Internships done during an education, newest first. */
export async function internshipsOf(educationId: string) {
  return newestFirst(
    await getCollection(
      'internships',
      (internship) => internship.data.education.id === educationId,
    ),
  );
}

/** Projects built during an education, newest first. */
export async function projectsOf(educationId: string) {
  return newestFirst(
    await getCollection('projects', (project) => project.data.education.id === educationId),
  );
}

/** Educations located in a place, newest first. */
export async function educationAt(locationId: string) {
  return newestFirst(
    await getCollection('education', (education) => education.data.location.id === locationId),
  );
}

/** Internships located in a place (not always the school's city), newest first. */
export async function internshipsAt(locationId: string) {
  return newestFirst(
    await getCollection('internships', (internship) => internship.data.location.id === locationId),
  );
}

/**
 * Projects of a place, newest first. A project stores no place: its place is
 * the one of its education.
 */
export async function projectsAt(locationId: string) {
  const educationIds = new Set((await educationAt(locationId)).map((education) => education.id));
  return newestFirst(
    await getCollection('projects', (project) => educationIds.has(project.data.education.id)),
  );
}

// ---------------------------------------------------------------------------
// Journey (the timeline of the home page)
// ---------------------------------------------------------------------------

/**
 * The journey, oldest first: every education, each with the internships done
 * during it, oldest first too. Unlike the lists of cards, the timeline tells
 * a story, so it reads in the order things happened.
 * Returns [{ education, internships }, …]; the types are inferred.
 */
export async function journey() {
  const [educations, internships] = await Promise.all([
    allEducation(),
    getCollection('internships'),
  ]);

  // One read of the collection, then one pass to sort it into groups:
  // { 'iut-nantes': [credit-mutuel], 'ets-montreal': [giro, straumann, neosport] }.
  // Object.groupBy (ES2024) builds that object from a key function.
  // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/groupBy
  const byEducation = Object.groupBy(internships, (internship) => internship.data.education.id);

  return educations.map((education) => ({
    education,
    // A school without internships has no key at all (the high school): its
    // type is "array or undefined", and ?? [] turns undefined into "none".
    // An internship whose education does not exist would be left out here,
    // but its own page already fails the build (resolve() in content.ts).
    internships: chronological(byEducation[education.id] ?? []),
  }));
}

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

/**
 * Every place, in the order of the journey: by the first time an education or
 * an internship started there. A place that nothing points to throws: it
 * would become a page and a globe point with nothing on them, most likely a
 * leftover or a typo in an id.
 */
export async function placesInOrder() {
  // The three reads do not depend on each other: Promise.all runs them together.
  const [locations, education, internships] = await Promise.all([
    getCollection('locations'),
    getCollection('education'),
    getCollection('internships'),
  ]);
  const dated = [...education, ...internships];

  return locations
    .map((location) => {
      const starts = dated
        .filter((entry) => entry.data.location.id === location.id)
        .map((entry) => entry.data.startDate.getTime());
      if (starts.length === 0) {
        throw new Error(
          `Location "${location.id}" is used by no education or internship: ` +
            'link an entry to it or remove it from src/content/locations.json.',
        );
      }
      return { location, firstStart: Math.min(...starts) };
    })
    .sort((a, b) => a.firstStart - b.firstStart || a.location.id.localeCompare(b.location.id, 'en'))
    .map(({ location }) => location);
}

/**
 * What happened in a place, in a few words: its schools, then its counts.
 * "IUT de Nantes, DUT Informatique. 1 stage." Composed from the content: a
 * fixed sentence would be the same on every place but for the city, which
 * tells a visitor nothing.
 */
export async function placeSummary(
  place: CollectionEntry<'locations'>,
  lang: Lang,
): Promise<string> {
  const [education, internships, projects] = await Promise.all([
    educationAt(place.id),
    internshipsAt(place.id),
    projectsAt(place.id),
  ]);
  const counts = countLabels({ internships: internships.length, projects: projects.length }, lang);
  return [
    ...education.map(({ data }) => `${data.school}, ${data.program[lang]}`),
    ...(counts.length > 0 ? [counts.join(', ')] : []),
  ]
    .map((sentence) => `${sentence}.`)
    .join(' ');
}

// ---------------------------------------------------------------------------
// Globe (the home page)
// ---------------------------------------------------------------------------

/**
 * What the globe draws, in one language: a point per place, in the order of
 * the journey, and an arc from each school to the next one. The result is
 * passed as props to the globe island, so it holds plain strings and numbers
 * only (see src/components/globe/data.ts).
 */
export async function buildGlobeData(lang: Lang): Promise<GlobeData> {
  const [places, educations] = await Promise.all([placesInOrder(), allEducation()]);

  const points = places.map((place) => ({
    id: place.id,
    lat: place.data.lat,
    lng: place.data.lng,
    label: placeName(place, lang),
    href: entryUrl(lang, place),
  }));

  // The place of each school, in the order of the journey. resolve() throws
  // on a broken reference: Astro itself would only log it (see content.ts).
  const stops = await Promise.all(
    educations.map(async (education) => ({
      education,
      place: await resolve(education.data.location),
    })),
  );

  // Consecutive pairs: [lycée, IUT], [IUT, ÉTS], [ÉTS, Hanyang]. Each stop
  // after the first one is paired with the one before it: stops[i] comes
  // just before stops[i + 1], which slice(1) puts at index i.
  const arcs: GlobeArc[] = stops
    .slice(1)
    .map((to, i) => ({ from: stops[i], to }))
    // Two schools in the same city in a row: no move, nothing to draw.
    .filter(({ from, to }) => from.place.id !== to.place.id)
    .map(({ from, to }) => ({
      startLat: from.place.data.lat,
      startLng: from.place.data.lng,
      endLat: to.place.data.lat,
      endLng: to.place.data.lng,
      educationId: to.education.id,
    }));

  return { points, arcs };
}
