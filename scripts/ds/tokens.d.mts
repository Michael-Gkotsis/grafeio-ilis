// Types of scripts/ds/tokens.mjs, for test/ds-tokens.test.ts.
//
// Purpose: gives the exports their types so the test needs no `@ts-ignore`.
// Does NOT: contain code.
// Owner layer: build tooling (architecture).

/** One token of a family of the design system: a name, a value (per theme for colours and shadows) and a usage note. */
export interface DsToken {
  name: string;
  value: string | Record<string, string>;
  usage: string;
}

/** One pair of test/contrast.test.ts with its WCAG 2 ratio in both themes (NaN when a colour is not a plain hex). */
export interface DsContrast {
  a: string;
  b: string;
  kind: 'text' | 'UI 3:1' | 'divider';
  aa: number | null;
  min: number;
  light: number;
  dark: number;
}

/** WCAG 2.x contrast ratio of two #rrggbb colours (1…21). */
export function ratio(a: string, b: string): number;

/**
 * Reads palette.css + tokens.css of `repo` and gives the design system's data.
 * `appNames` = every custom property of the two files; `sizeCss` = their media and compact blocks, verbatim.
 */
export function buildTokens(repo: string): {
  tokens: { color: { tokens: DsToken[] } } & Record<string, { tokens: DsToken[] } | unknown>;
  appNames: string[];
  contrast: DsContrast[];
  sizeCss: string;
  /** #rrggbb of a colour token in a theme; null for a transparent colour. */
  hexOf: (name: string, theme: 'light' | 'dark') => string | null;
};
