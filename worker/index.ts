// Cloudflare Worker: sends visitors of the site root to their language.
//
// Everything else stays static: Cloudflare serves the files of dist/ directly,
// without running this code. Two kinds of requests reach it:
// - "/", listed in assets.run_worker_first (wrangler.jsonc);
// - URLs that match no file: when a Worker exists, Cloudflare hands them to it
//   instead of answering 404 itself. They go back to the assets, which serve
//   the nearest 404.html (assets.not_found_handling).
// https://developers.cloudflare.com/workers/static-assets/routing/worker-script/
//
// Bundled by Wrangler (esbuild), not by Astro: it may only import plain
// TypeScript, never `astro:*` modules.
import { defaultLang, isLang, type Lang } from '../src/i18n/ui';

/**
 * Bindings declared in wrangler.jsonc. Typed by hand rather than with a
 * dependency: we only call ASSETS.fetch(). `wrangler types` generates the
 * full runtime types if the Worker ever grows.
 */
interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

/**
 * Best language for an Accept-Language header, sent by every browser from its
 * language settings.
 * 'en-CA,en;q=0.9,fr;q=0.8' → 'en'. No header (most bots), or no language we
 * offer → the default language.
 * https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Accept-Language
 */
function pickLanguage(header: string | null): Lang {
  if (!header) return defaultLang;

  const ranked = header
    .split(',')
    .map((part) => {
      // 'fr-CA;q=0.8' → tag 'fr-CA', params ['q=0.8']
      const [tag = '', ...params] = part.trim().split(';');
      // q is the weight, from 0 to 1. Without one, a language weighs 1.
      const q = params.map((param) => param.trim()).find((param) => param.startsWith('q='));
      const weight = q === undefined ? 1 : Number(q.slice(2));
      // Primary subtag only: 'fr-CA' and 'fr-FR' both mean French here.
      const [code = ''] = tag.trim().toLowerCase().split('-');
      return { code, weight: Number.isNaN(weight) ? 0 : weight };
    })
    // q=0 means "not this language".
    .filter(({ weight }) => weight > 0)
    // Highest weight first. sort() is stable: equal weights keep the browser's order.
    .sort((a, b) => b.weight - a.weight);

  for (const { code } of ranked) {
    if (isLang(code)) return code;
  }
  return defaultLang;
}

export default {
  fetch(request: Request, env: Env): Response | Promise<Response> {
    const url = new URL(request.url);

    // Not the root: an unknown URL. Let the assets answer with the 404 page.
    if (url.pathname !== '/') {
      return env.ASSETS.fetch(request);
    }

    const lang = pickLanguage(request.headers.get('Accept-Language'));

    return new Response(null, {
      // 302 (temporary): the answer depends on the visitor, so browsers must
      // ask again next time instead of remembering it, as they would a 301.
      status: 302,
      headers: {
        // The query string is kept (campaign parameters, for instance).
        Location: `/${lang}/${url.search}`,
        // The answer depends on this request header: a cache must not give
        // it to a visitor whose browser asks for another language.
        Vary: 'Accept-Language',
      },
    });
  },
};
