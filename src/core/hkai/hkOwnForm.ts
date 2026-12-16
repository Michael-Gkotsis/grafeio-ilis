// The Έντυπο that comes out INSTEAD of the app's ΗΚΑΙ (PC.6d3).
//
// Purpose: `hkOwnFormOf(settings)` = the form `settings.hkaiOwn` points at, when it still exists and holds a readable «ΗΚΑΙ» table.
// Does NOT: make the paper (main/features/exports/hkOwn.ts) or decide the file of the unit (the caller checks `forms.hkai.file`).
// Owner layer: core/hkai (pure). Why: the export, the preview, the screens and the delete of a form all ask the same question.
// @decision Michael 15/12 (mockup C17): «Αντί για την ΗΚΑΙ της εφαρμογής».
// Covering test: test/pc6d3-ui.test.ts.
import type { Report } from '../model/reportTypes';
import type { Settings } from '../model/settings';
import { readHkTable } from './hkTableDef';

/**
 * The form that replaces the app's ΗΚΑΙ.
 * @returns null when `hkaiOwn` is missing, the form is gone, or it has no readable `hk`
 */
export function hkOwnFormOf(st: Pick<Settings, 'hkaiOwn' | 'reports'>): Report | null {
  if (!st.hkaiOwn) return null;
  const form = (st.reports || []).find((x) => x.id === st.hkaiOwn);
  return form && readHkTable(form.hk) ? form : null;
}

/**
 * The part of the settings a delete of the form `id` must add: `hkaiOwn` cleared when it points at that form, so the ΗΚΑΙ of the
 * app comes out again (the same `setSettings` = one undo). Nothing for any other form.
 */
export const hkOwnDropPatch = (
  st: Pick<Settings, 'hkaiOwn'>,
  id: string,
): Pick<Settings, 'hkaiOwn'> | Record<string, never> => (st.hkaiOwn === id ? { hkaiOwn: undefined } : {});

/**
 * The id of the form that comes out as the ΗΚΑΙ TODAY: `hkOwnFormOf` and the unit has no own Excel for the ΗΚΑΙ (the export
 * then uses the form, `produce` in main/features/exports/build.ts). «Τα χαρτιά της μέρας» leave that form out of the own forms,
 * because the line of the ΗΚΑΙ already makes it.
 * @param unitFile the file of the unit's own ΗΚΑΙ (`settings.forms.hkai.file`), empty when none
 */
export const hkOwnInUse = (st: Pick<Settings, 'hkaiOwn' | 'reports'>, unitFile?: string): string | null =>
  !unitFile ? (hkOwnFormOf(st)?.id ?? null) : null;
