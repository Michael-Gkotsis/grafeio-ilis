// PostCSS plugin of the renderer build (PE.3 «Μέγεθος γραμμάτων»).
//
// Purpose: a font size written as `Npx` (a `font-size` declaration or a `--t-*` type token) becomes
//   `calc(Npx * var(--ls, 1))`; `--ls` is 1 (unset), 1.08 or 1.16 on <html> (base.css), so one attribute scales every letter.
// Does NOT: touch sizes in rem/em/var(), line heights, boxes, the print window CSS or the paper previews (their own CSS).
// Why a plugin: ~500 `font-size: Npx` rules would otherwise change in many files; with `--ls` unset the computed values are
//   the same numbers as before (bench:styles must show 0 differences at «Κανονικά»).
// Covering test: test/pe3-size.test.ts.
const PX = /^(\d*\.?\d+)px$/;

/** @returns the PostCSS plugin object. */
export default function lettersScale() {
  return {
    postcssPlugin: 'letters-scale',
    Declaration(decl) {
      if (decl.prop !== 'font-size' && !decl.prop.startsWith('--t-')) return;
      const m = PX.exec(decl.value.trim());
      if (m) decl.value = `calc(${m[1]}px * var(--ls, 1))`;
    },
  };
}
lettersScale.postcss = true;
