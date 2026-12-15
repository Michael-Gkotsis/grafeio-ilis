// PR 3.3: «Πού μπαίνει › Όλα τα χαρτιά» (P-040 a) and the note under the header-side box (P-046). Fake names only.
import { describe, expect, it } from 'vitest';
import { TODAY, headUseOf, type DocHead } from '../src/core/forms/docHead';
import type { Settings } from '../src/core/model/settings';
import { SIG_FORMS } from '../src/core/forms/sigs';
import { allState, starAll, tickAll } from '../src/renderer/pages/settings/model/headsAll';
import { hdSideNote } from '../src/renderer/pages/settings/model/hdSideNote';

const head: DocHead = { id: 'h1', name: 'Με εικόνα', z: [[], [], []] };
const st = (headUse?: Settings['headUse']) => ({ heads: [head], headUse }) as Pick<Settings, 'heads' | 'headUse'>;

describe('tickAll', () => {
  it('ticks the header on every paper in one change; the first one stays where it was', () => {
    const base = st();
    const next = st(tickAll(base, SIG_FORMS, 'h1'));
    expect(allState(next, SIG_FORMS, 'h1').on).toBe(SIG_FORMS.length);
    expect(headUseOf(next, 'hkai').def).toBe(TODAY);
  });
  it('a second press takes it off every paper again, and the saved setting is empty', () => {
    const on = st(tickAll(st(), SIG_FORMS, 'h1'));
    expect(tickAll(on, SIG_FORMS, 'h1')).toBeUndefined();
  });
  it('keeps at least one header on a paper where it is the only one', () => {
    const only = st({ hkai: { on: ['h1'], def: 'h1' } });
    const off = st(tickAll(st(tickAll(only, SIG_FORMS, 'h1')), SIG_FORMS, 'h1'));
    expect(headUseOf(off, 'hkai').on.length).toBeGreaterThan(0);
  });
});

describe('starAll', () => {
  it('makes the header the first one on every paper, ticking it where needed', () => {
    const next = st(starAll(st(), SIG_FORMS, 'h1'));
    const s = allState(next, SIG_FORMS, 'h1');
    expect(s).toEqual({ on: SIG_FORMS.length, def: SIG_FORMS.length, total: SIG_FORMS.length });
  });
});

describe('hdSideNote', () => {
  it('says nothing when «Όπως σήμερα» is the first header of a paper that obeys the box', () => {
    expect(hdSideNote(st(), 'froura')).toBeNull();
  });
  it('says that the ΗΚΑΙ is always on the left', () => {
    expect(hdSideNote(st(), 'hkai')).toMatch(/πάντα την κεφαλίδα αριστερά/);
  });
  it('names the header that decides when another one is first', () => {
    const next = st(starAll(st(), SIG_FORMS, 'h1'));
    expect(hdSideNote(next, 'outs')).toMatch(/«Με εικόνα»/);
  });
});
