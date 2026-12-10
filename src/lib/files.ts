// Build-time helpers for files served from public/.
// This code runs in Node while Astro builds the pages, never in the browser:
// it may read the file system.
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';
import type { Lang } from '../i18n/ui';

/**
 * Size of a file from public/, written for humans in the given language:
 * `formatFileSize('/cv/Clement-Belet-CV-FR.pdf', 'fr')` → "240 ko" ("240 kB" in English).
 * A missing file throws, which fails the build instead of shipping a broken link.
 */
export function formatFileSize(publicPath: string, lang: Lang): string {
  // npm scripts run from the project root, so cwd() is that root. A path built
  // from import.meta.url would break: Astro bundles this module elsewhere.
  const { size } = statSync(join(cwd(), 'public', publicPath));

  // Decimal units (1 kB = 1000 bytes), as the Intl units define them.
  const inMegabytes = size >= 1_000_000;

  return new Intl.NumberFormat(lang, {
    style: 'unit',
    unit: inMegabytes ? 'megabyte' : 'kilobyte',
    maximumFractionDigits: inMegabytes ? 1 : 0,
  }).format(inMegabytes ? size / 1_000_000 : size / 1000);
}
