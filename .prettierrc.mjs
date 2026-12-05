// @ts-check
/** @type {import('prettier').Config} */
export default {
  // Same style as the code samples in docs/PROJECT.md.
  singleQuote: true,
  printWidth: 100,
  plugins: ['prettier-plugin-astro'],
  // Recommended by prettier-plugin-astro: name the parser explicitly for .astro files.
  overrides: [{ files: '*.astro', options: { parser: 'astro' } }],
};
