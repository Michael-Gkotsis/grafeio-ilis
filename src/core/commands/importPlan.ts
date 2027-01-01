// The plan of a roster import: who is new, who changes, who goes out, who does not match.
//
// Purpose: `planImport` (pure, used by the command `importPeople` and by the preview of main) and `matchOutRow`.
// Does NOT: delete a person (the import never does; only «Διαγραφή…» does), empty seats or write a text.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: P-244 / P-240: the window must name the same men the command changes. One plan serves both, so they cannot differ.
//   A man who is not in the file goes out of the strength only when the user ticked the box (`deactivateMissing`).
// Covering test: test/pr12-import-never-deletes.test.ts, test/roster-sync.test.ts.
import { OUT_NOTE, type Person } from '../model/person';
import type { ImportRow } from '../model/importRow';
import type { AppState } from '../model/state';
import { guestOf } from '../esso/guests';
import { FKEYS, PKEYS, XKEYS } from '../people/personal';
import { matchOutRow } from '../people/matchOut';
import { personKey } from '../people/personKey';

/** The reason written on a man who is not in the file: «Εκτός δύναμης: Δεν είναι στο αρχείο <file>». */
export const missingNote = (source: string) => OUT_NOTE + ': Δεν είναι στο αρχείο ' + source;

// The person after the import: only the fields the row brought change. Without «in strength» on the row (the file has
// no ΕΚΤΟΣ sheet), whoever is in the roster comes back into strength, unless a ΕΚΤΟΣ ΔΥΝΑΜΗΣ sheet (another file) took
// him out. Whoever comes back into strength loses the note «Εκτός δύναμης…» the app had written.
export function mergeRow(ex: Person, row: ImportRow): Person {
  const { outRow: _flag, own: _own, ...r } = row; // the flag is not stored on a person
  const auto = ex.notes.startsWith(OUT_NOTE);
  const active = r.active ?? (ex.active || !auto);
  const next: Person = { ...ex, ...r, id: ex.id, active };
  delete next.added;
  if (!next.origin) delete next.origin;
  // an empty IBAN/ΑΜΚΑ/ΑΦΜ cell (or e-mail, blood group) in the file = none.
  for (const k of [...PKEYS, ...XKEYS, ...FKEYS]) if (!next[k]) delete next[k];
  if (active && r.notes === undefined && auto) next.notes = '';
  return next;
}
export const newPerson = ({ outRow: _flag, own: _own, ...r }: ImportRow, id: number): Person => {
  const p: Person = { post: null, attached: false, notes: '', ...r, id, active: r.active ?? true };
  if (!p.origin) delete p.origin;
  for (const k of [...PKEYS, ...XKEYS, ...FKEYS]) if (!p[k]) delete p[k];
  return p;
};

/** What `planImport` found. `people` is the list after the import (nobody is removed). */
export interface ImportPlan {
  people: Person[];
  added: Person[];
  updatedCount: number;
  /** Men of the app that the file's rows put out of the strength (sheet ΕΚΤΟΣ ΔΥΝΑΜΗΣ, or an «εκτός» mark). */
  outByFile: number[];
  /** Men who are not in the file and go out because the box is ticked. */
  outMissing: number[];
  /** Men who were out of the strength and come back. */
  back: number[];
  /** Rows of the sheet ΕΚΤΟΣ ΔΥΝΑΜΗΣ that match no man or two men. */
  unmatched: string[];
  /** The own values of the rows, with the number of the man each row made or found. */
  own: { pid: number; own: Record<string, string> }[];
}

/**
 * Plans a roster import: match with ΑΣΜ, else full name + father; rows of the sheet ΕΚΤΟΣ ΔΥΝΑΜΗΣ (`outRow`) by rank,
 * surname, name. Nobody is deleted: a man who is not in the file goes out of the strength (reason «Δεν είναι στο
 * αρχείο …») only when `deactivateMissing` is set.
 * @param nextId the first free person number
 */
export function planImport(
  s: AppState,
  rows: ImportRow[],
  source: string,
  deactivateMissing: boolean,
  nextId: number,
): ImportPlan {
  const byAsm = new Map(s.people.filter((p) => p.asm).map((p) => [p.asm, p]));
  const byName = new Map(s.people.map((p) => [personKey(p), p]));
  const updated = new Map<number, Person>();
  const added: Person[] = [];
  const outByFile: number[] = [];
  const back: number[] = [];
  const unmatched: string[] = [];
  const pending: ImportRow[] = [];
  const own: ImportPlan['own'] = [];
  for (const r of rows) {
    if (r.outRow) {
      pending.push(r);
      continue;
    }
    const ex = (r.asm && byAsm.get(r.asm)) || byName.get(personKey(r));
    if (r.own) own.push({ pid: ex ? ex.id : nextId, own: r.own });
    if (!ex) {
      added.push(newPerson(r, nextId++));
      continue;
    }
    const u = mergeRow(ex, r);
    updated.set(ex.id, u);
    if (ex.active && !u.active) outByFile.push(ex.id);
    if (!ex.active && u.active) back.push(ex.id);
  }
  for (const r of pending) {
    const ex = matchOutRow(s.people, r);
    if (!ex) unmatched.push(r.rank + ' ' + r.last + ' ' + r.first);
    else if (!updated.has(ex.id) && ex.active) {
      updated.set(ex.id, { ...ex, active: false, notes: r.notes ?? OUT_NOTE });
      outByFile.push(ex.id);
    }
  }
  const outMissing: number[] = [];
  const people = s.people
    .map((p) => {
      const u = updated.get(p.id);
      if (u) return u;
      // added by the app and not in the roster: the sergeant deleted him, he is not written back there.
      // a guest of a hosted ΕΣΣΟ is never in the file of the unit, so he does not leave because he is not there.
      if (deactivateMissing && p.active && !guestOf(s.settings, p)) {
        outMissing.push(p.id);
        const q = {
          ...p,
          active: false,
          notes: p.notes.startsWith(OUT_NOTE) ? p.notes : missingNote(source) + (p.notes ? ' — ' + p.notes : ''),
        };
        delete q.added;
        return q;
      }
      return p;
    })
    .concat(added);
  return { people, added, updatedCount: updated.size, outByFile, outMissing, back, unmatched, own };
}
