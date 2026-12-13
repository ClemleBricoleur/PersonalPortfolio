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
  // Résumé links, in the hero and at the end of the About page.
  'contact.downloadCv': 'Télécharger mon CV',
  // Label of this language's résumé when offered from a page in another
  // language, so it is written in its own language (like the language switcher).
  'contact.cvVersion': 'Version française',
  // Home page section under the hero.
  'home.featured': 'Projets phares',
  'home.allProjects': 'Voir tous les projets',
  // Heading of the home page timeline: schools and internships, oldest first.
  'home.journey': 'Parcours',
  // Globe section of the home page: a point per city, a card on hover.
  'home.places': "Où j'ai étudié et travaillé",
  'home.placesHint': "Survolez ou touchez un point pour voir ce que j'y ai fait.",
  // Name of the icon button that stops or restarts the slow turning of the globe.
  'globe.pause': 'Mettre en pause la rotation du globe',
  'globe.resume': 'Reprendre la rotation du globe',
  // Counts on the cards of the globe ("3 stages"), picked with Intl.PluralRules.
  'count.internships.one': 'stage',
  'count.internships.other': 'stages',
  'count.projects.one': 'projet',
  'count.projects.other': 'projets',
  'notFound.title': 'Page introuvable',
  'notFound.text': "Cette page n'existe pas ou a été déplacée.",
  'notFound.backHome': "Retour à l'accueil",
  'skipLink.label': 'Aller au contenu',
  // Name of the header menu for screen readers: "navigation, Principale".
  'nav.label': 'Principale',
  // Breadcrumb at the top of detail pages: "Accueil › Projets".
  'breadcrumb.label': "Fil d'Ariane",
  'breadcrumb.home': 'Accueil',
  'footer.sourceCode': 'Code source du site',
  // Before the start month of something still going on: "depuis sept. 2025".
  'period.since': 'depuis',
  // Detail pages: what kind of entry this is, above its title.
  'kind.project': 'Projet',
  'kind.internship': 'Stage',
  'kind.education': 'Formation',
  'kind.place': 'Lieu',
  // Titles of the list pages, links of the menu, and headings of the related
  // entries on detail pages.
  'section.education': 'Formations',
  'section.internships': 'Stages',
  'section.projects': 'Projets',
  // Introductions of the list pages, under their h1; also their search result
  // summary. They say the order, so nobody wonders why the list starts in 2026.
  'projects.intro':
    "Des projets menés pendant mes études, du plus récent au plus ancien. Chacun renvoie à la formation pendant laquelle je l'ai réalisé.",
  'internships.intro':
    "Mes stages en entreprise, du plus récent au plus ancien. Chacun renvoie à la formation pendant laquelle je l'ai effectué.",
  'education.intro':
    'Mon parcours de formation, du plus récent au plus ancien. Chaque école mène aux stages et aux projets de cette période.',
  // About page: its h1, also the link in the menu; then the sentence under it,
  // also the search result summary. The text itself is in src/content/pages/.
  'about.title': 'À propos',
  'about.intro':
    'Développeur logiciel formé au Mans, à Nantes et à Montréal. Ce qui me plaît : construire un logiciel, et en parler directement avec le client.',
  // Search result summary of a place page, after "Montréal, Canada.".
  'place.description': 'Formations, stages et projets liés à ce lieu.',
  // Labels of the key facts box on detail pages.
  'fact.education': 'Formation',
  'fact.place': 'Lieu',
  'fact.stack': 'Technologies',
  'project.repo': 'Code source',
  'project.live': 'Voir en ligne',
  // Links to the previous and next entries, at the bottom of detail pages.
  'pager.label': 'Précédent et suivant',
  'pager.previous': 'Précédent',
  'pager.next': 'Suivant',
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
  'contact.downloadCv': 'Download my résumé',
  'contact.cvVersion': 'English version',
  'home.featured': 'Featured projects',
  'home.allProjects': 'See all projects',
  'home.journey': 'Journey',
  'home.places': 'Where I studied and worked',
  'home.placesHint': 'Hover over or tap a point to see what I did there.',
  'globe.pause': 'Pause the globe rotation',
  'globe.resume': 'Resume the globe rotation',
  'count.internships.one': 'internship',
  'count.internships.other': 'internships',
  'count.projects.one': 'project',
  'count.projects.other': 'projects',
  'notFound.title': 'Page not found',
  'notFound.text': 'This page does not exist or has moved.',
  'notFound.backHome': 'Back to the home page',
  'skipLink.label': 'Skip to content',
  'nav.label': 'Main',
  'breadcrumb.label': 'Breadcrumb',
  'breadcrumb.home': 'Home',
  'footer.sourceCode': 'Source code of this site',
  'period.since': 'since',
  'kind.project': 'Project',
  'kind.internship': 'Internship',
  'kind.education': 'Education',
  'kind.place': 'Place',
  'section.education': 'Education',
  'section.internships': 'Internships',
  'section.projects': 'Projects',
  'projects.intro':
    'Projects from my studies, most recent first. Each one links to the education it was built during.',
  'internships.intro':
    'My internships, most recent first. Each one links to the education it was part of.',
  'education.intro':
    'My education, most recent first. Each school leads to the internships and projects of that period.',
  'about.title': 'About',
  'about.intro':
    'Software developer trained in Le Mans, Nantes and Montreal. What I enjoy: building software, and talking it through directly with the client.',
  'place.description': 'Education, internships and projects tied to this place.',
  'fact.education': 'Education',
  'fact.place': 'Place',
  'fact.stack': 'Technologies',
  'project.repo': 'Source code',
  'project.live': 'See it live',
  'pager.label': 'Previous and next',
  'pager.previous': 'Previous',
  'pager.next': 'Next',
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
