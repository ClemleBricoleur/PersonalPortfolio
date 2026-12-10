// Site identity, in one place. Interface strings that change with the language
// live in src/i18n/ui.ts; this file holds what stays the same in both.
import type { Lang } from '../i18n/ui';

export const site = {
  name: 'Clément Belet',
  links: {
    linkedin: 'https://www.linkedin.com/in/clement-belet/',
    github: 'https://github.com/ClemleBricoleur',
    /** Repository of this site: recruiters can read how it is built. */
    sourceCode: 'https://github.com/ClemleBricoleur/PersonalPortfolio',
  },
  /**
   * Résumés, served as is from public/. The file name is also the name of the
   * downloaded file, so it stays explicit and ASCII (no accent, no space).
   * `satisfies` makes the compiler require one résumé per language.
   */
  cv: {
    fr: '/cv/Clement-Belet-CV-FR.pdf',
    en: '/cv/Clement-Belet-CV-EN.pdf',
  } satisfies Record<Lang, string>,
} as const;
