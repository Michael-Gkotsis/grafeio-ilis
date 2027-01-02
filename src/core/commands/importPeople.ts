// The roster import: merge rows into people and describe the changes.
//
// Purpose: `importPeople` (the command), `rosterChanges` (the changes the import would make,
//   for the confirmation screen), and `ROSTER_FIELDS`.
// Does NOT: read the Excel file; main does that.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model, core/duty and the other core
//   folders.
// Why: Match with ΑΣΜ, else with name + father name; the people keep their other fields. The plan (who is new, who goes
//   out) is `importPlan.ts`; the import never deletes a person.
// Covering tests: test/roster-sync.test.ts.
import type { ISODate } from '../lib/dates';
import { isUnit } from '../model/mode';
import { fullName } from '../model/person';
import type { AppState } from '../model/state';
import { PKEYS, type PKey } from '../people/personal';
import type { ImportRow, Result } from './types';
import { applyOwn, ownChanges } from '../people/ownExcel';
import { personKey } from '../people/personKey';
import { nextPersonId } from '../people/personDelete';
import { leaveSeats } from './leaveSeats';
import { mergeRow, planImport } from './importPlan';

/**
 * Command `importPeople`: merges the roster rows into the people (match by ΑΣΜ, else by full name + father name; rows
 * of the sheet ΕΚΤΟΣ ΔΥΝΑΜΗΣ by rank + surname + name). It NEVER deletes a person. Whoever is missing from the roster
 * goes out of the strength only when `deactivateMissing` is set. Whoever the import puts out of the strength leaves his
 * seats from `today` on, like «Εκτός δύναμης» on the card (without `today` no seat changes).
 */
export function importPeople(
  s: AppState,
  rows: ImportRow[],
  source: string,
  deactivateMissing: boolean,
  today?: ISODate,
  held?: Record<number, Record<string, string>>,
  block?: number,
): Result {
  // not the number of a deleted soldier, and with desks only a number of this desk
  const plan = planImport(s, rows, source, deactivateMissing, nextPersonId(s, block));
  const caps = { ...s.caps };
  for (const k of Object.keys(caps)) if (!plan.people.some((p) => p.id === +k)) delete caps[+k];
  const left = leaveSeats(
    { ...s, people: plan.people, caps },
    new Set([...plan.outByFile, ...plan.outMissing]),
    today ?? '9999-12-31',
  );
  const out = plan.outByFile.length + plan.outMissing.length;
  const parts = [plan.added.length + ' νέα', plan.updatedCount + ' ενημερώθηκαν'].concat(
    out ? [out + ' εκτός δύναμης'] : [],
    left.count ? [left.count + (left.count === 1 ? ' θέση άδειασε' : ' θέσεις άδειασαν')] : [],
    plan.unmatched.length ? [plan.unmatched.length + ' δεν ταίριαξαν'] : [],
  );
  // «Δικά μου πεδία» of the rows, in the same command (one undo)
  const ownFields = applyOwn(
    s.ownFields,
    plan.own.map((x) => ({ key: 'p:' + x.pid, own: x.own, held: held?.[x.pid] })),
  );
  return {
    state: ownFields === s.ownFields ? left.state : { ...left.state, ownFields },
    text: 'Εισαγωγή από ' + source + ': ' + parts.join(', '),
    files: left.count ? [source, 'Υπηρεσίες', 'Έλεγχος υπηρεσιών'] : [source],
    source: 'import',
  };
}
// What changes for each person with a personnel import (for the preview: «ΠΑΠΑΔΟΠΟΥΛΟΣ Γ.: Σ.Ι Ι1 → Ι3»).
const ROSTER_FIELDS: [keyof ImportRow, string][] = [
  ['rank', 'βαθμός'],
  ['origin', 'προέλευση'],
  ['spec', 'Ο/Σ'],
  ['last', 'επώνυμο'],
  ['first', 'όνομα'],
  ['father', 'πατρώνυμο'],
  ['asm', 'ΑΣΜ'],
  ['phone', 'τηλέφωνο'],
  ['room', 'θάλαμος'],
  ['si', 'Σ.Ι'],
  ['post', 'πόστο'],
  ['role', 'ρόλος'],
  ['dn', 'ΔΝ'],
  ['active', 'σε δύναμη'],
  ['iban', 'IBAN'],
  ['amka', 'ΑΜΚΑ'],
  ['afm', 'ΑΦΜ'],
  ['email', 'e-mail'],
  ['relEmail', 'e-mail συγγενή'],
  ['blood', 'ομάδα αίματος'],
  ['matro', 'μητρώνυμο'],
  ['resid', 'κατοικία διαμονής'],
  ['momPhone', 'τηλέφωνο μητέρας'],
  ['dadPhone', 'τηλέφωνο πατέρα'],
];
const rv = (v: unknown) => (v == null || v === '' ? '—' : v === true ? 'ναι' : v === false ? 'όχι' : String(v));
// unit mode: ΕΣΣΟ, date of entry and Λόχος/Ίλη from the Δυναμολόγιο (only in unit mode, so the preview of a
// training centre does not change)
const UNIT_ROSTER_FIELDS: [keyof ImportRow, string][] = [
  ['essos', 'ΕΣΣΟ'],
  ['inOn', 'ημ. εισαγωγής'],
  ['sub', 'λόχος'],
];
/**
 * What a personnel import would change for each person, for the preview (`ROSTER_FIELDS`; no IBAN/ΑΜΚΑ/ΑΦΜ numbers).
 */
export function rosterChanges(
  s: AppState,
  rows: ImportRow[],
  held?: Record<number, Record<string, string>>,
): { changes: { who: string; what: string }[]; same: number } {
  const byAsm = new Map(s.people.filter((p) => p.asm).map((p) => [p.asm, p]));
  const byName = new Map(s.people.map((p) => [personKey(p), p]));
  const changes: { who: string; what: string }[] = [];
  let same = 0;
  for (const r of rows) {
    const ex = r.outRow ? undefined : (r.asm && byAsm.get(r.asm)) || byName.get(personKey(r));
    if (!ex) continue;
    const next = mergeRow(ex, r) as unknown as Record<string, unknown>;
    const cur = ex as unknown as Record<string, unknown>;
    const what = (isUnit(s.settings) ? [...ROSTER_FIELDS, ...UNIT_ROSTER_FIELDS] : ROSTER_FIELDS)
      .filter(
        ([k]) =>
          (r[k] !== undefined || k === 'active') &&
          rv(cur[k] ?? (k === 'dn' ? false : null)) !== rv(next[k] ?? (k === 'dn' ? false : null)),
      )
      .map(([k, label]) =>
        PKEYS.includes(k as PKey)
          ? label + ' άλλαξε'
          : label + ' ' + rv(cur[k] ?? (k === 'dn' ? false : null)) + ' → ' + rv(next[k]),
      ); // IBAN/ΑΜΚΑ/ΑΦΜ: without the numbers in the preview.
    const entry = { key: 'p:' + ex.id, own: r.own, held: held?.[ex.id] };
    if (r.own) what.push(...ownChanges(s.ownFields, entry).map((name) => name + ' άλλαξε'));
    if (what.length) changes.push({ who: fullName(ex), what: what.join(', ') });
    else same++;
  }
  return { changes, same };
}
