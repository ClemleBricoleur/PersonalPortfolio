// @ts-check
import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// Flat config: an array of config objects merged from top to bottom.
// When two objects set the same rule for the same file, the lower one wins.
export default defineConfig([
  // Generated output is never linted (node_modules/ is ignored by default).
  globalIgnores(['dist/', '.astro/', '.wrangler/']),

  // Core JavaScript rules: no-unused-vars, no-undef, no-unreachable…
  js.configs.recommended,

  // TypeScript parser and rules for .ts/.tsx files.
  // Not type-aware on purpose: fast, zero setup. Can be upgraded later to
  // recommendedTypeChecked (catches floating promises, unsafe any…).
  tseslint.configs.recommended,

  // Astro: parses .astro files (TypeScript-aware in the frontmatter and in
  // client-side <script> tags) and adds Astro-specific rules.
  astro.configs.recommended,

  // Accessibility rules adapted to Astro templates: missing alt, empty links,
  // invalid ARIA… Powered by eslint-plugin-jsx-a11y-x (supports ESLint 10).
  astro.configs['jsx-a11y-recommended'],

  // React components (the globe island).
  // - react-hooks: the Rules of Hooks (hooks called in the same order on every
  //   render), effect dependencies, and the purity rules of the React Compiler.
  //   https://react.dev/reference/eslint-plugin-react-hooks
  // - jsx-a11y: the same accessibility rules as the .astro files, for JSX.
  {
    files: ['**/*.tsx'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.configs.recommended],
  },
]);
