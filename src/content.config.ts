// Content collections: the site's "database". Each collection is a file or a
// folder of src/content/ that Astro loads at build time (the loader) and checks
// against a Zod schema: a malformed file fails `npm run check` and the build.
// The schemas are also the source of the TypeScript types
// (CollectionEntry<'internships'>…), so those are never written by hand.
// https://docs.astro.build/en/guides/content-collections/
//
// Relations are written once, on the child, like a foreign key in SQL:
//   education  → location
//   internship → education, location
//   project    → education
// The other direction (the internships of an education…) is computed from
// these fields in src/lib/, so adding a project only touches its own folder.
// Work done during an internship is told on the internship's page, never as
// a project: that is why a project has no link to an internship.

import { defineCollection, reference } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import type { Lang } from './i18n/ui';

// ---------------------------------------------------------------------------
// Reusable pieces
// ---------------------------------------------------------------------------
//
// Every object in this file is a z.strictObject: a key that the schema does
// not know fails the build. A plain z.object drops unknown keys without a
// word, so a typo such as "enDate" for "endDate" would silently turn an
// entry into "ongoing". https://zod.dev/api (section "Objects")

/** Text that cannot be empty or blank: trim() runs before min(1). */
const text = z.string().trim().min(1);

/**
 * The only form allowed for an id, because ids become URL segments
 * (/fr/places/le-mans/): lowercase ASCII words joined by hyphens.
 */
const kebabCase = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * The same text in every language of the site. `satisfies` checks the schema
 * against `Lang` without widening its type: adding a language to src/i18n/ui.ts
 * breaks compilation here until the schema has it, then every content file
 * missing that language fails the build. Strict: a language the site does not
 * offer yet ("es") is refused rather than silently dropped.
 */
const localized = z.strictObject({ fr: text, en: text }) satisfies z.ZodType<Record<Lang, string>>;

/**
 * A month, written "2022-04" in JSON: the résumé gives no exact days.
 * Turned into a Date on the 1st at 00:00 UTC. Display it with
 * `timeZone: 'UTC'`, or a build run in Montreal (UTC−5) shows the month before.
 */
const month = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, { error: 'Expected a month written YYYY-MM, e.g. "2022-04"' })
  .transform((value) => new Date(`${value}-01T00:00:00Z`));

/** Links shown to visitors: https only. */
const httpsUrl = z.url({ protocol: /^https$/ });

/**
 * Rule shared by every dated collection: an optional endDate means "ongoing";
 * when present, it cannot come before startDate. Built once with z.refine()
 * and attached with .check(), which leaves the inferred type unchanged.
 * `when` skips the rule if parsing already found an issue: a startDate such
 * as "2023-13" would otherwise also raise a false "endDate is before startDate".
 */
const endsAfterStart = z.refine<{ startDate: Date; endDate?: Date | undefined }>(
  (value) => value.endDate === undefined || value.endDate >= value.startDate,
  {
    error: 'endDate is before startDate',
    path: ['endDate'],
    when: (payload) => payload.issues.length === 0,
  },
);

/**
 * Entry id = folder name: "giro/meta.json" → "giro". The id becomes a URL
 * segment (/fr/internships/giro/), so the folder must be kebab-case ASCII,
 * the same in both languages. A badly named folder stops the build.
 */
function folderId({ entry }: { entry: string }): string {
  const id = entry.replace(/\/meta\.json$/, '');
  if (!kebabCase.test(id)) {
    throw new Error(`Content folder "${id}" must be kebab-case ASCII: it becomes a URL.`);
  }
  return id;
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------

/** Every place on the globe, in one JSON array; each object has a unique `id`. */
const locations = defineCollection({
  loader: file('src/content/locations.json'),
  schema: z.strictObject({
    // The file() loader hands each object to the schema whole, `id` included,
    // so a strict schema must declare it. It becomes a URL segment, hence the
    // same rule as the content folders.
    id: z.string().regex(kebabCase, {
      error: 'Expected a kebab-case ASCII id, e.g. "le-mans": it becomes a URL',
    }),
    name: localized,
    country: localized,
    // Bounds catch a swapped or mistyped coordinate.
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
});

/** Schools, in order: the parents of internships and projects. */
const education = defineCollection({
  loader: glob({ pattern: '*/meta.json', base: './src/content/education', generateId: folderId }),
  // A function receives `image`, which resolves a path relative to meta.json
  // and lets astro:assets optimize the picture at build time.
  schema: ({ image }) =>
    z
      .strictObject({
        /** Proper noun, written the same in both languages. */
        school: text,
        /** What was studied there: the degree, or the exchange term. */
        program: localized,
        summary: localized,
        location: reference('locations'),
        startDate: month,
        endDate: month.optional(),
        cover: z.strictObject({ src: image(), alt: localized }).optional(),
        gallery: z.array(z.strictObject({ src: image(), alt: localized })).default([]),
      })
      .check(endsAfterStart),
});

const internships = defineCollection({
  loader: glob({ pattern: '*/meta.json', base: './src/content/internships', generateId: folderId }),
  schema: ({ image }) =>
    z
      .strictObject({
        company: text,
        role: localized,
        summary: localized,
        education: reference('education'),
        /** Its own field: an internship is not always in the school's city. */
        location: reference('locations'),
        startDate: month,
        endDate: month.optional(),
        /** Only what I used myself. */
        stack: z.array(text).min(1),
        /** Its alt text is the company name. */
        logo: image().optional(),
      })
      .check(endsAfterStart),
});

const projects = defineCollection({
  loader: glob({ pattern: '*/meta.json', base: './src/content/projects', generateId: folderId }),
  schema: ({ image }) =>
    z
      .strictObject({
        title: localized,
        summary: localized,
        education: reference('education'),
        startDate: month,
        endDate: month.optional(),
        stack: z.array(text).min(1),
        cover: z.strictObject({ src: image(), alt: localized }).optional(),
        repo: httpsUrl.optional(),
        /** Where to see the result live (website, store page…). */
        url: httpsUrl.optional(),
        /** Shown on the home page. */
        featured: z.boolean().default(false),
      })
      .check(endsAfterStart),
});

/**
 * Long texts, one file per language: next to the meta.json of each entry, and
 * in pages/<name>/ for a page that is only text (pages/about/).
 * Id = path without extension: "projects/algoets/fr". A schema cannot see
 * that a file is missing: the pages will fail the build when they ask for a
 * translation that does not exist.
 */
const prose = defineCollection({
  loader: glob({
    pattern: '{education,internships,projects,pages}/*/{fr,en}.mdx',
    base: './src/content',
    generateId: ({ entry }) => entry.replace(/\.mdx$/, ''),
  }),
});

export const collections = { locations, education, internships, projects, prose };
