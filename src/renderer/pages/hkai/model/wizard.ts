// Pure rules of the «Οδηγός ΗΚΑΙ» (ΗΚΑΛ in a Λόχος): the five steps, their words, the checks of step 5 and two patches.
//
// Purpose: `WIZ_STEPS`, `wizardTitle`, `wizardChecks` (what looks wrong on the paper of the day, each line with the step
//   that fixes it), `kindPatch` (the settings of the other unit kind, like the card «Μονάδα και έντυπα») and
//   `ownFileBinding` (the binding of the unit's own ΗΚΑΙ file, like the row of Ρυθμίσεις › Αρχεία Excel › Έντυπα).
// Does NOT: write anything, draw anything or call `window.api` (model/useHkWizard.ts and ui/wizard/ do).
// Owner layer: renderer/pages/hkai. Why: PB.2a (Michael 15/12, mockups A11-A15). The words take `hk` (ΗΚΑΙ or ΗΚΑΛ) as an
//   argument, so a test needs no screen-wide unit kind. A page may not import pages/settings, so the two patches are
//   made here from the same shared helpers (`unitSettingsFor`, `unitText`).
// Covering test: test/pb2-hk-wizard.test.ts.
import type { FormInfo } from '../../../../shared/api';
import type { AppState, Settings } from '../../../../shared/domain';
import { leavesClosedText } from '../../../../shared/hkaiText';
import type { FormBinding } from '../../../../shared/sources';
import { UNIT_KINDS, unitKindOf, unitSettingsFor, unitText, type UnitKind } from '../../../../shared/unit';
import { hkaiBalanced } from './view';

/** The five steps, in order (mockups A11-A15). */
export const WIZ_STEPS = [
  { id: 'paper', label: 'Χαρτί' },
  { id: 'rows', label: 'Γραμμές και στήλες' },
  { id: 'head', label: 'Κεφαλίδα και υπογραφές' },
  { id: 'back', label: 'Πίσω σελίδα' },
  { id: 'test', label: 'Δοκιμή' },
] as const;

/** The id of a step. */
export type WizStep = (typeof WIZ_STEPS)[number]['id'];

/** Index of the last step (the test), where «Τέλος» shows. */
export const WIZ_LAST = WIZ_STEPS.length - 1;

/** Index of the step «Δοκιμή» (the unit's own file jumps here after the map is saved). */
export const WIZ_TEST = WIZ_LAST;

/**
 * The title of the window.
 * @param step - 0-based index of the step
 * @param hk - the name of the paper now: ΗΚΑΙ or ΗΚΑΛ
 */
export const wizardTitle = (step: number, hk: string): string =>
  'Οδηγός ' + hk + ' · Βήμα ' + (step + 1) + ' από ' + WIZ_STEPS.length;

/** The question over each step. */
export const wizardQuestion = (id: WizStep, hk: string): string =>
  ({
    paper: 'Ποιο χαρτί βγάζεις κάθε μέρα;',
    rows: 'Γραμμές και στήλες της ' + hk,
    head: 'Κεφαλίδα και υπογραφές της ' + hk,
    back: 'Τι γράφει η πίσω σελίδα;',
    test: 'Η ' + hk + ' της μέρας',
  })[id];

/** Which sheet of the preview a step shows: the back page only on step 4 (`undefined` = both, as tabs). */
export const wizardSheet = (id: WizStep): number | undefined => (id === 'back' ? 1 : id === 'test' ? undefined : 0);

/** One line of the check box of step 5. `step` = the step that fixes it (none for a plain fact). */
export interface WizCheck {
  tone: 'ok' | 'warn' | 'bad';
  text: string;
  step?: number;
}

/** What the check box reads. */
export interface WizCheckIn {
  state: Pick<AppState, 'settings'>;
  /** The counts of the day (`hkaiCounts`). */
  h: { total: number; apo: number; avail: number };
  /** The absent people of the app that no column of the paper counts (`hkaiCounts(...).noCol`, kind in capitals). */
  noCol: { kind: string }[];
  /** The name of the paper now: ΗΚΑΙ or ΗΚΑΛ. */
  hk: string;
  /** Leaves that start on the day while «Άδειες στο 3. Άδειες» is off (`hkaiLeavesClosed`). */
  leavesClosed: number;
  /** The warnings of the real preview (the same file the export writes). */
  warnings: string[];
}

const STEP_ROWS = 1;
const STEP_PAPER = 0;
const STEP_BACK = 3;

/**
 * The lines of the check box: the count, then every sign that something looks wrong, each with its step.
 * Sources: the numbers and `noCol` of `hkaiCounts`, `hkaiLeavesClosed` and the warnings of the preview.
 * A warning of the preview goes to «Χαρτί» when the unit's own file is in use (its map fixes it), else to «Γραμμές και στήλες».
 */
export function wizardChecks(i: WizCheckIn): WizCheck[] {
  const own = !!i.state.settings.forms?.hkai?.file;
  const out: WizCheck[] = [
    hkaiBalanced(i.h)
      ? { tone: 'ok', text: 'Μετρήθηκαν όλοι: ' + i.h.total + ' άτομα, ' + i.h.avail + ' διαθέσιμοι.' }
      : {
          tone: 'bad',
          text: 'Οι αριθμοί δεν βγαίνουν: ' + i.h.total + ' − ' + i.h.apo + ' ≠ ' + i.h.avail,
          step: STEP_ROWS,
        },
  ];
  const nc = noColText(i.noCol, i.hk);
  if (nc) out.push({ tone: 'warn', text: nc, step: STEP_ROWS });
  if (i.leavesClosed) out.push({ tone: 'warn', text: leavesClosedText(i.leavesClosed), step: STEP_BACK });
  const seen = new Set(out.map((x) => x.text));
  for (const w of i.warnings) {
    if (seen.has(w)) continue;
    seen.add(w);
    out.push({ tone: 'warn', text: w, step: own ? STEP_PAPER : STEP_ROWS });
  }
  return out;
}

/**
 * «2 απόντες με κατάσταση «ΣΧΟΛ» δεν έχουν στήλη: μετρούν μόνο στη δύναμη της ΗΚΑΙ.» ('' when none). The same people as
 * the note under the numbers of the ΗΚΑΙ screen (`HkaiNumbersCard`); an own column of step 2 takes them.
 */
export function noColText(noCol: { kind: string }[], hk: string): string {
  if (!noCol.length) return '';
  const kinds = [...new Set(noCol.map((x) => x.kind))].map((k) => '«' + k + '»').join(', ');
  const one = noCol.length === 1;
  return (
    noCol.length +
    (one ? ' απών με κατάσταση ' : ' απόντες με κατάσταση ') +
    kinds +
    (one ? ' δεν έχει στήλη: μετρά μόνο στη δύναμη της ' : ' δεν έχουν στήλη: μετρούν μόνο στη δύναμη της ') +
    hk +
    '.'
  );
}

/** True when nothing in `checks` needs the user (only the plain count line). */
export const wizardAllGood = (checks: WizCheck[]): boolean => checks.every((x) => x.tone === 'ok');

/** The choices of step 1: Ίλη (ΗΚΑΙ), Λόχος (ΗΚΑΛ) and Πυροβολαρχία (ΗΚΑΠ, PB.2b). */
export const wizardKinds = (): { id: UnitKind; unit: string; report: string }[] =>
  UNIT_KINDS.map((k) => ({ id: k.id, unit: k.label, report: k.report }));

/**
 * The `settings` the other unit kind writes: the kind, the header lines and the title unit («4η ΙΛΗ» → «4ος ΛΟΧΟΣ»), and
 * the two lines of the ΗΚΑΙ header. The same as `unitSavePlan(withUnitKind(...))` of the card «Μονάδα και έντυπα».
 */
export function kindPatch(settings: Settings, kind: UnitKind): { patch: Partial<Settings>; text: string } {
  const label = UNIT_KINDS.find((k) => k.id === kind)!.label;
  const from = unitKindOf(settings);
  const hkai = { ...(settings.hkai || {}) };
  if (hkai.head) hkai.head = hkai.head.map((line) => unitText(line, kind, from));
  return {
    patch: { unitKind: kind, ...unitSettingsFor(settings, kind, from), hkai, unitSaved: true },
    text: 'μονάδα (' + label + '), στελέχη',
  };
}

/**
 * The binding that saves the unit's own ΗΚΑΙ file picked in the wizard: the file and its two sheets; the folder and the
 * month box stay; the cell changes stay only when it is the same file again (`pickedBinding` of Ρυθμίσεις).
 */
export function ownFileBinding(i: FormInfo, current: FormBinding): FormBinding {
  const same = !!current.file && current.file === i.file;
  const b: FormBinding = { ...current, file: i.custom ? i.file : undefined, sheet: i.sheet, sheet2: i.sheet2 || '' };
  return same ? b : { ...b, cells: undefined };
}

/** The folder where the file is written, as one read-only line (the folder of the form, else the general one). */
export const paperFolder = (settings: Pick<Settings, 'forms' | 'outputDir'>, defaultDir: string): string =>
  settings.forms?.hkai?.dir || settings.outputDir || defaultDir;
