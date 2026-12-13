// Reading the content collections, with the checks that Astro skips.
// Pages go through these helpers instead of calling getEntry() themselves:
// a broken reference or a missing translation then fails the build, instead
// of shipping a page with a hole in it.
// https://docs.astro.build/en/reference/modules/astro-content/
import { getEntry, render, type CollectionKey, type ReferenceDataEntry } from 'astro:content';
import type { Lang } from '../i18n/ui';

/**
 * Follows a reference to the entry it points to:
 * `await resolve(internship.data.education)` → the education entry, fully typed.
 * Throws when that entry does not exist, which stops the build: Astro itself
 * only logs "Invalid content reference" and builds anyway.
 *
 * Generic: `C` is the collection named in the reference ('education',
 * 'locations'…), so one function serves every collection.
 */
// No return type is written, on purpose. getEntry() returns a conditional
// type that TypeScript can only work out once it knows the collection, that
// is at each call site. Annotating `Promise<CollectionEntry<C>>` here does
// not compile (TS2322), while the inferred type becomes the exact entry type
// wherever resolve() is called.
export async function resolve<C extends CollectionKey>(ref: ReferenceDataEntry<C>) {
  const entry = await getEntry(ref);

  // The types claim this cannot happen: ids are typed `string`, so every id
  // "exists". At runtime, a reference to a missing entry gives undefined, and
  // this check is the only thing that catches it.
  if (!entry) {
    throw new Error(
      `Broken reference: no "${ref.id}" in the "${ref.collection}" collection ` +
        `(search src/content/ for "${ref.id}").`,
    );
  }

  return entry;
}

/**
 * Folders of src/content/ that hold long texts (fr.mdx and en.mdx). The first
 * three are also collections, whose entries can be passed as they are. 'pages'
 * is only a folder: a page that is just text has no meta.json, so no entry.
 */
type ProseKind = 'education' | 'internships' | 'projects' | 'pages';

/**
 * Compiles the long text of an entry in one language:
 * `const { Content } = await getProse(internship, lang)`, then `<Content />`.
 * Takes the entry itself (or a reference to it), so the collection and the
 * folder always match. For a page, name the folder by hand:
 * `getProse({ collection: 'pages', id: 'about' }, lang)`.
 * A missing fr.mdx or en.mdx throws: the build fails instead of publishing a
 * page without its text.
 */
export async function getProse(entry: { collection: ProseKind; id: string }, lang: Lang) {
  // Ids of the prose collection are paths without extension (content.config.ts).
  const id = `${entry.collection}/${entry.id}/${lang}`;
  const prose = await getEntry('prose', id);

  if (!prose) {
    throw new Error(`Missing translation: create src/content/${id}.mdx`);
  }

  // MDX → { Content, headings }: Content is a component that renders the text.
  return render(prose);
}
