// The design system («Γραφείο Λοχία» Design System artifact) is a copy of the app's tokens: names must match both ways.
//
// Purpose: (1) every custom property of palette.css + tokens.css is in the design system's tokens.json (a new token
//   without a usage note in scripts/ds/notes-*.json fails here); (2) every token of tokens.json that is not marked
//   PROPOSED is a property of the app, so a value changed in the design system lands on a real token (DS-2);
//   (3) every contrast pair resolves to two colours in both themes.
// Does NOT: build the screens or publish (npm run ds:export), or judge the ratios (test/contrast.test.ts does).
import path from 'path';
import { describe, expect, it } from 'vitest';
import { buildTokens, type DsToken } from '../scripts/ds/tokens.mjs';

const { tokens, appNames, contrast } = buildTokens(path.join(__dirname, '..'));
const families = Object.values(tokens).flatMap((f) =>
  f && typeof f === 'object' && 'tokens' in f ? (f as { tokens: DsToken[] }).tokens : [],
);
const type = (tokens as unknown as { type: { groups: { styles: { name: string }[] }[] } }).type;
const styleNames = type.groups.flatMap((g) => g.styles.map((s) => s.name));
// font stacks are type.families (display, body, mono); --lh is the line height of every style
const typeProps = ['f-display', 'f-body', 'f-mono', 'lh'];

describe('design system tokens = app tokens', () => {
  it('every app token is in the design system', () => {
    const known = new Set([...families.map((t) => t.name), ...styleNames, ...typeProps]);
    expect(appNames.filter((n) => !known.has(n))).toEqual([]);
  });
  it('every design system token that is not PROPOSED is an app token', () => {
    const app = new Set(appNames);
    const extra = [...families, ...type.groups.flatMap((g) => g.styles as unknown as DsToken[])]
      .filter((t) => !app.has(t.name) && !(t.usage ?? '').includes('PROPOSED'))
      .map((t) => t.name);
    expect(extra).toEqual([]);
  });
  it('every token name is used once', () => {
    const names = families.map((t) => t.name);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });
  it('every contrast pair resolves in both themes', () => {
    expect(contrast.length).toBeGreaterThan(50);
    expect(
      contrast.filter((c) => Number.isNaN(c.light) || Number.isNaN(c.dark)).map((c) => `${c.a} on ${c.b}`),
    ).toEqual([]);
  });
});
