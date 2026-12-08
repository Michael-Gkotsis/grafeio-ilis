// P-200 / P-191: a change of the settings alone does not write again the papers of today and earlier days.
import { describe, expect, it } from 'vitest';
import { formsChange } from '../src/main/features/autowrite/formsChange';
import { holdsBack, staleText } from '../src/main/features/exports/staleHold';
import { setFormsDirty, formsDataChanged, formsDirty } from '../src/main/app/state';
import { fakeState } from './fixtures';

describe('formsChange', () => {
  const a = fakeState();
  it('settings only', () => {
    expect(formsChange(a, { ...a, settings: { ...a.settings } })).toBe('settings');
  });
  it('data with or without settings', () => {
    expect(formsChange(a, { ...a, guards: { ...a.guards } })).toBe('data');
    expect(formsChange(a, { ...a, guards: { ...a.guards }, settings: { ...a.settings } })).toBe('data');
  });
  it('keys the forms never use are no change', () => {
    expect(formsChange(a, { ...a, caps: { ...a.caps } })).toBe('none');
    expect(formsChange(a, a)).toBe('none');
  });
});

describe('holdsBack and staleText', () => {
  it('holds today and past days only when the reason is the settings', () => {
    expect(holdsBack(true, '2027-01-13', '2027-01-13')).toBe(true);
    expect(holdsBack(true, '2027-01-12', '2027-01-13')).toBe(true);
    expect(holdsBack(true, '2027-01-14', '2027-01-13')).toBe(false);
    expect(holdsBack(false, '2027-01-13', '2027-01-13')).toBe(false);
  });
  it('words for today and for a past day', () => {
    expect(staleText('2027-01-13', '2027-01-13')).toBe(
      'Γράφτηκε με τις παλιές ρυθμίσεις. Δεν ξαναγράφτηκε μόνο του, γιατί είναι χαρτί της σήμερα.',
    );
    expect(staleText('2027-01-12', '2027-01-13')).toContain('της 12/01.');
  });
});

describe('the flags', () => {
  it('a data reason stays when a settings change comes after it; false clears both', () => {
    setFormsDirty(false);
    setFormsDirty(true, true);
    expect(formsDirty && formsDataChanged).toBe(false);
    setFormsDirty(true);
    setFormsDirty(true, true);
    expect(formsDataChanged).toBe(true);
    setFormsDirty(false);
    expect(formsDataChanged).toBe(false);
  });
});

describe('StaleBox list', () => {
  it('lists only the forms with a stale text and a kind', async () => {
    const { staleForms } = await import('../src/renderer/pages/reports/ui/StaleBox');
    const f = { form: 'froura', date: '2027-01-13', file: '/x/a.xlsx', at: '07:40' } as never;
    const old = { ...(f as object), kind: 'froura', stale: 'x' } as never;
    expect(staleForms([f, old])).toEqual([old]);
  });
});
