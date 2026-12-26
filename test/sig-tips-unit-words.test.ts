// The tip of «Υπογραφές στο χαρτί…» says the unit's own words (a Λόχος must not read «ΔΚΤΗΣ ΙΛΗΣ»).
import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StoreCtx, type StoreValue } from '../src/renderer/shared/model';
import { SigsMenu } from '../src/renderer/widgets/export/ui/SigsMenu';
import { sigsTextFor } from '../src/core/forms/sigs';
import { fakeState } from './fixtures';

const tip = (unitKind: 'ili' | 'lochos') => {
  const state = fakeState();
  state.settings = { ...state.settings, unitKind };
  const store = { state, run: async () => true } as unknown as StoreValue;
  const menu = createElement(SigsMenu, { form: 'froura', date: '2026-11-13', label: 'η ΦΡΟΥΡΑ', go: () => {} });
  return renderToStaticMarkup(createElement(StoreCtx.Provider, { value: store }, menu));
};

describe('signature tips follow the unit kind', () => {
  it('a Λόχος reads ΛΟΧΟΥ and ΤΑΓΜΑΤΟΣ, an Ίλη stays as it was', () => {
    expect(tip('lochos')).toContain('Ο ΑΛΧΙΑΣ ΛΟΧΟΥ · Ο ΔΚΤΗΣ ΛΟΧΟΥ · ΤΟ 2ο ΓΡΑΦΕΙΟ · Ο ΔΚΤΗΣ ΤΑΓΜΑΤΟΣ');
    expect(tip('lochos')).not.toContain('ΙΛΗΣ');
    expect(tip('ili')).toContain('Ο ΑΛΧΙΑΣ ΙΛΗΣ · Ο ΔΚΤΗΣ ΙΛΗΣ · ΤΟ 2ο ΓΡΑΦΕΙΟ · Ο ΔΚΤΗΣ ΕΠΧΙΑΣ');
  });
  it('keeps the name as typed', () => {
    const list = [{ art: 'Ο', title: 'ΔΚΤΗΣ ΙΛΗΣ', name: 'Τεστ Δοκιμής' }];
    expect(sigsTextFor({ unitKind: 'lochos' }, list)).toBe('Ο ΔΚΤΗΣ ΛΟΧΟΥ (Τεστ Δοκιμής)');
  });
});
