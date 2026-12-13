// /robots.txt: what crawlers may read, and where the list of pages is.
//
// This file is a static endpoint: a file of src/pages/ that produces something
// else than an HTML page. Astro drops the .ts extension (robots.txt.ts →
// /robots.txt), calls GET() once during the build and writes the body of the
// Response in dist/robots.txt. Nothing runs when a visitor asks for it.
// Why not a plain file in public/? It would hold a copy of the site's address
// to change by hand on the day the domain changes.
// https://docs.astro.build/en/guides/endpoints/
import type { APIRoute } from 'astro';
import { absoluteUrl } from '../lib/urls';

// Every crawler ("*") may read everything. The Sitemap line must be a full
// URL; the file itself is written by @astrojs/sitemap (astro.config.mjs).
// https://developers.google.com/search/docs/crawling-indexing/robots/create-robots-txt
const body = `User-agent: *
Allow: /

Sitemap: ${absoluteUrl('/sitemap-index.xml')}
`;

// APIRoute is the type of an endpoint's handler: the compiler checks that we
// return a Response. The content type only matters to `astro dev`: in
// production, Cloudflare deduces it from the .txt extension.
export const GET: APIRoute = () =>
  new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
