// Interface strings in French and English, and the types that keep them in sync.
// Content (projects, internships…) is translated in src/content/, not here.

/** Supported languages, in display order. Keep in sync with i18n.locales in astro.config.mjs. */
export const langs = ['fr', 'en'] as const;

/** 'fr' | 'en', derived from the array above: adding a language updates the type. */
export type Lang = (typeof langs)[number];

export const defaultLang: Lang = 'fr';

/** Each language's name, written in that language (what the language switcher shows). */
export const languageNames: Record<Lang, string> = {
  fr: 'Français',
  en: 'English',
};

/** Type guard: narrows any string (a URL segment, a header value) to `Lang`. */
export function isLang(value: string): value is Lang {
  return langs.some((lang) => lang === value);
}

// French is the reference: `as const` keeps each key as a literal type, so
// `keyof typeof fr` is the exact list of keys.
const fr = {
  'site.title': 'Développeur logiciel',
  'home.description':
    'Portfolio de développeur logiciel : projets, stages et formations, reliés sur un globe interactif.',
  'hero.pitch':
    "Formé en génie logiciel à l'ÉTS, je conçois des applications fiables, du back-end Java aux interfaces web en TypeScript. Quatre stages, à Montréal et à Nantes, m'ont appris à travailler en équipe Agile, de l'analyse des besoins à la livraison.",
  'hero.downloadCv': 'Télécharger mon CV',
  // Label of this language's résumé when offered from a page in another
  // language, so it is written in its own language (like the language switcher).
  'hero.cvVersion': 'Version française',
  'notFound.title': 'Page introuvable',
  'notFound.text': "Cette page n'existe pas ou a été déplacée.",
  'notFound.backHome': "Retour à l'accueil",
  'skipLink.label': 'Aller au contenu',
  'footer.sourceCode': 'Code source du site',
  // Before the start month of something still going on: "depuis sept. 2025".
  'period.since': 'depuis',
} as const;

export type UiKey = keyof typeof fr;

// The compiler rejects this object if a key is missing, misspelled or extra:
// a missing translation fails `astro check` and the build.
const en: Record<UiKey, string> = {
  'site.title': 'Software Developer',
  'home.description':
    'Software developer portfolio: projects, internships and education, connected on an interactive globe.',
  'hero.pitch':
    'Trained in software engineering at ÉTS Montréal, I build reliable applications, from Java back ends to TypeScript web interfaces. Four internships in Montreal and Nantes taught me to work in Agile teams, from requirements analysis to delivery.',
  'hero.downloadCv': 'Download my résumé',
  'hero.cvVersion': 'English version',
  'notFound.title': 'Page not found',
  'notFound.text': 'This page does not exist or has moved.',
  'notFound.backHome': 'Back to the home page',
  'skipLink.label': 'Skip to content',
  'footer.sourceCode': 'Source code of this site',
  'period.since': 'since',
};

// `satisfies` checks that every language has its strings, without widening the type.
export const ui = { fr, en } satisfies Record<Lang, Record<UiKey, string>>;

/**
 * Returns a `t()` function bound to one language:
 * `const t = useTranslations(lang); t('site.title')`.
 */
export function useTranslations(lang: Lang) {
  return (key: UiKey): string => ui[lang][key];
}
