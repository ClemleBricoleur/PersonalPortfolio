// Site identity, in one place. Interface strings that change with the language
// live in src/i18n/ui.ts; this file holds what stays the same in both.
// The résumé paths join it with the hero.
export const site = {
  name: 'Clément Belet',
  links: {
    linkedin: 'https://www.linkedin.com/in/clement-belet/',
    github: 'https://github.com/ClemleBricoleur',
    /** Repository of this site: recruiters can read how it is built. */
    sourceCode: 'https://github.com/ClemleBricoleur/PersonalPortfolio',
  },
} as const;
