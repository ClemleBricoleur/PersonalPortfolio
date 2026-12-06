// @ts-check
/** @type {import('prettier').Config} */
export default {
  // Single quotes and 100-column lines across the whole codebase.
  singleQuote: true,
  printWidth: 100,
  plugins: ['prettier-plugin-astro'],
  // Recommended by prettier-plugin-astro: name the parser explicitly for .astro files.
  overrides: [{ files: '*.astro', options: { parser: 'astro' } }],
};
