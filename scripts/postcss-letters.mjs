// PostCSS plugin of the renderer build (PE.3 «Μέγεθος γραμμάτων»).
//
// Purpose: a font size written as `Npx` (a `font-size` declaration, the size of a `font` shorthand or a `--t-*` type token) becomes
//   `calc(Npx + var(--ls, 0px))`; `--ls` is 0px (unset), 1px or 2px on <html> (base.css), so one attribute grows every letter.
//   Why whole pixels and not a factor: a factor gave sizes like 14.04px, and bench:ui opened the screens ~15% slower
//   (text at fractional sizes is laid out and drawn slower); +1px keeps whole sizes where they were whole.
// Does NOT: touch sizes in rem/em/var(), line heights, boxes, the print window CSS or the paper previews (their own CSS).
// Why a plugin: ~500 `font-size: Npx` rules would otherwise change in many files; with `--ls` unset the computed values are
//   the same numbers as before (bench:styles must show 0 differences at «Κανονικά»).
// Covering test: test/pe3-size.test.ts.
const PX = /^(\d*\.?\d+)px$/;
/** The size inside a `font` shorthand: the first `Npx` at the start or after a space. */
const FONT_PX = /(^|\s)(\d*\.?\d+)px(?=\/|\s|$)/;

/** @returns the PostCSS plugin object. */
export default function lettersScale() {
  return {
    postcssPlugin: 'letters-scale',
    Declaration(decl) {
      // the shorthand `font: 600 11px/1 var(--f-mono)`: only its size (the first Npx) scales
      if (decl.prop === 'font') {
        decl.value = decl.value.replace(FONT_PX, (_all, pre, n) => `${pre}calc(${n}px + var(--ls, 0px))`);
        return;
      }
      if (decl.prop !== 'font-size' && !decl.prop.startsWith('--t-')) return;
      const m = PX.exec(decl.value.trim());
      if (m) decl.value = `calc(${m[1]}px + var(--ls, 0px))`;
    },
  };
}
lettersScale.postcss = true;
