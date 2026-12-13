// Share images, one per page: /og/fr.png, /og/fr/projects/algoets.png…
// An endpoint like robots.txt.ts, with getStaticPaths() on top: Astro calls
// GET once per image at build time and writes the result in dist/. Visitors
// get plain files; nothing here runs in production.
// [...path] is a "rest" parameter: unlike [path], it may contain slashes.
// https://docs.astro.build/en/guides/endpoints/#static-file-endpoints
import type { APIContext } from 'astro';
import { experimental_getFontFileURL, fontData, type CssVariable } from 'astro:assets';
import { createElement } from 'react';
import satori, { type FontWeight } from 'satori';
import sharp from 'sharp';
import OgCard, { ogFonts, ogSize } from '../../components/OgCard';
import { placesInOrder } from '../../lib/graph';
import { ogCards, ogImageSlug, type OgCardData } from '../../lib/og-cards';

interface Props {
  card: OgCardData;
  stops: number;
}

export async function getStaticPaths() {
  const stops = (await placesInOrder()).length;
  return [...(await ogCards())].map(([pathname, card]) => ({
    params: { path: ogImageSlug(pathname) },
    props: { card, stops } satisfies Props,
  }));
}

/**
 * A font file of the site, found by its CSS variable (astro.config.mjs). The
 * images use the files already downloaded for the pages: no copy to maintain.
 * `experimental_` is Astro's warning that this function may change in a minor
 * release. If it does, the build fails here; the pages do not depend on it.
 * https://docs.astro.build/en/guides/fonts/#accessing-font-data-programmatically
 */
async function loadFont(name: string, cssVariable: CssVariable, weight: FontWeight, url: URL) {
  const face = fontData[cssVariable].find(
    (font) => font.weight === String(weight) && font.style === 'normal',
  );
  const src = face?.src[0];
  if (!src) {
    throw new Error(`Share images: no ${cssVariable} ${weight} in the fonts of astro.config.mjs.`);
  }
  const response = await fetch(experimental_getFontFileURL(src.url, url));
  return { name, weight, style: 'normal' as const, data: await response.arrayBuffer() };
}

const loadFonts = (url: URL) =>
  Promise.all([
    loadFont(ogFonts.heading, '--font-fraunces', 600, url),
    loadFont(ogFonts.body, '--font-atkinson', 400, url),
    loadFont(ogFonts.body, '--font-atkinson', 700, url),
  ]);

// The fonts are the same for every image: the first one loads them, the
// others wait for the same promise.
let fonts: ReturnType<typeof loadFonts> | undefined;

export async function GET({ props, url }: APIContext<Props>) {
  fonts ??= loadFonts(url);

  // 1. Satori: from the JSX to an SVG. It turns letters into shapes, so the
  //    picture no longer needs the fonts.
  const svg = await satori(createElement(OgCard, { ...props.card, stops: props.stops }), {
    ...ogSize,
    fonts: await fonts,
    // Called for a character that no font can draw (an emoji, 한양대). The
    // image would show an empty box: better no build at all.
    loadAdditionalAsset: async (_language, segment) => {
      throw new Error(`Share images: no font can draw "${segment}" ("${props.card.title}").`);
    },
  });

  // 2. sharp, the library behind <Image />: from the SVG to a PNG, since
  //    social networks refuse SVG. A palette of 256 colors is plenty for flat
  //    areas and text, and makes a much smaller file.
  const png = await sharp(Buffer.from(svg)).png({ palette: true }).toBuffer();

  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
