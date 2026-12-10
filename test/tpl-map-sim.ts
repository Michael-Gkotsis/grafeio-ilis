// Shared parts of the tests of the mapping screen «Πρότυπο μονάδας» (test/tpl-map.test.ts) and of its end-to-end fuzz
// (test/tpl-map-fuzz-*.test.ts): the simulated user, the command that saves the profile, and the fuzz itself. The fuzz is split
// over files only so that its seeds run in parallel; every seed is checked as before (FUZZ_N, default 24).
// Owner layer: test only. Does NOT run anything by itself.
import { describe, it, expect } from 'vitest';
import { modelOfBuffer } from '../src/main/bookModel';
import { fillHkai } from '../src/main/exports';
import { hkaiAdaptive, profileFor } from '../src/main/tplAdapt';
import { apply } from '../src/shared/commands';
import {
  buildTplModel,
  classicFits,
  duplicates,
  kindOfSettings,
  type Choices,
  type TplCreate,
  type TplModel,
} from '../src/core/excel-in/tplMap';
import { Evaluator, UNSUPPORTED } from '../src/core/excel-in/sheetEval';
import { phraseKey } from '../src/shared/lexicon';
import { activePeople } from '../src/shared/rules';
import type { AppState } from '../src/shared/domain';
import { genFillMock, type FillMock } from './mockgen';

export const ctx = {
  today: '2026-09-25',
  newId: (() => {
    let n = 0;
    return () => 'u' + ++n;
  })(),
};
export const posts = (s: AppState) => [
  ...new Set(
    activePeople(s)
      .map((p) => (p.post || '').trim())
      .filter(Boolean),
  ),
];

// what a user does on the screen: accepts every proposal, picks the app's column for the columns the mock says are the unit's own, leaves the rest alone
export function simulate(m: FillMock, model: TplModel): Choices {
  const ch: Choices = { cols: {}, rows: {}, words: {} };
  const taken = (k: string) =>
    model.cols.some((c) => c.value === k && c.state === 'sure') ||
    Object.values(ch.cols).some(
      (x) => (x.k === 'keys' && 'state:' + x.keys[0] === k) || (x.k === 'calc' && 'calc:' + x.what === k),
    );
  const own = (m.profile?.rules?.cols || {}) as Record<string, { t: string; keys: string[] }>;
  for (const c of model.cols) {
    if (c.state === 'sure') continue;
    const rule = own[phraseKey(c.text)];
    if (c.state === 'suggest' && taken(c.suggest))
      ch.cols[c.c] = { k: 'ignore' }; // the screen refuses two columns for one state
    else if (c.state === 'suggest' && c.suggest.startsWith('state:'))
      ch.cols[c.c] = { k: 'keys', keys: [c.suggest.slice(6)] };
    else if (c.state === 'suggest' && c.suggest.startsWith('calc:'))
      ch.cols[c.c] = { k: 'calc', what: c.suggest.slice(5) };
    else if (rule?.t === 'state' && !taken('state:' + rule.keys[0])) ch.cols[c.c] = { k: 'keys', keys: rule.keys };
    else ch.cols[c.c] = { k: 'ignore' };
  }
  for (const r of model.rows) {
    if (r.state === 'sure') continue;
    ch.rows[r.r] = r.state === 'suggest' ? { k: 'row', key: r.suggest } : { k: 'ignore' };
  }
  expect(duplicates(model, ch)).toEqual([]);
  return ch;
}
export const adopt = (
  s: AppState,
  buf: Buffer,
  sheets: Awaited<ReturnType<typeof modelOfBuffer>>,
  choices: Choices,
  creates: TplCreate[] = [],
) => {
  const { profile, state } = profileFor(sheets, s, { choices, creates });
  return {
    profile,
    state: apply(s, { t: 'adaptTpl', profile, create: creates, text: 'δοκιμή' }, ctx).state,
    planned: state,
  };
};

// ------------------------------------------------------------------ end to end: detection → the user's choices → profile → the real export entry
const N = Number(process.env.FUZZ_N || 24);
type Stats = { adaptive: number; classic: number; cells: number };

// one seed: what was wrong goes to `bad` (the caller expects none)
async function fuzzSeed(seed: number, stats: Stats, bad: string[]): Promise<void> {
  const m = await genFillMock(seed);
  const sheets = await modelOfBuffer(m.buf);
  const kind = kindOfSettings(m.s.settings);
  const model = buildTplModel(sheets, { settings: m.s.settings, kind, posts: posts(m.s) });
  const { state } = adopt(m.s, m.buf, sheets, simulate(m, model));
  const fits = classicFits(sheets, state.settings, m.sheet).fits;
  const out = await fillHkai(m.buf, state, m.date, {}).catch((e) => e as Error);
  if (out instanceof Error) {
    if (!fits) bad.push('seed ' + seed + ' adaptive path threw: ' + out.message);
    else stats.classic++;
    return;
  }
  const direct = await hkaiAdaptive(m.buf, state, m.date, {});
  if (fits) {
    // the old path: the very same bytes as without any profile
    const plain = await fillHkai(
      m.buf,
      { ...state, settings: { ...state.settings, tplProfiles: undefined } },
      m.date,
      {},
    ).catch(() => null);
    if (!direct && plain && !Buffer.from(out.data).equals(Buffer.from(plain.data)))
      bad.push('seed ' + seed + ' classic output changed by an unused profile');
    if (direct) bad.push('seed ' + seed + ' adaptive although the old path fits');
    stats.classic++;
    return;
  }
  if (!direct) {
    bad.push(
      'seed ' +
        seed +
        ' not adaptive although the old path does not fit: ' +
        classicFits(sheets, state.settings, m.sheet).why.join('; '),
    );
    return;
  }
  stats.adaptive++;
  expect(out.name).toMatch(/\.xlsx$/);
  expect(out.warnings.length).toBeGreaterThan(0);
  const after = await modelOfBuffer(Buffer.from(out.data));
  const before = sheets;
  const fa = after.find((x) => x.name === m.sheet)!,
    fb = before.find((x) => x.name === m.sheet)!;
  const ev = new Evaluator(after);
  const warned = out.warnings.some((w) => /Έλεγχος με τους τύπους/.test(w));
  for (const [k, truth] of m.truth) {
    const [r, c] = k.split(':').map(Number);
    stats.cells++;
    if (fa.fx.has(k)) {
      const got = ev.cell(fa, r, c);
      const g = got == null || got === '' ? 0 : got;
      if (got !== UNSUPPORTED && g !== truth && !warned)
        bad.push(
          'seed ' + seed + ' ' + k + ' formula shows ' + String(g) + ' truth ' + truth + ' and nothing was said',
        );
      continue;
    }
    const v = fa.rows[r]?.[c];
    const was = fb.rows[r]?.[c];
    if (v === was && (v == null || v === '' || v === 0 ? 0 : Number(v)) !== truth) continue; // not written: reported by the engine (unmapped / skipped)
    if ((v == null || v === '' ? 0 : Number(v)) !== truth)
      bad.push('seed ' + seed + ' ' + k + ' wrote ' + v + ' truth ' + truth);
  }
  // the columns the user left alone are not touched, formulas and labels stay
  for (const u of m.unmappedCols)
    for (let r = 0; r < fb.rows.length; r++)
      if (fb.rows[r]?.[u.c] !== fa.rows[r]?.[u.c])
        bad.push('seed ' + seed + ' unmapped column ' + u.text + ' changed at row ' + r);
  for (const [fk, f] of fb.formulas)
    if (fa.formulas.get(fk) !== f) bad.push('seed ' + seed + ' formula ' + fk + ' changed');
}

/**
 * Registers the fuzz of seeds 1..FUZZ_N whose (seed - 1) % parts === part: one test per seed (nothing unsafe written, numbers equal
 * hkaiCounts, the old path byte for byte), then one test that at least one of them went the adaptive path.
 * @see test/tpl-map-fuzz-1.test.ts
 */
export function fuzzPart(part: number, parts: number): void {
  const seeds = Array.from({ length: N }, (_, i) => i + 1).filter((seed) => (seed - 1) % parts === part);
  describe('ΗΚΑΙ output through fillHkai with a saved profile', () => {
    const stats: Stats = { adaptive: 0, classic: 0, cells: 0 };
    const name =
      'numbers equal hkaiCounts, nothing unsafe is written; templates the old path fills keep it, byte for byte';
    for (const seed of seeds)
      it(name + ': seed ' + seed, async () => {
        const bad: string[] = [];
        await fuzzSeed(seed, stats, bad);
        expect(bad.slice(0, 8)).toEqual([]);
      }, 600000);
    it.runIf(seeds.length > 0)(name + ' (x' + seeds.length + ' of ' + N + '): some went the adaptive path', () => {
      // eslint-disable-next-line no-console
      console.log('adaptive:', stats.adaptive, 'old path:', stats.classic, 'cells compared:', stats.cells);
      expect(stats.adaptive).toBeGreaterThan(0);
    });
  });
}
