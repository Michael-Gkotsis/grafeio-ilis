/*
 * Design system tokens from the code: reads palette.css + tokens.css and gives the `tokens.json` of the design system
 * («Γραφείο Λοχία» Design System artifact), the WCAG table of every pair `test/contrast.test.ts` checks, and the size
 * rules the system cannot hold (media blocks, compact density) as plain CSS.
 *
 * Purpose: the code is the source of the look; the design system is a copy that people can try changes on.
 * Does NOT: write any file, publish, or change the app (scripts/ds/export.mjs writes; DS-2 will bring changes back).
 * Owner: architecture (build tooling). Why plain .mjs: run by node with no build step, like the other scripts.
 * Token names are the app's names on purpose: the system's generated tokens.css then overrides the app's own values
 *   in the screens page, so a change in the system shows on every screen.
 * Covering test: test/ds-tokens.test.ts.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const readJson = (name) => JSON.parse(readFileSync(path.join(here, name), 'utf8'));

/** @returns {{name: string, value: string, note: string}[]} the custom properties of a CSS block, in order */
const decls = (block) =>
  block.split('\n').flatMap((line) => {
    const m = /^\s*--([a-z0-9-]+):\s*([^;]+);\s*(?:\/\*\s*(.*?)\s*\*\/)?/.exec(line);
    return m ? [{ name: m[1], value: m[2].trim(), note: m[3] || '' }] : [];
  });

/** The text inside the braces of the first block whose selector starts at `head`. */
const blockAfter = (src, head) => {
  const at = src.indexOf(head);
  if (at < 0) throw new Error('tokens.css: missing block ' + head);
  const start = src.indexOf('{', at) + 1;
  let depth = 1;
  let end = start;
  while (depth) {
    depth += src[end] === '{' ? 1 : src[end] === '}' ? -1 : 0;
    end++;
  }
  return src.slice(start, end - 1);
};

const FAMILY = {
  neutral: 'page, cards, text, borders',
  sage: 'hover, group bands, quiet fills',
  olive: 'the brand: main button, top bar, chosen item',
  green: 'ok',
  amber: 'warning',
  red: 'error, empty seat',
  blue: 'information, links',
  violet: 'Ε.Υ.',
  teal: 'ΔΝ',
  ember: 'the five steps of an end that comes closer, Λήξεις',
  paper: 'the soft sheet of a file preview in the dark theme',
  slate: 'the grey behind a page preview',
  xl: 'the Excel look of a preview',
};

const TYPE = {
  fonts: [],
  groups: [
    {
      name: 'Headings',
      family: 'display',
      styles: [
        {
          name: 't-title',
          fontSize: '25px',
          lineHeight: 1.4,
          fontWeight: 700,
          sample: 'Υπηρεσίες',
          usage: 'Title of a page. Compact: 20px.',
        },
        {
          name: 't-xl',
          fontSize: '20px',
          lineHeight: 1.4,
          fontWeight: 700,
          sample: 'Νέα υπηρεσία',
          usage: 'Title of a dialog, large number of a KPI box.',
        },
        {
          name: 't-lg',
          fontSize: '16px',
          lineHeight: 1.4,
          fontWeight: 700,
          sample: 'Οι δουλειές της μέρας',
          usage: 'Title of a section inside a page or a dialog.',
        },
        {
          name: 't-card',
          fontSize: '15.5px',
          lineHeight: 1.4,
          fontWeight: 650,
          sample: 'Το χαρτί',
          usage: 'Title of a card. Compact: 14px.',
        },
      ],
    },
    {
      name: 'Text',
      family: 'body',
      styles: [
        {
          name: 't-md',
          fontSize: '14.5px',
          lineHeight: 1.4,
          fontWeight: 400,
          sample: 'Λείπουν 2 άτομα στη ΦΡΟΥΡΑ της Τρίτης.',
          usage: 'Reading text: rows, fields, sentences. Compact: 14px. Use 600 or 650 for the name in a row.',
        },
        {
          name: 't-ctl',
          fontSize: '14px',
          lineHeight: 1.4,
          fontWeight: 600,
          sample: 'Αποθήκευση σε Excel',
          usage: 'Text of a button. Compact: 13.5px.',
        },
        {
          name: 't-sm',
          fontSize: '13px',
          lineHeight: 1.4,
          fontWeight: 400,
          sample: 'Τελευταία αλλαγή 08/12/2026',
          usage: 'Second line of a row, help text, table headings (600).',
        },
        {
          name: 't-xs',
          fontSize: '12px',
          lineHeight: 1.4,
          fontWeight: 700,
          sample: 'ΚΕΝΗ',
          usage: 'Badges and chips (700, often capitals). The smallest size: never for a sentence.',
        },
      ],
    },
    {
      name: 'Data',
      family: 'mono',
      styles: [
        {
          name: 't-mono',
          fontSize: '13px',
          lineHeight: 1.4,
          fontWeight: 400,
          sample: 'Θ1α · B12 · 08/12/2026',
          usage: 'PROPOSED style name (the font stack exists as --f-mono): cell addresses, seat codes, file names.',
        },
      ],
    },
  ],
};

const BREAKPOINTS = {
  note: 'PROPOSED names for widths the CSS already uses. CSS variables cannot sit in a media query, so these are names to write in comments next to each @media.',
  tokens: [
    { name: 'bp-phone', value: '767px', usage: 'PROPOSED. max-width: phone layout (7 rules use it).' },
    {
      name: 'bp-rail',
      value: '1023px',
      usage:
        'PROPOSED. max-width: the side menu becomes the icon rail in «Αυτόματο». The 1024×768 target screen is just above it.',
    },
    { name: 'bp-narrow', value: '1279px', usage: 'PROPOSED. max-width: narrow desktop (7 rules use it).' },
    {
      name: 'bp-wide',
      value: '1300px',
      usage: 'PROPOSED. min-width: side menu 220px; below it 208px and nav buttons 36px.',
    },
    {
      name: 'bp-short',
      value: '740px',
      usage: 'PROPOSED. max-height: a PC with a task bar (698px high); nav buttons 34px so 14 fit.',
    },
  ],
};

const lum = (hex) => {
  const c = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
/** WCAG 2.x contrast ratio of two #rrggbb colours (1…21). */
export const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/**
 * Reads the code and gives the design system's data.
 * @param {string} repo root of the repository (or worktree)
 * @returns {{tokens: object, appNames: string[], contrast: {a: string, b: string, kind: string, aa: number|null, min: number, light: number, dark: number}[], sizeCss: string}}
 *   `hexOf(name, 'light' | 'dark')` = the #rrggbb of a colour token in a theme (null for a transparent colour);
 *   `appNames` = every custom property of palette.css + tokens.css; `sizeCss` = the media blocks and the compact
 *   density block of tokens.css, verbatim (unlayered in the screens page they win over the system's plain :root sizes).
 */
export function buildTokens(repo) {
  const pal = readFileSync(path.join(repo, 'src/renderer/shared/ui/palette.css'), 'utf8');
  const tok = readFileSync(path.join(repo, 'src/renderer/shared/ui/tokens.css'), 'utf8');
  const prim = decls(pal);
  const light = [
    ...decls(blockAfter(tok, ':root,\n.xl__scroll')),
    ...decls(blockAfter(tok.slice(tok.indexOf('/* tone of the paper')), ':root {')),
  ];
  const dark = decls(blockAfter(tok, ':root[data-theme="dark"] {'));
  const darkMedia = decls(blockAfter(tok, ':root:not([data-theme="light"]) {'));
  const pairs = (d) => JSON.stringify(d.map((x) => [x.name, x.value]));
  if (pairs(dark) !== pairs(darkMedia)) throw new Error('tokens.css: the two dark blocks differ');
  const sizesSrc = tok.slice(tok.indexOf('/* sizes and fonts'));
  const sizes = decls(blockAfter(sizesSrc, ':root {'));
  const compact = Object.fromEntries(
    decls(blockAfter(tok, ':root[data-density="compact"] {')).map((d) => [d.name, d.value]),
  );

  const primMap = Object.fromEntries(prim.map((d) => [d.name, d.value]));
  const lightMap = Object.fromEntries(light.map((d) => [d.name, d.value]));
  const darkMap = { ...lightMap, ...Object.fromEntries(dark.map((d) => [d.name, d.value])) };
  const resolve = (v, map, depth = 0) => {
    const m = /^var\(--([a-z0-9-]+)\)$/.exec(v);
    if (!m) return v;
    const next = primMap[m[1]] ?? map[m[1]];
    if (next == null || depth > 16) throw new Error('tokens.css: cannot resolve ' + v);
    return resolve(next, map, depth + 1);
  };
  const alias = (v) => {
    const m = /^var\(--([a-z0-9-]+)\)$/.exec(v);
    return m ? `{${m[1]}}` : v;
  };
  const shadowOf = (v, map) => v.replace(/var\(--([a-z0-9-]+)\)/g, (_, n) => resolve(`var(--${n})`, map));

  const notes = { color: readJson('notes-color.json'), size: readJson('notes-size.json') };
  const isShadow = (n) => n === 'shadow' || n === 'shadow-sm';
  const semantic = light
    .filter((d) => !isShadow(d.name))
    .map((d) => {
      const usage = notes.color[d.name] || d.note;
      if (!usage) throw new Error('scripts/ds/notes-color.json: no usage note for --' + d.name);
      const value = { light: alias(d.value) };
      if (darkMap[d.name] !== d.value) value.dark = alias(darkMap[d.name]);
      return { name: d.name, value, usage };
    });
  const primitives = prim.map((d) => {
    const fam = d.name.split('-')[1];
    const what = FAMILY[fam]
      ? `Primitive, ${fam} ramp (${FAMILY[fam]}).`
      : 'Primitive, single colour or transparent colour.';
    return {
      name: d.name,
      value: d.value,
      usage: what + ' Read it only through a semantic token; a component never uses a primitive.',
    };
  });
  const sizeTok = (names) =>
    names.map((n) => {
      const d = sizes.find((s) => s.name === n);
      if (!d || !notes.size[n]) throw new Error('size token or note missing: ' + n);
      return {
        name: n,
        value: d.value,
        usage: notes.size[n] + (compact[n] ? ` Compact density («Συμπαγής»): ${compact[n]}.` : ''),
      };
    });
  const fontOf = (n) => sizes.find((s) => s.name === n).value;

  const tokens = {
    name: 'Γραφείο Λοχία',
    version: 1,
    meta: { source: 'code: src/renderer/shared/ui/palette.css + tokens.css (scripts/ds/export.mjs)' },
    color: {
      themes: [
        { id: 'light', name: 'Φωτεινό (light)' },
        { id: 'dark', name: 'Σκοτεινό (dark)' },
      ],
      tokens: [...semantic, ...primitives],
    },
    type: { ...TYPE, families: { display: fontOf('f-display'), body: fontOf('f-body'), mono: fontOf('f-mono') } },
    spacing: { tokens: sizeTok(['gap-1', 'gap-2', 'gap-3', 'gap-4', 'gap-5']) },
    radius: { tokens: sizeTok(['r-ctl', 'r-card', 'r-dlg', 'radius', 'radius-lg']) },
    shadow: {
      note: 'Elevation. Two levels only: a flat card has --shadow-sm, a pop-up (dialog, menu, toast) has --shadow.',
      tokens: [
        {
          name: 'shadow-sm',
          value: { light: shadowOf(lightMap['shadow-sm'], lightMap), dark: shadowOf(darkMap['shadow-sm'], darkMap) },
          usage: 'Level 1: a card or a field on the page.',
        },
        {
          name: 'shadow',
          value: { light: shadowOf(lightMap.shadow, lightMap), dark: shadowOf(darkMap.shadow, darkMap) },
          usage: 'Level 2: a dialog, a pop-up menu, a toast. Never on a card.',
        },
      ],
    },
    size: {
      note: 'Control and layout sizes. «Κανονική» density; the compact value is in each note.',
      tokens: sizeTok([
        'h-ctl',
        'h-sm',
        'pad-ctl',
        'h-row',
        'h-nav',
        'h-menu',
        'chip-h',
        'target-min',
        'top-h',
        'side-w',
        'rail-w',
        'nav-h',
        'dock-w',
      ]),
    },
    breakpoint: BREAKPOINTS,
  };

  // the pairs of test/contrast.test.ts, read as plain JS so the table always follows the test
  const ct = readFileSync(path.join(repo, 'test/contrast.test.ts'), 'utf8');
  const body = ct
    .slice(ct.indexOf('const PAIRS'), ct.indexOf('// [κείμενο/στοιχείο, φόντο, ελάχιστο Lc]'))
    .replace('const PAIRS: [string, string, number][] =', 'return')
    .replace(/ as \[string, string, number\](\[\])?/g, '');
  const hex = (n, map) => {
    const v = resolve(`var(--${n})`, map);
    return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null;
  };
  const seen = new Set();
  const contrast = new Function(body)().flatMap(([a, b, min]) => {
    if (seen.has(a + '|' + b)) return [];
    seen.add(a + '|' + b);
    const kind = min >= 4.5 ? 'text' : min >= 2.5 ? 'UI 3:1' : 'divider';
    const [lightR, darkR] = [lightMap, darkMap].map((m) => {
      const x = hex(a, m);
      const y = hex(b, m);
      return x && y ? ratio(x, y) : NaN;
    });
    return [{ a, b, kind, aa: kind === 'text' ? 4.5 : kind === 'UI 3:1' ? 3 : null, min, light: lightR, dark: darkR }];
  });

  const appNames = [...prim, ...light, ...sizes].map((d) => d.name);
  const sizeCss = tok.slice(tok.indexOf('/* the menu is 220 px'));
  return { tokens, appNames, contrast, sizeCss, hexOf: (n, theme) => hex(n, theme === 'dark' ? darkMap : lightMap) };
}
